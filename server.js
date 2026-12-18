'use strict';

const http = require('node:http');
const { randomUUID } = require('node:crypto');
const WebSocket = require('ws');

const PORT = Number(process.env.PORT || 10000);
const TICK_MS = 50; // 20 authoritative snapshots per second
const ARENA_CENTER = { x: 450, y: 300 };
const ARENA_RADIUS = 250; // 10 world units at the client's 0.04 scale
const MAX_PLAYERS = 2;
const rooms = new Map();

const app = http.createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path === '/' || path === '/health' || path === '/healthz') {
    const body = JSON.stringify({
      service: 'CHAOS ARENA PvP',
      status: 'ok',
      rooms: rooms.size,
      players: [...rooms.values()].reduce((n, room) => n + room.players.size, 0),
      protocol: 1
    });
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(body);
    return;
  }
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

const wss = new WebSocket.Server({ server: app, maxPayload: 4096, perMessageDeflate: false });

function safeSend(socket, payload) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
}

function cleanName(value) {
  const name = String(value || 'Spieler').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
  return name || 'Spieler';
}

function cleanRoom(value) {
  return String(value || 'CHAOS').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) || 'CHAOS';
}

function cleanClass(value) {
  return ['brawler', 'scout', 'guardian'].includes(value) ? value : 'brawler';
}

function makePlayer(socket, message) {
  return {
    id: randomUUID(),
    socket,
    name: cleanName(message.name),
    class: cleanClass(message.fighterClass),
    x: ARENA_CENTER.x,
    y: ARENA_CENTER.y,
    facingX: 0,
    facingY: -1,
    hp: 100,
    energy: 100,
    alive: true,
    guarding: false,
    guardStartedAt: 0,
    lastAttackAt: 0,
    lastSpecialAt: 0,
    lastDashAt: 0,
    lastJumpAt: 0,
    lastInputAt: 0,
    lastMessageAt: 0,
    dashX: 0,
    dashY: 0,
    dashUntil: 0,
    ready: false,
    host: false
  };
}

function snapshot(room) {
  return {
    type: 'state',
    phase: room.phase,
    hostId: room.hostId,
    players: [...room.players.values()].map(p => ({
      id: p.id,
      name: p.name,
      class: p.class,
      x: Math.round(p.x * 100) / 100,
      y: Math.round(p.y * 100) / 100,
      facingX: p.facingX,
      facingY: p.facingY,
      hp: p.hp,
      energy: Math.round(p.energy),
      alive: p.alive,
      guarding: p.guarding,
      ready: p.ready,
      host: p.host
    }))
  };
}

function broadcast(room, message) {
  for (const p of room.players.values()) safeSend(p.socket, message);
}

function broadcastState(room) {
  broadcast(room, snapshot(room));
}

function endRound(room) {
  if (room.phase !== 'active') return;
  const alive = [...room.players.values()].filter(p => p.alive);
  room.phase = 'finished';
  broadcast(room, { type: 'roundEnd', winnerId: alive.length === 1 ? alive[0].id : null });
  broadcastState(room);
}

function keepInsideArena(player) {
  const dx = player.x - ARENA_CENTER.x;
  const dy = player.y - ARENA_CENTER.y;
  const distance = Math.hypot(dx, dy);
  if (distance > ARENA_RADIUS) {
    const scale = ARENA_RADIUS / distance;
    player.x = ARENA_CENTER.x + dx * scale;
    player.y = ARENA_CENTER.y + dy * scale;
  }
}

function applyHit(room, attacker, target, baseDamage, now) {
  if (!target.alive || !attacker.alive) return;
  const dx = target.x - attacker.x;
  const dy = target.y - attacker.y;
  const distance = Math.hypot(dx, dy);
  const nx = distance > 0 ? dx / distance : attacker.facingX;
  const ny = distance > 0 ? dy / distance : attacker.facingY;
  const facingDot = nx * attacker.facingX + ny * attacker.facingY;
  if (facingDot < 0.05) return;

  const blocked = target.guarding;
  const perfectParry = blocked && now - target.guardStartedAt <= 240;
  const damage = blocked ? 0 : baseDamage;
  if (!blocked) target.hp = Math.max(0, target.hp - damage);

  safeSend(target.socket, {
    type: 'hit',
    targetId: target.id,
    attackerId: attacker.id,
    damage,
    hp: target.hp,
    blocked,
    parried: perfectParry
  });
  if (!blocked && target.hp <= 0) {
    target.alive = false;
    target.guarding = false;
    broadcast(room, { type: 'fall', playerId: target.id });
    endRound(room);
  }
}

function startRound(room) {
  if (room.phase !== 'waiting' || room.players.size !== MAX_PLAYERS) return false;
  const players = [...room.players.values()];
  if (!players.every(p => p.ready)) return false;
  room.phase = 'active';
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    const side = i === 0 ? -1 : 1;
    p.x = ARENA_CENTER.x + side * 115;
    p.y = ARENA_CENTER.y;
    p.facingX = -side;
    p.facingY = 0;
    p.hp = 100;
    p.energy = 100;
    p.alive = true;
    p.guarding = false;
    p.guardStartedAt = 0;
    p.lastAttackAt = 0;
    p.lastSpecialAt = 0;
    p.lastDashAt = 0;
    p.lastJumpAt = 0;
    p.dashUntil = 0;
  }
  broadcast(room, { type: 'roundStart' });
  broadcastState(room);
  return true;
}

function handleMessage(room, player, message) {
  const now = Date.now();
  if (!message || typeof message !== 'object' || Array.isArray(message)) return;
  if (now - player.lastMessageAt < 5) return;
  player.lastMessageAt = now;

  switch (message.type) {
    case 'ping':
      safeSend(player.socket, { type: 'pong', at: Number(message.at) || 0 });
      break;

    case 'ready':
      if (room.phase !== 'waiting') return;
      player.ready = Boolean(message.ready);
      broadcastState(room);
      break;

    case 'roundStart':
      if (player.id !== room.hostId) {
        safeSend(player.socket, { type: 'error', message: 'Nur der Raum-Host kann den Kampf starten.' });
        return;
      }
      if (!startRound(room)) {
        safeSend(player.socket, { type: 'error', message: 'Beide Spieler müssen verbunden und bereit sein.' });
      }
      break;

    case 'input': {
      if (room.phase !== 'active' || !player.alive) return;
      if (now - player.lastInputAt < 25) return;
      player.lastInputAt = now;
      let x = Number(message.x);
      let y = Number(message.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      x = Math.max(-1, Math.min(1, x));
      y = Math.max(-1, Math.min(1, y));
      const length = Math.hypot(x, y);
      if (length > 1) { x /= length; y /= length; }
      if (length > 0.08) {
        player.facingX = x / Math.max(1, Math.hypot(x, y));
        player.facingY = y / Math.max(1, Math.hypot(x, y));
      }
      const elapsed = Math.min(0.12, Math.max(0, (now - (player._moveAt || now)) / 1000));
      player._moveAt = now;
      const dash = now < player.dashUntil;
      const speed = dash ? 620 : 205;
      player.x += x * speed * elapsed;
      player.y += y * speed * elapsed;
      keepInsideArena(player);
      break;
    }

    case 'guard':
      if (room.phase !== 'active' || !player.alive) return;
      if (Boolean(message.enabled) && !player.guarding) player.guardStartedAt = now;
      player.guarding = Boolean(message.enabled);
      break;

    case 'attack': {
      if (room.phase !== 'active' || !player.alive || now - player.lastAttackAt < 330) return;
      player.lastAttackAt = now;
      broadcast(room, { type: 'combat', attacker: player.id, action: 'attack' });
      for (const target of room.players.values()) {
        if (target.id !== player.id && target.alive && Math.hypot(target.x - player.x, target.y - player.y) <= 57) {
          applyHit(room, player, target, player.class === 'brawler' ? 19 : player.class === 'scout' ? 16 : 17, now);
        }
      }
      break;
    }

    case 'special': {
      const cooldown = player.class === 'scout' ? 5000 : player.class === 'guardian' ? 6000 : 7000;
      const cost = player.class === 'scout' ? 30 : player.class === 'guardian' ? 36 : 42;
      if (room.phase !== 'active' || !player.alive || now - player.lastSpecialAt < cooldown || player.energy < cost) return;
      player.lastSpecialAt = now;
      player.energy -= cost;
      broadcast(room, { type: 'combat', attacker: player.id, action: 'special' });
      const radius = player.class === 'scout' ? 105 : player.class === 'guardian' ? 118 : 128;
      const damage = player.class === 'scout' ? 20 : player.class === 'guardian' ? 23 : 27;
      for (const target of room.players.values()) {
        if (target.id !== player.id && target.alive && Math.hypot(target.x - player.x, target.y - player.y) <= radius) {
          applyHit(room, player, target, damage, now);
        }
      }
      break;
    }

    case 'dash': {
      if (room.phase !== 'active' || !player.alive || now - player.lastDashAt < 850 || player.energy < 18) return;
      player.lastDashAt = now;
      player.energy -= 18;
      let x = Number(message.x);
      let y = Number(message.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const length = Math.hypot(x, y) || 1;
      player.dashX = x / length;
      player.dashY = y / length;
      player.dashUntil = now + 190;
      player.facingX = player.dashX;
      player.facingY = player.dashY;
      break;
    }

    case 'jump':
      if (room.phase !== 'active' || !player.alive || now - player.lastJumpAt < 450) return;
      player.lastJumpAt = now;
      broadcast(room, { type: 'jump', playerId: player.id });
      break;

    default:
      safeSend(player.socket, { type: 'error', message: 'Unbekannter Spielbefehl.' });
  }
}

function leaveRoom(room, player) {
  if (!room.players.has(player.id)) return;
  room.players.delete(player.id);
  if (room.players.size === 0) {
    clearInterval(room.timer);
    rooms.delete(room.code);
    return;
  }
  if (room.phase === 'active') {
    room.phase = 'waiting';
    for (const p of room.players.values()) {
      p.ready = false;
      p.alive = true;
      p.hp = 100;
    }
    broadcast(room, { type: 'roundEnd', winnerId: null });
  }
  if (room.hostId === player.id) {
    const nextHost = room.players.values().next().value;
    room.hostId = nextHost.id;
    nextHost.host = true;
  }
  broadcast(room, { type: 'error', message: 'Der Gegner hat den Raum verlassen.' });
  broadcastState(room);
}

wss.on('connection', socket => {
  socket.isAlive = true;
  socket.on('pong', () => { socket.isAlive = true; });

  let joinedRoom = null;
  let joinedPlayer = null;

  socket.on('message', raw => {
    let message;
    try { message = JSON.parse(raw.toString()); } catch { return; }

    if (!joinedPlayer) {
      if (message.type !== 'join') {
        safeSend(socket, { type: 'error', message: 'Bitte zuerst einem Raum beitreten.' });
        return;
      }
      const code = cleanRoom(message.room);
      let room = rooms.get(code);
      if (!room) {
        room = { code, phase: 'waiting', hostId: null, players: new Map(), timer: null };
        rooms.set(code, room);
        room.timer = setInterval(() => {
          const now = Date.now();
          for (const p of room.players.values()) {
            p.energy = Math.min(100, p.energy + 0.6);
            if (now >= p.dashUntil) { p.dashX = 0; p.dashY = 0; }
          }
          broadcastState(room);
        }, TICK_MS);
      }
      if (room.phase !== 'waiting' || room.players.size >= MAX_PLAYERS) {
        safeSend(socket, { type: 'error', message: 'Dieser Raum ist bereits voll oder der Kampf läuft.' });
        socket.close(1008, 'Room unavailable');
        return;
      }
      const player = makePlayer(socket, message);
      if (!room.hostId) { room.hostId = player.id; player.host = true; }
      room.players.set(player.id, player);
      joinedRoom = room;
      joinedPlayer = player;
      safeSend(socket, { type: 'joined', id: player.id, room: room.code });
      broadcastState(room);
      return;
    }

    handleMessage(joinedRoom, joinedPlayer, message);
  });

  socket.on('close', () => {
    if (joinedRoom && joinedPlayer) leaveRoom(joinedRoom, joinedPlayer);
  });
  socket.on('error', () => {
    if (joinedRoom && joinedPlayer) leaveRoom(joinedRoom, joinedPlayer);
  });
});

const heartbeat = setInterval(() => {
  for (const socket of wss.clients) {
    if (socket.isAlive === false) { socket.terminate(); continue; }
    socket.isAlive = false;
    socket.ping();
  }
}, 30000);

app.listen(PORT, '0.0.0.0', () => {
  console.log('CHAOS ARENA PvP server listening on port ' + PORT);
});

function shutdown() {
  clearInterval(heartbeat);
  for (const room of rooms.values()) clearInterval(room.timer);
  wss.close(() => app.close(() => process.exit(0)));
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

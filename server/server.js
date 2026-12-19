// CHAOS ARENA multiplayer relay — Node.js 20+
// Run: npm install && npm start
// This server is intentionally separate from GitHub Pages (which cannot host WebSockets).
import { createServer } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.PORT || 8080);
const TICK_RATE = 20;
const MAX_PLAYERS = 4;
const ARENA = { x: 900, y: 600, radius: 250 };
const CLASS_STATS = {
  brawler: { speed: 230, attackCooldown: 720, attackRange: 115, attackPower: 700, attackDamage: 22, specialCooldown: 7000, specialRange: 210, specialPower: 1050, specialDamage: 34, dashCooldown: 2200, dashCost: 28, specialCost: 42, guardDrain: 34, guardResist: 0.28, guardSpeed: 300 },
  scout: { speed: 285, attackCooldown: 420, attackRange: 105, attackPower: 470, attackDamage: 15, specialCooldown: 5000, specialRange: 145, specialPower: 780, specialDamage: 24, dashCooldown: 1550, dashCost: 18, specialCost: 30, guardDrain: 34, guardResist: 0.28, guardSpeed: 300 },
  guardian: { speed: 205, attackCooldown: 550, attackRange: 112, attackPower: 510, attackDamage: 18, specialCooldown: 6000, specialRange: 175, specialPower: 900, specialDamage: 29, dashCooldown: 2200, dashCost: 28, specialCost: 36, guardDrain: 22, guardResist: 0.14, guardSpeed: 360 }
};
const SKILLS = {
  brawler: [
    { cost: 24, cooldown: 4200, mode: "charge", range: 112, power: 650, damage: 23, knock: 1.18 },
    { cost: 34, cooldown: 7500, mode: "area", range: 145, power: 850, damage: 29, knock: 1.25 },
    { cost: 28, cooldown: 10000, mode: "guard", shieldMs: 2000, resist: 0.48 },
    { cost: 18, cooldown: 2800, mode: "cone", range: 92, power: 390, damage: 15, knock: 0.78 }
  ],
  scout: [
    { cost: 20, cooldown: 3800, mode: "charge", range: 105, power: 560, damage: 19, knock: 0.92 },
    { cost: 30, cooldown: 6500, mode: "cone", range: 170, power: 620, damage: 21, knock: 0.82 },
    { cost: 25, cooldown: 9000, mode: "evade", evadeMs: 320, impulse: 650 },
    { cost: 16, cooldown: 2200, mode: "cone", range: 86, power: 330, damage: 13, knock: 0.72 }
  ],
  guardian: [
    { cost: 22, cooldown: 4800, mode: "bash", range: 108, power: 520, damage: 20, knock: 1.1, stunMs: 350 },
    { cost: 32, cooldown: 7200, mode: "area", range: 135, power: 700, damage: 25, knock: 1.18 },
    { cost: 30, cooldown: 11000, mode: "guard", shieldMs: 2500, resist: 0.35 },
    { cost: 20, cooldown: 3200, mode: "cone", range: 102, power: 440, damage: 18, knock: 0.92 }
  ]
};
const statsFor = player => CLASS_STATS[player.fighterClass] || CLASS_STATS.brawler;
const rooms = new Map();

const httpServer = createServer((request, response) => {
  if (request.url === "/health" || request.url === "/health/") {
    response.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    response.end(JSON.stringify({ ok: true, service: "chaos-arena-multiplayer", uptimeSec: Math.floor(process.uptime()), rooms: rooms.size, players: [...rooms.values()].reduce((total, room) => total + room.players.size, 0), websocketClients: wss.clients.size }));
    return;
  }
  response.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
  response.end("CHAOS ARENA multiplayer server is running.\n");
});
const wss = new WebSocketServer({ server: httpServer, maxPayload: 2048 });

// Detect half-open connections and release abandoned room slots.
const heartbeat = setInterval(() => {
  for (const socket of wss.clients) {
    if (socket.isAlive === false) {
      socket.terminate();
      continue;
    }
    socket.isAlive = false;
    if (socket.readyState === WebSocket.OPEN) socket.ping();
  }
}, 30000);
wss.on("close", () => clearInterval(heartbeat));
const send = (socket, data) => {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data));
};
function roomFor(code) {
  if (!rooms.has(code)) rooms.set(code, { code, players: new Map(), tick: 0, phase: "waiting", round: 1, endsAt: 0, intermissionAt: 0, winnerId: null, hostId: null, roundPlayers: new Set() });
  return rooms.get(code);
}
function arenaRadius(room, now = Date.now()) {
  if (room.phase !== "active") return ARENA.radius;
  const elapsed = 60000 - Math.max(0, room.endsAt - now);
  const shrink = Math.max(0, Math.min(1, (elapsed - 40000) / 20000));
  return ARENA.radius - shrink * 145;
}
function snapshot(room) {
  return { type: "state", room: room.code, tick: room.tick, phase: room.phase, round: room.round, remainingMs: room.phase === "active" ? Math.max(0, room.endsAt - Date.now()) : 0, radius: arenaRadius(room), winnerId: room.winnerId, hostId: room.hostId, players: [...room.players.values()].map(p => ({
    id: p.id, name: p.name, ready: !!p.ready, host: p.id === room.hostId, x: p.x, y: p.y, vx: p.vx, vy: p.vy, facingX: p.facingX, facingY: p.facingY, class: p.fighterClass, hp: p.hp, alive: p.alive, energy: p.energy, guarding: p.guarding, score: p.score || 0
  })) };
}
function startRound(room) {
  room.phase = "active";
  room.endsAt = Date.now() + 60000;
  room.intermissionAt = 0;
  room.winnerId = null;
  room.roundPlayers = new Set(room.players.keys());
  for (const p of room.players.values()) {
    p.hp = 100; p.alive = true; p.energy = 100; p.guarding = false; p.guardStartedAt = 0; p.stunUntil = 0; p.counterUntil = 0; p.skillAt = [0, 0, 0]; p.skillGuardUntil = 0; p.skillGuardResist = 0; p.evadeUntil = 0; p.comboStep = 0; p.comboAt = 0; p.knockX = 0; p.knockY = 0;
    p.x = ARENA.x / 2 + (Math.random() - .5) * 180;
    p.y = ARENA.y / 2 + (Math.random() - .5) * 120;
    p.input = { x: 0, y: 0 };
  }
  broadcast(room, { type: "roundStart", round: room.round, durationMs: 60000 });
}
function finishRound(room, winner) {
  if (room.phase !== "active") return;
  room.phase = "intermission";
  room.winnerId = winner?.id || null;
  if (winner) winner.score = (winner.score || 0) + 1;
  room.intermissionAt = Date.now() + 6000;
  broadcast(room, { type: "roundEnd", round: room.round, winnerId: room.winnerId, winnerName: winner?.name || null });
}
function broadcast(room, payload) {
  const message = JSON.stringify(payload);
  for (const p of room.players.values()) if (p.socket.readyState === WebSocket.OPEN) p.socket.send(message);
}
wss.on("connection", socket => {
  socket.isAlive = true;
  socket.on("pong", () => { socket.isAlive = true; });
  // Token bucket: tolerate normal 22 Hz movement plus gameplay events, but cap abusive clients.
  socket.messageTokens = 70;
  socket.messageTokenAt = Date.now();
  socket.lastRateWarningAt = 0;
  let player = null;
  socket.on("message", raw => {
    const nowForLimit = Date.now();
    socket.messageTokens = Math.min(70, socket.messageTokens + (nowForLimit - socket.messageTokenAt) * 0.035);
    socket.messageTokenAt = nowForLimit;
    if (socket.messageTokens < 1) {
      if (nowForLimit - socket.lastRateWarningAt > 2000) {
        socket.lastRateWarningAt = nowForLimit;
        send(socket, { type: "error", message: "Zu viele Nachrichten. Bitte Eingaben etwas langsamer senden." });
      }
      return;
    }
    socket.messageTokens -= 1;
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return send(socket, { type: "error", message: "Ungültige Nachricht." }); }
    if (!player) {
      if (msg.type !== "join") return send(socket, { type: "error", message: "Zuerst einem Raum beitreten." });
      const code = String(msg.room || "LOBBY").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12) || "LOBBY";
      const room = roomFor(code);
      if (room.players.size >= MAX_PLAYERS) return send(socket, { type: "error", message: "Raum ist voll." });
      const fighterClass = ["brawler", "scout", "guardian"].includes(msg.fighterClass) ? msg.fighterClass : "brawler";
      player = { id: randomUUID(), socket, room, name: String(msg.name || "Spieler").replace(/[<>]/g, "").slice(0, 18), fighterClass,
        x: ARENA.x / 2 + (Math.random() - .5) * 80, y: ARENA.y / 2 + (Math.random() - .5) * 80, vx: 0, vy: 0, input: { x: 0, y: 0 }, facingX: 1, facingY: 0, attackAt: 0, specialAt: 0, dashAt: 0, jumpAt: 0, comboStep: 0, comboAt: 0, counterUntil: 0, skillAt: [0, 0, 0], skillGuardUntil: 0, skillGuardResist: 0, evadeUntil: 0, hp: 100, alive: room.phase !== "active", energy: 100, guarding: false, guardStartedAt: 0, stunUntil: 0, score: 0, knockX: 0, knockY: 0 };
      player.ready = false;
      room.players.set(player.id, player);
      if (!room.hostId) room.hostId = player.id;
      send(socket, { type: "joined", id: player.id, room: code, maxPlayers: MAX_PLAYERS });
      broadcast(room, snapshot(room));
      return;
    }
    if (msg.type === "class") {
      if (player.room.phase !== "waiting") return send(socket, { type: "error", message: "Die Klasse kann nur in der Lobby gewechselt werden." });
      if (!["brawler", "scout", "guardian"].includes(msg.fighterClass)) return;
      player.fighterClass = msg.fighterClass;
      player.ready = false;
      broadcast(player.room, snapshot(player.room));
    } else if (msg.type === "ready") {
      if (player.room.phase !== "waiting") return;
      player.ready = msg.ready === true;
      broadcast(player.room, snapshot(player.room));
    } else if (msg.type === "roundStart") {
      const room = player.room;
      if (room.phase !== "waiting") return;
      if (player.id !== room.hostId) return send(socket, { type: "error", message: "Nur der Host kann die Runde starten." });
      if (room.players.size < 2) return send(socket, { type: "error", message: "Mindestens zwei Spieler werden für eine Online-Runde benötigt." });
      if ([...room.players.values()].some(p => !p.ready)) return send(socket, { type: "error", message: "Alle Spieler müssen bereit sein." });
      startRound(room);
    } else if (msg.type === "guard") {
      if (player.room.phase !== "active" || !player.alive || !player.room.roundPlayers.has(player.id)) return;
      if (msg.enabled === true && !player.guarding) player.guardStartedAt = Date.now();
      player.guarding = msg.enabled === true && player.energy > 0;
    } else if (msg.type === "skill") {
      if (player.room.phase !== "active" || !player.alive || !player.room.roundPlayers.has(player.id)) return;
      const slot = Number(msg.slot);
      if (!Number.isInteger(slot) || slot < 1 || slot > 4) return;
      const skill = (SKILLS[player.fighterClass] || SKILLS.brawler)[slot - 1];
      const now = Date.now();
      if (now - (player.skillAt[slot - 1] || 0) < skill.cooldown) return;
      if (player.energy < skill.cost) return send(socket, { type: "error", message: `Zu wenig Energie für ${skill.mode === "guard" ? "Verteidigung" : "Fähigkeit"} (benötigt: ${skill.cost}).` });
      player.skillAt[slot - 1] = now;
      player.energy = Math.max(0, player.energy - skill.cost);
      if (skill.mode === "guard") {
        player.skillGuardUntil = now + skill.shieldMs;
        player.skillGuardResist = skill.resist;
      } else if (skill.mode === "evade") {
        player.evadeUntil = now + skill.evadeMs;
        player.knockX += player.facingX * skill.impulse;
        player.knockY += player.facingY * skill.impulse;
      } else {
        if (skill.mode === "charge" || skill.mode === "bash") {
          const impulse = skill.mode === "bash" ? 280 : 390;
          player.knockX += player.facingX * impulse;
          player.knockY += player.facingY * impulse;
        }
        for (const target of player.room.players.values()) {
          if (target.id === player.id || !target.alive || now < (target.evadeUntil || 0)) continue;
          const dx = target.x - player.x, dy = target.y - player.y;
          const distance = Math.hypot(dx, dy) || 1;
          if (distance > skill.range) continue;
          if (skill.mode !== "area") {
            const aimDot = (dx / distance) * player.facingX + (dy / distance) * player.facingY;
            if (aimDot < (skill.mode === "cone" ? 0.18 : 0.42)) continue;
          }
          const blocked = target.guarding && target.energy > 0;
          const perfectParry = blocked && now - (target.guardStartedAt || 0) <= 240;
          const shielded = now < (target.skillGuardUntil || 0);
          const damage = perfectParry ? 0 : Math.max(0, Math.round(skill.damage * (blocked ? (target.fighterClass === "guardian" ? 0.3 : 0.55) : shielded ? target.skillGuardResist : 1)));
          const resist = blocked ? statsFor(target).guardResist : shielded ? 0.35 : 1;
          target.hp = Math.max(0, target.hp - damage);
          target.knockX += dx / distance * skill.power * resist * skill.knock;
          target.knockY += dy / distance * skill.power * resist * skill.knock;
          if (skill.stunMs && !perfectParry) target.stunUntil = Math.max(target.stunUntil, now + skill.stunMs);
          if (perfectParry) {
            player.stunUntil = now + 420;
            target.counterUntil = now + 800;
          }
          if (target.hp === 0) target.alive = false;
          broadcast(player.room, { type: "hit", attackerId: player.id, targetId: target.id, damage, hp: target.hp, blocked, parried: perfectParry, special: true, skill: slot, eliminated: !target.alive });
        }
      }
      broadcast(player.room, { type: "combat", attacker: player.id, action: `skill${slot}`, comboStep: 0 });
    } else if (msg.type === "input") {
      if (player.room.phase !== "active" || !player.alive || !player.room.roundPlayers.has(player.id)) return;
      const x = Number(msg.x), y = Number(msg.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const length = Math.hypot(x, y) || 1;
      const scale = Math.min(1, 1 / length);
      player.input.x = x * scale;
      player.input.y = y * scale;
      const aimX = Number(msg.aimX), aimY = Number(msg.aimY), aimLength = Math.hypot(aimX, aimY);
       if (Number.isFinite(aimX) && Number.isFinite(aimY) && aimLength > 0.1) { player.facingX = aimX / aimLength; player.facingY = aimY / aimLength; }
       else if (length > 0.1) { player.facingX = x / length; player.facingY = y / length; }
    } else if (msg.type === "jump") {
      if (player.room.phase !== "active" || !player.alive || !player.room.roundPlayers.has(player.id)) return;
      const now = Date.now();
      if (now - player.jumpAt < 650) return;
      player.jumpAt = now;
      broadcast(player.room, { type: "jump", playerId: player.id });
    } else if (msg.type === "dash") {
      if (player.room.phase !== "active" || !player.alive || !player.room.roundPlayers.has(player.id)) return;
      const now = Date.now();
      const dashStats = statsFor(player);
      const cooldown = dashStats.dashCooldown;
      if (now - player.dashAt < cooldown) return;
      if (player.energy < dashStats.dashCost) return send(socket, { type: "error", message: `Zu wenig Energie für Dash (benötigt: ${dashStats.dashCost}).` });
      const x = Number(msg.x), y = Number(msg.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const length = Math.hypot(x, y);
      if (length < 0.1) return;
      player.dashAt = now;
      player.energy = Math.max(0, player.energy - dashStats.dashCost);
      player.knockX += x / length * 520;
      player.knockY += y / length * 520;
      broadcast(player.room, { type: "dash", playerId: player.id });
    } else if (msg.type === "attack" || msg.type === "special") {
      if (player.room.phase !== "active" || !player.alive || !player.room.roundPlayers.has(player.id)) return;
      const now = Date.now();
      const special = msg.type === "special";
      const stats = statsFor(player);
      const comboStep = special ? 0 : (now - player.comboAt <= 1050 ? player.comboStep % 3 + 1 : 1);
      const cooldown = special ? stats.specialCooldown : Math.round(stats.attackCooldown * (comboStep === 3 ? 1.12 : comboStep === 2 ? 0.78 : 0.72));
      const last = special ? player.specialAt : player.attackAt;
      if (now - last < cooldown) return;
      if (special && player.energy < stats.specialCost) return send(socket, { type: "error", message: `Spezialfähigkeit benötigt ${stats.specialCost} Energie.` });
      if (special) { player.specialAt = now; player.energy = Math.max(0, player.energy - stats.specialCost); } else { player.attackAt = now; player.comboStep = comboStep; player.comboAt = now; }
      const counterAttack = !special && player.counterUntil > now;
      if (counterAttack) player.counterUntil = 0;
      const comboMultiplier = special ? 1 : (comboStep === 3 ? 1.24 : comboStep === 2 ? 1.08 : 1) * (counterAttack ? 1.35 : 1);
      const range = special ? stats.specialRange : stats.attackRange;
      const power = special ? stats.specialPower : stats.attackPower;
      const damage = special ? stats.specialDamage : Math.round(stats.attackDamage * comboMultiplier);
      for (const target of player.room.players.values()) {
        if (target.id === player.id || !target.alive) continue;
        const dx = target.x - player.x, dy = target.y - player.y;
        const distance = Math.hypot(dx, dy) || 1;
        if (distance > range) continue;
        if (!special) { const aimDot = (dx / distance) * player.facingX + (dy / distance) * player.facingY; if (aimDot < 0.35) continue; }
        const blocked = target.guarding && target.energy > 0;
        const perfectParry = blocked && now - (target.guardStartedAt || 0) <= 240;
        const shielded = now < (target.skillGuardUntil || 0);
        const appliedDamage = perfectParry ? 0 : blocked
          ? Math.max(1, Math.round(damage * (target.fighterClass === "guardian" ? 0.3 : 0.55)))
          : shielded ? Math.max(1, Math.round(damage * (target.skillGuardResist || 0.5))) : damage;
        const knockbackScale = blocked ? statsFor(target).guardResist : 1;
        target.knockX += dx / distance * power * knockbackScale * (!special && comboStep === 3 ? 1.28 : 1);
        target.knockY += dy / distance * power * knockbackScale;
        if (blocked) {
          target.energy = Math.max(0, target.energy - (perfectParry ? 2 : 4));
          if (target.energy <= 0) target.guarding = false;
        }
        if (perfectParry) {
          player.stunUntil = now + 420;
          target.counterUntil = now + 800;
          player.knockX -= target.facingX * 180;
          player.knockY -= target.facingY * 180;
        }
        target.hp = Math.max(0, target.hp - appliedDamage);
        if (target.hp === 0) target.alive = false;
        broadcast(player.room, { type: "hit", from: player.name, attackerId: player.id, targetId: target.id, special, damage: appliedDamage, hp: target.hp, blocked, parried: perfectParry, knockbackScale, eliminated: !target.alive });
      }
      broadcast(player.room, { type: "combat", attacker: player.id, action: msg.type, comboStep: special ? 0 : comboStep, counterAttack });
    } else if (msg.type === "ping") send(socket, { type: "pong", at: Number(msg.at) || Date.now() });
  });
  socket.on("close", () => {
    if (!player) return;
    const room = player.room;
    room.players.delete(player.id);
    room.roundPlayers.delete(player.id);
    if (room.hostId === player.id) {
      room.hostId = room.players.keys().next().value || null;
      if (room.hostId) broadcast(room, { type: "hostChanged", hostId: room.hostId });
    }
    broadcast(room, { type: "left", id: player.id });
    if (room.phase === "active") {
      const remaining = [...room.roundPlayers].map(id => room.players.get(id)).filter(p => p?.alive);
      if (remaining.length <= 1 && room.roundPlayers.size >= 1) finishRound(room, remaining[0] || null);
    }
    if (room.players.size === 0) rooms.delete(room.code);
  });
  socket.on("error", () => socket.close());
});

setInterval(() => {
  for (const room of rooms.values()) {
    room.tick++;
    if (room.phase === "intermission" && Date.now() >= room.intermissionAt) {
      room.round++; room.phase = "waiting"; room.winnerId = null;
      for (const p of room.players.values()) p.ready = false;
    }
    for (const p of room.players.values()) {
      if (room.phase !== "active" || !p.alive) { p.vx = 0; p.vy = 0; p.guarding = false; continue; }
      const stats = statsFor(p);
      if (p.guarding && p.energy > 0) {
        p.energy = Math.max(0, p.energy - stats.guardDrain / TICK_RATE);
        if (p.energy <= 0) p.guarding = false;
      } else {
        p.energy = Math.min(100, p.energy + 23 / TICK_RATE);
      }
      const movementSpeed = p.guarding ? stats.guardSpeed : stats.speed;
      p.vx = (p.stunUntil > Date.now() ? 0 : p.input.x * movementSpeed) + p.knockX;
      p.vy = (p.stunUntil > Date.now() ? 0 : p.input.y * movementSpeed) + p.knockY;
      p.x += p.vx / TICK_RATE;
      p.y += p.vy / TICK_RATE;
      const dxCenter = p.x - ARENA.x / 2, dyCenter = p.y - ARENA.y / 2;
      if (Math.hypot(dxCenter, dyCenter) > arenaRadius(room) || p.x < 0 || p.x > ARENA.x || p.y < 0 || p.y > ARENA.y) {
        p.alive = false; p.hp = 0; p.input = { x: 0, y: 0 }; p.vx = 0; p.vy = 0;
        broadcast(room, { type: "fall", playerId: p.id, name: p.name });
      }
      const decay = Math.pow(0.10, 1 / TICK_RATE);
      p.knockX *= decay;
      p.knockY *= decay;
    }
    if (room.phase === "active") {
      // Server-authoritative body separation prevents players from occupying the same space.
      const activePlayers = [...room.roundPlayers].map(id => room.players.get(id)).filter(p => p?.alive);
      for (let i = 0; i < activePlayers.length; i++) {
        for (let j = i + 1; j < activePlayers.length; j++) {
          const a = activePlayers[i], b = activePlayers[j];
          let dx = b.x - a.x, dy = b.y - a.y;
          let distance = Math.hypot(dx, dy);
          const minimum = 36;
          if (distance >= minimum) continue;
          if (distance < 0.001) { dx = 1; dy = 0; distance = 1; }
          const overlap = (minimum - distance) / 2;
          const nx = dx / distance, ny = dy / distance;
          a.x -= nx * overlap; a.y -= ny * overlap;
          b.x += nx * overlap; b.y += ny * overlap;
        }
      }
      for (const p of activePlayers) {
        const dx = p.x - ARENA.x / 2, dy = p.y - ARENA.y / 2;
        if (Math.hypot(dx, dy) > arenaRadius(room) || p.x < 0 || p.x > ARENA.x || p.y < 0 || p.y > ARENA.y) {
          p.alive = false; p.hp = 0; p.input = { x: 0, y: 0 };
          broadcast(room, { type: "fall", playerId: p.id, name: p.name });
        }
      }
    }
    if (room.phase === "active") {
      const contenders = [...room.roundPlayers].map(id => room.players.get(id)).filter(p => p?.alive);
      if (contenders.length <= 1 && room.roundPlayers.size >= 2) finishRound(room, contenders[0] || null);
      else if (Date.now() >= room.endsAt) {
        const winner = contenders.sort((a, b) => b.hp - a.hp)[0] || null;
        finishRound(room, winner);
      }
    }
    broadcast(room, snapshot(room));
  }
}, 1000 / TICK_RATE);

httpServer.listen(PORT, "0.0.0.0", () => console.log(`CHAOS ARENA multiplayer listening on :${PORT}`));

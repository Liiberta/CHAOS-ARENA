// CHAOS ARENA multiplayer relay — Node.js 20+
// Run: npm install && npm start
// This server is intentionally separate from GitHub Pages (which cannot host WebSockets).
import { WebSocketServer, WebSocket } from "ws";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.PORT || 8080);
const TICK_RATE = 20;
const MAX_PLAYERS = 4;
const ARENA = { x: 900, y: 600, radius: 250 };
const rooms = new Map();

const wss = new WebSocketServer({ port: PORT, maxPayload: 2048 });
const send = (socket, data) => {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data));
};
function roomFor(code) {
  if (!rooms.has(code)) rooms.set(code, { code, players: new Map(), tick: 0 });
  return rooms.get(code);
}
function snapshot(room) {
  return { type: "state", room: room.code, tick: room.tick, players: [...room.players.values()].map(p => ({
    id: p.id, name: p.name, x: p.x, y: p.y, vx: p.vx, vy: p.vy, class: p.fighterClass, hp: p.hp, alive: p.alive
  })) };
}
function broadcast(room, payload) {
  const message = JSON.stringify(payload);
  for (const p of room.players.values()) if (p.socket.readyState === WebSocket.OPEN) p.socket.send(message);
}
wss.on("connection", socket => {
  let player = null;
  socket.on("message", raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return send(socket, { type: "error", message: "Ungültige Nachricht." }); }
    if (!player) {
      if (msg.type !== "join") return send(socket, { type: "error", message: "Zuerst einem Raum beitreten." });
      const code = String(msg.room || "LOBBY").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12) || "LOBBY";
      const room = roomFor(code);
      if (room.players.size >= MAX_PLAYERS) return send(socket, { type: "error", message: "Raum ist voll." });
      const fighterClass = ["brawler", "scout", "guardian"].includes(msg.fighterClass) ? msg.fighterClass : "brawler";
      player = { id: randomUUID(), socket, room, name: String(msg.name || "Spieler").replace(/[<>]/g, "").slice(0, 18), fighterClass,
        x: ARENA.x / 2 + (Math.random() - .5) * 80, y: ARENA.y / 2 + (Math.random() - .5) * 80, vx: 0, vy: 0, input: { x: 0, y: 0 }, attackAt: 0, specialAt: 0, hp: 100, alive: true, knockX: 0, knockY: 0 };
      room.players.set(player.id, player);
      send(socket, { type: "joined", id: player.id, room: code, maxPlayers: MAX_PLAYERS });
      broadcast(room, snapshot(room));
      return;
    }
    if (msg.type === "input") {
      if (!player.alive) return;
      const x = Number(msg.x), y = Number(msg.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      player.input.x = Math.max(-1, Math.min(1, x));
      player.input.y = Math.max(-1, Math.min(1, y));
    } else if (msg.type === "attack" || msg.type === "special") {
      if (!player.alive) return;
      const now = Date.now();
      const special = msg.type === "special";
      const cooldown = special ? 1800 : 420;
      const last = special ? player.specialAt : player.attackAt;
      if (now - last < cooldown) return;
      if (special) player.specialAt = now; else player.attackAt = now;
      const range = special ? 190 : 115;
      const power = special ? 560 : 300;
      const damage = special ? 34 : 18;
      for (const target of player.room.players.values()) {
        if (target.id === player.id || !target.alive) continue;
        const dx = target.x - player.x, dy = target.y - player.y;
        const distance = Math.hypot(dx, dy) || 1;
        if (distance > range) continue;
        target.knockX += dx / distance * power;
        target.knockY += dy / distance * power;
        target.hp = Math.max(0, target.hp - damage);
        if (target.hp === 0) target.alive = false;
        broadcast(player.room, { type: "hit", from: player.name, attackerId: player.id, targetId: target.id, special, damage, hp: target.hp, eliminated: !target.alive });
      }
      broadcast(player.room, { type: "combat", attacker: player.id, action: msg.type });
    } else if (msg.type === "ping") send(socket, { type: "pong", at: Number(msg.at) || Date.now() });
  });
  socket.on("close", () => {
    if (!player) return;
    const room = player.room;
    room.players.delete(player.id);
    broadcast(room, { type: "left", id: player.id });
    if (room.players.size === 0) rooms.delete(room.code);
  });
  socket.on("error", () => socket.close());
});

setInterval(() => {
  for (const room of rooms.values()) {
    room.tick++;
    for (const p of room.players.values()) {
      if (!p.alive) { p.vx = 0; p.vy = 0; continue; }
      p.vx = p.input.x * 230 + p.knockX;
      p.vy = p.input.y * 230 + p.knockY;
      p.x = Math.max(20, Math.min(ARENA.x - 20, p.x + p.vx / TICK_RATE));
      p.y = Math.max(20, Math.min(ARENA.y - 20, p.y + p.vy / TICK_RATE));
      const decay = Math.pow(0.10, 1 / TICK_RATE);
      p.knockX *= decay;
      p.knockY *= decay;
    }
    broadcast(room, snapshot(room));
  }
}, 1000 / TICK_RATE);

wss.on("listening", () => console.log(`CHAOS ARENA multiplayer listening on :${PORT}`));

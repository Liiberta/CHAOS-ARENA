# CHAOS ARENA — Online-PvP-Server

Der Node.js-20+-WebSocket-Server läuft getrennt von GitHub Pages. Der Browser verbindet sich bereits mit:

`wss://chaos-arena-multiplayer.onrender.com`

## Bestehende Render-Konfiguration

Die Datei `/render.yaml` konfiguriert bereits den Render-Webservice:

- Service: `chaos-arena-multiplayer`
- Branch: `Version-2`
- Root directory: `server`
- Build: `npm install`
- Start: `npm start`
- Health check: `/health`
- Auto deploy: aktiviert

**Keinen zweiten Render-Service mit demselben Namen anlegen.** Wenn der bestehende Render-Service mit diesem Repository und Branch verbunden ist, werden neue Commits auf `Version-2` automatisch ausgerollt.

## Status prüfen

- Health: https://chaos-arena-multiplayer.onrender.com/health
- WebSocket: `wss://chaos-arena-multiplayer.onrender.com`

Ein gesunder Server antwortet auf `/health` mit JSON und `ok: true`. Der kostenlose Render-Tarif kann den Dienst bei Inaktivität schlafen legen; der erste Verbindungsversuch kann dann länger dauern.

## Lokal starten

Node.js 20 oder neuer:

```sh
cd server
npm install
npm start
```

Der Server verwendet `PORT` (Standard `8080`) und bindet an `0.0.0.0`.

## Online-Spielregeln

- Bis zu vier echte Spieler pro Raum; kein Bot-Zwang und keine KI-Wellen im Online-Modus.
- Der Server verwaltet Positionen, Arena-Grenze, Leben, Energie, Treffer, Cooldowns und Rundenergebnis.
- Blocken reduziert Schaden und Rückstoß. Ein zeitlich präziser Block innerhalb von 240 ms ist ein Perfect Parry: kein Schaden und kurze Unterbrechung des Angreifers.
- Zustands-Snapshots laufen mit 20 Hz. WebSocket-Ping/Pong erkennt abgebrochene Verbindungen.
- Raum-Host startet die Runde; alle Spieler müssen bereit sein.

## Noch nicht enthalten

Keine Benutzerkonten, Ranglisten mit dauerhafter Speicherung, automatisierte Gegnersuche, Moderation oder verteilte Mehrserver-Räume. Der Server ist ein erster spielbarer PvP-Backend-Stand und noch kein vollständig abgesicherter E-Sport-Dienst.

# CHAOS ARENA — Public multiplayer server

This Node.js 20+ service hosts the authoritative WebSocket multiplayer rooms. GitHub Pages serves the game client; this separate service handles live matches.

## Deploy from an iPhone with Render

1. Open the Render Blueprint page: https://dashboard.render.com/blueprints
2. Sign in and connect the GitHub account that owns `Liiberta/CHAOS-ARENA`.
3. Select this repository and branch `Version-2`.
4. Render reads the root `render.yaml`. Review the service and create/deploy it.
5. When deployment finishes, copy the service URL, for example `https://your-service.onrender.com`. Its WebSocket address is the same hostname with `wss://`, for example `wss://your-service.onrender.com`.
6. Open the arena in Safari, enter that `wss://` address in the server field, and join the same room from a second device/browser.

Render may require account verification or a payment method depending on its current policies and plan availability. A free instance, where available, may sleep when idle and take time to wake.

## Health check

`GET /health` returns JSON with `ok: true`. The same HTTP server upgrades WebSocket connections for the game.

## Run locally

```sh
npm install
npm start
```

The service listens on the `PORT` environment variable (default `8080`) and binds to `0.0.0.0`.

## Game protocol

Clients send a `join` message with room, name, and fighterClass. The server broadcasts room snapshots at 20 Hz and authoritatively validates movement, combat, energy, knockouts, and round outcomes. Rooms support up to four connected clients.

## Current limitations

This is an early multiplayer implementation. It has no persistent accounts, matchmaking, moderation, or production-grade abuse protection. Do not treat room codes as private or secure.

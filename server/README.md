# CHAOS ARENA — Multiplayer server

This is the first dedicated WebSocket server foundation for human-player rooms. It is separate from the GitHub Pages game because Pages serves static files and does not run persistent WebSocket processes.

## Run locally

```sh
npm install
npm start
```

The server listens on `PORT` (default `8080`). Connect using WebSocket and send:

```json
{"type":"join","room":"TEST","name":"Player 1","fighterClass":"brawler"}
```

Then send movement input at a modest rate:

```json
{"type":"input","x":1,"y":0}
```

Server messages include `joined`, `state`, `left`, `pong`, and `error`. Rooms support up to four connected clients and broadcast a 20 Hz position snapshot.

## Current limitations

- This is a networking foundation, not yet connected to `arena-competition.html`.
- Movement is server-simulated, but combat, round outcomes, authentication, matchmaking, persistence, rate limiting, and production hardening are not implemented.
- Deploy this process on a WebSocket-capable host (for example a Node service); GitHub Pages alone cannot host it.

# PLAY//CORE

A fictional early-2000s game console: an Angular + Three.js console OS in the browser, plus a native Android companion.

## Run

```bash
npm install
npm start            # console at http://localhost:4200
npm run bridge       # optional: phone link, port 8787
```

| Command | What it does |
|---|---|
| `npm run typecheck` | TypeScript and Angular template check |
| `npm test` | Unit tests: games, storage, parsers, URL checks, bridge |
| `npm run test:e2e` | Production build driven in local Chrome (`CHROME_PATH` to override). Needs port 8787 free |
| `npm run sync:catalog` | Refresh the PlayKovo snapshot |

If the console is served from another origin, start the bridge with `PLAYCORE_ORIGINS=http://host:port`.

## Deploy

[deploy.yml](.github/workflows/deploy.yml) publishes `main` to GitHub Pages. Enable it once under Settings → Pages → Source: GitHub Actions. To use the phone link with the published site, run `PLAYCORE_ORIGINS=https://<user>.github.io npm run bridge`.

## Layout

```
src/app/core/        models, catalogue, providers, storage, input, protocol, services
src/app/games/       pure game rules (snake, pong, breakout) and the session runner
src/app/three/       framework-free Three.js console model
src/app/features/    one lazy route per screen
src/app/shared/      reusable components
src/styles/          design tokens, base controls, shell, screens
bridge/              LAN relay for the phone (docs/PROTOCOL.md)
android/             Kotlin + Jetpack Compose companion
tests/               unit and browser tests
```

## Features

Shelf or list library with sorting and random pick · trophies and play time · block-view memory card · system colours · three reactive 3D backgrounds · disc carousel · chiptune menu music · a secret code · idle screensaver · phone link.

## Controls

Arrows move, Enter selects, Esc goes back (pauses in a game), P pauses. WASD also steers games. Standard-mapping gamepads and touch are supported.

## Games and data sources

| Content | Source | Terms |
|---|---|---|
| Snake 2000, Pong Club, Block Breaker, Meteor Run | Original, this repository | |
| Trivia Disc | [Open Trivia DB](https://opentdb.com/) questions, live | CC BY-SA 4.0 |
| 13 embedded games | [Upload Arcade](https://www.uploadarcade.com/embeddable-games) | Free to embed with credit |
| Embedded games (snapshot list) | [PlayKovo catalogue](https://catalog.playkovo.com/) | Publisher feed offered for site use |
| Discover: free-to-play | [FreeToGame API](https://www.freetogame.com/api-doc) | Attribution with link |
| Discover: giveaways | [GamerPower API](https://www.gamerpower.com/api-read) | Attribution with link |
| Discover: PC deals | [CheapShark API](https://www.cheapshark.com/api) | Links go through their redirect |

Discover entries are listings, not playable files. No ROMs or BIOS files are included.

The PlayKovo feed sends no CORS header, so the browser cannot read it; the app ships a dated snapshot instead.

Saves live in this browser's `localStorage` (versioned; old high scores migrate automatically). Use Memory card → Export for a backup.

## Android companion

Open `android/` in Android Studio (JDK 17, Android SDK 35) and run the `app` configuration. Android Studio creates the Gradle wrapper on first sync.

Then: run `npm run bridge`, open **Phone link** on the console, enable it, and enter the address and code on the phone. On the Android emulator use address `10.0.2.2`.

## Agent instructions

[AGENTS.md](AGENTS.md) · [Engineer prompt](PROMPTS/SENIOR_SOFTWARE_ENGINEER.md)

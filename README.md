# BUCKSHOT — 2-Player Mobile Hotspot Multiplayer Game

A mobile-first, real-time 2-player browser game inspired by *Buckshot Roulette*. Features an **authoritative Node.js + Socket.IO server**, a **Pixelcore WebGL2 live dark interrogation room** with deferred 2D lighting and flickering overhead lamp, a **custom 3D paper-cardstock UI** with pointer/gyroscope tilt parallax, procedural **Web Audio API** sound design, and instant **QR code + 6-character room code** joining over a local Wi-Fi or mobile hotspot.

Zero external CDNs or fonts required — runs 100% offline on a local network or hotspot.

---

## Quick Start

### 1. Install dependencies (already done if cloned/built here)
```bash
npm install
```

### 2. Start the server
```bash
npm start
```
The server binds to `0.0.0.0:3000` and prints your local network / hotspot URL in the terminal:
```text
==============================================
  BUCKSHOT — 2-Player Multiplayer Server
==============================================
  Local:   http://localhost:3000
  Network: http://<YOUR-LAN-OR-HOTSPOT-IP>:3000  (wlan0)
----------------------------------------------
  Open the Network URL on both phones!
==============================================
```

### 3. Play on Two Phones (Hotspot or Wi-Fi)
1. **Share a hotspot** from Phone A (or your laptop), and connect Phone B (and the host machine running `npm start`) to that same hotspot / Wi-Fi network.
2. Open the printed **Network URL** (`http://<IP>:3000`) in Chrome (Android) or Safari (iOS) on **both phones**.
3. **Either player can host:**
   - One player enters a callsign and taps **Create Room** (becomes Player 1 / Host).
   - A **6-character room code**, **shareable link**, and **scannable QR code** appear on the liability waiver sheet.
   - The second player either **scans the QR code** with their phone camera, taps the shared link, or enters the 6-character code via **Join Room**.
4. Both players tap **Ready Up** to start the match!

> **Tip (Android/iOS):** If the machine running the server has a firewall enabled, allow incoming TCP connections on port `3000`. You can also set a custom port with `PORT=8080 npm start`.

---

## Gameplay Rules

- **Single-round match:** Both players start with **4 HP**. First to **0 HP** loses.
- **Hidden chamber:** Each reload mixes **2–8 random shells** (always at least 1 **Live** and 1 **Blank**). Only the totals are shown publicly — **the server never leaks shell order** to clients.
- **Shooting:**
  - **Shoot Opponent:** Deals 1 damage on Live (2 if sawed off), 0 on Blank. Turn switches (unless opponent is handcuffed).
  - **Shoot Self:** Blank lets you **keep your turn**! Live deals damage to you and switches turns.
- **Items (2 random items dealt to each player per reload, max 8):**
  - **Glass (`magnifying_glass`):** Privately reveals the current shell in the chamber (only you see it).
  - **Cigs (`cigarettes`):** Restores `+1 HP` (up to max 4).
  - **Cuffs (`handcuffs`):** Opponent skips their next turn.
  - **Beer (`beer`):** Racks the shotgun and publicly ejects the current shell.
  - **Saw (`saw`):** Saws off the barrel so the next shot deals **2× damage**.
- **Rematch:** Both players can tap **Rematch** after a match to start a fresh round with alternating first turn.

---

## Visual & Audio Architecture

- **Pixelcore WebGL2 Room Scene (`client/scripts/scene.js`):** Portrait `270×480` one-point perspective underground room (`createRoom`) with weathered concrete walls, industrial vent grate, rusted pipe, hanging cage lamp (`'spot'` light + flickering hum), tabletop shotgun (switches visually to sawed-off), opponent dealer silhouette, muzzle flash lighting bursts, brass shell ejections, smoke puffs, and floating dust motes. Includes a lightweight Canvas 2D fallback if WebGL2 is unavailable.
- **Custom Paper 3D UI (`client/styles/main.css`):** CSS 3D stage (`perspective: 1100px`, `preserve-3d`), aged cardstock paper texture (inline SVG fiber noise), dog-ear folded corners, masking-tape accents, waiver sheets, tactile 3D cardstock buttons, `paperUnfold` modal animations, and smooth **pointer / touch / mobile gyroscope tilt** (iOS permission toggle in Settings).
- **Procedural Web Audio (`client/scripts/audio.js`):** Zero external audio files. Generates dark cellar ambient drone, lamp buzz, paper fold rustle, shotgun pump rack, heavy live blast (heavier when sawed), dry blank click, brass shell eject, peek glint, heal chime, handcuff snap, saw scrape, and victory/defeat chords. Includes Mute button and Master/SFX/Ambience sliders saved to `localStorage`.

---

## Project Structure

```text
/root/buckshot
├── package.json
├── README.md
├── server/
│   ├── index.js        # Express + Socket.IO server (0.0.0.0), LAN/hotspot IP detection, SVG QR API
│   ├── rooms.js        # 6-char room codes, max 2 players, token reconnect, cleanup
│   ├── game.js         # Authoritative Buckshot state machine (shells, items, turns, win/rematch)
│   └── validation.js   # Name, room code, target, item, and token validation
└── client/
    ├── index.html      # Mobile-first safe-area shell (Menu, Join, Lobby, Match HUD, Modals)
    ├── styles/
    │   └── main.css    # Industrial dark design system + Custom Paper 3D engine
    ├── scripts/
    │   ├── main.js     # Socket.IO client, reconnect, QR/copy links, 3D tilt, HUD wiring
    │   ├── scene.js    # Pixelcore WebGL2 dark underground room & FX renderer
    │   ├── audio.js    # Procedural Web Audio API synthesizer + ambient drone
    │   └── icons.js    # Original crisp pixel-art SVG icons (no emojis)
    └── engine/         # Bundled standalone Pixelcore WebGL2 engine
```

---

## Verification Report

Tested locally in this environment:

- [x] **Server syntax:** `node --check` passed on `server/index.js`, `rooms.js`, `game.js`, `validation.js`.
- [x] **Unit/integration suite (Node `assert`):**
  - Input validation & room code normalization.
  - Room creation, unique 6-char code format, invalid code rejection, strict 2-player cap (no spectators).
  - Disconnect & token-based reconnect (page refresh resilience).
  - Ready-to-start flow.
  - Balanced shell generation across 40 randomized magazines (always ≥1 live and ≥1 blank).
  - Public state serialization hides shell order and private peek knowledge.
  - Authoritative turn enforcement, all 5 items (`magnifying_glass`, `cigarettes`, `handcuffs`, `beer`, `saw`), saw 2× damage & reset, handcuff turn skip, self-blank extra turn, auto-reload when chamber empties, win detection.
- [x] **Pixelcore module exports:** Verified all 27 imported engine symbols resolve with zero missing exports.
- [x] **Live HTTP smoke test:** Started `server/index.js` on port `3099` and verified `200 OK` on `/api/health`, `/api/info` (detected `wlan0` IP), `/api/qr?code=A7K9P2`, `/`, `/styles/main.css`, `/scripts/main.js`, `/scripts/scene.js`, and `/socket.io/socket.io.js`.

### Known Limitations
- **Physical two-phone browser QA** (touch feel, Safari audio unlock, gyroscope permission prompt on iOS, real hotspot NAT) could not be run inside this headless CLI container — test directly on two phones connected to the same hotspot.
- **No HTTPS cert:** On iOS Safari, `DeviceOrientationEvent.requestPermission()` may require HTTPS on non-localhost IPs; pointer/touch 3D tilt works unconditionally over HTTP.

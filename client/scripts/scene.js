// BUCKSHOT — Paper Mario × Dark Underground Pixelcore Room Scene
// 270x480 portrait WebGL2 room with layered cardboard diorama shadows,
// die-cut cream-bordered Paper Mario cutouts (Dealer, Shotgun, Items,
// Starbursts, Shells), Y-axis cardboard flip physics, and 11 slow
// handcrafted visual animations!

import {
  setFrame,
  setStyle,
  bakeScene,
  parseGrid,
  layerStack,
  Z,
  rampFrom,
  buildPalette,
  registerPalette,
  hexToLinear,
  mixRamps,
  clamp,
  hash1,
  valueNoise,
  shapeRect,
  shapePoly,
  formFlat,
  formPlane,
  formBevel,
  formRound,
  patternOf,
  paintSurface,
  bakeOcclusion,
  createRoom,
  SURF,
  paintRoom,
  mergeEnv,
  createRenderer,
  createCamera,
} from '../engine/pixelcore.js';

const W = 270;
const H = 480;
const S = setFrame(W, H);
const SEED = 407;
setStyle({ seed: SEED });

// Signature Buckshot-inspired palette: olive-green worn tabletop, deep crimson-shadowed brick,
// warm tungsten + phosphor CRT green monitor accent, weathered steel, bone mask.
const CONCRETE = rampFrom([0x060405, 0x160d0e, 0x261617, 0x3b2322, 0x563632, 0x765047, 0x997062], 14);
const WOOD = rampFrom([0x0d120c, 0x1d261a, 0x2f3d28, 0x45563b, 0x5d704f, 0x788c66], 10); // worn olive tabletop
const STEEL = rampFrom([0x08090a, 0x191b1e, 0x30353b, 0x4f5760, 0x79838d, 0xb0bac4], 10);
const RUST = rampFrom([0x140706, 0x2e110c, 0x4f1e13, 0x75301c, 0x994529], 6);
const LIVE_RED = rampFrom([0x2d0907, 0x6e1711, 0xb82b20, 0xe84a36, 0xff9b7a], 7);
const BLANK_BLUE = rampFrom([0x0b191e, 0x1a3842, 0x2f5f6e, 0x5893a3, 0xa8d1db], 7);
const TUNGSTEN = rampFrom([0x664015, 0xb87a2a, 0xe8b65a, 0xffe49e, 0xfff8dc], 7);
const SKIN = rampFrom([0x181312, 0x3a2f2b, 0x69594f, 0x9c8978], 5);

const LAMP_COLOR = hexToLinear(0xffb866);
const FLASH_COLOR = hexToLinear(0xff6b2b);
const RED_ALARM = hexToLinear(0xc93628);
const COLD_MOON = hexToLinear(0x6c8ca3);

const LIT_MIX = mixRamps(
  [CONCRETE.slice(2, 10), WOOD.slice(1, 8), STEEL.slice(1, 7)],
  [0.35, 0.7, 1.0].map((u) => LAMP_COLOR.map((c) => c * u * 1.4)),
  { fill: [0.07, 0.06, 0.052], steps: 6 }
);

const PALETTE_NAME = 'buckshot_papermario_v3';
registerPalette(
  PALETTE_NAME,
  buildPalette({
    ramps: [CONCRETE, WOOD, STEEL, RUST, LIVE_RED, BLANK_BLUE, TUNGSTEN, SKIN, ...LIT_MIX],
  })
);

const STACK = layerStack({
  planes: [{ name: 'far', z: 0.92 }],
  haze: { color: [0.04, 0.036, 0.032], near: [0.02, 0.018, 0.016], to: 0.25 },
});

const ROOM_BACK = [42, 82, 228, 248];
const ROOM_VP = [135, 166];
const TABLE_TOP_Y = 256;
const TABLE_BOT_Y = 344;
const LAMP_ANCHOR = { x: 135, y: 10 };
const LAMP_BASE_Y = 82;
const DEALER_CX = 135;
const DEALER_BASE_Y = 259;

// Paper Mario die-cut cardstock outline palette
const PAPER_RIM = 0xe8dec6;
const PAPER_INK = 0x0d0a08;
const PAPER_SHD = 0x050404;

function makeGrid() {
  const cols = Math.ceil(W / 8);
  const rows = Math.ceil(H / 8);
  return parseGrid(Array.from({ length: rows }, () => '.'.repeat(cols)));
}

function bakeRoom() {
  const room = createRoom({
    view: [W, H],
    back: ROOM_BACK,
    vp: ROOM_VP,
    focal: 210,
  });

  return bakeScene({
    seed: SEED,
    view: [W, H],
    grid: makeGrid(),
    layers: STACK.layers,
    stages: [
      {
        name: 'surface',
        paint(ctx) {
          const P = ctx.layers.surface;
          paintRoom(P, room, (q, x, y) => {
            const dither = ((x + y) & 1) ? 0.14 : -0.14;
            if (q.surf === SURF.BACK) {
              const bx = q.X, by = q.Y;
              const n = valueNoise(bx * 0.055, by * 0.055, SEED);
              if (by < 146) {
                const row = Math.floor(by / 12);
                const ox = (row & 1) * 14;
                if (by % 12 === 0 || (bx + ox) % 28 === 0) return CONCRETE[1];
                const bNoise = hash1(row * 43 + Math.floor((bx + ox) / 28) * 17, SEED + 2);
                return CONCRETE[clamp(Math.round(3 + bNoise * 2.6 + dither), 2, 6)];
              }
              if (by > 186) {
                const drip = valueNoise(bx * 0.22, by * 0.03, SEED + 9) > 0.64;
                if (drip) return RUST[1];
                if (by === 187 || by === 188) return STEEL[2];
                return CONCRETE[clamp(Math.round(2.5 + n * 2 + dither), 1, 5)];
              }
              if (bx % 46 === 0 || by % 40 === 0) return CONCRETE[2];
              return CONCRETE[clamp(Math.round(3.6 + (n - 0.5) * 3.5 + dither), 2, 7)];
            }
            if (q.surf === SURF.LEFT || q.surf === SURF.RIGHT) {
              const course = Math.floor(q.Y / 22);
              const joint = Math.floor(q.b / 30);
              const n = hash1(course * 31 + joint * 17, SEED + 3);
              if (q.Y % 22 === 0 || Math.floor(q.b) % 30 === 0) return CONCRETE[1];
              if (q.Y > 186) return n > 0.66 ? RUST[1] : CONCRETE[2];
              return CONCRETE[clamp(Math.round(2.4 + n * 2.6 + dither), 1, 5)];
            }
            if (q.surf === SURF.CEIL) {
              return (Math.floor(q.b / 26) % 2 === 0) ? CONCRETE[1] : CONCRETE[2];
            }
            const tile = (Math.floor(q.X / 22) + Math.floor(q.b / 22)) % 2;
            const n = valueNoise(x * 0.11, y * 0.11, SEED + 11);
            return CONCRETE[clamp(Math.round((tile ? 2 : 1) + n * 1.4 + dither), 1, 4)];
          });

          P.brush({ z: Z.WALL, occ: 0 });
          // Barred cellar vent window with cardstock frame
          const vx = 54, vy = 98, vw = 42, vh = 32;
          paintSurface(P, shapeRect(vx, vy, vw, vh), formBevel(shapeRect(vx, vy, vw, vh), { width: 1 }), { ramp: STEEL, body: 2, occ: 0, seed: SEED + 12 }, { z: Z.WALL - 0.01, ztest: false });
          P.rect(vx + 3, vy + 3, vw - 6, vh - 6, BLANK_BLUE[1]);
          P.rect(vx + 3, vy + 3, vw - 6, 6, BLANK_BLUE[2]);
          for (let bx = vx + 9; bx < vx + vw - 4; bx += 7) P.rect(bx, vy + 2, 2, vh - 4, STEEL[1]);
          for (let sy = vy + 12; sy < vy + vh - 3; sy += 10) P.rect(vx + 2, sy, vw - 4, 2, STEEL[1]);

          // Pipes & shelf
          P.rect(42, 92, 186, 4, STEEL[1]);
          P.rect(42, 92, 186, 1, STEEL[3]);
          paintSurface(P, shapeRect(204, 82, 9, 168), formRound({ of: 'cylinder', box: [204, 82, 9, 168] }), { ramp: RUST, body: 2, occ: 0, pattern: patternOf('streaks', { cell: [4, 20], seed: SEED + 15 }), seed: SEED + 15 }, { z: Z.WALL - 0.015, ztest: false });
          for (const fy of [112, 162, 214]) { P.rect(202, fy, 13, 3, STEEL[2]); P.rect(202, fy, 13, 1, STEEL[4]); }
          P.rect(52, 174, 42, 4, WOOD[2]); P.rect(52, 174, 42, 1, WOOD[4]);
          P.rect(56, 178, 3, 7, STEEL[2]); P.rect(86, 178, 3, 7, STEEL[2]);
          P.rect(56, 164, 15, 10, LIVE_RED[1]); P.rect(56, 164, 15, 2, LIVE_RED[2]); P.rect(58, 168, 11, 2, TUNGSTEN[2]);
          P.rect(76, 166, 8, 8, RUST[3]); P.rect(78, 162, 2, 4, STEEL[3]);

          // Pinned liability poster with cream paper edge
          paintSurface(P, shapeRect(160, 108, 30, 40), formFlat(), { ramp: CONCRETE, body: 6, occ: 0, pattern: patternOf('grain', { cell: [6, 6], seed: SEED + 22 }), seed: SEED + 22 }, { z: Z.WALL - 0.01, ztest: false });
          P.rect(159, 107, 32, 1, STEEL[1]); P.rect(159, 148, 32, 1, STEEL[1]);
          P.rect(159, 107, 1, 42, STEEL[1]); P.rect(190, 107, 1, 42, STEEL[1]);
          P.rect(173, 109, 3, 3, LIVE_RED[3]);
          P.rect(164, 117, 22, 2, RUST[2]);
          P.rect(164, 123, 18, 1, CONCRETE[2]); P.rect(164, 127, 20, 1, CONCRETE[2]); P.rect(164, 131, 14, 1, CONCRETE[2]);
          P.rect(164, 137, 22, 3, LIVE_RED[2]);

          // Deep pitch-black alcove behind the Dealer (iconic Buckshot silhouette framing!)
          P.rect(72, 108, 126, 140, CONCRETE[0]);
          // Retro audio/tape rack silhouette on left edge
          P.rect(4, 178, 38, 96, STEEL[0]);
          P.rect(10, 192, 24, 24, STEEL[1]);
          P.rect(14, 196, 16, 16, CONCRETE[0]);
          P.rect(10, 224, 24, 8, STEEL[2]);

          // Ceiling wire stub
          P.rect(LAMP_ANCHOR.x - 1, 0, 2, 14, STEEL[2]);

          // Central cardboard-diorama wooden table
          const topPoly = shapePoly([48, TABLE_TOP_Y, 222, TABLE_TOP_Y, 258, TABLE_BOT_Y, 12, TABLE_BOT_Y]);
          paintSurface(P, topPoly, formPlane({ origin: [135, TABLE_TOP_Y], axes: [1, 0, 0, 0.55], normal: [0, -0.82] }), { ramp: WOOD, body: 3, pattern: patternOf('boards', { cell: [44, 8], seed: SEED + 33 }), wear: 0.48, occ: 0, light: { gloss: 0.25, receive: 0.9 }, seed: SEED + 33 }, { z: Z.PROP, ztest: false });
          const matPoly = shapePoly([76, TABLE_TOP_Y + 12, 194, TABLE_TOP_Y + 12, 218, TABLE_BOT_Y - 14, 52, TABLE_BOT_Y - 14]);
          paintSurface(P, matPoly, formPlane({ origin: [135, TABLE_TOP_Y + 12], axes: [1, 0, 0, 0.55], normal: [0, -0.85] }), { ramp: CONCRETE, body: 2, pattern: patternOf('grain', { cell: [8, 6], seed: SEED + 44 }), wear: 0.22, occ: 0, light: { receive: 0.85 }, seed: SEED + 44 }, { z: Z.PROP - 0.005, ztest: false });
          P.rect(48, TABLE_TOP_Y, 8, 3, TUNGSTEN[1]); P.rect(214, TABLE_TOP_Y, 8, 3, TUNGSTEN[1]);
          P.rect(12, TABLE_BOT_Y - 3, 10, 4, TUNGSTEN[1]); P.rect(248, TABLE_BOT_Y - 3, 10, 4, TUNGSTEN[1]);
          paintSurface(P, shapeRect(12, TABLE_BOT_Y, 246, 13), formBevel(shapeRect(12, TABLE_BOT_Y, 246, 13), { width: 1 }), { ramp: WOOD, body: 1, occ: 0, seed: SEED + 51 }, { z: Z.PROP - 0.01, ztest: false });
          for (const rx of [20, 70, 135, 200, 248]) P.rect(rx, TABLE_BOT_Y + 5, 2, 2, STEEL[4]);
          P.rect(24, TABLE_BOT_Y + 13, 15, H - TABLE_BOT_Y - 13, STEEL[1]);
          P.rect(231, TABLE_BOT_Y + 13, 15, H - TABLE_BOT_Y - 13, STEEL[1]);
          P.rect(26, TABLE_BOT_Y + 13, 2, H - TABLE_BOT_Y - 13, STEEL[3]);
          P.rect(233, TABLE_BOT_Y + 13, 2, H - TABLE_BOT_Y - 13, STEEL[3]);
          P.rect(39, TABLE_BOT_Y + 13, 192, 24, CONCRETE[0]);

          bakeOcclusion(P);
        },
      },
    ],
  });
}

function makeEnv() {
  return STACK.apply(
    mergeEnv({
      palette: PALETTE_NAME,
      sky: { top: [0.02, 0.018, 0.016], bottom: [0.045, 0.04, 0.036] },
      ambient: { near: [0.3, 0.27, 0.22], far: [0.24, 0.22, 0.19] },
      sun: { dir: [0.0, 0.85, 0.5], color: [0.7, 0.58, 0.44], intensity: 0.46 },
      gi: { sky: [0.11, 0.095, 0.085], skyBelow: 0.08, emissiveGain: 1.65 },
      bloom: { threshold: 0.82, intensity: 1.4, radius: S.len(7), halo: 0.16, quant: 0.06, glow: { gain: 1.25, radius: S.len(8), window: S.len(10) } },
      lights: { wobble: 0.25, dither: 0.025 },
      grade: { dither: 0.035, ditherFar: 0 },
      toe: [0.02, 0.018, 0.016, 4],
      litClamp: 0.84,
      emissiveGain: 0.95,
    })
  );
}

// Helper to draw a grounded cutout rectangle (soft cast shadow + clean dark edge, NO white outline)
function paperBox(fx, x, y, w, h, fill) {
  fx.rect(x + 2, y + 3, w, h, PAPER_SHD, 0.52);
  fx.rect(x, y, w, h, fill, 1);
}

export class BuckshotScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.mode = 'webgl2';
    this.running = false;
    this.rafId = null;
    this.lastTs = 0;
    this.t = 0;

    this.state = {
      inMatch: false,
      sawActive: false,
      opponentCuffed: false,
      selfCuffed: false,
      opponentPresent: false,
      opponentHp: 4,
      selfHp: 4,
      myTurn: false,
      shellsLive: 0,
      shellsBlank: 0,
      knownShell: null,
      parallaxX: 0,
      parallaxY: 0,
    };

    // All 11 handcrafted Paper Mario visual animation timelines
    this.fx = {
      shake: 0,
      muzzleFlash: 0,
      muzzleDir: 0,
      gunAim: 0,
      gunRecoil: 0,
      pumpSlide: 0,
      dealerHitFlash: 0,
      dealerFlip: 0, // 0..1 Paper Mario Y-axis cardboard flutter on hit!
      dealerRecoil: 0,
      redPulse: 0,
      reloadSeq: null, // { age, dur, total, live, blank, isInitial }
      rematchSeq: null, // { age, dur }
      shotSeq: null, // { actor, target, isLive, wasSawed, keepTurn, skipped, age, dur, fired, ejected }
      itemAnim: null, // { type, actor, shell, ejected, age, dur }
      hitstop: 0, // impact freeze frames (seconds) for juicy live blasts!
      barrelHeat: 0, // lingering thin smoke curl after live shot
      splatter: [], // persistent dark crimson table decals for current match
      drip: { y: 120, timer: 1.8, splash: 0 }, // ambient pipe water drip
      impactFlash: 0, // brief white-hot blast frame on live hit!
      popups: [], // juicy floating stamps: '-1', '-2!!', '+1', 'CLICK', '2×'
      confetti: [], // paper scraps bursting on live shot / rematch
      smokePuffs: [],
      sparks: [],
      ejectShells: [],
      severedBarrel: null, // tumbling cut barrel tip after Saw!
      dustMotes: [],
    };

    for (let i = 0; i < 28; i++) {
      this.fx.dustMotes.push({
        x: 34 + hash1(i * 11, SEED) * 202,
        y: 60 + hash1(i * 17, SEED + 2) * 320,
        vx: (hash1(i * 23, SEED + 5) - 0.5) * 4.5,
        vy: -2.2 - hash1(i * 29, SEED + 9) * 4.5,
        size: i % 5 === 0 ? 2 : 1,
        phase: hash1(i * 37, SEED + 1) * Math.PI * 2,
      });
    }

    this._initRenderer();
  }

  _switchToFallback2D() {
    this.mode = 'fallback2d';
    let ctx = this.canvas.getContext('2d');
    if (!ctx && this.canvas.parentNode) {
      const fresh = this.canvas.cloneNode(false);
      this.canvas.parentNode.replaceChild(fresh, this.canvas);
      this.canvas = fresh;
      ctx = this.canvas.getContext('2d');
    }
    this.ctx2d = ctx;
    this.canvas.width = W;
    this.canvas.height = H;
  }

  _initRenderer() {
    try {
      this.renderer = createRenderer(this.canvas, { width: W, height: H, depth: STACK.depth });
      this.baked = bakeRoom();
      this.renderer.setLayers(this.baked.layers);
      this.env = makeEnv();
      this.renderer.setEnvironment(this.env);
      this.cam = createCamera(W, H, { worldW: W, worldH: H });
      this.cam.snap(0, 0);
      this.mode = 'webgl2';
    } catch (err) {
      console.warn('[scene] WebGL2 init failed, using 2D fallback:', err && err.message ? err.message : err);
      this._switchToFallback2D();
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTs = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  setParallax(nx, ny) {
    this.state.parallaxX = clamp(nx, -1, 1);
    this.state.parallaxY = clamp(ny, -1, 1);
  }

  syncState(next) {
    Object.assign(this.state, next);
  }

  // 1 & 2. LOAD / RELOAD — shells drop in from above with live/blank display, then load into tube one-by-one!
  triggerReload(live = 2, blank = 2, isInitial = false) {
    const total = Math.max(2, Math.min(8, live + blank));
    this.fx.reloadSeq = { age: 0, dur: 2.25, total, live, blank, isInitial };
    this.fx.pumpSlide = 1.0;
  }

  // 3. REMATCH — storybook table flip & golden paper confetti shower
  triggerRematch() {
    this.fx.rematchSeq = { age: 0, dur: 1.4 };
    this.fx.splatter = [];
    this.fx.barrelHeat = 0;
    this._spawnConfetti(135, 220, 18, [0xd9a44a, 0xe8dec6, 0xc93628]);
  }

  // 4 & 5. AIM → SHOT RESULT (LIVE / BLANK / EXTRA TURN / CUFF SKIP)
  triggerShot({ actorIsSelf = true, towardsSelf, isLive, wasSawed, keepTurn = false, skipped = false }) {
    this.fx.muzzleDir = towardsSelf ? 1 : -1;
    this.fx.shotSeq = {
      actor: actorIsSelf ? 'self' : 'dealer',
      target: towardsSelf ? 'self' : 'dealer',
      isLive,
      wasSawed,
      keepTurn,
      skipped,
      age: 0,
      dur: 1.85,
      fired: false,
      ejected: false,
    };
  }

  _spawnConfetti(x, y, count, palette) {
    for (let i = 0; i < count; i++) {
      this.fx.confetti.push({
        x, y,
        vx: (Math.random() - 0.5) * 110,
        vy: -35 - Math.random() * 70,
        w: 3 + Math.floor(Math.random() * 4),
        h: 4 + Math.floor(Math.random() * 4),
        color: palette[i % palette.length],
        phase: Math.random() * 6,
        life: 1.4 + Math.random() * 0.9,
        age: 0,
      });
    }
  }

  spawnPopup(x, y, kind, text = '') {
    this.fx.popups.push({
      x,
      y,
      vy: -28,
      kind, // 'dmg1' | 'dmg2' | 'heal' | 'blank' | 'saw' | 'extra' | 'cuff'
      text,
      age: 0,
      life: 1.25,
    });
  }

  _fireShotBurst(seq) {
    const { target, isLive, wasSawed } = seq;
    const towardsSelf = target === 'self';
    this.fx.gunRecoil = isLive ? (wasSawed ? 1.2 : 0.9) : 0.35;
    this.fx.pumpSlide = 0.95;
    if (isLive) {
      this.fx.hitstop = wasSawed ? 0.11 : 0.075; // Punchy impact freeze!
      this.fx.impactFlash = wasSawed ? 0.85 : 0.55; // Brief blinding muzzle blast flash!
      this.fx.barrelHeat = wasSawed ? 4.2 : 2.8; // Lingering muzzle smoke wisp!
      this.fx.muzzleFlash = 1.0;
      this.fx.shake = wasSawed ? 1.3 : 0.9;
      this.fx.redPulse = 0.95;
      this.spawnPopup(135, towardsSelf ? 320 : 210, wasSawed ? 'dmg2' : 'dmg1', wasSawed ? '-2' : '-1');
      // Add subtle persistent crimson table splatter decal
      for (let i = 0; i < (wasSawed ? 5 : 3); i++) {
        this.fx.splatter.push({
          x: 112 + Math.round(Math.random() * 48),
          y: towardsSelf ? 316 + Math.round(Math.random() * 14) : 262 + Math.round(Math.random() * 14),
          w: 3 + Math.round(Math.random() * 5),
          h: 2 + Math.round(Math.random() * 3),
        });
      }
      if (this.fx.splatter.length > 22) this.fx.splatter.splice(0, this.fx.splatter.length - 22);
      if (!towardsSelf) {
        this.fx.dealerHitFlash = 1.0;
        this.fx.dealerRecoil = 1.0;
        this.fx.dealerFlip = 1.0; // Paper Mario cardboard flutter!
      }
      const sy = towardsSelf ? 320 : 246;
      this._spawnConfetti(135, sy, wasSawed ? 22 : 14, [0xe84a36, 0xffe49e, 0xe8dec6, 0x1a1511]);
      for (let i = 0; i < (wasSawed ? 16 : 11); i++) {
        this.fx.smokePuffs.push({
          x: 135 + (Math.random() - 0.5) * 30,
          y: sy + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 18,
          vy: -12 - Math.random() * 18,
          life: 1.6 + Math.random() * 1.1,
          age: 0,
          r: 4 + Math.random() * 6,
        });
      }
      for (let i = 0; i < (wasSawed ? 16 : 10); i++) {
        this.fx.sparks.push({
          x: 135 + (Math.random() - 0.5) * 14,
          y: sy,
          vx: (Math.random() - 0.5) * 95,
          vy: (towardsSelf ? 40 : -55) + (Math.random() - 0.5) * 40,
          life: 0.5 + Math.random() * 0.35,
          age: 0,
          color: i % 2 === 0 ? 0xffd27a : 0xff6b2b,
        });
      }
    } else {
      // Blank: modest grey paper puff & wobble
      this.fx.shake = 0.2;
      this.spawnPopup(135, towardsSelf ? 316 : 244, 'blank', 'CLICK');
      for (let i = 0; i < 6; i++) {
        this.fx.smokePuffs.push({
          x: 135 + (Math.random() - 0.5) * 12,
          y: towardsSelf ? 316 : 262,
          vx: (Math.random() - 0.5) * 16,
          vy: -10 - Math.random() * 10,
          life: 0.9,
          age: 0,
          r: 3 + Math.random() * 2,
        });
      }
    }
  }

  triggerEject(shellType) {
    this.fx.ejectShells.push({
      type: shellType,
      x: 142,
      y: 292,
      vx: 36 + Math.random() * 22,
      vy: -64 - Math.random() * 18,
      life: 1.9,
      age: 0,
    });
  }

  // 6..11. Handcrafted visual animations for ALL items
  triggerItemFx(item, opts = {}) {
    const dur = item === 'magnifying_glass' ? 1.85 : item === 'saw' ? 1.65 : item === 'beer' ? 1.55 : 1.45;
    this.fx.itemAnim = {
      type: item,
      actor: opts.actorIsSelf === false ? 'dealer' : 'self',
      shell: opts.shell || null,
      ejected: opts.ejected || null,
      age: 0,
      dur,
    };
    if (item === 'cigarettes') {
      for (let i = 0; i < 12; i++) {
        this.fx.smokePuffs.push({
          x: 135 + (Math.random() - 0.5) * 20,
          y: opts.actorIsSelf === false ? 210 : 322,
          vx: (Math.random() - 0.5) * 10,
          vy: -14 - Math.random() * 14,
          life: 1.9 + Math.random() * 0.8,
          age: 0,
          r: 3 + Math.random() * 3,
        });
      }
    } else if (item === 'saw') {
      this.fx.shake = 0.5;
      this.fx.muzzleFlash = 0.4;
      this.fx.severedBarrel = { x: 186, y: 290, vx: 38, vy: -52, age: 0, life: 1.6 };
      for (let i = 0; i < 18; i++) {
        this.fx.sparks.push({
          x: 170 + (Math.random() - 0.5) * 12,
          y: 292,
          vx: (Math.random() - 0.5) * 85,
          vy: -30 - Math.random() * 55,
          life: 0.6 + Math.random() * 0.35,
          age: 0,
          color: i % 2 === 0 ? 0xfff8dc : 0xffb347,
        });
      }
    } else if (item === 'handcuffs') {
      this.fx.shake = 0.35;
      this._spawnConfetti(135, opts.actorIsSelf === false ? 320 : 252, 8, [0xc3cbd4, 0xe8dec6]);
    } else if (item === 'beer') {
      this.fx.pumpSlide = 1.0;
    }
  }

  update(dt) {
    this.t += dt;
    // Juicy hitstop freeze frames on live blast
    if (this.fx.hitstop > 0) {
      this.fx.hitstop = Math.max(0, this.fx.hitstop - dt);
      return;
    }
    this.fx.shake = Math.max(0, this.fx.shake - dt * 1.4);
    this.fx.impactFlash = Math.max(0, this.fx.impactFlash - dt * 6.5);
    this.fx.barrelHeat = Math.max(0, this.fx.barrelHeat - dt);
    // Sawed-off glowing embers drifting off cut barrel tip
    if (this.state.sawActive && this.state.inMatch && Math.random() < dt * 5) {
      this.fx.sparks.push({
        x: 170 + (Math.random() - 0.5) * 6,
        y: 290,
        vx: (Math.random() - 0.5) * 14,
        vy: -16 - Math.random() * 14,
        life: 0.55,
        age: 0,
        color: Math.random() < 0.5 ? 0xffb347 : 0xe84a36,
      });
    }
    // Floating combat popups
    for (let i = this.fx.popups.length - 1; i >= 0; i--) {
      const pp = this.fx.popups[i];
      pp.age += dt;
      if (pp.age >= pp.life) { this.fx.popups.splice(i, 1); continue; }
      pp.y += pp.vy * dt;
      pp.vy *= 0.93;
    }
    if (this.fx.barrelHeat > 0.2 && Math.random() < dt * 7) {
      this.fx.smokePuffs.push({
        x: 135 + (this.state.sawActive ? 34 : 52) + (Math.random() - 0.5) * 4,
        y: 288,
        vx: (Math.random() - 0.5) * 6,
        vy: -11 - Math.random() * 8,
        life: 1.4,
        age: 0,
        r: 1.8 + Math.random() * 2,
      });
    }
    // Ambient water drip from right pipe
    const dr = this.fx.drip;
    if (dr.splash > 0) dr.splash = Math.max(0, dr.splash - dt * 3.5);
    if (dr.timer > 0) {
      dr.timer -= dt;
    } else {
      dr.y += 155 * dt;
      if (dr.y >= 340) {
        dr.y = 165;
        dr.timer = 3.2 + Math.random() * 2.5;
        dr.splash = 1.0;
      }
    }
    this.fx.muzzleFlash = Math.max(0, this.fx.muzzleFlash - dt * 2.4);
    this.fx.gunRecoil = Math.max(0, this.fx.gunRecoil - dt * 1.6);
    this.fx.pumpSlide = Math.max(0, this.fx.pumpSlide - dt * 1.5);
    this.fx.dealerHitFlash = Math.max(0, this.fx.dealerHitFlash - dt * 1.6);
    this.fx.dealerFlip = Math.max(0, this.fx.dealerFlip - dt * 1.4);
    this.fx.dealerRecoil = Math.max(0, this.fx.dealerRecoil - dt * 1.3);
    this.fx.redPulse = Math.max(0, this.fx.redPulse - dt * 1.0);

    if (this.fx.reloadSeq) {
      this.fx.reloadSeq.age += dt;
      if (this.fx.reloadSeq.age >= this.fx.reloadSeq.dur) this.fx.reloadSeq = null;
    }
    if (this.fx.rematchSeq) {
      this.fx.rematchSeq.age += dt;
      if (this.fx.rematchSeq.age >= this.fx.rematchSeq.dur) this.fx.rematchSeq = null;
    }
    if (this.fx.itemAnim) {
      this.fx.itemAnim.age += dt;
      if (this.fx.itemAnim.age >= this.fx.itemAnim.dur) this.fx.itemAnim = null;
    }
    if (this.fx.severedBarrel) {
      const sb = this.fx.severedBarrel;
      sb.age += dt;
      sb.vy += 170 * dt;
      sb.x += sb.vx * dt;
      sb.y += sb.vy * dt;
      if (sb.y > 338) { sb.y = 338; sb.vy *= -0.35; sb.vx *= 0.65; }
      if (sb.age >= sb.life) this.fx.severedBarrel = null;
    }

    if (this.fx.shotSeq) {
      const s = this.fx.shotSeq;
      s.age += dt;
      if (!s.fired && s.age >= 0.72) {
        s.fired = true;
        this._fireShotBurst(s);
      }
      if (!s.ejected && s.age >= 1.02) {
        s.ejected = true;
        this.triggerEject(s.isLive ? 'live' : 'blank');
      }
      const p = s.age / s.dur;
      const aimDir = s.target === 'self' ? 1 : -1;
      if (p < 0.34) this.fx.gunAim = (p / 0.34) * aimDir;
      else if (p < 0.7) this.fx.gunAim = aimDir;
      else this.fx.gunAim = Math.max(0, 1 - (p - 0.7) / 0.3) * aimDir;
      if (s.age >= s.dur) { this.fx.shotSeq = null; this.fx.gunAim = 0; }
    }

    // Confetti paper scraps flutter downward
    for (let i = this.fx.confetti.length - 1; i >= 0; i--) {
      const c = this.fx.confetti[i];
      c.age += dt;
      if (c.age >= c.life) { this.fx.confetti.splice(i, 1); continue; }
      c.vy += 85 * dt;
      c.vx *= 0.96;
      c.x += (c.vx + Math.sin(this.t * 9 + c.phase) * 16) * dt;
      c.y += c.vy * dt;
    }

    for (let i = this.fx.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.fx.smokePuffs[i];
      p.age += dt;
      if (p.age >= p.life) { this.fx.smokePuffs.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.r += dt * 3.8;
    }
    for (let i = this.fx.sparks.length - 1; i >= 0; i--) {
      const sp = this.fx.sparks[i];
      sp.age += dt;
      if (sp.age >= sp.life) { this.fx.sparks.splice(i, 1); continue; }
      sp.vy += 120 * dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt;
    }
    for (let i = this.fx.ejectShells.length - 1; i >= 0; i--) {
      const s = this.fx.ejectShells[i];
      s.age += dt;
      if (s.age >= s.life) { this.fx.ejectShells.splice(i, 1); continue; }
      s.vy += 155 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.y > 332) { s.y = 332; s.vy *= -0.35; s.vx *= 0.65; }
    }
    for (const d of this.fx.dustMotes) {
      d.x += (d.vx + Math.sin(this.t * 0.65 + d.phase) * 3) * dt;
      d.y += d.vy * dt;
      if (d.y < 52) { d.y = 365; d.x = 34 + Math.random() * 202; }
      if (d.x < 28) d.x = 242; if (d.x > 242) d.x = 28;
    }
  }

  _lampFlicker() {
    const h = Math.floor(this.t * 8);
    const r = hash1(h, SEED + 99);
    let f = 0.94 + Math.sin(this.t * 2.8) * 0.045;
    if (r > 0.95) f = 0.45;
    else if (r > 0.91) f = 0.74;
    return f;
  }

  _drawDynamicSprites(fx, lampX, lampY) {
    const flick = this._lampFlicker();

    // Twin angled industrial stage spotlights hanging from drooping cables (iconic Buckshot look!)
    fx.line(0, 26, 78, 92, 2, 0x181312, 1);
    fx.line(0, 56, 62, 108, 1.5, 0x261d1b, 1);
    fx.line(270, 26, 192, 92, 2, 0x181312, 1);
    fx.line(270, 56, 208, 108, 1.5, 0x261d1b, 1);
    fx.line(78, 92, 135, 110, 1.5, 0x181312, 0.9);
    fx.line(192, 92, 135, 110, 1.5, 0x181312, 0.9);
    // Left & right barn-door spotlight housings
    paperBox(fx, 58, 96, 26, 28, 0x261c1b);
    fx.rect(64, 108, 14, 10, 0xffe49e, 0.82 * flick);
    paperBox(fx, 186, 96, 26, 28, 0x261c1b);
    fx.rect(192, 108, 14, 10, 0xc8d98a, 0.72 * flick);

    // Subtle soft amber/olive light wash over the green tabletop
    fx.rect(lampX - 66, 128, 132, 168, 0xd9a44a, 0.025 * flick);
    fx.rect(lampX - 42, 128, 84, 178, 0xffe49e, 0.032 * flick);

    // Chalk markings on the iconic olive-green tabletop (center circle, divider, item zone!)
    fx.rect(28, 298, 214, 1, 0xc8d4b0, 0.36);
    fx.rect(134, 256, 2, 88, 0xc8d4b0, 0.28);
    // Chalk center ring hint
    fx.rect(94, 274, 82, 1, 0xc8d4b0, 0.34);
    fx.rect(94, 322, 82, 1, 0xc8d4b0, 0.34);
    fx.rect(94, 274, 1, 49, 0xc8d4b0, 0.34);
    fx.rect(175, 274, 1, 49, 0xc8d4b0, 0.34);

    // Small CRT phosphor-green health/charge monitor on back-right table edge!
    paperBox(fx, 190, 232, 34, 26, 0x262926);
    fx.rect(193, 236, 28, 16, 0x070e09, 1);
    const monGlow = 0.75 + 0.25 * Math.sin(this.t * 4);
    for (let i = 0; i < Math.min(4, this.state.opponentHp); i++) {
      fx.rect(195 + i * 6, 240, 4, 8, 0x7eff96, monGlow);
    }

    // Small liabilities waiver paper resting on table during menu/lobby
    if (!this.state.inMatch) {
      paperBox(fx, 114, 284, 42, 28, 0xd4ccb4);
      fx.rect(118, 289, 30, 2, 0x26201a, 0.9);
      fx.rect(118, 294, 34, 1, 0x453b31, 0.7);
      fx.rect(118, 298, 28, 1, 0x453b31, 0.7);
      fx.rect(118, 302, 32, 1, 0x453b31, 0.7);
    }

    // Ambient water droplet falling from right pipe + splash
    if (this.fx.drip.timer <= 0) {
      fx.rect(208, Math.round(this.fx.drip.y), 2, 4, 0x70a5b5, 0.72);
    }
    if (this.fx.drip.splash > 0.1) {
      const sp = 1 - this.fx.drip.splash;
      fx.rect(Math.round(206 - sp * 4), 339, 2, 1, 0xa8d1db, this.fx.drip.splash * 0.7);
      fx.rect(Math.round(210 + sp * 4), 339, 2, 1, 0xa8d1db, this.fx.drip.splash * 0.7);
    }

    // Persistent dark crimson splatter decals from live hits
    for (const s of this.fx.splatter) {
      fx.rect(s.x, s.y, s.w, s.h, 0x5c110b, 0.78);
    }

    // DEALER — authentic Paper Mario die-cut cardboard cutout with cream rim, cast shadow & Y-axis hit flutter!
    const breathing = Math.round(Math.sin(this.t * 1.7) * 1.6);
    const recoilY = -Math.round(this.fx.dealerRecoil * 12);
    const tremble = (this.state.opponentHp === 1 && this.state.inMatch) ? Math.round(Math.sin(this.t * 28) * 0.8) : 0;
    const dx = DEALER_CX + Math.round(this.state.parallaxX * 2.5) + tremble;
    const dy = DEALER_BASE_Y + breathing + recoilY;
    const hitTint = this.fx.dealerHitFlash > 0.12;
    const bodyCol = hitTint ? 0xc93628 : 0x171412;
    const coatCol = hitTint ? 0xe84a36 : 0x241e1a;
    // Paper Mario horizontal squash/flip when struck!
    const flipScale = this.fx.dealerFlip > 0 ? Math.max(0.28, Math.abs(Math.cos(this.fx.dealerFlip * Math.PI * 2))) : 1;
    const sw = (w) => Math.max(4, Math.round(w * flipScale));
    const sx = (cx, w) => Math.round(cx - sw(w) / 2);

    if (this.state.inMatch || this.state.opponentPresent) {
      // Old badass hooded trenchcoat Dealer (restored!)
      paperBox(fx, sx(dx, 92), dy - 44, sw(92), 46, bodyCol);
      fx.rect(sx(dx, 76), dy - 50, sw(76), 12, coatCol, 1);
      fx.rect(sx(dx, 76), dy - 50, sw(76), 2, hitTint ? 0xffa68a : 0x56493b, 0.85);
      fx.rect(sx(dx, 32), dy - 48, sw(32), 18, PAPER_INK, 1);
      // Hooded head silhouette
      paperBox(fx, sx(dx, 40), dy - 94, sw(40), 44, bodyCol);
      fx.rect(sx(dx, 32), dy - 99, sw(32), 6, hitTint ? 0xffa68a : 0x56493b, 0.88);
      fx.rect(sx(dx, 30), dy - 86, sw(30), 30, hitTint ? 0xe84a36 : 0x29211c, 1);
      if (flipScale > 0.45) {
        const blink = (this.t % 4.7) > 4.56;
        fx.rect(dx - 11, dy - 75, 8, 6, 0x050404, 1);
        fx.rect(dx + 3, dy - 75, 8, 6, 0x050404, 1);
        if (!blink) {
          const pupilShift = Math.round(this.fx.gunAim * 1.4);
          const eyeCol = this.state.opponentHp <= 1 || hitTint ? 0xe84a36 : this.state.myTurn ? 0xd9a44a : 0xffd27a;
          fx.rect(dx - 8, dy - 74 + pupilShift, 3, 3, eyeCol, 1);
          fx.rect(dx + 5, dy - 74 + pupilShift, 3, 3, eyeCol, 1);
        }
        fx.rect(dx - 8, dy - 62, 16, 2, 0x080707, 1);
      }

      // Cuffed chain bars on Dealer
      if (this.state.opponentCuffed) {
        paperBox(fx, dx - 38, TABLE_TOP_Y - 11, 18, 6, 0x7f8a94);
        paperBox(fx, dx + 20, TABLE_TOP_Y - 11, 18, 6, 0x7f8a94);
        fx.rect(dx - 20, TABLE_TOP_Y - 9, 40, 3, 0xb8c2cc, 1);
      }

      // Dealer die-cut hands reaching down to pick up shotgun OR reload!
      let lhX = dx - 40, lhY = TABLE_TOP_Y - 3;
      let rhX = dx + 25, rhY = TABLE_TOP_Y - 3;
      if (this.fx.shotSeq && this.fx.shotSeq.actor === 'dealer') {
        const p = this.fx.shotSeq.age / this.fx.shotSeq.dur;
        const grab = p < 0.25 ? p / 0.25 : p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
        lhX = Math.round(lhX + (dx - 18 - lhX) * grab);
        lhY = Math.round(lhY + (280 - lhY) * grab);
        rhX = Math.round(rhX + (dx + 4 - rhX) * grab);
        rhY = Math.round(rhY + (266 - rhY) * grab);
      } else if (this.fx.reloadSeq) {
        const p = this.fx.reloadSeq.age / this.fx.reloadSeq.dur;
        const lift = p < 0.16 ? p / 0.16 : p > 0.84 ? Math.max(0, 1 - (p - 0.84) / 0.16) : 1;
        lhX = Math.round(lhX + (dx - 24 - lhX) * lift);
        lhY = Math.round(lhY + (278 - lhY) * lift);
        rhX = Math.round(rhX + (dx + 16 + Math.sin(p * Math.PI * 8) * 10 - rhX) * lift);
        rhY = Math.round(rhY + (276 - rhY) * lift);
      } else if (this.fx.itemAnim && this.fx.itemAnim.actor === 'dealer') {
        const p = this.fx.itemAnim.age / this.fx.itemAnim.dur;
        const lift = Math.sin(p * Math.PI);
        rhY = Math.round(rhY - lift * 22);
        rhX = Math.round(rhX - lift * 18);
      }
      paperBox(fx, lhX, lhY, 14, 10, hitTint ? 0xe84a36 : 0x3a2b24);
      paperBox(fx, rhX, rhY, 14, 10, hitTint ? 0xe84a36 : 0x3a2b24);
    } else {
      // Die-cut empty chair on menu/lobby
      paperBox(fx, dx - 26, TABLE_TOP_Y - 64, 52, 64, 0x161412, 0x5c5346);
    }

    // SHOTGUN — Paper Mario die-cut cutout with smooth pickup, vertical aim & sawed-off mode
    const gx = 135 + Math.round(this.state.parallaxX * -1.5);
    const aimOffsetY = Math.round(this.fx.gunAim * 20);
    const recoilShift = Math.round(this.fx.gunRecoil * 14) * (this.fx.muzzleDir >= 0 ? -1 : 1);
    const gy = 294 + aimOffsetY + recoilShift;
    const isSawed = this.state.sawActive;
    const barrelLen = isSawed ? 30 : 54;
    const pumpShift = Math.round(Math.sin(this.fx.pumpSlide * Math.PI) * -9);

    if (Math.abs(this.fx.gunAim) > 0.42) {
      const pointingDown = this.fx.gunAim > 0;
      const bY = pointingDown ? gy + 4 : gy - 34;
      const sY = pointingDown ? gy - 18 : gy + 8;
      paperBox(fx, gx - 5, sY, 10, 18, 0x59361f);
      paperBox(fx, gx - 6, gy - 8, 12, 16, 0x323840);
      paperBox(fx, gx - 4, bY, 8, isSawed ? 22 : 34, 0x545d66);
      fx.rect(gx - 3, pointingDown ? bY + (isSawed ? 19 : 31) : bY, 6, 3, 0x050404, 1);
      // Tension exclamation lines while aiming!
      if (this.fx.shotSeq && !this.fx.shotSeq.fired) {
        const wob = Math.round(Math.sin(this.t * 36) * 2);
        fx.rect(gx - 16 + wob, gy - 18, 4, 2, 0xffe49e, 0.9);
        fx.rect(gx + 12 - wob, gy - 18, 4, 2, 0xffe49e, 0.9);
      }
    } else {
      paperBox(fx, gx - 44, gy - 2, 24, 11, 0x59361f);
      paperBox(fx, gx - 20, gy - 5, 28, 13, 0x323840);
      const portCol = this.state.knownShell === 'live' ? 0xe84a36 : this.state.knownShell === 'blank' ? 0x5893a3 : 0x0a0b0d;
      fx.rect(gx - 11, gy - 2, 11, 5, portCol, 1);
      paperBox(fx, gx + 11 + pumpShift, gy + 1, 18, 7, 0x7d4e2d);
      paperBox(fx, gx + 8, gy - 5, barrelLen, 5, 0x545d66);
      fx.rect(gx + 8, gy, barrelLen, 3, 0x1b1e22, 1);
      if (!isSawed) fx.rect(gx + 8 + barrelLen - 3, gy - 7, 2, 2, 0xd9a44a, 1);
      if (isSawed) fx.rect(gx + 8 + barrelLen - 2, gy - 5, 2, 8, 0xe8dec6, 1);
    }

    // 1 & 2. RELOAD SEQUENCE: shells drop into view showing Live/Blank mix, then fly into chamber!
    if (this.fx.reloadSeq) {
      const rq = this.fx.reloadSeq;
      const total = rq.total;
      const startX = 135 - (total * 11) / 2;
      for (let i = 0; i < total; i++) {
        const isLive = i < rq.live;
        const col = isLive ? 0xc93628 : 0x4d7885;
        if (rq.age < 0.95) {
          // Drop down & bounce into preview line above shotgun
          const drop = Math.min(1, rq.age / 0.45);
          const bounce = Math.sin(drop * Math.PI) * 10;
          const sy = Math.round(180 + drop * 66 - bounce);
          paperBox(fx, Math.round(startX + i * 11), sy, 8, 12, col);
          fx.rect(Math.round(startX + i * 11), sy + 9, 8, 3, 0xd9a44a, 1);
        } else {
          // Fly one-by-one into shotgun receiver port!
          const slotStart = 0.95 + i * (0.95 / total);
          const prog = clamp((rq.age - slotStart) / 0.28, 0, 1);
          if (prog < 1) {
            const fxX = startX + i * 11;
            const sx = fxX + (gx - 6 - fxX) * prog;
            const sy = 246 + (gy - 2 - 246) * prog - Math.sin(prog * Math.PI) * 18;
            paperBox(fx, Math.round(sx), Math.round(sy), 8, 11, col);
          }
        }
      }
      if (rq.age > 1.85 && rq.age < 2.15) {
        paperBox(fx, gx - 10, gy - 14, 24, 6, 0xffe49e);
      }
    }

    // 3. REMATCH: golden storybook banner flash
    if (this.fx.rematchSeq) {
      const a = Math.sin((this.fx.rematchSeq.age / this.fx.rematchSeq.dur) * Math.PI);
      fx.rect(0, 0, W, H, 0xd9a44a, a * 0.18);
    }

    // 5. EXTRA TURN / CUFF SKIP rings after shot
    if (this.fx.shotSeq && this.fx.shotSeq.fired) {
      const p = (this.fx.shotSeq.age - 0.72) / 1.1;
      if (this.fx.shotSeq.keepTurn && p < 1) {
        const rx = 135 + Math.cos(p * Math.PI * 3) * 24;
        const ry = (this.fx.shotSeq.actor === 'dealer' ? 220 : 322) - p * 18;
        paperBox(fx, Math.round(rx) - 4, Math.round(ry) - 4, 8, 8, 0xd9a44a);
      }
    }

    // 6..11. ITEM CUTOUT ANIMATIONS (slow, bold, handcrafted Paper Mario props!)
    if (this.fx.itemAnim) {
      const ia = this.fx.itemAnim;
      const p = ia.age / ia.dur;
      const pop = Math.sin(Math.min(1, p * 1.15) * Math.PI);
      if (ia.type === 'magnifying_glass') {
        const lx = ia.actor === 'dealer' ? 135 : gx - 24 + p * 38;
        const ly = ia.actor === 'dealer' ? 210 : gy - 10 - pop * 12;
        paperBox(fx, Math.round(lx) - 13, Math.round(ly) - 13, 26, 26, 0x1a3842);
        // Inside lens: show ACTUAL shell color ONLY for self peek!
        if (ia.actor === 'self' && ia.shell && p > 0.22 && p < 0.88) {
          const scol = ia.shell === 'live' ? 0xe84a36 : 0x5893a3;
          paperBox(fx, Math.round(lx) - 5, Math.round(ly) - 7, 10, 14, scol);
          fx.rect(Math.round(lx) - 5, Math.round(ly) + 3, 10, 4, 0xd9a44a, 1);
        } else {
          fx.rect(Math.round(lx) - 4, Math.round(ly) - 4, 8, 8, 0xe8dec6, 0.55);
        }
        // Handle
        paperBox(fx, Math.round(lx) + 12, Math.round(ly) + 12, 6, 12, 0x7d4e2d);
      } else if (ia.type === 'saw') {
        const sx = gx + 36;
        const sy = gy - 20 + Math.sin(p * Math.PI * 8) * 10;
        paperBox(fx, sx - 3, Math.round(sy), 6, 28, 0xb8c2cc);
        fx.rect(sx - 5, Math.round(sy) - 6, 10, 8, 0x7d4e2d, 1);
      } else if (ia.type === 'cigarettes') {
        const cy = ia.actor === 'dealer' ? 222 : 322;
        paperBox(fx, 126, cy, 20, 6, 0xe8dec6);
        fx.rect(126, cy, 6, 6, 0xb87a2a, 1);
        fx.rect(144, cy, 4, 6, 0xe84a36, 0.7 + 0.3 * Math.sin(this.t * 18));
        // Bouncing "+1" paper heart badge
        const hy = Math.round(cy - 14 - p * 26);
        paperBox(fx, 128, hy, 14, 14, 0xe84a36);
        fx.rect(134, hy + 3, 2, 8, 0xfff8dc, 1);
        fx.rect(131, hy + 6, 8, 2, 0xfff8dc, 1);
      } else if (ia.type === 'handcuffs') {
        const dropY = (ia.actor === 'dealer' ? 314 : 244) - (1 - Math.min(1, p * 2.2)) * 60;
        paperBox(fx, 106, Math.round(dropY), 18, 14, 0x7f8a94);
        paperBox(fx, 146, Math.round(dropY), 18, 14, 0x7f8a94);
        fx.rect(124, Math.round(dropY) + 5, 22, 4, 0xc3cbd4, 1);
      } else if (ia.type === 'beer') {
        const by = Math.round((ia.actor === 'dealer' ? 226 : 310) - pop * 28);
        paperBox(fx, 92, by, 10, 20, 0x6f341b);
        fx.rect(94, by - 5, 6, 5, 0xd9a44a, 1);
        fx.rect(93, by + 7, 8, 6, 0xe8dec6, 1);
      }
    }

    // Severed tumbling barrel tip after Saw
    if (this.fx.severedBarrel) {
      const sb = this.fx.severedBarrel;
      paperBox(fx, Math.round(sb.x), Math.round(sb.y), 20, 6, 0x545d66);
    }

    // Paper-Mario comic starburst flash on LIVE shot!
    if (this.fx.muzzleFlash > 0.05) {
      const a = this.fx.muzzleFlash;
      const fxX = gx;
      const fxY = this.fx.muzzleDir > 0 ? 320 : this.fx.muzzleDir < 0 ? 250 : gy;
      const s1 = Math.round(32 * a);
      const s2 = Math.round(20 * a);
      paperBox(fx, fxX - s1, fxY - s2, s1 * 2, s2 * 2, 0xff9b42, 0xe84a36);
      fx.rect(fxX - s2, fxY - s1 / 2, s2 * 2, s1, 0xfff8dc, a);
    }

    // Ejected shells
    for (const s of this.fx.ejectShells) {
      const col = s.type === 'live' ? 0xc93628 : 0x4d7885;
      paperBox(fx, Math.round(s.x) - 3, Math.round(s.y) - 4, 7, 9, col);
      fx.rect(Math.round(s.x) - 3, Math.round(s.y) + 2, 7, 3, 0xd9a44a, 1);
    }

    // Confetti paper scraps
    for (const c of this.fx.confetti) {
      fx.rect(Math.round(c.x), Math.round(c.y), c.w, c.h, c.color, 1 - c.age / c.life);
    }

    // Sparks, smoke & dust
    for (const sp of this.fx.sparks) fx.rect(Math.round(sp.x), Math.round(sp.y), 2, 2, sp.color, 1 - sp.age / sp.life);
    for (const p of this.fx.smokePuffs) {
      const sz = Math.round(p.r * 2);
      fx.rect(Math.round(p.x - p.r), Math.round(p.y - p.r), sz, sz, 0x9b9488, (1 - p.age / p.life) * 0.44);
    }
    for (const d of this.fx.dustMotes) {
      fx.rect(Math.round(d.x), Math.round(d.y), d.size, d.size, 0xf2dfc0, 0.25 + 0.2 * Math.sin(this.t * 2 + d.phase));
    }

    // Shotgun ready subtle amber glint on player's turn
    if (this.state.inMatch && this.state.myTurn && !this.fx.shotSeq && !this.fx.reloadSeq) {
      const pulse = 0.25 + 0.2 * Math.sin(this.t * 4.5);
      fx.rect(gx - 22, gy - 7, 32, 1, 0xffe49e, pulse);
    }

    // Low HP / live hit red pulse
    const lowHpPulse = this.state.inMatch && this.state.selfHp === 1 ? 0.08 + 0.06 * Math.sin(this.t * 4.5) : 0;
    const redA = Math.max(this.fx.redPulse * 0.24, lowHpPulse);
    if (redA > 0.01) fx.rect(0, 0, W, H, 0x9c1e14, redA);

    // Brief blinding impact flash frame on live blast
    if (this.fx.impactFlash > 0.04) {
      fx.rect(0, 0, W, H, 0xfff3d6, this.fx.impactFlash * 0.38);
    }

    // Juicy floating pixel badges (-1, -2, CLICK)
    for (const pp of this.fx.popups) {
      const a = 1 - Math.max(0, (pp.age - 0.45) / (pp.life - 0.45));
      const x = Math.round(pp.x);
      const y = Math.round(pp.y);
      if (pp.kind === 'dmg1' || pp.kind === 'dmg2') {
        const bw = pp.kind === 'dmg2' ? 24 : 18;
        const bh = pp.kind === 'dmg2' ? 14 : 12;
        fx.rect(x - bw / 2 + 1, y + 2, bw, bh, 0x050404, a * 0.6);
        fx.rect(x - bw / 2, y, bw, bh, pp.kind === 'dmg2' ? 0xff9b42 : 0xe84a36, a);
        // Minus bar + digit pixel glyph
        fx.rect(x - 6, y + Math.floor(bh / 2) - 1, 5, 2, 0xfff8dc, a);
        if (pp.kind === 'dmg2') {
          fx.rect(x + 1, y + 3, 6, 2, 0xfff8dc, a);
          fx.rect(x + 5, y + 5, 2, 2, 0xfff8dc, a);
          fx.rect(x + 1, y + 6, 6, 2, 0xfff8dc, a);
          fx.rect(x + 1, y + 8, 2, 2, 0xfff8dc, a);
          fx.rect(x + 1, y + 9, 6, 2, 0xfff8dc, a);
        } else {
          fx.rect(x + 2, y + 3, 2, 6, 0xfff8dc, a);
          fx.rect(x + 1, y + 8, 4, 2, 0xfff8dc, a);
        }
      } else if (pp.kind === 'blank') {
        fx.rect(x - 16, y, 32, 8, 0x1b2b30, a * 0.85);
        fx.rect(x - 14, y + 2, 28, 1, 0x70a5b5, a);
        fx.rect(x - 10, y + 5, 20, 1, 0xdceef2, a * 0.9);
      }
    }
  }

  render() {
    const flick = this._lampFlicker();
    // Spotlight subtly leans toward whoever holds the turn!
    const turnBias = this.state.inMatch ? (this.state.myTurn ? -4 : 4) : 0;
    const swing = Math.sin(this.t * 1.1) * 7 + turnBias;
    const lampX = Math.round(LAMP_ANCHOR.x + swing + this.state.parallaxX * 3);
    const lampY = Math.round(LAMP_BASE_Y + this.state.parallaxY * 2);

    if (this.mode === 'webgl2') {
      try {
        const r = this.renderer;
        const shakeX = this.fx.shake > 0 ? Math.round((Math.random() - 0.5) * this.fx.shake * 11) : 0;
        const shakeY = this.fx.shake > 0 ? Math.round((Math.random() - 0.5) * this.fx.shake * 9) : 0;
        r.setScreenShake(shakeX, shakeY);
        r.begin(this.cam, this.t);
        r.addLight({ kind: 'spot', x: lampX, y: lampY + 2, dir: Math.PI / 2, spread: 0.78, radius: 280, intensity: 1.75 * flick, color: LAMP_COLOR });
        r.addLight({ kind: 'point', x: 74, y: 112, radius: 115, intensity: 0.5, color: COLD_MOON });
        r.addLight({ kind: 'point', x: 135, y: 282, radius: 145, intensity: 0.65 * flick, color: LAMP_COLOR });
        if (this.fx.muzzleFlash > 0.05) r.addLight({ kind: 'point', x: 135, y: 274, radius: 310, intensity: 2.9 * this.fx.muzzleFlash, color: FLASH_COLOR });
        if (this.state.inMatch && this.state.selfHp <= 1) r.addLight({ kind: 'point', x: 135, y: 120, radius: 195, intensity: 0.5 + 0.25 * Math.sin(this.t * 4.5), color: RED_ALARM });
        // Phosphor-green CRT monitor glow bounce on back-right table corner
        r.addLight({ kind: 'point', x: 207, y: 244, radius: 56, intensity: 0.42, color: hexToLinear(0x5dff7c) });
        this._drawDynamicSprites(r.fx, lampX, lampY);
        r.end();
      } catch (err) {
        console.warn('[scene] WebGL2 render failed, switching to 2D fallback:', err && err.message ? err.message : err);
        this._switchToFallback2D();
      }
    } else if (this.ctx2d) {
      const ctx = this.ctx2d;
      const toHex = (c) => '#' + c.toString(16).padStart(6, '0');
      const fx2d = {
        rect: (x, y, w, h, color, alpha = 1) => {
          ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = toHex(color);
          ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); ctx.restore();
        },
        line: (x0, y0, x1, y1, width, color, alpha = 1) => {
          ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = toHex(color); ctx.lineWidth = width;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore();
        },
      };
      ctx.save();
      if (this.fx.shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * this.fx.shake * 10), Math.round((Math.random() - 0.5) * this.fx.shake * 8));
      // Room shell — deep burgundy-shadowed brick walls + olive-green painted tabletop!
      ctx.fillStyle = '#090506'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#221314';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(42, 82); ctx.lineTo(42, 248); ctx.lineTo(0, 382); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(228, 82); ctx.lineTo(228, 248); ctx.lineTo(W, 382); ctx.closePath(); ctx.fill();
      // Pitch-black shadow alcove behind Dealer flanked by gritty brick
      ctx.fillStyle = '#2b1817'; ctx.fillRect(42, 82, 186, 166);
      ctx.fillStyle = '#070405'; ctx.fillRect(72, 108, 126, 140);
      ctx.fillStyle = '#180d0e';
      for (let by = 82; by < 180; by += 12) ctx.fillRect(42, by, 186, 1);
      // Retro audio/tape rack silhouette on left edge
      fx2d.rect(4, 178, 38, 96, 0x161212);
      fx2d.rect(10, 192, 24, 24, 0x262020);
      fx2d.rect(14, 196, 16, 16, 0x090808);
      fx2d.rect(10, 224, 24, 8, 0x3b3532);
      // Floor
      ctx.fillStyle = '#120a0b'; ctx.beginPath(); ctx.moveTo(42, 248); ctx.lineTo(228, 248); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
      // Overhead warm spotlight cone
      const grad = ctx.createRadialGradient(lampX, 118, 8, lampX, 240, 220);
      grad.addColorStop(0, `rgba(245, 196, 104, ${0.38 * flick})`); grad.addColorStop(0.55, `rgba(180, 140, 72, ${0.12 * flick})`); grad.addColorStop(1, 'rgba(10, 6, 7, 0)');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
      // Iconic worn olive-green tabletop!
      ctx.fillStyle = '#3e4f34'; ctx.beginPath(); ctx.moveTo(48, TABLE_TOP_Y); ctx.lineTo(222, TABLE_TOP_Y); ctx.lineTo(258, TABLE_BOT_Y); ctx.lineTo(12, TABLE_BOT_Y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#314029'; ctx.beginPath(); ctx.moveTo(76, TABLE_TOP_Y + 12); ctx.lineTo(194, TABLE_TOP_Y + 12); ctx.lineTo(218, TABLE_BOT_Y - 14); ctx.lineTo(52, TABLE_BOT_Y - 14); ctx.closePath(); ctx.fill();
      fx2d.rect(12, TABLE_BOT_Y, 246, 13, 0x1e2619);
      fx2d.rect(24, TABLE_BOT_Y + 13, 15, H - TABLE_BOT_Y - 13, 0x181a18);
      fx2d.rect(231, TABLE_BOT_Y + 13, 15, H - TABLE_BOT_Y - 13, 0x181a18);
      this._drawDynamicSprites(fx2d, lampX, lampY);
      ctx.restore();
    }
  }
}

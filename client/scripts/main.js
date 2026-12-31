// BUCKSHOT — Main Client Controller
// Connects Socket.IO authoritative multiplayer, Pixelcore WebGL2 scene,
// custom 3D paper tilt controller, procedural Web Audio, and mobile HUD.

import { BuckshotScene } from './scene.js';
import { SoundEngine } from './audio.js';
import { ITEM_META, UI_ICONS } from './icons.js';

const SESSION_KEY = 'buckshot_session_v1';
const NAME_KEY = 'buckshot_player_name_v1';

const $ = (id) => document.getElementById(id);

const els = {
  connBanner: $('conn-banner'),
  toast: $('toast'),
  stage3d: $('stage-3d'),
  canvas: $('room-canvas'),
  btnExitMatch: $('btn-exit-match'),
  btnMute: $('btn-mute'),

  // Screens
  screenMenu: $('screen-menu'),
  screenJoin: $('screen-join'),
  screenLobby: $('screen-lobby'),
  screenMatch: $('screen-match'),

  // Menu
  inputName: $('input-name'),
  btnOpenCreate: $('btn-open-create'),
  btnOpenJoin: $('btn-open-join'),
  btnDevSolo: $('btn-dev-solo'),
  btnOpenRules: $('btn-open-rules'),
  btnOpenSettings: $('btn-open-settings'),
  menuError: $('menu-error'),

  // Join
  inputJoinCode: $('input-join-code'),
  btnJoinSubmit: $('btn-join-submit'),
  btnJoinBack: $('btn-join-back'),
  joinError: $('join-error'),

  // Lobby
  lobbyCode: $('lobby-code'),
  lobbyRoleLabel: $('lobby-role-label'),
  lobbyQr: $('lobby-qr'),
  lobbyUrl: $('lobby-url'),
  btnCopyCode: $('btn-copy-code'),
  btnCopyLink: $('btn-copy-link'),
  lobbySlots: $('lobby-slots'),
  btnReady: $('btn-ready'),
  btnLeaveLobby: $('btn-leave-lobby'),
  lobbyError: $('lobby-error'),

  // Match HUD
  oppBar: $('opp-bar'),
  oppName: $('opp-name'),
  oppCuff: $('opp-cuff'),
  oppHp: $('opp-hp'),
  oppItems: $('opp-items'),
  myBar: $('my-bar'),
  myName: $('my-name'),
  myCuff: $('my-cuff'),
  myHp: $('my-hp'),
  myItems: $('my-items'),
  eventBanner: $('event-banner'),
  shellMystery: $('shell-mystery'),
  sawChip: $('saw-chip'),
  turnChip: $('turn-chip'),
  btnShootOpp: $('btn-shoot-opp'),
  btnShootSelf: $('btn-shoot-self'),

  // Modals
  modalSolo: $('modal-solo'),
  btnCloseSolo: $('btn-close-solo'),
  modalRules: $('modal-rules'),
  rulesItems: $('rules-items'),
  btnCloseRules: $('btn-close-rules'),
  modalSettings: $('modal-settings'),
  volMaster: $('vol-master'),
  volSfx: $('vol-sfx'),
  volAmb: $('vol-amb'),
  valMaster: $('val-master'),
  valSfx: $('val-sfx'),
  valAmb: $('val-amb'),
  btnMotionEnable: $('btn-motion-enable'),
  btnCloseSettings: $('btn-close-settings'),
  modalGameOver: $('modal-gameover'),
  gameoverTitle: $('gameover-title'),
  gameoverSub: $('gameover-sub'),
  btnRematch: $('btn-rematch'),
  btnGameOverMenu: $('btn-gameover-menu'),
};

const sound = new SoundEngine();
let scene = {
  start() {},
  setParallax() {},
  syncState() {},
  triggerReload() {},
  triggerRematch() {},
  triggerShot() {},
  triggerEject() {},
  triggerItemFx() {},
};
try {
  scene = new BuckshotScene(els.canvas);
  scene.start();
} catch (err) {
  console.warn('[main] Scene init skipped:', err);
}

// App state
let roomState = null;
let serverInfo = null;
let lastSeqProcessed = -1;
let actionBusy = false;
let toastTimer = null;
let bannerTimer = null;
let prevHp = [4, 4];

// Dev Mode (Solo vs Dealer bot) local engine state
let devMode = false;
let devDifficulty = 'normal'; // 'easy' | 'normal' | 'hard'
let devState = null;
let devBotTimer = null;

const DEV_ITEMS = ['magnifying_glass', 'cigarettes', 'handcuffs', 'beer', 'saw'];
const DEV_PRESETS = [[1, 1], [1, 2], [2, 1], [2, 2], [2, 3], [3, 2], [3, 3]];

function devRand(n) { return Math.floor(Math.random() * n); }
function devShuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = devRand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function devGenShells() {
  const [l, b] = DEV_PRESETS[devRand(DEV_PRESETS.length)];
  return devShuffle([...Array(l).fill('live'), ...Array(b).fill('blank')]);
}
function devDealItems(g) {
  for (let s = 0; s < 2; s++) {
    const space = 8 - g.items[s].length;
    const count = Math.min(2, space);
    for (let i = 0; i < count; i++) g.items[s].push(DEV_ITEMS[devRand(DEV_ITEMS.length)]);
  }
}
function devSyncUI() {
  if (!devMode || !devState) return;
  const live = devState.shells.filter((s) => s === 'live').length;
  const blank = devState.shells.length - live;
  const state = {
    code: 'DEV001',
    status: devState.phase === 'gameover' ? 'gameover' : 'playing',
    youSeat: 0,
    players: [
      { seat: 0, name: getPlayerName(), connected: true, ready: true },
      { seat: 1, name: 'DEALER', connected: true, ready: true },
    ],
    game: {
      phase: devState.phase,
      roundNumber: 1,
      loadNumber: devState.loadNumber,
      maxHp: 4,
      turn: devState.turn,
      sawActive: devState.sawActive,
      handcuffed: [devState.handcuffed[0], devState.handcuffed[1]],
      hp: [devState.hp[0], devState.hp[1]],
      items: [devState.items[0].slice(), devState.items[1].slice()],
      shells: { live, blank, total: devState.shells.length },
      winner: devState.winner,
      seq: devState.seq,
      knownCurrentShell: devState.known[0],
      rematchReady: [false, false],
    },
  };
  applyRoomState(state);
}
function devReload(g) {
  g.loadNumber += 1;
  g.shells = devGenShells();
  g.sawActive = false;
  g.known = [null, null];
  devDealItems(g);
  g.seq += 1;
  const live = g.shells.filter((s) => s === 'live').length;
  const blank = g.shells.length - live;
  sound.reload();
  const total = live + blank;
  for (let i = 0; i < total; i++) {
    setTimeout(() => sound.shellClink(i), 950 + i * Math.floor(950 / Math.max(1, total)));
  }
  scene.triggerReload(live, blank, g.loadNumber === 1);
  showBanner(`LOAD: ${live} LIVE • ${blank} BLANK`, '', 3200);
}
function startDevSolo(difficulty = devDifficulty) {
  devDifficulty = difficulty || 'normal';
  clearTimeout(devBotTimer);
  devMode = true;
  prevHp = [4, 4];
  lastSeqProcessed = -1;
  devState = {
    phase: 'playing',
    loadNumber: 0,
    turn: 0,
    sawActive: false,
    handcuffed: [false, false],
    hp: [4, 4],
    items: [[], []],
    shells: [],
    winner: null,
    seq: 0,
    known: [null, null],
  };
  devReload(devState);
  devSyncUI();
}
function devEndIfZero(g) {
  if (g.hp[0] <= 0) { g.hp[0] = 0; g.phase = 'gameover'; g.winner = 1; return true; }
  if (g.hp[1] <= 0) { g.hp[1] = 0; g.phase = 'gameover'; g.winner = 0; return true; }
  return false;
}
function devApplyShot(actor, target) {
  const g = devState;
  if (!g || g.phase !== 'playing' || g.turn !== actor) return;
  const opp = 1 - actor;
  const victim = target === 'self' ? actor : opp;
  const shell = g.shells.shift();
  const isLive = shell === 'live';
  const wasSawed = g.sawActive;
  const dmg = isLive ? (wasSawed ? 2 : 1) : 0;
  g.sawActive = false;
  g.known = [null, null];
  if (dmg > 0) g.hp[victim] = Math.max(0, g.hp[victim] - dmg);

  const shooter = actor === 0 ? 'YOU' : 'DEALER';
  const tgt = target === 'self' ? 'SELF' : actor === 0 ? 'DEALER' : 'YOU';
  let msg = `${shooter} → ${tgt}: ${shell.toUpperCase()}`;
  if (isLive) msg += ` (-${dmg} HP)`;
  else if (target === 'self') msg += ' • EXTRA TURN';

  const ended = devEndIfZero(g);
  let keep = false;
  let skipped = false;
  if (!ended) {
    keep = target === 'self' && !isLive;
    if (!keep) {
      if (g.handcuffed[opp]) {
        g.handcuffed[opp] = false;
        g.turn = actor;
        skipped = true;
        msg += ' • CUFF SKIP';
      } else {
        g.turn = opp;
      }
    }
  }
  scene.triggerShot({ actorIsSelf: actor === 0, towardsSelf: victim === 0, isLive, wasSawed, keepTurn: keep, skipped });
  sound.aimTension();
  setTimeout(() => {
    if (isLive) {
      sound.shotLive(wasSawed);
      sound.haptic(wasSawed ? [90, 40, 120] : 85);
      if (victim === 0) triggerHudShake();
    } else {
      sound.shotBlank();
      sound.haptic(24);
    }
  }, 720);
  setTimeout(() => sound.eject(), 1020);
  showBanner(`${shooter} aiming at ${tgt}...`, '', 680);
  setTimeout(() => showBanner(msg, isLive ? 'live' : 'blank', 2600), 720);
  g.seq += 1;
  if (!ended && g.shells.length === 0) {
    setTimeout(() => {
      if (!devMode || !devState || devState.phase !== 'playing') return;
      devReload(devState);
      devSyncUI();
      if (devState.turn === 1) scheduleDevBot();
    }, 2400);
  }
  setTimeout(() => devSyncUI(), 780);
  if (!ended && g.shells.length > 0 && g.turn === 1) scheduleDevBot();
}
function devApplyItem(actor, item, idx) {
  const g = devState;
  if (!g || g.phase !== 'playing' || g.turn !== actor) return false;
  const inv = g.items[actor];
  const i = (Number.isInteger(idx) && inv[idx] === item) ? idx : inv.indexOf(item);
  if (i === -1) return false;
  const opp = 1 - actor;
  const who = actor === 0 ? 'YOU' : 'DEALER';

  if (item === 'magnifying_glass') {
    inv.splice(i, 1);
    const cur = g.shells[0];
    g.known[actor] = cur;
    sound.peek();
    scene.triggerItemFx(item, { actorIsSelf: actor === 0, shell: actor === 0 ? cur : null });
    showBanner(actor === 0 ? `CHAMBER: ${cur.toUpperCase()} SHELL` : 'DEALER CHECKED CHAMBER', actor === 0 ? cur : '', 2200);
  } else if (item === 'cigarettes') {
    if (g.hp[actor] >= 4) { if (actor === 0) showToast('Already at full health.'); return false; }
    inv.splice(i, 1);
    g.hp[actor] = Math.min(4, g.hp[actor] + 1);
    sound.heal();
    scene.triggerItemFx(item, { actorIsSelf: actor === 0 });
    showBanner(`${who}: +1 HP`, '', 1500);
  } else if (item === 'handcuffs') {
    if (g.handcuffed[opp]) { if (actor === 0) showToast('Opponent already handcuffed.'); return false; }
    inv.splice(i, 1);
    g.handcuffed[opp] = true;
    sound.cuffs();
    scene.triggerItemFx(item, { actorIsSelf: actor === 0 });
    showBanner(`${who}: HANDCUFFS`, '', 1500);
  } else if (item === 'saw') {
    if (g.sawActive) { if (actor === 0) showToast('Barrel already sawed off.'); return false; }
    inv.splice(i, 1);
    g.sawActive = true;
    sound.saw();
    scene.triggerItemFx(item, { actorIsSelf: actor === 0 });
    showBanner(`${who}: BARREL SAWED (2× DMG)`, 'live', 1700);
  } else if (item === 'beer') {
    inv.splice(i, 1);
    const ejected = g.shells.shift();
    g.known = [null, null];
    scene.triggerItemFx(item, { actorIsSelf: actor === 0, ejected });
    scene.triggerEject(ejected);
    sound.reload();
    setTimeout(() => sound.eject(), 180);
    showBanner(`${who}: EJECTED ${ejected.toUpperCase()}`, ejected, 1800);
    if (g.shells.length === 0) {
      setTimeout(() => {
        if (!devMode || !devState || devState.phase !== 'playing') return;
        devReload(devState);
        devSyncUI();
        if (devState.turn === 1) scheduleDevBot();
      }, 1600);
    }
  }
  g.seq += 1;
  devSyncUI();
  return true;
}
function scheduleDevBot() {
  clearTimeout(devBotTimer);
  const delay = devDifficulty === 'hard' ? 1450 : devDifficulty === 'easy' ? 1850 : 1650;
  devBotTimer = setTimeout(() => {
    const g = devState;
    if (!devMode || !g || g.phase !== 'playing' || g.turn !== 1 || g.shells.length === 0) return;

    const live = g.shells.filter((s) => s === 'live').length;
    const ratio = live / g.shells.length;

    if (devDifficulty === 'easy') {
      // Easy: occasionally heals or peeks, mostly guesses casually
      if (g.hp[1] <= 2 && g.items[1].includes('cigarettes') && Math.random() < 0.65) {
        devApplyItem(1, 'cigarettes', -1);
        scheduleDevBot();
        return;
      }
      if (!g.known[1] && g.items[1].includes('magnifying_glass') && Math.random() < 0.45) {
        devApplyItem(1, 'magnifying_glass', -1);
        scheduleDevBot();
        return;
      }
      if (g.known[1] === 'live') { devApplyShot(1, Math.random() < 0.8 ? 'opponent' : 'self'); return; }
      if (g.known[1] === 'blank') { devApplyShot(1, Math.random() < 0.7 ? 'self' : 'opponent'); return; }
      devApplyShot(1, Math.random() < 0.55 ? 'opponent' : 'self');
      return;
    }

    if (devDifficulty === 'hard') {
      // HARD: Fair, zero-cheating optimal EV + exact shell-counting AI
      const total = g.shells.length;
      const blank = total - live;
      const inv = g.items[1];
      const has = (name) => inv.includes(name);

      // 1. Always secure lethal / info when chamber has only 1 shell left (exact count, no peeking!)
      if (total === 1) {
        if (live === 1) {
          if (!g.sawActive && has('saw') && g.hp[0] > 1) { devApplyItem(1, 'saw', -1); scheduleDevBot(); return; }
          devApplyShot(1, 'opponent');
          return;
        }
        // Only blank left: shoot self to keep turn through reload!
        devApplyShot(1, 'self');
        return;
      }

      // 2. Always heal when damaged (maximizes survival margin)
      if (g.hp[1] < 4 && has('cigarettes')) {
        devApplyItem(1, 'cigarettes', -1);
        scheduleDevBot();
        return;
      }

      // 3. Always lock down player with handcuffs before committing a shot when not already cuffed
      if (!g.handcuffed[0] && has('handcuffs') && (g.known[1] === 'live' || ratio >= 0.5)) {
        devApplyItem(1, 'handcuffs', -1);
        scheduleDevBot();
        return;
      }

      // 4. Perfect information: use magnifying glass whenever the next shell is unknown and mixed
      if (!g.known[1] && live > 0 && blank > 0 && has('magnifying_glass')) {
        devApplyItem(1, 'magnifying_glass', -1);
        scheduleDevBot();
        return;
      }

      // 5. Beer mastery: on a 1L/1B split (total === 2), ejecting resolves the final shell with 100% certainty!
      //    Also burn beer when odds are murky (0.35..0.6) and Dealer lacks a magnifying glass.
      if (!g.known[1] && has('beer') && live > 0 && blank > 0 && ((total === 2) || (ratio >= 0.35 && ratio <= 0.6))) {
        devApplyItem(1, 'beer', -1);
        scheduleDevBot();
        return;
      }

      // 6. Saw mastery: guaranteed 2 dmg on known live, or high-EV play when ratio >= 0.66
      if (!g.sawActive && has('saw') && g.hp[0] > 1 && (g.known[1] === 'live' || (!g.known[1] && ratio >= 0.66))) {
        devApplyItem(1, 'saw', -1);
        scheduleDevBot();
        return;
      }

      // 7. Known shell actions (zero mistakes)
      if (g.known[1] === 'live') { devApplyShot(1, 'opponent'); return; }
      if (g.known[1] === 'blank') { devApplyShot(1, 'self'); return; }

      // 8. Pure EV decision when unknown
      if (ratio >= 0.5) {
        devApplyShot(1, 'opponent');
      } else {
        devApplyShot(1, 'self');
      }
      return;
    }

    // Normal tactical item play
    if (g.hp[1] < 4 && g.items[1].includes('cigarettes')) {
      devApplyItem(1, 'cigarettes', -1);
      scheduleDevBot();
      return;
    }
    if (!g.known[1] && g.items[1].includes('magnifying_glass')) {
      devApplyItem(1, 'magnifying_glass', -1);
      scheduleDevBot();
      return;
    }
    if (!g.handcuffed[0] && g.items[1].includes('handcuffs')) {
      devApplyItem(1, 'handcuffs', -1);
      scheduleDevBot();
      return;
    }
    if (g.known[1] === 'live' && !g.sawActive && g.items[1].includes('saw')) {
      devApplyItem(1, 'saw', -1);
      scheduleDevBot();
      return;
    }
    if (g.known[1] === 'live') { devApplyShot(1, 'opponent'); return; }
    if (g.known[1] === 'blank') { devApplyShot(1, 'self'); return; }
    devApplyShot(1, ratio >= 0.5 ? 'opponent' : 'self');
  }, delay);
}

// Populate static icons & rules
function initStaticUi() {
  els.oppCuff.innerHTML = `${UI_ICONS.cuff} CUFFED`;
  els.myCuff.innerHTML = `${UI_ICONS.cuff} CUFFED`;
  updateMuteIcon();

  const savedName = localStorage.getItem(NAME_KEY);
  if (savedName) els.inputName.value = savedName;

  // Populate How-to-Play item legend
  els.rulesItems.innerHTML = Object.entries(ITEM_META)
    .map(
      ([, meta]) => `
      <div class="rule-item">
        ${meta.svg}
        <div><strong>${meta.label} (${meta.short}):</strong> ${meta.desc}</div>
      </div>`
    )
    .join('');

  // Sync audio sliders
  els.volMaster.value = Math.round(sound.settings.master * 100);
  els.valMaster.textContent = `${els.volMaster.value}%`;
  els.volSfx.value = Math.round(sound.settings.sfx * 100);
  els.valSfx.textContent = `${els.volSfx.value}%`;
  els.volAmb.value = Math.round(sound.settings.ambience * 100);
  els.valAmb.textContent = `${els.volAmb.value}%`;
}

function updateMuteIcon() {
  els.btnMute.innerHTML = sound.settings.muted ? UI_ICONS.soundOff : UI_ICONS.soundOn;
  els.btnMute.setAttribute('aria-label', sound.settings.muted ? 'Unmute sound' : 'Mute sound');
}

// Fetch LAN/hotspot URL info only when running against local Node server
if (typeof window.io === 'function') {
  fetch('/api/info')
    .then((r) => (r.ok ? r.json() : null))
    .then((info) => {
      if (!info) return;
      serverInfo = info;
      if (roomState && roomState.status === 'waiting') {
        updateLobbyQr(roomState.code);
      }
    })
    .catch(() => {});
}

// Unlock Web Audio on first user interaction
const unlockOnce = () => {
  sound.unlock();
  window.removeEventListener('pointerdown', unlockOnce);
  window.removeEventListener('keydown', unlockOnce);
};
window.addEventListener('pointerdown', unlockOnce, { passive: true });
window.addEventListener('keydown', unlockOnce, { passive: true });

// ---------------------------------------------------------------------
// Custom Paper 3D Tilt Controller (pointer/touch + mobile gyroscope)
// ---------------------------------------------------------------------
let targetTiltX = 0;
let targetTiltY = 0;
let curTiltX = 0;
let curTiltY = 0;
const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function setTargetTilt(nx, ny) {
  if (reduceMotion) return;
  const cx = Math.max(-1, Math.min(1, nx));
  const cy = Math.max(-1, Math.min(1, ny));
  targetTiltY = cx * 5.2;
  targetTiltX = -cy * 4.4;
  scene.setParallax(cx, cy);
}

function tiltLoop() {
  if (!reduceMotion) {
    curTiltX += (targetTiltX - curTiltX) * 0.1;
    curTiltY += (targetTiltY - curTiltY) * 0.1;
    document.documentElement.style.setProperty('--tilt-x', `${curTiltX.toFixed(2)}deg`);
    document.documentElement.style.setProperty('--tilt-y', `${curTiltY.toFixed(2)}deg`);
    document.documentElement.style.setProperty('--par-x', `${(-curTiltY * 1.4).toFixed(1)}px`);
    document.documentElement.style.setProperty('--par-y', `${(curTiltX * 1.2).toFixed(1)}px`);
  }
  requestAnimationFrame(tiltLoop);
}
tiltLoop();

window.addEventListener(
  'pointermove',
  (e) => {
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    setTargetTilt(nx, ny);
  },
  { passive: true }
);

function attachGyroListener() {
  window.addEventListener(
    'deviceorientation',
    (e) => {
      if (e.gamma === null || e.beta === null) return;
      const nx = Math.max(-1, Math.min(1, e.gamma / 28));
      const ny = Math.max(-1, Math.min(1, (e.beta - 48) / 28));
      setTargetTilt(nx, ny);
    },
    { passive: true }
  );
}

// Auto-attach on Android/non-permission devices
if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission !== 'function') {
  attachGyroListener();
}

els.btnMotionEnable.addEventListener('click', async () => {
  sound.click();
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    try {
      const res = await DeviceOrientationEvent.requestPermission();
      if (res === 'granted') {
        attachGyroListener();
        showToast('3D Tilt enabled');
      } else {
        showToast('Tilt permission denied');
      }
    } catch {
      showToast('Tilt unavailable');
    }
  } else {
    showToast('Tilt active when supported');
  }
});

// ---------------------------------------------------------------------
// UI helpers
// ---------------------------------------------------------------------
function triggerHudShake() {
  els.screenMatch.classList.remove('hud-shake');
  void els.screenMatch.offsetWidth;
  els.screenMatch.classList.add('hud-shake');
  setTimeout(() => els.screenMatch.classList.remove('hud-shake'), 420);
}

function showScreen(name) {
  [els.screenMenu, els.screenJoin, els.screenLobby, els.screenMatch].forEach((s) => s.classList.remove('active'));
  if (name === 'menu') els.screenMenu.classList.add('active');
  if (name === 'join') els.screenJoin.classList.add('active');
  if (name === 'lobby') els.screenLobby.classList.add('active');
  if (name === 'match') els.screenMatch.classList.add('active');
  if (els.btnExitMatch) els.btnExitMatch.style.display = name === 'match' ? 'inline-flex' : 'none';
  if (name !== 'match') sound.setLowHp(false);
  sound.paperFold();
}

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2200);
}

function showBanner(msg, variant = '', duration = 2200) {
  els.eventBanner.textContent = msg;
  els.eventBanner.className = `event-banner show ${variant}`.trim();
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => {
    els.eventBanner.classList.remove('show');
  }, duration);
}

function saveSession(code, token) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code, token }));
  } catch {}
}

function clearSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {}
}

function getSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getPlayerName() {
  const n = els.inputName.value.trim().slice(0, 14).toUpperCase();
  if (n) {
    localStorage.setItem(NAME_KEY, n);
    return n;
  }
  return 'PLAYER';
}

function getShareBaseUrl() {
  const origin = window.location.origin;
  if (origin && !origin.includes('localhost') && !origin.includes('127.0.0.1')) {
    return origin;
  }
  if (serverInfo && serverInfo.primaryUrl) return serverInfo.primaryUrl;
  return origin;
}

function updateLobbyQr(code) {
  const base = getShareBaseUrl();
  const joinUrl = `${base}/?join=${code}`;
  els.lobbyUrl.textContent = joinUrl;
  els.lobbyQr.src = `/api/qr?code=${encodeURIComponent(code)}&origin=${encodeURIComponent(base)}`;
}

// ---------------------------------------------------------------------
// Socket.IO connection (falls back gracefully when hosted statically on Vercel without a WS backend)
const SOCKET_URL = window.BUCKSHOT_SERVER_URL || undefined;
const HAS_SOCKET = typeof window.io === 'function';
const socket = HAS_SOCKET
  ? window.io(SOCKET_URL, {
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 600,
      reconnectionDelayMax: 3000,
    })
  : {
      connected: false,
      on() {},
      emit(_ev, _payload, ack) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: 'Online server not connected. Use Dev Mode (Solo) or set BUCKSHOT_SERVER_URL.' });
        }
      },
    };

socket.on('connect', () => {
  els.connBanner.classList.remove('show');
  // Auto-reconnect into previous room/seat on refresh or Wi-Fi blip
  const saved = getSession();
  if (saved && saved.code && saved.token && !roomState) {
    socket.emit('room:join', { code: saved.code, name: getPlayerName(), token: saved.token }, (res) => {
      if (res && res.ok) {
        saveSession(res.state.code, res.token);
        applyRoomState(res.state);
        showToast('Reconnected to match');
      } else {
        clearSession();
      }
    });
  }
});

socket.on('disconnect', () => {
  els.connBanner.classList.add('show');
});

socket.on('room:state', (state) => {
  applyRoomState(state);
});

socket.on('room:player_joined', (info) => {
  showToast(`${info.name} joined`);
  sound.click();
});

socket.on('room:player_disconnected', () => {
  showToast('Opponent disconnected...');
});

socket.on('room:reconnected', (info) => {
  showToast(`${info.name} reconnected`);
});

socket.on('room:opponent_left', () => {
  showToast('Opponent left the room');
});

socket.on('game:started', (payload) => {
  sound.reload();
  if (payload && payload.load) {
    scene.triggerReload(payload.load.live, payload.load.blank, true);
    showBanner(`LOAD: ${payload.load.live} LIVE • ${payload.load.blank} BLANK`, '', 3200);
  }
});

socket.on('game:restarted', () => {
  els.modalGameOver.classList.remove('open');
  lastSeqProcessed = -1;
  prevHp = [4, 4];
  sound.reload();
  scene.triggerRematch();
  showBanner('REMATCH STARTED', '', 2200);
});

socket.on('game:peek', ({ shell }) => {
  sound.peek();
  scene.triggerItemFx('magnifying_glass', { actorIsSelf: true, shell });
  showBanner(
    `CHAMBER: ${shell.toUpperCase()} SHELL`,
    shell === 'live' ? 'live' : 'blank',
    2600
  );
});

socket.on('game:event', (ev) => {
  if (!ev || !roomState) return;
  const me = roomState.youSeat;
  const names = [
    roomState.players[0] ? roomState.players[0].name : 'P1',
    roomState.players[1] ? roomState.players[1].name : 'P2',
  ];

  if (ev.type === 'shot') {
    const isLive = ev.shell === 'live';
    const towardsSelf = (ev.victimSeat === me);
    scene.triggerShot({
      actorIsSelf: ev.actorSeat === me,
      towardsSelf,
      isLive,
      wasSawed: ev.wasSawed,
      keepTurn: Boolean(ev.keepTurn),
      skipped: ev.skippedSeat !== null && ev.skippedSeat !== undefined,
    });
    const shooter = ev.actorSeat === me ? 'YOU' : names[ev.actorSeat];
    const targetTxt = ev.target === 'self' ? 'SELF' : ev.actorSeat === me ? names[1 - me] : 'YOU';
    showBanner(`${shooter} aiming at ${targetTxt}...`, '', 680);
    sound.aimTension();
    setTimeout(() => {
      if (isLive) {
        sound.shotLive(ev.wasSawed);
        sound.haptic(ev.wasSawed ? [90, 40, 120] : 85);
        if (towardsSelf) triggerHudShake();
      } else {
        sound.shotBlank();
        sound.haptic(24);
      }
      let msg = `${shooter} → ${targetTxt}: ${ev.shell.toUpperCase()}`;
      if (isLive) msg += ` (-${ev.damage} HP)`;
      else if (ev.keepTurn) msg += ' • EXTRA TURN';
      if (ev.skippedSeat !== null && ev.skippedSeat !== undefined) {
        msg += ' • CUFF SKIP';
      }
      showBanner(msg, isLive ? 'live' : 'blank', 2600);
    }, 720);
    setTimeout(() => sound.eject(), 1020);

    if (ev.reloaded && ev.reloadInfo) {
      setTimeout(() => {
        sound.reload();
        scene.triggerReload(ev.reloadInfo.live, ev.reloadInfo.blank, false);
        showBanner(`RELOAD: ${ev.reloadInfo.live} LIVE • ${ev.reloadInfo.blank} BLANK`, '', 3200);
      }, 2400);
    }
  } else if (ev.type === 'item') {
    scene.triggerItemFx(ev.item, { actorIsSelf: ev.actorSeat === me, ejected: ev.ejected });
    const actor = ev.actorSeat === me ? 'YOU' : names[ev.actorSeat];
    if (ev.item === 'cigarettes') {
      sound.heal();
      showBanner(`${actor}: +1 HP`, '', 1600);
    } else if (ev.item === 'handcuffs') {
      sound.cuffs();
      showBanner(`${actor}: HANDCUFFS`, '', 1600);
    } else if (ev.item === 'saw') {
      sound.saw();
      showBanner(`${actor}: BARREL SAWED (2× DMG)`, 'live', 1800);
    } else if (ev.item === 'beer') {
      scene.triggerEject(ev.ejected);
      sound.reload();
      setTimeout(() => sound.eject(), 180);
      showBanner(`${actor}: EJECTED ${ev.ejected.toUpperCase()}`, ev.ejected, 1900);
      if (ev.reloaded && ev.reloadInfo) {
        setTimeout(() => {
          sound.reload();
          scene.triggerReload(ev.reloadInfo.live, ev.reloadInfo.blank, false);
          showBanner(`RELOAD: ${ev.reloadInfo.live} LIVE • ${ev.reloadInfo.blank} BLANK`, '', 2800);
        }, 1650);
      }
    } else if (ev.item === 'magnifying_glass' && ev.actorSeat !== me) {
      sound.peek();
      showBanner(`${actor} CHECKED CHAMBER`, '', 1500);
    }
  }
});

// ---------------------------------------------------------------------
// State rendering
// ---------------------------------------------------------------------
function renderHpPips(container, hp, maxHp, prevVal) {
  let html = '';
  for (let i = 0; i < maxHp; i++) {
    const full = i < hp;
    const lost = !full && i < prevVal;
    html += `<div class="hp-pip ${full ? 'full' : ''} ${lost ? 'lost' : ''}"></div>`;
  }
  container.innerHTML = html;
}

function renderLobby(state) {
  els.lobbyCode.textContent = state.code;
  els.lobbyRoleLabel.textContent =
    state.youSeat === 0 ? 'You are Host (Player 1)' : 'You are Guest (Player 2)';
  updateLobbyQr(state.code);

  els.lobbySlots.innerHTML = [0, 1]
    .map((seat) => {
      const p = state.players[seat];
      if (!p) {
        return `<div class="slot-row"><span class="slot-name" style="color:var(--ink-dim)">Player ${seat + 1}</span><span class="slot-status">Waiting...</span></div>`;
      }
      const youTag = seat === state.youSeat ? ' (YOU)' : '';
      const status = !p.connected ? 'Offline' : p.ready ? 'READY' : 'Joined';
      return `<div class="slot-row ${p.ready ? 'ready' : ''}">
        <span class="slot-name">${p.name}${youTag}</span>
        <span class="slot-status">${status}</span>
      </div>`;
    })
    .join('');

  const me = state.players[state.youSeat];
  const opp = state.players[1 - state.youSeat];
  els.btnReady.disabled = !opp || !opp.connected;
  els.btnReady.textContent = me && me.ready ? 'Waiting for Opponent...' : opp ? 'Ready Up' : 'Waiting for Player 2...';
}

function renderMatch(state) {
  const g = state.game;
  if (!g) return;
  const me = state.youSeat;
  const opp = 1 - me;
  const myPlayer = state.players[me] || { name: 'YOU', connected: true };
  const oppPlayer = state.players[opp] || { name: 'OPPONENT', connected: false };
  const myTurn = g.phase === 'playing' && g.turn === me;

  els.myName.textContent = myPlayer.name;
  els.oppName.textContent = oppPlayer.connected ? oppPlayer.name : `${oppPlayer.name} (OFFLINE)`;
  els.myCuff.style.display = g.handcuffed[me] ? 'inline-flex' : 'none';
  els.oppCuff.style.display = g.handcuffed[opp] ? 'inline-flex' : 'none';

  renderHpPips(els.myHp, g.hp[me], g.maxHp, prevHp[me]);
  renderHpPips(els.oppHp, g.hp[opp], g.maxHp, prevHp[opp]);
  els.myHp.classList.toggle('hp-danger', g.hp[me] === 1 && g.phase === 'playing');
  els.oppHp.classList.toggle('hp-danger', g.hp[opp] === 1 && g.phase === 'playing');
  sound.setLowHp(g.hp[me] === 1 && g.phase === 'playing');
  prevHp = [g.hp[0], g.hp[1]];

  els.myBar.classList.toggle('active-turn', myTurn);
  els.oppBar.classList.toggle('active-turn', g.phase === 'playing' && g.turn === opp);

  if (els.shellMystery) {
    els.shellMystery.textContent = g.shells.total > 0 ? '? '.repeat(Math.min(8, g.shells.total)).trim() : 'EMPTY';
  }
  els.sawChip.style.display = g.sawActive ? 'inline-flex' : 'none';
  els.turnChip.textContent = g.phase === 'gameover' ? 'OVER' : myTurn ? 'YOUR TURN' : 'OPPONENT';
  els.turnChip.classList.toggle('mine', myTurn);

  // Opponent items (visible, read-only)
  els.oppItems.innerHTML = g.items[opp]
    .map((item) => {
      const meta = ITEM_META[item];
      return `<div class="item-card opp" title="${meta ? meta.label : item}">${meta ? meta.svg : ''}</div>`;
    })
    .join('');

  // Player items (interactive on your turn)
  els.myItems.innerHTML = g.items[me]
    .map((item, idx) => {
      const meta = ITEM_META[item];
      const disabled = !myTurn || actionBusy;
      return `<button class="item-card" type="button" data-item="${item}" data-idx="${idx}" ${disabled ? 'disabled' : ''} aria-label="${meta ? meta.label : item}">
        ${meta ? meta.svg : ''}
        <span>${meta ? meta.label : item}</span>
      </button>`;
    })
    .join('');

  els.myItems.querySelectorAll('.item-card').forEach((btn) => {
    btn.addEventListener('click', () => useItem(btn.dataset.item, Number(btn.dataset.idx)));
  });

  els.btnShootOpp.disabled = !myTurn || actionBusy;
  els.btnShootSelf.disabled = !myTurn || actionBusy;

  // Sync Pixelcore live scene state
  scene.syncState({
    inMatch: true,
    opponentPresent: true,
    sawActive: g.sawActive,
    opponentCuffed: g.handcuffed[opp],
    selfCuffed: g.handcuffed[me],
    opponentHp: g.hp[opp],
    selfHp: g.hp[me],
    myTurn,
    shellsLive: g.shells.live,
    shellsBlank: g.shells.blank,
    knownShell: g.knownCurrentShell,
  });

  // Game Over modal
  if (g.phase === 'gameover') {
    const won = g.winner === me;
    if (lastSeqProcessed !== g.seq) {
      lastSeqProcessed = g.seq;
      if (won) {
        sound.victory();
        if (typeof scene.triggerRematch === 'function') scene.triggerRematch();
      } else {
        sound.defeat();
      }
    }
    els.gameoverTitle.textContent = won ? 'VICTORY' : 'DEFEAT';
    els.gameoverTitle.className = `result-stamp ${won ? 'win' : 'lose'}`;
    els.gameoverSub.textContent = won
      ? `${oppPlayer.name} eliminated`
      : `Eliminated by ${oppPlayer.name}`;
    const ready = g.rematchReady[me];
    els.btnRematch.textContent = ready ? 'Waiting for Opponent...' : 'Rematch';
    els.btnRematch.disabled = ready;
    els.modalGameOver.classList.add('open');
  } else {
    els.modalGameOver.classList.remove('open');
    lastSeqProcessed = g.seq;
  }
}

function applyRoomState(state) {
  roomState = state;
  if (state.status === 'waiting') {
    scene.syncState({ inMatch: false, opponentPresent: Boolean(state.players[1]) });
    renderLobby(state);
    if (!els.screenLobby.classList.contains('active')) {
      showScreen('lobby');
    }
  } else {
    renderMatch(state);
    if (!els.screenMatch.classList.contains('active')) {
      showScreen('match');
    }
  }
}

// ---------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------
function shoot(target) {
  if (actionBusy || !roomState || !roomState.game) return;
  if (roomState.game.turn !== roomState.youSeat) return;
  actionBusy = true;
  sound.click();
  els.btnShootOpp.disabled = true;
  els.btnShootSelf.disabled = true;

  if (devMode) {
    devApplyShot(0, target);
    setTimeout(() => {
      actionBusy = false;
      if (devMode && devState) devSyncUI();
    }, 1150);
    return;
  }

  socket.emit('game:shoot', { target }, (res) => {
    setTimeout(() => {
      actionBusy = false;
      if (roomState && roomState.status !== 'waiting') renderMatch(roomState);
    }, 550);
    if (!res || !res.ok) {
      showToast((res && res.error) || 'Action blocked');
    }
  });
}

function useItem(item, itemIndex) {
  if (actionBusy || !roomState || !roomState.game) return;
  if (roomState.game.turn !== roomState.youSeat) return;
  actionBusy = true;
  sound.click();

  if (devMode) {
    devApplyItem(0, item, itemIndex);
    setTimeout(() => {
      actionBusy = false;
      if (devMode && devState) devSyncUI();
    }, 900);
    return;
  }

  socket.emit('game:use_item', { item, itemIndex }, (res) => {
    setTimeout(() => {
      actionBusy = false;
      if (roomState && roomState.status !== 'waiting') renderMatch(roomState);
    }, 350);
    if (!res || !res.ok) {
      showToast((res && res.error) || 'Cannot use item');
    }
  });
}

// ---------------------------------------------------------------------
// Event listeners
// ---------------------------------------------------------------------
els.btnExitMatch.addEventListener('click', () => {
  sound.click();
  if (devMode) {
    clearTimeout(devBotTimer);
    devMode = false;
    devState = null;
    roomState = null;
    scene.syncState({ inMatch: false, opponentPresent: false });
    showScreen('menu');
    return;
  }
  socket.emit('room:leave', {}, () => {
    roomState = null;
    clearSession();
    scene.syncState({ inMatch: false, opponentPresent: false });
    showScreen('menu');
  });
});

els.btnMute.addEventListener('click', () => {
  sound.unlock();
  sound.toggleMute();
  updateMuteIcon();
});

els.btnOpenCreate.addEventListener('click', () => {
  sound.unlock();
  sound.click();
  els.menuError.textContent = '';
  els.btnOpenCreate.disabled = true;
  socket.emit('room:create', { name: getPlayerName() }, (res) => {
    els.btnOpenCreate.disabled = false;
    if (res && res.ok) {
      saveSession(res.state.code, res.token);
      applyRoomState(res.state);
    } else {
      els.menuError.textContent = (res && res.error) || 'Could not create room.';
    }
  });
});

els.btnOpenJoin.addEventListener('click', () => {
  sound.unlock();
  sound.click();
  els.joinError.textContent = '';
  showScreen('join');
  setTimeout(() => els.inputJoinCode.focus(), 120);
});

els.btnDevSolo.addEventListener('click', () => {
  sound.unlock();
  sound.click();
  sound.paperFold();
  els.modalSolo.classList.add('open');
});

els.btnCloseSolo.addEventListener('click', () => {
  sound.click();
  els.modalSolo.classList.remove('open');
});

els.modalSolo.querySelectorAll('[data-diff]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.unlock();
    sound.click();
    els.modalSolo.classList.remove('open');
    startDevSolo(btn.dataset.diff);
  });
});

els.btnJoinBack.addEventListener('click', () => {
  sound.click();
  showScreen('menu');
});

els.inputJoinCode.addEventListener('input', () => {
  els.inputJoinCode.value = els.inputJoinCode.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
});

els.btnJoinSubmit.addEventListener('click', () => {
  sound.unlock();
  sound.click();
  const code = els.inputJoinCode.value.trim().toUpperCase();
  if (code.length !== 6) {
    els.joinError.textContent = 'Enter a 6-character room code.';
    return;
  }
  els.joinError.textContent = '';
  els.btnJoinSubmit.disabled = true;
  socket.emit('room:join', { code, name: getPlayerName() }, (res) => {
    els.btnJoinSubmit.disabled = false;
    if (res && res.ok) {
      saveSession(res.state.code, res.token);
      applyRoomState(res.state);
    } else {
      els.joinError.textContent = (res && res.error) || 'Failed to join room.';
    }
  });
});

els.btnCopyCode.addEventListener('click', async () => {
  if (!roomState) return;
  sound.click();
  try {
    await navigator.clipboard.writeText(roomState.code);
    showToast('Room code copied');
  } catch {
    showToast(`Code: ${roomState.code}`);
  }
});

els.btnCopyLink.addEventListener('click', async () => {
  if (!roomState) return;
  sound.click();
  const link = `${getShareBaseUrl()}/?join=${roomState.code}`;
  try {
    await navigator.clipboard.writeText(link);
    showToast('Join link copied');
  } catch {
    showToast(link);
  }
});

els.btnReady.addEventListener('click', () => {
  if (!roomState) return;
  sound.click();
  const me = roomState.players[roomState.youSeat];
  socket.emit('room:ready', { ready: !(me && me.ready) }, (res) => {
    if (!res || !res.ok) {
      els.lobbyError.textContent = (res && res.error) || 'Could not update ready status.';
    }
  });
});

els.btnLeaveLobby.addEventListener('click', () => {
  sound.click();
  socket.emit('room:leave', {}, () => {
    roomState = null;
    clearSession();
    scene.syncState({ inMatch: false, opponentPresent: false });
    showScreen('menu');
  });
});

els.btnShootOpp.addEventListener('click', () => shoot('opponent'));
els.btnShootSelf.addEventListener('click', () => shoot('self'));

els.btnRematch.addEventListener('click', () => {
  sound.click();
  if (devMode) {
    els.modalGameOver.classList.remove('open');
    scene.triggerRematch();
    startDevSolo();
    return;
  }
  socket.emit('game:rematch', {}, (res) => {
    if (!res || !res.ok) showToast((res && res.error) || 'Rematch unavailable');
  });
});

els.btnGameOverMenu.addEventListener('click', () => {
  sound.click();
  els.modalGameOver.classList.remove('open');
  if (devMode) {
    clearTimeout(devBotTimer);
    devMode = false;
    devState = null;
    roomState = null;
    scene.syncState({ inMatch: false, opponentPresent: false });
    showScreen('menu');
    return;
  }
  socket.emit('room:leave', {}, () => {
    roomState = null;
    clearSession();
    scene.syncState({ inMatch: false, opponentPresent: false });
    showScreen('menu');
  });
});

// Modals
els.btnOpenRules.addEventListener('click', () => {
  sound.click();
  sound.paperFold();
  els.modalRules.classList.add('open');
});
els.btnCloseRules.addEventListener('click', () => {
  sound.click();
  els.modalRules.classList.remove('open');
});
els.btnOpenSettings.addEventListener('click', () => {
  sound.click();
  sound.paperFold();
  els.modalSettings.classList.add('open');
});
els.btnCloseSettings.addEventListener('click', () => {
  sound.click();
  els.modalSettings.classList.remove('open');
});

// Audio sliders
els.volMaster.addEventListener('input', () => {
  const v = Number(els.volMaster.value);
  els.valMaster.textContent = `${v}%`;
  sound.updateSettings({ master: v / 100 });
});
els.volSfx.addEventListener('input', () => {
  const v = Number(els.volSfx.value);
  els.valSfx.textContent = `${v}%`;
  sound.updateSettings({ sfx: v / 100 });
});
els.volAmb.addEventListener('input', () => {
  const v = Number(els.volAmb.value);
  els.valAmb.textContent = `${v}%`;
  sound.updateSettings({ ambience: v / 100 });
});

// Deep-link ?join=CODE (from scanning QR code or tapping shared hotspot link)
initStaticUi();
const params = new URLSearchParams(window.location.search);
const joinParam = (params.get('join') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
if (joinParam.length === 6) {
  els.inputJoinCode.value = joinParam;
  showScreen('join');
  showToast(`Code ${joinParam} ready — tap Connect`);
}

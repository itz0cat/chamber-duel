'use strict';

const crypto = require('crypto');

const MAX_HP = 4;
const ITEMS_PER_RELOAD = 2;
const MAX_ITEMS = 8;

const ITEM_POOL = [
  'magnifying_glass',
  'cigarettes',
  'handcuffs',
  'beer',
  'saw',
];

const SHELL_PRESETS = [
  [1, 1],
  [1, 2],
  [2, 1],
  [2, 2],
  [2, 3],
  [3, 2],
  [3, 3],
  [3, 4],
  [4, 3],
  [4, 4],
];

function randInt(max) {
  return crypto.randomInt(0, max);
}

function shuffle(arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function generateShells() {
  const [liveCount, blankCount] = SHELL_PRESETS[randInt(SHELL_PRESETS.length)];
  const shells = [];
  for (let i = 0; i < liveCount; i++) shells.push('live');
  for (let i = 0; i < blankCount; i++) shells.push('blank');
  return shuffle(shells);
}

function drawItems(count) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    drawn.push(ITEM_POOL[randInt(ITEM_POOL.length)]);
  }
  return drawn;
}

function createInitialGameState(startingSeat = 0) {
  const state = {
    phase: 'playing', // 'playing' | 'gameover'
    roundNumber: 1,
    loadNumber: 0,
    maxHp: MAX_HP,
    turn: startingSeat, // 0 or 1
    sawActive: false,
    handcuffed: [false, false],
    hp: [MAX_HP, MAX_HP],
    items: [[], []],
    shells: [],
    lastLoad: { live: 0, blank: 0 },
    winner: null, // 0 | 1 | null
    seq: 0,
    lastEvent: null,
    history: [],
    peekKnowledge: [null, null], // { loadNumber, shellIndex, shell } privately sent only to owner
    actionLockUntil: 0,
    rematchReady: [false, false],
    startingSeat,
  };
  loadNextMagazine(state, true);
  return state;
}

function loadNextMagazine(state, isInitial = false) {
  state.loadNumber += 1;
  state.shells = generateShells();
  state.sawActive = false;
  state.peekKnowledge = [null, null];

  const live = state.shells.filter((s) => s === 'live').length;
  const blank = state.shells.length - live;
  state.lastLoad = { live, blank };

  const addedItems = [[], []];
  for (let seat = 0; seat < 2; seat++) {
    const space = MAX_ITEMS - state.items[seat].length;
    const count = Math.min(ITEMS_PER_RELOAD, space);
    if (count > 0) {
      const gained = drawItems(count);
      state.items[seat].push(...gained);
      addedItems[seat] = gained;
    }
  }

  state.seq += 1;
  state.lastEvent = {
    type: 'reload',
    loadNumber: state.loadNumber,
    live,
    blank,
    addedItems,
    isInitial,
    timestamp: Date.now(),
  };
  pushHistory(state, {
    type: 'reload',
    text: `Load ${state.loadNumber}: ${live} live, ${blank} blank`,
  });
}

function pushHistory(state, entry) {
  state.history.push(entry);
  if (state.history.length > 24) {
    state.history.shift();
  }
}

function countShells(state) {
  let live = 0;
  let blank = 0;
  for (const s of state.shells) {
    if (s === 'live') live++;
    else blank++;
  }
  return { live, blank, total: state.shells.length };
}

function advanceTurnAfterAction(state, actorSeat, keepTurn) {
  const oppSeat = 1 - actorSeat;
  if (keepTurn) {
    state.turn = actorSeat;
    return { skippedSeat: null };
  }
  if (state.handcuffed[oppSeat]) {
    state.handcuffed[oppSeat] = false;
    state.turn = actorSeat;
    return { skippedSeat: oppSeat };
  }
  state.turn = oppSeat;
  return { skippedSeat: null };
}

function checkGameOver(state, actorSeat) {
  if (state.hp[0] <= 0) {
    state.hp[0] = 0;
    state.phase = 'gameover';
    state.winner = 1;
    state.sawActive = false;
    return true;
  }
  if (state.hp[1] <= 0) {
    state.hp[1] = 0;
    state.phase = 'gameover';
    state.winner = 0;
    state.sawActive = false;
    return true;
  }
  return false;
}

function performShot(state, actorSeat, target, names) {
  if (state.phase !== 'playing') {
    return { ok: false, error: 'Match is not active.' };
  }
  if (state.turn !== actorSeat) {
    return { ok: false, error: 'Not your turn.' };
  }
  if (Date.now() < state.actionLockUntil) {
    return { ok: false, error: 'Wait for current action.' };
  }
  if (state.shells.length === 0) {
    loadNextMagazine(state, false);
  }

  const oppSeat = 1 - actorSeat;
  const victimSeat = target === 'self' ? actorSeat : oppSeat;
  const shell = state.shells.shift();
  const damage = shell === 'live' ? (state.sawActive ? 2 : 1) : 0;
  const wasSawed = state.sawActive;

  state.sawActive = false;
  state.peekKnowledge = [null, null];

  if (damage > 0) {
    state.hp[victimSeat] = Math.max(0, state.hp[victimSeat] - damage);
  }

  const actorName = names[actorSeat] || `P${actorSeat + 1}`;
  const victimName = names[victimSeat] || `P${victimSeat + 1}`;
  const ended = checkGameOver(state, actorSeat);

  let keepTurn = false;
  let skippedSeat = null;
  let reloaded = false;
  let reloadInfo = null;

  if (!ended) {
    keepTurn = target === 'self' && shell === 'blank';
    const turnRes = advanceTurnAfterAction(state, actorSeat, keepTurn);
    skippedSeat = turnRes.skippedSeat;
  }

  state.seq += 1;
  state.actionLockUntil = Date.now() + 900;

  let summary = '';
  if (target === 'self') {
    summary =
      shell === 'live'
        ? `${actorName} shot self — LIVE (-${damage} HP)`
        : `${actorName} shot self — BLANK (extra turn)`;
  } else {
    summary =
      shell === 'live'
        ? `${actorName} shot ${victimName} — LIVE (-${damage} HP)`
        : `${actorName} shot ${victimName} — BLANK`;
  }
  if (skippedSeat !== null) {
    summary += ` • ${names[skippedSeat]} skipped (cuffed)`;
  }
  pushHistory(state, { type: shell === 'live' ? 'live' : 'blank', text: summary });

  state.lastEvent = {
    type: 'shot',
    actorSeat,
    target,
    victimSeat,
    shell,
    damage,
    wasSawed,
    keepTurn,
    skippedSeat,
    ended,
    winner: state.winner,
    timestamp: Date.now(),
  };

  if (!ended && state.shells.length === 0) {
    const prevLoad = state.lastEvent;
    loadNextMagazine(state, false);
    reloaded = true;
    reloadInfo = {
      loadNumber: state.loadNumber,
      live: state.lastLoad.live,
      blank: state.lastLoad.blank,
      addedItems: state.lastEvent.addedItems,
    };
    state.lastEvent = {
      ...prevLoad,
      reloaded: true,
      reloadInfo,
    };
  }

  return { ok: true, event: state.lastEvent, reloaded, reloadInfo };
}

function performUseItem(state, actorSeat, item, itemIndex, names) {
  if (state.phase !== 'playing') {
    return { ok: false, error: 'Match is not active.' };
  }
  if (state.turn !== actorSeat) {
    return { ok: false, error: 'Not your turn.' };
  }
  if (Date.now() < state.actionLockUntil) {
    return { ok: false, error: 'Wait for current action.' };
  }

  const inv = state.items[actorSeat];
  let idx = -1;
  if (Number.isInteger(itemIndex) && itemIndex >= 0 && itemIndex < inv.length && inv[itemIndex] === item) {
    idx = itemIndex;
  } else {
    idx = inv.indexOf(item);
  }
  if (idx === -1) {
    return { ok: false, error: 'Item not in inventory.' };
  }

  const oppSeat = 1 - actorSeat;
  const actorName = names[actorSeat] || `P${actorSeat + 1}`;
  let privatePeek = null;
  let reloaded = false;
  let reloadInfo = null;

  if (item === 'magnifying_glass') {
    if (state.shells.length === 0) {
      return { ok: false, error: 'Chamber is empty.' };
    }
    inv.splice(idx, 1);
    const current = state.shells[0];
    state.peekKnowledge[actorSeat] = {
      loadNumber: state.loadNumber,
      shellsLeft: state.shells.length,
      shell: current,
    };
    privatePeek = current;
    state.seq += 1;
    state.actionLockUntil = Date.now() + 450;
    pushHistory(state, { type: 'item', text: `${actorName} checked the chamber` });
    state.lastEvent = {
      type: 'item',
      item,
      actorSeat,
      timestamp: Date.now(),
    };
  } else if (item === 'cigarettes') {
    if (state.hp[actorSeat] >= state.maxHp) {
      return { ok: false, error: 'Already at full health.' };
    }
    inv.splice(idx, 1);
    state.hp[actorSeat] = Math.min(state.maxHp, state.hp[actorSeat] + 1);
    state.seq += 1;
    state.actionLockUntil = Date.now() + 500;
    pushHistory(state, { type: 'item', text: `${actorName} smoked cigarettes (+1 HP)` });
    state.lastEvent = {
      type: 'item',
      item,
      actorSeat,
      healed: 1,
      timestamp: Date.now(),
    };
  } else if (item === 'handcuffs') {
    if (state.handcuffed[oppSeat]) {
      return { ok: false, error: 'Opponent is already handcuffed.' };
    }
    inv.splice(idx, 1);
    state.handcuffed[oppSeat] = true;
    state.seq += 1;
    state.actionLockUntil = Date.now() + 500;
    pushHistory(state, { type: 'item', text: `${actorName} handcuffed ${names[oppSeat]}` });
    state.lastEvent = {
      type: 'item',
      item,
      actorSeat,
      targetSeat: oppSeat,
      timestamp: Date.now(),
    };
  } else if (item === 'beer') {
    if (state.shells.length === 0) {
      return { ok: false, error: 'Chamber is empty.' };
    }
    inv.splice(idx, 1);
    const ejected = state.shells.shift();
    state.peekKnowledge = [null, null];
    state.seq += 1;
    state.actionLockUntil = Date.now() + 650;
    pushHistory(state, {
      type: ejected === 'live' ? 'live' : 'blank',
      text: `${actorName} racked beer — ejected ${ejected.toUpperCase()}`,
    });
    const baseEvent = {
      type: 'item',
      item,
      actorSeat,
      ejected,
      timestamp: Date.now(),
    };
    state.lastEvent = baseEvent;

    if (state.shells.length === 0) {
      loadNextMagazine(state, false);
      reloaded = true;
      reloadInfo = {
        loadNumber: state.loadNumber,
        live: state.lastLoad.live,
        blank: state.lastLoad.blank,
        addedItems: state.lastEvent.addedItems,
      };
      state.lastEvent = {
        ...baseEvent,
        reloaded: true,
        reloadInfo,
      };
    }
  } else if (item === 'saw') {
    if (state.sawActive) {
      return { ok: false, error: 'Barrel is already sawed off.' };
    }
    inv.splice(idx, 1);
    state.sawActive = true;
    state.seq += 1;
    state.actionLockUntil = Date.now() + 500;
    pushHistory(state, { type: 'item', text: `${actorName} sawed off the barrel (2× DMG)` });
    state.lastEvent = {
      type: 'item',
      item,
      actorSeat,
      timestamp: Date.now(),
    };
  } else {
    return { ok: false, error: 'Unknown item.' };
  }

  return { ok: true, event: state.lastEvent, privatePeek, reloaded, reloadInfo };
}

function serializeGameForSeat(state, seat) {
  if (!state) return null;
  const counts = countShells(state);
  const peek =
    state.peekKnowledge[seat] &&
    state.peekKnowledge[seat].loadNumber === state.loadNumber &&
    state.peekKnowledge[seat].shellsLeft === state.shells.length
      ? state.peekKnowledge[seat].shell
      : null;

  return {
    phase: state.phase,
    roundNumber: state.roundNumber,
    loadNumber: state.loadNumber,
    maxHp: state.maxHp,
    turn: state.turn,
    sawActive: state.sawActive,
    handcuffed: [state.handcuffed[0], state.handcuffed[1]],
    hp: [state.hp[0], state.hp[1]],
    items: [state.items[0].slice(), state.items[1].slice()],
    shells: counts,
    lastLoad: state.lastLoad,
    winner: state.winner,
    seq: state.seq,
    lastEvent: state.lastEvent,
    history: state.history.slice(-10),
    knownCurrentShell: peek,
    rematchReady: [state.rematchReady[0], state.rematchReady[1]],
  };
}

module.exports = {
  MAX_HP,
  ITEMS_PER_RELOAD,
  MAX_ITEMS,
  ITEM_POOL,
  generateShells,
  createInitialGameState,
  performShot,
  performUseItem,
  serializeGameForSeat,
};

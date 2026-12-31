// Crisp original pixel-art SVG icons (zero emojis, 100% offline)

export const ITEM_META = {
  magnifying_glass: {
    label: 'Glass',
    short: 'PEEK',
    desc: 'Reveal the shell currently in the chamber (private to you).',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" shape-rendering="crispEdges">
      <circle cx="10" cy="10" r="5" fill="#1a3842" stroke="#e6dec8"/>
      <line x1="8" y1="8" x2="10" y2="8" stroke="#a8d1db"/>
      <rect x="14" y="14" width="3" height="3" fill="#d9a44a" stroke="none"/>
      <rect x="16" y="16" width="3" height="3" fill="#855230" stroke="none"/>
      <rect x="18" y="18" width="3" height="3" fill="#52321e" stroke="none"/>
    </svg>`,
  },
  cigarettes: {
    label: 'Cigs',
    short: '+1 HP',
    desc: 'Restore 1 health charge (up to max 4).',
    svg: `<svg viewBox="0 0 24 24" fill="none" shape-rendering="crispEdges">
      <rect x="3" y="12" width="13" height="5" fill="#e6dec8"/>
      <rect x="3" y="12" width="5" height="5" fill="#b87a2a"/>
      <rect x="16" y="12" width="3" height="5" fill="#3a332b"/>
      <rect x="19" y="13" width="2" height="3" fill="#e84a36"/>
      <rect x="18" y="8" width="2" height="3" fill="#8e8675" opacity="0.8"/>
      <rect x="16" y="5" width="2" height="3" fill="#8e8675" opacity="0.5"/>
    </svg>`,
  },
  handcuffs: {
    label: 'Cuffs',
    short: 'SKIP',
    desc: 'Opponent skips their next turn.',
    svg: `<svg viewBox="0 0 24 24" fill="none" shape-rendering="crispEdges">
      <rect x="2" y="9" width="7" height="7" stroke="#c3cbd4" stroke-width="2" fill="#1b1e22"/>
      <rect x="15" y="9" width="7" height="7" stroke="#c3cbd4" stroke-width="2" fill="#1b1e22"/>
      <rect x="9" y="11" width="6" height="2" fill="#89929c"/>
      <rect x="11" y="9" width="2" height="6" fill="#586069"/>
      <rect x="4" y="7" width="3" height="2" fill="#89929c"/>
      <rect x="17" y="7" width="3" height="2" fill="#89929c"/>
    </svg>`,
  },
  beer: {
    label: 'Beer',
    short: 'EJECT',
    desc: 'Rack the shotgun and eject the current shell.',
    svg: `<svg viewBox="0 0 24 24" fill="none" shape-rendering="crispEdges">
      <rect x="8" y="3" width="8" height="3" fill="#d9a44a"/>
      <rect x="9" y="6" width="6" height="4" fill="#52321e"/>
      <rect x="7" y="10" width="10" height="11" fill="#6f341b" stroke="#2c140b" stroke-width="1"/>
      <rect x="8" y="13" width="8" height="4" fill="#e6dec8"/>
      <rect x="9" y="14" width="6" height="2" fill="#b82b20"/>
    </svg>`,
  },
  saw: {
    label: 'Saw',
    short: '2× DMG',
    desc: 'Saw off the barrel. Next shot deals 2 damage instead of 1.',
    svg: `<svg viewBox="0 0 24 24" fill="none" shape-rendering="crispEdges">
      <rect x="3" y="12" width="5" height="6" fill="#73492a"/>
      <rect x="4" y="14" width="3" height="2" fill="#1e120c"/>
      <rect x="8" y="9" width="13" height="4" fill="#89929c"/>
      <rect x="8" y="13" width="2" height="2" fill="#c3cbd4"/>
      <rect x="12" y="13" width="2" height="2" fill="#c3cbd4"/>
      <rect x="16" y="13" width="2" height="2" fill="#c3cbd4"/>
      <rect x="20" y="13" width="1" height="2" fill="#e84a36"/>
      <rect x="8" y="9" width="13" height="1" fill="#e6dec8"/>
    </svg>`,
  },
};

export const UI_ICONS = {
  cuff: `<svg viewBox="0 0 16 16" fill="none" shape-rendering="crispEdges" width="14" height="14">
    <rect x="1" y="6" width="5" height="5" stroke="#c3cbd4" stroke-width="1.5"/>
    <rect x="10" y="6" width="5" height="5" stroke="#c3cbd4" stroke-width="1.5"/>
    <rect x="6" y="8" width="4" height="1.5" fill="#c3cbd4"/>
  </svg>`,
  soundOn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" shape-rendering="crispEdges" width="18" height="18">
    <polygon points="4,9 9,9 14,4 14,20 9,15 4,15" fill="currentColor" stroke="none"/>
    <path d="M17 8c1.5 1.5 1.5 6.5 0 8" stroke-linecap="square"/>
    <path d="M20 5c3 3 3 11 0 14" stroke-linecap="square"/>
  </svg>`,
  soundOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" shape-rendering="crispEdges" width="18" height="18">
    <polygon points="4,9 9,9 14,4 14,20 9,15 4,15" fill="currentColor" stroke="none"/>
    <line x1="17" y1="9" x2="22" y2="15"/>
    <line x1="22" y1="9" x2="17" y2="15"/>
  </svg>`,
  copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" shape-rendering="crispEdges" width="16" height="16">
    <rect x="8" y="8" width="12" height="12"/>
    <path d="M4 16V4h12"/>
  </svg>`,
  crosshair: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" shape-rendering="crispEdges" width="18" height="18">
    <circle cx="12" cy="12" r="7"/>
    <line x1="12" y1="2" x2="12" y2="6"/>
    <line x1="12" y1="18" x2="12" y2="22"/>
    <line x1="2" y1="12" x2="6" y2="12"/>
    <line x1="18" y1="12" x2="22" y2="12"/>
    <rect x="11" y="11" width="2" height="2" fill="currentColor" stroke="none"/>
  </svg>`,
};

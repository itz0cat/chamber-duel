// Procedural Web Audio API synthesizer for BUCKSHOT
// Zero external audio files — 100% offline, instant load, mobile-autoplay safe.

const STORAGE_KEY = 'buckshot_audio_settings_v1';

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.ambGain = null;
    this.ambStarted = false;
    this.noiseBuffer = null;

    this.lowHp = false;
    this.settings = {
      muted: false,
      master: 0.75,
      sfx: 0.9,
      ambience: 0.35,
    };
    this._loadSettings();
  }

  _loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.muted === 'boolean') this.settings.muted = parsed.muted;
        if (typeof parsed.master === 'number') this.settings.master = Math.min(1, Math.max(0, parsed.master));
        if (typeof parsed.sfx === 'number') this.settings.sfx = Math.min(1, Math.max(0, parsed.sfx));
        if (typeof parsed.ambience === 'number') this.settings.ambience = Math.min(1, Math.max(0, parsed.ambience));
      }
    } catch {}
  }

  _saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {}
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this.ambGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this._createNoiseBuffer();
      this._applyGains();
      this._startAmbience();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _createNoiseBuffer() {
    const len = this.ctx.sampleRate * 1.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  _applyGains() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const m = this.settings.muted ? 0 : this.settings.master;
    this.masterGain.gain.setTargetAtTime(m, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx, now, 0.03);
    this.ambGain.gain.setTargetAtTime(this.settings.ambience, now, 0.06);
  }

  updateSettings(patch) {
    Object.assign(this.settings, patch);
    this._saveSettings();
    this._applyGains();
  }

  setLowHp(on) {
    this.lowHp = Boolean(on);
  }

  toggleMute() {
    this.updateSettings({ muted: !this.settings.muted });
    return this.settings.muted;
  }

  _startAmbience() {
    if (this.ambStarted || !this.ctx) return;
    this.ambStarted = true;

    // Warm dark-cinema pad in D minor (sine/triangle only — zero harsh sawtooth buzz!)
    const padFilter = this.ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 340;
    const padGain = this.ctx.createGain();
    padGain.gain.value = 0.08;
    padFilter.connect(padGain);
    padGain.connect(this.ambGain);

    // Slow breathing LFO on filter cutoff for moody movement
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.09;
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(padFilter.frequency);
    lfo.start();

    // Soft D2 / A2 / F3 dark atmospheric triad
    [73.42, 110.0, 174.61].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (i - 1) * 4;
      const g = this.ctx.createGain();
      g.gain.value = i === 0 ? 0.55 : i === 1 ? 0.28 : 0.14;
      osc.connect(g);
      g.connect(padFilter);
      osc.start();
    });

    // Subtle muffled industrial heartbeat pulse (~64 BPM)
    const schedulePulse = () => {
      if (!this.ctx || !this.ambGain) return;
      const now = this.ctx.currentTime;
      if (this.ctx.state === 'running' && !this.settings.muted && this.settings.ambience > 0.01) {
        [0, 0.22].forEach((off, idx) => {
          const t = now + off;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(idx === 0 ? 62 : 52, t);
          osc.frequency.exponentialRampToValueAtTime(34, t + 0.18);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(this.lowHp ? (idx === 0 ? 0.36 : 0.22) : (idx === 0 ? 0.24 : 0.13), t + 0.018);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
          osc.connect(g);
          g.connect(this.ambGain);
          osc.start(t);
          osc.stop(t + 0.26);
        });
      }
      this._pulseTimer = setTimeout(schedulePulse, this.lowHp ? 980 : 1850);
    };
    schedulePulse();

    // Very soft distant cellar room air
    if (this.noiseBuffer) {
      const air = this.ctx.createBufferSource();
      air.buffer = this.noiseBuffer;
      air.loop = true;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;
      const airGain = this.ctx.createGain();
      airGain.gain.value = 0.022;
      air.connect(lp);
      lp.connect(airGain);
      airGain.connect(this.ambGain);
      air.start();
    }
  }

  _ensure() {
    if (!this.ctx || this.ctx.state !== 'running') return false;
    return true;
  }

  haptic(pattern) {
    try {
      if (navigator && typeof navigator.vibrate === 'function' && !this.settings.muted) {
        navigator.vibrate(pattern);
      }
    } catch {}
  }

  aimTension() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(118, now + 0.62);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.5);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.7);
  }

  shellClink(idx = 0) {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 1850 + (idx % 4) * 140 + (Math.random() - 0.5) * 90;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + 0.06);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  click() {
    this.haptic(12);
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.04);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  paperFold() {
    if (!this._ensure() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1100, now);
    f.frequency.exponentialRampToValueAtTime(2600, now + 0.09);
    f.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.13);
  }

  reload() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    // Double shotgun pump rack (chk-chk)
    [0, 0.13].forEach((offset, idx) => {
      const t = now + offset;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(idx === 0 ? 900 : 1450, t);
      f.Q.value = 2.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      src.connect(f);
      f.connect(g);
      g.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.09);
    });
  }

  shotLive(wasSawed = false) {
    if (!this._ensure() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dur = wasSawed ? 0.65 : 0.48;

    // Noise blast
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(wasSawed ? 3600 : 2800, now);
    lp.frequency.exponentialRampToValueAtTime(160, now + dur);

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(wasSawed ? 0.95 : 0.72, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.sfxGain);
    src.start(now);
    src.stop(now + dur + 0.02);

    // Sub punch
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(wasSawed ? 125 : 155, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.35);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(wasSawed ? 0.85 : 0.65, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  shotBlank() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.055);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  eject() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2400, now);
    osc.frequency.exponentialRampToValueAtTime(1600, now + 0.06);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  peek() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  heal() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    [330, 440, 554].forEach((freq, i) => {
      const t = now + i * 0.06;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  cuffs() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    [0, 0.09].forEach((off) => {
      const t = now + off;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1600, t);
      osc.frequency.exponentialRampToValueAtTime(520, t + 0.04);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.06);
    });
  }

  saw() {
    if (!this._ensure() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100, now);
    bp.Q.value = 3.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.linearRampToValueAtTime(0.04, now + 0.14);
    g.gain.linearRampToValueAtTime(0.22, now + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.36);
  }

  victory() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    [220, 277.18, 329.63, 440].forEach((f, i) => {
      const t = now + i * 0.1;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  defeat() {
    if (!this._ensure()) return;
    const now = this.ctx.currentTime;
    [164.8, 155.56, 130.8, 98].forEach((f, i) => {
      const t = now + i * 0.13;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.62);
    });
  }
}

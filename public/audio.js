const CHORDS_SNOWFALL = [
  { root: 98.0, notes: [196.0, 233.08, 293.66, 349.23], melody: [392.0, 466.16, 587.33, 698.46, 783.99] },
  { root: 73.42, notes: [146.83, 174.61, 220.0, 261.63], melody: [349.23, 440.0, 523.25, 659.25, 587.33] },
  { root: 87.31, notes: [174.61, 220.0, 261.63, 329.63], melody: [392.0, 440.0, 523.25, 659.25, 783.99] },
  { root: 116.54, notes: [233.08, 293.66, 349.23, 440.0], melody: [466.16, 587.33, 698.46, 880.0, 783.99] },
];

const CHORDS_COSMOS = [
  { root: 65.41, notes: [130.81, 196.0, 293.66, 466.16], melody: [587.33, 783.99, 932.33, 1174.66] },
  { root: 87.31, notes: [174.61, 261.63, 392.0, 622.25], melody: [523.25, 783.99, 1046.5, 1174.66] },
  { root: 73.42, notes: [146.83, 220.0, 329.63, 523.25], melody: [440.0, 659.25, 880.0, 1046.5] },
  { root: 98.0, notes: [196.0, 293.66, 440.0, 659.25], melody: [587.33, 880.0, 1174.66, 1318.51] },
];

function createReverbIR(ctx, seconds = 4.2, decay = 2.6) {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, decay);
      const white = Math.random() * 2 - 1;
      lp = lp * 0.72 + white * 0.28;
      data[i] = lp * env;
    }
  }
  return buf;
}

function createPinkNoiseBuffer(ctx, seconds = 4) {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }
  }
  return buf;
}

class MabelAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.ambientGain = null;
    this.duckGain = null;
    this.dryGain = null;
    this.wetGain = null;
    this.convolver = null;
    this.padFilter = null;
    this.padLfo = null;
    this.warmthSource = null;
    this.warmthGain = null;
    this.playing = false;
    this.muted = false;
    this.volume = 0.55;
    this.mode = 'snowfall';
    this.warmthEnabled = true;
    this.chordIndex = 0;
    this.chordTimer = 0;
    this.melodyTimer = 0;
    this.activeVoices = [];
    this.listeners = new Set();
    this.ui = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.duckGain = this.ctx.createGain();
      this.duckGain.gain.value = 1.0;

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.0;

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 0.42;

      this.wetGain = this.ctx.createGain();
      this.wetGain.gain.value = 0.78;

      this.convolver = this.ctx.createConvolver();
      this.convolver.buffer = createReverbIR(this.ctx, 4.2, 2.5);

      this.padFilter = this.ctx.createBiquadFilter();
      this.padFilter.type = 'lowpass';
      this.padFilter.frequency.value = 560;
      this.padFilter.Q.value = 1.1;

      this.padLfo = this.ctx.createOscillator();
      this.padLfo.type = 'sine';
      this.padLfo.frequency.value = 0.085;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 260;
      this.padLfo.connect(lfoGain);
      lfoGain.connect(this.padFilter.frequency);
      this.padLfo.start();

      this.padFilter.connect(this.ambientGain);
      this.ambientGain.connect(this.duckGain);
      this.duckGain.connect(this.dryGain);
      this.duckGain.connect(this.convolver);
      this.convolver.connect(this.wetGain);
      this.dryGain.connect(this.masterGain);
      this.wetGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.warmthGain = this.ctx.createGain();
      this.warmthGain.gain.value = 0;
      const wHp = this.ctx.createBiquadFilter();
      wHp.type = 'highpass';
      wHp.frequency.value = 180;
      const wLp = this.ctx.createBiquadFilter();
      wLp.type = 'lowpass';
      wLp.frequency.value = 1050;
      this.warmthSource = this.ctx.createBufferSource();
      this.warmthSource.buffer = createPinkNoiseBuffer(this.ctx, 4);
      this.warmthSource.loop = true;
      this.warmthSource.connect(wHp);
      wHp.connect(wLp);
      wLp.connect(this.warmthGain);
      this.warmthGain.connect(this.duckGain);
      this.warmthSource.start();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  getContext() {
    return this.ensureContext();
  }

  getMasterBus() {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    return this.masterGain;
  }

  getReverbBus() {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    return this.convolver;
  }

  isPlaying() {
    return this.playing && this.mode !== 'silent';
  }

  onStateChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    for (const fn of this.listeners) fn(this);
    this.syncUI();
  }

  triggerChord() {
    if (!this.ctx || !this.playing || this.mode === 'silent') return;
    const bank = this.mode === 'cosmos' ? CHORDS_COSMOS : CHORDS_SNOWFALL;
    const chord = bank[this.chordIndex % bank.length];
    this.chordIndex = (this.chordIndex + 1) % bank.length;
    const now = this.ctx.currentTime;
    const dur = 6.2;

    const allFreqs = [chord.root, ...chord.notes];
    allFreqs.forEach((freq, idx) => {
      const voiceGain = this.ctx.createGain();
      voiceGain.gain.setValueAtTime(0.0001, now);
      const peak = idx === 0 ? 0.08 : 0.048;
      voiceGain.gain.linearRampToValueAtTime(peak, now + 1.8);
      voiceGain.gain.setValueAtTime(peak * 0.85, now + dur - 2.6);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 1.4);

      const panner = this.ctx.createStereoPanner();
      panner.pan.value = idx === 0 ? 0 : ((idx % 2 === 0 ? 1 : -1) * (0.25 + idx * 0.1));

      const o1 = this.ctx.createOscillator();
      o1.type = idx === 0 ? 'triangle' : 'sawtooth';
      o1.frequency.value = freq;
      o1.detune.value = -6;

      const o2 = this.ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = freq;
      o2.detune.value = 6;

      o1.connect(voiceGain);
      o2.connect(voiceGain);
      voiceGain.connect(panner);
      panner.connect(this.padFilter);

      o1.start(now);
      o2.start(now);
      o1.stop(now + dur + 1.5);
      o2.stop(now + dur + 1.5);
      this.activeVoices.push(o1, o2);
    });
    if (this.activeVoices.length > 40) {
      this.activeVoices.splice(0, this.activeVoices.length - 24);
    }
  }

  triggerFeltBell() {
    if (!this.ctx || !this.playing || this.mode === 'silent') return;
    const bank = this.mode === 'cosmos' ? CHORDS_COSMOS : CHORDS_SNOWFALL;
    const prevIdx = (this.chordIndex - 1 + bank.length) % bank.length;
    const chord = bank[prevIdx];
    const freq = chord.melody[Math.floor(Math.random() * chord.melody.length)];
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1750, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + 2.8);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.065, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = (Math.random() * 2 - 1) * 0.55;

    const o1 = this.ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = freq;

    const o2 = this.ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = freq * 2;
    const h2 = this.ctx.createGain();
    h2.gain.value = 0.16;

    o1.connect(filter);
    o2.connect(h2);
    h2.connect(filter);
    filter.connect(env);
    env.connect(panner);
    panner.connect(this.ambientGain);

    o1.start(now);
    o2.start(now);
    o1.stop(now + 3.8);
    o2.stop(now + 3.8);
  }

  scheduleLoops() {
    this.stopLoops();
    if (!this.playing || this.mode === 'silent') return;
    this.triggerChord();
    this.chordTimer = window.setInterval(() => this.triggerChord(), 5600);
    this.melodyTimer = window.setInterval(() => {
      if (Math.random() < 0.78) this.triggerFeltBell();
    }, 2400);
  }

  stopLoops() {
    if (this.chordTimer) {
      clearInterval(this.chordTimer);
      this.chordTimer = 0;
    }
    if (this.melodyTimer) {
      clearInterval(this.melodyTimer);
      this.melodyTimer = 0;
    }
  }

  play() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playing = true;
    if (this.mode === 'silent') this.mode = 'snowfall';
    const now = ctx.currentTime;
    this.padFilter.frequency.setTargetAtTime(this.mode === 'cosmos' ? 360 : 580, now, 0.4);
    this.ambientGain.gain.setTargetAtTime(0.85, now, 0.5);
    this.warmthGain.gain.setTargetAtTime(this.warmthEnabled ? 0.032 : 0, now, 0.4);
    this.scheduleLoops();
    this.notify();
  }

  pause() {
    this.playing = false;
    this.stopLoops();
    if (this.ctx) {
      const now = this.ctx.currentTime;
      this.ambientGain.gain.setTargetAtTime(0.0, now, 0.3);
      this.warmthGain.gain.setTargetAtTime(0.0, now, 0.3);
    }
    this.notify();
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'silent') {
      this.pause();
      return;
    }
    if (this.playing && this.ctx) {
      this.padFilter.frequency.setTargetAtTime(mode === 'cosmos' ? 360 : 580, this.ctx.currentTime, 0.4);
      this.scheduleLoops();
    }
    this.notify();
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.08);
    }
    this.syncUI();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.08);
    }
    this.notify();
  }

  toggleWarmth() {
    this.warmthEnabled = !this.warmthEnabled;
    if (this.ctx && this.warmthGain) {
      const target = this.playing && this.warmthEnabled && this.mode !== 'silent' ? 0.032 : 0;
      this.warmthGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.3);
    }
    this.syncUI();
  }

  duck(level = 0.15, durationSec = 0.8) {
    if (!this.ctx || !this.duckGain) return;
    this.duckGain.gain.setTargetAtTime(Math.max(0, Math.min(1, level)), this.ctx.currentTime, durationSec * 0.33);
  }

  unduck(durationSec = 1.0) {
    if (!this.ctx || !this.duckGain) return;
    this.duckGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, durationSec * 0.33);
  }

  pauseAmbient(durationSec = 0.6) {
    if (this.ctx && this.duckGain) {
      this.duckGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, durationSec * 0.25);
    }
    window.setTimeout(() => {
      this.pause();
      if (this.ctx && this.duckGain) this.duckGain.gain.value = 1.0;
    }, Math.round(durationSec * 1000));
  }

  syncUI() {
    if (!this.ui) return;
    const { pill, playBtn, muteBtn, volSlider, modeSelect, warmthBtn } = this.ui;
    if (pill) pill.classList.toggle('active', this.playing);
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', this.playing ? 'true' : 'false');
      playBtn.innerHTML = this.playing
        ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>'
        : '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg>';
    }
    if (muteBtn) {
      muteBtn.classList.toggle('muted', this.muted);
      muteBtn.innerHTML = this.muted
        ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>'
        : '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
    }
    if (volSlider) volSlider.value = String(this.volume);
    if (modeSelect) modeSelect.value = this.mode;
    if (warmthBtn) warmthBtn.classList.toggle('active', this.warmthEnabled);
  }

  mountUI() {
    if (document.getElementById('audio-pill')) return;
    const moduleBar = document.getElementById('module-bar');
    if (!moduleBar) return;

    const pill = document.createElement('div');
    pill.id = 'audio-pill';
    pill.className = 'audio-pill';
    pill.innerHTML = `
      <button id="audio-play-btn" class="audio-icon-btn" title="Play / Pause Ambient Audio" aria-pressed="false"></button>
      <button id="audio-mute-btn" class="audio-icon-btn" title="Mute / Unmute"></button>
      <input id="audio-vol" class="audio-vol" type="range" min="0" max="1" step="0.02" value="${this.volume}" title="Master Volume" />
      <select id="audio-mode" class="audio-select" title="Atmosphere">
        <option value="snowfall">Snowfall Ambient</option>
        <option value="cosmos">Deep Cosmos</option>
        <option value="silent">Silent</option>
      </select>
      <button id="audio-warmth-btn" class="audio-warmth-btn active" title="Toggle Tape & Rain Warmth">&#9679;</button>
    `;
    moduleBar.appendChild(pill);

    this.ui = {
      pill,
      playBtn: document.getElementById('audio-play-btn'),
      muteBtn: document.getElementById('audio-mute-btn'),
      volSlider: document.getElementById('audio-vol'),
      modeSelect: document.getElementById('audio-mode'),
      warmthBtn: document.getElementById('audio-warmth-btn'),
    };

    this.ui.playBtn.addEventListener('click', () => this.toggle());
    this.ui.muteBtn.addEventListener('click', () => this.toggleMute());
    this.ui.volSlider.addEventListener('input', (e) => this.setVolume(parseFloat(e.target.value)));
    this.ui.modeSelect.addEventListener('change', (e) => this.setMode(e.target.value));
    this.ui.warmthBtn.addEventListener('click', () => this.toggleWarmth());
    this.syncUI();
  }
}

const audioEngine = new MabelAudioEngine();
window.MabelAudio = audioEngine;

export function initAudioUI() {
  audioEngine.mountUI();
  return audioEngine;
}

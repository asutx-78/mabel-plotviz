const DEFAULT_TRACKS = [
  { id: 'yt-snowfall', type: 'youtube', title: 'Øneheart & reidenshi — snowfall', videoId: 'LlN8MPS7KQs' },
  { id: 'yt-antent', type: 'youtube', title: 'Antent — hope to see you', videoId: 'r9k74AGYZoU' },
  { id: 'yt-beanie', type: 'youtube', title: 'Chezile — Beanie', videoId: 'tERTBPdVivc' },
  { id: 'yt-faint', type: 'youtube', title: 'reidenshi — distorted memories', videoId: 'gSwi1Tk1gV8' },
  { id: 'yt-lofi', type: 'youtube', title: 'Lofi Girl — Relax / Study', videoId: 'jfKfPfyJRdk' },
  { id: 'synth-snowfall', type: 'synth', title: 'Offline Synth — Snowfall', synthMode: 'snowfall' },
  { id: 'synth-cosmos', type: 'synth', title: 'Offline Synth — Deep Cosmos', synthMode: 'cosmos' },
];

const STORAGE_KEY = 'mabel_custom_tracks_v1';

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
      lp = lp * 0.78 + white * 0.22;
      data[i] = lp * env;
    }
  }
  return buf;
}

function parseTrackInput(rawUrl) {
  const url = rawUrl.trim();
  if (!url) return null;
  const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  if (ytMatch) {
    return {
      id: `custom-yt-${ytMatch[1]}-${Date.now()}`,
      type: 'youtube',
      title: `YouTube (${ytMatch[1]})`,
      videoId: ytMatch[1],
      custom: true,
    };
  }
  if (/^https?:\/\//i.test(url)) {
    const name = url.split('/').pop().split('?')[0] || 'Custom Audio Stream';
    return {
      id: `custom-url-${Date.now()}`,
      type: 'audio',
      title: decodeURIComponent(name).slice(0, 40),
      url,
      custom: true,
    };
  }
  return null;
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

    this.playing = false;
    this.muted = false;
    this.volume = 0.55;
    this.synthMode = 'snowfall';
    this.tracks = this.loadTracks();
    this.trackIndex = 0;
    this.dropdownOpen = false;

    this.ytPlayer = null;
    this.ytReady = false;
    this.ytLoading = false;
    this.htmlAudio = null;

    this.chordIndex = 0;
    this.chordTimer = 0;
    this.melodyTimer = 0;
    this.activeVoices = [];
    this.listeners = new Set();
    this.ui = null;
  }

  loadTracks() {
    let custom = [];
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) custom = JSON.parse(saved);
    } catch {}
    return [...DEFAULT_TRACKS, ...(Array.isArray(custom) ? custom : [])];
  }

  saveCustomTracks() {
    try {
      const custom = this.tracks.filter((t) => t.custom);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(custom));
    } catch {}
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
      this.padFilter.frequency.value = 440;
      this.padFilter.Q.value = 0.85;

      this.padLfo = this.ctx.createOscillator();
      this.padLfo.type = 'sine';
      this.padLfo.frequency.value = 0.065;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 180;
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
    return ctx ? this.masterGain : null;
  }

  getReverbBus() {
    const ctx = this.ensureContext();
    return ctx ? this.convolver : null;
  }

  isPlaying() {
    return this.playing;
  }

  onStateChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    for (const fn of this.listeners) fn(this);
    this.syncUI();
  }

  getCurrentTrack() {
    return this.tracks[this.trackIndex] || this.tracks[0];
  }

  initYouTubeAPI() {
    if (this.ytLoading || this.ytReady) return;
    this.ytLoading = true;
    let host = document.getElementById('yt-audio-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'yt-audio-host';
      host.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;';
      const inner = document.createElement('div');
      inner.id = 'yt-audio-player';
      host.appendChild(inner);
      document.body.appendChild(host);
    }

    const createPlayer = () => {
      if (!window.YT || !window.YT.Player || this.ytPlayer) return;
      const track = this.getCurrentTrack();
      this.ytPlayer = new window.YT.Player('yt-audio-player', {
        height: '1',
        width: '1',
        videoId: track.videoId || DEFAULT_TRACKS[0].videoId,
        playerVars: { autoplay: 0, controls: 0, disablekb: 1, playsinline: 1, rel: 0 },
        events: {
          onReady: () => {
            this.ytReady = true;
            this.ytPlayer.setVolume(Math.round(this.muted ? 0 : this.volume * 100));
            if (this.playing && this.getCurrentTrack().type === 'youtube') {
              try { this.ytPlayer.playVideo(); } catch {}
            }
          },
          onStateChange: (e) => {
            if (e.data === 0 && this.playing && this.getCurrentTrack().type === 'youtube') {
              this.next();
            }
          },
          onError: () => {
            if (this.playing && this.getCurrentTrack().type === 'youtube') {
              this.startSynth();
            }
          },
        },
      });
    };

    if (window.YT && window.YT.Player) {
      createPlayer();
      return;
    }
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') prevReady();
      createPlayer();
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    tag.onerror = () => {
      this.ytLoading = false;
    };
    document.head.appendChild(tag);
  }

  triggerChord() {
    if (!this.ctx || !this.playing) return;
    const bank = this.synthMode === 'cosmos' ? CHORDS_COSMOS : CHORDS_SNOWFALL;
    const chord = bank[this.chordIndex % bank.length];
    this.chordIndex = (this.chordIndex + 1) % bank.length;
    const now = this.ctx.currentTime;
    const dur = 7.5;

    const allFreqs = [chord.root, ...chord.notes];
    allFreqs.forEach((freq, idx) => {
      const voiceGain = this.ctx.createGain();
      voiceGain.gain.setValueAtTime(0.0001, now);
      const peak = idx === 0 ? 0.06 : 0.036;
      voiceGain.gain.linearRampToValueAtTime(peak, now + 2.2);
      voiceGain.gain.setValueAtTime(peak * 0.82, now + dur - 2.8);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 1.6);

      const panner = this.ctx.createStereoPanner();
      panner.pan.value = idx === 0 ? 0 : (idx % 2 === 0 ? 1 : -1) * (0.2 + idx * 0.09);

      const o1 = this.ctx.createOscillator();
      o1.type = 'triangle';
      o1.frequency.value = freq;
      o1.detune.value = -5;

      const o2 = this.ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = freq;
      o2.detune.value = 5;

      o1.connect(voiceGain);
      o2.connect(voiceGain);
      voiceGain.connect(panner);
      panner.connect(this.padFilter);

      o1.start(now);
      o2.start(now);
      o1.stop(now + dur + 1.7);
      o2.stop(now + dur + 1.7);
      this.activeVoices.push(o1, o2);
    });
    if (this.activeVoices.length > 40) {
      this.activeVoices.splice(0, this.activeVoices.length - 24);
    }
  }

  triggerFeltBell() {
    if (!this.ctx || !this.playing) return;
    const bank = this.synthMode === 'cosmos' ? CHORDS_COSMOS : CHORDS_SNOWFALL;
    const prevIdx = (this.chordIndex - 1 + bank.length) % bank.length;
    const chord = bank[prevIdx];
    const freq = chord.melody[Math.floor(Math.random() * chord.melody.length)];
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 2.8);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.045, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = (Math.random() * 2 - 1) * 0.5;

    const o1 = this.ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = freq;

    o1.connect(filter);
    filter.connect(env);
    env.connect(panner);
    panner.connect(this.ambientGain);

    o1.start(now);
    o1.stop(now + 3.8);
  }

  startSynth() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopSynthLoops();
    const now = ctx.currentTime;
    this.padFilter.frequency.setTargetAtTime(this.synthMode === 'cosmos' ? 320 : 440, now, 0.5);
    this.ambientGain.gain.setTargetAtTime(0.85, now, 0.5);
    this.triggerChord();
    this.chordTimer = window.setInterval(() => this.triggerChord(), 7500);
    this.melodyTimer = window.setInterval(() => {
      if (Math.random() < 0.72) this.triggerFeltBell();
    }, 3000);
  }

  stopSynthLoops() {
    if (this.chordTimer) {
      clearInterval(this.chordTimer);
      this.chordTimer = 0;
    }
    if (this.melodyTimer) {
      clearInterval(this.melodyTimer);
      this.melodyTimer = 0;
    }
    if (this.ctx && this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.25);
    }
  }

  stopExternalPlayers() {
    if (this.ytPlayer && this.ytReady) {
      try { this.ytPlayer.pauseVideo(); } catch {}
    }
    if (this.htmlAudio) {
      try { this.htmlAudio.pause(); } catch {}
    }
  }

  play() {
    this.ensureContext();
    this.playing = true;
    const track = this.getCurrentTrack();
    this.stopSynthLoops();
    this.stopExternalPlayers();

    if (track.type === 'youtube') {
      this.initYouTubeAPI();
      if (this.ytPlayer && this.ytReady) {
        try {
          this.ytPlayer.loadVideoById(track.videoId);
          this.ytPlayer.setVolume(Math.round(this.muted ? 0 : this.volume * 100));
          this.ytPlayer.playVideo();
        } catch {
          this.startSynth();
        }
      } else {
        this.startSynth();
      }
    } else if (track.type === 'audio') {
      if (!this.htmlAudio) {
        this.htmlAudio = new Audio();
        this.htmlAudio.crossOrigin = 'anonymous';
        this.htmlAudio.addEventListener('ended', () => this.next());
      }
      this.htmlAudio.src = track.url;
      this.htmlAudio.volume = this.muted ? 0 : this.volume;
      this.htmlAudio.play().catch(() => this.startSynth());
    } else {
      this.synthMode = track.synthMode || 'snowfall';
      this.startSynth();
    }
    this.notify();
  }

  pause() {
    this.playing = false;
    this.stopSynthLoops();
    this.stopExternalPlayers();
    this.notify();
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  selectTrack(index) {
    this.trackIndex = ((index % this.tracks.length) + this.tracks.length) % this.tracks.length;
    if (this.playing) this.play();
    else this.notify();
  }

  prev() {
    this.selectTrack(this.trackIndex - 1);
  }

  next() {
    this.selectTrack(this.trackIndex + 1);
  }

  addCustomTrack(rawUrl) {
    const parsed = parseTrackInput(rawUrl);
    if (!parsed) return false;
    this.tracks.push(parsed);
    this.saveCustomTracks();
    this.selectTrack(this.tracks.length - 1);
    return true;
  }

  removeCustomTrack(id) {
    const idx = this.tracks.findIndex((t) => t.id === id);
    if (idx === -1) return;
    this.tracks.splice(idx, 1);
    if (this.trackIndex >= this.tracks.length) this.trackIndex = 0;
    this.saveCustomTracks();
    this.syncUI();
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    const effective = this.muted ? 0 : this.volume;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.08);
    }
    if (this.ytPlayer && this.ytReady) {
      try { this.ytPlayer.setVolume(Math.round(effective * 100)); } catch {}
    }
    if (this.htmlAudio) {
      this.htmlAudio.volume = effective;
    }
    this.syncUI();
  }

  toggleMute() {
    this.muted = !this.muted;
    this.setVolume(this.volume);
    this.notify();
  }

  duck(level = 0.15, durationSec = 0.8) {
    if (this.ctx && this.duckGain) {
      this.duckGain.gain.setTargetAtTime(Math.max(0, Math.min(1, level)), this.ctx.currentTime, durationSec * 0.33);
    }
    if (this.ytPlayer && this.ytReady) {
      try { this.ytPlayer.setVolume(Math.round((this.muted ? 0 : this.volume) * level * 100)); } catch {}
    }
  }

  unduck(durationSec = 1.0) {
    if (this.ctx && this.duckGain) {
      this.duckGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, durationSec * 0.33);
    }
    if (this.ytPlayer && this.ytReady) {
      try { this.ytPlayer.setVolume(Math.round((this.muted ? 0 : this.volume) * 100)); } catch {}
    }
  }

  pauseAmbient(durationSec = 0.4) {
    if (this.ctx && this.duckGain) {
      this.duckGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, durationSec * 0.25);
    }
    window.setTimeout(() => {
      this.pause();
      if (this.ctx && this.duckGain) this.duckGain.gain.value = 1.0;
    }, Math.round(durationSec * 1000));
  }

  renderPlaylist() {
    if (!this.ui || !this.ui.listEl) return;
    this.ui.listEl.innerHTML = this.tracks.map((t, i) => `
      <div class="audio-track-row ${i === this.trackIndex ? 'active' : ''}">
        <button class="audio-track-btn" data-track-idx="${i}">
          <span class="audio-track-tag">${t.type === 'youtube' ? 'YT' : t.type === 'audio' ? 'URL' : 'SYN'}</span>
          <span>${t.title}</span>
        </button>
        ${t.custom ? `<button class="audio-track-del" data-del-id="${t.id}" title="Remove">&times;</button>` : ''}
      </div>
    `).join('');

    this.ui.listEl.querySelectorAll('[data-track-idx]').forEach((b) => {
      b.addEventListener('click', () => {
        this.selectTrack(parseInt(b.dataset.trackIdx, 10));
        this.dropdownOpen = false;
        this.ui.dropdown.classList.add('hidden');
      });
    });
    this.ui.listEl.querySelectorAll('[data-del-id]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.removeCustomTrack(b.dataset.delId);
      });
    });
  }

  syncUI() {
    if (!this.ui) return;
    const { pill, playBtn, muteBtn, volSlider, trackName } = this.ui;
    const track = this.getCurrentTrack();
    if (pill) pill.classList.toggle('active', this.playing);
    if (trackName) trackName.textContent = track.title;
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', this.playing ? 'true' : 'false');
      playBtn.innerHTML = this.playing
        ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>'
        : '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg>';
    }
    if (muteBtn) {
      muteBtn.classList.toggle('muted', this.muted);
      muteBtn.innerHTML = this.muted
        ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>'
        : '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
    }
    if (volSlider) volSlider.value = String(this.volume);
    this.renderPlaylist();
  }

  mountUI() {
    if (document.getElementById('audio-pill')) return;
    const moduleBar = document.getElementById('module-bar');
    if (!moduleBar) return;

    const pill = document.createElement('div');
    pill.id = 'audio-pill';
    pill.className = 'audio-pill';
    pill.innerHTML = `
      <button id="audio-prev-btn" class="audio-icon-btn" title="Previous Track">&#9664;&#9664;</button>
      <button id="audio-play-btn" class="audio-icon-btn" title="Play / Pause" aria-pressed="false"></button>
      <button id="audio-next-btn" class="audio-icon-btn" title="Next Track">&#9654;&#9654;</button>
      <button id="audio-drop-btn" class="audio-track-pill" title="Open Playlist">
        <span id="audio-track-name" class="audio-track-name"></span>
        <span>&#9662;</span>
      </button>
      <button id="audio-mute-btn" class="audio-icon-btn" title="Mute / Unmute"></button>
      <input id="audio-vol" class="audio-vol" type="range" min="0" max="1" step="0.02" value="${this.volume}" title="Master Volume" />
      <div id="audio-dropdown" class="audio-dropdown hidden">
        <div id="audio-track-list" class="audio-track-list"></div>
        <div class="audio-add-row">
          <input id="audio-add-input" class="audio-add-input" type="text" placeholder="Paste YouTube or .mp3 URL..." />
          <button id="audio-add-btn" class="icon-btn">Add</button>
        </div>
      </div>
    `;
    moduleBar.appendChild(pill);

    this.ui = {
      pill,
      prevBtn: document.getElementById('audio-prev-btn'),
      playBtn: document.getElementById('audio-play-btn'),
      nextBtn: document.getElementById('audio-next-btn'),
      dropBtn: document.getElementById('audio-drop-btn'),
      trackName: document.getElementById('audio-track-name'),
      muteBtn: document.getElementById('audio-mute-btn'),
      volSlider: document.getElementById('audio-vol'),
      dropdown: document.getElementById('audio-dropdown'),
      listEl: document.getElementById('audio-track-list'),
      addInput: document.getElementById('audio-add-input'),
      addBtn: document.getElementById('audio-add-btn'),
    };

    this.ui.prevBtn.addEventListener('click', () => this.prev());
    this.ui.playBtn.addEventListener('click', () => this.toggle());
    this.ui.nextBtn.addEventListener('click', () => this.next());
    this.ui.muteBtn.addEventListener('click', () => this.toggleMute());
    this.ui.volSlider.addEventListener('input', (e) => this.setVolume(parseFloat(e.target.value)));
    this.ui.dropBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.dropdownOpen = !this.dropdownOpen;
      this.ui.dropdown.classList.toggle('hidden', !this.dropdownOpen);
    });
    this.ui.addBtn.addEventListener('click', () => {
      if (this.addCustomTrack(this.ui.addInput.value)) {
        this.ui.addInput.value = '';
      }
    });
    this.ui.addInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && this.addCustomTrack(this.ui.addInput.value)) {
        this.ui.addInput.value = '';
      }
    });
    document.addEventListener('click', (e) => {
      if (this.dropdownOpen && !pill.contains(e.target)) {
        this.dropdownOpen = false;
        this.ui.dropdown.classList.add('hidden');
      }
    });
    this.syncUI();
  }
}

const audioEngine = new MabelAudioEngine();
window.MabelAudio = audioEngine;

export function initAudioUI() {
  audioEngine.mountUI();
  return audioEngine;
}

const PLANET_FREQS = {
  Mercury: 141.27,
  Venus: 221.23,
  Earth: 136.1,
  Mars: 144.72,
  Pluto: 140.25,
  Ceres: 172.06,
  Moon: 210.42,
  Titan: 183.58,
  Europa: 194.18,
  Phobos: 158.0,
  Deimos: 168.0,
  Io: 176.0,
  Ganymede: 164.0,
  Callisto: 152.0,
  Enceladus: 204.0,
  Titania: 190.0,
  Triton: 178.0,
  Charon: 148.0,
};

const GAS_GIANTS = {
  Jupiter: { band: 680, sweep: 380, rate: 0.28, q: 6.0, f1: 144, f2: 216, hum: 0.28 },
  Saturn: { band: 920, sweep: 420, rate: 0.19, q: 7.5, f1: 192, f2: 288, hum: 0.24 },
  Uranus: { band: 1180, sweep: 340, rate: 0.22, q: 6.5, f1: 256, f2: 384, hum: 0.18 },
  Neptune: { band: 540, sweep: 310, rate: 0.33, q: 5.5, f1: 162, f2: 243, hum: 0.26 },
};

function createAudioEngine() {
  const state = {
    muted: true,
    masterVolume: 0.55,
    ambienceEnabled: true,
    sfxEnabled: true,
    ducked: false,
    contextModule: 'mandelbrot',
    solar: { mode: 'orbit', bodyId: 'Sun', obsWorld: 'Earth' },
  };

  let ctx = null;
  let masterGain = null;
  let ambienceBus = null;
  let sfxBus = null;
  let spaceBus = null;

  let spaceNodes = null;
  let ui = {};

  function buildNoiseBuffer(audioCtx) {
    const len = audioCtx.sampleRate * 2;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.12;
    }
    return buf;
  }

  function ensureContext() {
    if (ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(ctx.destination);

    ambienceBus = ctx.createGain();
    ambienceBus.gain.value = 1;
    ambienceBus.connect(masterGain);

    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.85;
    sfxBus.connect(masterGain);

    spaceBus = ctx.createGain();
    spaceBus.gain.value = 0;
    spaceBus.connect(masterGain);

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 420;
    padFilter.Q.value = 0.9;

    const padPanner = ctx.createStereoPanner();
    padPanner.pan.value = 0;
    padFilter.connect(padPanner);
    padPanner.connect(ambienceBus);

    const filterLfo = ctx.createOscillator();
    filterLfo.frequency.value = 0.07;
    const filterLfoGain = ctx.createGain();
    filterLfoGain.gain.value = 210;
    filterLfo.connect(filterLfoGain);
    filterLfoGain.connect(padFilter.frequency);
    filterLfo.start();

    const panLfo = ctx.createOscillator();
    panLfo.frequency.value = 0.045;
    const panLfoGain = ctx.createGain();
    panLfoGain.gain.value = 0.35;
    panLfo.connect(panLfoGain);
    panLfoGain.connect(padPanner.pan);
    panLfo.start();

    const padNotes = [
      { freq: 108, type: 'sine', detune: -4, gain: 0.16 },
      { freq: 162, type: 'triangle', detune: 3, gain: 0.09 },
      { freq: 216, type: 'sine', detune: -3, gain: 0.11 },
      { freq: 324, type: 'sine', detune: 5, gain: 0.06 },
      { freq: 432, type: 'triangle', detune: -5, gain: 0.04 },
    ];
    for (const n of padNotes) {
      const osc = ctx.createOscillator();
      osc.type = n.type;
      osc.frequency.value = n.freq;
      osc.detune.value = n.detune;
      const g = ctx.createGain();
      g.gain.value = n.gain;
      osc.connect(g);
      g.connect(padFilter);
      osc.start();
    }

    const humOsc1 = ctx.createOscillator();
    humOsc1.type = 'sine';
    humOsc1.frequency.value = 54;
    const humOsc2 = ctx.createOscillator();
    humOsc2.type = 'sine';
    humOsc2.frequency.value = 81;
    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 180;
    const humGain = ctx.createGain();
    humGain.gain.value = 0.25;
    humOsc1.connect(humFilter);
    humOsc2.connect(humFilter);
    humFilter.connect(humGain);
    humGain.connect(spaceBus);
    humOsc1.start();
    humOsc2.start();

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buildNoiseBuffer(ctx);
    noiseSrc.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 600;
    noiseFilter.Q.value = 4;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.08;
    const noiseLfo = ctx.createOscillator();
    noiseLfo.frequency.value = 0.2;
    const noiseLfoGain = ctx.createGain();
    noiseLfoGain.gain.value = 240;
    noiseLfo.connect(noiseLfoGain);
    noiseLfoGain.connect(noiseFilter.frequency);
    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(spaceBus);
    noiseSrc.start();
    noiseLfo.start();

    const shimmer1 = ctx.createOscillator();
    shimmer1.type = 'sine';
    shimmer1.frequency.value = 136.1;
    const shimmer2 = ctx.createOscillator();
    shimmer2.type = 'triangle';
    shimmer2.frequency.value = 204.15;
    const shimmerFilter = ctx.createBiquadFilter();
    shimmerFilter.type = 'lowpass';
    shimmerFilter.frequency.value = 720;
    const shimmerGain = ctx.createGain();
    shimmerGain.gain.value = 0.12;
    shimmer1.connect(shimmerFilter);
    shimmer2.connect(shimmerFilter);
    shimmerFilter.connect(shimmerGain);
    shimmerGain.connect(spaceBus);
    shimmer1.start();
    shimmer2.start();

    spaceNodes = {
      humOsc1,
      humOsc2,
      humGain,
      noiseFilter,
      noiseGain,
      noiseLfo,
      noiseLfoGain,
      shimmer1,
      shimmer2,
      shimmerGain,
    };

    applyRouting(0.05);
    return true;
  }

  function applyRouting(rampSec = 0.3) {
    if (!ctx) return;
    const now = ctx.currentTime;
    const targetMaster = state.muted || document.hidden ? 0 : state.masterVolume;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(targetMaster, now, rampSec / 3);

    const isSolar = state.contextModule === 'solarsystem';
    const targetAmb = !state.ambienceEnabled || state.ducked ? 0 : isSolar ? 0.14 : 1.0;
    const targetSpace = isSolar ? 0.9 : 0;

    ambienceBus.gain.cancelScheduledValues(now);
    ambienceBus.gain.setTargetAtTime(targetAmb, now, 0.25);

    spaceBus.gain.cancelScheduledValues(now);
    spaceBus.gain.setTargetAtTime(targetSpace, now, 0.25);

    updateSolarNodes(now);
  }

  function updateSolarNodes(now) {
    if (!spaceNodes || state.contextModule !== 'solarsystem') return;
    const t = 0.3;
    const { mode, bodyId, obsWorld } = state.solar;

    if (mode === 'sky') {
      const airless = obsWorld === 'Moon' || obsWorld === 'Europa';
      spaceNodes.humOsc1.frequency.setTargetAtTime(46, now, t);
      spaceNodes.humOsc2.frequency.setTargetAtTime(69, now, t);
      spaceNodes.humGain.gain.setTargetAtTime(airless ? 0.06 : 0.12, now, t);
      spaceNodes.noiseFilter.type = 'lowpass';
      spaceNodes.noiseFilter.frequency.setTargetAtTime(airless ? 120 : 320, now, t);
      spaceNodes.noiseFilter.Q.setTargetAtTime(0.8, now, t);
      spaceNodes.noiseLfo.frequency.setTargetAtTime(0.12, now, t);
      spaceNodes.noiseLfoGain.gain.setTargetAtTime(airless ? 15 : 95, now, t);
      spaceNodes.noiseGain.gain.setTargetAtTime(airless ? 0.01 : 0.18, now, t);
      spaceNodes.shimmer1.frequency.setTargetAtTime(216, now, t);
      spaceNodes.shimmer2.frequency.setTargetAtTime(324, now, t);
      spaceNodes.shimmerGain.gain.setTargetAtTime(airless ? 0.03 : 0.13, now, t);
      return;
    }

    if (bodyId === 'Sun') {
      spaceNodes.humOsc1.frequency.setTargetAtTime(44, now, t);
      spaceNodes.humOsc2.frequency.setTargetAtTime(66, now, t);
      spaceNodes.humGain.gain.setTargetAtTime(0.42, now, t);
      spaceNodes.noiseFilter.type = 'lowpass';
      spaceNodes.noiseFilter.frequency.setTargetAtTime(86, now, t);
      spaceNodes.noiseFilter.Q.setTargetAtTime(1.4, now, t);
      spaceNodes.noiseLfo.frequency.setTargetAtTime(0.16, now, t);
      spaceNodes.noiseLfoGain.gain.setTargetAtTime(26, now, t);
      spaceNodes.noiseGain.gain.setTargetAtTime(0.32, now, t);
      spaceNodes.shimmer1.frequency.setTargetAtTime(108, now, t);
      spaceNodes.shimmer2.frequency.setTargetAtTime(162, now, t);
      spaceNodes.shimmerGain.gain.setTargetAtTime(0.06, now, t);
      return;
    }

    const giant = GAS_GIANTS[bodyId];
    if (giant) {
      spaceNodes.humOsc1.frequency.setTargetAtTime(52, now, t);
      spaceNodes.humOsc2.frequency.setTargetAtTime(78, now, t);
      spaceNodes.humGain.gain.setTargetAtTime(giant.hum, now, t);
      spaceNodes.noiseFilter.type = 'bandpass';
      spaceNodes.noiseFilter.frequency.setTargetAtTime(giant.band, now, t);
      spaceNodes.noiseFilter.Q.setTargetAtTime(giant.q, now, t);
      spaceNodes.noiseLfo.frequency.setTargetAtTime(giant.rate, now, t);
      spaceNodes.noiseLfoGain.gain.setTargetAtTime(giant.sweep, now, t);
      spaceNodes.noiseGain.gain.setTargetAtTime(0.24, now, t);
      spaceNodes.shimmer1.frequency.setTargetAtTime(giant.f1, now, t);
      spaceNodes.shimmer2.frequency.setTargetAtTime(giant.f2, now, t);
      spaceNodes.shimmerGain.gain.setTargetAtTime(0.18, now, t);
      return;
    }

    const baseF = PLANET_FREQS[bodyId] || 136.1;
    spaceNodes.humOsc1.frequency.setTargetAtTime(baseF * 0.5, now, t);
    spaceNodes.humOsc2.frequency.setTargetAtTime(baseF * 0.75, now, t);
    spaceNodes.humGain.gain.setTargetAtTime(0.2, now, t);
    spaceNodes.noiseFilter.type = 'bandpass';
    spaceNodes.noiseFilter.frequency.setTargetAtTime(420, now, t);
    spaceNodes.noiseFilter.Q.setTargetAtTime(2.0, now, t);
    spaceNodes.noiseLfo.frequency.setTargetAtTime(0.08, now, t);
    spaceNodes.noiseLfoGain.gain.setTargetAtTime(80, now, t);
    spaceNodes.noiseGain.gain.setTargetAtTime(0.03, now, t);
    spaceNodes.shimmer1.frequency.setTargetAtTime(baseF, now, t);
    spaceNodes.shimmer2.frequency.setTargetAtTime(baseF * 1.5, now, t);
    spaceNodes.shimmerGain.gain.setTargetAtTime(0.19, now, t);
  }

  function playClick(freq = 864) {
    if (state.muted || !state.sfxEnabled || !ctx || document.hidden) return;
    if (ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.35, now + 0.045);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(g);
    g.connect(sfxBus);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  function updateUI() {
    if (!ui.pill) return;
    ui.pill.classList.toggle('active', !state.muted);
    ui.pill.setAttribute('aria-pressed', String(!state.muted));
    if (ui.label) ui.label.textContent = state.muted ? 'Sound Off' : 'Sound On';
    if (ui.iconOn && ui.iconOff) {
      ui.iconOn.classList.toggle('hidden', state.muted);
      ui.iconOff.classList.toggle('hidden', !state.muted);
    }
  }

  function toggleMute() {
    if (state.muted) {
      if (!ensureContext()) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      state.muted = false;
      applyRouting(0.3);
      playClick(1080);
    } else {
      state.muted = true;
      applyRouting(0.3);
    }
    updateUI();
  }

  function mountUI() {
    const pill = document.getElementById('audio-pill');
    const gear = document.getElementById('audio-gear');
    const pop = document.getElementById('audio-popover');
    const wrap = document.getElementById('audio-wrap');
    const vol = document.getElementById('audio-vol');
    const amb = document.getElementById('audio-ambience');
    const sfx = document.getElementById('audio-sfx');
    if (!pill || !wrap) return;

    ui = {
      pill,
      gear,
      pop,
      wrap,
      label: document.getElementById('audio-pill-label'),
      iconOn: document.getElementById('audio-icon-on'),
      iconOff: document.getElementById('audio-icon-off'),
    };

    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMute();
    });

    if (gear && pop) {
      gear.addEventListener('click', (e) => {
        e.stopPropagation();
        pop.classList.toggle('hidden');
      });
      document.addEventListener('click', (e) => {
        if (!wrap.contains(e.target)) pop.classList.add('hidden');
      });
    }

    if (vol) {
      vol.value = Math.round(state.masterVolume * 100);
      vol.addEventListener('input', () => {
        state.masterVolume = Math.max(0, Math.min(1, parseFloat(vol.value) / 100));
        applyRouting(0.08);
      });
    }

    if (amb) {
      amb.checked = state.ambienceEnabled;
      amb.addEventListener('change', () => {
        state.ambienceEnabled = amb.checked;
        applyRouting(0.2);
      });
    }

    if (sfx) {
      sfx.checked = state.sfxEnabled;
      sfx.addEventListener('change', () => {
        state.sfxEnabled = sfx.checked;
      });
    }

    document.addEventListener('click', (e) => {
      if (state.muted || !state.sfxEnabled) return;
      const target = e.target.closest('button');
      if (!target || target.id === 'audio-pill' || target.id === 'audio-gear') return;
      if (target.classList.contains('module-item')) playClick(1080);
      else if (target.classList.contains('ss-view-btn') || target.classList.contains('chip-btn')) playClick(920);
      else playClick(780);
    }, true);

    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      applyRouting(document.hidden ? 0.15 : 0.3);
    });

    updateUI();
  }

  mountUI();

  return {
    setContext(moduleName) {
      state.contextModule = moduleName || 'mandelbrot';
      applyRouting(0.3);
    },
    duckGlobal(shouldDuck) {
      state.ducked = Boolean(shouldDuck);
      applyRouting(0.25);
    },
    setSolarState(next) {
      if (next && typeof next === 'object') {
        Object.assign(state.solar, next);
        applyRouting(0.25);
      }
    },
    playClick,
    toggleMute,
    isMuted: () => state.muted,
  };
}

window.MabelAudio = createAudioEngine();

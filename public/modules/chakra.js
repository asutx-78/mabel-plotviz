const CHAKRAS = [
  { id: 'crown', name: 'Sahasrara (Crown)', short: 'Crown', freq: 963, bija: 'AUM', petals: 24, color: '#c084fc', glow: '#f8fafc' },
  { id: 'thirdeye', name: 'Ajna (Third Eye)', short: 'Third Eye', freq: 852, bija: 'OM', petals: 2, color: '#6366f1', glow: '#a5b4fc' },
  { id: 'throat', name: 'Vishuddha (Throat)', short: 'Throat', freq: 741, bija: 'HAM', petals: 16, color: '#38bdf8', glow: '#bae6fd' },
  { id: 'heart', name: 'Anahata (Heart)', short: 'Heart', freq: 639, bija: 'YAM', petals: 12, color: '#22c55e', glow: '#86efac' },
  { id: 'solar', name: 'Manipura (Solar Plexus)', short: 'Solar', freq: 528, bija: 'RAM', petals: 10, color: '#eab308', glow: '#fef08a' },
  { id: 'sacral', name: 'Svadhisthana (Sacral)', short: 'Sacral', freq: 417, bija: 'VAM', petals: 6, color: '#f97316', glow: '#fdba74' },
  { id: 'root', name: 'Muladhara (Root)', short: 'Root', freq: 396, bija: 'LAM', petals: 4, color: '#ef4444', glow: '#fca5a5' },
];

const EXTRA_PRESETS = [
  { id: 'grounding', name: '174 Hz Grounding', freq: 174, bija: 'OM', color: '#f87171' },
  { id: 'restoration', name: '285 Hz Restoration', freq: 285, bija: 'SO', color: '#fb923c' },
  { id: 'naturalA', name: '432 Hz Natural A', freq: 432, bija: 'AUM', color: '#facc15' },
  { id: 'cosmicOm', name: '136.1 Hz Cosmic OM', freq: 136.1, bija: 'OM', color: '#a78bfa' },
];

const BRAINWAVE_PRESETS = [
  { id: 'delta', label: 'Delta 2 Hz (Sleep)', df: 2 },
  { id: 'theta', label: 'Theta 6 Hz (Meditation)', df: 6 },
  { id: 'alpha', label: 'Alpha 10 Hz (Focus)', df: 10 },
  { id: 'gamma', label: 'Gamma 40 Hz (Clarity)', df: 40 },
];

const BREATH_PATTERNS = {
  off: null,
  box: [
    { label: 'Inhale', sec: 4, dir: 'in' },
    { label: 'Hold', sec: 4, dir: 'hold1' },
    { label: 'Exhale', sec: 4, dir: 'out' },
    { label: 'Hold', sec: 4, dir: 'hold0' },
  ],
  calm478: [
    { label: 'Inhale', sec: 4, dir: 'in' },
    { label: 'Hold', sec: 7, dir: 'hold1' },
    { label: 'Exhale', sec: 8, dir: 'out' },
  ],
  pranayama: [
    { label: 'Inhale', sec: 4, dir: 'in' },
    { label: 'Hold', sec: 4, dir: 'hold1' },
    { label: 'Exhale', sec: 8, dir: 'out' },
  ],
};

const CYMATICS_VERT = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const CYMATICS_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;
uniform vec2 u_res;
uniform float u_time;
uniform float u_n;
uniform float u_m;
uniform float u_amp;
uniform vec3 u_col;
uniform float u_breath;

void main() {
  vec2 p = (v_uv - 0.5) * 2.0;
  p.x *= u_res.x / max(1.0, u_res.y);
  float r = length(p);
  float plate = smoothstep(0.96, 0.92, r);

  float pi = 3.14159265;
  vec2 q = p * (1.0 + u_amp * 0.04 - u_breath * 0.04);
  float w1 = cos(u_n * pi * q.x) * cos(u_m * pi * q.y) - cos(u_m * pi * q.x) * cos(u_n * pi * q.y);
  float w2 = cos((u_n + 1.0) * pi * q.x) * cos((u_m - 0.5) * pi * q.y) - cos((u_m - 0.5) * pi * q.x) * cos((u_n + 1.0) * pi * q.y);
  float wave = mix(w1, w2, 0.22 * sin(u_time * 0.6) + 0.22);

  float nodal = exp(-abs(wave) * (10.0 - u_amp * 4.0));
  float fine = exp(-abs(wave) * 32.0);
  float ring = exp(-abs(r - 0.92) * 55.0) * 0.65;

  vec3 bg = vec3(0.025, 0.03, 0.055);
  vec3 col = bg + u_col * (nodal * (0.65 + u_amp * 0.6) * plate) + vec3(1.0) * (fine * 0.55 * plate) + u_col * ring;
  outColor = vec4(col, 1.0);
}`;

function hexToRgbNorm(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function createChakraModule({ canvas, glCanvas, panelBody, hud }) {
  const state = {
    playing: false,
    freq: 528,
    df: 6,
    binaural: true,
    isochronic: false,
    timbre: 'sine',
    volume: 0.45,
    blendAmbient: false,
    activeChakraId: 'solar',
    visualMode: 'mandala',
    ascentMode: false,
    sessionMinutes: 10,
    sessionElapsed: 0,
    breathMode: 'off',
  };

  let active = false;
  let rafId = 0;
  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;
  let currentFps = 60;
  let cleanupFns = [];

  let ctx = null;
  let masterGain = null;
  let warmFilter = null;
  let compressor = null;
  let breathGain = null;
  let breathLfo = null;
  let breathDepth = null;
  let isoGain = null;
  let isoOsc = null;
  let isoDepth = null;
  let analyser = null;
  let analyserL = null;
  let analyserR = null;
  let leftPan = null;
  let rightPan = null;
  let activeVoices = [];
  let freqData = null;
  let timeDataL = null;
  let timeDataR = null;
  let bellTimer = 0;
  let gl = null;
  let glProg = null;
  let glBuf = null;
  let uLocs = {};
  let els = {};

  function getActiveChakraMeta() {
    const c = CHAKRAS.find((x) => x.id === state.activeChakraId);
    if (c) return c;
    const ex = EXTRA_PRESETS.find((x) => x.id === state.activeChakraId);
    if (ex) return { ...ex, petals: 8, glow: '#ffffff', short: ex.name };
    return CHAKRAS[4];
  }

  function makeWarmReverbIR(audioCtx, seconds = 2.6, decay = 2.4) {
    const rate = audioCtx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = audioCtx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const w = Math.random() * 2 - 1;
        lp = lp * 0.78 + w * 0.22;
        data[i] = lp * env;
      }
    }
    return buf;
  }

  function ensureAudio() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const api = window.MabelAudio;
    ctx = api ? api.getContext() : new (window.AudioContext || window.webkitAudioContext)();
    if (!ctx) return null;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0;

    warmFilter = ctx.createBiquadFilter();
    warmFilter.type = 'lowpass';
    warmFilter.frequency.value = 1400;
    warmFilter.Q.value = 0.7;

    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.2;

    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.78;

    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.26;

    const convolver = ctx.createConvolver();
    convolver.buffer = makeWarmReverbIR(ctx, 2.6, 2.4);

    breathGain = ctx.createGain();
    breathGain.gain.value = 1.0;

    breathLfo = ctx.createOscillator();
    breathLfo.type = 'sine';
    breathLfo.frequency.value = 0.12;
    breathDepth = ctx.createGain();
    breathDepth.gain.value = 0.08;
    breathLfo.connect(breathDepth);
    breathDepth.connect(breathGain.gain);
    breathLfo.start();

    isoGain = ctx.createGain();
    isoGain.gain.value = 1;

    leftPan = ctx.createStereoPanner();
    leftPan.pan.value = state.binaural ? -1 : 0;

    rightPan = ctx.createStereoPanner();
    rightPan.pan.value = state.binaural ? 1 : 0;

    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    freqData = new Uint8Array(analyser.frequencyBinCount);

    const splitter = ctx.createChannelSplitter(2);
    analyserL = ctx.createAnalyser();
    analyserL.fftSize = 512;
    analyserR = ctx.createAnalyser();
    analyserR.fftSize = 512;
    timeDataL = new Uint8Array(analyserL.fftSize);
    timeDataR = new Uint8Array(analyserR.fftSize);

    leftPan.connect(breathGain);
    rightPan.connect(breathGain);
    breathGain.connect(isoGain);
    isoGain.connect(masterGain);
    masterGain.connect(warmFilter);
    warmFilter.connect(compressor);
    compressor.connect(dryGain);
    compressor.connect(convolver);
    convolver.connect(wetGain);
    dryGain.connect(analyser);
    wetGain.connect(analyser);
    analyser.connect(splitter);
    splitter.connect(analyserL, 0);
    splitter.connect(analyserR, 1);
    analyser.connect(ctx.destination);

    isoOsc = ctx.createOscillator();
    isoOsc.type = 'sine';
    isoOsc.frequency.value = state.df;
    isoDepth = ctx.createGain();
    isoDepth.gain.value = 0;
    isoOsc.connect(isoDepth);
    isoDepth.connect(isoGain.gain);
    isoOsc.start();

    return ctx;
  }

  function stopVoices() {
    if (!activeVoices.length) return;
    const old = activeVoices;
    activeVoices = [];
    const now = ctx ? ctx.currentTime : 0;
    for (const v of old) {
      try {
        if (v.gain && ctx) {
          v.gain.gain.setTargetAtTime(0.0001, now, 0.08);
        }
        if (typeof v.osc.stop === 'function' && ctx) {
          v.osc.stop(now + 0.32);
        }
      } catch {}
    }
    window.setTimeout(() => {
      for (const v of old) {
        try { v.osc.disconnect(); } catch {}
        try { if (v.gain) v.gain.disconnect(); } catch {}
        try { if (v.filter) v.filter.disconnect(); } catch {}
      }
    }, 360);
  }

  function rebuildVoices() {
    if (!ctx || !state.playing) return;
    stopVoices();
    const now = ctx.currentTime;
    const f = Math.max(20, state.freq);
    const fR = state.binaural || state.isochronic ? f + state.df : f;

    const addVoice = (ratio, offsetHz, type, mixVal, panTarget, lpFreq = 0) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      const base = panTarget === rightPan ? fR : f;
      osc.frequency.value = base * ratio + offsetHz;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(mixVal, now + 0.25);
      let filter = null;
      if (lpFreq > 0) {
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = lpFreq;
        filter.Q.value = 0.6;
        osc.connect(filter);
        filter.connect(g);
      } else {
        osc.connect(g);
      }
      g.connect(panTarget);
      osc.start(now);
      activeVoices.push({ osc, gain: g, filter, ratio, offsetHz, side: panTarget === rightPan ? 'R' : 'L' });
    };

    if (state.timbre === 'sine') {
      addVoice(1.0, 0, 'sine', 0.70, leftPan);
      addVoice(0.5, 0, 'sine', 0.25, leftPan);
      addVoice(1.0, 0, 'sine', 0.70, rightPan);
      addVoice(0.5, 0, 'sine', 0.25, rightPan);
    } else if (state.timbre === 'bowl') {
      addVoice(1.0, 0, 'sine', 0.75, leftPan);
      addVoice(2.0, 0, 'sine', 0.10, leftPan);
      addVoice(2.756, 0, 'sine', 0.03, leftPan);
      addVoice(1.0, 0.6, 'sine', 0.15, leftPan);
      addVoice(1.0, 0, 'sine', 0.75, rightPan);
      addVoice(2.0, 0, 'sine', 0.10, rightPan);
      addVoice(2.756, 0, 'sine', 0.03, rightPan);
      addVoice(1.0, 0.6, 'sine', 0.15, rightPan);
    } else {
      addVoice(0.5, 0, 'triangle', 0.28, leftPan, 950);
      addVoice(0.75, 0, 'sine', 0.24, leftPan);
      addVoice(1.0, 0, 'sine', 0.36, leftPan);
      addVoice(1.0017, 0, 'sine', 0.18, rightPan);
      addVoice(0.5, 0, 'triangle', 0.28, rightPan, 950);
      addVoice(0.75, 0, 'sine', 0.24, rightPan);
    }
  }

  function updateAudioParams() {
    if (!ctx) return;
    const now = ctx.currentTime;
    const f = Math.max(20, state.freq);
    const fR = state.binaural ? f + state.df : f;
    leftPan.pan.setTargetAtTime(state.binaural ? -1 : 0, now, 0.08);
    rightPan.pan.setTargetAtTime(state.binaural ? 1 : 0, now, 0.08);
    isoOsc.frequency.setTargetAtTime(Math.max(0.5, state.df), now, 0.08);
    isoGain.gain.setTargetAtTime(state.isochronic ? 0.875 : 1.0, now, 0.08);
    isoDepth.gain.setTargetAtTime(state.isochronic ? 0.125 : 0.0, now, 0.08);
    if (breathDepth) {
      breathDepth.gain.setTargetAtTime(state.timbre === 'sine' ? 0.08 : 0.03, now, 0.15);
    }
    for (const v of activeVoices) {
      const base = v.side === 'R' ? fR : f;
      v.osc.frequency.setTargetAtTime(base * v.ratio + (v.offsetHz || 0), now, 0.08);
    }
    if (masterGain && state.playing) {
      masterGain.gain.setTargetAtTime(Math.min(0.22, state.volume * 0.22), now, 0.12);
    }
  }

  function ringCompletionBell() {
    const c = ensureAudio();
    if (!c) return;
    const now = c.currentTime;
    [528, 1056, 1455].forEach((freq, idx) => {
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14 / (idx + 1), now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 4.0);
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq;
      o.connect(g);
      g.connect(c.destination);
      o.start(now);
      o.stop(now + 4.1);
    });
  }

  function startAudio() {
    const c = ensureAudio();
    if (!c) return;
    if (!state.blendAmbient && window.MabelAudio && window.MabelAudio.isPlaying()) {
      window.MabelAudio.pauseAmbient(0.5);
    }
    state.playing = true;
    rebuildVoices();
    updateAudioParams();
    masterGain.gain.setTargetAtTime(Math.min(0.22, state.volume * 0.22), c.currentTime, 0.16);
    if (els.playBtn) {
      els.playBtn.textContent = 'Pause Generator';
      els.playBtn.classList.add('active');
    }
  }

  function stopAudio() {
    state.playing = false;
    if (ctx && masterGain) {
      masterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.16);
    }
    window.setTimeout(() => {
      if (!state.playing) stopVoices();
    }, 520);
    if (els.playBtn) {
      els.playBtn.textContent = 'Play Frequency';
      els.playBtn.classList.remove('active');
    }
  }

  function togglePlay() {
    if (state.playing) stopAudio();
    else startAudio();
  }

  function selectChakra(id) {
    const c = CHAKRAS.find((x) => x.id === id) || EXTRA_PRESETS.find((x) => x.id === id);
    if (!c) return;
    state.activeChakraId = c.id;
    state.freq = c.freq;
    if (els.inFreq) els.inFreq.value = c.freq;
    if (els.slFreq) els.slFreq.value = Math.min(2000, Math.max(20, c.freq));
    updateAudioParams();
    syncSpineUI();
    panelBody.querySelectorAll('[data-chakra]').forEach((b) => b.classList.toggle('active', b.dataset.chakra === c.id));
  }

  function syncSpineUI() {
    if (!els.spine) return;
    els.spine.querySelectorAll('.chakra-node').forEach((n) => {
      n.classList.toggle('active', n.dataset.chakra === state.activeChakraId);
    });
  }

  function getBreathState() {
    const pattern = BREATH_PATTERNS[state.breathMode];
    if (!pattern) return { active: false, scale: 0, label: '' };
    const total = pattern.reduce((s, p) => s + p.sec, 0);
    const t = (performance.now() / 1000) % total;
    let acc = 0;
    for (const step of pattern) {
      if (t < acc + step.sec) {
        const p = (t - acc) / step.sec;
        let scale = 0.5;
        if (step.dir === 'in') scale = p;
        else if (step.dir === 'hold1') scale = 1;
        else if (step.dir === 'out') scale = 1 - p;
        else scale = 0;
        return { active: true, scale, label: `${step.label} (${Math.ceil(step.sec - (t - acc))}s)` };
      }
      acc += step.sec;
    }
    return { active: false, scale: 0, label: '' };
  }

  function getAudioMetrics() {
    let amp = 0;
    if (analyser && freqData && state.playing) {
      analyser.getByteFrequencyData(freqData);
      let sum = 0;
      for (let i = 0; i < 64; i++) sum += freqData[i];
      amp = sum / (64 * 255);
    }
    return { amp };
  }

  function initGL() {
    if (gl) return true;
    gl = glCanvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true });
    if (!gl) return false;
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const vs = compile(gl.VERTEX_SHADER, CYMATICS_VERT);
    const fs = compile(gl.FRAGMENT_SHADER, CYMATICS_FRAG);
    glProg = gl.createProgram();
    gl.attachShader(glProg, vs);
    gl.attachShader(glProg, fs);
    gl.linkProgram(glProg);
    glBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, glBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    uLocs = {
      res: gl.getUniformLocation(glProg, 'u_res'),
      time: gl.getUniformLocation(glProg, 'u_time'),
      n: gl.getUniformLocation(glProg, 'u_n'),
      m: gl.getUniformLocation(glProg, 'u_m'),
      amp: gl.getUniformLocation(glProg, 'u_amp'),
      col: gl.getUniformLocation(glProg, 'u_col'),
      breath: gl.getUniformLocation(glProg, 'u_breath'),
    };
    return true;
  }

  function renderCymatics(nowSec, amp, breath) {
    if (!initGL()) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    if (glCanvas.width !== w || glCanvas.height !== h) {
      glCanvas.width = w;
      glCanvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.useProgram(glProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, glBuf);
    const loc = gl.getAttribLocation(glProg, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const meta = getActiveChakraMeta();
    const rgb = hexToRgbNorm(meta.color);
    const nMode = 2.0 + ((state.freq / 120) % 7.5);
    const mMode = 3.0 + ((state.freq / 75) % 9.0);

    gl.uniform2f(uLocs.res, w, h);
    gl.uniform1f(uLocs.time, nowSec);
    gl.uniform1f(uLocs.n, nMode);
    gl.uniform1f(uLocs.m, mMode);
    gl.uniform1f(uLocs.amp, amp + (state.playing ? 0.15 : 0.05));
    gl.uniform3f(uLocs.col, rgb[0], rgb[1], rgb[2]);
    gl.uniform1f(uLocs.breath, breath.active ? breath.scale : 0);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    glCanvas.dataset.ready = '1';
  }

  function renderMandala(nowSec, amp, breath) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const c = canvas.getContext('2d');
    c.save();
    c.scale(dpr, dpr);

    c.fillStyle = '#060810';
    c.fillRect(0, 0, w, h);

    const meta = getActiveChakraMeta();
    const cx = w * 0.5;
    const cy = h * 0.5;
    const baseR = Math.min(w, h) * 0.24 * (1 + amp * 0.16 + (breath.active ? (breath.scale - 0.5) * 0.16 : 0));

    const aura = c.createRadialGradient(cx, cy, baseR * 0.1, cx, cy, baseR * 1.9);
    aura.addColorStop(0, `${meta.color}44`);
    aura.addColorStop(0.5, `${meta.color}18`);
    aura.addColorStop(1, 'rgba(6, 8, 16, 0)');
    c.fillStyle = aura;
    c.beginPath();
    c.arc(cx, cy, baseR * 1.9, 0, Math.PI * 2);
    c.fill();

    if (freqData && state.playing) {
      c.strokeStyle = `${meta.glow}66`;
      c.lineWidth = 1.4;
      c.beginPath();
      const bins = 64;
      for (let i = 0; i <= bins; i++) {
        const ang = (i / bins) * Math.PI * 2;
        const mag = freqData[i % bins] / 255;
        const rr = baseR * 1.25 + mag * 46;
        const px = cx + Math.cos(ang) * rr;
        const py = cy + Math.sin(ang) * rr;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.stroke();
    }

    c.save();
    c.translate(cx, cy);
    c.rotate(nowSec * 0.12);
    const petals = meta.petals || 8;
    for (let i = 0; i < petals; i++) {
      const ang = (i / petals) * Math.PI * 2;
      c.save();
      c.rotate(ang);
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(baseR * 0.34, -baseR * 0.32, baseR, 0);
      c.quadraticCurveTo(baseR * 0.34, baseR * 0.32, 0, 0);
      c.fillStyle = `${meta.color}28`;
      c.strokeStyle = `${meta.color}cc`;
      c.lineWidth = 1.5;
      c.fill();
      c.stroke();
      c.restore();
    }
    c.restore();

    c.save();
    c.translate(cx, cy);
    c.rotate(-nowSec * 0.08);
    for (let t = 0; t < 2; t++) {
      c.beginPath();
      for (let v = 0; v <= 3; v++) {
        const a = (v / 3) * Math.PI * 2 + (t === 1 ? Math.PI : 0);
        const rTri = baseR * 0.56;
        const px = Math.cos(a) * rTri;
        const py = Math.sin(a) * rTri;
        if (v === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.strokeStyle = `${meta.glow}88`;
      c.lineWidth = 1.3;
      c.stroke();
    }
    c.restore();

    c.beginPath();
    c.arc(cx, cy, baseR * 0.24, 0, Math.PI * 2);
    c.fillStyle = `${meta.color}44`;
    c.strokeStyle = meta.glow;
    c.lineWidth = 1.6;
    c.fill();
    c.stroke();

    c.fillStyle = '#ffffff';
    c.font = `700 ${Math.round(baseR * 0.16)}px Inter, system-ui, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(meta.bija, cx, cy);

    if (breath.active && els.breathCue) {
      els.breathCue.classList.remove('hidden');
      els.breathCue.textContent = breath.label;
    } else if (els.breathCue) {
      els.breathCue.classList.add('hidden');
    }

    canvas.dataset.ready = '1';
    c.restore();
  }

  function renderLissajous(nowSec, amp, breath) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const c = canvas.getContext('2d');
    c.save();
    c.scale(dpr, dpr);
    c.fillStyle = 'rgba(6, 8, 16, 0.28)';
    c.fillRect(0, 0, w, h);

    const meta = getActiveChakraMeta();
    const cx = w * 0.5;
    const cy = h * 0.5;
    const rad = Math.min(w, h) * 0.28 * (1 + amp * 0.15 + (breath.active ? (breath.scale - 0.5) * 0.14 : 0));

    c.strokeStyle = `${meta.color}dd`;
    c.lineWidth = 2;
    c.beginPath();

    if (state.playing && analyserL && analyserR && timeDataL && timeDataR) {
      analyserL.getByteTimeDomainData(timeDataL);
      analyserR.getByteTimeDomainData(timeDataR);
      for (let i = 0; i < timeDataL.length; i++) {
        const lx = (timeDataL[i] - 128) / 128;
        const ry = (timeDataR[i] - 128) / 128;
        const px = cx + lx * rad * 1.9;
        const py = cy + ry * rad * 1.9;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
    } else {
      const ratio = (state.freq + state.df) / Math.max(1, state.freq);
      for (let i = 0; i <= 360; i++) {
        const t = (i / 360) * Math.PI * 2;
        const px = cx + Math.sin(t * 3 + nowSec * 1.4) * rad;
        const py = cy + Math.sin(t * 3 * ratio + nowSec * 1.4 + state.df * 0.2) * rad;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
    }
    c.stroke();
    canvas.dataset.ready = '1';
    c.restore();
  }

  function updateHUD(fps) {
    if (!els.hudFreq) return;
    const meta = getActiveChakraMeta();
    els.hudFreq.textContent = `${state.freq.toFixed(1)} Hz`;
    els.hudDf.textContent = `${state.df.toFixed(1)} Hz`;
    els.hudChakra.textContent = `${meta.short} · ${meta.bija}`;
    const m = Math.floor(state.sessionElapsed / 60);
    const s = Math.floor(state.sessionElapsed % 60);
    const target = state.sessionMinutes === 0 ? '∞' : `${state.sessionMinutes}:00`;
    els.hudTimer.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} / ${target}`;
    if (fps !== null && els.hudFps) els.hudFps.textContent = `${Math.round(fps)}`;
  }

  function frame(now) {
    if (!active) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    fpsAccum += dt;
    fpsFrames++;
    if (fpsAccum >= 0.4) {
      currentFps = fpsFrames / fpsAccum;
      fpsAccum = 0;
      fpsFrames = 0;
    }

    if (state.playing) {
      state.sessionElapsed += dt;
      const totalSec = (state.sessionMinutes || 10) * 60;
      if (state.ascentMode) {
        const p = Math.min(1, state.sessionElapsed / totalSec);
        state.freq = 396 + (963 - 396) * p;
        const nearest = CHAKRAS.reduce((best, cur) => (Math.abs(cur.freq - state.freq) < Math.abs(best.freq - state.freq) ? cur : best), CHAKRAS[6]);
        state.activeChakraId = nearest.id;
        if (els.inFreq) els.inFreq.value = state.freq.toFixed(1);
        updateAudioParams();
        syncSpineUI();
      }
      if (state.sessionMinutes > 0 && state.sessionElapsed >= totalSec && bellTimer === 0) {
        bellTimer = 1;
        ringCompletionBell();
        stopAudio();
      }
    }

    const { amp } = getAudioMetrics();
    const breath = getBreathState();
    const nowSec = now / 1000;

    if (state.visualMode === 'cymatics') {
      glCanvas.classList.remove('hidden');
      canvas.classList.add('hidden');
      renderCymatics(nowSec, amp, breath);
    } else {
      canvas.classList.remove('hidden');
      glCanvas.classList.add('hidden');
      if (state.visualMode === 'lissajous') renderLissajous(nowSec, amp, breath);
      else renderMandala(nowSec, amp, breath);
    }

    updateHUD(currentFps);
    rafId = requestAnimationFrame(frame);
  }

  function focusInput(id) {
    const el = document.getElementById(id);
    if (el) {
      el.focus();
      el.select();
    }
  }

  function addListener(target, event, fn, opts) {
    target.addEventListener(event, fn, opts);
    cleanupFns.push(() => target.removeEventListener(event, fn, opts));
  }

  function mount() {
    active = true;
    canvas.classList.remove('hidden');

    let spine = document.getElementById('chakra-spine');
    if (!spine) {
      spine = document.createElement('div');
      spine.id = 'chakra-spine';
      spine.className = 'chakra-spine';
      spine.innerHTML = CHAKRAS.map((c) => `
        <button class="chakra-node ${state.activeChakraId === c.id ? 'active' : ''}" data-chakra="${c.id}" title="${c.name} · ${c.freq} Hz · ${c.bija}">
          <span class="chakra-dot" style="background:${c.color};box-shadow:0 0 12px ${c.color};"></span>
          <span class="chakra-node-label">${c.short} <small>${c.freq} Hz</small></span>
        </button>
      `).join('');
      document.body.appendChild(spine);
    }
    spine.classList.remove('hidden');

    let breathCue = document.getElementById('chakra-breath-cue');
    if (!breathCue) {
      breathCue = document.createElement('div');
      breathCue.id = 'chakra-breath-cue';
      breathCue.className = 'chakra-breath-cue hidden';
      document.body.appendChild(breathCue);
    }

    panelBody.innerHTML = `
      <div class="equation-box" style="margin-bottom:8px;">
        <div class="equation-label">BINAURAL WAVE EQUATION</div>
        <div class="equation-math" style="font-size:11.5px;">
          y(t) = A&middot;sin(2&pi;&middot;<button class="eq-var" data-eqtarget="ch-in-freq">f</button>&middot;t) + A&middot;sin(2&pi;&middot;(<button class="eq-var" data-eqtarget="ch-in-freq">f</button> + <button class="eq-var" data-eqtarget="ch-in-df">&Delta;f</button>)&middot;t)
        </div>
      </div>

      <div class="btn-row" style="margin-bottom:10px;">
        <button id="ch-play-btn" class="action-btn ${state.playing ? 'active' : ''}" style="flex:1;">${state.playing ? 'Pause Generator' : 'Play Frequency'}</button>
        <button id="ch-reset-timer" class="icon-btn">Reset Timer</button>
      </div>

      <section class="section">
        <div class="section-title">Visual Mode</div>
        <div class="chip-grid">
          <button class="chip-btn ${state.visualMode === 'mandala' ? 'active' : ''}" data-vis="mandala">Sacred Mandala</button>
          <button class="chip-btn ${state.visualMode === 'cymatics' ? 'active' : ''}" data-vis="cymatics">Chladni Cymatics</button>
          <button class="chip-btn ${state.visualMode === 'lissajous' ? 'active' : ''}" data-vis="lissajous">Lissajous Aura</button>
        </div>
      </section>

      <section class="section">
        <div class="section-title">Sound Timbre &amp; Frequency</div>
        <div class="chip-grid" style="margin-bottom:8px;">
          <button class="chip-btn ${state.timbre === 'sine' ? 'active' : ''}" data-timbre="sine">Warm Sine</button>
          <button class="chip-btn ${state.timbre === 'bowl' ? 'active' : ''}" data-timbre="bowl">Singing Bowl</button>
          <button class="chip-btn ${state.timbre === 'tanpura' ? 'active' : ''}" data-timbre="tanpura">Tanpura Drone</button>
        </div>
        <div class="param-row">
          <div class="param-header">
            <label>Base Frequency f (Hz)</label>
            <input type="number" id="ch-in-freq" class="num-input" step="0.5" value="${state.freq}" />
          </div>
          <input type="range" id="ch-sl-freq" min="20" max="2000" step="1" value="${Math.min(2000, state.freq)}" />
        </div>
        <div class="param-row">
          <div class="param-header">
            <label>Volume</label>
            <input type="number" id="ch-in-vol" class="num-input" step="0.05" value="${state.volume}" />
          </div>
          <input type="range" id="ch-sl-vol" min="0" max="1" step="0.02" value="${state.volume}" />
        </div>
      </section>

      <section class="section">
        <div class="section-title">Brainwave Entrainment</div>
        <label class="toggle-row" style="margin-top:0;">
          <input type="checkbox" id="ch-binaural" ${state.binaural ? 'checked' : ''} />
          <span>Binaural Beats (L/R)</span>
          <span id="ch-hp-badge" class="chakra-badge ${state.binaural ? '' : 'hidden'}">Headphones</span>
        </label>
        <label class="toggle-row">
          <input type="checkbox" id="ch-isochronic" ${state.isochronic ? 'checked' : ''} />
          <span>Isochronic Pulse (Speakers)</span>
        </label>
        <label class="toggle-row">
          <input type="checkbox" id="ch-blend" ${state.blendAmbient ? 'checked' : ''} />
          <span>Blend with Ambient Music</span>
        </label>
        <div class="param-row" style="margin-top:6px;">
          <div class="param-header">
            <label>Beat Offset &Delta;f (Hz)</label>
            <input type="number" id="ch-in-df" class="num-input" step="0.5" value="${state.df}" />
          </div>
          <input type="range" id="ch-sl-df" min="0.5" max="50" step="0.5" value="${Math.min(50, state.df)}" />
        </div>
        <div class="chip-grid">
          ${BRAINWAVE_PRESETS.map((b) => `<button class="chip-btn" data-bw="${b.df}">${b.label}</button>`).join('')}
        </div>
      </section>

      <section class="section">
        <div class="section-title">Solfeggio &amp; Cosmic Presets</div>
        <div class="chip-grid">
          ${EXTRA_PRESETS.map((p) => `<button class="chip-btn ${state.activeChakraId === p.id ? 'active' : ''}" data-chakra="${p.id}">${p.name}</button>`).join('')}
        </div>
      </section>

      <section class="section">
        <div class="section-title">Guided Sadhana</div>
        <label class="toggle-row" style="margin-top:0;">
          <input type="checkbox" id="ch-ascent" ${state.ascentMode ? 'checked' : ''} />
          <span>7-Chakra Ascent (396 &rarr; 963 Hz)</span>
        </label>
        <div class="param-row" style="margin-top:6px;">
          <div class="param-header"><label>Session Timer</label></div>
          <div class="chip-grid">
            ${[5, 10, 15, 30, 0].map((m) => `<button class="chip-btn ${state.sessionMinutes === m ? 'active' : ''}" data-timer="${m}">${m === 0 ? '∞' : `${m}m`}</button>`).join('')}
          </div>
        </div>
        <div class="param-row" style="margin-top:6px;">
          <div class="param-header"><label>Breathing Pacer</label></div>
          <div class="chip-grid">
            <button class="chip-btn ${state.breathMode === 'off' ? 'active' : ''}" data-breath="off">Off</button>
            <button class="chip-btn ${state.breathMode === 'box' ? 'active' : ''}" data-breath="box">Box 4-4-4-4</button>
            <button class="chip-btn ${state.breathMode === 'calm478' ? 'active' : ''}" data-breath="calm478">Calm 4-7-8</button>
            <button class="chip-btn ${state.breathMode === 'pranayama' ? 'active' : ''}" data-breath="pranayama">Pranayama 4-4-8</button>
          </div>
        </div>
      </section>
    `;

    hud.innerHTML = `
      <div class="hud-item"><span class="hud-label">FREQ</span><span id="hud-ch-freq" class="hud-value">${state.freq.toFixed(1)} Hz</span></div>
      <div class="hud-sep"></div>
      <div class="hud-item"><span class="hud-label">&Delta;f</span><span id="hud-ch-df" class="hud-value">${state.df.toFixed(1)} Hz</span></div>
      <div class="hud-sep"></div>
      <div class="hud-item"><span class="hud-label">CHAKRA</span><span id="hud-ch-chakra" class="hud-value">Solar · RAM</span></div>
      <div class="hud-sep"></div>
      <div class="hud-item"><span class="hud-label">SESSION</span><span id="hud-ch-timer" class="hud-value">00:00 / 10:00</span></div>
      <div class="hud-sep"></div>
      <div class="hud-item"><span class="hud-label">FPS</span><span id="hud-ch-fps" class="hud-value">60</span></div>
    `;

    els = {
      spine,
      breathCue,
      playBtn: document.getElementById('ch-play-btn'),
      inFreq: document.getElementById('ch-in-freq'),
      slFreq: document.getElementById('ch-sl-freq'),
      hudFreq: document.getElementById('hud-ch-freq'),
      hudDf: document.getElementById('hud-ch-df'),
      hudChakra: document.getElementById('hud-ch-chakra'),
      hudTimer: document.getElementById('hud-ch-timer'),
      hudFps: document.getElementById('hud-ch-fps'),
    };

    spine.querySelectorAll('.chakra-node').forEach((n) => {
      addListener(n, 'click', () => selectChakra(n.dataset.chakra));
    });
    panelBody.querySelectorAll('[data-chakra]').forEach((b) => {
      b.addEventListener('click', () => selectChakra(b.dataset.chakra));
    });
    panelBody.querySelectorAll('[data-eqtarget]').forEach((b) => {
      b.addEventListener('click', () => focusInput(b.dataset.eqtarget));
    });

    els.playBtn.addEventListener('click', togglePlay);
    document.getElementById('ch-reset-timer').addEventListener('click', () => {
      state.sessionElapsed = 0;
      bellTimer = 0;
    });

    panelBody.querySelectorAll('[data-vis]').forEach((b) => {
      b.addEventListener('click', () => {
        state.visualMode = b.dataset.vis;
        panelBody.querySelectorAll('[data-vis]').forEach((x) => x.classList.toggle('active', x.dataset.vis === state.visualMode));
      });
    });

    panelBody.querySelectorAll('[data-timbre]').forEach((b) => {
      b.addEventListener('click', () => {
        state.timbre = b.dataset.timbre;
        panelBody.querySelectorAll('[data-timbre]').forEach((x) => x.classList.toggle('active', x.dataset.timbre === state.timbre));
        if (state.playing) rebuildVoices();
      });
    });

    els.slFreq.addEventListener('input', () => {
      state.freq = parseFloat(els.slFreq.value);
      els.inFreq.value = state.freq;
      updateAudioParams();
    });
    els.inFreq.addEventListener('input', () => {
      const v = parseFloat(els.inFreq.value);
      if (Number.isFinite(v) && v > 0) {
        state.freq = Math.max(1, v);
        updateAudioParams();
      }
    });

    const slVol = document.getElementById('ch-sl-vol');
    const inVol = document.getElementById('ch-in-vol');
    slVol.addEventListener('input', () => { state.volume = parseFloat(slVol.value); inVol.value = state.volume; updateAudioParams(); });
    inVol.addEventListener('input', () => { const v = parseFloat(inVol.value); if (Number.isFinite(v)) { state.volume = Math.max(0, Math.min(1.5, v)); updateAudioParams(); } });

    document.getElementById('ch-binaural').addEventListener('change', (e) => {
      state.binaural = e.target.checked;
      document.getElementById('ch-hp-badge').classList.toggle('hidden', !state.binaural);
      updateAudioParams();
    });
    document.getElementById('ch-isochronic').addEventListener('change', (e) => {
      state.isochronic = e.target.checked;
      updateAudioParams();
    });
    document.getElementById('ch-blend').addEventListener('change', (e) => {
      state.blendAmbient = e.target.checked;
    });

    const slDf = document.getElementById('ch-sl-df');
    const inDf = document.getElementById('ch-in-df');
    slDf.addEventListener('input', () => { state.df = parseFloat(slDf.value); inDf.value = state.df; updateAudioParams(); });
    inDf.addEventListener('input', () => { const v = parseFloat(inDf.value); if (Number.isFinite(v) && v >= 0) { state.df = v; updateAudioParams(); } });

    panelBody.querySelectorAll('[data-bw]').forEach((b) => {
      b.addEventListener('click', () => {
        state.df = parseFloat(b.dataset.bw);
        inDf.value = state.df;
        slDf.value = Math.min(50, state.df);
        updateAudioParams();
      });
    });

    document.getElementById('ch-ascent').addEventListener('change', (e) => {
      state.ascentMode = e.target.checked;
      if (state.ascentMode) {
        state.sessionElapsed = 0;
        bellTimer = 0;
      }
    });
    panelBody.querySelectorAll('[data-timer]').forEach((b) => {
      b.addEventListener('click', () => {
        state.sessionMinutes = parseInt(b.dataset.timer, 10);
        state.sessionElapsed = 0;
        bellTimer = 0;
        panelBody.querySelectorAll('[data-timer]').forEach((x) => x.classList.toggle('active', parseInt(x.dataset.timer, 10) === state.sessionMinutes));
      });
    });
    panelBody.querySelectorAll('[data-breath]').forEach((b) => {
      b.addEventListener('click', () => {
        state.breathMode = b.dataset.breath;
        panelBody.querySelectorAll('[data-breath]').forEach((x) => x.classList.toggle('active', x.dataset.breath === state.breathMode));
      });
    });

    updateHUD(currentFps);
    lastTime = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function unmount() {
    active = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    stopAudio();
    const spine = document.getElementById('chakra-spine');
    if (spine) spine.classList.add('hidden');
    const breathCue = document.getElementById('chakra-breath-cue');
    if (breathCue) breathCue.classList.add('hidden');
    cleanupFns.forEach((fn) => fn());
    cleanupFns = [];
    canvas.classList.add('hidden');
    glCanvas.classList.add('hidden');
  }

  function reset() {
    selectChakra('solar');
    state.df = 6;
    state.sessionElapsed = 0;
    bellTimer = 0;
  }

  function capturePNG() {
    const src = state.visualMode === 'cymatics' ? glCanvas : canvas;
    const link = document.createElement('a');
    link.download = `chakra-sadhana-${Date.now()}.png`;
    link.href = src.toDataURL('image/png');
    link.click();
  }

  return {
    id: 'chakra',
    title: 'CHAKRA SADHANA',
    mount,
    unmount,
    reset,
    capturePNG,
  };
}

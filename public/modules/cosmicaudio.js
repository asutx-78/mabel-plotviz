const CHIME_PITCHES = {
  Sun: 293.66,
  Mercury: 659.25,
  Venus: 440.0,
  Earth: 523.25,
  Mars: 392.0,
  Jupiter: 329.63,
  Saturn: 587.33,
  Uranus: 783.99,
  Neptune: 880.0,
  Pluto: 987.77,
  Moon: 698.46,
};

function makeNoiseBuffer(ctx, seconds = 3) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + w * 0.099046;
    b1 = 0.96300 * b1 + w * 0.2965164;
    b2 = 0.57000 * b2 + w * 1.0526913;
    d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.08;
  }
  return buf;
}

export function createCosmicAudio() {
  let ctx = null;
  let bus = null;
  let enabled = true;
  let volume = 0.45;
  let active = false;
  let currentGroup = 'space';
  let groups = null;
  let nodes = [];

  function mapBodyGroup(id) {
    if (id === 'Sun' || id === 'Saturn' || id === 'Jupiter' || id === 'Earth' || id === 'Mars' || id === 'Venus') return id;
    if (id === 'Uranus' || id === 'Neptune') return 'ice';
    if (id === 'Mercury' || id === 'Moon' || id === 'Pluto') return 'vacuum';
    return 'space';
  }

  function buildGraph() {
    if (groups) return true;
    const api = window.MabelAudio;
    if (!api) return false;
    ctx = api.getContext();
    const master = api.getMasterBus();
    const reverb = api.getReverbBus();
    if (!ctx || !master) return false;

    bus = ctx.createGain();
    bus.gain.value = 0;
    bus.connect(master);
    if (reverb) {
      const wet = ctx.createGain();
      wet.gain.value = 0.45;
      bus.connect(wet);
      wet.connect(reverb);
      nodes.push(wet);
    }

    const noiseBuf = makeNoiseBuffer(ctx, 3);
    groups = {};

    const makeGroup = (key) => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(bus);
      groups[key] = g;
      return g;
    };

    const gSpace = makeGroup('space');
    [55, 82.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = i === 0 ? 0.14 : 0.08;
      o.connect(og);
      og.connect(gSpace);
      o.start();
      nodes.push(o, og);
    });

    const gSun = makeGroup('Sun');
    const sunLp = ctx.createBiquadFilter();
    sunLp.type = 'lowpass';
    sunLp.frequency.value = 115;
    sunLp.Q.value = 2.0;
    sunLp.connect(gSun);
    const sunLfo = ctx.createOscillator();
    sunLfo.frequency.value = 0.35;
    const sunLfoG = ctx.createGain();
    sunLfoG.gain.value = 35;
    sunLfo.connect(sunLfoG);
    sunLfoG.connect(sunLp.frequency);
    sunLfo.start();
    [48, 62].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'sawtooth' : 'sine';
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = 0.14;
      o.connect(og);
      og.connect(sunLp);
      o.start();
      nodes.push(o, og);
    });
    nodes.push(sunLp, sunLfo, sunLfoG);

    const gSat = makeGroup('Saturn');
    const satNoise = ctx.createBufferSource();
    satNoise.buffer = noiseBuf;
    satNoise.loop = true;
    const satLfo = ctx.createOscillator();
    satLfo.frequency.value = 0.14;
    const satLfoG = ctx.createGain();
    satLfoG.gain.value = 160;
    satLfo.connect(satLfoG);
    satLfo.start();
    [680, 1120].forEach((f) => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = 14;
      satLfoG.connect(bp.frequency);
      const bg = ctx.createGain();
      bg.gain.value = 0.25;
      satNoise.connect(bp);
      bp.connect(bg);
      bg.connect(gSat);
      nodes.push(bp, bg);
    });
    [220, 330].forEach((f) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = 0.06;
      o.connect(og);
      og.connect(gSat);
      o.start();
      nodes.push(o, og);
    });
    satNoise.start();
    nodes.push(satNoise, satLfo, satLfoG);

    const gJup = makeGroup('Jupiter');
    [320, 640].forEach((cf) => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = cf;
      bp.Q.value = 4.5;
      bp.connect(gJup);
      [110, 165].forEach((f) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        const og = ctx.createGain();
        og.gain.value = 0.07;
        o.connect(og);
        og.connect(bp);
        o.start();
        nodes.push(o, og);
      });
      nodes.push(bp);
    });

    const gEarth = makeGroup('Earth');
    const schumMod = ctx.createGain();
    schumMod.gain.value = 0.85;
    schumMod.connect(gEarth);
    const schumLfo = ctx.createOscillator();
    schumLfo.frequency.value = 7.83;
    const schumAmp = ctx.createGain();
    schumAmp.gain.value = 0.14;
    schumLfo.connect(schumAmp);
    schumAmp.connect(schumMod.gain);
    schumLfo.start();
    [136.1, 204.15].forEach((f) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = 0.08;
      o.connect(og);
      og.connect(schumMod);
      o.start();
      nodes.push(o, og);
    });
    const earthNoise = ctx.createBufferSource();
    earthNoise.buffer = noiseBuf;
    earthNoise.loop = true;
    const earthBp = ctx.createBiquadFilter();
    earthBp.type = 'bandpass';
    earthBp.frequency.value = 420;
    earthBp.Q.value = 1.8;
    const earthNg = ctx.createGain();
    earthNg.gain.value = 0.18;
    earthNoise.connect(earthBp);
    earthBp.connect(earthNg);
    earthNg.connect(gEarth);
    earthNoise.start();
    nodes.push(schumMod, schumLfo, schumAmp, earthNoise, earthBp, earthNg);

    const gMars = makeGroup('Mars');
    const marsNoise = ctx.createBufferSource();
    marsNoise.buffer = noiseBuf;
    marsNoise.loop = true;
    const marsBp = ctx.createBiquadFilter();
    marsBp.type = 'bandpass';
    marsBp.frequency.value = 680;
    marsBp.Q.value = 3.2;
    const marsLfo = ctx.createOscillator();
    marsLfo.frequency.value = 0.18;
    const marsLfoG = ctx.createGain();
    marsLfoG.gain.value = 210;
    marsLfo.connect(marsLfoG);
    marsLfoG.connect(marsBp.frequency);
    marsLfo.start();
    const marsNg = ctx.createGain();
    marsNg.gain.value = 0.22;
    marsNoise.connect(marsBp);
    marsBp.connect(marsNg);
    marsNg.connect(gMars);
    marsNoise.start();
    const marsOsc = ctx.createOscillator();
    marsOsc.type = 'triangle';
    marsOsc.frequency.value = 144;
    const marsOg = ctx.createGain();
    marsOg.gain.value = 0.05;
    marsOsc.connect(marsOg);
    marsOg.connect(gMars);
    marsOsc.start();
    nodes.push(marsNoise, marsBp, marsLfo, marsLfoG, marsNg, marsOsc, marsOg);

    const gVac = makeGroup('vacuum');
    [60, 180].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = i === 0 ? 0.1 : 0.025;
      o.connect(og);
      og.connect(gVac);
      o.start();
      nodes.push(o, og);
    });

    const gVen = makeGroup('Venus');
    const venLp = ctx.createBiquadFilter();
    venLp.type = 'lowpass';
    venLp.frequency.value = 240;
    venLp.connect(gVen);
    [92, 138].forEach((f) => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = 0.1;
      o.connect(og);
      og.connect(venLp);
      o.start();
      nodes.push(o, og);
    });
    nodes.push(venLp);

    const gIce = makeGroup('ice');
    [293.66, 440, 587.33, 880].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = 0.045 / (i + 1);
      o.connect(og);
      og.connect(gIce);
      o.start();
      nodes.push(o, og);
    });

    return true;
  }

  function applyCrossfade() {
    if (!ctx || !groups) return;
    const now = ctx.currentTime;
    const targetBus = active && enabled ? volume : 0;
    bus.gain.setTargetAtTime(targetBus, now, 0.35);
    for (const [k, g] of Object.entries(groups)) {
      g.gain.setTargetAtTime(k === currentGroup ? 1.0 : 0.0, now, 0.45);
    }
  }

  function syncWithGlobal() {
    const api = window.MabelAudio;
    if (!api) return;
    if (api.isPlaying() && enabled) {
      if (buildGraph()) {
        active = true;
        applyCrossfade();
      }
    } else {
      active = false;
      if (bus && ctx) bus.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    }
  }

  function setTargetBody(id) {
    const next = mapBodyGroup(id);
    if (next === currentGroup) return;
    currentGroup = next;
    applyCrossfade();
  }

  function setEnabled(v) {
    enabled = Boolean(v);
    syncWithGlobal();
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    applyCrossfade();
  }

  function playChime(bodyId) {
    const api = window.MabelAudio;
    if (!enabled || !api || !api.isPlaying()) return;
    if (!buildGraph()) return;
    const now = ctx.currentTime;
    const freq = CHIME_PITCHES[bodyId] || 523.25;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.07 * volume, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    o.connect(env);
    env.connect(bus);
    o.start(now);
    o.stop(now + 1.9);
  }

  function dispose() {
    active = false;
    if (bus && ctx) {
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    }
    const oldNodes = nodes;
    nodes = [];
    groups = null;
    bus = null;
    window.setTimeout(() => {
      for (const n of oldNodes) {
        try { if (typeof n.stop === 'function') n.stop(); } catch {}
        try { n.disconnect(); } catch {}
      }
    }, 350);
  }

  return { syncWithGlobal, setTargetBody, setEnabled, setVolume, playChime, dispose };
}

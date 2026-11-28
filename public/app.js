import { initAudioUI } from './audio.js';
import { createMandelbrotModule } from './modules/mandelbrot.js';
import { createFourierModule } from './modules/fourier.js';
import { createCollatzModule } from './modules/collatz.js';
import { createBlackHoleModule } from './modules/blackhole.js';
import { createMilkyWayModule } from './modules/milkyway.js';
import { createRiemannModule } from './modules/riemann.js';
import { createNewtonModule } from './modules/newton.js';
import { createLogisticModule } from './modules/logistic.js';
import { createPhasedArrayModule } from './modules/phasedarray.js';
import { createNeuralModule } from './modules/neural.js';
import { createStochasticModule } from './modules/stochastic.js';
import { createOrbitalsModule } from './modules/orbitals.js';
import { createSolarSystemModule } from './modules/solarsystem.js';
import { createChakraModule } from './modules/chakra.js';

const glCanvas = document.getElementById('gl-canvas');
const fourierCanvas = document.getElementById('fourier-canvas');
const collatzCanvas = document.getElementById('collatz-canvas');
const bhCanvas = document.getElementById('bh-canvas');
const mwCanvas = document.getElementById('mw-canvas');
const riemannCanvas = document.getElementById('riemann-canvas');
const riemannGlCanvas = document.getElementById('riemann-gl-canvas');
const newtonCanvas = document.getElementById('newton-canvas');
const logisticCanvas = document.getElementById('logistic-canvas');
const paCanvas = document.getElementById('pa-canvas');
const nnCanvas = document.getElementById('nn-canvas');
const sdeCanvas = document.getElementById('sde-canvas');
const orbCanvas = document.getElementById('orb-canvas');
const ssCanvas = document.getElementById('ss-canvas');
const chakraCanvas = document.getElementById('chakra-canvas');
const chakraGlCanvas = document.getElementById('chakra-gl-canvas');
const panel = document.getElementById('control-panel');
const panelTitle = document.getElementById('panel-title');
const panelBody = document.getElementById('panel-body');
const hud = document.getElementById('hud');
const btnCollapse = document.getElementById('btn-collapse');
const btnReset = document.getElementById('btn-reset');
const btnShot = document.getElementById('btn-shot');

const moduleBar = document.getElementById('module-bar');
const modulePill = document.getElementById('module-pill');
const modulePillName = document.getElementById('module-pill-name');
const moduleMenu = document.getElementById('module-menu');
const moduleSearch = document.getElementById('module-search');
const moduleListEl = document.getElementById('module-list');
const btnZen = document.getElementById('btn-zen');

initAudioUI();

const registry = [
  { id: 'mandelbrot', name: 'Mandelbrot', mod: createMandelbrotModule({ canvas: glCanvas, panelBody, hud }) },
  { id: 'fourier', name: 'Fourier Epicycles', mod: createFourierModule({ canvas: fourierCanvas, panelBody, hud }) },
  { id: 'collatz', name: 'Collatz Conjecture', mod: createCollatzModule({ canvas: collatzCanvas, panelBody, hud }) },
  { id: 'blackhole', name: 'Black Hole', mod: createBlackHoleModule({ canvas: bhCanvas, panelBody, hud }) },
  { id: 'milkyway', name: 'Milky Way', mod: createMilkyWayModule({ canvas: mwCanvas, panelBody, hud }) },
  { id: 'riemann', name: 'Riemann Zeta', mod: createRiemannModule({ canvas: riemannCanvas, glCanvas: riemannGlCanvas, panelBody, hud }) },
  { id: 'newton', name: 'Newton Fractals', mod: createNewtonModule({ canvas: newtonCanvas, panelBody, hud }) },
  { id: 'logistic', name: 'Logistic Map', mod: createLogisticModule({ canvas: logisticCanvas, panelBody, hud }) },
  { id: 'phasedarray', name: 'Phased Array', mod: createPhasedArrayModule({ canvas: paCanvas, panelBody, hud }) },
  { id: 'neural', name: 'Neural Boundary', mod: createNeuralModule({ canvas: nnCanvas, panelBody, hud }) },
  { id: 'stochastic', name: 'Stochastic SDE', mod: createStochasticModule({ canvas: sdeCanvas, panelBody, hud }) },
  { id: 'orbitals', name: 'Atomic Orbitals', mod: createOrbitalsModule({ canvas: orbCanvas, panelBody, hud }) },
  { id: 'solarsystem', name: 'Solar System', mod: createSolarSystemModule({ canvas: ssCanvas, panelBody, hud }) },
  { id: 'chakra', name: 'Chakra Sadhana', mod: createChakraModule({ canvas: chakraCanvas, glCanvas: chakraGlCanvas, panelBody, hud }) },
];

let activeEntry = null;
let menuOpen = false;
let filtered = registry.slice();
let highlightIdx = 0;

function renderModuleList() {
  const q = moduleSearch.value.trim().toLowerCase();
  filtered = registry.filter((item) => item.name.toLowerCase().includes(q));
  if (highlightIdx >= filtered.length) highlightIdx = Math.max(0, filtered.length - 1);

  moduleListEl.innerHTML = filtered
    .map((item, idx) => {
      const isActive = activeEntry && activeEntry.id === item.id;
      const isHi = idx === highlightIdx;
      return `<button class="module-item ${isActive ? 'active' : ''} ${isHi ? 'highlighted' : ''}" data-module="${item.id}">${item.name}</button>`;
    })
    .join('');

  moduleListEl.querySelectorAll('.module-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchModule(btn.dataset.module);
      closeMenu();
    });
  });
}

function openMenu() {
  menuOpen = true;
  moduleMenu.classList.remove('hidden');
  moduleSearch.value = '';
  highlightIdx = Math.max(0, registry.findIndex((r) => activeEntry && r.id === activeEntry.id));
  renderModuleList();
  moduleSearch.focus();
}

function closeMenu() {
  menuOpen = false;
  moduleMenu.classList.add('hidden');
}

function switchModule(id) {
  const entry = registry.find((r) => r.id === id);
  if (!entry || entry === activeEntry) return;

  if (activeEntry) {
    activeEntry.mod.unmount();
  }

  activeEntry = entry;
  panelTitle.textContent = entry.mod.title;
  modulePillName.textContent = entry.name;
  entry.mod.mount();
  if (menuOpen) renderModuleList();
}

function toggleZen() {
  document.body.classList.toggle('zen-mode');
  if (menuOpen) closeMenu();
}

modulePill.addEventListener('click', (e) => {
  e.stopPropagation();
  if (menuOpen) closeMenu();
  else openMenu();
});

btnZen.addEventListener('click', toggleZen);

moduleSearch.addEventListener('input', () => {
  highlightIdx = 0;
  renderModuleList();
});

moduleSearch.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (filtered.length > 0) {
      highlightIdx = (highlightIdx + 1) % filtered.length;
      renderModuleList();
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (filtered.length > 0) {
      highlightIdx = (highlightIdx - 1 + filtered.length) % filtered.length;
      renderModuleList();
    }
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (filtered[highlightIdx]) {
      switchModule(filtered[highlightIdx].id);
      closeMenu();
    }
  } else if (e.key === 'Escape') {
    e.preventDefault();
    closeMenu();
  }
});

document.addEventListener('click', (e) => {
  if (menuOpen && !moduleBar.contains(e.target)) {
    closeMenu();
  }
});

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (menuOpen) closeMenu();
    else openMenu();
    return;
  }
  if (e.target.tagName === 'INPUT') return;
  if (e.key === 'h' || e.key === 'H') {
    toggleZen();
  }
});

btnCollapse.addEventListener('click', () => {
  panel.classList.toggle('collapsed');
});

btnReset.addEventListener('click', () => {
  if (activeEntry) activeEntry.mod.reset();
});

btnShot.addEventListener('click', () => {
  if (activeEntry) activeEntry.mod.capturePNG();
});

switchModule('mandelbrot');

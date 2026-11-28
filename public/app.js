import { createMandelbrotModule } from './modules/mandelbrot.js';
import { createFourierModule } from './modules/fourier.js';
import { createCollatzModule } from './modules/collatz.js';

const glCanvas = document.getElementById('gl-canvas');
const fourierCanvas = document.getElementById('fourier-canvas');
const collatzCanvas = document.getElementById('collatz-canvas');
const panel = document.getElementById('control-panel');
const panelTitle = document.getElementById('panel-title');
const panelBody = document.getElementById('panel-body');
const hud = document.getElementById('hud');
const btnCollapse = document.getElementById('btn-collapse');
const btnReset = document.getElementById('btn-reset');
const btnShot = document.getElementById('btn-shot');
const dockBtns = document.querySelectorAll('.dock-btn[data-module]');

const modules = {
  mandelbrot: createMandelbrotModule({ canvas: glCanvas, panelBody, hud }),
  fourier: createFourierModule({ canvas: fourierCanvas, panelBody, hud }),
  collatz: createCollatzModule({ canvas: collatzCanvas, panelBody, hud }),
};

let activeModule = null;

function switchModule(id) {
  const next = modules[id];
  if (!next || next === activeModule) return;

  if (activeModule) {
    activeModule.unmount();
  }

  activeModule = next;
  panelTitle.textContent = next.title;
  dockBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.module === id);
  });
  next.mount();
}

dockBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    switchModule(btn.dataset.module);
  });
});

btnCollapse.addEventListener('click', () => {
  panel.classList.toggle('collapsed');
});

btnReset.addEventListener('click', () => {
  if (activeModule) activeModule.reset();
});

btnShot.addEventListener('click', () => {
  if (activeModule) activeModule.capturePNG();
});

switchModule('mandelbrot');

import { chromium } from 'playwright-core';

const URL = 'http://localhost:8080';
const errors = [];

const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--enable-webgl', '--ignore-gpu-blocklist']
});

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`CONSOLE: ${msg.text()}`);
});
page.on('pageerror', err => {
    errors.push(`PAGEERROR: ${err.message}`);
});
page.on('response', res => {
    if (res.status() >= 400) errors.push(`HTTP ${res.status()}: ${res.url()}`);
});

try {
    await page.goto(URL, { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(1000);

    const canvasInfo = await page.evaluate(() => {
        const c = document.querySelector('#gl-canvas');
        if (!c) return null;
        const rect = c.getBoundingClientRect();
        return { width: c.width, height: c.height, rectW: rect.width, rectH: rect.height };
    });

    if (!canvasInfo || canvasInfo.width === 0 || canvasInfo.height === 0) {
        errors.push('CANVAS: Missing or zero-sized canvas');
    }

    const shot = await page.screenshot({ path: 'verify-shot.png' });
    if (shot.length < 15000) {
        errors.push(`RENDER: Screenshot looks blank/solid (${shot.length} bytes)`);
    }

    const beforeText = await page.locator('body').innerText();
    await page.locator('button[data-preset="seahorse"]').click({ force: true });
    await page.waitForTimeout(500);
    const afterText = await page.locator('body').innerText();

    await page.locator('#module-pill').click({ force: true });
    await page.locator('.module-item[data-module="fourier"]').click({ force: true });
    await page.waitForTimeout(800);

    const fourierCanvasInfo = await page.evaluate(() => {
        const c = document.querySelector('#fourier-canvas');
        if (!c) return null;
        const rect = c.getBoundingClientRect();
        return { width: c.width, height: c.height, rectW: rect.width, rectH: rect.height };
    });

    if (!fourierCanvasInfo || fourierCanvasInfo.width === 0 || fourierCanvasInfo.height === 0) {
        errors.push('FOURIER: Missing or zero-sized fourier canvas');
    }

    const fourierShot = await page.screenshot({ path: 'verify-fourier.png' });
    if (fourierShot.length < 20000) {
        errors.push(`RENDER: Fourier screenshot looks blank/solid (${fourierShot.length} bytes)`);
    }

    await page.locator('#module-pill').click({ force: true });
    await page.locator('.module-item[data-module="collatz"]').click({ force: true });
    await page.waitForTimeout(600);

    const collatzCanvasInfo = await page.evaluate(() => {
        const c = document.querySelector('#collatz-canvas');
        if (!c) return null;
        const rect = c.getBoundingClientRect();
        return { width: c.width, height: c.height, rectW: rect.width, rectH: rect.height };
    });

    if (!collatzCanvasInfo || collatzCanvasInfo.width === 0 || collatzCanvasInfo.height === 0) {
        errors.push('COLLATZ: Missing or zero-sized collatz canvas');
    }

    const collatzShot = await page.screenshot({ path: 'verify-collatz.png' });
    if (collatzShot.length < 20000) {
        errors.push(`RENDER: Collatz screenshot looks blank/solid (${collatzShot.length} bytes)`);
    }

    await page.locator('#module-pill').click({ force: true });
    await page.locator('.module-item[data-module="blackhole"]').click({ force: true });
    await page.waitForTimeout(800);

    const bhCanvasInfo = await page.evaluate(() => {
        const c = document.querySelector('#bh-canvas');
        if (!c) return null;
        const rect = c.getBoundingClientRect();
        return { width: c.width, height: c.height, rectW: rect.width, rectH: rect.height };
    });
    if (!bhCanvasInfo || bhCanvasInfo.width === 0 || bhCanvasInfo.height === 0) {
        errors.push('BLACKHOLE: Missing or zero-sized bh canvas');
    }
    const bhShot = await page.screenshot({ path: 'verify-blackhole.png' });
    if (bhShot.length < 25000) {
        errors.push(`RENDER: Black Hole screenshot looks blank/solid (${bhShot.length} bytes)`);
    }

    await page.locator('#module-pill').click({ force: true });
    await page.locator('.module-item[data-module="milkyway"]').click({ force: true });
    await page.waitForTimeout(800);

    const mwCanvasInfo = await page.evaluate(() => {
        const c = document.querySelector('#mw-canvas');
        if (!c) return null;
        const rect = c.getBoundingClientRect();
        return { width: c.width, height: c.height, rectW: rect.width, rectH: rect.height };
    });
    if (!mwCanvasInfo || mwCanvasInfo.width === 0 || mwCanvasInfo.height === 0) {
        errors.push('MILKYWAY: Missing or zero-sized mw canvas');
    }
    const mwShot = await page.screenshot({ path: 'verify-milkyway.png' });
    if (mwShot.length < 25000) {
        errors.push(`RENDER: Milky Way screenshot looks blank/solid (${mwShot.length} bytes)`);
    }

    for (const [id, cid, shotName] of [
        ['riemann', '#riemann-canvas', 'verify-riemann.png'],
        ['newton', '#newton-canvas', 'verify-newton.png'],
        ['logistic', '#logistic-canvas', 'verify-logistic.png'],
        ['phasedarray', '#pa-canvas', 'verify-phasedarray.png'],
        ['neural', '#nn-canvas', 'verify-neural.png'],
        ['stochastic', '#sde-canvas', 'verify-stochastic.png'],
        ['orbitals', '#orb-canvas', 'verify-orbitals.png'],
    ]) {
        await page.locator('#module-pill').click({ force: true });
        await page.locator(`.module-item[data-module="${id}"]`).click({ force: true });
        await page.waitForTimeout(700);
        const info = await page.evaluate((sel) => {
            const c = document.querySelector(sel);
            return c ? { width: c.width, height: c.height } : null;
        }, cid);
        if (!info || info.width === 0 || info.height === 0) {
            errors.push(`${id.toUpperCase()}: Missing or zero-sized canvas`);
        }
        const s = await page.screenshot({ path: shotName });
        if (s.length < 20000) {
            errors.push(`RENDER: ${id} screenshot looks blank/solid (${s.length} bytes)`);
        }
        console.log(`${id} screenshot bytes:`, s.length);
    }

    const audioPillVisible = await page.locator('#audio-pill').isVisible();
    if (!audioPillVisible) {
        errors.push('AUDIO: Global Audio Pill is not visible');
    }
    await page.locator('#audio-play-btn').click({ force: true });
    await page.waitForTimeout(250);
    const audioActive = await page.evaluate(() => {
        const pill = document.querySelector('#audio-pill');
        const btn = document.querySelector('#audio-play-btn');
        return Boolean(pill && pill.classList.contains('active') && btn && btn.getAttribute('aria-pressed') === 'true' && window.MabelAudio && window.MabelAudio.isPlaying());
    });
    console.log('audio pill active:', audioActive);
    if (!audioActive) {
        errors.push('AUDIO: Clicking Play did not activate Audio Pill / MabelAudio');
    }

    await page.locator('#module-pill').click({ force: true });
    await page.locator('.module-item[data-module="solarsystem"]').click({ force: true });
    await page.waitForFunction(() => {
        const c = document.querySelector('#ss-canvas');
        return c && c.dataset.ready === '1';
    }, { timeout: 15000 });
    await page.waitForTimeout(500);
    const ssInfo = await page.evaluate(() => {
        const c = document.querySelector('#ss-canvas');
        return c ? { width: c.width, height: c.height } : null;
    });
    if (!ssInfo || ssInfo.width === 0 || ssInfo.height === 0) {
        errors.push('SOLARSYSTEM: Missing or zero-sized canvas');
    }
    const ssShot = await page.screenshot({ path: 'verify-solarsystem.png' });
    if (ssShot.length < 60000) {
        errors.push(`RENDER: Solar System screenshot looks blank/solid (${ssShot.length} bytes)`);
    }
    console.log('solarsystem screenshot bytes:', ssShot.length);

    await page.locator('.ss-view-btn[data-ssmode="sky"]').click({ force: true });
    await page.waitForFunction(() => {
        const c = document.querySelector('#ss-sky-canvas');
        return c && c.dataset.ready === '1' && !c.classList.contains('hidden');
    }, null, { timeout: 10000 });
    await page.waitForTimeout(300);
    const skyShot = await page.screenshot({ path: 'verify-skyview.png' });
    if (skyShot.length < 40000) {
        errors.push(`RENDER: Sky View screenshot looks blank/solid (${skyShot.length} bytes)`);
    }
    console.log('skyview screenshot bytes:', skyShot.length);

    await page.locator('.ss-view-btn[data-ssmode="dict"]').click({ force: true });
    await page.waitForFunction(() => {
        const cards = document.querySelectorAll('.ss-nasa-card');
        return cards.length > 0;
    }, null, { timeout: 30000 });
    const nasaCount = await page.locator('.ss-nasa-card').count();
    console.log('planet dictionary NASA images loaded:', nasaCount);
    if (nasaCount === 0) {
        errors.push('NASA: Planet Dictionary loaded 0 NASA images');
    }

    await page.locator('#module-pill').click({ force: true });
    await page.locator('.module-item[data-module="chakra"]').click({ force: true });
    await page.waitForFunction(() => {
        const c = document.querySelector('#chakra-canvas');
        return c && c.dataset.ready === '1';
    }, null, { timeout: 10000 });
    await page.locator('.chakra-node[data-chakra="heart"]').click({ force: true });
    await page.locator('#ch-play-btn').click({ force: true });
    await page.waitForTimeout(250);
    await page.locator('.chakra-node[data-chakra="crown"]').click({ force: true });
    await page.waitForTimeout(150);
    await page.locator('.chakra-node[data-chakra="heart"]').click({ force: true });
    await page.waitForTimeout(200);
    const mandalaShot = await page.screenshot({ path: 'verify-chakra.png' });
    if (mandalaShot.length < 30000) {
        errors.push(`RENDER: Chakra Mandala screenshot looks blank (${mandalaShot.length} bytes)`);
    }
    console.log('chakra mandala screenshot bytes:', mandalaShot.length);

    await page.locator('.chip-btn[data-vis="cymatics"]').click({ force: true });
    await page.waitForFunction(() => {
        const c = document.querySelector('#chakra-gl-canvas');
        return c && c.dataset.ready === '1' && !c.classList.contains('hidden');
    }, null, { timeout: 10000 });
    await page.waitForTimeout(250);
    const cymaticsShot = await page.screenshot({ path: 'verify-chakra-cymatics.png' });
    if (cymaticsShot.length < 30000) {
        errors.push(`RENDER: Chakra Cymatics screenshot looks blank (${cymaticsShot.length} bytes)`);
    }
    console.log('chakra cymatics screenshot bytes:', cymaticsShot.length);

    console.log('Canvas:', JSON.stringify(canvasInfo));
    console.log('Screenshot bytes:', shot.length);
    console.log('Fourier canvas:', JSON.stringify(fourierCanvasInfo));
    console.log('Fourier screenshot bytes:', fourierShot.length);
    console.log('Collatz canvas:', JSON.stringify(collatzCanvasInfo));
    console.log('Collatz screenshot bytes:', collatzShot.length);
    console.log('Black Hole canvas:', JSON.stringify(bhCanvasInfo));
    console.log('Black Hole screenshot bytes:', bhShot.length);
    console.log('Milky Way canvas:', JSON.stringify(mwCanvasInfo));
    console.log('Milky Way screenshot bytes:', mwShot.length);
    console.log('UI updated after click:', beforeText !== afterText);

    if (errors.length > 0) {
        console.error('FAILED:\n' + errors.join('\n'));
        process.exitCode = 1;
    } else {
        console.log('PASSED: Zero errors and all 13 modules rendered.');
    }
} finally {
    await browser.close();
}

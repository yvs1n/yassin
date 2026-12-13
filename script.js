/**
 * Yassin Ragab — Portfolio Entry Point
 * Paints the hero first (layout + ASCII avatar), then loads the background
 * canvas and interactive dock on idle so the first frame is never blocked.
 */

import { AsciiAvatar } from './components/ascii-avatar.js?v=38';
import { initHeroLayout, updateMobileHeroLayout } from './components/hero-layout.js?v=1';

function loadSecondaryUI(avatar) {
  import('./data/twin-knowledge.js?v=48')
    .then(({ getYassinAge }) => {
      const age = String(getYassinAge());
      document.querySelectorAll('[data-age-years]').forEach((el) => {
        el.textContent = age;
      });
    })
    .catch(() => {});

  import('./components/neural-canvas.js?v=43')
    .then(({ initNeuralCanvas }) => initNeuralCanvas())
    .catch((error) => console.error('Neural canvas failed to load', error));

  import('./components/twin-dock.js?v=67')
    .then(({ initTwinDock }) => initTwinDock({ avatar }))
    .catch((error) => console.error('Chat dock failed to load', error));

  import('./components/case-studies.js?v=44')
    .then(({ initCaseStudies }) => initCaseStudies())
    .catch((error) => console.error('Case studies failed to load', error));
}

function scheduleIdle(callback) {
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(callback, { timeout: 1000 });
  } else {
    window.setTimeout(callback, 120);
  }
}

function boot() {
  initHeroLayout();

  const canvas = document.getElementById('ascii-avatar-canvas');
  const stage = canvas ? canvas.closest('.hero-avatar-stage') : null;
  let avatar = null;

  if (canvas) {
    avatar = new AsciiAvatar(canvas, {
      src: 'img/yassin-ascii-source.webp?v=27',
      cols: 140,
      ramp: 'classic',
      fps: 60,
      gamma: 1.0,
      rim: 1.15,
      onReady: () => {
        if (stage) stage.classList.add('is-ready');
        updateMobileHeroLayout();
      },
      onLayout: updateMobileHeroLayout
    });
    window.__avatar = avatar;
  }

  // Everything below the hero is useful but not needed for the first frame.
  scheduleIdle(() => loadSecondaryUI(avatar));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

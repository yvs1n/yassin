/**
 * High-Definition Cyber ASCII Avatar Renderer
 * Renders a pre-cached ASCII base buffer at 60 FPS with silhouette-only
 * spotlight hover highlight and on-demand talking mouth shimmer.
 */

import { RAMPS, TONE_LEVELS, buildPalette, computeAsciiField } from './ascii-processor.js';

const DEFAULT_COLORS = {
  shadow: '#363945',
  mid: '#a6afc0',
  high: '#ffffff',
  rim: '#e4f2ff'
};

export class AsciiAvatar {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.box = canvas.parentElement;

    this.src = options.src || 'img/yassin-ascii-source.png';
    this.font = options.font || 'Fira Code, JetBrains Mono, "Courier New", monospace';
    this.cols = options.cols || 140;
    this.ramp = options.ramp || 'classic';
    this.fps = options.fps || 60;
    this.gamma = options.gamma ?? 1.0;
    this.rim = options.rim ?? 1.15;
    this.light = options.light || [0.6, -0.8];
    this.onReady = options.onReady || null;
    this.onLayout = options.onLayout || null;

    this.aspect = 0.6;
    this.pal = buildPalette(options.colors || DEFAULT_COLORS);
    this.image = new Image();
    this.ready = false;
    this.visible = true;
    this.isTalking = false;
    this.mouthOpen = 0;
    this.wordPulse = 0;
    this.reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.pointer = null;
    this.raf = null;
    this.lastTime = 0;

    this.crop = null;
    this.field = null;
    this.baseCanvas = null;
    this.fs = 0;

    this.initEvents();
    this.load();
  }

  load() {
    this.image.onload = () => {
      const w = this.image.naturalWidth || this.image.width;
      const h = this.image.naturalHeight || this.image.height;
      const cols = this.cols;
      const rows = Math.round(cols * this.aspect * (h / w));

      this.crop = { cols, rows };
      this.field = computeAsciiField(this.image, {
        cols,
        rows,
        light: this.light,
        rim: this.rim
      });

      this.ready = true;
      this.layout();
      if (typeof this.onReady === 'function') this.onReady();
    };
    this.image.onerror = () => {
      if (!this.image.src.endsWith('yassin-ascii-source.png')) {
        this.image.src = 'img/yassin-ascii-source.png';
      }
    };
    this.image.src = this.src;
  }

  layout() {
    if (!this.crop || !this.box) return;
    const boxW = this.box.clientWidth || Math.min(window.innerWidth * 0.88, 880);
    this.fs = boxW / (this.crop.cols * this.aspect);
    const W = Math.round(this.crop.cols * this.aspect * this.fs);
    const H = Math.round(this.crop.rows * this.fs);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    this.canvas.style.width = `${W}px`;
    this.canvas.style.height = `${H}px`;

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.font = `600 ${this.fs}px ${this.font}`;
    this.ctx.textBaseline = 'top';
    this.ctx.textRendering = 'optimizeSpeed';

    this.renderBaseFrame(dpr);
    this.draw();
    if (typeof this.onLayout === 'function') this.onLayout();
  }

  renderBaseFrame(dpr) {
    if (!this.crop || !this.field) return;
    const { cols, rows } = this.crop;
    const { tone, isSubject, rimFacing } = this.field;
    const ramp = RAMPS[this.ramp] || RAMPS.classic;
    const top = ramp.length - 1;
    const rimFloor = Math.max(1, Math.ceil(top * 0.22));

    this.baseCanvas = document.createElement('canvas');
    this.baseCanvas.width = this.canvas.width;
    this.baseCanvas.height = this.canvas.height;
    const bctx = this.baseCanvas.getContext('2d', { alpha: true });
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.font = `600 ${this.fs}px ${this.font}`;
    bctx.textBaseline = 'top';
    bctx.textRendering = 'optimizeSpeed';

    for (let y = 0; y < rows; y++) {
      const bufs = [];
      for (let x = 0; x < cols; x++) {
        const p = y * cols + x;
        if (!isSubject[p]) continue;

        const rim = rimFacing[p];
        let idx = Math.round(Math.pow(tone[p], this.gamma) * top);
        idx = Math.max(1, Math.min(top, idx));
        if (rim > 0.45) idx = Math.max(idx, rimFloor);

        const r = rim > 0.6 ? 2 : rim > 0.25 ? 1 : 0;
        const level = Math.round((idx / top) * (TONE_LEVELS - 1));
        const k = r * TONE_LEVELS + level;
        (bufs[k] ||= new Array(cols).fill(' '))[x] = ramp[idx];
      }

      for (let k = 0; k < bufs.length; k++) {
        if (!bufs[k]) continue;
        bctx.fillStyle = this.pal.css[k];
        bctx.fillText(bufs[k].join(''), 0, y * this.fs);
      }
    }
  }

  draw() {
    if (!this.ready || !this.crop || !this.baseCanvas) return;
    const { cols, rows } = this.crop;
    const cw = this.fs * this.aspect;

    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(this.baseCanvas, 0, 0);

    // Lower-lip / chin deformation driven by real speech cadence (zero twitchy glyphs)
    if (this.mouthOpen > 0.02) {
      const cwDev = this.canvas.width / cols;
      const chDev = this.canvas.height / rows;
      const xLeft = Math.round(cols * 0.43 * cwDev);
      const xRight = Math.round(cols * 0.57 * cwDev);
      const midX = (xLeft + xRight) * 0.5;
      const halfW = Math.max(1, (xRight - xLeft) * 0.5);

      const seamYDev = Math.round(rows * 0.304 * chDev);
      const chinYDev = Math.round(rows * 0.378 * chDev);
      const srcH = Math.max(4, chinYDev - seamYDev);
      const maxDrop = this.mouthOpen * 1.85 * chDev;

      // Dark oral cavity revealed under anchored upper lip
      this.ctx.globalCompositeOperation = 'source-over';
      this.ctx.fillStyle = '#050505';
      this.ctx.beginPath();
      this.ctx.ellipse(
        midX,
        seamYDev + maxDrop * 0.48,
        halfW * 0.88,
        Math.max(1, maxDrop * 0.58),
        0,
        0,
        Math.PI * 2
      );
      this.ctx.fill();

      // Tapered vertical strips shift the real lower lip down while pinning the chin bottom
      const sliceW = Math.max(2, Math.round(cwDev * 0.9));
      for (let sx = xLeft; sx < xRight; sx += sliceW) {
        const sw = Math.min(sliceW, xRight - sx);
        const u = ((sx + sw * 0.5) - midX) / halfW;
        const cornerWeight = Math.cos(Math.min(1, Math.abs(u)) * Math.PI * 0.5);
        const drop = maxDrop * cornerWeight;
        if (drop < 0.4) continue;

        this.ctx.fillStyle = '#050505';
        this.ctx.fillRect(sx, seamYDev, sw, drop + 0.5);

        const destH = Math.max(2, srcH - drop);
        this.ctx.drawImage(
          this.baseCanvas,
          sx, seamYDev, sw, srcH,
          sx, seamYDev + drop, sw, destH
        );
      }
    }

    // Silhouette-only spotlight highlight using source-atop
    if (this.pointer) {
      this.ctx.globalCompositeOperation = 'source-atop';
      const radius = Math.max(160, this.canvas.width * 0.18);
      const grad = this.ctx.createRadialGradient(
        this.pointer.x, this.pointer.y, 0,
        this.pointer.x, this.pointer.y, radius
      );
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.55)');
      grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.15)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      this.ctx.fillStyle = grad;
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    this.ctx.restore();
  }

  pulseTalkingWord() {
    if (this.isTalking && !this.reduceMotion) {
      this.wordPulse = 0.35;
    }
  }

  setTalking(isTalking) {
    const next = Boolean(isTalking) && !this.reduceMotion;
    if (this.isTalking === next) return;
    this.isTalking = next;
    if (next) {
      this.startTalkingLoop();
    }
  }

  startTalkingLoop() {
    if (this.raf || this.reduceMotion) return;
    const step = (now) => {
      if (!this.isTalking && this.mouthOpen <= 0.02) {
        this.mouthOpen = 0;
        this.wordPulse = 0;
        this.raf = null;
        this.draw();
        return;
      }

      if (this.visible && now - this.lastTime >= 36) {
        this.lastTime = now;
        const t = now * 0.001;
        const osc =
          Math.sin(t * 7.6) * 0.44 +
          Math.sin(t * 12.1) * 0.28 +
          Math.sin(t * 3.4) * 0.24 +
          0.34;
        const target = this.isTalking
          ? Math.max(0.06, Math.min(1, osc + this.wordPulse))
          : 0;
        this.wordPulse *= 0.82;
        this.mouthOpen += (target - this.mouthOpen) * (this.isTalking ? 0.36 : 0.45);
        this.draw();
      }
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  stopTalkingLoop() {
    if (!this.raf) return;
    cancelAnimationFrame(this.raf);
    this.raf = null;
  }

  scheduleDraw() {
    if (this.drawPending) return;
    this.drawPending = true;
    requestAnimationFrame(() => {
      this.drawPending = false;
      this.draw();
    });
  }

  initEvents() {
    this.drawPending = false;

    this.canvas.addEventListener('pointermove', (e) => {
      const scaleX = this.canvas.width / this.canvas.clientWidth;
      const scaleY = this.canvas.height / this.canvas.clientHeight;
      this.pointer = { x: e.offsetX * scaleX, y: e.offsetY * scaleY };
      this.scheduleDraw();
    }, { passive: true });

    const clearPointer = () => {
      if (this.pointer !== null) {
        this.pointer = null;
        this.scheduleDraw();
      }
    };

    this.canvas.addEventListener('pointerleave', clearPointer, { passive: true });

    const dock = document.getElementById('twin-dock');
    if (dock) dock.addEventListener('pointerenter', clearPointer, { passive: true });

    if (this.box) {
      let resizeTimer = null;
      new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => this.layout(), 80);
      }).observe(this.box);
      new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }).observe(this.box);
    }
  }
}

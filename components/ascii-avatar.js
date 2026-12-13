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
    this.dpr = dpr;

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

    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(this.baseCanvas, 0, 0);

    // Talking mouth: resample crisp ASCII glyphs on the exact monospace grid
    // centered on the real mouth seam (col ~68 / row ~30 on the 140x102 grid),
    // keeping cheeks untouched and parting only inside the lip corners.
    if (this.mouthOpen > 0.04 && this.field) {
      const { tone, isSubject, rimFacing } = this.field;
      const ramp = RAMPS[this.ramp] || RAMPS.classic;
      const top = ramp.length - 1;
      const rimFloor = Math.max(1, Math.ceil(top * 0.22));
      const dpr = this.dpr || 1;

      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.ctx.font = `600 ${this.fs}px ${this.font}`;
      this.ctx.textBaseline = 'top';
      this.ctx.textRendering = 'optimizeSpeed';

      const cw = (this.ctx.measureText('MMMMMMMMMM').width / 10) || (this.fs * this.aspect);
      const cx = cols * 0.486;    // ~68.0 on 140-col grid (exact center between lip corners)
      const halfW = cols * 0.045; // ~6.3 cols each side -> stays strictly inside cheeks
      const mx0 = Math.max(0, Math.floor(cx - halfW));
      const mx1 = Math.min(cols - 1, Math.ceil(cx + halfW));

      const seam = rows * 0.301;       // ~30.7 (strictly above row 31 lip seam)
      const chinBottom = rows * 0.375; // ~38.25 (bottom of chin before neck)
      const my0 = Math.max(0, Math.floor(seam));
      const my1 = Math.min(rows - 1, Math.ceil(chinBottom));

      this.ctx.clearRect(
        Math.max(0, mx0 * cw - 0.5),
        my0 * this.fs,
        (mx1 - mx0 + 1) * cw + 1,
        (my1 - my0 + 1) * this.fs
      );

      for (let y = my0; y <= my1; y++) {
        const bufs = [];
        for (let x = mx0; x <= mx1; x++) {
          const u = (x - cx) / halfW;
          const cosU = Math.abs(u) >= 1 ? 0 : Math.cos(u * Math.PI * 0.5);
          const weight = Math.pow(cosU, 1.25);
          const gap = this.mouthOpen * 1.95 * weight;

          let srcY = y;
          let inLipHighlight = false;
          if (gap > 0.2 && y >= seam) {
            if (y < seam + gap) {
              // Dark oval cavity cleanly between mustache/upper lip (row 30) and dropped lower lip
              this.ctx.fillStyle = '#050505';
              this.ctx.fillRect(x * cw, y * this.fs, cw + 0.5, this.fs + 0.5);
              continue;
            }
            const spanDest = Math.max(0.5, chinBottom - (seam + gap));
            const spanSrc = Math.max(0.5, chinBottom - (seam + 0.8));
            const t = Math.max(0, Math.min(1, (y - (seam + gap)) / spanDest));
            srcY = (seam + 1.0) + t * spanSrc;
            if (y - (seam + gap) < 1.1) {
              inLipHighlight = true;
            }
          }

          const y0 = Math.max(0, Math.min(rows - 1, Math.floor(srcY)));
          const y1 = Math.max(0, Math.min(rows - 1, Math.ceil(srcY)));
          const fy = srcY - y0;
          const p0 = y0 * cols + x;
          const p1 = y1 * cols + x;
          if (!isSubject[p0] && !isSubject[p1]) continue;

          let sampleTone = tone[p0] * (1 - fy) + tone[p1] * fy;
          if (inLipHighlight) {
            sampleTone = Math.min(1, sampleTone + 0.14 * weight);
          }
          const rim = rimFacing[p0] * (1 - fy) + rimFacing[p1] * fy;

          let idx = Math.round(Math.pow(sampleTone, this.gamma) * top);
          idx = Math.max(1, Math.min(top, idx));
          if (rim > 0.45) idx = Math.max(idx, rimFloor);

          const r = rim > 0.6 ? 2 : rim > 0.25 ? 1 : 0;
          const level = Math.round((idx / top) * (TONE_LEVELS - 1));
          const k = r * TONE_LEVELS + level;
          if (!bufs[k]) bufs[k] = new Array(mx1 + 1).fill(' ');
          bufs[k][x] = ramp[idx];
        }

        for (let k = 0; k < bufs.length; k++) {
          if (!bufs[k]) continue;
          this.ctx.fillStyle = this.pal.css[k];
          this.ctx.fillText(bufs[k].join(''), 0, y * this.fs);
        }
      }

      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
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

      if (this.visible && now - this.lastTime >= 28) {
        this.lastTime = now;
        const t = now * 0.001;
        const syllable = Math.abs(Math.sin(t * 7.8));
        const cadence = 0.50 + 0.50 * Math.sin(t * 3.7);
        const envelope = Math.pow(syllable, 0.85) * (0.45 + 0.55 * cadence);
        const target = this.isTalking
          ? Math.min(1, 0.15 + envelope * 0.85 + this.wordPulse)
          : 0;
        this.wordPulse *= 0.80;
        this.mouthOpen += (target - this.mouthOpen) * (this.isTalking ? 0.58 : 0.48);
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

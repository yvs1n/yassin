/**
 * High-Definition Cyber ASCII Avatar Renderer
 * Renders a pre-cached ASCII base buffer with silhouette-only spotlight
 * highlight, articulated head pose, eye blinks, and reply-driven visemes.
 */

import { RAMPS, TONE_LEVELS, buildPalette, computeAsciiField } from './ascii-processor.js?v=2';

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
    this.isThinking = false;
    this.isListening = false;
    this.mouthOpen = 0;
    this.mouthWidth = 1.0;
    this.targetMouthOpen = 0;
    this.targetMouthWidth = 1.0;
    this.visemeHoldUntil = 0;
    this.wordPulse = 0;

    // Articulated upper-head expression state (pivots cleanly at neck collar)
    this.headTilt = 0;
    this.targetHeadTilt = 0;
    this.headX = 0;
    this.targetHeadX = 0;
    this.headY = 0;
    this.targetHeadY = 0;
    this.nodImpulse = 0;
    this.browLift = 0;
    this.targetBrowLift = 0;
    this.eyeShiftX = 0;
    this.targetEyeShiftX = 0;
    this.eyeShiftY = 0;
    this.targetEyeShiftY = 0;
    this.squint = 0;
    this.targetSquint = 0;
    this.frown = 0;
    this.targetFrown = 0;
    this.swayDir = 1;
    this.exprDecayAt = 0;
    this.wanderTimer = null;
    this.isCoarsePointer =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(pointer: coarse)').matches;

    // Escalating poke easter-egg state
    this.pokeCount = 0;
    this.lastPokeAt = 0;
    this.pokeUntil = 0;
    this.shakeUntil = 0;
    this.pokeCalmTimer = null;
    this.onPoke = options.onPoke || null;
    this.onPokeCalm = options.onPokeCalm || null;

    // Blink state (fires idle blinks and phrase pauses without locking RAF)
    this.blink = 0;
    this.blinkPhase = 0; // 0 = idle, >0 = closing/opening progress 0..1
    this.blinkTimer = null;

    this.reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.pointer = null;
    this.gaze = null;
    this.raf = null;
    this.lastTime = 0;

    this.crop = null;
    this.field = null;
    this.baseCanvas = null;
    this.canvasRect = null;
    this.fs = 0;

    this.initEvents();
    this.load();
    this.scheduleNextBlink();
    if (this.isCoarsePointer) this.scheduleMobileWander();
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
    this.canvasRect = this.canvas.getBoundingClientRect();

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

  drawMouthOverlay(cxGrid, halfWBase, seam, chinBottom, ramp, top, rimFloor) {
    const { cols, rows } = this.crop;
    const { tone, isSubject, rimFacing } = this.field;
    const cw = (this.ctx.measureText('MMMMMMMMMM').width / 10) || (this.fs * this.aspect);

    const activeHalfW = halfWBase * Math.max(0.68, Math.min(1.12, this.mouthWidth));
    const mx0 = Math.max(0, Math.floor(cxGrid - activeHalfW));
    const mx1 = Math.min(cols - 1, Math.ceil(cxGrid + activeHalfW));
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
        const u = (x - cxGrid) / activeHalfW;
        const cosU = Math.abs(u) >= 1 ? 0 : Math.cos(u * Math.PI * 0.5);
        const weight = Math.pow(cosU, 1.25);
        const gap = this.mouthOpen * 2.05 * weight;

        let srcY = y;
        let inLipHighlight = false;
        if (gap > 0.2 && y >= seam) {
          if (y < seam + gap) {
            this.ctx.fillStyle = '#050505';
            this.ctx.fillRect(x * cw, y * this.fs, cw + 0.5, this.fs + 0.5);
            continue;
          }
          const spanDest = Math.max(0.5, chinBottom - (seam + gap));
          const spanSrc = Math.max(0.5, chinBottom - (seam + 0.8));
          const t = Math.max(0, Math.min(1, (y - (seam + gap)) / spanDest));
          srcY = (seam + 1.0) + t * spanSrc;
          if (y - (seam + gap) < 1.1) inLipHighlight = true;
        }

        const y0 = Math.max(0, Math.min(rows - 1, Math.floor(srcY)));
        const y1 = Math.max(0, Math.min(rows - 1, Math.ceil(srcY)));
        const fy = srcY - y0;
        const p0 = y0 * cols + x;
        const p1 = y1 * cols + x;
        if (!isSubject[p0] && !isSubject[p1]) continue;

        let sampleTone = tone[p0] * (1 - fy) + tone[p1] * fy;
        if (inLipHighlight) sampleTone = Math.min(1, sampleTone + 0.14 * weight);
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
  }

  /**
   * Erase the resting closed smile and pull mouth corners into a tight, downturned frown.
   */
  drawFrownMouth(ramp, top, rimFloor) {
    const { cols, rows } = this.crop;
    const { tone, isSubject, rimFacing } = this.field;
    const cw = (this.ctx.measureText('MMMMMMMMMM').width / 10) || (this.fs * this.aspect);

    const cxGrid = cols * 0.486;
    const halfW = cols * 0.074;
    const mx0 = Math.max(0, Math.floor(cxGrid - halfW));
    const mx1 = Math.min(cols - 1, Math.ceil(cxGrid + halfW));
    const my0 = Math.max(0, Math.floor(rows * 0.278));
    const my1 = Math.min(rows - 1, Math.ceil(rows * 0.340));

    this.ctx.clearRect(
      Math.max(0, mx0 * cw - 0.5),
      my0 * this.fs,
      (mx1 - mx0 + 1) * cw + 1,
      (my1 - my0 + 1) * this.fs
    );

    for (let y = my0; y <= my1; y++) {
      const bufs = [];
      for (let x = mx0; x <= mx1; x++) {
        const u = (x - cxGrid) / halfW;
        const absU = Math.min(1, Math.abs(u));
        const edgeFade = Math.cos(absU * Math.PI * 0.5);
        const seamY = rows * (0.299 + 0.022 * this.frown * Math.pow(absU, 1.55) - 0.004 * this.frown * (1 - absU));
        const distFromSeam = y - seamY;

        let srcY = y;
        if (absU > 0.32 && distFromSeam < -0.4) {
          // Lift upturned smile dimples out using smooth upper-cheek skin
          const cornerBlend = Math.min(1, (absU - 0.32) / 0.45);
          srcY = Math.max(my0 - 1, y - this.frown * 1.45 * cornerBlend);
        } else if (distFromSeam > 0.6) {
          srcY = Math.min(rows - 1, y + this.frown * 0.55);
        }

        const y0 = Math.max(0, Math.min(rows - 1, Math.floor(srcY)));
        const y1 = Math.max(0, Math.min(rows - 1, Math.ceil(srcY)));
        const fy = srcY - y0;
        const p0 = y0 * cols + x;
        const p1 = y1 * cols + x;
        if (!isSubject[p0] && !isSubject[p1]) continue;

        let sampleTone = tone[p0] * (1 - fy) + tone[p1] * fy;
        if (Math.abs(distFromSeam) < 0.72 && absU < 0.90) {
          sampleTone *= 1 - 0.72 * this.frown * Math.pow(Math.max(0, edgeFade), 0.35);
        } else if (distFromSeam >= 0.72 && distFromSeam <= 1.85 && absU < 0.48) {
          sampleTone = Math.min(1, sampleTone + 0.10 * this.frown * (1 - absU * 2));
        } else if (this.frown > 0.75 && distFromSeam >= 2.0 && distFromSeam <= 2.9 && absU < 0.25) {
          sampleTone = Math.max(0.08, sampleTone - 0.16 * this.frown);
        }

        const rim = rimFacing[p0] * (1 - fy) + rimFacing[p1] * fy;
        let idx = Math.round(Math.pow(Math.max(0.08, sampleTone), this.gamma) * top);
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
  }

  drawFaceBands(ramp, top, rimFloor) {
    const { cols, rows } = this.crop;
    const { tone, isSubject, rimFacing } = this.field;
    const cw = (this.ctx.measureText('MMMMMMMMMM').width / 10) || (this.fs * this.aspect);

    // Brow raise or angry V-furrow across brow ridge & glabella (rows ~16.8..20.2)
    if (Math.abs(this.browLift) > 0.06 || this.frown > 0.04) {
      const cx = cols * 0.486;
      const bx0 = Math.floor(cols * 0.365);
      const bx1 = Math.ceil(cols * 0.605);
      const by0 = Math.max(0, Math.floor(rows * 0.168));
      const by1 = Math.min(rows - 1, Math.ceil(rows * 0.202));
      this.ctx.clearRect(bx0 * cw, by0 * this.fs, (bx1 - bx0 + 1) * cw, (by1 - by0 + 1) * this.fs);

      for (let y = by0; y <= by1; y++) {
        const bufs = [];
        for (let x = bx0; x <= bx1; x++) {
          const distFromCenter = Math.abs(x - cx) / cols;
          const innerFactor = Math.max(0, 1 - distFromCenter / 0.075);
          const outerFactor = Math.max(0, (distFromCenter - 0.055) / 0.065);
          // Positive browLift lifts dark brow upward; frown pulls inner brow down into a sharp V-scowl
          const srcY = y + this.browLift * 0.85 - this.frown * 1.25 * innerFactor + this.frown * 0.45 * outerFactor;
          const y0 = Math.max(0, Math.min(rows - 1, Math.floor(srcY)));
          const y1 = Math.max(0, Math.min(rows - 1, Math.ceil(srcY)));
          const fy = srcY - y0;
          const p0 = y0 * cols + x;
          const p1 = y1 * cols + x;
          if (!isSubject[p0] && !isSubject[p1]) continue;

          let sampleTone = tone[p0] * (1 - fy) + tone[p1] * fy;
          if (this.frown > 0.04) {
            if (innerFactor > 0.25 && y >= rows * 0.180) {
              sampleTone -= this.frown * 0.16 * innerFactor;
            }
            if (distFromCenter < 0.018 && y >= rows * 0.174) {
              sampleTone -= this.frown * 0.24;
            }
            sampleTone = Math.max(0.08, sampleTone);
          }
          const rim = rimFacing[p0] * (1 - fy) + rimFacing[p1] * fy;
          let idx = Math.round(Math.pow(sampleTone, this.gamma) * top);
          idx = Math.max(1, Math.min(top, idx));
          if (rim > 0.45) idx = Math.max(idx, rimFloor);
          const r = rim > 0.6 ? 2 : rim > 0.25 ? 1 : 0;
          const level = Math.round((idx / top) * (TONE_LEVELS - 1));
          const k = r * TONE_LEVELS + level;
          if (!bufs[k]) bufs[k] = new Array(bx1 + 1).fill(' ');
          bufs[k][x] = ramp[idx];
        }
        for (let k = 0; k < bufs.length; k++) {
          if (!bufs[k]) continue;
          this.ctx.fillStyle = this.pal.css[k];
          this.ctx.fillText(bufs[k].join(''), 0, y * this.fs);
        }
      }
    }

    // Eye blink, angry glare, squint, and horizontal/vertical gaze tracking (rows ~19.5..21.8)
    const eyeClose = Math.min(1, Math.max(this.blink, this.squint * 0.56));
    if (eyeClose > 0.05 || this.frown > 0.04 || Math.abs(this.eyeShiftX) > 0.10 || Math.abs(this.eyeShiftY) > 0.08) {
      const cx = cols * 0.486;
      const eyeWindows = [
        [Math.floor(cols * 0.386), Math.ceil(cols * 0.450)],
        [Math.floor(cols * 0.520), Math.ceil(cols * 0.586)]
      ];
      const ey0 = Math.max(0, Math.floor(rows * 0.194));
      const ey1 = Math.min(rows - 1, Math.ceil(rows * 0.217));
      const lidTone = this.frown > 0.2 ? 0.15 : 0.22; // deeper lid shadow when glaring vs soft blink

      for (const [ex0, ex1] of eyeWindows) {
        this.ctx.clearRect(ex0 * cw, ey0 * this.fs, (ex1 - ex0 + 1) * cw, (ey1 - ey0 + 1) * this.fs);
        for (let y = ey0; y <= ey1; y++) {
          const isLidLine = y === Math.round((ey0 + ey1) * 0.55);
          const srcY = Math.max(ey0, Math.min(ey1, y - this.eyeShiftY));
          const y0 = Math.floor(srcY);
          const y1 = Math.min(ey1, Math.ceil(srcY));
          const fy = srcY - y0;
          const bufs = [];
          for (let x = ex0; x <= ex1; x++) {
            const srcX = Math.max(ex0, Math.min(ex1, x - this.eyeShiftX));
            const x0 = Math.floor(srcX);
            const x1 = Math.min(ex1, Math.ceil(srcX));
            const fx = srcX - x0;

            const p00 = y0 * cols + x0;
            const p10 = y0 * cols + x1;
            const p01 = y1 * cols + x0;
            const p11 = y1 * cols + x1;
            if (!isSubject[p00] && !isSubject[p10] && !isSubject[p01] && !isSubject[p11]) continue;

            const topTone = tone[p00] * (1 - fx) + tone[p10] * fx;
            const botTone = tone[p01] * (1 - fx) + tone[p11] * fx;
            const baseTone = topTone * (1 - fy) + botTone * fy;

            const tClosed = isLidLine ? lidTone * 0.65 : lidTone;
            let sampleTone = baseTone * (1 - eyeClose) + tClosed * eyeClose;
            if (this.frown > 0.04) {
              const innerEye = Math.max(0, 1 - Math.abs(x - cx) / (cols * 0.105));
              if (y - ey0 <= 0.7 + 1.05 * innerEye * this.frown) {
                sampleTone *= (1 - 0.55 * this.frown);
              }
            }
            const topRim = rimFacing[p00] * (1 - fx) + rimFacing[p10] * fx;
            const botRim = rimFacing[p01] * (1 - fx) + rimFacing[p11] * fx;
            const rim = topRim * (1 - fy) + botRim * fy;

            let idx = Math.round(Math.pow(sampleTone, this.gamma) * top);
            idx = Math.max(1, Math.min(top, idx));
            const r = rim > 0.6 ? 2 : rim > 0.25 ? 1 : 0;
            const level = Math.round((idx / top) * (TONE_LEVELS - 1));
            const k = r * TONE_LEVELS + level;
            if (!bufs[k]) bufs[k] = new Array(ex1 + 1).fill(' ');
            bufs[k][x] = ramp[idx];
          }
          for (let k = 0; k < bufs.length; k++) {
            if (!bufs[k]) continue;
            this.ctx.fillStyle = this.pal.css[k];
            this.ctx.fillText(bufs[k].join(''), 0, y * this.fs);
          }
        }
      }
    }
  }

  drawStatusGlyph() {
    const now = performance.now();
    const isAnnoyed = this.pokeCount >= 4 && now < this.pokeUntil && !this.isTalking;
    const isThinking = this.isThinking && !this.isTalking;
    if (!isThinking && !isAnnoyed) return;

    const { cols, rows } = this.crop;
    const cw = (this.ctx.measureText('MMMMMMMMMM').width / 10) || (this.fs * this.aspect);
    let glyph = '?';
    if (!isThinking && isAnnoyed) {
      glyph = this.pokeCount >= 19 ? '!!!' : this.pokeCount >= 11 ? '!!' : '!';
    }

    const cssW = cols * cw;
    const fontSize = Math.max(24, Math.min(44, Math.round(cssW * 0.056)));
    const pulse = 0.85 + 0.15 * Math.sin(now * 0.006);
    const bob = isThinking ? Math.sin(now * 0.004) * 2.2 : (Math.random() - 0.5) * 1.8;

    this.ctx.save();
    this.ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", ${this.font}`;
    const textW = this.ctx.measureText(glyph).width || fontSize;
    const x = Math.min(cssW - textW - 10, cols * 0.675 * cw);
    const y = Math.max(fontSize * 0.95, rows * 0.12 * this.fs) + bob;

    this.ctx.textBaseline = 'middle';
    this.ctx.lineJoin = 'round';
    this.ctx.lineWidth = 5;
    this.ctx.strokeStyle = 'rgba(5, 5, 8, 0.92)';
    this.ctx.strokeText(glyph, x, y);

    this.ctx.shadowColor = 'rgba(91, 157, 255, 0.85)';
    this.ctx.shadowBlur = 14;
    this.ctx.fillStyle = `rgba(91, 157, 255, ${pulse.toFixed(2)})`;
    this.ctx.fillText(glyph, x, y);
    this.ctx.restore();
  }

  draw() {
    if (!this.ready || !this.crop || !this.baseCanvas) return;
    const { cols, rows } = this.crop;
    const now = performance.now();
    const hasStatusGlyph = this.isThinking || (this.pokeCount >= 4 && now < this.pokeUntil && !this.isTalking);
    const hasBodyMotion =
      Math.abs(this.headTilt) > 0.001 ||
      Math.abs(this.headX) > 0.04 ||
      Math.abs(this.headY) > 0.04;
    const hasFacialMotion =
      this.mouthOpen > 0.03 ||
      this.frown > 0.04 ||
      this.blink > 0.05 ||
      this.squint > 0.05 ||
      Math.abs(this.eyeShiftX) > 0.10 ||
      Math.abs(this.eyeShiftY) > 0.08 ||
      Math.abs(this.browLift) > 0.06 ||
      hasStatusGlyph;

    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const dpr = this.dpr || 1;
    const cwPx = this.canvas.width;
    const chPx = this.canvas.height;
    // Lower chest/torso pivot articulates the entire silhouette smoothly without any cutout seam
    const pivotX = cwPx * 0.486;
    const pivotY = chPx * 0.88;

    if (hasBodyMotion) {
      this.ctx.save();
      this.ctx.translate(pivotX + this.headX * dpr, pivotY + this.headY * dpr);
      this.ctx.rotate(this.headTilt);
      this.ctx.translate(-pivotX, -pivotY);
      this.ctx.drawImage(this.baseCanvas, 0, 0);
    } else {
      this.ctx.drawImage(this.baseCanvas, 0, 0);
    }

    if (hasFacialMotion && this.field) {
      const ramp = RAMPS[this.ramp] || RAMPS.classic;
      const top = ramp.length - 1;
      const rimFloor = Math.max(1, Math.ceil(top * 0.22));

      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (hasBodyMotion) {
        this.ctx.translate(pivotX / dpr + this.headX, pivotY / dpr + this.headY);
        this.ctx.rotate(this.headTilt);
        this.ctx.translate(-pivotX / dpr, -pivotY / dpr);
      }
      this.ctx.font = `600 ${this.fs}px ${this.font}`;
      this.ctx.textBaseline = 'top';
      this.ctx.textRendering = 'optimizeSpeed';

      if (this.blink > 0.05 || this.squint > 0.05 || this.frown > 0.04 || Math.abs(this.eyeShiftX) > 0.10 || Math.abs(this.eyeShiftY) > 0.08 || Math.abs(this.browLift) > 0.06) {
        this.drawFaceBands(ramp, top, rimFloor);
      }
      if (this.mouthOpen > 0.03) {
        this.drawMouthOverlay(
          cols * 0.486,
          cols * 0.045,
          rows * 0.301,
          rows * 0.375,
          ramp,
          top,
          rimFloor
        );
      } else if (this.frown > 0.04) {
        this.drawFrownMouth(ramp, top, rimFloor);
      }
      if (hasStatusGlyph) {
        this.drawStatusGlyph();
      }

      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    }

    if (hasBodyMotion) {
      this.ctx.restore();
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

  scheduleMobileWander() {
    clearTimeout(this.wanderTimer);
    if (this.reduceMotion || !this.isCoarsePointer) return;
    const delay = 2200 + Math.random() * 2000;
    this.wanderTimer = setTimeout(() => {
      const now = performance.now();
      const hidden = typeof document !== 'undefined' && document.hidden;
      if (
        this.ready &&
        this.visible &&
        !hidden &&
        !this.reduceMotion &&
        !this.gaze &&
        !this.isTalking &&
        !this.isThinking &&
        !this.isListening &&
        now > this.pokeUntil
      ) {
        const dir = Math.random() < 0.5 ? -1 : 1;
        const lookDown = Math.random() < 0.35;
        this.targetHeadX = dir * (0.65 + Math.random() * 0.45);
        this.targetHeadY = lookDown ? 0.85 : (Math.random() - 0.5) * 0.9;
        this.targetHeadTilt = dir * (0.007 + Math.random() * 0.006);
        this.targetEyeShiftX = dir * (0.65 + Math.random() * 0.3);
        this.targetEyeShiftY = lookDown ? 0.38 : (Math.random() - 0.5) * 0.35;
        this.targetBrowLift = lookDown ? -0.15 : 0.20;
        this.exprDecayAt = now + 1850;
        this.startTalkingLoop();
      }
      this.scheduleMobileWander();
    }, delay);
  }

  scheduleNextBlink() {
    clearTimeout(this.blinkTimer);
    if (this.reduceMotion) return;
    const delay = 3000 + Math.random() * 2800;
    this.blinkTimer = setTimeout(() => {
      const now = performance.now();
      if (this.ready && this.visible && !this.reduceMotion) {
        const isIdle =
          !this.isTalking &&
          !this.isThinking &&
          !this.isListening &&
          !this.gaze &&
          !this.isCoarsePointer &&
          now > this.pokeUntil;
        if (isIdle && Math.random() < 0.28) {
          const dir = Math.random() < 0.5 ? -1 : 1;
          this.targetEyeShiftX = dir * 0.85;
          this.targetEyeShiftY = (Math.random() - 0.5) * 0.25;
          this.targetHeadTilt = dir * 0.016;
          this.targetHeadX = dir * 1.1;
          this.exprDecayAt = now + 720;
          this.startTalkingLoop();
        } else {
          this.triggerBlink();
        }
      }
      this.scheduleNextBlink();
    }, delay);
  }

  setOnPoke(fn) {
    this.onPoke = typeof fn === 'function' ? fn : null;
  }

  setOnPokeCalm(fn) {
    this.onPokeCalm = typeof fn === 'function' ? fn : null;
  }

  triggerBlink() {
    if (this.reduceMotion || this.blinkPhase > 0) return;
    this.blinkPhase = 0.01;
    this.startTalkingLoop();
  }

  setAttentive(active) {
    if (this.reduceMotion || this.isTalking || this.isThinking || this.isListening) return;
    if (active) {
      const now = performance.now();
      this.targetHeadY = 1.4;
      this.targetHeadTilt = 0.016;
      this.targetBrowLift = 0.30;
      this.targetEyeShiftX = 0;
      this.exprDecayAt = now + 680;
      this.startTalkingLoop();
    } else if (performance.now() > this.pokeUntil) {
      this.exprDecayAt = 0;
      this.targetHeadTilt = 0;
      this.targetHeadX = 0;
      this.targetHeadY = 0;
      this.targetBrowLift = 0;
    }
  }

  setListening(active) {
    const next = Boolean(active) && !this.reduceMotion;
    if (this.isListening === next) return;
    this.isListening = next;
    if (next) {
      this.targetHeadTilt = -0.028;
      this.targetHeadX = -1.0;
      this.targetHeadY = 1.1;
      this.targetBrowLift = 0.38;
      this.targetSquint = 0;
      this.targetFrown = 0;
      this.startTalkingLoop();
    } else if (!this.isTalking && !this.isThinking) {
      this.targetHeadTilt = 0;
      this.targetHeadX = 0;
      this.targetHeadY = 0;
      this.targetBrowLift = 0;
    }
  }

  /**
   * Escalating "stop poking me" reaction when clicked repeatedly on the canvas.
   */
  handlePoke(offsetX) {
    if (this.reduceMotion || !this.ready || this.isTalking) return;
    const now = performance.now();
    clearTimeout(this.pokeCalmTimer);
    this.pokeCount = (now - this.lastPokeAt < 4500) ? this.pokeCount + 1 : 1;
    this.lastPokeAt = now;

    const canvasW = this.canvas.clientWidth || 1;
    const dxRaw = (offsetX / canvasW - 0.486) / 0.22;
    const dx = Math.max(-1, Math.min(1, dxRaw || 0.25));
    const pushDir = dx >= 0 ? -1 : 1;

    if (this.pokeCount <= 3) {
      // Tap 1-3: startled blink + subtle flinch away
      this.triggerBlink();
      this.targetHeadX = pushDir * 1.8;
      this.targetHeadTilt = pushDir * 0.022;
      this.targetHeadY = -0.6;
      this.targetBrowLift = 0.6;
      this.targetSquint = 0;
      this.targetFrown = 0;
      this.targetEyeShiftX = -pushDir * 0.55;
      this.pokeUntil = now + 380;
      this.exprDecayAt = this.pokeUntil;
    } else if (this.pokeCount <= 10) {
      // Tap 4-10: annoyed warning tier — V-furrowed brows, glaring eyes, smile replaced by tense flat scowl
      this.targetHeadX = pushDir * 2.2;
      this.targetHeadTilt = pushDir * 0.036;
      this.targetHeadY = -1.4;
      this.targetBrowLift = 0;
      this.targetSquint = 0.48;
      this.targetFrown = 0.68;
      this.targetEyeShiftX = -pushDir * 0.8;
      this.pokeUntil = now + 1000;
      this.exprDecayAt = this.pokeUntil;
    } else if (this.pokeCount <= 18) {
      // Tap 11-18: visibly mad — deep V-furrow, sharp glare, downturned frown
      this.triggerBlink();
      this.shakeUntil = now + 480;
      this.pokeUntil = now + 1150;
      this.exprDecayAt = this.pokeUntil;
      this.targetHeadY = 0.7;
      this.targetBrowLift = 0;
      this.targetSquint = 0.62;
      this.targetFrown = 0.92;
      this.targetEyeShiftX = 0;
      this.targetEyeShiftY = 0;
    } else {
      // Tap 19+: peak fury — maximum brow scowl, intense glare, deep downturned mouth
      this.triggerBlink();
      this.shakeUntil = now + 620;
      this.pokeUntil = now + 1300;
      this.exprDecayAt = this.pokeUntil;
      this.targetHeadY = 1.0;
      this.targetBrowLift = 0;
      this.targetSquint = 0.72;
      this.targetFrown = 1.0;
      this.targetEyeShiftX = 0;
      this.targetEyeShiftY = 0;
    }

    this.onPoke?.(this.pokeCount);

    if (this.pokeCount >= 4) {
      const peaked = this.pokeCount;
      this.pokeCalmTimer = setTimeout(() => {
        const settledNow = performance.now();
        this.pokeCount = 0;
        if (!this.isTalking && !this.isThinking && !this.isListening && this.visible) {
          this.triggerBlink();
          this.targetHeadY = 1.3;
          this.exprDecayAt = settledNow + 420;
          this.startTalkingLoop();
        }
        this.onPokeCalm?.(peaked);
      }, 2400);
    }

    this.startTalkingLoop();
  }

  setThinking(isThinking) {
    const next = Boolean(isThinking) && !this.reduceMotion;
    if (this.isThinking === next) return;
    this.isThinking = next;
    if (next) {
      this.targetHeadTilt = 0.032;
      this.targetHeadX = 1.4;
      this.targetHeadY = -1.2;
      this.targetBrowLift = -0.35;
      this.targetFrown = 0;
      this.startTalkingLoop();
    } else if (!this.isTalking) {
      this.targetHeadTilt = 0;
      this.targetHeadX = 0;
      this.targetHeadY = 0;
      this.targetBrowLift = 0;
    }
  }

  /**
   * Shape visemes, head nods/tilts, and brow expression directly from AI reply text.
   */
  reactToSpeech(fragment) {
    if (!this.isTalking || this.reduceMotion || !fragment) return;
    const raw = String(fragment);
    const clean = raw.toLowerCase().trim();
    if (!clean) return;

    const now = performance.now();
    const hasQuestion = raw.includes('?') || /\b(why|how|what|which|when|where|who)\b/i.test(clean);
    const hasExclaim = raw.includes('!') || raw.includes('—');
    const hasPause = /[.,;:]/.test(raw);
    const hasEmphasis = /\d/.test(raw) || /\b[A-Z][a-zA-Z]{2,}\b/.test(raw);

    // Determine dominant vowel/consonant shape for crisp ASCII viseme variety
    let targetMouth = 0.48;
    let targetWidth = 0.94;
    if (/^[mbp]/.test(clean) && clean.length <= 3) {
      targetMouth = 0.22;
      targetWidth = 0.88;
    } else if (/oo|[ouw]/.test(clean) && !/[aei]/.test(clean.slice(0, 2))) {
      targetMouth = 0.72;
      targetWidth = 0.72;
    } else if (/[aei]/.test(clean)) {
      targetMouth = 0.88;
      targetWidth = 1.08;
    }

    this.targetMouthOpen = targetMouth;
    this.targetMouthWidth = targetWidth;
    this.visemeHoldUntil = now + 260;
    this.wordPulse = 0.20;
    this.exprDecayAt = now + 520;

    // Whole-face expression driven by reply punctuation & emphasis
    if (hasQuestion) {
      this.targetHeadTilt = 0.044;
      this.targetHeadY = -1.6;
      this.targetHeadX = 1.3;
      this.targetBrowLift = 0.85;
    } else if (hasExclaim || hasEmphasis) {
      this.nodImpulse = 2.6;
      this.targetHeadTilt = -0.026 * this.swayDir;
      this.targetHeadY = 1.4;
      this.targetHeadX = -1.1 * this.swayDir;
      this.targetBrowLift = 0.55;
      this.swayDir *= -1;
    } else if (hasPause) {
      this.targetHeadTilt *= 0.35;
      this.targetHeadY = 0.5;
      this.targetBrowLift = 0.12;
      if (Math.random() < 0.35) this.triggerBlink();
    } else {
      // Natural conversational head rhythm every word
      this.targetHeadTilt = 0.020 * this.swayDir;
      this.targetHeadX = 1.1 * this.swayDir;
      this.targetHeadY = (clean.length % 2 === 0 ? 0.9 : -0.6);
      this.targetBrowLift = 0.24;
      if (clean.length >= 5) this.swayDir *= -1;
    }

    this.startTalkingLoop();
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
      this.targetFrown = 0;
      this.startTalkingLoop();
    } else if (!this.isThinking) {
      this.targetHeadTilt = 0;
      this.targetHeadX = 0;
      this.targetHeadY = 0;
      this.targetBrowLift = 0;
      this.targetMouthOpen = 0;
      this.targetMouthWidth = 1.0;
    }
  }

  startTalkingLoop() {
    if (this.raf || this.reduceMotion) return;
    this.lastTime = performance.now() - 16;
    const step = (now) => {
      if (!this.isTalking && !this.isThinking && !this.isListening && now > this.exprDecayAt && now > this.pokeUntil) {
        // Keep head/torso steady on hover (silhouette spotlight only); eyes track cursor across the Hero section
        this.targetHeadTilt = 0;
        this.targetHeadX = 0;
        this.targetHeadY = 0;

        if (this.gaze) {
          this.targetEyeShiftX = this.gaze.nx * 0.95;
          this.targetEyeShiftY = this.gaze.ny * 0.44;
        } else {
          this.targetEyeShiftX = 0;
          this.targetEyeShiftY = 0;
        }
        this.targetBrowLift = 0;
        this.targetSquint = 0;
        this.targetFrown = 0;
      }

      if (this.visible && now - this.lastTime >= 15) {
        const dt = Math.min(80, now - this.lastTime);
        this.lastTime = now;

        // Advance smooth ~160ms eye blink frame-independently
        if (this.blinkPhase > 0) {
          this.blinkPhase += dt / 160;
          if (this.blinkPhase >= 1) {
            this.blinkPhase = 0;
            this.blink = 0;
          } else {
            this.blink = Math.sin(this.blinkPhase * Math.PI);
          }
        }

        const t = now * 0.001;
        const syllable = 0.22 + 0.78 * Math.pow(Math.abs(Math.sin(t * 4.3)), 1.15);
        const cadence = 0.45 + 0.55 * Math.sin(t * 2.4);
        const envelope = syllable * (0.45 + 0.55 * cadence);

        let mouthGoal = 0;
        let widthGoal = 1.0;
        if (this.isTalking) {
          if (now < this.visemeHoldUntil) {
            mouthGoal = Math.min(1, this.targetMouthOpen * (0.55 + 0.45 * syllable) + this.wordPulse * 0.25);
            widthGoal = this.targetMouthWidth;
          } else {
            mouthGoal = Math.min(1, 0.12 + envelope * 0.76 + this.wordPulse * 0.5);
            widthGoal = 0.94 + 0.12 * Math.sin(t * 3.1);
          }
        }

        // Compose head shake (on annoyed poke), listening micro-nods, or organic talking drift
        let poseTilt = this.targetHeadTilt;
        let poseX = this.targetHeadX;
        let poseY = this.targetHeadY + this.nodImpulse;
        if (now < this.shakeUntil && !this.isTalking) {
          const shakeFrac = (this.shakeUntil - now) / 540;
          const shakeWave = Math.sin((540 - (this.shakeUntil - now)) * 0.042);
          poseX = shakeWave * 3.4 * shakeFrac;
          poseTilt = shakeWave * 0.036 * shakeFrac;
        } else if (this.isListening && !this.isTalking) {
          poseY += Math.sin(t * 2.5) * 0.9;
          poseTilt += Math.sin(t * 1.4) * 0.006;
        } else if (this.isTalking && now > this.exprDecayAt) {
          poseTilt = Math.sin(t * 1.9) * 0.018;
        }

        this.wordPulse *= 0.82;
        this.nodImpulse *= 0.76;
        this.mouthOpen += (mouthGoal - this.mouthOpen) * (this.isTalking ? 0.28 : 0.22);
        this.mouthWidth += (widthGoal - this.mouthWidth) * 0.26;
        this.headTilt += (poseTilt - this.headTilt) * 0.24;
        this.headX += (poseX - this.headX) * 0.26;
        this.headY += (poseY - this.headY) * 0.28;
        this.browLift += (this.targetBrowLift - this.browLift) * 0.24;
        this.eyeShiftX += (this.targetEyeShiftX - this.eyeShiftX) * 0.26;
        this.eyeShiftY += (this.targetEyeShiftY - this.eyeShiftY) * 0.26;
        this.squint += (this.targetSquint - this.squint) * 0.24;
        this.frown += (this.targetFrown - this.frown) * 0.26;

        const settled =
          !this.isTalking &&
          !this.isThinking &&
          !this.isListening &&
          now > this.pokeUntil &&
          now > this.exprDecayAt &&
          this.blinkPhase === 0 &&
          this.mouthOpen <= 0.02 &&
          Math.abs(this.targetSquint - this.squint) <= 0.02 &&
          Math.abs(this.targetFrown - this.frown) <= 0.02 &&
          Math.abs(this.targetEyeShiftX - this.eyeShiftX) <= 0.03 &&
          Math.abs(this.targetEyeShiftY - this.eyeShiftY) <= 0.03 &&
          Math.abs(poseTilt - this.headTilt) <= 0.0012 &&
          Math.abs(poseX - this.headX) <= 0.04 &&
          Math.abs(poseY - this.headY) <= 0.04 &&
          Math.abs(this.targetBrowLift - this.browLift) <= 0.04;

        if (settled) {
          this.mouthOpen = 0;
          this.mouthWidth = 1.0;
          this.wordPulse = 0;
          this.headTilt = poseTilt;
          this.headX = poseX;
          this.headY = poseY;
          this.browLift = this.targetBrowLift;
          this.eyeShiftX = this.targetEyeShiftX;
          this.eyeShiftY = this.targetEyeShiftY;
          this.squint = this.targetSquint;
          this.frown = this.targetFrown;
          this.blink = 0;
          this.raf = null;
          this.draw();
          return;
        }

        this.draw();
      }
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  destroy() {
    clearTimeout(this.blinkTimer);
    clearTimeout(this.wanderTimer);
    clearTimeout(this.pokeCalmTimer);
    this.stopTalkingLoop();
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

    const heroScope = document.getElementById('home') || document;
    const dock = document.getElementById('twin-dock');

    heroScope.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || !this.visible) return;

      const rect = this.canvas.getBoundingClientRect();
      this.canvasRect = rect;
      if (!rect.width || !rect.height) return;

      // Eyes follow cursor across the entire hero section
      const eyeAnchorX = rect.left + rect.width * 0.486;
      const eyeAnchorY = rect.top + rect.height * 0.21;
      const nx = Math.max(-1, Math.min(1, (e.clientX - eyeAnchorX) / Math.max(220, window.innerWidth * 0.42)));
      const ny = Math.max(-1, Math.min(1, (e.clientY - eyeAnchorY) / Math.max(180, window.innerHeight * 0.45)));
      this.gaze = { nx, ny };

      // Spotlight hover highlight applies directly over the ASCII silhouette (excluding the chat dock)
      const overDock = dock ? dock.contains(e.target) : false;
      const overCanvas =
        !overDock &&
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;

      if (overCanvas) {
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        this.pointer = {
          x: (e.clientX - rect.left) * scaleX,
          y: (e.clientY - rect.top) * scaleY
        };
      } else {
        this.pointer = null;
      }

      if (!this.reduceMotion && !this.isTalking && !this.isThinking && !this.isListening && performance.now() > this.pokeUntil) {
        this.startTalkingLoop();
      }
      this.scheduleDraw();
    }, { passive: true });

    this.canvas.addEventListener('click', (e) => {
      this.handlePoke(e.offsetX);
    });

    const clearPointer = () => {
      const hadPointer = this.pointer !== null;
      const hadGaze = this.gaze !== null;
      if (hadPointer || hadGaze) {
        this.pointer = null;
        this.gaze = null;
        this.targetEyeShiftX = 0;
        this.targetEyeShiftY = 0;
        if (this.raf || !this.reduceMotion) this.startTalkingLoop();
        else this.scheduleDraw();
      }
    };

    heroScope.addEventListener('pointerleave', clearPointer, { passive: true });
    if (dock) {
      dock.addEventListener('pointerenter', () => {
        if (this.pointer !== null) {
          this.pointer = null;
          this.scheduleDraw();
        }
      }, { passive: true });
    }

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

/**
 * High-Definition Cyber ASCII Avatar Renderer
 * Renders a pre-cached ASCII base buffer with silhouette-only spotlight
 * highlight, articulated head pose, eye blinks, and reply-driven visemes.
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
    this.squint = 0;
    this.targetSquint = 0;
    this.swayDir = 1;
    this.exprDecayAt = 0;

    // Escalating poke easter-egg state
    this.pokeCount = 0;
    this.lastPokeAt = 0;
    this.pokeUntil = 0;
    this.shakeUntil = 0;
    this.onPoke = options.onPoke || null;

    // Blink state (fires idle blinks and phrase pauses without locking RAF)
    this.blink = 0;
    this.blinkPhase = 0; // 0 = idle, >0 = closing/opening progress 0..1
    this.blinkTimer = null;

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
    this.scheduleNextBlink();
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

  drawFaceBands(ramp, top, rimFloor) {
    const { cols, rows } = this.crop;
    const { tone, isSubject, rimFacing } = this.field;
    const cw = (this.ctx.measureText('MMMMMMMMMM').width / 10) || (this.fs * this.aspect);

    // Subtle brow raise / lower across brow ridge (rows ~17.5..19.5)
    if (Math.abs(this.browLift) > 0.06) {
      const bx0 = Math.floor(cols * 0.37);
      const bx1 = Math.ceil(cols * 0.60);
      const by0 = Math.max(0, Math.floor(rows * 0.175));
      const by1 = Math.min(rows - 1, Math.ceil(rows * 0.197));
      this.ctx.clearRect(bx0 * cw, by0 * this.fs, (bx1 - bx0 + 1) * cw, (by1 - by0 + 1) * this.fs);

      for (let y = by0; y <= by1; y++) {
        const bufs = [];
        for (let x = bx0; x <= bx1; x++) {
          const srcY = y + this.browLift * 0.85;
          const y0 = Math.max(0, Math.min(rows - 1, Math.floor(srcY)));
          const y1 = Math.max(0, Math.min(rows - 1, Math.ceil(srcY)));
          const fy = srcY - y0;
          const p0 = y0 * cols + x;
          const p1 = y1 * cols + x;
          if (!isSubject[p0] && !isSubject[p1]) continue;

          const sampleTone = tone[p0] * (1 - fy) + tone[p1] * fy;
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

    // Eye blink, squint, and horizontal cursor/glance tracking (rows ~19.5..21.8)
    const eyeClose = Math.min(1, Math.max(this.blink, this.squint * 0.58));
    if (eyeClose > 0.05 || Math.abs(this.eyeShiftX) > 0.12) {
      const eyeWindows = [
        [Math.floor(cols * 0.386), Math.ceil(cols * 0.450)],
        [Math.floor(cols * 0.520), Math.ceil(cols * 0.586)]
      ];
      const ey0 = Math.max(0, Math.floor(rows * 0.194));
      const ey1 = Math.min(rows - 1, Math.ceil(rows * 0.217));
      const lidTone = 0.22; // soft eyelid tone rather than stark empty gap

      for (const [ex0, ex1] of eyeWindows) {
        this.ctx.clearRect(ex0 * cw, ey0 * this.fs, (ex1 - ex0 + 1) * cw, (ey1 - ey0 + 1) * this.fs);
        for (let y = ey0; y <= ey1; y++) {
          const isLidLine = y === Math.round((ey0 + ey1) * 0.55);
          const bufs = [];
          for (let x = ex0; x <= ex1; x++) {
            const srcX = Math.max(ex0, Math.min(ex1, x - this.eyeShiftX));
            const x0 = Math.floor(srcX);
            const x1 = Math.min(ex1, Math.ceil(srcX));
            const fx = srcX - x0;
            const p0 = y * cols + x0;
            const p1 = y * cols + x1;
            if (!isSubject[p0] && !isSubject[p1]) continue;

            const baseTone = tone[p0] * (1 - fx) + tone[p1] * fx;
            const tClosed = isLidLine ? lidTone * 0.65 : lidTone;
            const sampleTone = baseTone * (1 - eyeClose) + tClosed * eyeClose;
            const rim = rimFacing[p0] * (1 - fx) + rimFacing[p1] * fx;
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

  draw() {
    if (!this.ready || !this.crop || !this.baseCanvas) return;
    const { cols, rows } = this.crop;
    const hasHeadMotion =
      Math.abs(this.headTilt) > 0.001 ||
      Math.abs(this.headX) > 0.04 ||
      Math.abs(this.headY) > 0.04;
    const hasFacialMotion =
      this.mouthOpen > 0.03 ||
      this.blink > 0.05 ||
      this.squint > 0.05 ||
      Math.abs(this.eyeShiftX) > 0.12 ||
      Math.abs(this.browLift) > 0.06;

    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const dpr = this.dpr || 1;
    const cwPx = this.canvas.width;
    const chPx = this.canvas.height;
    const collarPx = Math.round(rows * 0.422 * this.fs * dpr);
    const pivotX = cwPx * 0.486;

    if (hasHeadMotion) {
      // Keep shoulders and collar firmly grounded while articulating the head above neck line
      const overlap = Math.round(4 * dpr);
      const torsoTop = Math.max(0, collarPx - overlap);
      this.ctx.drawImage(
        this.baseCanvas,
        0, torsoTop, cwPx, chPx - torsoTop,
        0, torsoTop, cwPx, chPx - torsoTop
      );

      this.ctx.save();
      this.ctx.beginPath();
      this.ctx.rect(0, 0, cwPx, Math.min(chPx, collarPx + Math.round(2 * dpr)));
      this.ctx.clip();
      this.ctx.translate(pivotX + this.headX * dpr, collarPx + this.headY * dpr);
      this.ctx.rotate(this.headTilt);
      this.ctx.translate(-pivotX, -collarPx);
      this.ctx.drawImage(
        this.baseCanvas,
        0, 0, cwPx, Math.min(chPx, collarPx + overlap),
        0, 0, cwPx, Math.min(chPx, collarPx + overlap)
      );
    } else {
      this.ctx.drawImage(this.baseCanvas, 0, 0);
    }

    if (hasFacialMotion && this.field) {
      const ramp = RAMPS[this.ramp] || RAMPS.classic;
      const top = ramp.length - 1;
      const rimFloor = Math.max(1, Math.ceil(top * 0.22));

      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (hasHeadMotion) {
        this.ctx.translate(pivotX / dpr + this.headX, collarPx / dpr + this.headY);
        this.ctx.rotate(this.headTilt);
        this.ctx.translate(-pivotX / dpr, -collarPx / dpr);
      }
      this.ctx.font = `600 ${this.fs}px ${this.font}`;
      this.ctx.textBaseline = 'top';
      this.ctx.textRendering = 'optimizeSpeed';

      if (this.blink > 0.05 || this.squint > 0.05 || Math.abs(this.eyeShiftX) > 0.12 || Math.abs(this.browLift) > 0.06) {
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
      }

      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    }

    if (hasHeadMotion) {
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
          !this.pointer &&
          now > this.pokeUntil;
        if (isIdle && Math.random() < 0.28) {
          const dir = Math.random() < 0.5 ? -1 : 1;
          this.targetEyeShiftX = dir * 0.85;
          this.targetHeadTilt = dir * 0.016;
          this.targetHeadX = dir * 0.9;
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
    this.pokeCount = (now - this.lastPokeAt < 3800) ? this.pokeCount + 1 : 1;
    this.lastPokeAt = now;

    const canvasW = this.canvas.clientWidth || 1;
    const dxRaw = (offsetX / canvasW - 0.486) / 0.22;
    const dx = Math.max(-1, Math.min(1, dxRaw || 0.25));
    const pushDir = dx >= 0 ? -1 : 1;

    if (this.pokeCount <= 2) {
      // Tap 1-2: quick startled blink + tiny flinch away
      this.triggerBlink();
      this.targetHeadX = pushDir * 2.2;
      this.targetHeadTilt = pushDir * 0.028;
      this.targetHeadY = -0.8;
      this.targetBrowLift = 0.7;
      this.targetSquint = 0;
      this.targetEyeShiftX = -pushDir * 0.6;
      this.pokeUntil = now + 380;
      this.exprDecayAt = this.pokeUntil;
    } else if (this.pokeCount <= 5) {
      // Tap 3-5: skeptical squint + suspicious head tilt
      this.targetHeadX = pushDir * 2.4;
      this.targetHeadTilt = pushDir * 0.042;
      this.targetHeadY = -1.7;
      this.targetBrowLift = -0.7;
      this.targetSquint = 0.62;
      this.targetEyeShiftX = -pushDir * 0.85;
      this.pokeUntil = now + 820;
      this.exprDecayAt = this.pokeUntil;
    } else {
      // Tap 6+: exasperated shake + deep furrow + annoyed squint
      this.triggerBlink();
      this.shakeUntil = now + 540;
      this.pokeUntil = now + 1150;
      this.exprDecayAt = this.pokeUntil;
      this.targetHeadY = 0.8;
      this.targetBrowLift = -1.0;
      this.targetSquint = 0.78;
      this.targetEyeShiftX = 0;
    }

    this.onPoke?.(this.pokeCount);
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
    this.visemeHoldUntil = now + 185;
    this.wordPulse = 0.28;
    this.exprDecayAt = now + 460;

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
    this.lastTime = performance.now() - 24;
    const step = (now) => {
      if (!this.isTalking && !this.isThinking && !this.isListening && now > this.exprDecayAt && now > this.pokeUntil) {
        if (this.pointer) {
          const px = Math.max(-1, Math.min(1, ((this.pointer.x / Math.max(1, this.canvas.width)) - 0.486) / 0.25));
          const py = Math.max(-1, Math.min(1, ((this.pointer.y / Math.max(1, this.canvas.height)) - 0.25) / 0.25));
          this.targetHeadX = px * 1.6;
          this.targetHeadY = py * 1.0;
          this.targetHeadTilt = px * 0.020;
          this.targetEyeShiftX = px * 0.85;
        } else {
          this.targetHeadTilt = 0;
          this.targetHeadX = 0;
          this.targetHeadY = 0;
          this.targetEyeShiftX = 0;
        }
        this.targetBrowLift = 0;
        this.targetSquint = 0;
      }

      if (this.visible && now - this.lastTime >= 24) {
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
        const syllable = Math.abs(Math.sin(t * 7.8));
        const cadence = 0.50 + 0.50 * Math.sin(t * 3.7);
        const envelope = Math.pow(syllable, 0.85) * (0.45 + 0.55 * cadence);

        let mouthGoal = 0;
        let widthGoal = 1.0;
        if (this.isTalking) {
          if (now < this.visemeHoldUntil) {
            mouthGoal = Math.min(1, this.targetMouthOpen * (0.65 + 0.35 * syllable) + this.wordPulse * 0.4);
            widthGoal = this.targetMouthWidth;
          } else {
            mouthGoal = Math.min(1, 0.15 + envelope * 0.80 + this.wordPulse);
            widthGoal = 0.92 + 0.14 * Math.sin(t * 5.2);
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

        this.wordPulse *= 0.80;
        this.nodImpulse *= 0.72;
        this.mouthOpen += (mouthGoal - this.mouthOpen) * (this.isTalking ? 0.58 : 0.42);
        this.mouthWidth += (widthGoal - this.mouthWidth) * 0.45;
        this.headTilt += (poseTilt - this.headTilt) * 0.24;
        this.headX += (poseX - this.headX) * 0.26;
        this.headY += (poseY - this.headY) * 0.28;
        this.browLift += (this.targetBrowLift - this.browLift) * 0.24;
        this.eyeShiftX += (this.targetEyeShiftX - this.eyeShiftX) * 0.26;
        this.squint += (this.targetSquint - this.squint) * 0.24;

        const settled =
          !this.isTalking &&
          !this.isThinking &&
          !this.isListening &&
          now > this.pokeUntil &&
          now > this.exprDecayAt &&
          this.blinkPhase === 0 &&
          this.mouthOpen <= 0.02 &&
          Math.abs(this.targetSquint - this.squint) <= 0.02 &&
          Math.abs(this.targetEyeShiftX - this.eyeShiftX) <= 0.03 &&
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
          this.squint = this.targetSquint;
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

    this.canvas.addEventListener('pointermove', (e) => {
      const scaleX = this.canvas.width / this.canvas.clientWidth;
      const scaleY = this.canvas.height / this.canvas.clientHeight;
      this.pointer = { x: e.offsetX * scaleX, y: e.offsetY * scaleY };
      if (!this.reduceMotion && !this.isTalking && !this.isThinking && !this.isListening && performance.now() > this.pokeUntil) {
        this.startTalkingLoop();
      } else {
        this.scheduleDraw();
      }
    }, { passive: true });

    this.canvas.addEventListener('click', (e) => {
      this.handlePoke(e.offsetX);
    });

    const clearPointer = () => {
      if (this.pointer !== null) {
        this.pointer = null;
        this.targetEyeShiftX = 0;
        if (this.raf) this.startTalkingLoop();
        else this.scheduleDraw();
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

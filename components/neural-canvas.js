/**
 * GPU-Accelerated 3D Neural Network Scene (Zero-Dependency WebGL)
 * True 3D perspective + lookAt matrix + multi-axis orbital motion + exponential fog
 * running directly on the GPU with pre-allocated typed arrays and sparse edge updates.
 */

const VERT_POINT = `
attribute vec3 aPos;
attribute float aBright;
attribute float aSize;
uniform mat4 uMvp;
uniform float uFocal;
varying float vBright;
varying float vDepth;
void main() {
  vec4 clip = uMvp * vec4(aPos, 1.0);
  vBright = aBright;
  vDepth = max(clip.w, 1.0);
  gl_Position = clip;
  gl_PointSize = clamp((aSize * uFocal) / max(clip.w, 24.0), 1.5, 7.5);
}
`;

const FRAG_POINT = `
precision mediump float;
varying float vBright;
varying float vDepth;
uniform float uFogDensity;
void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);
  float distSq = dot(uv, uv);
  if (distSq > 0.25) discard;
  float disc = 1.0 - smoothstep(0.10, 0.25, distSq);
  float fog = exp(-vDepth * vDepth * uFogDensity);
  float alpha = disc * 0.90 * fog;
  gl_FragColor = vec4(vec3(vBright), alpha);
}
`;

const VERT_LINE = `
attribute vec3 aPos;
uniform mat4 uMvp;
varying float vDepth;
void main() {
  vec4 clip = uMvp * vec4(aPos, 1.0);
  vDepth = max(clip.w, 1.0);
  gl_Position = clip;
}
`;

const FRAG_LINE = `
precision mediump float;
varying float vDepth;
uniform vec4 uColor;
uniform float uFogDensity;
void main() {
  float fog = exp(-vDepth * vDepth * uFogDensity);
  gl_FragColor = vec4(uColor.rgb, uColor.a * fog);
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

function normalize3(x, y, z) {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

/**
 * Builds combined column-major MVP = Perspective * LookAt * RotZ * RotY * RotX matrix.
 */
function computeMvp(aspect, camX, camY, camZ, rx, ry, rz) {
  const fovRad = (72 * Math.PI) / 180;
  const f = 1 / Math.tan(fovRad * 0.5);
  const near = 1;
  const far = 1200;
  const nf = 1 / (near - far);

  // Camera lookAt(0,0,0) from (camX, camY, camZ)
  const [fx, fy, fz] = normalize3(-camX, -camY, -camZ);
  let [ux, uy, uz] = [0, 1, 0];
  // right = forward x up
  let rxv = fy * uz - fz * uy;
  let ryv = fz * ux - fx * uz;
  let rzv = fx * uy - fy * ux;
  [rxv, ryv, rzv] = normalize3(rxv, ryv, rzv);
  // true up = right x forward
  ux = ryv * fz - rzv * fy;
  uy = rzv * fx - rxv * fz;
  uz = rxv * fy - ryv * fx;

  // View matrix rows -> View * Model rotation
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);

  // Model rotation R = Rz * Ry * Rx (column vectors)
  const m00 = cy * cz;
  const m01 = cz * sx * sy - cx * sz;
  const m02 = cx * cz * sy + sx * sz;
  const m10 = cy * sz;
  const m11 = cx * cz + sx * sy * sz;
  const m12 = -cz * sx + cx * sy * sz;
  const m20 = -sy;
  const m21 = cy * sx;
  const m22 = cx * cy;

  const tx = -(rxv * camX + ryv * camY + rzv * camZ);
  const ty = -(ux * camX + uy * camY + uz * camZ);
  const tz = fx * camX + fy * camY + fz * camZ;

  // V * R (row-major upper 3x3 + translation column)
  const vm00 = rxv * m00 + ryv * m10 + rzv * m20;
  const vm01 = rxv * m01 + ryv * m11 + rzv * m21;
  const vm02 = rxv * m02 + ryv * m12 + rzv * m22;

  const vm10 = ux * m00 + uy * m10 + uz * m20;
  const vm11 = ux * m01 + uy * m11 + uz * m21;
  const vm12 = ux * m02 + uy * m12 + uz * m22;

  const vm20 = -fx * m00 - fy * m10 - fz * m20;
  const vm21 = -fx * m01 - fy * m11 - fz * m21;
  const vm22 = -fx * m02 - fy * m12 - fz * m22;

  const p0 = f / Math.max(0.1, aspect);
  const p5 = f;
  const p10 = (far + near) * nf;
  const p14 = 2 * far * near * nf;

  // Column-major Float32Array for WebGL uniformMatrix4fv
  return new Float32Array([
    p0 * vm00, p5 * vm10, p10 * vm20, -vm20,
    p0 * vm01, p5 * vm11, p10 * vm21, -vm21,
    p0 * vm02, p5 * vm12, p10 * vm22, -vm22,
    p0 * tx,   p5 * ty,   p10 * tz + p14, -tz
  ]);
}

export function initNeuralCanvas() {
  const canvas = document.getElementById('neural-canvas');
  if (!canvas) return;

  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
    depth: false
  });
  if (!gl) return;

  const pointProg = createProgram(gl, VERT_POINT, FRAG_POINT);
  const lineProg = createProgram(gl, VERT_LINE, FRAG_LINE);
  if (!pointProg || !lineProg) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = window.innerWidth <= 900;
  const isLowPower = isMobile || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);

  const PARTICLE_COUNT = isLowPower ? 105 : 170;
  const NEURON_RATIO = 0.28;
  const NEURON_RANGE_SQ = 132 * 132;
  const DENDRITE_RANGE_SQ = 62 * 62;

  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const velocities = new Float32Array(PARTICLE_COUNT * 3);
  const brights = new Float32Array(PARTICLE_COUNT);
  const sizes = new Float32Array(PARTICLE_COUNT);
  const neuronIdx = [];
  const satIdx = [];

  const spread = isMobile ? 0.62 : 1.0;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const i3 = i * 3;
    positions[i3] = (Math.random() - 0.5) * 700 * spread;
    positions[i3 + 1] = (Math.random() - 0.5) * 660 * spread;
    positions[i3 + 2] = (Math.random() - 0.5) * 520 * spread;

    const hub = Math.random() < NEURON_RATIO;
    if (hub) neuronIdx.push(i);
    else satIdx.push(i);

    const speed = hub ? 0.18 : 0.32;
    velocities[i3] = (Math.random() - 0.5) * speed;
    velocities[i3 + 1] = (Math.random() - 0.5) * speed;
    velocities[i3 + 2] = (Math.random() - 0.5) * speed;

    brights[i] = hub ? 0.92 + Math.random() * 0.08 : 0.28 + Math.random() * 0.22;
    sizes[i] = (hub ? 3.8 : 1.6) * (isMobile ? 1.45 : 1.0);
  }

  const maxNeuronSegs = (neuronIdx.length * (neuronIdx.length - 1)) / 2;
  const maxDendriteSegs = neuronIdx.length * satIdx.length;
  const neuronSegBuf = new Float32Array(maxNeuronSegs * 6);
  const dendriteSegBuf = new Float32Array(maxDendriteSegs * 6);

  const posBuffer = gl.createBuffer();
  const brightBuffer = gl.createBuffer();
  const sizeBuffer = gl.createBuffer();
  const neuronLineBuffer = gl.createBuffer();
  const dendriteLineBuffer = gl.createBuffer();

  gl.bindBuffer(gl.ARRAY_BUFFER, brightBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, brights, gl.STATIC_DRAW);

  gl.bindBuffer(gl.ARRAY_BUFFER, sizeBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, sizes, gl.STATIC_DRAW);

  const pLoc = {
    aPos: gl.getAttribLocation(pointProg, 'aPos'),
    aBright: gl.getAttribLocation(pointProg, 'aBright'),
    aSize: gl.getAttribLocation(pointProg, 'aSize'),
    uMvp: gl.getUniformLocation(pointProg, 'uMvp'),
    uFocal: gl.getUniformLocation(pointProg, 'uFocal'),
    uFog: gl.getUniformLocation(pointProg, 'uFogDensity')
  };

  const lLoc = {
    aPos: gl.getAttribLocation(lineProg, 'aPos'),
    uMvp: gl.getUniformLocation(lineProg, 'uMvp'),
    uColor: gl.getUniformLocation(lineProg, 'uColor'),
    uFog: gl.getUniformLocation(lineProg, 'uFogDensity')
  };

  let width = window.innerWidth;
  let height = window.innerHeight;
  let focal = (height * 0.5) / Math.tan((72 * Math.PI) / 360);
  let camZ = isMobile ? 130 : 210;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    camZ = width <= 900 ? 130 : 210;
    focal = (height * 0.5) / Math.tan((72 * Math.PI) / 360);
    const dpr = isLowPower ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (prefersReducedMotion) drawScene(false, 1);
  }

  let mouseX = 0;
  let mouseY = 0;
  let camX = 0;
  let camY = 0;
  let rotX = 0.14;
  let rotY = 0;
  let rotZ = 0;
  let userTiltX = 0;
  let userTiltY = 0;
  let gyroEnabled = false;
  let gyroListenerAttached = false;
  let baseGyroX = null;
  let baseGyroY = null;

  function getOrientedAngles(e) {
    const angle = (window.screen && window.screen.orientation && window.screen.orientation.angle) || window.orientation || 0;
    if (angle === 90) return { x: e.beta, y: -e.gamma };
    if (angle === -90 || angle === 270) return { x: -e.beta, y: e.gamma };
    if (angle === 180) return { x: -e.gamma, y: -e.beta };
    return { x: e.gamma, y: e.beta };
  }

  function clampAngleDelta(curr, base) {
    let d = curr - base;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return Math.max(-38, Math.min(38, d));
  }

  function gyroHandler(e) {
    if (e.gamma == null || e.beta == null) return;
    const { x, y } = getOrientedAngles(e);
    if (baseGyroX === null || baseGyroY === null) {
      baseGyroX = x;
      baseGyroY = y;
    }
    gyroEnabled = true;
    const relX = clampAngleDelta(x, baseGyroX);
    const relY = clampAngleDelta(y, baseGyroY);
    mouseX = relX * 7.5;
    mouseY = relY * 7.5;
  }

  function attachGyroListener(btn) {
    if (!gyroListenerAttached) {
      window.addEventListener('deviceorientation', gyroHandler, { passive: true });
      gyroListenerAttached = true;
    }
    if (btn) {
      btn.textContent = gyroEnabled ? '✓ Sensors Recalibrated' : 'Syncing Sensors...';
      setTimeout(() => {
        if (gyroEnabled) {
          btn.textContent = '✓ Motion Synced';
          btn.classList.add('is-synced');
        } else {
          btn.textContent = 'No Motion Hardware';
          btn.classList.remove('is-synced');
        }
      }, 450);
    }
  }

  function enableGyro(triggerOrEvent) {
    const btn = triggerOrEvent instanceof HTMLElement ? triggerOrEvent : null;
    if (btn) {
      baseGyroX = null;
      baseGyroY = null;
    }
    if (typeof DeviceOrientationEvent === 'undefined') {
      if (btn) btn.textContent = 'Sensors Unavailable';
      return;
    }
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission()
        .then((state) => {
          if (state === 'granted') {
            attachGyroListener(btn);
          } else if (btn) {
            btn.textContent = 'Motion Access Blocked';
            btn.classList.remove('is-synced');
          }
        })
        .catch(() => {
          if (btn) btn.textContent = 'Tap Again to Sync';
        });
    } else {
      attachGyroListener(btn);
    }
  }
  window.enableGyro = enableGyro;

  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    document.addEventListener('click', enableGyro, { once: true, passive: true });
  } else {
    enableGyro();
  }
  document.addEventListener('mousemove', (e) => {
    if (gyroEnabled) return;
    mouseX = (e.clientX - width * 0.5) * 0.42;
    mouseY = (e.clientY - height * 0.5) * 0.42;
  }, { passive: true });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 60);
  }, { passive: true });

  let neuronVertCount = 0;
  let dendriteVertCount = 0;
  let topologyTick = 0;

  function rebuildTopology() {
    let nPtr = 0;
    for (let a = 0; a < neuronIdx.length; a++) {
      const i3 = neuronIdx[a] * 3;
      const ax = positions[i3], ay = positions[i3 + 1], az = positions[i3 + 2];
      for (let b = a + 1; b < neuronIdx.length; b++) {
        const j3 = neuronIdx[b] * 3;
        const dx = ax - positions[j3];
        const dy = ay - positions[j3 + 1];
        const dz = az - positions[j3 + 2];
        if (dx * dx + dy * dy + dz * dz < NEURON_RANGE_SQ) {
          neuronSegBuf[nPtr++] = ax; neuronSegBuf[nPtr++] = ay; neuronSegBuf[nPtr++] = az;
          neuronSegBuf[nPtr++] = positions[j3]; neuronSegBuf[nPtr++] = positions[j3 + 1]; neuronSegBuf[nPtr++] = positions[j3 + 2];
        }
      }
    }
    neuronVertCount = nPtr / 3;

    let dPtr = 0;
    for (let a = 0; a < neuronIdx.length; a++) {
      const i3 = neuronIdx[a] * 3;
      const ax = positions[i3], ay = positions[i3 + 1], az = positions[i3 + 2];
      for (let b = 0; b < satIdx.length; b++) {
        const j3 = satIdx[b] * 3;
        const dx = ax - positions[j3];
        const dy = ay - positions[j3 + 1];
        const dz = az - positions[j3 + 2];
        if (dx * dx + dy * dy + dz * dz < DENDRITE_RANGE_SQ) {
          dendriteSegBuf[dPtr++] = ax; dendriteSegBuf[dPtr++] = ay; dendriteSegBuf[dPtr++] = az;
          dendriteSegBuf[dPtr++] = positions[j3]; dendriteSegBuf[dPtr++] = positions[j3 + 1]; dendriteSegBuf[dPtr++] = positions[j3 + 2];
        }
      }
    }
    dendriteVertCount = dPtr / 3;

    gl.bindBuffer(gl.ARRAY_BUFFER, neuronLineBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, neuronSegBuf.subarray(0, nPtr), gl.DYNAMIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, dendriteLineBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, dendriteSegBuf.subarray(0, dPtr), gl.DYNAMIC_DRAW);
  }

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  function drawScene(move, dtScale) {
    if (move) {
      // Smooth 3-axis organic orbital rotation
      rotY += 0.00075 * dtScale;
      rotX += 0.00038 * dtScale;
      rotZ += 0.00018 * dtScale;

      if (gyroEnabled) {
        const gAlpha = 1 - Math.pow(1 - 0.08, dtScale);
        camX += (mouseX * 0.32 - camX) * gAlpha;
        camY += (-mouseY * 0.32 - camY) * gAlpha;
        userTiltX += (mouseY * 0.00095 - userTiltX) * gAlpha;
        userTiltY += (mouseX * 0.00095 - userTiltY) * gAlpha;
      } else {
        const mAlpha = 1 - Math.pow(1 - 0.035, dtScale);
        camX += (mouseX * 0.65 - camX) * mAlpha;
        camY += (-mouseY * 0.65 - camY) * mAlpha;
        userTiltX += (mouseY * 0.00045 - userTiltX) * mAlpha;
        userTiltY += (mouseX * 0.00045 - userTiltY) * mAlpha;
      }

      const maxX = 350 * spread;
      const maxY = 330 * spread;
      const maxZ = 260 * spread;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const i3 = i * 3;
        positions[i3] += velocities[i3] * dtScale;
        positions[i3 + 1] += velocities[i3 + 1] * dtScale;
        positions[i3 + 2] += velocities[i3 + 2] * dtScale;
        if (Math.abs(positions[i3]) > maxX) velocities[i3] *= -1;
        if (Math.abs(positions[i3 + 1]) > maxY) velocities[i3 + 1] *= -1;
        if (Math.abs(positions[i3 + 2]) > maxZ) velocities[i3 + 2] *= -1;
      }
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);

    if (topologyTick % 3 === 0 || !move) {
      rebuildTopology();
    }
    topologyTick++;

    const mvp = computeMvp(
      width / Math.max(1, height),
      camX,
      camY,
      camZ,
      rotX + userTiltX,
      rotY + userTiltY,
      rotZ
    );

    const fogDensity = 0.0000024;
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Draw Dendrites + Neuron Axons
    gl.useProgram(lineProg);
    gl.uniformMatrix4fv(lLoc.uMvp, false, mvp);
    gl.uniform1f(lLoc.uFog, fogDensity);
    gl.enableVertexAttribArray(lLoc.aPos);

    if (dendriteVertCount > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, dendriteLineBuffer);
      gl.vertexAttribPointer(lLoc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.uniform4f(lLoc.uColor, 0.55, 0.55, 0.55, 0.11);
      gl.drawArrays(gl.LINES, 0, dendriteVertCount);
    }

    if (neuronVertCount > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, neuronLineBuffer);
      gl.vertexAttribPointer(lLoc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.uniform4f(lLoc.uColor, 1.0, 1.0, 1.0, 0.24);
      gl.drawArrays(gl.LINES, 0, neuronVertCount);
    }

    // Draw Nodes
    gl.useProgram(pointProg);
    gl.uniformMatrix4fv(pLoc.uMvp, false, mvp);
    gl.uniform1f(pLoc.uFocal, focal);
    gl.uniform1f(pLoc.uFog, fogDensity);

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.enableVertexAttribArray(pLoc.aPos);
    gl.vertexAttribPointer(pLoc.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, brightBuffer);
    gl.enableVertexAttribArray(pLoc.aBright);
    gl.vertexAttribPointer(pLoc.aBright, 1, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, sizeBuffer);
    gl.enableVertexAttribArray(pLoc.aSize);
    gl.vertexAttribPointer(pLoc.aSize, 1, gl.FLOAT, false, 0, 0);

    gl.drawArrays(gl.POINTS, 0, PARTICLE_COUNT);
  }

  resize();
  rebuildTopology();
  drawScene(false, 1);

  // Reveal only after a real frame exists; never show an empty WebGL canvas.
  requestAnimationFrame(() => document.body.classList.add('is-neural-ready'));

  if (prefersReducedMotion) return;

  let last = performance.now();
  let rafId = null;

  function loop(now) {
    if (document.hidden) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(loop);
    const dt = now - last;
    if (dt < 14) return; // keep steady <=60fps even on 120Hz/144Hz displays
    last = now;
    const dtScale = Math.min(dt / 16.6667, 2.5);
    drawScene(true, dtScale);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !rafId) {
      last = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  });

  rafId = requestAnimationFrame(loop);
}

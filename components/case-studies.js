/**
 * Interactive Engineering Case Study Modal & Architecture Visualizers
 * Powers deep-dive architectural breakdowns for NaviCampus, Blackboarder,
 * AgyDock, RustMySpotify, and Antigravity Wrapped.
 */

export const CASE_STUDIES = {
  navicampus: {
    eyebrow: 'CASE STUDY 01 · SPATIAL ROUTING ENGINE',
    title: 'NaviCampus',
    subtitle: 'Climate-Aware & Step-Free Multi-Floor Graph Navigation',
    problem:
      'Standard GPS maps treat sprawling UAE university campuses as flat outdoor roads—routing students through 45°C desert heat across disconnected stairs and unmarked building entrances.',
    metrics: [
      { value: '0 ms', label: 'Server Routing Latency' },
      { value: '3 Modes', label: 'Shortest · Coolest · Step-Free' },
      { value: 'Multi-Floor', label: 'In-Browser Graph Compiler' }
    ],
    highlights: [
      'Custom edge-weight heuristic assigns AC skywalks, shaded concourses, and elevators dynamic cost multipliers per routing profile.',
      'In-browser Vector Topology Compiler converts floor plans into single-read graph bundles for offline-resilient client A* pathfinding.',
      'Strict Step-Free mode prunes staircases and steep ramps cleanly at the adjacency-graph level before traversal.'
    ],
    interactiveType: 'navicampus-graph',
    primaryUrl: 'https://navicampus.app/',
    primaryLabel: 'Launch Platform',
    secondaryUrl: 'https://navicampus.app/app',
    secondaryLabel: 'Open Web App'
  },
  blackboarder: {
    eyebrow: 'CASE STUDY 02 · BILINGUAL LMS & E2EE ARCHITECTURE',
    title: 'Blackboarder',
    subtitle: 'Arabic/English Deadline NLP, UOS 4.0 GPA Engine & AES-256-GCM Sync',
    problem:
      'Instructors post exam dates and room shifts buried inside unstructured bilingual announcements across Blackboard Learn Ultra, leaving students missing deadlines without calendar feeds or grade forecasting.',
    metrics: [
      { value: '724+', label: 'Automated Vitest Specs' },
      { value: '7 Univs', label: 'UAE Grading Presets' },
      { value: 'AES-256', label: 'Zero-Knowledge Sync' }
    ],
    highlights: [
      'Deterministic local NLP engine extracts English and colloquial Arabic relative dates (e.g. "الأحد بعد القادم") before falling back to optional hybrid AI.',
      'WebCrypto AES-256-GCM encrypts schedule state client-side using a 10-character pairing key before touching Cloudflare Workers sync.',
      'Generates signed live .ics WebCal feeds for Apple, Google, and Outlook Calendars alongside an offline companion PWA.'
    ],
    interactiveType: 'blackboarder-nlp',
    primaryUrl: 'https://blackboarder.pages.dev/',
    primaryLabel: 'Visit Official Site',
    secondaryUrl: 'https://github.com/yvs1n/blackboarder-extension',
    secondaryLabel: 'GitHub Repo'
  },
  agydock: {
    eyebrow: 'CASE STUDY 03 · WIN32 SYSTEM HOOKS & OFFLINE SPEECH',
    title: 'AgyDock',
    subtitle: 'Windows Copilot-Key Edge Notch & Local Voice Bridge',
    problem:
      'Dedicated hardware Copilot keys on Windows laptops lock users into heavyweight cloud sidebars instead of instantaneous, private voice commands and developer workflow controls.',
    metrics: [
      { value: 'C# / Win32', label: 'Borderless Edge Notch' },
      { value: 'Local', label: 'whisper.cpp + KittenTTS' },
      { value: 'WH_LL', label: 'Non-Stealing Win32 Hook' }
    ],
    highlights: [
      'Intercepts Win+Shift+F23 and global shortcuts via low-level Win32 keyboard hooks inside a borderless WPF edge notch without stealing active window focus.',
      'Runs speech-to-text offline via whisper.cpp and neural synthesis via KittenTTS, surfacing structured visual cards directly from the notch.',
      'Monitors active developer agent sessions and exposes non-blocking tool approval allow/deny controls over any foreground app.'
    ],
    pipeline: ['Hardware Copilot Key', 'Win32 WH_KEYBOARD_LL', 'whisper.cpp ASR', 'WPF Edge Notch Cards'],
    primaryUrl: 'https://github.com/yvs1n/agydock/releases/latest',
    primaryLabel: 'Latest Release',
    secondaryUrl: 'https://github.com/yvs1n/agydock',
    secondaryLabel: 'GitHub Repo'
  },
  rustmyspotify: {
    eyebrow: 'CASE STUDY 04 · NATIVE RUST DESKTOP CLIENT',
    title: 'RustMySpotify',
    subtitle: 'Zero-Electron Spotify Desktop Experience with WASAPI Mixing',
    problem:
      'Desktop streaming clients built on full Chromium/Electron bundles consume hundreds of megabytes of RAM for static UI chrome while lacking OS-level audio controls.',
    metrics: [
      { value: 'Rust 2024', label: 'Core Native Runtime' },
      { value: 'v0.2.8', label: 'CI Multi-OS Releases' },
      { value: '12-Col', label: 'Fusion Dense Layout' }
    ],
    highlights: [
      'Pairs a lean OS WebView shell with Rust native bindings instead of shipping a bundled browser runtime.',
      'Integrates Windows WASAPI per-application mixer sliders, fail-safe host-level ad shielding, and atomic self-updating GitHub releases.',
      'Consolidates synchronized lyrics, queue, and compact playlists inside a 12-column keyboard-friendly Fusion workspace.'
    ],
    pipeline: ['Rust 2024 Shell', 'Native OS WebView', 'WASAPI Audio Mixer', 'Host Adblock & Lyrics'],
    primaryUrl: 'https://rustmyspotify.yassinr.me/',
    primaryLabel: 'Project Site',
    secondaryUrl: 'https://github.com/yvs1n/rustmyspotify',
    secondaryLabel: 'GitHub Repo'
  },
  agywrapped: {
    eyebrow: 'CASE STUDY 05 · ZERO-TELEMETRY ANALYTICS & E2EE HANDOFF',
    title: 'Antigravity Wrapped',
    subtitle: 'Local-First WebGL2 Story Generator & Self-Destructing QR Transfer',
    problem:
      'Year-in-review coding tools routinely upload sensitive local logs or proprietary repo names to third-party SaaS servers just to render shareable cards.',
    metrics: [
      { value: '0 Bytes', label: 'Source Code Uploaded' },
      { value: 'WebGL2', label: '1080×1920 Card Render' },
      { value: '1-Read', label: 'Durable Object Burn' }
    ],
    highlights: [
      'Runs purely locally via npx CLI or Electron, aggregating only timestamps, tool counts, and token totals with a built-in Hide Names redaction toggle.',
      'Renders 8 high-resolution WebGL2 recap cards and supports single-file offline HTML export.',
      'Transfers cards to phones by encrypting JSON payloads client-side with AES-256-GCM inside the URL hash and burning the Cloudflare Durable Object on first fetch.'
    ],
    pipeline: ['Local CLI Aggregation', 'WebGL2 Canvas Export', 'Client AES-256-GCM', 'Cloudflare 1-Read QR'],
    primaryUrl: 'https://agywrapped.yassinr.me/',
    primaryLabel: 'Launch Site',
    secondaryUrl: 'https://github.com/yvs1n/antigravitywrapped',
    secondaryLabel: 'GitHub Repo'
  },
  agypet: {
    eyebrow: 'CASE STUDY 06 · .NET 8 NATIVEAOT DESKTOP COMPANION',
    title: 'AgyPet',
    subtitle: 'Ultra-Lean Cross-Platform Desktop Overlay Reacting to Live Coding Telemetry',
    problem:
      'Ambient developer companions commonly require bloated Electron runtimes (>120 MB) that eat background RAM and steal pointer focus during active IDE sessions.',
    metrics: [
      { value: '~429 KB', label: 'Self-Contained Binary' },
      { value: '20 States', label: 'Live Agent & IDE Reactions' },
      { value: 'NativeAOT', label: 'Zero .NET Runtime Deps' }
    ],
    highlights: [
      'Compiles with C# / .NET 8 NativeAOT trimming to roughly ~429 KB with sub-millisecond cold startup and minimal resident memory.',
      'Translates live build, debug, compile, and idle coding states into 20 expressive pixel-sprite animations on a click-through transparent window.',
      'Avoids foreground window focus interruption cleanly across multi-monitor developer setups.'
    ],
    pipeline: ['IDE & Agent Signals', '.NET 8 NativeAOT Core', '20-State Machine', 'Click-Through Overlay'],
    primaryUrl: 'https://agypet.pages.dev/',
    primaryLabel: 'Visit Site',
    secondaryUrl: 'https://github.com/yvs1n/agypet',
    secondaryLabel: 'GitHub Repo'
  },
  masrufi: {
    eyebrow: 'CASE STUDY 07 · PERSONAL FINANCE & IOS SHORTCUT PIPELINE',
    title: 'Masrufi',
    subtitle: 'AED Salary Waterfall, Tuition Runway Simulator & Action Button Quick-Logger',
    problem:
      'Generic budgeting apps add manual categorization steps for simple daily spends and miss UAE multi-semester tuition cliffs alongside bi-weekly income waterfalls.',
    metrics: [
      { value: 'React 19', label: 'Modern Client Runtime' },
      { value: '1-Tap', label: 'iPhone Action Button Sync' },
      { value: 'AED Native', label: 'Tuition Runway Modeling' }
    ],
    highlights: [
      'Connects physical iPhone Action Button Apple Shortcuts directly to lightweight webhook ingestion for sub-2-second coffee/transit logging.',
      'Separates recurring salary waterfalls from lumpy university tuition deadlines so discretionary runway stays accurate month-to-month.',
      'Reacts immediately to cashflow scenarios with zero external ad trackers or banking credential scraping.'
    ],
    pipeline: ['iPhone Action Button', 'Shortcut Webhook API', 'Waterfall Allocation', 'React 19 Runway UI'],
    primaryUrl: 'https://masrufi.pages.dev/',
    primaryLabel: 'Open Live App'
  },
  qrtendance: {
    eyebrow: 'CASE STUDY 08 · GEOFENCED CLASSROOM VERIFICATION',
    title: 'QRTendance',
    subtitle: 'Paperless Rotating QR & GPS-Geofenced Cohort Attendance Engine',
    problem:
      'Calling roll or passing paper sheets across large IGCSE and A-Level cohorts wastes teaching minutes and invites remote proxy check-ins from outside the classroom.',
    metrics: [
      { value: 'GPS Lock', label: 'Radius Geofence Guard' },
      { value: 'Pearson TA', label: 'Built for Live Cohorts' },
      { value: 'Instant', label: 'CSV & Cohort Sync' }
    ],
    highlights: [
      'Pairs classroom display QR tokens with browser geolocation distance checks so only physically present students validate attendance.',
      'Eliminates manual spreadsheet tallying across large teaching assistant labs and exam revision workshops.',
      'Streams check-in totals cleanly to instructor dashboards in real time via Firebase.'
    ],
    pipeline: ['Session Room Setup', 'Timed QR Token', 'Client GPS Haversine', 'Realtime Cohort Roster'],
    primaryUrl: 'https://qrtendance-app.web.app/',
    primaryLabel: 'Launch App'
  },
  homeworker: {
    eyebrow: 'CASE STUDY 09 · SOCRATIC AI PEDAGOGY WORKFLOW',
    title: 'Homeworker',
    subtitle: 'Step-by-Step Checkpoint Tutor Enforcing Reasoning Before Answers',
    problem:
      'Standard LLM chat interfaces immediately hand students completed homework solutions, bypassing conceptual understanding and exam readiness.',
    metrics: [
      { value: 'Next.js', label: 'App Router Architecture' },
      { value: 'Checkpoints', label: 'Gated Reasoning Loops' },
      { value: 'Socratic', label: 'Hint-First Prompting' }
    ],
    highlights: [
      'Decomposes assignments into sequential reasoning checkpoints where each step unlocks only after genuine student input.',
      'Adapts hint scaffolding dynamically based on student misconceptions rather than dumping final derivations upfront.',
      'Built from direct teaching assistant experience mentoring 1,000+ IGCSE and A-Level STEM students.'
    ],
    pipeline: ['Problem Ingestion', 'Sub-Goal Decomposition', 'Student Input Gate', 'Adaptive Socratic Hint'],
    primaryUrl: 'https://homeworker-five.vercel.app/',
    primaryLabel: 'Try Homeworker',
    secondaryUrl: 'https://github.com/yvs1n/homeworker',
    secondaryLabel: 'GitHub Repo'
  }
};

function renderInteractiveWidget(study) {
  if (study.interactiveType === 'navicampus-graph') {
    return `
      <div class="cs-interactive-box" data-widget="navicampus">
        <div class="cs-interactive-head">
          <span class="cs-interactive-label">INTERACTIVE GRAPH SIMULATOR · QUAD → ENG-M11</span>
          <div class="cs-mode-pills" role="group" aria-label="Routing mode selector">
            <button type="button" class="cs-mode-btn active" data-route-mode="coolest">Coolest Route</button>
            <button type="button" class="cs-mode-btn" data-route-mode="stepfree">Step-Free</button>
            <button type="button" class="cs-mode-btn" data-route-mode="shortest">Naive Shortest</button>
          </div>
        </div>
        <svg class="cs-graph-svg" viewBox="0 0 560 170" aria-label="NaviCampus interactive routing topology">
          <!-- Baseline edges -->
          <line x1="55" y1="88" x2="210" y2="34" class="cs-edge-base" />
          <line x1="210" y1="34" x2="365" y2="34" class="cs-edge-base" />
          <line x1="365" y1="34" x2="505" y2="88" class="cs-edge-base" />
          <line x1="55" y1="88" x2="280" y2="92" class="cs-edge-base" />
          <line x1="280" y1="92" x2="505" y2="88" class="cs-edge-base" />
          <line x1="55" y1="88" x2="205" y2="142" class="cs-edge-base" />
          <line x1="205" y1="142" x2="375" y2="142" class="cs-edge-base" />
          <line x1="375" y1="142" x2="505" y2="88" class="cs-edge-base" />

          <!-- Highlighted path -->
          <polyline id="cs-navi-path" points="55,88 210,34 365,34 505,88" class="cs-edge-active" fill="none" />

          <!-- Nodes -->
          <circle cx="55" cy="88" r="7" class="cs-node cs-node-endpoint" />
          <text x="55" y="114" text-anchor="middle" class="cs-node-txt">QUAD GATE</text>

          <circle cx="210" cy="34" r="5" class="cs-node" />
          <text x="210" y="20" text-anchor="middle" class="cs-node-txt">AC SKYWALK A</text>

          <circle cx="365" cy="34" r="5" class="cs-node" />
          <text x="365" y="20" text-anchor="middle" class="cs-node-txt">ATRIUM CORRIDOR</text>

          <circle cx="280" cy="92" r="5" class="cs-node" />
          <text x="280" y="79" text-anchor="middle" class="cs-node-txt">SUN PLAZA (45°C · STAIRS)</text>

          <circle cx="205" cy="142" r="5" class="cs-node" />
          <text x="205" y="162" text-anchor="middle" class="cs-node-txt">ELEVATOR B</text>

          <circle cx="375" cy="142" r="5" class="cs-node" />
          <text x="375" y="162" text-anchor="middle" class="cs-node-txt">GROUND CONCOURSE</text>

          <circle cx="505" cy="88" r="7" class="cs-node cs-node-endpoint" />
          <text x="505" y="114" text-anchor="middle" class="cs-node-txt">LAB M11</text>
        </svg>
        <p class="cs-route-readout" id="cs-navi-readout">
          <strong>92% Indoor AC:</strong> Prioritizes Skywalk A + Atrium Corridor. Minimal heat exposure vs +45m walk.
        </p>
      </div>
    `;
  }

  if (study.interactiveType === 'blackboarder-nlp') {
    return `
      <div class="cs-interactive-box" data-widget="blackboarder">
        <div class="cs-interactive-head">
          <span class="cs-interactive-label">LIVE BILINGUAL PARSER TRACE</span>
          <div class="cs-mode-pills" role="group" aria-label="Announcement sample selector">
            <button type="button" class="cs-mode-btn active" data-nlp-sample="ar">Arabic Notice</button>
            <button type="button" class="cs-mode-btn" data-nlp-sample="en">English Syllabus</button>
          </div>
        </div>
        <div class="cs-nlp-grid">
          <div class="cs-nlp-col">
            <span class="cs-nlp-caption">UNSTRUCTURED INPUT</span>
            <p class="cs-nlp-raw" id="cs-nlp-raw">"تم تأجيل كويز الدوائر إلى الأحد بعد القادم الساعة 10 صباحاً في قاعة M11-204"</p>
          </div>
          <div class="cs-nlp-col">
            <span class="cs-nlp-caption">EXTRACTED STRUCTURED OUTPUT</span>
            <pre class="cs-nlp-json" id="cs-nlp-json">{
  "type": "Quiz · Circuits",
  "offset": "Sunday +2w · 10:00",
  "location": "M11-204",
  "sync": "AES-256-GCM + .ics"
}</pre>
          </div>
        </div>
      </div>
    `;
  }

  if (Array.isArray(study.pipeline)) {
    return `
      <div class="cs-interactive-box">
        <span class="cs-interactive-label">SYSTEM ARCHITECTURE PIPELINE</span>
        <div class="cs-pipeline-row">
          ${study.pipeline
            .map((step, idx) => `<div class="cs-pipe-step"><span class="cs-pipe-num">0${idx + 1}</span><span>${step}</span></div>`)
            .join('<span class="cs-pipe-arrow" aria-hidden="true">→</span>')}
        </div>
      </div>
    `;
  }

  return '';
}

export function initCaseStudies() {
  const modal = document.getElementById('case-study-modal');
  const bodyEl = document.getElementById('case-study-body');
  const closeBtn = document.getElementById('close-case-modal');
  if (!modal || !bodyEl) return;

  let lastTrigger = null;

  function wireInteractive(id) {
    if (id === 'navicampus') {
      const modes = {
        coolest: {
          points: '55,88 210,34 365,34 505,88',
          text: '<strong>92% Indoor AC:</strong> Prioritizes Skywalk A + Atrium Corridor. Minimal heat exposure with +45m climate detour.'
        },
        stepfree: {
          points: '55,88 205,142 375,142 505,88',
          text: '<strong>0 Stairs · Accessible:</strong> Routes through Elevator B and Ground Concourse; zero steps or escalators.'
        },
        shortest: {
          points: '55,88 280,92 505,88',
          text: '<strong>Direct Line (Unshaded):</strong> Shortest geometric distance across Sun Plaza (45°C exposure + 24 steps).'
        }
      };
      const path = bodyEl.querySelector('#cs-navi-path');
      const readout = bodyEl.querySelector('#cs-navi-readout');
      bodyEl.querySelectorAll('[data-route-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          bodyEl.querySelectorAll('[data-route-mode]').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          const spec = modes[btn.dataset.routeMode];
          if (spec && path && readout) {
            path.setAttribute('points', spec.points);
            readout.innerHTML = spec.text;
          }
        });
      });
    } else if (id === 'blackboarder') {
      const samples = {
        ar: {
          raw: '"تم تأجيل كويز الدوائر إلى الأحد بعد القادم الساعة 10 صباحاً في قاعة M11-204"',
          json: `{\n  "type": "Quiz · Circuits",\n  "offset": "Sunday +2w · 10:00",\n  "location": "M11-204",\n  "sync": "AES-256-GCM + .ics"\n}`
        },
        en: {
          raw: '"Midterm II weight 25% moved to Thu Nov 19 14:30 in W3-102 — bring calculator."',
          json: `{\n  "type": "Midterm II",\n  "weight": "0.25 (CGPA Engine)",\n  "when": "Thu 19 Nov · 14:30",\n  "room": "W3-102"\n}`
        }
      };
      const rawEl = bodyEl.querySelector('#cs-nlp-raw');
      const jsonEl = bodyEl.querySelector('#cs-nlp-json');
      bodyEl.querySelectorAll('[data-nlp-sample]').forEach((btn) => {
        btn.addEventListener('click', () => {
          bodyEl.querySelectorAll('[data-nlp-sample]').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          const spec = samples[btn.dataset.nlpSample];
          if (spec && rawEl && jsonEl) {
            rawEl.textContent = spec.raw;
            jsonEl.textContent = spec.json;
          }
        });
      });
    }
  }

  function openStudy(id, triggerEl = null) {
    const study = CASE_STUDIES[id];
    if (!study) return;
    lastTrigger = triggerEl || document.activeElement;

    bodyEl.innerHTML = `
      <div class="cs-header">
        <span class="cs-eyebrow">${study.eyebrow}</span>
        <h2 id="case-study-title" class="cs-title">${study.title}</h2>
        <p class="cs-subtitle">${study.subtitle}</p>
      </div>

      <div class="cs-metrics-row">
        ${study.metrics
          .map(
            (m) => `
          <div class="cs-metric-card">
            <div class="cs-metric-val">${m.value}</div>
            <div class="cs-metric-lbl">${m.label}</div>
          </div>`
          )
          .join('')}
      </div>

      <div class="cs-block">
        <h3>Problem &amp; Constraints</h3>
        <p>${study.problem}</p>
      </div>

      ${renderInteractiveWidget(study)}

      <div class="cs-block">
        <h3>Architecture Decisions</h3>
        <ul class="cs-highlights">
          ${study.highlights.map((item) => `<li>${item}</li>`).join('')}
        </ul>
      </div>

      <div class="cs-actions">
        <a href="${study.primaryUrl}" target="_blank" rel="noopener" class="flagship-btn primary">${study.primaryLabel} ↗</a>
        ${
          study.secondaryUrl
            ? `<a href="${study.secondaryUrl}" target="_blank" rel="noopener" class="flagship-btn secondary">${study.secondaryLabel}</a>`
            : ''
        }
      </div>
    `;

    wireInteractive(id);
    modal.classList.add('active');
    closeBtn?.focus({ preventScroll: true });
  }

  function closeStudy() {
    if (!modal.classList.contains('active')) return;
    modal.classList.remove('active');
    if (lastTrigger && typeof lastTrigger.focus === 'function') {
      lastTrigger.focus({ preventScroll: true });
    }
  }

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-case-study]');
    if (!trigger) return;
    e.preventDefault();
    e.stopPropagation();
    openStudy(trigger.dataset.caseStudy, trigger);
  });

  closeBtn?.addEventListener('click', closeStudy);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeStudy();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeStudy();
  });
}

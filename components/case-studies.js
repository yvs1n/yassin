/**
 * Case study modal & architecture visualizers
 * Powers deep-dives for NaviCampus, Courseboarder, AgyDock, RustMySpotify,
 * Antigravity Wrapped, AgyPet, Masrufi, QRTendance, and Homeworker.
 */

export const CASE_STUDIES = {
  navicampus: {
    eyebrow: 'CASE STUDY · CAMPUS ROUTING',
    title: 'NaviCampus',
    subtitle: 'A campus map that routes around heat and stairs',
    problem:
      'Normal map apps treat campus buildings as flat blocks. They don\'t know about indoor walkways, shade, or stairs, so they send students across 45°C concrete and up the nearest staircase.',
    metrics: [
      { value: '0 ms', label: 'server round-trip' },
      { value: '3 modes', label: 'shortest · coolest · step-free' },
      { value: 'In-browser', label: 'floor plans → graph' }
    ],
    highlights: [
      'Each route type uses its own costs: the coolest route favours AC skywalks and shade, step-free avoids stairs and steep ramps, and shortest just counts distance.',
      'Floor plans are converted into a graph in the browser, so multi-floor directions work without a server round-trip.',
      'Step-free mode removes stairs and steep ramps before searching, so it never offers a route you can\'t take.'
    ],
    interactiveType: 'navicampus-graph',
    primaryUrl: 'https://navicampus.app/',
    primaryLabel: 'Visit NaviCampus',
    secondaryUrl: 'https://navicampus.app/app',
    secondaryLabel: 'Open web app'
  },
  courseboarder: {
    eyebrow: 'CASE STUDY · UNIVERSAL LMS COMPANION',
    title: 'Courseboarder',
    subtitle: 'Universal LMS deadlines, bilingual NLP, global GPA engine & encrypted sync (formerly Blackboarder)',
    problem:
      'University portals bury exam dates, room changes, and syllabus weights inside unstructured English and Arabic announcements across Blackboard, Canvas, Moodle, Brightspace, and custom campus sites—leaving students without calendar feeds or grade forecasting.',
    metrics: [
      { value: '1,157', label: 'automated tests' },
      { value: '4 LMS + Custom', label: 'Portal Learner adapters' },
      { value: 'AES-256', label: 'Cloudflare D1 & Firebase vault' }
    ],
    highlights: [
      'Ships built-in adapters for Blackboard Learn/Ultra, Canvas, Moodle, and D2L Brightspace—plus a client-side Portal Learner Wizard that learns any custom portal into declarative {courseId} recipes.',
      'A local parser pulls deadlines and room shifts out of English and Arabic text (like "الأحد بعد القادم") with live Arabic RTL mirrors before any optional AI fallback.',
      'Supports 8 UAE universities alongside US 4.0, Ontario, UK Honours, Europe ECTS, and Australia grading scales, synced via CBD-/BBS- keys to an offline PWA, .ics WebCal feeds, and native desktop/mobile widgets.'
    ],
    interactiveType: 'courseboarder-nlp',
    primaryUrl: 'https://courseboarder.pages.dev/',
    primaryLabel: 'Visit Courseboarder',
    secondaryUrl: 'https://github.com/yvs1n/courseboarder-extension',
    secondaryLabel: 'GitHub'
  },
  agydock: {
    eyebrow: 'CASE STUDY · WINDOWS KEYBOARD HOOK',
    title: 'AgyDock',
    subtitle: 'The Windows Copilot key as a private voice dock',
    problem:
      'The Copilot key on Windows laptops opens a cloud sidebar. I wanted it to open a private voice dock instead.',
    metrics: [
      { value: 'C# / Win32', label: 'edge notch' },
      { value: 'Local', label: 'whisper.cpp + KittenTTS' },
      { value: 'WH_LL', label: 'keyboard hook' }
    ],
    highlights: [
      'The Copilot key and global shortcuts are captured with a low-level Win32 hook, inside a borderless WPF notch that doesn\'t steal focus.',
      'Speech-to-text runs locally with whisper.cpp; replies are spoken with KittenTTS.',
      'It watches active coding-agent sessions and shows allow/deny buttons over any app.'
    ],
    pipeline: ['Copilot key', 'Win32 keyboard hook', 'whisper.cpp speech-to-text', 'WPF notch cards'],
    primaryUrl: 'https://github.com/yvs1n/agydock/releases/latest',
    primaryLabel: 'Latest Release',
    secondaryUrl: 'https://github.com/yvs1n/agydock',
    secondaryLabel: 'GitHub'
  },
  rustmyspotify: {
    eyebrow: 'CASE STUDY · RUST DESKTOP APP',
    title: 'RustMySpotify',
    subtitle: 'A lightweight Spotify desktop client without Electron',
    problem:
      'Electron-based streaming clients ship a full Chromium bundle that uses hundreds of megabytes of RAM for static UI, and they still lack OS-level audio controls.',
    metrics: [
      { value: 'Rust 2024', label: 'native core' },
      { value: 'v0.2.8', label: 'multi-OS releases' },
      { value: '12-col', label: 'dense layout' }
    ],
    highlights: [
      'Uses the system WebView plus Rust bindings instead of bundling Chromium.',
      'Per-app volume sliders through Windows WASAPI, host-level ad blocking, and self-updating GitHub releases.',
      'Lyrics, queue, and playlists sit in a 12-column keyboard-friendly layout.'
    ],
    pipeline: ['Rust core', 'System WebView', 'WASAPI mixer', 'Ad blocking & lyrics'],
    primaryUrl: 'https://rustmyspotify.yassinr.me/',
    primaryLabel: 'Visit site',
    secondaryUrl: 'https://github.com/yvs1n/rustmyspotify',
    secondaryLabel: 'GitHub'
  },
  agywrapped: {
    eyebrow: 'CASE STUDY · LOCAL-ONLY YEAR IN REVIEW',
    title: 'Antigravity Wrapped',
    subtitle: 'A coding year-in-review that never leaves your machine',
    problem:
      'Year-in-review coding tools routinely upload sensitive local logs or proprietary repo names to third-party SaaS servers just to render shareable cards.',
    metrics: [
      { value: '0 bytes', label: 'code uploaded' },
      { value: 'WebGL2', label: '1080×1920 cards' },
      { value: '1-read', label: 'QR transfer' }
    ],
    highlights: [
      'Runs locally through npx or Electron and only reads timestamps, tool counts, and token totals. A Hide Names toggle redacts repo names.',
      'Renders eight WebGL2 recap cards and can export a single offline HTML file.',
      'Sends cards to your phone by encrypting the JSON with AES-256-GCM in the URL hash; the Cloudflare Durable Object deletes it after the first fetch.'
    ],
    pipeline: ['Local CLI aggregation', 'WebGL2 cards', 'AES-256-GCM in URL', 'One-time QR'],
    primaryUrl: 'https://agywrapped.yassinr.me/',
    primaryLabel: 'Visit site',
    secondaryUrl: 'https://github.com/yvs1n/antigravitywrapped',
    secondaryLabel: 'GitHub'
  },
  agypet: {
    eyebrow: 'CASE STUDY · SMALL .NET DESKTOP APP',
    title: 'AgyPet',
    subtitle: 'A tiny desktop pet that reacts to your editor',
    problem:
      'Most desktop pets ship a full Electron runtime, use 100+ MB of RAM, and steal focus while you\'re coding.',
    metrics: [
      { value: '~429 KB', label: 'single binary' },
      { value: '20', label: 'editor & agent states' },
      { value: 'NativeAOT', label: 'no .NET install needed' }
    ],
    highlights: [
      'Built with C# and .NET 8 NativeAOT, it trims down to about 429 KB and starts almost instantly.',
      'Build, debug, compile, and idle states map to 20 pixel-sprite animations on a click-through transparent window.',
      'It never takes focus, including on multi-monitor setups.'
    ],
    pipeline: ['Editor signals', '.NET 8 NativeAOT', '20 states', 'Click-through overlay'],
    primaryUrl: 'https://agypet.pages.dev/',
    primaryLabel: 'Visit site',
    secondaryUrl: 'https://github.com/yvs1n/agypet',
    secondaryLabel: 'GitHub'
  },
  masrufi: {
    eyebrow: 'CASE STUDY · BUDGETING APP',
    title: 'Masrufi',
    subtitle: 'Budgeting for AED salaries, school fees, and tuition deadlines',
    problem:
      'Most budgeting apps make you categorize every small purchase, and they don\'t handle AED salaries, school fees, or tuition deadlines.',
    metrics: [
      { value: 'React 19', label: 'client app' },
      { value: '1-tap', label: 'iPhone Action Button' },
      { value: 'AED', label: 'tuition runway' }
    ],
    highlights: [
      'An iPhone Action Button shortcut posts to a small webhook, so logging a coffee or bus fare takes about two seconds.',
      'Recurring salary and one-off tuition deadlines are tracked separately, so the remaining budget stays realistic.',
      'No ad trackers and no bank credentials — just the numbers you enter.'
    ],
    pipeline: ['iPhone Action Button', 'Shortcut webhook', 'Salary allocation', 'React 19 UI'],
    primaryUrl: 'https://masrufi.pages.dev/',
    primaryLabel: 'Open Masrufi'
  },
  qrtendance: {
    eyebrow: 'CASE STUDY · CLASS ATTENDANCE',
    title: 'QRTendance',
    subtitle: 'QR check-in that proves students are actually in class',
    problem:
      'Calling roll or passing paper sheets across large IGCSE and A-Level cohorts wastes teaching minutes and invites remote proxy check-ins from outside the classroom.',
    metrics: [
      { value: 'GPS', label: 'location check' },
      { value: 'Pearson TA', label: 'built for live cohorts' },
      { value: 'Instant', label: 'CSV & roster sync' }
    ],
    highlights: [
      'The classroom screen shows a rotating QR code; the browser checks the student\'s distance from the room before accepting the check-in.',
      'No paper sheets or spreadsheet tallying for large cohorts and revision sessions.',
      'Check-in counts update live in the instructor dashboard through Firebase.'
    ],
    pipeline: ['Room setup', 'Timed QR code', 'Distance check', 'Live roster'],
    primaryUrl: 'https://qrtendance-app.web.app/',
    primaryLabel: 'Open QRTendance'
  },
  homeworker: {
    eyebrow: 'CASE STUDY · STUDY TUTOR',
    title: 'Homeworker',
    subtitle: 'A tutor that makes you reason before it answers',
    problem:
      'Standard LLM chat interfaces immediately hand students completed homework solutions, bypassing conceptual understanding and exam readiness.',
    metrics: [
      { value: 'Next.js', label: 'app' },
      { value: '1 step', label: 'at a time' },
      { value: 'Hints', label: 'before answers' }
    ],
    highlights: [
      'Each problem is split into steps, and the next step only unlocks after the student writes their reasoning.',
      'Hints adapt to what the student got wrong instead of showing the final answer.',
      'Built from my experience as a teaching assistant for 1,000+ IGCSE and A-Level students.'
    ],
    pipeline: ['Problem', 'Step-by-step', 'Student answers', 'Hints'],
    primaryUrl: 'https://homeworker-five.vercel.app/',
    primaryLabel: 'Try Homeworker',
    secondaryUrl: 'https://github.com/yvs1n/homeworker',
    secondaryLabel: 'GitHub'
  }
};

function renderInteractiveWidget(study) {
  if (study.interactiveType === 'navicampus-graph') {
    return `
      <div class="cs-interactive-box" data-widget="navicampus">
        <div class="cs-interactive-head">
          <span class="cs-interactive-label">TRY THE ROUTE · QUAD → LAB M11</span>
          <div class="cs-mode-pills" role="group" aria-label="Routing mode selector">
            <button type="button" class="cs-mode-btn active" data-route-mode="coolest">Coolest Route</button>
            <button type="button" class="cs-mode-btn" data-route-mode="stepfree">Step-Free</button>
            <button type="button" class="cs-mode-btn" data-route-mode="shortest">Shortest</button>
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
          <strong>92% indoors:</strong> Skywalk A + Atrium Corridor. About 45 m extra to stay in AC.
        </p>
      </div>
    `;
  }

  if (study.interactiveType === 'courseboarder-nlp') {
    return `
      <div class="cs-interactive-box" data-widget="courseboarder">
        <div class="cs-interactive-head">
          <span class="cs-interactive-label">TRY THE PARSER &amp; PORTAL LEARNER</span>
          <div class="cs-mode-pills" role="group" aria-label="Courseboarder sample selector">
            <button type="button" class="cs-mode-btn active" data-nlp-sample="ar">Arabic Notice</button>
            <button type="button" class="cs-mode-btn" data-nlp-sample="en">English Syllabus</button>
            <button type="button" class="cs-mode-btn" data-nlp-sample="portal">Portal Learner</button>
          </div>
        </div>
        <div class="cs-nlp-grid">
          <div class="cs-nlp-col">
            <span class="cs-nlp-caption">WHAT THE PROFESSOR WROTE / PORTAL SOURCE</span>
            <p class="cs-nlp-raw" id="cs-nlp-raw">"تم تأجيل كويز الدوائر إلى الأحد بعد القادم الساعة 10 صباحاً في قاعة M11-204"</p>
          </div>
          <div class="cs-nlp-col">
            <span class="cs-nlp-caption">WHAT COURSEBOARDER SAVES</span>
            <pre class="cs-nlp-json" id="cs-nlp-json">{
  "type": "Quiz · Circuits",
  "offset": "Sunday +2w · 10:00",
  "location": "M11-204",
  "sync": "AES-256-GCM (CBD-) + .ics"
}</pre>
          </div>
        </div>
      </div>
    `;
  }

  if (Array.isArray(study.pipeline)) {
    return `
      <div class="cs-interactive-box">
        <span class="cs-interactive-label">HOW IT FITS TOGETHER</span>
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
          text: '<strong>92% indoors:</strong> Skywalk A + Atrium Corridor. About 45 m extra to stay in AC.'
        },
        stepfree: {
          points: '55,88 205,142 375,142 505,88',
          text: '<strong>No stairs:</strong> Elevator B + Ground Concourse.'
        },
        shortest: {
          points: '55,88 280,92 505,88',
          text: '<strong>Shortest distance,</strong> but crosses Sun Plaza in 45°C and 24 steps.'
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
    } else if (id === 'courseboarder') {
      const samples = {
        ar: {
          raw: '"تم تأجيل كويز الدوائر إلى الأحد بعد القادم الساعة 10 صباحاً في قاعة M11-204"',
          json: `{\n  "type": "Quiz · Circuits",\n  "offset": "Sunday +2w · 10:00",\n  "location": "M11-204",\n  "sync": "AES-256-GCM (CBD-) + .ics"\n}`
        },
        en: {
          raw: '"Midterm II weight 25% moved to Thu Nov 19 14:30 in W3-102 — bring calculator."',
          json: `{\n  "type": "Midterm II",\n  "weight": "0.25 (CGPA Engine)",\n  "when": "Thu 19 Nov · 14:30",\n  "room": "W3-102"\n}`
        },
        portal: {
          raw: 'Custom university portal table / JSON API observed on same origin → mapped once in Portal Learner.',
          json: `{\n  "adapter": "custom-portal-recipe",\n  "endpoint": "/api/courses/{courseId}",\n  "scale": "Global US 4.0 / ECTS / UAE",\n  "sync": "Cloudflare D1 + Firebase vault"\n}`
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
    const resolvedId = id === 'blackboarder' ? 'courseboarder' : id;
    const study = CASE_STUDIES[resolvedId];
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
        <h3>The problem</h3>
        <p>${study.problem}</p>
      </div>

      ${renderInteractiveWidget(study)}

      <div class="cs-block">
        <h3>How it works</h3>
        <ul class="cs-highlights">
          ${study.highlights.map((item) => `<li>${item}</li>`).join('')}
        </ul>
      </div>

      <div class="cs-actions">
        <a href="${study.primaryUrl}" target="_blank" rel="noopener" class="flagship-btn primary">${study.primaryLabel} ↗</a>
        ${
          study.secondaryUrl
            ? `<a href="${study.secondaryUrl}" target="_blank" rel="noopener" class="flagship-btn secondary"><span>${study.secondaryLabel}</span></a>`
            : ''
        }
      </div>
    `;

    wireInteractive(resolvedId);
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

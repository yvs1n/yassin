# yassinr.me — Complete Handoff Document

Everything about this website: what it is, how every piece works, how the pieces link together, the design system, the guardrails, and the do/don't list. Read this before touching anything.

**Live site:** https://yassinr.me — Cloudflare Pages, deployed from GitHub repo `yvs1n/yassin`, production branch `main`. Working branch: `opencode` (merged to `main` via PR).

---

## 1. What this site is

A single-page portfolio for Yassin Mohamed Ragab (@yvs1n) — Computer Engineering student at University of Sharjah, builder of NaviCampus and Blackboarder. It presents 14 projects, experience, education, and contact — with an ASCII-art talking avatar as the hero centerpiece and a built-in AI chat ("the twin") that answers questions about Yassin from an embedded knowledge base.

Zero frameworks. Zero build step. Plain HTML + CSS + vanilla ES modules, GSAP for animation. Deployed as static files + one optional Cloudflare Pages Function.

---

## 2. File map — what each thing is

```
yassin/
├── index.html                  The whole page. All markup, all sections.
│                               Also contains the inline preloader (top of <body>)
│                               and its inline boot script.
├── script.js                   Entry module. Boots hero, then idle-loads secondary UI.
├── _headers                    Cloudflare Pages response headers (security + caching).
│                               ⚠ Contains Permissions-Policy — see §9 (mic lesson).
├── 404.html
├── cv.pdf, llms.txt, robots.txt, sitemap.xml
│
├── styles/
│   ├── base.css                Design tokens (§5), layout, sections, nav, links,
│   │                           buttons, modals, footer. ~70KB. Cache v51.
│   ├── hero.css                Hero flanks, avatar stage, text-stroke, scroll
│   │                           indicator, quick actions, hero entrance states.
│   ├── twin-dock.css           Chat dock: chips, bubbles, input form, send-pop
│   │                           toast, busy state.
│   └── responsive.css          Media queries (mobile nav, chips carousel, etc).
│
├── components/
│   ├── portfolio-core.js       GSAP layer: panel navigation (wheel/keyboard/touch),
│   │                           curtain transition, hover previews, reveal
│   │                           animations, magnetic buttons, contact form
│   │                           (Formspree fetch).
│   ├── hero-layout.js          Positions hero flanks; mobile layout adjustments.
│   ├── ascii-processor.js      Pure functions: converts the portrait image into
│   │                           an ASCII density field (RAMPS, TONE_LEVELS,
│   │                           buildPalette, computeAsciiField).
│   ├── ascii-avatar.js         Canvas renderer: draws the ASCII base buffer at
│   │                           60fps, spotlight hover, (disabled) talking mouth.
│   ├── neural-canvas.js        Background particle/constellation canvas.
│   ├── twin-agent.js           The AI retrieval engine: BM25 scorer, stemming,
│   │                           coreference ("and the stack?"), comparisons,
│   │                           streaming word-by-word bubbles, remote attempt
│   │                           → local fallback. ~16KB. No dependencies.
│   ├── twin-dock.js            Chat UI: chips, bubbles, input, guards, mic,
│   │                           voice reply (speechSynthesis), toasts.
│   └── case-studies.js         Case-study modal builder (template strings) +
│   │                           open/close/focus-trap logic.
│
├── data/
│   └── twin-knowledge.js       THE BRAIN: 19 knowledge documents (id, topic,
│                               tags, phrases, bubbles, followups), QUESTION_POOLS
│                               (initial suggestion chips), GENERAL_FALLBACK,
│                               TWIN_SYSTEM_PROMPT (only used if remote AI is on).
│                               Every fact the bot may state lives here.
│
├── functions/api/
│   ├── twin.js                 Cloudflare Pages Function (POST /api/twin).
│   │                           Workers AI chat pass-through with 5k/day neuron
│   │                           budget, rate limit, injection & leak filters.
│   │                           Falls back to {enabled:false} -> local BM25.
│   └── twin-voice.js           Cloudflare Pages Function (POST /api/twin-voice).
│                               Workers AI Whisper transcription (@cf/openai/whisper)
│                               sharing the other 5k/day neuron budget (desktop
│                               and native-speech fallback).
│
├── img/                        All imagery. favicon.* + apple-touch-icon.png are
│                               rendered FROM the preloader wordmark (see §6).
├── fonts/                      Self-hosted woff2: Plus Jakarta Sans (headings),
│                               Fira Code (mono/data).
└── vendor/                     gsap.min.js, ScrollTrigger.min.js, Observer.min.js.
```

**Load order (index.html):** critical head meta/preloads + preloader `<style>` -> 4 CSS files (`base.css`, `hero.css`, `twin-dock.css`, `responsive.css`) -> `<body>` starting with `#preloader` + inline creep/lift `<script>` -> deferred vendor GSAP -> deferred portfolio-core -> module `script.js`. `script.js` boots the avatar immediately and idle-loads the rest (neural-canvas, twin-dock, case-studies) via `scheduleIdle`.

---

## 3. Page structure & navigation

The site is a **panel-based single page** — not a scrolling document. Four `.panel` sections:

1. `#home` — hero (YASSIN / avatar / RAGAB flanks, meta lines, chat dock, scroll cue)
2. `#projects` — flagship rows (NaviCampus, Blackboarder) + project rows grid
3. `#experience` — experience/education/awards timeline
4. `#about` — about text + contact (Formspree form `xbloobvk`, direct emails)

Navigation: wheel / touch swipe / keyboard arrows / nav dots (desktop left rail) / mobile top nav. `portfolio-core.js` owns a curtain transition between panels (black sweep with section title), then `animatePanelEntrance()` settles content (y-only, staggered).

**Linking to sections:** anchors like `href="#projects"` are intercepted by the panel system (`data-nav-index` on nav links). External links are plain `<a target="_blank" rel="noopener">`.

---

## 4. The preloader (inline in index.html)

- **What:** black cover, "YR" wordmark (Plus Jakarta Sans 800, solid Y + `-webkit-text-stroke` R — mirroring solid YASSIN / outlined RAGAB hero titles), 200px hairline progress bar with `#5b9dff` fill.
- **Why inline:** it must paint before any stylesheet arrives (FCP ~3.8s on production due to TLS+TTFB latency, not payload).
- **Mechanics:** progress creeps to ~86% while assets stream; on `window.load` (or a 4s hard cap — never trap anyone) it hits 100% and lifts.
- **Exit:** keyframes animation `pl-lift` → `translateY(-100%)` (curtain swipe), 0.8s, `!important` on the animation duration.
  - ⚠ WHY KEYFRAMES + !IMPORTANT: base.css has a global `prefers-reduced-motion` kill switch (`transition-duration: 0.01ms !important` on `*`). A plain transition was clamped to 0.01ms → cover vanished instantly. Keyframes with explicit !important duration survive that clamp.
- **Edge marker:** `#preloader::after` — 2px `#5b9dff` line on the cover's bottom edge, because black-on-black sliding is invisible without it.
- **Scroll lock:** `html.is-preloading` (overflow hidden) while covered; removed on lift.
- **Handoff:** hero flanks/meta/quick-bar/scroll-indicator start hidden via `html.is-preloading` selectors in hero.css and settle up with staggered transitions when the class is removed. Reduced-motion users skip the entrance but still get the functional curtain.

---

## 5. Design system

**Philosophy: Apple restraint × Google editorial.** Hairlines instead of boxes, pills only for interactive elements, generous space, one accent.

### Tokens (base.css `:root`)
- Background `#050505` · Text `#f5f5f7` · secondary `rgba(255,255,255,.55)`
- Accent `--accent: #5b9dff` (links hover, progress, focus, active nav)
- Borders/hairlines `rgb(255 255 255 / 0.12–0.14)`
- `--font-heading: 'Plus Jakarta Sans'` (weights 500–800) — ALL display/UI text
- `--font-mono: 'Fira Code'` — DATA ONLY: dates, metric values, index numbers, code
- Radius: pills `999px` for interactive chips/buttons; cards `16px`
- Section headings: number floated RIGHT of the heading line (`.section-heading` flex, `.section-heading-text` span), lead text indented 1.5rem desktop / 0.9rem mobile

### Link language (one system everywhere)
Rest: white text, hairline `rgba(255,255,255,0.14)` underline. Hover: white + `#5b9dff` underline. Straight underline (no pill radius), identical gap (2px padding + `line-height: 1.2`) on `.flagship-btn.secondary`, `.case-study-pill`, footer links, modal links. The modal secondary link uses `align-self: center` inside `.cs-actions` so flex stretch doesn't open a gap under it.

### Rules to keep it looking right
- Never indent/pad sections ad hoc — spacing values are deliberate.
- Stack/spec lists are pure flex-gap — NO separator characters.
- `.text-stroke` (outlined hero letters) needs `padding-right: 0.06em; padding-bottom: 0.08em` or glyph strokes clip.
- Chips must NOT move on hover (no translateY) — background/border/color only.
- Nav active marker: full-length 2px accent line hugging the word on its reading-under side (desktop vertical nav is `writing-mode: vertical-rl` + `rotate(180deg)` — local left = visual right). Mobile nav uses a bottom underline (override at the breakpoint sets `margin-left: 0`).

---

## 6. Favicon & brand marks

All icons are **rendered from the preloader wordmark itself**: real Plus Jakarta Sans 800 embedded as base64 woff2 inside `img/favicon.svg` (solid Y, stroked R, `#5b9dff` dot on `#050505`); PNGs (32/48/180 apple-touch) are screenshots of that render downscaled. To change brand type, change the preloader and regenerate (`qa-v2/favicon-gen.py` + `favicon-svg.py` hold the recipe). Icon hrefs use `?v=N` cache-busting — bump on change.

---

## 7. The AI chat ("twin") — architecture

**Chat is free to run. Local engine is the default and the fallback. The paid path is triple-gated.**

### Local engine (twin-agent.js) — always available
- BM25 index over `data/twin-knowledge.js` (19 docs), with stemming, typo tolerance, phrase boosts (`phrases: []`), coreference follow-ups ("and the stack?"), and two-doc comparisons ("Compare NaviCampus and Blackboarder").
- Answers stream word-by-word into bubbles; typing indicator; skip on click/Esc.
- 100% in-browser. Zero network. Zero cost. This answers everything on its own.

### Remote engines (`functions/api/twin.js` + `functions/api/twin-voice.js`) — live with guardrails
Both endpoints share Cloudflare Workers' free **10,000 neurons/day** allocation cleanly (5,000/day estimated budget for chat via `TWIN_CHAT_DAILY_NEURONS`, 5,000/day for Whisper via `TWIN_VOICE_DAILY_NEURONS`). No payment method on the account + free-tier hard cap means overage billing is impossible.

`/api/twin` gates, in order:
1. No `AI` binding on the Pages project → `{enabled:false, reason:'no-binding'}` (free).
2. Env var `TWIN_AI_ENABLED=false` → `{enabled:false, reason:'disabled-by-flag'}` (instant dashboard kill switch, no redeploy).
3. Daily neuron budget (`5,000/day` default) exhausted → `{enabled:false, reason:'daily-budget'}`.
4. Per-IP rate limit `10 req/60s` → `429`.
5. Prompt-injection regex screen → routes silently to local BM25 (`reason:'filtered'`).
6. `@cf/meta/llama-3.1-8b-instruct-fast` (with `@cf/meta/llama-3.3-70b-instruct-fp8-fast` fallback), `max_tokens: 280` cap.
7. Output leak filter → discards suspicious replies, tries fallback / falls through to local.

Client (`twin-agent.js`) only permanently disables remote calls for the tab on config/budget stops (`no-binding`, `disabled-by-flag`, `daily-budget`), allowing transient `429`/filtered turns to recover seamlessly.

### Client guards (twin-dock.js)
- Input `maxlength=300`; >300 → toast.
- 1.2s cooldown between asks ("One moment — still answering").
- Rolling 5-per-30s window ("Slow down a little").
- All guard messages are **toasts that pop out of the send button** (`.twin-send-pop`), while voice failures surface concisely inside `#twin-input`'s placeholder (`showInputNotice`) so one channel doesn't fight the other. The submit button stays clickable during processing (`is-busy` class, dimmed).
- Empty input → "Type a question first" toast.
- **Self-healing:** `twin-agent.ask()` wraps the whole pipeline in try/catch; on any throw it emits the fallback bubble, fires `onDone`, and resets `isProcessing` in `finally`.

### Easter eggs (data/twin-knowledge.js)
Discoverable, not dumped: `off_hours` hub teases categories; `fuel_and_music` (iced Spanish latte, pop while working), `antigravity_love` (Antigravity editor + Wrapped meta story), `off_screen` (football/sports/gym, Rubik's cube), `dream_and_takes` (Google or Apple; "designs reflect personalities, not companies"; building gloriously useless things). Written in first person. Entry `smalltalk` (greetings) must never be removed — it was once accidentally deleted and greetings broke.

---

## 8. Voice input (mic) — hybrid engine & lessons learned

Voice uses a **hybrid engine** (`twin-dock.js` + `functions/api/twin-voice.js`):
- **Mobile (`Android`, `iOS`, `iPadOS`):** creates a fresh `SpeechRecognition` instance per tap (never reused, avoiding mobile Chromium zombification) with a 12s session watchdog, and automatically falls back to `MediaRecorder` + `/api/twin-voice` on recoverable errors (`network`/`unknown`).
- **Desktop (`Windows`/`macOS`/`Linux`) & native fallback:** captures microphone audio via `MediaRecorder` (up to 30s / 1.5MB server cap, `X-Audio-Seconds` tracking) and sends raw bytes (`application/octet-stream`, chunked-safe — checked against `audio.byteLength` on the server even when `Content-Length` is omitted) to `POST /api/twin-voice` -> `@cf/openai/whisper` using `audio: Array.from(new Uint8Array(audio))`.
- **State locking & cancellation:** `isRequestingMic` prevents double-tap `getUserMedia` races during permission prompts; `isTranscribing` blocks duplicate concurrent Whisper uploads; collapsing the dock, pressing `Escape`, or clearing chat invokes `cancelVoiceSession()` so tracks are released without firing a surprise late query.

Critical invariants from earlier war stories (do not regress):
1. **`_headers` MUST keep `Permissions-Policy: camera=(), microphone=(self), geolocation=()`.** A blanket `microphone=()` silently kills capture even when Chrome shows its prompt.
2. **Never hold an active `getUserMedia` probe stream alongside `SpeechRecognition`.** Stop any stream before invoking recognition.
3. **Never reuse `SpeechRecognition` instances across sessions.**
4. **Always recover placeholders & locks in every exit path.**

Voice reply (TTS) exists: `speakBubbles` uses `speechSynthesis` when triggered via voice, firing `avatar.pulseTalkingWord()` on `utter.onboundary`.

---

## 9. ASCII avatar (components/ascii-avatar.js + ascii-processor.js)

- Source: `img/yassin-ascii-source.webp` (`420x510` -> `140x102` character grid). `computeAsciiField()` builds the density/normal field; `renderBaseFrame()` pre-renders the full glyph buffer onto `baseCanvas`; `draw()` blits it + applies lower-lip articulation + cursor spotlight (`source-atop` radial gradient).
- Fade-in: `.hero-avatar-stage.is-ready` → canvas opacity 1.
- **Talking mouth (crisp grid resampling):** Rather than stamping foreign characters (`~ o ~`) or stretching blurry bitmap slices, `draw()` locates the exact lip crease (`cx = 0.486 * cols`, `halfW = 0.045 * cols`, `seam = 0.301 * rows` -> `30.7`, strictly above row `31` seam and staying inside the cheeks), measures real glyph advance (`measureText('MMMMMMMMMM').width / 10`), opens a `cos`-tapered `#050505` oral cavity between upper lip (`row 30`) and lower lip (`row 32`), and resamples crisp monochrome ASCII characters downward to `chinBottom` (`0.375 * rows`). Driven by an open-close syllable envelope + `pulseTalkingWord()` (`utter.onboundary`) so lips close between words, and disabled under `prefers-reduced-motion`.
- DPR note: `baseCanvas` and `canvas` share identical device-pixel dimensions, so direct slice blitting uses `canvas.width / cols` and `canvas.height / rows` without mixed CSS/DPR coordinates.

---

## 10. Headers & caching (_headers)

- Security: nosniff, SAMEORIGIN, strict referrer, `Permissions-Policy: camera=(), microphone=(self), geolocation=()`.
- HTML: revalidate immediately. Fonts: immutable 1y. CSS: immutable 1y (`?v=` busting). JS/data: 1d + SWR 1w. Images: 30d + SWR.
- ⚠ ANY change to `_headers` requires a redeploy to take effect; browsers/pages functions may cache old headers briefly.
- ⚠ NEVER add `microphone=()` back. Never set `X-Frame-Options: DENY` (breaks embeds) — keep SAMEORIGIN.

---

## 11. Things to DO

- Bump `?v=` on every changed CSS/JS asset (this bit us repeatedly — stale cache made "fixed" things look broken).
- Keep the knowledge base as the single source of facts; add docs with good `tags` + `phrases`, first-person bubbles, 2–4 per doc.
- Keep guard toasts popping from the send button; keep the busy-but-clickable button pattern.
- Test chat guards by rapid-firing (cooldown → rate limit → toasts).
- After mobile changes, test on a real phone (mobile Chrome has unique quirks — see §8).
- Keep the preloader's 4s cap; never let any cover be able to trap a visitor.
- Keep `prefers-reduced-motion` accommodations for decorative motion.

## 12. Things to NOT DO

- ❌ Don't touch `Permissions-Policy` microphone without testing voice input after.
- ❌ Don't reuse SpeechRecognition instances.
- ❌ Don't disable the submit button during processing (kills toasts).
- ❌ Don't remove `smalltalk` from the knowledge base.
- ❌ Don't animate chips/section headings with transforms on hover.
- ❌ Don't rely on transitions inside reduced-motion-clamped pages — use keyframes with !important where motion is functional.
- ❌ Don't draw text-stroke glyphs without padding for the stroke overshoot.
- ❌ Don't ever add paid API calls without a kill switch env var + hard cap + rate limit (see §7 philosophy).
- ❌ Don't merge to `main` directly; PR `opencode` → `main`.
- ❌ Don't trust "it works locally" for mic/permissions — headers only exist in deploys.

---

## 13. Known-open items

- Talking mouth animation: lower-lip deformation engine is live; tune drop depth (`1.85` rows) or lip width if portrait crops change.
- Native mobile `SpeechRecognition` still requires HTTPS (`http://localhost` triggers browser fallback -> Whisper recorder path).
- Keep verifying Workers AI `429` -> local BM25 recovery after heavy bursts.

---

## 14. QA scripts (repo-external: `../qa-v2/`)

Playwright Python suite used throughout development (expects a local server on the stated port): `final-sweep.py` (regression), `pop-test.py` (guard toasts), `easter-test2.py` (easter eggs), `swipe-rm.py` (preloader under reduced motion), `perf-prod.py` (production timings), `mouth-zoom.py`/`mouth-v2.py` (avatar). They are dev tooling, not deployed.

---

*Last updated: full audit, dictation race/cancellation fixes, preloader DOM & CSS hygiene, and articulated talking mouth.*

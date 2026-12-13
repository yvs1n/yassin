# Yassin Ragab — Computer Engineering Student · Full-Stack & Applied AI (`yassinr.me`)

<div align="center">
  <img src="./img/favicon.svg" width="64" alt="YR Monogram" />
  <p align="center"><i>A fast portfolio for my work: campus tools, desktop apps, and a small AI that answers questions about my CV.</i></p>
</div>

---

## Core Architecture

- **Zero-Build ES Modules & Self-Hosted Motion:** Native HTML5, modular CSS (`base.css`, `hero.css`, `twin-dock.css`, `responsive.css`), self-hosted GSAP (`vendor/`), and ES6+ modules with zero external runtime CDNs.
- **GPU WebGL 3D Neural Scene (`components/neural-canvas.js`):** Zero-dependency WebGL renderer with perspective + `lookAt` MVP matrix, 3-axis orbital rotation, exponential depth fog, pointer parallax, and orientation-aware motion sensor calibration (`enableGyro`).
- **60 FPS ASCII Hologram (`components/ascii-avatar.js`):** Real-time Canvas 2D ASCII renderer (`ascii-processor.js`) with `source-atop` spotlight hover, rim-light shading, `IntersectionObserver` pause, and speech-synced shimmer during AI replies.
- **Hybrid BM25 + Workers AI Assistant (`components/twin-agent.js`, `functions/api/twin.js`, `functions/api/twin-voice.js`):** Slim expandable monochrome dock backed by client-side BM25 ranking with synonym expansion, phonetic/fuzzy matching, coreference resolution, multi-topic comparison across 19 structured documents (`data/twin-knowledge.js`), hybrid Web Speech API + Whisper (`@cf/openai/whisper`) voice input, and `/api/twin` Cloudflare Workers AI escalation (`llama-3.1-8b-instruct-fast`).
- **Synchronized Curtain Navigation (`components/portfolio-core.js`):** 4-panel GSAP `Observer` system with SVG stroke-draw transition curtains (`Plus Jakarta Sans` typography shared between side rail and curtains), clean URL routing without `#` hash clutter, per-panel scroll memory, swipe support, and keyboard navigation.
- **Interactive Case Studies (`components/case-studies.js`):** Full modal breakdowns for the main projects (**NaviCampus**, **Blackboarder**) and smaller builds (**AgyDock**, **RustMySpotify**, **Antigravity Wrapped**, **AgyPet**, **Masrufi**, **QRTendance**, **Homeworker**).
- **Perceptual Design System:** Pure obsidian canvas (`#050505`) paired with Ice Cobalt (`oklch(0.72 0.13 240)`), concentric radii, alpha hairlines, direction-aware project/timeline wipes, and safe-area responsive mobile layouts.
- **Edge & GEO Readiness:** Cloudflare Pages `_headers` caching and security policies, custom `404.html`, `robots.txt`, `sitemap.xml`, `llms.txt`, and structured JSON-LD `@graph`.

---

## Repository Structure

```text
├── index.html                   # Main Portfolio Document & JSON-LD @graph
├── 404.html                     # Branded Custom 404 Page
├── _headers                     # Cloudflare Pages Cache, Security & Crawl Headers
├── llms.txt                     # Machine-Readable Dossier for AI Crawlers
├── robots.txt                   # Crawler Directives
├── sitemap.xml                  # Canonical Sitemap
├── script.js                    # ES Module Entrypoint
├── data/
│   └── twin-knowledge.js        # Structured CV & Project Corpus (14 Docs)
├── functions/
│   └── api/
│       ├── twin.js              # Cloudflare Pages Function (Workers AI /api/twin)
│       └── twin-voice.js        # Cloudflare Pages Function (Whisper /api/twin-voice)
├── fonts/                       # Self-hosted Latin WOFF2 Fonts & OFL Licenses
├── components/
│   ├── portfolio-core.js        # Panel Curtains, Scroll Memory, Cursor & Contact Modal
│   ├── neural-canvas.js         # GPU WebGL 3D Neural Network & Motion Sensor Sync
│   ├── ascii-processor.js       # Image-to-ASCII & Surface Normal Illumination
│   ├── ascii-avatar.js          # Canvas 2D ASCII Hologram Renderer
│   ├── twin-agent.js            # BM25 Search, Fuzzy Match & Streaming Cadence Engine
│   ├── twin-dock.js             # Collapsible ask-my-AI pill UI
│   ├── hero-layout.js           # Spotlight Glow & Mobile Hero Centering
│   └── case-studies.js          # Interactive Case-Study Deep-Dive Modals
├── styles/
│   ├── base.css                 # Theme Tokens, Side Nav, Cards, Curtains & Footer
│   ├── hero.css                 # Hero Grid, Flank Typography & ASCII Canvas Stage
│   ├── twin-dock.css            # AI chat pill & stream styling
│   └── responsive.css           # Tablet & Mobile Breakpoints (<1140px)
├── img/                         # WebP Project Previews, Portraits, OG & YR Favicons
├── vendor/                      # Self-Hosted GSAP 3.12.5 (`gsap`, `Observer`, `ScrollTrigger`)
└── old/                         # Archived Previous Portfolio Version (/old)
```

---

<div align="center">
  <p>Live Deployment: <a href="https://yassinr.me/">yassinr.me</a> · Sharjah, UAE</p>
</div>

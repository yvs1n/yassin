/**
 * Yassin Ragab — Digital Twin Knowledge Base & Grounded Context
 * Structured semantic documents used by the client-side BM25/fuzzy engine
 * and as retrieved context for the optional Cloudflare Workers AI endpoint.
 */

export const DOSSIER = {
  name: "Yassin Mohamed Ragab",
  title: "Computer Engineering Student & AI Systems Builder",
  university: "University of Sharjah (UOS), College of Computing & Informatics (2026–2030)",
  highSchool: "GEMS Westminster School Ras Al Khaimah (Head Boy & Deputy Head Boy)",
  academics: "A* A-Level Mathematics · 4 A*s & 4 As IGCSE · IELTS 7.5",
  email: "yassinraggab@gmail.com",
  workEmail: "yassin@navicampus.app",
  github: "https://github.com/yvs1n",
  linkedin: "https://linkedin.com/in/yassinr",
  stats: {
    reach: "500,000+ views",
    tests: "724+ Vitest tests",
    mentored: "1,000+ students in Edexcel Physics & Statistics"
  }
};

export const QUESTION_POOLS = [
  [
    "What is your flagship project?",
    "Compare NaviCampus and Blackboarder",
    "What programming languages do you know?",
    "How do I hire or contact you?"
  ],
  [
    "How does NaviCampus Coolest Route work?",
    "Tell me about your desktop & Rust apps",
    "What is your teaching & leadership experience?",
    "Which live projects can I test right now?"
  ],
  [
    "What are your grades and honors?",
    "How does Blackboarder handle Arabic NLP?",
    "Tell me about your engineering philosophy",
    "What roles are you open to?"
  ]
];

export const KNOWLEDGE_BASE = [
  {
    id: "navicampus",
    topic: "NaviCampus · Spatial Engine",
    tags: [
      "navicampus", "campus", "navigation", "coolest route", "routing", "map",
      "desert heat", "heat", "step-free", "accessible", "accessibility",
      "leaflet", "spatial", "topology", "graph", "pathfinding", "air conditioned",
      "skywalk", "sharjah", "uos", "multi-floor", "vector"
    ],
    bubbles: [
      "<strong>NaviCampus</strong> is my flagship climate-aware spatial mapping and campus navigation platform.",
      "I built its <strong>Coolest Route</strong> engine specifically for extreme UAE desert heat—routing paths through air-conditioned skywalks and shaded concourses instead of naive shortest distance.",
      "It pairs that with a strict <strong>Step-Free</strong> accessibility mode and an in-browser vector topology compiler that computes multi-floor routing with zero server latency.",
      "You can test it live at <a href='https://navicampus.app/' target='_blank' rel='noopener' class='tw-link'>navicampus.app</a> (<a href='https://navicampus.app/app' target='_blank' rel='noopener' class='tw-link'>open app</a>) or jump to the <a href='#projects' class='tw-link' data-nav-index='1'>Projects section</a>."
    ],
    followups: ["Compare NaviCampus and Blackboarder", "What tech stack powers NaviCampus?", "How does Blackboarder handle Arabic NLP?"]
  },
  {
    id: "blackboarder",
    topic: "Blackboarder · NLP & Crypto",
    tags: [
      "blackboarder", "blackboard", "extension", "chrome", "mv3", "manifest",
      "lms", "arabic", "bilingual", "nlp", "gpa", "gradebook", "vitest",
      "tests", "testing", "aes", "encryption", "crypto", "sync", "deadlines",
      "7 universities", "pwa"
    ],
    bubbles: [
      "<strong>Blackboarder</strong> is my bilingual Arabic/English academic sidekick for Blackboard Learn Ultra used across 7 UAE universities.",
      "It runs a custom local NLP parser that extracts buried exam deadlines and room changes from messy English and Arabic announcements (even phrases like <em>الأحد بعد القادم</em>).",
      "It also computes weighted cumulative GPA projections on the UOS 4.0 scale, syncs end-to-end encrypted (AES-256-GCM) across devices with a private 10-character key, and is verified by <strong>724+ automated Vitest tests</strong>.",
      "Available on the <a href='https://chromewebstore.google.com/detail/kciflchaejgedgjookkmnkgjhbhhabjb' target='_blank' rel='noopener' class='tw-link'>Chrome Web Store</a>, <a href='https://blackboarder.pages.dev/' target='_blank' rel='noopener' class='tw-link'>blackboarder.pages.dev</a>, and <a href='https://github.com/yvs1n/blackboarder-extension' target='_blank' rel='noopener' class='tw-link'>GitHub</a>."
    ],
    followups: ["Compare NaviCampus and Blackboarder", "Tell me about your AI & NLP work", "What is your testing philosophy?"]
  },
  {
    id: "flagship",
    topic: "Flagship Systems",
    tags: ["flagship", "proudest", "highlight"],
    phrases: ["favorite project", "proudest project", "best project", "flagship project", "top project"],
    bubbles: [
      "My two flagship production systems are <strong>NaviCampus</strong> and <strong>Blackboarder</strong>—both built to remove real campus friction rather than serve as toy demos.",
      "<strong>NaviCampus</strong> tackles spatial graph compilation and climate-aware indoor/outdoor routing under 45°C heat.",
      "<strong>Blackboarder</strong> combines bilingual Arabic/English NLP, zero-knowledge AES-256-GCM sync, a UOS GPA engine, and 724+ Vitest tests across Chrome MV3 and a companion PWA."
    ],
    followups: ["How does NaviCampus Coolest Route work?", "How does Blackboarder handle Arabic NLP?", "Tell me about your desktop & Rust apps"]
  },
  {
    id: "desktop_rust_ecosystem",
    topic: "AgyDock & Rust/2026 Builds",
    tags: [
      "agydock", "rust", "rustmyspotify", "spotify", "desktop", "app", "tauri",
      "agywrapped", "wrapped", "agypet", "masrufi", "qrtendance", "homeworker",
      "recent", "latest", "2026", "new projects", "new"
    ],
    bubbles: [
      "Beyond my university platforms, I ship developer utilities and web tools across several stacks—including <strong>RustMySpotify</strong> (<a href='https://rustmyspotify.yassinr.me/' target='_blank' rel='noopener' class='tw-link'>rustmyspotify.yassinr.me</a>, built with Rust) and <strong>AgyDock</strong> (<a href='https://github.com/yvs1n/agydock' target='_blank' rel='noopener' class='tw-link'>GitHub</a>, Win32 &amp; offline speech).",
      "Other live tools in the ecosystem include <strong>Antigravity Wrapped</strong> (<a href='https://agywrapped.yassinr.me/' target='_blank' rel='noopener' class='tw-link'>agywrapped.yassinr.me</a>), <strong>AgyPet</strong> (<a href='https://agypet.pages.dev/' target='_blank' rel='noopener' class='tw-link'>agypet.pages.dev</a>), <strong>Masrufi</strong> (<a href='https://masrufi.pages.dev/' target='_blank' rel='noopener' class='tw-link'>masrufi.pages.dev</a>), <strong>QRTendance</strong> (<a href='https://qrtendance-app.web.app/' target='_blank' rel='noopener' class='tw-link'>qrtendance-app.web.app</a>), and <strong>Homeworker</strong> (<a href='https://homeworker-five.vercel.app/' target='_blank' rel='noopener' class='tw-link'>homeworker-five.vercel.app</a>)."
    ],
    followups: ["What programming languages do you know?", "Which live projects can I test right now?", "How do I hire or contact you?"]
  },
  {
    id: "tech_stack",
    topic: "Core Engineering Stack",
    tags: [
      "stack", "skills", "languages", "programming", "tech", "technologies",
      "frameworks", "typescript", "javascript", "python", "rust", "chrome",
      "websockets", "rest", "api", "cloudflare", "workers", "firebase",
      "firestore", "leaflet", "canvas", "gsap", "vite", "vitest", "pwa"
    ],
    bubbles: [
      "<strong>Languages & Core Web:</strong> TypeScript, JavaScript (ES6+), Python, Rust (tooling via RustMySpotify), Chrome Extensions (Manifest V3), WebSockets, and REST APIs.",
      "<strong>AI, Spatial & Cloud:</strong> Local/Hybrid NLP pipelines, Gemini API, Cloudflare Pages & Workers, Firebase (Firestore, Storage, RTDB), Leaflet, Canvas 2D, and WebCrypto (AES-256-GCM).",
      "<strong>Testing & Craft:</strong> Vitest (724+ tests on Blackboarder), Vite, GSAP, Service Workers / PWAs, Premiere Pro, and Photoshop."
    ],
    followups: ["How do you approach AI engineering?", "What is your testing discipline?", "Tell me about NaviCampus"]
  },
  {
    id: "ai_nlp",
    topic: "AI, NLP & Hybrid Inference",
    tags: [
      "ai", "artificial intelligence", "nlp", "natural language", "ml",
      "machine learning", "llm", "gemini", "workers ai", "genai",
      "generative", "photo restoration", "bilingual", "second brain", "inference",
      "rag", "bm25"
    ],
    bubbles: [
      "I focus on <strong>practical, hybrid AI</strong>—putting deterministic local parsers and fast client inference first, then reaching for cloud LLMs where they add real leverage.",
      "In <strong>Blackboarder</strong>, I engineered a zero-dependency bilingual Arabic/English NLP extractor for campus announcements so deadline detection works instantaneously in-browser.",
      "In institution strategy, I ran Generative AI photo restoration workflows for 100+ graduating seniors, and I integrate Gemini API and retrieval pipelines (like this Digital Twin) with strict factual grounding."
    ],
    followups: ["How does this Digital Twin work?", "Tell me about Blackboarder", "What roles are you open to?"]
  },
  {
    id: "education_honors",
    topic: "UOS, Grades & Recognition",
    tags: [
      "education", "university", "uos", "sharjah", "college", "degree",
      "computer engineering", "freshman", "grades", "igcse", "a-level",
      "math", "mathematics", "physics", "chemistry", "ict", "ielts",
      "honors", "awards", "spea", "arabic forum", "emirates literature", "gems"
    ],
    bubbles: [
      "I'm studying <strong>B.Sc. Computer Engineering</strong> at the <strong>University of Sharjah</strong> (College of Computing &amp; Informatics, 2026–2030).",
      "At GEMS Westminster School RAK (2019–2026), I earned an <strong>A* in A-Level Mathematics</strong>, <strong>4 A*s &amp; 4 As at IGCSE</strong> (Mathematics, Physics, Chemistry, ICT), and <strong>IELTS Academic 7.5</strong>.",
      "Recognition highlights include delivering a live Arabic stage address at the First International Forum for Arabic Students (Sharjah, 2025) attended by H.H. Sheikh Dr. Sultan bin Muhammad Al Qasimi, presenting SSFIM to GEMS SVP Ranju Anand, a GEMS Awards nomination, and an Emirates Literature Foundation Honorable Mention."
    ],
    followups: ["What is your teaching & leadership experience?", "Tell me about SSFIM and Elementa", "How do I hire or contact you?"]
  },
  {
    id: "experience_teaching_leadership",
    topic: "Teaching & Leadership",
    tags: [
      "experience", "teaching", "ta", "assistant", "edexcel", "pearson",
      "mentor", "students", "physics", "statistics", "head boy", "deputy",
      "prefect", "captain", "digital strategy", "social media", "views",
      "leadership", "career", "work history"
    ],
    bubbles: [
      "<strong>Academic Teaching Assistant (Sep 2025 – Nov 2026):</strong> Promoted across IGCSE Physics, AS-Level Physics, and A-Level Statistics 1 with Pearson Edexcel—mentoring <strong>1,000+ students</strong> and moderating live problem-solving Q&amp;As.",
      "<strong>Student &amp; Digital Leadership at GEMS RAK:</strong> Served as elected Head Boy (Dec 2025 – Jan 2026) and Deputy Head Boy (2025–2026), after Senior Prefect and Ruby House Captain.",
      "As Head of Digital Strategy (2022 – Jul 2026), I scaled institutional reach to <strong>500,000+ views</strong>, 20k+ profile visits, and automated workflows."
    ],
    followups: ["What are your grades and honors?", "Tell me about your flagship project", "How do I contact you?"]
  },
  {
    id: "web_platforms",
    topic: "Elementa, BC101, TranZ, Spy Game & SSFIM",
    tags: [
      "elementa", "tranz", "codex", "competition", "finalist", "fundfair",
      "ssfim", "bc101", "british council", "spy", "spy game", "multiplayer",
      "side project", "2023", "2024", "space", "settlement", "sustainability"
    ],
    bubbles: [
      "Earlier shipped web systems include <strong>Elementa</strong> (<a href='https://elementaa.vercel.app/' target='_blank' rel='noopener' class='tw-link'>live</a> · science education platform), <strong>BC101</strong> (<a href='https://bc101.pages.dev/' target='_blank' rel='noopener' class='tw-link'>live</a> · web platform for British Council), and <strong>Spy Game</strong> (<a href='https://spy-game-0pla.onrender.com/' target='_blank' rel='noopener' class='tw-link'>live</a> · multiplayer social deduction).",
      "<strong>TranZ</strong> (<a href='https://tranz.pages.dev/' target='_blank' rel='noopener' class='tw-link'>live</a>) earned finalist honors at CodeX UAE, while <strong>SSFIM</strong> (<a href='https://ssfim.pages.dev/' target='_blank' rel='noopener' class='tw-link'>live</a>) and <strong>FundFair</strong> (<a href='https://fundfair.pages.dev/' target='_blank' rel='noopener' class='tw-link'>live</a>) showcase space-settlement and financial modeling systems."
    ],
    followups: ["Tell me about NaviCampus", "Which live projects can I test right now?", "What is your tech stack?"]
  },
  {
    id: "philosophy",
    topic: "First-Principles Philosophy",
    tags: [
      "philosophy", "second brain", "mindset", "approach", "drive", "why",
      "vision", "mission", "first principles", "architecture", "craft", "bloat",
      "testing", "discipline", "quality"
    ],
    bubbles: [
      "Core rule: <em>I don't just write code. I build second brains.</em>",
      "I design from first principles—breaking messy human workflows into clean data graphs and fast client-side execution before reaching for heavy infrastructure or bloat.",
      "Reliability isn't an afterthought: Blackboarder carries 724+ Vitest tests, AES-256-GCM stays zero-knowledge on the client, and every system is built to be testable live in seconds."
    ],
    followups: ["Compare NaviCampus and Blackboarder", "What is your tech stack?", "How does this Digital Twin work?"]
  },
  {
    id: "live_projects",
    topic: "Live Deployed URLs",
    tags: [
      "live", "try", "demo", "deploy", "deployed", "links", "works", "url",
      "test", "website", "explore", "projects"
    ],
    bubbles: [
      "Every flagship and companion system is live right now:",
      "1. <a href='https://navicampus.app/' target='_blank' rel='noopener' class='tw-link'>NaviCampus</a> — Climate-aware &amp; step-free campus routing<br>2. <a href='https://blackboarder.pages.dev/' target='_blank' rel='noopener' class='tw-link'>Blackboarder</a> — Bilingual LMS extension &amp; PWA<br>3. <a href='https://rustmyspotify.yassinr.me/' target='_blank' rel='noopener' class='tw-link'>RustMySpotify</a> · <a href='https://agywrapped.yassinr.me/' target='_blank' rel='noopener' class='tw-link'>Antigravity Wrapped</a> · <a href='https://agypet.pages.dev/' target='_blank' rel='noopener' class='tw-link'>AgyPet</a>",
      "4. <a href='https://elementaa.vercel.app/' target='_blank' rel='noopener' class='tw-link'>Elementa</a> · <a href='https://bc101.pages.dev/' target='_blank' rel='noopener' class='tw-link'>BC101</a> · <a href='https://masrufi.pages.dev/' target='_blank' rel='noopener' class='tw-link'>Masrufi</a> · <a href='https://tranz.pages.dev/' target='_blank' rel='noopener' class='tw-link'>TranZ</a> — jump into the <a href='#projects' class='tw-link' data-nav-index='1'>Projects section</a> for specs."
    ],
    followups: ["How does NaviCampus Coolest Route work?", "Tell me about your desktop & Rust apps", "How do I hire or contact you?"]
  },
  {
    id: "contact_hiring",
    topic: "Hiring, Internships & Contact",
    tags: [
      "contact", "hire", "email", "reach", "work", "job", "internship",
      "internships", "roles", "collaborate", "linkedin", "resume", "cv",
      "pdf", "available", "availability", "uae", "sharjah", "remote", "github"
    ],
    bubbles: [
      "I'm actively open to <strong>Software Engineering internships</strong>, <strong>AI Systems Engineering roles</strong>, and high-impact technical collaborations (UAE or remote).",
      "Download my full <a href='cv.pdf' target='_blank' rel='noopener' class='tw-link'>Curriculum Vitae (PDF)</a> or inspect code directly at <a href='https://github.com/yvs1n' target='_blank' rel='noopener' class='tw-link'>github.com/yvs1n</a>.",
      "Fastest direct contact: <a href='mailto:yassinraggab@gmail.com' class='tw-link'>yassinraggab@gmail.com</a> · <a href='mailto:yassin@navicampus.app' class='tw-link'>yassin@navicampus.app</a> · <a href='https://linkedin.com/in/yassinr' target='_blank' rel='noopener' class='tw-link'>LinkedIn</a> — or open the terminal contact modal in the footer."
    ],
    followups: ["What is your flagship project?", "What programming languages do you know?", "What are your grades and honors?"]
  },
  {
    id: "twin_architecture",
    topic: "Digital Twin Architecture",
    tags: [
      "how do you work", "digital twin", "are you ai", "bot", "what are you",
      "twin", "engine", "bm25", "rag", "search", "keyword", "real ai", "fake",
      "how does this work", "avatar", "hologram", "ascii"
    ],
    bubbles: [
      "Good question—I run on a <strong>hybrid retrieval &amp; response architecture</strong> built specifically for zero-latency reliability.",
      "In the browser, my engine runs BM25 TF-IDF scoring, stem normalization, Damerau-Levenshtein typo rescue, multi-turn context carry-over, and multi-topic composition over Yassin's verified dossier and project archive.",
      "When deployed with a Cloudflare Workers AI binding on <code>/api/twin</code>, it upgrades seamlessly to grounded LLM streaming while driving the Canvas 2D ASCII hologram's mouth shimmer in sync."
    ],
    followups: ["Compare NaviCampus and Blackboarder", "What programming languages do you know?", "How do I hire or contact you?"]
  },
  {
    id: "smalltalk",
    topic: "Introduction",
    tags: [
      "hello", "hi", "hey", "greetings", "good morning", "good evening",
      "how are you", "what's up", "sup", "who are you", "yassin"
    ],
    bubbles: [
      "Hey — glad you're here.",
      "I'm Yassin's Digital Twin. Ask me anything about <strong>NaviCampus</strong>, <strong>Blackboarder</strong>, his <strong>TypeScript / Python / Rust stack</strong>, UOS background, or how to hire him."
    ],
    followups: ["What is your flagship project?", "What programming languages do you know?", "How do I hire or contact you?"]
  }
];

export const GENERAL_FALLBACK = {
  topic: "Knowledge Boundary",
  bubbles: [
    "I don't have a verified record for that exact detail—I avoid guessing outside Yassin's documented engineering work and CV.",
    "Try asking specifically about <strong>NaviCampus</strong>, <strong>Blackboarder</strong>, his <strong>languages &amp; stack</strong>, <strong>teaching/leadership</strong>, or <strong>hiring &amp; CV</strong>—or send him a direct note via <a href='mailto:yassinraggab@gmail.com' class='tw-link'>yassinraggab@gmail.com</a>."
  ],
  followups: [
    "Compare NaviCampus and Blackboarder",
    "What programming languages do you know?",
    "How do I hire or contact you?"
  ]
};

export const TWIN_SYSTEM_PROMPT = `You are Yassin Mohamed Ragab's Digital Twin on yassinr.me.
Answer in first person ("I") or concise third-person clarity matching a sharp, high-craft systems builder.
Only state facts present in the retrieved dossier context below—never invent employers, metrics, dates, or URLs.
Keep replies under 120 words, split naturally into 2-3 tight paragraphs.

Core Facts:
- Name: Yassin Mohamed Ragab (@yvs1n), B.Sc. Computer Engineering freshman at University of Sharjah (2026–2030, College of Computing & Informatics).
- Schooling & Honors: GEMS Westminster School RAK (Head Boy Dec 2025–Jan 2026, Deputy Head Boy 2025–2026). A* A-Level Maths, 4 A*s & 4 As IGCSE, IELTS 7.5. Delivered Arabic address at First International Forum for Arabic Students (2025).
- Teaching & Strategy: Pearson Edexcel Teaching Assistant (1,000+ students mentored in Physics & Statistics 1); GEMS RAK Head of Digital Strategy (500,000+ views, GenAI photo restoration for 100+ seniors).
- Flagships: NaviCampus (navicampus.app — climate-aware Coolest Route, Step-Free accessibility, in-browser vector topology compiler) & Blackboarder (blackboarder.pages.dev — Arabic/English LMS NLP extension across 7 UAE universities, UOS 4.0 GPA engine, AES-256-GCM sync, 724+ Vitest tests).
- Other Live Systems: AgyDock, RustMySpotify (rustmyspotify.yassinr.me), Antigravity Wrapped (agywrapped.yassinr.me), AgyPet (agypet.pages.dev), Masrufi (masrufi.pages.dev), QRTendance (qrtendance-app.web.app), Elementa, BC101, Homeworker, Spy Game, TranZ (CodeX UAE finalist), FundFair, SSFIM.
- Stack: TypeScript, JS (ES6+), Python, Rust, Chrome MV3, WebSockets, REST, Local/Hybrid NLP, Gemini API, Cloudflare Workers/Pages, Firebase, Leaflet, Canvas 2D, Vitest, Vite, GSAP.
- Contact: yassinraggab@gmail.com, yassin@navicampus.app, linkedin.com/in/yassinr, github.com/yvs1n, cv.pdf.`;

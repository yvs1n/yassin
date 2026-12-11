// Keep body scroll locked to preserve panel transitions without bounce
document.body.style.overflow = 'hidden';

// Honour the system "reduce motion" setting for entrances and transitions
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

gsap.registerPlugin(ScrollTrigger);

// --- 1. Interface Interactions ---
document.addEventListener('DOMContentLoaded', function () {
    // Modal Logic
    const openBtn = document.getElementById('open-contact-btn');
    const modal = document.getElementById('contact-modal');
    const closeBtn = modal ? modal.querySelector('.close-modal') : null;
    let lastFocused = null;

    function openModal() {
        if (!modal) return;
        lastFocused = document.activeElement;
        modal.classList.add('active');
        const first = modal.querySelector('input');
        if (first) setTimeout(() => first.focus({ preventScroll: true }), 50);
    }

    function closeModal() {
        if (!modal || !modal.classList.contains('active')) return;
        modal.classList.remove('active');
        if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus({ preventScroll: true });
    }
    window.closeContactModal = closeModal;

    if (openBtn) openBtn.addEventListener('click', openModal);

    // Email icons in the sidebar/footer open the same form
    document.querySelectorAll('.contact-trigger').forEach(trigger => {
        trigger.addEventListener('click', openModal);
    });

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    window.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });

    // Escape closes whichever popup is open
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        const success = document.getElementById('success-modal');
        if (success && success.classList.contains('active')) {
            success.classList.remove('active');
        }
        closeModal();
    });

    // Custom Cursor Logic
    const cursorDot = document.querySelector('.cursor-dot');
    const cursorImgContainer = document.querySelector('.cursor-img-container');
    const cursorImg = document.querySelector('.cursor-img');
    
    // Strengthened Precision Pointer Detection
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    const isDesktop = window.matchMedia("(pointer: fine)").matches;
    
    if (isDesktop && !isTouch && cursorDot) {
        let mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        let posDot = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        let posImg = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        let hasMoved = false;
        let cursorRunning = false;

        // Preview sits up and to the right of the pointer so it never covers it
        const IMG_OFFSET_X = 150;
        const IMG_OFFSET_Y = -120;

        // GSAP owns the whole transform (position + scale) of both elements.
        // Writing style.transform by hand here used to fight GSAP's scale tweens,
        // which made the preview flash at the corner of the screen.
        gsap.set(cursorDot, { xPercent: -50, yPercent: -50, x: posDot.x, y: posDot.y });
        gsap.set(cursorImgContainer, { xPercent: -50, yPercent: -50, x: posImg.x, y: posImg.y, scale: 0.3 });
        const setDotX = gsap.quickSetter(cursorDot, 'x', 'px');
        const setDotY = gsap.quickSetter(cursorDot, 'y', 'px');
        const setImgX = gsap.quickSetter(cursorImgContainer, 'x', 'px');
        const setImgY = gsap.quickSetter(cursorImgContainer, 'y', 'px');

        // Put the preview to the right (or flip left near right edge) clamped cleanly inside the viewport
        function getClampedPreviewTarget() {
            const pw = cursorImgContainer ? (cursorImgContainer.offsetWidth || 280) : 280;
            const ph = cursorImgContainer ? (cursorImgContainer.offsetHeight || 175) : 175;
            const pad = 16;
            const gap = 34;

            let tx = mouse.x + pw * 0.5 + gap;
            if (tx + pw * 0.5 > window.innerWidth - pad) {
                tx = mouse.x - pw * 0.5 - gap;
            }
            tx = Math.max(pw * 0.5 + pad, Math.min(window.innerWidth - pw * 0.5 - pad, tx));

            let ty = mouse.y + IMG_OFFSET_Y;
            if (ty - ph * 0.5 < pad) {
                ty = mouse.y + ph * 0.5 + gap;
            }
            ty = Math.max(ph * 0.5 + pad, Math.min(window.innerHeight - ph * 0.5 - pad, ty));
            return { x: tx, y: ty };
        }

        function snapPreviewToCursor() {
            const target = getClampedPreviewTarget();
            posImg.x = target.x;
            posImg.y = target.y;
            setImgX(posImg.x);
            setImgY(posImg.y);
        }

        // The cursor loop only runs while something is still moving
        function startCursor() {
            if (cursorRunning) return;
            cursorRunning = true;
            requestAnimationFrame(renderCursor);
        }

        window.addEventListener('mousemove', (e) => {
            if (!hasMoved) {
                hasMoved = true;
                gsap.to(cursorDot, { opacity: 1, duration: 0.4, ease: "power2.out" });
            }
            mouse.x = e.clientX;
            mouse.y = e.clientY;
            startCursor();
        });

        // If a preview image is missing, hide the preview instead of showing a broken image
        cursorImg.addEventListener('error', () => {
            gsap.to(cursorImgContainer, { opacity: 0, duration: 0.2, overwrite: true });
        });

        // Warm the cache so previews appear instantly on first hover
        window.addEventListener('load', () => {
            document.querySelectorAll('[data-cursor-img]').forEach(row => {
                const img = new Image();
                img.decoding = 'async';
                img.src = row.getAttribute('data-cursor-img');
            });
        }, { once: true });

        // Hide cursor if it leaves the window
        document.addEventListener('mouseleave', () => {
            gsap.to([cursorDot, cursorImgContainer], { opacity: 0, scale: 0, duration: 0.4 });
        });
        document.addEventListener('mouseenter', () => {
            if (hasMoved) {
                gsap.to(cursorDot, { opacity: 1, scale: 1, duration: 0.4 });
            }
        });

        // Project Hover Image Effect (Optimized)
        let activeProjectSrc = null;

        const setProjectPreview = (newSrc) => {
            startCursor();
            if (!newSrc) {
                activeProjectSrc = null;
                // During a panel transition, hide instantly — a 0.4s fade
                // floats above the black curtain sweep and looks like a bug.
                if (document.body.classList.contains('is-transitioning')) {
                    gsap.set(cursorImgContainer, { opacity: 0, scale: 0.3 });
                } else {
                    gsap.to(cursorImgContainer, { opacity: 0, scale: 0.3, duration: 0.4, ease: "power2.in", overwrite: true });
                }
                if (cursorDot) cursorDot.classList.remove('img-active');
                return;
            }

            if (activeProjectSrc === newSrc) return;

            if (activeProjectSrc) {
                // Keep the floating preview frame rock-steady; swap image source in place
                gsap.killTweensOf(cursorImgContainer);
                gsap.set(cursorImgContainer, { opacity: 1, scale: 1 });
                cursorImg.src = newSrc;
                activeProjectSrc = newSrc;
            } else {
                // FIRST REVEAL
                cursorImg.src = newSrc;
                activeProjectSrc = newSrc;
                if (cursorDot) cursorDot.classList.add('img-active');
                snapPreviewToCursor();
                gsap.fromTo(cursorImgContainer, { opacity: 0, scale: 0.3 }, {
                    opacity: 1, 
                    scale: 1, 
                    duration: 0.45, 
                    ease: "power2.out",
                    overwrite: true
                });
            }
        };

        window.setProjectPreview = setProjectPreview;

        const previewTargets = document.querySelectorAll('.project-row, .flagship-row');
        previewTargets.forEach(target => {
            target.addEventListener('mouseenter', () => {
                const src = target.getAttribute('data-cursor-img');
                if (src) setProjectPreview(src);
            });
            target.addEventListener('mouseleave', (e) => {
                if (e.relatedTarget && e.relatedTarget.closest && (e.relatedTarget.closest('.project-row') || e.relatedTarget.closest('.flagship-row'))) {
                    return;
                }
                setProjectPreview(null);
            });
        });

        // Direction-aware hover wipe for Flagships, Projects & Experience rows (smooth UP & DOWN)
        document.querySelectorAll('.flagship-row, .project-row, .timeline-row').forEach(row => {
            const setEdgeOrigin = (e) => {
                const rect = row.getBoundingClientRect();
                const midY = (rect.top + rect.bottom) * 0.5;
                row.style.setProperty('--wipe-origin', e.clientY <= midY ? 'top' : 'bottom');
            };
            row.addEventListener('mouseenter', setEdgeOrigin, { passive: true });
            row.addEventListener('mouseleave', setEdgeOrigin, { passive: true });
        });

        // Interactive Hover States (Coordinated)
        const interactiveElements = document.querySelectorAll('a, button, .magnetic-btn, .magnetic-skill, .magnetic-link, .nav-link, .close-modal, .scroll-indicator, .social-link');
        interactiveElements.forEach(el => {
            // Skip if it's inside a preview item to avoid cursor state flickering
            if (el.classList.contains('project-row') || el.closest('.project-row') || el.classList.contains('flagship-row') || el.closest('.flagship-row')) return;

            el.addEventListener('mouseenter', () => {
                if (cursorDot) cursorDot.classList.add('active');
            });
            el.addEventListener('mouseleave', () => {
                if (cursorDot) cursorDot.classList.remove('active');
            });
        });

        // Expose a globally callable function to forcibly refresh the cursor state
        window.refreshCursor = () => {
            if (!hasMoved) return;
            const el = document.elementFromPoint(mouse.x, mouse.y);
            if (!el) return;
            
            const isInteractive = el.closest('a, button, .magnetic-btn, .magnetic-skill, .magnetic-link, .nav-link, .close-modal, .scroll-indicator, .social-link');
            if (isInteractive && !el.closest('.project-row') && !el.closest('.flagship-row')) {
                if (cursorDot) cursorDot.classList.add('active');
            } else {
                if (cursorDot) cursorDot.classList.remove('active');
            }
            
            const previewRow = el.closest('.project-row, .flagship-row');
            if (!previewRow) {
                setProjectPreview(null);
            }
        };

        function renderCursor() {
            // Speed factor for dot
            posDot.x += (mouse.x - posDot.x) * 0.25;
            posDot.y += (mouse.y - posDot.y) * 0.25;
            
            // Offset logic: Move preview image away from the dot if active
            const isImgActive = cursorDot ? cursorDot.classList.contains('img-active') : false;
            
            // Targets for the offset
            let targetX = mouse.x;
            let targetY = mouse.y;
            
            if (isImgActive) {
                const clamped = getClampedPreviewTarget();
                targetX = clamped.x;
                targetY = clamped.y;
            }

            // Lag factor for image (creates the "kinetic" feel)
            posImg.x += (targetX - posImg.x) * 0.1;
            posImg.y += (targetY - posImg.y) * 0.1;

            setDotX(posDot.x);
            setDotY(posDot.y);
            setImgX(posImg.x);
            setImgY(posImg.y);

            const settled = Math.abs(mouse.x - posDot.x) < 0.1 && Math.abs(mouse.y - posDot.y) < 0.1 &&
                            Math.abs(targetX - posImg.x) < 0.1 && Math.abs(targetY - posImg.y) < 0.1;
            if (settled) {
                cursorRunning = false;
                return;
            }
            requestAnimationFrame(renderCursor);
        }
        startCursor();
    } else {
        // Explicitly hide cursor elements on touch devices
        if (cursorDot) cursorDot.style.display = 'none';
        if (cursorImgContainer) cursorImgContainer.style.display = 'none';
    }
});


// --- 3. GSAP Advanced Scroll Animations ---

// Scoped Panel Content Reveal — subtle y-only settle so content is always 100% painted
function animatePanelEntrance(panel, direction = 1) {
    if (!panel || prefersReducedMotion) return;

    const heading = panel.querySelector('.section-heading');
    const visibleItems = Array.from(
        panel.querySelectorAll('.flagship-row, .project-row:not(.is-hidden), .timeline-row, .about-grid')
    ).slice(0, 5);

    const targets = heading ? [heading, ...visibleItems] : visibleItems;
    if (!targets.length) return;

    const offsetY = direction === 1 ? 12 : -8;
    gsap.fromTo(
        targets,
        { y: offsetY },
        {
            y: 0,
            duration: 0.34,
            stagger: 0.03,
            ease: 'power3.out',
            clearProps: 'transform',
            overwrite: 'auto'
        }
    );
}

// Magnetic Buttons/Skills Hover Effect (cached rect avoids per-frame reflow)
const magnetics = prefersReducedMotion ? [] : document.querySelectorAll('.magnetic-skill, .magnetic-btn, .social-link');
magnetics.forEach(btn => {
    let cachedRect = null;
    btn.addEventListener('mouseenter', () => {
        cachedRect = btn.getBoundingClientRect();
    }, { passive: true });

    btn.addEventListener('mousemove', (e) => {
        if (!cachedRect) cachedRect = btn.getBoundingClientRect();
        const x = e.clientX - cachedRect.left - cachedRect.width * 0.5;
        const y = e.clientY - cachedRect.top - cachedRect.height * 0.5;
        gsap.to(btn, { x: x * 0.4, y: y * 0.4, duration: 0.35, ease: "power2.out", overwrite: 'auto' });
    }, { passive: true });
    
    btn.addEventListener('mouseleave', () => {
        cachedRect = null;
        gsap.to(btn, { x: 0, y: 0, duration: 0.65, ease: "elastic.out(1, 0.3)", overwrite: 'auto' });
    }, { passive: true });
});

// --- 3. GSAP Observer & Panel Snapping (Revil Sketch Effect) ---
gsap.registerPlugin(Observer);

const panels = gsap.utils.toArray('.panel');
const curtain = document.querySelector('.transition-curtain');
const curtainText = document.getElementById('curtain-text');
const upBtn = document.getElementById('mobile-up');
const downBtn = document.getElementById('mobile-down');

const sectionTitles = ["HOME", "PROJECTS", "EXPERIENCE", "ABOUT"];
const sectionHashes = panels.map((p, i) => `#${p.id || sectionTitles[i].toLowerCase()}`);

function resolvePanelFromHash(rawHash) {
    if (!rawHash) return { index: 0, anchorEl: null };
    const clean = rawHash.startsWith('#') ? rawHash : `#${rawHash}`;
    const directIndex = sectionHashes.indexOf(clean.toLowerCase());
    if (directIndex !== -1) return { index: directIndex, anchorEl: null };

    try {
        const target = document.getElementById(clean.slice(1));
        if (target) {
            const parentPanel = target.closest('.panel');
            const idx = parentPanel ? panels.indexOf(parentPanel) : -1;
            if (idx !== -1) return { index: idx, anchorEl: target };
        }
    } catch (_) { /* ignore malformed hashes */ }
    return { index: 0, anchorEl: null };
}

const initialRoute = resolvePanelFromHash(window.location.hash);
let currentIndex = initialRoute.index;
let isAnimating = false;
let navigationCooldownUntil = 0;
const panelScrollPositions = panels.map(() => 0);

if (window.history?.replaceState) {
    const cleanUrl = window.location.pathname + window.location.search;
    window.history.replaceState({ index: currentIndex }, '', cleanUrl);
}

const navLinks = document.querySelectorAll('.nav-link');
navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetIndex = parseInt(link.getAttribute('data-index'));
        if (targetIndex !== currentIndex && !isNaN(targetIndex) && !isAnimating) {
            const direction = targetIndex > currentIndex ? 1 : -1;
            gotoPanel(targetIndex, direction, { resetScroll: true });
        }
    });
});

const scrollDownBtn = document.getElementById('scroll-down-btn');
if (scrollDownBtn) {
    scrollDownBtn.addEventListener('click', () => {
        if (!isAnimating && currentIndex === 0) {
            gotoPanel(1, 1, { resetScroll: true });
        }
    });
}

// Ensure only the active panel is visible on load to isolate native scroll bounds
document.body.classList.toggle('panel-reading', currentIndex > 0);
panels.forEach((p, i) => {
    if (i === currentIndex) p.classList.add('active');
    else p.classList.remove('active');
});

if (initialRoute.anchorEl && panels[currentIndex]) {
    requestAnimationFrame(() => {
        initialRoute.anchorEl.scrollIntoView({ behavior: 'auto', block: 'start' });
        panelScrollPositions[currentIndex] = panels[currentIndex].scrollTop;
    });
}

if (currentIndex > 0) {
    animatePanelEntrance(panels[currentIndex]);
}

// Highlight initial nav link on load
const initialLink = document.querySelector(`.nav-link[data-index="${currentIndex}"]`);
if (initialLink) initialLink.classList.add('active');

function syncActiveNav(index) {
    document.body.classList.toggle('panel-reading', index > 0);
    panels.forEach((p, i) => {
        if (i === index) p.classList.add('active');
        else p.classList.remove('active');
    });

    navLinks.forEach(l => l.classList.remove('active'));
    const currentLink = document.querySelector(`.nav-link[data-index="${index}"]`);
    if (currentLink) {
        currentLink.classList.add('active');
        if (window.innerWidth <= 900) {
            const stickyNav = document.getElementById('sticky-nav');
            if (stickyNav) {
                const linkLeft = currentLink.offsetLeft;
                const navCenter = stickyNav.clientWidth / 2;
                const linkCenter = currentLink.clientWidth / 2;
                stickyNav.scrollTo({
                    left: linkLeft - navCenter + linkCenter,
                    behavior: 'smooth'
                });
            }
        }
    }
}

function gotoPanel(index, direction, { fromHistory = false, resetScroll = false } = {}) {
    const now = Date.now();
    if (isAnimating || (!fromHistory && now < navigationCooldownUntil)) return;

    // Reset project preview state immediately to avoid "stuck" states after navigation
    if (typeof window.setProjectPreview === 'function') {
        window.setProjectPreview(null);
    }

    if (index < 0 || index >= panels.length || index === currentIndex) return;

    // Save current panel scroll so scrolling back up returns exactly where the user switched
    if (panels[currentIndex]) {
        panelScrollPositions[currentIndex] = panels[currentIndex].scrollTop;
    }

    if (!fromHistory && window.history?.pushState) {
        const cleanUrl = window.location.pathname + window.location.search;
        window.history.pushState({ index }, '', cleanUrl);
    }

    const nextPanel = panels[index];

    // Reduced motion: switch panels immediately instead of sweeping the curtain.
    if (prefersReducedMotion) {
        currentIndex = index;
        syncActiveNav(index);
        const targetScroll = (!resetScroll && direction === -1)
            ? (panelScrollPositions[index] || 0)
            : 0;
        nextPanel.scrollTop = targetScroll;
        panelScrollPositions[index] = targetScroll;
        updateMobileControls();
        if (typeof window.refreshCursor === 'function') {
            window.refreshCursor();
        }
        return;
    }

    isAnimating = true;
    navigationCooldownUntil = now + 480;
    document.body.classList.add('is-transitioning');

    const title = sectionTitles[index] || "LOADING";
    curtainText.textContent = title;

    // Dynamic scaling for mobile portrait to ensure long words don't overflow
    if (window.innerHeight > window.innerWidth) {
        const baseSize = 220;
        const maxChars = 6;
        const dynamicSize = title.length > maxChars
            ? Math.floor(baseSize * (maxChars / title.length))
            : baseSize;
        curtainText.style.fontSize = dynamicSize + "px";
    } else {
        curtainText.style.fontSize = "";
    }

    /* CONCEPT MOTION SPEC (§07): 220ms in/220ms out, power3.inOut, no
       stroke-draw text effect — the curtain is a quiet wipe, not a show. */
    const enterY = direction === 1 ? 100 : -100;
    const exitY = direction === 1 ? -100 : 100;

    // Kill any lingering preview fade the instant the curtain starts moving
    if (typeof window.setProjectPreview === 'function') {
        window.setProjectPreview(null);
    }
    gsap.set('.cursor-img-container', { opacity: 0 });

    gsap.set(curtainText, { opacity: 0, fill: "var(--secondary)" });
    gsap.set(curtain, { display: "flex", yPercent: enterY, y: 0, opacity: 1, force3D: true });

    const tl = gsap.timeline({
        defaults: { ease: "power3.inOut" },
        onComplete: () => {
            isAnimating = false;
            currentIndex = index;
            document.body.classList.remove('is-transitioning');
            updateMobileControls();
            if (typeof window.refreshCursor === 'function') {
                window.refreshCursor();
            }
        }
    });

    tl.to(curtain, { yPercent: 0, duration: 0.22, force3D: true }, 0)
      .to(curtainText, { opacity: 1, duration: 0.16, ease: "power2.out" }, 0.10)
      .add(() => {
          syncActiveNav(index);

          // Restore prior scroll position when moving back up; start at top when entering downward or clicking nav
          const targetScroll = (!resetScroll && direction === -1)
              ? (panelScrollPositions[index] || 0)
              : 0;
          nextPanel.scrollTop = targetScroll;
          panelScrollPositions[index] = targetScroll;
      })
      .to(curtain, { yPercent: exitY, duration: 0.22, force3D: true }, "+=0.10")
      .to(curtainText, { opacity: 0, duration: 0.12, ease: "power2.in" }, "<")
      .add(() => {
          if (index > 0 && nextPanel.scrollTop === 0) {
              animatePanelEntrance(nextPanel, direction);
          }
      }, "-=0.14")
      .set(curtainText, { opacity: 0 })
      .set(curtain, { display: "none" });
}

function updateMobileControls() {
    if(!upBtn || !downBtn) return;
    upBtn.disabled = currentIndex === 0;
    downBtn.disabled = currentIndex === panels.length - 1;
}

if(upBtn && downBtn) {
    upBtn.addEventListener('click', () => {
        if(currentIndex > 0) gotoPanel(currentIndex - 1, -1);
    });
    downBtn.addEventListener('click', () => {
        if(currentIndex < panels.length - 1) gotoPanel(currentIndex + 1, 1);
    });
    updateMobileControls();
}

// Mobile Instruction Nudge Logic
let nudgeTimeout;
function showNavNudge() {
    const nudge = document.getElementById('nav-nudge');
    if (!nudge || window.innerWidth > 900) return;
    
    nudge.classList.add('visible');
    clearTimeout(nudgeTimeout);
    nudgeTimeout = setTimeout(() => {
        nudge.classList.remove('visible');
    }, 3000);
}



// 1. Mouse Wheel Observer (Desktop)
const scrollObserver = Observer.create({
    type: "wheel",
    onDown: (self) => { 
        if (isAnimating || Date.now() < navigationCooldownUntil) return;
        if (document.querySelector('.modal-overlay.active')) return;
        if (self.event?.target?.closest?.('#twin-dock')) return;
        const p = panels[currentIndex];
        const isAtBottom = Math.ceil(p.scrollTop + p.clientHeight) >= p.scrollHeight - 5;
        if (isAtBottom) {
            gotoPanel(currentIndex + 1, 1);
        }
    },
    onUp: (self) => { 
        if (isAnimating || Date.now() < navigationCooldownUntil) return;
        if (document.querySelector('.modal-overlay.active')) return;
        if (self.event?.target?.closest?.('#twin-dock')) return;
        const p = panels[currentIndex];
        const isAtTop = p.scrollTop <= 5;
        if (isAtTop) {
            gotoPanel(currentIndex - 1, -1);
        }
    },
    tolerance: 45,
    preventDefault: false
});

window.addEventListener('popstate', (e) => {
    const targetIndex = (e.state && typeof e.state.index === 'number')
        ? e.state.index
        : resolvePanelFromHash(window.location.hash).index;
    if (targetIndex === currentIndex || targetIndex < 0 || targetIndex >= panels.length) return;
    const direction = targetIndex > currentIndex ? 1 : -1;
    gotoPanel(targetIndex, direction, { fromHistory: true });
});

window.addEventListener('hashchange', () => {
    const route = resolvePanelFromHash(window.location.hash);
    if (route.index !== currentIndex) {
        const direction = route.index > currentIndex ? 1 : -1;
        gotoPanel(route.index, direction, { fromHistory: true });
    }
});

// 2. Keyboard Navigation (preserves internal panel scroll + section jumps)
window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const activeEl = document.activeElement;
    if (activeEl && (activeEl.matches('input, textarea, select') || activeEl.isContentEditable)) return;
    if (document.querySelector('.modal-overlay.active')) return;
    if (isAnimating || Date.now() < navigationCooldownUntil) return;

    const p = panels[currentIndex];
    if (!p) return;

    const step = e.key === 'PageDown' || e.key === 'PageUp' ? Math.round(p.clientHeight * 0.75) : 96;
    const isAtBottom = Math.ceil(p.scrollTop + p.clientHeight) >= p.scrollHeight - 5;
    const isAtTop = p.scrollTop <= 5;

    if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        if (isAtBottom) gotoPanel(currentIndex + 1, 1);
        else p.scrollBy({ top: step, behavior: 'smooth' });
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        if (isAtTop) gotoPanel(currentIndex - 1, -1);
        else p.scrollBy({ top: -step, behavior: 'smooth' });
    } else if (e.key === 'Home' && currentIndex !== 0) {
        e.preventDefault();
        gotoPanel(0, -1, { resetScroll: true });
    } else if (e.key === 'End' && currentIndex !== panels.length - 1) {
        e.preventDefault();
        gotoPanel(panels.length - 1, 1, { resetScroll: true });
    }
});

// 3. High-Precision Manual Swipe (Kinetic Strategy)
// We use a multi-threshold approach so internal scrolling & Twin chat stay fluid
let touchStartY = 0;
let touchStartX = 0;
let touchStartedInNestedScroll = false;

window.addEventListener('touchstart', (e) => {
    touchStartY = e.touches[0].clientY;
    touchStartX = e.touches[0].clientX;
    touchStartedInNestedScroll = Boolean(e.target?.closest?.('#twin-dock, .twin-exchange-box, .modal-overlay'));
}, { passive: true });

window.addEventListener('touchend', (e) => {
    if (isAnimating || Date.now() < navigationCooldownUntil || touchStartedInNestedScroll) return;
    if (document.querySelector('.modal-overlay.active')) return;

    const touchEndY = e.changedTouches[0].clientY;
    const touchEndX = e.changedTouches[0].clientX;

    // deltaY > 0 means Swipe UP (content moves UP, view goes to next section)
    const deltaY = touchStartY - touchEndY;
    const deltaX = touchStartX - touchEndX;

    const SWIPE_THRESHOLD = 110;
    const p = panels[currentIndex];

    if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > SWIPE_THRESHOLD) {
        const isAtBottom = Math.ceil(p.scrollTop + p.clientHeight) >= p.scrollHeight - 5;
        const isAtTop = p.scrollTop <= 5;

        if (deltaY > 0 && isAtBottom) {
            gotoPanel(currentIndex + 1, 1);
        } else if (deltaY < 0 && isAtTop) {
            gotoPanel(currentIndex - 1, -1);
        }
    }
}, { passive: true });

// 4. Category Filter Pills for 01.2 Engineered Platforms
const projectFilterBtns = document.querySelectorAll('.project-filter');
const projectRows = document.querySelectorAll('.projects-list .project-row');
if (projectFilterBtns.length && projectRows.length) {
    projectFilterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            const category = btn.dataset.filter || 'all';
            projectFilterBtns.forEach((b) => b.classList.toggle('active', b === btn));
            projectRows.forEach((row) => {
                const match = category === 'all' || row.dataset.category === category;
                row.classList.toggle('is-hidden', !match);
            });
            ScrollTrigger.refresh();
        });
    });
}

// --- AJAX Contact Form & Success Modal Logic ---
const contactForm = document.getElementById('contact-form');
const successModal = document.getElementById('success-modal');
const closeSuccessBtn = document.getElementById('close-success-btn');
const contactModal = document.getElementById('contact-modal');

if (contactForm) {
    const submitBtn = contactForm.querySelector('button[type="submit"]');
    contactForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        // Visual feedback: sending state
        const originalBtnText = submitBtn.textContent;
        submitBtn.textContent = "Sending...";
        submitBtn.classList.add('submitting-btn');
        
        const formData = new FormData(contactForm);

        try {
            const response = await fetch(contactForm.action, {
                method: 'POST',
                body: formData,
                headers: {
                    'Accept': 'application/json'
                }
            });
            
            if (response.ok) {
                // Success Flow
                contactForm.reset();
                successModal.classList.add('active');
            } else {
                alert("Couldn't send. Please try again or email me directly.");
            }
        } catch (error) {
            console.error("Form Error:", error);
            alert("Connection error. Please try again, or email me directly.");
        } finally {
            // Restore Button
            submitBtn.textContent = originalBtnText;
            submitBtn.classList.remove('submitting-btn');
        }
    });
}

// Dual-Closing Logic: Both modals close when success is dismissed
if (closeSuccessBtn) {
    closeSuccessBtn.addEventListener('click', () => {
        successModal.classList.remove('active');
        if (typeof window.closeContactModal === 'function') window.closeContactModal();
        else if (contactModal) contactModal.classList.remove('active');
    });
}

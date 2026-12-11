/**
 * Ask-my-AI chat dock UI
 * Manages suggestion chips, chat bubbles, typing indicator,
 * clear-chat control, voice input, and keyboard shortcuts (/ to focus, Esc to skip/blur).
 */

import { TwinAgent } from './twin-agent.js?v=48';


function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function initTwinDock({ avatar }) {
  const dockWrapper = document.getElementById('twin-dock');
  const chipsContainer = document.getElementById('twin-chips-row');
  const inputForm = document.getElementById('twin-form');
  const inputField = document.getElementById('twin-input');
  const micBtn = document.getElementById('twin-mic-btn');
  const submitBtn = document.getElementById('twin-submit-btn');
  const toggleBtn = document.getElementById('twin-toggle-btn');
  const exchangeBox = document.getElementById('twin-exchange');
  if (!dockWrapper || !chipsContainer || !inputForm || !inputField || !exchangeBox) return null;

  const defaultPlaceholder = inputField.getAttribute('placeholder') || "Ask about my projects or CV... (/)";
  let hasMessages = false;
  let isExpanded = false;
  let voiceReplyPending = false;
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  let isListening = false;
  let statusNoticeTimer = null;
  // Guard rails: per-question min gap + rolling 5-per-30s rate limit
  let lastAskAt = 0;
  let askTimestamps = [];

  function showInputNotice(msg) {
    clearTimeout(statusNoticeTimer);
    inputField.placeholder = msg;
    statusNoticeTimer = setTimeout(() => {
      if (!isListening) inputField.placeholder = defaultPlaceholder;
    }, 4000);
  }

  // Small toast that pops out of the send button — used for guard-rail
  // feedback (rate limit, cooldown, empty input) so the message is
  // unmissable instead of only living inside the placeholder.
  function showSendPop(msg) {
    if (!submitBtn) {
      showInputNotice(msg);
      return;
    }
    let pop = document.getElementById('twin-send-pop');
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'twin-send-pop';
      pop.className = 'twin-send-pop';
      pop.setAttribute('role', 'status');
      submitBtn.parentElement.appendChild(pop);
    }
    pop.textContent = msg;
    pop.classList.remove('is-visible');
    // Restart the pop animation
    void pop.offsetWidth;
    pop.classList.add('is-visible');
    clearTimeout(statusNoticeTimer);
    statusNoticeTimer = setTimeout(() => pop.classList.remove('is-visible'), 2600);
  }

  function stopListeningIfActive() {
    // `recognition` lives in the mic-block scope below; when voice is
    // active we simulate a mic-button press so the active session's
    // stop path runs (clearing state and the session guard together).
    if (isListening && micBtn) {
      micBtn.click();
      return;
    }
  }

  function stopSpeechOutput() {
    if (window.speechSynthesis && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }
  }

  function speakBubbles(htmlList) {
    if (!voiceReplyPending || !window.speechSynthesis || !Array.isArray(htmlList) || !htmlList.length) {
      voiceReplyPending = false;
      return;
    }
    voiceReplyPending = false;
    stopSpeechOutput();
    const tmp = document.createElement('div');
    tmp.innerHTML = htmlList.slice(0, 2).join(' ');
    const text = (tmp.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.04;
    utter.pitch = 0.96;
    utter.onstart = () => { if (avatar) avatar.setTalking(true); };
    utter.onend = () => { if (avatar) avatar.setTalking(false); };
    utter.onerror = () => { if (avatar) avatar.setTalking(false); };
    window.speechSynthesis.speak(utter);
  }

  function setExpanded(next) {
    isExpanded = Boolean(next);
    dockWrapper.classList.toggle('is-expanded', isExpanded);
    dockWrapper.classList.toggle('is-collapsed', !isExpanded);
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', String(isExpanded));
      toggleBtn.setAttribute('aria-label', isExpanded ? 'Minimize chat panel' : 'Expand chat options');
    }
    if (isExpanded) {
      exchangeBox.scrollTop = exchangeBox.scrollHeight;
    }
  }

  const twin = new TwinAgent({
    onStart: (question) => {
      setExpanded(true);
      hasMessages = true;
      exchangeBox.classList.add('active');

      const queryRow = document.createElement('div');
      queryRow.className = 'twin-query-row';
      queryRow.innerHTML = `<span class="q-icon">?</span> <span>${escapeHtml(question)}</span>`;
      exchangeBox.appendChild(queryRow);

      const typingRow = document.createElement('div');
      typingRow.className = 'twin-bubble-row typing-row';
      typingRow.id = 'twin-typing-row';
      typingRow.innerHTML = `
        <span class="arrow-icon">↳</span>
        <span class="twin-typing-indicator" aria-label="Thinking">
          <span class="twin-typing-dot"></span>
          <span class="twin-typing-dot"></span>
          <span class="twin-typing-dot"></span>
        </span>
      `;
      exchangeBox.appendChild(typingRow);
      exchangeBox.scrollTop = exchangeBox.scrollHeight;
      if (submitBtn) {
        submitBtn.disabled = false; // keep clickable so the guard-rail pop can fire
        submitBtn.classList.add('is-busy');
        submitBtn.setAttribute('aria-disabled', 'true');
      }
    },

    onTyping: (isTyping) => {
      const typingRow = document.getElementById('twin-typing-row');
      if (typingRow) typingRow.style.display = isTyping ? 'flex' : 'none';
    },

    onTalking: (isTalking) => {
      if (avatar) avatar.setTalking(isTalking);
    },

    onScroll: () => {
      exchangeBox.scrollTop = exchangeBox.scrollHeight;
    },

    onBubble: (bubbleHtml, index, _total, isInstant) => {
      const typingRow = document.getElementById('twin-typing-row');
      const bubbleRow = document.createElement('div');
      bubbleRow.className = 'twin-bubble-row';
      bubbleRow.innerHTML = `
        <span class="arrow-icon">↳</span>
        <div class="bubble-text">${bubbleHtml}</div>
      `;

      if (typingRow && typingRow.parentNode) {
        exchangeBox.insertBefore(bubbleRow, typingRow);
      } else {
        exchangeBox.appendChild(bubbleRow);
      }

      if (index === 0 && !isInstant && !document.getElementById('twin-skip-hint')) {
        const skipHint = document.createElement('div');
        skipHint.className = 'twin-skip-hint';
        skipHint.id = 'twin-skip-hint';
        skipHint.textContent = 'Click or press Esc to skip';
        exchangeBox.appendChild(skipHint);
      }

      exchangeBox.scrollTop = exchangeBox.scrollHeight;
      return bubbleRow.querySelector('.bubble-text');
    },

    onDone: (followups, response) => {
      document.getElementById('twin-typing-row')?.remove();
      document.getElementById('twin-skip-hint')?.remove();
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('is-busy');
        submitBtn.setAttribute('aria-disabled', 'false');
      }
      renderChips(followups);
      exchangeBox.scrollTop = exchangeBox.scrollHeight;
      speakBubbles(response?.bubbles);
    }
  });

  function clearExchange() {
    stopSpeechOutput();
    if (twin.isProcessing) twin.skip();
    twin.clearHistory();
    hasMessages = false;
    exchangeBox.innerHTML = '';
    exchangeBox.classList.remove('active');
    renderChips(twin.getInitialChips());
  }

  function renderChips(chipsList) {
    chipsContainer.innerHTML = '';

    chipsList.forEach((q) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'twin-chip';
      btn.textContent = q;
      btn.addEventListener('click', () => {
        if (!twin.isProcessing) {
          inputField.value = '';
          twin.ask(q);
        }
      });
      chipsContainer.appendChild(btn);
    });

    const shuffleBtn = document.createElement('button');
    shuffleBtn.type = 'button';
    shuffleBtn.className = 'twin-chip shuffle-btn';
    shuffleBtn.title = 'Shuffle suggestions';
    shuffleBtn.textContent = '↻ Shuffle';
    shuffleBtn.addEventListener('click', () => renderChips(twin.rotateChips()));
    chipsContainer.appendChild(shuffleBtn);

    if (hasMessages) {
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'twin-chip clear-btn';
      clearBtn.title = 'Clear conversation';
      clearBtn.textContent = '× Clear';
      clearBtn.addEventListener('click', clearExchange);
      chipsContainer.appendChild(clearBtn);
    }
  }

  inputForm.addEventListener('submit', (e) => {
    e.preventDefault();
    stopListeningIfActive();
    stopSpeechOutput();
    const query = inputField.value.trim();
    if (!query || twin.isProcessing) {
      if (!query && !twin.isProcessing) {
        showSendPop('Type a question first');
      } else if (twin.isProcessing) {
        showSendPop('One moment — still answering the last question');
      }
      return;
    }
    // Guard rail: basic length + rate limiting (client side; the server
    // enforces its own caps when the Workers AI endpoint is live)
    if (query.length > 300) {
      showSendPop('Question too long — keep it under 300 characters');
      return;
    }
    const now = Date.now();
    if (now - lastAskAt < 1200) {
      showSendPop('One moment — still answering the last question');
      return;
    }
    if (askTimestamps.length >= 5 && now - askTimestamps[0] < 30000) {
      showSendPop('Slow down a little — try again in a few seconds');
      return;
    }
    lastAskAt = now;
    askTimestamps.push(now);
    askTimestamps = askTimestamps.filter((t) => now - t < 30000);
    inputField.value = '';
    twin.ask(query);
  });

  // Prevent scroll events inside the dock/chatbox from bubbling to panel navigation
  dockWrapper.addEventListener('wheel', (e) => {
    e.stopPropagation();
  }, { passive: true });

  // Web Speech API voice toggle with clear error diagnostics
  if (micBtn && SpeechRec) {
    micBtn.hidden = false;

    let hadRecError = false;
    let recognition = null;
    let sessionGuard = null; // watchdog timer for the current session
    const setListeningState = (active, keepPlaceholder = false) => {
      isListening = active;
      micBtn.classList.toggle('is-listening', active);
      micBtn.setAttribute('aria-pressed', String(active));
      micBtn.setAttribute('aria-label', active ? 'Stop voice input' : 'Ask by voice');
      if (active) {
        hadRecError = false;
        clearTimeout(statusNoticeTimer);
        inputField.placeholder = 'Listening... speak now (tap mic to stop)';
      } else if (!keepPlaceholder) {
        // Errors pass keepPlaceholder=true but still restore the prompt
        // right after (the error handler does it explicitly), so the
        // "Listening..." placeholder can never get stuck.
        inputField.placeholder = defaultPlaceholder;
      }
    };

    // Chrome's Web Speech API streams audio to Google's speech servers
    // and only does so from a secure (https) origin — plain http on
    // localhost/127.0.0.1 always fails with a 'network' error no matter
    // what the page does. Detect that case upfront so the visitor gets
    // the true reason instead of a generic failure.
    const speechNeedsHttps =
      window.location.protocol === 'http:' &&
      ['localhost', '127.0.0.1', ''].includes(window.location.hostname);

    // A FRESH SpeechRecognition instance per session. Mobile Chrome
    // (and some desktop builds) turn a reused instance into a zombie
    // after its first session: start() succeeds, no events ever fire,
    // and the UI hangs on "Listening...". Recreating the object each
    // time avoids that entirely.
    const createRecognition = () => {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      rec.addEventListener('result', (ev) => {
        let transcript = '';
        for (let i = 0; i < ev.results.length; i++) {
          transcript += ev.results[i][0].transcript;
        }
        inputField.value = transcript.trim();
      });
      rec.addEventListener('end', () => {
        clearSessionGuard();
        const spoken = inputField.value.trim();
        setListeningState(false);
        recognition = null;
        if (spoken && !twin.isProcessing) {
          voiceReplyPending = true;
          inputField.value = '';
          twin.ask(spoken);
        }
      });
      rec.addEventListener('error', (ev) => {
        clearSessionGuard();
        const code = ev?.error || 'unknown';
        hadRecError = true;
        setListeningState(false, true);
        recognition = null;
        // The failure message travels via the send-button toast, so the
        // input placeholder must always return to the normal prompt —
        // never leave "Listening..." stuck in the bar.
        inputField.placeholder = defaultPlaceholder;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          showSendPop('Speech blocked by browser/mic permission — type instead');
        } else if (code === 'audio-capture') {
          showSendPop('No microphone detected on this device');
        } else if (code === 'network') {
          showSendPop('Speech service unreachable — check connection or type instead');
        } else if (code === 'no-speech') {
          showSendPop('No speech heard — tap mic and try again');
        } else {
          showSendPop('Voice input failed — tap mic and try again');
        }
      });
      return rec;
    };

    // Watchdog: mobile browsers occasionally never fire end/error after
    // start() (audio focus loss, app switch). If no event arrives within
    // 12s of starting, end the session ourselves so the UI recovers.
    const clearSessionGuard = () => {
      if (sessionGuard) {
        clearTimeout(sessionGuard);
        sessionGuard = null;
      }
    };
    const armSessionGuard = (rec) => {
      clearSessionGuard();
      sessionGuard = setTimeout(() => {
        try { rec.stop(); } catch { /* ignore */ }
        // If stop() also never fires, hard-reset the UI
        setTimeout(() => {
          if (isListening) {
            setListeningState(false, true);
            inputField.placeholder = defaultPlaceholder;
            recognition = null;
            showSendPop('Voice timed out — tap mic and try again');
          }
        }, 600);
      }, 12000);
    };

    const startListening = async () => {
      if (isListening || twin.isProcessing) return;
      if (speechNeedsHttps) {
        setExpanded(true);
        showSendPop('Voice needs HTTPS — try it on the live https://yassinr.me');
        return;
      }
      stopSpeechOutput();
      setExpanded(true);
      inputField.value = '';
      // Step 1 — permission: getUserMedia is what reliably triggers the
      // browser's mic permission prompt (recognition.start() alone can
      // fail with 'not-allowed' without ever prompting).
      // Step 2 — release BEFORE recognition starts: Web Speech API runs
      // its own audio capture. Holding a parallel getUserMedia stream
      // makes recognition start successfully but receive no audio
      // ("nothing gets detected"), so the probe stream must be closed
      // first. Permission stays granted after the probe stops.
      //
      // The FIRST-EVER getUserMedia call can reject with NotAllowedError
      // while the permission prompt is still on screen (Chrome quirk:
      // focus loss / delayed prompt handling), so a single rejection is
      // NOT proof of denial — retry once after a short pause. Only a
      // second failure (or an explicit deny) is treated as denial.
      const probeMic = async () => {
        const probe = await navigator.mediaDevices.getUserMedia({ audio: true });
        try { probe.getTracks().forEach((t) => t.stop()); } catch { /* ignore */ }
      };
      try {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          try {
            await probeMic();
          } catch (err) {
            const name = err?.name || '';
            if (name === 'NotAllowedError' || name === 'SecurityError') {
              // Could be a genuine deny or a prompt-focus quirk — pause
              // and try once more before declaring denial.
              await new Promise((r) => setTimeout(r, 900));
              await probeMic();
            } else {
              throw err;
            }
          }
        }
      } catch (err) {
        setListeningState(false, true);
        inputField.placeholder = defaultPlaceholder;
        const name = err?.name || '';
        if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          showSendPop('No microphone detected on this device');
        } else {
          showSendPop('Mic permission denied — allow it in the browser bar');
        }
        return;
      }
      recognition = createRecognition();
      try {
        setListeningState(true);
        recognition.start();
        armSessionGuard(recognition);
      } catch {
        clearSessionGuard();
        setListeningState(false);
        recognition = null;
        showSendPop('Unable to start mic — check browser permissions');
      }
    };

    const stopListening = () => {
      if (!isListening || !recognition) return;
      try { recognition.stop(); } catch { setListeningState(false); }
    };

    micBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (isListening) {
        stopListening();
      } else {
        startListening();
      }
    });
  }

  // Click on exchange: navigate internal section links or skip typing
  exchangeBox.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-nav-index]');
    if (link) {
      e.preventDefault();
      const navTarget = document.querySelector(`#sticky-nav .nav-link[data-index="${link.dataset.navIndex}"]`);
      navTarget?.click();
      return;
    }
    if (twin.isProcessing) twin.skip();
  });

  // Expand when clicking or focusing inside dock; toggle button collapses cleanly
  dockWrapper.addEventListener('click', (e) => {
    if (e.target.closest('#twin-toggle-btn')) return;
    if (!isExpanded) {
      setExpanded(true);
      if (e.target !== inputField && !e.target.closest('button, a')) {
        inputField.focus({ preventScroll: true });
      }
    }
  });

  inputField.addEventListener('focus', () => {
    if (!isExpanded) setExpanded(true);
  });

  toggleBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const next = !isExpanded;
    setExpanded(next);
    if (next) inputField.focus({ preventScroll: true });
    else inputField.blur();
  });

  // Auto-collapse smoothly when user clicks outside the dock
  document.addEventListener('click', (e) => {
    if (!isExpanded) return;
    if (!dockWrapper.contains(e.target)) {
      setExpanded(false);
    }
  });

  // Keyboard shortcuts: "/" focuses & opens chat on hero, "Escape" skips typing or shrinks dock
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const isTypingInField = tag === 'INPUT' || tag === 'TEXTAREA';

    if (e.key === '/' && !isTypingInField && document.getElementById('home')?.classList.contains('active')) {
      e.preventDefault();
      setExpanded(true);
      inputField.focus();
    } else if (e.key === 'Escape') {
      if (twin.isProcessing) {
        twin.skip();
      } else if (isExpanded) {
        setExpanded(false);
        inputField.blur();
      }
    }
  });

  renderChips(twin.getInitialChips());
  return twin;
}

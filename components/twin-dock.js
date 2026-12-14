/**
 * Ask-my-AI chat dock UI
 * Manages suggestion chips, chat bubbles, typing indicator,
 * clear-chat control, voice input, and keyboard shortcuts (/ to focus, Esc to skip/blur).
 */

import { TwinAgent } from './twin-agent.js?v=55';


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
  let isTtsSpeaking = false;
  let isListening = false;
  let isRequestingMic = false;
  let isTranscribing = false;
  let cancelVoiceSession = () => {};
  let finishVoiceSession = () => {};
  let statusNoticeTimer = null;
  // Pre-warm speech voices once so first voice reply plays with minimal startup lag
  try { window.speechSynthesis?.getVoices?.(); } catch { /* ignore */ }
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

  function stopSpeechOutput() {
    isTtsSpeaking = false;
    if (window.speechSynthesis && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }
    if (avatar && !twin.isProcessing) avatar.setTalking(false);
  }

  function pickPreferredVoice() {
    const voices = window.speechSynthesis?.getVoices?.() || [];
    return voices.find((v) => /en/i.test(v.lang) && /(natural|neural|google|daniel|guy|ryan)/i.test(v.name))
      || voices.find((v) => /^en(-|_|$)/i.test(v.lang))
      || null;
  }

  function speakBubbles(htmlList) {
    if (!voiceReplyPending || !window.speechSynthesis || !Array.isArray(htmlList) || !htmlList.length) {
      voiceReplyPending = false;
      return;
    }
    voiceReplyPending = false;
    stopSpeechOutput();
    const tmp = document.createElement('div');
    tmp.innerHTML = htmlList[0];
    let text = (tmp.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) return;
    // Speak a natural, concise opening summary instead of reading walls of text
    const sentences = text.match(/[^.!?]+[.!?]+/g);
    if (sentences && sentences.length > 2) {
      text = sentences.slice(0, 2).join(' ').trim();
    } else if (text.length > 200) {
      text = text.slice(0, 200).replace(/\s+\S*$/, '') + '.';
    }
    const utter = new SpeechSynthesisUtterance(text);
    const voice = pickPreferredVoice();
    if (voice) utter.voice = voice;
    utter.rate = 1.0;
    utter.pitch = 0.98;
    utter.onstart = () => {
      isTtsSpeaking = true;
      if (avatar) avatar.setTalking(true);
    };
    utter.onboundary = (ev) => {
      if (!avatar) return;
      if (typeof ev?.charIndex === 'number' && avatar.reactToSpeech) {
        const len = Math.max(4, Math.min(18, (ev.charLength || 8) + 2));
        avatar.reactToSpeech(text.slice(ev.charIndex, ev.charIndex + len));
      } else if (avatar.pulseTalkingWord) {
        avatar.pulseTalkingWord();
      }
    };
    utter.onend = () => {
      isTtsSpeaking = false;
      if (avatar && !twin.isProcessing) avatar.setTalking(false);
    };
    utter.onerror = () => {
      isTtsSpeaking = false;
      if (avatar && !twin.isProcessing) avatar.setTalking(false);
    };
    isTtsSpeaking = true;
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
    avatar?.setAttentive?.(isExpanded);
    if (isExpanded) {
      exchangeBox.scrollTop = exchangeBox.scrollHeight;
    }
  }

  avatar?.setOnPoke?.((count) => {
    if (isListening || isTranscribing || twin.isProcessing) return;
    if (count === 4) {
      showInputNotice('Hey — try asking AI.');
    } else if (count === 11) {
      showInputNotice('Seriously, use Ask.');
    } else if (count === 19 || (count > 19 && (count - 19) % 8 === 0)) {
      showInputNotice('Not a stress ball.');
    }
  });
  avatar?.setOnPokeCalm?.((peakCount) => {
    if (isListening || isTranscribing || twin.isProcessing) return;
    showInputNotice(peakCount >= 11 ? 'Finally.' : 'Appreciate it.');
  });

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
      if (avatar?.setThinking) avatar.setThinking(isTyping);
    },

    onTalking: (isTalking) => {
      if (!avatar) return;
      if (isTalking || !isTtsSpeaking) avatar.setTalking(isTalking);
    },

    onReplyReady: (response, meta) => {
      if (meta?.voice || voiceReplyPending) {
        speakBubbles(response?.bubbles);
      }
    },

    onSpeechChunk: (textChunk) => {
      if (!isTtsSpeaking && avatar?.reactToSpeech) {
        avatar.reactToSpeech(textChunk);
      }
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

    onDone: (followups) => {
      document.getElementById('twin-typing-row')?.remove();
      document.getElementById('twin-skip-hint')?.remove();
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('is-busy');
        submitBtn.setAttribute('aria-disabled', 'false');
      }
      renderChips(followups);
      exchangeBox.scrollTop = exchangeBox.scrollHeight;
      if (avatar && !isTtsSpeaking) avatar.setTalking(false);
    }
  });

  function clearExchange() {
    cancelVoiceSession();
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
    stopSpeechOutput();
    const query = inputField.value.trim();
    if (isListening && !query) {
      finishVoiceSession();
      return;
    }
    if (isListening) cancelVoiceSession();
    if (isTranscribing) {
      showSendPop('Still transcribing voice...');
      return;
    }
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

  // ── Voice input: hybrid engine ──
  // MOBILE (Android Chrome / iOS Safari): the platform ships native
  // SpeechRecognition — on-device or OS-integrated, no third-party
  // service blocking, best accuracy. DESKTOP: record with MediaRecorder
  // and transcribe via OUR OWN /api/twin-voice (Workers AI Whisper) —
  // Google's Web Speech endpoint is unreachable behind adblockers/VPNs.
  // Errors surface as a toast anchored above the MIC button (not the
  // send button) plus a temporary placeholder swap, since the mic is
  // where the action was.
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  // iPadOS 13+ masquerades as desktop Mac in the UA string, but has
  // native SpeechRecognition — catch it via touch points on a "Mac".
  const isIPad = /Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  const useNativeSpeech = !!SpeechRec && (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || isIPad);
  let nativeSpeechBroken = false; // set when native errors fatally; future taps use recording
  const canRecordVoice =
    !!micBtn &&
    !!navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === 'function' &&
    typeof window.MediaRecorder === 'function';

  if (micBtn && (useNativeSpeech || canRecordVoice)) {
    micBtn.hidden = false;

    const setListeningState = (active, keepPlaceholder = false) => {
      isListening = active;
      avatar?.setListening?.(active);
      micBtn.classList.toggle('is-listening', active);
      micBtn.setAttribute('aria-pressed', String(active));
      micBtn.setAttribute('aria-label', active ? 'Stop recording' : 'Ask by voice');
      if (active) {
        clearTimeout(statusNoticeTimer);
        inputField.placeholder = 'Listening... speak now (tap mic to stop)';
      } else if (!keepPlaceholder) {
        inputField.placeholder = defaultPlaceholder;
      }
    };

    // Voice failures use showInputNotice() — the message lives in the
    // chatbox placeholder (4s), never as a floating toast.

    // ── Native speech path (mobile) ──
    let recognition = null;
    let sessionGuard = null;

    const clearSessionGuard = () => {
      if (sessionGuard) {
        clearTimeout(sessionGuard);
        sessionGuard = null;
      }
    };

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
          twin.ask(spoken, { voice: true });
        }
      });
      rec.addEventListener('error', (ev) => {
        clearSessionGuard();
        const code = ev?.error || 'unknown';
        setListeningState(false, true);
        recognition = null;
        inputField.placeholder = defaultPlaceholder;
        // Fatal codes: no point retrying native on this device — remember
        // and route future taps straight to recording.
        if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
          nativeSpeechBroken = true;
        }
        const reasons = {
          'not-allowed': 'mic permission blocked',
          'service-not-allowed': 'mic permission blocked',
          'audio-capture': 'no microphone found',
          'network': 'speech service unreachable — switching to recorder',
          'no-speech': 'no speech heard'
        };
        // Recoverable/transient errors (network, unknown): automatically
        // fall back to recording + our own Whisper endpoint instead of
        // dead-ending. The user just sees the voice session continue.
        if ((code === 'network' || code === 'unknown') && canRecordVoice) {
          nativeSpeechBroken = true;
          showInputNotice('Voice is taking a break — switching to recorder [native speech unavailable]');
          startRecording();
          return;
        }
        showInputNotice(`Voice is taking a break — try typing instead [${reasons[code] || 'voice error'}]`);
      });
      return rec;
    };

    // Watchdog: mobile browsers occasionally never fire end/error after
    // start(). Force-recover so the UI never hangs.
    const armSessionGuard = (rec) => {
      clearSessionGuard();
      sessionGuard = setTimeout(() => {
        try { rec.stop(); } catch { /* ignore */ }
        setTimeout(() => {
          if (isListening) {
            setListeningState(false, true);
            inputField.placeholder = defaultPlaceholder;
            recognition = null;
            showInputNotice('Voice is taking a break — try typing instead [timed out]');
          }
        }, 600);
      }, 12000);
    };

    // ── Recording path (desktop): MediaRecorder → /api/twin-voice ──
    let mediaStream = null;
    let mediaRecorder = null;
    let recordChunks = [];
    let recordStartedAt = 0;
    const MAX_RECORD_MS = 30000; // matches server body cap

    const stopRecordingTracks = () => {
      if (mediaStream) {
        try { mediaStream.getTracks().forEach((t) => t.stop()); } catch { /* ignore */ }
        mediaStream = null;
      }
    };

    const transcribeBlob = async (blob) => {
      const seconds = Math.min(30, Math.max(0.5, (Date.now() - recordStartedAt) / 1000));
      const res = await fetch('/api/twin-voice', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          'X-Audio-Seconds': String(Math.round(seconds * 10) / 10)
        },
        body: blob
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.text) return data.text;
      // Map server errors to short bracket reasons
      const map = {
        'Voice is taking a break today': 'daily voice limit',
        'Voice limit reached': 'daily voice limit',
        'Recording too long': 'recording too long',
        'Voice transcription unavailable': 'transcription off',
        'Voice transcription disabled': 'transcription off',
        'No speech detected': 'no speech heard',
        'Transcription failed': 'service hiccup'
      };
      const raw = String(data.error || 'transcription failed');
      // Server may already embed a short [detail]; use only the detail so
      // the chatbox message never nests brackets.
      const reason = raw.match(/\[([^\]]+)\]/)?.[1]
        || Object.entries(map).find(([k]) => raw.startsWith(k))?.[1]
        || 'service hiccup';
      throw new Error(`Voice is taking a break — try typing instead [${reason}]`);
    };

    const finishRecording = async () => {
      clearSessionGuard();
      const elapsed = Date.now() - recordStartedAt;
      const recorder = mediaRecorder;
      mediaRecorder = null;

      if (!recorder || elapsed < 400) {
        stopRecordingTracks();
        setListeningState(false);
        if (recorder && elapsed >= 150) {
          showInputNotice('Tap once to speak, tap again to send');
        }
        return;
      }

      isTranscribing = true;
      setListeningState(false, true);
      inputField.placeholder = 'Transcribing...';

      const done = await new Promise((resolve) => {
        recorder.onstop = async () => {
          stopRecordingTracks();
          const blob = new Blob(recordChunks, { type: recorder.mimeType || 'audio/webm' });
          recordChunks = [];
          if (blob.size < 1200) {
            resolve({ error: 'No audio captured — speak closer or hold a bit longer' });
            return;
          }
          try {
            resolve(await transcribeBlob(blob));
          } catch (err) {
            resolve({ error: err.message });
          }
        };
        try { recorder.stop(); } catch { resolve(null); }
      });

      isTranscribing = false;
      if (done && typeof done === 'string') {
        const spoken = done.trim().slice(0, 300);
        if (spoken && !twin.isProcessing) {
          voiceReplyPending = true;
          inputField.placeholder = defaultPlaceholder;
          twin.ask(spoken, { voice: true });
          return;
        }
      }
      inputField.placeholder = defaultPlaceholder;
      if (done && typeof done === 'object' && done.error) {
        showInputNotice(done.error);
      }
    };

    const startListening = async () => {
      if (isListening || isRequestingMic || isTranscribing || twin.isProcessing) {
        if (isTranscribing) showInputNotice('Still transcribing — one moment');
        return;
      }
      stopSpeechOutput();
      setExpanded(true);
      inputField.value = '';

      // MOBILE: native speech recognition first (live transcription);
      // if it already proved broken this session, go straight to
      // recording + our own Whisper endpoint.
      if (useNativeSpeech && !nativeSpeechBroken) {
        recognition = createRecognition();
        try {
          setListeningState(true);
          recognition.start();
          armSessionGuard(recognition);
        } catch {
          clearSessionGuard();
          setListeningState(false);
          recognition = null;
          nativeSpeechBroken = true;
          showInputNotice('Voice is taking a break — switching to recorder [mic busy or blocked]');
          startRecording();
        }
        return;
      }

      startRecording();
    };

    const startRecording = async () => {
      if (isListening || isRequestingMic || isTranscribing || twin.isProcessing) return;
      isRequestingMic = true;
      try {
        try {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              channelCount: 1,
              sampleRate: 16000,
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true
            }
          });
        } catch {
          mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        }
      } catch (err) {
        isRequestingMic = false;
        setListeningState(false, true);
        inputField.placeholder = defaultPlaceholder;
        const name = err?.name || '';
        showInputNotice(
          name === 'NotFoundError' || name === 'DevicesNotFoundError'
            ? 'Voice is taking a break — try typing instead [no microphone found]'
            : 'Voice is taking a break — try typing instead [mic permission denied]'
        );
        return;
      }
      isRequestingMic = false;
      // If user closed dock / escaped while permission sheet was open, release immediately
      if (!isExpanded) {
        stopRecordingTracks();
        return;
      }
      try {
        const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';
        const recOpts = mime ? { mimeType: mime, audioBitsPerSecond: 16000 } : { audioBitsPerSecond: 16000 };
        try {
          mediaRecorder = new MediaRecorder(mediaStream, recOpts);
        } catch {
          mediaRecorder = mime ? new MediaRecorder(mediaStream, { mimeType: mime }) : new MediaRecorder(mediaStream);
        }
      } catch {
        stopRecordingTracks();
        setListeningState(false, true);
        inputField.placeholder = defaultPlaceholder;
        showInputNotice('Voice is taking a break — try typing instead [recording unsupported here]');
        return;
      }
      recordChunks = [];
      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size) recordChunks.push(e.data);
      };
      recordStartedAt = Date.now();
      try {
        mediaRecorder.start(250);
      } catch {
        stopRecordingTracks();
        setListeningState(false, true);
        inputField.placeholder = defaultPlaceholder;
        showInputNotice('Voice is taking a break — try typing instead [mic busy or blocked]');
        return;
      }
      setListeningState(true);
      clearSessionGuard();
      sessionGuard = setTimeout(() => {
        if (isListening) finishRecording();
      }, MAX_RECORD_MS);
    };

    const stopListening = () => {
      if (!isListening) return;
      if (recognition) {
        try { recognition.stop(); } catch { setListeningState(false); }
      } else {
        finishRecording();
      }
    };

    finishVoiceSession = stopListening;
    cancelVoiceSession = () => {
      clearSessionGuard();
      isRequestingMic = false;
      if (recognition) {
        const rec = recognition;
        recognition = null;
        try { rec.abort(); } catch { /* ignore */ }
      }
      if (mediaRecorder) {
        const rec = mediaRecorder;
        mediaRecorder = null;
        rec.onstop = () => { recordChunks = []; };
        try { if (rec.state !== 'inactive') rec.stop(); } catch { /* ignore */ }
      }
      stopRecordingTracks();
      recordChunks = [];
      if (isListening) setListeningState(false);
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

  // Click on exchange: navigate internal section links, open contact form, or skip typing
  exchangeBox.addEventListener('click', (e) => {
    const contactBtn = e.target.closest('.tw-open-contact');
    if (contactBtn) {
      e.preventDefault();
      e.stopPropagation();
      document.getElementById('open-contact-btn')?.click();
      return;
    }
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
    if (!next) cancelVoiceSession();
    setExpanded(next);
    if (next) inputField.focus({ preventScroll: true });
    else inputField.blur();
  });

  // Auto-collapse smoothly when user clicks outside the dock
  document.addEventListener('click', (e) => {
    if (!isExpanded) return;
    if (!dockWrapper.contains(e.target)) {
      cancelVoiceSession();
      setExpanded(false);
    }
  });

  // Keyboard shortcuts: "/" focuses & opens chat on hero, "Escape" skips typing, cancels voice, or shrinks dock
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const isTypingInField = tag === 'INPUT' || tag === 'TEXTAREA';

    if (e.key === '/' && !isTypingInField && document.getElementById('home')?.classList.contains('active')) {
      e.preventDefault();
      setExpanded(true);
      inputField.focus();
    } else if (e.key === 'Escape') {
      if (isListening) {
        cancelVoiceSession();
      } else if (twin.isProcessing) {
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

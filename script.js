/* =========================================================================
   VIRTUAL CRICKET STADIUM — VANILLA JAVASCRIPT GAME ENGINE
   Beginner-friendly, cleanly commented code using zero external libraries.
   ========================================================================= */

(() => {
  "use strict";

  // =========================================================================
  // 1. CONFIGURATION CONSTANTS
  // =========================================================================
  const STORAGE_KEY_BEST = "virtual_cricket_best_score_v1";
  const MAX_WICKETS = 5;           // Number of wickets in an innings
  const BALLS_PER_OVER = 6;        // Standard cricket over
  const SWEET_SPOT_DEPTH = 0.90;   // Ideal depth when ball reaches bat zone

  // Perspective pitch endpoints matching CSS clip-path in style.css
  const PITCH_FAR_Y = 42.2;        // Bowler crease Y (% of stage height)
  const PITCH_NEAR_Y = 89.0;       // Batsman crease Y (% of stage height)
  const FAR_STUMPS_Y = 42.6;       // Non-striker & bowler vertical anchor
  const NEAR_BATSMAN_Y = 86.0;     // Striker vertical anchor

  // Different delivery types the computer bowler can generate
  const DELIVERIES = [
    { name: "FAST BALL",     speed: 0.72, bounce: 0.62, onStumps: true,  lineX: 0.0,  swing: 0.0,   height: 1.0 },
    { name: "GOOD LENGTH",   speed: 0.60, bounce: 0.56, onStumps: true,  lineX: -0.6, swing: 0.5,   height: 1.05 },
    { name: "OFF-SPIN",      speed: 0.50, bounce: 0.58, onStumps: true,  lineX: 3.4,  swing: -3.2,  height: 1.1 },
    { name: "LEG-SPIN",      speed: 0.50, bounce: 0.58, onStumps: true,  lineX: -3.0, swing: 2.9,   height: 1.1 },
    { name: "YORKER",        speed: 0.74, bounce: 0.84, onStumps: true,  lineX: 0.4,  swing: 0.0,   height: 0.45 },
    { name: "WIDE OUTSIDE",  speed: 0.58, bounce: 0.52, onStumps: false, lineX: 6.2,  swing: 1.2,   height: 1.15 },
    { name: "BOUNCER",       speed: 0.68, bounce: 0.42, onStumps: false, lineX: -4.2, swing: 0.8,   height: 1.65 }
  ];

  // =========================================================================
  // 2. DOM ELEMENT REFERENCES
  // =========================================================================
  const viewport = document.getElementById("game-viewport");
  const stage = document.getElementById("game-stage");
  const skyFlash = document.getElementById("sky-flash");
  const stadiumStand = document.querySelector(".stadium-stand");
  const scoreboardEl = document.getElementById("stadium-scoreboard");
  const boardMain = document.getElementById("board-main");
  const boardSub = document.getElementById("board-sub");
  const boundaryLine = document.getElementById("boundary-line");
  const grassTuftsEl = document.getElementById("grass-tufts");
  const crowdDotsEl = document.getElementById("crowd-dots");

  // Players & stumps
  const strikerEl = document.getElementById("striker");
  const nonStrikerEl = document.getElementById("non-striker");
  const bowlerEl = document.getElementById("bowler");
  const stumpsNear = document.getElementById("stumps-near");
  const stumpsFar = document.getElementById("stumps-far");
  const pitchMarker = document.getElementById("pitch-marker");
  const fielderEls = Array.from(document.querySelectorAll(".fielder"));

  // Ball & shadow
  const ballEl = document.getElementById("cricket-ball");
  const ballShadowEl = document.getElementById("ball-shadow");

  // FX & banners
  const confettiLayer = document.getElementById("confetti-layer");
  const calloutBanner = document.getElementById("callout-banner");
  const calloutTitle = document.getElementById("callout-title");
  const calloutDesc = document.getElementById("callout-desc");

  // HUD & timing meters
  const timingHud = document.getElementById("timing-hud");
  const deliveryTag = document.getElementById("delivery-tag");
  const timingPointer = document.getElementById("timing-pointer");
  const timingLabel = document.getElementById("timing-label");

  const runHud = document.getElementById("run-hud");
  const runHudText = document.getElementById("run-hud-text");
  const runProgressFill = document.getElementById("run-progress-fill");
  const throwMeterFill = document.getElementById("throw-meter-fill");

  const hudScore = document.getElementById("hud-score");
  const hudOvers = document.getElementById("hud-overs");
  const hudBest = document.getElementById("hud-best");
  const overDotsEl = document.getElementById("over-dots");

  // Buttons
  const btnRotate = document.getElementById("btn-rotate");
  const btnWelcomeRotate = document.getElementById("btn-welcome-rotate");
  const btnSound = document.getElementById("btn-sound");
  const btnPause = document.getElementById("btn-pause");
  const btnRestartTop = document.getElementById("btn-restart-top");
  const btnHit = document.getElementById("btn-hit");
  const btnRun = document.getElementById("btn-run");
  const btnStop = document.getElementById("btn-stop");

  // Overlay screens
  const welcomeScreen = document.getElementById("welcome-screen");
  const pauseScreen = document.getElementById("pause-screen");
  const gameoverScreen = document.getElementById("gameover-screen");
  const oversButtons = Array.from(document.querySelectorAll(".overs-btn"));

  // Overlay fields & buttons
  const welcomeBest = document.getElementById("welcome-best");
  const btnStart = document.getElementById("btn-start");
  const pauseScore = document.getElementById("pause-score");
  const pauseOvers = document.getElementById("pause-overs");
  const btnResume = document.getElementById("btn-resume");
  const btnPauseRestart = document.getElementById("btn-pause-restart");
  const btnPauseReset = document.getElementById("btn-pause-reset");

  const gameoverBadge = document.getElementById("gameover-badge");
  const gameoverTitle = document.getElementById("gameover-title");
  const newRecordBanner = document.getElementById("new-record-banner");
  const finalRuns = document.getElementById("final-runs");
  const finalWickets = document.getElementById("final-wickets");
  const finalOvers = document.getElementById("final-overs");
  const finalSr = document.getElementById("final-sr");
  const finalFours = document.getElementById("final-fours");
  const finalSixes = document.getElementById("final-sixes");
  const gameoverBest = document.getElementById("gameover-best");
  const btnPlayAgain = document.getElementById("btn-play-again");
  const btnHome = document.getElementById("btn-home");
  const btnResetAll = document.getElementById("btn-reset-all");

  // =========================================================================
  // 3. SOUND EFFECTS ENGINE (Pure Web Audio API — no external MP3s needed!)
  // =========================================================================
  const audio = {
    ctx: null,
    muted: false,
    ensure() {
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    },
    tone(freq, endFreq, duration, type = "sine", vol = 0.14) {
      if (this.muted) return;
      this.ensure();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    },
    noise(duration, vol = 0.12, filterFreq = 1200) {
      if (this.muted) return;
      this.ensure();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(filterFreq, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
    },
    batHit(power = 1) {
      this.tone(240 * power, 95, 0.09, "triangle", 0.25);
      this.noise(0.08, 0.18 * power, 1800);
    },
    swingMiss() {
      this.noise(0.14, 0.09, 650);
    },
    stumpsBreak() {
      this.tone(520, 120, 0.16, "square", 0.16);
      this.tone(360, 80, 0.22, "sawtooth", 0.12);
      this.noise(0.24, 0.22, 1500);
    },
    crowdCheer(big = false) {
      const dur = big ? 1.1 : 0.7;
      this.noise(dur, big ? 0.18 : 0.11, big ? 950 : 1100);
      if (big) {
        setTimeout(() => this.tone(523.25, 659.25, 0.18, "triangle", 0.12), 40);
        setTimeout(() => this.tone(659.25, 783.99, 0.22, "triangle", 0.12), 180);
        setTimeout(() => this.tone(783.99, 1046.5, 0.34, "triangle", 0.14), 340);
      } else {
        setTimeout(() => this.tone(440, 587.33, 0.18, "triangle", 0.09), 60);
      }
    },
    runChime() {
      this.tone(587, 880, 0.14, "sine", 0.12);
    }
  };

  // =========================================================================
  // 4. GAME STATE OBJECT
  // =========================================================================
  const fielders = fielderEls.map((el) => ({
    el,
    homeX: parseFloat(el.dataset.homeX),
    homeY: parseFloat(el.dataset.homeY),
    x: parseFloat(el.dataset.homeX),
    y: parseFloat(el.dataset.homeY)
  }));

  const state = {
    phase: "welcome",          // welcome | ready | runup | delivery | shot | outfield | between | paused | gameover
    prevPhase: "ready",        // Saved phase when paused
    maxOvers: 5,
    runs: 0,
    wickets: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    highScore: loadHighScore(),
    thisOver: [],              // Recent ball badges in current over

    phaseTimer: 0,             // Countdown timer for short transitions

    // Current delivery data
    delivery: null,
    ballDepth: 0,              // 0 = bowler hand, 1 = batsman crease, 1.18 = behind stumps
    hasSwung: false,
    ballX: 50,
    ballY: PITCH_FAR_Y,
    ballZ: 0.4,                // Height off the ground (0 = on turf)

    // Ball animation for shots (4 / 6 / Catch / Outfield)
    shot: null,

    // Running between wickets state
    outfield: null,

    // Batsmen physical positions (0 = near crease, 1 = far crease)
    strikerEnd: 0,             // 0 means striker starts near foreground
    runProgress: 0,            // 0..1 crossing progress between ends
    runDirection: 1,           // +1 moving away from current start, -1 returning
    isRunning: false,
    wantExtraRun: false,       // True if player pressed R to keep running
    runsThisBall: 0,

    // Celebration timeout handle
    cheerTimeout: null,
    calloutTimeout: null
  };

  // =========================================================================
  // 5. PERSISTENCE (High Score saved in localStorage)
  // =========================================================================
  function loadHighScore() {
    try {
      const val = parseInt(localStorage.getItem(STORAGE_KEY_BEST), 10);
      return Number.isFinite(val) && val > 0 ? val : 0;
    } catch {
      return 0;
    }
  }

  function saveHighScore(score) {
    try {
      localStorage.setItem(STORAGE_KEY_BEST, String(score));
    } catch {
      // Ignore storage errors in restricted browser modes
    }
  }

  // =========================================================================
  // 6. DECORATIVE STADIUM SETUP (Grass Tufts & Crowd Dots)
  // =========================================================================
  function populateStadiumDecor() {
    // 1. Add flat cartoon grass tufts matching the reference image
    const tuftSpots = [
      [16, 48], [26, 46], [35, 58], [67, 57], [79, 46], [89, 50],
      [12, 74], [21, 78], [76, 72], [88, 76], [28, 30], [74, 28],
      [6, 30], [93, 29], [38, 22], [63, 22]
    ];
    grassTuftsEl.innerHTML = "";
    tuftSpots.forEach(([x, y]) => {
      const tuft = document.createElement("div");
      tuft.className = "grass-tuft";
      tuft.style.left = `${x}%`;
      tuft.style.top = `${y}%`;
      tuft.innerHTML = "<span></span><span></span><span></span>";
      grassTuftsEl.appendChild(tuft);
    });

    // 2. Add colorful tiny spectator dots behind the stickers for fullness
    const colors = ["#ff6b6b", "#ffd43b", "#4bb8ff", "#ffffff", "#2ecc71", "#ff9f43"];
    crowdDotsEl.innerHTML = "";
    for (let i = 0; i < 64; i++) {
      const dot = document.createElement("div");
      dot.className = "crowd-dot";
      // Spread across left & right sides (skip middle scoreboard zone)
      const isLeft = i % 2 === 0;
      const x = isLeft ? (1 + Math.random() * 34) : (65 + Math.random() * 34);
      const y = 8 + Math.random() * 75;
      dot.style.left = `${x}%`;
      dot.style.top = `${y}%`;
      dot.style.background = colors[i % colors.length];
      dot.style.animationDelay = `${(Math.random() * 1.8).toFixed(2)}s`;
      crowdDotsEl.appendChild(dot);
    }
  }

  // =========================================================================
  // 7. VISUAL POSITIONING & RENDER HELPERS
  // =========================================================================
  function formatOvers(totalBalls) {
    const completedOvers = Math.floor(totalBalls / BALLS_PER_OVER);
    const ballsInOver = totalBalls % BALLS_PER_OVER;
    return `${completedOvers}.${ballsInOver}`;
  }

  function updateScoreboardUI(statusText) {
    // Big stadium scoreboard shows "RUNS(BALLS)" just like the reference image!
    boardMain.textContent = `${state.runs}(${state.balls})`;
    if (statusText !== undefined) {
      boardSub.textContent = statusText;
    }

    // Compact HUD
    hudScore.textContent = `${state.runs} / ${state.wickets}`;
    hudOvers.textContent = `${formatOvers(state.balls)} / ${state.maxOvers}`;
    hudBest.textContent = String(state.highScore);
    welcomeBest.textContent = String(state.highScore);

    // Recent ball pills for current over
    overDotsEl.innerHTML = "";
    state.thisOver.forEach((entry) => {
      const pill = document.createElement("span");
      pill.className = `ball-pill ${entry.cls}`;
      pill.textContent = entry.label;
      overDotsEl.appendChild(pill);
    });
  }

  function positionBall(x, y, z, visible = true) {
    state.ballX = x;
    state.ballY = y;
    state.ballZ = z;

    if (!visible) {
      ballEl.style.opacity = "0";
      ballShadowEl.style.opacity = "0";
      return;
    }

    // Calculate perspective scale from Y position
    const depthRatio = Math.max(0, Math.min(1.4, (y - PITCH_FAR_Y) / (PITCH_NEAR_Y - PITCH_FAR_Y)));
    const baseScale = 0.36 + depthRatio * 0.78;
    const heightLift = z * (4.5 + depthRatio * 10); // Visual jump above ground shadow
    const ballScale = baseScale * (1 + Math.min(0.45, z * 0.16));
    const shadowScale = Math.max(0.18, baseScale * (1 - z * 0.12));

    ballEl.style.opacity = "1";
    ballEl.style.left = `${x}%`;
    ballEl.style.top = `${y - heightLift}%`;
    ballEl.style.transform = `translate(-50%, -50%) scale(${ballScale.toFixed(3)})`;

    // Shadow stays pinned on the turf directly below the ball
    ballShadowEl.style.opacity = `${Math.max(0.08, 0.38 - z * 0.08).toFixed(2)}`;
    ballShadowEl.style.left = `${x}%`;
    ballShadowEl.style.top = `${y}%`;
    ballShadowEl.style.transform = `translate(-50%, -50%) scale(${shadowScale.toFixed(3)})`;
  }

  function updateFielderPositions() {
    fielders.forEach((f) => {
      // Slightly scale fielders by depth for natural perspective
      const depth = Math.max(0, Math.min(1, (f.y - 40) / 50));
      const scale = 0.78 + depth * 0.55;
      f.el.style.left = `${f.x}%`;
      f.el.style.top = `${f.y}%`;
      f.el.style.transform = `translate(-50%, -100%) scale(${scale.toFixed(2)})`;
    });
  }

  function resetFielders() {
    fielders.forEach((f) => {
      f.x = f.homeX;
      f.y = f.homeY;
      f.el.classList.remove("running");
    });
    updateFielderPositions();
  }

  // Update both batsmen positions along the pitch during running between wickets
  function updateBatsmenPositions() {
    // p = 0 means batsmen at their starting creases; p = 1 means swapped ends
    const p = state.runProgress;

    // Striker runs from near end -> far end (or back)
    const sDist = state.strikerEnd === 0 ? p : (1 - p);
    const sY = NEAR_BATSMAN_Y + (FAR_STUMPS_Y - NEAR_BATSMAN_Y) * sDist;
    const sX = 41.5 + (47.4 - 41.5) * sDist;
    const sScale = 1.0 - sDist * 0.64;

    // Non-striker runs opposite direction so they visibly CROSS in mid-pitch!
    const nDist = state.strikerEnd === 0 ? (1 - p) : p;
    const nY = NEAR_BATSMAN_Y + (FAR_STUMPS_Y - NEAR_BATSMAN_Y) * nDist;
    const nX = 45.2 + (47.8 - 45.2) * nDist;
    const nScale = 2.05 - nDist * 1.15;

    strikerEl.style.left = `${sX}%`;
    strikerEl.style.top = `${sY}%`;
    strikerEl.style.transform = `translate(-50%, -100%) scale(${sScale.toFixed(3)})`;

    // Swap visual layering when they cross mid-pitch
    strikerEl.style.zIndex = sDist > 0.5 ? "14" : "18";

    nonStrikerEl.style.left = `${nX}%`;
    nonStrikerEl.style.top = `${nY}%`;
    nonStrikerEl.style.transform = `translate(-50%, -100%) scale(${nScale.toFixed(3)})`;
    nonStrikerEl.style.zIndex = nDist > 0.5 ? "14" : "18";

    strikerEl.classList.toggle("running", state.isRunning);
    nonStrikerEl.classList.toggle("running", state.isRunning);
  }

  function resetPlayersForNewBall() {
    state.strikerEnd = 0;
    state.runProgress = 0;
    state.runDirection = 1;
    state.isRunning = false;
    state.wantExtraRun = false;
    state.runsThisBall = 0;

    // Snap striker back to classic foreground batting pose matching reference
    strikerEl.style.left = "41.5%";
    strikerEl.style.top = `${NEAR_BATSMAN_Y}%`;
    strikerEl.style.transform = "translate(-50%, -100%) scale(1)";
    strikerEl.style.zIndex = "18";
    strikerEl.classList.remove("running", "swinging", "swinging-big");

    nonStrikerEl.style.left = "47.5%";
    nonStrikerEl.style.top = `${FAR_STUMPS_Y}%`;
    nonStrikerEl.style.transform = "translate(-50%, -100%) scale(0.88)";
    nonStrikerEl.style.zIndex = "11";
    nonStrikerEl.classList.remove("running");

    bowlerEl.style.left = "52.5%";
    bowlerEl.style.top = `${FAR_STUMPS_Y}%`;
    bowlerEl.style.transform = "translate(-50%, -100%) scale(0.92)";
    bowlerEl.classList.remove("bowling");

    stumpsNear.classList.remove("broken");
    stumpsFar.classList.remove("broken");
    pitchMarker.classList.remove("show");
    timingHud.classList.remove("visible");
    runHud.classList.remove("visible");
    viewport.classList.remove("hide-dock-hint");
    btnRun.classList.remove("pulse-cta");
    btnStop.classList.remove("pulse-cta");
    resetFielders();
  }

  // =========================================================================
  // 8. CELEBRATIONS, CONFETTI, CALLOUTS & CROWD REACTIONS
  // =========================================================================
  function triggerCallout(title, desc, type = "run") {
    calloutBanner.className = `callout-banner type-${type}`;
    calloutTitle.textContent = title;
    calloutDesc.textContent = desc;
    // Force animation restart cleanly
    void calloutBanner.offsetWidth;
    calloutBanner.classList.add("show");
    clearTimeout(state.calloutTimeout);
    state.calloutTimeout = setTimeout(() => {
      calloutBanner.classList.remove("show");
    }, 1350);
  }

  function triggerCrowd(mode, duration = 1800) {
    stadiumStand.classList.remove("cheer-big", "cheer-four", "cheer-out");
    skyFlash.classList.remove("flash-six", "flash-four", "flash-out");
    scoreboardEl.classList.remove("pulse-six", "pulse-four", "pulse-out");
    boundaryLine.classList.remove("glow");
    stage.classList.remove("shake");

    if (mode === "six") {
      stadiumStand.classList.add("cheer-big");
      skyFlash.classList.add("flash-six");
      scoreboardEl.classList.add("pulse-six");
      boundaryLine.classList.add("glow");
      void stage.offsetWidth;
      stage.classList.add("shake");
      spawnConfetti(60, ["#ffd43b", "#ff9f43", "#ffffff", "#4bb8ff", "#ff4757"]);
    } else if (mode === "four") {
      stadiumStand.classList.add("cheer-four");
      skyFlash.classList.add("flash-four");
      scoreboardEl.classList.add("pulse-four");
      boundaryLine.classList.add("glow");
      spawnConfetti(36, ["#5ee7ff", "#4bb8ff", "#2ecc71", "#ffffff", "#ffd43b"]);
    } else if (mode === "out") {
      stadiumStand.classList.add("cheer-out");
      skyFlash.classList.add("flash-out");
      scoreboardEl.classList.add("pulse-out");
      void stage.offsetWidth;
      stage.classList.add("shake");
    }

    clearTimeout(state.cheerTimeout);
    state.cheerTimeout = setTimeout(() => {
      stadiumStand.classList.remove("cheer-big", "cheer-four", "cheer-out");
      skyFlash.classList.remove("flash-six", "flash-four", "flash-out");
      boundaryLine.classList.remove("glow");
    }, duration);
  }

  function spawnConfetti(count, colors) {
    for (let i = 0; i < count; i++) {
      const piece = document.createElement("div");
      piece.className = "confetti-piece";
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty("--drift", `${(Math.random() - 0.5) * 180}px`);
      piece.style.animationDuration = `${1.6 + Math.random() * 1.4}s`;
      piece.style.animationDelay = `${Math.random() * 0.25}s`;
      piece.style.width = `${7 + Math.random() * 7}px`;
      piece.style.height = `${10 + Math.random() * 10}px`;
      confettiLayer.appendChild(piece);
      setTimeout(() => piece.remove(), 3400);
    }
  }

  // Record a ball in the current over pill tracker
  function recordBallResult(label, cls) {
    state.balls += 1;
    state.thisOver.push({ label, cls });
    if (state.thisOver.length > BALLS_PER_OVER) {
      state.thisOver = state.thisOver.slice(-BALLS_PER_OVER);
    }
    if (state.balls % BALLS_PER_OVER === 0) {
      // Clear over dots on the *next* ball nicely after a brief view
      setTimeout(() => {
        if (state.balls % BALLS_PER_OVER === 0 && state.phase !== "gameover") {
          state.thisOver = [];
          updateScoreboardUI();
        }
      }, 1500);
    }
  }

  // =========================================================================
  // 9. OVERLAY & SCREEN MANAGEMENT
  // =========================================================================
  function setOverlay(active) {
    welcomeScreen.classList.toggle("active", active === "welcome");
    pauseScreen.classList.toggle("active", active === "pause");
    gameoverScreen.classList.toggle("active", active === "gameover");
  }

  function startMatch() {
    audio.ensure();
    state.runs = 0;
    state.wickets = 0;
    state.balls = 0;
    state.fours = 0;
    state.sixes = 0;
    state.thisOver = [];
    state.shot = null;
    state.outfield = null;
    confettiLayer.innerHTML = "";

    resetPlayersForNewBall();
    updateScoreboardUI("MATCH ON!");
    setOverlay(null);

    state.phase = "ready";
    state.phaseTimer = 0.75;
    positionBall(52.2, FAR_STUMPS_Y - 1.5, 0.5, true);
    updateControlButtons();
  }

  function togglePause() {
    if (state.phase === "welcome" || state.phase === "gameover") return;

    if (state.phase === "paused") {
      state.phase = state.prevPhase;
      setOverlay(null);
      btnPause.textContent = "⏸";
    } else {
      state.prevPhase = state.phase;
      state.phase = "paused";
      pauseScore.textContent = `${state.runs}/${state.wickets}`;
      pauseOvers.textContent = `${formatOvers(state.balls)} / ${state.maxOvers}`;
      setOverlay("pause");
      btnPause.textContent = "▶";
    }
    updateControlButtons();
  }

  function resetAllData() {
    state.highScore = 0;
    saveHighScore(0);
    state.runs = 0;
    state.wickets = 0;
    state.balls = 0;
    state.fours = 0;
    state.sixes = 0;
    state.thisOver = [];
    state.shot = null;
    state.outfield = null;
    state.phase = "welcome";
    confettiLayer.innerHTML = "";
    resetPlayersForNewBall();
    positionBall(53, 35, 0.9, true); // Iconic resting ball near horizon on welcome
    updateScoreboardUI("READY");
    btnPause.textContent = "⏸";
    setOverlay("welcome");
    updateControlButtons();
  }

  function endMatch(reason) {
    state.phase = "gameover";
    timingHud.classList.remove("visible");
    runHud.classList.remove("visible");
    viewport.classList.remove("hide-dock-hint");

    const isNewBest = state.runs > state.highScore;
    if (isNewBest) {
      state.highScore = state.runs;
      saveHighScore(state.highScore);
    }

    gameoverBadge.textContent = reason;
    gameoverTitle.textContent = state.wickets >= MAX_WICKETS ? "ALL OUT!" : "INNINGS OVER";
    newRecordBanner.classList.toggle("show", isNewBest && state.runs > 0);

    const strikeRate = state.balls > 0 ? Math.round((state.runs / state.balls) * 100) : 0;
    finalRuns.textContent = String(state.runs);
    finalWickets.textContent = `${state.wickets}/${MAX_WICKETS}`;
    finalOvers.textContent = formatOvers(state.balls);
    finalSr.textContent = String(strikeRate);
    finalFours.textContent = String(state.fours);
    finalSixes.textContent = String(state.sixes);
    gameoverBest.textContent = String(state.highScore);

    updateScoreboardUI("FULL TIME");
    setOverlay("gameover");
    updateControlButtons();
    if (isNewBest && state.runs > 0) {
      triggerCrowd("six", 2400);
      audio.crowdCheer(true);
    }
  }

  function checkInningsEnd() {
    const maxBalls = state.maxOvers * BALLS_PER_OVER;
    if (state.wickets >= MAX_WICKETS) {
      endMatch("ALL OUT");
      return true;
    }
    if (state.balls >= maxBalls) {
      endMatch("OVERS COMPLETE");
      return true;
    }
    return false;
  }

  function finishBallAndQueueNext(delay = 1.45) {
    timingHud.classList.remove("visible");
    runHud.classList.remove("visible");
    viewport.classList.remove("hide-dock-hint");
    pitchMarker.classList.remove("show");
    btnRun.classList.remove("pulse-cta");
    btnStop.classList.remove("pulse-cta");
    updateScoreboardUI();
    state.phase = "between";
    state.phaseTimer = delay;
    updateControlButtons();
  }

  // =========================================================================
  // 10. BOWLING & DELIVERY LOGIC
  // =========================================================================
  function startBowlingRunup() {
    resetPlayersForNewBall();
    const pick = DELIVERIES[Math.floor(Math.random() * DELIVERIES.length)];
    state.delivery = { ...pick };
    state.ballDepth = 0;
    state.hasSwung = false;

    state.phase = "runup";
    state.phaseTimer = 0.55;
    bowlerEl.classList.add("bowling");
    boardSub.textContent = pick.name;

    // Show subtle bounce target dot on the pitch before release
    const markerLocalY = ((PITCH_FAR_Y + (PITCH_NEAR_Y - PITCH_FAR_Y) * pick.bounce) - 39) / 61 * 100;
    const markerX = 50 + pick.lineX * 0.55;
    pitchMarker.style.left = `${markerX}%`;
    pitchMarker.style.top = `${markerLocalY}%`;
    pitchMarker.classList.add("show");

    deliveryTag.textContent = pick.onStumps ? `${pick.name} • AT STUMPS` : `${pick.name} • OUTSIDE OFF`;
    timingPointer.style.left = "0%";
    timingLabel.textContent = "Get ready… press SPACE or HIT on gold!";
    timingHud.classList.add("visible");
    viewport.classList.add("hide-dock-hint");

    positionBall(52.2, FAR_STUMPS_Y - 1.5, 0.55, true);
    updateControlButtons();
  }

  // Compute exact 3D position of delivery ball at normalized depth d (0..1.18)
  function getDeliveryBallCoords(d) {
    const del = state.delivery;
    const y = PITCH_FAR_Y + (PITCH_NEAR_Y - PITCH_FAR_Y) * d;

    // Ball curves smoothly from bowler hand toward bounce line, then swings
    let xOffset = 2.2 * (1 - Math.min(1, d * 1.4));
    if (d <= del.bounce) {
      xOffset += del.lineX * (d / del.bounce);
    } else {
      const after = (d - del.bounce) / (1 - del.bounce);
      xOffset += del.lineX + del.swing * after;
    }
    const x = 50 + xOffset;

    // Parabolic bounce arc before and after hitting the pitch
    let z = 0;
    if (d <= del.bounce) {
      const t = d / del.bounce;
      z = (1 - t * t) * 1.25;
    } else {
      const t = (d - del.bounce) / (1.05 - del.bounce);
      z = Math.sin(Math.min(1, t) * Math.PI) * del.height;
    }
    return { x, y, z: Math.max(0.05, z) };
  }

  // =========================================================================
  // 11. PLAYER INPUT ACTIONS (HIT, RUN, STOP)
  // =========================================================================
  function playShot() {
    if (state.phase !== "delivery" || state.hasSwung) return;
    audio.ensure();
    state.hasSwung = true;

    const timingError = Math.abs(state.ballDepth - SWEET_SPOT_DEPTH);

    // Visual bat swing animation
    const isBigSwing = timingError <= 0.14;
    strikerEl.classList.remove("swinging", "swinging-big");
    void strikerEl.offsetWidth;
    strikerEl.classList.add(isBigSwing ? "swinging-big" : "swinging");

    // 1. PERFECT TIMING -> MASSIVE SIX (6)!
    if (timingError <= 0.068) {
      executeBoundaryShot(6);
      return;
    }

    // 2. GREAT TIMING -> CRISP FOUR (4)!
    if (timingError <= 0.145) {
      executeBoundaryShot(4);
      return;
    }

    // 3. POOR / DECENT TIMING -> Outfield hit (1, 2, 3 runs) OR rare catch!
    if (timingError <= 0.285) {
      const isVeryMistimed = timingError >= 0.215;
      // Relatively rare catch (~18% ONLY on very mistimed edges)
      if (isVeryMistimed && Math.random() < 0.18) {
        executeCatchShot();
      } else {
        executeOutfieldShot(timingError);
      }
      return;
    }

    // 4. COMPLETELY EARLY / LATE -> Swing and miss!
    audio.swingMiss();
    timingLabel.textContent = state.ballDepth < SWEET_SPOT_DEPTH ? "TOO EARLY!" : "TOO LATE!";
  }

  function executeBoundaryShot(runs) {
    audio.batHit(runs === 6 ? 1.3 : 1.05);
    timingHud.classList.remove("visible");
    pitchMarker.classList.remove("show");

    const dirX = (Math.random() - 0.5) * 62; // Left or right across ground
    const targetX = Math.max(8, Math.min(92, 50 + dirX));
    const targetY = runs === 6 ? 14 : 38.6; // Six sails way up behind scoreboard!

    state.shot = {
      type: runs === 6 ? "six" : "four",
      startX: state.ballX,
      startY: state.ballY,
      startZ: Math.max(0.4, state.ballZ),
      targetX,
      targetY,
      peakZ: runs === 6 ? 7.5 : 0.85,
      elapsed: 0,
      duration: runs === 6 ? 1.15 : 0.78,
      resolved: false
    };
    state.phase = "shot";
    updateControlButtons();
  }

  function executeCatchShot() {
    audio.batHit(0.75);
    timingHud.classList.remove("visible");
    pitchMarker.classList.remove("show");

    // Pick a fielder near the sky-high mistimed edge
    const chosen = fielders[Math.floor(Math.random() * fielders.length)];
    const catchX = Math.max(10, Math.min(90, chosen.homeX + (Math.random() - 0.5) * 6));
    const catchY = Math.max(41.5, Math.min(54, chosen.homeY + 1.5));

    state.shot = {
      type: "catch",
      fielder: chosen,
      startX: state.ballX,
      startY: state.ballY,
      startZ: Math.max(0.5, state.ballZ),
      targetX: catchX,
      targetY: catchY,
      peakZ: 5.2,
      elapsed: 0,
      duration: 1.15,
      resolved: false
    };
    chosen.el.classList.add("running");
    state.phase = "shot";
    boardSub.textContent = "IN THE AIR…";
    updateControlButtons();
  }

  function executeOutfieldShot(timingError) {
    audio.batHit(0.9);
    timingHud.classList.remove("visible");
    pitchMarker.classList.remove("show");

    // Aim into left or right outfield gap away from stumps
    const side = Math.random() < 0.5 ? -1 : 1;
    // Better (less-poor) hits travel deeper for potential 2 or 3 runs!
    const depthPower = 1 - (timingError / 0.30);
    const targetX = 50 + side * (16 + Math.random() * 28);
    const targetY = 54 - depthPower * 12; // deeper near boundary = longer fielder chase

    // Choose nearest fielder to chase the ball
    let nearest = fielders[0];
    let bestDist = Infinity;
    fielders.forEach((f) => {
      const dist = Math.hypot(f.x - targetX, f.y - targetY);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = f;
      }
    });

    // Dynamic throw timer depends on how deep the ball went
    const ballTravelTime = 0.85;
    const chaseSpeed = 12.5; // % per second (realistic outfield chase so 1-2-3 runs shine!)
    const collectTime = 0.55;

    state.outfield = {
      stage: "rolling",         // rolling | chasing | pickup | throwing
      ballStartX: state.ballX,
      ballStartY: state.ballY,
      ballStartZ: Math.max(0.25, state.ballZ),
      targetX: Math.max(8, Math.min(92, targetX)),
      targetY: Math.max(41.5, Math.min(60, targetY)),
      rollElapsed: 0,
      rollDuration: ballTravelTime,
      fielder: nearest,
      chaseSpeed,
      pickupTimer: collectTime,
      throwElapsed: 0,
      throwDuration: 0.48,
      // Estimated total time until ball hits stumps (used for throw meter bar)
      estTotalTime: Math.max(2.6, ballTravelTime + bestDist / chaseSpeed + collectTime + 0.48),
      totalElapsed: 0
    };

    // Start the first run automatically so "poor shot goes for 1,2,3" feels natural,
    // while R commits to extra runs (2nd/3rd!) and S stops safely at the crease!
    state.isRunning = true;
    state.runDirection = 1;
    state.wantExtraRun = false;
    state.runsThisBall = 0;

    nearest.el.classList.add("running");
    state.phase = "outfield";
    boardSub.textContent = "RUNNING!";
    runHud.classList.add("visible");
    viewport.classList.add("hide-dock-hint");
    runHudText.textContent = "Press R for extra run • S to stay safe!";
    btnRun.classList.add("pulse-cta");
    btnStop.classList.add("pulse-cta");
    updateControlButtons();
  }

  // Keyboard R / RUN button handler
  function commandRun() {
    if (state.phase !== "outfield" || !state.outfield) return;
    audio.ensure();
    if (state.isRunning) {
      // Queue another crossing once current one completes
      state.wantExtraRun = true;
      state.runDirection = 1;
      runHudText.textContent = "Going for ANOTHER RUN! Watch fielder throw!";
    } else {
      // Start running from current safe crease!
      state.isRunning = true;
      state.runDirection = 1;
      state.wantExtraRun = false;
      runHudText.textContent = "Sprinting between wickets! Press S to stop.";
    }
    btnRun.classList.remove("pulse-cta");
  }

  // Keyboard S / STOP button handler
  function commandStop() {
    if (state.phase !== "outfield" || !state.outfield) return;
    audio.ensure();
    state.wantExtraRun = false;
    if (state.isRunning) {
      // If less than halfway across, turn back to starting crease safely.
      // If already past halfway, finish safely into opposite crease and stop!
      if (state.runProgress < 0.48) {
        state.runDirection = -1;
        runHudText.textContent = "Turning back safely to crease!";
      } else {
        state.runDirection = 1;
        runHudText.textContent = "Finishing this run and STOPPING safe!";
      }
    } else {
      runHudText.textContent = "Safe inside the crease!";
    }
    btnStop.classList.remove("pulse-cta");
  }

  function updateControlButtons() {
    const canHit = state.phase === "delivery" && !state.hasSwung;
    const canRunStop = state.phase === "outfield";
    btnHit.disabled = !canHit && state.phase !== "runup";
    btnRun.disabled = !canRunStop;
    btnStop.disabled = !canRunStop;
    btnHit.classList.toggle("pulse-cta", canHit && state.ballDepth > 0.62);
  }

  // =========================================================================
  // 12. MAIN GAME LOOP (requestAnimationFrame with capped dt)
  // =========================================================================
  let lastTimestamp = 0;

  function gameLoop(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    // Cap dt so switching browser tabs never breaks physics
    const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;

    if (state.phase !== "paused") {
      updateSimulation(dt);
    }

    requestAnimationFrame(gameLoop);
  }

  function updateSimulation(dt) {
    switch (state.phase) {
      case "ready":
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
          startBowlingRunup();
        }
        break;

      case "runup":
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
          state.phase = "delivery";
          timingLabel.textContent = "NOW! Press SPACE or HIT on gold!";
          updateControlButtons();
        }
        break;

      case "delivery":
        updateDelivery(dt);
        break;

      case "shot":
        updateShot(dt);
        break;

      case "outfield":
        updateOutfield(dt);
        break;

      case "between":
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
          if (!checkInningsEnd()) {
            startBowlingRunup();
          }
        }
        break;

      default:
        break;
    }
  }

  function updateDelivery(dt) {
    state.ballDepth += state.delivery.speed * dt;
    const { x, y, z } = getDeliveryBallCoords(Math.min(1.2, state.ballDepth));
    positionBall(x, y, z, true);

    // Move timing pointer smoothly so SWEET_SPOT_DEPTH sits right at 50% (center gold zone!)
    const pointerPct = Math.max(0, Math.min(100, (state.ballDepth / (SWEET_SPOT_DEPTH * 2)) * 100));
    timingPointer.style.left = `${pointerPct}%`;
    updateControlButtons();

    // Did the ball reach the stumps/keeper without being hit?
    if (state.ballDepth >= 1.07) {
      timingHud.classList.remove("visible");
      pitchMarker.classList.remove("show");

      if (state.delivery.onStumps) {
        // BOWLED! Wicket falls!
        state.wickets += 1;
        recordBallResult("W", "b-w");
        stumpsNear.classList.add("broken");
        audio.stumpsBreak();
        triggerCrowd("out", 1900);
        triggerCallout("BOWLED!", "Timber! Wicket falls!", "out");
        boardSub.textContent = "BOWLED!";
        positionBall(50, 96.5, 0.25, true);
        finishBallAndQueueNext(2.2);
      } else {
        // Missed outside off -> DOT ball (0 runs)
        recordBallResult("0", "b-0");
        triggerCallout("DOT BALL", state.hasSwung ? "Swing and a miss!" : "Left safely (0 runs)", "run");
        boardSub.textContent = "0 RUNS";
        positionBall(state.ballX, 102, 0.4, false);
        finishBallAndQueueNext(1.3);
      }
    }
  }

  function updateShot(dt) {
    const s = state.shot;
    if (!s) return;
    s.elapsed += dt;
    const t = Math.min(1, s.elapsed / s.duration);

    const x = s.startX + (s.targetX - s.startX) * t;
    const y = s.startY + (s.targetY - s.startY) * t;
    const z = s.startZ * (1 - t) + Math.sin(t * Math.PI) * s.peakZ;

    positionBall(x, y, z, true);

    // If it's a catch, move the assigned fielder under the landing spot
    if (s.type === "catch" && s.fielder) {
      s.fielder.x += (s.targetX - s.fielder.x) * Math.min(1, dt * 6);
      s.fielder.y += (s.targetY - s.fielder.y) * Math.min(1, dt * 6);
      updateFielderPositions();
    }

    if (t >= 1 && !s.resolved) {
      s.resolved = true;
      if (s.type === "six") {
        state.runs += 6;
        state.sixes += 1;
        recordBallResult("6", "b-6");
        audio.crowdCheer(true);
        triggerCrowd("six", 2300);
        triggerCallout("SIX!", "MASSIVE MAXIMUM!", "six");
        boardSub.textContent = "SIX!!";
        positionBall(x, y, z, false);
        finishBallAndQueueNext(2.4);
      } else if (s.type === "four") {
        state.runs += 4;
        state.fours += 1;
        recordBallResult("4", "b-4");
        audio.crowdCheer(false);
        triggerCrowd("four", 1800);
        triggerCallout("FOUR!", "Cracking boundary!", "four");
        boardSub.textContent = "FOUR!";
        finishBallAndQueueNext(1.9);
      } else if (s.type === "catch") {
        state.wickets += 1;
        recordBallResult("W", "b-w");
        if (s.fielder) s.fielder.el.classList.remove("running");
        audio.stumpsBreak();
        triggerCrowd("out", 1900);
        triggerCallout("CAUGHT!", "Mistimed in the air!", "out");
        boardSub.textContent = "CAUGHT OUT!";
        finishBallAndQueueNext(2.2);
      }
      state.shot = null;
    }
  }

  function updateOutfield(dt) {
    const o = state.outfield;
    if (!o) return;
    o.totalElapsed += dt;

    // 1. Update running batsmen between the wickets
    const runSpeed = 0.68; // Crisp full pitch crossing (~1.47s) so singles feel snappy!
    if (state.isRunning) {
      state.runProgress += state.runDirection * runSpeed * dt;

      if (state.runProgress >= 1) {
        // Completed a run!
        state.runProgress = 0;
        state.strikerEnd = 1 - state.strikerEnd;
        state.runs += 1;
        state.runsThisBall += 1;
        audio.runChime();
        boardMain.textContent = `${state.runs}(${state.balls})`;
        boardSub.textContent = `${state.runsThisBall} RUN${state.runsThisBall > 1 ? "S" : ""}!`;

        if (state.wantExtraRun && state.runsThisBall < 3) {
          state.wantExtraRun = false;
          state.runDirection = 1;
          runHudText.textContent = `Completed ${state.runsThisBall}! Running for ${state.runsThisBall + 1}!`;
        } else {
          state.isRunning = false;
          runHudText.textContent = `Safe! ${state.runsThisBall} run(s). Press R for more!`;
        }
      } else if (state.runProgress <= 0) {
        state.runProgress = 0;
        state.isRunning = false;
        runHudText.textContent = "Safely back in crease!";
      }
      updateBatsmenPositions();
    }

    // Update running progress & throw danger meters
    runProgressFill.style.width = `${(state.runProgress * 100).toFixed(1)}%`;
    throwMeterFill.style.width = `${Math.min(100, (o.totalElapsed / o.estTotalTime) * 100).toFixed(1)}%`;

    // 2. Ball rolling + fielder chasing + throwing back to stumps
    const f = o.fielder;
    if (o.stage === "rolling") {
      o.rollElapsed += dt;
      const t = Math.min(1, o.rollElapsed / o.rollDuration);
      const ease = 1 - Math.pow(1 - t, 2);
      const bx = o.ballStartX + (o.targetX - o.ballStartX) * ease;
      const by = o.ballStartY + (o.targetY - o.ballStartY) * ease;
      const bz = o.ballStartZ * (1 - t) + Math.abs(Math.sin(t * Math.PI * 2.5)) * 0.45 * (1 - t);
      positionBall(bx, by, bz, true);

      // Fielder already begins moving toward landing target
      moveFielderToward(f, o.targetX, o.targetY, o.chaseSpeed * dt);

      if (t >= 1) {
        o.stage = "chasing";
      }
    } else if (o.stage === "chasing") {
      const dist = moveFielderToward(f, o.targetX, o.targetY, o.chaseSpeed * dt);
      positionBall(o.targetX, o.targetY, 0.1, true);
      if (dist < 1.6) {
        o.stage = "pickup";
        f.el.classList.remove("running");
      }
    } else if (o.stage === "pickup") {
      o.pickupTimer -= dt;
      positionBall(f.x, f.y - 1.2, 0.35, true);
      if (o.pickupTimer <= 0) {
        o.stage = "throwing";
        o.throwStartX = f.x;
        o.throwStartY = f.y;
        // Throw to foreground stumps
        o.throwTargetX = 50;
        o.throwTargetY = 94.5;
      }
    } else if (o.stage === "throwing") {
      o.throwElapsed += dt;
      const t = Math.min(1, o.throwElapsed / o.throwDuration);
      const bx = o.throwStartX + (o.throwTargetX - o.throwStartX) * t;
      const by = o.throwStartY + (o.throwTargetY - o.throwStartY) * t;
      const bz = 0.6 + Math.sin(t * Math.PI) * 1.4;
      positionBall(bx, by, bz, true);

      if (t >= 1) {
        resolveOutfieldThrow();
      }
    }
  }

  function moveFielderToward(f, tx, ty, step) {
    const dx = tx - f.x;
    const dy = ty - f.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.01) {
      const move = Math.min(dist, step);
      f.x += (dx / dist) * move;
      f.y += (dy / dist) * move;
      updateFielderPositions();
    }
    return dist;
  }

  function resolveOutfieldThrow() {
    state.isRunning = false;
    updateBatsmenPositions();
    throwMeterFill.style.width = "100%";

    // Are batsmen caught stranded mid-pitch when the throw hits stumps?
    const midPitch = state.runProgress > 0.14 && state.runProgress < 0.86;
    if (midPitch) {
      state.wickets += 1;
      recordBallResult("W", "b-w");
      stumpsNear.classList.add("broken");
      audio.stumpsBreak();
      triggerCrowd("out", 1900);
      const extraNote = state.runsThisBall > 0 ? ` (${state.runsThisBall} run counted)` : "Stranded mid-pitch!";
      triggerCallout("RUN OUT!", extraNote, "out");
      boardSub.textContent = "RUN OUT!";
      state.outfield = null;
      finishBallAndQueueNext(2.2);
    } else {
      const r = state.runsThisBall;
      recordBallResult(String(r), r === 0 ? "b-0" : "b-r");
      if (r >= 2) audio.crowdCheer(false);
      triggerCallout(
        r === 0 ? "DOT BALL" : `${r} RUN${r > 1 ? "S" : ""}!`,
        r === 0 ? "Fielded cleanly!" : "Great running between wickets!",
        "run"
      );
      boardSub.textContent = r === 0 ? "0 RUNS" : `${r} RUN${r > 1 ? "S" : ""}`;
      state.outfield = null;
      finishBallAndQueueNext(1.4);
    }
  }

  // =========================================================================
  // 13. EVENT LISTENERS (Keyboard, Mouse, Touch, UI Buttons)
  // =========================================================================
  document.addEventListener("keydown", (e) => {
    const code = e.code;
    if (code === "Space") {
      e.preventDefault();
      if (state.phase === "welcome") {
        startMatch();
      } else if (state.phase === "delivery") {
        playShot();
      }
    } else if (code === "KeyR") {
      if (state.phase === "outfield") {
        e.preventDefault();
        commandRun();
      }
    } else if (code === "KeyS") {
      if (state.phase === "outfield") {
        e.preventDefault();
        commandStop();
      }
    } else if (code === "KeyP" || code === "Escape") {
      togglePause();
    }
  });

  // Tap anywhere on the stadium grass/sky during a delivery for mobile users
  stage.addEventListener("pointerdown", (e) => {
    // Ignore clicks on buttons or overlay cards
    if (e.target.closest("button") || e.target.closest(".overlay-card")) return;
    if (state.phase === "delivery") {
      playShot();
    }
  });

  // On-screen action buttons
  btnHit.addEventListener("click", playShot);
  btnRun.addEventListener("click", commandRun);
  btnStop.addEventListener("click", commandStop);

  // Overs selector on welcome screen
  oversButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      oversButtons.forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      state.maxOvers = parseInt(btn.dataset.overs, 10) || 5;
      updateScoreboardUI();
    });
  });

  // Top toolbar buttons
  let isLandscapeActive = false;

  function updateRotateButtons() {
    if (btnRotate) {
      btnRotate.classList.toggle("active", isLandscapeActive);
      btnRotate.title = isLandscapeActive ? "Switch to Portrait View" : "Switch to Horizontal View";
    }
    if (btnWelcomeRotate) {
      btnWelcomeRotate.textContent = isLandscapeActive ? "↺ PORTRAIT VIEW" : "↻ HORIZONTAL VIEW";
    }
  }

  async function toggleLandscapeMode() {
    // Exit horizontal mode if currently active
    if (isLandscapeActive) {
      isLandscapeActive = false;
      viewport.classList.remove("force-landscape");
      if (screen.orientation && screen.orientation.unlock) {
        try { screen.orientation.unlock(); } catch {}
      }
      if (document.fullscreenElement && document.exitFullscreen) {
        try { await document.exitFullscreen(); } catch {}
      }
      updateRotateButtons();
      return;
    }

    // Try native fullscreen + landscape orientation lock first (Android Chrome)
    let lockedNatively = false;
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock("landscape");
        lockedNatively = true;
      }
    } catch {
      lockedNatively = false;
    }

    // Fallback: smooth CSS 90deg horizontal rotation (works on iOS & all browsers!)
    isLandscapeActive = true;
    if (!lockedNatively && window.innerHeight > window.innerWidth) {
      viewport.classList.add("force-landscape");
    }
    updateRotateButtons();
  }

  // If the user physically rotates their phone into real landscape, don't double-rotate
  window.addEventListener("resize", () => {
    if (viewport.classList.contains("force-landscape") && window.innerWidth > window.innerHeight) {
      viewport.classList.remove("force-landscape");
      isLandscapeActive = false;
      updateRotateButtons();
    }
  });

  if (btnRotate) btnRotate.addEventListener("click", toggleLandscapeMode);
  if (btnWelcomeRotate) btnWelcomeRotate.addEventListener("click", toggleLandscapeMode);

  btnSound.addEventListener("click", () => {
    audio.muted = !audio.muted;
    btnSound.textContent = audio.muted ? "🔇" : "🔊";
  });
  btnPause.addEventListener("click", togglePause);
  btnRestartTop.addEventListener("click", startMatch);

  // Overlay buttons
  btnStart.addEventListener("click", startMatch);
  btnResume.addEventListener("click", togglePause);
  btnPauseRestart.addEventListener("click", startMatch);
  btnPauseReset.addEventListener("click", resetAllData);
  btnPlayAgain.addEventListener("click", startMatch);
  btnHome.addEventListener("click", () => {
    state.phase = "welcome";
    resetPlayersForNewBall();
    positionBall(53, 35, 0.9, true);
    updateScoreboardUI("READY");
    setOverlay("welcome");
    updateControlButtons();
  });
  btnResetAll.addEventListener("click", resetAllData);

  // =========================================================================
  // 14. INITIAL BOOT
  // =========================================================================
  populateStadiumDecor();
  resetPlayersForNewBall();
  positionBall(53, 35, 0.9, true); // Show red ball right in front of stadium wall on load
  updateScoreboardUI("READY");
  updateControlButtons();
  requestAnimationFrame(gameLoop);
})();

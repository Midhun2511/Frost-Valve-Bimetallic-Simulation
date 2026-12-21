/* ==========================================================================
   Frost Valve: Bimetallic Simulation
   Phase 16: Level 5 — Cryogenic Core

   File map
     1. CONFIG & constants
     2. Game state (custom state variables)
     3. Input (keyboard + mouse)
     4. Renderer (responsive canvas, world <-> screen)
     5. Drawing helpers (BimetalStrip + HeatCalc + TutorialSystem)
     6. Environment (cryogenic vault backdrop)
     7. Hazard system (Frost Fracture zones)
     7b. Pressure system (Phase 14)
     7c. Lane visuals (Phase 15)
     8. Levels (base class, registry, manager, FrozenInitiation,
        DualValveChamber, FrostbiteCorridor, ThermalPressureVault,
        CryogenicCore)
     9. Scenes & HUD
    10. Game flow (start / restart / pause / menu)
    11. Main loop & boot
    12. Self-tests (debug only)
   ========================================================================== */

(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     1. CONFIG
     ------------------------------------------------------------------------ */

  const CONFIG = Object.freeze({
    world: { width: 1280, height: 720 },
    step: 1 / 60,
    maxFrame: 0.25,
    maxParticles: 110,
    floorY: 520,
    door: { x: 820, y: 310, r: 210 },
    tempRangeC: { min: -196, max: -40 },
    strip: {
      bendSpeed: 2.2, bendMax: 1.1, bendStep: 0.12,
      heatMin: -1, heatMax: 1, selectRadius: 60, hoverRadius: 70,
    },
    tempScale: { min: 0, max: 100, targetDefault: 60 },
    heat: { increments: 13, tolerance: 0.001 },
    moves: { initial: 12, refundOnExact: 1, warningThreshold: 2, consumeCooldown: 0.18 },
    colors: {
      abyss: '#050d16', hull: '#0c1a28', hullLight: '#16314a',
      ice: '#9be7ff', frost: '#e6f5fb', copper: '#d4824a', steel: '#8da2b3',
      alarm: '#ff6a57',
      pipe: '#1d3d5a', pipeLight: '#2c5a7f', pipeDark: '#0b1a29',
      panel: '#0e2236', panelEdge: '#1a3a55',
      circuit: '#3fa8c9', circuitGlow: '#9be7ff',
      machine: '#1a2f45', machineLight: '#254a68',
      floorTile: '#0f2438', floorDark: '#071525',
      warningStripe: '#d4a84a',
      stripSelected: '#9be7ff', stripHover: '#e6f5fb', stripShadow: '#050d16',
      heatCold: '#4ab8e0', heatWarm: '#d4824a',
      matchGreen: '#4ade80', matchGreenGlow: '#86efac',
      mismatchRed: '#ff6a57', mismatchRedGlow: '#ff9a8a',
      targetMarker: '#fbbf24', targetMarkerGlow: '#fde68a',
      moveNormal: '#9be7ff', moveWarning: '#fbbf24', moveCritical: '#ff6a57',
      moveRefund: '#4ade80', moveConsume: '#ff6a57',
      tutorialBg: 'rgba(8, 20, 34, 0.9)',
      tutorialBorder: 'rgba(155, 231, 255, 0.6)',
      tutorialAccent: '#9be7ff',
      completeGreen: '#4ade80', completeGreenGlow: '#86efac',
      laneA: '#9be7ff', laneB: '#d4824a',
      laneAGlow: 'rgba(155, 231, 255, 0.35)',
      laneBGlow: 'rgba(212, 130, 74, 0.35)',
      lockGray: '#5a6a78', wrongLane: '#ff8a6a',
      sectionA: '#9be7ff', sectionB: '#c4a5ff', sectionC: '#4ade80',
      sectionAGlow: 'rgba(155, 231, 255, 0.28)',
      sectionBGlow: 'rgba(196, 165, 255, 0.28)',
      sectionCGlow: 'rgba(74, 222, 128, 0.28)',
      fractureZone: '#ff5a7a',
      fractureZoneGlow: 'rgba(255, 90, 122, 0.35)',
      fractureFlash: '#ff3a5a',
      zoneSafe: '#4ab8e0',
      zoneSafeGlow: 'rgba(74, 184, 224, 0.32)',
      zoneWarning: '#fbbf24',
      zoneWarningGlow: 'rgba(251, 191, 36, 0.42)',
      zoneDanger: '#ff3a5a',
      zoneDangerGlow: 'rgba(255, 58, 90, 0.55)',
      fractureCrack: '#ffd0dc',
      gapSafe: '#3fd0e0',
      gapSafeGlow: 'rgba(63, 208, 224, 0.30)',
      statusIdle: '#5a6a78',
      statusMatching: '#9be7ff',
      statusReady: '#fbbf24',
      statusLatched: '#4ade80',
      statusFault: '#ff6a57',
      pressureFull: '#4ade80',
      pressureHigh: '#9be7ff',
      pressureMid: '#fbbf24',
      pressureLow: '#ff6a57',
      pressureTrack: 'rgba(63,168,201,0.18)',
      timerNormal: '#9be7ff',
      timerWarning: '#fbbf24',
      timerCritical: '#ff6a57',
      vaultChamber: '#0a1e33',
      vaultChamberEdge: '#1a3a55',
      laneLocked: '#5a6a78',
      pressureMeterBg: 'rgba(5, 13, 22, 0.85)',
      pressureMeterTrack: 'rgba(63, 168, 201, 0.18)',
      pressureMeterEdge: 'rgba(155, 231, 255, 0.45)',
      pressureStabilize: '#86efac',
      resistanceBar: '#c4a5ff',
      resistanceBarGlow: 'rgba(196, 165, 255, 0.45)',
      circuitSuccess: '#4ade80',
      circuitSuccessGlow: 'rgba(74, 222, 128, 0.55)',
      circuitNear: '#fbbf24',
      circuitNearGlow: 'rgba(251, 191, 36, 0.5)',
      circuitFault: '#ff6a57',
      circuitFaultGlow: 'rgba(255, 106, 87, 0.5)',
      laneFrame: 'rgba(155, 231, 255, 0.35)',
      laneFrameActive: '#9be7ff',
      laneHeaderBg: 'rgba(5, 13, 22, 0.82)',
      latchRing: '#86efac',
      latchRingFade: 'rgba(134, 239, 172, 0)',
      latchBannerBg: 'rgba(8, 20, 34, 0.92)',
      hazardEdgeFlash: '#ff3a5a',
      hazardLabel: '#ff8a6a',
      victoryGold: '#fde68a',
      victoryGoldGlow: 'rgba(253, 230, 138, 0.55)',
      victoryBeam: 'rgba(134, 239, 172, 0.75)',
      victoryConfetti: ['#9be7ff', '#d4824a', '#c4a5ff', '#4ade80', '#fbbf24', '#ff6a57'],
      timerBg: 'rgba(8, 20, 34, 0.9)',
      timerEdge: 'rgba(155, 231, 255, 0.45)',
      timerPipFill: '#9be7ff',
      timerPipEmpty: 'rgba(63, 168, 201, 0.18)',
      // Phase 16 additions
      coreGlow: '#63d7ff',
      coreCore: '#e6fbff',
      coreRing: 'rgba(99, 215, 255, 0.55)',
      coreWarning: '#ff8a6a',
      coreCritical: '#ff3a5a',
      laneE: '#f0a5ff',
      laneEGlow: 'rgba(240, 165, 255, 0.34)',
      coreLaneA: '#9be7ff',
      coreLaneB: '#d4824a',
      coreLaneC: '#c4a5ff',
      coreLaneD: '#4ade80',
      coreLaneE: '#f0a5ff',
      coreLaneF: '#fbbf24',
      finalBanner: '#fde68a',
      finalBannerGlow: 'rgba(253, 230, 138, 0.6)',
    },
    font: '"Bahnschrift","DIN Alternate","Arial Narrow","Helvetica Neue",Arial,sans-serif',
    tutorial: { pulseSpeed: 3.5, arrowBob: 6, hintFadeIn: 0.4, hintFadeOut: 0.3 },
    latchAnim: { travelTime: 0.6, doorOpenDelay: 0.35, doorOpenTime: 0.8, confettiCount: 28, activationDuration: 1.2 },
    level2: { moves: 16, latchCount: 2, stripCount: 4, targetTemps: [75, 40] },
    level3: {
      moves: 26, latchCount: 3, stripCount: 6,
      sectionTargetTemps: [60, 80, 35],
      timeLimit: 150,
      fracture: { bendThreshold: 0.82, movePenalty: 2, cooldown: 3.0, warningRatio: 0.68, flashDuration: 0.5, popupDuration: 1.2, maxFractures: 3 },
      corridor: {
        sections: [
          { id: 0, label: 'SECTION A', x: 120, y: 190, w: 300, h: 160, targetTemp: 60 },
          { id: 1, label: 'SECTION B', x: 520, y: 190, w: 300, h: 160, targetTemp: 80 },
          { id: 2, label: 'SECTION C', x: 920, y: 190, w: 300, h: 160, targetTemp: 35 },
        ],
        safeGaps: [
          { x: 430, y: 190, w: 80, h: 160 },
          { x: 830, y: 190, w: 80, h: 160 },
        ],
      },
    },
    hazards: {
      zoneWidth: 70, zoneHeight: 150,
      cycle: { safe: 3.6, warning: 1.6, danger: 2.0, cooldown: 1.4 },
      warningPulseHz: 3.5, warningRingCount: 3, collisionInset: 6,
      crackParticlesPerBurst: 18, crackParticleLife: 0.9, crackParticleSpeed: 90,
      crackParticleGravity: 220, maxCrackParticles: 90,
      warningBeepHz: 660, dangerBeepHz: 880,
      beepDuration: 0.07, beepGain: 0.05, beepMinIntervalMs: 180,
      onFracture: { movePenalty: 2, timePenalty: 6, flashDuration: 0.55, shakeAmp: 10, shakeTime: 0.35, gameOverOnLatchFracture: false },
      safeGapRegenPerSecond: 1.5,
      latchIndicator: { size: 54, gap: 12, y: 628 },
    },
    level4: {
      moves: 28, latchCount: 4, stripCount: 8, laneCount: 4,
      laneTargetTemps: [55, 70, 45, 85],
      laneLabels: ['LANE A', 'LANE B', 'LANE C', 'LANE D'],
      laneColors: ['#9be7ff', '#d4824a', '#c4a5ff', '#4ade80'],
      laneGlows: ['rgba(155,231,255,0.30)', 'rgba(212,130,74,0.30)', 'rgba(196,165,255,0.30)', 'rgba(74,222,128,0.30)'],
      timeLimit: 150,
      pressure: { min: 0, max: 100, warningThreshold: 35, dangerThreshold: 15, pulseHz: 2.5 },
      fracture: { bendThreshold: 0.85, movePenalty: 2, timePenalty: 8, cooldown: 3.2, maxFractures: 3 },
      corridor: {
        lanes: [
          { id: 0, x: 130, y: 170, w: 330, h: 104, targetTemp: 55 },
          { id: 1, x: 130, y: 286, w: 330, h: 104, targetTemp: 70 },
          { id: 2, x: 130, y: 402, w: 330, h: 104, targetTemp: 45 },
          { id: 3, x: 130, y: 518, w: 330, h: 104, targetTemp: 85 },
        ],
      },
    },
    pressure: {
      start: 100, min: 0, max: 100,
      decayPerSecond: 1.2, safetyFloor: 12, hardMin: 8,
      warningThreshold: 35, dangerThreshold: 15, criticalThreshold: 8,
      stabilizeGainPerSecond: 4.5,
      resistance: {
        base: 0.85,
        perStripJitter: [1.0, 1.08, 0.94, 1.12, 0.9, 1.06, 0.96, 1.1],
        pressureScale: 0.55, maxResistance: 1.9,
      },
      hazardModulation: { dangerMin: 0.65, dangerMax: 1.45, warningMin: 0.8, warningMax: 1.3 },
      feedback: { successFlash: 0.9, nearFlash: 0.5, faultFlash: 0.7, tracePulseSpeed: 2.2 },
      stabilize: { ringCount: 3, ringLife: 1.1, ringSpeed: 220, particleCount: 14 },
      UI: { meterX: 20, meterY: 90, meterW: 220, meterH: 18, meterGap: 26, stripResistanceBarW: 60 },
    },
    level4Advanced: {
      laneTargetTemps: [50, 72, 40, 88],
      laneLabels: ['LANE A', 'LANE B', 'LANE C', 'LANE D'],
      laneColors: ['#9be7ff', '#d4824a', '#c4a5ff', '#4ade80'],
      laneGlows: ['rgba(155,231,255,0.34)', 'rgba(212,130,74,0.34)', 'rgba(196,165,255,0.34)', 'rgba(74,222,128,0.34)'],
      initialTemps: [
        [30, 66],
        [52, 86],
        [22, 58],
        [68, 95],
      ],
      moves: 34,
      timeLimit: 165,
      laneFrameInset: 10, laneHeaderHeight: 22, lanePulseHz: 2.4,
      latchAnim: { ringCount: 3, ringLife: 0.9, ringSpeed: 260, beamTravel: 0.45, beamWidth: 5, burstParticles: 16, shakeAmp: 5, shakeTime: 0.22, holdBanner: 0.9 },
      timer: { x: 540, y: 20, w: 200, h: 58, warnRatio: 0.33, criticalRatio: 0.15, pulseHz: 5.5, tickHz: 1.0 },
      pressureWarning: { bannerY: 26, borderPulseHz: 6, tintMaxAlpha: 0.42, lowTintAlpha: 0.2, shakeAmp: 3, shakeTime: 0.18 },
      hazardFeedback: { edgeFlashDuration: 0.45, edgeFlashWidth: 8, labelDuration: 1.1, labelRise: 46, sparkCount: 10, sparkLife: 0.55, sparkSpeed: 150 },
      victory: { duration: 2.6, rings: 5, ringLife: 1.4, ringSpeed: 420, confetti: 90, confettiGravity: 260, bannerFadeIn: 0.4, bannerHold: 1.6, beamDuration: 1.1, doorOpenTime: 1.0 },
    },
    // Phase 16: Level 5 — Cryogenic Core
    level5: {
      // Five lanes arranged around a central cryogenic reactor.
      // Each lane has 2 strips (= 10 strips total) and its own latch.
      laneCount: 5,
      stripCount: 10,
      latchCount: 5,
      moves: 35,
      timeLimit: 180,
      // Unique target heat (temperature) per latch — all distinct.
      laneTargetTemps: [42, 58, 66, 74, 88],
      laneLabels: ['LANE A', 'LANE B', 'LANE C', 'LANE D', 'LANE E'],
      laneColors: ['#9be7ff', '#d4824a', '#c4a5ff', '#4ade80', '#f0a5ff'],
      laneGlows: [
        'rgba(155,231,255,0.34)',
        'rgba(212,130,74,0.34)',
        'rgba(196,165,255,0.34)',
        'rgba(74,222,128,0.34)',
        'rgba(240,165,255,0.34)',
      ],
      // Initial strip temperatures — chosen so each strip needs ≤ 6 steps
      // and total required steps (≈ 28) fits comfortably inside the 35 moves.
      initialTemps: [
        [22, 62],  // Lane A → 42
        [38, 78],  // Lane B → 58
        [46, 86],  // Lane C → 66
        [54, 94],  // Lane D → 74
        [68, 100], // Lane E → 88
      ],
      // Lane layout (five horizontal lanes framing a central reactor core).
      // Core occupies approx x: 520-880, y: 240-480 (drawn in _renderCore).
      corridor: {
        lanes: [
          { id: 0, x: 130, y: 100, w: 340, h: 88, targetTemp: 42 },
          { id: 1, x: 130, y: 194, w: 340, h: 88, targetTemp: 58 },
          { id: 2, x: 130, y: 288, w: 340, h: 88, targetTemp: 66 },
          { id: 3, x: 130, y: 382, w: 340, h: 88, targetTemp: 74 },
          { id: 4, x: 130, y: 476, w: 340, h: 88, targetTemp: 88 },
        ],
      },
      // Multiple cycling frost fracture zones, one per lane.
      hazardZones: [
        { id: 0, sectionId: 0, phaseOffset: 0.0 },
        { id: 1, sectionId: 1, phaseOffset: 1.7 },
        { id: 2, sectionId: 2, phaseOffset: 3.4 },
        { id: 3, sectionId: 3, phaseOffset: 5.1 },
        { id: 4, sectionId: 4, phaseOffset: 6.8 },
      ],
      zoneWidth: 74,
      zoneHeight: 88,
      cycle: { safe: 3.0, warning: 1.4, danger: 1.8, cooldown: 1.2 },
      fracture: {
        bendThreshold: 0.86,
        movePenalty: 2,
        timePenalty: 7,
        cooldown: 3.2,
        maxFractures: 3,
      },
      laneHeaderHeight: 20,
      lanePulseHz: 2.4,
      timer: { x: 540, y: 20, w: 200, h: 58, warnRatio: 0.33, criticalRatio: 0.15, pulseHz: 5.5, tickHz: 1.0 },
      latchAnim: { ringCount: 3, ringLife: 0.9, ringSpeed: 260, beamTravel: 0.45, beamWidth: 5, burstParticles: 16, shakeAmp: 5, shakeTime: 0.22, holdBanner: 0.9 },
      pressureWarning: { bannerY: 26, borderPulseHz: 6, tintMaxAlpha: 0.42, lowTintAlpha: 0.2, shakeAmp: 3, shakeTime: 0.18 },
      hazardFeedback: { edgeFlashDuration: 0.45, edgeFlashWidth: 8, labelDuration: 1.1, labelRise: 46, sparkCount: 10, sparkLife: 0.55, sparkSpeed: 150 },
      victory: { duration: 3.0, rings: 6, ringLife: 1.6, ringSpeed: 460, confetti: 120, confettiGravity: 260, bannerFadeIn: 0.4, bannerHold: 1.9, beamDuration: 1.1, doorOpenTime: 1.2 },
      // Central reactor chamber
      core: {
        cx: 700, cy: 360,
        outerR: 168,
        innerR: 112,
        coreR: 58,
        spinSpeed: 0.18,
        pulseHz: 1.6,
      },
    },
  });

  const reducedMotion = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;

  /* ------------------------------------------------------------------------
     2. GAME STATE
     ------------------------------------------------------------------------ */

  const GameState = Object.freeze({
    BOOT: 'boot', TITLE: 'title', PLAYING: 'playing',
    PAUSED: 'paused', GAME_OVER: 'gameover', LEVEL_COMPLETE: 'levelcomplete',
  });

  function createSession() {
    return {
      time: 0, levelIndex: 0, score: 0, temperature: 0,
      selectedStrip: -1, strips: [], latches: [],
      matchFeedback: null, matchCount: 0,
      movesRemaining: CONFIG.moves.initial, movesMax: CONFIG.moves.initial,
      moveConsumeTimer: 0, movePulse: 0, moveRefundFlash: 0,
      pendingGameOver: false, gameOverReason: null, levelComplete: false,
      tutorialStep: 0, tutorialComplete: false, tutorialDismissed: false,
      tutorialHintTimer: 0, firstSelectionDone: false,
      bendExplained: false, matchExplained: false, refundExplained: false,
      refundPopup: null, latchAnim: null, doorOpenProgress: 0,
      completionAnim: null, activeHint: null,
      activeLaneId: -1, wrongLaneFlash: 0, wrongLaneLatchId: -1,
      latchActivationEffects: [],
      timeRemaining: 0, timeMax: 0,
      fractureCooldowns: {}, fractureFlash: 0,
      fracturePopups: [], fractureEvents: 0,
      hazardZones: [], crackParticles: [],
      fractureShake: 0, fractureShakeAmp: 0,
      fractureCount: 0, fractureBlocked: {},
      latchStatus: [],
      lanePressures: [],
      lanePressureAvg: 0,
      timerFlash: 0,
      lanePressureTargets: [],
      lanePressureDisplay: [],
      pressureAvg: CONFIG.pressure.start,
      pressureDisplay: CONFIG.pressure.start,
      pressureState: 'full',
      pressureFaultTimer: 0,
      pressureStabilizeFx: [],
      circuitFeedback: [],
      resistanceFlash: 0,
      victoryAnim: null,
      hazardEdgeFlash: 0,
      hazardEdgeSide: null,
      hazardLabels: [],
      latchBanners: [],
      timerTickAccum: 0,
      // Phase 16
      corePulse: 0,
      coreSpin: 0,
      coreFaults: 0,
      circuitPanel: [],
    };
  }

  const game = {
    state: GameState.BOOT, session: createSession(),
    debug: false, fps: 0, clock: 0,
    currentLevel: null,
  };

  /* ------------------------------------------------------------------------
     3. INPUT
     ------------------------------------------------------------------------ */

  const Input = {
    keys: new Set(), pressed: new Set(),
    mouse: { x: 0, y: 0, worldX: 0, worldY: 0, down: false, clicked: false, inside: false },
    isDown(code) { return this.keys.has(code); },
    wasPressed(code) { return this.pressed.has(code); },
    endStep() { this.pressed.clear(); this.mouse.clicked = false; },
    clearHeld() { this.keys.clear(); this.mouse.down = false; },
    updateMouse(clientX, clientY) {
      const m = this.mouse; m.x = clientX; m.y = clientY;
      const w = Renderer.toWorld(clientX, clientY);
      m.worldX = w.x; m.worldY = w.y;
    },
  };

  const PREVENT_DEFAULT_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

  function bindInput() {
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const active = document.activeElement;
      const onButton = active && active.tagName === 'BUTTON';
      if (game.state === GameState.PLAYING && PREVENT_DEFAULT_KEYS.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      Input.keys.add(e.code);
      Input.pressed.add(e.code);
      switch (e.code) {
        case 'Enter':
          if (game.state === GameState.TITLE && !onButton) startGame();
          else if (game.state === GameState.GAME_OVER && !onButton) restartGame();
          else if (game.state === GameState.LEVEL_COMPLETE && !onButton) nextLevel();
          break;
        case 'Escape': case 'KeyP': togglePause(); break;
        case 'KeyR':
          if (game.state === GameState.PLAYING || game.state === GameState.PAUSED || game.state === GameState.GAME_OVER) restartGame();
          break;
        case 'KeyE': case 'Space':
          if (game.state === GameState.PLAYING) tryActivateLatch();
          break;
        case 'F3': e.preventDefault(); game.debug = !game.debug; break;
        default: break;
      }
    });
    window.addEventListener('keyup', (e) => Input.keys.delete(e.code));
    window.addEventListener('pointermove', (e) => Input.updateMouse(e.clientX, e.clientY));
    dom.canvas.addEventListener('pointerenter', () => { Input.mouse.inside = true; });
    dom.canvas.addEventListener('pointerleave', () => { Input.mouse.inside = false; });
    dom.canvas.addEventListener('pointerdown', (e) => {
      Input.updateMouse(e.clientX, e.clientY);
      Input.mouse.down = true; Input.mouse.clicked = true;
    });
    window.addEventListener('pointerup', () => { Input.mouse.down = false; });
    window.addEventListener('pointercancel', () => { Input.mouse.down = false; });
    dom.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => { Input.clearHeld(); if (game.state === GameState.PLAYING) pauseGame(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { Input.clearHeld(); if (game.state === GameState.PLAYING) pauseGame(); }
    });
  }

  /* ------------------------------------------------------------------------
     4. RENDERER
     ------------------------------------------------------------------------ */

  const Renderer = {
    canvas: null, ctx: null, dpr: 1, cssWidth: 0, cssHeight: 0,
    scale: 1, offsetX: 0, offsetY: 0,
    view: { left: 0, top: 0, right: CONFIG.world.width, bottom: CONFIG.world.height },
    init(canvas) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d');
      window.addEventListener('resize', () => this.resize()); this.resize();
    },
    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.cssWidth = window.innerWidth; this.cssHeight = window.innerHeight;
      this.canvas.width = Math.max(1, Math.round(this.cssWidth * this.dpr));
      this.canvas.height = Math.max(1, Math.round(this.cssHeight * this.dpr));
      const { width: ww, height: wh } = CONFIG.world;
      this.scale = Math.min(this.cssWidth / ww, this.cssHeight / wh);
      this.offsetX = (this.cssWidth - ww * this.scale) / 2;
      this.offsetY = (this.cssHeight - wh * this.scale) / 2;
      this.view = {
        left: -this.offsetX / this.scale, top: -this.offsetY / this.scale,
        right: (this.cssWidth - this.offsetX) / this.scale,
        bottom: (this.cssHeight - this.offsetY) / this.scale,
      };
    },
    toWorld(clientX, clientY) {
      return { x: (clientX - this.offsetX) / this.scale, y: (clientY - this.offsetY) / this.scale };
    },
    beginWorld() {
      const ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = CONFIG.colors.abyss; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      const s = this.dpr * this.scale;
      ctx.setTransform(s, 0, 0, s, this.offsetX * this.dpr, this.offsetY * this.dpr);
    },
    beginScreen() { this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); },
  };

  /* ------------------------------------------------------------------------
     5. DRAWING HELPERS
     ------------------------------------------------------------------------ */

  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  const HeatCalc = {
    stepToHeat(step) { return (step / (CONFIG.heat.increments - 1)) * 2 - 1; },
    heatToStep(heat) { const norm = (clamp(heat, -1, 1) + 1) / 2; return Math.round(norm * (CONFIG.heat.increments - 1)); },
    isExactMatch(a, b) { return Math.abs(a - b) <= CONFIG.heat.tolerance; },
    heatToTemp(heat) { const { min, max } = CONFIG.tempScale; return Math.round(lerp(min, max, (clamp(heat, -1, 1) + 1) / 2)); },
    tempToHeat(temp) { const { min, max } = CONFIG.tempScale; return clamp(((temp - min) / (max - min)) * 2 - 1, -1, 1); },
    formatClock(seconds) {
      const s = Math.max(0, Math.ceil(seconds)); const m = Math.floor(s / 60); const r = s % 60;
      return `${m}:${r.toString().padStart(2, '0')}`;
    },
  };

  const TutorialSystem = {
    getActiveHint(level) {
      const s = game.session;
      if (s.tutorialComplete || s.tutorialDismissed) return null;
      if (!level || !level.strips) return null;
      if (s.tutorialStep === 0) return { title: 'STEP 1 — SELECT A STRIP', body: 'Click the glowing thermal strip on the left to select it.' };
      if (s.tutorialStep === 1) return { title: 'STEP 2 — BEND TO CHANGE HEAT', body: 'Hold A (left) or D (right) to bend the strip. Bending warms or cools it.' };
      if (s.tutorialStep === 2) return { title: 'STEP 3 — MATCH THE TARGET', body: 'Line up the "Now" bar with the yellow target marker for an exact match.' };
      if (s.tutorialStep === 3) return { title: 'STEP 4 — ACTIVATE THE LATCH', body: 'Press E or Space to activate the latch. Exact matches refund 1 move!' };
      return null;
    },
    renderStripHighlight(ctx, strip) {
      const s = game.session;
      if (s.tutorialComplete || s.tutorialDismissed) return;
      if (s.tutorialStep !== 0 || strip.selected) return;
      const c = CONFIG.colors, t = game.clock;
      const pulse = 0.5 + 0.5 * Math.sin(t * CONFIG.tutorial.pulseSpeed);
      const bob = Math.sin(t * CONFIG.tutorial.pulseSpeed) * CONFIG.tutorial.arrowBob;
      const cx = strip.x + strip.length / 2, cy = strip.y;
      const r = Math.max(strip.length / 2 + 28, 60) + pulse * 8;
      ctx.save();
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.35 + pulse * 0.45})`; ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 30;
      ctx.beginPath(); ctx.ellipse(cx, cy, r, strip.thickness + 26 + pulse * 4, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = `rgba(251, 191, 36, ${0.7 + pulse * 0.3})`;
      const ax = cx, ay = cy - strip.thickness - 40 + bob;
      ctx.beginPath(); ctx.moveTo(ax, ay + 18); ctx.lineTo(ax - 10, ay); ctx.lineTo(ax + 10, ay); ctx.closePath(); ctx.fill();
      ctx.font = `700 13px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillStyle = c.targetMarker; ctx.fillText('CLICK HERE', ax, ay - 6); ctx.restore();
    },
    renderHintPanel(ctx, level) {
      const hint = this.getActiveHint(level); const s = game.session; if (!hint) return;
      const c = CONFIG.colors, panelW = 320, panelH = 74, panelX = 20, panelY = 320;
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * 4);
      s.tutorialHintTimer += 1 / 60;
      const fade = Math.min(1, s.tutorialHintTimer / CONFIG.tutorial.hintFadeIn);
      ctx.save(); ctx.globalAlpha = fade;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.94)'; ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.6 + pulse * 0.3})`; ctx.lineWidth = 2; ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.fillStyle = c.targetMarker; ctx.fillRect(panelX, panelY, 4, panelH);
      ctx.font = `700 12px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = c.targetMarker; ctx.fillText(hint.title, panelX + 14, panelY + 10);
      ctx.font = `500 12px ${CONFIG.font}`; ctx.fillStyle = c.frost;
      this._wrapText(ctx, hint.body, panelX + 14, panelY + 30, panelW - 28, 16);
      ctx.restore();
    },
    renderBendCallout(ctx, strip) {
      const s = game.session;
      if (s.tutorialComplete || s.tutorialDismissed || s.bendExplained || !strip.selected) return;
      const c = CONFIG.colors, t = game.clock, pulse = 0.5 + 0.5 * Math.sin(t * 5);
      const x = strip.x - 150, y = strip.y - 10, w = 130, h = 56;
      ctx.save(); ctx.globalAlpha = 0.9 + pulse * 0.1;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.92)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = `rgba(155, 231, 255, ${0.5 + pulse * 0.3})`; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      ctx.font = `700 10px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = c.ice; ctx.fillText('BENDING = HEAT', x + w / 2, y + 8);
      const arrowY = y + 32;
      const leftAlpha = 0.5 + 0.5 * Math.sin(t * 6), rightAlpha = 0.5 + 0.5 * Math.sin(t * 6 + Math.PI);
      ctx.font = `700 16px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(74, 184, 224, ${leftAlpha})`; ctx.fillText('◀ A', x + 34, arrowY);
      ctx.fillStyle = `rgba(212, 130, 74, ${rightAlpha})`; ctx.fillText('D ▶', x + w - 34, arrowY);
      ctx.restore();
    },
    renderMatchCallout(ctx, strip) {
      const s = game.session;
      if (s.tutorialComplete || s.tutorialDismissed || s.matchExplained || !strip.selected || s.tutorialStep < 2) return;
      const c = CONFIG.colors;
      const temp = HeatCalc.heatToTemp(strip.heat), target = HeatCalc.heatToTemp(strip.targetHeat);
      const diff = Math.abs(temp - target); if (diff > 15) return;
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * 5);
      const x = strip.x + strip.length / 2 - 90, y = strip.y + strip.thickness + 50;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 20, 34, 0.94)'; ctx.fillRect(x, y, 180, 44);
      ctx.strokeStyle = `rgba(74, 222, 128, ${0.5 + pulse * 0.4})`; ctx.lineWidth = 2; ctx.strokeRect(x, y, 180, 44);
      ctx.font = `700 10px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = c.matchGreen; ctx.fillText('EXACT MATCH = +1 MOVE REFUND', x + 90, y + 8);
      ctx.font = `500 10px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.75)';
      ctx.fillText(`Δ ${diff}° — get to 0°`, x + 90, y + 24); ctx.restore();
    },
    _wrapText(ctx, text, x, y, maxWidth, lineHeight) {
      const words = text.split(' '); let line = '', ly = y;
      for (const word of words) {
        const test = line + word + ' ';
        if (ctx.measureText(test).width > maxWidth && line) {
          ctx.fillText(line.trim(), x, ly); line = word + ' '; ly += lineHeight;
        } else line = test;
      }
      if (line) ctx.fillText(line.trim(), x, ly);
    },
  };

  class BimetalStrip {
    constructor({ x, y, length = 300, thickness = 18, segments = 28, id = 0, initialHeat = 0, targetHeat = 0 }) {
      this.x = x; this.y = y; this.length = length; this.thickness = thickness;
      this.segments = segments; this.id = id;
      this.bend = 0; this.targetBend = 0;
      this.heat = initialHeat; this.targetHeat = targetHeat;
      this.selected = false; this.hovered = false;
      this.bendingLeft = false; this.bendingRight = false;
      this.bendVelocity = 0; this.glowIntensity = 0;
      this.matchState = 'none'; this.matchTimer = 0; this.latched = false;
      this.lastBendStep = HeatCalc.heatToStep(initialHeat);
      this._cachedPoints = null; this._bounds = null;
      this.fractured = false; this.fractureTimer = 0;
      this.sectionId = 0; this.laneId = 0; this.localIndex = 0;
      this.resistance = 1;
    }
    setBend(bend) {
      this.bend = clamp(bend, -CONFIG.strip.bendMax, CONFIG.strip.bendMax);
      this.targetBend = this.bend;
      this.heat = clamp(this.bend / CONFIG.strip.bendMax, -1, 1);
      this.lastBendStep = HeatCalc.heatToStep(this.heat);
    }
    setTemperature(t) { this.setBend(clamp(t, -1, 1) * CONFIG.strip.bendMax); }
    startBendLeft() { this.bendingLeft = true; this.bendingRight = false; }
    startBendRight() { this.bendingRight = true; this.bendingLeft = false; }
    stopBending() { this.bendingLeft = false; this.bendingRight = false; }
    setMatchFeedback(type) { this.matchState = type; this.matchTimer = type === 'success' ? 1.2 : 0.8; }
    triggerFracture() { this.fractured = true; this.fractureTimer = 0.6; }
    isExactMatch() { return HeatCalc.isExactMatch(this.heat, this.targetHeat); }
    getStep() { return HeatCalc.heatToStep(this.heat); }
    getTargetStep() { return HeatCalc.heatToStep(this.targetHeat); }
    hasChangedStep() { return this.getStep() !== this.lastBendStep; }
    consumeStep() { this.lastBendStep = this.getStep(); }
    getTipPoint() { const pts = this._points(); return pts[pts.length - 1]; }
    update(dt, canBend = true) {
      if (this.fractureTimer > 0) { this.fractureTimer -= dt; if (this.fractureTimer <= 0) { this.fractureTimer = 0; this.fractured = false; } }
      if (!this.latched && canBend) {
        const speed = CONFIG.strip.bendSpeed / Math.max(0.5, this.resistance);
        if (this.bendingLeft) this.targetBend -= speed * dt;
        if (this.bendingRight) this.targetBend += speed * dt;
        this.targetBend = clamp(this.targetBend, -CONFIG.strip.bendMax, CONFIG.strip.bendMax);
      }
      const stiffness = 180, damping = 18;
      const displacement = this.targetBend - this.bend;
      const springForce = displacement * stiffness, dampForce = -this.bendVelocity * damping;
      this.bendVelocity += (springForce + dampForce) * dt;
      this.bend += this.bendVelocity * dt;
      this.bend = clamp(this.bend, -CONFIG.strip.bendMax, CONFIG.strip.bendMax);
      this.heat = clamp(this.bend / CONFIG.strip.bendMax, -1, 1);
      if (this.matchTimer > 0) { this.matchTimer -= dt; if (this.matchTimer <= 0) { this.matchState = 'none'; this.matchTimer = 0; } }
      this.glowIntensity = 0.5 + 0.5 * Math.sin(game.clock * 3 + this.id * 1.5);
      this._cachedPoints = null; this._bounds = null;
    }
    _points() {
      if (this._cachedPoints) return this._cachedPoints;
      const pts = [{ x: this.x, y: this.y, a: 0 }];
      const ds = this.length / this.segments; let px = this.x, py = this.y;
      for (let i = 0; i < this.segments; i++) {
        const mid = -this.bend * ((i + 0.5) / this.segments);
        px += Math.cos(mid) * ds; py += Math.sin(mid) * ds;
        pts.push({ x: px, y: py, a: -this.bend * ((i + 1) / this.segments) });
      }
      this._cachedPoints = pts; return pts;
    }
    _computeBounds() {
      if (this._bounds) return this._bounds;
      const pts = this._points(); const h = this.thickness / 2;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of pts) {
        const x0 = p.x - Math.sin(p.a) * h, y0 = p.y + Math.cos(p.a) * h;
        const x1 = p.x + Math.sin(p.a) * h, y1 = p.y - Math.cos(p.a) * h;
        minX = Math.min(minX, x0, x1); minY = Math.min(minY, y0, y1);
        maxX = Math.max(maxX, x0, x1); maxY = Math.max(maxY, y0, y1);
      }
      this._bounds = { minX, minY, maxX, maxY }; return this._bounds;
    }
    hitTest(wx, wy) {
      const b = this._computeBounds(); const pad = 12;
      return wx >= b.minX - pad && wx <= b.maxX + pad && wy >= b.minY - pad && wy <= b.maxY + pad;
    }
    render(ctx) {
      const pts = this._points(); const h = this.thickness / 2; const c = CONFIG.colors;
      const heat = clamp(this.heat, -1, 1);
      ctx.save();
      if (this.matchState === 'success') {
        const pulse = 0.5 + 0.5 * Math.sin(game.clock * 12);
        ctx.shadowColor = c.matchGreenGlow; ctx.shadowBlur = 20 + pulse * 20;
        ctx.globalAlpha = 0.6 + pulse * 0.4;
        this._layer(ctx, pts, -h - 6, h + 6); ctx.fillStyle = c.matchGreen; ctx.fill();
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      } else if (this.matchState === 'fail') {
        ctx.shadowColor = c.mismatchRedGlow; ctx.shadowBlur = 16; ctx.globalAlpha = 0.5;
        this._layer(ctx, pts, -h - 4, h + 4); ctx.fillStyle = c.mismatchRed; ctx.fill();
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      }
      if (this.selected || this.hovered) {
        const hc = this.selected ? c.stripSelected : c.stripHover;
        const ha = this.selected ? 0.25 + this.glowIntensity * 0.15 : 0.15;
        ctx.save(); ctx.shadowColor = hc; ctx.shadowBlur = this.selected ? 18 : 10;
        ctx.globalAlpha = ha; this._layer(ctx, pts, -h - 4, h + 4); ctx.fillStyle = hc; ctx.fill(); ctx.restore();
      }
      const heatGlowColor = heat < 0 ? c.heatCold : c.heatWarm;
      ctx.shadowColor = heatGlowColor; ctx.shadowBlur = 8 + Math.abs(heat) * 22;
      this._layer(ctx, pts, -h, 0); ctx.fillStyle = c.steel; ctx.fill();
      this._layer(ctx, pts, 0, h); ctx.fillStyle = c.copper; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = 'rgba(5, 13, 22, 0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
      if (this.bendingLeft || this.bendingRight) {
        const tip = pts[pts.length - 1]; const dir = this.bendingLeft ? -1 : 1;
        ctx.save(); ctx.translate(tip.x, tip.y); ctx.rotate(tip.a + (dir * Math.PI / 2));
        ctx.strokeStyle = c.stripSelected; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, -24);
        ctx.moveTo(-6, -18); ctx.lineTo(0, -24); ctx.lineTo(6, -18); ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = c.hullLight;
      ctx.strokeStyle = this.selected ? c.stripSelected : c.ice; ctx.lineWidth = this.selected ? 3 : 2;
      ctx.beginPath(); ctx.rect(this.x - 26, this.y - h - 14, 26, this.thickness + 28); ctx.fill(); ctx.stroke();
      ctx.fillStyle = this.selected ? c.stripSelected : c.ice;
      ctx.beginPath(); ctx.arc(this.x - 13, this.y - h - 4, 2.5, 0, Math.PI * 2); ctx.arc(this.x - 13, this.y + h + 4, 2.5, 0, Math.PI * 2); ctx.fill();
      this._renderHeatLabel(ctx, pts, heat);
      if (this.selected) {
        ctx.strokeStyle = c.stripSelected; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(this.x - 13, this.y, 22, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      }
      if (this.fractured) {
        ctx.save(); ctx.globalAlpha = 0.65; ctx.strokeStyle = CONFIG.colors.fractureFlash;
        ctx.lineWidth = 3; ctx.setLineDash([8, 4]);
        ctx.beginPath(); pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      }
      ctx.restore();
    }
    _renderHeatLabel(ctx, pts, heat) {
      const c = CONFIG.colors; const tip = pts[pts.length - 1];
      const labelX = tip.x + 16, labelY = tip.y - 10;
      const temp = HeatCalc.heatToTemp(heat), targetTemp = HeatCalc.heatToTemp(this.targetHeat);
      const barW = 70, barH = 10, barX = labelX, barY = labelY;
      ctx.save();
      ctx.fillStyle = 'rgba(5, 13, 22, 0.82)'; ctx.fillRect(barX - 4, barY - 20, barW + 8, barH + 48);
      const fillFrac = (heat + 1) / 2;
      const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      barGrad.addColorStop(0, c.heatCold); barGrad.addColorStop(0.5, c.steel); barGrad.addColorStop(1, c.heatWarm);
      ctx.fillStyle = barGrad; ctx.fillRect(barX, barY, barW * fillFrac, barH);
      const targetFrac = (this.targetHeat + 1) / 2;
      const targetX = barX + barW * targetFrac;
      ctx.strokeStyle = this.isExactMatch() ? c.matchGreen : c.targetMarker; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(targetX, barY - 4); ctx.lineTo(targetX, barY + barH + 4); ctx.stroke();
      ctx.fillStyle = this.isExactMatch() ? c.matchGreen : c.targetMarker;
      ctx.beginPath(); ctx.moveTo(targetX, barY - 4); ctx.lineTo(targetX - 4, barY - 10); ctx.lineTo(targetX + 4, barY - 10); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = this.isExactMatch() ? c.matchGreen : this.matchState === 'fail' ? c.mismatchRed : this.selected ? c.stripSelected : 'rgba(155, 231, 255, 0.5)';
      ctx.lineWidth = this.selected || this.isExactMatch() ? 2 : 1; ctx.strokeRect(barX, barY, barW, barH);
      ctx.font = `600 11px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
      ctx.fillStyle = this.isExactMatch() ? c.matchGreen : this.selected ? c.stripSelected : c.frost;
      ctx.fillText(`Now: ${temp}°`, barX, barY - 4);
      ctx.font = `500 10px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = this.isExactMatch() ? c.matchGreen : c.targetMarker;
      ctx.fillText(`Target: ${targetTemp}°`, barX, barY + barH + 4);
      ctx.font = `500 9px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.6)';
      ctx.fillText(`Step ${this.getStep()}/${this.getTargetStep()}`, barX + barW + 4, barY + barH / 2 - 4);
      const rCfg = CONFIG.pressure.resistance;
      const rNorm = clamp((this.resistance - 1) / (rCfg.maxResistance - 1), 0, 1);
      const rW = CONFIG.pressure.UI.stripResistanceBarW, rH = 4;
      const rX = barX, rY = barY + barH + 20;
      ctx.fillStyle = 'rgba(5, 13, 22, 0.7)'; ctx.fillRect(rX, rY, rW, rH);
      ctx.fillStyle = CONFIG.colors.resistanceBar; ctx.fillRect(rX, rY, rW * rNorm, rH);
      ctx.strokeStyle = CONFIG.colors.resistanceBarGlow; ctx.lineWidth = 1; ctx.strokeRect(rX, rY, rW, rH);
      ctx.font = `500 8px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.6)';
      ctx.fillText(`Resist ×${this.resistance.toFixed(2)}`, rX, rY + rH + 2);
      ctx.restore();
    }
    _layer(ctx, pts, o0, o1) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]; const x = p.x - Math.sin(p.a) * o0, y = p.y + Math.cos(p.a) * o0;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i]; ctx.lineTo(p.x - Math.sin(p.a) * o1, p.y + Math.cos(p.a) * o1);
      }
      ctx.closePath();
    }
  }

  /* ------------------------------------------------------------------------
     6. ENVIRONMENT
     ------------------------------------------------------------------------ */

  const Environment = {
    t: 0, particles: [], pipePulse: 0, machinePhase: 0, circuitPulse: 0, frostGlow: 0,
    seed() {
      const v = Renderer.view; this.particles.length = 0;
      for (let i = 0; i < CONFIG.maxParticles; i++) {
        this.particles.push({
          x: lerp(v.left, v.right, Math.random()), y: lerp(v.top, v.bottom, Math.random()),
          r: 0.8 + Math.random() * 2.2, vy: 6 + Math.random() * 18,
          vx: (Math.random() - 0.5) * 8, sway: 4 + Math.random() * 12,
          phase: Math.random() * Math.PI * 2, alpha: 0.2 + Math.random() * 0.6,
          layer: Math.random() < 0.3 ? 'fg' : 'bg',
        });
      }
    },
    update(dt) {
      this.t += dt; const v = Renderer.view; const speed = reducedMotion ? 0.25 : 1;
      this.pipePulse += dt * 1.8 * speed; this.machinePhase += dt * 0.7 * speed;
      this.circuitPulse += dt * 2.4 * speed; this.frostGlow = 0.5 + 0.5 * Math.sin(this.t * 1.5 * speed);
      for (const p of this.particles) {
        p.y += p.vy * dt * speed;
        p.x += (p.vx + Math.sin(this.t * 0.6 + p.phase) * p.sway) * dt * speed;
        if (p.y > v.bottom + 8) { p.y = v.top - 8; p.x = lerp(v.left, v.right, Math.random()); }
        if (p.x < v.left - 8) p.x = v.right + 8; if (p.x > v.right + 8) p.x = v.left - 8;
      }
    },
    render(ctx, temperature) {
      const v = Renderer.view; const floorY = CONFIG.floorY;
      const vw = v.right - v.left, vh = v.bottom - v.top;
      const heat = clamp((temperature + 1) / 2, 0, 1);
      const wall = ctx.createLinearGradient(0, v.top, 0, floorY);
      wall.addColorStop(0, '#06111e'); wall.addColorStop(0.35, '#0a1a2c');
      wall.addColorStop(0.7, '#0d2033'); wall.addColorStop(1, '#122a40');
      ctx.fillStyle = wall; ctx.fillRect(v.left, v.top, vw, floorY - v.top);
      this._drawWallPanels(ctx, v, floorY);
      this._drawPipe(ctx, v, 55, 14, 0); this._drawPipe(ctx, v, 82, 20, 1); this._drawPipe(ctx, v, 112, 10, 2);
      this._drawCoolingMachines(ctx, v, floorY);
      this._drawCircuitPathways(ctx, v, floorY, heat);
      this._drawThermalControlPanels(ctx, v, floorY, temperature);
      this._drawVaultDoor(ctx, CONFIG.door.x, CONFIG.door.y, CONFIG.door.r, temperature);
      this._drawIndustrialFloor(ctx, v, floorY);
      const edgeGlow = ctx.createLinearGradient(0, floorY - 4, 0, floorY + 4);
      edgeGlow.addColorStop(0, 'rgba(155, 231, 255, 0)');
      edgeGlow.addColorStop(0.5, `rgba(155, 231, 255, ${0.35 + this.frostGlow * 0.15})`);
      edgeGlow.addColorStop(1, 'rgba(155, 231, 255, 0)');
      ctx.fillStyle = edgeGlow; ctx.fillRect(v.left, floorY - 4, vw, 8);
      this._drawParticles(ctx, 'bg');
      this._drawFrostEffects(ctx, v, floorY, vw, vh, heat);
      this._drawParticles(ctx, 'fg');
      const cx = (v.left + v.right) / 2, cy = (v.top + v.bottom) / 2;
      const vig = ctx.createRadialGradient(cx, cy, Math.min(vw, vh) * 0.35, cx, cy, Math.max(vw, vh) * 0.75);
      vig.addColorStop(0, 'rgba(5, 13, 22, 0)'); vig.addColorStop(1, 'rgba(5, 13, 22, 0.75)');
      ctx.fillStyle = vig; ctx.fillRect(v.left, v.top, vw, vh);
    },
    _drawWallPanels(ctx, v, floorY) {
      const panelW = 180, panelH = 160;
      const startX = Math.floor(v.left / panelW) * panelW - panelW, startY = v.top;
      for (let x = startX; x < v.right + panelW; x += panelW) {
        for (let y = startY; y < floorY; y += panelH) {
          const grad = ctx.createLinearGradient(x, y, x + panelW, y + panelH);
          grad.addColorStop(0, '#0b1a2c'); grad.addColorStop(0.5, '#0e2236'); grad.addColorStop(1, '#0a1728');
          ctx.fillStyle = grad; ctx.fillRect(x + 2, y + 2, panelW - 4, panelH - 4);
          ctx.strokeStyle = 'rgba(155, 231, 255, 0.12)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(x + 2, y + panelH - 2); ctx.lineTo(x + 2, y + 2); ctx.lineTo(x + panelW - 2, y + 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
          ctx.beginPath(); ctx.moveTo(x + panelW - 2, y + 2); ctx.lineTo(x + panelW - 2, y + panelH - 2); ctx.lineTo(x + 2, y + panelH - 2); ctx.stroke();
          ctx.fillStyle = 'rgba(155, 231, 255, 0.25)';
          for (const [rx, ry] of [[x + 14, y + 14], [x + panelW - 14, y + 14], [x + 14, y + panelH - 14], [x + panelW - 14, y + panelH - 14]]) {
            ctx.beginPath(); ctx.arc(rx, ry, 2, 0, Math.PI * 2); ctx.fill();
          }
          const frostGrad = ctx.createLinearGradient(x, y + panelH - 30, x, y + panelH);
          frostGrad.addColorStop(0, 'rgba(155, 231, 255, 0)'); frostGrad.addColorStop(1, 'rgba(155, 231, 255, 0.08)');
          ctx.fillStyle = frostGrad; ctx.fillRect(x + 2, y + panelH - 30, panelW - 4, 28);
        }
      }
    },
    _drawPipe(ctx, v, y, h, layerIndex) {
      const c = CONFIG.colors; const pulseOffset = layerIndex * 1.1;
      const pulse = 0.5 + 0.5 * Math.sin(this.pipePulse + pulseOffset);
      const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
      g.addColorStop(0, c.pipeDark); g.addColorStop(0.25, c.pipe); g.addColorStop(0.5, c.pipeLight);
      g.addColorStop(0.75, c.pipe); g.addColorStop(1, c.pipeDark);
      ctx.fillStyle = g; ctx.fillRect(v.left, y - h / 2, v.right - v.left, h);
      ctx.fillStyle = `rgba(230, 245, 251, ${0.25 + pulse * 0.15})`; ctx.fillRect(v.left, y - h / 2, v.right - v.left, 1.5);
      ctx.fillStyle = c.hullLight; const spacing = 260;
      for (let x = Math.floor(v.left / spacing) * spacing + 50; x <= v.right; x += spacing) {
        ctx.fillRect(x, y - h / 2 - 4, 18, h + 8);
        ctx.fillStyle = 'rgba(155, 231, 255, 0.4)';
        ctx.beginPath(); ctx.arc(x + 9, y - h / 2 - 4, 2, 0, Math.PI * 2); ctx.arc(x + 9, y + h / 2 + 4, 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = c.hullLight;
      }
      const pulseX = ((this.pipePulse * 120 + layerIndex * 400) % (v.right - v.left + 200)) + v.left - 100;
      const pulseW = 60 + layerIndex * 20;
      const pulseGrad = ctx.createLinearGradient(pulseX - pulseW, 0, pulseX + pulseW, 0);
      pulseGrad.addColorStop(0, 'rgba(155, 231, 255, 0)');
      pulseGrad.addColorStop(0.5, `rgba(155, 231, 255, ${0.25 + pulse * 0.2})`);
      pulseGrad.addColorStop(1, 'rgba(155, 231, 255, 0)');
      ctx.fillStyle = pulseGrad; ctx.fillRect(pulseX - pulseW, y - h / 2 + 1, pulseW * 2, h - 2);
    },
    _drawCoolingMachines(ctx, v, floorY) {
      const c = CONFIG.colors;
      const machines = [
        { x: 90, y: floorY - 180, w: 130, h: 180, type: 'compressor' },
        { x: 260, y: floorY - 140, w: 100, h: 140, type: 'pump' },
        { x: 1050, y: floorY - 200, w: 140, h: 200, type: 'condenser' },
        { x: 1160, y: floorY - 130, w: 80, h: 130, type: 'pump' },
      ];
      for (const m of machines) {
        const bob = Math.sin(this.machinePhase + m.x * 0.01) * 1.5;
        const mx = m.x, my = m.y + bob;
        const bodyGrad = ctx.createLinearGradient(mx, my, mx + m.w, my + m.h);
        bodyGrad.addColorStop(0, c.machineLight); bodyGrad.addColorStop(0.5, c.machine); bodyGrad.addColorStop(1, '#0e1e30');
        ctx.fillStyle = bodyGrad; ctx.fillRect(mx, my, m.w, m.h);
        ctx.strokeStyle = 'rgba(155, 231, 255, 0.25)'; ctx.lineWidth = 2; ctx.strokeRect(mx, my, m.w, m.h);
        ctx.fillStyle = 'rgba(5, 13, 22, 0.6)';
        for (let i = 0; i < 5; i++) ctx.fillRect(mx + 10 + i * (m.w - 20) / 5, my + 8, (m.w - 20) / 5 - 3, 6);
        for (let i = 0; i < 3; i++) {
          const lightPhase = 0.5 + 0.5 * Math.sin(this.t * 2 + i * 1.5 + m.x * 0.02);
          const lightColor = i === 0 ? `rgba(155, 231, 255, ${0.4 + lightPhase * 0.6})`
            : i === 1 ? `rgba(212, 130, 74, ${0.4 + lightPhase * 0.6})`
            : `rgba(255, 106, 87, ${0.3 + lightPhase * 0.4})`;
          ctx.fillStyle = lightColor; ctx.beginPath(); ctx.arc(mx + 14 + i * 16, my + m.h - 16, 4, 0, Math.PI * 2); ctx.fill();
        }
        if (m.type === 'compressor') {
          const fanX = mx + m.w / 2, fanY = my + m.h * 0.45, fanR = Math.min(m.w, m.h) * 0.28;
          ctx.save(); ctx.translate(fanX, fanY); ctx.rotate(this.machinePhase * 2);
          ctx.strokeStyle = 'rgba(155, 231, 255, 0.35)'; ctx.lineWidth = 3;
          for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(fanR, 0); ctx.stroke(); }
          ctx.restore();
          ctx.fillStyle = c.pipeLight; ctx.beginPath(); ctx.arc(fanX, fanY, 6, 0, Math.PI * 2); ctx.fill();
        } else if (m.type === 'pump') {
          const pistonY = my + 30 + Math.sin(this.machinePhase * 3 + m.x) * 8;
          ctx.fillStyle = 'rgba(155, 231, 255, 0.2)'; ctx.fillRect(mx + m.w * 0.3, pistonY, m.w * 0.4, 12);
          ctx.strokeStyle = c.steel; ctx.lineWidth = 2; ctx.strokeRect(mx + m.w * 0.3, pistonY, m.w * 0.4, 12);
        } else if (m.type === 'condenser') {
          ctx.strokeStyle = 'rgba(155, 231, 255, 0.2)'; ctx.lineWidth = 2;
          for (let i = 0; i < 6; i++) { const cy = my + 40 + i * 22; ctx.beginPath(); ctx.moveTo(mx + 12, cy); ctx.lineTo(mx + m.w - 12, cy); ctx.stroke(); }
        }
        ctx.fillStyle = '#0a1520'; ctx.fillRect(mx - 6, my + m.h - 4, m.w + 12, 8);
        ctx.strokeStyle = 'rgba(155, 231, 255, 0.15)'; ctx.lineWidth = 1; ctx.strokeRect(mx - 6, my + m.h - 4, m.w + 12, 8);
        const frostGrad = ctx.createLinearGradient(mx, my + m.h - 25, mx, my + m.h);
        frostGrad.addColorStop(0, 'rgba(155, 231, 255, 0)'); frostGrad.addColorStop(1, 'rgba(155, 231, 255, 0.15)');
        ctx.fillStyle = frostGrad; ctx.fillRect(mx, my + m.h - 25, m.w, 25);
      }
    },
    _drawCircuitPathways(ctx, v, floorY, heat) {
      const pulse = 0.5 + 0.5 * Math.sin(this.circuitPulse);
      const circuits = [
        { points: [[0, 200], [200, 200], [200, 180], [400, 180], [400, 220], [600, 220]], width: 3 },
        { points: [[0, 260], [150, 260], [150, 240], [350, 240]], width: 2 },
        { points: [[500, 180], [700, 180], [700, 160], [900, 160], [900, 200], [1100, 200]], width: 3 },
        { points: [[600, 260], [800, 260], [800, 240], [1000, 240], [1000, 280], [1200, 280]], width: 2 },
        { points: [[200, 200], [200, 300], [240, 300], [240, 400], [240, floorY]], width: 2 },
        { points: [[700, 180], [700, 280], [740, 280], [740, 380], [740, floorY]], width: 2 },
        { points: [[1000, 240], [1000, 340], [1040, 340], [1040, 440], [1040, floorY]], width: 2 },
        { points: [[400, 220], [400, 300], [450, 300], [450, 350], [500, 350], [500, 400], [500, floorY]], width: 2 },
      ];
      for (let ci = 0; ci < circuits.length; ci++) {
        const circuit = circuits[ci], pts = circuit.points;
        ctx.strokeStyle = 'rgba(10, 25, 40, 0.8)'; ctx.lineWidth = circuit.width + 3; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.beginPath(); pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])); ctx.stroke();
        ctx.strokeStyle = `rgba(63, 168, 201, ${0.4 + pulse * 0.3})`; ctx.lineWidth = circuit.width;
        ctx.beginPath(); pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])); ctx.stroke();
        const pulseT = ((this.circuitPulse * 0.3 + ci * 0.25) % 1);
        const totalLen = pts.reduce((acc, p, i) => {
          if (i === 0) return 0;
          const dx = p[0] - pts[i - 1][0], dy = p[1] - pts[i - 1][1];
          return acc + Math.sqrt(dx * dx + dy * dy);
        }, 0);
        let targetDist = pulseT * totalLen;
        for (let i = 1; i < pts.length; i++) {
          const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1];
          const segLen = Math.sqrt(dx * dx + dy * dy);
          if (targetDist <= segLen) {
            const frac = targetDist / segLen;
            const px = pts[i - 1][0] + dx * frac, py = pts[i - 1][1] + dy * frac;
            ctx.fillStyle = `rgba(155, 231, 255, ${0.6 + pulse * 0.4})`; ctx.beginPath(); ctx.arc(px, py, circuit.width + 1, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = `rgba(155, 231, 255, ${0.15 + pulse * 0.15})`; ctx.beginPath(); ctx.arc(px, py, circuit.width + 6, 0, Math.PI * 2); ctx.fill();
            break;
          }
          targetDist -= segLen;
        }
        for (const [nx, ny] of [pts[0], pts[pts.length - 1]]) {
          ctx.fillStyle = 'rgba(63, 168, 201, 0.6)'; ctx.beginPath(); ctx.arc(nx, ny, 5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(155, 231, 255, 0.3)'; ctx.beginPath(); ctx.arc(nx, ny, 8, 0, Math.PI * 2); ctx.fill();
        }
      }
    },
    _drawThermalControlPanels(ctx, v, floorY, temperature) {
      const panels = [
        { x: 340, y: 280, w: 110, h: 80 }, { x: 580, y: 340, w: 100, h: 75 }, { x: 880, y: 370, w: 120, h: 85 },
      ];
      for (const p of panels) {
        const glow = 0.5 + 0.5 * Math.sin(this.t * 1.8 + p.x * 0.01);
        const heat = clamp((temperature + 1) / 2, 0, 1);
        ctx.fillStyle = 'rgba(8, 20, 34, 0.9)'; ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.strokeStyle = `rgba(155, 231, 255, ${0.3 + glow * 0.3})`; ctx.lineWidth = 2; ctx.strokeRect(p.x, p.y, p.w, p.h);
        ctx.strokeStyle = 'rgba(155, 231, 255, 0.15)'; ctx.lineWidth = 1; ctx.strokeRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8);
        const barX = p.x + 10, barY = p.y + 12, barW = p.w - 20, barH = 8;
        ctx.fillStyle = 'rgba(5, 13, 22, 0.8)'; ctx.fillRect(barX, barY, barW, barH);
        const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        barGrad.addColorStop(0, CONFIG.colors.ice); barGrad.addColorStop(0.5, CONFIG.colors.steel); barGrad.addColorStop(1, CONFIG.colors.copper);
        ctx.fillStyle = barGrad; ctx.fillRect(barX, barY, barW * heat, barH);
        ctx.strokeStyle = 'rgba(155, 231, 255, 0.4)'; ctx.lineWidth = 1; ctx.strokeRect(barX, barY, barW, barH);
        for (let i = 0; i < 3; i++) {
          const cx = p.x + 16 + i * 18, cy = p.y + p.h - 16;
          const on = (i === 0) || (i === 1 && heat > 0.3) || (i === 2 && heat > 0.7);
          ctx.fillStyle = on ? `rgba(155, 231, 255, ${0.5 + glow * 0.4})` : 'rgba(63, 168, 201, 0.2)';
          ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = `rgba(155, 231, 255, ${0.3 + glow * 0.2})`; ctx.lineWidth = 1.5;
        ctx.beginPath(); const gx = p.x + p.w - 40, gy = p.y + 24;
        for (let i = 0; i < 8; i++) { const px = gx + i * 4; const py = gy + 10 + Math.sin(this.t * 2 + i * 0.8 + p.x) * 5; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
        ctx.stroke();
        ctx.fillStyle = `rgba(155, 231, 255, ${0.2 + glow * 0.3})`; ctx.fillRect(p.x + p.w - 16, p.y + p.h - 20, 8, 8);
      }
    },
    _drawIndustrialFloor(ctx, v, floorY) {
      const floor = ctx.createLinearGradient(0, floorY, 0, v.bottom);
      floor.addColorStop(0, CONFIG.colors.floorTile); floor.addColorStop(0.4, '#0b1e30'); floor.addColorStop(1, '#040c14');
      ctx.fillStyle = floor; ctx.fillRect(v.left, floorY, v.right - v.left, v.bottom - floorY);
      const vpx = CONFIG.world.width / 2, vpy = 330;
      const spread = (v.bottom - vpy) / (floorY - vpy);
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.1)'; ctx.lineWidth = 1;
      for (let k = 1; k <= 8; k++) { const y = floorY + (v.bottom - floorY) * Math.pow(k / 8, 2); ctx.beginPath(); ctx.moveTo(v.left, y); ctx.lineTo(v.right, y); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.08)';
      for (let i = -40; i <= 40; i++) {
        const xTop = vpx + i * 70; const xBottom = vpx + (xTop - vpx) * spread;
        ctx.beginPath(); ctx.moveTo(xTop, floorY); ctx.lineTo(xBottom, v.bottom); ctx.stroke();
      }
      const gratingY = floorY + 30, gratingH = 40;
      ctx.fillStyle = 'rgba(5, 13, 22, 0.5)'; ctx.fillRect(v.left, gratingY, v.right - v.left, gratingH);
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.12)'; ctx.lineWidth = 2;
      for (let x = Math.floor(v.left / 20) * 20; x < v.right; x += 20) { ctx.beginPath(); ctx.moveTo(x, gratingY); ctx.lineTo(x, gratingY + gratingH); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.2)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(v.left, gratingY); ctx.lineTo(v.right, gratingY); ctx.moveTo(v.left, gratingY + gratingH); ctx.lineTo(v.right, gratingY + gratingH); ctx.stroke();
      const stripeY = floorY + 8, stripeH = 6;
      for (let x = Math.floor(v.left / 40) * 40; x < v.right; x += 40) {
        ctx.fillStyle = (Math.floor(x / 40) % 2 === 0) ? 'rgba(212, 168, 74, 0.25)' : 'rgba(5, 13, 22, 0.3)';
        ctx.fillRect(x, stripeY, 40, stripeH);
      }
      ctx.fillStyle = 'rgba(155, 231, 255, 0.03)'; ctx.fillRect(v.left, floorY + 60, v.right - v.left, 2); ctx.fillRect(v.left, floorY + 100, v.right - v.left, 1);
    },
    _drawParticles(ctx, layer) {
      const c = CONFIG.colors;
      for (const p of this.particles) {
        if (p.layer !== layer) continue;
        const twinkle = reducedMotion ? 1 : 0.6 + 0.4 * Math.sin(this.t * 2.5 + p.phase);
        const sizeBoost = layer === 'fg' ? 1.5 : 1;
        ctx.globalAlpha = p.alpha * twinkle * (layer === 'fg' ? 0.8 : 0.6);
        ctx.fillStyle = layer === 'fg' ? c.frost : c.ice;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * sizeBoost, 0, Math.PI * 2); ctx.fill();
        if (layer === 'fg') { ctx.globalAlpha = p.alpha * twinkle * 0.15; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    },
    _drawFrostEffects(ctx, v, floorY, vw, vh, heat) {
      const glow = this.frostGlow;
      const mistGrad = ctx.createLinearGradient(0, floorY - 40, 0, floorY + 20);
      mistGrad.addColorStop(0, 'rgba(155, 231, 255, 0)');
      mistGrad.addColorStop(0.5, `rgba(155, 231, 255, ${0.04 + glow * 0.03})`);
      mistGrad.addColorStop(1, 'rgba(155, 231, 255, 0)');
      ctx.fillStyle = mistGrad; ctx.fillRect(v.left, floorY - 40, vw, 60);
      const crystalPositions = [
        [v.left + 20, floorY - 15], [v.left + 90, floorY - 10], [v.right - 30, floorY - 12], [v.right - 110, floorY - 8],
        [CONFIG.door.x - CONFIG.door.r - 15, CONFIG.door.y + 50], [CONFIG.door.x + CONFIG.door.r + 15, CONFIG.door.y - 30],
      ];
      for (let i = 0; i < crystalPositions.length; i++) {
        const [cx, cy] = crystalPositions[i];
        const crystalGlow = 0.3 + 0.3 * Math.sin(this.t * 1.2 + i * 1.7);
        ctx.save(); ctx.translate(cx, cy);
        ctx.strokeStyle = `rgba(155, 231, 255, ${crystalGlow})`; ctx.lineWidth = 1.5;
        for (let a = 0; a < 6; a++) { const angle = (a / 6) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(angle) * 10, Math.sin(angle) * 10); ctx.stroke(); }
        ctx.fillStyle = `rgba(155, 231, 255, ${crystalGlow * 0.4})`; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      const doorGlow = ctx.createRadialGradient(CONFIG.door.x, CONFIG.door.y, CONFIG.door.r * 0.8, CONFIG.door.x, CONFIG.door.y, CONFIG.door.r * 1.4);
      doorGlow.addColorStop(0, `rgba(155, 231, 255, ${0.04 + glow * 0.03})`); doorGlow.addColorStop(1, 'rgba(155, 231, 255, 0)');
      ctx.fillStyle = doorGlow; ctx.beginPath(); ctx.arc(CONFIG.door.x, CONFIG.door.y, CONFIG.door.r * 1.4, 0, Math.PI * 2); ctx.fill();
    },
    _drawVaultDoor(ctx, cx, cy, r, temperature) {
      const c = CONFIG.colors; ctx.save();
      const frame = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r);
      frame.addColorStop(0, '#12293f'); frame.addColorStop(0.7, '#0e2035'); frame.addColorStop(1, '#0a1725');
      ctx.fillStyle = frame; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.45)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.12)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(cx, cy, r - 12, 0, Math.PI * 2); ctx.stroke();
      const boltCount = 16; const spin = reducedMotion ? 0 : this.t * 0.03;
      ctx.fillStyle = c.steel;
      for (let i = 0; i < boltCount; i++) {
        const a = spin + (i / boltCount) * Math.PI * 2;
        const bx = cx + Math.cos(a) * (r - 22), by = cy + Math.sin(a) * (r - 22);
        ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(155, 231, 255, 0.3)'; ctx.beginPath(); ctx.arc(bx - 1.5, by - 1.5, 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = c.steel;
      }
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.2)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(cx, cy, r - 56, 0, Math.PI * 2); ctx.stroke();
      const dial = ctx.createRadialGradient(cx, cy, 10, cx, cy, r - 66);
      dial.addColorStop(0, '#0b1d2f'); dial.addColorStop(0.6, '#071422'); dial.addColorStop(1, '#040d16');
      ctx.fillStyle = dial; ctx.beginPath(); ctx.arc(cx, cy, r - 66, 0, Math.PI * 2); ctx.fill();
      const heat = clamp((temperature + 1) / 2, 0, 1);
      ctx.strokeStyle = heat < 0.5 ? c.ice : c.copper; ctx.globalAlpha = 0.55; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, cy, r - 84, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * heat); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = c.hullLight; ctx.beginPath(); ctx.arc(cx, cy, 28, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.3)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = c.steel; ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    },
  };

  /* ------------------------------------------------------------------------
     7. HAZARD SYSTEM
     ------------------------------------------------------------------------ */

  const HazardSystem = {
    zones: [], initialized: false, total: 0,
    _ctx: null, _lastBeep: 0,
    init(customZones = null, cycleCfg = null) {
      const cfg = CONFIG.hazards;
      const cyc = cycleCfg || cfg.cycle;
      const total = cyc.safe + cyc.warning + cyc.danger + cyc.cooldown;
      this.total = total;
      this.cycle = cyc;
      if (Array.isArray(customZones) && customZones.length) {
        this.zones = customZones.map((z, i) => ({
          id: z.id ?? i,
          sectionId: z.sectionId ?? i,
          phaseOffset: z.phaseOffset ?? (total * i) / customZones.length,
          x: 0, y: 0,
          w: z.w ?? cfg.zoneWidth,
          h: z.h ?? cfg.zoneHeight,
          state: 'safe', progress: 0,
        }));
      } else {
        this.zones = [
          { id: 0, sectionId: 0, phaseOffset: 0,              x: 0, y: 0, w: cfg.zoneWidth, h: cfg.zoneHeight, state: 'safe', progress: 0 },
          { id: 1, sectionId: 1, phaseOffset: total / 3,      x: 0, y: 0, w: cfg.zoneWidth, h: cfg.zoneHeight, state: 'safe', progress: 0 },
          { id: 2, sectionId: 2, phaseOffset: (total * 2) / 3, x: 0, y: 0, w: cfg.zoneWidth, h: cfg.zoneHeight, state: 'safe', progress: 0 },
          { id: 3, sectionId: 3, phaseOffset: total / 2,      x: 0, y: 0, w: cfg.zoneWidth, h: cfg.zoneHeight, state: 'safe', progress: 0 },
        ];
      }
      this.initialized = true;
    },
    reset() { this.initialized = false; this.zones = []; },
    anyDanger() { return this.zones.some(z => z.state === 'danger'); },
    syncToSections(sections) {
      if (!this.initialized) this.init();
      for (const z of this.zones) {
        const sec = sections.find(s => s.id === z.sectionId);
        if (!sec) continue;
        z.x = sec.x + (sec.w - z.w) / 2;
        z.y = sec.y + (sec.h - z.h) / 2;
      }
    },
    advance(zone, dt, clock, speedMult = 1) {
      const cyc = this.cycle || CONFIG.hazards.cycle;
      const warnDur = cyc.warning * speedMult;
      const dangerDur = cyc.danger * speedMult;
      const total = cyc.safe + warnDur + dangerDur + cyc.cooldown;
      const t = (clock + zone.phaseOffset) % total;
      let state, progress;
      if (t < cyc.safe) { state = 'safe'; progress = t / cyc.safe; }
      else if (t < cyc.safe + warnDur) { state = 'warning'; progress = (t - cyc.safe) / warnDur; }
      else if (t < cyc.safe + warnDur + dangerDur) { state = 'danger'; progress = (t - cyc.safe - warnDur) / dangerDur; }
      else { state = 'cooldown'; progress = (t - cyc.safe - warnDur - dangerDur) / cyc.cooldown; }
      const prev = zone.state; zone.state = state; zone.progress = progress;
      return { state, progress, changed: prev !== state, prev };
    },
    update(dt, clock, sections, strips, session) {
      if (!this.initialized) this.init();
      this.syncToSections(sections);
      const pAvg = game.session.pressureAvg ?? 100;
      const hm = CONFIG.pressure.hazardModulation;
      const pNorm = clamp(1 - pAvg / 100, 0, 1);
      const dangerMult = lerp(hm.dangerMin, hm.dangerMax, pNorm);
      for (const z of this.zones) {
        const info = this.advance(z, dt, clock, dangerMult);
        if (info.changed) {
          if (info.state === 'warning') this._beep(CONFIG.hazards.warningBeepHz);
          if (info.state === 'danger') this._beep(CONFIG.hazards.dangerBeepHz);
        }
      }
      const inset = CONFIG.hazards.collisionInset;
      // Per-level fracture configuration
      let fractureCfg, penalty;
      if (game.session.levelIndex === 4) {
        fractureCfg = CONFIG.level5.fracture;
        penalty = { move: fractureCfg.movePenalty, time: fractureCfg.timePenalty };
      } else if (game.session.levelIndex === 3) {
        fractureCfg = CONFIG.level4.fracture;
        penalty = { move: CONFIG.level4.fracture.movePenalty, time: CONFIG.level4.fracture.timePenalty };
      } else {
        fractureCfg = CONFIG.level3.fracture;
        penalty = { move: CONFIG.hazards.onFracture.movePenalty, time: CONFIG.hazards.onFracture.timePenalty };
      }
      for (const strip of strips) {
        if (strip.latched) continue;
        if ((session.fractureBlocked[strip.id] || 0) > 0) continue;
        const sb = strip._computeBounds();
        const sLeft = sb.minX + inset, sRight = sb.maxX - inset;
        const sTop = sb.minY + inset, sBot = sb.maxY - inset;
        const overBent = Math.abs(strip.bend) > fractureCfg.bendThreshold * CONFIG.strip.bendMax;
        for (const z of this.zones) {
          if (z.state !== 'danger') continue;
          if (z.sectionId !== strip.sectionId) continue;
          const overlapX = sLeft < z.x + z.w && sRight > z.x;
          const overlapY = sTop < z.y + z.h && sBot > z.y;
          if (overlapX && overlapY && overBent) { this._fracture(strip, z, session, fractureCfg, penalty); break; }
        }
      }
      for (const id in session.fractureBlocked) {
        if (session.fractureBlocked[id] > 0) session.fractureBlocked[id] = Math.max(0, session.fractureBlocked[id] - dt);
      }
      if (session.fractureShake > 0) session.fractureShake = Math.max(0, session.fractureShake - dt);
    },
    _fracture(strip, zone, session, fractureCfg, penalty) {
      const oc = CONFIG.hazards.onFracture;
      session.fractureCount++;
      session.fractureBlocked[strip.id] = fractureCfg.cooldown;
      session.movesRemaining = Math.max(0, session.movesRemaining - penalty.move);
      if (session.timeMax > 0) session.timeRemaining = Math.max(0, session.timeRemaining - penalty.time);
      session.fractureFlash = fractureCfg.flashDuration || oc.flashDuration;
      session.fractureShake = oc.shakeTime;
      session.fractureShakeAmp = oc.shakeAmp;
      session.fractureEvents++;
      strip.triggerFracture();
      this._emitCrackParticles(zone, session);
      this._playFractureSound();
      if (oc.gameOverOnLatchFracture) { session.gameOverReason = 'fracture'; setState(GameState.GAME_OVER); return; }
      if (session.fractureCount >= fractureCfg.maxFractures) {
        session.gameOverReason = 'fracture_limit'; setState(GameState.GAME_OVER); return;
      }
      if (session.movesRemaining <= 0 && !session.levelComplete) {
        const allDone = (game.currentLevel?.latches || []).every(l => l.activated);
        if (!allDone) { session.gameOverReason = 'out_of_moves'; setState(GameState.GAME_OVER); }
      }
    },
    _emitCrackParticles(zone, session) {
      const cfg = CONFIG.hazards;
      const cx = zone.x + zone.w / 2, cy = zone.y + zone.h / 2;
      const count = cfg.crackParticlesPerBurst;
      for (let i = 0; i < count; i++) {
        if (session.crackParticles.length >= cfg.maxCrackParticles) session.crackParticles.shift();
        const ang = (Math.PI * 2) * (i / count) + Math.random() * 0.35;
        const spd = cfg.crackParticleSpeed * (0.5 + Math.random() * 0.7);
        session.crackParticles.push({
          x: cx + Math.cos(ang) * 6, y: cy + Math.sin(ang) * 6,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 30,
          life: cfg.crackParticleLife * (0.7 + Math.random() * 0.5),
          maxLife: cfg.crackParticleLife,
          size: 2 + Math.random() * 2.5,
          color: Math.random() < 0.5 ? CONFIG.colors.fractureCrack : CONFIG.colors.fractureFlash,
        });
      }
    },
    updateParticles(dt, session) {
      const g = CONFIG.hazards.crackParticleGravity;
      for (let i = session.crackParticles.length - 1; i >= 0; i--) {
        const p = session.crackParticles[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += g * dt; p.vx *= 0.98; p.life -= dt;
        if (p.life <= 0) session.crackParticles.splice(i, 1);
      }
    },
    renderZones(ctx, clock) {
      if (!this.initialized) this.init();
      const cfg = CONFIG.hazards, pulseHz = cfg.warningPulseHz;
      for (const z of this.zones) {
        const st = z.state;
        const pulse = 0.5 + 0.5 * Math.sin(clock * pulseHz + z.id * 1.7);
        let fillA, stroke, glow, label;
        if (st === 'safe') { fillA = 0.05; stroke = CONFIG.colors.zoneSafe; glow = CONFIG.colors.zoneSafeGlow; label = 'SAFE'; }
        else if (st === 'warning') { fillA = 0.14 + pulse * 0.12; stroke = CONFIG.colors.zoneWarning; glow = CONFIG.colors.zoneWarningGlow; label = '⚠ WARNING'; }
        else if (st === 'danger') { fillA = 0.28 + pulse * 0.18; stroke = CONFIG.colors.zoneDanger; glow = CONFIG.colors.zoneDangerGlow; label = '☠ FRACTURE'; }
        else { fillA = 0.04; stroke = CONFIG.colors.lockGray; glow = 'rgba(90,106,120,0.25)'; label = 'COOLDOWN'; }
        ctx.save();
        ctx.shadowColor = glow; ctx.shadowBlur = st === 'danger' ? 26 : st === 'warning' ? 16 : 8;
        ctx.fillStyle = stroke; ctx.globalAlpha = fillA; ctx.fillRect(z.x, z.y, z.w, z.h);
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
        ctx.strokeStyle = stroke; ctx.lineWidth = st === 'danger' ? 3 : st === 'warning' ? 2.5 : 1.5;
        if (st === 'warning') ctx.setLineDash([8, 6]);
        ctx.strokeRect(z.x, z.y, z.w, z.h); ctx.setLineDash([]);
        if (st === 'warning' || st === 'danger') {
          for (let k = 0; k < cfg.warningRingCount; k++) {
            const frac = ((clock * 1.4 + k / cfg.warningRingCount) % 1);
            const r = (z.w / 2) * (0.4 + frac * 0.9);
            ctx.globalAlpha = (1 - frac) * (st === 'danger' ? 0.7 : 0.45);
            ctx.strokeStyle = stroke; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(z.x + z.w / 2, z.y + z.h / 2, r, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        if (st === 'danger') {
          ctx.strokeStyle = CONFIG.colors.fractureCrack; ctx.lineWidth = 1.4;
          ctx.globalAlpha = 0.6 + pulse * 0.3;
          const seed = z.id * 97 + 13;
          for (let k = 0; k < 5; k++) {
            const px = z.x + ((seed * (k + 1)) % z.w); const py = z.y + ((seed * (k + 2)) % z.h);
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 8, py + 6); ctx.lineTo(px + 14, py - 2); ctx.lineTo(px + 22, py + 8); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        const barW = z.w - 10, barX = z.x + 5, barY = z.y + z.h + 4;
        ctx.fillStyle = 'rgba(5, 13, 22, 0.7)'; ctx.fillRect(barX, barY, barW, 4);
        ctx.fillStyle = stroke; ctx.fillRect(barX, barY, barW * clamp(z.progress || 0, 0, 1), 4);
        ctx.font = `700 11px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillStyle = stroke; ctx.fillText(label, z.x + z.w / 2, z.y - 16);
        ctx.restore();
      }
    },
    renderParticles(ctx, session) {
      for (const p of session.crackParticles) {
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + alpha * 0.5), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    },
    renderShakeOffset(session) {
      if (session.fractureShake <= 0) return { x: 0, y: 0 };
      const t = session.fractureShake;
      const amp = session.fractureShakeAmp * (t / CONFIG.hazards.onFracture.shakeTime);
      return { x: Math.sin(game.clock * 90) * amp, y: Math.cos(game.clock * 70) * amp * 0.6 };
    },
    _audioCtx() {
      if (this._ctx) return this._ctx;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this._ctx = new AC();
      } catch { this._ctx = null; }
      return this._ctx;
    },
    _beep(hz) {
      const now = performance.now();
      if (now - (this._lastBeep || 0) < CONFIG.hazards.beepMinIntervalMs) return;
      this._lastBeep = now;
      const ctx = this._audioCtx();
      if (!ctx || reducedMotion) return;
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = hz;
      g.gain.setValueAtTime(0, ctx.currentTime);
      g.gain.linearRampToValueAtTime(CONFIG.hazards.beepGain, ctx.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + CONFIG.hazards.beepDuration);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + CONFIG.hazards.beepDuration + 0.02);
    },
    _playFractureSound() {
      const ctx = this._audioCtx(); if (!ctx || reducedMotion) return;
      const now = ctx.currentTime;
      const bufSize = ctx.sampleRate * 0.3;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 2);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const g = ctx.createGain(); g.gain.value = 0.15;
      src.connect(g); g.connect(ctx.destination); src.start(now);
      const o = ctx.createOscillator(); const og = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(120, now); o.frequency.exponentialRampToValueAtTime(40, now + 0.25);
      og.gain.setValueAtTime(0.12, now); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      o.connect(og); og.connect(ctx.destination); o.start(now); o.stop(now + 0.35);
    },
  };

  /* ------------------------------------------------------------------------
     7b. PRESSURE SYSTEM
     ------------------------------------------------------------------------ */

  const PressureSystem = {
    stripContribution(strip) {
      const cur = HeatCalc.heatToTemp(strip.heat);
      const tgt = HeatCalc.heatToTemp(strip.targetHeat);
      const span = CONFIG.tempScale.max - CONFIG.tempScale.min;
      const err = Math.abs(cur - tgt) / span;
      return clamp(1 - err * 1.15, 0, 1);
    },
    lanePressure(lane) {
      if (!lane.strips.length) return 0;
      let sum = 0;
      for (const st of lane.strips) sum += this.stripContribution(st);
      return (sum / lane.strips.length) * 100;
    },
    compute(level) {
      const s = game.session;
      if (!level || !level.laneGroups) {
        s.lanePressureTargets = []; s.lanePressureDisplay = []; s.pressureAvg = 100; return;
      }
      const targets = [], displays = [];
      let sum = 0;
      for (const lane of level.laneGroups) {
        const p = this.lanePressure(lane);
        targets.push(p);
        const prev = s.lanePressureDisplay[lane.id] ?? p;
        displays[lane.id] = lerp(prev, p, 0.18);
        sum += p;
      }
      s.lanePressureTargets = targets;
      s.lanePressureDisplay = displays;
      s.pressureAvg = targets.length ? sum / targets.length : 100;
    },
    update(dt, level) {
      const s = game.session, cfg = CONFIG.pressure;
      if (!level || !level.laneGroups) return;
      this.compute(level);
      const decayed = Math.max(cfg.safetyFloor, s.pressureAvg - cfg.decayPerSecond * dt);
      let recovery = 0;
      for (const lane of level.laneGroups) {
        const latch = level.getLatchForLane ? level.getLatchForLane(lane.id) : null;
        const matched = lane.strips.every(st => st.isExactMatch());
        if (matched && latch && !latch.activated) recovery += cfg.stabilizeGainPerSecond;
        else if (matched && latch && latch.activated) recovery += cfg.stabilizeGainPerSecond * 0.5;
      }
      const next = clamp(decayed + recovery * dt, cfg.min, cfg.max);
      s.pressureAvg = next;
      this.enforceSafety(s, level);
      s.pressureDisplay = lerp(s.pressureDisplay, s.pressureAvg, 0.2);
      s.pressureState = this.classify(s.pressureAvg);
      for (const lane of level.laneGroups) {
        const matched = lane.strips.every(st => st.isExactMatch());
        lane._wasMatched = lane._wasMatched || false;
        if (matched && !lane._wasMatched) this.emitStabilizeFx(lane, level);
        lane._wasMatched = matched;
      }
    },
    classify(p) {
      const c = CONFIG.pressure;
      if (p <= c.criticalThreshold) return 'critical';
      if (p <= c.dangerThreshold) return 'low';
      if (p <= c.warningThreshold) return 'mid';
      if (p <= 75) return 'high';
      return 'full';
    },
    enforceSafety(s, level) {
      const cfg = CONFIG.pressure;
      let floor = cfg.hardMin;
      if (s.pressureAvg <= cfg.criticalThreshold && HazardSystem.anyDanger()) {
        floor = Math.max(floor, cfg.safetyFloor + 2);
      }
      if (s.pressureAvg < floor) s.pressureAvg = floor;
    },
    resistanceFor(strip, level) {
      const cfg = CONFIG.pressure.resistance;
      const lane = level && level.getLaneForStrip ? level.getLaneForStrip(strip) : null;
      const laneP = lane && lane.id < game.session.lanePressureTargets.length
        ? game.session.lanePressureTargets[lane.id] : game.session.pressureAvg;
      const pressureFactor = 1 + (1 - laneP / 100) * cfg.pressureScale;
      const jitter = cfg.perStripJitter[strip.id % cfg.perStripJitter.length] || 1;
      return clamp(cfg.base * jitter * pressureFactor, 1, cfg.maxResistance);
    },
    emitStabilizeFx(lane, level) {
      const s = game.session, cfg = CONFIG.pressure.stabilize;
      const center = { x: 0, y: 0 };
      for (const st of lane.strips) { const t = st.getTipPoint(); center.x += t.x; center.y += t.y; }
      center.x /= lane.strips.length; center.y /= lane.strips.length;
      s.pressureStabilizeFx.push({
        x: center.x, y: center.y, timer: cfg.ringLife, maxTimer: cfg.ringLife,
        color: CONFIG.colors.pressureStabilize, laneId: lane.id,
        particles: Array.from({ length: cfg.particleCount }, () => {
          const a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 70;
          return { x: 0, y: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.6 + Math.random() * 0.5 };
        }),
      });
      s.circuitFeedback.push({ laneId: lane.id, type: 'success', timer: CONFIG.pressure.feedback.successFlash, maxTimer: CONFIG.pressure.feedback.successFlash });
    },
    pushCircuitFeedback(laneId, type) {
      const s = game.session, f = CONFIG.pressure.feedback;
      const dur = type === 'success' ? f.successFlash : type === 'near' ? f.nearFlash : f.faultFlash;
      s.circuitFeedback.push({ laneId, type, timer: dur, maxTimer: dur });
    },
    updateFx(dt) {
      const s = game.session;
      for (let i = s.pressureStabilizeFx.length - 1; i >= 0; i--) {
        const fx = s.pressureStabilizeFx[i];
        fx.timer -= dt;
        for (const p of fx.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.life -= dt; }
        if (fx.timer <= 0) s.pressureStabilizeFx.splice(i, 1);
      }
      for (let i = s.circuitFeedback.length - 1; i >= 0; i--) {
        s.circuitFeedback[i].timer -= dt;
        if (s.circuitFeedback[i].timer <= 0) s.circuitFeedback.splice(i, 1);
      }
      if (s.pressureFaultTimer > 0) s.pressureFaultTimer = Math.max(0, s.pressureFaultTimer - dt);
      if (s.resistanceFlash > 0) s.resistanceFlash = Math.max(0, s.resistanceFlash - dt * 2.5);
    },
    renderStabilizeFx(ctx) {
      const s = game.session, cfg = CONFIG.pressure.stabilize;
      for (const fx of s.pressureStabilizeFx) {
        const t = 1 - fx.timer / fx.maxTimer;
        ctx.save();
        for (let k = 0; k < cfg.ringCount; k++) {
          const frac = clamp(t * 1.2 - k * 0.18, 0, 1);
          if (frac <= 0) continue;
          const r = frac * 120;
          ctx.globalAlpha = (1 - frac) * 0.7;
          ctx.strokeStyle = fx.color; ctx.lineWidth = 3 - k * 0.6;
          ctx.beginPath(); ctx.arc(fx.x, fx.y, r, 0, Math.PI * 2); ctx.stroke();
        }
        for (const p of fx.particles) {
          if (p.life <= 0) continue;
          ctx.globalAlpha = clamp(p.life, 0, 1);
          ctx.fillStyle = fx.color; ctx.shadowColor = fx.color; ctx.shadowBlur = 8;
          ctx.beginPath(); ctx.arc(fx.x + p.x, fx.y + p.y, 2.4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    },
    renderMeter(ctx, x, y, w, h, label, value, stateColor) {
      const c = CONFIG.colors;
      ctx.save();
      ctx.fillStyle = c.pressureMeterBg; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = c.pressureMeterEdge; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, h);
      const fill = clamp(value / 100, 0, 1);
      ctx.fillStyle = c.pressureMeterTrack; ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      ctx.fillStyle = stateColor; ctx.shadowColor = stateColor; ctx.shadowBlur = 10;
      ctx.fillRect(x + 2, y + 2, (w - 4) * fill, h - 4);
      ctx.shadowBlur = 0;
      ctx.font = `600 10px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
      ctx.fillStyle = c.frost; ctx.fillText(label, x, y - 4);
      ctx.textAlign = 'right'; ctx.fillStyle = stateColor;
      ctx.fillText(`${Math.round(value)}%`, x + w, y - 4);
      ctx.restore();
    },
  };

  /* ------------------------------------------------------------------------
     7c. LANE VISUALS
     ------------------------------------------------------------------------ */

  const LaneVisuals = {
    renderLaneFrame(ctx, lane, isActive, isDim, clock, headerH) {
      const c = CONFIG.colors;
      const hh = headerH ?? CONFIG.level4Advanced.laneHeaderHeight;
      const pulseHz = CONFIG.level4Advanced.lanePulseHz;
      const x = lane.x, y = lane.y, w = lane.w, h = lane.h;
      ctx.save();
      const pulse = 0.5 + 0.5 * Math.sin(clock * pulseHz + lane.id * 1.3);
      ctx.strokeStyle = isActive ? lane.color : c.laneFrame;
      ctx.lineWidth = isActive ? 2.5 + pulse * 1.2 : 1.5;
      ctx.globalAlpha = isDim ? 0.35 : isActive ? 0.95 : 0.7;
      if (isActive) { ctx.shadowColor = lane.color; ctx.shadowBlur = 14 + pulse * 10; }
      ctx.strokeRect(x, y, w, h);
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      ctx.fillStyle = c.laneHeaderBg;
      ctx.fillRect(x, y, w, hh);
      ctx.strokeStyle = lane.color; ctx.lineWidth = 1;
      ctx.globalAlpha = isDim ? 0.4 : 0.85;
      ctx.beginPath(); ctx.moveTo(x, y + hh); ctx.lineTo(x + w, y + hh); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.font = `700 12px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = isDim ? 'rgba(230,245,251,0.45)' : lane.color;
      ctx.fillText(lane.label, x + 10, y + hh / 2 + 1);
      ctx.textAlign = 'right';
      ctx.font = `700 11px ${CONFIG.font}`;
      ctx.fillStyle = isDim ? 'rgba(251,191,36,0.4)' : c.targetMarker;
      ctx.fillText(`TARGET ${lane.targetTemp}°`, x + w - 10, y + hh / 2 + 1);
      ctx.fillStyle = lane.color;
      ctx.globalAlpha = isDim ? 0.3 : 0.9;
      ctx.fillRect(x, y, 3, h);
      ctx.globalAlpha = 1;
      ctx.restore();
    },
    renderLatchPointer(ctx, lane, latch, active) {
      if (!active || !latch) return;
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * 6);
      const px = latch.position.x, py = latch.position.y;
      ctx.save();
      ctx.globalAlpha = 0.55 + pulse * 0.45;
      ctx.fillStyle = lane.color;
      ctx.beginPath();
      ctx.moveTo(px + 34, py);
      ctx.lineTo(px + 48, py - 8);
      ctx.lineTo(px + 48, py + 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },
  };

  /* ------------------------------------------------------------------------
     8. LEVELS
     ------------------------------------------------------------------------ */

  class Level {
    constructor(gameRef) { this.game = gameRef; }
    init() {} update() {} render() {} destroy() {}
  }

  class FrozenInitiation extends Level {
    static meta = { id: 1, label: 'Frozen Initiation' };
    init() {
      const stripA = new BimetalStrip({ x: 300, y: 290, length: 260, thickness: 18, id: 0, initialHeat: HeatCalc.tempToHeat(20), targetHeat: HeatCalc.tempToHeat(60) });
      stripA.setBend(HeatCalc.tempToHeat(20) * CONFIG.strip.bendMax);
      const stripB = new BimetalStrip({ x: 300, y: 400, length: 220, thickness: 16, id: 1, initialHeat: HeatCalc.tempToHeat(40), targetHeat: HeatCalc.tempToHeat(60) });
      stripB.setBend(HeatCalc.tempToHeat(40) * CONFIG.strip.bendMax);
      this.strips = [stripA, stripB];
      const s = game.session;
      s.strips = this.strips; s.selectedStrip = -1; s.matchFeedback = null; s.matchCount = 0;
      s.movesRemaining = CONFIG.moves.initial; s.movesMax = CONFIG.moves.initial;
      s.moveConsumeTimer = 0; s.movePulse = 0; s.moveRefundFlash = 0;
      s.pendingGameOver = false; s.gameOverReason = null; s.levelComplete = false;
      s.tutorialStep = 0; s.tutorialComplete = false; s.tutorialDismissed = false;
      s.tutorialHintTimer = 0; s.firstSelectionDone = false;
      s.bendExplained = false; s.matchExplained = false; s.refundExplained = false;
      s.refundPopup = null; s.latchAnim = null; s.doorOpenProgress = 0; s.completionAnim = null;
      s.activeLaneId = -1; s.wrongLaneFlash = 0; s.wrongLaneLatchId = -1; s.latchActivationEffects = [];
      s.timeRemaining = 0; s.timeMax = 0;
      s.fractureCooldowns = {}; s.fractureFlash = 0; s.fracturePopups = []; s.fractureEvents = 0;
      s.hazardZones = []; s.crackParticles = []; s.fractureShake = 0; s.fractureShakeAmp = 0;
      s.fractureCount = 0; s.fractureBlocked = {}; s.latchStatus = [];
      s.lanePressures = []; s.lanePressureAvg = 0; s.timerFlash = 0;
      s.lanePressureTargets = []; s.lanePressureDisplay = [];
      s.pressureAvg = CONFIG.pressure.start; s.pressureDisplay = CONFIG.pressure.start;
      s.pressureState = 'full'; s.pressureStabilizeFx = []; s.circuitFeedback = [];
      s.victoryAnim = null; s.hazardEdgeFlash = 0; s.hazardEdgeSide = null;
      s.hazardLabels = []; s.latchBanners = []; s.timerTickAccum = 0;
      s.corePulse = 0; s.coreSpin = 0; s.coreFaults = 0; s.circuitPanel = [];
      this.latches = [{ id: 0, strip: stripA, activated: false, position: { x: stripA.x + stripA.length + 40, y: stripA.y - 20 }, targetTemp: 60 }];
      s.latches = this.latches;
      HazardSystem.reset();
    }
    update(dt) {
      const strips = this.strips, s = game.session;
      if (s.moveConsumeTimer > 0) s.moveConsumeTimer -= dt;
      if (s.movePulse > 0) s.movePulse = Math.max(0, s.movePulse - dt * 3);
      if (s.moveRefundFlash > 0) s.moveRefundFlash = Math.max(0, s.moveRefundFlash - dt * 2.5);
      if (s.matchFeedback) { s.matchFeedback.timer -= dt; if (s.matchFeedback.timer <= 0) s.matchFeedback = null; }
      if (s.refundPopup) { s.refundPopup.timer -= dt; s.refundPopup.y -= 30 * dt; if (s.refundPopup.timer <= 0) s.refundPopup = null; }
      if (s.latchAnim) { s.latchAnim.timer -= dt; if (s.latchAnim.timer <= 0) s.latchAnim = null; }
      if (s.doorOpenProgress < 1 && this.latches.every(l => l.activated)) s.doorOpenProgress = Math.min(1, s.doorOpenProgress + dt / CONFIG.latchAnim.doorOpenTime);
      if (s.completionAnim) { const ca = s.completionAnim; ca.timer -= dt; for (const p of ca.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; } if (ca.timer <= 0) s.completionAnim = null; }
      if (Input.mouse.clicked && Input.mouse.inside) {
        const mx = Input.mouse.worldX, my = Input.mouse.worldY;
        let clickedStrip = -1;
        for (let i = strips.length - 1; i >= 0; i--) if (strips[i].hitTest(mx, my)) { clickedStrip = i; break; }
        for (let i = 0; i < strips.length; i++) strips[i].selected = (i === clickedStrip);
        s.selectedStrip = clickedStrip;
        if (clickedStrip >= 0) { if (s.tutorialStep === 0) s.tutorialStep = 1; s.firstSelectionDone = true; }
      }
      const canBend = s.movesRemaining > 0 && game.state === GameState.PLAYING;
      const selectedIdx = s.selectedStrip;
      if (selectedIdx >= 0 && selectedIdx < strips.length) {
        const strip = strips[selectedIdx];
        const leftDown = Input.isDown('KeyA') || Input.isDown('ArrowLeft');
        const rightDown = Input.isDown('KeyD') || Input.isDown('ArrowRight');
        if (canBend && !strip.latched) {
          if (leftDown && !rightDown) strip.startBendLeft();
          else if (rightDown && !leftDown) strip.startBendRight();
          else strip.stopBending();
        } else strip.stopBending();
      } else for (const strip of strips) strip.stopBending();
      for (const strip of strips) strip.update(dt, canBend);
      if (selectedIdx >= 0 && selectedIdx < strips.length && canBend) {
        const strip = strips[selectedIdx];
        if (!strip.latched && strip.hasChangedStep() && s.moveConsumeTimer <= 0) {
          strip.consumeStep();
          s.movesRemaining = Math.max(0, s.movesRemaining - 1);
          s.moveConsumeTimer = CONFIG.moves.consumeCooldown; s.movePulse = 1;
          if (s.tutorialStep < 2) s.tutorialStep = 2; s.bendExplained = true;
          if (s.movesRemaining <= 0 && !this.latches.every(l => l.activated)) s.pendingGameOver = true;
        }
      }
      if (s.pendingGameOver && s.movePulse <= 0.1) {
        s.pendingGameOver = false;
        if (!this.latches.every(l => l.activated)) { s.gameOverReason = 'out_of_moves'; setState(GameState.GAME_OVER); }
      }
      const mx = Input.mouse.worldX, my = Input.mouse.worldY;
      for (let i = 0; i < strips.length; i++) strips[i].hovered = Input.mouse.inside && strips[i].hitTest(mx, my) && i !== selectedIdx;
      if (selectedIdx >= 0 && selectedIdx < strips.length) s.temperature = strips[selectedIdx].heat;
      else { let sum = 0; for (const st of strips) sum += st.heat; s.temperature = sum / strips.length; }
      if (s.tutorialStep < 3 && selectedIdx >= 0 && selectedIdx < strips.length && strips[selectedIdx].isExactMatch()) s.tutorialStep = 3;
      if (selectedIdx >= 0 && selectedIdx < strips.length) {
        const strip = strips[selectedIdx];
        if (Math.abs(HeatCalc.heatToTemp(strip.heat) - HeatCalc.heatToTemp(strip.targetHeat)) <= 15) s.matchExplained = true;
      }
      if (this.latches[0].activated) s.tutorialComplete = true;
      PressureSystem.updateFx(dt);
    }
    render(ctx) {
      const s = game.session, c = CONFIG.colors;
      if (this.strips[0]) TutorialSystem.renderStripHighlight(ctx, this.strips[0]);
      for (const latch of this.latches) this._renderLatch(ctx, latch);
      for (const strip of this.strips) strip.render(ctx);
      if (s.selectedStrip >= 0) { const strip = this.strips[s.selectedStrip]; TutorialSystem.renderBendCallout(ctx, strip); TutorialSystem.renderMatchCallout(ctx, strip); }
      this._renderTutorialPanel(ctx); TutorialSystem.renderHintPanel(ctx, this);
      if (s.selectedStrip >= 0) this._renderSelectedInfo(ctx, this.strips[s.selectedStrip]);
      if (s.matchFeedback) this._renderMatchFeedback(ctx);
      if (s.refundPopup) { const rp = s.refundPopup, alpha = clamp(rp.timer / 1.0, 0, 1); ctx.save(); ctx.globalAlpha = alpha; ctx.font = `800 20px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = c.moveRefund; ctx.shadowColor = c.matchGreenGlow; ctx.shadowBlur = 16; ctx.fillText('+1 MOVE', rp.x, rp.y); ctx.restore(); }
      if (s.latchAnim) this._renderLatchBeam(ctx, s.latchAnim);
      if (s.completionAnim) this._renderCompletionAnim(ctx, s.completionAnim);
      this._renderMovePanel(ctx); this._renderLatchCounter(ctx);
      const m = Input.mouse;
      if (m.inside) { ctx.strokeStyle = m.down ? c.copper : c.ice; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(m.worldX, m.worldY, 12, 0, Math.PI * 2); ctx.stroke(); }
    }
    _renderLatchBeam(ctx, anim) {
      const c = CONFIG.colors, t = 1 - (anim.timer / CONFIG.latchAnim.travelTime);
      const from = anim.from, to = anim.to, px = lerp(from.x, to.x, t), py = lerp(from.y, to.y, t);
      ctx.save(); ctx.strokeStyle = `rgba(74, 222, 128, ${0.8 * (1 - t)})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(px, py); ctx.stroke();
      ctx.fillStyle = c.matchGreen; ctx.shadowColor = c.matchGreenGlow; ctx.shadowBlur = 20;
      ctx.beginPath(); ctx.arc(px, py, 8 + (1 - t) * 8, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    _renderCompletionAnim(ctx, anim) {
      for (const p of anim.particles) { if (p.life <= 0) continue; const alpha = clamp(p.life / p.maxLife, 0, 1); ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    }
    _renderLatch(ctx, latch) {
      const c = CONFIG.colors, p = latch.position, pulse = 0.5 + 0.5 * Math.sin(game.clock * 4);
      ctx.fillStyle = latch.activated ? 'rgba(74, 222, 128, 0.3)' : 'rgba(8, 20, 34, 0.9)'; ctx.fillRect(p.x - 24, p.y - 24, 48, 48);
      ctx.strokeStyle = latch.activated ? c.matchGreen : 'rgba(155, 231, 255, 0.5)'; ctx.lineWidth = latch.activated ? 3 : 2; ctx.strokeRect(p.x - 24, p.y - 24, 48, 48);
      if (!latch.activated && game.session.tutorialStep === 3) { ctx.save(); ctx.strokeStyle = `rgba(251, 191, 36, ${0.5 + pulse * 0.5})`; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.lineDashOffset = -game.clock * 20; ctx.strokeRect(p.x - 32, p.y - 32, 64, 64); ctx.setLineDash([]); ctx.restore(); }
      ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.fillStyle = latch.activated ? c.matchGreen : 'rgba(155, 231, 255, 0.2)'; ctx.fill();
      ctx.strokeStyle = latch.activated ? c.matchGreenGlow : 'rgba(155, 231, 255, 0.6)'; ctx.lineWidth = 2; ctx.stroke();
      if (latch.activated) { ctx.strokeStyle = '#0a1a12'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p.x - 6, p.y); ctx.lineTo(p.x - 1, p.y + 5); ctx.lineTo(p.x + 7, p.y - 5); ctx.stroke(); }
      if (!latch.activated) { ctx.save(); ctx.globalAlpha = 0.7 + pulse * 0.3; ctx.font = `700 11px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillStyle = c.targetMarker; ctx.fillText(`TARGET ${latch.targetTemp}°`, p.x, p.y - 30); ctx.restore(); }
      ctx.font = `600 10px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = latch.activated ? c.matchGreen : 'rgba(155, 231, 255, 0.7)'; ctx.fillText(latch.activated ? 'LATCHED' : 'LATCH', p.x, p.y + 26);
    }
    _renderTutorialPanel(ctx) {
      const s = game.session, c = CONFIG.colors;
      const panelX = 20, panelY = 160, panelW = 300, panelH = 150;
      ctx.fillStyle = c.tutorialBg; ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = c.tutorialBorder; ctx.lineWidth = 2; ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.font = `700 14px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = c.tutorialAccent; ctx.fillText('HOW TO PLAY', panelX + 12, panelY + 10);
      const steps = [{ step: 0, text: '1. Click a thermal strip to select it.' }, { step: 1, text: '2. Press A or D to bend the strip.' }, { step: 2, text: '3. Match the target temperature exactly.' }, { step: 3, text: '4. Press E / Space to activate the latch.' }];
      ctx.font = `500 12px ${CONFIG.font}`; const startY = panelY + 34;
      for (let i = 0; i < steps.length; i++) {
        const st = steps[i], completed = s.tutorialStep > st.step, active = s.tutorialStep === st.step;
        ctx.fillStyle = completed ? c.completeGreen : active ? c.frost : 'rgba(230, 245, 251, 0.45)';
        ctx.fillText(st.text, panelX + 12, startY + i * 22);
        if (completed) { ctx.fillStyle = c.completeGreen; ctx.font = `700 12px ${CONFIG.font}`; ctx.fillText('✓', panelX + panelW - 22, startY + i * 22); ctx.font = `500 12px ${CONFIG.font}`; }
        else if (active) { const pulse = 0.5 + 0.5 * Math.sin(game.clock * 5); ctx.fillStyle = `rgba(251, 191, 36, ${0.5 + pulse * 0.5})`; ctx.beginPath(); ctx.arc(panelX + panelW - 16, startY + i * 22 + 6, 5, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.font = `500 10px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.55)';
      ctx.fillText('Each bend step costs 1 move. Exact match refunds 1.', panelX + 12, panelY + panelH - 16);
    }
    _renderSelectedInfo(ctx, strip) {
      const c = CONFIG.colors, panelW = 240, panelH = 90, panelX = 340, panelY = 160;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)'; ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = strip.isExactMatch() ? c.matchGreen : c.stripSelected; ctx.lineWidth = 2; ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.font = `600 13px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.stripSelected;
      ctx.fillText(`Strip #${strip.id + 1} — ${strip.latched ? 'LATCHED' : 'Selected'}`, panelX + 10, panelY + 8);
      const curT = HeatCalc.heatToTemp(strip.heat), tgtT = HeatCalc.heatToTemp(strip.targetHeat);
      ctx.font = `700 18px ${CONFIG.font}`; ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.frost; ctx.fillText(`Now: ${curT}°`, panelX + 10, panelY + 28);
      ctx.font = `600 14px ${CONFIG.font}`; ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.targetMarker; ctx.fillText(`Target: ${tgtT}°`, panelX + 10, panelY + 52);
      const diff = Math.abs(curT - tgtT);
      if (strip.isExactMatch()) { ctx.font = `700 12px ${CONFIG.font}`; ctx.fillStyle = c.matchGreen; ctx.fillText('✓ EXACT MATCH', panelX + 130, panelY + 28); }
      else { ctx.font = `500 12px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText(`Δ ${diff}°`, panelX + 130, panelY + 28); }
      ctx.font = `500 11px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.6)';
      ctx.fillText(`Step ${strip.getStep()} / ${strip.getTargetStep()}`, panelX + 10, panelY + 72);
    }
    _renderMatchFeedback(ctx) {
      const fb = game.session.matchFeedback, c = CONFIG.colors;
      const alpha = clamp(fb.timer / 0.8, 0, 1), isSuccess = fb.type === 'success';
      const bannerW = 420, bannerH = 60, bannerX = (CONFIG.world.width - bannerW) / 2, bannerY = 240;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = isSuccess ? 'rgba(74, 222, 128, 0.25)' : 'rgba(255, 106, 87, 0.25)'; ctx.fillRect(bannerX, bannerY, bannerW, bannerH);
      ctx.strokeStyle = isSuccess ? c.matchGreen : c.mismatchRed; ctx.lineWidth = 3; ctx.strokeRect(bannerX, bannerY, bannerW, bannerH);
      ctx.font = `700 22px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = isSuccess ? c.matchGreen : c.mismatchRed;
      ctx.fillText(isSuccess ? '✓ EXACT MATCH — LATCH ACTIVATED!' : '✗ INCORRECT TEMPERATURE', CONFIG.world.width / 2, bannerY + bannerH / 2);
      ctx.restore();
    }
    _renderLatchCounter(ctx) {
      const c = CONFIG.colors, total = this.latches.length, done = this.latches.filter(l => l.activated).length;
      const x = 20, y = 20, w = 200, h = 50;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = done === total ? c.matchGreen : 'rgba(155, 231, 255, 0.5)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      ctx.font = `600 12px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText('LATCHES ACTIVATED', x + 10, y + 8);
      ctx.font = `700 20px ${CONFIG.font}`; ctx.fillStyle = done === total ? c.matchGreen : c.frost; ctx.fillText(`${done} / ${total}`, x + 10, y + 24);
    }
    _renderMovePanel(ctx) {
      const c = CONFIG.colors, s = game.session, moves = s.movesRemaining, max = s.movesMax;
      const warn = moves <= CONFIG.moves.warningThreshold && moves > 0, critical = moves <= 0;
      const x = CONFIG.world.width - 240, y = 20, w = 220, h = 76;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)'; ctx.fillRect(x, y, w, h);
      let borderColor = 'rgba(155, 231, 255, 0.5)';
      if (critical) borderColor = c.moveCritical; else if (warn) borderColor = c.moveWarning;
      else if (s.moveRefundFlash > 0) borderColor = c.moveRefund;
      ctx.strokeStyle = borderColor; ctx.lineWidth = s.movePulse > 0 ? 3 : 2; ctx.strokeRect(x, y, w, h);
      if (s.movePulse > 0) { ctx.save(); ctx.globalAlpha = s.movePulse * 0.35; ctx.fillStyle = c.moveConsume; ctx.fillRect(x, y, w, h); ctx.restore(); }
      if (s.moveRefundFlash > 0) { ctx.save(); ctx.globalAlpha = s.moveRefundFlash * 0.35; ctx.fillStyle = c.moveRefund; ctx.fillRect(x, y, w, h); ctx.restore(); }
      ctx.font = `600 11px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText('MOVES REMAINING', x + 10, y + 8);
      ctx.font = `700 26px ${CONFIG.font}`;
      const countColor = critical ? c.moveCritical : warn ? c.moveWarning : s.moveRefundFlash > 0 ? c.moveRefund : c.frost;
      ctx.fillStyle = countColor; ctx.fillText(`${moves}`, x + 10, y + 24);
      ctx.font = `500 13px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.55)';
      ctx.fillText(`/ ${max}`, x + 10 + (moves >= 10 ? 34 : 22), y + 34);
      const pipX = x + 80, pipY = y + 30, pipW = 8, pipH = 16, pipGap = 3;
      for (let i = 0; i < max; i++) {
        const filled = i < moves, px = pipX + i * (pipW + pipGap); if (px + pipW > x + w - 8) break;
        ctx.fillStyle = filled ? (warn ? c.moveWarning : critical ? c.moveCritical : c.moveNormal) : 'rgba(63, 168, 201, 0.2)';
        ctx.fillRect(px, pipY, pipW, pipH);
      }
      if (warn && !critical) { const blink = 0.5 + 0.5 * Math.sin(game.clock * 6); ctx.font = `600 10px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillStyle = `rgba(251, 191, 36, ${0.6 + blink * 0.4})`; ctx.fillText('⚠ LOW MOVES', x + 10, y + h - 6); }
      if (critical) { ctx.font = `700 10px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillStyle = c.moveCritical; ctx.fillText('✗ NO MOVES LEFT', x + 10, y + h - 6); }
      if (s.moveRefundFlash > 0) { const alpha = clamp(s.moveRefundFlash, 0, 1); ctx.save(); ctx.globalAlpha = alpha; ctx.font = `700 14px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = c.moveRefund; ctx.fillText('+1 MOVE REFUNDED', x + w / 2, y - 14); ctx.restore(); }
    }
  }

  class DualValveChamber extends Level {
    static meta = { id: 2, label: 'Dual Valve Chamber' };
    init() {
      const s = CONFIG.level2, session = game.session;
      const stripA1 = new BimetalStrip({ x: 170, y: 250, length: 240, thickness: 18, id: 0, initialHeat: HeatCalc.tempToHeat(30), targetHeat: HeatCalc.tempToHeat(s.targetTemps[0]) });
      stripA1.setBend(HeatCalc.tempToHeat(30) * CONFIG.strip.bendMax);
      const stripA2 = new BimetalStrip({ x: 170, y: 320, length: 220, thickness: 16, id: 1, initialHeat: HeatCalc.tempToHeat(50), targetHeat: HeatCalc.tempToHeat(s.targetTemps[0]) });
      stripA2.setBend(HeatCalc.tempToHeat(50) * CONFIG.strip.bendMax);
      const stripB1 = new BimetalStrip({ x: 170, y: 410, length: 240, thickness: 18, id: 2, initialHeat: HeatCalc.tempToHeat(65), targetHeat: HeatCalc.tempToHeat(s.targetTemps[1]) });
      stripB1.setBend(HeatCalc.tempToHeat(65) * CONFIG.strip.bendMax);
      const stripB2 = new BimetalStrip({ x: 170, y: 480, length: 220, thickness: 16, id: 3, initialHeat: HeatCalc.tempToHeat(25), targetHeat: HeatCalc.tempToHeat(s.targetTemps[1]) });
      stripB2.setBend(HeatCalc.tempToHeat(25) * CONFIG.strip.bendMax);
      this.strips = [stripA1, stripA2, stripB1, stripB2];
      this.laneGroups = [
        { id: 0, label: 'LANE A', color: CONFIG.colors.laneA, glow: CONFIG.colors.laneAGlow, strips: [stripA1, stripA2], targetTemp: s.targetTemps[0], latchIndex: 0 },
        { id: 1, label: 'LANE B', color: CONFIG.colors.laneB, glow: CONFIG.colors.laneBGlow, strips: [stripB1, stripB2], targetTemp: s.targetTemps[1], latchIndex: 1 },
      ];
      this.latches = [
        { id: 0, laneId: 0, strip: stripA1, activated: false, position: { x: 500, y: 270 }, targetTemp: s.targetTemps[0] },
        { id: 1, laneId: 1, strip: stripB1, activated: false, position: { x: 500, y: 430 }, targetTemp: s.targetTemps[1] },
      ];
      session.strips = this.strips; session.latches = this.latches;
      session.selectedStrip = -1; session.matchFeedback = null; session.matchCount = 0;
      session.movesRemaining = s.moves; session.movesMax = s.moves;
      session.moveConsumeTimer = 0; session.movePulse = 0; session.moveRefundFlash = 0;
      session.pendingGameOver = false; session.gameOverReason = null; session.levelComplete = false;
      session.tutorialStep = 4; session.tutorialComplete = true; session.tutorialDismissed = true;
      session.tutorialHintTimer = 0; session.firstSelectionDone = true;
      session.bendExplained = true; session.matchExplained = true; session.refundExplained = true;
      session.refundPopup = null; session.latchAnim = null; session.doorOpenProgress = 0; session.completionAnim = null;
      session.activeLaneId = -1; session.wrongLaneFlash = 0; session.wrongLaneLatchId = -1; session.latchActivationEffects = [];
      session.timeRemaining = 0; session.timeMax = 0;
      session.fractureCooldowns = {}; session.fractureFlash = 0; session.fracturePopups = []; session.fractureEvents = 0;
      session.hazardZones = []; session.crackParticles = []; session.fractureShake = 0; session.fractureShakeAmp = 0;
      session.fractureCount = 0; session.fractureBlocked = {}; session.latchStatus = [];
      session.lanePressures = []; session.lanePressureAvg = 0; session.timerFlash = 0;
      session.lanePressureTargets = []; session.lanePressureDisplay = [];
      session.pressureAvg = CONFIG.pressure.start; session.pressureDisplay = CONFIG.pressure.start;
      session.pressureState = 'full'; session.pressureStabilizeFx = []; session.circuitFeedback = [];
      session.victoryAnim = null; session.hazardEdgeFlash = 0; session.hazardEdgeSide = null;
      session.hazardLabels = []; session.latchBanners = []; session.timerTickAccum = 0;
      session.corePulse = 0; session.coreSpin = 0; session.coreFaults = 0; session.circuitPanel = [];
      HazardSystem.reset();
    }
    getLaneForStrip(strip) { for (const lg of this.laneGroups) if (lg.strips.includes(strip)) return lg; return null; }
    getLatchForLane(laneId) { return this.latches.find(l => l.laneId === laneId) || null; }
    laneAllMatch(lane) { return lane.strips.every(st => st.isExactMatch()); }
    laneAverageTemp(lane) { let sum = 0; for (const st of lane.strips) sum += HeatCalc.heatToTemp(st.heat); return Math.round(sum / lane.strips.length); }
    activateLane(laneId) {
      const s = game.session;
      if (s.activeLaneId !== laneId) { s.activeLaneId = laneId; s.wrongLaneFlash = 0; s.wrongLaneLatchId = -1; }
    }
    update(dt) {
      const strips = this.strips, s = game.session;
      if (s.moveConsumeTimer > 0) s.moveConsumeTimer -= dt;
      if (s.movePulse > 0) s.movePulse = Math.max(0, s.movePulse - dt * 3);
      if (s.moveRefundFlash > 0) s.moveRefundFlash = Math.max(0, s.moveRefundFlash - dt * 2.5);
      if (s.matchFeedback) { s.matchFeedback.timer -= dt; if (s.matchFeedback.timer <= 0) s.matchFeedback = null; }
      if (s.refundPopup) { s.refundPopup.timer -= dt; s.refundPopup.y -= 30 * dt; if (s.refundPopup.timer <= 0) s.refundPopup = null; }
      if (s.latchAnim) { s.latchAnim.timer -= dt; if (s.latchAnim.timer <= 0) s.latchAnim = null; }
      if (s.doorOpenProgress < 1 && this.latches.every(l => l.activated)) s.doorOpenProgress = Math.min(1, s.doorOpenProgress + dt / CONFIG.latchAnim.doorOpenTime);
      if (s.completionAnim) { const ca = s.completionAnim; ca.timer -= dt; for (const p of ca.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; } if (ca.timer <= 0) s.completionAnim = null; }
      if (s.latchActivationEffects.length) {
        for (let i = s.latchActivationEffects.length - 1; i >= 0; i--) {
          const fx = s.latchActivationEffects[i]; fx.timer -= dt;
          if (fx.timer <= 0) s.latchActivationEffects.splice(i, 1);
        }
      }
      if (s.wrongLaneFlash > 0) s.wrongLaneFlash = Math.max(0, s.wrongLaneFlash - dt * 2.2);
      PressureSystem.update(dt, this);
      for (const strip of this.strips) strip.resistance = PressureSystem.resistanceFor(strip, this);
      PressureSystem.updateFx(dt);
      if (Input.mouse.clicked && Input.mouse.inside) {
        const mx = Input.mouse.worldX, my = Input.mouse.worldY;
        let clickedStrip = -1;
        for (let i = strips.length - 1; i >= 0; i--) if (strips[i].hitTest(mx, my)) { clickedStrip = i; break; }
        for (let i = 0; i < strips.length; i++) strips[i].selected = (i === clickedStrip);
        s.selectedStrip = clickedStrip;
        if (clickedStrip >= 0) { const lane = this.getLaneForStrip(strips[clickedStrip]); if (lane) this.activateLane(lane.id); }
      }
      const canBend = s.movesRemaining > 0 && game.state === GameState.PLAYING;
      const selectedIdx = s.selectedStrip;
      if (selectedIdx >= 0 && selectedIdx < strips.length) {
        const strip = strips[selectedIdx];
        const leftDown = Input.isDown('KeyA') || Input.isDown('ArrowLeft');
        const rightDown = Input.isDown('KeyD') || Input.isDown('ArrowRight');
        if (canBend && !strip.latched) {
          if (leftDown && !rightDown) strip.startBendLeft();
          else if (rightDown && !leftDown) strip.startBendRight();
          else strip.stopBending();
        } else strip.stopBending();
      } else for (const strip of strips) strip.stopBending();
      for (const strip of strips) strip.update(dt, canBend);
      if (selectedIdx >= 0 && selectedIdx < strips.length && canBend) {
        const strip = strips[selectedIdx];
        if (!strip.latched && strip.hasChangedStep() && s.moveConsumeTimer <= 0) {
          strip.consumeStep();
          s.movesRemaining = Math.max(0, s.movesRemaining - 1);
          s.moveConsumeTimer = CONFIG.moves.consumeCooldown; s.movePulse = 1;
          if (s.movesRemaining <= 0 && !this.latches.every(l => l.activated)) s.pendingGameOver = true;
        }
      }
      if (s.pendingGameOver && s.movePulse <= 0.1) {
        s.pendingGameOver = false;
        if (!this.latches.every(l => l.activated)) { s.gameOverReason = 'out_of_moves'; setState(GameState.GAME_OVER); }
      }
      const mx = Input.mouse.worldX, my = Input.mouse.worldY;
      for (let i = 0; i < strips.length; i++) strips[i].hovered = Input.mouse.inside && strips[i].hitTest(mx, my) && i !== selectedIdx;
      if (selectedIdx >= 0 && selectedIdx < strips.length) s.temperature = strips[selectedIdx].heat;
      else { let sum = 0; for (const st of strips) sum += st.heat; s.temperature = sum / strips.length; }
      if (s.wrongLaneFlash <= 0 && s.wrongLaneLatchId !== -1) s.wrongLaneLatchId = -1;
      for (const strip of strips) {
        if (strip.isExactMatch()) continue;
        const diff = Math.abs(HeatCalc.heatToTemp(strip.heat) - HeatCalc.heatToTemp(strip.targetHeat));
        if (diff <= 10) {
          const lane = this.getLaneForStrip(strip);
          if (lane && !s.circuitFeedback.some(f => f.laneId === lane.id && f.type === 'near'))
            PressureSystem.pushCircuitFeedback(lane.id, 'near');
        }
      }
    }
    render(ctx) {
      const s = game.session, c = CONFIG.colors;
      this._renderLaneBackgrounds(ctx); this._renderLaneConnections(ctx); this._renderCircuitStatus(ctx);
      for (const latch of this.latches) this._renderLatch(ctx, latch);
      for (const strip of this.strips) strip.render(ctx);
      this._renderLatchActivationEffects(ctx);
      if (s.selectedStrip >= 0) this._renderSelectedInfo(ctx, this.strips[s.selectedStrip]);
      if (s.matchFeedback) this._renderMatchFeedback(ctx);
      if (s.refundPopup) { const rp = s.refundPopup, alpha = clamp(rp.timer / 1.0, 0, 1); ctx.save(); ctx.globalAlpha = alpha; ctx.font = `800 20px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = c.moveRefund; ctx.shadowColor = c.matchGreenGlow; ctx.shadowBlur = 16; ctx.fillText('+1 MOVE', rp.x, rp.y); ctx.restore(); }
      if (s.wrongLaneFlash > 0) this._renderWrongLaneWarning(ctx);
      if (s.latchAnim) this._renderLatchBeam(ctx, s.latchAnim);
      if (s.completionAnim) this._renderCompletionAnim(ctx, s.completionAnim);
      PressureSystem.renderStabilizeFx(ctx);
      this._renderPressureMeters(ctx);
      this._renderCircuitFeedback(ctx);
      this._renderPressureWarning(ctx);
      this._renderReadouts(ctx);
      this._renderMovePanel(ctx); this._renderLatchCounter(ctx);
      const m = Input.mouse;
      if (m.inside) { ctx.strokeStyle = m.down ? c.copper : c.ice; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(m.worldX, m.worldY, 12, 0, Math.PI * 2); ctx.stroke(); }
    }
    _renderLaneBackgrounds(ctx) {
      const s = game.session, activeId = s.activeLaneId;
      for (const lane of this.laneGroups) {
        const isActive = activeId === lane.id, isDim = activeId !== -1 && !isActive;
        const top = lane.id === 0 ? 200 : 370, height = 160;
        const grad = ctx.createLinearGradient(0, top, 0, top + height);
        const glow = lane.id === 0 ? 'rgba(155, 231, 255,' : 'rgba(212, 130, 74,';
        grad.addColorStop(0, `${glow}0)`);
        grad.addColorStop(0.15, `${glow}${isActive ? 0.22 : isDim ? 0.08 : 0.14})`);
        grad.addColorStop(0.85, `${glow}${isActive ? 0.22 : isDim ? 0.08 : 0.14})`);
        grad.addColorStop(1, `${glow}0)`);
        ctx.fillStyle = grad; ctx.fillRect(140, top, 420, height);
        ctx.save();
        if (isActive) {
          const pulse = 0.55 + 0.45 * Math.sin(game.clock * 3.5);
          ctx.strokeStyle = lane.color; ctx.globalAlpha = 0.55 + pulse * 0.4;
          ctx.lineWidth = 2.5 + pulse * 0.8; ctx.shadowColor = lane.color; ctx.shadowBlur = 14 + pulse * 10;
          ctx.strokeRect(140, top, 420, height);
        } else {
          ctx.strokeStyle = lane.color; ctx.globalAlpha = isDim ? 0.14 : 0.3;
          ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]); ctx.strokeRect(140, top, 420, height); ctx.setLineDash([]);
        }
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.18)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(140, 365); ctx.lineTo(560, 365); ctx.stroke();
      ctx.font = `700 13px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      for (const lane of this.laneGroups) {
        const isActive = activeId === lane.id, isDim = activeId !== -1 && !isActive;
        ctx.globalAlpha = isDim ? 0.4 : isActive ? 1 : 0.75; ctx.fillStyle = lane.color;
        ctx.fillText(lane.label, 148, lane.id === 0 ? 206 : 376);
      }
      ctx.globalAlpha = 1;
    }
    _renderLaneConnections(ctx) {
      const s = game.session, t = game.clock;
      for (const lane of this.laneGroups) {
        const latch = this.latches[lane.latchIndex]; if (!latch) continue;
        const isActive = s.activeLaneId === lane.id, allMatch = this.laneAllMatch(lane), activated = latch.activated;
        for (const strip of lane.strips) {
          const tip = strip.getTipPoint();
          const fromX = tip.x, fromY = tip.y, toX = latch.position.x - 26, toY = latch.position.y;
          ctx.save(); ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(5, 13, 22, 0.7)'; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY); ctx.stroke();
          const traceColor = activated ? CONFIG.colors.matchGreen : allMatch ? CONFIG.colors.targetMarker : lane.color;
          const baseAlpha = activated ? 0.85 : allMatch ? 0.85 : isActive ? 0.55 : 0.28;
          ctx.strokeStyle = traceColor; ctx.globalAlpha = baseAlpha; ctx.lineWidth = activated ? 3 : isActive ? 2.5 : 1.8;
          ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY); ctx.stroke();
          if (activated) {
            ctx.globalAlpha = 1;
            for (let k = 0; k < 4; k++) {
              const phase = ((t * 0.9 + k / 4) % 1);
              const dx = lerp(fromX, toX, phase), dy = lerp(fromY, toY, phase);
              ctx.fillStyle = CONFIG.colors.matchGreenGlow; ctx.shadowColor = CONFIG.colors.matchGreenGlow; ctx.shadowBlur = 12;
              ctx.beginPath(); ctx.arc(dx, dy, 3.5, 0, Math.PI * 2); ctx.fill();
            }
          } else if (allMatch) {
            ctx.globalAlpha = 1;
            for (let k = 0; k < 3; k++) {
              const phase = ((t * 1.6 + k / 3) % 1);
              const dx = lerp(fromX, toX, phase), dy = lerp(fromY, toY, phase);
              ctx.fillStyle = CONFIG.colors.targetMarkerGlow; ctx.shadowColor = CONFIG.colors.targetMarkerGlow; ctx.shadowBlur = 10;
              ctx.beginPath(); ctx.arc(dx, dy, 3, 0, Math.PI * 2); ctx.fill();
            }
          }
          ctx.restore();
        }
      }
    }
    _renderCircuitStatus(ctx) {
      const s = game.session;
      for (const lane of this.laneGroups) {
        const latch = this.latches[lane.latchIndex];
        const allMatch = this.laneAllMatch(lane);
        const isActive = s.activeLaneId === lane.id;
        const y = lane.id === 0 ? 340 : 505;
        const x = 148;
        let status = 'idle', color = CONFIG.colors.statusIdle;
        if (latch.activated) { status = 'LATCHED'; color = CONFIG.colors.statusLatched; }
        else if (allMatch) { status = 'READY — PRESS E'; color = CONFIG.colors.statusReady; }
        else if (isActive) { status = 'MATCHING'; color = CONFIG.colors.statusMatching; }
        ctx.save();
        ctx.font = `700 11px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        const pulse = allMatch ? 0.5 + 0.5 * Math.sin(game.clock * 6) : 1;
        ctx.globalAlpha = allMatch ? 0.6 + pulse * 0.4 : 0.85;
        ctx.fillText(status, x, y);
        ctx.restore();
      }
    }
    _renderLatch(ctx, latch) {
      const c = CONFIG.colors, p = latch.position, pulse = 0.5 + 0.5 * Math.sin(game.clock * 4);
      const lane = this.laneGroups.find(l => l.id === latch.laneId);
      const allMatch = lane ? this.laneAllMatch(lane) : false;
      ctx.fillStyle = latch.activated ? 'rgba(74, 222, 128, 0.3)' : allMatch ? 'rgba(251, 191, 36, 0.22)' : 'rgba(8, 20, 34, 0.9)';
      ctx.fillRect(p.x - 24, p.y - 24, 48, 48);
      ctx.strokeStyle = latch.activated ? c.matchGreen : allMatch ? c.targetMarker : 'rgba(155, 231, 255, 0.5)';
      ctx.lineWidth = latch.activated || allMatch ? 3 : 2;
      if (allMatch && !latch.activated) { ctx.save(); ctx.shadowColor = c.targetMarkerGlow; ctx.shadowBlur = 12 + pulse * 10; ctx.strokeRect(p.x - 24, p.y - 24, 48, 48); ctx.restore(); }
      else ctx.strokeRect(p.x - 24, p.y - 24, 48, 48);
      ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
      ctx.fillStyle = latch.activated ? c.matchGreen : allMatch ? 'rgba(251, 191, 36, 0.4)' : 'rgba(155, 231, 255, 0.2)'; ctx.fill();
      ctx.strokeStyle = latch.activated ? c.matchGreenGlow : allMatch ? c.targetMarkerGlow : 'rgba(155, 231, 255, 0.6)'; ctx.lineWidth = 2; ctx.stroke();
      if (latch.activated) { ctx.strokeStyle = '#0a1a12'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p.x - 6, p.y); ctx.lineTo(p.x - 1, p.y + 5); ctx.lineTo(p.x + 7, p.y - 5); ctx.stroke(); }
      if (!latch.activated) { ctx.save(); ctx.globalAlpha = 0.7 + pulse * 0.3; ctx.font = `700 11px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillStyle = allMatch ? c.targetMarker : 'rgba(251, 191, 36, 0.7)'; ctx.fillText(`TARGET ${latch.targetTemp}°`, p.x, p.y - 30); ctx.restore(); }
      ctx.font = `600 10px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = latch.activated ? c.matchGreen : allMatch ? c.targetMarker : 'rgba(155, 231, 255, 0.7)';
      ctx.fillText(latch.activated ? 'LATCHED' : allMatch ? 'READY' : 'LATCH', p.x, p.y + 26);
    }
    _renderLatchActivationEffects(ctx) {
      const s = game.session;
      for (const fx of s.latchActivationEffects) {
        const t = 1 - fx.timer / fx.maxTimer;
        ctx.save(); ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = CONFIG.colors.matchGreen; ctx.shadowColor = CONFIG.colors.matchGreenGlow; ctx.shadowBlur = 20;
        ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(fx.x, fx.y, 30 + t * 90, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
    _renderSelectedInfo(ctx, strip) {
      const c = CONFIG.colors, lane = this.getLaneForStrip(strip);
      const panelW = 260, panelH = 110, panelX = 600, panelY = 160;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.88)'; ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = strip.isExactMatch() ? c.matchGreen : lane ? lane.color : c.stripSelected; ctx.lineWidth = 2; ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.font = `600 13px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : lane ? lane.color : c.stripSelected;
      ctx.fillText(`${lane ? lane.label : 'Strip'} — Strip #${strip.id + 1}`, panelX + 10, panelY + 8);
      const curT = HeatCalc.heatToTemp(strip.heat), tgtT = HeatCalc.heatToTemp(strip.targetHeat);
      ctx.font = `700 18px ${CONFIG.font}`; ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.frost;
      ctx.fillText(`Now: ${curT}°`, panelX + 10, panelY + 30);
      ctx.font = `600 14px ${CONFIG.font}`; ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.targetMarker;
      ctx.fillText(`Target: ${tgtT}°`, panelX + 10, panelY + 56);
      if (strip.isExactMatch()) { ctx.font = `700 12px ${CONFIG.font}`; ctx.fillStyle = c.matchGreen; ctx.fillText('✓ EXACT', panelX + 150, panelY + 30); }
      else { const diff = Math.abs(curT - tgtT); ctx.font = `500 12px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText(`Δ ${diff}°`, panelX + 150, panelY + 30); }
      ctx.font = `500 11px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.6)';
      ctx.fillText(`Step ${strip.getStep()} / ${strip.getTargetStep()}`, panelX + 10, panelY + 80);
      ctx.fillStyle = CONFIG.colors.resistanceBar;
      ctx.fillText(`Bend resistance ×${strip.resistance.toFixed(2)}`, panelX + 10, panelY + 94);
    }
    _renderMatchFeedback(ctx) {
      const fb = game.session.matchFeedback, c = CONFIG.colors;
      const alpha = clamp(fb.timer / 0.8, 0, 1), isSuccess = fb.type === 'success';
      const bannerW = 420, bannerH = 60, bannerX = (CONFIG.world.width - bannerW) / 2, bannerY = 240;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = isSuccess ? 'rgba(74, 222, 128, 0.25)' : 'rgba(255, 106, 87, 0.25)'; ctx.fillRect(bannerX, bannerY, bannerW, bannerH);
      ctx.strokeStyle = isSuccess ? c.matchGreen : c.mismatchRed; ctx.lineWidth = 3; ctx.strokeRect(bannerX, bannerY, bannerW, bannerH);
      ctx.font = `700 22px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = isSuccess ? c.matchGreen : c.mismatchRed;
      ctx.fillText(isSuccess ? '✓ EXACT MATCH — LATCH ACTIVATED!' : '✗ INCORRECT TEMPERATURE', CONFIG.world.width / 2, bannerY + bannerH / 2);
      ctx.restore();
    }
    _renderWrongLaneWarning(ctx) {
      const s = game.session, c = CONFIG.colors;
      const alpha = clamp(s.wrongLaneFlash, 0, 1);
      ctx.save(); ctx.globalAlpha = alpha * 0.25; ctx.fillStyle = c.wrongLane;
      ctx.fillRect(Renderer.view.left, Renderer.view.top, Renderer.view.right - Renderer.view.left, Renderer.view.bottom - Renderer.view.top);
      ctx.restore();
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * 8);
      ctx.save(); ctx.font = `700 18px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = `rgba(255, 138, 106, ${0.7 + pulse * 0.3})`; ctx.fillText('⚠ WRONG LANE — THIS LATCH BELONGS TO ANOTHER LANE', CONFIG.world.width / 2, 200);
      ctx.restore();
    }
    _renderLatchBeam(ctx, anim) {
      const c = CONFIG.colors, t = 1 - (anim.timer / CONFIG.latchAnim.travelTime);
      const from = anim.from, to = anim.to, px = lerp(from.x, to.x, t), py = lerp(from.y, to.y, t);
      ctx.save(); ctx.strokeStyle = `rgba(74, 222, 128, ${0.8 * (1 - t)})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(px, py); ctx.stroke();
      ctx.fillStyle = c.matchGreen; ctx.shadowColor = c.matchGreenGlow; ctx.shadowBlur = 20;
      ctx.beginPath(); ctx.arc(px, py, 8 + (1 - t) * 8, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    _renderCompletionAnim(ctx, anim) {
      for (const p of anim.particles) { if (p.life <= 0) continue; const alpha = clamp(p.life / p.maxLife, 0, 1); ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    }
    _renderLatchCounter(ctx) {
      const c = CONFIG.colors, total = this.latches.length, done = this.latches.filter(l => l.activated).length;
      const x = 20, y = 20, w = 200, h = 50;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = done === total ? c.matchGreen : 'rgba(155, 231, 255, 0.5)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      ctx.font = `600 12px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText('LATCHES ACTIVATED', x + 10, y + 8);
      ctx.font = `700 20px ${CONFIG.font}`; ctx.fillStyle = done === total ? c.matchGreen : c.frost; ctx.fillText(`${done} / ${total}`, x + 10, y + 24);
    }
    _renderMovePanel(ctx) {
      const c = CONFIG.colors, s = game.session, moves = s.movesRemaining, max = s.movesMax;
      const warn = moves <= CONFIG.moves.warningThreshold && moves > 0, critical = moves <= 0;
      const x = CONFIG.world.width - 240, y = 20, w = 220, h = 76;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)'; ctx.fillRect(x, y, w, h);
      let borderColor = 'rgba(155, 231, 255, 0.5)';
      if (critical) borderColor = c.moveCritical; else if (warn) borderColor = c.moveWarning;
      else if (s.moveRefundFlash > 0) borderColor = c.moveRefund;
      ctx.strokeStyle = borderColor; ctx.lineWidth = s.movePulse > 0 ? 3 : 2; ctx.strokeRect(x, y, w, h);
      if (s.movePulse > 0) { ctx.save(); ctx.globalAlpha = s.movePulse * 0.35; ctx.fillStyle = c.moveConsume; ctx.fillRect(x, y, w, h); ctx.restore(); }
      if (s.moveRefundFlash > 0) { ctx.save(); ctx.globalAlpha = s.moveRefundFlash * 0.35; ctx.fillStyle = c.moveRefund; ctx.fillRect(x, y, w, h); ctx.restore(); }
      ctx.font = `600 11px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText('MOVES REMAINING', x + 10, y + 8);
      ctx.font = `700 26px ${CONFIG.font}`;
      const countColor = critical ? c.moveCritical : warn ? c.moveWarning : s.moveRefundFlash > 0 ? c.moveRefund : c.frost;
      ctx.fillStyle = countColor; ctx.fillText(`${moves}`, x + 10, y + 24);
      ctx.font = `500 13px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.55)';
      ctx.fillText(`/ ${max}`, x + 10 + (moves >= 10 ? 34 : 22), y + 34);
      const pipX = x + 80, pipY = y + 30, pipW = 8, pipH = 16, pipGap = 3;
      for (let i = 0; i < max; i++) {
        const filled = i < moves, px = pipX + i * (pipW + pipGap); if (px + pipW > x + w - 8) break;
        ctx.fillStyle = filled ? (warn ? c.moveWarning : critical ? c.moveCritical : c.moveNormal) : 'rgba(63, 168, 201, 0.2)';
        ctx.fillRect(px, pipY, pipW, pipH);
      }
      if (warn && !critical) { const blink = 0.5 + 0.5 * Math.sin(game.clock * 6); ctx.font = `600 10px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillStyle = `rgba(251, 191, 36, ${0.6 + blink * 0.4})`; ctx.fillText('⚠ LOW MOVES', x + 10, y + h - 6); }
      if (critical) { ctx.font = `700 10px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillStyle = c.moveCritical; ctx.fillText('✗ NO MOVES LEFT', x + 10, y + h - 6); }
      if (s.moveRefundFlash > 0) { const alpha = clamp(s.moveRefundFlash, 0, 1); ctx.save(); ctx.globalAlpha = alpha; ctx.font = `700 14px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = c.moveRefund; ctx.fillText('+1 MOVE REFUNDED', x + w / 2, y - 14); ctx.restore(); }
    }
    _renderPressureMeters(ctx) {
      const s = game.session, c = CONFIG.colors, UI = CONFIG.pressure.UI;
      const stateColor = { full: c.pressureFull, high: c.pressureHigh, mid: c.pressureMid, low: c.pressureLow, critical: c.pressureLow };
      const col = stateColor[s.pressureState] || c.pressureHigh;
      PressureSystem.renderMeter(ctx, UI.meterX, UI.meterY, UI.meterW, UI.meterH, 'THERMAL PRESSURE', s.pressureDisplay, col);
      if (this.laneGroups) {
        let y = UI.meterY + UI.meterH + UI.meterGap;
        for (const lane of this.laneGroups) {
          const val = s.lanePressureDisplay[lane.id] ?? 0;
          const st = PressureSystem.classify(val);
          PressureSystem.renderMeter(ctx, UI.meterX, y, UI.meterW, 10, lane.label, val, stateColor[st] || lane.color);
          y += 18;
        }
      }
    }
    _renderPressureWarning(ctx) {
      const s = game.session;
      if (s.pressureState !== 'critical' && s.pressureState !== 'low') return;
      const c = CONFIG.colors;
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * (s.pressureState === 'critical' ? 7 : 4));
      const alpha = s.pressureState === 'critical' ? 0.35 + pulse * 0.35 : 0.18 + pulse * 0.18;
      ctx.save();
      ctx.fillStyle = `rgba(255, 106, 87, ${alpha})`;
      ctx.fillRect(Renderer.view.left, Renderer.view.top, Renderer.view.right - Renderer.view.left, Renderer.view.bottom - Renderer.view.top);
      ctx.strokeStyle = c.pressureLow; ctx.lineWidth = 6 + pulse * 4; ctx.globalAlpha = alpha + 0.15;
      ctx.strokeRect(6, 6, CONFIG.world.width - 12, CONFIG.world.height - 12);
      ctx.globalAlpha = 1;
      ctx.font = `800 16px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = c.pressureLow;
      ctx.fillText(s.pressureState === 'critical' ? '⚠ CRITICAL PRESSURE' : '⚠ PRESSURE LOW', CONFIG.world.width / 2, 28);
      ctx.restore();
    }
    _renderCircuitFeedback(ctx) {
      const s = game.session;
      if (!this.laneGroups) return;
      for (const fb of s.circuitFeedback) {
        const lane = this.laneGroups.find(l => l.id === fb.laneId); if (!lane) continue;
        const t = fb.timer / fb.maxTimer;
        const alpha = clamp(t, 0, 1);
        const color = fb.type === 'success' ? CONFIG.colors.circuitSuccess
          : fb.type === 'near' ? CONFIG.colors.circuitNear : CONFIG.colors.circuitFault;
        const glow = fb.type === 'success' ? CONFIG.colors.circuitSuccessGlow
          : fb.type === 'near' ? CONFIG.colors.circuitNearGlow : CONFIG.colors.circuitFaultGlow;
        const latch = this.getLatchForLane(lane.id); if (!latch) continue;
        for (const strip of lane.strips) {
          const tip = strip.getTipPoint();
          ctx.save(); ctx.globalAlpha = alpha;
          ctx.strokeStyle = color; ctx.shadowColor = glow; ctx.shadowBlur = 14;
          ctx.lineWidth = 3 + (1 - t) * 3;
          ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(latch.position.x, latch.position.y); ctx.stroke();
          const phase = (1 - t) * 1.0;
          const px = lerp(tip.x, latch.position.x, phase), py = lerp(tip.y, latch.position.y, phase);
          ctx.fillStyle = color; ctx.beginPath(); ctx.arc(px, py, 6 + (1 - t) * 4, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
    }
    _renderReadouts(ctx) {
      const s = game.session, c = CONFIG.colors;
      const x = 20, y = 500, w = 220, h = 92;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 20, 34, 0.9)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = c.panelEdge; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      const sel = s.selectedStrip >= 0 ? s.strips[s.selectedStrip] : null;
      ctx.font = `600 10px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.65)'; ctx.fillText('TEMPERATURE', x + 10, y + 8);
      ctx.font = `700 22px ${CONFIG.font}`; ctx.fillStyle = c.frost;
      if (sel) {
        const cur = HeatCalc.heatToTemp(sel.heat), tgt = HeatCalc.heatToTemp(sel.targetHeat);
        ctx.fillText(`${cur}°`, x + 10, y + 22);
        ctx.font = `500 12px ${CONFIG.font}`; ctx.fillStyle = sel.isExactMatch() ? c.matchGreen : c.targetMarker;
        ctx.fillText(`target ${tgt}°`, x + 100, y + 30);
      } else {
        ctx.fillText('—', x + 10, y + 22);
        ctx.font = `500 11px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230,245,251,0.5)';
        ctx.fillText('no strip selected', x + 100, y + 30);
      }
      ctx.font = `600 10px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.65)';
      ctx.fillText('PRESSURE', x + 10, y + 54);
      const st = s.pressureState;
      const pcol = st === 'critical' || st === 'low' ? c.pressureLow : st === 'mid' ? c.pressureMid : c.pressureHigh;
      ctx.font = `700 22px ${CONFIG.font}`; ctx.fillStyle = pcol;
      ctx.fillText(`${Math.round(s.pressureDisplay)}%`, x + 10, y + 66);
      ctx.font = `600 11px ${CONFIG.font}`; ctx.fillStyle = pcol;
      ctx.fillText(st.toUpperCase(), x + 120, y + 74);
      ctx.restore();
    }
  }

  class FrostbiteCorridor extends Level {
    static meta = { id: 3, label: 'Frostbite Corridor' };
    init() {
      const cfg = CONFIG.level3, session = game.session;
      const corridor = cfg.corridor;
      this.sections = corridor.sections.map(s => ({ ...s }));
      this.safeGaps = corridor.safeGaps.map(g => ({ ...g }));
      this.strips = []; this.latches = []; this.sectionGroups = [];
      let stripId = 0;
      for (let si = 0; si < this.sections.length; si++) {
        const sec = this.sections[si];
        const group = { id: sec.id, label: sec.label, color: [CONFIG.colors.sectionA, CONFIG.colors.sectionB, CONFIG.colors.sectionC][si], glow: [CONFIG.colors.sectionAGlow, CONFIG.colors.sectionBGlow, CONFIG.colors.sectionCGlow][si], strips: [], targetTemp: sec.targetTemp, x: sec.x, y: sec.y, w: sec.w, h: sec.h };
        const perSection = 2;
        for (let k = 0; k < perSection; k++) {
          const sx = sec.x + 30 + k * 14;
          const sy = sec.y + 30 + k * 52;
          const strip = new BimetalStrip({ x: sx, y: sy, length: 150, thickness: 14, id: stripId, initialHeat: HeatCalc.tempToHeat(30 + k * 20 + si * 10), targetHeat: HeatCalc.tempToHeat(sec.targetTemp) });
          strip.setBend(HeatCalc.tempToHeat(30 + k * 20 + si * 10) * CONFIG.strip.bendMax);
          strip.sectionId = sec.id; strip.localIndex = k;
          this.strips.push(strip); group.strips.push(strip);
          stripId++;
        }
        this.sectionGroups.push(group);
        this.latches.push({ id: sec.id, sectionId: sec.id, strip: group.strips[0], activated: false, position: { x: sec.x + sec.w - 50, y: sec.y + sec.h / 2 }, targetTemp: sec.targetTemp });
      }
      session.strips = this.strips; session.latches = this.latches;
      session.selectedStrip = -1; session.matchFeedback = null; session.matchCount = 0;
      session.movesRemaining = cfg.moves; session.movesMax = cfg.moves;
      session.moveConsumeTimer = 0; session.movePulse = 0; session.moveRefundFlash = 0;
      session.pendingGameOver = false; session.gameOverReason = null; session.levelComplete = false;
      session.tutorialStep = 4; session.tutorialComplete = true; session.tutorialDismissed = true;
      session.tutorialHintTimer = 0; session.firstSelectionDone = true;
      session.bendExplained = true; session.matchExplained = true; session.refundExplained = true;
      session.refundPopup = null; session.latchAnim = null; session.doorOpenProgress = 0; session.completionAnim = null;
      session.activeLaneId = -1; session.wrongLaneFlash = 0; session.wrongLaneLatchId = -1; session.latchActivationEffects = [];
      session.timeRemaining = cfg.timeLimit; session.timeMax = cfg.timeLimit;
      session.fractureCooldowns = {}; session.fractureFlash = 0; session.fracturePopups = []; session.fractureEvents = 0;
      session.hazardZones = []; session.crackParticles = []; session.fractureShake = 0; session.fractureShakeAmp = 0;
      session.fractureCount = 0; session.fractureBlocked = {}; session.latchStatus = [];
      session.lanePressures = []; session.lanePressureAvg = 0; session.timerFlash = 0;
      session.lanePressureTargets = []; session.lanePressureDisplay = [];
      session.pressureAvg = CONFIG.pressure.start; session.pressureDisplay = CONFIG.pressure.start;
      session.pressureState = 'full'; session.pressureStabilizeFx = []; session.circuitFeedback = [];
      session.victoryAnim = null; session.hazardEdgeFlash = 0; session.hazardEdgeSide = null;
      session.hazardLabels = []; session.latchBanners = []; session.timerTickAccum = 0;
      session.corePulse = 0; session.coreSpin = 0; session.coreFaults = 0; session.circuitPanel = [];
      HazardSystem.init();
    }
    getLaneForStrip(strip) { return this.sectionGroups.find(g => g.strips.includes(strip)) || null; }
    getLatchForLane(laneId) { return this.latches.find(l => l.id === laneId) || null; }
    update(dt) {
      const strips = this.strips, s = game.session;
      if (s.timeRemaining > 0) {
        s.timeRemaining = Math.max(0, s.timeRemaining - dt);
        if (s.timeRemaining <= 0 && !this.latches.every(l => l.activated)) { s.gameOverReason = 'out_of_time'; setState(GameState.GAME_OVER); return; }
      }
      if (s.moveConsumeTimer > 0) s.moveConsumeTimer -= dt;
      if (s.movePulse > 0) s.movePulse = Math.max(0, s.movePulse - dt * 3);
      if (s.moveRefundFlash > 0) s.moveRefundFlash = Math.max(0, s.moveRefundFlash - dt * 2.5);
      if (s.matchFeedback) { s.matchFeedback.timer -= dt; if (s.matchFeedback.timer <= 0) s.matchFeedback = null; }
      if (s.refundPopup) { s.refundPopup.timer -= dt; s.refundPopup.y -= 30 * dt; if (s.refundPopup.timer <= 0) s.refundPopup = null; }
      if (s.latchAnim) { s.latchAnim.timer -= dt; if (s.latchAnim.timer <= 0) s.latchAnim = null; }
      if (s.doorOpenProgress < 1 && this.latches.every(l => l.activated)) s.doorOpenProgress = Math.min(1, s.doorOpenProgress + dt / CONFIG.latchAnim.doorOpenTime);
      if (s.completionAnim) { const ca = s.completionAnim; ca.timer -= dt; for (const p of ca.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; } if (ca.timer <= 0) s.completionAnim = null; }
      if (s.fractureFlash > 0) s.fractureFlash = Math.max(0, s.fractureFlash - dt * 2.5);
      PressureSystem.update(dt, this);
      for (const strip of this.strips) strip.resistance = PressureSystem.resistanceFor(strip, this);
      PressureSystem.updateFx(dt);
      if (Input.mouse.clicked && Input.mouse.inside) {
        const mx = Input.mouse.worldX, my = Input.mouse.worldY;
        let clickedStrip = -1;
        for (let i = strips.length - 1; i >= 0; i--) if (strips[i].hitTest(mx, my)) { clickedStrip = i; break; }
        for (let i = 0; i < strips.length; i++) strips[i].selected = (i === clickedStrip);
        s.selectedStrip = clickedStrip;
      }
      const canBend = s.movesRemaining > 0 && game.state === GameState.PLAYING;
      const selectedIdx = s.selectedStrip;
      if (selectedIdx >= 0 && selectedIdx < strips.length) {
        const strip = strips[selectedIdx];
        const leftDown = Input.isDown('KeyA') || Input.isDown('ArrowLeft');
        const rightDown = Input.isDown('KeyD') || Input.isDown('ArrowRight');
        if (canBend && !strip.latched) {
          if (leftDown && !rightDown) strip.startBendLeft();
          else if (rightDown && !leftDown) strip.startBendRight();
          else strip.stopBending();
        } else strip.stopBending();
      } else for (const strip of strips) strip.stopBending();
      for (const strip of strips) strip.update(dt, canBend);
      if (selectedIdx >= 0 && selectedIdx < strips.length && canBend) {
        const strip = strips[selectedIdx];
        if (!strip.latched && strip.hasChangedStep() && s.moveConsumeTimer <= 0) {
          strip.consumeStep();
          s.movesRemaining = Math.max(0, s.movesRemaining - 1);
          s.moveConsumeTimer = CONFIG.moves.consumeCooldown; s.movePulse = 1;
          if (s.movesRemaining <= 0 && !this.latches.every(l => l.activated)) s.pendingGameOver = true;
        }
      }
      if (s.pendingGameOver && s.movePulse <= 0.1) {
        s.pendingGameOver = false;
        if (!this.latches.every(l => l.activated)) { s.gameOverReason = 'out_of_moves'; setState(GameState.GAME_OVER); }
      }
      const mx = Input.mouse.worldX, my = Input.mouse.worldY;
      for (let i = 0; i < strips.length; i++) strips[i].hovered = Input.mouse.inside && strips[i].hitTest(mx, my) && i !== selectedIdx;
      if (selectedIdx >= 0 && selectedIdx < strips.length) s.temperature = strips[selectedIdx].heat;
      else { let sum = 0; for (const st of strips) sum += st.heat; s.temperature = sum / strips.length; }
      HazardSystem.update(dt, game.clock, this.sections, strips, s);
      HazardSystem.updateParticles(dt, s);
    }
    render(ctx) {
      const s = game.session, c = CONFIG.colors;
      const shake = HazardSystem.renderShakeOffset(s);
      ctx.save(); ctx.translate(shake.x, shake.y);
      this._renderSections(ctx);
      HazardSystem.renderZones(ctx, game.clock);
      for (const latch of this.latches) this._renderLatch(ctx, latch);
      for (const strip of this.strips) strip.render(ctx);
      HazardSystem.renderParticles(ctx, s);
      ctx.restore();
      if (s.selectedStrip >= 0) this._renderSelectedInfo(ctx, this.strips[s.selectedStrip]);
      if (s.matchFeedback) this._renderMatchFeedback(ctx);
      if (s.fractureFlash > 0) this._renderFractureFlash(ctx);
      PressureSystem.renderStabilizeFx(ctx);
      this._renderPressureMeters(ctx);
      this._renderCircuitFeedback(ctx);
      this._renderPressureWarning(ctx);
      this._renderReadouts(ctx);
      this._renderMovePanel(ctx); this._renderLatchCounter(ctx); this._renderTimer(ctx);
      const m = Input.mouse;
      if (m.inside) { ctx.strokeStyle = m.down ? c.copper : c.ice; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(m.worldX, m.worldY, 12, 0, Math.PI * 2); ctx.stroke(); }
    }
    _renderSections(ctx) {
      for (let i = 0; i < this.sections.length; i++) {
        const sec = this.sections[i], group = this.sectionGroups[i];
        const latch = this.latches.find(l => l.sectionId === sec.id);
        const allMatch = group.strips.every(st => st.isExactMatch());
        ctx.save();
        const grad = ctx.createLinearGradient(sec.x, sec.y, sec.x, sec.y + sec.h);
        grad.addColorStop(0, 'rgba(10, 25, 40, 0.6)'); grad.addColorStop(1, 'rgba(5, 13, 22, 0.85)');
        ctx.fillStyle = grad; ctx.fillRect(sec.x, sec.y, sec.w, sec.h);
        ctx.strokeStyle = latch && latch.activated ? CONFIG.colors.statusLatched : allMatch ? CONFIG.colors.statusReady : group.color;
        ctx.lineWidth = latch && latch.activated ? 3 : allMatch ? 2.5 : 1.5;
        if (allMatch && !(latch && latch.activated)) { ctx.setLineDash([8, 5]); ctx.lineDashOffset = -game.clock * 25; }
        ctx.strokeRect(sec.x, sec.y, sec.w, sec.h); ctx.setLineDash([]);
        ctx.font = `700 12px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = latch && latch.activated ? CONFIG.colors.statusLatched : allMatch ? CONFIG.colors.statusReady : group.color;
        ctx.fillText(sec.label, sec.x + 8, sec.y + 8);
        ctx.font = `600 10px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.65)';
        ctx.fillText(`TARGET ${sec.targetTemp}°`, sec.x + 8, sec.y + 24);
        ctx.restore();
      }
      for (const gap of this.safeGaps) {
        ctx.save();
        ctx.fillStyle = CONFIG.colors.gapSafeGlow; ctx.fillRect(gap.x, gap.y, gap.w, gap.h);
        ctx.strokeStyle = CONFIG.colors.gapSafe; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]);
        ctx.strokeRect(gap.x, gap.y, gap.w, gap.h); ctx.setLineDash([]);
        ctx.restore();
      }
    }
    _renderLatch(ctx, latch) {
      const c = CONFIG.colors, p = latch.position, pulse = 0.5 + 0.5 * Math.sin(game.clock * 4);
      const group = this.sectionGroups.find(g => g.id === latch.sectionId);
      const allMatch = group ? group.strips.every(st => st.isExactMatch()) : false;
      ctx.fillStyle = latch.activated ? 'rgba(74, 222, 128, 0.3)' : allMatch ? 'rgba(251, 191, 36, 0.22)' : 'rgba(8, 20, 34, 0.9)';
      ctx.fillRect(p.x - 20, p.y - 20, 40, 40);
      ctx.strokeStyle = latch.activated ? c.matchGreen : allMatch ? c.targetMarker : 'rgba(155, 231, 255, 0.5)';
      ctx.lineWidth = latch.activated || allMatch ? 3 : 2;
      if (allMatch && !latch.activated) { ctx.save(); ctx.shadowColor = c.targetMarkerGlow; ctx.shadowBlur = 10 + pulse * 8; ctx.strokeRect(p.x - 20, p.y - 20, 40, 40); ctx.restore(); }
      else ctx.strokeRect(p.x - 20, p.y - 20, 40, 40);
      ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
      ctx.fillStyle = latch.activated ? c.matchGreen : 'rgba(155, 231, 255, 0.2)'; ctx.fill();
      if (latch.activated) { ctx.strokeStyle = '#0a1a12'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p.x - 5, p.y); ctx.lineTo(p.x - 1, p.y + 4); ctx.lineTo(p.x + 6, p.y - 4); ctx.stroke(); }
    }
    _renderSelectedInfo(ctx, strip) {
      const c = CONFIG.colors;
      const panelW = 240, panelH = 100, panelX = 20, panelY = 90;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.88)'; ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = strip.isExactMatch() ? c.matchGreen : c.stripSelected; ctx.lineWidth = 2; ctx.strokeRect(panelX, panelY, panelW, panelH);
      const curT = HeatCalc.heatToTemp(strip.heat), tgtT = HeatCalc.heatToTemp(strip.targetHeat);
      ctx.font = `600 12px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.stripSelected;
      ctx.fillText(`Strip #${strip.id + 1}`, panelX + 10, panelY + 8);
      ctx.font = `700 18px ${CONFIG.font}`; ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.frost;
      ctx.fillText(`Now: ${curT}°`, panelX + 10, panelY + 26);
      ctx.font = `600 13px ${CONFIG.font}`; ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.targetMarker;
      ctx.fillText(`Target: ${tgtT}°`, panelX + 10, panelY + 52);
      ctx.font = `500 11px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.6)';
      ctx.fillText(`Step ${strip.getStep()} / ${strip.getTargetStep()}`, panelX + 10, panelY + 74);
      ctx.fillStyle = CONFIG.colors.resistanceBar;
      ctx.fillText(`Bend resistance ×${strip.resistance.toFixed(2)}`, panelX + 10, panelY + 88);
    }
    _renderMatchFeedback(ctx) {
      const fb = game.session.matchFeedback, c = CONFIG.colors;
      const alpha = clamp(fb.timer / 0.8, 0, 1), isSuccess = fb.type === 'success';
      const bannerW = 420, bannerH = 60, bannerX = (CONFIG.world.width - bannerW) / 2, bannerY = 240;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = isSuccess ? 'rgba(74, 222, 128, 0.25)' : 'rgba(255, 106, 87, 0.25)'; ctx.fillRect(bannerX, bannerY, bannerW, bannerH);
      ctx.strokeStyle = isSuccess ? c.matchGreen : c.mismatchRed; ctx.lineWidth = 3; ctx.strokeRect(bannerX, bannerY, bannerW, bannerH);
      ctx.font = `700 22px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = isSuccess ? c.matchGreen : c.mismatchRed;
      ctx.fillText(isSuccess ? '✓ SECTION MATCHED!' : '✗ INCORRECT TEMPERATURE', CONFIG.world.width / 2, bannerY + bannerH / 2);
      ctx.restore();
    }
    _renderFractureFlash(ctx) {
      const s = game.session;
      ctx.save(); ctx.globalAlpha = clamp(s.fractureFlash * 1.5, 0, 0.6);
      ctx.fillStyle = CONFIG.colors.fractureFlash;
      ctx.fillRect(Renderer.view.left, Renderer.view.top, Renderer.view.right - Renderer.view.left, Renderer.view.bottom - Renderer.view.top);
      ctx.restore();
    }
    _renderLatchCounter(ctx) {
      const c = CONFIG.colors, total = this.latches.length, done = this.latches.filter(l => l.activated).length;
      const x = 20, y = 20, w = 200, h = 50;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = done === total ? c.matchGreen : 'rgba(155, 231, 255, 0.5)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      ctx.font = `600 12px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText('SECTIONS LATCHED', x + 10, y + 8);
      ctx.font = `700 20px ${CONFIG.font}`; ctx.fillStyle = done === total ? c.matchGreen : c.frost; ctx.fillText(`${done} / ${total}`, x + 10, y + 24);
    }
    _renderMovePanel(ctx) {
      const c = CONFIG.colors, s = game.session, moves = s.movesRemaining, max = s.movesMax;
      const warn = moves <= CONFIG.moves.warningThreshold && moves > 0, critical = moves <= 0;
      const x = CONFIG.world.width - 240, y = 20, w = 220, h = 76;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)'; ctx.fillRect(x, y, w, h);
      let borderColor = 'rgba(155, 231, 255, 0.5)';
      if (critical) borderColor = c.moveCritical; else if (warn) borderColor = c.moveWarning;
      else if (s.moveRefundFlash > 0) borderColor = c.moveRefund;
      ctx.strokeStyle = borderColor; ctx.lineWidth = s.movePulse > 0 ? 3 : 2; ctx.strokeRect(x, y, w, h);
      ctx.font = `600 11px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText('MOVES REMAINING', x + 10, y + 8);
      ctx.font = `700 26px ${CONFIG.font}`;
      const countColor = critical ? c.moveCritical : warn ? c.moveWarning : s.moveRefundFlash > 0 ? c.moveRefund : c.frost;
      ctx.fillStyle = countColor; ctx.fillText(`${moves}`, x + 10, y + 24);
      ctx.font = `500 13px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.55)';
      ctx.fillText(`/ ${max}`, x + 10 + (moves >= 10 ? 34 : 22), y + 34);
    }
    _renderTimer(ctx) {
      const c = CONFIG.colors, s = game.session;
      const x = CONFIG.world.width / 2 - 80, y = 20, w = 160, h = 50;
      const frac = s.timeMax > 0 ? s.timeRemaining / s.timeMax : 1;
      const critical = frac <= 0.15, warn = frac <= 0.3;
      const col = critical ? c.timerCritical : warn ? c.timerWarning : c.timerNormal;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = col; ctx.lineWidth = critical ? 3 : 2; ctx.strokeRect(x, y, w, h);
      ctx.font = `600 10px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText('TIME REMAINING', x + w / 2, y + 6);
      ctx.font = `700 22px ${CONFIG.font}`; ctx.fillStyle = col;
      ctx.fillText(HeatCalc.formatClock(s.timeRemaining), x + w / 2, y + 20);
    }
    _renderPressureMeters(ctx) {
      const s = game.session, c = CONFIG.colors, UI = CONFIG.pressure.UI;
      const stateColor = { full: c.pressureFull, high: c.pressureHigh, mid: c.pressureMid, low: c.pressureLow, critical: c.pressureLow };
      const col = stateColor[s.pressureState] || c.pressureHigh;
      PressureSystem.renderMeter(ctx, UI.meterX, UI.meterY + 44, UI.meterW, UI.meterH, 'THERMAL PRESSURE', s.pressureDisplay, col);
    }
    _renderPressureWarning(ctx) {
      const s = game.session;
      if (s.pressureState !== 'critical' && s.pressureState !== 'low') return;
      const c = CONFIG.colors;
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * (s.pressureState === 'critical' ? 7 : 4));
      const alpha = s.pressureState === 'critical' ? 0.35 + pulse * 0.35 : 0.18 + pulse * 0.18;
      ctx.save();
      ctx.fillStyle = `rgba(255, 106, 87, ${alpha})`;
      ctx.fillRect(Renderer.view.left, Renderer.view.top, Renderer.view.right - Renderer.view.left, Renderer.view.bottom - Renderer.view.top);
      ctx.restore();
    }
    _renderCircuitFeedback(ctx) {
      const s = game.session;
      if (!this.sectionGroups) return;
      for (const fb of s.circuitFeedback) {
        const group = this.sectionGroups.find(g => g.id === fb.laneId); if (!group) continue;
        const t = fb.timer / fb.maxTimer;
        const alpha = clamp(t, 0, 1);
        const color = fb.type === 'success' ? CONFIG.colors.circuitSuccess
          : fb.type === 'near' ? CONFIG.colors.circuitNear : CONFIG.colors.circuitFault;
        const glow = fb.type === 'success' ? CONFIG.colors.circuitSuccessGlow
          : fb.type === 'near' ? CONFIG.colors.circuitNearGlow : CONFIG.colors.circuitFaultGlow;
        const latch = this.getLatchForLane(group.id); if (!latch) continue;
        for (const strip of group.strips) {
          const tip = strip.getTipPoint();
          ctx.save(); ctx.globalAlpha = alpha;
          ctx.strokeStyle = color; ctx.shadowColor = glow; ctx.shadowBlur = 14;
          ctx.lineWidth = 3 + (1 - t) * 3;
          ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(latch.position.x, latch.position.y); ctx.stroke();
          const phase = (1 - t) * 1.0;
          const px = lerp(tip.x, latch.position.x, phase), py = lerp(tip.y, latch.position.y, phase);
          ctx.fillStyle = color; ctx.beginPath(); ctx.arc(px, py, 6 + (1 - t) * 4, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
    }
    _renderReadouts(ctx) {
      const s = game.session, c = CONFIG.colors;
      const x = CONFIG.world.width - 240, y = 110, w = 220, h = 80;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 20, 34, 0.9)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = c.panelEdge; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      const sel = s.selectedStrip >= 0 ? s.strips[s.selectedStrip] : null;
      ctx.font = `600 10px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.65)'; ctx.fillText('TEMPERATURE', x + 10, y + 6);
      ctx.font = `700 20px ${CONFIG.font}`; ctx.fillStyle = c.frost;
      if (sel) {
        const cur = HeatCalc.heatToTemp(sel.heat), tgt = HeatCalc.heatToTemp(sel.targetHeat);
        ctx.fillText(`${cur}°`, x + 10, y + 18);
        ctx.font = `500 11px ${CONFIG.font}`; ctx.fillStyle = sel.isExactMatch() ? c.matchGreen : c.targetMarker;
        ctx.fillText(`target ${tgt}°`, x + 100, y + 24);
      } else { ctx.fillText('—', x + 10, y + 18); }
      ctx.font = `600 10px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.65)';
      ctx.fillText('PRESSURE', x + 10, y + 46);
      const st = s.pressureState;
      const pcol = st === 'critical' || st === 'low' ? c.pressureLow : st === 'mid' ? c.pressureMid : c.pressureHigh;
      ctx.font = `700 20px ${CONFIG.font}`; ctx.fillStyle = pcol;
      ctx.fillText(`${Math.round(s.pressureDisplay)}%`, x + 10, y + 58);
      ctx.font = `600 11px ${CONFIG.font}`; ctx.fillStyle = pcol;
      ctx.fillText(st.toUpperCase(), x + 120, y + 64);
      ctx.restore();
    }
  }

  class ThermalPressureVault extends Level {
    static meta = { id: 4, label: 'Thermal Pressure Vault' };
    init() {
      const adv = CONFIG.level4Advanced, session = game.session;
      const corridor = CONFIG.level4.corridor;
      this.lanes = corridor.lanes.map((l, i) => ({ ...l, targetTemp: adv.laneTargetTemps[i] }));
      this.laneGroups = []; this.strips = []; this.latches = [];
      let stripId = 0;
      for (let i = 0; i < this.lanes.length; i++) {
        const lane = this.lanes[i];
        const group = {
          id: lane.id, label: adv.laneLabels[i], color: adv.laneColors[i], glow: adv.laneGlows[i],
          strips: [], targetTemp: lane.targetTemp, latchIndex: i,
          x: lane.x, y: lane.y, w: lane.w, h: lane.h,
        };
        const perLane = 2;
        const initTemps = adv.initialTemps[i] || [30, 60];
        for (let k = 0; k < perLane; k++) {
          const sx = lane.x + 34 + k * 16;
          const sy = lane.y + 36 + k * 34;
          const strip = new BimetalStrip({
            x: sx, y: sy, length: 160, thickness: 13, id: stripId,
            initialHeat: HeatCalc.tempToHeat(initTemps[k]),
            targetHeat: HeatCalc.tempToHeat(lane.targetTemp),
          });
          strip.setBend(HeatCalc.tempToHeat(initTemps[k]) * CONFIG.strip.bendMax);
          strip.laneId = lane.id; strip.sectionId = lane.id; strip.localIndex = k;
          this.strips.push(strip); group.strips.push(strip);
          stripId++;
        }
        this.laneGroups.push(group);
        this.latches.push({
          id: i, laneId: lane.id, strip: group.strips[0], activated: false,
          position: { x: lane.x + lane.w - 62, y: lane.y + lane.h / 2 + 6 },
          targetTemp: lane.targetTemp,
        });
      }
      session.strips = this.strips; session.latches = this.latches;
      session.selectedStrip = -1; session.matchFeedback = null; session.matchCount = 0;
      session.movesRemaining = adv.moves; session.movesMax = adv.moves;
      session.moveConsumeTimer = 0; session.movePulse = 0; session.moveRefundFlash = 0;
      session.pendingGameOver = false; session.gameOverReason = null; session.levelComplete = false;
      session.tutorialStep = 4; session.tutorialComplete = true; session.tutorialDismissed = true;
      session.tutorialHintTimer = 0; session.firstSelectionDone = true;
      session.bendExplained = true; session.matchExplained = true; session.refundExplained = true;
      session.refundPopup = null; session.latchAnim = null; session.doorOpenProgress = 0; session.completionAnim = null;
      session.activeLaneId = -1; session.wrongLaneFlash = 0; session.wrongLaneLatchId = -1; session.latchActivationEffects = [];
      session.timeRemaining = adv.timeLimit; session.timeMax = adv.timeLimit;
      session.fractureCooldowns = {}; session.fractureFlash = 0; session.fracturePopups = []; session.fractureEvents = 0;
      session.hazardZones = []; session.crackParticles = []; session.fractureShake = 0; session.fractureShakeAmp = 0;
      session.fractureCount = 0; session.fractureBlocked = {}; session.latchStatus = [];
      session.lanePressures = []; session.lanePressureAvg = 0; session.timerFlash = 0;
      session.lanePressureTargets = []; session.lanePressureDisplay = [];
      session.pressureAvg = CONFIG.pressure.start; session.pressureDisplay = CONFIG.pressure.start;
      session.pressureState = 'full'; session.pressureStabilizeFx = []; session.circuitFeedback = [];
      session.victoryAnim = null; session.hazardEdgeFlash = 0; session.hazardEdgeSide = null;
      session.hazardLabels = []; session.latchBanners = []; session.timerTickAccum = 0;
      session.corePulse = 0; session.coreSpin = 0; session.coreFaults = 0; session.circuitPanel = [];
      HazardSystem.init();
      if (game.debug) PressureLevel4SelfTest.run(this);
    }
    getLaneForStrip(strip) { return this.laneGroups.find(g => g.strips.includes(strip)) || null; }
    getLatchForLane(laneId) { return this.latches.find(l => l.laneId === laneId) || null; }
    laneAllMatch(lane) { return lane.strips.every(st => st.isExactMatch()); }
    activateLane(laneId) {
      const s = game.session;
      if (s.activeLaneId !== laneId) { s.activeLaneId = laneId; s.wrongLaneFlash = 0; s.wrongLaneLatchId = -1; }
    }
    update(dt) {
      const strips = this.strips, s = game.session, adv = CONFIG.level4Advanced;
      if (s.timeRemaining > 0 && !s.victoryAnim) {
        s.timeRemaining = Math.max(0, s.timeRemaining - dt);
        const frac = s.timeMax > 0 ? s.timeRemaining / s.timeMax : 1;
        if (frac <= adv.timer.criticalRatio) {
          s.timerTickAccum += dt;
          if (s.timerTickAccum >= 1 / adv.timer.tickHz) { s.timerTickAccum = 0; HazardSystem._beep(520); }
        }
        if (s.timeRemaining <= 0 && !this.latches.every(l => l.activated)) { s.gameOverReason = 'out_of_time'; setState(GameState.GAME_OVER); return; }
      }
      if (s.moveConsumeTimer > 0) s.moveConsumeTimer -= dt;
      if (s.movePulse > 0) s.movePulse = Math.max(0, s.movePulse - dt * 3);
      if (s.moveRefundFlash > 0) s.moveRefundFlash = Math.max(0, s.moveRefundFlash - dt * 2.5);
      if (s.matchFeedback) { s.matchFeedback.timer -= dt; if (s.matchFeedback.timer <= 0) s.matchFeedback = null; }
      if (s.refundPopup) { s.refundPopup.timer -= dt; s.refundPopup.y -= 30 * dt; if (s.refundPopup.timer <= 0) s.refundPopup = null; }
      if (s.latchAnim) { s.latchAnim.timer -= dt; if (s.latchAnim.timer <= 0) s.latchAnim = null; }
      if (s.doorOpenProgress < 1 && this.latches.every(l => l.activated)) s.doorOpenProgress = Math.min(1, s.doorOpenProgress + dt / adv.victory.doorOpenTime);
      if (s.completionAnim) { const ca = s.completionAnim; ca.timer -= dt; for (const p of ca.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; } if (ca.timer <= 0) s.completionAnim = null; }
      if (s.fractureFlash > 0) s.fractureFlash = Math.max(0, s.fractureFlash - dt * 2.5);
      if (s.wrongLaneFlash > 0) s.wrongLaneFlash = Math.max(0, s.wrongLaneFlash - dt * 2.2);
      if (s.hazardEdgeFlash > 0) s.hazardEdgeFlash = Math.max(0, s.hazardEdgeFlash - dt * 2.5);
      for (let i = s.hazardLabels.length - 1; i >= 0; i--) {
        const lbl = s.hazardLabels[i]; lbl.timer -= dt; lbl.y -= adv.hazardFeedback.labelRise * dt;
        if (lbl.timer <= 0) s.hazardLabels.splice(i, 1);
      }
      for (let i = s.latchBanners.length - 1; i >= 0; i--) {
        s.latchBanners[i].timer -= dt;
        if (s.latchBanners[i].timer <= 0) s.latchBanners.splice(i, 1);
      }
      if (s.victoryAnim) {
        const va = s.victoryAnim;
        va.timer -= dt;
        for (const p of va.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += adv.victory.confettiGravity * dt; p.life -= dt; p.rot += p.vr * dt; }
        if (va.timer <= 0) s.victoryAnim = null;
      }
      PressureSystem.update(dt, this);
      for (const strip of this.strips) strip.resistance = PressureSystem.resistanceFor(strip, this);
      PressureSystem.updateFx(dt);
      if (Input.mouse.clicked && Input.mouse.inside) {
        const mx = Input.mouse.worldX, my = Input.mouse.worldY;
        let clickedStrip = -1;
        for (let i = strips.length - 1; i >= 0; i--) if (strips[i].hitTest(mx, my)) { clickedStrip = i; break; }
        for (let i = 0; i < strips.length; i++) strips[i].selected = (i === clickedStrip);
        s.selectedStrip = clickedStrip;
        if (clickedStrip >= 0) { const lane = this.getLaneForStrip(strips[clickedStrip]); if (lane) this.activateLane(lane.id); }
      }
      const canBend = s.movesRemaining > 0 && game.state === GameState.PLAYING && !s.victoryAnim;
      const selectedIdx = s.selectedStrip;
      if (selectedIdx >= 0 && selectedIdx < strips.length) {
        const strip = strips[selectedIdx];
        const leftDown = Input.isDown('KeyA') || Input.isDown('ArrowLeft');
        const rightDown = Input.isDown('KeyD') || Input.isDown('ArrowRight');
        if (canBend && !strip.latched) {
          if (leftDown && !rightDown) strip.startBendLeft();
          else if (rightDown && !leftDown) strip.startBendRight();
          else strip.stopBending();
        } else strip.stopBending();
      } else for (const strip of strips) strip.stopBending();
      for (const strip of strips) strip.update(dt, canBend);
      if (selectedIdx >= 0 && selectedIdx < strips.length && canBend) {
        const strip = strips[selectedIdx];
        if (!strip.latched && strip.hasChangedStep() && s.moveConsumeTimer <= 0) {
          strip.consumeStep();
          s.movesRemaining = Math.max(0, s.movesRemaining - 1);
          s.moveConsumeTimer = CONFIG.moves.consumeCooldown; s.movePulse = 1;
          if (s.movesRemaining <= 0 && !this.latches.every(l => l.activated)) s.pendingGameOver = true;
        }
      }
      if (s.pendingGameOver && s.movePulse <= 0.1) {
        s.pendingGameOver = false;
        if (!this.latches.every(l => l.activated)) { s.gameOverReason = 'out_of_moves'; setState(GameState.GAME_OVER); }
      }
      const mx = Input.mouse.worldX, my = Input.mouse.worldY;
      for (let i = 0; i < strips.length; i++) strips[i].hovered = Input.mouse.inside && strips[i].hitTest(mx, my) && i !== selectedIdx;
      if (selectedIdx >= 0 && selectedIdx < strips.length) s.temperature = strips[selectedIdx].heat;
      else { let sum = 0; for (const st of strips) sum += st.heat; s.temperature = sum / strips.length; }
      for (const strip of strips) {
        if (strip.isExactMatch()) continue;
        const diff = Math.abs(HeatCalc.heatToTemp(strip.heat) - HeatCalc.heatToTemp(strip.targetHeat));
        if (diff <= 10) {
          const lane = this.getLaneForStrip(strip);
          if (lane && !s.circuitFeedback.some(f => f.laneId === lane.id && f.type === 'near'))
            PressureSystem.pushCircuitFeedback(lane.id, 'near');
        }
      }
      const prevFractureEvents = s.fractureEvents;
      HazardSystem.update(dt, game.clock, this.lanes, strips, s);
      HazardSystem.updateParticles(dt, s);
      if (s.fractureEvents > prevFractureEvents) {
        const strip = strips[s.selectedStrip] || strips[0];
        const side = strip && strip.x < CONFIG.world.width / 2 ? 'left' : 'right';
        s.hazardEdgeSide = side;
        s.hazardEdgeFlash = adv.hazardFeedback.edgeFlashDuration;
        const lane = strip ? this.getLaneForStrip(strip) : null;
        if (lane) {
          s.hazardLabels.push({
            text: '⚠ FROST FRACTURE', x: lane.x + lane.w / 2, y: lane.y + 20,
            timer: adv.hazardFeedback.labelDuration, maxTimer: adv.hazardFeedback.labelDuration,
            color: CONFIG.colors.hazardLabel,
          });
        }
        if (strip) {
          const tip = strip.getTipPoint();
          const hc = adv.hazardFeedback;
          for (let i = 0; i < hc.sparkCount; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = hc.sparkSpeed * (0.5 + Math.random() * 0.7);
            s.crackParticles.push({
              x: tip.x, y: tip.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
              life: hc.sparkLife * (0.6 + Math.random() * 0.5), maxLife: hc.sparkLife,
              size: 2 + Math.random() * 2,
              color: Math.random() < 0.5 ? CONFIG.colors.hazardEdgeFlash : CONFIG.colors.hazardLabel,
            });
          }
        }
      }
    }
    render(ctx) {
      const s = game.session, c = CONFIG.colors, adv = CONFIG.level4Advanced;
      const shake = HazardSystem.renderShakeOffset(s);
      const pWarn = adv.pressureWarning;
      let extraShake = { x: 0, y: 0 };
      if (s.pressureState === 'critical') {
        const amp = pWarn.shakeAmp * (0.5 + 0.5 * Math.sin(game.clock * 30));
        extraShake = { x: Math.sin(game.clock * 80) * amp, y: Math.cos(game.clock * 60) * amp * 0.5 };
      }
      ctx.save();
      ctx.translate(shake.x + extraShake.x, shake.y + extraShake.y);
      for (const lane of this.laneGroups) {
        const isActive = s.activeLaneId === lane.id;
        const isDim = s.activeLaneId !== -1 && !isActive;
        LaneVisuals.renderLaneFrame(ctx, lane, isActive, isDim, game.clock);
      }
      this._renderLaneBackgrounds(ctx);
      this._renderLaneConnections(ctx);
      this._renderCircuitStatus(ctx);
      for (const latch of this.latches) {
        this._renderLatch(ctx, latch);
        const lane = this.laneGroups.find(l => l.id === latch.laneId);
        if (lane) LaneVisuals.renderLatchPointer(ctx, lane, latch, s.activeLaneId === lane.id);
      }
      for (const strip of this.strips) strip.render(ctx);
      this._renderLatchActivationEffects(ctx);
      HazardSystem.renderParticles(ctx, s);
      this._renderHazardLabels(ctx);
      ctx.restore();
      PressureSystem.renderStabilizeFx(ctx);
      this._renderPressureMeters(ctx);
      this._renderCircuitFeedback(ctx);
      this._renderPressureWarning(ctx);
      this._renderReadouts(ctx);
      if (s.selectedStrip >= 0) this._renderSelectedInfo(ctx, this.strips[s.selectedStrip]);
      if (s.matchFeedback) this._renderMatchFeedback(ctx);
      if (s.fractureFlash > 0) this._renderFractureFlash(ctx);
      if (s.hazardEdgeFlash > 0) this._renderHazardEdgeFlash(ctx);
      if (s.wrongLaneFlash > 0) this._renderWrongLaneWarning(ctx);
      if (s.latchAnim) this._renderLatchBeam(ctx, s.latchAnim);
      if (s.completionAnim) this._renderCompletionAnim(ctx, s.completionAnim);
      this._renderLatchBanners(ctx);
      this._renderMovePanel(ctx); this._renderLatchCounter(ctx); this._renderTimer(ctx);
      if (s.victoryAnim) this._renderVictoryAnim(ctx);
      const m = Input.mouse;
      if (m.inside && !s.victoryAnim) {
        ctx.strokeStyle = m.down ? c.copper : c.ice; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(m.worldX, m.worldY, 12, 0, Math.PI * 2); ctx.stroke();
      }
    }
    _renderLaneBackgrounds(ctx) {
      const s = game.session, activeId = s.activeLaneId;
      for (const lane of this.laneGroups) {
        const isActive = activeId === lane.id, isDim = activeId !== -1 && !isActive;
        const top = lane.y, height = lane.h;
        const grad = ctx.createLinearGradient(lane.x, top, lane.x + lane.w, top + height);
        const glow = lane.id === 0 ? 'rgba(155, 231, 255,' : lane.id === 1 ? 'rgba(212, 130, 74,'
          : lane.id === 2 ? 'rgba(196, 165, 255,' : 'rgba(74, 222, 128,';
        grad.addColorStop(0, `${glow}0)`);
        grad.addColorStop(0.15, `${glow}${isActive ? 0.22 : isDim ? 0.08 : 0.14})`);
        grad.addColorStop(0.85, `${glow}${isActive ? 0.22 : isDim ? 0.08 : 0.14})`);
        grad.addColorStop(1, `${glow}0)`);
        ctx.fillStyle = grad; ctx.fillRect(lane.x, lane.y, lane.w, lane.h);
      }
    }
    _renderLaneConnections(ctx) {
      const s = game.session, t = game.clock;
      for (const lane of this.laneGroups) {
        const latch = this.latches[lane.latchIndex]; if (!latch) continue;
        const isActive = s.activeLaneId === lane.id, allMatch = this.laneAllMatch(lane), activated = latch.activated;
        for (const strip of lane.strips) {
          const tip = strip.getTipPoint();
          const fromX = tip.x, fromY = tip.y, toX = latch.position.x - 22, toY = latch.position.y;
          ctx.save(); ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(5, 13, 22, 0.7)'; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY); ctx.stroke();
          const traceColor = activated ? CONFIG.colors.matchGreen : allMatch ? CONFIG.colors.targetMarker : lane.color;
          const baseAlpha = activated ? 0.85 : allMatch ? 0.85 : isActive ? 0.55 : 0.28;
          ctx.strokeStyle = traceColor; ctx.globalAlpha = baseAlpha; ctx.lineWidth = activated ? 3 : isActive ? 2.5 : 1.8;
          ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY); ctx.stroke();
          if (activated) {
            ctx.globalAlpha = 1;
            for (let k = 0; k < 4; k++) {
              const phase = ((t * 0.9 + k / 4) % 1);
              const dx = lerp(fromX, toX, phase), dy = lerp(fromY, toY, phase);
              ctx.fillStyle = CONFIG.colors.matchGreenGlow; ctx.shadowColor = CONFIG.colors.matchGreenGlow; ctx.shadowBlur = 12;
              ctx.beginPath(); ctx.arc(dx, dy, 3.5, 0, Math.PI * 2); ctx.fill();
            }
          } else if (allMatch) {
            ctx.globalAlpha = 1;
            for (let k = 0; k < 3; k++) {
              const phase = ((t * 1.6 + k / 3) % 1);
              const dx = lerp(fromX, toX, phase), dy = lerp(fromY, toY, phase);
              ctx.fillStyle = CONFIG.colors.targetMarkerGlow; ctx.shadowColor = CONFIG.colors.targetMarkerGlow; ctx.shadowBlur = 10;
              ctx.beginPath(); ctx.arc(dx, dy, 3, 0, Math.PI * 2); ctx.fill();
            }
          }
          ctx.restore();
        }
      }
    }
    _renderCircuitStatus(ctx) {
      const s = game.session;
      for (const lane of this.laneGroups) {
        const latch = this.latches[lane.latchIndex];
        const allMatch = this.laneAllMatch(lane);
        const isActive = s.activeLaneId === lane.id;
        const x = lane.x + 10, y = lane.y + lane.h - 14;
        let status = 'IDLE', color = CONFIG.colors.statusIdle;
        if (latch.activated) { status = 'LATCHED'; color = CONFIG.colors.statusLatched; }
        else if (allMatch) { status = 'READY — PRESS E'; color = CONFIG.colors.statusReady; }
        else if (isActive) { status = 'MATCHING'; color = CONFIG.colors.statusMatching; }
        ctx.save();
        ctx.font = `700 10px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        const pulse = allMatch ? 0.5 + 0.5 * Math.sin(game.clock * 6) : 1;
        ctx.globalAlpha = allMatch ? 0.6 + pulse * 0.4 : 0.85;
        ctx.fillText(status, x, y);
        ctx.restore();
      }
    }
    _renderLatch(ctx, latch) {
      const c = CONFIG.colors, p = latch.position, pulse = 0.5 + 0.5 * Math.sin(game.clock * 4);
      const lane = this.laneGroups.find(l => l.id === latch.laneId);
      const allMatch = lane ? this.laneAllMatch(lane) : false;
      ctx.fillStyle = latch.activated ? 'rgba(74, 222, 128, 0.3)' : allMatch ? 'rgba(251, 191, 36, 0.22)' : 'rgba(8, 20, 34, 0.9)';
      ctx.fillRect(p.x - 22, p.y - 22, 44, 44);
      ctx.strokeStyle = latch.activated ? c.matchGreen : allMatch ? c.targetMarker : 'rgba(155, 231, 255, 0.5)';
      ctx.lineWidth = latch.activated || allMatch ? 3 : 2;
      if (allMatch && !latch.activated) { ctx.save(); ctx.shadowColor = c.targetMarkerGlow; ctx.shadowBlur = 12 + pulse * 10; ctx.strokeRect(p.x - 22, p.y - 22, 44, 44); ctx.restore(); }
      else ctx.strokeRect(p.x - 22, p.y - 22, 44, 44);
      ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = latch.activated ? c.matchGreen : allMatch ? 'rgba(251, 191, 36, 0.4)' : 'rgba(155, 231, 255, 0.2)'; ctx.fill();
      ctx.strokeStyle = latch.activated ? c.matchGreenGlow : allMatch ? c.targetMarkerGlow : 'rgba(155, 231, 255, 0.6)'; ctx.lineWidth = 2; ctx.stroke();
      if (latch.activated) { ctx.strokeStyle = '#0a1a12'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p.x - 5, p.y); ctx.lineTo(p.x - 1, p.y + 5); ctx.lineTo(p.x + 6, p.y - 5); ctx.stroke(); }
      if (!latch.activated) { ctx.save(); ctx.globalAlpha = 0.7 + pulse * 0.3; ctx.font = `700 10px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillStyle = allMatch ? c.targetMarker : 'rgba(251, 191, 36, 0.7)'; ctx.fillText(`TARGET ${latch.targetTemp}°`, p.x, p.y - 26); ctx.restore(); }
      ctx.font = `600 9px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = latch.activated ? c.matchGreen : allMatch ? c.targetMarker : 'rgba(155, 231, 255, 0.7)';
      ctx.fillText(latch.activated ? 'LATCHED' : allMatch ? 'READY' : 'LATCH', p.x, p.y + 24);
    }
    _renderLatchActivationEffects(ctx) {
      const s = game.session;
      for (const fx of s.latchActivationEffects) {
        const t = 1 - fx.timer / fx.maxTimer;
        ctx.save(); ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = fx.color || CONFIG.colors.matchGreen;
        ctx.shadowColor = fx.color || CONFIG.colors.matchGreenGlow; ctx.shadowBlur = 20;
        ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(fx.x, fx.y, 30 + t * 90, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
    _renderSelectedInfo(ctx, strip) {
      const c = CONFIG.colors, lane = this.getLaneForStrip(strip);
      const panelW = 280, panelH = 120, panelX = 600, panelY = 20;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.9)'; ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = strip.isExactMatch() ? c.matchGreen : lane ? lane.color : c.stripSelected;
      ctx.lineWidth = 2; ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.font = `600 12px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : lane ? lane.color : c.stripSelected;
      ctx.fillText(`${lane ? lane.label : 'Strip'} — Strip #${strip.id + 1}`, panelX + 10, panelY + 8);
      const curT = HeatCalc.heatToTemp(strip.heat), tgtT = HeatCalc.heatToTemp(strip.targetHeat);
      ctx.font = `700 18px ${CONFIG.font}`; ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.frost;
      ctx.fillText(`Now: ${curT}°`, panelX + 10, panelY + 28);
      ctx.font = `600 13px ${CONFIG.font}`; ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.targetMarker;
      ctx.fillText(`Target: ${tgtT}°`, panelX + 10, panelY + 52);
      if (strip.isExactMatch()) { ctx.font = `700 12px ${CONFIG.font}`; ctx.fillStyle = c.matchGreen; ctx.fillText('✓ EXACT', panelX + 160, panelY + 30); }
      else { const diff = Math.abs(curT - tgtT); ctx.font = `500 12px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText(`Δ ${diff}°`, panelX + 160, panelY + 30); }
      ctx.font = `500 11px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.6)';
      ctx.fillText(`Step ${strip.getStep()} / ${strip.getTargetStep()}`, panelX + 10, panelY + 76);
      ctx.fillStyle = CONFIG.colors.resistanceBar;
      ctx.fillText(`Bend resistance ×${strip.resistance.toFixed(2)}`, panelX + 10, panelY + 92);
      const laneVal = lane ? (game.session.lanePressureDisplay[lane.id] ?? 0) : 0;
      ctx.fillStyle = CONFIG.colors.pressureHigh;
      ctx.fillText(`Lane pressure ${Math.round(laneVal)}%`, panelX + 10, panelY + 106);
    }
    _renderMatchFeedback(ctx) {
      const fb = game.session.matchFeedback, c = CONFIG.colors;
      const alpha = clamp(fb.timer / 0.8, 0, 1), isSuccess = fb.type === 'success';
      const bannerW = 420, bannerH = 60, bannerX = (CONFIG.world.width - bannerW) / 2, bannerY = 240;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = isSuccess ? 'rgba(74, 222, 128, 0.25)' : 'rgba(255, 106, 87, 0.25)'; ctx.fillRect(bannerX, bannerY, bannerW, bannerH);
      ctx.strokeStyle = isSuccess ? c.matchGreen : c.mismatchRed; ctx.lineWidth = 3; ctx.strokeRect(bannerX, bannerY, bannerW, bannerH);
      ctx.font = `700 22px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = isSuccess ? c.matchGreen : c.mismatchRed;
      ctx.fillText(isSuccess ? '✓ LANE MATCHED — LATCH ACTIVATED!' : '✗ INCORRECT TEMPERATURE', CONFIG.world.width / 2, bannerY + bannerH / 2);
      ctx.restore();
    }
    _renderFractureFlash(ctx) {
      const s = game.session;
      ctx.save(); ctx.globalAlpha = clamp(s.fractureFlash * 1.5, 0, 0.6);
      ctx.fillStyle = CONFIG.colors.fractureFlash;
      ctx.fillRect(Renderer.view.left, Renderer.view.top, Renderer.view.right - Renderer.view.left, Renderer.view.bottom - Renderer.view.top);
      ctx.restore();
    }
    _renderHazardEdgeFlash(ctx) {
      const s = game.session, hc = CONFIG.level4Advanced.hazardFeedback;
      const alpha = clamp(s.hazardEdgeFlash / hc.edgeFlashDuration, 0, 1);
      if (alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = CONFIG.colors.hazardEdgeFlash;
      if (s.hazardEdgeSide === 'left') ctx.fillRect(0, 0, hc.edgeFlashWidth * 4, CONFIG.world.height);
      else ctx.fillRect(CONFIG.world.width - hc.edgeFlashWidth * 4, 0, hc.edgeFlashWidth * 4, CONFIG.world.height);
      ctx.restore();
    }
    _renderHazardLabels(ctx) {
      const s = game.session;
      for (const lbl of s.hazardLabels) {
        const alpha = clamp(lbl.timer / lbl.maxTimer, 0, 1);
        ctx.save(); ctx.globalAlpha = alpha;
        ctx.font = `800 14px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = lbl.color; ctx.shadowColor = lbl.color; ctx.shadowBlur = 12;
        ctx.fillText(lbl.text, lbl.x, lbl.y);
        ctx.restore();
      }
    }
    _renderWrongLaneWarning(ctx) {
      const s = game.session, c = CONFIG.colors;
      const alpha = clamp(s.wrongLaneFlash, 0, 1);
      ctx.save(); ctx.globalAlpha = alpha * 0.25; ctx.fillStyle = c.wrongLane;
      ctx.fillRect(Renderer.view.left, Renderer.view.top, Renderer.view.right - Renderer.view.left, Renderer.view.bottom - Renderer.view.top);
      ctx.restore();
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * 8);
      ctx.save(); ctx.font = `700 18px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = `rgba(255, 138, 106, ${0.7 + pulse * 0.3})`; ctx.fillText('⚠ WRONG LANE — THIS LATCH BELONGS TO ANOTHER LANE', CONFIG.world.width / 2, 200);
      ctx.restore();
    }
    _renderLatchBeam(ctx, anim) {
      const c = CONFIG.colors, la = CONFIG.level4Advanced.latchAnim;
      const t = 1 - (anim.timer / la.beamTravel);
      const from = anim.from, to = anim.to, px = lerp(from.x, to.x, t), py = lerp(from.y, to.y, t);
      ctx.save();
      ctx.strokeStyle = `rgba(74, 222, 128, ${0.85 * (1 - t * 0.4)})`;
      ctx.lineWidth = la.beamWidth + (1 - t) * 3;
      ctx.shadowColor = c.matchGreenGlow; ctx.shadowBlur = 24;
      ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(px, py); ctx.stroke();
      ctx.fillStyle = c.matchGreen;
      ctx.beginPath(); ctx.arc(px, py, 10 + (1 - t) * 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(134, 239, 172, 0.55)';
      ctx.beginPath(); ctx.arc(px, py, 16 + (1 - t) * 16, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    _renderCompletionAnim(ctx, anim) {
      for (const p of anim.particles) {
        if (p.life <= 0) continue;
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    }
    _renderLatchBanners(ctx) {
      const s = game.session, c = CONFIG.colors;
      for (const b of s.latchBanners) {
        const t = 1 - b.timer / b.maxTimer;
        const alpha = t < 0.2 ? t / 0.2 : t > 0.8 ? (1 - t) / 0.2 : 1;
        ctx.save(); ctx.globalAlpha = clamp(alpha, 0, 1);
        const w = 240, h = 42, x = b.x - w / 2, y = b.y - h / 2;
        ctx.fillStyle = c.latchBannerBg; ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = b.color || c.matchGreen; ctx.lineWidth = 2.5; ctx.strokeRect(x, y, w, h);
        ctx.font = `800 14px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = b.color || c.matchGreen;
        ctx.fillText(b.text, b.x, b.y);
        ctx.restore();
      }
    }
    _renderLatchCounter(ctx) {
      const c = CONFIG.colors, total = this.latches.length, done = this.latches.filter(l => l.activated).length;
      const x = 20, y = 20, w = 200, h = 50;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = done === total ? c.matchGreen : 'rgba(155, 231, 255, 0.5)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      ctx.font = `600 12px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText('LANES LATCHED', x + 10, y + 8);
      ctx.font = `700 20px ${CONFIG.font}`; ctx.fillStyle = done === total ? c.matchGreen : c.frost;
      ctx.fillText(`${done} / ${total}`, x + 10, y + 24);
    }
    _renderMovePanel(ctx) {
      const c = CONFIG.colors, s = game.session, moves = s.movesRemaining, max = s.movesMax;
      const warn = moves <= CONFIG.moves.warningThreshold && moves > 0, critical = moves <= 0;
      const x = CONFIG.world.width - 240, y = 20, w = 220, h = 76;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)'; ctx.fillRect(x, y, w, h);
      let borderColor = 'rgba(155, 231, 255, 0.5)';
      if (critical) borderColor = c.moveCritical; else if (warn) borderColor = c.moveWarning;
      else if (s.moveRefundFlash > 0) borderColor = c.moveRefund;
      ctx.strokeStyle = borderColor; ctx.lineWidth = s.movePulse > 0 ? 3 : 2; ctx.strokeRect(x, y, w, h);
      ctx.font = `600 11px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText('MOVES REMAINING', x + 10, y + 8);
      ctx.font = `700 26px ${CONFIG.font}`;
      const countColor = critical ? c.moveCritical : warn ? c.moveWarning : s.moveRefundFlash > 0 ? c.moveRefund : c.frost;
      ctx.fillStyle = countColor; ctx.fillText(`${moves}`, x + 10, y + 24);
      ctx.font = `500 13px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.55)';
      ctx.fillText(`/ ${max}`, x + 10 + (moves >= 10 ? 34 : 22), y + 34);
    }
    _renderTimer(ctx) {
      const c = CONFIG.colors, s = game.session, tc = CONFIG.level4Advanced.timer;
      const x = tc.x, y = tc.y, w = tc.w, h = tc.h;
      const frac = s.timeMax > 0 ? s.timeRemaining / s.timeMax : 1;
      const critical = frac <= tc.criticalRatio;
      const warn = frac <= tc.warnRatio && !critical;
      const pulse = critical ? 0.5 + 0.5 * Math.sin(game.clock * tc.pulseHz * 2) : 1;
      const col = critical ? c.timerCritical : warn ? c.timerWarning : c.timerNormal;
      ctx.save();
      ctx.fillStyle = c.timerBg; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = critical ? `rgba(255,106,87,${0.6 + pulse * 0.4})` : col;
      ctx.lineWidth = critical ? 3 : 2;
      ctx.shadowColor = critical ? c.timerCritical : 'transparent';
      ctx.shadowBlur = critical ? 14 + pulse * 10 : 0;
      ctx.strokeRect(x, y, w, h);
      ctx.shadowBlur = 0;
      ctx.font = `700 10px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.75)'; ctx.fillText('TIME REMAINING', x + w / 2, y + 6);
      ctx.font = `800 26px ${CONFIG.font}`; ctx.textBaseline = 'middle';
      ctx.fillStyle = critical ? `rgba(255,106,87,${0.75 + pulse * 0.25})` : col;
      ctx.fillText(HeatCalc.formatClock(s.timeRemaining), x + w / 2, y + 28);
      const segs = 10, gap = 3;
      const barX = x + 8, barY = y + h - 10, barW = w - 16, barH = 4;
      const segW = (barW - gap * (segs - 1)) / segs;
      for (let i = 0; i < segs; i++) {
        const filled = frac > i / segs;
        const sx = barX + i * (segW + gap);
        ctx.fillStyle = filled ? col : c.timerPipEmpty;
        ctx.fillRect(sx, barY, segW, barH);
      }
      ctx.restore();
    }
    _renderPressureWarning(ctx) {
      const s = game.session, c = CONFIG.colors, pw = CONFIG.level4Advanced.pressureWarning;
      if (s.pressureState !== 'critical' && s.pressureState !== 'low') return;
      const critical = s.pressureState === 'critical';
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * (critical ? pw.borderPulseHz : pw.borderPulseHz * 0.6));
      const alpha = critical ? pw.tintMaxAlpha * (0.6 + pulse * 0.4) : pw.lowTintAlpha * (0.5 + pulse * 0.5);
      ctx.save();
      ctx.fillStyle = `rgba(255, 106, 87, ${alpha})`;
      ctx.fillRect(Renderer.view.left, Renderer.view.top, Renderer.view.right - Renderer.view.left, Renderer.view.bottom - Renderer.view.top);
      ctx.strokeStyle = c.pressureLow;
      ctx.lineWidth = (critical ? 8 : 5) + pulse * 4;
      ctx.globalAlpha = alpha + 0.2;
      ctx.strokeRect(6, 6, CONFIG.world.width - 12, CONFIG.world.height - 12);
      ctx.globalAlpha = 0.55 + pulse * 0.35;
      ctx.fillStyle = c.pressureLow;
      const slide = (game.clock * 90) % 60;
      for (let i = 0; i < 3; i++) {
        const off = slide + i * 60;
        const lx = 40 + off;
        if (lx < 260) { ctx.beginPath(); ctx.moveTo(lx, 140); ctx.lineTo(lx + 14, 154); ctx.lineTo(lx, 168); ctx.closePath(); ctx.fill(); }
        const rx = CONFIG.world.width - 40 - off;
        if (rx > CONFIG.world.width - 260) { ctx.beginPath(); ctx.moveTo(rx, 140); ctx.lineTo(rx - 14, 154); ctx.lineTo(rx, 168); ctx.closePath(); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
      ctx.font = `800 18px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = c.pressureLow;
      ctx.shadowColor = c.pressureLow; ctx.shadowBlur = critical ? 16 + pulse * 12 : 8;
      ctx.fillText(critical ? '⚠ CRITICAL PRESSURE' : '⚠ PRESSURE LOW', CONFIG.world.width / 2, pw.bannerY);
      ctx.restore();
    }
    _renderPressureMeters(ctx) {
      const s = game.session, c = CONFIG.colors, UI = CONFIG.pressure.UI;
      const stateColor = { full: c.pressureFull, high: c.pressureHigh, mid: c.pressureMid, low: c.pressureLow, critical: c.pressureLow };
      const col = stateColor[s.pressureState] || c.pressureHigh;
      PressureSystem.renderMeter(ctx, UI.meterX, UI.meterY + 44, UI.meterW, UI.meterH, 'THERMAL PRESSURE', s.pressureDisplay, col);
      if (this.laneGroups) {
        let y = UI.meterY + 44 + UI.meterH + 8;
        for (const lane of this.laneGroups) {
          const val = s.lanePressureDisplay[lane.id] ?? 0;
          const st = PressureSystem.classify(val);
          PressureSystem.renderMeter(ctx, UI.meterX, y, UI.meterW, 8, lane.label, val, stateColor[st] || lane.color);
          y += 14;
        }
      }
    }
    _renderCircuitFeedback(ctx) {
      const s = game.session;
      if (!this.laneGroups) return;
      for (const fb of s.circuitFeedback) {
        const lane = this.laneGroups.find(l => l.id === fb.laneId); if (!lane) continue;
        const t = fb.timer / fb.maxTimer;
        const alpha = clamp(t, 0, 1);
        const color = fb.type === 'success' ? CONFIG.colors.circuitSuccess
          : fb.type === 'near' ? CONFIG.colors.circuitNear : CONFIG.colors.circuitFault;
        const glow = fb.type === 'success' ? CONFIG.colors.circuitSuccessGlow
          : fb.type === 'near' ? CONFIG.colors.circuitNearGlow : CONFIG.colors.circuitFaultGlow;
        const latch = this.getLatchForLane(lane.id); if (!latch) continue;
        for (const strip of lane.strips) {
          const tip = strip.getTipPoint();
          ctx.save(); ctx.globalAlpha = alpha;
          ctx.strokeStyle = color; ctx.shadowColor = glow; ctx.shadowBlur = 14;
          ctx.lineWidth = 3 + (1 - t) * 3;
          ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(latch.position.x, latch.position.y); ctx.stroke();
          const phase = (1 - t) * 1.0;
          const px = lerp(tip.x, latch.position.x, phase), py = lerp(tip.y, latch.position.y, phase);
          ctx.fillStyle = color; ctx.beginPath(); ctx.arc(px, py, 6 + (1 - t) * 4, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
    }
    _renderReadouts(ctx) {
      const s = game.session, c = CONFIG.colors;
      const x = 20, y = 500, w = 220, h = 92;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 20, 34, 0.9)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = c.panelEdge; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      const sel = s.selectedStrip >= 0 ? s.strips[s.selectedStrip] : null;
      ctx.font = `600 10px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.65)'; ctx.fillText('TEMPERATURE', x + 10, y + 8);
      ctx.font = `700 22px ${CONFIG.font}`; ctx.fillStyle = c.frost;
      if (sel) {
        const cur = HeatCalc.heatToTemp(sel.heat), tgt = HeatCalc.heatToTemp(sel.targetHeat);
        ctx.fillText(`${cur}°`, x + 10, y + 22);
        ctx.font = `500 12px ${CONFIG.font}`; ctx.fillStyle = sel.isExactMatch() ? c.matchGreen : c.targetMarker;
        ctx.fillText(`target ${tgt}°`, x + 100, y + 30);
      } else {
        ctx.fillText('—', x + 10, y + 22);
        ctx.font = `500 11px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230,245,251,0.5)';
        ctx.fillText('no strip selected', x + 100, y + 30);
      }
      ctx.font = `600 10px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.65)';
      ctx.fillText('PRESSURE', x + 10, y + 54);
      const st = s.pressureState;
      const pcol = st === 'critical' || st === 'low' ? c.pressureLow : st === 'mid' ? c.pressureMid : c.pressureHigh;
      ctx.font = `700 22px ${CONFIG.font}`; ctx.fillStyle = pcol;
      ctx.fillText(`${Math.round(s.pressureDisplay)}%`, x + 10, y + 66);
      ctx.font = `600 11px ${CONFIG.font}`; ctx.fillStyle = pcol;
      ctx.fillText(st.toUpperCase(), x + 120, y + 74);
      ctx.restore();
    }
    _renderVictoryAnim(ctx) {
      const va = game.session.victoryAnim; if (!va) return;
      const c = CONFIG.colors, v = CONFIG.level4Advanced.victory;
      const elapsed = v.duration - va.timer;
      const fadeIn = clamp(elapsed / v.bannerFadeIn, 0, 1);
      const t = 1 - va.timer / v.duration;
      ctx.save();
      ctx.fillStyle = `rgba(5, 13, 22, ${0.45 * fadeIn})`;
      ctx.fillRect(Renderer.view.left, Renderer.view.top, Renderer.view.right - Renderer.view.left, Renderer.view.bottom - Renderer.view.top);
      for (const origin of va.origins) {
        for (let k = 0; k < v.rings; k++) {
          const frac = clamp(t * 1.3 - k * 0.15, 0, 1);
          if (frac <= 0) continue;
          ctx.globalAlpha = (1 - frac) * 0.85;
          ctx.strokeStyle = c.victoryGold; ctx.shadowColor = c.victoryGoldGlow; ctx.shadowBlur = 20;
          ctx.lineWidth = 4 - k * 0.6;
          ctx.beginPath(); ctx.arc(origin.x, origin.y, frac * v.ringSpeed, 0, Math.PI * 2); ctx.stroke();
        }
      }
      for (const p of va.particles) {
        if (p.life <= 0) continue;
        ctx.globalAlpha = clamp(p.life, 0, 1);
        ctx.fillStyle = p.color;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (elapsed < v.bannerFadeIn + v.bannerHold) {
        const bw = 560, bh = 90, bx = CONFIG.world.width / 2 - bw / 2, by = CONFIG.world.height / 2 - bh / 2;
        ctx.globalAlpha = fadeIn;
        ctx.fillStyle = 'rgba(8, 20, 34, 0.95)'; ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = c.victoryGold; ctx.lineWidth = 3;
        ctx.shadowColor = c.victoryGoldGlow; ctx.shadowBlur = 24;
        ctx.strokeRect(bx, by, bw, bh);
        ctx.shadowBlur = 0;
        ctx.font = `900 32px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = c.victoryGold;
        ctx.fillText('VAULT STABILIZED', CONFIG.world.width / 2, by + bh / 2 - 10);
        ctx.font = `600 14px ${CONFIG.font}`;
        ctx.fillStyle = 'rgba(230, 245, 251, 0.85)';
        ctx.fillText('All four lanes latched — thermal pressure balanced.', CONFIG.world.width / 2, by + bh / 2 + 22);
      }
      ctx.restore();
    }
  }

  /* ========== LEVEL 5 — Cryogenic Core (Phase 16) ====================== */

  class CryogenicCore extends Level {
    static meta = { id: 5, label: 'Cryogenic Core' };
    init() {
      const cfg = CONFIG.level5, session = game.session;
      const corridor = cfg.corridor;
      this.lanes = corridor.lanes.map((l, i) => ({ ...l, targetTemp: cfg.laneTargetTemps[i] }));
      this.laneGroups = []; this.strips = []; this.latches = [];
      let stripId = 0;
      for (let i = 0; i < this.lanes.length; i++) {
        const lane = this.lanes[i];
        const group = {
          id: lane.id, label: cfg.laneLabels[i], color: cfg.laneColors[i], glow: cfg.laneGlows[i],
          strips: [], targetTemp: lane.targetTemp, latchIndex: i,
          x: lane.x, y: lane.y, w: lane.w, h: lane.h,
        };
        const perLane = 2;
        const initTemps = cfg.initialTemps[i] || [30, 60];
        for (let k = 0; k < perLane; k++) {
          const sx = lane.x + 30 + k * 14;
          const sy = lane.y + 30 + k * 30;
          const strip = new BimetalStrip({
            x: sx, y: sy, length: 140, thickness: 12, id: stripId,
            initialHeat: HeatCalc.tempToHeat(initTemps[k]),
            targetHeat: HeatCalc.tempToHeat(lane.targetTemp),
          });
          strip.setBend(HeatCalc.tempToHeat(initTemps[k]) * CONFIG.strip.bendMax);
          strip.laneId = lane.id; strip.sectionId = lane.id; strip.localIndex = k;
          this.strips.push(strip); group.strips.push(strip);
          stripId++;
        }
        this.laneGroups.push(group);
        this.latches.push({
          id: i, laneId: lane.id, strip: group.strips[0], activated: false,
          position: { x: lane.x + lane.w - 52, y: lane.y + lane.h / 2 + 4 },
          targetTemp: lane.targetTemp,
        });
      }
      session.strips = this.strips; session.latches = this.latches;
      session.selectedStrip = -1; session.matchFeedback = null; session.matchCount = 0;
      session.movesRemaining = cfg.moves; session.movesMax = cfg.moves;
      session.moveConsumeTimer = 0; session.movePulse = 0; session.moveRefundFlash = 0;
      session.pendingGameOver = false; session.gameOverReason = null; session.levelComplete = false;
      session.tutorialStep = 4; session.tutorialComplete = true; session.tutorialDismissed = true;
      session.tutorialHintTimer = 0; session.firstSelectionDone = true;
      session.bendExplained = true; session.matchExplained = true; session.refundExplained = true;
      session.refundPopup = null; session.latchAnim = null; session.doorOpenProgress = 0; session.completionAnim = null;
      session.activeLaneId = -1; session.wrongLaneFlash = 0; session.wrongLaneLatchId = -1; session.latchActivationEffects = [];
      session.timeRemaining = cfg.timeLimit; session.timeMax = cfg.timeLimit;
      session.fractureCooldowns = {}; session.fractureFlash = 0; session.fracturePopups = []; session.fractureEvents = 0;
      session.hazardZones = []; session.crackParticles = []; session.fractureShake = 0; session.fractureShakeAmp = 0;
      session.fractureCount = 0; session.fractureBlocked = {}; session.latchStatus = [];
      session.lanePressures = []; session.lanePressureAvg = 0; session.timerFlash = 0;
      session.lanePressureTargets = []; session.lanePressureDisplay = [];
      session.pressureAvg = CONFIG.pressure.start; session.pressureDisplay = CONFIG.pressure.start;
      session.pressureState = 'full'; session.pressureStabilizeFx = []; session.circuitFeedback = [];
      session.victoryAnim = null; session.hazardEdgeFlash = 0; session.hazardEdgeSide = null;
      session.hazardLabels = []; session.latchBanners = []; session.timerTickAccum = 0;
      session.corePulse = 0; session.coreSpin = 0; session.coreFaults = 0;
      session.circuitPanel = this.laneGroups.map(g => ({ id: g.id, label: g.label, color: g.color, status: 'IDLE' }));
      // Initialise the 5 cycling fracture zones using the level-5 config
      HazardSystem.init(cfg.hazardZones, cfg.cycle);
      if (game.debug) PressureLevel5SelfTest.run(this);
    }
    getLaneForStrip(strip) { return this.laneGroups.find(g => g.strips.includes(strip)) || null; }
    getLatchForLane(laneId) { return this.latches.find(l => l.laneId === laneId) || null; }
    laneAllMatch(lane) { return lane.strips.every(st => st.isExactMatch()); }
    activateLane(laneId) {
      const s = game.session;
      if (s.activeLaneId !== laneId) { s.activeLaneId = laneId; s.wrongLaneFlash = 0; s.wrongLaneLatchId = -1; }
    }
    update(dt) {
      const strips = this.strips, s = game.session, cfg = CONFIG.level5;
      // Timer (180s countdown, critical tick in final 15%)
      if (s.timeRemaining > 0 && !s.victoryAnim) {
        s.timeRemaining = Math.max(0, s.timeRemaining - dt);
        const frac = s.timeMax > 0 ? s.timeRemaining / s.timeMax : 1;
        if (frac <= cfg.timer.criticalRatio) {
          s.timerTickAccum += dt;
          if (s.timerTickAccum >= 1 / cfg.timer.tickHz) { s.timerTickAccum = 0; HazardSystem._beep(520); }
        }
        if (s.timeRemaining <= 0 && !this.latches.every(l => l.activated)) { s.gameOverReason = 'out_of_time'; setState(GameState.GAME_OVER); return; }
      }
      if (s.moveConsumeTimer > 0) s.moveConsumeTimer -= dt;
      if (s.movePulse > 0) s.movePulse = Math.max(0, s.movePulse - dt * 3);
      if (s.moveRefundFlash > 0) s.moveRefundFlash = Math.max(0, s.moveRefundFlash - dt * 2.5);
      if (s.matchFeedback) { s.matchFeedback.timer -= dt; if (s.matchFeedback.timer <= 0) s.matchFeedback = null; }
      if (s.refundPopup) { s.refundPopup.timer -= dt; s.refundPopup.y -= 30 * dt; if (s.refundPopup.timer <= 0) s.refundPopup = null; }
      if (s.latchAnim) { s.latchAnim.timer -= dt; if (s.latchAnim.timer <= 0) s.latchAnim = null; }
      if (s.doorOpenProgress < 1 && this.latches.every(l => l.activated)) s.doorOpenProgress = Math.min(1, s.doorOpenProgress + dt / cfg.victory.doorOpenTime);
      if (s.completionAnim) { const ca = s.completionAnim; ca.timer -= dt; for (const p of ca.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; } if (ca.timer <= 0) s.completionAnim = null; }
      if (s.fractureFlash > 0) s.fractureFlash = Math.max(0, s.fractureFlash - dt * 2.5);
      if (s.wrongLaneFlash > 0) s.wrongLaneFlash = Math.max(0, s.wrongLaneFlash - dt * 2.2);
      if (s.hazardEdgeFlash > 0) s.hazardEdgeFlash = Math.max(0, s.hazardEdgeFlash - dt * 2.5);
      for (let i = s.hazardLabels.length - 1; i >= 0; i--) {
        const lbl = s.hazardLabels[i]; lbl.timer -= dt; lbl.y -= cfg.hazardFeedback.labelRise * dt;
        if (lbl.timer <= 0) s.hazardLabels.splice(i, 1);
      }
      for (let i = s.latchBanners.length - 1; i >= 0; i--) {
        s.latchBanners[i].timer -= dt;
        if (s.latchBanners[i].timer <= 0) s.latchBanners.splice(i, 1);
      }
      if (s.victoryAnim) {
        const va = s.victoryAnim;
        va.timer -= dt;
        for (const p of va.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += cfg.victory.confettiGravity * dt; p.life -= dt; p.rot += p.vr * dt; }
        if (va.timer <= 0) s.victoryAnim = null;
      }
      // Core pulse & spin
      s.corePulse += dt * cfg.core.pulseHz;
      s.coreSpin += dt * cfg.core.spinSpeed;
      PressureSystem.update(dt, this);
      for (const strip of this.strips) strip.resistance = PressureSystem.resistanceFor(strip, this);
      PressureSystem.updateFx(dt);
      // Mouse selection
      if (Input.mouse.clicked && Input.mouse.inside) {
        const mx = Input.mouse.worldX, my = Input.mouse.worldY;
        let clickedStrip = -1;
        for (let i = strips.length - 1; i >= 0; i--) if (strips[i].hitTest(mx, my)) { clickedStrip = i; break; }
        for (let i = 0; i < strips.length; i++) strips[i].selected = (i === clickedStrip);
        s.selectedStrip = clickedStrip;
        if (clickedStrip >= 0) { const lane = this.getLaneForStrip(strips[clickedStrip]); if (lane) this.activateLane(lane.id); }
      }
      const canBend = s.movesRemaining > 0 && game.state === GameState.PLAYING && !s.victoryAnim;
      const selectedIdx = s.selectedStrip;
      if (selectedIdx >= 0 && selectedIdx < strips.length) {
        const strip = strips[selectedIdx];
        const leftDown = Input.isDown('KeyA') || Input.isDown('ArrowLeft');
        const rightDown = Input.isDown('KeyD') || Input.isDown('ArrowRight');
        if (canBend && !strip.latched) {
          if (leftDown && !rightDown) strip.startBendLeft();
          else if (rightDown && !leftDown) strip.startBendRight();
          else strip.stopBending();
        } else strip.stopBending();
      } else for (const strip of strips) strip.stopBending();
      for (const strip of strips) strip.update(dt, canBend);
      if (selectedIdx >= 0 && selectedIdx < strips.length && canBend) {
        const strip = strips[selectedIdx];
        if (!strip.latched && strip.hasChangedStep() && s.moveConsumeTimer <= 0) {
          strip.consumeStep();
          s.movesRemaining = Math.max(0, s.movesRemaining - 1);
          s.moveConsumeTimer = CONFIG.moves.consumeCooldown; s.movePulse = 1;
          if (s.movesRemaining <= 0 && !this.latches.every(l => l.activated)) s.pendingGameOver = true;
        }
      }
      if (s.pendingGameOver && s.movePulse <= 0.1) {
        s.pendingGameOver = false;
        if (!this.latches.every(l => l.activated)) { s.gameOverReason = 'out_of_moves'; setState(GameState.GAME_OVER); }
      }
      const mx = Input.mouse.worldX, my = Input.mouse.worldY;
      for (let i = 0; i < strips.length; i++) strips[i].hovered = Input.mouse.inside && strips[i].hitTest(mx, my) && i !== selectedIdx;
      if (selectedIdx >= 0 && selectedIdx < strips.length) s.temperature = strips[selectedIdx].heat;
      else { let sum = 0; for (const st of strips) sum += st.heat; s.temperature = sum / strips.length; }
      // Near-match feedback
      for (const strip of strips) {
        if (strip.isExactMatch()) continue;
        const diff = Math.abs(HeatCalc.heatToTemp(strip.heat) - HeatCalc.heatToTemp(strip.targetHeat));
        if (diff <= 10) {
          const lane = this.getLaneForStrip(strip);
          if (lane && !s.circuitFeedback.some(f => f.laneId === lane.id && f.type === 'near'))
            PressureSystem.pushCircuitFeedback(lane.id, 'near');
        }
      }
      // Hazards update (5 zones over the lane sections)
      const prevFractureEvents = s.fractureEvents;
      HazardSystem.update(dt, game.clock, this.lanes, strips, s);
      HazardSystem.updateParticles(dt, s);
      if (s.fractureEvents > prevFractureEvents) {
        const strip = strips[s.selectedStrip] || strips[0];
        const side = strip && strip.x < CONFIG.world.width / 2 ? 'left' : 'right';
        s.hazardEdgeSide = side;
        s.hazardEdgeFlash = cfg.hazardFeedback.edgeFlashDuration;
        const lane = strip ? this.getLaneForStrip(strip) : null;
        if (lane) {
          s.hazardLabels.push({
            text: '⚠ FROST FRACTURE', x: lane.x + lane.w / 2, y: lane.y + 20,
            timer: cfg.hazardFeedback.labelDuration, maxTimer: cfg.hazardFeedback.labelDuration,
            color: CONFIG.colors.hazardLabel,
          });
        }
        if (strip) {
          const tip = strip.getTipPoint();
          const hc = cfg.hazardFeedback;
          for (let i = 0; i < hc.sparkCount; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = hc.sparkSpeed * (0.5 + Math.random() * 0.7);
            s.crackParticles.push({
              x: tip.x, y: tip.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
              life: hc.sparkLife * (0.6 + Math.random() * 0.5), maxLife: hc.sparkLife,
              size: 2 + Math.random() * 2,
              color: Math.random() < 0.5 ? CONFIG.colors.hazardEdgeFlash : CONFIG.colors.hazardLabel,
            });
          }
        }
      }
      // Update circuit status panel snapshot for rendering
      if (!s.circuitPanel.length) {
        s.circuitPanel = this.laneGroups.map(g => ({ id: g.id, label: g.label, color: g.color, status: 'IDLE' }));
      }
      for (const cp of s.circuitPanel) {
        const lane = this.laneGroups.find(g => g.id === cp.id);
        if (!lane) continue;
        const latch = this.getLatchForLane(lane.id);
        const allMatch = this.laneAllMatch(lane);
        const isActive = s.activeLaneId === lane.id;
        if (latch && latch.activated) { cp.status = 'LATCHED'; cp.color = CONFIG.colors.statusLatched; }
        else if (allMatch) { cp.status = 'READY'; cp.color = CONFIG.colors.statusReady; }
        else if (isActive) { cp.status = 'MATCHING'; cp.color = CONFIG.colors.statusMatching; }
        else { cp.status = 'IDLE'; cp.color = CONFIG.colors.statusIdle; }
      }
    }
    render(ctx) {
      const s = game.session, c = CONFIG.colors, cfg = CONFIG.level5;
      const shake = HazardSystem.renderShakeOffset(s);
      const pw = cfg.pressureWarning;
      let extraShake = { x: 0, y: 0 };
      if (s.pressureState === 'critical') {
        const amp = pw.shakeAmp * (0.5 + 0.5 * Math.sin(game.clock * 30));
        extraShake = { x: Math.sin(game.clock * 80) * amp, y: Math.cos(game.clock * 60) * amp * 0.5 };
      }
      ctx.save();
      ctx.translate(shake.x + extraShake.x, shake.y + extraShake.y);
      // 1. Reactor core behind lanes
      this._renderCore(ctx);
      // 2. Lanes (framed with header + target chip)
      for (const lane of this.laneGroups) {
        const isActive = s.activeLaneId === lane.id;
        const isDim = s.activeLaneId !== -1 && !isActive;
        LaneVisuals.renderLaneFrame(ctx, lane, isActive, isDim, game.clock, cfg.laneHeaderHeight);
      }
      this._renderLaneBackgrounds(ctx);
      this._renderLaneConnections(ctx);
      this._renderCircuitStatus(ctx);
      // Hazard zones (drawn before latches/strips so they sit behind)
      HazardSystem.renderZones(ctx, game.clock);
      for (const latch of this.latches) {
        this._renderLatch(ctx, latch);
        const lane = this.laneGroups.find(l => l.id === latch.laneId);
        if (lane) LaneVisuals.renderLatchPointer(ctx, lane, latch, s.activeLaneId === lane.id);
      }
      for (const strip of this.strips) strip.render(ctx);
      this._renderLatchActivationEffects(ctx);
      HazardSystem.renderParticles(ctx, s);
      this._renderHazardLabels(ctx);
      ctx.restore();
      // 3. HUD & overlays
      PressureSystem.renderStabilizeFx(ctx);
      this._renderPressureMeters(ctx);
      this._renderCircuitFeedback(ctx);
      this._renderPressureWarning(ctx);
      this._renderCircuitPanel(ctx);
      this._renderReadouts(ctx);
      if (s.selectedStrip >= 0) this._renderSelectedInfo(ctx, this.strips[s.selectedStrip]);
      if (s.matchFeedback) this._renderMatchFeedback(ctx);
      if (s.fractureFlash > 0) this._renderFractureFlash(ctx);
      if (s.hazardEdgeFlash > 0) this._renderHazardEdgeFlash(ctx);
      if (s.wrongLaneFlash > 0) this._renderWrongLaneWarning(ctx);
      if (s.latchAnim) this._renderLatchBeam(ctx, s.latchAnim);
      if (s.completionAnim) this._renderCompletionAnim(ctx, s.completionAnim);
      this._renderLatchBanners(ctx);
      this._renderMovePanel(ctx); this._renderLatchCounter(ctx); this._renderTimer(ctx);
      if (s.victoryAnim) this._renderVictoryAnim(ctx);
      const m = Input.mouse;
      if (m.inside && !s.victoryAnim) {
        ctx.strokeStyle = m.down ? c.copper : c.ice; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(m.worldX, m.worldY, 12, 0, Math.PI * 2); ctx.stroke();
      }
    }

    /* ---- Reactor Core ---- */
    _renderCore(ctx) {
      const s = game.session, cfg = CONFIG.level5.core, c = CONFIG.colors;
      const cx = cfg.cx, cy = cfg.cy;
      const pulse = 0.5 + 0.5 * Math.sin(s.corePulse * Math.PI * 2);
      const spin = s.coreSpin;
      const faulted = s.pressureState === 'critical' || s.pressureState === 'low';
      const coreColor = faulted ? c.coreCritical : c.coreGlow;
      ctx.save();
      // Outer halo
      const halo = ctx.createRadialGradient(cx, cy, cfg.coreR * 0.4, cx, cy, cfg.outerR * 1.25);
      halo.addColorStop(0, faulted ? 'rgba(255,58,90,0.28)' : 'rgba(99,215,255,0.28)');
      halo.addColorStop(0.5, faulted ? 'rgba(255,58,90,0.10)' : 'rgba(99,215,255,0.10)');
      halo.addColorStop(1, 'rgba(5,13,22,0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, cfg.outerR * 1.25, 0, Math.PI * 2); ctx.fill();
      // Outer ring
      ctx.strokeStyle = faulted ? c.coreCritical : c.coreRing; ctx.lineWidth = 3;
      ctx.shadowColor = faulted ? c.coreCritical : c.coreGlow; ctx.shadowBlur = 18 + pulse * 10;
      ctx.beginPath(); ctx.arc(cx, cy, cfg.outerR, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
      // Segmented rotating outer ring
      for (let i = 0; i < 12; i++) {
        const a = spin + (i / 12) * Math.PI * 2;
        const x0 = cx + Math.cos(a) * (cfg.outerR - 12);
        const y0 = cy + Math.sin(a) * (cfg.outerR - 12);
        const x1 = cx + Math.cos(a) * (cfg.outerR - 26);
        const y1 = cy + Math.sin(a) * (cfg.outerR - 26);
        ctx.strokeStyle = faulted ? c.coreWarning : c.coreGlow;
        ctx.globalAlpha = 0.55 + pulse * 0.35;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Inner chamber
      const innerGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, cfg.innerR);
      innerGrad.addColorStop(0, faulted ? '#2a0f1a' : '#0b2138');
      innerGrad.addColorStop(0.7, '#071626');
      innerGrad.addColorStop(1, '#040c14');
      ctx.fillStyle = innerGrad; ctx.beginPath(); ctx.arc(cx, cy, cfg.innerR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(155,231,255,0.22)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, cfg.innerR, 0, Math.PI * 2); ctx.stroke();
      // Orbiting energy dots
      for (let i = 0; i < 8; i++) {
        const a = -spin * 1.6 + (i / 8) * Math.PI * 2;
        const r = cfg.innerR * 0.72;
        const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
        ctx.fillStyle = faulted ? c.coreWarning : c.coreCore;
        ctx.globalAlpha = 0.75 + pulse * 0.25;
        ctx.shadowColor = faulted ? c.coreWarning : c.coreGlow; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(px, py, 3.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      // Core nucleus
      const coreGrad = ctx.createRadialGradient(cx - 12, cy - 12, 6, cx, cy, cfg.coreR);
      coreGrad.addColorStop(0, '#ffffff');
      coreGrad.addColorStop(0.4, faulted ? c.coreWarning : c.coreCore);
      coreGrad.addColorStop(0.85, faulted ? c.coreCritical : c.coreGlow);
      coreGrad.addColorStop(1, '#0a1e33');
      ctx.fillStyle = coreGrad;
      ctx.shadowColor = faulted ? c.coreCritical : c.coreGlow;
      ctx.shadowBlur = 26 + pulse * 22;
      ctx.beginPath(); ctx.arc(cx, cy, cfg.coreR * (0.92 + pulse * 0.08), 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      // Inner rotating ring around nucleus
      ctx.strokeStyle = faulted ? c.coreWarning : c.coreCore;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(cx, cy, cfg.coreR + 12, spin * 2, spin * 2 + Math.PI * 1.4); ctx.stroke();
      ctx.globalAlpha = 1;
      // Radiating spokes connecting lanes → core
      for (let i = 0; i < this.laneGroups.length; i++) {
        const lane = this.laneGroups[i];
        const latch = this.latches[i];
        if (!latch) continue;
        const ax = latch.position.x, ay = latch.position.y;
        const dx = cx - ax, dy = cy - ay;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const ux = dx / dist, uy = dy / dist;
        const startX = ax + ux * 26, startY = ay + uy * 26;
        const endX = cx - ux * (cfg.outerR + 6), endY = cy - uy * (cfg.outerR + 6);
        const activated = latch.activated;
        ctx.strokeStyle = activated ? c.matchGreen : lane.color;
        ctx.globalAlpha = activated ? 0.85 : 0.3 + pulse * 0.15;
        ctx.lineWidth = activated ? 3 : 1.6;
        if (activated) { ctx.shadowColor = c.matchGreenGlow; ctx.shadowBlur = 12; }
        ctx.beginPath(); ctx.moveTo(startX, startY); ctx.lineTo(endX, endY); ctx.stroke();
        ctx.shadowBlur = 0;
        if (activated) {
          const t = (game.clock * 0.9) % 1;
          const px = lerp(startX, endX, t), py = lerp(startY, endY, t);
          ctx.fillStyle = c.matchGreenGlow;
          ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      // Label
      ctx.font = `800 14px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = faulted ? c.coreWarning : c.coreCore;
      ctx.shadowColor = faulted ? c.coreWarning : c.coreGlow; ctx.shadowBlur = 10;
      ctx.fillText('CRYO CORE', cx, cy + cfg.coreR + 34);
      ctx.shadowBlur = 0;
      ctx.font = `600 10px ${CONFIG.font}`;
      ctx.fillStyle = 'rgba(230,245,251,0.55)';
      ctx.fillText(`${Math.round(s.pressureDisplay)}% PRESSURE`, cx, cy + cfg.coreR + 52);
      ctx.restore();
    }

    /* ---- Lane visuals ---- */
    _renderLaneBackgrounds(ctx) {
      const s = game.session, activeId = s.activeLaneId;
      for (const lane of this.laneGroups) {
        const isActive = activeId === lane.id, isDim = activeId !== -1 && !isActive;
        const grad = ctx.createLinearGradient(lane.x, lane.y, lane.x + lane.w, lane.y + lane.h);
        const col = lane.color;
        // Convert hex color to rgba glow — use the preconfigured lane glow
        const glow = lane.glow;
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.15, glow.replace(/0\.34\)$/, `${isActive ? 0.26 : isDim ? 0.08 : 0.16})`));
        grad.addColorStop(0.85, glow.replace(/0\.34\)$/, `${isActive ? 0.26 : isDim ? 0.08 : 0.16})`));
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad; ctx.fillRect(lane.x, lane.y, lane.w, lane.h);
      }
    }
    _renderLaneConnections(ctx) {
      const s = game.session, t = game.clock;
      for (const lane of this.laneGroups) {
        const latch = this.latches[lane.latchIndex]; if (!latch) continue;
        const isActive = s.activeLaneId === lane.id, allMatch = this.laneAllMatch(lane), activated = latch.activated;
        for (const strip of lane.strips) {
          const tip = strip.getTipPoint();
          const fromX = tip.x, fromY = tip.y, toX = latch.position.x - 20, toY = latch.position.y;
          ctx.save(); ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(5, 13, 22, 0.7)'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY); ctx.stroke();
          const traceColor = activated ? CONFIG.colors.matchGreen : allMatch ? CONFIG.colors.targetMarker : lane.color;
          const baseAlpha = activated ? 0.85 : allMatch ? 0.85 : isActive ? 0.55 : 0.28;
          ctx.strokeStyle = traceColor; ctx.globalAlpha = baseAlpha; ctx.lineWidth = activated ? 2.6 : isActive ? 2 : 1.6;
          ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY); ctx.stroke();
          if (activated) {
            ctx.globalAlpha = 1;
            for (let k = 0; k < 3; k++) {
              const phase = ((t * 0.9 + k / 3) % 1);
              const dx = lerp(fromX, toX, phase), dy = lerp(fromY, toY, phase);
              ctx.fillStyle = CONFIG.colors.matchGreenGlow; ctx.shadowColor = CONFIG.colors.matchGreenGlow; ctx.shadowBlur = 10;
              ctx.beginPath(); ctx.arc(dx, dy, 3, 0, Math.PI * 2); ctx.fill();
            }
          } else if (allMatch) {
            ctx.globalAlpha = 1;
            for (let k = 0; k < 2; k++) {
              const phase = ((t * 1.6 + k / 2) % 1);
              const dx = lerp(fromX, toX, phase), dy = lerp(fromY, toY, phase);
              ctx.fillStyle = CONFIG.colors.targetMarkerGlow; ctx.shadowColor = CONFIG.colors.targetMarkerGlow; ctx.shadowBlur = 8;
              ctx.beginPath(); ctx.arc(dx, dy, 2.6, 0, Math.PI * 2); ctx.fill();
            }
          }
          ctx.restore();
        }
      }
    }
    _renderCircuitStatus(ctx) {
      const s = game.session;
      for (const lane of this.laneGroups) {
        const latch = this.latches[lane.latchIndex];
        const allMatch = this.laneAllMatch(lane);
        const isActive = s.activeLaneId === lane.id;
        const x = lane.x + 10, y = lane.y + lane.h - 12;
        let status = 'IDLE', color = CONFIG.colors.statusIdle;
        if (latch.activated) { status = 'LATCHED'; color = CONFIG.colors.statusLatched; }
        else if (allMatch) { status = 'READY — PRESS E'; color = CONFIG.colors.statusReady; }
        else if (isActive) { status = 'MATCHING'; color = CONFIG.colors.statusMatching; }
        ctx.save();
        ctx.font = `700 9px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        const pulse = allMatch ? 0.5 + 0.5 * Math.sin(game.clock * 6) : 1;
        ctx.globalAlpha = allMatch ? 0.6 + pulse * 0.4 : 0.85;
        ctx.fillText(status, x, y);
        ctx.restore();
      }
    }
    _renderLatch(ctx, latch) {
      const c = CONFIG.colors, p = latch.position, pulse = 0.5 + 0.5 * Math.sin(game.clock * 4);
      const lane = this.laneGroups.find(l => l.id === latch.laneId);
      const allMatch = lane ? this.laneAllMatch(lane) : false;
      ctx.fillStyle = latch.activated ? 'rgba(74, 222, 128, 0.3)' : allMatch ? 'rgba(251, 191, 36, 0.22)' : 'rgba(8, 20, 34, 0.9)';
      ctx.fillRect(p.x - 20, p.y - 20, 40, 40);
      ctx.strokeStyle = latch.activated ? c.matchGreen : allMatch ? c.targetMarker : 'rgba(155, 231, 255, 0.5)';
      ctx.lineWidth = latch.activated || allMatch ? 3 : 2;
      if (allMatch && !latch.activated) { ctx.save(); ctx.shadowColor = c.targetMarkerGlow; ctx.shadowBlur = 10 + pulse * 8; ctx.strokeRect(p.x - 20, p.y - 20, 40, 40); ctx.restore(); }
      else ctx.strokeRect(p.x - 20, p.y - 20, 40, 40);
      ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
      ctx.fillStyle = latch.activated ? c.matchGreen : allMatch ? 'rgba(251, 191, 36, 0.4)' : 'rgba(155, 231, 255, 0.2)'; ctx.fill();
      ctx.strokeStyle = latch.activated ? c.matchGreenGlow : allMatch ? c.targetMarkerGlow : 'rgba(155, 231, 255, 0.6)'; ctx.lineWidth = 2; ctx.stroke();
      if (latch.activated) { ctx.strokeStyle = '#0a1a12'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p.x - 5, p.y); ctx.lineTo(p.x - 1, p.y + 5); ctx.lineTo(p.x + 6, p.y - 5); ctx.stroke(); }
      if (!latch.activated) { ctx.save(); ctx.globalAlpha = 0.7 + pulse * 0.3; ctx.font = `700 9px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillStyle = allMatch ? c.targetMarker : 'rgba(251, 191, 36, 0.7)'; ctx.fillText(`TGT ${latch.targetTemp}°`, p.x, p.y - 24); ctx.restore(); }
      ctx.font = `600 8px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = latch.activated ? c.matchGreen : allMatch ? c.targetMarker : 'rgba(155, 231, 255, 0.7)';
      ctx.fillText(latch.activated ? 'LATCHED' : allMatch ? 'READY' : 'LATCH', p.x, p.y + 22);
    }
    _renderLatchActivationEffects(ctx) {
      const s = game.session;
      for (const fx of s.latchActivationEffects) {
        const t = 1 - fx.timer / fx.maxTimer;
        ctx.save(); ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = fx.color || CONFIG.colors.matchGreen;
        ctx.shadowColor = fx.color || CONFIG.colors.matchGreenGlow; ctx.shadowBlur = 20;
        ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(fx.x, fx.y, 30 + t * 90, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
    _renderSelectedInfo(ctx, strip) {
      const c = CONFIG.colors, lane = this.getLaneForStrip(strip);
      const panelW = 280, panelH = 120, panelX = 20, panelY = 320;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.9)'; ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = strip.isExactMatch() ? c.matchGreen : lane ? lane.color : c.stripSelected;
      ctx.lineWidth = 2; ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.font = `600 12px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : lane ? lane.color : c.stripSelected;
      ctx.fillText(`${lane ? lane.label : 'Strip'} — Strip #${strip.id + 1}`, panelX + 10, panelY + 8);
      const curT = HeatCalc.heatToTemp(strip.heat), tgtT = HeatCalc.heatToTemp(strip.targetHeat);
      ctx.font = `700 18px ${CONFIG.font}`; ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.frost;
      ctx.fillText(`Now: ${curT}°`, panelX + 10, panelY + 28);
      ctx.font = `600 13px ${CONFIG.font}`; ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.targetMarker;
      ctx.fillText(`Target: ${tgtT}°`, panelX + 10, panelY + 52);
      if (strip.isExactMatch()) { ctx.font = `700 12px ${CONFIG.font}`; ctx.fillStyle = c.matchGreen; ctx.fillText('✓ EXACT', panelX + 160, panelY + 30); }
      else { const diff = Math.abs(curT - tgtT); ctx.font = `500 12px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText(`Δ ${diff}°`, panelX + 160, panelY + 30); }
      ctx.font = `500 11px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.6)';
      ctx.fillText(`Step ${strip.getStep()} / ${strip.getTargetStep()}`, panelX + 10, panelY + 76);
      ctx.fillStyle = CONFIG.colors.resistanceBar;
      ctx.fillText(`Bend resistance ×${strip.resistance.toFixed(2)}`, panelX + 10, panelY + 92);
      const laneVal = lane ? (game.session.lanePressureDisplay[lane.id] ?? 0) : 0;
      ctx.fillStyle = CONFIG.colors.pressureHigh;
      ctx.fillText(`Lane pressure ${Math.round(laneVal)}%`, panelX + 10, panelY + 106);
    }
    _renderMatchFeedback(ctx) {
      const fb = game.session.matchFeedback, c = CONFIG.colors;
      const alpha = clamp(fb.timer / 0.8, 0, 1), isSuccess = fb.type === 'success';
      const bannerW = 420, bannerH = 60, bannerX = (CONFIG.world.width - bannerW) / 2, bannerY = 240;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = isSuccess ? 'rgba(74, 222, 128, 0.25)' : 'rgba(255, 106, 87, 0.25)'; ctx.fillRect(bannerX, bannerY, bannerW, bannerH);
      ctx.strokeStyle = isSuccess ? c.matchGreen : c.mismatchRed; ctx.lineWidth = 3; ctx.strokeRect(bannerX, bannerY, bannerW, bannerH);
      ctx.font = `700 22px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = isSuccess ? c.matchGreen : c.mismatchRed;
      ctx.fillText(isSuccess ? '✓ LANE MATCHED — LATCH ACTIVATED!' : '✗ INCORRECT TEMPERATURE', CONFIG.world.width / 2, bannerY + bannerH / 2);
      ctx.restore();
    }
    _renderFractureFlash(ctx) {
      const s = game.session;
      ctx.save(); ctx.globalAlpha = clamp(s.fractureFlash * 1.5, 0, 0.6);
      ctx.fillStyle = CONFIG.colors.fractureFlash;
      ctx.fillRect(Renderer.view.left, Renderer.view.top, Renderer.view.right - Renderer.view.left, Renderer.view.bottom - Renderer.view.top);
      ctx.restore();
    }
    _renderHazardEdgeFlash(ctx) {
      const s = game.session, hc = CONFIG.level5.hazardFeedback;
      const alpha = clamp(s.hazardEdgeFlash / hc.edgeFlashDuration, 0, 1);
      if (alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = CONFIG.colors.hazardEdgeFlash;
      if (s.hazardEdgeSide === 'left') ctx.fillRect(0, 0, hc.edgeFlashWidth * 4, CONFIG.world.height);
      else ctx.fillRect(CONFIG.world.width - hc.edgeFlashWidth * 4, 0, hc.edgeFlashWidth * 4, CONFIG.world.height);
      ctx.restore();
    }
    _renderHazardLabels(ctx) {
      const s = game.session;
      for (const lbl of s.hazardLabels) {
        const alpha = clamp(lbl.timer / lbl.maxTimer, 0, 1);
        ctx.save(); ctx.globalAlpha = alpha;
        ctx.font = `800 13px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = lbl.color; ctx.shadowColor = lbl.color; ctx.shadowBlur = 12;
        ctx.fillText(lbl.text, lbl.x, lbl.y);
        ctx.restore();
      }
    }
    _renderWrongLaneWarning(ctx) {
      const s = game.session, c = CONFIG.colors;
      const alpha = clamp(s.wrongLaneFlash, 0, 1);
      ctx.save(); ctx.globalAlpha = alpha * 0.25; ctx.fillStyle = c.wrongLane;
      ctx.fillRect(Renderer.view.left, Renderer.view.top, Renderer.view.right - Renderer.view.left, Renderer.view.bottom - Renderer.view.top);
      ctx.restore();
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * 8);
      ctx.save(); ctx.font = `700 18px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = `rgba(255, 138, 106, ${0.7 + pulse * 0.3})`; ctx.fillText('⚠ WRONG LANE — THIS LATCH BELONGS TO ANOTHER LANE', CONFIG.world.width / 2, 200);
      ctx.restore();
    }
    _renderLatchBeam(ctx, anim) {
      const c = CONFIG.colors, la = CONFIG.level5.latchAnim;
      const t = 1 - (anim.timer / la.beamTravel);
      const from = anim.from, to = anim.to, px = lerp(from.x, to.x, t), py = lerp(from.y, to.y, t);
      ctx.save();
      ctx.strokeStyle = `rgba(74, 222, 128, ${0.85 * (1 - t * 0.4)})`;
      ctx.lineWidth = la.beamWidth + (1 - t) * 3;
      ctx.shadowColor = c.matchGreenGlow; ctx.shadowBlur = 24;
      ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(px, py); ctx.stroke();
      ctx.fillStyle = c.matchGreen;
      ctx.beginPath(); ctx.arc(px, py, 10 + (1 - t) * 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(134, 239, 172, 0.55)';
      ctx.beginPath(); ctx.arc(px, py, 16 + (1 - t) * 16, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    _renderCompletionAnim(ctx, anim) {
      for (const p of anim.particles) {
        if (p.life <= 0) continue;
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    }
    _renderLatchBanners(ctx) {
      const s = game.session, c = CONFIG.colors;
      for (const b of s.latchBanners) {
        const t = 1 - b.timer / b.maxTimer;
        const alpha = t < 0.2 ? t / 0.2 : t > 0.8 ? (1 - t) / 0.2 : 1;
        ctx.save(); ctx.globalAlpha = clamp(alpha, 0, 1);
        const w = 200, h = 36, x = b.x - w / 2, y = b.y - h / 2;
        ctx.fillStyle = c.latchBannerBg; ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = b.color || c.matchGreen; ctx.lineWidth = 2.5; ctx.strokeRect(x, y, w, h);
        ctx.font = `800 12px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = b.color || c.matchGreen;
        ctx.fillText(b.text, b.x, b.y);
        ctx.restore();
      }
    }
    _renderLatchCounter(ctx) {
      const c = CONFIG.colors, total = this.latches.length, done = this.latches.filter(l => l.activated).length;
      const x = 20, y = 20, w = 200, h = 50;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = done === total ? c.matchGreen : 'rgba(155, 231, 255, 0.5)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      ctx.font = `600 12px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText('LANES LATCHED', x + 10, y + 8);
      ctx.font = `700 20px ${CONFIG.font}`; ctx.fillStyle = done === total ? c.matchGreen : c.frost;
      ctx.fillText(`${done} / ${total}`, x + 10, y + 24);
    }
    _renderMovePanel(ctx) {
      const c = CONFIG.colors, s = game.session, moves = s.movesRemaining, max = s.movesMax;
      const warn = moves <= CONFIG.moves.warningThreshold && moves > 0, critical = moves <= 0;
      const x = CONFIG.world.width - 240, y = 20, w = 220, h = 76;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)'; ctx.fillRect(x, y, w, h);
      let borderColor = 'rgba(155, 231, 255, 0.5)';
      if (critical) borderColor = c.moveCritical; else if (warn) borderColor = c.moveWarning;
      else if (s.moveRefundFlash > 0) borderColor = c.moveRefund;
      ctx.strokeStyle = borderColor; ctx.lineWidth = s.movePulse > 0 ? 3 : 2; ctx.strokeRect(x, y, w, h);
      ctx.font = `600 11px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText('MOVES REMAINING', x + 10, y + 8);
      ctx.font = `700 26px ${CONFIG.font}`;
      const countColor = critical ? c.moveCritical : warn ? c.moveWarning : s.moveRefundFlash > 0 ? c.moveRefund : c.frost;
      ctx.fillStyle = countColor; ctx.fillText(`${moves}`, x + 10, y + 24);
      ctx.font = `500 13px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.55)';
      ctx.fillText(`/ ${max}`, x + 10 + (moves >= 10 ? 34 : 22), y + 34);
      const pipX = x + 80, pipY = y + 30, pipW = 6, pipH = 16, pipGap = 2;
      for (let i = 0; i < max; i++) {
        const filled = i < moves, px = pipX + i * (pipW + pipGap); if (px + pipW > x + w - 8) break;
        ctx.fillStyle = filled ? (warn ? c.moveWarning : critical ? c.moveCritical : c.moveNormal) : 'rgba(63, 168, 201, 0.2)';
        ctx.fillRect(px, pipY, pipW, pipH);
      }
      if (warn && !critical) { const blink = 0.5 + 0.5 * Math.sin(game.clock * 6); ctx.font = `600 10px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillStyle = `rgba(251, 191, 36, ${0.6 + blink * 0.4})`; ctx.fillText('⚠ LOW MOVES', x + 10, y + h - 6); }
      if (critical) { ctx.font = `700 10px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillStyle = c.moveCritical; ctx.fillText('✗ NO MOVES LEFT', x + 10, y + h - 6); }
    }
    _renderTimer(ctx) {
      const c = CONFIG.colors, s = game.session, tc = CONFIG.level5.timer;
      const x = tc.x, y = tc.y, w = tc.w, h = tc.h;
      const frac = s.timeMax > 0 ? s.timeRemaining / s.timeMax : 1;
      const critical = frac <= tc.criticalRatio;
      const warn = frac <= tc.warnRatio && !critical;
      const pulse = critical ? 0.5 + 0.5 * Math.sin(game.clock * tc.pulseHz * 2) : 1;
      const col = critical ? c.timerCritical : warn ? c.timerWarning : c.timerNormal;
      ctx.save();
      ctx.fillStyle = c.timerBg; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = critical ? `rgba(255,106,87,${0.6 + pulse * 0.4})` : col;
      ctx.lineWidth = critical ? 3 : 2;
      ctx.shadowColor = critical ? c.timerCritical : 'transparent';
      ctx.shadowBlur = critical ? 14 + pulse * 10 : 0;
      ctx.strokeRect(x, y, w, h);
      ctx.shadowBlur = 0;
      ctx.font = `700 10px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.75)'; ctx.fillText('TIME REMAINING', x + w / 2, y + 6);
      ctx.font = `800 26px ${CONFIG.font}`; ctx.textBaseline = 'middle';
      ctx.fillStyle = critical ? `rgba(255,106,87,${0.75 + pulse * 0.25})` : col;
      ctx.fillText(HeatCalc.formatClock(s.timeRemaining), x + w / 2, y + 28);
      const segs = 10, gap = 3;
      const barX = x + 8, barY = y + h - 10, barW = w - 16, barH = 4;
      const segW = (barW - gap * (segs - 1)) / segs;
      for (let i = 0; i < segs; i++) {
        const filled = frac > i / segs;
        const sx = barX + i * (segW + gap);
        ctx.fillStyle = filled ? col : c.timerPipEmpty;
        ctx.fillRect(sx, barY, segW, barH);
      }
      ctx.restore();
    }
    _renderPressureWarning(ctx) {
      const s = game.session, c = CONFIG.colors, pw = CONFIG.level5.pressureWarning;
      if (s.pressureState !== 'critical' && s.pressureState !== 'low') return;
      const critical = s.pressureState === 'critical';
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * (critical ? pw.borderPulseHz : pw.borderPulseHz * 0.6));
      const alpha = critical ? pw.tintMaxAlpha * (0.6 + pulse * 0.4) : pw.lowTintAlpha * (0.5 + pulse * 0.5);
      ctx.save();
      ctx.fillStyle = `rgba(255, 106, 87, ${alpha})`;
      ctx.fillRect(Renderer.view.left, Renderer.view.top, Renderer.view.right - Renderer.view.left, Renderer.view.bottom - Renderer.view.top);
      ctx.strokeStyle = c.pressureLow;
      ctx.lineWidth = (critical ? 8 : 5) + pulse * 4;
      ctx.globalAlpha = alpha + 0.2;
      ctx.strokeRect(6, 6, CONFIG.world.width - 12, CONFIG.world.height - 12);
      ctx.globalAlpha = 1;
      ctx.font = `800 18px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = c.pressureLow;
      ctx.shadowColor = c.pressureLow; ctx.shadowBlur = critical ? 16 + pulse * 12 : 8;
      ctx.fillText(critical ? '⚠ CRITICAL PRESSURE' : '⚠ PRESSURE LOW', CONFIG.world.width / 2, pw.bannerY);
      ctx.restore();
    }
    _renderPressureMeters(ctx) {
      const s = game.session, c = CONFIG.colors, UI = CONFIG.pressure.UI;
      const stateColor = { full: c.pressureFull, high: c.pressureHigh, mid: c.pressureMid, low: c.pressureLow, critical: c.pressureLow };
      const col = stateColor[s.pressureState] || c.pressureHigh;
      PressureSystem.renderMeter(ctx, UI.meterX, UI.meterY + 44, UI.meterW, UI.meterH, 'THERMAL PRESSURE', s.pressureDisplay, col);
      if (this.laneGroups) {
        let y = UI.meterY + 44 + UI.meterH + 8;
        for (const lane of this.laneGroups) {
          const val = s.lanePressureDisplay[lane.id] ?? 0;
          const st = PressureSystem.classify(val);
          PressureSystem.renderMeter(ctx, UI.meterX, y, UI.meterW, 8, lane.label, val, stateColor[st] || lane.color);
          y += 14;
        }
      }
    }
    _renderCircuitFeedback(ctx) {
      const s = game.session;
      if (!this.laneGroups) return;
      for (const fb of s.circuitFeedback) {
        const lane = this.laneGroups.find(l => l.id === fb.laneId); if (!lane) continue;
        const t = fb.timer / fb.maxTimer;
        const alpha = clamp(t, 0, 1);
        const color = fb.type === 'success' ? CONFIG.colors.circuitSuccess
          : fb.type === 'near' ? CONFIG.colors.circuitNear : CONFIG.colors.circuitFault;
        const glow = fb.type === 'success' ? CONFIG.colors.circuitSuccessGlow
          : fb.type === 'near' ? CONFIG.colors.circuitNearGlow : CONFIG.colors.circuitFaultGlow;
        const latch = this.getLatchForLane(lane.id); if (!latch) continue;
        for (const strip of lane.strips) {
          const tip = strip.getTipPoint();
          ctx.save(); ctx.globalAlpha = alpha;
          ctx.strokeStyle = color; ctx.shadowColor = glow; ctx.shadowBlur = 14;
          ctx.lineWidth = 3 + (1 - t) * 3;
          ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(latch.position.x, latch.position.y); ctx.stroke();
          const phase = (1 - t) * 1.0;
          const px = lerp(tip.x, latch.position.x, phase), py = lerp(tip.y, latch.position.y, phase);
          ctx.fillStyle = color; ctx.beginPath(); ctx.arc(px, py, 6 + (1 - t) * 4, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
    }
    /* ---- Circuit status panel (5 circuits) ---- */
    _renderCircuitPanel(ctx) {
      const s = game.session, c = CONFIG.colors;
      const panelW = 240, panelH = 128, panelX = CONFIG.world.width - 260, panelY = 110;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 20, 34, 0.9)'; ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = c.panelEdge; ctx.lineWidth = 2; ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.font = `700 11px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230,245,251,0.75)';
      ctx.fillText('THERMAL CIRCUITS', panelX + 10, panelY + 6);
      ctx.font = `500 9px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230,245,251,0.45)';
      ctx.fillText('5 LANES — 5 LATCHES', panelX + 10, panelY + 20);
      const items = s.circuitPanel.length ? s.circuitPanel : this.laneGroups.map(g => ({ id: g.id, label: g.label, color: g.color, status: 'IDLE' }));
      let y = panelY + 34;
      for (const cp of items) {
        ctx.fillStyle = cp.color || '#5a6a78';
        ctx.beginPath(); ctx.arc(panelX + 16, y + 6, 4, 0, Math.PI * 2); ctx.fill();
        ctx.font = `700 10px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(230,245,251,0.85)';
        ctx.fillText(cp.label, panelX + 28, y + 6);
        ctx.font = `700 10px ${CONFIG.font}`; ctx.textAlign = 'right';
        ctx.fillStyle = cp.color || '#5a6a78';
        ctx.fillText(cp.status, panelX + panelW - 10, y + 6);
        y += 18;
      }
      ctx.restore();
    }
    _renderReadouts(ctx) {
      const s = game.session, c = CONFIG.colors;
      const x = 20, y = 470, w = 220, h = 100;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 20, 34, 0.9)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = c.panelEdge; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      const sel = s.selectedStrip >= 0 ? s.strips[s.selectedStrip] : null;
      ctx.font = `600 10px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.65)'; ctx.fillText('TEMPERATURE', x + 10, y + 8);
      ctx.font = `700 22px ${CONFIG.font}`; ctx.fillStyle = c.frost;
      if (sel) {
        const cur = HeatCalc.heatToTemp(sel.heat), tgt = HeatCalc.heatToTemp(sel.targetHeat);
        ctx.fillText(`${cur}°`, x + 10, y + 22);
        ctx.font = `500 12px ${CONFIG.font}`; ctx.fillStyle = sel.isExactMatch() ? c.matchGreen : c.targetMarker;
        ctx.fillText(`target ${tgt}°`, x + 100, y + 30);
      } else {
        ctx.fillText('—', x + 10, y + 22);
        ctx.font = `500 11px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230,245,251,0.5)';
        ctx.fillText('no strip selected', x + 100, y + 30);
      }
      ctx.font = `600 10px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.65)';
      ctx.fillText('PRESSURE', x + 10, y + 54);
      const st = s.pressureState;
      const pcol = st === 'critical' || st === 'low' ? c.pressureLow : st === 'mid' ? c.pressureMid : c.pressureHigh;
      ctx.font = `700 22px ${CONFIG.font}`; ctx.fillStyle = pcol;
      ctx.fillText(`${Math.round(s.pressureDisplay)}%`, x + 10, y + 66);
      ctx.font = `600 11px ${CONFIG.font}`; ctx.fillStyle = pcol;
      ctx.fillText(st.toUpperCase(), x + 120, y + 74);
      ctx.restore();
    }
    _renderVictoryAnim(ctx) {
      const va = game.session.victoryAnim; if (!va) return;
      const c = CONFIG.colors, v = CONFIG.level5.victory;
      const elapsed = v.duration - va.timer;
      const fadeIn = clamp(elapsed / v.bannerFadeIn, 0, 1);
      const t = 1 - va.timer / v.duration;
      ctx.save();
      ctx.fillStyle = `rgba(5, 13, 22, ${0.5 * fadeIn})`;
      ctx.fillRect(Renderer.view.left, Renderer.view.top, Renderer.view.right - Renderer.view.left, Renderer.view.bottom - Renderer.view.top);
      for (const origin of va.origins) {
        for (let k = 0; k < v.rings; k++) {
          const frac = clamp(t * 1.3 - k * 0.15, 0, 1);
          if (frac <= 0) continue;
          ctx.globalAlpha = (1 - frac) * 0.85;
          ctx.strokeStyle = c.victoryGold; ctx.shadowColor = c.victoryGoldGlow; ctx.shadowBlur = 20;
          ctx.lineWidth = 4 - k * 0.6;
          ctx.beginPath(); ctx.arc(origin.x, origin.y, frac * v.ringSpeed, 0, Math.PI * 2); ctx.stroke();
        }
      }
      for (const p of va.particles) {
        if (p.life <= 0) continue;
        ctx.globalAlpha = clamp(p.life, 0, 1);
        ctx.fillStyle = p.color;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (elapsed < v.bannerFadeIn + v.bannerHold) {
        const bw = 640, bh = 110, bx = CONFIG.world.width / 2 - bw / 2, by = CONFIG.world.height / 2 - bh / 2;
        ctx.globalAlpha = fadeIn;
        ctx.fillStyle = 'rgba(8, 20, 34, 0.95)'; ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = c.finalBanner; ctx.lineWidth = 3;
        ctx.shadowColor = c.finalBannerGlow; ctx.shadowBlur = 28;
        ctx.strokeRect(bx, by, bw, bh);
        ctx.shadowBlur = 0;
        ctx.font = `900 34px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = c.finalBanner;
        ctx.fillText('CRYOGENIC CORE STABILIZED', CONFIG.world.width / 2, by + bh / 2 - 16);
        ctx.font = `600 15px ${CONFIG.font}`;
        ctx.fillStyle = 'rgba(230, 245, 251, 0.9)';
        ctx.fillText('All five thermal circuits latched — final vault secured.', CONFIG.world.width / 2, by + bh / 2 + 16);
        ctx.font = `700 12px ${CONFIG.font}`;
        ctx.fillStyle = 'rgba(253, 230, 138, 0.85)';
        ctx.fillText('FROST VALVE — ALL LEVELS COMPLETE', CONFIG.world.width / 2, by + bh / 2 + 40);
      }
      ctx.restore();
    }
  }

  /* ========== LEVEL REGISTRY & MANAGER ================================= */

  const LEVELS = [FrozenInitiation, DualValveChamber, FrostbiteCorridor, ThermalPressureVault, CryogenicCore];

  const LevelManager = {
    current: null,
    load(index) {
      if (this.current && this.current.destroy) this.current.destroy();
      game.session.levelIndex = index;
      const LevelClass = LEVELS[index];
      if (!LevelClass) return;
      this.current = new LevelClass(game);
      game.currentLevel = this.current;
      this.current.init();
    },
    next() {
      const nextIndex = game.session.levelIndex + 1;
      if (nextIndex >= LEVELS.length) { setState(GameState.LEVEL_COMPLETE); return; }
      this.load(nextIndex);
    },
    restart() { this.load(game.session.levelIndex); },
  };

  /* ------------------------------------------------------------------------
     9. SCENES & HUD
     ------------------------------------------------------------------------ */

  const dom = {};

  function renderHUD(ctx) {
    const s = game.session;
    ctx.save();
    const meta = LEVELS[s.levelIndex] && LEVELS[s.levelIndex].meta;
    if (meta) {
      ctx.font = `600 12px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.55)';
      ctx.fillText(`LEVEL ${meta.id} — ${meta.label.toUpperCase()}`, 20, CONFIG.world.height - 24);
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     10. GAME FLOW
     ------------------------------------------------------------------------ */

  function setState(next) {
    game.state = next;
    if (dom.overlay) {
      dom.overlay.style.display = next === GameState.PLAYING ? 'none' : 'flex';
      if (next !== GameState.PLAYING) renderOverlay();
    }
  }

  function renderOverlay() {
    if (!dom.overlay) return;
    const s = game.session;
    let html = '';
    if (game.state === GameState.TITLE) {
      html = `<h1>FROST VALVE</h1><p>Bimetallic Thermal Simulation</p><button id="startBtn">Start</button>`;
    } else if (game.state === GameState.PAUSED) {
      html = `<h1>PAUSED</h1><button id="resumeBtn">Resume</button><button id="restartBtn">Restart</button>`;
    } else if (game.state === GameState.GAME_OVER) {
      const reason = s.gameOverReason === 'out_of_time' ? 'Out of time' : s.gameOverReason === 'fracture_limit' ? 'Too many fractures' : 'Out of moves';
      html = `<h1>GAME OVER</h1><p>${reason}</p><button id="restartBtn">Try Again</button>`;
    } else if (game.state === GameState.LEVEL_COMPLETE) {
      html = `<h1>ALL LEVELS COMPLETE</h1><p>You stabilized the cryogenic core.</p><button id="restartBtn">Play Again</button>`;
    }
    dom.overlay.innerHTML = html;
    const startBtn = dom.overlay.querySelector('#startBtn');
    if (startBtn) startBtn.onclick = startGame;
    const resumeBtn = dom.overlay.querySelector('#resumeBtn');
    if (resumeBtn) resumeBtn.onclick = () => setState(GameState.PLAYING);
    const restartBtn = dom.overlay.querySelector('#restartBtn');
    if (restartBtn) restartBtn.onclick = restartGame;
  }

  function startGame() {
    game.session = createSession();
    LevelManager.load(0);
    setState(GameState.PLAYING);
  }
  function restartGame() {
    game.session = createSession();
    LevelManager.restart();
    setState(GameState.PLAYING);
  }
  function togglePause() {
    if (game.state === GameState.PLAYING) setState(GameState.PAUSED);
    else if (game.state === GameState.PAUSED) setState(GameState.PLAYING);
  }
  function pauseGame() { if (game.state === GameState.PLAYING) setState(GameState.PAUSED); }
  function nextLevel() {
    if (game.state !== GameState.LEVEL_COMPLETE) return;
    LevelManager.load(0);
    setState(GameState.PLAYING);
  }

  function tryActivateLatch() {
    const level = LevelManager.current, s = game.session;
    if (!level || !level.latches) return;
    const cfg = (s.levelIndex === 4) ? CONFIG.level5 : CONFIG.level4Advanced;
    for (const latch of level.latches) {
      if (latch.activated) continue;
      const lane = level.getLaneForStrip ? level.getLaneForStrip(latch.strip) : null;
      const group = lane || null;
      const allMatch = group ? group.strips.every(st => st.isExactMatch()) : (latch.strip && latch.strip.isExactMatch());
      if (allMatch) {
        latch.activated = true;
        s.matchFeedback = { type: 'success', timer: 1.2 };
        s.matchCount++;
        s.moveRefundFlash = 1;
        s.movesRemaining = Math.min(s.movesMax, s.movesRemaining + CONFIG.moves.refundOnExact);
        s.refundPopup = { x: latch.position.x, y: latch.position.y - 40, timer: 1.2 };
        latch.strip.setMatchFeedback('success');
        if (lane) {
          PressureSystem.pushCircuitFeedback(lane.id, 'success');
          s.resistanceFlash = 0.6;
          PressureSystem.emitStabilizeFx(lane, level);
          s.latchBanners.push({
            text: `${lane.label} — LATCHED`, x: lane.x + lane.w / 2, y: lane.y - 14,
            timer: cfg.latchAnim.holdBanner, maxTimer: cfg.latchAnim.holdBanner, color: lane.color,
          });
          s.latchActivationEffects.push({
            x: latch.position.x, y: latch.position.y,
            timer: cfg.latchAnim.ringLife, maxTimer: cfg.latchAnim.ringLife,
            color: lane.color,
          });
        }
        if (latch.strip) {
          const tip = latch.strip.getTipPoint();
          s.latchAnim = {
            from: { x: tip.x, y: tip.y }, to: { x: latch.position.x, y: latch.position.y },
            timer: cfg.latchAnim.beamTravel,
          };
        }
        if (level.latches.every(l => l.activated)) {
          s.levelComplete = true;
          const origins = level.latches.map(l => ({ x: l.position.x, y: l.position.y }));
          const particles = [];
          const conf = cfg.victory.confetti;
          for (let i = 0; i < conf; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 120 + Math.random() * 280;
            const col = CONFIG.colors.victoryConfetti[i % CONFIG.colors.victoryConfetti.length];
            particles.push({
              x: CONFIG.world.width / 2, y: CONFIG.world.height / 2,
              vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
              rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 8,
              w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
              color: col, life: 1.4 + Math.random() * 1.2,
            });
          }
          s.victoryAnim = { timer: cfg.victory.duration, origins, particles };
          const delay = (cfg.victory.duration * 0.85) * 1000;
          setTimeout(() => {
            if (game.state !== GameState.PLAYING) return;
            if (s.levelIndex + 1 < LEVELS.length) LevelManager.next();
            else setState(GameState.LEVEL_COMPLETE);
          }, delay);
        }
        return;
      } else {
        s.matchFeedback = { type: 'fail', timer: 0.9 };
        if (group) PressureSystem.pushCircuitFeedback(group.id, 'fault');
      }
    }
  }

  /* ------------------------------------------------------------------------
     11. MAIN LOOP & BOOT
     ------------------------------------------------------------------------ */

  let lastTime = 0, accumulator = 0;

  function step(dt) {
    game.clock += dt;
    Environment.update(dt);
    if (game.state === GameState.PLAYING && LevelManager.current) {
      LevelManager.current.update(dt);
    }
    Input.endStep();
  }

  function render() {
    const ctx = Renderer.ctx;
    Renderer.beginWorld();
    const temp = game.session.temperature || 0;
    Environment.render(ctx, temp);
    if (LevelManager.current) LevelManager.current.render(ctx);
    renderHUD(ctx);
    Renderer.beginScreen();
  }

  function loop(now) {
    const t = now / 1000;
    let frame = t - lastTime; lastTime = t;
    if (frame > CONFIG.maxFrame) frame = CONFIG.maxFrame;
    accumulator += frame;
    while (accumulator >= CONFIG.step) {
      step(CONFIG.step);
      accumulator -= CONFIG.step;
    }
    render();
    requestAnimationFrame(loop);
  }

  function boot() {
    dom.canvas = document.getElementById('game');
    dom.overlay = document.getElementById('overlay');
    if (!dom.canvas) { console.error('Missing #game canvas'); return; }
    Renderer.init(dom.canvas);
    Environment.seed();
    bindInput();
    if (dom.overlay) { dom.overlay.style.display = 'flex'; renderOverlay(); }
    game.state = GameState.TITLE;
    lastTime = performance.now() / 1000;
    requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------------------
     12. SELF-TESTS (debug only)
     ------------------------------------------------------------------------ */

  const PressureLevel4SelfTest = {
    run(level) {
      if (!game.debug) return true;
      const results = [];
      const assert = (n, c) => results.push({ name: n, ok: !!c });
      const s = game.session, adv = CONFIG.level4Advanced;
      assert('four lanes present', level.laneGroups.length === 4);
      assert('each lane has 2 strips', level.laneGroups.every(g => g.strips.length === 2));
      assert('four latches', level.latches.length === 4);
      let totalSteps = 0;
      for (const strip of level.strips) {
        const cur = HeatCalc.heatToTemp(strip.heat);
        const tgt = HeatCalc.heatToTemp(strip.targetHeat);
        const stepsNeeded = Math.abs(HeatCalc.heatToStep(strip.targetHeat) - HeatCalc.heatToStep(strip.heat));
        totalSteps += stepsNeeded;
        assert(`strip ${strip.id} reachable`, Math.abs(cur - tgt) < 100 && stepsNeeded <= 12);
      }
      assert('move budget covers solution', s.movesMax >= totalSteps + 4);
      assert('timer set', s.timeMax > 0 && s.timeRemaining === s.timeMax);
      assert('lane labels set', level.laneGroups.every(g => typeof g.label === 'string' && g.label.length > 0));
      assert('lane colors set', level.laneGroups.every(g => typeof g.color === 'string'));
      assert('lane targets distinct', new Set(level.laneGroups.map(g => g.targetTemp)).size === 4);
      PressureSystem.update(1 / 60, level);
      assert('pressure initialized', typeof s.pressureAvg === 'number' && !isNaN(s.pressureAvg));
      assert('victory config present', adv.victory && adv.victory.duration > 0 && adv.victory.confetti > 0);
      for (const strip of level.strips) strip.setTemperature(strip.targetHeat);
      for (const latch of level.latches) latch.activated = true;
      assert('all lanes match at solution', level.laneGroups.every(g => g.strips.every(st => st.isExactMatch())));
      assert('all latches activatable', level.latches.every(l => l.activated));
      const failed = results.filter(r => !r.ok);
      console.log(`%c[Level4SelfTest] ${results.length - failed.length}/${results.length} passed (budget: ${s.movesMax}, needed: ${totalSteps})`,
        `color:${failed.length ? '#ff6a57' : '#4ade80'}`);
      for (const f of failed) console.warn('  FAIL:', f.name);
      return failed.length === 0;
    },
  };

  const PressureLevel5SelfTest = {
    run(level) {
      if (!game.debug) return true;
      const results = [];
      const assert = (n, c) => results.push({ name: n, ok: !!c });
      const s = game.session, cfg = CONFIG.level5;
      assert('five lanes present', level.laneGroups.length === 5);
      assert('ten strips total', level.strips.length === 10);
      assert('each lane has 2 strips', level.laneGroups.every(g => g.strips.length === 2));
      assert('five latches', level.latches.length === 5);
      assert('five circuit panel entries', s.circuitPanel.length === 5);
      assert('moves = 35', s.movesMax === 35);
      assert('timer = 180s', s.timeMax === 180 && s.timeRemaining === 180);
      assert('unique lane targets', new Set(level.laneGroups.map(g => g.targetTemp)).size === 5);
      assert('targets [42,58,66,74,88]',
        cfg.laneTargetTemps.join(',') === '42,58,66,74,88');
      assert('five hazard zones', HazardSystem.zones.length === 5);
      assert('hazard zones one per lane',
        level.laneGroups.every(g => HazardSystem.zones.some(z => z.sectionId === g.id)));
      let totalSteps = 0;
      for (const strip of level.strips) {
        const stepsNeeded = Math.abs(HeatCalc.heatToStep(strip.targetHeat) - HeatCalc.heatToStep(strip.heat));
        totalSteps += stepsNeeded;
        assert(`strip ${strip.id} reachable`, stepsNeeded <= 12);
      }
      assert('move budget covers solution', s.movesMax >= totalSteps + 4);
      PressureSystem.update(1 / 60, level);
      assert('pressure initialized', typeof s.pressureAvg === 'number' && !isNaN(s.pressureAvg));
      for (const strip of level.strips) strip.setTemperature(strip.targetHeat);
      for (const latch of level.latches) latch.activated = true;
      assert('all lanes match at solution', level.laneGroups.every(g => g.strips.every(st => st.isExactMatch())));
      assert('all latches activatable', level.latches.every(l => l.activated));
      const failed = results.filter(r => !r.ok);
      console.log(`%c[Level5SelfTest] ${results.length - failed.length}/${results.length} passed (budget: ${s.movesMax}, needed: ${totalSteps})`,
        `color:${failed.length ? '#ff6a57' : '#4ade80'}`);
      for (const f of failed) console.warn('  FAIL:', f.name);
      return failed.length === 0;
    },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

})();
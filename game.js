/* ==========================================================================
   Frost Valve: Bimetallic Simulation
   Phase 16 + 17 + 18: Cryogenic Core + Final Reactor Hazards + Complete HUD

   File map
     1. CONFIG & constants
     2. Game state
     3. Input
     4. Renderer
     5. Drawing helpers (BimetalStrip, HeatCalc, TutorialSystem)
     6. Environment
     7. Hazard system (legacy — Levels 3 & 4)
     7b. Pressure system
     7c. Lane visuals
     7d. Reactor hazard system (Phase 17 — Level 5)
     7e. HUD system (Phase 18)
     8. Levels (base, 5 levels)
     9. Registry / Manager
    10. Scenes
    11. Game flow
    12. Main loop & boot
    13. Self-tests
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
    level5: {
      laneCount: 5,
      stripCount: 10,
      latchCount: 5,
      moves: 35,
      timeLimit: 180,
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
      initialTemps: [
        [22, 62],
        [38, 78],
        [46, 86],
        [54, 94],
        [68, 100],
      ],
      corridor: {
        lanes: [
          { id: 0, x: 130, y: 100, w: 340, h: 88, targetTemp: 42 },
          { id: 1, x: 130, y: 194, w: 340, h: 88, targetTemp: 58 },
          { id: 2, x: 130, y: 288, w: 340, h: 88, targetTemp: 66 },
          { id: 3, x: 130, y: 382, w: 340, h: 88, targetTemp: 74 },
          { id: 4, x: 130, y: 476, w: 340, h: 88, targetTemp: 88 },
        ],
      },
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
      corePulse: 0,
      coreSpin: 0,
      coreFaults: 0,
      circuitPanel: [],
      reactorClock: 0,
      reactorZones: [],
      reactorInstability: { phase: 0, glitchTimer: 0, glitchActive: false, rings: [], flutterPhase: 0 },
      criticalBeepAccum: 0,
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

  const dom = { canvas: null, overlay: null, hud: null };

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
      this._lastBendTime = -999;
      this._lastFractureTime = -999;
    }
    setBend(bend) {
      this.bend = clamp(bend, -CONFIG.strip.bendMax, CONFIG.strip.bendMax);
      this.targetBend = this.bend;
      this.heat = clamp(this.bend / CONFIG.strip.bendMax, -1, 1);
      this.lastBendStep = HeatCalc.heatToStep(this.heat);
    }
    setTemperature(t) { this.setBend(clamp(t, -1, 1) * CONFIG.strip.bendMax); }
    startBendLeft() { this.bendingLeft = true; this.bendingRight = false; this._lastBendTime = game.clock; }
    startBendRight() { this.bendingRight = true; this.bendingLeft = false; this._lastBendTime = game.clock; }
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
      const labelRight = b.maxX + 100;
      return wx >= b.minX - pad && wx <= labelRight && wy >= b.minY - pad && wy <= b.maxY + pad;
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
     7. HAZARD SYSTEM (legacy — Levels 3 & 4)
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
      const pAvg = session.pressureAvg ?? 100;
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
      let fractureCfg, penalty;
      if (session.levelIndex === 4) {
        fractureCfg = CONFIG.level5.fracture;
        penalty = { move: fractureCfg.movePenalty, time: fractureCfg.timePenalty };
      } else if (session.levelIndex === 3) {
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
      try {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = 'triangle'; o.frequency.value = hz;
        g.gain.setValueAtTime(0, ctx.currentTime);
        g.gain.linearRampToValueAtTime(CONFIG.hazards.beepGain, ctx.currentTime + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + CONFIG.hazards.beepDuration);
        o.connect(g); g.connect(ctx.destination);
        o.start(); o.stop(ctx.currentTime + CONFIG.hazards.beepDuration + 0.02);
      } catch { /* ignore */ }
    },
    _playFractureSound() {
      const ctx = this._audioCtx(); if (!ctx || reducedMotion) return;
      try {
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
      } catch { /* ignore */ }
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
        s.lanePressureTargets = []; s.lanePressureDisplay = []; return;
      }
      const targets = [], displays = [];
      for (const lane of level.laneGroups) {
        const p = this.lanePressure(lane);
        targets.push(p);
        const prev = s.lanePressureDisplay[lane.id] ?? p;
        displays[lane.id] = lerp(prev, p, 0.18);
      }
      s.lanePressureTargets = targets;
      s.lanePressureDisplay = displays;
    },
    update(dt, level) {
      const s = game.session, cfg = CONFIG.pressure;
      if (!level || !level.laneGroups) return;
      this.compute(level);
      const avg = s.lanePressureTargets.length
        ? s.lanePressureTargets.reduce((a, b) => a + b, 0) / s.lanePressureTargets.length
        : 100;
      const decayed = Math.max(cfg.safetyFloor, avg - cfg.decayPerSecond * dt);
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
     7d. REACTOR HAZARD SYSTEM (Phase 17 — Level 5)
     ------------------------------------------------------------------------ */

  const ReactorHazardSystem = {
    zones: [],
    initialized: false,
    _ctx: null,
    _lastBeep: 0,
    _lastCriticalBeep: 0,
    _dangerQueue: [],

    laneCycles: [
      { laneId: 0, period: 7.2, phase: 0.00, safe: 3.2, warning: 1.2, danger: 1.6, cooldown: 1.2 },
      { laneId: 1, period: 8.4, phase: 1.90, safe: 3.6, warning: 1.4, danger: 1.9, cooldown: 1.5 },
      { laneId: 2, period: 6.6, phase: 3.30, safe: 2.8, warning: 1.1, danger: 1.5, cooldown: 1.2 },
      { laneId: 3, period: 9.0, phase: 5.10, safe: 4.0, warning: 1.5, danger: 2.0, cooldown: 1.5 },
      { laneId: 4, period: 7.8, phase: 6.70, safe: 3.3, warning: 1.3, danger: 1.8, cooldown: 1.4 },
    ],
    fairness: {
      maxSimultaneousDanger: 2,
      minSafeGapBetweenDangers: 0.75,
      stripBendGuard: 0.55,
      graceAfterFracture: 2.4,
      maxFractures: 3,
    },
    collision: {
      movePenalty: 2,
      timePenalty: 7,
      shakeAmp: 10,
      shakeTime: 0.35,
      crackParticles: 18,
      crackLife: 0.9,
      crackSpeed: 90,
      crackGravity: 220,
      maxCrackParticles: 90,
    },
    audio: {
      warningHz: 660,
      dangerHz: 880,
      criticalHz: 1240,
      beepDuration: 0.07,
      beepGain: 0.05,
      minIntervalMs: 180,
      criticalIntervalMs: 420,
    },
    colors: {
      safe: '#4ab8e0',
      safeGlow: 'rgba(74,184,224,0.32)',
      warning: '#fbbf24',
      warningGlow: 'rgba(251,191,36,0.42)',
      danger: '#ff3a5a',
      dangerGlow: 'rgba(255,58,90,0.55)',
      crack: '#ffd0dc',
      flash: '#ff3a5a',
      instability: '#63d7ff',
      instabilityCore: '#e6fbff',
      critical: '#ff3a5a',
      criticalGlow: 'rgba(255,58,90,0.55)',
      banner: '#fde68a',
      bannerGlow: 'rgba(253,230,138,0.60)',
      lane: ['#9be7ff', '#d4824a', '#c4a5ff', '#4ade80', '#f0a5ff'],
    },

    init(level) {
      const lanes = level?.corridor?.lanes || [];
      const zw = CONFIG.level5.zoneWidth || 74;
      const zh = CONFIG.level5.zoneHeight || 88;
      this.zones = lanes.map((lane, i) => {
        const cyc = this.laneCycles[i] || this.laneCycles[0];
        return {
          id: i,
          laneId: lane.id ?? i,
          sectionId: lane.id ?? i,
          cycle: cyc,
          x: lane.x + (lane.w - zw) / 2,
          y: lane.y + (lane.h - zh) / 2,
          w: zw,
          h: zh,
          state: 'safe',
          progress: 0,
          prevState: 'safe',
          dangerStart: -999,
          dangerEnd: -999,
          warningShown: false,
          dangerBeeped: false,
        };
      });
      this.initialized = true;
      this._dangerQueue = [];
    },

    reset() {
      this.initialized = false;
      this.zones = [];
      this._dangerQueue = [];
    },

    anyDanger() {
      return this.zones.some(z => z.state === 'danger');
    },

    _evaluateCycle(zone, clock) {
      const c = zone.cycle;
      const t = (clock + c.phase) % c.period;
      const safeEnd = c.safe;
      const warnEnd = safeEnd + c.warning;
      const dangerEnd = warnEnd + c.danger;
      let state, progress;
      if (t < safeEnd) { state = 'safe'; progress = t / c.safe; }
      else if (t < warnEnd) { state = 'warning'; progress = (t - safeEnd) / c.warning; }
      else if (t < dangerEnd) { state = 'danger'; progress = (t - warnEnd) / c.danger; }
      else { state = 'cooldown'; progress = (t - dangerEnd) / c.cooldown; }
      return { state, progress };
    },

    _applyFairness(zone, state, clock) {
      const f = this.fairness;
      if (state !== 'danger') {
        this._dangerQueue = this._dangerQueue.filter(z => z.id !== zone.id);
        return state;
      }
      if (zone.prevState !== 'danger') {
        zone.dangerStart = clock;
        zone.dangerEnd = clock + zone.cycle.danger;
      }
      const activeDangers = this.zones.filter(z => z.state === 'danger' && z.id !== zone.id);
      if (activeDangers.length >= f.maxSimultaneousDanger) return 'warning';
      for (const other of activeDangers) {
        const gap = Math.abs(zone.dangerStart - other.dangerStart);
        if (gap < f.minSafeGapBetweenDangers) return 'warning';
      }
      return 'danger';
    },

    update(dt, clock, level, strips, session) {
      if (!this.initialized) this.init(level);
      const pressure = session.pressureAvg ?? 100;
      const pNorm = clamp(1 - pressure / 100, 0, 1);
      const dangerMult = lerp(0.85, 1.25, pNorm);

      for (const zone of this.zones) {
        zone.prevState = zone.state;
        const raw = this._evaluateCycle(zone, clock);
        let state = raw.state;
        let progress = raw.progress;
        if (state === 'danger') {
          progress = clamp(progress * (1 / dangerMult), 0, 1);
          if (progress >= 1) { state = 'cooldown'; progress = 0; }
        }
        state = this._applyFairness(zone, state, clock);
        zone.state = state;
        zone.progress = progress;

        if (state === 'warning' && !zone.warningShown) {
          zone.warningShown = true;
          this._beep(this.audio.warningHz);
        }
        if (state === 'danger' && !zone.dangerBeeped) {
          zone.dangerBeeped = true;
          this._beep(this.audio.dangerHz);
        }
        if (state === 'safe') {
          zone.warningShown = false;
          zone.dangerBeeped = false;
        }
      }

      this._collideAllStrips(dt, strips, session, level);
      this._updateParticles(dt, session);
    },

    _collideAllStrips(dt, strips, session, level) {
      const inset = 6;
      const fairness = this.fairness;
      const fractureCfg = level?.fracture || CONFIG.level5.fracture;

      for (const strip of strips) {
        if (strip.latched) continue;
        if ((session.fractureBlocked?.[strip.id] || 0) > 0) continue;
        const sb = strip._computeBounds();
        const sL = sb.minX + inset, sR = sb.maxX - inset;
        const sT = sb.minY + inset, sB = sb.maxY - inset;
        const recentlyBent = (strip._lastBendTime || -999) > game.clock - fairness.stripBendGuard;
        if (recentlyBent) continue;
        const overBent = Math.abs(strip.bend) > fractureCfg.bendThreshold * CONFIG.strip.bendMax;
        for (const zone of this.zones) {
          if (zone.state !== 'danger') continue;
          if (zone.sectionId !== strip.sectionId) continue;
          const overlapX = sL < zone.x + zone.w && sR > zone.x;
          const overlapY = sT < zone.y + zone.h && sB > zone.y;
          if (overlapX && overlapY && overBent) {
            this._fracture(strip, zone, session, fractureCfg);
            break;
          }
        }
      }
    },

    _fracture(strip, zone, session, fractureCfg) {
      const c = this.collision;
      const f = this.fairness;
      session.fractureCount = (session.fractureCount || 0) + 1;
      session.fractureBlocked = session.fractureBlocked || {};
      session.fractureBlocked[strip.id] = f.graceAfterFracture;
      session.movesRemaining = Math.max(0, session.movesRemaining - c.movePenalty);
      if (session.timeMax > 0) {
        session.timeRemaining = Math.max(0, session.timeRemaining - c.timePenalty);
      }
      session.fractureFlash = 0.55;
      session.fractureShake = c.shakeTime;
      session.fractureShakeAmp = c.shakeAmp;
      session.fractureEvents = (session.fractureEvents || 0) + 1;
      strip.triggerFracture();
      strip._lastFractureTime = game.clock;
      this._emitCrackParticles(zone, session);
      this._playFractureSound();
      if (session.fractureCount >= f.maxFractures) {
        session.gameOverReason = 'fracture_limit';
        setState(GameState.GAME_OVER);
        return;
      }
      if (session.movesRemaining <= 0 && !session.levelComplete) {
        const allDone = (game.currentLevel?.latches || []).every(l => l.activated);
        if (!allDone) {
          session.gameOverReason = 'out_of_moves';
          setState(GameState.GAME_OVER);
        }
      }
    },

    _emitCrackParticles(zone, session) {
      const c = this.collision;
      const cx = zone.x + zone.w / 2;
      const cy = zone.y + zone.h / 2;
      session.crackParticles = session.crackParticles || [];
      for (let i = 0; i < c.crackParticles; i++) {
        if (session.crackParticles.length >= c.maxCrackParticles) session.crackParticles.shift();
        const ang = (Math.PI * 2) * (i / c.crackParticles) + Math.random() * 0.35;
        const spd = c.crackSpeed * (0.5 + Math.random() * 0.7);
        session.crackParticles.push({
          x: cx + Math.cos(ang) * 6,
          y: cy + Math.sin(ang) * 6,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30,
          life: c.crackLife * (0.7 + Math.random() * 0.5),
          maxLife: c.crackLife,
          size: 2 + Math.random() * 2.5,
          color: Math.random() < 0.5 ? this.colors.crack : this.colors.flash,
        });
      }
    },

    _updateParticles(dt, session) {
      const g = this.collision.crackGravity;
      const arr = session.crackParticles || [];
      for (let i = arr.length - 1; i >= 0; i--) {
        const p = arr[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += g * dt; p.vx *= 0.98; p.life -= dt;
        if (p.life <= 0) arr.splice(i, 1);
      }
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
      const a = this.audio;
      const now = performance.now();
      if (now - (this._lastBeep || 0) < a.minIntervalMs) return;
      this._lastBeep = now;
      const ctx = this._audioCtx();
      if (!ctx || reducedMotion) return;
      try {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = 'triangle'; o.frequency.value = hz;
        g.gain.setValueAtTime(0, ctx.currentTime);
        g.gain.linearRampToValueAtTime(a.beepGain, ctx.currentTime + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + a.beepDuration);
        o.connect(g); g.connect(ctx.destination);
        o.start(); o.stop(ctx.currentTime + a.beepDuration + 0.02);
      } catch { /* ignore */ }
    },

    _beepCritical() {
      const a = this.audio;
      const now = performance.now();
      if (now - (this._lastCriticalBeep || 0) < a.criticalIntervalMs) return;
      this._lastCriticalBeep = now;
      this._beep(a.criticalHz);
    },

    _playFractureSound() {
      const ctx = this._audioCtx(); if (!ctx || reducedMotion) return;
      try {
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
      } catch { /* ignore */ }
    },

    renderZones(ctx, clock) {
      const colors = this.colors;
      for (const zone of this.zones) {
        const st = zone.state;
        const laneColor = colors.lane[zone.laneId % colors.lane.length];
        const pulse = 0.5 + 0.5 * Math.sin(clock * (st === 'danger' ? 3.5 : 2.8) + zone.id * 1.7);
        let fillA, stroke, glow, label;
        if (st === 'safe') { fillA = 0.05; stroke = colors.safe; glow = colors.safeGlow; label = 'SAFE'; }
        else if (st === 'warning') { fillA = 0.14 + pulse * 0.12; stroke = colors.warning; glow = colors.warningGlow; label = '⚠ WARNING'; }
        else if (st === 'danger') { fillA = 0.28 + pulse * 0.18; stroke = colors.danger; glow = colors.dangerGlow; label = '☠ FRACTURE'; }
        else { fillA = 0.04; stroke = '#5a6a78'; glow = 'rgba(90,106,120,0.25)'; label = 'COOLDOWN'; }

        ctx.save();
        ctx.shadowColor = glow; ctx.shadowBlur = st === 'danger' ? 26 : st === 'warning' ? 16 : 8;
        ctx.fillStyle = stroke; ctx.globalAlpha = fillA; ctx.fillRect(zone.x, zone.y, zone.w, zone.h);
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
        ctx.strokeStyle = stroke; ctx.lineWidth = st === 'danger' ? 3 : st === 'warning' ? 2.5 : 1.5;
        if (st === 'warning') ctx.setLineDash([8, 6]);
        ctx.strokeRect(zone.x, zone.y, zone.w, zone.h); ctx.setLineDash([]);

        if (st === 'warning' || st === 'danger') {
          for (let k = 0; k < 3; k++) {
            const frac = ((clock * 1.4 + k / 3) % 1);
            const r = (zone.w / 2) * (0.4 + frac * 0.9);
            ctx.globalAlpha = (1 - frac) * (st === 'danger' ? 0.7 : 0.45);
            ctx.strokeStyle = stroke; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(zone.x + zone.w / 2, zone.y + zone.h / 2, r, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        if (st === 'danger') {
          ctx.strokeStyle = colors.crack; ctx.lineWidth = 1.4;
          ctx.globalAlpha = 0.6 + pulse * 0.3;
          const seed = zone.id * 97 + 13;
          for (let k = 0; k < 5; k++) {
            const px = zone.x + ((seed * (k + 1)) % zone.w);
            const py = zone.y + ((seed * (k + 2)) % zone.h);
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 8, py + 6);
            ctx.lineTo(px + 14, py - 2); ctx.lineTo(px + 22, py + 8); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        const barW = zone.w - 10, barX = zone.x + 5, barY = zone.y + zone.h + 4;
        ctx.fillStyle = 'rgba(5,13,22,0.7)'; ctx.fillRect(barX, barY, barW, 4);
        ctx.fillStyle = stroke; ctx.fillRect(barX, barY, barW * clamp(zone.progress || 0, 0, 1), 4);

        ctx.font = `700 11px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillStyle = stroke; ctx.fillText(label, zone.x + zone.w / 2, zone.y - 16);
        ctx.font = `600 9px ${CONFIG.font}`; ctx.fillStyle = laneColor; ctx.globalAlpha = 0.75;
        ctx.fillText(`LANE ${String.fromCharCode(65 + zone.laneId)}`, zone.x + zone.w / 2, zone.y - 30);
        ctx.globalAlpha = 1;
        ctx.restore();
      }
    },

    renderParticles(ctx, session) {
      const arr = session.crackParticles || [];
      for (const p of arr) {
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + alpha * 0.5), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    },

    renderShakeOffset(session) {
      if ((session.fractureShake || 0) <= 0) return { x: 0, y: 0 };
      const t = session.fractureShake;
      const amp = (session.fractureShakeAmp || 0) * (t / 0.35);
      return { x: Math.sin(game.clock * 90) * amp, y: Math.cos(game.clock * 70) * amp * 0.6 };
    },

    updateCriticalTimer(dt, session) {
      if (session.timeMax <= 0) return;
      const ratio = session.timeRemaining / session.timeMax;
      const cfg = CONFIG.level5.timer;
      if (ratio <= cfg.criticalRatio) this._beepCritical();
    },

    renderCriticalTimer(ctx, session) {
      if (session.timeMax <= 0) return;
      const ratio = session.timeRemaining / session.timeMax;
      const cfg = CONFIG.level5.timer;
      if (ratio > cfg.criticalRatio) return;
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * cfg.pulseHz * Math.PI * 2);
      const w = CONFIG.world.width, h = CONFIG.world.height;
      ctx.save();
      const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.7);
      grad.addColorStop(0, 'rgba(255,58,90,0)');
      grad.addColorStop(1, `rgba(255,58,90,${0.18 + pulse * 0.18})`);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      const bannerW = 360, bannerH = 46;
      const bx = (w - bannerW) / 2, bannerY = 34;
      ctx.fillStyle = 'rgba(8,20,34,0.92)'; ctx.fillRect(bx, bannerY, bannerW, bannerH);
      ctx.strokeStyle = this.colors.critical; ctx.lineWidth = 2;
      ctx.globalAlpha = 0.6 + pulse * 0.4; ctx.strokeRect(bx, bannerY, bannerW, bannerH); ctx.globalAlpha = 1;
      ctx.font = `800 16px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = this.colors.critical; ctx.shadowColor = this.colors.criticalGlow; ctx.shadowBlur = 14;
      ctx.fillText('⚠ CRITICAL — REACTOR MELTDOWN IMMINENT ⚠', w / 2, bannerY + bannerH / 2);
      ctx.shadowBlur = 0;
      ctx.restore();
    },

    renderInstability(ctx, session) {
      const core = CONFIG.level5.core;
      const pressure = session.pressureAvg ?? 100;
      const pNorm = clamp(1 - pressure / 100, 0, 1);
      const inst = session.reactorInstability;
      ctx.save();
      for (const r of inst.rings) {
        const alpha = clamp(r.life / r.maxLife, 0, 1) * (0.25 + pNorm * 0.35);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = r.color; ctx.lineWidth = 2 + pNorm * 2;
        ctx.shadowColor = r.color; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(core.cx, core.cy, r.r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      const pulseHz = 1.8 * (1 + pNorm * 1.5);
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * pulseHz * Math.PI * 2);
      const glowR = core.outerR * (0.95 + pulse * 0.08);
      const grad = ctx.createRadialGradient(core.cx, core.cy, core.innerR * 0.6, core.cx, core.cy, glowR);
      const baseColor = pressure <= CONFIG.pressure.criticalThreshold
        ? this.colors.critical
        : pressure <= CONFIG.pressure.dangerThreshold
          ? this.colors.warning
          : this.colors.instability;
      grad.addColorStop(0, `rgba(230,251,255,${0.35 + pulse * 0.25})`);
      grad.addColorStop(0.45, `${baseColor}${Math.round((0.28 + pNorm * 0.3) * 255).toString(16).padStart(2, '0')}`);
      grad.addColorStop(1, 'rgba(5,13,22,0)');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(core.cx, core.cy, glowR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = baseColor; ctx.globalAlpha = 0.55 + pulse * 0.35;
      ctx.lineWidth = 3 + pNorm * 3;
      ctx.beginPath(); ctx.arc(core.cx, core.cy, core.innerR, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = this.colors.instabilityCore; ctx.globalAlpha = 0.7 + pulse * 0.3;
      ctx.shadowColor = baseColor; ctx.shadowBlur = 24 + pNorm * 30;
      ctx.beginPath(); ctx.arc(core.cx, core.cy, core.coreR * (0.85 + pulse * 0.1), 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      if (inst.glitchActive) {
        ctx.globalAlpha = 0.12; ctx.fillStyle = this.colors.instabilityCore;
        for (let y = core.cy - core.outerR; y < core.cy + core.outerR; y += 6) {
          if (Math.random() < 0.35) ctx.fillRect(core.cx - core.outerR, y, core.outerR * 2, 2);
        }
        ctx.globalAlpha = 1;
      }
      if (pressure <= CONFIG.pressure.dangerThreshold) {
        const alpha = clamp((CONFIG.pressure.dangerThreshold - pressure) / CONFIG.pressure.dangerThreshold, 0, 1) * 0.18;
        ctx.fillStyle = this.colors.danger; ctx.globalAlpha = alpha;
        ctx.fillRect(0, 0, CONFIG.world.width, CONFIG.world.height);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    },

    updateInstability(dt, session) {
      const inst = session.reactorInstability;
      inst.phase += dt * (1 + clamp(1 - (session.pressureAvg ?? 100) / 100, 0, 1) * 2);
      inst.flutterPhase += dt * 0.65;
      const pNorm = clamp(1 - (session.pressureAvg ?? 100) / 100, 0, 1);
      const spawnChance = 0.10 + pNorm * 0.55;
      if (Math.random() < spawnChance * dt * 6) {
        inst.rings.push({
          r: 40, life: 1.2, maxLife: 1.2,
          speed: 220 * (0.7 + Math.random() * 0.6),
          color: Math.random() < pNorm ? this.colors.danger : this.colors.instability,
        });
      }
      for (let i = inst.rings.length - 1; i >= 0; i--) {
        const r = inst.rings[i]; r.r += r.speed * dt; r.life -= dt;
        if (r.life <= 0) inst.rings.splice(i, 1);
      }
      inst.glitchTimer -= dt;
      if (inst.glitchTimer <= 0) {
        inst.glitchActive = Math.random() < 0.18;
        inst.glitchTimer = inst.glitchActive ? 0.22 : 0.6 + Math.random() * 1.2;
      }
    },

    pressureFlutter(session) {
      const inst = session.reactorInstability;
      const t = inst.flutterPhase;
      return Math.sin(t * Math.PI * 2) * 3.4 + (Math.random() - 0.5) * 0.8;
    },
  };

  /* ------------------------------------------------------------------------
     7e. HUD SYSTEM (Phase 18)
     ------------------------------------------------------------------------ */

  const HUD = {
    buttons: [],
    buttonHitId: null,
    hoverId: null,
    _layout: null,

    palette: {
      bg: 'rgba(6, 16, 26, 0.86)',
      bgSolid: 'rgba(6, 16, 26, 0.94)',
      edge: 'rgba(155, 231, 255, 0.45)',
      edgeActive: '#9be7ff',
      text: '#e6f5fb',
      textDim: 'rgba(230, 245, 251, 0.65)',
      textFaint: 'rgba(230, 245, 251, 0.35)',
      ice: '#9be7ff',
      frost: '#e6f5fb',
      copper: '#d4824a',
      steel: '#8da2b3',
      green: '#4ade80',
      greenGlow: '#86efac',
      amber: '#fbbf24',
      amberGlow: '#fde68a',
      red: '#ff6a57',
      redGlow: '#ff9a8a',
      critical: '#ff3a5a',
      latchOn: '#4ade80',
      latchOff: 'rgba(90, 106, 120, 0.55)',
      pipOn: '#9be7ff',
      pipDone: '#4ade80',
      pipOff: 'rgba(63, 168, 201, 0.22)',
      buttonBg: 'rgba(10, 26, 42, 0.92)',
      buttonBgHover: 'rgba(20, 48, 74, 0.95)',
      buttonEdge: 'rgba(155, 231, 255, 0.55)',
      buttonEdgeHover: '#9be7ff',
      buttonText: '#e6f5fb',
    },

    computeLayout() {
      const W = Renderer.cssWidth;
      const H = Renderer.cssHeight;
      const s = clamp(Math.min(W / 1280, H / 720), 0.6, 1.35);
      const pad = 14 * s;
      const topH = 64 * s;
      const bottomH = 70 * s;
      const sideW = 250 * s;
      const gap = 10 * s;

      this._layout = {
        s, pad, gap,
        topBar: { x: pad, y: pad, w: W - pad * 2, h: topH },
        leftPanel: { x: pad, y: pad + topH + gap, w: sideW, h: H - topH - bottomH - pad * 2 - gap * 2 },
        bottomBar: { x: pad, y: H - pad - bottomH, w: W - pad * 2, h: bottomH },
        rightPanel: { x: W - pad - sideW, y: pad + topH + gap, w: sideW, h: H - topH - bottomH - pad * 2 - gap * 2 },
        buttons: [],
      };

      const btnW = 92 * s;
      const btnH = 34 * s;
      const btnGap = 8 * s;
      const bx0 = W - pad - btnW;
      const by = pad + (topH - btnH) / 2;
      const defs = [
        { id: 'pause',   label: 'PAUSE' },
        { id: 'restart', label: 'RESTART' },
        { id: 'menu',    label: 'MENU' },
      ];
      let i = 0;
      for (const d of defs) {
        const x = bx0 - i * (btnW + btnGap);
        this._layout.buttons.push({ id: d.id, x, y: by, w: btnW, h: btnH, label: d.label });
        i++;
      }

      const pipR = 6 * s;
      const pipGap = 16 * s;
      const pipsX0 = bx0 - defs.length * (btnW + btnGap) - 26 * s;
      const pipsY = pad + topH / 2;
      this._layout.pips = { x: pipsX0, y: pipsY, r: pipR, gap: pipGap };

      return this._layout;
    },

    hitTestButton(worldX, worldY) {
      const sx = worldX * Renderer.scale + Renderer.offsetX;
      const sy = worldY * Renderer.scale + Renderer.offsetY;
      const L = this._layout || this.computeLayout();
      for (const b of L.buttons) {
        if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) return b.id;
      }
      return null;
    },

    onPointerMove(worldX, worldY) {
      this.hoverId = this.hitTestButton(worldX, worldY);
    },

    onPointerDown(worldX, worldY) {
      const id = this.hitTestButton(worldX, worldY);
      if (!id) return false;
      switch (id) {
        case 'pause':
          if (game.state === GameState.PLAYING) togglePause();
          else if (game.state === GameState.PAUSED) togglePause();
          return true;
        case 'restart':
          if (game.state === GameState.PLAYING || game.state === GameState.PAUSED || game.state === GameState.GAME_OVER || game.state === GameState.LEVEL_COMPLETE) restartGame();
          return true;
        case 'menu':
          goToMenu();
          return true;
      }
      return false;
    },

    _roundRect(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    },

    _panel(ctx, x, y, w, h, r, opts = {}) {
      const p = this.palette;
      ctx.save();
      ctx.fillStyle = opts.solid ? p.bgSolid : p.bg;
      this._roundRect(ctx, x, y, w, h, r); ctx.fill();
      ctx.strokeStyle = opts.edge || p.edge;
      ctx.lineWidth = opts.lineWidth || 1.5;
      this._roundRect(ctx, x, y, w, h, r); ctx.stroke();
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.12)';
      ctx.lineWidth = 1;
      this._roundRect(ctx, x + 2, y + 2, w - 4, h - 4, Math.max(0, r - 2)); ctx.stroke();
      ctx.restore();
    },

    _label(ctx, text, x, y, opts = {}) {
      const p = this.palette;
      ctx.save();
      ctx.font = `${opts.weight || 600} ${opts.size || 11}px ${CONFIG.font}`;
      ctx.textAlign = opts.align || 'left';
      ctx.textBaseline = opts.baseline || 'middle';
      ctx.fillStyle = opts.color || p.textDim;
      if (opts.glow) { ctx.shadowColor = opts.glow; ctx.shadowBlur = opts.glowBlur || 8; }
      ctx.fillText(text, x, y);
      ctx.restore();
    },

    render(ctx) {
      if (game.state === GameState.TITLE || game.state === GameState.BOOT) return;
      if (!Renderer.cssWidth || !Renderer.cssHeight) return;

      this.computeLayout();
      const W = Renderer.cssWidth, H = Renderer.cssHeight;

      ctx.save();
      ctx.setTransform(Renderer.dpr, 0, 0, Renderer.dpr, 0, 0);

      this._renderTopBar(ctx);
      this._renderLeftPanel(ctx);
      this._renderBottomBar(ctx);
      this._renderRightPanel(ctx);

      const vg = ctx.createLinearGradient(0, 0, 0, 60);
      vg.addColorStop(0, 'rgba(5, 13, 22, 0.55)');
      vg.addColorStop(1, 'rgba(5, 13, 22, 0)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, 60);

      ctx.restore();
    },

    _renderTopBar(ctx) {
      const L = this._layout, p = this.palette;
      const { x, y, w, h } = L.topBar;
      const s = L.s;

      this._panel(ctx, x, y, w, h, 10 * s, { solid: true });

      const level = LevelRegistry[game.session.levelIndex];
      const meta = level && level.meta ? level.meta : { id: game.session.levelIndex + 1, label: 'Level' };

      const lx = x + 14 * s;
      const cy = y + h / 2;

      const badgeR = 16 * s;
      ctx.save();
      ctx.translate(lx + badgeR, cy);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
        const px = Math.cos(a) * badgeR;
        const py = Math.sin(a) * badgeR;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(155, 231, 255, 0.12)';
      ctx.fill();
      ctx.strokeStyle = p.ice;
      ctx.lineWidth = 1.5 * s;
      ctx.stroke();
      ctx.font = `800 ${13 * s}px ${CONFIG.font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = p.ice;
      ctx.shadowColor = p.ice;
      ctx.shadowBlur = 10;
      ctx.fillText(String(meta.id), 0, 1);
      ctx.restore();

      const titleX = lx + badgeR * 2 + 12 * s;
      this._label(ctx, 'LEVEL', titleX, cy - 9 * s, { size: 9 * s, weight: 700, color: p.textDim });
      this._label(ctx, meta.label.toUpperCase(), titleX, cy + 8 * s, {
        size: 14 * s, weight: 800, color: p.frost, glow: p.ice, glowBlur: 8,
      });

      const pips = L.pips;
      const total = LevelRegistry.length;
      const current = game.session.levelIndex;
      ctx.save();
      for (let i = 0; i < total; i++) {
        const cx = pips.x + i * pips.gap;
        const isDone = i < current;
        const isCurrent = i === current;
        ctx.beginPath();
        ctx.arc(cx, pips.y, pips.r, 0, Math.PI * 2);
        if (isDone) {
          ctx.fillStyle = p.pipDone;
          ctx.shadowColor = p.pipDone;
          ctx.shadowBlur = 8;
          ctx.fill();
          ctx.strokeStyle = '#0a1a12';
          ctx.lineWidth = 1.5 * s;
          ctx.beginPath();
          ctx.moveTo(cx - pips.r * 0.45, pips.y);
          ctx.lineTo(cx - pips.r * 0.1, pips.y + pips.r * 0.35);
          ctx.lineTo(cx + pips.r * 0.45, pips.y - pips.r * 0.35);
          ctx.stroke();
        } else if (isCurrent) {
          ctx.fillStyle = p.pipOn;
          ctx.shadowColor = p.pipOn;
          ctx.shadowBlur = 12;
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = p.pipOn;
          ctx.lineWidth = 1.5 * s;
          ctx.beginPath();
          ctx.arc(cx, pips.y, pips.r + 3 * s, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = p.pipOff;
          ctx.fill();
          ctx.strokeStyle = 'rgba(155, 231, 255, 0.35)';
          ctx.lineWidth = 1 * s;
          ctx.stroke();
        }
      }
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.2)';
      ctx.lineWidth = 1 * s;
      ctx.beginPath();
      ctx.moveTo(pips.x, pips.y);
      ctx.lineTo(pips.x + (total - 1) * pips.gap, pips.y);
      ctx.stroke();
      ctx.restore();

      for (const b of L.buttons) {
        const hover = this.hoverId === b.id;
        const isPause = b.id === 'pause';
        const label = isPause
          ? (game.state === GameState.PAUSED ? 'RESUME' : 'PAUSE')
          : b.label;
        const disabled = isPause && game.state !== GameState.PLAYING && game.state !== GameState.PAUSED;
        this._renderButton(ctx, b, label, hover, disabled);
      }
    },

    _renderButton(ctx, b, label, hover, disabled) {
      const p = this.palette;
      const s = this._layout.s;
      ctx.save();
      ctx.globalAlpha = disabled ? 0.45 : 1;
      ctx.fillStyle = hover && !disabled ? p.buttonBgHover : p.buttonBg;
      this._roundRect(ctx, b.x, b.y, b.w, b.h, 8 * s); ctx.fill();
      ctx.strokeStyle = hover && !disabled ? p.buttonEdgeHover : p.buttonEdge;
      ctx.lineWidth = 1.5 * s;
      if (hover && !disabled) { ctx.shadowColor = p.ice; ctx.shadowBlur = 10; }
      this._roundRect(ctx, b.x, b.y, b.w, b.h, 8 * s); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.font = `700 ${11 * s}px ${CONFIG.font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = hover && !disabled ? p.ice : p.buttonText;
      ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 1);
      ctx.restore();
    },

    _renderLeftPanel(ctx) {
      const L = this._layout, p = this.palette;
      const { x, y, w, h } = L.leftPanel;
      const s = L.s;
      if (h < 120 * s) return;

      this._panel(ctx, x, y, w, h, 10 * s, { solid: false });

      let cy = y + 16 * s;

      const movesRemaining = game.session.movesRemaining;
      const movesMax = game.session.movesMax || 1;
      const movesRatio = movesRemaining / movesMax;
      const movesColor = movesRemaining <= 0 ? p.red
        : movesRemaining <= (CONFIG.moves.warningThreshold || 2) ? p.amber
        : p.ice;

      this._label(ctx, 'MOVES', x + 14 * s, cy, { size: 9 * s, weight: 700, color: p.textDim });
      cy += 14 * s;

      ctx.save();
      ctx.font = `800 ${30 * s}px ${CONFIG.font}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = movesColor;
      ctx.shadowColor = movesColor;
      ctx.shadowBlur = 12;
      ctx.fillText(String(movesRemaining), x + 14 * s, cy + 12 * s);
      ctx.shadowBlur = 0;
      const numW = ctx.measureText(String(movesRemaining)).width;
      ctx.font = `600 ${13 * s}px ${CONFIG.font}`;
      ctx.fillStyle = p.textDim;
      ctx.fillText(`/ ${movesMax}`, x + 14 * s + numW + 8 * s, cy + 16 * s);
      ctx.restore();

      const barX = x + 14 * s;
      const barY = cy + 34 * s;
      const barW = w - 28 * s;
      const barH = 6 * s;
      ctx.save();
      ctx.fillStyle = 'rgba(63, 168, 201, 0.18)';
      this._roundRect(ctx, barX, barY, barW, barH, 3 * s); ctx.fill();
      ctx.fillStyle = movesColor;
      ctx.shadowColor = movesColor; ctx.shadowBlur = 8;
      this._roundRect(ctx, barX, barY, barW * clamp(movesRatio, 0, 1), barH, 3 * s); ctx.fill();
      ctx.restore();
      cy += 50 * s;

      const refunds = game.session.matchCount || 0;
      this._label(ctx, 'REFUNDS', x + 14 * s, cy, { size: 9 * s, weight: 700, color: p.textDim });
      cy += 12 * s;
      ctx.save();
      ctx.font = `800 ${18 * s}px ${CONFIG.font}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = refunds > 0 ? p.green : p.textFaint;
      ctx.shadowColor = refunds > 0 ? p.greenGlow : 'transparent';
      ctx.shadowBlur = refunds > 0 ? 10 : 0;
      ctx.fillText(`+${refunds}`, x + 14 * s, cy + 8 * s);
      ctx.restore();
      this._label(ctx, 'exact-match', x + 60 * s, cy + 8 * s, { size: 9 * s, color: p.textFaint });
      cy += 30 * s;

      const strips = game.session.strips || [];
      const selectedIdx = game.session.selectedStrip;
      const strip = selectedIdx >= 0 && selectedIdx < strips.length ? strips[selectedIdx] : null;

      this._label(ctx, 'THERMAL STRIP', x + 14 * s, cy, { size: 9 * s, weight: 700, color: p.textDim });
      cy += 14 * s;

      if (strip) {
        const nowTemp = HeatCalc.heatToTemp(strip.heat);
        const targetTemp = HeatCalc.heatToTemp(strip.targetHeat);
        const matched = strip.isExactMatch();

        ctx.save();
        ctx.font = `800 ${22 * s}px ${CONFIG.font}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = matched ? p.green : p.frost;
        ctx.shadowColor = matched ? p.greenGlow : p.ice;
        ctx.shadowBlur = 10;
        ctx.fillText(`${nowTemp}°`, x + 14 * s, cy + 14 * s);
        ctx.restore();

        this._label(ctx, 'TARGET', x + w - 14 * s, cy + 4 * s, { size: 8 * s, weight: 700, color: p.textDim, align: 'right' });
        this._label(ctx, `${targetTemp}°`, x + w - 14 * s, cy + 16 * s, {
          size: 15 * s, weight: 800, color: matched ? p.green : p.amber, align: 'right',
          glow: matched ? p.greenGlow : p.amberGlow, glowBlur: 8,
        });

        cy += 34 * s;

        const hbX = x + 14 * s, hbY = cy, hbW = w - 28 * s, hbH = 8 * s;
        ctx.save();
        ctx.fillStyle = 'rgba(5, 13, 22, 0.85)';
        this._roundRect(ctx, hbX, hbY, hbW, hbH, 4 * s); ctx.fill();
        const grad = ctx.createLinearGradient(hbX, 0, hbX + hbW, 0);
        grad.addColorStop(0, CONFIG.colors.heatCold);
        grad.addColorStop(0.5, CONFIG.colors.steel);
        grad.addColorStop(1, CONFIG.colors.heatWarm);
        ctx.fillStyle = grad;
        const fill = clamp((strip.heat + 1) / 2, 0, 1);
        this._roundRect(ctx, hbX, hbY, hbW * fill, hbH, 4 * s); ctx.fill();
        const tf = clamp((strip.targetHeat + 1) / 2, 0, 1);
        const tx = hbX + hbW * tf;
        ctx.strokeStyle = matched ? p.green : p.amber;
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.moveTo(tx, hbY - 3 * s);
        ctx.lineTo(tx, hbY + hbH + 3 * s);
        ctx.stroke();
        ctx.fillStyle = matched ? p.green : p.amber;
        ctx.beginPath();
        ctx.moveTo(tx, hbY - 3 * s);
        ctx.lineTo(tx - 4 * s, hbY - 9 * s);
        ctx.lineTo(tx + 4 * s, hbY - 9 * s);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        cy += 20 * s;
      } else {
        this._label(ctx, 'No strip selected', x + 14 * s, cy + 12 * s, { size: 11 * s, color: p.textFaint });
        cy += 30 * s;
      }
    },

    _renderBottomBar(ctx) {
      const L = this._layout, p = this.palette;
      const { x, y, w, h } = L.bottomBar;
      const s = L.s;
      if (h < 50 * s) return;

      this._panel(ctx, x, y, w, h, 10 * s, { solid: true });

      const latches = game.session.latches || [];
      const total = latches.length;
      const done = latches.filter(l => l.activated).length;
      const cx0 = x + 18 * s;
      const cy = y + h / 2;

      this._label(ctx, 'CIRCUIT LATCHES', cx0, cy - 16 * s, { size: 9 * s, weight: 700, color: p.textDim });

      const latchR = 10 * s;
      const latchGap = 26 * s;
      for (let i = 0; i < total; i++) {
        const lx = cx0 + latchR + i * latchGap;
        const on = latches[i] && latches[i].activated;
        ctx.save();
        ctx.beginPath();
        ctx.arc(lx, cy + 2 * s, latchR, 0, Math.PI * 2);
        if (on) {
          ctx.fillStyle = p.latchOn;
          ctx.shadowColor = p.greenGlow; ctx.shadowBlur = 12;
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#0a1a12';
          ctx.lineWidth = 2 * s;
          ctx.beginPath();
          ctx.moveTo(lx - latchR * 0.4, cy + 2 * s);
          ctx.lineTo(lx - latchR * 0.1, cy + 2 * s + latchR * 0.35);
          ctx.lineTo(lx + latchR * 0.45, cy + 2 * s - latchR * 0.35);
          ctx.stroke();
        } else {
          ctx.fillStyle = p.latchOff;
          ctx.fill();
          ctx.strokeStyle = p.edge;
          ctx.lineWidth = 1.5 * s;
          ctx.stroke();
        }
        ctx.restore();
      }
      const latchTextX = cx0 + latchR + Math.max(1, total) * latchGap + 4 * s;
      this._label(ctx, `${done} / ${total}`, latchTextX, cy + 2 * s, {
        size: 14 * s, weight: 800,
        color: done === total ? p.green : p.frost,
        glow: done === total ? p.greenGlow : undefined,
      });

      const hasPressure = !!(game.session.lanePressureTargets && game.session.lanePressureTargets.length);
      if (hasPressure) {
        const meterW = 180 * s;
        const meterH = 12 * s;
        const mx = x + w - meterW - 20 * s;
        const my = y + h / 2 - meterH / 2 + 4 * s;
        const pressure = game.session.pressureDisplay ?? game.session.pressureAvg ?? 100;
        const pColor = pressure <= CONFIG.pressure.criticalThreshold ? p.red
          : pressure <= CONFIG.pressure.dangerThreshold ? p.amber
          : pressure <= CONFIG.pressure.warningThreshold ? p.amber
          : p.green;

        this._label(ctx, 'REACTOR PRESSURE', mx, my - 12 * s, { size: 9 * s, weight: 700, color: p.textDim });
        ctx.save();
        ctx.fillStyle = 'rgba(63, 168, 201, 0.18)';
        this._roundRect(ctx, mx, my, meterW, meterH, 4 * s); ctx.fill();
        ctx.fillStyle = pColor;
        ctx.shadowColor = pColor; ctx.shadowBlur = 10;
        this._roundRect(ctx, mx, my, meterW * clamp(pressure / 100, 0, 1), meterH, 4 * s); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = p.edge;
        ctx.lineWidth = 1 * s;
        this._roundRect(ctx, mx, my, meterW, meterH, 4 * s); ctx.stroke();
        for (const th of [CONFIG.pressure.warningThreshold, CONFIG.pressure.dangerThreshold]) {
          const tx = mx + meterW * (th / 100);
          ctx.strokeStyle = 'rgba(230, 245, 251, 0.5)';
          ctx.lineWidth = 1 * s;
          ctx.beginPath(); ctx.moveTo(tx, my - 2 * s); ctx.lineTo(tx, my + meterH + 2 * s); ctx.stroke();
        }
        ctx.restore();
        this._label(ctx, `${Math.round(pressure)}%`, mx + meterW, my + meterH + 10 * s, {
          size: 11 * s, weight: 700, color: pColor, align: 'right',
        });
      }
    },

    _renderRightPanel(ctx) {
      const L = this._layout, p = this.palette;
      const { x, y, w, h } = L.rightPanel;
      const s = L.s;
      if (h < 120 * s) return;

      this._panel(ctx, x, y, w, h, 10 * s, { solid: false });

      let cy = y + 16 * s;
      const session = game.session;

      if (session.timeMax > 0) {
        const ratio = session.timeRemaining / session.timeMax;
        const warnRatio = CONFIG.level5.timer.warnRatio;
        const critRatio = CONFIG.level5.timer.criticalRatio;
        const tColor = ratio <= critRatio ? p.red : ratio <= warnRatio ? p.amber : p.ice;
        const pulse = ratio <= critRatio
          ? 0.5 + 0.5 * Math.sin(game.clock * 8)
          : 0.5 + 0.5 * Math.sin(game.clock * 3);

        this._label(ctx, 'TIME', x + 14 * s, cy, { size: 9 * s, weight: 700, color: p.textDim });
        cy += 12 * s;

        ctx.save();
        ctx.font = `800 ${22 * s}px ${CONFIG.font}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = tColor;
        ctx.shadowColor = tColor;
        ctx.shadowBlur = ratio <= critRatio ? 16 + pulse * 14 : 10;
        ctx.fillText(HeatCalc.formatClock(session.timeRemaining), x + 14 * s, cy + 10 * s);
        ctx.restore();
        cy += 30 * s;

        const barX = x + 14 * s;
        const barW = w - 28 * s;
        const barH = 5 * s;
        ctx.save();
        ctx.fillStyle = 'rgba(63, 168, 201, 0.18)';
        this._roundRect(ctx, barX, cy, barW, barH, 3 * s); ctx.fill();
        ctx.fillStyle = tColor;
        ctx.shadowColor = tColor; ctx.shadowBlur = 8;
        this._roundRect(ctx, barX, cy, barW * clamp(ratio, 0, 1), barH, 3 * s); ctx.fill();
        ctx.restore();
        cy += 18 * s;
      }

      const fractureCount = session.fractureCount || 0;
      const maxF = CONFIG.level5.fracture.maxFractures || 3;
      const remaining = Math.max(0, maxF - fractureCount);

      this._label(ctx, 'FRACTURE BUDGET', x + 14 * s, cy, { size: 9 * s, weight: 700, color: p.textDim });
      cy += 14 * s;

      for (let i = 0; i < maxF; i++) {
        const fx = x + 14 * s + i * 20 * s;
        const spent = i < fractureCount;
        ctx.save();
        ctx.beginPath();
        const r = 6 * s;
        ctx.moveTo(fx + r, cy + 6 * s);
        ctx.lineTo(fx + r * 2, cy + 6 * s + r);
        ctx.lineTo(fx + r, cy + 6 * s + r * 2);
        ctx.lineTo(fx, cy + 6 * s + r);
        ctx.closePath();
        if (spent) {
          ctx.fillStyle = p.red;
          ctx.shadowColor = p.redGlow; ctx.shadowBlur = 8;
          ctx.fill();
          ctx.strokeStyle = p.red; ctx.lineWidth = 1.5 * s; ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(255, 106, 87, 0.15)';
          ctx.fill();
          ctx.strokeStyle = p.red; ctx.lineWidth = 1.5 * s; ctx.stroke();
        }
        ctx.restore();
      }
      cy += 24 * s;

      this._label(ctx, remaining > 0 ? `${remaining} remaining` : 'AT LIMIT', x + 14 * s, cy, {
        size: 11 * s, weight: 700,
        color: remaining === 1 ? p.amber : remaining === 0 ? p.red : p.frost,
        glow: remaining === 0 ? p.redGlow : undefined,
      });
      cy += 22 * s;

      const activeZones = (ReactorHazardSystem.zones || []).filter(z => z.state === 'warning' || z.state === 'danger');
      if (activeZones.length > 0) {
        this._label(ctx, 'HAZARD WARNINGS', x + 14 * s, cy, { size: 9 * s, weight: 700, color: p.textDim });
        cy += 14 * s;
        for (const z of activeZones) {
          const isDanger = z.state === 'danger';
          const zc = isDanger ? p.red : p.amber;
          const lane = String.fromCharCode(65 + z.laneId);
          ctx.save();
          ctx.font = `700 ${10 * s}px ${CONFIG.font}`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = zc;
          ctx.shadowColor = zc; ctx.shadowBlur = isDanger ? 10 : 6;
          ctx.fillText(`LANE ${lane} — ${isDanger ? 'FRACTURE' : 'WARNING'}`, x + 14 * s, cy + 4 * s);
          ctx.restore();
          const bx = x + 14 * s, by = cy + 12 * s, bw = w - 28 * s, bh = 3 * s;
          ctx.save();
          ctx.fillStyle = 'rgba(5, 13, 22, 0.7)';
          ctx.fillRect(bx, by, bw, bh);
          ctx.fillStyle = zc;
          ctx.fillRect(bx, by, bw * clamp(1 - (z.progress || 0), 0, 1), bh);
          ctx.restore();
          cy += 22 * s;
        }
      }

      if (cy + 40 * s < y + h) {
        const strips = game.session.strips || [];
        const avg = strips.length
          ? strips.reduce((a, s) => a + s.heat, 0) / strips.length
          : 0;
        const temp = HeatCalc.heatToTemp(avg);
        this._label(ctx, 'AMBIENT', x + 14 * s, cy, { size: 9 * s, weight: 700, color: p.textDim });
        this._label(ctx, `${temp}°`, x + w - 14 * s, cy, {
          size: 14 * s, weight: 800, color: p.frost, align: 'right',
        });
      }
    },
  };

  /* ------------------------------------------------------------------------
     8. LEVELS
     ------------------------------------------------------------------------ */

  class Level {
    constructor(gameRef) { this.game = gameRef; }
    init() {} update() {} render() {} destroy() {}
    getLaneForStrip(strip) {
      if (!this.laneGroups) return null;
      return this.laneGroups.find(l => l.strips.includes(strip)) || null;
    }
    getLatchForLane(laneId) {
      if (!this.latches) return null;
      return this.latches.find(l => l.laneId === laneId) || null;
    }
  }

  class FrozenInitiation extends Level {
    static meta = { id: 1, label: 'Frozen Initiation' };
    init() {
      const s = game.session;
      s.levelIndex = 0;
      const stripA = new BimetalStrip({ x: 300, y: 290, length: 260, thickness: 18, id: 0, initialHeat: HeatCalc.tempToHeat(20), targetHeat: HeatCalc.tempToHeat(60) });
      stripA.setBend(HeatCalc.tempToHeat(20) * CONFIG.strip.bendMax);
      stripA.targetHeat = HeatCalc.tempToHeat(60);
      const stripB = new BimetalStrip({ x: 300, y: 400, length: 220, thickness: 16, id: 1, initialHeat: HeatCalc.tempToHeat(40), targetHeat: HeatCalc.tempToHeat(60) });
      stripB.setBend(HeatCalc.tempToHeat(40) * CONFIG.strip.bendMax);
      this.strips = [stripA, stripB];
      this.laneGroups = null;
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
      s.reactorClock = 0; s.reactorZones = [];
      s.reactorInstability = { phase: 0, glitchTimer: 0, glitchActive: false, rings: [], flutterPhase: 0 };
      s.criticalBeepAccum = 0;
      this.latches = [{ id: 0, strip: stripA, activated: false, position: { x: stripA.x + stripA.length + 40, y: stripA.y - 20 }, targetTemp: 60, laneId: 0 }];
      s.latches = this.latches;
      HazardSystem.reset();
      ReactorHazardSystem.reset();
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
      ctx.fillStyle = c.tutorialAccent; ctx.fillRect(panelX, panelY, 4, panelH);
      ctx.font = `700 12px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = c.tutorialAccent; ctx.fillText('TUTORIAL', panelX + 14, panelY + 10);
      const steps = [
        'Click a strip to select it.',
        'Hold A / D to bend it.',
        'Match the yellow target.',
        'Press E / Space to latch.',
      ];
      ctx.font = `500 11px ${CONFIG.font}`;
      for (let i = 0; i < steps.length; i++) {
        const done = s.tutorialStep > i;
        const active = s.tutorialStep === i;
        ctx.fillStyle = done ? c.matchGreen : active ? c.targetMarker : 'rgba(230,245,251,0.45)';
        ctx.fillText(`${done ? '✓' : active ? '▶' : '·'}  ${steps[i]}`, panelX + 14, panelY + 34 + i * 26);
      }
    }
    _renderSelectedInfo(ctx, strip) {
      const c = CONFIG.colors;
      const x = 900, y = 620, w = 340, h = 80;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 20, 34, 0.9)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = c.tutorialBorder; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      ctx.font = `700 11px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = c.ice; ctx.fillText('SELECTED STRIP', x + 12, y + 10);
      ctx.font = `600 14px ${CONFIG.font}`; ctx.fillStyle = c.frost;
      ctx.fillText(`Now ${HeatCalc.heatToTemp(strip.heat)}° → Target ${HeatCalc.heatToTemp(strip.targetHeat)}°`, x + 12, y + 30);
      ctx.font = `500 11px ${CONFIG.font}`; ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.targetMarker;
      ctx.fillText(strip.isExactMatch() ? 'EXACT MATCH — press E to latch' : `Δ ${Math.abs(HeatCalc.heatToTemp(strip.heat) - HeatCalc.heatToTemp(strip.targetHeat))}°`, x + 12, y + 54);
      ctx.restore();
    }
    _renderMatchFeedback(ctx) {
      const s = game.session, fb = s.matchFeedback, c = CONFIG.colors;
      const alpha = clamp(fb.timer / 0.8, 0, 1);
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.font = `800 22px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = fb.type === 'success' ? c.matchGreen : c.mismatchRed;
      ctx.shadowColor = fb.type === 'success' ? c.matchGreenGlow : c.mismatchRedGlow; ctx.shadowBlur = 18;
      ctx.fillText(fb.type === 'success' ? 'EXACT MATCH!' : 'MISMATCH', CONFIG.world.width / 2, 140);
      ctx.restore();
    }
  }

  const _FrozenInitUpdate = FrozenInitiation.prototype.update;
  const _FrozenInitRender = FrozenInitiation.prototype.render;

  class DualValveChamber extends Level {
    static meta = { id: 2, label: 'Dual Valve Chamber' };
    init() {
      const s = game.session;
      s.levelIndex = 1;
      const cfg = CONFIG.level2;
      this.strips = [];
      const targets = cfg.targetTemps;
      for (let i = 0; i < cfg.stripCount; i++) {
        const lane = Math.floor(i / 2);
        const local = i % 2;
        const strip = new BimetalStrip({
          x: 200, y: 250 + i * 60,
          length: 260, thickness: 16, id: i,
          initialHeat: HeatCalc.tempToHeat(20), targetHeat: HeatCalc.tempToHeat(targets[lane]),
        });
        strip.setBend(HeatCalc.tempToHeat(20) * CONFIG.strip.bendMax);
        strip.laneId = lane; strip.localIndex = local; strip.sectionId = lane;
        this.strips.push(strip);
      }
      this.latches = [];
      for (let lane = 0; lane < cfg.latchCount; lane++) {
        this.latches.push({
          id: lane, laneId: lane, strip: this.strips[lane * 2],
          activated: false,
          position: { x: 600, y: 250 + (lane * 2) * 60 },
          targetTemp: targets[lane],
        });
      }
      s.strips = this.strips; s.latches = this.latches;
      s.selectedStrip = -1; s.movesRemaining = cfg.moves; s.movesMax = cfg.moves;
      s.timeRemaining = 0; s.timeMax = 0;
      s.fractureCount = 0; s.fractureBlocked = {};
      s.lanePressureTargets = []; s.lanePressureDisplay = [];
      s.pressureAvg = 100; s.pressureDisplay = 100;
      s.pressureStabilizeFx = []; s.circuitFeedback = [];
      s.victoryAnim = null; s.completionAnim = null;
      s.doorOpenProgress = 0; s.latchAnim = null;
      s.levelComplete = false; s.gameOverReason = null;
      s.tutorialComplete = true; s.tutorialDismissed = true;
      s.corePulse = 0; s.coreSpin = 0;
      s.reactorClock = 0; s.reactorZones = [];
      HazardSystem.reset(); ReactorHazardSystem.reset();
      this.laneGroups = null;
    }
    update(dt) { _FrozenInitUpdate.call(this, dt); }
    render(ctx) { _FrozenInitRender.call(this, ctx); }
  }

  class FrostbiteCorridor extends Level {
    static meta = { id: 3, label: 'Frostbite Corridor' };
    init() {
      const s = game.session;
      s.levelIndex = 2;
      const cfg = CONFIG.level3;
      const sections = cfg.corridor.sections;
      this.sections = sections;
      this.strips = [];
      for (let si = 0; si < sections.length; si++) {
        const sec = sections[si];
        const target = sec.targetTemp;
        for (let li = 0; li < 2; li++) {
          const id = si * 2 + li;
          const strip = new BimetalStrip({
            x: sec.x + 20, y: sec.y + 40 + li * 60,
            length: sec.w - 60, thickness: 16, id,
            initialHeat: HeatCalc.tempToHeat(20), targetHeat: HeatCalc.tempToHeat(target),
          });
          strip.setBend(HeatCalc.tempToHeat(20) * CONFIG.strip.bendMax);
          strip.sectionId = si; strip.laneId = si; strip.localIndex = li;
          this.strips.push(strip);
        }
      }
      this.latches = sections.map((sec, si) => ({
        id: si, laneId: si, strip: this.strips[si * 2],
        activated: false,
        position: { x: sec.x + sec.w - 30, y: sec.y + 50 },
        targetTemp: sec.targetTemp,
      }));
      s.strips = this.strips; s.latches = this.latches;
      s.selectedStrip = -1;
      s.movesRemaining = cfg.moves; s.movesMax = cfg.moves;
      s.timeRemaining = cfg.timeLimit; s.timeMax = cfg.timeLimit;
      s.fractureCount = 0; s.fractureBlocked = {};
      s.pressureAvg = 100; s.pressureDisplay = 100;
      s.lanePressureTargets = []; s.lanePressureDisplay = [];
      s.pressureStabilizeFx = []; s.circuitFeedback = [];
      s.victoryAnim = null; s.completionAnim = null;
      s.doorOpenProgress = 0; s.latchAnim = null;
      s.levelComplete = false; s.gameOverReason = null;
      s.tutorialComplete = true; s.tutorialDismissed = true;
      this.laneGroups = null;
      HazardSystem.init(null);
      HazardSystem.cycle = CONFIG.hazards.cycle;
      HazardSystem.syncToSections(sections);
      ReactorHazardSystem.reset();
    }
    update(dt) {
      const s = game.session;
      _FrozenInitUpdate.call(this, dt);
      if (s.timeRemaining > 0) {
        s.timeRemaining = Math.max(0, s.timeRemaining - dt);
        if (s.timeRemaining <= 0 && !s.levelComplete) {
          s.gameOverReason = 'time_up'; setState(GameState.GAME_OVER);
        }
      }
      HazardSystem.update(dt, game.clock, this.sections, this.strips, s);
      HazardSystem.updateParticles(dt, s);
    }
    render(ctx) {
      for (const sec of this.sections) {
        ctx.save();
        ctx.fillStyle = 'rgba(8, 20, 34, 0.55)'; ctx.fillRect(sec.x, sec.y, sec.w, sec.h);
        ctx.strokeStyle = CONFIG.colors.sectionA; ctx.lineWidth = 2; ctx.strokeRect(sec.x, sec.y, sec.w, sec.h);
        ctx.font = `700 12px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = CONFIG.colors.ice; ctx.fillText(sec.label, sec.x + 10, sec.y + 10);
        ctx.restore();
      }
      HazardSystem.renderZones(ctx, game.clock);
      HazardSystem.renderParticles(ctx, game.session);
      _FrozenInitRender.call(this, ctx);
    }
  }

  class ThermalPressureVault extends Level {
    static meta = { id: 4, label: 'Thermal Pressure Vault' };
    init() {
      const s = game.session;
      s.levelIndex = 3;
      const cfg = CONFIG.level4Advanced;
      const lanesCfg = CONFIG.level4.corridor.lanes;
      const laneTargets = cfg.laneTargetTemps;
      const laneColors = cfg.laneColors;
      const laneLabels = cfg.laneLabels;

      this.laneGroups = [];
      this.strips = [];
      this.latches = [];

      lanesCfg.forEach((lane, li) => {
        const group = {
          id: lane.id, label: laneLabels[li], color: laneColors[li],
          targetTemp: laneTargets[li],
          x: lane.x, y: lane.y, w: lane.w, h: lane.h,
          strips: [],
        };
        const temps = cfg.initialTemps[li];
        for (let k = 0; k < 2; k++) {
          const id = li * 2 + k;
          const strip = new BimetalStrip({
            x: lane.x + 30, y: lane.y + 40 + k * 34,
            length: lane.w - 120, thickness: 12, id,
            initialHeat: HeatCalc.tempToHeat(temps[k]),
            targetHeat: HeatCalc.tempToHeat(laneTargets[li]),
          });
          strip.setBend(HeatCalc.tempToHeat(temps[k]) * CONFIG.strip.bendMax);
          strip.laneId = li; strip.localIndex = k; strip.sectionId = li;
          strip.targetHeat = HeatCalc.tempToHeat(laneTargets[li]);
          group.strips.push(strip);
          this.strips.push(strip);
        }
        this.laneGroups.push(group);
        this.latches.push({
          id: li, laneId: li, strip: group.strips[0],
          activated: false,
          position: { x: lane.x + lane.w - 24, y: lane.y + lane.h / 2 },
          targetTemp: laneTargets[li],
        });
      });

      s.strips = this.strips; s.latches = this.latches;
      s.selectedStrip = -1;
      s.movesRemaining = cfg.moves; s.movesMax = cfg.moves;
      s.timeRemaining = cfg.timeLimit; s.timeMax = cfg.timeLimit;
      s.fractureCount = 0; s.fractureBlocked = {};
      s.pressureAvg = CONFIG.pressure.start; s.pressureDisplay = CONFIG.pressure.start;
      s.lanePressureTargets = []; s.lanePressureDisplay = [];
      s.pressureStabilizeFx = []; s.circuitFeedback = [];
      s.victoryAnim = null; s.completionAnim = null;
      s.doorOpenProgress = 0; s.latchAnim = null;
      s.levelComplete = false; s.gameOverReason = null;
      s.tutorialComplete = true; s.tutorialDismissed = true;
      s.reactorClock = 0; s.reactorZones = [];
      HazardSystem.reset();
      ReactorHazardSystem.reset();
    }
    update(dt) {
      const s = game.session;
      _FrozenInitUpdate.call(this, dt);
      if (s.timeRemaining > 0) {
        s.timeRemaining = Math.max(0, s.timeRemaining - dt);
        if (s.timeRemaining <= 0 && !s.levelComplete) {
          s.gameOverReason = 'time_up'; setState(GameState.GAME_OVER);
        }
      }
      PressureSystem.update(dt, this);
      for (const strip of this.strips) {
        strip.resistance = PressureSystem.resistanceFor(strip, this);
      }
    }
    render(ctx) {
      for (const lane of this.laneGroups) {
        const isActive = game.session.activeLaneId === lane.id;
        LaneVisuals.renderLaneFrame(ctx, lane, isActive, false, game.clock, CONFIG.level4Advanced.laneHeaderHeight);
      }
      for (const latch of this.latches) LaneVisuals.renderLatchPointer(ctx, this.laneGroups[latch.laneId], latch, game.session.selectedStrip >= 0);
      _FrozenInitRender.call(this, ctx);
      PressureSystem.renderStabilizeFx(ctx);
    }
  }

  class CryogenicCore extends Level {
    static meta = { id: 5, label: 'Cryogenic Core' };
    init() {
      const s = game.session;
      s.levelIndex = 4;
      const cfg = CONFIG.level5;
      const lanesCfg = cfg.corridor.lanes;

      this.laneGroups = [];
      this.strips = [];
      this.latches = [];

      lanesCfg.forEach((lane, li) => {
        const group = {
          id: lane.id, label: cfg.laneLabels[li], color: cfg.laneColors[li],
          targetTemp: lane.targetTemp,
          x: lane.x, y: lane.y, w: lane.w, h: lane.h,
          strips: [],
        };
        const temps = cfg.initialTemps[li];
        for (let k = 0; k < 2; k++) {
          const id = li * 2 + k;
          const strip = new BimetalStrip({
            x: lane.x + 30, y: lane.y + 34 + k * 26,
            length: lane.w - 120, thickness: 10, id,
            initialHeat: HeatCalc.tempToHeat(temps[k]),
            targetHeat: HeatCalc.tempToHeat(lane.targetTemp),
          });
          strip.setBend(HeatCalc.tempToHeat(temps[k]) * CONFIG.strip.bendMax);
          strip.laneId = li; strip.localIndex = k; strip.sectionId = li;
          strip.targetHeat = HeatCalc.tempToHeat(lane.targetTemp);
          strip.resistance = 1;
          group.strips.push(strip);
          this.strips.push(strip);
        }
        this.laneGroups.push(group);
        this.latches.push({
          id: li, laneId: li, strip: group.strips[0],
          activated: false,
          position: { x: lane.x + lane.w - 24, y: lane.y + lane.h / 2 },
          targetTemp: lane.targetTemp,
        });
      });

      s.strips = this.strips; s.latches = this.latches;
      s.selectedStrip = -1;
      s.movesRemaining = cfg.moves; s.movesMax = cfg.moves;
      s.timeRemaining = cfg.timeLimit; s.timeMax = cfg.timeLimit;
      s.fractureCount = 0; s.fractureBlocked = {};
      s.pressureAvg = CONFIG.pressure.start; s.pressureDisplay = CONFIG.pressure.start;
      s.lanePressureTargets = []; s.lanePressureDisplay = [];
      s.pressureStabilizeFx = []; s.circuitFeedback = [];
      s.victoryAnim = null; s.completionAnim = null;
      s.doorOpenProgress = 0; s.latchAnim = null;
      s.levelComplete = false; s.gameOverReason = null;
      s.tutorialComplete = true; s.tutorialDismissed = true;
      s.reactorClock = 0;
      s.reactorInstability = { phase: 0, glitchTimer: 0, glitchActive: false, rings: [], flutterPhase: 0 };
      s.criticalBeepAccum = 0;
      HazardSystem.reset();
      ReactorHazardSystem.reset();
      ReactorHazardSystem.init(this);
    }
    update(dt) {
      const s = game.session;
      _FrozenInitUpdate.call(this, dt);
      if (s.timeRemaining > 0) {
        s.timeRemaining = Math.max(0, s.timeRemaining - dt);
        if (s.timeRemaining <= 0 && !s.levelComplete) {
          s.gameOverReason = 'time_up'; setState(GameState.GAME_OVER);
        }
      }
      PressureSystem.update(dt, this);
      for (const strip of this.strips) {
        strip.resistance = PressureSystem.resistanceFor(strip, this);
      }
      ReactorHazardSystem.update(dt, s.reactorClock, this, this.strips, s);
      s.reactorClock += dt;
      ReactorHazardSystem.updateInstability(dt, s);
      const flutter = ReactorHazardSystem.pressureFlutter(s);
      s.pressureAvg = clamp(
        s.pressureAvg + flutter * dt,
        CONFIG.pressure.hardMin,
        CONFIG.pressure.max
      );
      s.pressureDisplay = lerp(s.pressureDisplay, s.pressureAvg, 0.2);
      s.pressureState = PressureSystem.classify(s.pressureAvg);
      ReactorHazardSystem.updateCriticalTimer(dt, s);
    }
    render(ctx) {
      this._renderCore(ctx);
      for (const lane of this.laneGroups) {
        const isActive = game.session.activeLaneId === lane.id;
        LaneVisuals.renderLaneFrame(ctx, lane, isActive, false, game.clock, CONFIG.level5.laneHeaderHeight);
      }
      ReactorHazardSystem.renderZones(ctx, game.session.reactorClock);
      ReactorHazardSystem.renderParticles(ctx, game.session);
      ReactorHazardSystem.renderInstability(ctx, game.session);
      for (const latch of this.latches) LaneVisuals.renderLatchPointer(ctx, this.laneGroups[latch.laneId], latch, game.session.selectedStrip >= 0);
      _FrozenInitRender.call(this, ctx);
      PressureSystem.renderStabilizeFx(ctx);
      ReactorHazardSystem.renderCriticalTimer(ctx, game.session);
    }
    _renderCore(ctx) {
      const core = CONFIG.level5.core;
      const spin = game.clock * core.spinSpeed;
      ctx.save();
      ctx.translate(core.cx, core.cy);
      ctx.rotate(spin);
      ctx.strokeStyle = CONFIG.colors.coreRing; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, core.outerR, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(99, 215, 255, 0.25)'; ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * core.innerR, Math.sin(a) * core.innerR);
        ctx.lineTo(Math.cos(a) * core.outerR, Math.sin(a) * core.outerR); ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------------
     9. LEVEL REGISTRY / MANAGER
     ------------------------------------------------------------------------ */

  const LevelRegistry = [
    FrozenInitiation,
    DualValveChamber,
    FrostbiteCorridor,
    ThermalPressureVault,
    CryogenicCore,
  ];

  const LevelManager = {
    current: null,
    load(index) {
      if (index < 0 || index >= LevelRegistry.length) return null;
      const Cls = LevelRegistry[index];
      this.current = new Cls(game);
      this.current.init();
      game.currentLevel = this.current;
      game.session.levelIndex = index;
      return this.current;
    },
  };

  /* ------------------------------------------------------------------------
     10. GAME FLOW
     ------------------------------------------------------------------------ */

  function setState(newState) {
    game.state = newState;
    if (newState === GameState.PLAYING) Input.clearHeld();
  }

  function tryActivateLatch() {
    const s = game.session;
    const level = game.currentLevel;
    if (!level || !level.latches) return;
    for (const latch of level.latches) {
      if (latch.activated) continue;
      const lane = level.laneGroups ? level.laneGroups[latch.laneId] : null;
      const strips = lane ? lane.strips : [latch.strip];
      const allMatch = strips.every(st => st.isExactMatch());
      if (allMatch) {
        latch.activated = true;
        for (const st of strips) st.latched = true;
        s.matchCount++;
        if (CONFIG.moves.refundOnExact > 0) {
          s.movesRemaining = Math.min(s.movesMax, s.movesRemaining + CONFIG.moves.refundOnExact);
          s.moveRefundFlash = 1;
          s.refundPopup = {
            x: latch.position.x, y: latch.position.y - 30,
            timer: 1.0,
          };
        }
        s.latchAnim = {
          from: { x: strips[0].x + strips[0].length / 2, y: strips[0].y },
          to: latch.position,
          timer: CONFIG.latchAnim.travelTime,
        };
        const allDone = level.latches.every(l => l.activated);
        if (allDone) {
          s.levelComplete = true;
          setState(GameState.LEVEL_COMPLETE);
        }
        return;
      }
    }
  }

  function startGame() {
    game.session = createSession();
    LevelManager.load(0);
    setState(GameState.PLAYING);
  }

  function restartGame() {
    const idx = game.session.levelIndex;
    game.session = createSession();
    LevelManager.load(idx);
    setState(GameState.PLAYING);
  }

  function togglePause() {
    if (game.state === GameState.PLAYING) setState(GameState.PAUSED);
    else if (game.state === GameState.PAUSED) setState(GameState.PLAYING);
  }

  function pauseGame() {
    if (game.state === GameState.PLAYING) setState(GameState.PAUSED);
  }

  function nextLevel() {
    const next = game.session.levelIndex + 1;
    if (next >= LevelRegistry.length) {
      goToMenu();
      return;
    }
    game.session = createSession();
    LevelManager.load(next);
    setState(GameState.PLAYING);
  }

  function goToMenu() {
    game.session = createSession();
    LevelManager.current = null;
    game.currentLevel = null;
    setState(GameState.TITLE);
  }

  /* ------------------------------------------------------------------------
     11. SCENES
     ------------------------------------------------------------------------ */

  function renderTitleScene(ctx) {
    Renderer.beginScreen();
    const w = Renderer.cssWidth, h = Renderer.cssHeight;
    const p = HUD.palette;
    ctx.fillStyle = 'rgba(5, 13, 22, 0.88)'; ctx.fillRect(0, 0, w, h);

    ctx.font = `800 64px ${CONFIG.font}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = p.ice;
    ctx.shadowColor = p.ice; ctx.shadowBlur = 30;
    ctx.fillText('FROST VALVE', w / 2, h / 2 - 110);
    ctx.shadowBlur = 0;

    ctx.font = `600 22px ${CONFIG.font}`;
    ctx.fillStyle = p.frost;
    ctx.fillText('Bimetallic Simulation', w / 2, h / 2 - 50);

    ctx.font = `500 16px ${CONFIG.font}`;
    ctx.fillStyle = p.copper;
    ctx.fillText('Phase 18 — Complete HUD & UI', w / 2, h / 2 - 18);

    ctx.font = `700 12px ${CONFIG.font}`;
    ctx.fillStyle = p.textDim;
    ctx.fillText('5 LEVELS · 5 LANES · REACTOR HAZARDS', w / 2, h / 2 + 20);

    const pulse = 0.5 + 0.5 * Math.sin(game.clock * 3);
    ctx.font = `700 18px ${CONFIG.font}`;
    ctx.fillStyle = `rgba(155, 231, 255, ${0.6 + pulse * 0.4})`;
    ctx.shadowColor = p.ice; ctx.shadowBlur = 16;
    ctx.fillText('PRESS ENTER TO START', w / 2, h / 2 + 80);
    ctx.shadowBlur = 0;

    ctx.font = `500 12px ${CONFIG.font}`;
    ctx.fillStyle = p.textFaint;
    ctx.fillText('A / D to bend · E / Space to latch · Esc to pause · R to restart', w / 2, h / 2 + 120);
  }

  function renderPausedScene(ctx) {
    Renderer.beginScreen();
    const w = Renderer.cssWidth, h = Renderer.cssHeight;
    const p = HUD.palette;
    ctx.fillStyle = 'rgba(5, 13, 22, 0.78)'; ctx.fillRect(0, 0, w, h);

    ctx.font = `800 44px ${CONFIG.font}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = p.ice;
    ctx.shadowColor = p.ice; ctx.shadowBlur = 20;
    ctx.fillText('PAUSED', w / 2, h / 2 - 40);
    ctx.shadowBlur = 0;

    ctx.font = `600 16px ${CONFIG.font}`;
    ctx.fillStyle = p.frost;
    ctx.fillText('Press ESC or P to resume', w / 2, h / 2 + 10);

    ctx.font = `500 13px ${CONFIG.font}`;
    ctx.fillStyle = p.textDim;
    ctx.fillText('Or use the buttons in the top-right corner', w / 2, h / 2 + 40);
  }

  function renderGameOverScene(ctx) {
    Renderer.beginScreen();
    const w = Renderer.cssWidth, h = Renderer.cssHeight;
    const p = HUD.palette;
    ctx.fillStyle = 'rgba(5, 13, 22, 0.88)'; ctx.fillRect(0, 0, w, h);

    ctx.font = `800 44px ${CONFIG.font}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = p.red;
    ctx.shadowColor = p.redGlow; ctx.shadowBlur = 20;
    ctx.fillText('GAME OVER', w / 2, h / 2 - 60);
    ctx.shadowBlur = 0;

    const reason = game.session.gameOverReason || '';
    const msg = reason === 'out_of_moves' ? 'Out of moves'
      : reason === 'fracture_limit' ? 'Too many fractures'
      : reason === 'time_up' ? 'Time ran out'
      : reason === 'fracture' ? 'Fractured'
      : 'The reactor won this round';
    ctx.font = `600 20px ${CONFIG.font}`;
    ctx.fillStyle = p.frost;
    ctx.fillText(msg, w / 2, h / 2 - 10);

    ctx.font = `500 14px ${CONFIG.font}`;
    ctx.fillStyle = p.textDim;
    ctx.fillText(`Level ${game.session.levelIndex + 1} · Score ${game.session.score}`, w / 2, h / 2 + 24);

    const pulse = 0.5 + 0.5 * Math.sin(game.clock * 3);
    ctx.font = `700 16px ${CONFIG.font}`;
    ctx.fillStyle = `rgba(155, 231, 255, ${0.6 + pulse * 0.4})`;
    ctx.fillText('Press ENTER or R to restart', w / 2, h / 2 + 70);

    ctx.font = `500 12px ${CONFIG.font}`;
    ctx.fillStyle = p.textFaint;
    ctx.fillText('Use RESTART or MENU in the top-right corner', w / 2, h / 2 + 100);
  }

  function renderLevelCompleteScene(ctx) {
    Renderer.beginScreen();
    const w = Renderer.cssWidth, h = Renderer.cssHeight;
    const p = HUD.palette;
    ctx.fillStyle = 'rgba(5, 13, 22, 0.88)'; ctx.fillRect(0, 0, w, h);

    ctx.font = `800 48px ${CONFIG.font}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = p.green;
    ctx.shadowColor = p.greenGlow; ctx.shadowBlur = 24;
    ctx.fillText('LEVEL COMPLETE', w / 2, h / 2 - 70);
    ctx.shadowBlur = 0;

    ctx.font = `600 22px ${CONFIG.font}`;
    ctx.fillStyle = p.frost;
    ctx.fillText(`Level ${game.session.levelIndex + 1} cleared`, w / 2, h / 2 - 20);

    ctx.font = `500 16px ${CONFIG.font}`;
    ctx.fillStyle = p.textDim;
    ctx.fillText(`Score: ${game.session.score} · Latches: ${game.session.latches.filter(l => l.activated).length}`, w / 2, h / 2 + 14);

    const isLast = game.session.levelIndex >= LevelRegistry.length - 1;
    const pulse = 0.5 + 0.5 * Math.sin(game.clock * 3);
    ctx.font = `700 18px ${CONFIG.font}`;
    ctx.fillStyle = `rgba(155, 231, 255, ${0.6 + pulse * 0.4})`;
    ctx.fillText(isLast ? 'Press ENTER to return to menu' : 'Press ENTER for next level', w / 2, h / 2 + 70);
  }

  /* ------------------------------------------------------------------------
     12. MAIN LOOP & BOOT
     ------------------------------------------------------------------------ */

  let lastTime = 0;
  let accumulator = 0;

  function tick(dt) {
    game.clock += dt;
    if (game.state === GameState.PLAYING && game.currentLevel) {
      game.currentLevel.update(dt);
    }
    Environment.update(dt);
    Input.endStep();
  }

  function render() {
    const ctx = Renderer.ctx;
    if (!ctx) return;

    Renderer.beginWorld();
    Environment.render(ctx, game.session.temperature);

    if (game.currentLevel && (
      game.state === GameState.PLAYING ||
      game.state === GameState.PAUSED ||
      game.state === GameState.LEVEL_COMPLETE ||
      game.state === GameState.GAME_OVER
    )) {
      const shake = HazardSystem.renderShakeOffset(game.session);
      ctx.save();
      ctx.translate(shake.x, shake.y);
      game.currentLevel.render(ctx);
      ctx.restore();
    }

    HUD.render(ctx);

    if (game.state === GameState.TITLE) renderTitleScene(ctx);
    else if (game.state === GameState.PAUSED) renderPausedScene(ctx);
    else if (game.state === GameState.GAME_OVER) renderGameOverScene(ctx);
    else if (game.state === GameState.LEVEL_COMPLETE) renderLevelCompleteScene(ctx);
  }

  function frame(now) {
    if (!lastTime) lastTime = now;
    let delta = (now - lastTime) / 1000;
    lastTime = now;
    if (delta > CONFIG.maxFrame) delta = CONFIG.maxFrame;
    accumulator += delta;
    let steps = 0;
    while (accumulator >= CONFIG.step && steps < 5) {
      tick(CONFIG.step);
      accumulator -= CONFIG.step;
      steps++;
    }
    render();
    requestAnimationFrame(frame);
  }

  function bindHUDInput() {
    window.addEventListener('pointerdown', (e) => {
      if (game.state === GameState.TITLE || game.state === GameState.BOOT) return;
      const wx = (e.clientX - Renderer.offsetX) / Renderer.scale;
      const wy = (e.clientY - Renderer.offsetY) / Renderer.scale;
      const id = HUD.hitTestButton(wx, wy);
      if (id) {
        e.preventDefault();
        e.stopPropagation();
        HUD.onPointerDown(wx, wy);
      }
    }, true);

    window.addEventListener('pointermove', (e) => {
      const wx = (e.clientX - Renderer.offsetX) / Renderer.scale;
      const wy = (e.clientY - Renderer.offsetY) / Renderer.scale;
      HUD.onPointerMove(wx, wy);
      if (dom.canvas) dom.canvas.style.cursor = HUD.hoverId ? 'pointer' : 'default';
    });
  }

  function boot() {
    dom.canvas = document.getElementById('game');
    if (!dom.canvas) {
      dom.canvas = document.createElement('canvas');
      dom.canvas.id = 'game';
      dom.canvas.style.position = 'fixed';
      dom.canvas.style.inset = '0';
      dom.canvas.style.width = '100%';
      dom.canvas.style.height = '100%';
      dom.canvas.style.background = '#050d16';
      document.body.style.margin = '0';
      document.body.style.overflow = 'hidden';
      document.body.appendChild(dom.canvas);
    }
    Renderer.init(dom.canvas);
    bindInput();
    bindHUDInput();
    Environment.seed();
    HUD.computeLayout();
    setState(GameState.TITLE);
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  /* ------------------------------------------------------------------------
     13. SELF-TESTS
     ------------------------------------------------------------------------ */

  function runSelfTests() {
    const results = [];
    const assert = (name, cond) => results.push({ name, pass: !!cond });

    assert('five levels registered', LevelRegistry.length === 5);
    assert('level 5 has five lanes', CONFIG.level5.corridor.lanes.length === 5);
    assert('level 5 has five cycles', ReactorHazardSystem.laneCycles.length === 5);
    const periods = ReactorHazardSystem.laneCycles.map(c => c.period);
    assert('cycles are distinct', new Set(periods).size === periods.length);
    assert('all cycles have warning', ReactorHazardSystem.laneCycles.every(c => c.warning > 0));
    assert('fairness bounds', ReactorHazardSystem.fairness.maxSimultaneousDanger <= 2);
    assert('refund on exact intact', CONFIG.moves.refundOnExact === 1);
    assert('move budget generous', CONFIG.level5.moves >= 28);
    assert('pressure thresholds ordered',
      CONFIG.pressure.criticalThreshold < CONFIG.pressure.dangerThreshold &&
      CONFIG.pressure.dangerThreshold < CONFIG.pressure.warningThreshold);
    assert('timer critical below warn',
      CONFIG.level5.timer.criticalRatio < CONFIG.level5.timer.warnRatio);
    const lane0 = CONFIG.level5.corridor.lanes[0];
    assert('zone fits lane', CONFIG.level5.zoneWidth <= lane0.w && CONFIG.level5.zoneHeight <= lane0.h);

    assert('HUD has layout', !!HUD.computeLayout());
    assert('HUD buttons defined', HUD._layout && HUD._layout.buttons.length === 3);
    assert('HUD pips defined', HUD._layout && HUD._layout.pips);
    assert('HUD palette complete', !!(HUD.palette && HUD.palette.bg && HUD.palette.ice && HUD.palette.green));

    if (game.debug) {
      for (const r of results) console.log(`[SelfTest] ${r.pass ? 'PASS' : 'FAIL'} — ${r.name}`);
    }
    return results;
  }

  window.__frostValve = {
    CONFIG, GameState, game, Input, Renderer, Environment, HUD,
    HazardSystem, PressureSystem, ReactorHazardSystem,
    LevelRegistry, LevelManager,
    startGame, restartGame, nextLevel, togglePause, goToMenu,
    runSelfTests,
  };

})();
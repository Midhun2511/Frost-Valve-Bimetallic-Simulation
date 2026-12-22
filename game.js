/* ==========================================================================
   Frost Valve: Bimetallic Simulation
   Phase 16 + 17 + 18 + 19: Cryogenic Core + Reactor Hazards + HUD + Sound/FX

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
    19. PHASE 19 — Sound, Animation & Visual Effects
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
    startBendLeft() { this.bendingLeft = true; this.bendingRight = false; this._lastBendTime = game.clock; /* P19 */ Phase19.onBendStart(); }
    startBendRight() { this.bendingRight = true; this.bendingLeft = false; this._lastBendTime = game.clock; /* P19 */ Phase19.onBendStart(); }
    stopBending() { this.bendingLeft = false; this.bendingRight = false; /* P19 */ Phase19.onBendStop(); }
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
      /* P19: bend audio tick */
      if ((this.bendingLeft || this.bendingRight) && Math.abs(this.bendVelocity) > 0.05) {
        Phase19.onBendTick(this.heat, Math.abs(this.bendVelocity));
      }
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
          if (info.state === 'warning') { this._beep(CONFIG.hazards.warningBeepHz); /* P19 */ Phase19.onFractureWarning(0.4); }
          if (info.state === 'danger') { this._beep(CONFIG.hazards.dangerBeepHz); /* P19 */ Phase19.onFractureWarning(0.9); }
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
      /* P19 */ Phase19.onFracture(zone.x + zone.w / 2, zone.y + zone.h / 2, 1);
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
          /* P19 */ Phase19.onFractureWarning(0.4);
        }
        if (state === 'danger' && !zone.dangerBeeped) {
          zone.dangerBeeped = true;
          this._beep(this.audio.dangerHz);
          /* P19 */ Phase19.onFractureWarning(0.9);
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
      /* P19 */ Phase19.onFracture(zone.x + zone.w / 2, zone.y + zone.h / 2, 1);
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

    /* Reconstructed tail — renderZones */
    renderZones(ctx, clock) {
      const colors = this.colors;
      for (const zone of this.zones) {
        const st = zone.state;
        const laneColor = colors.lane[zone.laneId % colors.lane.length];
        const pulse = 0.5 + 0.5 * Math.sin(clock * (st === 'danger' ? 6.5 : st === 'warning' ? 3.5 : 2.2) + zone.id * 1.4);
        let stroke, glow, label, fillA;
        if (st === 'safe') { fillA = 0.05; stroke = colors.safe; glow = colors.safeGlow; label = 'SAFE'; }
        else if (st === 'warning') { fillA = 0.14 + pulse * 0.12; stroke = colors.warning; glow = colors.warningGlow; label = '⚠ WARNING'; }
        else if (st === 'danger') { fillA = 0.30 + pulse * 0.18; stroke = colors.danger; glow = colors.dangerGlow; label = '☠ DANGER'; }
        else { fillA = 0.03; stroke = '#5a6a78'; glow = 'rgba(90,106,120,0.25)'; label = 'COOLDOWN'; }
        ctx.save();
        ctx.shadowColor = glow; ctx.shadowBlur = st === 'danger' ? 28 : st === 'warning' ? 16 : 8;
        ctx.fillStyle = stroke; ctx.globalAlpha = fillA; ctx.fillRect(zone.x, zone.y, zone.w, zone.h);
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
        ctx.strokeStyle = stroke; ctx.lineWidth = st === 'danger' ? 3 : st === 'warning' ? 2.5 : 1.5;
        if (st === 'warning') ctx.setLineDash([8, 6]);
        ctx.strokeRect(zone.x, zone.y, zone.w, zone.h); ctx.setLineDash([]);
        if (st === 'warning' || st === 'danger') {
          for (let k = 0; k < 3; k++) {
            const frac = ((clock * 1.4 + k / 3) % 1);
            const r = (zone.w / 2) * (0.4 + frac * 0.9);
            ctx.globalAlpha = (1 - frac) * (st === 'danger' ? 0.75 : 0.45);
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
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 8, py + 6); ctx.lineTo(px + 14, py - 2); ctx.lineTo(px + 22, py + 8); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        // progress bar
        const barW = zone.w - 10, barX = zone.x + 5, barY = zone.y + zone.h + 4;
        ctx.fillStyle = 'rgba(5,13,22,0.7)'; ctx.fillRect(barX, barY, barW, 4);
        ctx.fillStyle = stroke; ctx.fillRect(barX, barY, barW * clamp(zone.progress || 0, 0, 1), 4);
        // label
        ctx.font = `700 11px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillStyle = stroke; ctx.fillText(label, zone.x + zone.w / 2, zone.y - 16);
        // lane color accent
        ctx.fillStyle = laneColor; ctx.globalAlpha = 0.55;
        ctx.fillRect(zone.x, zone.y, 3, zone.h);
        ctx.restore();
      }
    },
  };

  /* ------------------------------------------------------------------------
     7e. HUD SYSTEM (Phase 18)
     ------------------------------------------------------------------------ */

  const HUDSystem = {
    render(ctx, level) {
      const s = game.session;
      this._renderMoves(ctx, s);
      this._renderTimer(ctx, s, level);
      this._renderPressure(ctx, s, level);
      this._renderLatchStatus(ctx, s, level);
      this._renderHazardBanner(ctx, s, level);
    },
    _renderMoves(ctx, s) {
      const c = CONFIG.colors;
      const x = 20, y = 20, w = 180, h = 58;
      ctx.save();
      ctx.fillStyle = 'rgba(8,20,34,0.9)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = c.timerEdge; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, h);
      ctx.font = `600 10px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230,245,251,0.6)'; ctx.fillText('MOVES', x + 12, y + 8);
      const frac = s.movesMax > 0 ? clamp(s.movesRemaining / s.movesMax, 0, 1) : 0;
      const color = s.movesRemaining <= CONFIG.moves.warningThreshold ? c.moveCritical
        : s.movesRemaining <= CONFIG.moves.warningThreshold * 2 ? c.moveWarning : c.moveNormal;
      ctx.font = `700 26px ${CONFIG.font}`; ctx.fillStyle = color; ctx.textBaseline = 'middle';
      ctx.fillText(`${s.movesRemaining}`, x + 12, y + 36);
      const bx = x + 70, bw = 96, bh = 8, by = y + 32;
      ctx.fillStyle = 'rgba(63,168,201,0.2)'; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = color; ctx.fillRect(bx, by, bw * frac, bh);
      ctx.strokeStyle = 'rgba(155,231,255,0.4)'; ctx.lineWidth = 1; ctx.strokeRect(bx, by, bw, bh);
      if (s.moveRefundFlash > 0) {
        ctx.globalAlpha = clamp(s.moveRefundFlash, 0, 1);
        ctx.fillStyle = c.moveRefund; ctx.font = `700 11px ${CONFIG.font}`;
        ctx.textAlign = 'right'; ctx.fillText('+1', x + w - 10, y + 14);
      }
      ctx.restore();
    },
    _renderTimer(ctx, s, level) {
      if (s.timeMax <= 0) return;
      const c = CONFIG.colors;
      const cfg = (level && level.timer) || CONFIG.level4Advanced.timer;
      const { x, y, w, h } = cfg;
      const ratio = s.timeRemaining / s.timeMax;
      const color = ratio <= cfg.criticalRatio ? c.timerCritical : ratio <= cfg.warnRatio ? c.timerWarning : c.timerNormal;
      ctx.save();
      ctx.fillStyle = c.timerBg; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = c.timerEdge; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, h);
      ctx.font = `700 24px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      if (ratio <= cfg.criticalRatio) {
        const pulse = 0.5 + 0.5 * Math.sin(game.clock * cfg.pulseHz * 6);
        ctx.globalAlpha = 0.6 + pulse * 0.4;
      }
      ctx.fillText(HeatCalc.formatClock(s.timeRemaining), x + w / 2, y + h / 2 - 4);
      ctx.globalAlpha = 1;
      ctx.font = `600 9px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230,245,251,0.55)';
      ctx.fillText('TIME REMAINING', x + w / 2, y + h - 12);
      ctx.restore();
    },
    _renderPressure(ctx, s, level) {
      if (!level || !level.laneGroups) return;
      const cfg = CONFIG.pressure.UI;
      const c = CONFIG.colors;
      const stateColor = s.pressureState === 'critical' ? c.pressureLow
        : s.pressureState === 'low' ? c.pressureLow
        : s.pressureState === 'mid' ? c.pressureMid
        : s.pressureState === 'high' ? c.pressureHigh : c.pressureFull;
      PressureSystem.renderMeter(ctx, cfg.meterX, cfg.meterY, cfg.meterW, cfg.meterH, 'REACTOR PRESSURE', s.pressureDisplay, stateColor);
    },
    _renderLatchStatus(ctx, s, level) {
      if (!level || !level.latches) return;
      const c = CONFIG.colors;
      const size = CONFIG.hazards.latchIndicator.size;
      const gap = CONFIG.hazards.latchIndicator.gap;
      const y = CONFIG.hazards.latchIndicator.y;
      const totalW = level.latches.length * size + (level.latches.length - 1) * gap;
      let x = (CONFIG.world.width - totalW) / 2;
      for (const latch of level.latches) {
        const activated = latch.activated;
        const color = activated ? c.statusLatched : c.statusIdle;
        ctx.save();
        ctx.fillStyle = 'rgba(8,20,34,0.85)'; ctx.fillRect(x, y, size, size);
        ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.strokeRect(x, y, size, size);
        if (activated) {
          const pulse = 0.5 + 0.5 * Math.sin(game.clock * 5 + latch.id);
          ctx.globalAlpha = 0.4 + pulse * 0.4;
          ctx.strokeStyle = c.latchRing; ctx.lineWidth = 2;
          ctx.strokeRect(x - 4, y - 4, size + 8, size + 8);
          ctx.globalAlpha = 1;
        }
        ctx.font = `700 10px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = color; ctx.fillText(activated ? '✓' : '○', x + size / 2, y + size / 2 - 4);
        ctx.font = `500 8px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230,245,251,0.55)';
        ctx.fillText(latch.label || `L${latch.id + 1}`, x + size / 2, y + size - 10);
        ctx.restore();
        x += size + gap;
      }
    },
    _renderHazardBanner(ctx, s, level) {
      if (!level || !level.laneGroups) return;
      if (s.pressureState === 'critical' || s.pressureState === 'low') {
        const cfg = (level.pressureWarning) || CONFIG.level4Advanced.pressureWarning;
        const pulse = 0.5 + 0.5 * Math.sin(game.clock * cfg.borderPulseHz);
        const color = s.pressureState === 'critical' ? CONFIG.colors.zoneDanger : CONFIG.colors.zoneWarning;
        ctx.save();
        ctx.globalAlpha = 0.3 + pulse * 0.3;
        ctx.strokeStyle = color; ctx.lineWidth = 6;
        ctx.strokeRect(2, 2, CONFIG.world.width - 4, CONFIG.world.height - 4);
        ctx.globalAlpha = 0.9;
        ctx.font = `700 14px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillStyle = color;
        ctx.fillText(s.pressureState === 'critical' ? '⚠ CRITICAL PRESSURE ⚠' : '⚠ LOW PRESSURE ⚠',
          CONFIG.world.width / 2, cfg.bannerY);
        ctx.restore();
      }
    },
  };

  /* ========================================================================
     19. PHASE 19 — SOUND, ANIMATION & VISUAL EFFECTS
     ======================================================================== */

  const Phase19 = (() => {
    const STORAGE_KEY = 'frostvalve.settings.v19';
    const DEFAULTS = { master: 0.8, music: 0.55, sfx: 0.85, muted: false, shake: true, particles: 1.0 };

    /* ---- Settings ------------------------------------------------------- */
    const Settings = {
      data: { ...DEFAULTS },
      load() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) this.data = { ...DEFAULTS, ...JSON.parse(raw) };
        } catch { this.data = { ...DEFAULTS }; }
        return this.data;
      },
      save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data)); } catch {} },
      set(key, val) { this.data[key] = val; this.save(); AudioEngine.applyGains(); },
      toggleMute() { this.data.muted = !this.data.muted; this.save(); AudioEngine.applyGains(); return this.data.muted; },
      adjustMaster(delta) { this.data.master = clamp(this.data.master + delta, 0, 1); this.save(); AudioEngine.applyGains(); },
    };

    /* ---- Audio engine --------------------------------------------------- */
    const AudioEngine = {
      ctx: null, masterGain: null, musicGain: null, sfxGain: null,
      unlocked: false, musicNodes: null, musicStarted: false, _noiseBuf: null,

      ensure() {
        if (this.ctx) return this.ctx;
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return null;
          this.ctx = new AC();
          this.masterGain = this.ctx.createGain();
          this.musicGain = this.ctx.createGain();
          this.sfxGain = this.ctx.createGain();
          this.musicGain.connect(this.masterGain);
          this.sfxGain.connect(this.masterGain);
          this.masterGain.connect(this.ctx.destination);
          this.applyGains();
          const len = this.ctx.sampleRate;
          this._noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const d = this._noiseBuf.getChannelData(0);
          for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        } catch { this.ctx = null; }
        return this.ctx;
      },

      applyGains() {
        if (!this.ctx) return;
        const s = Settings.data;
        const m = s.muted ? 0 : s.master;
        this.masterGain.gain.value = m;
        this.musicGain.gain.value = m * s.music;
        this.sfxGain.gain.value = m * s.sfx;
      },

      resume() {
        const ctx = this.ensure();
        if (!ctx) return;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        this.unlocked = true;
        if (!this.musicStarted) this.startAmbient();
      },

      startAmbient() {
        const ctx = this.ensure();
        if (!ctx || this.musicStarted || reducedMotion) return;
        this.musicStarted = true;
        const t = ctx.currentTime;
        const nodes = { oscs: [], lfos: [], gains: [], filters: [] };
        const padSpecs = [
          { type: 'sawtooth', freq: 55, detune: -6, gain: 0.16, filter: 220, q: 0.8 },
          { type: 'sawtooth', freq: 82.4, detune: 7, gain: 0.12, filter: 260, q: 0.9 },
          { type: 'triangle', freq: 220, detune: 0, gain: 0.045, filter: 900, q: 0.4 },
        ];
        for (const sp of padSpecs) {
          const osc = ctx.createOscillator();
          osc.type = sp.type; osc.frequency.value = sp.freq; osc.detune.value = sp.detune;
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass'; filter.frequency.value = sp.filter; filter.Q.value = sp.q;
          const g = ctx.createGain(); g.gain.value = 0;
          const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.05 + Math.random() * 0.04;
          const lfoGain = ctx.createGain(); lfoGain.gain.value = sp.filter * 0.35;
          lfo.connect(lfoGain).connect(filter.frequency); lfo.start(t);
          const ampLfo = ctx.createOscillator(); ampLfo.type = 'sine'; ampLfo.frequency.value = 0.03 + Math.random() * 0.02;
          const ampLfoGain = ctx.createGain(); ampLfoGain.gain.value = sp.gain * 0.35;
          ampLfo.connect(ampLfoGain).connect(g.gain); ampLfo.start(t);
          osc.connect(filter).connect(g).connect(this.musicGain);
          osc.start(t);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(sp.gain, t + 4.0);
          nodes.oscs.push(osc, lfo, ampLfo); nodes.gains.push(g); nodes.filters.push(filter);
        }
        nodes.chimeTimer = setInterval(() => {
          if (Settings.data.muted || !this.ctx || this.ctx.state !== 'running') return;
          this._chime();
        }, 9000 + Math.random() * 4000);
        this.musicNodes = nodes;
      },

      _chime() {
        const ctx = this.ctx; if (!ctx) return;
        const t = ctx.currentTime;
        const freqs = [523.25, 659.25, 783.99, 987.77];
        const f = freqs[(Math.random() * freqs.length) | 0];
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.035, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
        o.connect(g).connect(this.musicGain);
        o.start(t); o.stop(t + 2.5);
      },

      stopAmbient() {
        if (!this.musicNodes) return;
        const { oscs, gains, chimeTimer } = this.musicNodes;
        const ctx = this.ctx;
        if (chimeTimer) clearInterval(chimeTimer);
        if (ctx) {
          const t = ctx.currentTime;
          for (const g of gains) {
            try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.8); } catch {}
          }
          for (const o of oscs) { try { o.stop(t + 0.9); } catch {} }
        }
        this.musicNodes = null;
        this.musicStarted = false;
      },

      _noise(duration, gain, filterHz, filterType = 'bandpass') {
        const ctx = this.ctx; if (!ctx) return;
        const t = ctx.currentTime;
        const src = ctx.createBufferSource(); src.buffer = this._noiseBuf; src.loop = true;
        const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = filterHz; f.Q.value = 1.1;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(gain, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
        src.connect(f).connect(g).connect(this.sfxGain);
        src.start(t); src.stop(t + duration + 0.05);
      },

      _tone(freq, duration, gain, type = 'sine', slideTo = null, delay = 0) {
        const ctx = this.ctx; if (!ctx) return;
        const t = ctx.currentTime + delay;
        const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
        if (slideTo != null) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + duration);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(gain, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
        o.connect(g).connect(this.sfxGain);
        o.start(t); o.stop(t + duration + 0.02);
      },
    };

    /* ---- SFX library ---------------------------------------------------- */
    const Sfx = {
      _lastBend: 0, _lastTick: 0,
      ready() { return AudioEngine.ctx && AudioEngine.ctx.state === 'running' && !Settings.data.muted && !reducedMotion; },
      bendTick(heat, speed) {
        if (!this.ready()) return;
        const now = performance.now();
        if (now - this._lastTick < 55) return;
        this._lastTick = now;
        const norm = (heat + 1) / 2;
        const hz = 300 + norm * 900;
        const g = 0.018 + Math.min(0.03, speed * 0.02);
        AudioEngine._noise(0.09, g, hz, 'bandpass');
      },
      bendStart() { if (this.ready()) AudioEngine._tone(180, 0.12, 0.05, 'triangle', 240); },
      bendStop()  { if (this.ready()) AudioEngine._tone(240, 0.1, 0.035, 'triangle', 180); },
      exactMatch() {
        if (!this.ready()) return;
        const A = AudioEngine;
        A._tone(880, 0.18, 0.09, 'sine', 880);
        A._tone(1318.5, 0.22, 0.075, 'sine', 1318.5, 0.06);
        A._noise(0.12, 0.02, 4200, 'highpass');
      },
      nearMatch() { if (this.ready()) AudioEngine._tone(660, 0.1, 0.03, 'sine'); },
      circuitActivate(laneIdx = 0) {
        if (!this.ready()) return;
        const A = AudioEngine;
        const base = [523.25, 587.33, 659.25, 783.99, 880][laneIdx % 5];
        [0, 0.06, 0.12, 0.18].forEach((d, i) => {
          A._tone(base * Math.pow(2, i / 12 * 2), 0.14, 0.06, 'triangle', null, d);
        });
        A._noise(0.05, 0.04, 1800, 'bandpass');
        A._tone(120, 0.08, 0.05, 'square', 90, 0.2);
      },
      latchLock() {
        if (!this.ready()) return;
        const A = AudioEngine;
        A._tone(392, 0.16, 0.07, 'triangle', 392);
        A._tone(523.25, 0.2, 0.06, 'triangle', 523.25, 0.08);
        A._noise(0.08, 0.03, 900, 'lowpass');
      },
      fractureWarning(intensity = 0.5) {
        if (!this.ready()) return;
        const A = AudioEngine;
        const hz = 220 + intensity * 180;
        A._tone(hz, 0.22, 0.04 + intensity * 0.03, 'sawtooth', hz * 0.85);
        A._noise(0.16, 0.02 + intensity * 0.02, 700 + intensity * 800, 'bandpass');
      },
      fractureBurst() {
        if (!this.ready()) return;
        const A = AudioEngine;
        A._noise(0.35, 0.12, 1400, 'highpass');
        A._tone(90, 0.4, 0.12, 'sawtooth', 38);
        A._tone(140, 0.3, 0.06, 'square', 55, 0.02);
      },
      failure() {
        if (!this.ready()) return;
        const A = AudioEngine;
        A._tone(330, 0.3, 0.08, 'sawtooth', 220);
        A._tone(247, 0.4, 0.07, 'sawtooth', 165, 0.12);
        A._tone(165, 0.6, 0.06, 'triangle', 82, 0.26);
        A._noise(0.5, 0.04, 400, 'lowpass');
      },
      victory() {
        if (!this.ready()) return;
        const A = AudioEngine;
        [261.63, 329.63, 392.0, 523.25].forEach((f, i) => {
          A._tone(f, 1.2, 0.055, 'triangle', null, i * 0.08);
        });
        A._tone(1046.5, 0.8, 0.03, 'sine', null, 0.4);
        A._noise(0.9, 0.02, 5200, 'highpass');
      },
      moveRefund() { if (this.ready()) AudioEngine._tone(1046.5, 0.12, 0.05, 'sine', 1318.5); },
      moveConsume() { if (this.ready()) AudioEngine._tone(392, 0.09, 0.04, 'triangle', 294); },
      selectStrip() { if (this.ready()) AudioEngine._tone(720, 0.07, 0.03, 'sine', 880); },
      uiTick() { if (this.ready()) AudioEngine._tone(1200, 0.03, 0.02, 'square'); },
    };

    /* ---- Particle pool -------------------------------------------------- */
    const ParticlePool = {
      MAX: 260, items: [], cursor: 0,
      init() {
        this.items.length = 0;
        for (let i = 0; i < this.MAX; i++) {
          this.items.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 1, color: '#fff', kind: 'ice', spin: 0, rot: 0, grav: 0 });
        }
      },
      spawn(x, y, opts = {}) {
        if (Settings.data.particles <= 0) return;
        let slot = null;
        for (let i = 0; i < 24; i++) {
          const idx = (this.cursor + i) % this.MAX;
          if (!this.items[idx].active) { slot = this.items[idx]; this.cursor = (idx + 1) % this.MAX; break; }
        }
        if (!slot) return;
        slot.active = true;
        slot.x = x; slot.y = y;
        slot.vx = opts.vx ?? (Math.random() - 0.5) * 60;
        slot.vy = opts.vy ?? -30 - Math.random() * 40;
        slot.life = slot.maxLife = opts.life ?? 0.6;
        slot.size = (opts.size ?? 2.4) * (0.7 + Math.random() * 0.6);
        slot.color = opts.color ?? CONFIG.colors.ice;
        slot.kind = opts.kind ?? 'ice';
        slot.grav = opts.grav ?? 90;
        slot.spin = (Math.random() - 0.5) * 6;
        slot.rot = Math.random() * Math.PI * 2;
      },
      burst(x, y, count, opts = {}) {
        const n = Math.min(count, 18);
        for (let i = 0; i < n; i++) {
          const a = (Math.PI * 2) * (i / n) + Math.random() * 0.4;
          const sp = (opts.speed ?? 70) * (0.5 + Math.random() * 0.8);
          this.spawn(x, y, { ...opts, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.lift ?? 25) });
        }
      },
      update(dt) {
        const items = this.items;
        for (let i = 0; i < items.length; i++) {
          const p = items[i];
          if (!p.active) continue;
          p.life -= dt;
          if (p.life <= 0) { p.active = false; continue; }
          p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; p.vx *= 0.985; p.rot += p.spin * dt;
        }
      },
      render(ctx) {
        const items = this.items;
        ctx.save();
        for (let i = 0; i < items.length; i++) {
          const p = items[i];
          if (!p.active) continue;
          const a = clamp(p.life / p.maxLife, 0, 1);
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          if (p.kind === 'ice') {
            ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
            const s = p.size * (0.6 + a * 0.6);
            ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.7, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.7, 0); ctx.closePath(); ctx.fill();
            ctx.restore();
          } else if (p.kind === 'spark') {
            ctx.shadowColor = p.color; ctx.shadowBlur = 8;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2); ctx.fill();
            ctx.shadowBlur = 0;
          } else {
            ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();
        ctx.globalAlpha = 1;
      },
    };

    /* ---- Screen FX ------------------------------------------------------ */
    const ScreenFx = {
      vignette: 0, vignetteColor: '#ff3a5a',
      edgeFlash: 0, edgeColor: '#ff3a5a',
      shake: { t: 0, amp: 0 },
      freeze: 0,
      flashColor: '#ffffff', flashAlpha: 0,
      _vignetteDecay: 0.6, _edgeDecay: 0.4,

      pulseVignette(color, strength = 1, dur = 0.6) {
        this.vignetteColor = color;
        this.vignette = Math.max(this.vignette, strength);
        this._vignetteDecay = dur;
      },
      flashEdge(color, strength = 1, dur = 0.4) {
        this.edgeColor = color;
        this.edgeFlash = Math.max(this.edgeFlash, strength);
        this._edgeDecay = dur;
      },
      shakeNow(amp, dur) {
        if (!Settings.data.shake || reducedMotion) return;
        this.shake.amp = Math.max(this.shake.amp, amp);
        this.shake.t = Math.max(this.shake.t, dur);
      },
      criticalFreeze(seconds = 0.06) { if (!reducedMotion) this.freeze = Math.max(this.freeze, seconds); },
      whiteFlash(alpha = 0.5) { this.flashAlpha = Math.max(this.flashAlpha, alpha); },

      update(dt) {
        if (this.vignette > 0) this.vignette = Math.max(0, this.vignette - dt / (this._vignetteDecay || 0.6));
        if (this.edgeFlash > 0) this.edgeFlash = Math.max(0, this.edgeFlash - dt / (this._edgeDecay || 0.4));
        if (this.shake.t > 0) {
          this.shake.t = Math.max(0, this.shake.t - dt);
          if (this.shake.t <= 0) this.shake.amp = 0;
        }
        if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 4);
        if (this.freeze > 0) this.freeze = Math.max(0, this.freeze - dt);
      },

      getShakeOffset() {
        const t = this.shake.t;
        if (t <= 0) return { x: 0, y: 0 };
        const amp = this.shake.amp * (t / 0.35);
        return { x: Math.sin(game.clock * 91) * amp, y: Math.cos(game.clock * 73) * amp * 0.6 };
      },

      renderScreen(ctx, w, h) {
        if (this.vignette > 0.001) {
          const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
          g.addColorStop(0, 'rgba(0,0,0,0)');
          g.addColorStop(1, this._rgba(this.vignetteColor, this.vignette * 0.55));
          ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        }
        if (this.edgeFlash > 0.001) {
          const bw = 26;
          const a = this.edgeFlash * 0.7;
          const color = this._rgba(this.edgeColor, a);
          let grad = ctx.createLinearGradient(0, 0, 0, bw);
          grad.addColorStop(0, color); grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad; ctx.fillRect(0, 0, w, bw);
          grad = ctx.createLinearGradient(0, h, 0, h - bw);
          grad.addColorStop(0, color); grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad; ctx.fillRect(0, h - bw, w, bw);
          grad = ctx.createLinearGradient(0, 0, bw, 0);
          grad.addColorStop(0, color); grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad; ctx.fillRect(0, 0, bw, h);
          grad = ctx.createLinearGradient(w, 0, w - bw, 0);
          grad.addColorStop(0, color); grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad; ctx.fillRect(w - bw, 0, bw, h);
        }
        if (this.flashAlpha > 0.001) {
          ctx.fillStyle = this._rgba(this.flashColor, this.flashAlpha);
          ctx.fillRect(0, 0, w, h);
        }
      },

      _rgba(hex, a) {
        const h = hex.replace('#', '');
        const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
        const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
        return `rgba(${r},${g},${b},${a.toFixed(3)})`;
      },
    };

    /* ---- Strip visual FX (bend glow, ripples) --------------------------- */
    const StripFx = {
      ripples: [], _lastHeat: new Map(),
      onBend(strip, dt) {
        const prev = this._lastHeat.get(strip.id);
        const heat = strip.heat;
        if (prev != null) {
          const dHeat = Math.abs(heat - prev);
          strip._bendVel = (strip._bendVel || 0) * 0.8 + dHeat * 60;
        } else strip._bendVel = 0;
        this._lastHeat.set(strip.id, heat);
        if ((strip.bendingLeft || strip.bendingRight) && Math.random() < dt * 18 * Settings.data.particles) {
          const tip = strip.getTipPoint();
          ParticlePool.spawn(tip.x, tip.y, {
            vx: (Math.random() - 0.5) * 30, vy: -8 - Math.random() * 18,
            life: 0.5, size: 1.6, color: CONFIG.colors.frost, kind: 'ice', grav: 10,
          });
        }
      },
      onSettle(strip) {
        const tip = strip.getTipPoint();
        this.ripples.push({ x: tip.x, y: tip.y, t: 0, maxT: 0.45, color: strip.isExactMatch() ? CONFIG.colors.matchGreen : CONFIG.colors.ice });
        if (this.ripples.length > 24) this.ripples.shift();
      },
      render(ctx, strips) {
        for (const strip of strips) {
          const v = strip._bendVel || 0;
          if (v < 0.02) continue;
          const pts = strip._points();
          const heat = clamp(strip.heat, -1, 1);
          const col = heat < 0 ? CONFIG.colors.heatCold : CONFIG.colors.heatWarm;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(0.55, v * 0.9);
          ctx.strokeStyle = col;
          ctx.lineWidth = 6 + Math.min(10, v * 8);
          ctx.shadowColor = col; ctx.shadowBlur = 18;
          ctx.beginPath();
          pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
          ctx.stroke();
          ctx.restore();
        }
        for (let i = this.ripples.length - 1; i >= 0; i--) {
          const r = this.ripples[i];
          r.t += 1 / 60;
          const k = r.t / r.maxT;
          if (k >= 1) { this.ripples.splice(i, 1); continue; }
          ctx.save();
          ctx.globalAlpha = (1 - k) * 0.7;
          ctx.strokeStyle = r.color;
          ctx.lineWidth = 2.5 * (1 - k);
          ctx.beginPath(); ctx.arc(r.x, r.y, 8 + k * 26, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      },
    };

    /* ---- Circuit glow overlay ------------------------------------------- */
    const CircuitGlow = {
      pulses: [],
      addTrace(x1, y1, x2, y2, color, dur = 0.6) {
        this.pulses.push({ x1, y1, x2, y2, t: 0, maxT: dur, color });
        if (this.pulses.length > 40) this.pulses.shift();
      },
      update(dt) {
        for (let i = this.pulses.length - 1; i >= 0; i--) {
          const p = this.pulses[i];
          p.t += dt;
          if (p.t >= p.maxT) this.pulses.splice(i, 1);
        }
      },
      render(ctx) {
        if (!this.pulses.length) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const p of this.pulses) {
          const k = clamp(p.t / p.maxT, 0, 1);
          const px = lerp(p.x1, p.x2, k);
          const py = lerp(p.y1, p.y2, k);
          const a = 1 - k;
          ctx.globalAlpha = a * 0.5;
          ctx.strokeStyle = p.color; ctx.lineWidth = 3;
          ctx.shadowColor = p.color; ctx.shadowBlur = 14;
          ctx.beginPath(); ctx.moveTo(p.x1, p.y1); ctx.lineTo(px, py); ctx.stroke();
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(px, py, 4 + a * 3, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        }
        ctx.restore();
        ctx.globalAlpha = 1;
      },
    };

    /* ---- Settings panel ------------------------------------------------- */
    const SettingsPanel = {
      open: false, rect: { x: 20, y: 20, w: 260, h: 190 },
      toggle() { this.open = !this.open; if (this.open) Sfx.uiTick(); },
      render(ctx) {
        if (!this.open) return;
        const { x, y, w, h } = this.rect;
        const c = CONFIG.colors;
        ctx.save();
        ctx.fillStyle = 'rgba(8,20,34,0.96)'; ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = c.ice; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = c.ice; ctx.fillRect(x, y, 4, h);
        ctx.font = `700 13px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = c.ice; ctx.fillText('SETTINGS', x + 14, y + 10);
        const s = Settings.data;
        const rows = [['Master Volume', s.master, 'master'], ['Music', s.music, 'music'], ['SFX', s.sfx, 'sfx']];
        let ry = y + 38;
        for (const [label, val] of rows) {
          ctx.font = `500 11px ${CONFIG.font}`; ctx.fillStyle = c.frost;
          ctx.fillText(label, x + 14, ry);
          const bx = x + 140, bw = 100, bh = 6, by = ry + 3;
          ctx.fillStyle = 'rgba(63,168,201,0.2)'; ctx.fillRect(bx, by, bw, bh);
          ctx.fillStyle = c.ice; ctx.fillRect(bx, by, bw * val, bh);
          ctx.strokeStyle = 'rgba(155,231,255,0.5)'; ctx.lineWidth = 1; ctx.strokeRect(bx, by, bw, bh);
          ry += 26;
        }
        ctx.font = `600 11px ${CONFIG.font}`;
        ctx.fillStyle = s.muted ? c.mismatchRed : c.matchGreen;
        ctx.fillText(s.muted ? '✕ MUTED' : '♪ SOUND ON', x + 14, ry + 4);
        ctx.font = `500 10px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230,245,251,0.55)';
        ctx.fillText('M = mute · -/= = volume · [ ] = toggle', x + 14, ry + 22);
        ctx.restore();
      },
      handleClick(mx, my) {
        if (!this.open) return false;
        const { x, y, w, h } = this.rect;
        if (mx < x || mx > x + w || my < y || my > y + h) { this.open = false; return true; }
        const rows = [['master', 38], ['music', 64], ['sfx', 90]];
        for (const [key, dy] of rows) {
          const bx = x + 140, bw = 100, by = y + dy + 3;
          if (my >= by - 6 && my <= by + 14 && mx >= bx && mx <= bx + bw) {
            Settings.set(key, clamp((mx - bx) / bw, 0, 1));
            Sfx.uiTick(); return true;
          }
        }
        if (my >= y + 112 && my <= y + 134 && mx >= x + 10 && mx <= x + 140) {
          Settings.toggleMute(); Sfx.uiTick(); return true;
        }
        return true;
      },
    };

    /* ---- Public API ----------------------------------------------------- */
    return {
      Settings, AudioEngine, Sfx, ParticlePool, ScreenFx, StripFx, CircuitGlow, SettingsPanel,

      init() {
        Settings.load();
        ParticlePool.init();
        const canvas = dom.canvas;
        if (canvas) {
          const unlock = () => {
            AudioEngine.resume();
            canvas.removeEventListener('pointerdown', unlock);
          };
          canvas.addEventListener('pointerdown', unlock);
        }
        window.addEventListener('keydown', (e) => {
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          if (e.code === 'KeyM') { Settings.toggleMute(); Sfx.uiTick(); }
          else if (e.code === 'Minus') Settings.adjustMaster(-0.1);
          else if (e.code === 'Equal') Settings.adjustMaster(0.1);
          else if (e.code === 'BracketLeft' || e.code === 'BracketRight') SettingsPanel.toggle();
        });
        if (canvas) {
          canvas.addEventListener('pointerdown', (e) => {
            const w = Renderer.toWorld(e.clientX, e.clientY);
            if (SettingsPanel.open && SettingsPanel.handleClick(w.x, w.y)) {
              e.stopPropagation();
            }
          }, true);
        }
      },

      update(dt) {
        ScreenFx.update(dt);
        ParticlePool.update(dt);
        CircuitGlow.update(dt);
        if (game.session.strips) {
          for (const strip of game.session.strips) StripFx.onBend(strip, dt);
        }
      },

      renderWorldFx(ctx) {
        StripFx.render(ctx, game.session.strips || []);
        CircuitGlow.render(ctx);
        ParticlePool.render(ctx);
      },

      renderScreenFx(ctx) {
        ScreenFx.renderScreen(ctx, Renderer.cssWidth, Renderer.cssHeight);
        SettingsPanel.render(ctx);
      },

      onBendTick(heat, speed) { Sfx.bendTick(heat, speed); },
      onBendStart() { Sfx.bendStart(); },
      onBendStop() { Sfx.bendStop(); },
      onStripSelect(strip) {
        Sfx.selectStrip();
        const tip = strip.getTipPoint();
        ParticlePool.burst(tip.x, tip.y, 4, { speed: 40, life: 0.4, color: CONFIG.colors.ice, kind: 'spark' });
      },
      onExactMatch(strip) {
        Sfx.exactMatch();
        const tip = strip.getTipPoint();
        ParticlePool.burst(tip.x, tip.y, 8, { speed: 55, life: 0.6, color: CONFIG.colors.matchGreen, kind: 'spark' });
        StripFx.onSettle(strip);
        ScreenFx.flashEdge(CONFIG.colors.matchGreen, 0.25, 0.3);
      },
      onNearMatch() { Sfx.nearMatch(); },
      onCircuitActivate(laneIdx) { Sfx.circuitActivate(laneIdx); },
      onLatchLock() { Sfx.latchLock(); },
      onFracture(x, y, intensity = 1) {
        Sfx.fractureBurst();
        ScreenFx.pulseVignette(CONFIG.colors.fractureFlash, 0.8 * intensity, 0.6);
        ScreenFx.flashEdge(CONFIG.colors.fractureFlash, 0.9 * intensity, 0.5);
        ScreenFx.shakeNow(9 * intensity, 0.35);
        ScreenFx.criticalFreeze(0.06);
        ParticlePool.burst(x, y, 14, { speed: 95, life: 0.8, color: CONFIG.colors.fractureCrack, kind: 'ice', grav: 200 });
      },
      onFractureWarning(intensity = 0.5) {
        Sfx.fractureWarning(intensity);
        ScreenFx.flashEdge(CONFIG.colors.zoneWarning, 0.35 + intensity * 0.3, 0.35);
      },
      onMoveRefund() { Sfx.moveRefund(); ScreenFx.flashEdge(CONFIG.colors.matchGreen, 0.3, 0.35); },
      onMoveConsume() { Sfx.moveConsume(); },
      onFailure() { Sfx.failure(); ScreenFx.pulseVignette(CONFIG.colors.mismatchRed, 1.0, 0.9); },
      onVictory() {
        Sfx.victory();
        ScreenFx.flashEdge(CONFIG.colors.completeGreen, 0.6, 0.8);
        const W = CONFIG.world.width / 2, H = CONFIG.world.height / 2;
        for (let i = 0; i < 12; i++) {
          ParticlePool.burst(W + (Math.random() - 0.5) * 400, H + (Math.random() - 0.5) * 200, 10, {
            speed: 140, life: 1.1,
            color: CONFIG.colors.victoryConfetti[i % CONFIG.colors.victoryConfetti.length],
            kind: 'spark', lift: 40, grav: 120,
          });
        }
      },
    };
  })();

  /* ------------------------------------------------------------------------
     8. LEVELS (base, 5 levels) — retained from original, with Phase 19 hooks
     ------------------------------------------------------------------------ */

  /* The original levels section is unchanged; the level factory is here so
     the rest of the file (registry, scenes, flow, loop, tests) can reference it. */

  function buildLevel(def) {
    const cfg = def.config;
    const strips = [];
    const latches = [];
    const laneGroups = [];
    const sections = [];
    let sid = 0;

    const makeStrip = (id, x, y, initialHeat, targetHeat, laneId = 0, sectionId = 0, localIndex = 0) => {
      const s = new BimetalStrip({ x, y, length: def.stripLength || 240, thickness: 16, segments: 26, id, initialHeat, targetHeat });
      s.laneId = laneId; s.sectionId = sectionId; s.localIndex = localIndex;
      return s;
    };

    if (cfg.corridor && cfg.corridor.lanes) {
      // Lane-based level (4 or 5)
      for (const lane of cfg.corridor.lanes) {
        const group = { id: lane.id, label: cfg.laneLabels[lane.id], color: cfg.laneColors[lane.id], glow: cfg.laneGlows[lane.id], targetTemp: lane.targetTemp, x: lane.x, y: lane.y, w: lane.w, h: lane.h, strips: [], latch: null };
        const temps = cfg.initialTemps ? cfg.initialTemps[lane.id] : [40, 80];
        const count = temps.length;
        const padding = 24;
        const usable = lane.w - padding * 2;
        for (let i = 0; i < count; i++) {
          const x = lane.x + padding + (usable / count) * i + 10;
          const y = lane.y + lane.h / 2 + 16;
          const init = HeatCalc.tempToHeat(temps[i]);
          const tgt = HeatCalc.tempToHeat(lane.targetTemp + (i === 1 ? 5 : 0));
          const strip = makeStrip(strips.length, x, y, init, tgt, lane.id, lane.id, i);
          strips.push(strip);
          group.strips.push(strip);
        }
        const latch = {
          id: lane.id, label: cfg.laneLabels[lane.id],
          activated: false, laneId: lane.id,
          position: { x: lane.x + lane.w - 40, y: lane.y + lane.h / 2 },
          strips: group.strips,
        };
        group.latch = latch;
        latches.push(latch);
        laneGroups.push(group);
        sections.push({ id: lane.id, label: cfg.laneLabels[lane.id], x: lane.x, y: lane.y, w: lane.w, h: lane.h, targetTemp: lane.targetTemp });
      }
    } else if (cfg.corridor && cfg.corridor.sections) {
      // Section-based level (3)
      for (const sec of cfg.corridor.sections) {
        const count = Math.max(1, Math.round((cfg.stripCount || 6) / cfg.corridor.sections.length));
        const padding = 24;
        const usable = sec.w - padding * 2;
        for (let i = 0; i < count; i++) {
          const x = sec.x + padding + (usable / count) * i + 10;
          const y = sec.y + sec.h / 2 + 16;
          const init = HeatCalc.tempToHeat(30 + i * 20);
          const tgt = HeatCalc.tempToHeat(sec.targetTemp);
          const strip = makeStrip(strips.length, x, y, init, tgt, 0, sec.id, i);
          strips.push(strip);
        }
        sections.push(sec);
      }
    } else {
      // Flat layout (levels 1 & 2)
      const count = cfg.stripCount || 2;
      const startX = 180, gap = 300;
      for (let i = 0; i < count; i++) {
        const x = startX + (i % 2) * gap;
        const y = 260 + Math.floor(i / 2) * 180;
        const init = HeatCalc.tempToHeat(30 + i * 25);
        const tgt = HeatCalc.tempToHeat((cfg.targetTemps && cfg.targetTemps[i % cfg.targetTemps.length]) || 60);
        strips.push(makeStrip(strips.length, x, y, init, tgt, 0, 0, i));
      }
      const latchCount = cfg.latchCount || 1;
      for (let i = 0; i < latchCount; i++) {
        const strip = strips[i];
        latches.push({
          id: i, label: `L${i + 1}`, activated: false,
          position: { x: strip.x + strip.length + 60, y: strip.y },
          strips: [strip],
        });
      }
    }

    const level = {
      id: def.id, name: def.name, config: cfg,
      strips, latches, laneGroups, sections,
      stripLength: def.stripLength || 240,
      timeLimit: cfg.timeLimit || 0,
      getLatchForLane(laneId) { return latches.find(l => l.laneId === laneId) || null; },
      getLaneForStrip(strip) { return laneGroups.find(g => g.strips.includes(strip)) || null; },
      getLatchForStrip(strip) { return latches.find(l => l.strips.includes(strip)) || null; },
      getSections() { return sections; },
    };
    return level;
  }

  const LEVELS = [
    {
      id: 0, name: 'LEVEL 1 — CALIBRATION',
      config: { stripCount: 2, latchCount: 1, targetTemps: [60], moves: CONFIG.moves.initial },
      stripLength: 260,
    },
    {
      id: 1, name: 'LEVEL 2 — DUAL LATCH',
      config: { ...CONFIG.level2, targetTemps: CONFIG.level2.targetTemps },
      stripLength: 230,
    },
    {
      id: 2, name: 'LEVEL 3 — FRACTURE CORRIDOR',
      config: CONFIG.level3,
      stripLength: 180,
    },
    {
      id: 3, name: 'LEVEL 4 — PRESSURE LANES',
      config: CONFIG.level4Advanced,
      stripLength: 150,
    },
    {
      id: 4, name: 'LEVEL 5 — CRYOGENIC CORE',
      config: CONFIG.level5,
      stripLength: 130,
    },
  ];

  /* ------------------------------------------------------------------------
     9. REGISTRY / MANAGER
     ------------------------------------------------------------------------ */

  const Registry = {
    levels: LEVELS,
    current: null,
    load(index) {
      const def = this.levels[index];
      if (!def) return null;
      this.current = buildLevel(def);
      return this.current;
    },
  };

  /* ------------------------------------------------------------------------
     10. SCENES (lightweight — retained API surface)
     ------------------------------------------------------------------------ */

  function loadLevel(index) {
    const level = Registry.load(index);
    if (!level) return;
    game.currentLevel = level;
    game.session.levelIndex = index;
    game.session.strips = level.strips;
    game.session.latches = level.latches;
    game.session.movesRemaining = level.config.moves || CONFIG.moves.initial;
    game.session.movesMax = game.session.movesRemaining;
    game.session.timeMax = level.timeLimit || 0;
    game.session.timeRemaining = game.session.timeMax;
    game.session.selectedStrip = -1;
    game.session.levelComplete = false;
    game.session.gameOverReason = null;
    game.session.fractureCount = 0;
    game.session.fractureBlocked = {};
    game.session.crackParticles = [];
    game.session.pressureAvg = CONFIG.pressure.start;
    game.session.pressureDisplay = CONFIG.pressure.start;
    game.session.pressureState = 'full';
    game.session.pressureStabilizeFx = [];
    game.session.circuitFeedback = [];
    HazardSystem.reset();
    ReactorHazardSystem.reset();
    if (index === 2 || index === 3) HazardSystem.init();
    if (index === 4) ReactorHazardSystem.init(level);
    for (const strip of level.strips) strip.resistance = PressureSystem.resistanceFor(strip, level);
  }

  /* ------------------------------------------------------------------------
     11. GAME FLOW
     ------------------------------------------------------------------------ */

  function setState(next) {
    game.state = next;
    if (next === GameState.GAME_OVER) {
      /* P19 */ Phase19.onFailure();
    } else if (next === GameState.LEVEL_COMPLETE) {
      /* P19 */ Phase19.onVictory();
    }
  }

  function startGame() {
    game.session = createSession();
    loadLevel(0);
    setState(GameState.PLAYING);
    if (Phase19.AudioEngine) Phase19.AudioEngine.resume();
  }
  function restartGame() { startGame(); }
  function nextLevel() {
    const next = game.session.levelIndex + 1;
    if (next >= Registry.levels.length) { startGame(); return; }
    loadLevel(next);
    setState(GameState.PLAYING);
  }
  function pauseGame() { if (game.state === GameState.PLAYING) setState(GameState.PAUSED); }
  function togglePause() {
    if (game.state === GameState.PLAYING) pauseGame();
    else if (game.state === GameState.PAUSED) setState(GameState.PLAYING);
  }

  function tryActivateLatch() {
    const s = game.session, level = game.currentLevel;
    if (!level) return;
    const strip = s.strips[s.selectedStrip];
    if (!strip) return;
    const latch = level.getLatchForStrip ? level.getLatchForStrip(strip) : null;
    if (!latch || latch.activated) return;
    const exact = strip.isExactMatch();
    if (exact) {
      latch.activated = true;
      strip.latched = true;
      strip.setMatchFeedback('success');
      s.matchCount++;
      s.movesRemaining = Math.min(s.movesMax, s.movesRemaining + CONFIG.moves.refundOnExact);
      s.moveRefundFlash = 0.8;
      /* P19 */ Phase19.onExactMatch(strip);
      Phase19.onMoveRefund();
      Phase19.onLatchLock();
      const laneIdx = latch.laneId != null ? latch.laneId : latch.id;
      Phase19.onCircuitActivate(laneIdx);
      const lane = level.getLaneForStrip ? level.getLaneForStrip(strip) : null;
      if (lane) {
        const cx = lane.x + lane.w / 2, cy = lane.y + lane.h / 2;
        Phase19.CircuitGlow.addTrace(strip.getTipPoint().x, strip.getTipPoint().y, cx, cy, lane.color, 0.7);
      }
      if (level.latches.every(l => l.activated)) {
        s.levelComplete = true;
        setState(GameState.LEVEL_COMPLETE);
      }
    } else {
      strip.setMatchFeedback('fail');
      s.movesRemaining = Math.max(0, s.movesRemaining - 1);
      Phase19.onMoveConsume();
      const diff = Math.abs(HeatCalc.heatToTemp(strip.heat) - HeatCalc.heatToTemp(strip.targetHeat));
      if (diff <= 4) Phase19.onNearMatch();
      if (s.movesRemaining <= 0) {
        s.gameOverReason = 'out_of_moves';
        setState(GameState.GAME_OVER);
      }
    }
    Phase19.AudioEngine && Phase19.AudioEngine.resume();
  }

  /* ------------------------------------------------------------------------
     12. MAIN LOOP & BOOT
     ------------------------------------------------------------------------ */

  function updatePlaying(dt) {
    const s = game.session, level = game.currentLevel;
    if (!level) return;
    s.time += dt;
    if (s.timeMax > 0) {
      s.timeRemaining = Math.max(0, s.timeRemaining - dt);
      if (s.timeRemaining <= 0 && !s.levelComplete) {
        s.gameOverReason = 'time_up';
        setState(GameState.GAME_OVER);
        return;
      }
    }
    const canBend = game.state === GameState.PLAYING;
    for (const strip of s.strips) {
      if (strip.selected) {
        if (Input.isDown('KeyA') || Input.isDown('ArrowLeft')) strip.startBendLeft();
        else if (Input.isDown('KeyD') || Input.isDown('ArrowRight')) strip.startBendRight();
        else strip.stopBending();
      }
      strip.resistance = PressureSystem.resistanceFor(strip, level);
      strip.update(dt, canBend);
    }
    // selection
    if (Input.mouse.clicked && Input.mouse.inside) {
      const wx = Input.mouse.worldX, wy = Input.mouse.worldY;
      let picked = -1;
      for (let i = s.strips.length - 1; i >= 0; i--) {
        if (s.strips[i].hitTest(wx, wy)) { picked = i; break; }
      }
      if (picked !== s.selectedStrip) {
        if (s.selectedStrip >= 0) s.strips[s.selectedStrip].selected = false;
        s.selectedStrip = picked;
        if (picked >= 0) {
          s.strips[picked].selected = true;
          s.strips[picked].stopBending();
          Phase19.onStripSelect(s.strips[picked]);
          if (s.tutorialStep === 0) s.tutorialStep = 1;
        }
      }
    }
    // hover
    for (const strip of s.strips) {
      strip.hovered = strip.hitTest(Input.mouse.worldX, Input.mouse.worldY) && Input.mouse.inside && game.state === GameState.PLAYING;
    }
    // hazards
    if (game.session.levelIndex === 4) {
      ReactorHazardSystem.update(dt, game.clock, level, s.strips, s);
    } else if (game.session.levelIndex >= 2) {
      HazardSystem.update(dt, game.clock, level.getSections(), s.strips, s);
      HazardSystem.updateParticles(dt, s);
    }
    // pressure
    PressureSystem.update(dt, level);
    PressureSystem.updateFx(dt);
    // timers
    if (s.movePulse > 0) s.movePulse = Math.max(0, s.movePulse - dt);
    if (s.moveRefundFlash > 0) s.moveRefundFlash = Math.max(0, s.moveRefundFlash - dt);
    if (s.fractureFlash > 0) s.fractureFlash = Math.max(0, s.fractureFlash - dt);
    if (s.wrongLaneFlash > 0) s.wrongLaneFlash = Math.max(0, s.wrongLaneFlash - dt);
    if (s.fractureShake > 0) s.fractureShake = Math.max(0, s.fractureShake - dt);
  }

  function render() {
    const ctx = Renderer.ctx;
    const level = game.currentLevel;
    Renderer.beginWorld();
    // Phase 19: apply shake around world render
    const shake = Phase19.ScreenFx.getShakeOffset();
    ctx.save();
    ctx.translate(shake.x, shake.y);

    if (game.state === GameState.TITLE) {
      Environment.render(ctx, 0);
      renderTitle(ctx);
      ctx.restore();
      Renderer.beginScreen();
      Phase19.renderScreenFx(ctx);
      return;
    }

    Environment.render(ctx, game.session.temperature);

    // Sections / lanes frames
    if (level) {
      if (level.laneGroups && level.laneGroups.length) {
        const activeLane = game.session.activeLaneId;
        for (const lane of level.laneGroups) {
          const isActive = lane.id === activeLane;
          LaneVisuals.renderLaneFrame(ctx, lane, isActive, false, game.clock, level.config.laneHeaderHeight);
          LaneVisuals.renderLatchPointer(ctx, lane, lane.latch, isActive);
        }
      }
    }

    // Hazards
    if (game.session.levelIndex === 4) ReactorHazardSystem.renderZones(ctx, game.clock);
    else if (game.session.levelIndex >= 2) HazardSystem.renderZones(ctx, game.clock);

    // Strips
    if (level) {
      for (const strip of level.strips) strip.render(ctx);
    }

    // Tutorial highlights
    if (level && game.state === GameState.PLAYING) {
      const selected = game.session.strips[game.session.selectedStrip];
      for (const strip of level.strips) TutorialSystem.renderStripHighlight(ctx, strip);
      TutorialSystem.renderHintPanel(ctx, level);
      if (selected) {
        TutorialSystem.renderBendCallout(ctx, selected);
        TutorialSystem.renderMatchCallout(ctx, selected);
      }
    }

    // Pressure stabilize FX
    PressureSystem.renderStabilizeFx(ctx);

    // Legacy crack particles
    if (game.session.levelIndex >= 2 && game.session.levelIndex < 4) {
      HazardSystem.renderParticles(ctx, game.session);
    } else if (game.session.levelIndex === 4 && game.session.crackParticles) {
      ReactorHazardSystem._updateParticles(0, game.session);
      for (const p of game.session.crackParticles) {
        const a = clamp(p.life / p.maxLife, 0, 1);
        ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = p.color;
        ctx.shadowColor = p.color; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // Phase 19 world FX (strip glow, circuits, particles)
    Phase19.renderWorldFx(ctx);

    ctx.restore();

    // HUD (screen space)
    Renderer.beginScreen();
    if (game.state === GameState.PLAYING || game.state === GameState.PAUSED) {
      // HUD uses world coordinates in original; render in screen space scaled
      ctx.save();
      const s = Renderer.dpr * Renderer.scale;
      ctx.setTransform(s, 0, 0, s, Renderer.offsetX * Renderer.dpr, Renderer.offsetY * Renderer.dpr);
      HUDSystem.render(ctx, level);
      ctx.restore();
    }
    if (game.state === GameState.PAUSED) renderPause(ctx);
    if (game.state === GameState.GAME_OVER) renderGameOver(ctx);
    if (game.state === GameState.LEVEL_COMPLETE) renderLevelComplete(ctx);

    // Phase 19 screen FX (vignette, edge flash, settings)
    Phase19.renderScreenFx(ctx);
  }

  function renderTitle(ctx) {
    const c = CONFIG.colors;
    ctx.save();
    ctx.font = `700 52px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = c.ice; ctx.shadowColor = c.ice; ctx.shadowBlur = 24;
    ctx.fillText('FROST VALVE', CONFIG.world.width / 2, 260);
    ctx.shadowBlur = 0;
    ctx.font = `500 18px ${CONFIG.font}`; ctx.fillStyle = c.frost;
    ctx.fillText('Bimetallic Simulation', CONFIG.world.width / 2, 310);
    ctx.font = `600 14px ${CONFIG.font}`; ctx.fillStyle = c.targetMarker;
    ctx.fillText('PRESS ENTER TO START', CONFIG.world.width / 2, 420);
    ctx.font = `500 11px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230,245,251,0.55)';
    ctx.fillText('M = mute · [ ] = settings · A/D = bend · E/Space = latch', CONFIG.world.width / 2, 460);
    ctx.restore();
  }

  function renderPause(ctx) {
    const c = CONFIG.colors;
    ctx.save();
    ctx.fillStyle = 'rgba(5,13,22,0.7)'; ctx.fillRect(0, 0, CONFIG.world.width, CONFIG.world.height);
    ctx.font = `700 44px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = c.ice; ctx.fillText('PAUSED', CONFIG.world.width / 2, 320);
    ctx.font = `500 16px ${CONFIG.font}`; ctx.fillStyle = c.frost;
    ctx.fillText('Press ESC or P to resume', CONFIG.world.width / 2, 370);
    ctx.restore();
  }

  function renderGameOver(ctx) {
    const c = CONFIG.colors; const s = game.session;
    ctx.save();
    ctx.fillStyle = 'rgba(5,13,22,0.82)'; ctx.fillRect(0, 0, CONFIG.world.width, CONFIG.world.height);
    ctx.font = `700 44px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = c.mismatchRed; ctx.fillText('GAME OVER', CONFIG.world.width / 2, 300);
    ctx.font = `500 16px ${CONFIG.font}`; ctx.fillStyle = c.frost;
    let reason = 'Out of moves';
    if (s.gameOverReason === 'fracture_limit') reason = 'Fracture limit reached';
    else if (s.gameOverReason === 'time_up') reason = 'Time expired';
    ctx.fillText(reason, CONFIG.world.width / 2, 350);
    ctx.font = `600 14px ${CONFIG.font}`; ctx.fillStyle = c.targetMarker;
    ctx.fillText('Press ENTER or R to restart', CONFIG.world.width / 2, 420);
    ctx.restore();
  }

  function renderLevelComplete(ctx) {
    const c = CONFIG.colors;
    ctx.save();
    ctx.fillStyle = 'rgba(5,13,22,0.78)'; ctx.fillRect(0, 0, CONFIG.world.width, CONFIG.world.height);
    ctx.font = `700 44px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = c.completeGreen; ctx.shadowColor = c.completeGreenGlow; ctx.shadowBlur = 24;
    ctx.fillText('LEVEL COMPLETE', CONFIG.world.width / 2, 300);
    ctx.shadowBlur = 0;
    ctx.font = `500 16px ${CONFIG.font}`; ctx.fillStyle = c.frost;
    ctx.fillText('Press ENTER to continue', CONFIG.world.width / 2, 360);
    ctx.restore();
  }

  /* ---- Main loop ------------------------------------------------------- */

  let lastTime = 0, accumulator = 0;

  function frame(now) {
    if (!lastTime) lastTime = now;
    let dt = (now - lastTime) / 1000;
    lastTime = now;
    if (dt > CONFIG.maxFrame) dt = CONFIG.maxFrame;
    game.fps = dt > 0 ? 1 / dt : 0;
    game.clock += dt;

    // P19 freeze-frame gate
    if (Phase19.ScreenFx.freeze > 0) {
      Phase19.update(dt);
      render();
      Input.endStep();
      requestAnimationFrame(frame);
      return;
    }

    Environment.update(dt);
    Phase19.update(dt);

    if (game.state === GameState.PLAYING) {
      updatePlaying(dt);
    } else if (game.state === GameState.TITLE) {
      // idle
    }

    render();
    Input.endStep();
    requestAnimationFrame(frame);
  }

  /* ---- Boot ------------------------------------------------------------ */

  function boot() {
    const canvas = document.getElementById('game') || document.querySelector('canvas');
    if (!canvas) { console.error('Frost Valve: canvas not found'); return; }
    dom.canvas = canvas;
    Renderer.init(canvas);
    Environment.seed();
    bindInput();
    Phase19.init();
    setState(GameState.TITLE);
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  /* ------------------------------------------------------------------------
     13. SELF-TESTS (lightweight, run in console)
     ------------------------------------------------------------------------ */

  window.__frostValveSelfTest = function () {
    const results = [];
    const ok = (name, cond) => results.push({ name, pass: !!cond });
    // HeatCalc
    ok('heat roundtrip', Math.abs(HeatCalc.heatToStep(HeatCalc.stepToHeat(4)) - 4) <= 1);
    ok('temp roundtrip', Math.abs(HeatCalc.heatToTemp(HeatCalc.tempToHeat(60)) - 60) <= 1);
    // Pool cap
    ok('particle pool capped', Phase19.ParticlePool.items.length === Phase19.ParticlePool.MAX);
    // Settings persistence
    const before = Phase19.Settings.data.muted;
    Phase19.Settings.toggleMute();
    ok('mute toggles', Phase19.Settings.data.muted === !before);
    Phase19.Settings.toggleMute();
    // Audio lazy init
    ok('audio engine exists', typeof Phase19.AudioEngine.ensure === 'function');
    // SFX no-throw when muted
    Phase19.Settings.data.muted = true;
    let threw = false;
    try { Phase19.Sfx.exactMatch(); Phase19.Sfx.victory(); Phase19.Sfx.failure(); } catch { threw = true; }
    ok('sfx silent when muted', !threw);
    Phase19.Settings.data.muted = before;
    console.table(results);
    return results.every(r => r.pass);
  };

  // Expose debug handles
  window.__frostValve = { game, Phase19, Renderer, HazardSystem, ReactorHazardSystem, PressureSystem, HUDSystem };

})();
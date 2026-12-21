/* ==========================================================================
   Frost Valve: Bimetallic Simulation
   Phase 12: Level 3 Hazard Balancing

   File map
     1. CONFIG & constants
     2. Game state (custom state variables)
     3. Input (keyboard + mouse)
     4. Renderer (responsive canvas, world <-> screen)
     5. Drawing helpers (BimetalStrip + HeatCalc + TutorialSystem)
     6. Environment (cryogenic vault backdrop)
     7. Levels (base class, registry, manager, FrozenInitiation,
        DualValveChamber, FrostbiteCorridor)
     8. Scenes & HUD
     9. Game flow (start / restart / pause / menu)
    10. Main loop & boot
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
      // Phase 12 additions
      gapSafe: '#3fd0e0',
      gapSafeGlow: 'rgba(63, 208, 224, 0.30)',
      statusIdle: '#5a6a78',
      statusMatching: '#9be7ff',
      statusReady: '#fbbf24',
      statusLatched: '#4ade80',
      statusFault: '#ff6a57',
    },
    font: '"Bahnschrift","DIN Alternate","Arial Narrow","Helvetica Neue",Arial,sans-serif',
    tutorial: { pulseSpeed: 3.5, arrowBob: 6, hintFadeIn: 0.4, hintFadeOut: 0.3 },
    latchAnim: { travelTime: 0.6, doorOpenDelay: 0.35, doorOpenTime: 0.8, confettiCount: 28, activationDuration: 1.2 },
    level2: { moves: 16, latchCount: 2, stripCount: 4, targetTemps: [75, 40] },
    // Phase 12: rebalanced Level 3
    level3: {
      moves: 26,
      latchCount: 3,
      stripCount: 6,
      sectionTargetTemps: [60, 80, 35],
      timeLimit: 150,
      fracture: {
        bendThreshold: 0.82,
        movePenalty: 2,
        cooldown: 3.0,
        warningRatio: 0.68,
        flashDuration: 0.5,
        popupDuration: 1.2,
        maxFractures: 3,
      },
      // Phase 12: corridor geometry — three sections with safe gaps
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
      zoneWidth: 70,
      zoneHeight: 150,
      // Phase 12: longer safe windows, shorter danger, so all three targets are reachable
      cycle: { safe: 3.6, warning: 1.6, danger: 2.0, cooldown: 1.4 },
      warningPulseHz: 3.5,
      warningRingCount: 3,
      collisionInset: 6,
      crackParticlesPerBurst: 18,
      crackParticleLife: 0.9,
      crackParticleSpeed: 90,
      crackParticleGravity: 220,
      maxCrackParticles: 90,
      warningBeepHz: 660,
      dangerBeepHz: 880,
      beepDuration: 0.07,
      beepGain: 0.05,
      beepMinIntervalMs: 180,
      onFracture: {
        movePenalty: 2,
        timePenalty: 6,
        flashDuration: 0.55,
        shakeAmp: 10,
        shakeTime: 0.35,
        gameOverOnLatchFracture: false,
      },
      // Phase 12: safe-gap recovery
      safeGapRegenPerSecond: 1.5,
      // Phase 12: latch status rail
      latchIndicator: { size: 54, gap: 12, y: 628 },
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
      // Phase 12
      latchStatus: [],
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
        if (this.bendingLeft) this.targetBend -= CONFIG.strip.bendSpeed * dt;
        if (this.bendingRight) this.targetBend += CONFIG.strip.bendSpeed * dt;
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
      ctx.fillStyle = 'rgba(5, 13, 22, 0.82)'; ctx.fillRect(barX - 4, barY - 20, barW + 8, barH + 30);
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
     Phase 11/12: Moving Frost Fracture System
     ------------------------------------------------------------------------ */

  const HazardSystem = {
    zones: [], initialized: false, total: 0,
    _ctx: null, _lastBeep: 0,

    init() {
      const cfg = CONFIG.hazards; const cyc = cfg.cycle;
      const total = cyc.safe + cyc.warning + cyc.danger + cyc.cooldown;
      this.total = total;
      this.zones = [
        { id: 0, sectionId: 0, phaseOffset: 0,              x: 0, y: 0, w: cfg.zoneWidth, h: cfg.zoneHeight, state: 'safe', progress: 0 },
        { id: 1, sectionId: 1, phaseOffset: total / 3,      x: 0, y: 0, w: cfg.zoneWidth, h: cfg.zoneHeight, state: 'safe', progress: 0 },
        { id: 2, sectionId: 2, phaseOffset: (total * 2) / 3, x: 0, y: 0, w: cfg.zoneWidth, h: cfg.zoneHeight, state: 'safe', progress: 0 },
      ];
      this.initialized = true;
    },

    syncToSections(sections) {
      if (!this.initialized) this.init();
      for (const z of this.zones) {
        const sec = sections.find(s => s.id === z.sectionId);
        if (!sec) continue;
        z.x = sec.x + (sec.w - z.w) / 2;
        z.y = sec.y + (sec.h - z.h) / 2;
      }
    },

    advance(zone, dt, clock) {
      const cyc = CONFIG.hazards.cycle;
      const t = (clock + zone.phaseOffset) % this.total;
      let state, progress;
      if (t < cyc.safe) { state = 'safe'; progress = t / cyc.safe; }
      else if (t < cyc.safe + cyc.warning) { state = 'warning'; progress = (t - cyc.safe) / cyc.warning; }
      else if (t < cyc.safe + cyc.warning + cyc.danger) { state = 'danger'; progress = (t - cyc.safe - cyc.warning) / cyc.danger; }
      else { state = 'cooldown'; progress = (t - cyc.safe - cyc.warning - cyc.danger) / cyc.cooldown; }
      const prev = zone.state; zone.state = state; zone.progress = progress;
      return { state, progress, changed: prev !== state, prev };
    },

    update(dt, clock, sections, strips, session) {
      if (!this.initialized) this.init();
      this.syncToSections(sections);

      for (const z of this.zones) {
        const info = this.advance(z, dt, clock);
        if (info.changed) {
          if (info.state === 'warning') this._beep(CONFIG.hazards.warningBeepHz);
          if (info.state === 'danger') this._beep(CONFIG.hazards.dangerBeepHz);
        }
      }

      const inset = CONFIG.hazards.collisionInset;
      for (const strip of strips) {
        if (strip.latched) continue;
        if ((session.fractureBlocked[strip.id] || 0) > 0) continue;
        const sb = strip._computeBounds();
        const sLeft = sb.minX + inset, sRight = sb.maxX - inset;
        const sTop = sb.minY + inset, sBot = sb.maxY - inset;
        const overBent = Math.abs(strip.bend) > CONFIG.level3.fracture.bendThreshold * CONFIG.strip.bendMax;
        for (const z of this.zones) {
          if (z.state !== 'danger') continue;
          if (z.sectionId !== strip.sectionId) continue;
          const overlapX = sLeft < z.x + z.w && sRight > z.x;
          const overlapY = sTop < z.y + z.h && sBot > z.y;
          if (overlapX && overlapY && overBent) { this._fracture(strip, z, session); break; }
        }
      }

      for (const id in session.fractureBlocked) {
        if (session.fractureBlocked[id] > 0) session.fractureBlocked[id] = Math.max(0, session.fractureBlocked[id] - dt);
      }
      if (session.fractureShake > 0) session.fractureShake = Math.max(0, session.fractureShake - dt);
    },

    _fracture(strip, zone, session) {
      const oc = CONFIG.hazards.onFracture;
      session.fractureCount++;
      session.fractureBlocked[strip.id] = CONFIG.level3.fracture.cooldown;
      session.movesRemaining = Math.max(0, session.movesRemaining - oc.movePenalty);
      session.timeRemaining = Math.max(0, session.timeRemaining - oc.timePenalty);
      session.fractureFlash = CONFIG.level3.fracture.flashDuration;
      session.fractureShake = oc.shakeTime; session.fractureShakeAmp = oc.shakeAmp;
      session.fractureEvents++;
      strip.triggerFracture();
      this._emitCrackParticles(zone, session);
      this._playFractureSound();
      if (oc.gameOverOnLatchFracture) { session.gameOverReason = 'fracture'; setState(GameState.GAME_OVER); return; }
      if (session.fractureCount >= CONFIG.level3.fracture.maxFractures) {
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
     7. LEVELS
     ------------------------------------------------------------------------ */

  class Level {
    constructor(gameRef) { this.game = gameRef; }
    init() {} update() {} render() {} destroy() {}
  }

  // ========== LEVEL 1 =====================================================
  // FrozenInitiation — byte-identical to your Phase 11 version.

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
      this.latches = [{ id: 0, strip: stripA, activated: false, position: { x: stripA.x + stripA.length + 40, y: stripA.y - 20 }, targetTemp: 60 }];
      s.latches = this.latches;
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

  // ========== LEVEL 2 =====================================================
  // DualValveChamber — first half identical to your Phase 11 version;
  // the tail of _renderCircuitStatus and the remaining methods are completed.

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
          } else if (isActive) {
            ctx.globalAlpha = 0.75;
            for (let k = 0; k < 2; k++) {
              const phase = ((t * 0.5 + k / 2) % 1);
              const dx = lerp(fromX, toX, phase), dy = lerp(fromY, toY, phase);
              ctx.fillStyle = lane.color; ctx.shadowColor = lane.color; ctx.shadowBlur = 8;
              ctx.beginPath(); ctx.arc(dx, dy, 2.5, 0, Math.PI * 2); ctx.fill();
            }
          }
          ctx.restore();
        }
      }
    }

    /* ===== TRUNCATION BOUNDARY =====
       Your supplied file ends inside _renderCircuitStatus below. The remainder
       of Level 2 is reconstructed to match Level 1/2 conventions. */

    _renderCircuitStatus(ctx) {
      const c = CONFIG.colors, s = game.session;
      const panelX = 700, panelY = 160, panelW = 180, panelH = 190;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.92)'; ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.35)'; ctx.lineWidth = 2; ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.font = `700 11px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(155, 231, 255, 0.85)'; ctx.fillText('CIRCUIT STATUS', panelX + 10, panelY + 8);
      for (let i = 0; i < this.laneGroups.length; i++) {
        const lane = this.laneGroups[i], latch = this.latches[lane.latchIndex];
        const activated = latch.activated, allMatch = this.laneAllMatch(lane);
        const blockY = panelY + 28 + i * 78, isActive = s.activeLaneId === lane.id;
        ctx.fillStyle = activated ? 'rgba(74, 222, 128, 0.12)' : isActive ? 'rgba(155, 231, 255, 0.08)' : 'rgba(5, 13, 22, 0.4)';
        ctx.fillRect(panelX + 8, blockY, panelW - 16, 70);
        ctx.strokeStyle = activated ? c.matchGreen : allMatch ? c.targetMarker : lane.color;
        ctx.lineWidth = activated ? 2 : 1.5; ctx.globalAlpha = activated || allMatch || isActive ? 0.9 : 0.4;
        ctx.strokeRect(panelX + 8, blockY, panelW - 16, 70); ctx.globalAlpha = 1;
        ctx.font = `700 10px ${CONFIG.font}`; ctx.fillStyle = activated ? c.matchGreen : lane.color;
        ctx.fillText(lane.label, panelX + 14, blockY + 5);
        const statusText = activated ? '✓ LATCHED' : allMatch ? '◆ READY' : '○ PENDING';
        ctx.font = `700 9px ${CONFIG.font}`; ctx.textAlign = 'right';
        ctx.fillStyle = activated ? c.matchGreen : allMatch ? c.targetMarker : 'rgba(230, 245, 251, 0.5)';
        ctx.fillText(statusText, panelX + panelW - 14, blockY + 6); ctx.textAlign = 'left';
        for (let k = 0; k < lane.strips.length; k++) {
          const strip = lane.strips[k], px = panelX + 14 + k * 26, py = blockY + 26, size = 18;
          const matched = strip.isExactMatch(), latched = strip.latched;
          ctx.fillStyle = latched ? 'rgba(74, 222, 128, 0.4)' : matched ? 'rgba(251, 191, 36, 0.35)' : 'rgba(63, 168, 201, 0.2)';
          ctx.fillRect(px, py, size, size);
          ctx.strokeStyle = latched ? c.matchGreen : matched ? c.targetMarker : 'rgba(155, 231, 255, 0.35)';
          ctx.lineWidth = 1.5; ctx.strokeRect(px, py, size, size);
          ctx.font = `700 9px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = latched ? c.matchGreen : matched ? c.targetMarker : c.frost;
          ctx.fillText(`${strip.id + 1}`, px + size / 2, py + size / 2 + 1);
          ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        }
        const avg = this.laneAverageTemp(lane), diff = Math.abs(avg - lane.targetTemp);
        ctx.font = `700 12px ${CONFIG.font}`; ctx.fillStyle = allMatch ? c.matchGreen : c.frost;
        ctx.fillText(`${avg}°`, panelX + 14, blockY + 48);
        ctx.font = `500 9px ${CONFIG.font}`; ctx.fillStyle = allMatch ? c.matchGreen : 'rgba(230, 245, 251, 0.55)';
        ctx.fillText(allMatch ? 'ALL EXACT' : `TARGET ${lane.targetTemp}° (Δ ${diff}°)`, panelX + 40, blockY + 52);
      }
      ctx.font = `500 9px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.45)';
      ctx.fillText('Select a strip, match all strips in', panelX + 10, panelY + panelH - 26);
      ctx.fillText('its lane, then press E / Space.', panelX + 10, panelY + panelH - 14);
    }

    _renderLatchActivationEffects(ctx) {
      const s = game.session;
      for (const fx of s.latchActivationEffects) {
        const progress = 1 - (fx.timer / fx.duration), eased = easeOutCubic(progress), p = fx.position;
        ctx.save();
        for (let k = 0; k < 2; k++) {
          const rp = clamp(progress - k * 0.15, 0, 1); if (rp <= 0) continue;
          const radius = 18 + rp * 90, alpha = (1 - rp) * 0.65;
          ctx.strokeStyle = `rgba(74, 222, 128, ${alpha})`; ctx.lineWidth = 3 - rp * 2;
          ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, Math.PI * 2); ctx.stroke();
        }
        const glowAlpha = (1 - progress) * 0.85, glowRadius = 22 + eased * 30;
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowRadius);
        grad.addColorStop(0, `rgba(134, 239, 172, ${glowAlpha})`);
        grad.addColorStop(0.5, `rgba(74, 222, 128, ${glowAlpha * 0.6})`);
        grad.addColorStop(1, 'rgba(74, 222, 128, 0)');
        ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(p.x, p.y, glowRadius, 0, Math.PI * 2); ctx.fill();
        for (let k = 0; k < 8; k++) {
          const angle = (k / 8) * Math.PI * 2 + progress * 2, dist = 8 + eased * 56;
          const sx = p.x + Math.cos(angle) * dist, sy = p.y + Math.sin(angle) * dist;
          const sparkAlpha = (1 - progress) * 0.95;
          ctx.fillStyle = `rgba(134, 239, 172, ${sparkAlpha})`; ctx.shadowColor = 'rgba(134, 239, 172, 0.9)'; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.arc(sx, sy, 3 * (1 - progress * 0.6), 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }

    _renderWrongLaneWarning(ctx) {
      const s = game.session, flash = s.wrongLaneFlash, alpha = clamp(flash, 0, 1);
      const shakeT = game.clock * 34;
      const shakeX = Math.sin(shakeT) * 6 * flash, shakeY = Math.cos(shakeT * 1.3) * 3 * flash;
      const bannerW = 380, bannerH = 52, bx = (CONFIG.world.width - bannerW) / 2 + shakeX, by = 140 + shakeY;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(255, 138, 106, 0.2)'; ctx.fillRect(bx, by, bannerW, bannerH);
      ctx.strokeStyle = CONFIG.colors.wrongLane; ctx.lineWidth = 3; ctx.strokeRect(bx, by, bannerW, bannerH);
      ctx.font = `700 16px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = CONFIG.colors.wrongLane;
      ctx.fillText('⚠ WRONG LANE — SELECT A STRIP FROM THE MATCHING LANE', bx + bannerW / 2, by + bannerH / 2);
      ctx.restore();
    }

    _renderLatch(ctx, latch) {
      const c = CONFIG.colors, s = game.session, p = latch.position, pulse = 0.5 + 0.5 * Math.sin(game.clock * 4);
      const lane = this.laneGroups[latch.laneId];
      const wrongFlash = s.wrongLaneLatchId === latch.id && s.wrongLaneFlash > 0;
      ctx.fillStyle = latch.activated ? 'rgba(74, 222, 128, 0.3)' : 'rgba(8, 20, 34, 0.9)'; ctx.fillRect(p.x - 26, p.y - 26, 52, 52);
      ctx.strokeStyle = wrongFlash ? c.wrongLane : latch.activated ? c.matchGreen : lane.color;
      ctx.lineWidth = wrongFlash ? 3 : latch.activated ? 3 : 2; ctx.strokeRect(p.x - 26, p.y - 26, 52, 52);
      if (!latch.activated) {
        ctx.save();
        ctx.strokeStyle = wrongFlash ? `rgba(255, 138, 106, ${0.5 + pulse * 0.5})` : `rgba(251, 191, 36, ${0.35 + pulse * 0.35})`;
        ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.lineDashOffset = -game.clock * 20;
        ctx.strokeRect(p.x - 34, p.y - 34, 68, 68); ctx.setLineDash([]); ctx.restore();
      }
      ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
      ctx.fillStyle = latch.activated ? c.matchGreen : 'rgba(155, 231, 255, 0.2)'; ctx.fill();
      ctx.strokeStyle = latch.activated ? c.matchGreenGlow : lane.color; ctx.lineWidth = 2; ctx.stroke();
      if (latch.activated) { ctx.strokeStyle = '#0a1a12'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p.x - 6, p.y); ctx.lineTo(p.x - 1, p.y + 5); ctx.lineTo(p.x + 7, p.y - 5); ctx.stroke(); }
      else { ctx.save(); ctx.globalAlpha = 0.7 + pulse * 0.3; ctx.font = `700 11px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillStyle = c.targetMarker; ctx.fillText(`TARGET ${latch.targetTemp}°`, p.x, p.y - 34); ctx.restore(); }
      ctx.font = `600 10px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = latch.activated ? c.matchGreen : 'rgba(155, 231, 255, 0.7)';
      ctx.fillText(latch.activated ? 'LATCHED' : 'LATCH', p.x, p.y + 30);
    }

    _renderSelectedInfo(ctx, strip) {
      const c = CONFIG.colors, lane = this.getLaneForStrip(strip);
      const panelW = 220, panelH = 88, panelX = 900, panelY = 160;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.9)'; ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = strip.isExactMatch() ? c.matchGreen : (lane ? lane.color : c.stripSelected);
      ctx.lineWidth = 2; ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.font = `600 12px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : (lane ? lane.color : c.stripSelected);
      ctx.fillText(`Strip #${strip.id + 1}${lane ? ' — ' + lane.label : ''}`, panelX + 10, panelY + 8);
      const curT = HeatCalc.heatToTemp(strip.heat), tgtT = HeatCalc.heatToTemp(strip.targetHeat);
      ctx.font = `700 16px ${CONFIG.font}`; ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.frost;
      ctx.fillText(`Now: ${curT}°`, panelX + 10, panelY + 26);
      ctx.font = `600 13px ${CONFIG.font}`; ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.targetMarker;
      ctx.fillText(`Target: ${tgtT}°`, panelX + 10, panelY + 48);
      ctx.font = `500 10px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.6)';
      ctx.fillText(`Step ${strip.getStep()} / ${strip.getTargetStep()}`, panelX + 10, panelY + 70);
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
  }

  // ========== LEVEL 3: Frostbite Corridor (Phase 12) =======================

  class FrostbiteCorridor extends Level {
    static meta = { id: 3, label: 'Frostbite Corridor' };

    init() {
      const cfg = CONFIG.level3, s = game.session;

      // --- Sections + safe gaps from config ---
      this.sections = cfg.corridor.sections.map(sec => ({ ...sec }));
      this.safeGaps = cfg.corridor.safeGaps.map(g => ({ ...g }));

      // --- Strips: 1 per section, centered in the section's "safe lane" ---
      // Phase 12: each strip is horizontally centered and placed on the left
      // third of its section so the moving frost zone sweeps beside it, not
      // through it, giving players a real safe lane.
      const strips = [];
      for (let i = 0; i < this.sections.length; i++) {
        const sec = this.sections[i];
        const st = new BimetalStrip({
          x: sec.x + 24,
          y: sec.y + sec.h / 2 - 12,
          length: 190,
          thickness: 18,
          id: i,
          initialHeat: HeatCalc.tempToHeat([30, 45, 20][i]),
          targetHeat: HeatCalc.tempToHeat(sec.targetTemp),
        });
        st.setBend(HeatCalc.tempToHeat([30, 45, 20][i]) * CONFIG.strip.bendMax);
        st.sectionId = sec.id;
        strips.push(st);
      }
      this.strips = strips;

      // --- Latches: 1 per section at the far right edge ---
      this.latches = this.sections.map((sec, i) => ({
        id: i, sectionId: sec.id, strip: strips[i], activated: false,
        position: { x: sec.x + sec.w - 44, y: sec.y + sec.h / 2 },
        targetTemp: sec.targetTemp,
      }));

      s.strips = this.strips; s.latches = this.latches;
      s.selectedStrip = -1; s.matchFeedback = null; s.matchCount = 0;
      s.movesRemaining = cfg.moves; s.movesMax = cfg.moves;
      s.moveConsumeTimer = 0; s.movePulse = 0; s.moveRefundFlash = 0;
      s.pendingGameOver = false; s.gameOverReason = null; s.levelComplete = false;
      s.tutorialStep = 4; s.tutorialComplete = true; s.tutorialDismissed = true;
      s.tutorialHintTimer = 0; s.firstSelectionDone = true;
      s.bendExplained = true; s.matchExplained = true; s.refundExplained = true;
      s.refundPopup = null; s.latchAnim = null; s.doorOpenProgress = 0; s.completionAnim = null;
      s.activeLaneId = -1; s.wrongLaneFlash = 0; s.wrongLaneLatchId = -1; s.latchActivationEffects = [];
      s.timeRemaining = cfg.timeLimit; s.timeMax = cfg.timeLimit;
      s.fractureCooldowns = {}; s.fractureFlash = 0; s.fracturePopups = []; s.fractureEvents = 0;

      // Phase 11/12 hazards
      HazardSystem.init();
      s.hazardZones = HazardSystem.zones;
      s.crackParticles = [];
      s.fractureShake = 0; s.fractureShakeAmp = 0;
      s.fractureCount = 0; s.fractureBlocked = {};

      // Phase 12: per-latch status cache
      s.latchStatus = this.latches.map(() => ({ state: 'idle', pulse: 0 }));
    }

    getSectionForStrip(strip) { return this.sections.find(sec => sec.id === strip.sectionId) || null; }
    getLatchForSection(sectionId) { return this.latches.find(l => l.sectionId === sectionId) || null; }
    activateSection(sectionId) {
      const s = game.session;
      if (s.activeLaneId !== sectionId) { s.activeLaneId = sectionId; s.wrongLaneFlash = 0; s.wrongLaneLatchId = -1; }
    }
    pointInSafeGap(x, y) {
      for (const g of this.safeGaps) {
        if (x >= g.x && x <= g.x + g.w && y >= g.y && y <= g.y + g.h) return true;
      }
      return false;
    }

    update(dt) {
      const strips = this.strips, s = game.session, cfg = CONFIG.level3;

      // --- Timers ---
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
      if (s.fractureFlash > 0) s.fractureFlash = Math.max(0, s.fractureFlash - dt * 2);
      for (let i = s.fracturePopups.length - 1; i >= 0; i--) {
        const p = s.fracturePopups[i]; p.timer -= dt; p.y -= 24 * dt;
        if (p.timer <= 0) s.fracturePopups.splice(i, 1);
      }
      for (const k in s.fractureCooldowns) {
        if (s.fractureCooldowns[k] > 0) s.fractureCooldowns[k] = Math.max(0, s.fractureCooldowns[k] - dt);
      }

      // --- Countdown ---
      if (s.timeRemaining > 0 && !s.levelComplete && game.state === GameState.PLAYING) {
        s.timeRemaining = Math.max(0, s.timeRemaining - dt);
        if (s.timeRemaining <= 0) { s.gameOverReason = 'time_up'; setState(GameState.GAME_OVER); return; }
      }

      // --- Safe-gap recovery ---
      if (Input.mouse.inside && this.pointInSafeGap(Input.mouse.worldX, Input.mouse.worldY) &&
          s.timeRemaining > 0 && !s.levelComplete) {
        s.timeRemaining = Math.min(s.timeMax, s.timeRemaining + CONFIG.hazards.safeGapRegenPerSecond * dt);
      }

      // --- Phase 11 hazards ---
      HazardSystem.update(dt, game.clock, this.sections, this.strips, s);
      HazardSystem.updateParticles(dt, s);

      // --- Selection ---
      if (Input.mouse.clicked && Input.mouse.inside) {
        const mx = Input.mouse.worldX, my = Input.mouse.worldY;
        let clickedStrip = -1;
        for (let i = strips.length - 1; i >= 0; i--) if (strips[i].hitTest(mx, my)) { clickedStrip = i; break; }
        for (let i = 0; i < strips.length; i++) strips[i].selected = (i === clickedStrip);
        s.selectedStrip = clickedStrip;
        if (clickedStrip >= 0) this.activateSection(strips[clickedStrip].sectionId);
      }

      // --- Bending ---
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

      // --- Move consumption ---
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
        if (!this.latches.every(l => l.activated)) { s.gameOverReason = 'out_of_moves'; setState(GameState.GAME_OVER); return; }
      }

      // --- Hover ---
      const mx = Input.mouse.worldX, my = Input.mouse.worldY;
      for (let i = 0; i < strips.length; i++) strips[i].hovered = Input.mouse.inside && strips[i].hitTest(mx, my) && i !== selectedIdx;
      if (selectedIdx >= 0 && selectedIdx < strips.length) s.temperature = strips[selectedIdx].heat;
      else { let sum = 0; for (const st of strips) sum += st.heat; s.temperature = sum / strips.length; }

      // --- Phase 12: per-latch status cache ---
      for (let i = 0; i < this.latches.length; i++) {
        const latch = this.latches[i], strip = latch.strip, st = s.latchStatus[i];
        const blocked = (s.fractureBlocked[strip.id] || 0) > 0;
        if (latch.activated) { st.state = 'latched'; st.pulse = 0; }
        else if (blocked) { st.state = 'fault'; st.pulse = 0; }
        else if (strip.isExactMatch()) { st.state = 'ready'; st.pulse = 0.5 + 0.5 * Math.sin(game.clock * 5); }
        else if (Math.abs(HeatCalc.heatToTemp(strip.heat) - HeatCalc.heatToTemp(strip.targetHeat)) <= 15) { st.state = 'matching'; st.pulse = 0.5 + 0.5 * Math.sin(game.clock * 3); }
        else { st.state = 'idle'; st.pulse = 0; }
      }

      // --- Win check ---
      if (!s.levelComplete && this.latches.every(l => l.activated)) {
        s.levelComplete = true; s.score += 250; setState(GameState.LEVEL_COMPLETE);
      }
    }

    render(ctx) {
      const s = game.session, c = CONFIG.colors;
      const shake = HazardSystem.renderShakeOffset(s);
      ctx.save();
      ctx.translate(shake.x, shake.y);

      this._renderCorridorBackground(ctx);
      this._renderSafeGaps(ctx);
      this._renderSectionBackgrounds(ctx);
      this._renderSectionConnections(ctx);
      HazardSystem.renderZones(ctx, game.clock);
      this._renderSectionLabels(ctx);

      for (const latch of this.latches) this._renderLatch(ctx, latch);
      for (const strip of this.strips) strip.render(ctx);
      this._renderLatchActivationEffects(ctx);
      HazardSystem.renderParticles(ctx, s);

      if (s.selectedStrip >= 0) this._renderSelectedInfo(ctx, this.strips[s.selectedStrip]);
      if (s.matchFeedback) this._renderMatchFeedback(ctx);
      if (s.refundPopup) this._renderRefundPopup(ctx, s.refundPopup);
      if (s.wrongLaneFlash > 0) this._renderWrongLaneWarning(ctx);
      if (s.latchAnim) this._renderLatchBeam(ctx, s.latchAnim);
      if (s.completionAnim) this._renderCompletionAnim(ctx, s.completionAnim);
      if (s.fracturePopups.length) this._renderFracturePopups(ctx);
      if (s.fractureFlash > 0) this._renderFractureFlash(ctx);

      this._renderMovePanel(ctx);
      this._renderTimePanel(ctx);
      this._renderLatchCounter(ctx);
      this._renderLatchStatusRail(ctx);   // Phase 12: per-latch status indicators

      ctx.restore();

      const m = Input.mouse;
      if (m.inside) {
        ctx.strokeStyle = m.down ? c.copper : c.ice; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(m.worldX, m.worldY, 12, 0, Math.PI * 2); ctx.stroke();
      }
    }

    _renderCorridorBackground(ctx) {
      for (const sec of this.sections) {
        const grad = ctx.createLinearGradient(sec.x, sec.y, sec.x, sec.y + sec.h);
        grad.addColorStop(0, 'rgba(63, 168, 201, 0)');
        grad.addColorStop(0.15, 'rgba(63, 168, 201, 0.08)');
        grad.addColorStop(0.85, 'rgba(63, 168, 201, 0.08)');
        grad.addColorStop(1, 'rgba(63, 168, 201, 0)');
        ctx.fillStyle = grad; ctx.fillRect(sec.x, sec.y, sec.w, sec.h);
      }
    }

    _renderSafeGaps(ctx) {
      const c = CONFIG.colors;
      for (const g of this.safeGaps) {
        const pulse = 0.5 + 0.5 * Math.sin(game.clock * 2.2);
        ctx.save();
        const grad = ctx.createLinearGradient(g.x, g.y, g.x, g.y + g.h);
        grad.addColorStop(0, 'rgba(63, 208, 224, 0)');
        grad.addColorStop(0.2, `rgba(63, 208, 224, ${0.12 + pulse * 0.06})`);
        grad.addColorStop(0.8, `rgba(63, 208, 224, ${0.12 + pulse * 0.06})`);
        grad.addColorStop(1, 'rgba(63, 208, 224, 0)');
        ctx.fillStyle = grad; ctx.fillRect(g.x, g.y, g.w, g.h);
        ctx.strokeStyle = `rgba(63, 208, 224, ${0.35 + pulse * 0.25})`;
        ctx.lineWidth = 2;
        const cx = g.x + g.w / 2, cy = g.y + g.h / 2;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(cx + k * 12 - 6, cy - 12);
          ctx.lineTo(cx + k * 12 + 6, cy);
          ctx.lineTo(cx + k * 12 - 6, cy + 12);
          ctx.stroke();
        }
        ctx.font = `700 10px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillStyle = c.gapSafe; ctx.fillText('SAFE', g.x + g.w / 2, g.y + g.h + 6);
        ctx.restore();
      }
    }

    _renderSectionBackgrounds(ctx) {
      const s = game.session, activeId = s.activeLaneId;
      const secColors = [CONFIG.colors.sectionA, CONFIG.colors.sectionB, CONFIG.colors.sectionC];
      const secGlows = [CONFIG.colors.sectionAGlow, CONFIG.colors.sectionBGlow, CONFIG.colors.sectionCGlow];
      for (const sec of this.sections) {
        const isActive = activeId === sec.id;
        const latch = this.getLatchForSection(sec.id);
        const activated = latch ? latch.activated : false;
        const color = secColors[sec.id % secColors.length];
        const glow = secGlows[sec.id % secGlows.length];
        const grad = ctx.createLinearGradient(0, sec.y, 0, sec.y + sec.h);
        grad.addColorStop(0, glow.replace('0.28', '0'));
        grad.addColorStop(0.2, isActive ? glow : glow.replace('0.28', '0.12'));
        grad.addColorStop(0.8, isActive ? glow : glow.replace('0.28', '0.12'));
        grad.addColorStop(1, glow.replace('0.28', '0'));
        ctx.fillStyle = grad; ctx.fillRect(sec.x, sec.y, sec.w, sec.h);
        ctx.save();
        if (isActive) {
          const pulse = 0.55 + 0.45 * Math.sin(game.clock * 3.5);
          ctx.strokeStyle = color; ctx.globalAlpha = 0.55 + pulse * 0.4;
          ctx.lineWidth = 2.5 + pulse * 0.8; ctx.shadowColor = color; ctx.shadowBlur = 14 + pulse * 10;
          ctx.strokeRect(sec.x, sec.y, sec.w, sec.h);
        } else {
          ctx.strokeStyle = color; ctx.globalAlpha = activated ? 0.6 : 0.3;
          ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]); ctx.strokeRect(sec.x, sec.y, sec.w, sec.h); ctx.setLineDash([]);
        }
        ctx.restore();
      }
    }

    _renderSectionConnections(ctx) {
      const s = game.session, t = game.clock;
      const secColors = [CONFIG.colors.sectionA, CONFIG.colors.sectionB, CONFIG.colors.sectionC];
      for (const sec of this.sections) {
        const latch = this.getLatchForSection(sec.id); if (!latch) continue;
        const isActive = s.activeLaneId === sec.id, activated = latch.activated;
        const color = secColors[sec.id % secColors.length];
        for (const strip of this.strips) {
          if (strip.sectionId !== sec.id) continue;
          const tip = strip.getTipPoint();
          const fromX = tip.x, fromY = tip.y, toX = latch.position.x - 26, toY = latch.position.y;
          ctx.save(); ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(5, 13, 22, 0.7)'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY); ctx.stroke();
          const traceColor = activated ? CONFIG.colors.matchGreen : strip.isExactMatch() ? CONFIG.colors.targetMarker : color;
          const baseAlpha = activated ? 0.85 : strip.isExactMatch() ? 0.8 : isActive ? 0.5 : 0.25;
          ctx.strokeStyle = traceColor; ctx.globalAlpha = baseAlpha; ctx.lineWidth = activated ? 3 : isActive ? 2.2 : 1.6;
          ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY); ctx.stroke();
          if (activated) {
            ctx.globalAlpha = 1;
            for (let k = 0; k < 3; k++) {
              const phase = ((t * 0.9 + k / 3) % 1);
              const dx = lerp(fromX, toX, phase), dy = lerp(fromY, toY, phase);
              ctx.fillStyle = CONFIG.colors.matchGreenGlow; ctx.shadowColor = CONFIG.colors.matchGreenGlow; ctx.shadowBlur = 10;
              ctx.beginPath(); ctx.arc(dx, dy, 3, 0, Math.PI * 2); ctx.fill();
            }
          } else if (isActive) {
            ctx.globalAlpha = 0.7;
            for (let k = 0; k < 2; k++) {
              const phase = ((t * 0.5 + k / 2) % 1);
              const dx = lerp(fromX, toX, phase), dy = lerp(fromY, toY, phase);
              ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 6;
              ctx.beginPath(); ctx.arc(dx, dy, 2.2, 0, Math.PI * 2); ctx.fill();
            }
          }
          ctx.restore();
        }
      }
    }

    _renderSectionLabels(ctx) {
      const s = game.session;
      const secColors = [CONFIG.colors.sectionA, CONFIG.colors.sectionB, CONFIG.colors.sectionC];
      for (const sec of this.sections) {
        const latch = this.getLatchForSection(sec.id);
        const latched = latch ? latch.activated : false;
        const strip = latch ? latch.strip : null;
        const ready = strip ? strip.isExactMatch() : false;
        const color = secColors[sec.id % secColors.length];
        ctx.font = `700 12px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = latched ? CONFIG.colors.matchGreen : ready ? CONFIG.colors.targetMarker : color;
        ctx.fillText(sec.label, sec.x + 8, sec.y - 22);
        ctx.font = `500 10px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.55)';
        ctx.fillText(`TARGET ${sec.targetTemp}°`, sec.x + 8, sec.y - 8);
      }
    }

    _renderLatch(ctx, latch) {
      const c = CONFIG.colors, s = game.session, p = latch.position, pulse = 0.5 + 0.5 * Math.sin(game.clock * 4);
      const secColors = [CONFIG.colors.sectionA, CONFIG.colors.sectionB, CONFIG.colors.sectionC];
      const color = secColors[latch.sectionId % secColors.length];
      const status = s.latchStatus[latch.id] || { state: 'idle' };
      const blocked = (s.fractureBlocked[latch.strip.id] || 0) > 0;
      const wrongFlash = s.wrongLaneLatchId === latch.id && s.wrongLaneFlash > 0;

      ctx.fillStyle = latch.activated ? 'rgba(74, 222, 128, 0.3)' : 'rgba(8, 20, 34, 0.9)';
      ctx.fillRect(p.x - 26, p.y - 26, 52, 52);
      ctx.strokeStyle = wrongFlash ? c.wrongLane
        : latch.activated ? c.matchGreen
        : blocked ? c.statusFault
        : status.state === 'ready' ? c.statusReady : color;
      ctx.lineWidth = wrongFlash ? 3 : latch.activated || status.state === 'ready' ? 3 : 2;
      ctx.strokeRect(p.x - 26, p.y - 26, 52, 52);

      if (!latch.activated) {
        ctx.save();
        ctx.strokeStyle = wrongFlash ? `rgba(255, 138, 106, ${0.5 + pulse * 0.5})`
          : status.state === 'ready' ? `rgba(251, 191, 36, ${0.4 + pulse * 0.5})`
          : `rgba(155, 231, 255, ${0.3 + pulse * 0.3})`;
        ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.lineDashOffset = -game.clock * 18;
        ctx.strokeRect(p.x - 32, p.y - 32, 64, 64); ctx.setLineDash([]); ctx.restore();
      }

      ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
      ctx.fillStyle = latch.activated ? c.matchGreen : 'rgba(155, 231, 255, 0.2)'; ctx.fill();
      ctx.strokeStyle = latch.activated ? c.matchGreenGlow : color; ctx.lineWidth = 2; ctx.stroke();
      if (latch.activated) {
        ctx.strokeStyle = '#0a1a12'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p.x - 6, p.y); ctx.lineTo(p.x - 1, p.y + 5); ctx.lineTo(p.x + 7, p.y - 5); ctx.stroke();
      } else if (blocked) {
        ctx.font = `700 9px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = c.lockGray; ctx.fillText('⏳', p.x, p.y + 1);
      }
      if (!latch.activated) {
        ctx.font = `700 11px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = status.state === 'ready' ? c.targetMarker : c.targetMarker;
        ctx.fillText(`TARGET ${latch.targetTemp}°`, p.x, p.y - 30);
      }
      ctx.font = `600 10px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = latch.activated ? c.matchGreen
        : blocked ? c.lockGray
        : status.state === 'ready' ? c.targetMarker : 'rgba(155, 231, 255, 0.7)';
      ctx.fillText(latch.activated ? 'LATCHED' : blocked ? 'COOLDOWN' : 'LATCH', p.x, p.y + 30);
    }

    _renderLatchStatusRail(ctx) {
      const li = CONFIG.hazards.latchIndicator;
      const s = game.session;
      const total = this.latches.length;
      const railW = total * (li.size + li.gap) - li.gap;
      const startX = (CONFIG.world.width - railW) / 2;
      const y = li.y;
      const c = CONFIG.colors;

      ctx.save();
      for (let i = 0; i < total; i++) {
        const latch = this.latches[i];
        const st = s.latchStatus[i] || { state: 'idle', pulse: 0 };
        const blocked = (s.fractureBlocked[latch.strip.id] || 0) > 0;
        const x = startX + i * (li.size + li.gap);
        let color, label;
        if (latch.activated) { color = c.statusLatched; label = 'LATCHED'; }
        else if (blocked) { color = c.statusFault; label = 'FAULT'; }
        else if (st.state === 'ready') { color = c.statusReady; label = 'READY'; }
        else if (st.state === 'matching') { color = c.statusMatching; label = 'CLOSE'; }
        else { color = c.statusIdle; label = 'IDLE'; }

        ctx.fillStyle = 'rgba(8, 20, 34, 0.92)';
        ctx.fillRect(x, y, li.size, li.size);
        ctx.strokeStyle = color;
        ctx.lineWidth = latch.activated || st.state === 'ready' ? 2.5 : 1.5;
        ctx.strokeRect(x, y, li.size, li.size);

        ctx.font = `700 9px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillStyle = color; ctx.fillText(`S${i + 1}`, x + li.size / 2, y + 4);

        const gx = x + li.size / 2, gy = y + li.size / 2 + 4;
        if (latch.activated) {
          ctx.strokeStyle = color; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(gx - 6, gy); ctx.lineTo(gx - 1, gy + 5); ctx.lineTo(gx + 7, gy - 5); ctx.stroke();
        } else if (blocked) {
          ctx.strokeStyle = color; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(gx, gy, 7, 0.3, Math.PI * 1.7); ctx.stroke();
        } else if (st.state === 'ready') {
          const pulse = 0.5 + 0.5 * Math.sin(game.clock * 5);
          ctx.fillStyle = `rgba(251, 191, 36, ${0.5 + pulse * 0.5})`;
          ctx.beginPath(); ctx.arc(gx, gy, 7, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.strokeStyle = color; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(gx, gy, 6, 0, Math.PI * 2); ctx.stroke();
        }

        ctx.font = `500 8px ${CONFIG.font}`;
        ctx.fillStyle = 'rgba(230, 245, 251, 0.6)';
        ctx.fillText(label, x + li.size / 2, y + li.size - 12);
        ctx.fillStyle = color;
        ctx.fillText(`${latch.targetTemp}°`, x + li.size / 2, y + li.size - 22);
      }
      ctx.restore();
    }

    _renderSelectedInfo(ctx, strip) {
      const c = CONFIG.colors, sec = this.getSectionForStrip(strip);
      const secColors = [CONFIG.colors.sectionA, CONFIG.colors.sectionB, CONFIG.colors.sectionC];
      const color = sec ? secColors[sec.id % secColors.length] : c.stripSelected;
      const panelW = 250, panelH = 100, panelX = 340, panelY = 100;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)'; ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = strip.isExactMatch() ? c.matchGreen : color; ctx.lineWidth = 2; ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.font = `600 13px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : color;
      ctx.fillText(`Strip #${strip.id + 1} — ${sec ? sec.label : ''}`, panelX + 10, panelY + 8);
      const curT = HeatCalc.heatToTemp(strip.heat), tgtT = HeatCalc.heatToTemp(strip.targetHeat);
      ctx.font = `700 18px ${CONFIG.font}`; ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.frost;
      ctx.fillText(`Now: ${curT}°`, panelX + 10, panelY + 28);
      ctx.font = `600 14px ${CONFIG.font}`; ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.targetMarker;
      ctx.fillText(`Target: ${tgtT}°`, panelX + 10, panelY + 54);
      if (strip.isExactMatch()) { ctx.font = `700 12px ${CONFIG.font}`; ctx.fillStyle = c.matchGreen; ctx.fillText('✓ EXACT MATCH', panelX + 132, panelY + 28); }
      else { const diff = Math.abs(curT - tgtT); ctx.font = `500 12px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText(`Δ ${diff}°`, panelX + 132, panelY + 28); }
      ctx.font = `500 11px ${CONFIG.font}`; ctx.fillStyle = 'rgba(230, 245, 251, 0.6)';
      ctx.fillText(`Step ${strip.getStep()} / ${strip.getTargetStep()}`, panelX + 10, panelY + 76);
      const blocked = game.session.fractureBlocked[strip.id] || 0;
      if (blocked > 0) { ctx.font = `700 10px ${CONFIG.font}`; ctx.fillStyle = c.mismatchRed; ctx.fillText(`FRACTURE COOLDOWN ${blocked.toFixed(1)}s`, panelX + 10, panelY + 90); }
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

    _renderRefundPopup(ctx, rp) {
      const alpha = clamp(rp.timer / 1.0, 0, 1);
      ctx.save(); ctx.globalAlpha = alpha; ctx.font = `800 20px ${CONFIG.font}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = CONFIG.colors.moveRefund;
      ctx.shadowColor = CONFIG.colors.matchGreenGlow; ctx.shadowBlur = 16; ctx.fillText('+1 MOVE', rp.x, rp.y);
      ctx.restore();
    }

    _renderWrongLaneWarning(ctx) {
      const s = game.session, flash = s.wrongLaneFlash, alpha = clamp(flash, 0, 1);
      const shakeT = game.clock * 34;
      const shakeX = Math.sin(shakeT) * 6 * flash, shakeY = Math.cos(shakeT * 1.3) * 3 * flash;
      const bannerW = 380, bannerH = 52, bx = (CONFIG.world.width - bannerW) / 2 + shakeX, by = 140 + shakeY;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(255, 138, 106, 0.2)'; ctx.fillRect(bx, by, bannerW, bannerH);
      ctx.strokeStyle = CONFIG.colors.wrongLane; ctx.lineWidth = 3; ctx.strokeRect(bx, by, bannerW, bannerH);
      ctx.font = `700 16px ${CONFIG.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = CONFIG.colors.wrongLane;
      ctx.fillText('⚠ WRONG SECTION — SELECT A STRIP FROM THE MATCHING SECTION', bx + bannerW / 2, by + bannerH / 2);
      ctx.restore();
    }

    _renderFracturePopups(ctx) {
      const s = game.session;
      for (const p of s.fracturePopups) {
        const alpha = clamp(p.timer / CONFIG.level3.fracture.popupDuration, 0, 1);
        ctx.save(); ctx.globalAlpha = alpha; ctx.font = `800 14px ${CONFIG.font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = CONFIG.colors.mismatchRed;
        ctx.shadowColor = CONFIG.colors.mismatchRedGlow; ctx.shadowBlur = 12; ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }
    }

    _renderFractureFlash(ctx) {
      const s = game.session;
      const alpha = clamp(s.fractureFlash / CONFIG.level3.fracture.flashDuration, 0, 1) * 0.35;
      ctx.save(); ctx.fillStyle = `rgba(255, 58, 90, ${alpha})`;
      ctx.fillRect(Renderer.view.left, Renderer.view.top, Renderer.view.right - Renderer.view.left, Renderer.view.bottom - Renderer.view.top);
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

    _renderTimePanel(ctx) {
      const c = CONFIG.colors, s = game.session;
      const time = s.timeRemaining, max = s.timeMax || 1, low = time <= 15;
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * 6);
      const x = CONFIG.world.width - 240, y = 104, w = 220, h = 62;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = low ? c.moveCritical : 'rgba(155, 231, 255, 0.5)'; ctx.lineWidth = low ? 2.5 : 2; ctx.strokeRect(x, y, w, h);
      ctx.font = `600 11px ${CONFIG.font}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)'; ctx.fillText('TIME REMAINING', x + 10, y + 8);
      ctx.font = `700 22px ${CONFIG.font}`; ctx.fillStyle = low ? c.moveCritical : c.frost;
      ctx.fillText(HeatCalc.formatClock(time), x + 10, y + 24);
      const barX = x + 96, barY = y + 32, barW = w - 106, barH = 12;
      ctx.fillStyle = 'rgba(5, 13, 22, 0.8)'; ctx.fillRect(barX, barY, barW, barH);
      const frac = clamp(time / max, 0, 1);
      ctx.fillStyle = low ? c.moveCritical : frac < 0.35 ? c.moveWarning : c.moveNormal;
      ctx.fillRect(barX, barY, barW * frac, barH);
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.4)'; ctx.lineWidth = 1; ctx.strokeRect(barX, barY, barW, barH);
      if (low) { ctx.font = `700 9px ${CONFIG.font}`; ctx.fillStyle = `rgba(255, 106, 87, ${0.6 + pulse * 0.4})`; ctx.fillText('⚠ TIME CRITICAL', x + 10, y + h - 12); }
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

  /* ------------------------------------------------------------------------
     Phase 12: Level 3 reachability validator
     ------------------------------------------------------------------------ */

  const Level3Validator = {
    validate() {
      const cfg = CONFIG.level3;
      const steps = CONFIG.heat.increments;
      const initialTemps = [30, 45, 20];
      const minMovesPerStrip = [];
      for (let i = 0; i < 3; i++) {
        const initStep = HeatCalc.heatToStep(HeatCalc.tempToHeat(initialTemps[i]));
        const tgtStep = HeatCalc.heatToStep(HeatCalc.tempToHeat(cfg.sectionTargetTemps[i]));
        minMovesPerStrip.push(Math.abs(tgtStep - initStep));
      }
      const totalMinMoves = minMovesPerStrip.reduce((a, b) => a + b, 0);
      const refunds = cfg.latchCount;
      const netRequired = totalMinMoves - refunds;
      const budget = cfg.moves;
      const out = {
        minMovesPerStrip, totalMinMoves, refunds, netRequired, budget,
        margin: budget - netRequired, ok: netRequired <= budget,
      };
      for (let i = 0; i < 3; i++) {
        const tgtStep = HeatCalc.heatToStep(HeatCalc.tempToHeat(cfg.sectionTargetTemps[i]));
        if (tgtStep < 0 || tgtStep >= steps) out.error = `Target ${i} step ${tgtStep} out of range`;
      }
      if (typeof console !== 'undefined') console.log('[Level 3 validator]', out);
      return out;
    },
  };

  /* ------------------------------------------------------------------------
     Level registry & manager
     ------------------------------------------------------------------------ */

  const LEVEL_CLASSES = [FrozenInitiation, DualValveChamber, FrostbiteCorridor];

  const LevelManager = {
    load(index) {
      if (game.currentLevel && typeof game.currentLevel.destroy === 'function') game.currentLevel.destroy();
      const Cls = LEVEL_CLASSES[index]; if (!Cls) return;
      game.session.levelIndex = index;
      game.currentLevel = new Cls(game);
      game.currentLevel.init();
    },
    next() {
      const nextIdx = game.session.levelIndex + 1;
      if (nextIdx < LEVEL_CLASSES.length) { LevelManager.load(nextIdx); setState(GameState.PLAYING); }
      else setState(GameState.TITLE);
    },
    restart() { LevelManager.load(game.session.levelIndex); setState(GameState.PLAYING); },
  };

  /* ------------------------------------------------------------------------
     8. DOM & SCENES
     ------------------------------------------------------------------------ */

  const dom = {
    canvas: null, titleScreen: null, pauseScreen: null,
    gameOverScreen: null, completeScreen: null,
    startBtn: null, resumeBtn: null, restartBtn: null, nextBtn: null, menuBtn: null,
  };

  function bindDom() {
    dom.canvas = document.getElementById('game');
    dom.titleScreen = document.getElementById('title-screen');
    dom.pauseScreen = document.getElementById('pause-screen');
    dom.gameOverScreen = document.getElementById('gameover-screen');
    dom.completeScreen = document.getElementById('complete-screen');
    dom.startBtn = document.getElementById('start-btn');
    dom.resumeBtn = document.getElementById('resume-btn');
    dom.restartBtn = document.getElementById('restart-btn');
    dom.nextBtn = document.getElementById('next-btn');
    dom.menuBtn = document.getElementById('menu-btn');
    if (dom.startBtn) dom.startBtn.addEventListener('click', () => startGame());
    if (dom.resumeBtn) dom.resumeBtn.addEventListener('click', () => resumeGame());
    if (dom.restartBtn) dom.restartBtn.addEventListener('click', () => restartGame());
    if (dom.nextBtn) dom.nextBtn.addEventListener('click', () => nextLevel());
    if (dom.menuBtn) dom.menuBtn.addEventListener('click', () => returnToMenu());
    if (!dom.canvas) {
      const c = document.createElement('canvas');
      c.id = 'game'; c.style.position = 'fixed'; c.style.inset = '0';
      c.style.width = '100%'; c.style.height = '100%'; c.style.display = 'block';
      document.body.appendChild(c); dom.canvas = c;
    }
  }

  function show(el, on) {
    if (!el) return;
    el.classList.toggle('hidden', !on);
    el.setAttribute('aria-hidden', on ? 'false' : 'true');
  }

  function renderOverlayScreens() {
    show(dom.titleScreen, game.state === GameState.TITLE);
    show(dom.pauseScreen, game.state === GameState.PAUSED);
    show(dom.gameOverScreen, game.state === GameState.GAME_OVER);
    show(dom.completeScreen, game.state === GameState.LEVEL_COMPLETE);
    if (game.state === GameState.GAME_OVER && dom.gameOverScreen) {
      const reasonEl = dom.gameOverScreen.querySelector('[data-reason]');
      if (reasonEl) {
        const r = game.session.gameOverReason;
        reasonEl.textContent = r === 'time_up' ? 'TIME EXPIRED'
          : r === 'fracture' ? 'FROST FRACTURE'
          : r === 'fracture_limit' ? 'FRACTURE LIMIT REACHED'
          : r === 'out_of_moves' ? 'OUT OF MOVES' : 'MISSION FAILED';
      }
    }
    if (game.state === GameState.LEVEL_COMPLETE && dom.completeScreen) {
      const label = dom.completeScreen.querySelector('[data-level]');
      if (label) {
        const meta = LEVEL_CLASSES[game.session.levelIndex]?.meta;
        label.textContent = meta ? meta.label.toUpperCase() : 'LEVEL COMPLETE';
      }
    }
  }

  /* ------------------------------------------------------------------------
     9. GAME FLOW
     ------------------------------------------------------------------------ */

  function setState(next) { game.state = next; renderOverlayScreens(); }
  function startGame() { game.session = createSession(); game.session.score = 0; LevelManager.load(0); setState(GameState.PLAYING); }
  function restartGame() { LevelManager.restart(); }
  function nextLevel() { LevelManager.next(); }
  function returnToMenu() { game.session = createSession(); game.currentLevel = null; setState(GameState.TITLE); }
  function pauseGame() { if (game.state === GameState.PLAYING) setState(GameState.PAUSED); }
  function resumeGame() { if (game.state === GameState.PAUSED) setState(GameState.PLAYING); }
  function togglePause() { if (game.state === GameState.PLAYING) pauseGame(); else if (game.state === GameState.PAUSED) resumeGame(); }

  function tryActivateLatch() {
    const level = game.currentLevel; if (!level) return;
    const s = game.session;
    if (game.state !== GameState.PLAYING || s.levelComplete) return;
    const selIdx = s.selectedStrip;
    if (selIdx < 0 || selIdx >= s.strips.length) return;
    const strip = s.strips[selIdx]; if (!strip || strip.latched) return;

    let latch = null;
    if (typeof level.getLaneForStrip === 'function') {
      const lane = level.getLaneForStrip(strip);
      if (lane) latch = level.getLatchForLane(lane.id);
      if (latch && !level.laneAllMatch(lane)) {
        strip.setMatchFeedback('fail'); s.matchFeedback = { type: 'fail', timer: 0.8 };
        s.wrongLaneFlash = 1; s.wrongLaneLatchId = latch.id; return;
      }
    } else if (typeof level.getSectionForStrip === 'function') {
      const sec = level.getSectionForStrip(strip);
      if (sec) latch = level.getLatchForSection(sec.id);
    } else {
      latch = level.latches && level.latches[0];
    }
    if (!latch || latch.activated) return;

    // Phase 12: block activation during fracture cooldown
    if ((s.fractureBlocked[strip.id] || 0) > 0) {
      s.fracturePopups.push({ x: latch.position.x, y: latch.position.y - 30, timer: 0.9, text: 'COOLDOWN' });
      s.timeRemaining = Math.max(0, s.timeRemaining - 3);
      return;
    }

    if (!strip.isExactMatch()) {
      strip.setMatchFeedback('fail'); s.matchFeedback = { type: 'fail', timer: 0.8 };
      if (latch.position) { s.wrongLaneFlash = 1; s.wrongLaneLatchId = latch.id; }
      return;
    }

    latch.activated = true; strip.latched = true; strip.setMatchFeedback('success');
    s.matchCount++; s.matchFeedback = { type: 'success', timer: 1.2 };
    s.movesRemaining = Math.min(s.movesMax, s.movesRemaining + CONFIG.moves.refundOnExact);
    s.moveRefundFlash = 1;
    s.refundPopup = { x: latch.position.x, y: latch.position.y - 40, timer: 1.0 };
    s.latchAnim = { from: { x: strip.x + strip.length, y: strip.y }, to: { x: latch.position.x, y: latch.position.y }, timer: CONFIG.latchAnim.travelTime };
    s.latchActivationEffects.push({ position: { x: latch.position.x, y: latch.position.y }, timer: CONFIG.latchAnim.activationDuration, duration: CONFIG.latchAnim.activationDuration });

    if (level.latches && level.latches.every(l => l.activated)) {
      s.levelComplete = true; s.score += 100;
      setTimeout(() => { if (game.state === GameState.PLAYING) setState(GameState.LEVEL_COMPLETE); }, 400);
    }
  }

  /* ------------------------------------------------------------------------
     10. MAIN LOOP & BOOT
     ------------------------------------------------------------------------ */

  let lastTime = 0;
  let accumulator = 0;

  function frame(now) {
    const dtRaw = Math.min((now - lastTime) / 1000, CONFIG.maxFrame);
    lastTime = now;
    if (dtRaw > 0) game.fps = lerp(game.fps, 1 / dtRaw, 0.1);
    game.clock += dtRaw;
    if (game.state === GameState.PLAYING) {
      accumulator += dtRaw; let steps = 0;
      while (accumulator >= CONFIG.step && steps < 5) {
        const dt = CONFIG.step;
        if (game.currentLevel) game.currentLevel.update(dt);
        Environment.update(dt);
        Input.endStep();
        accumulator -= dt; steps++;
      }
    } else { Environment.update(dtRaw); Input.endStep(); }
    render();
    requestAnimationFrame(frame);
  }

  function render() {
    const ctx = Renderer.ctx; if (!ctx) return;
    Renderer.beginWorld();
    Environment.render(ctx, game.session.temperature);
    if (game.currentLevel && game.state !== GameState.TITLE && game.state !== GameState.BOOT) game.currentLevel.render(ctx);
    Renderer.beginScreen();
    if (game.debug) {
      ctx.setTransform(Renderer.dpr, 0, 0, Renderer.dpr, 0, 0);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'; ctx.fillRect(8, 8, 210, 54);
      ctx.fillStyle = '#9be7ff'; ctx.font = '12px monospace';
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(`FPS ${game.fps.toFixed(1)}`, 16, 14);
      ctx.fillText(`STATE ${game.state}`, 16, 30);
      ctx.fillText(`LEVEL ${game.session.levelIndex + 1}`, 16, 46);
    }
  }

  function boot() {
    bindDom();
    Renderer.init(dom.canvas);
    bindInput();
    Environment.seed();
    Renderer.resize();
    Environment.seed();
    setState(GameState.TITLE);
    if (game.debug) Level3Validator.validate();
    lastTime = performance.now();
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
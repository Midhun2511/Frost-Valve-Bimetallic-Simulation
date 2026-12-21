/* ==========================================================================
   Frost Valve: Bimetallic Simulation
   Phase 11: Moving Frost Fracture System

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
    maxParticles: 140,
    floorY: 520,
    door: { x: 820, y: 310, r: 210 },
    tempRangeC: { min: -196, max: -40 },
    strip: {
      bendSpeed: 2.2,
      bendMax: 1.1,
      bendStep: 0.12,
      heatMin: -1,
      heatMax: 1,
      selectRadius: 60,
      hoverRadius: 70,
    },
    tempScale: { min: 0, max: 100, targetDefault: 60 },
    heat: { increments: 13, tolerance: 0.001 },
    moves: {
      initial: 12,
      refundOnExact: 1,
      warningThreshold: 2,
      consumeCooldown: 0.18,
    },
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
      // Phase 11 additions
      zoneSafe: '#4ab8e0',
      zoneSafeGlow: 'rgba(74, 184, 224, 0.32)',
      zoneWarning: '#fbbf24',
      zoneWarningGlow: 'rgba(251, 191, 36, 0.42)',
      zoneDanger: '#ff3a5a',
      zoneDangerGlow: 'rgba(255, 58, 90, 0.55)',
      fractureCrack: '#ffd0dc',
    },
    font: '"Bahnschrift","DIN Alternate","Arial Narrow","Helvetica Neue",Arial,sans-serif',
    tutorial: { pulseSpeed: 3.5, arrowBob: 6, hintFadeIn: 0.4, hintFadeOut: 0.3 },
    latchAnim: {
      travelTime: 0.6,
      doorOpenDelay: 0.35,
      doorOpenTime: 0.8,
      confettiCount: 28,
      activationDuration: 1.2,
    },
    level2: { moves: 16, latchCount: 2, stripCount: 4, targetTemps: [75, 40] },
    level3: {
      moves: 22,
      latchCount: 3,
      stripCount: 6,
      sectionTargetTemps: [60, 80, 35],
      timeLimit: 120,
      fracture: {
        bendThreshold: 0.82,
        movePenalty: 3,            // Phase 11: increased from 2
        cooldown: 2.5,
        warningRatio: 0.68,
        flashDuration: 0.5,
        popupDuration: 1.2,
        maxFractures: 3,           // Phase 11: instant game over after 3 fractures
      },
    },
    // Phase 11: moving fracture zones
    movingZones: {
      // Each zone follows the same cycle; phase offset spreads them out.
      // SAFE (3.0s) → WARNING (1.5s) → DANGEROUS (2.5s) → COOLDOWN (1.0s) → loop
      cycle: {
        safe: 3.0,
        warning: 1.5,
        danger: 2.5,
        cooldown: 1.0,
      },
      // Visual warning animations run for the entire WARNING phase
      warningPulseHz: 3.5,
      // Particles emitted during DANGEROUS + WARNING
      crackParticleRate: 18,       // particles per second while dangerous
      crackParticleLife: 0.9,
      crackParticleSpeed: 40,
      // Audio beep frequency for warning (simple WebAudio)
      warningBeepHz: 660,
      dangerBeepHz: 880,
      beepDuration: 0.08,
      beepGain: 0.06,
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
      // Phase 9
      activeLaneId: -1, wrongLaneFlash: 0, wrongLaneLatchId: -1,
      latchActivationEffects: [],
      // Phase 10
      timeRemaining: 0, timeMax: 0,
      fractureCooldowns: {}, fractureFlash: 0,
      fracturePopups: [], fractureEvents: 0,
      // Phase 11
      zoneCycleTime: 0,
      fractureParticles: [],        // pooled crack particles
      fractureParticleAccum: 0,
      fractureFailures: 0,          // total fractures in this run
      fractureFlashIntensity: 0,    // 0..1 stronger on failure
      fractureGameOverPending: false,
    };
  }

  const game = {
    state: GameState.BOOT, session: createSession(),
    debug: false, fps: 0, clock: 0,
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
    window.addEventListener('blur', () => {
      Input.clearHeld();
      if (game.state === GameState.PLAYING) pauseGame();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        Input.clearHeld();
        if (game.state === GameState.PLAYING) pauseGame();
      }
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
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      window.addEventListener('resize', () => this.resize());
      this.resize();
    },
    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.cssWidth = window.innerWidth;
      this.cssHeight = window.innerHeight;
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
      ctx.fillStyle = CONFIG.colors.abyss;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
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
  const easeInOutQuad = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

  const HeatCalc = {
    stepToHeat(step) { return (step / (CONFIG.heat.increments - 1)) * 2 - 1; },
    heatToStep(heat) {
      const norm = (clamp(heat, -1, 1) + 1) / 2;
      return Math.round(norm * (CONFIG.heat.increments - 1));
    },
    isExactMatch(heatA, heatB) { return Math.abs(heatA - heatB) <= CONFIG.heat.tolerance; },
    heatToTemp(heat) {
      const { min, max } = CONFIG.tempScale;
      return Math.round(lerp(min, max, (clamp(heat, -1, 1) + 1) / 2));
    },
    tempToHeat(temp) {
      const { min, max } = CONFIG.tempScale;
      return clamp(((temp - min) / (max - min)) * 2 - 1, -1, 1);
    },
    formatTemp(heat) { return `${this.heatToTemp(heat)}°`; },
    formatClock(seconds) {
      const s = Math.max(0, Math.ceil(seconds));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${m}:${r.toString().padStart(2, '0')}`;
    },
  };

  /* ------------------------------------------------------------------------
     Phase 11: audio helper (WebAudio, gracefully silent if unavailable)
     ------------------------------------------------------------------------ */

  const Audio = {
    ctx: null,
    enabled: true,
    lastBeepAt: 0,

    ensure() {
      if (!this.enabled) return null;
      if (this.ctx) return this.ctx;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { this.enabled = false; return null; }
        this.ctx = new AC();
        return this.ctx;
      } catch {
        this.enabled = false;
        return null;
      }
    },

    resume() {
      const ctx = this.ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },

    beep(frequency, duration = 0.08, gain = 0.05, type = 'square') {
      if (!this.enabled || reducedMotion) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.value = frequency;
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(gain, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    },

    fracture() {
      if (!this.enabled || reducedMotion) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Noise burst
      const bufferSize = ctx.sampleRate * 0.3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const g = ctx.createGain();
      g.gain.value = 0.15;
      src.connect(g); g.connect(ctx.destination);
      src.start(now);
      // Low thud
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.25);
      og.gain.setValueAtTime(0.12, now);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      osc.connect(og); og.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.35);
    },

    mightBeep(frequency, gain = CONFIG.movingZones.beepGain, minIntervalMs = 250) {
      const now = performance.now();
      if (now - this.lastBeepAt < minIntervalMs) return;
      this.lastBeepAt = now;
      this.beep(frequency, CONFIG.movingZones.beepDuration, gain, 'triangle');
    },
  };

  /* ------------------------------------------------------------------------
     Tutorial system (Phase 7/8, unchanged)
     ------------------------------------------------------------------------ */

  const TutorialSystem = {
    getActiveHint(level) {
      const s = game.session;
      if (s.tutorialComplete || s.tutorialDismissed) return null;
      if (!level || !level.strips) return null;
      if (s.tutorialStep === 0) return { id: 'select', title: 'STEP 1 — SELECT A STRIP', body: 'Click the glowing thermal strip on the left to select it.', anchor: 'strip' };
      if (s.tutorialStep === 1) return { id: 'bend', title: 'STEP 2 — BEND TO CHANGE HEAT', body: 'Hold A (left) or D (right) to bend the strip. Bending warms or cools it.', anchor: 'strip' };
      if (s.tutorialStep === 2) return { id: 'match', title: 'STEP 3 — MATCH THE TARGET', body: 'Line up the "Now" bar with the yellow target marker for an exact match.', anchor: 'strip' };
      if (s.tutorialStep === 3) return { id: 'latch', title: 'STEP 4 — ACTIVATE THE LATCH', body: 'Press E or Space to activate the latch. Exact matches refund 1 move!', anchor: 'latch' };
      return null;
    },

    renderStripHighlight(ctx, strip) {
      const s = game.session;
      if (s.tutorialComplete || s.tutorialDismissed) return;
      if (s.tutorialStep !== 0 || strip.selected) return;
      const c = CONFIG.colors, t = game.clock;
      const pulse = 0.5 + 0.5 * Math.sin(t * CONFIG.tutorial.pulseSpeed);
      const bob = Math.sin(t * CONFIG.tutorial.pulseSpeed) * CONFIG.tutorial.arrowBob;
      const cx = strip.x + strip.length / 2;
      const cy = strip.y;
      const r = Math.max(strip.length / 2 + 28, 60) + pulse * 8;
      ctx.save();
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.35 + pulse * 0.45})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 30;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r, strip.thickness + 26 + pulse * 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = `rgba(251, 191, 36, ${0.7 + pulse * 0.3})`;
      const ax = cx, ay = cy - strip.thickness - 40 + bob;
      ctx.beginPath();
      ctx.moveTo(ax, ay + 18); ctx.lineTo(ax - 10, ay); ctx.lineTo(ax + 10, ay);
      ctx.closePath(); ctx.fill();
      ctx.font = `700 13px ${CONFIG.font}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillStyle = c.targetMarker;
      ctx.fillText('CLICK HERE', ax, ay - 6);
      ctx.restore();
    },

    renderHintPanel(ctx, level) {
      const hint = this.getActiveHint(level);
      const s = game.session;
      if (!hint) return;
      const c = CONFIG.colors;
      const panelW = 320, panelH = 74, panelX = 20, panelY = 320;
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * 4);
      s.tutorialHintTimer += 1 / 60;
      const fade = Math.min(1, s.tutorialHintTimer / CONFIG.tutorial.hintFadeIn);
      ctx.save(); ctx.globalAlpha = fade;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.94)';
      ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.6 + pulse * 0.3})`;
      ctx.lineWidth = 2; ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.fillStyle = c.targetMarker; ctx.fillRect(panelX, panelY, 4, panelH);
      ctx.font = `700 12px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = c.targetMarker;
      ctx.fillText(hint.title, panelX + 14, panelY + 10);
      ctx.font = `500 12px ${CONFIG.font}`;
      ctx.fillStyle = c.frost;
      this._wrapText(ctx, hint.body, panelX + 14, panelY + 30, panelW - 28, 16);
      ctx.restore();
    },

    renderBendCallout(ctx, strip) {
      const s = game.session;
      if (s.tutorialComplete || s.tutorialDismissed) return;
      if (s.bendExplained) return;
      if (!strip.selected) return;
      const c = CONFIG.colors, t = game.clock;
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      const x = strip.x - 150, y = strip.y - 10, w = 130, h = 56;
      ctx.save(); ctx.globalAlpha = 0.9 + pulse * 0.1;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.92)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = `rgba(155, 231, 255, ${0.5 + pulse * 0.3})`;
      ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      ctx.font = `700 10px ${CONFIG.font}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = c.ice; ctx.fillText('BENDING = HEAT', x + w / 2, y + 8);
      const arrowY = y + 32;
      const leftAlpha = 0.5 + 0.5 * Math.sin(t * 6);
      const rightAlpha = 0.5 + 0.5 * Math.sin(t * 6 + Math.PI);
      ctx.font = `700 16px ${CONFIG.font}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(74, 184, 224, ${leftAlpha})`;
      ctx.fillText('◀ A', x + 34, arrowY);
      ctx.fillStyle = `rgba(212, 130, 74, ${rightAlpha})`;
      ctx.fillText('D ▶', x + w - 34, arrowY);
      ctx.restore();
    },

    renderMatchCallout(ctx, strip) {
      const s = game.session;
      if (s.tutorialComplete || s.tutorialDismissed) return;
      if (s.matchExplained) return;
      if (!strip.selected) return;
      if (s.tutorialStep < 2) return;
      const c = CONFIG.colors;
      const temp = HeatCalc.heatToTemp(strip.heat);
      const target = HeatCalc.heatToTemp(strip.targetHeat);
      const diff = Math.abs(temp - target);
      if (diff > 15) return;
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * 5);
      const x = strip.x + strip.length / 2 - 90;
      const y = strip.y + strip.thickness + 50;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 20, 34, 0.94)';
      ctx.fillRect(x, y, 180, 44);
      ctx.strokeStyle = `rgba(74, 222, 128, ${0.5 + pulse * 0.4})`;
      ctx.lineWidth = 2; ctx.strokeRect(x, y, 180, 44);
      ctx.font = `700 10px ${CONFIG.font}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = c.matchGreen;
      ctx.fillText('EXACT MATCH = +1 MOVE REFUND', x + 90, y + 8);
      ctx.font = `500 10px ${CONFIG.font}`;
      ctx.fillStyle = 'rgba(230, 245, 251, 0.75)';
      ctx.fillText(`Δ ${diff}° — get to 0°`, x + 90, y + 24);
      ctx.restore();
    },

    _wrapText(ctx, text, x, y, maxWidth, lineHeight) {
      const words = text.split(' ');
      let line = '', ly = y;
      for (const word of words) {
        const test = line + word + ' ';
        if (ctx.measureText(test).width > maxWidth && line) {
          ctx.fillText(line.trim(), x, ly);
          line = word + ' '; ly += lineHeight;
        } else { line = test; }
      }
      if (line) ctx.fillText(line.trim(), x, ly);
    },
  };

  /* ------------------------------------------------------------------------
     5b. BimetalStrip (unchanged from Phase 10)
     ------------------------------------------------------------------------ */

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
    triggerFracture() { this.fractured = true; this.fractureTimer = 0.8; }
    isExactMatch() { return HeatCalc.isExactMatch(this.heat, this.targetHeat); }
    getStep() { return HeatCalc.heatToStep(this.heat); }
    getTargetStep() { return HeatCalc.heatToStep(this.targetHeat); }
    hasChangedStep() { return this.getStep() !== this.lastBendStep; }
    consumeStep() { this.lastBendStep = this.getStep(); }
    getTipPoint() { const pts = this._points(); return pts[pts.length - 1]; }
    getTailPoint() { return { x: this.x, y: this.y, a: 0 }; }

    update(dt, canBend = true) {
      if (this.fractureTimer > 0) {
        this.fractureTimer -= dt;
        if (this.fractureTimer <= 0) { this.fractureTimer = 0; this.fractured = false; }
      }
      if (!this.latched && canBend) {
        if (this.bendingLeft) this.targetBend -= CONFIG.strip.bendSpeed * dt;
        if (this.bendingRight) this.targetBend += CONFIG.strip.bendSpeed * dt;
        this.targetBend = clamp(this.targetBend, -CONFIG.strip.bendMax, CONFIG.strip.bendMax);
      }
      const stiffness = 180, damping = 18;
      const displacement = this.targetBend - this.bend;
      const springForce = displacement * stiffness;
      const dampForce = -this.bendVelocity * damping;
      this.bendVelocity += (springForce + dampForce) * dt;
      this.bend += this.bendVelocity * dt;
      this.bend = clamp(this.bend, -CONFIG.strip.bendMax, CONFIG.strip.bendMax);
      this.heat = clamp(this.bend / CONFIG.strip.bendMax, -1, 1);
      if (this.matchTimer > 0) {
        this.matchTimer -= dt;
        if (this.matchTimer <= 0) { this.matchState = 'none'; this.matchTimer = 0; }
      }
      this.glowIntensity = 0.5 + 0.5 * Math.sin(game.clock * 3 + this.id * 1.5);
      this._cachedPoints = null; this._bounds = null;
    }

    _points() {
      if (this._cachedPoints) return this._cachedPoints;
      const pts = [{ x: this.x, y: this.y, a: 0 }];
      const ds = this.length / this.segments;
      let px = this.x, py = this.y;
      for (let i = 0; i < this.segments; i++) {
        const mid = -this.bend * ((i + 0.5) / this.segments);
        px += Math.cos(mid) * ds;
        py += Math.sin(mid) * ds;
        pts.push({ x: px, y: py, a: -this.bend * ((i + 1) / this.segments) });
      }
      this._cachedPoints = pts;
      return pts;
    }

    _computeBounds() {
      if (this._bounds) return this._bounds;
      const pts = this._points();
      const h = this.thickness / 2;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of pts) {
        const x0 = p.x - Math.sin(p.a) * h, y0 = p.y + Math.cos(p.a) * h;
        const x1 = p.x + Math.sin(p.a) * h, y1 = p.y - Math.cos(p.a) * h;
        minX = Math.min(minX, x0, x1); minY = Math.min(minY, y0, y1);
        maxX = Math.max(maxX, x0, x1); maxY = Math.max(maxY, y0, y1);
      }
      this._bounds = { minX, minY, maxX, maxY };
      return this._bounds;
    }

    hitTest(wx, wy) {
      const b = this._computeBounds();
      const pad = 12;
      return wx >= b.minX - pad && wx <= b.maxX + pad &&
             wy >= b.minY - pad && wy <= b.maxY + pad;
    }

    render(ctx) {
      const pts = this._points();
      const h = this.thickness / 2;
      const c = CONFIG.colors;
      const heat = clamp(this.heat, -1, 1);
      ctx.save();
      if (this.matchState === 'success') {
        const pulse = 0.5 + 0.5 * Math.sin(game.clock * 12);
        ctx.shadowColor = c.matchGreenGlow; ctx.shadowBlur = 20 + pulse * 20;
        ctx.globalAlpha = 0.6 + pulse * 0.4;
        this._layer(ctx, pts, -h - 6, h + 6);
        ctx.fillStyle = c.matchGreen; ctx.fill();
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      } else if (this.matchState === 'fail') {
        ctx.shadowColor = c.mismatchRedGlow; ctx.shadowBlur = 16;
        ctx.globalAlpha = 0.5;
        this._layer(ctx, pts, -h - 4, h + 4);
        ctx.fillStyle = c.mismatchRed; ctx.fill();
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      }
      if (this.selected || this.hovered) {
        const highlightColor = this.selected ? c.stripSelected : c.stripHover;
        const highlightAlpha = this.selected ? 0.25 + this.glowIntensity * 0.15 : 0.15;
        ctx.save();
        ctx.shadowColor = highlightColor; ctx.shadowBlur = this.selected ? 18 : 10;
        ctx.globalAlpha = highlightAlpha;
        this._layer(ctx, pts, -h - 4, h + 4);
        ctx.fillStyle = highlightColor; ctx.fill();
        ctx.restore();
      }
      const heatGlowColor = heat < 0 ? c.heatCold : c.heatWarm;
      ctx.shadowColor = heatGlowColor;
      ctx.shadowBlur = 8 + Math.abs(heat) * 22;
      this._layer(ctx, pts, -h, 0); ctx.fillStyle = c.steel; ctx.fill();
      this._layer(ctx, pts, 0, h); ctx.fillStyle = c.copper; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = 'rgba(5, 13, 22, 0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
      if (this.bendingLeft || this.bendingRight) {
        const tip = pts[pts.length - 1];
        const dir = this.bendingLeft ? -1 : 1;
        ctx.save(); ctx.translate(tip.x, tip.y);
        ctx.rotate(tip.a + (dir * Math.PI / 2));
        ctx.strokeStyle = c.stripSelected; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -12); ctx.lineTo(0, -24);
        ctx.moveTo(-6, -18); ctx.lineTo(0, -24); ctx.lineTo(6, -18);
        ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = c.hullLight;
      ctx.strokeStyle = this.selected ? c.stripSelected : c.ice;
      ctx.lineWidth = this.selected ? 3 : 2;
      ctx.beginPath();
      ctx.rect(this.x - 26, this.y - h - 14, 26, this.thickness + 28);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = this.selected ? c.stripSelected : c.ice;
      ctx.beginPath();
      ctx.arc(this.x - 13, this.y - h - 4, 2.5, 0, Math.PI * 2);
      ctx.arc(this.x - 13, this.y + h + 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
      this._renderHeatLabel(ctx, pts, heat);
      if (this.selected) {
        ctx.strokeStyle = c.stripSelected; ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(this.x - 13, this.y, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (this.fractured) {
        ctx.save();
        ctx.globalAlpha = 0.75;
        ctx.strokeStyle = c.fractureFlash; ctx.lineWidth = 3;
        ctx.setLineDash([8, 4]);
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.restore();
    }

    _renderHeatLabel(ctx, pts, heat) {
      const c = CONFIG.colors;
      const tip = pts[pts.length - 1];
      const labelX = tip.x + 16, labelY = tip.y - 10;
      const temp = HeatCalc.heatToTemp(heat);
      const targetTemp = HeatCalc.heatToTemp(this.targetHeat);
      const barW = 70, barH = 10, barX = labelX, barY = labelY;
      ctx.save();
      ctx.fillStyle = 'rgba(5, 13, 22, 0.82)';
      ctx.fillRect(barX - 4, barY - 20, barW + 8, barH + 30);
      const fillFrac = (heat + 1) / 2;
      const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      barGrad.addColorStop(0, c.heatCold);
      barGrad.addColorStop(0.5, c.steel);
      barGrad.addColorStop(1, c.heatWarm);
      ctx.fillStyle = barGrad;
      ctx.fillRect(barX, barY, barW * fillFrac, barH);
      const targetFrac = (this.targetHeat + 1) / 2;
      const targetX = barX + barW * targetFrac;
      ctx.strokeStyle = this.isExactMatch() ? c.matchGreen : c.targetMarker;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(targetX, barY - 4); ctx.lineTo(targetX, barY + barH + 4);
      ctx.stroke();
      ctx.fillStyle = this.isExactMatch() ? c.matchGreen : c.targetMarker;
      ctx.beginPath();
      ctx.moveTo(targetX, barY - 4);
      ctx.lineTo(targetX - 4, barY - 10);
      ctx.lineTo(targetX + 4, barY - 10);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = this.isExactMatch() ? c.matchGreen
        : this.matchState === 'fail' ? c.mismatchRed
        : this.selected ? c.stripSelected : 'rgba(155, 231, 255, 0.5)';
      ctx.lineWidth = this.selected || this.isExactMatch() ? 2 : 1;
      ctx.strokeRect(barX, barY, barW, barH);
      ctx.font = `600 11px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
      ctx.fillStyle = this.isExactMatch() ? c.matchGreen
        : this.selected ? c.stripSelected : c.frost;
      ctx.fillText(`Now: ${temp}°`, barX, barY - 4);
      ctx.font = `500 10px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = this.isExactMatch() ? c.matchGreen : c.targetMarker;
      ctx.fillText(`Target: ${targetTemp}°`, barX, barY + barH + 4);
      const curStep = this.getStep(), tgtStep = this.getTargetStep();
      ctx.font = `500 9px ${CONFIG.font}`;
      ctx.fillStyle = 'rgba(230, 245, 251, 0.6)';
      ctx.fillText(`Step ${curStep}/${tgtStep}`, barX + barW + 4, barY + barH / 2 - 4);
      ctx.restore();
    }

    _layer(ctx, pts, o0, o1) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const x = p.x - Math.sin(p.a) * o0;
        const y = p.y + Math.cos(p.a) * o0;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i];
        ctx.lineTo(p.x - Math.sin(p.a) * o1, p.y + Math.cos(p.a) * o1);
      }
      ctx.closePath();
    }
  }

  function createDoorStrip() {
    const { x, y } = CONFIG.door;
    return new BimetalStrip({ x: x - 150, y, length: 300, thickness: 18, id: 0 });
  }

  /* ------------------------------------------------------------------------
     6. ENVIRONMENT (unchanged — trimmed verbatim for length)
     ------------------------------------------------------------------------ */

  const Environment = {
    t: 0, particles: [], pipePulse: 0, machinePhase: 0,
    circuitPulse: 0, frostGlow: 0,

    seed() {
      const v = Renderer.view;
      this.particles.length = 0;
      for (let i = 0; i < CONFIG.maxParticles; i++) {
        this.particles.push({
          x: lerp(v.left, v.right, Math.random()),
          y: lerp(v.top, v.bottom, Math.random()),
          r: 0.8 + Math.random() * 2.2,
          vy: 6 + Math.random() * 18,
          vx: (Math.random() - 0.5) * 8,
          sway: 4 + Math.random() * 12,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.2 + Math.random() * 0.6,
          layer: Math.random() < 0.3 ? 'fg' : 'bg',
        });
      }
    },

    update(dt) {
      this.t += dt;
      const v = Renderer.view;
      const speed = reducedMotion ? 0.25 : 1;
      this.pipePulse += dt * 1.8 * speed;
      this.machinePhase += dt * 0.7 * speed;
      this.circuitPulse += dt * 2.4 * speed;
      this.frostGlow = 0.5 + 0.5 * Math.sin(this.t * 1.5 * speed);
      for (const p of this.particles) {
        p.y += p.vy * dt * speed;
        p.x += (p.vx + Math.sin(this.t * 0.6 + p.phase) * p.sway) * dt * speed;
        if (p.y > v.bottom + 8) { p.y = v.top - 8; p.x = lerp(v.left, v.right, Math.random()); }
        if (p.x < v.left - 8) p.x = v.right + 8;
        if (p.x > v.right + 8) p.x = v.left - 8;
      }
    },

    render(ctx, temperature) {
      const v = Renderer.view;
      const floorY = CONFIG.floorY;
      const vw = v.right - v.left, vh = v.bottom - v.top;
      const heat = clamp((temperature + 1) / 2, 0, 1);
      const wall = ctx.createLinearGradient(0, v.top, 0, floorY);
      wall.addColorStop(0, '#06111e');
      wall.addColorStop(0.35, '#0a1a2c');
      wall.addColorStop(0.7, '#0d2033');
      wall.addColorStop(1, '#122a40');
      ctx.fillStyle = wall;
      ctx.fillRect(v.left, v.top, vw, floorY - v.top);
      this._drawWallPanels(ctx, v, floorY);
      this._drawPipe(ctx, v, 55, 14, 0);
      this._drawPipe(ctx, v, 82, 20, 1);
      this._drawPipe(ctx, v, 112, 10, 2);
      this._drawCoolingMachines(ctx, v, floorY);
      this._drawCircuitPathways(ctx, v, floorY, heat);
      this._drawThermalControlPanels(ctx, v, floorY, temperature);
      this._drawVaultDoor(ctx, CONFIG.door.x, CONFIG.door.y, CONFIG.door.r, temperature);
      this._drawIndustrialFloor(ctx, v, floorY);
      const edgeGlow = ctx.createLinearGradient(0, floorY - 4, 0, floorY + 4);
      edgeGlow.addColorStop(0, 'rgba(155, 231, 255, 0)');
      edgeGlow.addColorStop(0.5, `rgba(155, 231, 255, ${0.35 + this.frostGlow * 0.15})`);
      edgeGlow.addColorStop(1, 'rgba(155, 231, 255, 0)');
      ctx.fillStyle = edgeGlow;
      ctx.fillRect(v.left, floorY - 4, vw, 8);
      this._drawParticles(ctx, 'bg');
      this._drawFrostEffects(ctx, v, floorY, vw, vh, heat);
      this._drawParticles(ctx, 'fg');
      const cx = (v.left + v.right) / 2, cy = (v.top + v.bottom) / 2;
      const vig = ctx.createRadialGradient(cx, cy, Math.min(vw, vh) * 0.35, cx, cy, Math.max(vw, vh) * 0.75);
      vig.addColorStop(0, 'rgba(5, 13, 22, 0)');
      vig.addColorStop(1, 'rgba(5, 13, 22, 0.75)');
      ctx.fillStyle = vig;
      ctx.fillRect(v.left, v.top, vw, vh);
    },

    _drawWallPanels(ctx, v, floorY) {
      const panelW = 180, panelH = 160;
      const startX = Math.floor(v.left / panelW) * panelW - panelW;
      const startY = v.top;
      for (let x = startX; x < v.right + panelW; x += panelW) {
        for (let y = startY; y < floorY; y += panelH) {
          const grad = ctx.createLinearGradient(x, y, x + panelW, y + panelH);
          grad.addColorStop(0, '#0b1a2c');
          grad.addColorStop(0.5, '#0e2236');
          grad.addColorStop(1, '#0a1728');
          ctx.fillStyle = grad;
          ctx.fillRect(x + 2, y + 2, panelW - 4, panelH - 4);
          ctx.strokeStyle = 'rgba(155, 231, 255, 0.12)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x + 2, y + panelH - 2);
          ctx.lineTo(x + 2, y + 2);
          ctx.lineTo(x + panelW - 2, y + 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
          ctx.beginPath();
          ctx.moveTo(x + panelW - 2, y + 2);
          ctx.lineTo(x + panelW - 2, y + panelH - 2);
          ctx.lineTo(x + 2, y + panelH - 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(155, 231, 255, 0.25)';
          for (const [rx, ry] of [[x + 14, y + 14], [x + panelW - 14, y + 14], [x + 14, y + panelH - 14], [x + panelW - 14, y + panelH - 14]]) {
            ctx.beginPath();
            ctx.arc(rx, ry, 2, 0, Math.PI * 2);
            ctx.fill();
          }
          const frostGrad = ctx.createLinearGradient(x, y + panelH - 30, x, y + panelH);
          frostGrad.addColorStop(0, 'rgba(155, 231, 255, 0)');
          frostGrad.addColorStop(1, 'rgba(155, 231, 255, 0.08)');
          ctx.fillStyle = frostGrad;
          ctx.fillRect(x + 2, y + panelH - 30, panelW - 4, 28);
        }
      }
    },

    _drawPipe(ctx, v, y, h, layerIndex) {
      const c = CONFIG.colors;
      const pulseOffset = layerIndex * 1.1;
      const pulse = 0.5 + 0.5 * Math.sin(this.pipePulse + pulseOffset);
      const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
      g.addColorStop(0, c.pipeDark);
      g.addColorStop(0.25, c.pipe);
      g.addColorStop(0.5, c.pipeLight);
      g.addColorStop(0.75, c.pipe);
      g.addColorStop(1, c.pipeDark);
      ctx.fillStyle = g;
      ctx.fillRect(v.left, y - h / 2, v.right - v.left, h);
      ctx.fillStyle = `rgba(230, 245, 251, ${0.25 + pulse * 0.15})`;
      ctx.fillRect(v.left, y - h / 2, v.right - v.left, 1.5);
      ctx.fillStyle = c.hullLight;
      const spacing = 260;
      for (let x = Math.floor(v.left / spacing) * spacing + 50; x <= v.right; x += spacing) {
        ctx.fillRect(x, y - h / 2 - 4, 18, h + 8);
        ctx.fillStyle = 'rgba(155, 231, 255, 0.4)';
        ctx.beginPath();
        ctx.arc(x + 9, y - h / 2 - 4, 2, 0, Math.PI * 2);
        ctx.arc(x + 9, y + h / 2 + 4, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = c.hullLight;
      }
      const pulseX = ((this.pipePulse * 120 + layerIndex * 400) % (v.right - v.left + 200)) + v.left - 100;
      const pulseW = 60 + layerIndex * 20;
      const pulseGrad = ctx.createLinearGradient(pulseX - pulseW, 0, pulseX + pulseW, 0);
      pulseGrad.addColorStop(0, 'rgba(155, 231, 255, 0)');
      pulseGrad.addColorStop(0.5, `rgba(155, 231, 255, ${0.25 + pulse * 0.2})`);
      pulseGrad.addColorStop(1, 'rgba(155, 231, 255, 0)');
      ctx.fillStyle = pulseGrad;
      ctx.fillRect(pulseX - pulseW, y - h / 2 + 1, pulseW * 2, h - 2);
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
        bodyGrad.addColorStop(0, c.machineLight);
        bodyGrad.addColorStop(0.5, c.machine);
        bodyGrad.addColorStop(1, '#0e1e30');
        ctx.fillStyle = bodyGrad;
        ctx.fillRect(mx, my, m.w, m.h);
        ctx.strokeStyle = 'rgba(155, 231, 255, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(mx, my, m.w, m.h);
        ctx.fillStyle = 'rgba(5, 13, 22, 0.6)';
        for (let i = 0; i < 5; i++) {
          ctx.fillRect(mx + 10 + i * (m.w - 20) / 5, my + 8, (m.w - 20) / 5 - 3, 6);
        }
        for (let i = 0; i < 3; i++) {
          const lightPhase = 0.5 + 0.5 * Math.sin(this.t * 2 + i * 1.5 + m.x * 0.02);
          const lightColor = i === 0 ? `rgba(155, 231, 255, ${0.4 + lightPhase * 0.6})`
            : i === 1 ? `rgba(212, 130, 74, ${0.4 + lightPhase * 0.6})`
            : `rgba(255, 106, 87, ${0.3 + lightPhase * 0.4})`;
          ctx.fillStyle = lightColor;
          ctx.beginPath();
          ctx.arc(mx + 14 + i * 16, my + m.h - 16, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        if (m.type === 'compressor') {
          const fanX = mx + m.w / 2, fanY = my + m.h * 0.45;
          const fanR = Math.min(m.w, m.h) * 0.28;
          ctx.save();
          ctx.translate(fanX, fanY);
          ctx.rotate(this.machinePhase * 2);
          ctx.strokeStyle = 'rgba(155, 231, 255, 0.35)';
          ctx.lineWidth = 3;
          for (let i = 0; i < 4; i++) {
            ctx.rotate(Math.PI / 2);
            ctx.beginPath();
            ctx.moveTo(0, 0); ctx.lineTo(fanR, 0);
            ctx.stroke();
          }
          ctx.restore();
          ctx.fillStyle = c.pipeLight;
          ctx.beginPath();
          ctx.arc(fanX, fanY, 6, 0, Math.PI * 2);
          ctx.fill();
        } else if (m.type === 'pump') {
          const pistonY = my + 30 + Math.sin(this.machinePhase * 3 + m.x) * 8;
          ctx.fillStyle = 'rgba(155, 231, 255, 0.2)';
          ctx.fillRect(mx + m.w * 0.3, pistonY, m.w * 0.4, 12);
          ctx.strokeStyle = c.steel;
          ctx.lineWidth = 2;
          ctx.strokeRect(mx + m.w * 0.3, pistonY, m.w * 0.4, 12);
        } else if (m.type === 'condenser') {
          ctx.strokeStyle = 'rgba(155, 231, 255, 0.2)';
          ctx.lineWidth = 2;
          for (let i = 0; i < 6; i++) {
            const cy = my + 40 + i * 22;
            ctx.beginPath();
            ctx.moveTo(mx + 12, cy); ctx.lineTo(mx + m.w - 12, cy);
            ctx.stroke();
          }
        }
        ctx.fillStyle = '#0a1520';
        ctx.fillRect(mx - 6, my + m.h - 4, m.w + 12, 8);
        ctx.strokeStyle = 'rgba(155, 231, 255, 0.15)';
        ctx.lineWidth = 1;
        ctx.strokeRect(mx - 6, my + m.h - 4, m.w + 12, 8);
        const frostGrad = ctx.createLinearGradient(mx, my + m.h - 25, mx, my + m.h);
        frostGrad.addColorStop(0, 'rgba(155, 231, 255, 0)');
        frostGrad.addColorStop(1, 'rgba(155, 231, 255, 0.15)');
        ctx.fillStyle = frostGrad;
        ctx.fillRect(mx, my + m.h - 25, m.w, 25);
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
        const circuit = circuits[ci];
        const pts = circuit.points;
        ctx.strokeStyle = 'rgba(10, 25, 40, 0.8)';
        ctx.lineWidth = circuit.width + 3;
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.beginPath();
        pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
        ctx.stroke();
        ctx.strokeStyle = `rgba(63, 168, 201, ${0.4 + pulse * 0.3})`;
        ctx.lineWidth = circuit.width;
        ctx.beginPath();
        pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
        ctx.stroke();
        const pulseT = ((this.circuitPulse * 0.3 + ci * 0.25) % 1);
        const totalLen = pts.reduce((acc, p, i) => {
          if (i === 0) return 0;
          const dx = p[0] - pts[i - 1][0];
          const dy = p[1] - pts[i - 1][1];
          return acc + Math.sqrt(dx * dx + dy * dy);
        }, 0);
        let targetDist = pulseT * totalLen;
        for (let i = 1; i < pts.length; i++) {
          const dx = pts[i][0] - pts[i - 1][0];
          const dy = pts[i][1] - pts[i - 1][1];
          const segLen = Math.sqrt(dx * dx + dy * dy);
          if (targetDist <= segLen) {
            const frac = targetDist / segLen;
            const px = pts[i - 1][0] + dx * frac;
            const py = pts[i - 1][1] + dy * frac;
            ctx.fillStyle = `rgba(155, 231, 255, ${0.6 + pulse * 0.4})`;
            ctx.beginPath();
            ctx.arc(px, py, circuit.width + 1, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = `rgba(155, 231, 255, ${0.15 + pulse * 0.15})`;
            ctx.beginPath();
            ctx.arc(px, py, circuit.width + 6, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          targetDist -= segLen;
        }
        for (const [nx, ny] of [pts[0], pts[pts.length - 1]]) {
          ctx.fillStyle = 'rgba(63, 168, 201, 0.6)';
          ctx.beginPath();
          ctx.arc(nx, ny, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(155, 231, 255, 0.3)';
          ctx.beginPath();
          ctx.arc(nx, ny, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },

    _drawThermalControlPanels(ctx, v, floorY, temperature) {
      const panels = [
        { x: 340, y: 280, w: 110, h: 80 },
        { x: 580, y: 340, w: 100, h: 75 },
        { x: 880, y: 370, w: 120, h: 85 },
      ];
      for (const p of panels) {
        const glow = 0.5 + 0.5 * Math.sin(this.t * 1.8 + p.x * 0.01);
        const heat = clamp((temperature + 1) / 2, 0, 1);
        ctx.fillStyle = 'rgba(8, 20, 34, 0.9)';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.strokeStyle = `rgba(155, 231, 255, ${0.3 + glow * 0.3})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
        ctx.strokeStyle = 'rgba(155, 231, 255, 0.15)';
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8);
        const barX = p.x + 10, barY = p.y + 12;
        const barW = p.w - 20, barH = 8;
        ctx.fillStyle = 'rgba(5, 13, 22, 0.8)';
        ctx.fillRect(barX, barY, barW, barH);
        const fillW = barW * heat;
        const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        barGrad.addColorStop(0, CONFIG.colors.ice);
        barGrad.addColorStop(0.5, CONFIG.colors.steel);
        barGrad.addColorStop(1, CONFIG.colors.copper);
        ctx.fillStyle = barGrad;
        ctx.fillRect(barX, barY, fillW, barH);
        ctx.strokeStyle = 'rgba(155, 231, 255, 0.4)';
        ctx.lineWidth = 1;
        ctx.strokeRect(barX, barY, barW, barH);
        for (let i = 0; i < 3; i++) {
          const cx = p.x + 16 + i * 18, cy = p.y + p.h - 16;
          const on = (i === 0) || (i === 1 && heat > 0.3) || (i === 2 && heat > 0.7);
          ctx.fillStyle = on ? `rgba(155, 231, 255, ${0.5 + glow * 0.4})` : 'rgba(63, 168, 201, 0.2)';
          ctx.beginPath();
          ctx.arc(cx, cy, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = `rgba(155, 231, 255, ${0.3 + glow * 0.2})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const gx = p.x + p.w - 40, gy = p.y + 24;
        for (let i = 0; i < 8; i++) {
          const px = gx + i * 4;
          const py = gy + 10 + Math.sin(this.t * 2 + i * 0.8 + p.x) * 5;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.fillStyle = `rgba(155, 231, 255, ${0.2 + glow * 0.3})`;
        ctx.fillRect(p.x + p.w - 16, p.y + p.h - 20, 8, 8);
      }
    },

    _drawIndustrialFloor(ctx, v, floorY) {
      const floor = ctx.createLinearGradient(0, floorY, 0, v.bottom);
      floor.addColorStop(0, CONFIG.colors.floorTile);
      floor.addColorStop(0.4, '#0b1e30');
      floor.addColorStop(1, '#040c14');
      ctx.fillStyle = floor;
      ctx.fillRect(v.left, floorY, v.right - v.left, v.bottom - floorY);
      const vpx = CONFIG.world.width / 2;
      const vpy = 330;
      const spread = (v.bottom - vpy) / (floorY - vpy);
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.1)';
      ctx.lineWidth = 1;
      for (let k = 1; k <= 8; k++) {
        const y = floorY + (v.bottom - floorY) * Math.pow(k / 8, 2);
        ctx.beginPath();
        ctx.moveTo(v.left, y); ctx.lineTo(v.right, y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.08)';
      for (let i = -40; i <= 40; i++) {
        const xTop = vpx + i * 70;
        const xBottom = vpx + (xTop - vpx) * spread;
        ctx.beginPath();
        ctx.moveTo(xTop, floorY); ctx.lineTo(xBottom, v.bottom);
        ctx.stroke();
      }
      const gratingY = floorY + 30, gratingH = 40;
      ctx.fillStyle = 'rgba(5, 13, 22, 0.5)';
      ctx.fillRect(v.left, gratingY, v.right - v.left, gratingH);
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.12)';
      ctx.lineWidth = 2;
      for (let x = Math.floor(v.left / 20) * 20; x < v.right; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, gratingY); ctx.lineTo(x, gratingY + gratingH);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.2)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(v.left, gratingY); ctx.lineTo(v.right, gratingY);
      ctx.moveTo(v.left, gratingY + gratingH); ctx.lineTo(v.right, gratingY + gratingH);
      ctx.stroke();
      const stripeY = floorY + 8, stripeH = 6;
      for (let x = Math.floor(v.left / 40) * 40; x < v.right; x += 40) {
        ctx.fillStyle = (Math.floor(x / 40) % 2 === 0) ? 'rgba(212, 168, 74, 0.25)' : 'rgba(5, 13, 22, 0.3)';
        ctx.fillRect(x, stripeY, 40, stripeH);
      }
      ctx.fillStyle = 'rgba(155, 231, 255, 0.03)';
      ctx.fillRect(v.left, floorY + 60, v.right - v.left, 2);
      ctx.fillRect(v.left, floorY + 100, v.right - v.left, 1);
    },

    _drawParticles(ctx, layer) {
      const c = CONFIG.colors;
      for (const p of this.particles) {
        if (p.layer !== layer) continue;
        const twinkle = reducedMotion ? 1 : 0.6 + 0.4 * Math.sin(this.t * 2.5 + p.phase);
        const sizeBoost = layer === 'fg' ? 1.5 : 1;
        ctx.globalAlpha = p.alpha * twinkle * (layer === 'fg' ? 0.8 : 0.6);
        ctx.fillStyle = layer === 'fg' ? c.frost : c.ice;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * sizeBoost, 0, Math.PI * 2);
        ctx.fill();
        if (layer === 'fg') {
          ctx.globalAlpha = p.alpha * twinkle * 0.15;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    },

    _drawFrostEffects(ctx, v, floorY, vw, vh, heat) {
      const glow = this.frostGlow;
      const mistGrad = ctx.createLinearGradient(0, floorY - 40, 0, floorY + 20);
      mistGrad.addColorStop(0, 'rgba(155, 231, 255, 0)');
      mistGrad.addColorStop(0.5, `rgba(155, 231, 255, ${0.04 + glow * 0.03})`);
      mistGrad.addColorStop(1, 'rgba(155, 231, 255, 0)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(v.left, floorY - 40, vw, 60);
      const crystalPositions = [
        [v.left + 20, floorY - 15], [v.left + 90, floorY - 10],
        [v.right - 30, floorY - 12], [v.right - 110, floorY - 8],
        [CONFIG.door.x - CONFIG.door.r - 15, CONFIG.door.y + 50],
        [CONFIG.door.x + CONFIG.door.r + 15, CONFIG.door.y - 30],
      ];
      for (let i = 0; i < crystalPositions.length; i++) {
        const [cx, cy] = crystalPositions[i];
        const crystalGlow = 0.3 + 0.3 * Math.sin(this.t * 1.2 + i * 1.7);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.strokeStyle = `rgba(155, 231, 255, ${crystalGlow})`;
        ctx.lineWidth = 1.5;
        for (let a = 0; a < 6; a++) {
          const angle = (a / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(angle) * 10, Math.sin(angle) * 10);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(155, 231, 255, ${crystalGlow * 0.4})`;
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const doorGlow = ctx.createRadialGradient(
        CONFIG.door.x, CONFIG.door.y, CONFIG.door.r * 0.8,
        CONFIG.door.x, CONFIG.door.y, CONFIG.door.r * 1.4
      );
      doorGlow.addColorStop(0, `rgba(155, 231, 255, ${0.04 + glow * 0.03})`);
      doorGlow.addColorStop(1, 'rgba(155, 231, 255, 0)');
      ctx.fillStyle = doorGlow;
      ctx.beginPath();
      ctx.arc(CONFIG.door.x, CONFIG.door.y, CONFIG.door.r * 1.4, 0, Math.PI * 2);
      ctx.fill();
    },

    _drawVaultDoor(ctx, cx, cy, r, temperature) {
      const c = CONFIG.colors;
      ctx.save();
      const frame = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r);
      frame.addColorStop(0, '#12293f');
      frame.addColorStop(0.7, '#0e2035');
      frame.addColorStop(1, '#0a1725');
      ctx.fillStyle = frame;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.45)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.12)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 12, 0, Math.PI * 2);
      ctx.stroke();
      const boltCount = 16;
      const spin = reducedMotion ? 0 : this.t * 0.03;
      ctx.fillStyle = c.steel;
      for (let i = 0; i < boltCount; i++) {
        const a = spin + (i / boltCount) * Math.PI * 2;
        const bx = cx + Math.cos(a) * (r - 22);
        const by = cy + Math.sin(a) * (r - 22);
        ctx.beginPath();
        ctx.arc(bx, by, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(155, 231, 255, 0.3)';
        ctx.beginPath();
        ctx.arc(bx - 1.5, by - 1.5, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = c.steel;
      }
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.2)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 56, 0, Math.PI * 2);
      ctx.stroke();
      const dial = ctx.createRadialGradient(cx, cy, 10, cx, cy, r - 66);
      dial.addColorStop(0, '#0b1d2f');
      dial.addColorStop(0.6, '#071422');
      dial.addColorStop(1, '#040d16');
      ctx.fillStyle = dial;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 66, 0, Math.PI * 2);
      ctx.fill();
      const heat = clamp((temperature + 1) / 2, 0, 1);
      ctx.strokeStyle = heat < 0.5 ? c.ice : c.copper;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, r - 84, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * heat);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = c.hullLight;
      ctx.beginPath();
      ctx.arc(cx, cy, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.3)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = c.steel;
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },
  };

  /* ------------------------------------------------------------------------
     7. LEVELS
     ------------------------------------------------------------------------ */

  class Level {
    constructor(gameRef) { this.game = gameRef; }
    init() {}
    update(/* dt */) {}
    render(/* ctx */) {}
    destroy() {}
  }

  // ========== LEVEL 1 (unchanged from Phase 7) ============================

  class FrozenInitiation extends Level {
    static meta = { id: 1, label: 'Frozen Initiation' };

    init() {
      const stripA = new BimetalStrip({
        x: 300, y: 290, length: 260, thickness: 18, id: 0,
        initialHeat: HeatCalc.tempToHeat(20), targetHeat: HeatCalc.tempToHeat(60),
      });
      stripA.setBend(HeatCalc.tempToHeat(20) * CONFIG.strip.bendMax);
      const stripB = new BimetalStrip({
        x: 300, y: 400, length: 220, thickness: 16, id: 1,
        initialHeat: HeatCalc.tempToHeat(40), targetHeat: HeatCalc.tempToHeat(60),
      });
      stripB.setBend(HeatCalc.tempToHeat(40) * CONFIG.strip.bendMax);

      this.strips = [stripA, stripB];
      const session = game.session;
      session.strips = this.strips;
      session.selectedStrip = -1;
      session.matchFeedback = null;
      session.matchCount = 0;
      session.movesRemaining = CONFIG.moves.initial;
      session.movesMax = CONFIG.moves.initial;
      session.moveConsumeTimer = 0;
      session.movePulse = 0;
      session.moveRefundFlash = 0;
      session.pendingGameOver = false;
      session.gameOverReason = null;
      session.levelComplete = false;
      session.tutorialStep = 0;
      session.tutorialComplete = false;
      session.tutorialDismissed = false;
      session.tutorialHintTimer = 0;
      session.firstSelectionDone = false;
      session.bendExplained = false;
      session.matchExplained = false;
      session.refundExplained = false;
      session.refundPopup = null;
      session.latchAnim = null;
      session.doorOpenProgress = 0;
      session.completionAnim = null;
      session.activeLaneId = -1;
      session.wrongLaneFlash = 0;
      session.wrongLaneLatchId = -1;
      session.latchActivationEffects = [];
      session.timeRemaining = 0;
      session.timeMax = 0;
      session.fractureCooldowns = {};
      session.fractureFlash = 0;
      session.fracturePopups = [];
      session.fractureEvents = 0;
      session.zoneCycleTime = 0;
      session.fractureParticles = [];
      session.fractureParticleAccum = 0;
      session.fractureFailures = 0;
      session.fractureFlashIntensity = 0;
      session.fractureGameOverPending = false;

      this.latches = [{
        id: 0, strip: stripA, activated: false,
        position: { x: stripA.x + stripA.length + 40, y: stripA.y - 20 },
        targetTemp: 60,
      }];
      session.latches = this.latches;
    }

    update(dt) {
      const strips = this.strips;
      const session = game.session;

      if (session.moveConsumeTimer > 0) session.moveConsumeTimer -= dt;
      if (session.movePulse > 0) session.movePulse = Math.max(0, session.movePulse - dt * 3);
      if (session.moveRefundFlash > 0) session.moveRefundFlash = Math.max(0, session.moveRefundFlash - dt * 2.5);

      if (session.matchFeedback) {
        session.matchFeedback.timer -= dt;
        if (session.matchFeedback.timer <= 0) session.matchFeedback = null;
      }
      if (session.refundPopup) {
        session.refundPopup.timer -= dt;
        session.refundPopup.y -= 30 * dt;
        if (session.refundPopup.timer <= 0) session.refundPopup = null;
      }
      if (session.latchAnim) {
        session.latchAnim.timer -= dt;
        if (session.latchAnim.timer <= 0) session.latchAnim = null;
      }
      if (session.doorOpenProgress < 1 && this.latches.every(l => l.activated)) {
        session.doorOpenProgress = Math.min(1, session.doorOpenProgress + dt / CONFIG.latchAnim.doorOpenTime);
      }
      if (session.completionAnim) {
        const ca = session.completionAnim;
        ca.timer -= dt;
        for (const p of ca.particles) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vy += 180 * dt; p.life -= dt;
        }
        if (ca.timer <= 0) session.completionAnim = null;
      }

      if (Input.mouse.clicked && Input.mouse.inside) {
        const mx = Input.mouse.worldX, my = Input.mouse.worldY;
        let clickedStrip = -1;
        for (let i = strips.length - 1; i >= 0; i--) {
          if (strips[i].hitTest(mx, my)) { clickedStrip = i; break; }
        }
        for (let i = 0; i < strips.length; i++) strips[i].selected = (i === clickedStrip);
        session.selectedStrip = clickedStrip;
        if (clickedStrip >= 0) {
          if (session.tutorialStep === 0) session.tutorialStep = 1;
          session.firstSelectionDone = true;
        }
      }

      const canBend = session.movesRemaining > 0 && game.state === GameState.PLAYING;
      const selectedIdx = session.selectedStrip;
      if (selectedIdx >= 0 && selectedIdx < strips.length) {
        const strip = strips[selectedIdx];
        const leftDown = Input.isDown('KeyA') || Input.isDown('ArrowLeft');
        const rightDown = Input.isDown('KeyD') || Input.isDown('ArrowRight');
        if (canBend && !strip.latched) {
          if (leftDown && !rightDown) strip.startBendLeft();
          else if (rightDown && !leftDown) strip.startBendRight();
          else strip.stopBending();
        } else strip.stopBending();
      } else {
        for (const strip of strips) strip.stopBending();
      }
      for (const strip of strips) strip.update(dt, canBend);

      if (selectedIdx >= 0 && selectedIdx < strips.length && canBend) {
        const strip = strips[selectedIdx];
        if (!strip.latched && strip.hasChangedStep() && session.moveConsumeTimer <= 0) {
          strip.consumeStep();
          session.movesRemaining = Math.max(0, session.movesRemaining - 1);
          session.moveConsumeTimer = CONFIG.moves.consumeCooldown;
          session.movePulse = 1;
          if (session.tutorialStep < 2) session.tutorialStep = 2;
          session.bendExplained = true;
          if (session.movesRemaining <= 0) {
            const allLatchesDone = this.latches.every(l => l.activated);
            if (!allLatchesDone) session.pendingGameOver = true;
          }
        }
      }

      if (session.pendingGameOver && session.movePulse <= 0.1) {
        session.pendingGameOver = false;
        const allLatchesDone = this.latches.every(l => l.activated);
        if (!allLatchesDone) {
          session.gameOverReason = 'out_of_moves';
          setState(GameState.GAME_OVER);
        }
      }

      const mx = Input.mouse.worldX, my = Input.mouse.worldY;
      for (let i = 0; i < strips.length; i++) {
        strips[i].hovered = Input.mouse.inside && strips[i].hitTest(mx, my) && i !== selectedIdx;
      }
      if (selectedIdx >= 0 && selectedIdx < strips.length) {
        session.temperature = strips[selectedIdx].heat;
      } else {
        let sum = 0;
        for (const s of strips) sum += s.heat;
        session.temperature = sum / strips.length;
      }
      if (session.tutorialStep < 3 && selectedIdx >= 0 && selectedIdx < strips.length) {
        if (strips[selectedIdx].isExactMatch()) session.tutorialStep = 3;
      }
      if (selectedIdx >= 0 && selectedIdx < strips.length) {
        const strip = strips[selectedIdx];
        const diff = Math.abs(HeatCalc.heatToTemp(strip.heat) - HeatCalc.heatToTemp(strip.targetHeat));
        if (diff <= 15) session.matchExplained = true;
      }
      if (this.latches[0].activated) session.tutorialComplete = true;
    }

    render(ctx) {
      const session = game.session;
      const c = CONFIG.colors;
      if (this.strips[0]) TutorialSystem.renderStripHighlight(ctx, this.strips[0]);
      for (const latch of this.latches) this._renderLatch(ctx, latch);
      for (const strip of this.strips) strip.render(ctx);
      if (session.selectedStrip >= 0) {
        const strip = this.strips[session.selectedStrip];
        TutorialSystem.renderBendCallout(ctx, strip);
        TutorialSystem.renderMatchCallout(ctx, strip);
      }
      this._renderTutorialPanel(ctx);
      TutorialSystem.renderHintPanel(ctx, this);
      if (session.selectedStrip >= 0) {
        this._renderSelectedInfo(ctx, this.strips[session.selectedStrip]);
      }
      if (session.matchFeedback) this._renderMatchFeedback(ctx);
      if (session.refundPopup) {
        const rp = session.refundPopup;
        const alpha = clamp(rp.timer / 1.0, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `800 20px ${CONFIG.font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = c.moveRefund;
        ctx.shadowColor = c.matchGreenGlow; ctx.shadowBlur = 16;
        ctx.fillText('+1 MOVE', rp.x, rp.y);
        ctx.restore();
      }
      if (session.latchAnim) this._renderLatchBeam(ctx, session.latchAnim);
      if (session.completionAnim) this._renderCompletionAnim(ctx, session.completionAnim);
      this._renderMovePanel(ctx);
      this._renderLatchCounter(ctx);
      const m = Input.mouse;
      if (m.inside) {
        ctx.strokeStyle = m.down ? c.copper : c.ice;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(m.worldX, m.worldY, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    _renderLatchBeam(ctx, anim) {
      const c = CONFIG.colors;
      const t = 1 - (anim.timer / CONFIG.latchAnim.travelTime);
      const from = anim.from, to = anim.to;
      const px = lerp(from.x, to.x, t);
      const py = lerp(from.y, to.y, t);
      ctx.save();
      ctx.strokeStyle = `rgba(74, 222, 128, ${0.8 * (1 - t)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y); ctx.lineTo(px, py);
      ctx.stroke();
      ctx.fillStyle = c.matchGreen;
      ctx.shadowColor = c.matchGreenGlow; ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(px, py, 8 + (1 - t) * 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _renderCompletionAnim(ctx, anim) {
      for (const p of anim.particles) {
        if (p.life <= 0) continue;
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color; ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _renderLatch(ctx, latch) {
      const c = CONFIG.colors;
      const p = latch.position;
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * 4);
      ctx.fillStyle = latch.activated ? 'rgba(74, 222, 128, 0.3)' : 'rgba(8, 20, 34, 0.9)';
      ctx.fillRect(p.x - 24, p.y - 24, 48, 48);
      ctx.strokeStyle = latch.activated ? c.matchGreen : 'rgba(155, 231, 255, 0.5)';
      ctx.lineWidth = latch.activated ? 3 : 2;
      ctx.strokeRect(p.x - 24, p.y - 24, 48, 48);
      const s = game.session;
      if (!latch.activated && s.tutorialStep === 3) {
        ctx.save();
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.5 + pulse * 0.5})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]); ctx.lineDashOffset = -game.clock * 20;
        ctx.strokeRect(p.x - 32, p.y - 32, 64, 64);
        ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
      ctx.fillStyle = latch.activated ? c.matchGreen : 'rgba(155, 231, 255, 0.2)';
      ctx.fill();
      ctx.strokeStyle = latch.activated ? c.matchGreenGlow : 'rgba(155, 231, 255, 0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (latch.activated) {
        ctx.strokeStyle = '#0a1a12'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x - 6, p.y);
        ctx.lineTo(p.x - 1, p.y + 5);
        ctx.lineTo(p.x + 7, p.y - 5);
        ctx.stroke();
      }
      if (!latch.activated) {
        ctx.save();
        ctx.globalAlpha = 0.7 + pulse * 0.3;
        ctx.font = `700 11px ${CONFIG.font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = c.targetMarker;
        ctx.fillText(`TARGET ${latch.targetTemp}°`, p.x, p.y - 30);
        ctx.restore();
      }
      ctx.font = `600 10px ${CONFIG.font}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = latch.activated ? c.matchGreen : 'rgba(155, 231, 255, 0.7)';
      ctx.fillText(latch.activated ? 'LATCHED' : 'LATCH', p.x, p.y + 26);
    }

    _renderTutorialPanel(ctx) {
      const session = game.session, c = CONFIG.colors;
      const panelX = 20, panelY = 160, panelW = 300, panelH = 150;
      ctx.fillStyle = c.tutorialBg;
      ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = c.tutorialBorder; ctx.lineWidth = 2;
      ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.font = `700 14px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = c.tutorialAccent;
      ctx.fillText('HOW TO PLAY', panelX + 12, panelY + 10);
      const steps = [
        { step: 0, text: '1. Click a thermal strip to select it.' },
        { step: 1, text: '2. Press A or D to bend the strip.' },
        { step: 2, text: '3. Match the target temperature exactly.' },
        { step: 3, text: '4. Press E / Space to activate the latch.' },
      ];
      ctx.font = `500 12px ${CONFIG.font}`;
      const startY = panelY + 34;
      for (let i = 0; i < steps.length; i++) {
        const s = steps[i];
        const completed = session.tutorialStep > s.step;
        const active = session.tutorialStep === s.step;
        ctx.fillStyle = completed ? c.completeGreen
          : active ? c.frost : 'rgba(230, 245, 251, 0.45)';
        ctx.fillText(s.text, panelX + 12, startY + i * 22);
        if (completed) {
          ctx.fillStyle = c.completeGreen;
          ctx.font = `700 12px ${CONFIG.font}`;
          ctx.fillText('✓', panelX + panelW - 22, startY + i * 22);
          ctx.font = `500 12px ${CONFIG.font}`;
        } else if (active) {
          const pulse = 0.5 + 0.5 * Math.sin(game.clock * 5);
          ctx.fillStyle = `rgba(251, 191, 36, ${0.5 + pulse * 0.5})`;
          ctx.beginPath();
          ctx.arc(panelX + panelW - 16, startY + i * 22 + 6, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.font = `500 10px ${CONFIG.font}`;
      ctx.fillStyle = 'rgba(230, 245, 251, 0.55)';
      ctx.fillText('Each bend step costs 1 move. Exact match refunds 1.', panelX + 12, panelY + panelH - 16);
    }

    _renderSelectedInfo(ctx, strip) {
      const c = CONFIG.colors;
      const panelW = 240, panelH = 90, panelX = 340, panelY = 160;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)';
      ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = strip.isExactMatch() ? c.matchGreen : c.stripSelected;
      ctx.lineWidth = 2;
      ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.font = `600 13px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.stripSelected;
      ctx.fillText(`Strip #${strip.id + 1} — ${strip.latched ? 'LATCHED' : 'Selected'}`, panelX + 10, panelY + 8);
      const curT = HeatCalc.heatToTemp(strip.heat);
      const tgtT = HeatCalc.heatToTemp(strip.targetHeat);
      ctx.font = `700 18px ${CONFIG.font}`;
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.frost;
      ctx.fillText(`Now: ${curT}°`, panelX + 10, panelY + 28);
      ctx.font = `600 14px ${CONFIG.font}`;
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.targetMarker;
      ctx.fillText(`Target: ${tgtT}°`, panelX + 10, panelY + 52);
      const diff = Math.abs(curT - tgtT);
      if (strip.isExactMatch()) {
        ctx.font = `700 12px ${CONFIG.font}`;
        ctx.fillStyle = c.matchGreen;
        ctx.fillText('✓ EXACT MATCH', panelX + 130, panelY + 28);
      } else {
        ctx.font = `500 12px ${CONFIG.font}`;
        ctx.fillStyle = 'rgba(230, 245, 251, 0.7)';
        ctx.fillText(`Δ ${diff}°`, panelX + 130, panelY + 28);
      }
      ctx.font = `500 11px ${CONFIG.font}`;
      ctx.fillStyle = 'rgba(230, 245, 251, 0.6)';
      ctx.fillText(`Step ${strip.getStep()} / ${strip.getTargetStep()}`, panelX + 10, panelY + 72);
    }

    _renderMatchFeedback(ctx) {
      const fb = game.session.matchFeedback, c = CONFIG.colors;
      const alpha = clamp(fb.timer / 0.8, 0, 1);
      const isSuccess = fb.type === 'success';
      const bannerW = 420, bannerH = 60;
      const bannerX = (CONFIG.world.width - bannerW) / 2;
      const bannerY = 240;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = isSuccess ? 'rgba(74, 222, 128, 0.25)' : 'rgba(255, 106, 87, 0.25)';
      ctx.fillRect(bannerX, bannerY, bannerW, bannerH);
      ctx.strokeStyle = isSuccess ? c.matchGreen : c.mismatchRed;
      ctx.lineWidth = 3;
      ctx.strokeRect(bannerX, bannerY, bannerW, bannerH);
      ctx.font = `700 22px ${CONFIG.font}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = isSuccess ? c.matchGreen : c.mismatchRed;
      ctx.fillText(
        isSuccess ? '✓ EXACT MATCH — LATCH ACTIVATED!' : '✗ INCORRECT TEMPERATURE',
        CONFIG.world.width / 2, bannerY + bannerH / 2
      );
      ctx.restore();
    }

    _renderLatchCounter(ctx) {
      const c = CONFIG.colors;
      const total = this.latches.length;
      const done = this.latches.filter(l => l.activated).length;
      const x = 20, y = 20, w = 200, h = 50;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = done === total ? c.matchGreen : 'rgba(155, 231, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      ctx.font = `600 12px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)';
      ctx.fillText('LATCHES ACTIVATED', x + 10, y + 8);
      ctx.font = `700 20px ${CONFIG.font}`;
      ctx.fillStyle = done === total ? c.matchGreen : c.frost;
      ctx.fillText(`${done} / ${total}`, x + 10, y + 24);
    }

    _renderMovePanel(ctx) {
      const c = CONFIG.colors;
      const session = game.session;
      const moves = session.movesRemaining;
      const max = session.movesMax;
      const warn = moves <= CONFIG.moves.warningThreshold && moves > 0;
      const critical = moves <= 0;
      const x = CONFIG.world.width - 240, y = 20, w = 220, h = 76;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)';
      ctx.fillRect(x, y, w, h);
      let borderColor = 'rgba(155, 231, 255, 0.5)';
      if (critical) borderColor = c.moveCritical;
      else if (warn) borderColor = c.moveWarning;
      else if (session.moveRefundFlash > 0) borderColor = c.moveRefund;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = session.movePulse > 0 ? 3 : 2;
      ctx.strokeRect(x, y, w, h);
      if (session.movePulse > 0) {
        ctx.save();
        ctx.globalAlpha = session.movePulse * 0.35;
        ctx.fillStyle = c.moveConsume;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }
      if (session.moveRefundFlash > 0) {
        ctx.save();
        ctx.globalAlpha = session.moveRefundFlash * 0.35;
        ctx.fillStyle = c.moveRefund;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }
      ctx.font = `600 11px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)';
      ctx.fillText('MOVES REMAINING', x + 10, y + 8);
      ctx.font = `700 26px ${CONFIG.font}`;
      const countColor = critical ? c.moveCritical
        : warn ? c.moveWarning
        : session.moveRefundFlash > 0 ? c.moveRefund : c.frost;
      ctx.fillStyle = countColor;
      ctx.fillText(`${moves}`, x + 10, y + 24);
      ctx.font = `500 13px ${CONFIG.font}`;
      ctx.fillStyle = 'rgba(230, 245, 251, 0.55)';
      ctx.fillText(`/ ${max}`, x + 10 + (moves >= 10 ? 34 : 22), y + 34);
      const pipX = x + 80, pipY = y + 30, pipW = 8, pipH = 16, pipGap = 3;
      for (let i = 0; i < max; i++) {
        const filled = i < moves;
        const px = pipX + i * (pipW + pipGap);
        if (px + pipW > x + w - 8) break;
        ctx.fillStyle = filled
          ? (warn ? c.moveWarning : critical ? c.moveCritical : c.moveNormal)
          : 'rgba(63, 168, 201, 0.2)';
        ctx.fillRect(px, pipY, pipW, pipH);
      }
      if (warn && !critical) {
        const blink = 0.5 + 0.5 * Math.sin(game.clock * 6);
        ctx.font = `600 10px ${CONFIG.font}`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = `rgba(251, 191, 36, ${0.6 + blink * 0.4})`;
        ctx.fillText('⚠ LOW MOVES', x + 10, y + h - 6);
      }
      if (critical) {
        ctx.font = `700 10px ${CONFIG.font}`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = c.moveCritical;
        ctx.fillText('✗ NO MOVES LEFT', x + 10, y + h - 6);
      }
      if (session.moveRefundFlash > 0) {
        const alpha = clamp(session.moveRefundFlash, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `700 14px ${CONFIG.font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = c.moveRefund;
        ctx.fillText('+1 MOVE REFUNDED', x + w / 2, y - 14);
        ctx.restore();
      }
    }
  }

  // ========== LEVEL 2 (unchanged from Phase 8+9) =========================

  class DualValveChamber extends Level {
    static meta = { id: 2, label: 'Dual Valve Chamber' };

    init() {
      const s = CONFIG.level2;
      const session = game.session;
      const stripA1 = new BimetalStrip({
        x: 170, y: 250, length: 240, thickness: 18, id: 0,
        initialHeat: HeatCalc.tempToHeat(30), targetHeat: HeatCalc.tempToHeat(s.targetTemps[0]),
      });
      stripA1.setBend(HeatCalc.tempToHeat(30) * CONFIG.strip.bendMax);
      const stripA2 = new BimetalStrip({
        x: 170, y: 320, length: 220, thickness: 16, id: 1,
        initialHeat: HeatCalc.tempToHeat(50), targetHeat: HeatCalc.tempToHeat(s.targetTemps[0]),
      });
      stripA2.setBend(HeatCalc.tempToHeat(50) * CONFIG.strip.bendMax);
      const stripB1 = new BimetalStrip({
        x: 170, y: 410, length: 240, thickness: 18, id: 2,
        initialHeat: HeatCalc.tempToHeat(65), targetHeat: HeatCalc.tempToHeat(s.targetTemps[1]),
      });
      stripB1.setBend(HeatCalc.tempToHeat(65) * CONFIG.strip.bendMax);
      const stripB2 = new BimetalStrip({
        x: 170, y: 480, length: 220, thickness: 16, id: 3,
        initialHeat: HeatCalc.tempToHeat(25), targetHeat: HeatCalc.tempToHeat(s.targetTemps[1]),
      });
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

      session.strips = this.strips;
      session.latches = this.latches;
      session.selectedStrip = -1;
      session.matchFeedback = null;
      session.matchCount = 0;
      session.movesRemaining = s.moves;
      session.movesMax = s.moves;
      session.moveConsumeTimer = 0;
      session.movePulse = 0;
      session.moveRefundFlash = 0;
      session.pendingGameOver = false;
      session.gameOverReason = null;
      session.levelComplete = false;
      session.tutorialStep = 4;
      session.tutorialComplete = true;
      session.tutorialDismissed = true;
      session.tutorialHintTimer = 0;
      session.firstSelectionDone = true;
      session.bendExplained = true;
      session.matchExplained = true;
      session.refundExplained = true;
      session.refundPopup = null;
      session.latchAnim = null;
      session.doorOpenProgress = 0;
      session.completionAnim = null;
      session.activeLaneId = -1;
      session.wrongLaneFlash = 0;
      session.wrongLaneLatchId = -1;
      session.latchActivationEffects = [];
      session.timeRemaining = 0;
      session.timeMax = 0;
      session.fractureCooldowns = {};
      session.fractureFlash = 0;
      session.fracturePopups = [];
      session.fractureEvents = 0;
      session.zoneCycleTime = 0;
      session.fractureParticles = [];
      session.fractureParticleAccum = 0;
      session.fractureFailures = 0;
      session.fractureFlashIntensity = 0;
      session.fractureGameOverPending = false;
    }

    getLaneForStrip(strip) {
      for (const lg of this.laneGroups) if (lg.strips.includes(strip)) return lg;
      return null;
    }
    laneAllMatch(lane) { return lane.strips.every(st => st.isExactMatch()); }
    laneAverageTemp(lane) {
      let sum = 0;
      for (const st of lane.strips) sum += HeatCalc.heatToTemp(st.heat);
      return Math.round(sum / lane.strips.length);
    }
    activateLane(laneId) {
      const session = game.session;
      if (session.activeLaneId !== laneId) {
        session.activeLaneId = laneId;
        session.wrongLaneFlash = 0;
        session.wrongLaneLatchId = -1;
      }
    }

    update(dt) {
      const strips = this.strips;
      const session = game.session;

      if (session.moveConsumeTimer > 0) session.moveConsumeTimer -= dt;
      if (session.movePulse > 0) session.movePulse = Math.max(0, session.movePulse - dt * 3);
      if (session.moveRefundFlash > 0) session.moveRefundFlash = Math.max(0, session.moveRefundFlash - dt * 2.5);
      if (session.matchFeedback) {
        session.matchFeedback.timer -= dt;
        if (session.matchFeedback.timer <= 0) session.matchFeedback = null;
      }
      if (session.refundPopup) {
        session.refundPopup.timer -= dt;
        session.refundPopup.y -= 30 * dt;
        if (session.refundPopup.timer <= 0) session.refundPopup = null;
      }
      if (session.latchAnim) {
        session.latchAnim.timer -= dt;
        if (session.latchAnim.timer <= 0) session.latchAnim = null;
      }
      if (session.doorOpenProgress < 1 && this.latches.every(l => l.activated)) {
        session.doorOpenProgress = Math.min(1, session.doorOpenProgress + dt / CONFIG.latchAnim.doorOpenTime);
      }
      if (session.completionAnim) {
        const ca = session.completionAnim;
        ca.timer -= dt;
        for (const p of ca.particles) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vy += 180 * dt; p.life -= dt;
        }
        if (ca.timer <= 0) session.completionAnim = null;
      }
      if (session.latchActivationEffects.length > 0) {
        for (let i = session.latchActivationEffects.length - 1; i >= 0; i--) {
          const fx = session.latchActivationEffects[i];
          fx.timer -= dt;
          if (fx.timer <= 0) session.latchActivationEffects.splice(i, 1);
        }
      }
      if (session.wrongLaneFlash > 0) {
        session.wrongLaneFlash = Math.max(0, session.wrongLaneFlash - dt * 2.2);
      }

      if (Input.mouse.clicked && Input.mouse.inside) {
        const mx = Input.mouse.worldX, my = Input.mouse.worldY;
        let clickedStrip = -1;
        for (let i = strips.length - 1; i >= 0; i--) {
          if (strips[i].hitTest(mx, my)) { clickedStrip = i; break; }
        }
        for (let i = 0; i < strips.length; i++) strips[i].selected = (i === clickedStrip);
        session.selectedStrip = clickedStrip;
        if (clickedStrip >= 0) {
          const strip = strips[clickedStrip];
          const lane = this.getLaneForStrip(strip);
          if (lane) this.activateLane(lane.id);
        }
      }

      const canBend = session.movesRemaining > 0 && game.state === GameState.PLAYING;
      const selectedIdx = session.selectedStrip;
      if (selectedIdx >= 0 && selectedIdx < strips.length) {
        const strip = strips[selectedIdx];
        const leftDown = Input.isDown('KeyA') || Input.isDown('ArrowLeft');
        const rightDown = Input.isDown('KeyD') || Input.isDown('ArrowRight');
        if (canBend && !strip.latched) {
          if (leftDown && !rightDown) strip.startBendLeft();
          else if (rightDown && !leftDown) strip.startBendRight();
          else strip.stopBending();
        } else strip.stopBending();
      } else {
        for (const strip of strips) strip.stopBending();
      }
      for (const strip of strips) strip.update(dt, canBend);

      if (selectedIdx >= 0 && selectedIdx < strips.length && canBend) {
        const strip = strips[selectedIdx];
        if (!strip.latched && strip.hasChangedStep() && session.moveConsumeTimer <= 0) {
          strip.consumeStep();
          session.movesRemaining = Math.max(0, session.movesRemaining - 1);
          session.moveConsumeTimer = CONFIG.moves.consumeCooldown;
          session.movePulse = 1;
          if (session.movesRemaining <= 0) {
            const allLatchesDone = this.latches.every(l => l.activated);
            if (!allLatchesDone) session.pendingGameOver = true;
          }
        }
      }
      if (session.pendingGameOver && session.movePulse <= 0.1) {
        session.pendingGameOver = false;
        const allLatchesDone = this.latches.every(l => l.activated);
        if (!allLatchesDone) {
          session.gameOverReason = 'out_of_moves';
          setState(GameState.GAME_OVER);
        }
      }
      const mx = Input.mouse.worldX, my = Input.mouse.worldY;
      for (let i = 0; i < strips.length; i++) {
        strips[i].hovered = Input.mouse.inside && strips[i].hitTest(mx, my) && i !== selectedIdx;
      }
      if (selectedIdx >= 0 && selectedIdx < strips.length) {
        session.temperature = strips[selectedIdx].heat;
      } else {
        let sum = 0;
        for (const s of strips) sum += s.heat;
        session.temperature = sum / strips.length;
      }
      if (session.wrongLaneFlash <= 0 && session.wrongLaneLatchId !== -1) session.wrongLaneLatchId = -1;
    }

    render(ctx) {
      const session = game.session;
      const c = CONFIG.colors;
      this._renderLaneBackgrounds(ctx);
      this._renderLaneConnections(ctx);
      this._renderCircuitStatus(ctx);
      for (const latch of this.latches) this._renderLatch(ctx, latch);
      for (const strip of this.strips) strip.render(ctx);
      this._renderLatchActivationEffects(ctx);
      if (session.selectedStrip >= 0) this._renderSelectedInfo(ctx, this.strips[session.selectedStrip]);
      if (session.matchFeedback) this._renderMatchFeedback(ctx);
      if (session.refundPopup) {
        const rp = session.refundPopup;
        const alpha = clamp(rp.timer / 1.0, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `800 20px ${CONFIG.font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = c.moveRefund;
        ctx.shadowColor = c.matchGreenGlow; ctx.shadowBlur = 16;
        ctx.fillText('+1 MOVE', rp.x, rp.y);
        ctx.restore();
      }
      if (session.wrongLaneFlash > 0) this._renderWrongLaneWarning(ctx);
      if (session.latchAnim) this._renderLatchBeam(ctx, session.latchAnim);
      if (session.completionAnim) this._renderCompletionAnim(ctx, session.completionAnim);
      this._renderMovePanel(ctx);
      this._renderLatchCounter(ctx);
      const m = Input.mouse;
      if (m.inside) {
        ctx.strokeStyle = m.down ? c.copper : c.ice;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(m.worldX, m.worldY, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    _renderLaneBackgrounds(ctx) {
      const session = game.session;
      const activeId = session.activeLaneId;
      for (const lane of this.laneGroups) {
        const isActive = activeId === lane.id;
        const isDim = activeId !== -1 && !isActive;
        const top = lane.id === 0 ? 200 : 370;
        const height = 160;
        const grad = ctx.createLinearGradient(0, top, 0, top + height);
        const glow = lane.id === 0 ? 'rgba(155, 231, 255,' : 'rgba(212, 130, 74,';
        grad.addColorStop(0, `${glow}0)`);
        grad.addColorStop(0.15, `${glow}${isActive ? 0.22 : isDim ? 0.08 : 0.14})`);
        grad.addColorStop(0.85, `${glow}${isActive ? 0.22 : isDim ? 0.08 : 0.14})`);
        grad.addColorStop(1, `${glow}0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(140, top, 420, height);
        ctx.save();
        if (isActive) {
          const pulse = 0.55 + 0.45 * Math.sin(game.clock * 3.5);
          ctx.strokeStyle = lane.color;
          ctx.globalAlpha = 0.55 + pulse * 0.4;
          ctx.lineWidth = CONFIG.laneInteraction.activeBorderWidth + pulse * 0.8;
          ctx.shadowColor = lane.color;
          ctx.shadowBlur = 14 + pulse * 10;
          ctx.strokeRect(140, top, 420, height);
        } else {
          ctx.strokeStyle = lane.color;
          ctx.globalAlpha = isDim ? 0.14 : 0.3;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 6]);
          ctx.strokeRect(140, top, 420, height);
          ctx.setLineDash([]);
        }
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(140, 365); ctx.lineTo(560, 365);
      ctx.stroke();
      ctx.font = `700 13px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      for (const lane of this.laneGroups) {
        const isActive = activeId === lane.id;
        const isDim = activeId !== -1 && !isActive;
        ctx.globalAlpha = isDim ? 0.4 : isActive ? 1 : 0.75;
        ctx.fillStyle = lane.color;
        ctx.fillText(lane.label, 148, lane.id === 0 ? 206 : 376);
      }
      ctx.globalAlpha = 1;
    }

    _renderLaneConnections(ctx) {
      const session = game.session;
      const t = game.clock;
      for (const lane of this.laneGroups) {
        const latch = this.latches[lane.latchIndex];
        if (!latch) continue;
        const isActive = session.activeLaneId === lane.id;
        const allMatch = this.laneAllMatch(lane);
        const activated = latch.activated;
        for (const strip of lane.strips) {
          const tip = strip.getTipPoint();
          const fromX = tip.x, fromY = tip.y;
          const toX = latch.position.x - 26, toY = latch.position.y;
          ctx.save();
          ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(5, 13, 22, 0.7)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY);
          ctx.stroke();
          let traceColor;
          if (activated) traceColor = CONFIG.colors.matchGreen;
          else if (allMatch) traceColor = CONFIG.colors.targetMarker;
          else traceColor = lane.color;
          const baseAlpha = activated ? 0.85 : allMatch ? 0.85 : isActive ? 0.55 : 0.28;
          ctx.strokeStyle = traceColor;
          ctx.globalAlpha = baseAlpha;
          ctx.lineWidth = activated ? 3 : isActive ? 2.5 : 1.8;
          ctx.beginPath();
          ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY);
          ctx.stroke();
          if (activated) {
            ctx.globalAlpha = 1;
            for (let k = 0; k < CONFIG.laneInteraction.connectionDotCount; k++) {
              const phase = ((t * 0.9 + k / CONFIG.laneInteraction.connectionDotCount) % 1);
              const dx = lerp(fromX, toX, phase);
              const dy = lerp(fromY, toY, phase);
              ctx.fillStyle = CONFIG.colors.matchGreenGlow;
              ctx.shadowColor = CONFIG.colors.matchGreenGlow;
              ctx.shadowBlur = 12;
              ctx.beginPath();
              ctx.arc(dx, dy, 3.5, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (allMatch) {
            ctx.globalAlpha = 1;
            for (let k = 0; k < 3; k++) {
              const phase = ((t * 1.6 + k / 3) % 1);
              const dx = lerp(fromX, toX, phase);
              const dy = lerp(fromY, toY, phase);
              ctx.fillStyle = CONFIG.colors.targetMarkerGlow;
              ctx.shadowColor = CONFIG.colors.targetMarkerGlow;
              ctx.shadowBlur = 10;
              ctx.beginPath();
              ctx.arc(dx, dy, 3, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (isActive) {
            ctx.globalAlpha = 0.75;
            for (let k = 0; k < 2; k++) {
              const phase = ((t * 0.5 + k / 2) % 1);
              const dx = lerp(fromX, toX, phase);
              const dy = lerp(fromY, toY, phase);
              ctx.fillStyle = lane.color;
              ctx.shadowColor = lane.color;
              ctx.shadowBlur = 8;
              ctx.beginPath();
              ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
        }
      }
    }

    _renderCircuitStatus(ctx) {
      const c = CONFIG.colors;
      const session = game.session;
      const panelX = 700, panelY = 160, panelW = 180, panelH = 190;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.92)';
      ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.font = `700 11px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(155, 231, 255, 0.85)';
      ctx.fillText('CIRCUIT STATUS', panelX + 10, panelY + 8);
      for (let i = 0; i < this.laneGroups.length; i++) {
        const lane = this.laneGroups[i];
        const latch = this.latches[lane.latchIndex];
        const activated = latch.activated;
        const allMatch = this.laneAllMatch(lane);
        const blockY = panelY + 28 + i * 78;
        const isActive = session.activeLaneId === lane.id;
        ctx.fillStyle = activated ? 'rgba(74, 222, 128, 0.12)'
          : isActive ? 'rgba(155, 231, 255, 0.08)' : 'rgba(5, 13, 22, 0.4)';
        ctx.fillRect(panelX + 8, blockY, panelW - 16, 70);
        ctx.strokeStyle = activated ? c.matchGreen : allMatch ? c.targetMarker : lane.color;
        ctx.lineWidth = activated ? 2 : 1.5;
        ctx.globalAlpha = activated || allMatch || isActive ? 0.9 : 0.4;
        ctx.strokeRect(panelX + 8, blockY, panelW - 16, 70);
        ctx.globalAlpha = 1;
        ctx.font = `700 10px ${CONFIG.font}`;
        ctx.fillStyle = activated ? c.matchGreen : lane.color;
        ctx.fillText(lane.label, panelX + 14, blockY + 5);
        const statusText = activated ? '✓ LATCHED' : allMatch ? '◆ READY' : '○ PENDING';
        ctx.font = `700 9px ${CONFIG.font}`;
        ctx.textAlign = 'right';
        ctx.fillStyle = activated ? c.matchGreen : allMatch ? c.targetMarker : 'rgba(230, 245, 251, 0.5)';
        ctx.fillText(statusText, panelX + panelW - 14, blockY + 6);
        ctx.textAlign = 'left';
        for (let k = 0; k < lane.strips.length; k++) {
          const strip = lane.strips[k];
          const px = panelX + 14 + k * 26;
          const py = blockY + 26;
          const size = 18;
          const matched = strip.isExactMatch();
          const latched = strip.latched;
          ctx.fillStyle = latched ? 'rgba(74, 222, 128, 0.4)'
            : matched ? 'rgba(251, 191, 36, 0.35)' : 'rgba(63, 168, 201, 0.2)';
          ctx.fillRect(px, py, size, size);
          ctx.strokeStyle = latched ? c.matchGreen : matched ? c.targetMarker : 'rgba(155, 231, 255, 0.35)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(px, py, size, size);
          ctx.font = `700 9px ${CONFIG.font}`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = latched ? c.matchGreen : matched ? c.targetMarker : c.frost;
          ctx.fillText(`${strip.id + 1}`, px + size / 2, py + size / 2 + 1);
          ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        }
        const avg = this.laneAverageTemp(lane);
        const diff = Math.abs(avg - lane.targetTemp);
        ctx.font = `700 12px ${CONFIG.font}`;
        ctx.fillStyle = allMatch ? c.matchGreen : c.frost;
        ctx.fillText(`${avg}°`, panelX + 14, blockY + 48);
        ctx.font = `500 9px ${CONFIG.font}`;
        ctx.fillStyle = allMatch ? c.matchGreen : 'rgba(230, 245, 251, 0.55)';
        ctx.fillText(
          allMatch ? 'ALL EXACT' : `TARGET ${lane.targetTemp}° (Δ ${diff}°)`,
          panelX + 40, blockY + 52
        );
      }
      ctx.font = `500 9px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.45)';
      ctx.fillText('Select a strip, match all strips in', panelX + 10, panelY + panelH - 26);
      ctx.fillText('its lane, then press E / Space.', panelX + 10, panelY + panelH - 14);
    }

    _renderLatchActivationEffects(ctx) {
      const session = game.session;
      for (const fx of session.latchActivationEffects) {
        const progress = 1 - (fx.timer / fx.duration);
        const eased = easeOutCubic(progress);
        const p = fx.position;
        ctx.save();
        for (let k = 0; k < 2; k++) {
          const ringProgress = clamp(progress - k * 0.15, 0, 1);
          if (ringProgress <= 0) continue;
          const radius = 18 + ringProgress * 90;
          const alpha = (1 - ringProgress) * 0.65;
          ctx.strokeStyle = `rgba(74, 222, 128, ${alpha})`;
          ctx.lineWidth = 3 - ringProgress * 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          ctx.stroke();
        }
        const glowAlpha = (1 - progress) * 0.85;
        const glowRadius = 22 + eased * 30;
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowRadius);
        grad.addColorStop(0, `rgba(134, 239, 172, ${glowAlpha})`);
        grad.addColorStop(0.5, `rgba(74, 222, 128, ${glowAlpha * 0.6})`);
        grad.addColorStop(1, 'rgba(74, 222, 128, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, glowRadius, 0, Math.PI * 2);
        ctx.fill();
        for (let k = 0; k < 8; k++) {
          const angle = (k / 8) * Math.PI * 2 + progress * 2;
          const dist = 8 + eased * 56;
          const sx = p.x + Math.cos(angle) * dist;
          const sy = p.y + Math.sin(angle) * dist;
          const sparkAlpha = (1 - progress) * 0.95;
          ctx.fillStyle = `rgba(134, 239, 172, ${sparkAlpha})`;
          ctx.shadowColor = 'rgba(134, 239, 172, 0.9)';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(sx, sy, 3 * (1 - progress * 0.6), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _renderWrongLaneWarning(ctx) {
      const session = game.session;
      const flash = session.wrongLaneFlash;
      const alpha = clamp(flash, 0, 1);
      const shakeT = game.clock * 34;
      const shakeX = Math.sin(shakeT) * CONFIG.laneInteraction.wrongLaneShakeAmp * flash;
      const shakeY = Math.cos(shakeT * 1.3) * CONFIG.laneInteraction.wrongLaneShakeAmp * 0.5 * flash;
      const bannerW = 380, bannerH = 52;
      const bx = (CONFIG.world.width - bannerW) / 2 + shakeX;
      const by = 140 + shakeY;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(255, 138, 106, 0.2)';
      ctx.fillRect(bx, by, bannerW, bannerH);
      ctx.strokeStyle = CONFIG.colors.wrongLane;
      ctx.lineWidth = 3;
      ctx.strokeRect(bx, by, bannerW, bannerH);
      ctx.font = `700 16px ${CONFIG.font}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = CONFIG.colors.wrongLane;
      ctx.fillText('⚠ WRONG LANE — SELECT A STRIP FROM THE MATCHING LANE', bx + bannerW / 2, by + bannerH / 2);
      ctx.restore();
    }

    _renderLatch(ctx, latch) {
      const c = CONFIG.colors;
      const session = game.session;
      const p = latch.position;
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * 4);
      const lane = this.laneGroups[latch.laneId];
      const isWrongLaneFlash = session.wrongLaneLatchId === latch.id && session.wrongLaneFlash > 0;
      ctx.fillStyle = latch.activated ? 'rgba(74, 222, 128, 0.3)' : 'rgba(8, 20, 34, 0.9)';
      ctx.fillRect(p.x - 26, p.y - 26, 52, 52);
      ctx.strokeStyle = isWrongLaneFlash ? c.wrongLane
        : latch.activated ? c.matchGreen : lane.color;
      ctx.lineWidth = isWrongLaneFlash ? 3 : latch.activated ? 3 : 2;
      ctx.strokeRect(p.x - 26, p.y - 26, 52, 52);
      if (!latch.activated) {
        ctx.save();
        ctx.strokeStyle = isWrongLaneFlash
          ? `rgba(255, 138, 106, ${0.5 + pulse * 0.5})`
          : `rgba(251, 191, 36, ${0.35 + pulse * 0.35})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]); ctx.lineDashOffset = -game.clock * 20;
        ctx.strokeRect(p.x - 34, p.y - 34, 68, 68);
        ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
      ctx.fillStyle = latch.activated ? c.matchGreen : 'rgba(155, 231, 255, 0.2)';
      ctx.fill();
      ctx.strokeStyle = latch.activated ? c.matchGreenGlow : lane.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      if (latch.activated) {
        ctx.strokeStyle = '#0a1a12'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x - 6, p.y);
        ctx.lineTo(p.x - 1, p.y + 5);
        ctx.lineTo(p.x + 7, p.y - 5);
        ctx.stroke();
      } else {
        ctx.save();
        ctx.globalAlpha = 0.7 + pulse * 0.3;
        ctx.font = `700 11px ${CONFIG.font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = c.targetMarker;
        ctx.fillText(`TARGET ${latch.targetTemp}°`, p.x, p.y - 34);
        ctx.restore();
      }
      ctx.font = `600 10px ${CONFIG.font}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = latch.activated ? c.matchGreen : 'rgba(155, 231, 255, 0.7)';
      ctx.fillText(latch.activated ? 'LATCHED' : 'LATCH', p.x, p.y + 30);
    }

    _renderSelectedInfo(ctx, strip) {
      const c = CONFIG.colors;
      const lane = this.getLaneForStrip(strip);
      const panelW = 220, panelH = 88, panelX = 900, panelY = 160;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.9)';
      ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = strip.isExactMatch() ? c.matchGreen : (lane ? lane.color : c.stripSelected);
      ctx.lineWidth = 2;
      ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.font = `700 11px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : (lane ? lane.color : c.stripSelected);
      ctx.fillText(`STRIP #${strip.id + 1} — ${lane ? lane.label : ''}`, panelX + 10, panelY + 8);
      const curT = HeatCalc.heatToTemp(strip.heat);
      const tgtT = HeatCalc.heatToTemp(strip.targetHeat);
      ctx.font = `700 15px ${CONFIG.font}`;
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.frost;
      ctx.fillText(`Now: ${curT}°`, panelX + 10, panelY + 26);
      ctx.font = `600 12px ${CONFIG.font}`;
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.targetMarker;
      ctx.fillText(`Target: ${tgtT}°`, panelX + 110, panelY + 28);
      const diff = Math.abs(curT - tgtT);
      ctx.font = `500 10px ${CONFIG.font}`;
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : 'rgba(230, 245, 251, 0.6)';
      ctx.fillText(
        strip.isExactMatch() ? '✓ EXACT MATCH' : `Δ ${diff}° — Step ${strip.getStep()}/${strip.getTargetStep()}`,
        panelX + 10, panelY + 50
      );
      if (lane) {
        const allMatch = this.laneAllMatch(lane);
        ctx.font = `600 10px ${CONFIG.font}`;
        ctx.fillStyle = allMatch ? c.matchGreen : 'rgba(230, 245, 251, 0.55)';
        ctx.fillText(
          allMatch ? '◆ LANE READY — PRESS E / SPACE' : 'Match all strips in this lane to arm latch',
          panelX + 10, panelY + 68
        );
      }
    }

    _renderLatchBeam(ctx, anim) {
      const c = CONFIG.colors;
      const t = 1 - (anim.timer / CONFIG.latchAnim.travelTime);
      const from = anim.from, to = anim.to;
      const px = lerp(from.x, to.x, t);
      const py = lerp(from.y, to.y, t);
      ctx.save();
      ctx.strokeStyle = `rgba(74, 222, 128, ${0.8 * (1 - t)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y); ctx.lineTo(px, py);
      ctx.stroke();
      ctx.fillStyle = c.matchGreen;
      ctx.shadowColor = c.matchGreenGlow; ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(px, py, 8 + (1 - t) * 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _renderCompletionAnim(ctx, anim) {
      for (const p of anim.particles) {
        if (p.life <= 0) continue;
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color; ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _renderMatchFeedback(ctx) {
      const fb = game.session.matchFeedback, c = CONFIG.colors;
      const alpha = clamp(fb.timer / 0.8, 0, 1);
      const isSuccess = fb.type === 'success';
      const bannerW = 440, bannerH = 60;
      const bannerX = (CONFIG.world.width - bannerW) / 2;
      const bannerY = 240;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = isSuccess ? 'rgba(74, 222, 128, 0.25)' : 'rgba(255, 106, 87, 0.25)';
      ctx.fillRect(bannerX, bannerY, bannerW, bannerH);
      ctx.strokeStyle = isSuccess ? c.matchGreen : c.mismatchRed;
      ctx.lineWidth = 3;
      ctx.strokeRect(bannerX, bannerY, bannerW, bannerH);
      ctx.font = `700 22px ${CONFIG.font}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = isSuccess ? c.matchGreen : c.mismatchRed;
      ctx.fillText(
        isSuccess ? '✓ LATCH ACTIVATED' : '✗ TEMPERATURE MISMATCH',
        CONFIG.world.width / 2, bannerY + bannerH / 2
      );
      ctx.restore();
    }

    _renderLatchCounter(ctx) {
      const c = CONFIG.colors;
      const session = game.session;
      const total = this.latches.length;
      const done = this.latches.filter(l => l.activated).length;
      const x = 20, y = 20, w = 220, h = 50;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = done === total ? c.matchGreen : 'rgba(155, 231, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      ctx.font = `600 12px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)';
      ctx.fillText('LATCHES ACTIVATED', x + 10, y + 8);
      ctx.font = `700 20px ${CONFIG.font}`;
      ctx.fillStyle = done === total ? c.matchGreen : c.frost;
      ctx.fillText(`${done} / ${total}`, x + 10, y + 24);
      for (let i = 0; i < this.latches.length; i++) {
        const latch = this.latches[i];
        const lane = this.laneGroups[latch.laneId];
        const isActiveLane = session.activeLaneId === lane.id;
        const px = x + w - 46 + i * 20;
        const py = y + 30;
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fillStyle = latch.activated ? c.matchGreen : 'rgba(63, 168, 201, 0.25)';
        ctx.fill();
        ctx.strokeStyle = latch.activated ? c.matchGreenGlow : lane.color;
        ctx.lineWidth = isActiveLane ? 2.5 : 1.5;
        ctx.stroke();
        if (isActiveLane && !latch.activated) {
          ctx.strokeStyle = lane.color;
          ctx.globalAlpha = 0.5;
          ctx.beginPath();
          ctx.arc(px, py, 9, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }

    _renderMovePanel(ctx) {
      const c = CONFIG.colors;
      const session = game.session;
      const moves = session.movesRemaining;
      const max = session.movesMax;
      const warn = moves <= CONFIG.moves.warningThreshold && moves > 0;
      const critical = moves <= 0;
      const x = CONFIG.world.width - 240, y = 20, w = 220, h = 76;
      let shakeX = 0;
      if (moves === 1) shakeX = Math.sin(game.clock * 26) * 1.5;
      ctx.save();
      ctx.translate(shakeX, 0);
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)';
      ctx.fillRect(x, y, w, h);
      let borderColor = 'rgba(155, 231, 255, 0.5)';
      if (critical) borderColor = c.moveCritical;
      else if (warn) borderColor = c.moveWarning;
      else if (session.moveRefundFlash > 0) borderColor = c.moveRefund;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = session.movePulse > 0 ? 3 : 2;
      ctx.strokeRect(x, y, w, h);
      if (session.movePulse > 0) {
        ctx.save();
        ctx.globalAlpha = session.movePulse * 0.35;
        ctx.fillStyle = c.moveConsume;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }
      if (session.moveRefundFlash > 0) {
        ctx.save();
        ctx.globalAlpha = session.moveRefundFlash * 0.35;
        ctx.fillStyle = c.moveRefund;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }
      if (warn) {
        const pulse = 0.5 + 0.5 * Math.sin(game.clock * 5);
        ctx.save();
        ctx.globalAlpha = 0.35 + pulse * 0.35;
        ctx.strokeStyle = moves === 1 ? c.moveCritical : c.moveWarning;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]); ctx.lineDashOffset = -game.clock * 30;
        ctx.strokeRect(x - 4, y - 4, w + 8, h + 8);
        ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.font = `600 11px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)';
      ctx.fillText('MOVES REMAINING', x + 10, y + 8);
      ctx.font = `700 26px ${CONFIG.font}`;
      const countColor = critical ? c.moveCritical
        : warn ? c.moveWarning
        : session.moveRefundFlash > 0 ? c.moveRefund : c.frost;
      ctx.fillStyle = countColor;
      ctx.fillText(`${moves}`, x + 10, y + 24);
      ctx.font = `500 13px ${CONFIG.font}`;
      ctx.fillStyle = 'rgba(230, 245, 251, 0.55)';
      ctx.fillText(`/ ${max}`, x + 10 + (moves >= 10 ? 34 : 22), y + 34);
      const pipX = x + 80, pipY = y + 30, pipW = 6, pipH = 16, pipGap = 2;
      for (let i = 0; i < max; i++) {
        const filled = i < moves;
        const px = pipX + i * (pipW + pipGap);
        if (px + pipW > x + w - 8) break;
        ctx.fillStyle = filled
          ? (warn ? c.moveWarning : critical ? c.moveCritical : c.moveNormal)
          : 'rgba(63, 168, 201, 0.2)';
        ctx.fillRect(px, pipY, pipW, pipH);
      }
      if (warn && !critical) {
        const blink = 0.5 + 0.5 * Math.sin(game.clock * 6);
        ctx.font = `700 10px ${CONFIG.font}`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = `rgba(251, 191, 36, ${0.6 + blink * 0.4})`;
        ctx.fillText(`⚠ ${moves} MOVE${moves === 1 ? '' : 'S'} LEFT`, x + 10, y + h - 6);
      }
      if (critical) {
        ctx.font = `700 10px ${CONFIG.font}`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = c.moveCritical;
        ctx.fillText('✗ NO MOVES LEFT', x + 10, y + h - 6);
      }
      if (session.moveRefundFlash > 0) {
        const alpha = clamp(session.moveRefundFlash, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `700 14px ${CONFIG.font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = c.moveRefund;
        ctx.fillText('+1 MOVE REFUNDED', x + w / 2, y - 14);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // ========== LEVEL 3: Frostbite Corridor (Phase 11) =======================

  class FrostbiteCorridor extends Level {
    static meta = { id: 3, label: 'Frostbite Corridor' };

    init() {
      const s = CONFIG.level3;
      const session = game.session;

      const sectionDefs = [
        {
          id: 0, label: 'SECTION A', color: CONFIG.colors.sectionA, glow: CONFIG.colors.sectionAGlow,
          x: 110, strips: [
            { y: 250, len: 190, thick: 16, id: 0, init: 30, target: s.sectionTargetTemps[0] },
            { y: 320, len: 170, thick: 14, id: 1, init: 45, target: s.sectionTargetTemps[0] },
          ],
          latch: { x: 360, y: 285 },
        },
        {
          id: 1, label: 'SECTION B', color: CONFIG.colors.sectionB, glow: CONFIG.colors.sectionBGlow,
          x: 470, strips: [
            { y: 250, len: 190, thick: 16, id: 2, init: 20, target: s.sectionTargetTemps[1] },
            { y: 320, len: 170, thick: 14, id: 3, init: 55, target: s.sectionTargetTemps[1] },
          ],
          latch: { x: 720, y: 285 },
        },
        {
          id: 2, label: 'SECTION C', color: CONFIG.colors.sectionC, glow: CONFIG.colors.sectionCGlow,
          x: 830, strips: [
            { y: 380, len: 170, thick: 14, id: 4, init: 40, target: s.sectionTargetTemps[2] },
            { y: 450, len: 190, thick: 16, id: 5, init: 15, target: s.sectionTargetTemps[2] },
          ],
          latch: { x: 1080, y: 415 },
        },
      ];

      const allStrips = [];
      this.sections = [];
      for (const def of sectionDefs) {
        const secStrips = def.strips.map(sd => {
          const strip = new BimetalStrip({
            x: def.x, y: sd.y, length: sd.len, thickness: sd.thick, id: sd.id,
            initialHeat: HeatCalc.tempToHeat(sd.init),
            targetHeat: HeatCalc.tempToHeat(sd.target),
          });
          strip.setBend(HeatCalc.tempToHeat(sd.init) * CONFIG.strip.bendMax);
          return strip;
        });
        allStrips.push(...secStrips);
        this.sections.push({
          id: def.id, label: def.label, color: def.color, glow: def.glow,
          strips: secStrips, latchIndex: def.id,
          targetTemp: s.sectionTargetTemps[def.id],
          bounds: { x: def.x - 30, y: def.strips[0].y - 60, w: 320, h: 190 },
        });
      }
      this.strips = allStrips;

      this.latches = sectionDefs.map((def, i) => ({
        id: i, sectionId: def.id,
        strip: this.sections[i].strips[0],
        activated: false,
        position: { x: def.latch.x, y: def.latch.y },
        targetTemp: s.sectionTargetTemps[def.id],
      }));

      // Phase 11: moving fracture zones.
      // Each zone has a `phaseOffset` (in seconds) that staggers its cycle so
      // the player can never be hit by all zones simultaneously. Every zone
      // shares the same cycle durations (from CONFIG.movingZones.cycle),
      // making hazard timing predictable and learnable.
      this.fractureZones = [
        { x: 130, y: 210, w: 200, h: 150, sectionId: 0, phaseOffset: 0.0 },
        { x: 490, y: 210, w: 200, h: 150, sectionId: 1, phaseOffset: 3.0 },
        { x: 850, y: 350, w: 200, h: 150, sectionId: 2, phaseOffset: 6.0 },
      ];

      session.strips = this.strips;
      session.latches = this.latches;
      session.selectedStrip = -1;
      session.matchFeedback = null;
      session.matchCount = 0;
      session.movesRemaining = s.moves;
      session.movesMax = s.moves;
      session.moveConsumeTimer = 0;
      session.movePulse = 0;
      session.moveRefundFlash = 0;
      session.pendingGameOver = false;
      session.gameOverReason = null;
      session.levelComplete = false;
      session.tutorialStep = 4;
      session.tutorialComplete = true;
      session.tutorialDismissed = true;
      session.tutorialHintTimer = 0;
      session.firstSelectionDone = true;
      session.bendExplained = true;
      session.matchExplained = true;
      session.refundExplained = true;
      session.refundPopup = null;
      session.latchAnim = null;
      session.doorOpenProgress = 0;
      session.completionAnim = null;
      session.activeLaneId = -1;
      session.wrongLaneFlash = 0;
      session.wrongLaneLatchId = -1;
      session.latchActivationEffects = [];
      session.timeRemaining = s.timeLimit;
      session.timeMax = s.timeLimit;
      session.fractureCooldowns = {};
      session.fractureFlash = 0;
      session.fracturePopups = [];
      session.fractureEvents = 0;
      session.zoneCycleTime = 0;
      session.fractureParticles = [];
      session.fractureParticleAccum = 0;
      session.fractureFailures = 0;
      session.fractureFlashIntensity = 0;
      session.fractureGameOverPending = false;
    }

    // ---- Phase 11 helpers ------------------------------------------------

    /** Returns the cycle state for a zone at the current session time. */
    getZoneState(zone) {
      const cycleCfg = CONFIG.movingZones.cycle;
      const total = cycleCfg.safe + cycleCfg.warning + cycleCfg.danger + cycleCfg.cooldown;
      let t = (game.session.zoneCycleTime + zone.phaseOffset) % total;
      if (t < 0) t += total;

      if (t < cycleCfg.safe) {
        return {
          phase: 'safe',
          remaining: cycleCfg.safe - t,
          progress: t / cycleCfg.safe,
          isDangerous: false,
        };
      }
      t -= cycleCfg.safe;
      if (t < cycleCfg.warning) {
        return {
          phase: 'warning',
          remaining: cycleCfg.warning - t,
          progress: t / cycleCfg.warning,
          isDangerous: false,
        };
      }
      t -= cycleCfg.warning;
      if (t < cycleCfg.danger) {
        return {
          phase: 'danger',
          remaining: cycleCfg.danger - t,
          progress: t / cycleCfg.danger,
          isDangerous: true,
        };
      }
      t -= cycleCfg.danger;
      return {
        phase: 'cooldown',
        remaining: cycleCfg.cooldown - t,
        progress: t / cycleCfg.cooldown,
        isDangerous: false,
      };
    }

    getSectionForStrip(strip) {
      for (const sec of this.sections) if (sec.strips.includes(strip)) return sec;
      return null;
    }

    sectionAllMatch(sec) { return sec.strips.every(st => st.isExactMatch()); }

    sectionAverageTemp(sec) {
      let sum = 0;
      for (const st of sec.strips) sum += HeatCalc.heatToTemp(st.heat);
      return Math.round(sum / sec.strips.length);
    }

    stripInFractureZone(strip) {
      const tip = strip.getTipPoint();
      const midX = (strip.x + tip.x) / 2;
      const midY = strip.y;
      for (const z of this.fractureZones) {
        if (midX >= z.x && midX <= z.x + z.w &&
            midY >= z.y && midY <= z.y + z.h) {
          return z;
        }
      }
      return null;
    }

    getBendMagnitudeNorm(strip) {
      return Math.abs(strip.bend) / CONFIG.strip.bendMax;
    }

    // ---- Phase 11 particle emitter ---------------------------------------

    spawnFractureParticles(x, y, count, spread = 40) {
      const session = game.session;
      const life = CONFIG.movingZones.crackParticleLife;
      const speed = CONFIG.movingZones.crackParticleSpeed;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const v = speed * (0.4 + Math.random() * 0.8);
        session.fractureParticles.push({
          x: x + (Math.random() - 0.5) * spread,
          y: y + (Math.random() - 0.5) * spread,
          vx: Math.cos(angle) * v,
          vy: Math.sin(angle) * v - 20,
          r: 1.5 + Math.random() * 2.2,
          life: life * (0.6 + Math.random() * 0.6),
          maxLife: life,
        });
      }
      // Soft cap on particles
      if (session.fractureParticles.length > 300) {
        session.fractureParticles.splice(0, session.fractureParticles.length - 300);
      }
    }

    // ---- Update ----------------------------------------------------------

    update(dt) {
      const strips = this.strips;
      const session = game.session;
      const levelCfg = CONFIG.level3;
      const mzCfg = CONFIG.movingZones;

      // --- Session timers ---
      if (session.moveConsumeTimer > 0) session.moveConsumeTimer -= dt;
      if (session.movePulse > 0) session.movePulse = Math.max(0, session.movePulse - dt * 3);
      if (session.moveRefundFlash > 0) session.moveRefundFlash = Math.max(0, session.moveRefundFlash - dt * 2.5);
      if (session.fractureFlash > 0) session.fractureFlash = Math.max(0, session.fractureFlash - dt * 2);
      if (session.fractureFlashIntensity > 0) {
        session.fractureFlashIntensity = Math.max(0, session.fractureFlashIntensity - dt * 1.8);
      }

      // Advance zone cycle clock (Phase 11)
      session.zoneCycleTime += dt;

      // Phase 11: fracture particles
      if (session.fractureParticles.length > 0) {
        for (let i = session.fractureParticles.length - 1; i >= 0; i--) {
          const p = session.fractureParticles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 60 * dt;
          p.life -= dt;
          if (p.life <= 0) session.fractureParticles.splice(i, 1);
        }
      }

      // Phase 11: emit crack particles from dangerous zones
      if (!reducedMotion) {
        session.fractureParticleAccum += dt * mzCfg.crackParticleRate;
        while (session.fractureParticleAccum >= 1) {
          session.fractureParticleAccum -= 1;
          for (const z of this.fractureZones) {
            const state = this.getZoneState(z);
            if (state.phase === 'danger' || state.phase === 'warning') {
              const count = state.phase === 'danger' ? 2 : 1;
              const px = z.x + Math.random() * z.w;
              const py = z.y + Math.random() * z.h;
              this.spawnFractureParticles(px, py, count, 20);
            }
          }
        }
      }

      if (session.matchFeedback) {
        session.matchFeedback.timer -= dt;
        if (session.matchFeedback.timer <= 0) session.matchFeedback = null;
      }
      if (session.refundPopup) {
        session.refundPopup.timer -= dt;
        session.refundPopup.y -= 30 * dt;
        if (session.refundPopup.timer <= 0) session.refundPopup = null;
      }
      if (session.latchAnim) {
        session.latchAnim.timer -= dt;
        if (session.latchAnim.timer <= 0) session.latchAnim = null;
      }
      if (session.doorOpenProgress < 1 && this.latches.every(l => l.activated)) {
        session.doorOpenProgress = Math.min(1, session.doorOpenProgress + dt / CONFIG.latchAnim.doorOpenTime);
      }
      if (session.completionAnim) {
        const ca = session.completionAnim;
        ca.timer -= dt;
        for (const p of ca.particles) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vy += 180 * dt; p.life -= dt;
        }
        if (ca.timer <= 0) session.completionAnim = null;
      }
      if (session.latchActivationEffects.length > 0) {
        for (let i = session.latchActivationEffects.length - 1; i >= 0; i--) {
          const fx = session.latchActivationEffects[i];
          fx.timer -= dt;
          if (fx.timer <= 0) session.latchActivationEffects.splice(i, 1);
        }
      }
      if (session.fracturePopups.length > 0) {
        for (let i = session.fracturePopups.length - 1; i >= 0; i--) {
          const popup = session.fracturePopups[i];
          popup.timer -= dt;
          popup.y -= 40 * dt;
          if (popup.timer <= 0) session.fracturePopups.splice(i, 1);
        }
      }
      for (const key of Object.keys(session.fractureCooldowns)) {
        session.fractureCooldowns[key] -= dt;
        if (session.fractureCooldowns[key] <= 0) delete session.fractureCooldowns[key];
      }

      // Level timer
      if (!session.levelComplete && session.timeMax > 0) {
        session.timeRemaining = Math.max(0, session.timeRemaining - dt);
        if (session.timeRemaining <= 0) {
          const allLatchesDone = this.latches.every(l => l.activated);
          if (!allLatchesDone) {
            session.gameOverReason = 'time_expired';
            setState(GameState.GAME_OVER);
            return;
          }
        }
      }

      // Mouse selection
      if (Input.mouse.clicked && Input.mouse.inside) {
        const mx = Input.mouse.worldX, my = Input.mouse.worldY;
        let clickedStrip = -1;
        for (let i = strips.length - 1; i >= 0; i--) {
          if (strips[i].hitTest(mx, my)) { clickedStrip = i; break; }
        }
        for (let i = 0; i < strips.length; i++) strips[i].selected = (i === clickedStrip);
        session.selectedStrip = clickedStrip;
        if (clickedStrip >= 0) {
          const strip = strips[clickedStrip];
          const sec = this.getSectionForStrip(strip);
          session.activeLaneId = sec ? sec.id : -1;
          Audio.resume();
        }
      }

      // Keyboard bending
      const canBend = session.movesRemaining > 0 && game.state === GameState.PLAYING;
      const selectedIdx = session.selectedStrip;
      if (selectedIdx >= 0 && selectedIdx < strips.length) {
        const strip = strips[selectedIdx];
        const leftDown = Input.isDown('KeyA') || Input.isDown('ArrowLeft');
        const rightDown = Input.isDown('KeyD') || Input.isDown('ArrowRight');
        if (canBend && !strip.latched) {
          if (leftDown && !rightDown) strip.startBendLeft();
          else if (rightDown && !leftDown) strip.startBendRight();
          else strip.stopBending();
        } else strip.stopBending();
      } else {
        for (const strip of strips) strip.stopBending();
      }

      // Update strips
      for (const strip of strips) strip.update(dt, canBend);

      // === Phase 11: Fracture collision detection ===
      // A strip fractures if:
      //   - it is inside a zone,
      //   - the zone is in its DANGEROUS phase,
      //   - the strip's bend magnitude > threshold,
      //   - the strip has no active cooldown,
      //   - the strip is not latched,
      //   - the strip is actively being bent (input-driven).
      // This gives the player full control and never causes unavoidable failure.
      if (canBend && selectedIdx >= 0 && selectedIdx < strips.length) {
        const strip = strips[selectedIdx];
        if (!strip.latched) {
          const zone = this.stripInFractureZone(strip);
          if (zone) {
            const zoneState = this.getZoneState(zone);
            const bendNorm = this.getBendMagnitudeNorm(strip);
            if (zoneState.isDangerous && bendNorm > levelCfg.fracture.bendThreshold) {
              const cdKey = String(strip.id);
              if (!session.fractureCooldowns[cdKey]) {
                // ---- TRIGGER FRACTURE ----
                strip.triggerFracture();
                session.fractureCooldowns[cdKey] = levelCfg.fracture.cooldown;
                session.fractureEvents++;
                session.fractureFailures++;
                session.fractureFlash = levelCfg.fracture.flashDuration;
                session.fractureFlashIntensity = 1;

                // Move penalty
                session.movesRemaining = Math.max(0, session.movesRemaining - levelCfg.fracture.movePenalty);
                session.movePulse = 1;
                session.moveConsumeTimer = Math.max(session.moveConsumeTimer, 0.25);

                // Popup + particles + audio
                const tip = strip.getTipPoint();
                session.fracturePopups.push({
                  x: tip.x,
                  y: tip.y - 30,
                  timer: levelCfg.fracture.popupDuration,
                  text: `FRACTURE! −${levelCfg.fracture.movePenalty} MOVES`,
                });
                this.spawnFractureParticles(tip.x, tip.y, 14, 30);
                Audio.fracture();

                strip.setMatchFeedback('fail');

                // Instant game over after too many fractures
                if (session.fractureFailures >= levelCfg.fracture.maxFractures) {
                  session.fractureGameOverPending = true;
                } else if (session.movesRemaining <= 0) {
                  const allLatchesDone = this.latches.every(l => l.activated);
                  if (!allLatchesDone) session.pendingGameOver = true;
                }
              }
            }
          }
        }
      }

      // Phase 11: audible warning when a strip is being bent inside a warning/danger zone
      if (canBend && selectedIdx >= 0 && selectedIdx < strips.length) {
        const strip = strips[selectedIdx];
        if (!strip.latched) {
          const zone = this.stripInFractureZone(strip);
          if (zone) {
            const zs = this.getZoneState(zone);
            const bendNorm = this.getBendMagnitudeNorm(strip);
            const nearThreshold = bendNorm > levelCfg.fracture.warningRatio;
            if (zs.phase === 'warning' && nearThreshold) {
              Audio.mightBeep(CONFIG.movingZones.warningBeepHz, CONFIG.movingZones.beepGain, 300);
            } else if (zs.isDangerous) {
              Audio.mightBeep(CONFIG.movingZones.dangerBeepHz, CONFIG.movingZones.beepGain, 220);
            }
          }
        }
      }

      // Move consumption
      if (selectedIdx >= 0 && selectedIdx < strips.length && canBend) {
        const strip = strips[selectedIdx];
        if (!strip.latched && strip.hasChangedStep() && session.moveConsumeTimer <= 0) {
          strip.consumeStep();
          session.movesRemaining = Math.max(0, session.movesRemaining - 1);
          session.moveConsumeTimer = CONFIG.moves.consumeCooldown;
          session.movePulse = 1;
          if (session.movesRemaining <= 0) {
            const allLatchesDone = this.latches.every(l => l.activated);
            if (!allLatchesDone) session.pendingGameOver = true;
          }
        }
      }

      // Phase 11: fracture-based game over takes priority
      if (session.fractureGameOverPending && session.movePulse <= 0.1) {
        session.fractureGameOverPending = false;
        session.gameOverReason = 'fracture_failure';
        setState(GameState.GAME_OVER);
        return;
      }

      // Pending game over
      if (session.pendingGameOver && session.movePulse <= 0.1) {
        session.pendingGameOver = false;
        const allLatchesDone = this.latches.every(l => l.activated);
        if (!allLatchesDone) {
          session.gameOverReason = 'out_of_moves';
          setState(GameState.GAME_OVER);
        }
      }

      // Hover
      const mx = Input.mouse.worldX, my = Input.mouse.worldY;
      for (let i = 0; i < strips.length; i++) {
        strips[i].hovered = Input.mouse.inside && strips[i].hitTest(mx, my) && i !== selectedIdx;
      }

      // Session temperature
      if (selectedIdx >= 0 && selectedIdx < strips.length) {
        session.temperature = strips[selectedIdx].heat;
      } else {
        let sum = 0;
        for (const s of strips) sum += s.heat;
        session.temperature = sum / strips.length;
      }
    }

    // ---- Render ----------------------------------------------------------

    render(ctx) {
      const session = game.session;
      const c = CONFIG.colors;

      this._renderCorridorBackdrop(ctx);
      this._renderSectionBackgrounds(ctx);
      this._renderFractureZones(ctx);
      this._renderSectionConnections(ctx);
      this._renderSectionStatus(ctx);

      for (const latch of this.latches) this._renderLatch(ctx, latch);
      for (const strip of this.strips) strip.render(ctx);
      this._renderLatchActivationEffects(ctx);
      this._renderFractureParticles(ctx);

      if (session.selectedStrip >= 0) this._renderSelectedInfo(ctx, this.strips[session.selectedStrip]);
      if (session.matchFeedback) this._renderMatchFeedback(ctx);

      if (session.refundPopup) {
        const rp = session.refundPopup;
        const alpha = clamp(rp.timer / 1.0, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `800 20px ${CONFIG.font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = c.moveRefund;
        ctx.shadowColor = c.matchGreenGlow; ctx.shadowBlur = 16;
        ctx.fillText('+1 MOVE', rp.x, rp.y);
        ctx.restore();
      }

      for (const popup of session.fracturePopups) {
        const alpha = clamp(popup.timer / CONFIG.level3.fracture.popupDuration, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `800 18px ${CONFIG.font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = c.fractureFlash;
        ctx.shadowColor = c.fractureFlash; ctx.shadowBlur = 14;
        ctx.fillText(popup.text, popup.x, popup.y);
        ctx.restore();
      }

      if (session.latchAnim) this._renderLatchBeam(ctx, session.latchAnim);
      if (session.completionAnim) this._renderCompletionAnim(ctx, session.completionAnim);
      this._renderMovePanel(ctx);
      this._renderLatchCounter(ctx);

      // Screen-space fracture flash (stronger for Phase 11 failures)
      if (session.fractureFlashIntensity > 0) {
        const alpha = clamp(session.fractureFlashIntensity, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha * 0.42;
        ctx.fillStyle = c.fractureFlash;
        ctx.fillRect(0, 0, CONFIG.world.width, CONFIG.world.height);
        ctx.restore();
      } else if (session.fractureFlash > 0) {
        const alpha = clamp(session.fractureFlash / CONFIG.level3.fracture.flashDuration, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha * 0.35;
        ctx.fillStyle = c.fractureFlash;
        ctx.fillRect(0, 0, CONFIG.world.width, CONFIG.world.height);
        ctx.restore();
      }

      const m = Input.mouse;
      if (m.inside) {
        ctx.strokeStyle = m.down ? c.copper : c.ice;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(m.worldX, m.worldY, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    _renderCorridorBackdrop(ctx) {
      const topShade = ctx.createLinearGradient(0, 130, 0, 200);
      topShade.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
      topShade.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = topShade;
      ctx.fillRect(60, 130, 1200, 70);
      const botShade = ctx.createLinearGradient(0, 500, 0, 560);
      botShade.addColorStop(0, 'rgba(0, 0, 0, 0)');
      botShade.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
      ctx.fillStyle = botShade;
      ctx.fillRect(60, 500, 1200, 60);
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.08)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(70, 180); ctx.lineTo(70, 500);
      ctx.moveTo(1210, 180); ctx.lineTo(1210, 500);
      ctx.stroke();
    }

    _renderSectionBackgrounds(ctx) {
      const session = game.session;
      const activeId = session.activeLaneId;
      for (const sec of this.sections) {
        const isActive = activeId === sec.id;
        const isDim = activeId !== -1 && !isActive;
        const b = sec.bounds;
        const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
        const baseColor = sec.id === 0 ? 'rgba(155, 231, 255,'
          : sec.id === 1 ? 'rgba(196, 165, 255,' : 'rgba(74, 222, 128,';
        grad.addColorStop(0, `${baseColor}0)`);
        grad.addColorStop(0.15, `${baseColor}${isActive ? 0.18 : isDim ? 0.06 : 0.1})`);
        grad.addColorStop(0.85, `${baseColor}${isActive ? 0.18 : isDim ? 0.06 : 0.1})`);
        grad.addColorStop(1, `${baseColor}0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.save();
        if (isActive) {
          const pulse = 0.55 + 0.45 * Math.sin(game.clock * 3.5);
          ctx.strokeStyle = sec.color;
          ctx.globalAlpha = 0.55 + pulse * 0.4;
          ctx.lineWidth = 2.4 + pulse * 0.8;
          ctx.shadowColor = sec.color;
          ctx.shadowBlur = 12 + pulse * 8;
          ctx.strokeRect(b.x, b.y, b.w, b.h);
        } else {
          ctx.strokeStyle = sec.color;
          ctx.globalAlpha = isDim ? 0.16 : 0.28;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 6]);
          ctx.strokeRect(b.x, b.y, b.w, b.h);
          ctx.setLineDash([]);
        }
        ctx.restore();
        ctx.font = `700 13px ${CONFIG.font}`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.globalAlpha = isDim ? 0.45 : isActive ? 1 : 0.75;
        ctx.fillStyle = sec.color;
        ctx.fillText(sec.label, b.x + 8, b.y + 6);
        ctx.globalAlpha = 1;
      }
    }

    // Phase 11: animated fracture zones with SAFE / WARNING / DANGER states
    _renderFractureZones(ctx) {
      const c = CONFIG.colors;
      const t = game.clock;

      for (const z of this.fractureZones) {
        const state = this.getZoneState(z);
        const phase = state.phase;

        // Color palette per phase
        let borderColor, fillColor, glowColor, labelText, pulseRate;
        if (phase === 'safe') {
          borderColor = c.zoneSafe;
          fillColor = 'rgba(74, 184, 224, 0.12)';
          glowColor = c.zoneSafeGlow;
          labelText = '◇ SAFE';
          pulseRate = 1.5;
        } else if (phase === 'warning') {
          borderColor = c.zoneWarning;
          fillColor = 'rgba(251, 191, 36, 0.16)';
          glowColor = c.zoneWarningGlow;
          labelText = '⚠ WARNING';
          pulseRate = 6.5;
        } else if (phase === 'danger') {
          borderColor = c.zoneDanger;
          fillColor = 'rgba(255, 58, 90, 0.22)';
          glowColor = c.zoneDangerGlow;
          labelText = '☠ DANGER';
          pulseRate = 9.0;
        } else {
          borderColor = 'rgba(155, 231, 255, 0.35)';
          fillColor = 'rgba(155, 231, 255, 0.06)';
          glowColor = 'rgba(155, 231, 255, 0.15)';
          labelText = '· RESET';
          pulseRate = 1.0;
        }

        const pulse = 0.5 + 0.5 * Math.sin(t * pulseRate + z.x * 0.01);
        const pulse2 = 0.5 + 0.5 * Math.sin(t * pulseRate * 1.6 + z.x * 0.02);

        ctx.save();

        // Glow background
        const grad = ctx.createLinearGradient(z.x, z.y, z.x + z.w, z.y + z.h);
        grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        grad.addColorStop(0.5, glowColor);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(z.x, z.y, z.w, z.h);

        // Phase-based fill
        ctx.fillStyle = fillColor;
        ctx.fillRect(z.x, z.y, z.w, z.h);

        // Border — dashed with animated offset
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = phase === 'danger' ? 3 : phase === 'warning' ? 2.5 : 1.8;
        ctx.setLineDash(phase === 'danger' ? [10, 4] : [8, 6]);
        ctx.lineDashOffset = -t * (phase === 'danger' ? 60 : 24);
        ctx.globalAlpha = phase === 'safe' ? 0.7 : 0.6 + pulse * 0.4;
        ctx.strokeRect(z.x, z.y, z.w, z.h);
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;

        // Chevrons along top edge
        const chevCount = Math.floor(z.w / 28);
        for (let i = 0; i < chevCount; i++) {
          const cx = z.x + 14 + i * 28;
          const cy = z.y + 6;
          const chevAlpha = phase === 'danger' ? 0.7 + pulse * 0.3
            : phase === 'warning' ? 0.5 + pulse2 * 0.4 : 0.35;
          ctx.fillStyle = borderColor;
          ctx.globalAlpha = chevAlpha;
          ctx.beginPath();
          ctx.moveTo(cx, cy + 6);
          ctx.lineTo(cx - 6, cy);
          ctx.lineTo(cx + 6, cy);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Corner brackets (always visible for zone framing)
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = phase === 'danger' ? 3 : 2;
        ctx.globalAlpha = 0.7;
        const cornerLen = 12;
        const corners = [
          [z.x, z.y, 1, 1],
          [z.x + z.w, z.y, -1, 1],
          [z.x, z.y + z.h, 1, -1],
          [z.x + z.w, z.y + z.h, -1, -1],
        ];
        for (const [cx, cy, sx, sy] of corners) {
          ctx.beginPath();
          ctx.moveTo(cx + sx * cornerLen, cy);
          ctx.lineTo(cx, cy);
          ctx.lineTo(cx, cy + sy * cornerLen);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Warning phase: expanding rings inside zone to draw attention
        if (phase === 'warning') {
          const ringCount = 3;
          for (let k = 0; k < ringCount; k++) {
            const ringPhase = ((t * 1.6 + k / ringCount) % 1);
            const cx = z.x + z.w * 0.5;
            const cy = z.y + z.h * 0.5;
            const radius = 10 + ringPhase * Math.min(z.w, z.h) * 0.55;
            ctx.strokeStyle = `rgba(251, 191, 36, ${(1 - ringPhase) * 0.4})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        // Danger phase: jagged crack lines
        if (phase === 'danger') {
          ctx.strokeStyle = `rgba(255, 210, 220, ${0.4 + pulse * 0.4})`;
          ctx.lineWidth = 1.4;
          const crackSeed = Math.floor(z.x * 0.1) + Math.floor(z.y * 0.05);
          for (let k = 0; k < 4; k++) {
            const startX = z.x + ((crackSeed + k * 47) % 100) / 100 * z.w;
            const startY = z.y + ((crackSeed + k * 73) % 100) / 100 * z.h;
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            let cx = startX, cy = startY;
            for (let seg = 0; seg < 5; seg++) {
              cx += (Math.random() - 0.5) * 22;
              cy += (Math.random() - 0.5) * 22;
              ctx.lineTo(cx, cy);
            }
            ctx.stroke();
          }
        }

        // Label + countdown
        ctx.font = `700 11px ${CONFIG.font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillStyle = borderColor;
        ctx.globalAlpha = 0.95;
        ctx.fillText(labelText, z.x + z.w / 2, z.y - 16);
        ctx.font = `600 10px ${CONFIG.font}`;
        ctx.globalAlpha = 0.65;
        ctx.fillText(`${state.remaining.toFixed(1)}s`, z.x + z.w / 2, z.y + z.h + 4);
        ctx.globalAlpha = 1;

        ctx.restore();
      }
    }

    _renderFractureParticles(ctx) {
      const session = game.session;
      if (session.fractureParticles.length === 0) return;
      ctx.save();
      for (const p of session.fractureParticles) {
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.globalAlpha = alpha * 0.9;
        ctx.fillStyle = CONFIG.colors.fractureCrack;
        ctx.shadowColor = CONFIG.colors.fractureFlash;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.5 + alpha * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderSectionConnections(ctx) {
      const session = game.session;
      const t = game.clock;
      for (const sec of this.sections) {
        const latch = this.latches[sec.latchIndex];
        if (!latch) continue;
        const isActive = session.activeLaneId === sec.id;
        const allMatch = this.sectionAllMatch(sec);
        const activated = latch.activated;
        for (const strip of sec.strips) {
          const tip = strip.getTipPoint();
          const fromX = tip.x, fromY = tip.y;
          const toX = latch.position.x - 28, toY = latch.position.y;
          ctx.save();
          ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(5, 13, 22, 0.7)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY);
          ctx.stroke();
          let traceColor;
          if (activated) traceColor = CONFIG.colors.matchGreen;
          else if (allMatch) traceColor = CONFIG.colors.targetMarker;
          else traceColor = sec.color;
          ctx.strokeStyle = traceColor;
          ctx.globalAlpha = activated ? 0.85 : allMatch ? 0.85 : isActive ? 0.55 : 0.28;
          ctx.lineWidth = activated ? 3 : isActive ? 2.5 : 1.8;
          ctx.beginPath();
          ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY);
          ctx.stroke();
          if (activated) {
            ctx.globalAlpha = 1;
            for (let k = 0; k < 4; k++) {
              const phase = ((t * 0.9 + k / 4) % 1);
              const dx = lerp(fromX, toX, phase);
              const dy = lerp(fromY, toY, phase);
              ctx.fillStyle = CONFIG.colors.matchGreenGlow;
              ctx.shadowColor = CONFIG.colors.matchGreenGlow;
              ctx.shadowBlur = 12;
              ctx.beginPath();
              ctx.arc(dx, dy, 3, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (allMatch) {
            ctx.globalAlpha = 1;
            for (let k = 0; k < 3; k++) {
              const phase = ((t * 1.5 + k / 3) % 1);
              const dx = lerp(fromX, toX, phase);
              const dy = lerp(fromY, toY, phase);
              ctx.fillStyle = CONFIG.colors.targetMarkerGlow;
              ctx.shadowColor = CONFIG.colors.targetMarkerGlow;
              ctx.shadowBlur = 10;
              ctx.beginPath();
              ctx.arc(dx, dy, 2.8, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (isActive) {
            ctx.globalAlpha = 0.7;
            for (let k = 0; k < 2; k++) {
              const phase = ((t * 0.5 + k / 2) % 1);
              const dx = lerp(fromX, toX, phase);
              const dy = lerp(fromY, toY, phase);
              ctx.fillStyle = sec.color;
              ctx.shadowColor = sec.color;
              ctx.shadowBlur = 8;
              ctx.beginPath();
              ctx.arc(dx, dy, 2.4, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
        }
      }
    }

    _renderSectionStatus(ctx) {
      const c = CONFIG.colors;
      const session = game.session;
      const panelX = 900, panelY = 20, panelW = 220, panelH = 160;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.92)';
      ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.font = `700 11px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(155, 231, 255, 0.85)';
      ctx.fillText('SECTION STATUS', panelX + 10, panelY + 8);
      for (let i = 0; i < this.sections.length; i++) {
        const sec = this.sections[i];
        const latch = this.latches[sec.latchIndex];
        const activated = latch.activated;
        const allMatch = this.sectionAllMatch(sec);
        const rowY = panelY + 28 + i * 42;
        const isActive = session.activeLaneId === sec.id;
        ctx.fillStyle = activated ? 'rgba(74, 222, 128, 0.12)'
          : isActive ? 'rgba(155, 231, 255, 0.08)' : 'rgba(5, 13, 22, 0.4)';
        ctx.fillRect(panelX + 8, rowY, panelW - 16, 36);
        ctx.strokeStyle = activated ? c.matchGreen : allMatch ? c.targetMarker : sec.color;
        ctx.lineWidth = activated ? 2 : 1.5;
        ctx.globalAlpha = activated || allMatch || isActive ? 0.9 : 0.4;
        ctx.strokeRect(panelX + 8, rowY, panelW - 16, 36);
        ctx.globalAlpha = 1;
        ctx.font = `700 10px ${CONFIG.font}`;
        ctx.fillStyle = activated ? c.matchGreen : sec.color;
        ctx.fillText(sec.label.replace('SECTION ', 'SEC '), panelX + 14, rowY + 5);
        const statusText = activated ? '✓ LOCKED' : allMatch ? '◆ READY' : '○ PENDING';
        ctx.font = `700 9px ${CONFIG.font}`;
        ctx.textAlign = 'right';
        ctx.fillStyle = activated ? c.matchGreen : allMatch ? c.targetMarker : 'rgba(230, 245, 251, 0.5)';
        ctx.fillText(statusText, panelX + panelW - 14, rowY + 6);
        ctx.textAlign = 'left';
        const avg = this.sectionAverageTemp(sec);
        const diff = Math.abs(avg - sec.targetTemp);
        ctx.font = `600 11px ${CONFIG.font}`;
        ctx.fillStyle = allMatch ? c.matchGreen : c.frost;
        ctx.fillText(`${avg}°`, panelX + 14, rowY + 20);
        ctx.font = `500 9px ${CONFIG.font}`;
        ctx.fillStyle = allMatch ? c.matchGreen : 'rgba(230, 245, 251, 0.55)';
        ctx.fillText(
          allMatch ? 'ALL EXACT' : `TGT ${sec.targetTemp}° Δ${diff}°`,
          panelX + 44, rowY + 22
        );
      }
      ctx.font = `500 9px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.45)';
      ctx.fillText('Match both strips per section,', panelX + 10, panelY + panelH - 26);
      ctx.fillText('then press E / Space at the latch.', panelX + 10, panelY + panelH - 14);
    }

    _renderLatch(ctx, latch) {
      const c = CONFIG.colors;
      const p = latch.position;
      const pulse = 0.5 + 0.5 * Math.sin(game.clock * 4);
      const sec = this.sections[latch.sectionId];
      ctx.fillStyle = latch.activated ? 'rgba(74, 222, 128, 0.3)' : 'rgba(8, 20, 34, 0.9)';
      ctx.fillRect(p.x - 26, p.y - 26, 52, 52);
      ctx.strokeStyle = latch.activated ? c.matchGreen : sec.color;
      ctx.lineWidth = latch.activated ? 3 : 2;
      ctx.strokeRect(p.x - 26, p.y - 26, 52, 52);
      if (!latch.activated) {
        ctx.save();
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.35 + pulse * 0.35})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]); ctx.lineDashOffset = -game.clock * 20;
        ctx.strokeRect(p.x - 34, p.y - 34, 68, 68);
        ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
      ctx.fillStyle = latch.activated ? c.matchGreen : 'rgba(155, 231, 255, 0.2)';
      ctx.fill();
      ctx.strokeStyle = latch.activated ? c.matchGreenGlow : sec.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      if (latch.activated) {
        ctx.strokeStyle = '#0a1a12'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x - 6, p.y);
        ctx.lineTo(p.x - 1, p.y + 5);
        ctx.lineTo(p.x + 7, p.y - 5);
        ctx.stroke();
      } else {
        ctx.save();
        ctx.globalAlpha = 0.7 + pulse * 0.3;
        ctx.font = `700 11px ${CONFIG.font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = c.targetMarker;
        ctx.fillText(`TARGET ${latch.targetTemp}°`, p.x, p.y - 34);
        ctx.restore();
      }
      ctx.font = `600 10px ${CONFIG.font}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = latch.activated ? c.matchGreen : 'rgba(155, 231, 255, 0.7)';
      ctx.fillText(latch.activated ? 'LATCHED' : 'LATCH', p.x, p.y + 30);
    }

    _renderLatchActivationEffects(ctx) {
      const session = game.session;
      for (const fx of session.latchActivationEffects) {
        const progress = 1 - (fx.timer / fx.duration);
        const eased = easeOutCubic(progress);
        const p = fx.position;
        ctx.save();
        for (let k = 0; k < 2; k++) {
          const ringProgress = clamp(progress - k * 0.15, 0, 1);
          if (ringProgress <= 0) continue;
          const radius = 18 + ringProgress * 90;
          const alpha = (1 - ringProgress) * 0.65;
          ctx.strokeStyle = `rgba(74, 222, 128, ${alpha})`;
          ctx.lineWidth = 3 - ringProgress * 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          ctx.stroke();
        }
        const glowAlpha = (1 - progress) * 0.85;
        const glowRadius = 22 + eased * 30;
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowRadius);
        grad.addColorStop(0, `rgba(134, 239, 172, ${glowAlpha})`);
        grad.addColorStop(0.5, `rgba(74, 222, 128, ${glowAlpha * 0.6})`);
        grad.addColorStop(1, 'rgba(74, 222, 128, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, glowRadius, 0, Math.PI * 2);
        ctx.fill();
        for (let k = 0; k < 8; k++) {
          const angle = (k / 8) * Math.PI * 2 + progress * 2;
          const dist = 8 + eased * 56;
          const sx = p.x + Math.cos(angle) * dist;
          const sy = p.y + Math.sin(angle) * dist;
          const sparkAlpha = (1 - progress) * 0.95;
          ctx.fillStyle = `rgba(134, 239, 172, ${sparkAlpha})`;
          ctx.shadowColor = 'rgba(134, 239, 172, 0.9)';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(sx, sy, 3 * (1 - progress * 0.6), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _renderSelectedInfo(ctx, strip) {
      const c = CONFIG.colors;
      const sec = this.getSectionForStrip(strip);
      const panelW = 240, panelH = 100, panelX = 20, panelY = 100;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.9)';
      ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = strip.isExactMatch() ? c.matchGreen : (sec ? sec.color : c.stripSelected);
      ctx.lineWidth = 2;
      ctx.strokeRect(panelX, panelY, panelW, panelH);
      ctx.font = `700 11px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : (sec ? sec.color : c.stripSelected);
      ctx.fillText(`STRIP #${strip.id + 1} — ${sec ? sec.label : ''}`, panelX + 10, panelY + 8);
      const curT = HeatCalc.heatToTemp(strip.heat);
      const tgtT = HeatCalc.heatToTemp(strip.targetHeat);
      ctx.font = `700 15px ${CONFIG.font}`;
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.frost;
      ctx.fillText(`Now: ${curT}°`, panelX + 10, panelY + 26);
      ctx.font = `600 12px ${CONFIG.font}`;
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : c.targetMarker;
      ctx.fillText(`Target: ${tgtT}°`, panelX + 120, panelY + 28);
      const diff = Math.abs(curT - tgtT);
      ctx.font = `500 10px ${CONFIG.font}`;
      ctx.fillStyle = strip.isExactMatch() ? c.matchGreen : 'rgba(230, 245, 251, 0.6)';
      ctx.fillText(
        strip.isExactMatch() ? '✓ EXACT MATCH' : `Δ ${diff}° — Step ${strip.getStep()}/${strip.getTargetStep()}`,
        panelX + 10, panelY + 50
      );
      // Phase 11: zone phase hint for selected strip
      const zone = this.stripInFractureZone(strip);
      if (zone) {
        const zs = this.getZoneState(zone);
        const bendNorm = this.getBendMagnitudeNorm(strip);
        const danger = bendNorm > CONFIG.level3.fracture.warningRatio;
        let phaseText;
        if (zs.phase === 'safe') phaseText = `◇ ZONE SAFE — ${zs.remaining.toFixed(1)}s`;
        else if (zs.phase === 'warning') phaseText = `⚠ ZONE WARNING — ${zs.remaining.toFixed(1)}s`;
        else if (zs.phase === 'danger') phaseText = `☠ ZONE DANGEROUS — ${zs.remaining.toFixed(1)}s`;
        else phaseText = `· ZONE RESET — ${zs.remaining.toFixed(1)}s`;
        ctx.font = `700 10px ${CONFIG.font}`;
        ctx.fillStyle = zs.isDangerous ? c.zoneDanger
          : zs.phase === 'warning' ? c.zoneWarning : c.zoneSafe;
        ctx.fillText(phaseText, panelX + 10, panelY + 70);
        if (danger) {
          ctx.font = `600 10px ${CONFIG.font}`;
          ctx.fillStyle = c.fractureFlash;
          ctx.fillText('⚠ OVER-BEND RISK', panelX + 10, panelY + 84);
        }
      }
    }

    _renderMatchFeedback(ctx) {
      const fb = game.session.matchFeedback, c = CONFIG.colors;
      const alpha = clamp(fb.timer / 0.8, 0, 1);
      const isSuccess = fb.type === 'success';
      const bannerW = 460, bannerH = 60;
      const bannerX = (CONFIG.world.width - bannerW) / 2;
      const bannerY = 240;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = isSuccess ? 'rgba(74, 222, 128, 0.25)' : 'rgba(255, 106, 87, 0.25)';
      ctx.fillRect(bannerX, bannerY, bannerW, bannerH);
      ctx.strokeStyle = isSuccess ? c.matchGreen : c.mismatchRed;
      ctx.lineWidth = 3;
      ctx.strokeRect(bannerX, bannerY, bannerW, bannerH);
      ctx.font = `700 22px ${CONFIG.font}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = isSuccess ? c.matchGreen : c.mismatchRed;
      ctx.fillText(
        isSuccess ? '✓ LATCH ACTIVATED' : '✗ TEMPERATURE MISMATCH',
        CONFIG.world.width / 2, bannerY + bannerH / 2
      );
      ctx.restore();
    }

    _renderLatchBeam(ctx, anim) {
      const c = CONFIG.colors;
      const t = 1 - (anim.timer / CONFIG.latchAnim.travelTime);
      const from = anim.from, to = anim.to;
      const px = lerp(from.x, to.x, t);
      const py = lerp(from.y, to.y, t);
      ctx.save();
      ctx.strokeStyle = `rgba(74, 222, 128, ${0.8 * (1 - t)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y); ctx.lineTo(px, py);
      ctx.stroke();
      ctx.fillStyle = c.matchGreen;
      ctx.shadowColor = c.matchGreenGlow; ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(px, py, 8 + (1 - t) * 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _renderCompletionAnim(ctx, anim) {
      for (const p of anim.particles) {
        if (p.life <= 0) continue;
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color; ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _renderLatchCounter(ctx) {
      const c = CONFIG.colors;
      const total = this.latches.length;
      const done = this.latches.filter(l => l.activated).length;
      const x = 20, y = 20, w = 220, h = 50;
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = done === total ? c.matchGreen : 'rgba(155, 231, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      ctx.font = `600 12px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)';
      ctx.fillText('LATCHES ACTIVATED', x + 10, y + 8);
      ctx.font = `700 20px ${CONFIG.font}`;
      ctx.fillStyle = done === total ? c.matchGreen : c.frost;
      ctx.fillText(`${done} / ${total}`, x + 10, y + 24);
      for (let i = 0; i < this.latches.length; i++) {
        const latch = this.latches[i];
        const sec = this.sections[latch.sectionId];
        const px = x + w - 60 + i * 18;
        const py = y + 30;
        ctx.beginPath();
        ctx.arc(px, py, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = latch.activated ? c.matchGreen : 'rgba(63, 168, 201, 0.25)';
        ctx.fill();
        ctx.strokeStyle = latch.activated ? c.matchGreenGlow : sec.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    _renderMovePanel(ctx) {
      const c = CONFIG.colors;
      const session = game.session;
      const moves = session.movesRemaining;
      const max = session.movesMax;
      const warn = moves <= CONFIG.moves.warningThreshold && moves > 0;
      const critical = moves <= 0;
      const x = CONFIG.world.width - 240, y = 20, w = 220, h = 76;
      let shakeX = 0;
      if (moves === 1) shakeX = Math.sin(game.clock * 26) * 1.5;
      ctx.save();
      ctx.translate(shakeX, 0);
      ctx.fillStyle = 'rgba(8, 20, 34, 0.85)';
      ctx.fillRect(x, y, w, h);
      let borderColor = 'rgba(155, 231, 255, 0.5)';
      if (critical) borderColor = c.moveCritical;
      else if (warn) borderColor = c.moveWarning;
      else if (session.moveRefundFlash > 0) borderColor = c.moveRefund;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = session.movePulse > 0 ? 3 : 2;
      ctx.strokeRect(x, y, w, h);
      if (session.movePulse > 0) {
        ctx.save();
        ctx.globalAlpha = session.movePulse * 0.35;
        ctx.fillStyle = c.moveConsume;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }
      if (session.moveRefundFlash > 0) {
        ctx.save();
        ctx.globalAlpha = session.moveRefundFlash * 0.35;
        ctx.fillStyle = c.moveRefund;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }
      if (warn) {
        const pulse = 0.5 + 0.5 * Math.sin(game.clock * 5);
        ctx.save();
        ctx.globalAlpha = 0.35 + pulse * 0.35;
        ctx.strokeStyle = moves === 1 ? c.moveCritical : c.moveWarning;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]); ctx.lineDashOffset = -game.clock * 30;
        ctx.strokeRect(x - 4, y - 4, w + 8, h + 8);
        ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.font = `600 11px ${CONFIG.font}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(230, 245, 251, 0.7)';
      ctx.fillText('MOVES REMAINING', x + 10, y + 8);
      ctx.font = `700 26px ${CONFIG.font}`;
      const countColor = critical ? c.moveCritical
        : warn ? c.moveWarning
        : session.moveRefundFlash > 0 ? c.moveRefund : c.frost;
      ctx.fillStyle = countColor;
      ctx.fillText(`${moves}`, x + 10, y + 24);
      ctx.font = `500 13px ${CONFIG.font}`;
      ctx.fillStyle = 'rgba(230, 245, 251, 0.55)';
      ctx.fillText(`/ ${max}`, x + 10 + (moves >= 10 ? 34 : 22), y + 34);
      const pipX = x + 80, pipY = y + 30, pipW = 6, pipH = 16, pipGap = 2;
      for (let i = 0; i < max; i++) {
        const filled = i < moves;
        const px = pipX + i * (pipW + pipGap);
        if (px + pipW > x + w - 8) break;
        ctx.fillStyle = filled
          ? (warn ? c.moveWarning : critical ? c.moveCritical : c.moveNormal)
          : 'rgba(63, 168, 201, 0.2)';
        ctx.fillRect(px, pipY, pipW, pipH);
      }
      if (warn && !critical) {
        const blink = 0.5 + 0.5 * Math.sin(game.clock * 6);
        ctx.font = `700 10px ${CONFIG.font}`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = `rgba(251, 191, 36, ${0.6 + blink * 0.4})`;
        ctx.fillText(`⚠ ${moves} MOVE${moves === 1 ? '' : 'S'} LEFT`, x + 10, y + h - 6);
      }
      if (critical) {
        ctx.font = `700 10px ${CONFIG.font}`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = c.moveCritical;
        ctx.fillText('✗ NO MOVES LEFT', x + 10, y + h - 6);
      }
      if (session.moveRefundFlash > 0) {
        const alpha = clamp(session.moveRefundFlash, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `700 14px ${CONFIG.font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = c.moveRefund;
        ctx.fillText('+1 MOVE REFUNDED', x + w / 2, y - 14);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // ========================================================================
  // LATCH ACTIVATION (dispatch)
  // ========================================================================

  function tryActivateLatch() {
    const level = LevelManager.current;
    if (!level || !level.latches) return;
    const session = game.session;
    const selectedIdx = session.selectedStrip;
    if (selectedIdx < 0 || selectedIdx >= level.strips.length) return;
    const strip = level.strips[selectedIdx];

    if (level instanceof FrostbiteCorridor) {
      const section = level.getSectionForStrip(strip);
      if (!section) return;
      const latch = level.latches[section.latchIndex];
      if (!latch || latch.activated) return;
      const allMatch = level.sectionAllMatch(section);
      if (!allMatch) {
        for (const st of section.strips) {
          if (!st.isExactMatch()) st.setMatchFeedback('fail');
        }
        session.matchFeedback = { type: 'fail', timer: 0.8 };
        return;
      }
      latch.activated = true;
      for (const st of section.strips) {
        st.latched = true;
        st.setMatchFeedback('success');
      }
      session.matchCount++;
      const didRefund = session.movesRemaining < session.movesMax;
      if (didRefund) {
        session.movesRemaining = Math.min(session.movesMax, session.movesRemaining + CONFIG.moves.refundOnExact);
        session.moveRefundFlash = 1;
        session.refundPopup = { x: latch.position.x, y: latch.position.y - 60, timer: 1.0 };
        session.refundExplained = true;
      }
      session.latchActivationEffects.push({
        position: { x: latch.position.x, y: latch.position.y },
        duration: CONFIG.latchAnim.activationDuration,
        timer: CONFIG.latchAnim.activationDuration,
        sectionId: section.id,
      });
      session.matchFeedback = { type: 'success', timer: 1.2 };
      session.latchAnim = {
        timer: CONFIG.latchAnim.travelTime,
        from: { x: latch.position.x, y: latch.position.y },
        to: { x: CONFIG.door.x, y: CONFIG.door.y },
      };
      const allDone = level.latches.every(l => l.activated);
      if (allDone) {
        session.matchFeedback = { type: 'success', timer: 2.0 };
        session.levelComplete = true;
        session.completionAnim = { timer: 2.0, particles: createCompletionParticles() };
        setTimeout(() => {
          if (game.state === GameState.PLAYING) setState(GameState.LEVEL_COMPLETE);
        }, 1400);
      }
      return;
    }

    if (level instanceof DualValveChamber) {
      const lane = level.getLaneForStrip(strip);
      if (!lane) return;
      if (session.activeLaneId !== lane.id) {
        session.wrongLaneFlash = 1;
        session.wrongLaneLatchId = level.latches[lane.latchIndex].id;
        session.matchFeedback = { type: 'fail', timer: 0.8 };
        return;
      }
      const latch = level.latches[lane.latchIndex];
      if (!latch || latch.activated) return;
      const allMatch = level.laneAllMatch(lane);
      if (!allMatch) {
        for (const st of lane.strips) {
          if (!st.isExactMatch()) st.setMatchFeedback('fail');
        }
        session.matchFeedback = { type: 'fail', timer: 0.8 };
        return;
      }
      latch.activated = true;
      for (const st of lane.strips) {
        st.latched = true;
        st.setMatchFeedback('success');
      }
      session.matchCount++;
      const didRefund = session.movesRemaining < session.movesMax;
      if (didRefund) {
        session.movesRemaining = Math.min(session.movesMax, session.movesRemaining + CONFIG.moves.refundOnExact);
        session.moveRefundFlash = 1;
        session.refundPopup = { x: latch.position.x, y: latch.position.y - 60, timer: 1.0 };
        session.refundExplained = true;
      }
      session.latchActivationEffects.push({
        position: { x: latch.position.x, y: latch.position.y },
        duration: CONFIG.latchAnim.activationDuration,
        timer: CONFIG.latchAnim.activationDuration,
        laneId: lane.id,
      });
      session.matchFeedback = { type: 'success', timer: 1.2 };
      session.latchAnim = {
        timer: CONFIG.latchAnim.travelTime,
        from: { x: latch.position.x, y: latch.position.y },
        to: { x: CONFIG.door.x, y: CONFIG.door.y },
      };
      const allDone = level.latches.every(l => l.activated);
      if (allDone) {
        session.matchFeedback = { type: 'success', timer: 2.0 };
        session.levelComplete = true;
        session.completionAnim = { timer: 2.0, particles: createCompletionParticles() };
        setTimeout(() => {
          if (game.state === GameState.PLAYING) setState(GameState.LEVEL_COMPLETE);
        }, 1400);
      }
      return;
    }

    // Level 1
    let latch = null;
    for (const l of level.latches) if (l.strip === strip) { latch = l; break; }
    if (!latch || latch.activated) return;
    if (strip.isExactMatch()) {
      latch.activated = true;
      strip.latched = true;
      strip.setMatchFeedback('success');
      session.matchCount++;
      const didRefund = session.movesRemaining < session.movesMax;
      if (didRefund) {
        session.movesRemaining = Math.min(session.movesMax, session.movesRemaining + CONFIG.moves.refundOnExact);
        session.moveRefundFlash = 1;
        session.refundPopup = { x: CONFIG.world.width - 130, y: 110, timer: 1.0 };
        session.refundExplained = true;
      }
      session.matchFeedback = { type: 'success', timer: 1.2 };
      session.latchAnim = {
        timer: CONFIG.latchAnim.travelTime,
        from: { x: latch.position.x, y: latch.position.y },
        to: { x: CONFIG.door.x, y: CONFIG.door.y },
      };
      const allDone = level.latches.every(l => l.activated);
      if (allDone) {
        session.matchFeedback = { type: 'success', timer: 2.0 };
        session.levelComplete = true;
        session.completionAnim = { timer: 2.0, particles: createCompletionParticles() };
        setTimeout(() => {
          if (game.state === GameState.PLAYING) setState(GameState.LEVEL_COMPLETE);
        }, 1400);
      }
    } else {
      strip.setMatchFeedback('fail');
      session.matchFeedback = { type: 'fail', timer: 0.8 };
    }
  }

  function createCompletionParticles() {
    const particles = [];
    const cx = CONFIG.door.x, cy = CONFIG.door.y;
    const colors = [
      CONFIG.colors.matchGreen, CONFIG.colors.matchGreenGlow,
      CONFIG.colors.ice, CONFIG.colors.targetMarker, CONFIG.colors.frost,
    ];
    for (let i = 0; i < CONFIG.latchAnim.confettiCount; i++) {
      const angle = (i / CONFIG.latchAnim.confettiCount) * Math.PI * 2 + Math.random() * 0.5;
      const speed = 120 + Math.random() * 220;
      particles.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 80,
        r: 3 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1.4 + Math.random() * 0.8,
        maxLife: 2.2,
      });
    }
    return particles;
  }

  // ========================================================================
  // LEVEL REGISTRY & MANAGER
  // ========================================================================

  const LevelRegistry = [FrozenInitiation, DualValveChamber, FrostbiteCorridor];

  const LevelManager = {
    current: null, index: -1,
    load(index) {
      this.unload();
      this.index = clamp(index, 0, LevelRegistry.length - 1);
      const LevelClass = LevelRegistry[this.index];
      this.current = new LevelClass(game);
      this.current.init();
      game.session.levelIndex = this.index;
    },
    unload() { if (this.current) this.current.destroy(); this.current = null; },
    update(dt) { if (this.current) this.current.update(dt); },
    render(ctx) { if (this.current) this.current.render(ctx); },
    get label() { return this.current ? this.current.constructor.meta.label : '-'; },
  };

  /* ------------------------------------------------------------------------
     8. SCENES & HUD
     ------------------------------------------------------------------------ */

  const TitleScene = {
    strip: null,
    enter() { this.strip = createDoorStrip(); },
    update() {
      const t = reducedMotion ? 0.3 : Math.sin(game.clock * 0.6) * 0.8;
      this.strip.setTemperature(t);
      this.temperature = t;
    },
    render(ctx) { this.strip.render(ctx); },
    temperature: 0,
  };

  const Hud = {
    lastChamber: '', lastTemp: '', lastMoves: '', lastTimer: '',
    update() {
      const label = LevelManager.label;
      if (label !== this.lastChamber) {
        dom.hudChamber.textContent = label;
        this.lastChamber = label;
      }
      const temp = HeatCalc.heatToTemp(game.session.temperature);
      const text = `${temp}°`;
      if (text !== this.lastTemp) {
        dom.hudTemp.textContent = text;
        this.lastTemp = text;
      }
      const movesText = `${game.session.movesRemaining} / ${game.session.movesMax}`;
      if (dom.hudMoves && movesText !== this.lastMoves) {
        dom.hudMoves.textContent = movesText;
        this.lastMoves = movesText;
      }
      if (dom.hudTimer) {
        if (game.session.timeMax > 0) {
          dom.hudTimer.parentElement.hidden = false;
          const timerText = HeatCalc.formatClock(game.session.timeRemaining);
          if (timerText !== this.lastTimer) {
            dom.hudTimer.textContent = timerText;
            this.lastTimer = timerText;
          }
        } else {
          dom.hudTimer.parentElement.hidden = true;
        }
      }
    },
  };

  function drawDebug(ctx) {
    const lines = [
      `FPS ${game.fps.toFixed(0)}`,
      `State ${game.state}`,
      `Level ${LevelManager.index + 1} of ${LevelRegistry.length}`,
      `Mouse ${Input.mouse.worldX.toFixed(0)}, ${Input.mouse.worldY.toFixed(0)}`,
      `Canvas ${Renderer.cssWidth}x${Renderer.cssHeight} @${Renderer.dpr}x`,
      `Keys ${[...Input.keys].join(' ') || '-'}`,
      `Selected ${game.session.selectedStrip}`,
      `Active lane ${game.session.activeLaneId}`,
      `Strips ${game.session.strips.length}`,
      `Matches ${game.session.matchCount}`,
      `Moves ${game.session.movesRemaining}/${game.session.movesMax}`,
      `Tutorial step ${game.session.tutorialStep}`,
      `Timer ${game.session.timeMax.toFixed(0)} → ${game.session.timeRemaining.toFixed(1)}`,
      `Fractures ${game.session.fractureEvents} (${game.session.fractureFailures} failures)`,
      `Zone clock ${game.session.zoneCycleTime.toFixed(1)}s`,
    ];
    ctx.font = `500 13px ${CONFIG.font}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(5, 13, 22, 0.75)';
    ctx.fillRect(10, Renderer.cssHeight - 10 - lines.length * 18 - 8, 290, lines.length * 18 + 12);
    ctx.fillStyle = CONFIG.colors.ice;
    lines.forEach((l, i) => ctx.fillText(l, 18, Renderer.cssHeight - 10 - lines.length * 18 + i * 18));
  }

  /* ------------------------------------------------------------------------
     9. GAME FLOW
     ------------------------------------------------------------------------ */

  const $ = (sel) => document.querySelector(sel);

  const dom = {
    canvas: $('#game-canvas'),
    title: $('#title-screen'),
    pause: $('#pause-screen'),
    gameover: $('#gameover-screen'),
    gameoverReason: $('#gameover-reason'),
    levelComplete: $('#levelcomplete-screen'),
    levelCompleteTitle: $('#levelcomplete-title'),
    levelCompleteStats: $('#levelcomplete-stats'),
    hud: $('#hud'),
    hudChamber: $('#hud-chamber'),
    hudTemp: $('#hud-temp'),
    hudMoves: $('#hud-moves'),
    hudTimer: $('#hud-timer'),
    btnStart: $('#btn-start'),
    btnPause: $('#btn-pause'),
    btnRestart: $('#btn-restart'),
    btnResume: $('#btn-resume'),
    btnPauseRestart: $('#btn-pause-restart'),
    btnMenu: $('#btn-menu'),
    btnGameoverRestart: $('#btn-gameover-restart'),
    btnGameoverMenu: $('#btn-gameover-menu'),
    btnCompleteNext: $('#btn-complete-next'),
    btnCompleteReplay: $('#btn-complete-replay'),
    btnCompleteMenu: $('#btn-complete-menu'),
  };

  function setState(next) {
    game.state = next;
    const playing = next === GameState.PLAYING;
    const paused = next === GameState.PAUSED;
    const gameover = next === GameState.GAME_OVER;
    const complete = next === GameState.LEVEL_COMPLETE;

    dom.title.hidden = next !== GameState.TITLE;
    dom.hud.hidden = !(playing || paused || gameover || complete);
    dom.pause.hidden = !paused;
    if (dom.gameover) dom.gameover.hidden = !gameover;
    if (dom.levelComplete) dom.levelComplete.hidden = !complete;

    if (next === GameState.TITLE) dom.btnStart.focus();
    else if (paused) dom.btnResume.focus();
    else if (gameover && dom.btnGameoverRestart) dom.btnGameoverRestart.focus();
    else if (complete && dom.btnCompleteNext) dom.btnCompleteNext.focus();
    else if (playing && document.activeElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }

    if (gameover) {
      if (dom.gameoverReason) {
        if (game.session.gameOverReason === 'time_expired') {
          dom.gameoverReason.textContent = 'Time expired before all circuit latches were activated.';
        } else if (game.session.gameOverReason === 'fracture_failure') {
          dom.gameoverReason.textContent = 'Too many frost fractures. The thermal strips shattered.';
        } else if (game.session.gameOverReason === 'out_of_moves') {
          dom.gameoverReason.textContent = 'You ran out of moves before activating all circuit latches.';
        } else {
          dom.gameoverReason.textContent = 'You ran out of moves before activating all circuit latches.';
        }
      }
      const titleEl = document.querySelector('#gameover-screen .panel-title');
      if (titleEl) {
        if (game.session.gameOverReason === 'time_expired') titleEl.textContent = 'Time Expired';
        else if (game.session.gameOverReason === 'fracture_failure') titleEl.textContent = 'Frost Fracture';
        else titleEl.textContent = 'Out of Moves';
      }
    }

    if (complete) {
      const idx = LevelManager.index;
      const nextIdx = idx + 1;
      const hasNext = nextIdx < LevelRegistry.length;
      if (dom.levelCompleteTitle) dom.levelCompleteTitle.textContent = `Level ${idx + 1} Complete`;
      if (dom.levelCompleteStats) {
        if (idx === 2) {
          dom.levelCompleteStats.textContent = 'Frostbite Corridor stabilized. All three sections locked. The coolant valve is back online.';
        } else if (hasNext) {
          dom.levelCompleteStats.textContent = 'Chamber stabilized. The coolant valve is back online.';
        } else {
          dom.levelCompleteStats.textContent = 'All chambers stabilized. The cryogenic vault is fully operational.';
        }
      }
      if (dom.btnCompleteNext) {
        if (hasNext) {
          const nextMeta = LevelRegistry[nextIdx].meta;
          dom.btnCompleteNext.textContent = `Continue to Level ${nextMeta.id}: ${nextMeta.label}`;
          dom.btnCompleteNext.hidden = false;
        } else {
          dom.btnCompleteNext.hidden = true;
        }
      }
    }
  }

  function startGame() {
    Audio.resume();
    game.session = createSession();
    LevelManager.load(0);
    Input.clearHeld();
    setState(GameState.PLAYING);
  }

  function restartGame() {
    const idx = LevelManager.index >= 0 ? LevelManager.index : 0;
    game.session = createSession();
    LevelManager.load(idx);
    Input.clearHeld();
    setState(GameState.PLAYING);
  }

  function nextLevel() {
    const nextIdx = LevelManager.index + 1;
    if (nextIdx < LevelRegistry.length) {
      game.session = createSession();
      LevelManager.load(nextIdx);
      Input.clearHeld();
      setState(GameState.PLAYING);
    } else {
      goToTitle();
    }
  }

  function pauseGame() { if (game.state === GameState.PLAYING) setState(GameState.PAUSED); }
  function resumeGame() { if (game.state === GameState.PAUSED) setState(GameState.PLAYING); }
  function togglePause() {
    if (game.state === GameState.PLAYING) pauseGame();
    else if (game.state === GameState.PAUSED) resumeGame();
  }

  function goToTitle() {
    LevelManager.unload();
    game.session = createSession();
    TitleScene.enter();
    setState(GameState.TITLE);
  }

  function bindButtons() {
    dom.btnStart.addEventListener('click', startGame);
    dom.btnPause.addEventListener('click', pauseGame);
    dom.btnRestart.addEventListener('click', restartGame);
    dom.btnResume.addEventListener('click', resumeGame);
    dom.btnPauseRestart.addEventListener('click', restartGame);
    dom.btnMenu.addEventListener('click', goToTitle);
    if (dom.btnGameoverRestart) dom.btnGameoverRestart.addEventListener('click', restartGame);
    if (dom.btnGameoverMenu) dom.btnGameoverMenu.addEventListener('click', goToTitle);
    if (dom.btnCompleteNext) dom.btnCompleteNext.addEventListener('click', nextLevel);
    if (dom.btnCompleteReplay) dom.btnCompleteReplay.addEventListener('click', restartGame);
    if (dom.btnCompleteMenu) dom.btnCompleteMenu.addEventListener('click', goToTitle);
  }

  /* ------------------------------------------------------------------------
     10. MAIN LOOP
     ------------------------------------------------------------------------ */

  let lastTime = null;
  let accumulator = 0;

  function update(dt) {
    game.clock += dt;
    Environment.update(dt);
    switch (game.state) {
      case GameState.TITLE: TitleScene.update(dt); break;
      case GameState.PLAYING:
        game.session.time += dt;
        LevelManager.update(dt);
        Hud.update();
        break;
      case GameState.GAME_OVER: break;
      case GameState.LEVEL_COMPLETE:
        LevelManager.update(dt);
        Hud.update();
        break;
      default: break;
    }
  }

  function render() {
    const ctx = Renderer.ctx;
    Renderer.beginWorld();
    const temp = game.state === GameState.TITLE
      ? TitleScene.temperature : game.session.temperature;
    Environment.render(ctx, temp);
    if (game.state === GameState.TITLE) TitleScene.render(ctx);
    else LevelManager.render(ctx);
    if (game.debug) {
      Renderer.beginScreen();
      drawDebug(ctx);
    }
  }

  function frame(timestamp) {
    requestAnimationFrame(frame);
    const now = timestamp / 1000;
    if (lastTime === null) lastTime = now;
    const frameTime = Math.min(now - lastTime, CONFIG.maxFrame);
    lastTime = now;
    if (frameTime > 0) game.fps = lerp(game.fps || 60, 1 / frameTime, 0.1);
    accumulator += frameTime;
    while (accumulator >= CONFIG.step) {
      update(CONFIG.step);
      Input.endStep();
      accumulator -= CONFIG.step;
    }
    render();
  }

  function boot() {
    Renderer.init(dom.canvas);
    Environment.seed();
    window.addEventListener('resize', () => Environment.seed());
    bindInput();
    bindButtons();
    goToTitle();
    requestAnimationFrame(frame);
  }

  window.FrostValve = { CONFIG, game, Input, Renderer, LevelManager, LevelRegistry, HeatCalc, TutorialSystem, Audio };

  boot();
})();
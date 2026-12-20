/* ==========================================================================
   Frost Valve: Bimetallic Simulation
   Phase 1: project setup, canvas, vault environment, game states, game loop.

   File map
     1. CONFIG & constants
     2. Game state (custom state variables)
     3. Input (keyboard + mouse)
     4. Renderer (responsive canvas, world <-> screen)
     5. Drawing helpers (BimetalStrip)
     6. Environment (cryogenic vault backdrop)
     7. Levels (base class, registry, manager) - add new levels here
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
    // Logical world size. The canvas scales this to fit the window (letterboxed).
    world: { width: 1280, height: 720 },
    step: 1 / 60,          // fixed update step (seconds)
    maxFrame: 0.25,        // clamp long frames (tab switches, breakpoints)
    maxParticles: 110,
    floorY: 520,
    door: { x: 820, y: 310, r: 210 },
    tempRangeC: { min: -196, max: -40 }, // display range for normalized temperature
    colors: {
      abyss: '#050d16',
      hull: '#0c1a28',
      hullLight: '#16314a',
      ice: '#9be7ff',
      frost: '#e6f5fb',
      copper: '#d4824a',
      steel: '#8da2b3',
      alarm: '#ff6a57',
    },
    font: '"Bahnschrift","DIN Alternate","Arial Narrow","Helvetica Neue",Arial,sans-serif',
  });

  const reducedMotion = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;

  /* ------------------------------------------------------------------------
     2. GAME STATE
     ------------------------------------------------------------------------ */

  const GameState = Object.freeze({
    BOOT: 'boot',
    TITLE: 'title',
    PLAYING: 'playing',
    PAUSED: 'paused',
    // GAME_OVER: reserved for a later phase.
  });

  /** Per-run state. A fresh one is created on every Start / Restart. */
  function createSession() {
    return {
      time: 0,            // seconds of active play
      levelIndex: 0,      // index into LevelRegistry
      score: 0,
      temperature: 0,     // normalized: -1 (coldest) .. +1 (warmest)
      pressure: 0,        // coolant line pressure, 0..1 (placeholder)
      valveOpen: 0,       // valve opening, 0..1 (placeholder)
    };
  }

  /** Global game object shared by every system. */
  const game = {
    state: GameState.BOOT,
    session: createSession(),
    debug: false,
    fps: 0,
    clock: 0,             // always-running clock, drives ambient animation
  };

  /* ------------------------------------------------------------------------
     3. INPUT
     ------------------------------------------------------------------------ */

  const Input = {
    keys: new Set(),      // currently held (KeyboardEvent.code)
    pressed: new Set(),   // pressed since the last update step
    mouse: {
      x: 0, y: 0,         // client (CSS pixel) position
      worldX: 0, worldY: 0,
      down: false,
      clicked: false,     // true for one update step after a click
      inside: false,
    },

    isDown(code) { return this.keys.has(code); },
    wasPressed(code) { return this.pressed.has(code); },

    /** Call after each update step so one-shot flags last exactly one step. */
    endStep() {
      this.pressed.clear();
      this.mouse.clicked = false;
    },

    clearHeld() {
      this.keys.clear();
      this.mouse.down = false;
    },

    updateMouse(clientX, clientY) {
      const m = this.mouse;
      m.x = clientX;
      m.y = clientY;
      const w = Renderer.toWorld(clientX, clientY);
      m.worldX = w.x;
      m.worldY = w.y;
    },
  };

  const PREVENT_DEFAULT_KEYS = new Set([
    'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  ]);

  function bindInput() {
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const active = document.activeElement;
      const onButton = active && active.tagName === 'BUTTON';

      if (game.state === GameState.PLAYING && PREVENT_DEFAULT_KEYS.has(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;

      Input.keys.add(e.code);
      Input.pressed.add(e.code);

      switch (e.code) {
        case 'Enter':
          // Buttons handle Enter themselves; only start from the bare title screen.
          if (game.state === GameState.TITLE && !onButton) startGame();
          break;
        case 'Escape':
        case 'KeyP':
          togglePause();
          break;
        case 'KeyR':
          if (game.state === GameState.PLAYING || game.state === GameState.PAUSED) restartGame();
          break;
        case 'F3':
          e.preventDefault();
          game.debug = !game.debug;
          break;
        default:
          break;
      }
    });

    window.addEventListener('keyup', (e) => {
      Input.keys.delete(e.code);
    });

    window.addEventListener('pointermove', (e) => {
      Input.updateMouse(e.clientX, e.clientY);
    });

    dom.canvas.addEventListener('pointerenter', () => { Input.mouse.inside = true; });
    dom.canvas.addEventListener('pointerleave', () => { Input.mouse.inside = false; });

    dom.canvas.addEventListener('pointerdown', (e) => {
      Input.updateMouse(e.clientX, e.clientY);
      Input.mouse.down = true;
      Input.mouse.clicked = true;
    });

    window.addEventListener('pointerup', () => { Input.mouse.down = false; });
    window.addEventListener('pointercancel', () => { Input.mouse.down = false; });

    dom.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Never leave keys "stuck" when focus leaves the window.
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
    canvas: null,
    ctx: null,
    dpr: 1,
    cssWidth: 0,
    cssHeight: 0,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    /** Visible area in world coordinates (extends past the 1280x720 box when letterboxed). */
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
        left: -this.offsetX / this.scale,
        top: -this.offsetY / this.scale,
        right: (this.cssWidth - this.offsetX) / this.scale,
        bottom: (this.cssHeight - this.offsetY) / this.scale,
      };
    },

    toWorld(clientX, clientY) {
      return {
        x: (clientX - this.offsetX) / this.scale,
        y: (clientY - this.offsetY) / this.scale,
      };
    },

    /** Clear the frame and switch to world coordinates. */
    beginWorld() {
      const ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = CONFIG.colors.abyss;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

      const s = this.dpr * this.scale;
      ctx.setTransform(s, 0, 0, s, this.offsetX * this.dpr, this.offsetY * this.dpr);
    },

    /** Switch to screen (CSS pixel) coordinates, e.g. for debug text. */
    beginScreen() {
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    },
  };

  /* ------------------------------------------------------------------------
     5. DRAWING HELPERS
     ------------------------------------------------------------------------ */

  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /**
   * A two-layer strip (steel over copper) fixed at its left end.
   * `bend` is the total turn in radians along its length. Positive bend
   * curves toward the steel side, which is how a warming strip behaves.
   */
  class BimetalStrip {
    constructor({ x, y, length = 300, thickness = 18, segments = 28 }) {
      this.x = x;
      this.y = y;
      this.length = length;
      this.thickness = thickness;
      this.segments = segments;
      this.bend = 0;
    }

    /** Placeholder mapping from normalized temperature to bend angle. */
    setTemperature(t) {
      this.bend = clamp(t, -1, 1) * 1.1;
    }

    _points() {
      const pts = [{ x: this.x, y: this.y, a: 0 }];
      const ds = this.length / this.segments;
      let px = this.x;
      let py = this.y;
      for (let i = 0; i < this.segments; i++) {
        const mid = -this.bend * ((i + 0.5) / this.segments);
        px += Math.cos(mid) * ds;
        py += Math.sin(mid) * ds;
        pts.push({ x: px, y: py, a: -this.bend * ((i + 1) / this.segments) });
      }
      return pts;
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

    render(ctx) {
      const pts = this._points();
      const h = this.thickness / 2;
      const c = CONFIG.colors;
      const heat = clamp(this.bend / 1.1, -1, 1);

      ctx.save();

      // Temperature glow: ice when cold, copper when warm.
      ctx.shadowColor = heat < 0 ? c.ice : c.copper;
      ctx.shadowBlur = 8 + Math.abs(heat) * 22;

      // Steel layer on top, copper below.
      this._layer(ctx, pts, -h, 0);
      ctx.fillStyle = c.steel;
      ctx.fill();

      this._layer(ctx, pts, 0, h);
      ctx.fillStyle = c.copper;
      ctx.fill();

      ctx.shadowBlur = 0;

      // Seam between the metals.
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = 'rgba(5, 13, 22, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Fixed mount at the root.
      ctx.fillStyle = c.hullLight;
      ctx.strokeStyle = c.ice;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(this.x - 26, this.y - h - 14, 26, this.thickness + 28);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c.ice;
      ctx.beginPath();
      ctx.arc(this.x - 13, this.y - h - 4, 2.5, 0, Math.PI * 2);
      ctx.arc(this.x - 13, this.y + h + 4, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  /** Creates the strip that sits across the vault door's dial. */
  function createDoorStrip() {
    const { x, y } = CONFIG.door;
    return new BimetalStrip({ x: x - 150, y, length: 300, thickness: 18 });
  }

  /* ------------------------------------------------------------------------
     6. ENVIRONMENT: cryogenic vault backdrop
     ------------------------------------------------------------------------ */

  const Environment = {
    t: 0,
    particles: [],

    seed() {
      const v = Renderer.view;
      this.particles.length = 0;
      for (let i = 0; i < CONFIG.maxParticles; i++) {
        this.particles.push({
          x: lerp(v.left, v.right, Math.random()),
          y: lerp(v.top, v.bottom, Math.random()),
          r: 0.8 + Math.random() * 1.8,
          vy: 6 + Math.random() * 14,
          sway: 4 + Math.random() * 10,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.25 + Math.random() * 0.5,
        });
      }
    },

    update(dt) {
      this.t += dt;
      const v = Renderer.view;
      const speed = reducedMotion ? 0.25 : 1;
      for (const p of this.particles) {
        p.y += p.vy * dt * speed;
        p.x += Math.sin(this.t * 0.6 + p.phase) * p.sway * dt * speed;
        if (p.y > v.bottom + 4) { p.y = v.top - 4; p.x = lerp(v.left, v.right, Math.random()); }
        if (p.x < v.left - 4) p.x = v.right + 4;
        if (p.x > v.right + 4) p.x = v.left - 4;
      }
    },

    render(ctx, temperature) {
      const v = Renderer.view;
      const c = CONFIG.colors;
      const floorY = CONFIG.floorY;
      const vw = v.right - v.left;
      const vh = v.bottom - v.top;

      // Wall
      const wall = ctx.createLinearGradient(0, v.top, 0, floorY);
      wall.addColorStop(0, '#07131f');
      wall.addColorStop(1, '#0d2033');
      ctx.fillStyle = wall;
      ctx.fillRect(v.left, v.top, vw, floorY - v.top);

      // Wall panel seams
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.07)';
      ctx.lineWidth = 2;
      const seam = 160;
      for (let x = Math.floor(v.left / seam) * seam; x <= v.right; x += seam) {
        ctx.beginPath();
        ctx.moveTo(x, v.top);
        ctx.lineTo(x, floorY);
        ctx.stroke();
      }

      // Ceiling pipes
      this._drawPipe(ctx, v, 70, 18);
      this._drawPipe(ctx, v, 104, 10);

      // Vault door
      this._drawVaultDoor(ctx, CONFIG.door.x, CONFIG.door.y, CONFIG.door.r, temperature);

      // Floor
      const floor = ctx.createLinearGradient(0, floorY, 0, v.bottom);
      floor.addColorStop(0, '#0f2438');
      floor.addColorStop(1, '#050d16');
      ctx.fillStyle = floor;
      ctx.fillRect(v.left, floorY, vw, v.bottom - floorY);

      // Floor edge light
      ctx.fillStyle = 'rgba(155, 231, 255, 0.35)';
      ctx.fillRect(v.left, floorY, vw, 2);

      // Floor grid, converging toward the door
      const vpx = CONFIG.world.width / 2;
      const vpy = 330;
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.12)';
      ctx.lineWidth = 1;
      const spread = (v.bottom - vpy) / (floorY - vpy);
      for (let i = -40; i <= 40; i++) {
        const xTop = vpx + i * 70;
        const xBottom = vpx + (xTop - vpx) * spread;
        ctx.beginPath();
        ctx.moveTo(xTop, floorY);
        ctx.lineTo(xBottom, v.bottom);
        ctx.stroke();
      }
      for (let k = 1; k <= 8; k++) {
        const y = floorY + (v.bottom - floorY) * Math.pow(k / 8, 2);
        ctx.beginPath();
        ctx.moveTo(v.left, y);
        ctx.lineTo(v.right, y);
        ctx.stroke();
      }

      // Drifting frost motes
      ctx.fillStyle = c.frost;
      for (const p of this.particles) {
        const twinkle = reducedMotion ? 1 : 0.7 + 0.3 * Math.sin(this.t * 2 + p.phase);
        ctx.globalAlpha = p.alpha * twinkle;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Vignette
      const cx = (v.left + v.right) / 2;
      const cy = (v.top + v.bottom) / 2;
      const vig = ctx.createRadialGradient(cx, cy, Math.min(vw, vh) * 0.35, cx, cy, Math.max(vw, vh) * 0.75);
      vig.addColorStop(0, 'rgba(5, 13, 22, 0)');
      vig.addColorStop(1, 'rgba(5, 13, 22, 0.75)');
      ctx.fillStyle = vig;
      ctx.fillRect(v.left, v.top, vw, vh);
    },

    _drawPipe(ctx, v, y, h) {
      const c = CONFIG.colors;
      const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
      g.addColorStop(0, '#1d3d5a');
      g.addColorStop(0.45, '#2c5a7f');
      g.addColorStop(1, '#0b1a29');
      ctx.fillStyle = g;
      ctx.fillRect(v.left, y - h / 2, v.right - v.left, h);

      // Frost rim and couplings
      ctx.fillStyle = 'rgba(230, 245, 251, 0.35)';
      ctx.fillRect(v.left, y - h / 2, v.right - v.left, 1.5);
      ctx.fillStyle = c.hullLight;
      for (let x = Math.floor(v.left / 240) * 240 + 40; x <= v.right; x += 240) {
        ctx.fillRect(x, y - h / 2 - 3, 14, h + 6);
      }
    },

    _drawVaultDoor(ctx, cx, cy, r, temperature) {
      const c = CONFIG.colors;

      ctx.save();

      // Outer frame
      const frame = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r);
      frame.addColorStop(0, '#12293f');
      frame.addColorStop(1, '#0a1725');
      ctx.fillStyle = frame;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.45)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Locking bolts, slowly turning
      const boltCount = 16;
      const spin = reducedMotion ? 0 : this.t * 0.03;
      ctx.fillStyle = c.steel;
      for (let i = 0; i < boltCount; i++) {
        const a = spin + (i / boltCount) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22), 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Inner ring and dial
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.2)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 56, 0, Math.PI * 2);
      ctx.stroke();

      const dial = ctx.createRadialGradient(cx, cy, 10, cx, cy, r - 66);
      dial.addColorStop(0, '#0b1d2f');
      dial.addColorStop(1, '#06111c');
      ctx.fillStyle = dial;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 66, 0, Math.PI * 2);
      ctx.fill();

      // Coolant gauge arc: ice when cold, copper when warmer
      const heat = clamp((temperature + 1) / 2, 0, 1);
      ctx.strokeStyle = heat < 0.5 ? c.ice : c.copper;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, r - 84, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * heat);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.restore();
    },
  };

  /* ------------------------------------------------------------------------
     7. LEVELS
        To add a level: extend Level, give it static `meta`, and push the
        class onto LevelRegistry. The manager handles loading and teardown.
     ------------------------------------------------------------------------ */

  class Level {
    constructor(gameRef) {
      this.game = gameRef;
    }
    init() {}
    update(/* dt */) {}
    render(/* ctx */) {}
    destroy() {}
  }

  class ChamberLevel01 extends Level {
    static meta = { id: 1, label: 'Chamber 01' };

    init() {
      this.strip = createDoorStrip();
      this.valveBox = { x: 980, y: 440, w: 150, h: 60 };
    }

    update() {
      // Placeholder: idle drift so the strip and gauge show life. Real
      // thermal logic arrives in a later phase.
      const s = this.game.session;
      s.temperature = Math.sin(s.time * 0.5) * 0.7;
      this.strip.setTemperature(s.temperature);
    }

    render(ctx) {
      this.strip.render(ctx);

      // Placeholder valve outline
      const b = this.valveBox;
      ctx.strokeStyle = 'rgba(155, 231, 255, 0.6)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(230, 245, 251, 0.85)';
      ctx.font = `600 18px ${CONFIG.font}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('Coolant valve (placeholder)', b.x - 10, b.y + b.h + 28);

      ctx.fillStyle = 'rgba(230, 245, 251, 0.6)';
      ctx.font = `500 15px ${CONFIG.font}`;
      ctx.fillText('Gameplay is not built yet. This chamber only checks the engine.', 70, CONFIG.floorY + 90);

      // Mouse reticle
      const m = Input.mouse;
      if (m.inside) {
        ctx.strokeStyle = m.down ? CONFIG.colors.copper : CONFIG.colors.ice;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(m.worldX, m.worldY, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  const LevelRegistry = [ChamberLevel01];

  const LevelManager = {
    current: null,
    index: -1,

    load(index) {
      this.unload();
      this.index = clamp(index, 0, LevelRegistry.length - 1);
      const LevelClass = LevelRegistry[this.index];
      this.current = new LevelClass(game);
      this.current.init();
      game.session.levelIndex = this.index;
    },

    unload() {
      if (this.current) this.current.destroy();
      this.current = null;
    },

    update(dt) { if (this.current) this.current.update(dt); },
    render(ctx) { if (this.current) this.current.render(ctx); },

    get label() {
      return this.current ? this.current.constructor.meta.label : '-';
    },
  };

  /* ------------------------------------------------------------------------
     8. SCENES & HUD
     ------------------------------------------------------------------------ */

  const TitleScene = {
    strip: null,

    enter() {
      this.strip = createDoorStrip();
    },

    update() {
      const t = reducedMotion ? 0.3 : Math.sin(game.clock * 0.6) * 0.8;
      this.strip.setTemperature(t);
      this.temperature = t;
    },

    render(ctx) {
      this.strip.render(ctx);
    },
    temperature: 0,
  };

  const Hud = {
    lastChamber: '',
    lastTemp: '',

    update() {
      const label = LevelManager.label;
      if (label !== this.lastChamber) {
        dom.hudChamber.textContent = label;
        this.lastChamber = label;
      }
      const { min, max } = CONFIG.tempRangeC;
      const c = Math.round(lerp(min, max, (game.session.temperature + 1) / 2));
      const text = `${c} \u00B0C`;
      if (text !== this.lastTemp) {
        dom.hudTemp.textContent = text;
        this.lastTemp = text;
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
    ];
    ctx.font = `500 13px ${CONFIG.font}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(5, 13, 22, 0.75)';
    ctx.fillRect(10, Renderer.cssHeight - 10 - lines.length * 18 - 8, 250, lines.length * 18 + 12);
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
    hud: $('#hud'),
    hudChamber: $('#hud-chamber'),
    hudTemp: $('#hud-temp'),
    btnStart: $('#btn-start'),
    btnPause: $('#btn-pause'),
    btnRestart: $('#btn-restart'),
    btnResume: $('#btn-resume'),
    btnPauseRestart: $('#btn-pause-restart'),
    btnMenu: $('#btn-menu'),
  };

  function setState(next) {
    game.state = next;
    const playing = next === GameState.PLAYING;
    const paused = next === GameState.PAUSED;

    dom.title.hidden = next !== GameState.TITLE;
    dom.hud.hidden = !(playing || paused);
    dom.pause.hidden = !paused;

    if (next === GameState.TITLE) dom.btnStart.focus();
    else if (paused) dom.btnResume.focus();
    else if (playing && document.activeElement && document.activeElement !== document.body) {
      // Keep Space/Enter from re-triggering a button while playing.
      document.activeElement.blur();
    }
  }

  function startGame() {
    game.session = createSession();
    LevelManager.load(0);
    Input.clearHeld();
    setState(GameState.PLAYING);
  }

  function restartGame() {
    startGame();
  }

  function pauseGame() {
    if (game.state === GameState.PLAYING) setState(GameState.PAUSED);
  }

  function resumeGame() {
    if (game.state === GameState.PAUSED) setState(GameState.PLAYING);
  }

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
      case GameState.TITLE:
        TitleScene.update(dt);
        break;
      case GameState.PLAYING:
        game.session.time += dt;
        LevelManager.update(dt);
        Hud.update();
        break;
      default:
        break; // PAUSED: world is frozen except ambient motion
    }
  }

  function render() {
    const ctx = Renderer.ctx;
    Renderer.beginWorld();

    const temp = game.state === GameState.TITLE
      ? TitleScene.temperature
      : game.session.temperature;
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

  // Handy for console experiments while developing later phases.
  window.FrostValve = { CONFIG, game, Input, Renderer, LevelManager, LevelRegistry };

  boot();
})();

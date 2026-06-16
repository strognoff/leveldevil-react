import { Character, VANISH_MS, type World } from './Character';
import { createInput } from './Input';
import { rectsOverlap } from './collision';
import type { AudioManager } from './AudioManager';
import { ALL_LEVELS, type LevelDef, type LevelId, type LevelRuntime } from './levels';

export type GamePhase = 'playing' | 'dead' | 'clear' | 'paused';

export interface GameCallbacks {
  onPhaseChange?(phase: GamePhase): void;
  onLevelChange?(level: LevelId): void;
}

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio: AudioManager;
  private input: ReturnType<typeof createInput>;
  private character!: Character;
  private world!: World;
  private runtime!: LevelRuntime;
  private currentLevel!: LevelDef;
  private phase: GamePhase = 'playing';
  private cb: GameCallbacks;
  private rafId: number | null = null;
  private lastTs = 0;
  /** Frame counter to throttle run SFX. */
  private portalCooldown = 0;
  private coinCount = 0;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement, audio: AudioManager, cb: GameCallbacks = {}) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get 2d context');
    this.ctx = ctx;
    this.audio = audio;
    this.input = createInput();
    this.cb = cb;
    this.dpr = window.devicePixelRatio || 1;
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  private resize = () => {
    const dpr = window.devicePixelRatio || 1;
    this.dpr = dpr;
    const cssWidth = this.canvas.clientWidth;
    const cssHeight = this.canvas.clientHeight;
    this.canvas.width = Math.floor(cssWidth * dpr);
    this.canvas.height = Math.floor(cssHeight * dpr);
  };

  loadLevel(id: LevelId) {
    const def = ALL_LEVELS.find((l) => l.id === id);
    if (!def) throw new Error(`Unknown level: ${id}`);
    this.currentLevel = def;
    this.runtime = def.build(this.audio);
    this.character = new Character(this.audio, this.runtime.spawn);
    this.character.setCheckpoint(this.runtime.spawn);
    this.world = {
      walls: [...this.runtime.walls, ...this.runtime.movableWalls],
      spikes: this.runtime.spikes,
      springs: this.runtime.springs,
      saws: this.runtime.saws,
      coins: this.runtime.coins,
      portals: this.runtime.portals,
      triggers: this.runtime.triggers,
      goalDoor: this.runtime.goalDoor,
    };
    this.phase = 'playing';
    this.portalCooldown = 0;
    this.coinCount = 0;
    this.cb.onLevelChange?.(id);
    this.cb.onPhaseChange?.(this.phase);
  }

  start() {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      const dt = Math.min(50, ts - this.lastTs);
      this.lastTs = ts;
      this.update(dt);
      this.draw();
      this.input.flush();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this.resize);
    this.input.dispose();
  }

  getPhase(): GamePhase {
    return this.phase;
  }

  getCurrentLevelId(): LevelId {
    return this.currentLevel.id;
  }

  getCoinCount(): number {
    return this.coinCount;
  }

  private reset() {
    this.runtime.reset();
    this.character.setCheckpoint(this.runtime.spawn);
    this.character.reset();
    this.world = {
      walls: [...this.runtime.walls, ...this.runtime.movableWalls],
      spikes: this.runtime.spikes,
      springs: this.runtime.springs,
      saws: this.runtime.saws,
      coins: this.runtime.coins,
      portals: this.runtime.portals,
      triggers: this.runtime.triggers,
      goalDoor: this.runtime.goalDoor,
    };
    this.phase = 'playing';
    this.cb.onPhaseChange?.(this.phase);
  }

  private update(dtMs: number) {
    const input = this.input.snapshot();
    if (input.god) this.character.toggleGod();

    if (this.phase === 'paused') {
      if (input.pause) {
        this.phase = 'playing';
        this.cb.onPhaseChange?.(this.phase);
      }
      return;
    }
    if (input.pause) {
      this.phase = 'paused';
      this.cb.onPhaseChange?.(this.phase);
      return;
    }

    this.runtime.update(dtMs);

    if (this.portalCooldown > 0) this.portalCooldown -= dtMs;

    if (this.phase === 'playing') {
      // Trigger zones
      for (const t of this.world.triggers) {
        if (!t.fired && rectsOverlap(this.character.collider(), t.collider())) {
          t.fired = true;
          t.onEnter();
        }
      }

      this.character.tick(dtMs, input, this.world);

      // Hazard collisions
      const col = this.character.collider();
      for (const s of this.world.spikes) if (s.enabled && rectsOverlap(s.collider(), col)) this.character.kill();
      for (const s of this.world.saws) if (s.enabled && rectsOverlap(s.collider(), col)) this.character.kill();
      for (const spring of this.world.springs) {
        if (!spring.enabled) continue;
        const sc = spring.collider();
        if (rectsOverlap(sc, col)) {
          // Only bounce if landing on top
          const charBottom = col.center.y + col.size.y / 2;
          const springTop = sc.center.y - sc.size.y / 2;
          if (this.character.snapshot().velocity.y <= 0 && charBottom <= springTop + 6) {
            this.character.bounce();
            spring.compressed = 1;
          }
        }
      }
      for (const coin of this.world.coins) {
        if (!coin.collected && rectsOverlap(coin.collider(), col)) {
          coin.collected = true;
          this.coinCount += 1;
          this.audio.play('coin');
        }
      }
      for (const portal of this.world.portals) {
        if (this.portalCooldown <= 0 && rectsOverlap(portal.collider(), col)) {
          const pair = this.world.portals.find((p) => p.id === portal.pairId);
          if (pair) {
            this.character.beginWarp();
            this.portalCooldown = 600;
            // Teleport when vanish animation completes
            setTimeout(() => this.character.completeWarp({ ...pair.position }), 260);
          }
        }
      }
      // Goal door
      const doorCol = this.world.goalDoor.collider();
      if (this.world.goalDoor.enabled && rectsOverlap(doorCol, col)) {
        this.world.goalDoor.opened = true;
        this.world.goalDoor.enabled = false;
        this.audio.play('stageClear');
        this.character.clearLevel();
        this.phase = 'clear';
        this.cb.onPhaseChange?.(this.phase);
      }

      if (this.character.isFading() && (this.character as unknown as { vanishT: number }).vanishT >= VANISH_MS) {
        this.phase = 'dead';
        this.cb.onPhaseChange?.(this.phase);
      }
    } else if (this.phase === 'dead') {
      // Wait for revive input
      if (input.revive) {
        this.reset();
      }
    } else if (this.phase === 'clear') {
      // Auto-advance or wait for input
      if (input.revive) {
        const idx = ALL_LEVELS.findIndex((l) => l.id === this.currentLevel.id);
        const next = ALL_LEVELS[idx + 1];
        if (next) {
          this.loadLevel(next.id);
        } else {
          this.loadLevel(ALL_LEVELS[0].id);
        }
      }
    }
  }

  private draw() {
    const ctx = this.ctx;
    const dpr = this.dpr;
    const W = this.canvas.width;
    const H = this.canvas.height;

    // CSS size of canvas, so we can compute world-to-screen scale.
    const cssW = W / dpr;
    const cssH = H / dpr;

    // Choose a world scale that fits the play area. The play area is 1728x960.
    const scaleX = cssW / this.currentLevel.playArea.width;
    const scaleY = cssH / this.currentLevel.playArea.height;
    const scale = Math.min(scaleX, scaleY);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = this.currentLevel.background;
    ctx.fillRect(0, 0, cssW, cssH);

    // World transform: center camera, flip y
    ctx.translate(cssW / 2, cssH / 2);
    ctx.scale(scale, scale);
    // (offsetX/offsetY are reserved for future camera follow; intentionally unused for now.)

    // Walls + movable walls
    for (const w of this.world.walls) w.draw(ctx);
    // Spikes
    for (const s of this.world.spikes) s.draw(ctx);
    // Springs
    for (const s of this.world.springs) s.draw(ctx);
    // Saws
    for (const s of this.world.saws) s.draw(ctx);
    // Portals
    for (const p of this.world.portals) p.draw(ctx);
    // Coins
    for (const c of this.world.coins) c.draw(ctx);
    // Triggers (debug)
    for (const t of this.world.triggers) t.draw(ctx);
    // Goal door
    this.world.goalDoor.draw(ctx);
    // Character (only if visible — drawn even during vanish fade)
    this.character.draw(ctx);

    ctx.restore();

    // Overlays: pause / dead / clear
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.phase === 'paused') {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.fillStyle = '#fff';
      ctx.font = '20px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PAUSED', cssW / 2, cssH / 2 - 20);
      ctx.font = '10px "Press Start 2P", monospace';
      ctx.fillText('press P or ESC to resume', cssW / 2, cssH / 2 + 20);
    } else if (this.phase === 'dead') {
      ctx.fillStyle = 'rgba(120,0,0,0.45)';
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.fillStyle = '#fff';
      ctx.font = '22px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('YOU DIED', cssW / 2, cssH / 2 - 24);
      ctx.font = '10px "Press Start 2P", monospace';
      ctx.fillText('press any movement key to retry', cssW / 2, cssH / 2 + 16);
    } else if (this.phase === 'clear') {
      ctx.fillStyle = 'rgba(0,80,0,0.45)';
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.fillStyle = '#fde047';
      ctx.font = '22px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LEVEL CLEAR', cssW / 2, cssH / 2 - 20);
      ctx.font = '10px "Press Start 2P", monospace';
      ctx.fillText('press a key for the next level', cssW / 2, cssH / 2 + 20);
    }
  }
}

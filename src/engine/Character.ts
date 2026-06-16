import { resolveStaticCollision, type Rect } from './collision';
import { vMul, type Vec2 } from './math';
import { nextId, type Entity } from './types';
import type { AudioManager } from './AudioManager';
import type { InputState } from './Input';
import type {
  Coin,
  GoalDoor,
  MovableWall,
  Portal,
  Saw,
  Spike,
  Spring,
  Wall,
} from './entities';

export type CharacterState = 'alive' | 'dead' | 'levelClear' | 'portal' | 'warp';

export const CHARACTER_HALF = { x: 16, y: 26 } as const; // visible half-size (centered)
export const CHARACTER_HITBOX = { x: 14, y: 22 } as const; // collider half-size (slightly tighter)
export const MOVE_SPEED = 230; // px/s
export const JUMP_VELOCITY = 480; // px/s (magnitude; applied as -JUMP_VELOCITY in y-down)
export const GRAVITY = 1600; // px/s^2
export const MAX_FALL = 1100; // px/s
export const SPRING_VELOCITY = 880; // px/s (magnitude; applied as -SPRING_VELOCITY in y-down)
export const REVIVE_DELAY_MS = 350;
export const VANISH_MS = 250; // vanish animation
export const APPEAR_MS = 250;
export const DEATH_FLOOR_Y = 2000; // below this the character dies

export interface CharacterSnapshot {
  position: Vec2;
  velocity: Vec2;
  state: CharacterState;
  facingRight: boolean;
  running: boolean;
  grounded: boolean;
  god: boolean;
  alive: boolean;
}

export class Character implements Entity {
  kind = 'character' as const;
  id = nextId('char');
  position: Vec2;
  size = { x: CHARACTER_HALF.x * 2, y: CHARACTER_HALF.y * 2 };
  enabled = true;
  collider = (): Rect => ({
    center: { x: this.position.x, y: this.position.y + 2 },
    size: { x: CHARACTER_HITBOX.x * 2, y: CHARACTER_HITBOX.y * 2 },
  });
  private velocity: Vec2 = { x: 0, y: 0 };
  private state: CharacterState = 'alive';
  private facingRight = true;
  private running = false;
  private grounded = false;
  private god = false;
  /** Spawn / checkpoint for revive */
  private checkpoint: Vec2;
  private vanishT = 0;
  private appearT = 0;
  private reviveTimer = 0;
  /** Time alive (for animation cycling) */
  private animTime = 0;
  /** Cooldown to avoid instant re-fall after spring */
  private jumpCooldown = 0;
  private audio: AudioManager;

  constructor(audio: AudioManager, spawn: Vec2) {
    this.audio = audio;
    this.position = { ...spawn };
    this.checkpoint = { ...spawn };
  }

  setCheckpoint(p: Vec2) {
    this.checkpoint = { ...p };
  }

  toggleGod() {
    this.god = !this.god;
  }

  isGod() {
    return this.god;
  }

  snapshot(): CharacterSnapshot {
    return {
      position: { ...this.position },
      velocity: { ...this.velocity },
      state: this.state,
      facingRight: this.facingRight,
      running: this.running,
      grounded: this.grounded,
      god: this.god,
      alive: this.state === 'alive' || this.state === 'portal' || this.state === 'warp',
    };
  }

  isAlive(): boolean {
    return this.state === 'alive' || this.state === 'portal' || this.state === 'warp';
  }

  isFading() {
    return this.state === 'dead';
  }

  /** External: kill the character (e.g. fell off-screen, hit spike). */
  kill() {
    if (this.god) return;
    if (this.state !== 'alive') return;
    this.state = 'dead';
    this.vanishT = 0;
    this.audio.play('dead');
  }

  /** External: mark as level clear. */
  clearLevel() {
    if (this.state === 'levelClear') return;
    this.state = 'levelClear';
    this.enabled = false;
    this.velocity = { x: 0, y: 0 };
  }

  /** External: warp through portal. */
  beginWarp() {
    this.state = 'portal';
    this.vanishT = 0;
    this.velocity = { x: 0, y: 0 };
    this.audio.play('door');
  }

  completeWarp(target: Vec2) {
    this.position = { ...target };
    this.state = 'alive';
  }

  /** External: trigger revive (R key or post-fall). */
  revive() {
    this.position = { ...this.checkpoint };
    this.velocity = { x: 0, y: 0 };
    this.state = 'alive';
    this.enabled = true;
    this.reviveTimer = REVIVE_DELAY_MS;
    this.appearT = 0;
    this.audio.play('revive');
  }

  /** Hard reset: position + velocity + state, no animation fanfare. */
  reset() {
    this.position = { ...this.checkpoint };
    this.velocity = { x: 0, y: 0 };
    this.state = 'alive';
    this.enabled = true;
    this.vanishT = 0;
    this.appearT = 0;
    this.reviveTimer = 0;
    this.grounded = false;
  }

  /** External: bounce on a spring. */
  bounce() {
    this.velocity = { x: this.velocity.x, y: -SPRING_VELOCITY };
    this.grounded = false;
    this.jumpCooldown = 80;
    this.audio.play('bounce');
  }

  /** External: get the revive timer (counts down while dead). */
  getReviveTimer() {
    return this.reviveTimer;
  }

  decrementReviveTimer(dtMs: number) {
    this.reviveTimer = Math.max(0, this.reviveTimer - dtMs);
  }

  update(_dtMs: number) {
    // No-op: actual per-frame logic lives in tick(). Kept for Entity interface.
  }

  tick(dtMs: number, input: InputState, world: World) {
    this.animTime += dtMs;
    if (this.jumpCooldown > 0) this.jumpCooldown -= dtMs;
    if (this.appearT < APPEAR_MS) this.appearT += dtMs;

    if (this.state === 'dead') {
      this.vanishT += dtMs;
      // After vanish animation, the character is invisible; the Game layer
      // will request revive input.
      this.velocity = { x: 0, y: 0 };
      return;
    }

    if (this.state === 'portal') {
      this.vanishT += dtMs;
      // Wait until vanish animation complete; Game layer will call completeWarp.
      if (this.vanishT >= VANISH_MS) {
        this.state = 'warp';
      }
      return;
    }

    if (this.state === 'warp') {
      // Just arrived; wait for Game layer to do anything else.
      this.velocity = { x: 0, y: 0 };
      return;
    }

    if (this.state === 'levelClear') {
      this.velocity = { x: 0, y: 0 };
      return;
    }

    // alive
    let inputVel: Vec2 = { x: 0, y: 0 };
    if (input.forward) inputVel.x += 1;
    if (input.backward) inputVel.x -= 1;
    if (this.god) {
      if (input.up) inputVel.y += 1;
      if (input.down) inputVel.y -= 1;
    }

    this.running = inputVel.x !== 0;
    if (inputVel.x > 0) this.facingRight = true;
    if (inputVel.x < 0) this.facingRight = false;

    if (this.god) {
      this.velocity = vMul({ x: inputVel.x, y: inputVel.y }, MOVE_SPEED);
    } else {
      // Apply gravity (positive y is down, so gravity adds to velocity.y)
      this.velocity.y = Math.min(MAX_FALL, this.velocity.y + GRAVITY * (dtMs / 1000));

      // Horizontal input
      const targetVx = inputVel.x * MOVE_SPEED;
      // Simple accel/decel toward target
      const accel = this.grounded ? 1800 : 1000;
      const dv = targetVx - this.velocity.x;
      const step = Math.sign(dv) * Math.min(Math.abs(dv), accel * (dtMs / 1000));
      this.velocity.x += step;

      // Jump
      if (input.jump && this.grounded && this.jumpCooldown <= 0) {
        this.velocity.y = -JUMP_VELOCITY;
        this.grounded = false;
        this.jumpCooldown = 80;
        this.audio.play('jump');
      }

      // Run SFX throttling
      if (this.running && this.grounded && Math.floor(this.animTime / 220) !== this.lastRunStep) {
        this.lastRunStep = Math.floor(this.animTime / 220);
        this.audio.play('run');
      }
    }

    // Move with collision resolution against walls + movableWalls.
    const col = this.collider();
    const staticRects: Rect[] = world.walls.map((w) => w.collider());

    // X axis
    const dx = this.velocity.x * (dtMs / 1000);
    col.center.x += dx;
    for (const r of staticRects) {
      const side = resolveStaticCollision(col, r, { x: dx, y: 0 });
      if (side === 'left' || side === 'right') {
        this.velocity.x = 0;
        break;
      }
    }
    this.position.x = col.center.x;

    // Y axis
    const dy = this.velocity.y * (dtMs / 1000);
    col.center.y += dy;
    this.grounded = false;
    for (const r of staticRects) {
      const side = resolveStaticCollision(col, r, { x: 0, y: dy });
      if (side === 'top') {
        // Landed on top of a wall — zero downward velocity.
        this.velocity.y = 0;
        this.grounded = true;
      } else if (side === 'bottom') {
        // Bonked the underside of a wall — zero upward velocity.
        this.velocity.y = 0;
      }
    }
    this.position.y = col.center.y;

    if (this.position.y > DEATH_FLOOR_Y) {
      this.kill();
    }
  }

  private lastRunStep = 0;

  draw(ctx: CanvasRenderingContext2D) {
    if (this.state === 'dead') {
      if (this.vanishT < VANISH_MS) {
        const t = this.vanishT / VANISH_MS;
        const alpha = 1 - t;
        ctx.save();
        ctx.globalAlpha = alpha;
        this.drawBody(ctx, '#d4a373');
        ctx.restore();
      }
      return;
    }
    if (this.state === 'portal' || this.state === 'warp') {
      const t = Math.min(1, this.vanishT / VANISH_MS);
      ctx.save();
      ctx.globalAlpha = 1 - t;
      this.drawBody(ctx, '#caa6f7');
      ctx.restore();
      return;
    }
    if (this.appearT < APPEAR_MS) {
      const t = this.appearT / APPEAR_MS;
      ctx.save();
      ctx.globalAlpha = t;
      this.drawBody(ctx, this.god ? '#a78bfa' : '#d4a373');
      ctx.restore();
      return;
    }
    this.drawBody(ctx, this.god ? '#a78bfa' : '#d4a373');
  }

  private drawBody(ctx: CanvasRenderingContext2D, skin: string) {
    const { x, y } = this.position;
    const w = CHARACTER_HALF.x * 2;
    const h = CHARACTER_HALF.y * 2;

    // Body
    ctx.fillStyle = '#1d4ed8'; // blue overalls
    ctx.fillRect(x - 12, y - 2, 24, 18);
    // Shirt
    ctx.fillStyle = skin;
    ctx.fillRect(x - 10, y - h / 2 + 4, 20, 14);
    // Head
    ctx.fillStyle = skin;
    ctx.fillRect(x - 8, y - h / 2, 16, 12);
    // Hair
    ctx.fillStyle = '#1a0e08';
    ctx.fillRect(x - 8, y - h / 2, 16, 4);
    // Eyes
    const eyeX = this.facingRight ? 2 : -4;
    ctx.fillStyle = '#000';
    ctx.fillRect(x + eyeX, y - h / 2 + 6, 2, 3);
    ctx.fillRect(x + eyeX + 4, y - h / 2 + 6, 2, 3);
    // Legs (run cycle)
    if (this.running && this.grounded) {
      const phase = (this.animTime / 90) % (Math.PI * 2);
      const swing = Math.sin(phase) * 4;
      ctx.fillStyle = '#1a0e08';
      ctx.fillRect(x - 8, y + 14, 6, 6 + swing);
      ctx.fillRect(x + 2, y + 14, 6, 6 - swing);
    } else {
      ctx.fillStyle = '#1a0e08';
      ctx.fillRect(x - 8, y + 14, 6, 6);
      ctx.fillRect(x + 2, y + 14, 6, 6);
    }
    // God aura
    if (this.god) {
      ctx.strokeStyle = 'rgba(167,139,250,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, w * 0.8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

/** Snapshot of all the entities the character can interact with. */
export interface World {
  walls: (Wall | MovableWall)[];
  spikes: Spike[];
  springs: Spring[];
  coins: Coin[];
  saws: Saw[];
  portals: Portal[];
  triggers: import('./entities').TriggerZone[];
  goalDoor: GoalDoor;
}

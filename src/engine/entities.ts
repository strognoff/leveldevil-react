import { defaultCollider, nextId, type Entity } from './types';
import type { Vec2 } from './math';
import { rectsOverlap } from './collision';

/* -------------------------------------------------------------------------- */
/* Wall — solid rectangle that blocks the character.                          */
/* -------------------------------------------------------------------------- */

export interface Wall extends Entity {
  kind: 'wall';
}

export const createWall = (position: Vec2, size: Vec2, color = '#3a2418'): Wall => ({
  kind: 'wall',
  id: nextId('wall'),
  position: { ...position },
  size: { ...size },
  enabled: true,
  collider: () => defaultCollider({ position, size }),
  update: () => {},
  draw: (ctx) => {
    ctx.fillStyle = color;
    ctx.fillRect(position.x - size.x / 2, position.y - size.y / 2, size.x, size.y);
    // Brick texture
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    const step = 16;
    for (let yy = position.y - size.y / 2; yy < position.y + size.y / 2; yy += step) {
      const offset = ((yy / step) | 0) % 2 === 0 ? 0 : step / 2;
      for (let xx = position.x - size.x / 2 + offset; xx < position.x + size.x / 2; xx += step) {
        ctx.fillRect(xx, yy, step - 2, 1);
        ctx.fillRect(xx, yy, 1, step - 2);
      }
    }
  },
});

/* -------------------------------------------------------------------------- */
/* MovableWall — wall that animates to a target position when triggered.      */
/* -------------------------------------------------------------------------- */

export interface MovableWall extends Entity {
  kind: 'movableWall';
  startPosition: Vec2;
  targetPosition: Vec2;
  durationMs: number;
  triggered: boolean;
  t: number;
  onArrive?: () => void;
}

export const createMovableWall = (
  startPosition: Vec2,
  size: Vec2,
  targetPosition: Vec2,
  durationMs: number,
): MovableWall => {
  const wall: MovableWall = {
    kind: 'movableWall',
    id: nextId('mwall'),
    position: { ...startPosition },
    size: { ...size },
    enabled: true,
    startPosition: { ...startPosition },
    targetPosition: { ...targetPosition },
    durationMs,
    triggered: false,
    t: 0,
    collider: () => defaultCollider({ position: wall.position, size: wall.size }),
    update: (dtMs) => {
      if (!wall.triggered) return;
      wall.t = Math.min(1, wall.t + dtMs / wall.durationMs);
      const ease = wall.t < 0.5 ? 4 * wall.t * wall.t * wall.t : 1 - Math.pow(-2 * wall.t + 2, 3) / 2;
      wall.position.x = wall.startPosition.x + (wall.targetPosition.x - wall.startPosition.x) * ease;
      wall.position.y = wall.startPosition.y + (wall.targetPosition.y - wall.startPosition.y) * ease;
      if (wall.t >= 1 && wall.onArrive) {
        wall.onArrive();
        wall.onArrive = undefined;
      }
    },
    draw: (ctx) => {
      ctx.fillStyle = '#5c3320';
      ctx.fillRect(wall.position.x - wall.size.x / 2, wall.position.y - wall.size.y / 2, wall.size.x, wall.size.y);
      // Chunky moving-wall stripes
      ctx.fillStyle = 'rgba(255,200,80,0.35)';
      const stripe = 12;
      for (let yy = wall.position.y - wall.size.y / 2; yy < wall.position.y + wall.size.y / 2; yy += stripe * 2) {
        ctx.fillRect(wall.position.x - wall.size.x / 2, yy, wall.size.x, stripe);
      }
      // Warning chevrons
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('▶▶', wall.position.x, wall.position.y);
    },
  };
  return wall;
};

/* -------------------------------------------------------------------------- */
/* Spike — kills the character on contact.                                    */
/* -------------------------------------------------------------------------- */

export interface Spike extends Entity {
  kind: 'spike';
}

export const createSpike = (position: Vec2, size: Vec2, facing: 'up' | 'down' | 'left' | 'right' = 'up'): Spike => {
  const spike: Spike = {
    kind: 'spike',
    id: nextId('spike'),
    position: { ...position },
    size: { ...size },
    enabled: true,
    collider: () => defaultCollider({ position, size }),
    update: () => {},
    draw: (ctx) => {
      ctx.fillStyle = '#c2c2c2';
      ctx.strokeStyle = '#666';
      ctx.lineWidth = 1;
      const { x, y } = position;
      const { x: w, y: h } = size;
      const count = 6;
      if (facing === 'up') {
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1);
          const bx = x - w / 2 + t * w;
          ctx.beginPath();
          ctx.moveTo(bx, y + h / 2);
          ctx.lineTo(bx + w / (2 * count), y - h / 2);
          ctx.lineTo(bx + w / count, y + h / 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        // Base
        ctx.fillStyle = '#444';
        ctx.fillRect(x - w / 2, y + h / 2 - 4, w, 4);
      } else if (facing === 'down') {
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1);
          const bx = x - w / 2 + t * w;
          ctx.beginPath();
          ctx.moveTo(bx, y - h / 2);
          ctx.lineTo(bx + w / (2 * count), y + h / 2);
          ctx.lineTo(bx + w / count, y - h / 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = '#444';
        ctx.fillRect(x - w / 2, y - h / 2, w, 4);
      }
    },
  };
  return spike;
};

/* -------------------------------------------------------------------------- */
/* Spring — bounces the character when landed on from above.                  */
/* -------------------------------------------------------------------------- */

export interface Spring extends Entity {
  kind: 'spring';
  compressed: number;
}

export const createSpring = (position: Vec2, size: Vec2): Spring => {
  const spring: Spring = {
    kind: 'spring',
    id: nextId('spring'),
    position: { ...position },
    size: { ...size },
    enabled: true,
    compressed: 0,
    collider: () => defaultCollider({ position, size }),
    update: (dtMs) => {
      if (spring.compressed > 0) {
        spring.compressed = Math.max(0, spring.compressed - dtMs / 200);
      }
    },
    draw: (ctx) => {
      const { x, y } = position;
      const { x: w, y: h } = size;
      const c = spring.compressed;
      ctx.fillStyle = '#5b3a1a';
      ctx.fillRect(x - w / 2, y + h / 2 - 8, w, 8);
      ctx.fillStyle = '#b89858';
      const baseY = y + h / 2 - 8 - c * 8;
      ctx.fillRect(x - w / 2, baseY, w, 6);
      // coil
      ctx.strokeStyle = '#d8b56a';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const ly = baseY - 4 - i * 4;
        ctx.beginPath();
        ctx.moveTo(x - w / 2 + 2, ly);
        ctx.lineTo(x + w / 2 - 2, ly);
        ctx.stroke();
      }
      ctx.fillStyle = '#3a2412';
      ctx.fillRect(x - 4, baseY - 14, 8, 6);
    },
  };
  return spring;
};

/* -------------------------------------------------------------------------- */
/* Coin — collectible.                                                        */
/* -------------------------------------------------------------------------- */

export interface Coin extends Entity {
  kind: 'coin';
  collected: boolean;
  phase: number;
}

export const createCoin = (position: Vec2, size: Vec2 = { x: 16, y: 16 }): Coin => {
  const coin: Coin = {
    kind: 'coin',
    id: nextId('coin'),
    position: { ...position },
    size,
    enabled: true,
    collected: false,
    phase: Math.random() * Math.PI * 2,
    collider: () => defaultCollider({ position, size }),
    update: (dtMs) => {
      coin.phase += dtMs / 1000;
    },
    draw: (ctx) => {
      if (coin.collected) return;
      const wobble = Math.abs(Math.cos(coin.phase * 2));
      const w = coin.size.x * wobble;
      ctx.fillStyle = '#ffcb3a';
      ctx.beginPath();
      ctx.ellipse(coin.position.x, coin.position.y, w / 2, coin.size.y / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b48010';
      ctx.fillRect(coin.position.x - 1, coin.position.y - 3, 2, 6);
    },
  };
  return coin;
};

/* -------------------------------------------------------------------------- */
/* Saw — moving deadly hazard.                                                */
/* -------------------------------------------------------------------------- */

export interface Saw extends Entity {
  kind: 'saw';
  startPosition: Vec2;
  endPosition: Vec2;
  speed: number;
  direction: 1 | -1;
  rotation: number;
  /** Distance threshold to consider a path segment as "circular" (uses sin) */
  orbit?: { center: Vec2; radius: Vec2; speed: number };
}

export const createSaw = (
  startPosition: Vec2,
  endPosition: Vec2,
  speed: number = 80,
  size: Vec2 = { x: 40, y: 40 },
): Saw => {
  const saw: Saw = {
    kind: 'saw',
    id: nextId('saw'),
    position: { ...startPosition },
    size,
    enabled: true,
    startPosition: { ...startPosition },
    endPosition: { ...endPosition },
    speed,
    direction: 1,
    rotation: 0,
    collider: () => defaultCollider({ position: saw.position, size: saw.size }),
    update: (dtMs) => {
      saw.rotation += dtMs / 200;
      const dx = saw.endPosition.x - saw.position.x;
      const dy = saw.endPosition.y - saw.position.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) {
        saw.direction = (-1 * saw.direction) as 1 | -1;
        const tmp = saw.startPosition;
        saw.startPosition = saw.endPosition;
        saw.endPosition = tmp;
        return;
      }
      const step = (saw.speed * dtMs) / 1000;
      if (step >= dist) {
        saw.position = { ...saw.endPosition };
        const tmp = saw.startPosition;
        saw.startPosition = saw.endPosition;
        saw.endPosition = tmp;
      } else {
        saw.position.x += (dx / dist) * step * saw.direction;
        saw.position.y += (dy / dist) * step * saw.direction;
      }
    },
    draw: (ctx) => {
      const { x, y } = saw.position;
      const r = saw.size.x / 2;
      // Outer disk
      ctx.fillStyle = '#9ca3af';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      // Teeth
      const teeth = 10;
      ctx.fillStyle = '#6b7280';
      for (let i = 0; i < teeth; i++) {
        const a = saw.rotation + (i * Math.PI * 2) / teeth;
        const tx = x + Math.cos(a) * r;
        const ty = y + Math.sin(a) * r;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(tx - Math.cos(a) * 4, ty - Math.sin(a) * 4);
        ctx.lineTo(tx + Math.cos(a) * 4, ty + Math.sin(a) * 4);
        ctx.closePath();
        ctx.fill();
      }
      // Hub
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    },
  };
  return saw;
};

/* -------------------------------------------------------------------------- */
/* Portal — teleports the character to a paired portal.                       */
/* -------------------------------------------------------------------------- */

export interface Portal extends Entity {
  kind: 'portal';
  pairId: string;
  color: string;
  spin: number;
}

export const createPortal = (position: Vec2, size: Vec2, pairId: string, color = '#9333ea'): Portal => {
  const portal: Portal = {
    kind: 'portal',
    id: nextId('portal'),
    position: { ...position },
    size,
    enabled: true,
    pairId,
    color,
    spin: 0,
    collider: () => defaultCollider({ position, size }),
    update: (dtMs) => {
      portal.spin += dtMs / 600;
    },
    draw: (ctx) => {
      const { x, y } = portal.position;
      const r = portal.size.x / 2;
      // outer ring
      ctx.fillStyle = portal.color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      // inner spiral
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const turns = 3;
      for (let t = 0; t < Math.PI * 2 * turns; t += 0.1) {
        const rr = (r * 0.85 * t) / (Math.PI * 2 * turns);
        const px = x + Math.cos(t + portal.spin) * rr;
        const py = y + Math.sin(t + portal.spin) * rr;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    },
  };
  return portal;
};

/* -------------------------------------------------------------------------- */
/* GoalDoor — end of the level.                                                */
/* -------------------------------------------------------------------------- */

export interface GoalDoor extends Entity {
  kind: 'goalDoor';
  opened: boolean;
  openT: number;
}

export const createGoalDoor = (position: Vec2, size: Vec2 = { x: 48, y: 72 }): GoalDoor => {
  const door: GoalDoor = {
    kind: 'goalDoor',
    id: nextId('door'),
    position: { ...position },
    size,
    enabled: true,
    opened: false,
    openT: 0,
    collider: () => defaultCollider({ position, size }),
    update: (dtMs) => {
      if (!door.opened) return;
      door.openT = Math.min(1, door.openT + dtMs / 600);
    },
    draw: (ctx) => {
      const { x, y } = door.position;
      const { x: w, y: h } = door.size;
      const open = door.opened ? door.openT : 0;
      ctx.fillStyle = '#3f1a0a';
      ctx.fillRect(x - w / 2, y - h / 2, w, h);
      ctx.fillStyle = '#854d0e';
      const w2 = w * (1 - open) * 0.5;
      ctx.fillRect(x - w2, y - h / 2 + 4, w2, h - 8);
      ctx.fillRect(x, y - h / 2 + 4, w2, h - 8);
      // glow
      if (door.opened) {
        ctx.fillStyle = `rgba(253, 224, 71, ${0.4 + open * 0.4})`;
        ctx.beginPath();
        ctx.arc(x, y, w * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  };
  return door;
};

/* -------------------------------------------------------------------------- */
/* TriggerZone — invisible area; when character enters, fires a callback.     */
/* -------------------------------------------------------------------------- */

export interface TriggerZone extends Entity {
  kind: 'trigger';
  fired: boolean;
  onEnter: () => void;
}

export const createTrigger = (position: Vec2, size: Vec2, onEnter: () => void): TriggerZone => {
  const trigger: TriggerZone = {
    kind: 'trigger',
    id: nextId('trig'),
    position: { ...position },
    size: { ...size },
    enabled: true,
    fired: false,
    onEnter,
    collider: () => defaultCollider({ position, size }),
    update: () => {},
    draw: (ctx) => {
      if (!import.meta.env.DEV) return;
      ctx.strokeStyle = 'rgba(255,255,0,0.4)';
      ctx.strokeRect(position.x - size.x / 2, position.y - size.y / 2, size.x, size.y);
    },
  };
  return trigger;
};

/* -------------------------------------------------------------------------- */
/* Helper to check overlap with the character's collider.                     */
/* -------------------------------------------------------------------------- */

export const hitsCharacter = (e: Entity, charCollider: import('./collision').Rect): boolean => {
  return e.enabled && rectsOverlap(e.collider(), charCollider);
};

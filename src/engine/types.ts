import type { Rect } from './collision';
import type { Vec2 } from './math';

export type EntityKind =
  | 'wall'
  | 'spike'
  | 'spring'
  | 'door'
  | 'coin'
  | 'saw'
  | 'portal'
  | 'trigger'
  | 'character'
  | 'movableWall'
  | 'goalDoor';

export interface Entity {
  kind: EntityKind;
  id: string;
  position: Vec2;
  size: Vec2;
  enabled: boolean;
  /** Axis-aligned bounding box for collision (defaults to position+size). */
  collider(): Rect;
  update(dtMs: number): void;
  draw(ctx: CanvasRenderingContext2D): void;
}

/** Helper: build a default collider matching position+size. */
export const defaultCollider = (e: Pick<Entity, 'position' | 'size'>): Rect => ({
  center: { x: e.position.x, y: e.position.y },
  size: { x: e.size.x, y: e.size.y },
});

let _idCounter = 0;
export const nextId = (prefix: string): string => {
  _idCounter += 1;
  return `${prefix}_${_idCounter.toString(36)}`;
};

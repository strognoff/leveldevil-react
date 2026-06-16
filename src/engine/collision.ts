import type { Vec2 } from './math';

export type Rect = {
  /** Center of the rectangle. */
  center: Vec2;
  /** Width and height. */
  size: Vec2;
};

export type CollisionSide = 'top' | 'bottom' | 'left' | 'right';

export const rectsOverlap = (a: Rect, b: Rect): boolean => {
  const ax1 = a.center.x - a.size.x / 2;
  const ax2 = a.center.x + a.size.x / 2;
  const ay1 = a.center.y - a.size.y / 2;
  const ay2 = a.center.y + a.size.y / 2;
  const bx1 = b.center.x - b.size.x / 2;
  const bx2 = b.center.x + b.size.x / 2;
  const by1 = b.center.y - b.size.y / 2;
  const by2 = b.center.y + b.size.y / 2;
  return ax1 < bx2 && ax2 > bx1 && ay1 < by2 && ay2 > by1;
};

export const rectContains = (outer: Rect, point: Vec2): boolean => {
  const x1 = outer.center.x - outer.size.x / 2;
  const x2 = outer.center.x + outer.size.x / 2;
  const y1 = outer.center.y - outer.size.y / 2;
  const y2 = outer.center.y + outer.size.y / 2;
  return point.x >= x1 && point.x <= x2 && point.y >= y1 && point.y <= y2;
};

/**
 * Resolve a movement of `moving` against a static rect. Uses the original
 * movement `delta` to decide which side of the static rect the moving rect
 * came from. Mutates `moving` to resolve the overlap. Returns the side of
 * `staticRect` that the moving rect collided with, or null if no collision.
 *
 * Convention: +y is DOWN. So if `delta.y > 0` the moving rect is moving
 * downward, meaning it came from above the static rect and should snap to the
 * top of the static rect.
 */
export const resolveStaticCollision = (
  moving: Rect,
  staticRect: Rect,
  delta: Vec2,
): CollisionSide | null => {
  if (!rectsOverlap(moving, staticRect)) return null;

  const ax1 = moving.center.x - moving.size.x / 2;
  const ax2 = moving.center.x + moving.size.x / 2;
  const ay1 = moving.center.y - moving.size.y / 2;
  const ay2 = moving.center.y + moving.size.y / 2;
  const bx1 = staticRect.center.x - staticRect.size.x / 2;
  const bx2 = staticRect.center.x + staticRect.size.x / 2;
  const by1 = staticRect.center.y - staticRect.size.y / 2;
  const by2 = staticRect.center.y + staticRect.size.y / 2;

  // Compute penetration on each axis.
  const overlapX = Math.min(ax2, bx2) - Math.max(ax1, bx1);
  const overlapY = Math.min(ay2, by2) - Math.max(ay1, by1);

  if (overlapX < overlapY) {
    // Resolve on X
    if (delta.x > 0) {
      moving.center.x = bx1 - moving.size.x / 2;
      return 'right';
    } else if (delta.x < 0) {
      moving.center.x = bx2 + moving.size.x / 2;
      return 'left';
    } else {
      // No horizontal motion this frame; pick the shallower penetration side.
      const leftPen = ax1 - bx1;
      const rightPen = bx2 - ax2;
      if (leftPen < rightPen) {
        moving.center.x = bx2 + moving.size.x / 2;
        return 'left';
      } else {
        moving.center.x = bx1 - moving.size.x / 2;
        return 'right';
      }
    }
  } else {
    // Resolve on Y
    if (delta.y > 0) {
      // Moving down → snap to top of static rect (landing on it).
      moving.center.y = by1 - moving.size.y / 2;
      return 'top';
    } else if (delta.y < 0) {
      // Moving up → snap to bottom of static rect (bonking head).
      moving.center.y = by2 + moving.size.y / 2;
      return 'bottom';
    } else {
      // No vertical motion this frame; pick the shallower penetration side.
      const topPen = ay1 - by1;
      const bottomPen = by2 - ay2;
      if (topPen < bottomPen) {
        moving.center.y = by1 - moving.size.y / 2;
        return 'top';
      } else {
        moving.center.y = by2 + moving.size.y / 2;
        return 'bottom';
      }
    }
  }
};

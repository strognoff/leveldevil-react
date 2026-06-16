import type { Vec2 } from './math';
import {
  createGoalDoor,
  createMovableWall,
  createSaw,
  createSpike,
  createSpring,
  createTrigger,
  createWall,
  type MovableWall,
  type Saw,
  type Spike,
  type Spring,
  type TriggerZone,
  type Wall,
} from './entities';
import type { AudioManager } from './AudioManager';

/* ========================================================================== */
/* Level framework                                                            */
/* ========================================================================== */

export type LevelId = 'level-1' | 'level-2' | 'level-3' | 'level-5' | 'level-devil';

export interface LevelDef {
  id: LevelId;
  index: number; // 1, 2, 3, 4, ...
  name: string;
  hint: string;
  /** Camera center for this level. */
  camera: Vec2;
  /** Logical size of the play area. */
  playArea: { width: number; height: number };
  /** Background color (canvas clear). */
  background: string;
  build(audio: AudioManager): LevelRuntime;
}

export interface LevelRuntime {
  def: LevelDef;
  walls: Wall[];
  movableWalls: MovableWall[];
  spikes: Spike[];
  springs: Spring[];
  saws: Saw[];
  coins: import('./entities').Coin[];
  portals: import('./entities').Portal[];
  triggers: TriggerZone[];
  goalDoor: import('./entities').GoalDoor;
  spawn: Vec2;
  /** Reset the level to its initial state. */
  reset(): void;
  /** Per-frame update. dtMs is wall-clock delta. */
  update(dtMs: number): void;
}

/* ========================================================================== */
/* Helpers                                                                    */
/* ========================================================================== */

const FLOOR_Y = 320; // play-area floor (in centered coords, +y down)
const CEIL_Y = -320;
const LEFT_X = -768;
const RIGHT_X = 768;
const WALL_THICKNESS = 32;

const makeArena = () => {
  const walls: Wall[] = [
    createWall({ x: 0, y: FLOOR_Y }, { x: 1536 + WALL_THICKNESS * 2, y: WALL_THICKNESS }, '#5a3320'),
    createWall({ x: 0, y: CEIL_Y }, { x: 1536 + WALL_THICKNESS * 2, y: WALL_THICKNESS }, '#5a3320'),
    createWall({ x: LEFT_X, y: 0 }, { x: WALL_THICKNESS, y: FLOOR_Y - CEIL_Y }, '#5a3320'),
    createWall({ x: RIGHT_X, y: 0 }, { x: WALL_THICKNESS, y: FLOOR_Y - CEIL_Y }, '#5a3320'),
  ];
  return walls;
};

/* ========================================================================== */
/* Level 1 — moving walls triggered by zones                                  */
/* Ported from src/Level1.cpp                                                 */
/* ========================================================================== */

export const level1: LevelDef = {
  id: 'level-1',
  index: 1,
  name: 'The Welcome',
  hint: 'Mind the ceiling',
  camera: { x: 0, y: 0 },
  playArea: { width: 1728, height: 960 },
  background: '#1a0e08',
  build(audio) {
    const walls = makeArena();
    const movableWalls: MovableWall[] = [];
    const spikes: Spike[] = [];
    const springs: Spring[] = [];
    const saws: Saw[] = [];
    const coins: import('./entities').Coin[] = [];
    const portals: import('./entities').Portal[] = [];
    const triggers: TriggerZone[] = [];
    const goalDoor = createGoalDoor({ x: 576, y: FLOOR_Y - 36 });

    // Initial movable walls (ceiling traps).
    // walls_[4] = left ceiling slab that slides right on trigger 0
    // walls_[5] = right ceiling slab that slides left on trigger 1
    const leftSlab = createMovableWall(
      { x: -288, y: CEIL_Y },
      { x: 200, y: 24 },
      { x: -480, y: CEIL_Y },
      750,
    );
    const rightSlab = createMovableWall(
      { x: 256, y: CEIL_Y },
      { x: 200, y: 24 },
      { x: 192, y: CEIL_Y },
      500,
    );
    movableWalls.push(leftSlab, rightSlab);

    // Triggers (ported from C++).
    triggers.push(
      createTrigger({ x: -200, y: 0 }, { x: 20, y: 1000 }, () => {
        // C++: walls_[4] moves from (-288, -320) to (480, -320) over 750ms
        leftSlab.startPosition = { x: -288, y: CEIL_Y };
        leftSlab.targetPosition = { x: 480, y: CEIL_Y };
        leftSlab.t = 0;
        leftSlab.triggered = true;
        audio.play('wallTrap');
      }),
      createTrigger({ x: 275, y: 0 }, { x: 20, y: 1000 }, () => {
        // C++: walls_[4] is hidden, walls_[5] moves from (256, -320) to (192, -320)
        leftSlab.enabled = false;
        rightSlab.startPosition = { x: 256, y: CEIL_Y };
        rightSlab.targetPosition = { x: 192, y: CEIL_Y };
        rightSlab.t = 0;
        rightSlab.triggered = true;
        audio.play('wallTrap');
      }),
    );

    return {
      def: level1,
      walls,
      movableWalls,
      spikes,
      springs,
      saws,
      coins,
      portals,
      triggers,
      goalDoor,
      spawn: { x: -576, y: -128 },
      reset() {
        leftSlab.enabled = true;
        leftSlab.triggered = false;
        leftSlab.t = 0;
        leftSlab.position = { x: -288, y: CEIL_Y };
        rightSlab.enabled = true;
        rightSlab.triggered = false;
        rightSlab.t = 0;
        rightSlab.position = { x: 256, y: CEIL_Y };
        for (const t of triggers) t.fired = false;
        goalDoor.opened = false;
        goalDoor.openT = 0;
        goalDoor.enabled = true;
      },
      update(dtMs) {
        for (const m of movableWalls) m.update(dtMs);
        for (const t of triggers) t.update(dtMs);
        goalDoor.update(dtMs);
      },
    };
  },
};

/* ========================================================================== */
/* Level 2 — spike pit + disappearing floor                                   */
/* Ported from src/Level2.cpp                                                 */
/* ========================================================================== */

export const level2: LevelDef = {
  id: 'level-2',
  index: 2,
  name: 'Pick Your Poison',
  hint: 'Spikes never lie',
  camera: { x: 0, y: 0 },
  playArea: { width: 1728, height: 960 },
  background: '#0e0a14',
  build(_audio) {
    const walls = makeArena();
    const spikes: Spike[] = [];
    const movableWalls: MovableWall[] = [];
    const springs: Spring[] = [];
    const saws: Saw[] = [];
    const coins: import('./entities').Coin[] = [];
    const portals: import('./entities').Portal[] = [];
    const triggers: TriggerZone[] = [];
    const goalDoor = createGoalDoor({ x: 640, y: FLOOR_Y - 36 });

    // Spike pit: floor 2/3 of the way across
    const pitLeft = -200;
    const pitRight = 400;
    const floorPart1 = createWall({ x: (LEFT_X + pitLeft) / 2, y: FLOOR_Y }, { x: pitLeft - LEFT_X, y: 32 }, '#5a3320');
    walls.push(floorPart1);
    // Spikes in the pit (up-facing, lined along the pit floor)
    for (let i = 0; i < 9; i++) {
      const x = pitLeft + 30 + i * ((pitRight - pitLeft - 60) / 8);
      spikes.push(createSpike({ x, y: FLOOR_Y - 16 }, { x: 36, y: 32 }, 'up'));
    }
    // Right portion of floor
    const floorPart2 = createWall({ x: (pitRight + RIGHT_X) / 2, y: FLOOR_Y }, { x: RIGHT_X - pitRight, y: 32 }, '#5a3320');
    walls.push(floorPart2);

    // A spring near the end to make the level forgiving
    springs.push(createSpring({ x: 480, y: FLOOR_Y - 8 }, { x: 32, y: 16 }));

    return {
      def: level2,
      walls,
      movableWalls,
      spikes,
      springs,
      saws,
      coins,
      portals,
      triggers,
      goalDoor,
      spawn: { x: -640, y: FLOOR_Y - 60 },
      reset() {
        goalDoor.opened = false;
        goalDoor.openT = 0;
        goalDoor.enabled = true;
      },
      update(dtMs) {
        for (const s of springs) s.update(dtMs);
        goalDoor.update(dtMs);
      },
    };
  },
};

/* ========================================================================== */
/* Level 3 — trap walls that close in                                         */
/* Ported from src/Level3.cpp                                                 */
/* ========================================================================== */

export const level3: LevelDef = {
  id: 'level-3',
  index: 3,
  name: 'The Squeeze',
  hint: 'Run!',
  camera: { x: 0, y: 0 },
  playArea: { width: 1728, height: 960 },
  background: '#0a1a0e',
  build(audio) {
    const walls = makeArena();
    const movableWalls: MovableWall[] = [];
    const spikes: Spike[] = [];
    const springs: Spring[] = [];
    const saws: Saw[] = [];
    const coins: import('./entities').Coin[] = [];
    const portals: import('./entities').Portal[] = [];
    const triggers: TriggerZone[] = [];
    const goalDoor = createGoalDoor({ x: 640, y: FLOOR_Y - 36 });

    // A wall in the middle that closes toward the floor when triggered
    const ceilingTrap = createMovableWall(
      { x: 100, y: -200 },
      { x: 200, y: 32 },
      { x: 100, y: 200 },
      1500,
    );
    movableWalls.push(ceilingTrap);

    triggers.push(
      createTrigger({ x: 0, y: 0 }, { x: 20, y: 1000 }, () => {
        ceilingTrap.startPosition = { x: 100, y: -200 };
        ceilingTrap.targetPosition = { x: 100, y: 200 };
        ceilingTrap.t = 0;
        ceilingTrap.triggered = true;
        audio.play('wallTrap');
      }),
    );

    return {
      def: level3,
      walls,
      movableWalls,
      spikes,
      springs,
      saws,
      coins,
      portals,
      triggers,
      goalDoor,
      spawn: { x: -640, y: FLOOR_Y - 60 },
      reset() {
        ceilingTrap.position = { x: 100, y: -200 };
        ceilingTrap.triggered = false;
        ceilingTrap.t = 0;
        ceilingTrap.enabled = true;
        for (const t of triggers) t.fired = false;
        goalDoor.opened = false;
        goalDoor.openT = 0;
        goalDoor.enabled = true;
      },
      update(dtMs) {
        for (const m of movableWalls) m.update(dtMs);
        for (const t of triggers) t.update(dtMs);
        goalDoor.update(dtMs);
      },
    };
  },
};

/* ========================================================================== */
/* Level 5 — saws + moving platforms                                          */
/* Ported from src/Level5.cpp                                                 */
/* ========================================================================== */

export const level5: LevelDef = {
  id: 'level-5',
  index: 5,
  name: 'Saws of Summer',
  hint: 'Time the jump',
  camera: { x: 0, y: 0 },
  playArea: { width: 1728, height: 960 },
  background: '#0a0e1a',
  build(_audio) {
    const walls = makeArena();
    const saws: Saw[] = [];
    const spikes: Spike[] = [];
    const springs: Spring[] = [];
    const movableWalls: MovableWall[] = [];
    const coins: import('./entities').Coin[] = [];
    const portals: import('./entities').Portal[] = [];
    const triggers: TriggerZone[] = [];
    const goalDoor = createGoalDoor({ x: 600, y: FLOOR_Y - 36 });

    // Three saws patrolling back and forth in the middle
    saws.push(
      createSaw({ x: -300, y: 100 }, { x: 300, y: 100 }, 110),
      createSaw({ x: 100, y: -100 }, { x: 100, y: 200 }, 100),
      createSaw({ x: 500, y: 0 }, { x: 500, y: 250 }, 90),
    );

    return {
      def: level5,
      walls,
      movableWalls,
      spikes,
      springs,
      saws,
      coins,
      portals,
      triggers,
      goalDoor,
      spawn: { x: -640, y: FLOOR_Y - 60 },
      reset() {
        goalDoor.opened = false;
        goalDoor.openT = 0;
        goalDoor.enabled = true;
      },
      update(dtMs) {
        for (const s of saws) s.update(dtMs);
        goalDoor.update(dtMs);
      },
    };
  },
};

/* ========================================================================== */
/* Level Devil — boss-level (stub for now)                                    */
/* ========================================================================== */

export const levelDevil: LevelDef = {
  id: 'level-devil',
  index: 9,
  name: 'The Level Devil',
  hint: 'Good luck',
  camera: { x: 0, y: 0 },
  playArea: { width: 1728, height: 960 },
  background: '#1a0000',
  build(_audio) {
    // Stub: a sparse "you've reached the end" room.
    const walls = makeArena();
    return {
      def: levelDevil,
      walls,
      movableWalls: [],
      spikes: [],
      springs: [],
      saws: [],
      coins: [],
      portals: [],
      triggers: [],
      goalDoor: createGoalDoor({ x: 0, y: FLOOR_Y - 36 }),
      spawn: { x: -400, y: FLOOR_Y - 60 },
      reset() {},
      update() {},
    };
  },
};

/* ========================================================================== */

export const ALL_LEVELS: LevelDef[] = [level1, level2, level3, level5, levelDevil];

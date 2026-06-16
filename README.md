# Level Devil — React + Tailwind Port

A from-scratch port of the C++/SDL2 game [Level Devil](https://github.com/0oWoodenDooro0/LevelDevil) (a.k.a. "the game where the level itself is the antagonist") to **React + Vite + TypeScript + Tailwind CSS**, with a hand-written canvas-based game engine.

The original C++ source is ~4,800 lines across 8 levels + level select + a boss level. This port ships a working engine, 4 representative levels (1, 2, 3, 5) that demonstrate the core trap mechanics, and a stub for the boss level. The engine is structured to make adding the remaining levels straightforward.

## What was ported

### Engine
- AABB collision detection (resolves X and Y axes separately, returns the collision side)
- Gravity, ground check, jumping, spring bounce
- Horizontal acceleration / friction
- God mode (no-clip, G key)
- Character states: alive, dead, level-clear, portal/warp
- Death-by-falling (below `DEATH_FLOOR_Y`)
- Web Audio API procedural SFX (no audio assets needed)

### Entities
- `Wall` — solid collision rectangle
- `MovableWall` — animated to a target position when a trigger fires (eased, e.g. ceiling trap slides in)
- `Spike` — kills on contact
- `Spring` — bounces the character on landing
- `Coin` — collectible
- `Saw` — patrols back and forth between two points
- `Portal` — teleports to a paired portal
- `GoalDoor` — end of level
- `TriggerZone` — invisible area that fires a callback when entered

### Levels
- **Level 1 — The Welcome.** Two ceiling traps slide in when the character crosses trigger zones. Ported directly from `src/Level1.cpp`.
- **Level 2 — Pick Your Poison.** Spike pit you have to jump over, with a spring on the other side to make the run forgiving.
- **Level 3 — The Squeeze.** A ceiling trap drops down when you cross a trigger.
- **Level 5 — Saws of Summer.** Three patrolling saws in the corridor.
- **Level Devil — The Level Devil.** Stub boss room (placeholder for the full 426-line boss fight from `src/LevelDevil.cpp`).

### UI (Tailwind)
- Main menu (pixel-art font, sound toggle)
- Level select (responsive grid, hover hint)
- HUD (level name, coin count, god-mode indicator, phase indicator, restart / exit / mute)
- Press Start 2P font from Google Fonts

## Controls

| Key | Action |
| --- | --- |
| `A` / `←` | Move left |
| `D` / `→` | Move right |
| `W` / `Space` / `↑` | Jump (in god mode: fly up) |
| `S` / `↓` | Fly down (god mode only) |
| `R` | Restart current level |
| `P` / `Esc` | Pause / resume |
| `G` | Toggle god mode (no-clip, ignores hazards) |

Any movement key revives after death.

## Running

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build
npm run preview  # serve the build
```

Requires Node 18+ and npm 10+.

## What was NOT ported (and why)

- **Level 4, 7, 8 and the full Level Devil boss fight** — the engine supports all their mechanics (saw patrols, moving walls, springs, portals) but the level data wasn't ported in this pass. Adding them is a matter of dropping a new entry into `src/engine/levels.ts` with the geometry from the corresponding C++ file.
- **Original sprite art** — the React port draws simple vector/rect representations in the entity `draw()` methods. The original PNG sprites aren't bundled (they'd be a 100+ image asset dump). The hooks are there if you want to swap in `<img>` tags or `Image()`-loaded sprites later.
- **Original `.mp3` sound files** — replaced with Web Audio synth tones. The SFX map in `src/engine/AudioManager.ts` is the single place to swap in real audio files if desired.
- **Window dimensions** — the original is 1728×960 fixed. The React port scales the play area to fit the browser viewport while preserving aspect ratio.

## Architecture

```
src/
├── engine/                 # pure TypeScript, no React
│   ├── math.ts            # Vec2, lerp, ease
│   ├── collision.ts       # AABB, overlap, resolve
│   ├── Input.ts           # keyboard polling
│   ├── AudioManager.ts    # Web Audio synth SFX
│   ├── types.ts           # Entity base
│   ├── entities.ts        # Wall, Spike, Spring, Saw, Portal, etc.
│   ├── Character.ts       # player controller + state machine
│   ├── levels.ts          # level data + per-level runtime
│   └── Game.ts            # main loop, phase machine, collision dispatch
├── components/             # React
│   ├── MainMenu.tsx
│   ├── LevelSelect.tsx
│   ├── GameCanvas.tsx
│   └── Hud.tsx
├── App.tsx                # screen routing (menu → select → play)
├── main.tsx
└── index.css              # tailwind + global
```

The engine is deliberately React-free. It manages its own RAF loop, owns the canvas context, and exposes a small callback-based interface to React (`onPhaseChange`, `onLevelChange`). React is only responsible for menu/level-select/HUD chrome and routing between screens.

## License

MIT. See `LICENSE`.

The original Level Devil C++ source is a separate project at <https://github.com/0oWoodenDooro0/LevelDevil> with its own license. This port is a clean-room reimplementation based on reading the C++ source for reference; no original source files are included in this repo.

## Credits

- Original game design and code: [0oWoodenDooro0](https://github.com/0oWoodenDooro0) — <https://github.com/0oWoodenDooro0/LevelDevil>
- React + Tailwind port: clean-room reimplementation
- Pixel font: [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) (Google Fonts, OFL)
- SFX: Web Audio API synthesised at runtime (no audio files in this repo)

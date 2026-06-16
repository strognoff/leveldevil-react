import type { GamePhase } from '../engine/Game';

interface Props {
  levelName: string;
  coins: number;
  god: boolean;
  phase: GamePhase;
  muted: boolean;
  onExit: () => void;
  onRestart: () => void;
  onMuteToggle: () => void;
}

export function Hud({ levelName, coins, god, phase, muted, onExit, onRestart, onMuteToggle }: Props) {
  return (
    <div className="flex w-full items-center justify-between border-b-2 border-devil-700 bg-devil-900 px-4 py-2 text-devil-50">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onExit}
          className="rounded border-2 border-devil-700 px-2 py-1 text-[10px] uppercase tracking-widest hover:bg-devil-700"
        >
          ← levels
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="rounded border-2 border-devil-700 px-2 py-1 text-[10px] uppercase tracking-widest hover:bg-devil-700"
        >
          restart (R)
        </button>
        <button
          type="button"
          onClick={onMuteToggle}
          className="rounded border-2 border-devil-700 px-2 py-1 text-[10px] uppercase tracking-widest hover:bg-devil-700"
        >
          {muted ? '🔇' : '🔊'}
        </button>
      </div>
      <h1 className="pixel-shadow text-sm uppercase tracking-widest">{levelName}</h1>
      <div className="flex items-center gap-4 text-[10px] uppercase tracking-widest">
        <span>🪙 {coins}</span>
        {god && <span className="text-purple-300">god</span>}
        <span
          className={`rounded px-2 py-0.5 ${
            phase === 'dead'
              ? 'bg-devil-500'
              : phase === 'clear'
                ? 'bg-emerald-700'
                : phase === 'paused'
                  ? 'bg-yellow-700'
                  : 'bg-devil-700'
          }`}
        >
          {phase}
        </span>
      </div>
    </div>
  );
}

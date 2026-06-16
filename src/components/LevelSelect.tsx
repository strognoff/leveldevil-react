import { useState } from 'react';
import type { LevelId } from '../engine/levels';

interface LevelInfo {
  id: LevelId;
  index: number;
  name: string;
  hint: string;
}

interface Props {
  levels: LevelInfo[];
  onPick: (id: LevelId) => void;
  onBack: () => void;
}

export function LevelSelect({ levels, onPick, onBack }: Props) {
  const [hover, setHover] = useState<LevelId | null>(null);
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-8 px-8 py-6">
      <div className="flex w-full max-w-5xl items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="rounded border-2 border-devil-700 bg-devil-900 px-4 py-2 text-xs uppercase tracking-widest text-devil-50 hover:bg-devil-700"
        >
          ← back
        </button>
        <h1 className="pixel-shadow text-2xl text-devil-50">Choose your trap</h1>
        <span className="w-16" />
      </div>
      <div className="grid w-full max-w-5xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {levels.map((l) => {
          const isHover = hover === l.id;
          return (
            <button
              key={l.id}
              type="button"
              onMouseEnter={() => setHover(l.id)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onPick(l.id)}
              className={`group relative flex flex-col items-start gap-3 rounded border-4 p-6 text-left transition ${
                isHover
                  ? 'border-devil-500 bg-devil-700 text-devil-50'
                  : 'border-devil-700 bg-devil-900 text-devil-100 hover:border-devil-500'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-xs uppercase tracking-widest text-devil-500">Level {l.index}</span>
                <span className="inline-block h-4 w-4 rotate-45 bg-devil-500" aria-hidden="true" />
              </div>
              <h2 className="text-lg text-devil-50">{l.name}</h2>
              <p className="text-[10px] uppercase tracking-widest text-devil-100/70">{l.hint}</p>
              <span
                className={`pointer-events-none absolute -bottom-2 right-4 text-[10px] uppercase tracking-widest text-devil-500 transition ${
                  isHover ? 'opacity-100' : 'opacity-0'
                }`}
              >
                click to play →
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

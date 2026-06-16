interface Props {
  onPlay: () => void;
  onMuteToggle: () => void;
  muted: boolean;
}

export function MainMenu({ onPlay, onMuteToggle, muted }: Props) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-10 bg-gradient-to-b from-devil-900 via-devil-900 to-black">
      <div className="flex flex-col items-center gap-3">
        <h1 className="pixel-shadow text-4xl text-devil-500 sm:text-6xl">LEVEL DEVIL</h1>
        <p className="text-[10px] uppercase tracking-widest text-devil-100/60">
          the level is the antagonist
        </p>
      </div>
      <div className="flex flex-col items-center gap-4">
        <button
          type="button"
          onClick={onPlay}
          className="rounded border-4 border-devil-500 bg-devil-700 px-8 py-4 text-lg uppercase tracking-widest text-devil-50 transition hover:bg-devil-500 active:scale-95"
        >
          ▶ play
        </button>
        <button
          type="button"
          onClick={onMuteToggle}
          className="rounded border-2 border-devil-700 bg-devil-900 px-4 py-2 text-[10px] uppercase tracking-widest text-devil-50 hover:bg-devil-700"
        >
          {muted ? '🔇 sound off' : '🔊 sound on'}
        </button>
      </div>
      <div className="mt-8 max-w-2xl px-6 text-center text-[10px] uppercase leading-relaxed tracking-widest text-devil-100/60">
        <p>WASD or arrows: move / jump</p>
        <p>R: restart level · P or ESC: pause</p>
        <p>G: god mode (no-clip)</p>
        <p className="mt-4 text-devil-100/40">
          Originally by 0oWoodenDooro0 (C++ / SDL2) · ported to React + Tailwind by Quinn
        </p>
      </div>
    </div>
  );
}

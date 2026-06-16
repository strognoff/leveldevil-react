import { useCallback, useEffect, useRef, useState } from 'react';
import { Game, type GamePhase } from './engine/Game';
import { createAudioManager } from './engine/AudioManager';
import { ALL_LEVELS, type LevelId } from './engine/levels';
import { GameCanvas } from './components/GameCanvas';
import { LevelSelect } from './components/LevelSelect';
import { Hud } from './components/Hud';
import { MainMenu } from './components/MainMenu';

type Screen = 'menu' | 'select' | 'play';

export function App() {
  const [screen, setScreen] = useState<Screen>('menu');
  const [phase, setPhase] = useState<GamePhase>('playing');
  const [levelId, setLevelId] = useState<LevelId>('level-1');
  const [coinCount, setCoinCount] = useState(0);
  const [god, setGod] = useState(false);

  const gameRef = useRef<Game | null>(null);
  const audioRef = useRef(createAudioManager());
  const [muted, setMuted] = useState(false);

  const startLevel = useCallback(
    (id: LevelId) => {
      setLevelId(id);
      setCoinCount(0);
      setGod(false);
      setScreen('play');
    },
    [],
  );

  const exitToSelect = useCallback(() => {
    setScreen('select');
  }, []);

  const exitToMenu = useCallback(() => {
    setScreen('menu');
  }, []);

  const toggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    audioRef.current.setMuted(next);
  }, [muted]);

  // Initialize the game when entering play screen
  const onCanvasReady = useCallback(
    (canvas: HTMLCanvasElement) => {
      const game = new Game(canvas, audioRef.current, {
        onPhaseChange: setPhase,
        onLevelChange: (id) => {
          setLevelId(id);
          setCoinCount(0);
        },
      });
      gameRef.current = game;
      game.loadLevel(levelId);
      game.start();

      // Poll for coin count and god state via the character snapshot
      const interval = window.setInterval(() => {
        if (!gameRef.current) return;
        const c = (gameRef.current as unknown as { character?: { snapshot: () => { god: boolean } } }).character;
        if (c) setGod(c.snapshot().god);
        setCoinCount(gameRef.current.getCoinCount());
      }, 250);

      return () => {
        window.clearInterval(interval);
        game.dispose();
        gameRef.current = null;
      };
    },
    [levelId],
  );

  // Re-load when levelId changes while playing
  useEffect(() => {
    if (screen === 'play' && gameRef.current && gameRef.current.getCurrentLevelId() !== levelId) {
      gameRef.current.loadLevel(levelId);
    }
  }, [levelId, screen]);

  // Restart current level on R press
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screen !== 'play') return;
      if (e.code === 'KeyR' && gameRef.current) {
        gameRef.current.loadLevel(levelId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, levelId]);

  return (
    <div className="flex h-screen w-screen flex-col bg-devil-900">
      {screen === 'menu' && (
        <MainMenu
          onPlay={() => {
            audioRef.current.resume();
            setScreen('select');
          }}
          onMuteToggle={toggleMute}
          muted={muted}
        />
      )}
      {screen === 'select' && (
        <LevelSelect
          levels={ALL_LEVELS.map((l) => ({ id: l.id, index: l.index, name: l.name, hint: l.hint }))}
          onPick={(id) => {
            audioRef.current.resume();
            startLevel(id);
          }}
          onBack={exitToMenu}
        />
      )}
      {screen === 'play' && (
        <div className="relative flex h-full w-full flex-col">
          <Hud
            levelName={ALL_LEVELS.find((l) => l.id === levelId)?.name ?? ''}
            coins={coinCount}
            god={god}
            phase={phase}
            onExit={exitToSelect}
            onRestart={() => gameRef.current?.loadLevel(levelId)}
            onMuteToggle={toggleMute}
            muted={muted}
          />
          <div className="relative flex-1 bg-devil-900">
            <GameCanvas onReady={onCanvasReady} />
          </div>
        </div>
      )}
    </div>
  );
}

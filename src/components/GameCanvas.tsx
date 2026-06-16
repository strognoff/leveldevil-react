import { useEffect, useRef } from 'react';

interface Props {
  onReady: (canvas: HTMLCanvasElement) => () => void;
}

export function GameCanvas({ onReady }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cleanup = onReady(canvas);
    return () => {
      cleanup?.();
    };
    // onReady is provided by the parent; this effect runs once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full bg-devil-900"
      tabIndex={0}
    />
  );
}

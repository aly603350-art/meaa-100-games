import React, { useEffect, useRef } from 'react';
import { BallsPhysicsEngine } from '../../game/ballsEngine';
import { GameRuntimeProps } from '../../hub/types';

export const BallsGameView: React.FC<GameRuntimeProps> = ({
  game,
  bestScore,
  resetSignal,
  difficulty,
  onScoreChange,
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BallsPhysicsEngine | null>(null);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const speed = difficulty === 'pro' ? 1.15 : difficulty === 'hard' ? 0.92 : 0.72;
    const pegAmp = difficulty === 'pro' ? 48 : difficulty === 'hard' ? 38 : 28;
    const boost = difficulty === 'pro' ? 3 : difficulty === 'hard' ? 2.5 : 2;
    const engine = new BallsPhysicsEngine(
      canvas,
      {
        onHudUpdate: (snap) => {
          onScoreRef.current(snap.score);
        },
        onGameOver: (snap) => {
          onFinishRef.current({
            won: snap.score > bestScore && snap.score > 0,
            score: snap.score,
            subtitle: `وصلت إلى المستوى ${snap.level} · التقطت ${snap.caughtTotal} كرة`,
          });
        },
      },
      bestScore,
      {
        balls: 100,
        speed,
        pegAmp,
        boost,
      }
    );
    engineRef.current = engine;
    engine.startGame();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        engine.setGateHeld(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowDown') {
        engine.setGateHeld(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      engine.destroy();
      engineRef.current = null;
    };
  }, [game, resetSignal, difficulty]);

  return (
    <div
      className="h-full w-full cursor-pointer touch-none select-none"
      onPointerDown={(e) => {
        if (e.button === 0 || e.pointerType !== 'mouse') {
          engineRef.current?.setGateHeld(true);
        }
      }}
      onPointerUp={() => engineRef.current?.setGateHeld(false)}
      onPointerCancel={() => engineRef.current?.setGateHeld(false)}
      onPointerLeave={() => engineRef.current?.setGateHeld(false)}
    >
      <canvas ref={canvasRef} className="block h-full w-full touch-none" />
    </div>
  );
};

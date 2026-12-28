import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { soundEngine } from './sound';
import { RaceDifficulty, RaceHudSnapshot } from './types';

interface Race100GameProps {
  difficulty: RaceDifficulty;
  playerWins: number;
  botWins: number;
  streak: number;
  isPaused: boolean;
  onDifficultyChange: (diff: RaceDifficulty) => void;
  onHudUpdate: (snapshot: RaceHudSnapshot) => void;
  onFinish: (result: { won: boolean; total: number }) => void;
  resetSignal: number;
}

interface MoveEntry {
  by: 'player' | 'bot';
  add: number;
  to: number;
}

// Winning checkpoints modulo 11: 1, 12, 23, 34, 45, 56, 67, 78, 89, 100
function computeOptimalStep(current: number): number {
  const remaining = 100 - current;
  if (remaining <= 10) return remaining;
  const target = (Math.floor((current - 1) / 11) + 1) * 11 + 1;
  const step = target - current;
  if (step >= 1 && step <= 10) return step;
  return Math.max(1, Math.min(10, remaining));
}

function chooseBotMove(current: number, difficulty: RaceDifficulty): number {
  const maxStep = Math.min(10, 100 - current);
  if (maxStep <= 0) return 0;
  // Always take winning shot when within 10
  if (current >= 90) return 100 - current;

  if (difficulty === 'smart') {
    const optimal = computeOptimalStep(current);
    if (optimal >= 1 && optimal <= maxStep && (current + optimal - 1) % 11 === 0) {
      return optimal;
    }
    return Math.floor(Math.random() * maxStep) + 1;
  }

  if (difficulty === 'medium') {
    if (Math.random() < 0.58) {
      const optimal = computeOptimalStep(current);
      if (optimal >= 1 && optimal <= maxStep) return optimal;
    }
    return Math.floor(Math.random() * maxStep) + 1;
  }

  // Easy: mostly playful random steps
  return Math.floor(Math.random() * Math.min(maxStep, 7)) + 1;
}

export const Race100Game: React.FC<Race100GameProps> = ({
  difficulty,
  playerWins,
  botWins,
  streak,
  isPaused,
  onDifficultyChange,
  onHudUpdate,
  onFinish,
  resetSignal,
}) => {
  const [total, setTotal] = useState(0);
  const [turn, setTurn] = useState<'player' | 'bot'>('player');
  const [history, setHistory] = useState<MoveEntry[]>([]);
  const [hintStep, setHintStep] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const botTimerRef = useRef<number | null>(null);

  const clearBotTimer = useCallback(() => {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  }, []);

  const resetMatch = useCallback(() => {
    clearBotTimer();
    setTotal(0);
    setTurn('player');
    setHistory([]);
    setHintStep(null);
    setFinished(false);
  }, [clearBotTimer]);

  useEffect(() => {
    resetMatch();
  }, [resetSignal, resetMatch]);

  useEffect(() => () => clearBotTimer(), [clearBotTimer]);

  useEffect(() => {
    onHudUpdate({
      total,
      turn,
      difficulty,
      playerWins,
      botWins,
      streak,
    });
  }, [total, turn, difficulty, playerWins, botWins, streak, onHudUpdate]);

  // Bot turn scheduler with realistic thinking delay
  useEffect(() => {
    if (isPaused || finished || turn !== 'bot') return;
    clearBotTimer();
    botTimerRef.current = window.setTimeout(() => {
      const add = chooseBotMove(total, difficulty);
      const next = Math.min(100, total + add);
      setTotal(next);
      setHistory((prev) => [{ by: 'bot' as const, add, to: next }, ...prev].slice(0, 8));
      soundEngine.tile(next % 10 + 1);

      if (next >= 100) {
        setFinished(true);
        soundEngine.gameOver();
        onFinish({ won: false, total: 100 });
      } else {
        setTurn('player');
      }
    }, 620);

    return () => clearBotTimer();
  }, [isPaused, finished, turn, total, difficulty, clearBotTimer, onFinish]);

  const handlePlayerAdd = useCallback(
    (add: number) => {
      if (isPaused || finished || turn !== 'player') return;
      if (add < 1 || add > 10 || total + add > 100) return;

      soundEngine.unlock();
      const next = total + add;
      setTotal(next);
      setHintStep(null);
      setHistory((prev) => [{ by: 'player' as const, add, to: next }, ...prev].slice(0, 8));
      soundEngine.catchBall(add > 6 ? 3 : 2, add);

      if (next >= 100) {
        setFinished(true);
        soundEngine.levelUp();
        onFinish({ won: true, total: 100 });
      } else {
        setTurn('bot');
      }
    },
    [isPaused, finished, turn, total, onFinish]
  );

  const handleHint = () => {
    if (turn !== 'player' || finished || isPaused) return;
    soundEngine.unlock();
    soundEngine.tick(true);
    setHintStep(computeOptimalStep(total));
  };

  // Keyboard digits 1..9 and 0 (=10)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPaused || finished || turn !== 'player') return;
      if (e.key >= '1' && e.key <= '9') {
        handlePlayerAdd(Number(e.key));
      } else if (e.key === '0') {
        handlePlayerAdd(10);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPaused, finished, turn, handlePlayerAdd]);

  const progressPct = Math.min(100, total);
  const diffOptions: Array<{ id: RaceDifficulty; label: string }> = [
    { id: 'easy', label: 'سهل' },
    { id: 'medium', label: 'متوسط' },
    { id: 'smart', label: 'ذكي' },
  ];

  const checkpoints = [12, 23, 34, 45, 56, 67, 78, 89];

  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-4 pt-16 pb-6 select-none">
      <div className="flex w-full max-w-[520px] flex-col items-center">
        {/* Difficulty Switcher */}
        <div className="mb-5 flex items-center gap-1 rounded-xl border border-[#E5C17B]/15 bg-[#0B161E]/75 p-1">
          {diffOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.tick(true);
                onDifficultyChange(opt.id);
              }}
              className={`min-h-[36px] whitespace-nowrap rounded-lg px-4 text-xs font-semibold transition-colors ${
                difficulty === opt.id
                  ? 'bg-[#E5C17B] text-[#0B161E]'
                  : 'text-[#F4EFE6]/70 hover:text-[#F4EFE6]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Center Counter Display */}
        <div className="mb-2 text-center">
          <div className="text-xs font-medium text-[#F4EFE6]/65">
            {finished
              ? 'انتهت الجولة'
              : turn === 'player'
              ? 'دورك · أضف من ١ إلى ١٠ للوصول إلى ١٠٠'
              : 'دور الجهاز · يفكر الآن...'}
          </div>
          <div className="mt-1 flex items-baseline justify-center gap-2">
            <span
              key={total}
              className="animate-tile-pop text-7xl font-extrabold tracking-tight text-[#F4EFE6] tabular-nums sm:text-8xl"
            >
              {total}
            </span>
            <span className="text-xl font-semibold text-[#E5C17B]/75 tabular-nums">/ 100</span>
          </div>
        </div>

        {/* 0 -> 100 Visual Track */}
        <div className="relative mt-3 mb-7 w-full" dir="ltr">
          <div className="relative h-4 w-full overflow-hidden rounded-full border border-[#E5C17B]/20 bg-[#0B161E]/90">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#10B981] via-[#38BDF8] to-[#E5C17B] transition-all duration-200 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {/* Subtle strategic milestone ticks (visible only gently on easy/hint) */}
          <div className="mt-1.5 flex justify-between px-0.5 text-[11px] text-[#F4EFE6]/45 tabular-nums">
            <span>0</span>
            <span>25</span>
            <span>50</span>
            <span>75</span>
            <span className="text-[#E5C17B]">100</span>
          </div>
          {hintStep !== null && (
            <div className="pointer-events-none absolute top-0 right-0 left-0 h-4">
              {checkpoints.map((cp) => (
                <span
                  key={cp}
                  style={{ left: `${cp}%` }}
                  className="absolute top-0 h-4 w-[1.5px] -translate-x-1/2 bg-[#F4EFE6]/40"
                  aria-hidden="true"
                />
              ))}
            </div>
          )}
        </div>

        {/* 1..10 Action Keypad */}
        <div className="grid w-full grid-cols-5 gap-2.5 sm:gap-3" dir="ltr">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
            const disabled = isPaused || finished || turn !== 'player' || total + n > 100;
            const isHint = hintStep === n;
            return (
              <button
                key={n}
                type="button"
                onClick={() => handlePlayerAdd(n)}
                disabled={disabled}
                className={[
                  'flex min-h-[54px] items-center justify-center rounded-xl text-lg font-bold tabular-nums transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C17B] sm:min-h-[60px] sm:text-xl',
                  isHint
                    ? 'animate-hint-pulse border border-[#34D399] bg-[#10B981]/30 text-[#ECFDF5]'
                    : disabled
                    ? 'cursor-not-allowed border border-white/5 bg-[#0E1B24]/50 text-[#F4EFE6]/25'
                    : 'cursor-pointer border border-[#E5C17B]/25 bg-[#162936] text-[#F4EFE6] shadow-md hover:-translate-y-0.5 hover:border-[#E5C17B]/60 hover:bg-[#1E3747] active:scale-95',
                ].join(' ')}
              >
                +{n}
              </button>
            );
          })}
        </div>

        {/* Subtle Utility Row + Recent Moves */}
        <div className="mt-5 flex w-full items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleHint}
            disabled={isPaused || finished || turn !== 'player'}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#10B981]/30 bg-[#10B981]/12 px-3.5 text-xs font-semibold text-[#6EE7B7] transition-colors hover:bg-[#10B981]/22 disabled:opacity-40"
          >
            <Lightbulb className="h-3.5 w-3.5" />
            <span>تلميح</span>
          </button>

          <div className="flex min-w-0 items-center gap-2 overflow-hidden text-xs text-[#F4EFE6]/60 tabular-nums">
            {history.slice(0, 4).map((m, i) => (
              <span
                key={`${m.to}-${i}`}
                className={
                  i === 0
                    ? m.by === 'player'
                      ? 'font-semibold text-[#34D399]'
                      : 'font-semibold text-[#E05A47]'
                    : ''
                }
              >
                {m.by === 'player' ? 'أنت' : 'الجهاز'} +{m.add} ({m.to})
                {i < Math.min(history.length, 4) - 1 && (
                  <span className="mr-2 text-[#F4EFE6]/25" aria-hidden="true">·</span>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

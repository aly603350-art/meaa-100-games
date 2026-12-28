import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Lightbulb, RotateCcw, Undo2 } from 'lucide-react';
import { soundEngine } from './sound';
import { GridHudSnapshot } from './types';

interface Grid100GameProps {
  bestNumber: number;
  isPaused: boolean;
  onHudUpdate: (snapshot: GridHudSnapshot) => void;
  onFinish: (result: { won: boolean; number: number; hintsUsed: number }) => void;
  resetSignal: number;
}

const BOARD_SIZE = 10;
const JUMPS: ReadonlyArray<[number, number]> = [
  [3, 0], [-3, 0], [0, 3], [0, -3],
  [2, 2], [2, -2], [-2, 2], [-2, -2],
];

function getValidMoves(board: number[], lastIndex: number): number[] {
  if (lastIndex < 0) {
    return Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, i) => i);
  }
  const r = Math.floor(lastIndex / BOARD_SIZE);
  const c = lastIndex % BOARD_SIZE;
  const moves: number[] = [];
  for (const [dr, dc] of JUMPS) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE) {
      const idx = nr * BOARD_SIZE + nc;
      if (board[idx] === 0) {
        moves.push(idx);
      }
    }
  }
  return moves;
}

// Warnsdorff's heuristic: pick the valid move with the fewest onward moves (maximizes chance of reaching 100)
function pickBestHint(board: number[], validMoves: number[]): number | null {
  if (validMoves.length === 0) return null;
  let bestIdx = validMoves[0];
  let bestScore = Infinity;

  for (const idx of validMoves) {
    const r = Math.floor(idx / BOARD_SIZE);
    const c = idx % BOARD_SIZE;
    let onward = 0;
    for (const [dr, dc] of JUMPS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE) {
        const nIdx = nr * BOARD_SIZE + nc;
        if (nIdx !== idx && board[nIdx] === 0) onward++;
      }
    }
    // Slight preference for outer edges on ties to avoid stranding corners
    const centerDist = Math.abs(r - 4.5) + Math.abs(c - 4.5);
    const score = onward - centerDist * 0.05;
    if (score < bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }
  return bestIdx;
}

export const Grid100Game: React.FC<Grid100GameProps> = ({
  bestNumber,
  isPaused,
  onHudUpdate,
  onFinish,
  resetSignal,
}) => {
  const [board, setBoard] = useState<number[]>(() => new Array(100).fill(0));
  const [history, setHistory] = useState<number[]>([]);
  const [hintIndex, setHintIndex] = useState<number | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [finished, setFinished] = useState(false);

  const lastIndex = history.length > 0 ? history[history.length - 1] : -1;
  const current = history.length;

  const validMoves = useMemo(() => {
    if (finished) return [];
    return getValidMoves(board, lastIndex);
  }, [board, lastIndex, finished]);

  const validSet = useMemo(() => new Set(validMoves), [validMoves]);

  const resetBoard = useCallback(() => {
    setBoard(new Array(100).fill(0));
    setHistory([]);
    setHintIndex(null);
    setHintsUsed(0);
    setFinished(false);
  }, []);

  useEffect(() => {
    resetBoard();
  }, [resetSignal, resetBoard]);

  useEffect(() => {
    onHudUpdate({
      current,
      bestNumber: Math.max(bestNumber, current),
      validCount: current === 0 ? 100 : validMoves.length,
      undoCount: history.length,
      hintsUsed,
    });
  }, [current, bestNumber, validMoves.length, history.length, hintsUsed, onHudUpdate]);

  const handlePlace = useCallback(
    (idx: number) => {
      if (isPaused || finished) return;
      if (current > 0 && !validSet.has(idx)) return;
      if (board[idx] !== 0) return;

      soundEngine.unlock();
      const nextNum = current + 1;
      const nextBoard = [...board];
      nextBoard[idx] = nextNum;
      const nextHistory = [...history, idx];

      setBoard(nextBoard);
      setHistory(nextHistory);
      setHintIndex(null);
      soundEngine.tile(nextNum);

      if (nextNum === 100) {
        setFinished(true);
        soundEngine.levelUp();
        onFinish({ won: true, number: 100, hintsUsed });
        return;
      }

      const nextValid = getValidMoves(nextBoard, idx);
      if (nextValid.length === 0) {
        setFinished(true);
        soundEngine.gameOver();
        onFinish({ won: false, number: nextNum, hintsUsed });
      }
    },
    [isPaused, finished, current, validSet, board, history, hintsUsed, onFinish]
  );

  const handleUndo = useCallback(() => {
    if (isPaused || history.length === 0) return;
    soundEngine.unlock();
    soundEngine.tick(false);
    const last = history[history.length - 1];
    const nextBoard = [...board];
    nextBoard[last] = 0;
    setBoard(nextBoard);
    setHistory(history.slice(0, -1));
    setHintIndex(null);
    setFinished(false);
  }, [isPaused, history, board]);

  const handleHint = useCallback(() => {
    if (isPaused || finished) return;
    soundEngine.unlock();
    soundEngine.tick(true);
    if (current === 0) {
      // Corner start gives optimal symmetry
      setHintIndex(0);
    } else {
      setHintIndex(pickBestHint(board, validMoves));
    }
    setHintsUsed((h) => h + 1);
  }, [isPaused, finished, current, board, validMoves]);

  // Keyboard shortcuts: Z/Backspace undo, H hint
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPaused) return;
      if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') {
        if (history.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        handleHint();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPaused, history.length, handleUndo, handleHint]);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-3 pt-16 pb-4 select-none">
      {/* Compact rule line above board */}
      <div className="mb-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-xs text-[#F4EFE6]/70">
        {current === 0 ? (
          <span>اختر أي مربع لوضع الرقم ١ والبدء بالقفز نحو ١٠٠</span>
        ) : (
          <>
            <span>اقفز مربعين أفقياً أو عمودياً</span>
            <span aria-hidden="true">·</span>
            <span>أو مربعاً واحداً قطرياً</span>
          </>
        )}
      </div>

      {/* Responsive 10x10 Board */}
      <div
        className="relative grid aspect-square w-full max-w-[min(92vw,calc(100dvh-215px),520px)] grid-cols-10 gap-[3px] rounded-2xl border border-[#E5C17B]/20 bg-[#0B161E]/85 p-2 shadow-2xl sm:gap-1 sm:p-2.5"
        dir="ltr"
        role="grid"
        aria-label="لوحة لعبة 100"
      >
        {board.map((val, idx) => {
          const isLast = idx === lastIndex;
          const isValid = current > 0 && validSet.has(idx);
          const isHint = hintIndex === idx;
          const isFilled = val > 0;

          return (
            <button
              key={idx}
              type="button"
              onClick={() => handlePlace(idx)}
              disabled={isPaused || finished || (current > 0 && !isValid && !isFilled) || isFilled}
              aria-label={isFilled ? `رقم ${val}` : isValid ? 'خانة متاحة' : 'خانة'}
              className={[
                'relative flex aspect-square items-center justify-center rounded-md text-xs font-bold tabular-nums transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C17B] sm:rounded-lg sm:text-sm md:text-[15px]',
                isLast
                  ? 'animate-tile-pop bg-[#E5C17B] text-[#0B161E] shadow-md ring-2 ring-[#FFF4DC]/70'
                  : isFilled
                  ? 'bg-[#1D3545] text-[#F4EFE6]/90 border border-[#E5C17B]/15'
                  : isHint
                  ? 'animate-hint-pulse cursor-pointer bg-[#10B981]/35 text-[#ECFDF5] ring-2 ring-[#34D399]'
                  : isValid
                  ? 'cursor-pointer bg-[#10B981]/18 text-[#6EE7B7] border border-[#10B981]/55 hover:scale-[1.06] hover:bg-[#10B981]/32 active:scale-95'
                  : current === 0
                  ? 'cursor-pointer bg-[#122430]/75 border border-[#E5C17B]/10 hover:border-[#E5C17B]/45 hover:bg-[#1A3343]'
                  : 'bg-[#0F1E28]/55 border border-white/[0.03]',
              ].join(' ')}
            >
              {isFilled ? (
                val
              ) : isValid ? (
                <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" aria-hidden="true" />
              ) : isHint ? (
                <span className="h-2 w-2 rounded-full bg-[#F4EFE6]" aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Bottom Action Controls */}
      <div className="mt-4 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={handleUndo}
          disabled={history.length === 0 || isPaused}
          className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl border border-[#E5C17B]/20 bg-[#152631] px-4 py-2 text-sm font-semibold text-[#F4EFE6] transition-transform duration-150 hover:bg-[#1B3241] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Undo2 className="h-4 w-4" />
          <span>تراجع</span>
        </button>

        <button
          type="button"
          onClick={handleHint}
          disabled={finished || isPaused}
          className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl border border-[#10B981]/35 bg-[#10B981]/15 px-4 py-2 text-sm font-semibold text-[#6EE7B7] transition-transform duration-150 hover:bg-[#10B981]/25 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Lightbulb className="h-4 w-4" />
          <span>تلميح</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.unlock();
            soundEngine.tick(false);
            resetBoard();
          }}
          disabled={isPaused}
          className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl border border-[#E5C17B]/20 bg-[#152631] px-4 py-2 text-sm font-semibold text-[#F4EFE6]/90 transition-transform duration-150 hover:bg-[#1B3241] active:scale-95 disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4" />
          <span>جديد</span>
        </button>
      </div>
    </div>
  );
};

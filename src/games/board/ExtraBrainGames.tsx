import React, { useCallback, useEffect, useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

// ================= 1. TARGET SUM (Σ) =================
const SumTargetGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const [tiles, setTiles] = useState<number[]>([]);
  const [target, setTarget] = useState(15);
  const [picked, setPicked] = useState<number[]>([]);
  const initTime = difficulty === 'pro' ? 35 : difficulty === 'hard' ? 42 : 55;
  const [timeLeft, setTimeLeft] = useState(initTime);
  const [score, setScore] = useState(0);

  const makeRound = useCallback(() => {
    const maxN = difficulty === 'pro' ? 15 : difficulty === 'hard' ? 12 : 9;
    const nums = Array.from({ length: 12 }, () => Math.floor(Math.random() * maxN) + 1);
    const idxs = new Set<number>();
    const need = difficulty === 'pro' ? (Math.random() < 0.65 ? 3 : 4) : difficulty === 'hard' ? 3 : Math.random() < 0.5 ? 2 : 3;
    while (idxs.size < need) idxs.add(Math.floor(Math.random() * 12));
    const sum = Array.from(idxs).reduce((acc, i) => acc + nums[i], 0);
    setTiles(nums);
    setTarget(sum);
    setPicked([]);
  }, [difficulty]);

  useEffect(() => {
    setTimeLeft(initTime);
    setScore(0);
    onScoreChange(0);
    makeRound();
  }, [resetSignal, makeRound, onScoreChange]);

  useEffect(() => {
    if (timeLeft <= 0) {
      soundEngine.levelUp();
      onFinish({ won: true, score, subtitle: `أكملت ${score} جولة بنجاح` });
      return;
    }
    const id = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [timeLeft, score, onFinish]);

  const currentSum = picked.reduce((acc, i) => acc + (tiles[i] ?? 0), 0);

  const tap = (i: number) => {
    if (timeLeft <= 0) return;
    soundEngine.unlock();
    const next = picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i];
    const s = next.reduce((acc, idx) => acc + tiles[idx], 0);
    if (s === target) {
      const ns = score + 1;
      setScore(ns);
      onScoreChange(ns);
      soundEngine.catchBall(3, ns % 8);
      setTimeLeft((t) => Math.min(60, t + 3));
      makeRound();
    } else if (s > target) {
      soundEngine.tick(false);
      setPicked([]);
    } else {
      soundEngine.tile(tiles[i]);
      setPicked(next);
    }
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3">
      <div className={`text-sm font-bold tabular-nums ${timeLeft <= 10 ? 'text-[#E05A47]' : 'text-[#E5C17B]'}`}>
        الوقت: {timeLeft} ث
      </div>
      <div className="mt-2 flex items-baseline gap-2 text-center">
        <span className="text-sm text-[#F4EFE6]/65">الهدف</span>
        <span className="text-6xl font-extrabold text-[#10B981] tabular-nums">{target}</span>
      </div>
      <div className="mt-1 text-xs text-[#F4EFE6]/60 tabular-nums">مجموع اختيارك الحالي: {currentSum}</div>

      <div className="mt-6 grid w-full max-w-[360px] grid-cols-4 gap-3" dir="ltr">
        {tiles.map((val, i) => {
          const active = picked.includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() => tap(i)}
              className={`flex aspect-square items-center justify-center rounded-2xl border text-2xl font-extrabold tabular-nums transition-transform active:scale-95 ${
                active
                  ? 'border-[#FFF4DC] bg-[#E5C17B] text-[#0B161E]'
                  : 'border-[#E5C17B]/20 bg-[#152631] text-[#F4EFE6] hover:bg-[#1E3646]'
              }`}
            >
              {val}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ================= 2. MINI SUDOKU 6×6 =================
const BASE_SUDOKU: number[] = [
  1, 2, 3, 4, 5, 6,
  4, 5, 6, 1, 2, 3,
  2, 3, 1, 5, 6, 4,
  5, 6, 4, 2, 3, 1,
  3, 1, 2, 6, 4, 5,
  6, 4, 5, 3, 1, 2,
];

function makeSudoku(clueRatio: number) {
  const map = [1, 2, 3, 4, 5, 6].sort(() => Math.random() - 0.5);
  const sol = BASE_SUDOKU.map((v) => map[v - 1]);
  const given = sol.map((v) => (Math.random() < clueRatio ? v : 0));
  return { sol, given };
}

const MiniSudokuGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const ratio = difficulty === 'pro' ? 0.34 : difficulty === 'hard' ? 0.44 : 0.56;
  const [puzzle, setPuzzle] = useState(() => makeSudoku(ratio));
  const [grid, setGrid] = useState<number[]>(() => [...puzzle.given]);
  const [selected, setSelected] = useState<number | null>(null);
  const [wins, setWins] = useState(0);

  useEffect(() => {
    const p = makeSudoku(ratio);
    setPuzzle(p);
    setGrid([...p.given]);
    setSelected(null);
  }, [resetSignal, ratio]);

  const setVal = (num: number) => {
    if (selected === null || puzzle.given[selected] !== 0) return;
    soundEngine.unlock();
    const next = [...grid];
    next[selected] = num;
    setGrid(next);
    if (num === puzzle.sol[selected]) soundEngine.tile(num);
    else soundEngine.tick(false);

    if (next.every((v, i) => v === puzzle.sol[i])) {
      const nw = wins + 1;
      setWins(nw);
      onScoreChange(nw);
      soundEngine.levelUp();
      onFinish({ won: true, score: nw, subtitle: 'أكملت السودوكو بدون أخطاء!' });
    }
  };

  const hint = () => {
    const empties = grid.map((v, i) => (v !== puzzle.sol[i] ? i : -1)).filter((i) => i >= 0);
    if (empties.length === 0) return;
    const pick = empties[Math.floor(Math.random() * empties.length)];
    const next = [...grid];
    next[pick] = puzzle.sol[pick];
    setGrid(next);
    setSelected(pick);
    soundEngine.tick(true);
    if (next.every((v, i) => v === puzzle.sol[i])) {
      const nw = wins + 1;
      setWins(nw);
      onScoreChange(nw);
      soundEngine.levelUp();
      onFinish({ won: true, score: nw, subtitle: 'أكملت السودوكو!' });
    }
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3">
      <div
        className="grid aspect-square w-full max-w-[min(92vw,390px)] grid-cols-6 gap-[3px] rounded-2xl border border-[#E5C17B]/25 bg-[#0B161E] p-2 shadow-2xl"
        dir="ltr"
      >
        {grid.map((v, i) => {
          const r = Math.floor(i / 6);
          const c = i % 6;
          const isGiven = puzzle.given[i] !== 0;
          const isWrong = v !== 0 && !isGiven && v !== puzzle.sol[i];
          const boxBorder = `${r === 2 || r === 4 ? 'mt-1' : ''} ${c === 3 ? 'ml-1' : ''}`;
          return (
            <button
              key={i}
              type="button"
              onClick={() => !isGiven && setSelected(i)}
              className={`flex aspect-square items-center justify-center rounded-lg text-lg font-extrabold tabular-nums transition-colors ${boxBorder} ${
                selected === i
                  ? 'border-2 border-[#E5C17B] bg-[#E5C17B]/25 text-[#FFF4DC]'
                  : isGiven
                  ? 'bg-[#1D3545] text-[#F4EFE6]'
                  : isWrong
                  ? 'bg-[#E05A47]/30 text-[#FECACA]'
                  : 'bg-[#12232F] text-[#6EE7B7] hover:bg-[#19303E]'
              }`}
            >
              {v > 0 ? v : ''}
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex items-center gap-2" dir="ltr">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setVal(n)}
            className="flex h-12 w-11 items-center justify-center rounded-xl border border-[#E5C17B]/25 bg-[#152631] text-lg font-extrabold text-[#F4EFE6] active:scale-95"
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          onClick={hint}
          aria-label="تلميح"
          className="flex h-12 w-11 items-center justify-center rounded-xl border border-[#10B981]/35 bg-[#10B981]/15 text-[#6EE7B7]"
        >
          <Lightbulb className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export const ExtraBrainGames: React.FC<GameRuntimeProps> = (props) => {
  if (props.game.engine === 'miniSudoku') return <MiniSudokuGame {...props} />;
  return <SumTargetGame {...props} />;
};

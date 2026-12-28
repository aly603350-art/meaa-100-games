import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, RotateCcw, Undo2 } from 'lucide-react';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

// ================= 1. GRID 100 / KNIGHT TOUR =================
const GRID_JUMPS: ReadonlyArray<[number, number]> = [
  [3, 0], [-3, 0], [0, 3], [0, -3],
  [2, 2], [2, -2], [-2, 2], [-2, -2],
];
const KNIGHT_JUMPS: ReadonlyArray<[number, number]> = [
  [2, 1], [2, -1], [-2, 1], [-2, -1],
  [1, 2], [1, -2], [-1, 2], [-1, -2],
];

const GridJumpGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, onScoreChange, onFinish }) => {
  const isKnight = game.engine === 'knightTour';
  const size = isKnight ? 8 : 10;
  const total = size * size;
  const jumps = isKnight ? KNIGHT_JUMPS : GRID_JUMPS;

  const [board, setBoard] = useState<number[]>(() => new Array(total).fill(0));
  const [history, setHistory] = useState<number[]>([]);
  const [hintIdx, setHintIdx] = useState<number | null>(null);
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    setBoard(new Array(total).fill(0));
    setHistory([]);
    setHintIdx(null);
    setEnded(false);
    onScoreChange(0);
  }, [resetSignal, total, onScoreChange]);

  const last = history.length > 0 ? history[history.length - 1] : -1;
  const validMoves = useMemo(() => {
    if (ended) return [];
    if (last < 0) return Array.from({ length: total }, (_, i) => i);
    const r = Math.floor(last / size); const c = last % size;
    const out: number[] = [];
    for (const [dr, dc] of jumps) {
      const nr = r + dr; const nc = c + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr * size + nc] === 0) out.push(nr * size + nc);
    }
    return out;
  }, [board, last, size, total, jumps, ended]);
  const validSet = useMemo(() => new Set(validMoves), [validMoves]);

  const place = (idx: number) => {
    if (ended || board[idx] !== 0 || (history.length > 0 && !validSet.has(idx))) return;
    soundEngine.unlock();
    const nextNum = history.length + 1;
    const next = [...board]; next[idx] = nextNum;
    setBoard(next); setHistory([...history, idx]); setHintIdx(null);
    onScoreChange(nextNum); soundEngine.tile(nextNum);

    if (nextNum === total) {
      setEnded(true); soundEngine.levelUp();
      onFinish({ won: true, score: nextNum, subtitle: `أكملت جميع الخانات (${total})` });
      return;
    }
    const r = Math.floor(idx / size); const c = idx % size;
    const hasNext = jumps.some(([dr, dc]) => {
      const nr = r + dr; const nc = c + dc;
      return nr >= 0 && nr < size && nc >= 0 && nc < size && next[nr * size + nc] === 0;
    });
    if (!hasNext) {
      setEnded(true); soundEngine.gameOver();
      onFinish({ won: false, score: nextNum, subtitle: `وصلت إلى ${nextNum} من ${total}` });
    }
  };

  const hint = useCallback(() => {
    if (ended || validMoves.length === 0) return;
    soundEngine.tick(true);
    let best = validMoves[0]; let minDeg = Infinity;
    for (const idx of validMoves) {
      const r = Math.floor(idx / size); const c = idx % size; let deg = 0;
      for (const [dr, dc] of jumps) {
        const nr = r + dr; const nc = c + dc;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr * size + nc] === 0) deg++;
      }
      if (deg < minDeg) { minDeg = deg; best = idx; }
    }
    setHintIdx(best);
  }, [ended, validMoves, size, jumps, board]);

  const undo = useCallback(() => {
    if (history.length === 0) return;
    soundEngine.tick(false);
    const prev = history[history.length - 1];
    const next = [...board]; next[prev] = 0;
    setBoard(next); setHistory(history.slice(0, -1)); setHintIdx(null); setEnded(false);
    onScoreChange(history.length - 1);
  }, [history, board, onScoreChange]);

  useEffect(() => {
    const onK = (e: KeyboardEvent) => {
      if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') undo();
      if (e.key === 'h' || e.key === 'H') hint();
    };
    window.addEventListener('keydown', onK);
    return () => window.removeEventListener('keydown', onK);
  }, [undo, hint]);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-3 py-3">
      <div className="mb-2 text-xs text-[#F4EFE6]/65 tabular-nums">
        {history.length === 0 ? `اختر أي خانة للبدء نحو ${total}` : `${history.length} / ${total}`}
      </div>
      <div
        className="grid aspect-square w-full max-w-[min(92vw,calc(100dvh-245px),500px)] gap-[3px] rounded-2xl border border-[#E5C17B]/20 bg-[#0B161E]/85 p-2 shadow-2xl"
        style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        dir="ltr"
      >
        {board.map((val, idx) => {
          const isLast = idx === last;
          const isValid = history.length > 0 && validSet.has(idx);
          const isHint = hintIdx === idx;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => place(idx)}
              disabled={val > 0 || (history.length > 0 && !isValid) || ended}
              className={`flex aspect-square items-center justify-center rounded-md text-xs font-bold tabular-nums transition-transform duration-150 sm:text-sm ${
                isLast ? 'bg-[#E5C17B] text-[#0B161E]' : val > 0 ? 'bg-[#1D3545] text-[#F4EFE6]/90' : isHint ? 'animate-hint-pulse bg-[#10B981]/40 ring-2 ring-[#34D399]' : isValid ? 'cursor-pointer border border-[#10B981]/55 bg-[#10B981]/20 hover:scale-105' : history.length === 0 ? 'cursor-pointer bg-[#122430]/80 hover:bg-[#1A3343]' : 'bg-[#0F1E28]/50'
              }`}
            >
              {val > 0 ? val : isValid ? <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" /> : null}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex gap-3">
        <button type="button" onClick={undo} disabled={history.length === 0} className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E5C17B]/20 bg-[#152631] px-4 text-xs font-semibold text-[#F4EFE6] disabled:opacity-40"><Undo2 className="h-4 w-4" /> تراجع</button>
        <button type="button" onClick={hint} disabled={ended} className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#10B981]/35 bg-[#10B981]/15 px-4 text-xs font-semibold text-[#6EE7B7] disabled:opacity-40"><Lightbulb className="h-4 w-4" /> تلميح</button>
      </div>
    </div>
  );
};

// ================= 2. RACE 100 =================
const RaceTargetGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const [total, setTotal] = useState(0);
  const [turn, setTurn] = useState<'player' | 'bot'>('player');
  const [wins, setWins] = useState(0);
  const [ended, setEnded] = useState(false);
  const [lastMsg, setLastMsg] = useState('أضف من 1 إلى 10 للوصول إلى 100');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setTotal(0); setTurn('player'); setEnded(false); setLastMsg('أضف من 1 إلى 10 للوصول إلى 100');
  }, [resetSignal]);

  useEffect(() => () => { if (timerRef.current) window.clearTimeout(timerRef.current); }, []);

  useEffect(() => {
    if (turn !== 'bot' || ended) return;
    timerRef.current = window.setTimeout(() => {
      const rem = 100 - total;
      const mistakeRate = difficulty === 'pro' ? 0.05 : difficulty === 'hard' ? 0.22 : 0.48;
      let step = rem <= 10 ? rem : ((1 - (total % 11) + 11) % 11);
      if (step < 1 || step > 10 || Math.random() < mistakeRate) step = Math.floor(Math.random() * Math.min(10, rem)) + 1;
      const next = Math.min(100, total + step);
      setTotal(next); setLastMsg(`أضاف الجهاز +${step}`); soundEngine.tile(next % 10);
      if (next >= 100) { setEnded(true); soundEngine.gameOver(); onFinish({ won: false, score: wins, subtitle: 'سبقك الجهاز إلى 100' }); }
      else setTurn('player');
    }, 520);
  }, [turn, total, ended, wins, difficulty, onFinish]);

  const pick = (n: number) => {
    if (turn !== 'player' || ended || total + n > 100) return;
    soundEngine.unlock();
    const next = total + n; setTotal(next); setLastMsg(`أضفت +${n}`); soundEngine.catchBall(2, n);
    if (next >= 100) { const nw = wins + 1; setWins(nw); onScoreChange(nw); setEnded(true); soundEngine.levelUp(); onFinish({ won: true, score: nw, subtitle: 'وصلت إلى 100 أولاً!' }); }
    else setTurn('bot');
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3">
      <div className="w-full max-w-[460px] text-center">
        <div className="text-xs text-[#F4EFE6]/65">{lastMsg}</div>
        <div className="mt-1 flex items-baseline justify-center gap-2">
          <span className="text-7xl font-extrabold text-[#F4EFE6] tabular-nums">{total}</span>
          <span className="text-xl text-[#E5C17B]/75 tabular-nums">/ 100</span>
        </div>
        <div className="mt-4 mb-7 h-3.5 w-full overflow-hidden rounded-full border border-[#E5C17B]/20 bg-[#0B161E]" dir="ltr">
          <div className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#E5C17B] transition-all duration-200" style={{ width: `${total}%` }} />
        </div>
        <div className="grid grid-cols-5 gap-2.5" dir="ltr">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" onClick={() => pick(n)} disabled={turn !== 'player' || ended || total + n > 100} className="min-h-[58px] rounded-xl border border-[#E5C17B]/25 bg-[#152631] text-lg font-bold text-[#F4EFE6] tabular-nums hover:bg-[#1D3545] active:scale-95 disabled:opacity-30">+{n}</button>
          ))}
        </div>
      </div>
    </div>
  );
};

// ================= 3. MERGE 2048 =================
const Merge2048Game: React.FC<GameRuntimeProps> = ({ resetSignal, onScoreChange, onFinish }) => {
  const size = 4;
  const spawn = (grid: number[]) => {
    const empties = grid.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
    if (empties.length === 0) return grid;
    const next = [...grid];
    next[empties[Math.floor(Math.random() * empties.length)]] = Math.random() < 0.85 ? 2 : 4;
    return next;
  };
  const [grid, setGrid] = useState<number[]>(() => spawn(spawn(new Array(16).fill(0))));
  const [score, setScore] = useState(0);
  const [wonShown, setWonShown] = useState(false);
  const touchRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setGrid(spawn(spawn(new Array(16).fill(0)))); setScore(0); setWonShown(false); onScoreChange(0);
  }, [resetSignal, onScoreChange]);

  const slide = useCallback((dir: 'left' | 'right' | 'up' | 'down') => {
    let gained = 0; let moved = false; const next = [...grid];
    const mergeLine = (line: number[]) => {
      const nz = line.filter((x) => x > 0); const out: number[] = [];
      for (let i = 0; i < nz.length; i++) {
        if (i + 1 < nz.length && nz[i] === nz[i + 1]) { out.push(nz[i] * 2); gained += nz[i] * 2; i++; }
        else out.push(nz[i]);
      }
      while (out.length < size) out.push(0);
      return out;
    };
    for (let i = 0; i < size; i++) {
      const line: number[] = [];
      for (let j = 0; j < size; j++) {
        const idx = dir === 'left' ? i * size + j : dir === 'right' ? i * size + (size - 1 - j) : dir === 'up' ? j * size + i : (size - 1 - j) * size + i;
        line.push(grid[idx]);
      }
      const merged = mergeLine(line);
      for (let j = 0; j < size; j++) {
        const idx = dir === 'left' ? i * size + j : dir === 'right' ? i * size + (size - 1 - j) : dir === 'up' ? j * size + i : (size - 1 - j) * size + i;
        if (next[idx] !== merged[j]) moved = true;
        next[idx] = merged[j];
      }
    }
    if (!moved) return;
    soundEngine.unlock();
    if (gained > 0) soundEngine.catchBall(2, gained % 8); else soundEngine.clink(0.35);
    const withNew = spawn(next); const ns = score + gained;
    setGrid(withNew); setScore(ns); onScoreChange(ns);
    if (!wonShown && withNew.some((v) => v >= 2048)) { setWonShown(true); soundEngine.levelUp(); onFinish({ won: true, score: ns, subtitle: 'وصلت إلى 2048!' }); return; }
    const canMove = withNew.includes(0) || withNew.some((v, idx) => (idx % 4 < 3 && withNew[idx + 1] === v) || (idx < 12 && withNew[idx + 4] === v));
    if (!canMove) { soundEngine.gameOver(); onFinish({ won: false, score: ns, subtitle: 'انتهت الحركات المتاحة' }); }
  }, [grid, score, wonShown, onScoreChange, onFinish]);

  useEffect(() => {
    const onK = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') slide('left');
      if (e.key === 'ArrowRight' || e.key === 'd') slide('right');
      if (e.key === 'ArrowUp' || e.key === 'w') slide('up');
      if (e.key === 'ArrowDown' || e.key === 's') slide('down');
    };
    window.addEventListener('keydown', onK); return () => window.removeEventListener('keydown', onK);
  }, [slide]);

  const tileColor = (v: number) => {
    if (v === 0) return 'bg-[#0F1F29] text-transparent';
    const colors = ['bg-[#1D3545] text-[#F4EFE6]', 'bg-[#254A5C] text-[#F4EFE6]', 'bg-[#0D9488] text-white', 'bg-[#10B981] text-[#052E16]', 'bg-[#0284C7] text-white', 'bg-[#E5C17B] text-[#0B161E]', 'bg-[#F59E0B] text-[#0B161E]', 'bg-[#E05A47] text-white'];
    return colors[Math.min(colors.length - 1, Math.max(0, Math.floor(Math.log2(v)) - 1))];
  };

  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3 touch-none select-none"
      onPointerDown={(e) => { touchRef.current = { x: e.clientX, y: e.clientY }; }}
      onPointerUp={(e) => {
        if (!touchRef.current) return;
        const dx = e.clientX - touchRef.current.x; const dy = e.clientY - touchRef.current.y; touchRef.current = null;
        if (Math.hypot(dx, dy) < 22) return;
        if (Math.abs(dx) > Math.abs(dy)) slide(dx > 0 ? 'right' : 'left'); else slide(dy > 0 ? 'down' : 'up');
      }}
    >
      <div className="mb-3 text-xs text-[#F4EFE6]/65">اسحب أو استخدم الأسهم للوصول إلى 2048</div>
      <div className="grid aspect-square w-full max-w-[min(92vw,calc(100dvh-250px),400px)] grid-cols-4 gap-2 rounded-2xl border border-[#E5C17B]/20 bg-[#0B161E] p-2.5 shadow-2xl" dir="ltr">
        {grid.map((v, i) => <div key={i} className={`flex aspect-square items-center justify-center rounded-xl text-2xl font-extrabold tabular-nums sm:text-3xl ${tileColor(v)}`}>{v > 0 ? v : ''}</div>)}
      </div>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => slide('up')} className="min-h-[42px] min-w-[46px] rounded-lg border border-[#E5C17B]/20 bg-[#152631] font-bold">↑</button>
        <button type="button" onClick={() => slide('left')} className="min-h-[42px] min-w-[46px] rounded-lg border border-[#E5C17B]/20 bg-[#152631] font-bold">←</button>
        <button type="button" onClick={() => slide('down')} className="min-h-[42px] min-w-[46px] rounded-lg border border-[#E5C17B]/20 bg-[#152631] font-bold">↓</button>
        <button type="button" onClick={() => slide('right')} className="min-h-[42px] min-w-[46px] rounded-lg border border-[#E5C17B]/20 bg-[#152631] font-bold">→</button>
      </div>
    </div>
  );
};

// ================= 4. RAPID MATH QUIZ =================
function makeMathQ(diff: 'normal' | 'hard' | 'pro') {
  const scale = diff === 'pro' ? 1.8 : diff === 'hard' ? 1.3 : 1;
  const ops = ['add', 'sub', 'mul', 'div'];
  const pick = ops[Math.floor(Math.random() * ops.length)];
  let a = 2; let b = 2; let ans = 4; let sym = '+';
  if (pick === 'add') { a = Math.floor(Math.random() * 30 * scale) + 5; b = Math.floor(Math.random() * 25 * scale) + 3; ans = a + b; sym = '+'; }
  else if (pick === 'sub') { b = Math.floor(Math.random() * 18 * scale) + 2; ans = Math.floor(Math.random() * 22 * scale) + 2; a = b + ans; sym = '−'; }
  else if (pick === 'mul') { a = Math.floor(Math.random() * (diff === 'pro' ? 15 : 11)) + 3; b = Math.floor(Math.random() * (diff === 'pro' ? 12 : 9)) + 2; ans = a * b; sym = '×'; }
  else { b = Math.floor(Math.random() * (diff === 'pro' ? 12 : 9)) + 2; ans = Math.floor(Math.random() * (diff === 'pro' ? 14 : 10)) + 2; a = b * ans; sym = '÷'; }
  const set = new Set<number>([ans]);
  while (set.size < 4) { const cand = ans + (Math.floor(Math.random() * 5) + 1) * (Math.random() > 0.5 ? 1 : -1); if (cand >= 0) set.add(cand); }
  return { text: `${a} ${sym} ${b}`, answer: ans, options: Array.from(set).sort(() => Math.random() - 0.5) };
}

const MathQuizGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const initTime = difficulty === 'pro' ? 35 : difficulty === 'hard' ? 42 : 50;
  const [timeLeft, setTimeLeft] = useState(initTime);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [q, setQ] = useState(() => makeMathQ(difficulty));
  const [flash, setFlash] = useState<'none' | 'ok' | 'bad'>('none');
  const endedRef = useRef(false);
  const flashTimer = useRef<number | null>(null);

  useEffect(() => {
    setTimeLeft(initTime); setScore(0); setStreak(0); setQ(makeMathQ(difficulty)); setFlash('none'); endedRef.current = false; onScoreChange(0);
    return () => { if (flashTimer.current) window.clearTimeout(flashTimer.current); };
  }, [resetSignal, difficulty, initTime, onScoreChange]);

  useEffect(() => {
    if (endedRef.current) return;
    if (timeLeft <= 0) { endedRef.current = true; soundEngine.levelUp(); onFinish({ won: true, score, subtitle: `مجموع نقاطك ${score}` }); return; }
    const id = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [timeLeft, score, onFinish]);

  const choose = (val: number) => {
    if (endedRef.current) return;
    soundEngine.unlock();
    if (val === q.answer) {
      const nextStreak = streak + 1; setStreak(nextStreak);
      const pts = (nextStreak >= 4 ? 2 : 1) * (difficulty === 'pro' ? 2 : 1);
      const ns = score + pts; setScore(ns); onScoreChange(ns); setFlash('ok'); soundEngine.catchBall(2, nextStreak);
    } else {
      setStreak(0); setFlash('bad'); soundEngine.tick(false);
      if (difficulty === 'pro') setTimeLeft((t) => Math.max(0, t - 2));
    }
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash('none'), 160);
    setQ(makeMathQ(difficulty));
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3">
      <div className="w-full max-w-[440px] text-center">
        <div className={`text-sm font-bold tabular-nums ${timeLeft <= 10 ? 'text-[#E05A47]' : 'text-[#E5C17B]'}`}>الوقت: {timeLeft} ث</div>
        <div className={`mt-5 rounded-3xl border py-10 text-5xl font-extrabold tabular-nums transition-colors ${flash === 'ok' ? 'border-[#10B981] bg-[#10B981]/20' : flash === 'bad' ? 'border-[#E05A47] bg-[#E05A47]/20' : 'border-[#E5C17B]/20 bg-[#0B161E]/85'}`} dir="ltr">{q.text}</div>
        <div className="mt-6 grid grid-cols-2 gap-3" dir="ltr">
          {q.options.map((opt) => (
            <button key={opt} type="button" onClick={() => choose(opt)} className="min-h-[64px] rounded-2xl border border-[#E5C17B]/25 bg-[#152631] text-2xl font-extrabold tabular-nums hover:bg-[#1E3646] active:scale-95">{opt}</button>
          ))}
        </div>
      </div>
    </div>
  );
};

// ================= 5. SCHULTE 1–25 =================
const SchulteGame: React.FC<GameRuntimeProps> = ({ resetSignal, onScoreChange, onFinish }) => {
  const makeNums = useCallback(() => Array.from({ length: 25 }, (_, i) => i + 1).sort(() => Math.random() - 0.5), []);
  const [nums, setNums] = useState(makeNums);
  const [step, setStep] = useState(1);
  const [elapsed, setElapsed] = useState(0);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const startRef = useRef(0);

  useEffect(() => { setNums(makeNums()); setStep(1); setElapsed(0); setStarted(false); setEnded(false); onScoreChange(0); }, [resetSignal, makeNums, onScoreChange]);
  useEffect(() => {
    if (!started || ended) return;
    const id = window.setInterval(() => setElapsed(Math.round((performance.now() - startRef.current) / 100) / 10), 100);
    return () => window.clearInterval(id);
  }, [started, ended]);

  const tap = (val: number) => {
    if (ended) return;
    soundEngine.unlock();
    if (!started) { setStarted(true); startRef.current = performance.now(); }
    if (val !== step) { soundEngine.tick(false); return; }
    soundEngine.tile(step);
    if (step >= 25) {
      const secs = Math.max(1, Math.round((performance.now() - startRef.current) / 100) / 10);
      setElapsed(secs); setEnded(true); onScoreChange(secs); soundEngine.levelUp();
      onFinish({ won: true, score: secs, subtitle: `أنهيت الجدول خلال ${secs} ثانية` });
    } else setStep((s) => s + 1);
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3">
      <div className="mb-3 flex items-center gap-4 text-sm font-bold tabular-nums">
        <span className="text-[#E5C17B]">المطلوب: {step <= 25 ? step : '—'}</span>
        <span className="text-[#F4EFE6]/30">·</span>
        <span>{elapsed.toFixed(1)} ث</span>
      </div>
      <div className="grid aspect-square w-full max-w-[min(92vw,calc(100dvh-245px),450px)] grid-cols-5 gap-2 rounded-2xl border border-[#E5C17B]/20 bg-[#0B161E]/85 p-2.5" dir="ltr">
        {nums.map((num) => (
          <button key={num} type="button" onClick={() => tap(num)} disabled={num < step} className={`flex aspect-square items-center justify-center rounded-xl text-xl font-extrabold tabular-nums active:scale-95 ${num < step ? 'bg-[#10B981]/20 text-[#34D399]/60' : 'border border-[#E5C17B]/20 bg-[#152631] text-[#F4EFE6] hover:bg-[#1D3545]'}`}>{num}</button>
        ))}
      </div>
      <button type="button" onClick={() => { setNums(makeNums()); setStep(1); setElapsed(0); setStarted(false); setEnded(false); }} className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E5C17B]/20 bg-[#152631] px-4 text-xs font-semibold text-[#F4EFE6]/85">
        <RotateCcw className="h-3.5 w-3.5" /> خلط جديد
      </button>
    </div>
  );
};

export const NumberGames: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'grid100':
    case 'knightTour':
      return <GridJumpGame {...props} />;
    case 'race100':
      return <RaceTargetGame {...props} />;
    case 'merge2048':
      return <Merge2048Game {...props} />;
    case 'math':
      return <MathQuizGame {...props} />;
    case 'schulte':
    default:
      return <SchulteGame {...props} />;
  }
};

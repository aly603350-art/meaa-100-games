import React, { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

// ================= 1. SIMON MEMORY =================
const PAD_COLORS = ['#10B981', '#E05A47', '#E5C17B', '#38BDF8'];

const SimonGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const [seq, setSeq] = useState<number[]>([]);
  const [userIdx, setUserIdx] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const [showing, setShowing] = useState(true);
  const [round, setRound] = useState(0);
  const timers = useRef<number[]>([]);
  const stepMs = difficulty === 'pro' ? 380 : difficulty === 'hard' ? 490 : 600;

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  const playSeq = useCallback((s: number[]) => {
    setShowing(true);
    setLit(null);
    s.forEach((pad, i) => {
      const t1 = window.setTimeout(() => { setLit(pad); soundEngine.tile(pad + 2); }, 340 + i * stepMs);
      const t2 = window.setTimeout(() => setLit(null), 340 + i * stepMs + Math.round(stepMs * 0.6));
      timers.current.push(t1, t2);
    });
    timers.current.push(window.setTimeout(() => setShowing(false), 380 + s.length * stepMs));
  }, [stepMs]);

  useEffect(() => {
    clearTimers();
    const first = [Math.floor(Math.random() * 4)];
    setSeq(first); setUserIdx(0); setRound(0); onScoreChange(0); playSeq(first);
    return () => clearTimers();
  }, [resetSignal, playSeq, onScoreChange]);

  const press = (pad: number) => {
    if (showing) return;
    soundEngine.unlock();
    setLit(pad); soundEngine.tile(pad + 2);
    timers.current.push(window.setTimeout(() => setLit(null), 150));
    if (pad !== seq[userIdx]) {
      soundEngine.gameOver();
      onFinish({ won: false, score: round, subtitle: `وصلت إلى الجولة ${round}` });
      return;
    }
    if (userIdx + 1 === seq.length) {
      const nr = round + 1; setRound(nr); onScoreChange(nr); setUserIdx(0);
      const next = [...seq, Math.floor(Math.random() * 4)];
      setSeq(next); playSeq(next);
    } else setUserIdx((u) => u + 1);
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3">
      <div className="mb-4 text-sm text-[#F4EFE6]/75">{showing ? 'راقب النمط...' : 'دورك الآن'} · الجولة {round}</div>
      <div className="grid w-full max-w-[360px] grid-cols-2 gap-3" dir="ltr">
        {[0, 1, 2, 3].map((i) => (
          <button key={i} type="button" onClick={() => press(i)} disabled={showing} className={`aspect-square rounded-2xl border-2 transition-all active:scale-95 ${lit === i ? 'scale-[1.03] border-white brightness-125' : 'border-white/10 opacity-75'}`} style={{ backgroundColor: PAD_COLORS[i] }} />
        ))}
      </div>
    </div>
  );
};

// ================= 2. STROOP COLOR CHALLENGE =================
const STROOP_WORDS = [
  { name: 'أحمر', color: '#E05A47' },
  { name: 'أخضر', color: '#10B981' },
  { name: 'أزرق', color: '#38BDF8' },
  { name: 'ذهبي', color: '#E5C17B' },
];

const StroopGame: React.FC<GameRuntimeProps> = ({ resetSignal, difficulty, onScoreChange, onFinish }) => {
  const initTime = difficulty === 'pro' ? 25 : difficulty === 'hard' ? 30 : 38;
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(initTime);
  const [pair, setPair] = useState({ w: 0, c: 1 });
  const roll = () => setPair({ w: Math.floor(Math.random() * 4), c: Math.random() < 0.45 ? -1 : Math.floor(Math.random() * 4) });

  useEffect(() => { setScore(0); setTimeLeft(initTime); onScoreChange(0); roll(); }, [resetSignal, initTime, onScoreChange]);
  useEffect(() => {
    if (timeLeft <= 0) { soundEngine.levelUp(); onFinish({ won: true, score, subtitle: `أجبت ${score} إجابة صحيحة` }); return; }
    const id = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [timeLeft, score, onFinish]);

  const colorIdx = pair.c === -1 ? pair.w : pair.c;
  const answer = (yes: boolean) => {
    soundEngine.unlock();
    if (yes === (pair.w === colorIdx)) { const ns = score + 1; setScore(ns); onScoreChange(ns); soundEngine.catchBall(2, ns); }
    else {
      soundEngine.tick(false);
      if (difficulty === 'pro') setTimeLeft((t) => Math.max(0, t - 2));
    }
    roll();
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3">
      <div className="text-xs text-[#F4EFE6]/65 tabular-nums">الوقت: {timeLeft} ث · هل يطابق النص لون الخط؟</div>
      <div className="my-10 text-7xl font-extrabold" style={{ color: STROOP_WORDS[colorIdx].color }}>{STROOP_WORDS[pair.w].name}</div>
      <div className="flex gap-4">
        <button type="button" onClick={() => answer(true)} className="min-h-[54px] min-w-[130px] rounded-2xl bg-[#10B981] text-lg font-extrabold text-[#052E16]">نعم</button>
        <button type="button" onClick={() => answer(false)} className="min-h-[54px] min-w-[130px] rounded-2xl bg-[#E05A47] text-lg font-extrabold text-white">لا</button>
      </div>
    </div>
  );
};

export const ReflexGames: React.FC<GameRuntimeProps> = (props) => {
  if (props.game.engine === 'simon') return <SimonGame {...props} />;
  return <StroopGame {...props} />;
};

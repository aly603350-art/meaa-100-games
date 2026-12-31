import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, CheckCircle2, PhoneCall, ShieldCheck, Sparkles, Users, XCircle } from 'lucide-react';
import { createStageRng } from '../../game/stageBlueprints';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';
import {
  MILLIONAIRE_BANK_COUNT,
  MILLIONAIRE_QUESTIONS,
  MillionaireQuestion,
  MONEY_LADDER,
  SAFE_MILESTONES,
} from './millionaireBank';

const ARABIC_LETTERS = ['أ', 'ب', 'ج', 'د'] as const;

function pickShuffled<T>(arr: T[], count: number, rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

function buildLadder(stage: number, difficulty: GameRuntimeProps['difficulty']): MillionaireQuestion[] {
  const rng = createStageRng(121 * 97 + Math.max(1, stage) * 41);
  const hardBoost = difficulty === 'pro' ? 2 : difficulty === 'hard' || stage >= 25 ? 1 : 0;
  const easyCount = Math.max(2, 5 - hardBoost);
  const hardCount = Math.min(8, 5 + hardBoost);
  const medCount = 15 - easyCount - hardCount;
  const easy = pickShuffled(MILLIONAIRE_QUESTIONS.filter((q) => q.tier === 1), easyCount, rng);
  const med = pickShuffled(MILLIONAIRE_QUESTIONS.filter((q) => q.tier === 2), medCount, rng);
  const hard = pickShuffled(MILLIONAIRE_QUESTIONS.filter((q) => q.tier === 3), hardCount, rng);
  return [...easy, ...med, ...hard];
}

function formatMoney(v: number): string {
  return `$${v.toLocaleString('en-US')}`;
}

export const MillionaireGame: React.FC<GameRuntimeProps> = ({
  resetSignal,
  level = 1,
  difficulty,
  onScoreChange,
  onFinish,
}) => {
  const ladder = useMemo(() => buildLadder(level, difficulty), [level, difficulty, resetSignal]);

  const [step, setStep] = useState(0); // 0..14
  const [selected, setSelected] = useState<number | null>(null);
  const [phase, setPhase] = useState<'idle' | 'locking' | 'correct' | 'wrong'>('idle');
  const [removedOpts, setRemovedOpts] = useState<number[]>([]);
  const [used5050, setUsed5050] = useState(false);
  const [usedAudience, setUsedAudience] = useState(false);
  const [usedPhone, setUsedPhone] = useState(false);
  const [audienceData, setAudienceData] = useState<number[] | null>(null);
  const [phoneMsg, setPhoneMsg] = useState<string | null>(null);
  const [showLadder, setShowLadder] = useState(false);

  const timerRef = useRef<number | null>(null);
  const onScoreRef = useRef(onScoreChange);
  const onFinishRef = useRef(onFinish);
  onScoreRef.current = onScoreChange;
  onFinishRef.current = onFinish;

  const clearT = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    clearT();
    setStep(0);
    setSelected(null);
    setPhase('idle');
    setRemovedOpts([]);
    setUsed5050(false);
    setUsedAudience(false);
    setUsedPhone(false);
    setAudienceData(null);
    setPhoneMsg(null);
    setShowLadder(false);
    onScoreRef.current(0);
    return clearT;
  }, [resetSignal, level]);

  const currentQ = ladder[step];
  const currentMoney = step > 0 ? MONEY_LADDER[step - 1] : 0;
  const guaranteedMoney = step > 9 ? MONEY_LADDER[9] : step > 4 ? MONEY_LADDER[4] : 0;

  // Dramatic TV-show answer selection & reveal
  const handleSelect = (idx: number) => {
    if (phase !== 'idle' || removedOpts.includes(idx)) return;
    soundEngine.unlock();
    soundEngine.tick(true);
    setSelected(idx);
    setPhase('locking');
    setAudienceData(null);
    setPhoneMsg(null);

    const isRight = idx === currentQ.answer;
    timerRef.current = window.setTimeout(() => {
      if (isRight) {
        const wonVal = MONEY_LADDER[step];
        onScoreRef.current(wonVal);
        setPhase('correct');
        soundEngine.levelUp();
        timerRef.current = window.setTimeout(() => {
          if (step === 14) {
            onFinishRef.current({
              won: true,
              score: 1000000,
              subtitle: '👑 مبروك! ربحت المليون دولار وتُوّجت بطل من سيربح المليون!',
            });
          } else {
            setStep((s) => s + 1);
            setSelected(null);
            setRemovedOpts([]);
            setPhase('idle');
          }
        }, 950);
      } else {
        setPhase('wrong');
        soundEngine.gameOver();
        timerRef.current = window.setTimeout(() => {
          onFinishRef.current({
            won: false,
            score: guaranteedMoney,
            subtitle:
              guaranteedMoney > 0
                ? `إجابة خاطئة! خرجت برصيد الأمان: ${formatMoney(guaranteedMoney)}`
                : `إجابة خاطئة! الجواب الصحيح: ${ARABIC_LETTERS[currentQ.answer]}) ${currentQ.options[currentQ.answer]}`,
          });
        }, 1450);
      }
    }, 820);
  };

  // Lifeline 1: 50:50
  const use5050 = () => {
    if (used5050 || phase !== 'idle') return;
    soundEngine.unlock();
    soundEngine.gate(true);
    const wrongs = [0, 1, 2, 3].filter((i) => i !== currentQ.answer);
    const toRemove = pickShuffled(wrongs, 2, Math.random);
    setRemovedOpts(toRemove);
    setUsed5050(true);
  };

  // Lifeline 2: Ask the Audience
  const useAudience = () => {
    if (usedAudience || phase !== 'idle') return;
    soundEngine.unlock();
    soundEngine.clink(0.9);
    const diffPenalty = difficulty === 'pro' ? 16 : difficulty === 'hard' ? 10 : 3;
    const baseRight = currentQ.tier === 1 ? 68 : currentQ.tier === 2 ? 52 : 40;
    const rightPct = Math.max(30, Math.min(82, baseRight - diffPenalty + Math.floor(Math.random() * 14 - 5)));
    let rem = 100 - rightPct;
    const pcts = [0, 0, 0, 0];
    pcts[currentQ.answer] = rightPct;
    const activeWrongs = [0, 1, 2, 3].filter((i) => i !== currentQ.answer && !removedOpts.includes(i));
    activeWrongs.forEach((wIdx, pos) => {
      if (pos === activeWrongs.length - 1) {
        pcts[wIdx] = rem;
      } else {
        const take = Math.floor(Math.random() * (rem * 0.72));
        pcts[wIdx] = take;
        rem -= take;
      }
    });
    setAudienceData(pcts);
    setUsedAudience(true);
  };

  // Lifeline 3: Phone a Friend
  const usePhone = () => {
    if (usedPhone || phase !== 'idle') return;
    soundEngine.unlock();
    soundEngine.woodTap(1.1);
    const conf = currentQ.tier === 1 ? 'متأكد 88%' : currentQ.tier === 2 ? 'واثق بنسبة 72%' : 'أعتقد بنسبة 55%';
    setPhoneMsg(`📞 صديقك يقول (${conf}): ${currentQ.hint} — أميل بشدة للإجابة "${ARABIC_LETTERS[currentQ.answer]}"!`);
    setUsedPhone(true);
  };

  const handleWithdraw = () => {
    if (phase !== 'idle' || step === 0) return;
    soundEngine.levelUp();
    onFinishRef.current({
      won: step >= 5,
      score: currentMoney,
      subtitle: `انسحبت بذكاء! رصيدك المكتسب: ${formatMoney(currentMoney)}`,
    });
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[radial-gradient(circle_at_50%_20%,#1E3A8A_0%,#0B1739_46%,#04081A_100%)] text-[#F8FAFC]">
      {/* TV Studio rotating spotlight glow beams */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          background:
            'conic-gradient(from 210deg at 50% 8%, transparent 0deg, rgba(250,204,21,0.22) 18deg, transparent 36deg, transparent 140deg, rgba(56,189,248,0.2) 162deg, transparent 184deg)',
        }}
      />

      {/* Top TV Header: Prize, Safe Milestone, Ladder Toggle & Lifelines */}
      <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#F4C44E]/30 bg-[#060D26]/85 px-3 py-2 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#FACC15] bg-gradient-to-br from-[#1D4ED8] to-[#0B1739] text-sm font-black text-[#FDE047] shadow-lg">
            {step + 1}
          </div>
          <div>
            <div className="text-[11px] font-bold text-[#93C5FD]">
              السؤال {step + 1} / 15 · {currentQ.cat}
            </div>
            <div className="text-sm font-black text-[#FDE047] tabular-nums">
              {formatMoney(MONEY_LADDER[step])}
            </div>
          </div>
        </div>

        {/* 3 Iconic Lifelines */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={used5050 || phase !== 'idle'}
            onClick={use5050}
            title="حذف إجابتين"
            className={`flex h-9 items-center justify-center rounded-full border px-3 text-xs font-black transition ${
              used5050
                ? 'border-white/15 bg-black/40 text-white/30 line-through'
                : 'border-[#FACC15] bg-gradient-to-b from-[#1E40AF] to-[#0F172A] text-[#FEF08A] hover:brightness-125 active:scale-95'
            }`}
          >
            50:50
          </button>
          <button
            type="button"
            disabled={usedAudience || phase !== 'idle'}
            onClick={useAudience}
            title="رأي الجمهور"
            aria-label="رأي الجمهور"
            className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
              usedAudience
                ? 'border-white/15 bg-black/40 text-white/30'
                : 'border-[#FACC15] bg-gradient-to-b from-[#1E40AF] to-[#0F172A] text-[#FEF08A] hover:brightness-125 active:scale-95'
            }`}
          >
            <Users className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={usedPhone || phase !== 'idle'}
            onClick={usePhone}
            title="اتصال بصديق"
            aria-label="اتصال بصديق"
            className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
              usedPhone
                ? 'border-white/15 bg-black/40 text-white/30'
                : 'border-[#FACC15] bg-gradient-to-b from-[#1E40AF] to-[#0F172A] text-[#FEF08A] hover:brightness-125 active:scale-95'
            }`}
          >
            <PhoneCall className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowLadder((v) => !v)}
            className="flex h-9 items-center gap-1 rounded-full border border-[#38BDF8]/60 bg-[#0F244D] px-2.5 text-[11px] font-extrabold text-[#BAE6FD] hover:brightness-125"
          >
            <Award className="h-3.5 w-3.5 text-[#FDE047]" />
            <span className="hidden sm:inline">السلم</span>
          </button>
        </div>
      </div>

      {/* Main Studio Area */}
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center gap-4 overflow-y-auto p-3 sm:p-5">
        {/* Center Question + Diamond Answers */}
        <div className="flex w-full max-w-2xl flex-col items-center gap-3">
          {/* Famous Golden Emblem */}
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-full border border-[#FACC15]/50 bg-[#0B1739]/85 px-4 py-1 text-xs font-extrabold text-[#FEF08A] shadow-[0_0_24px_rgba(250,204,21,0.22)]">
            <Sparkles className="h-3.5 w-3.5 text-[#FACC15]" />
            <span>من سيربح المليون</span>
            <span className="text-white/40">·</span>
            <span className="text-[#BAE6FD] tabular-nums">
              بنك الأسئلة: {MILLIONAIRE_BANK_COUNT.toLocaleString('en-US')} سؤال
            </span>
            <span className="text-white/40">·</span>
            <span className="inline-flex items-center gap-1 text-[#34D399] tabular-nums">
              <ShieldCheck className="h-3.5 w-3.5" />
              الأمان: {formatMoney(guaranteedMoney)}
            </span>
          </div>

          {/* Optional Audience Bar Chart */}
          {audienceData && (
            <div className="grid w-full grid-cols-4 gap-2 rounded-2xl border border-[#FACC15]/40 bg-[#06102A]/95 p-3 shadow-xl">
              {audienceData.map((pct, i) => (
                <div key={i} className="flex flex-col items-center gap-1">
                  <span className="text-xs font-black text-[#FDE047] tabular-nums">{pct}%</span>
                  <div className="flex h-16 w-8 items-end overflow-hidden rounded-t-md bg-white/10">
                    <div
                      className="w-full rounded-t-md bg-gradient-to-t from-[#0284C7] via-[#38BDF8] to-[#FDE047] transition-all duration-500"
                      style={{ height: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                  <span className="text-xs font-extrabold text-white">{ARABIC_LETTERS[i]}</span>
                </div>
              ))}
            </div>
          )}

          {/* Optional Phone a Friend Quote */}
          {phoneMsg && (
            <div className="w-full rounded-2xl border border-[#38BDF8]/50 bg-[#0A1D42]/95 px-4 py-2.5 text-center text-xs font-bold leading-relaxed text-[#E0F2FE] shadow-xl sm:text-sm">
              {phoneMsg}
            </div>
          )}

          {/* Iconic TV Question Box */}
          <div className="relative w-full rounded-2xl border-2 border-[#FACC15] bg-gradient-to-b from-[#0F245E] via-[#0A163D] to-[#060E2A] px-5 py-5 text-center shadow-[0_0_32px_rgba(56,189,248,0.22),inset_0_1px_0_rgba(255,255,255,0.2)] sm:py-6">
            <h2 className="text-lg font-extrabold leading-relaxed text-white sm:text-2xl">
              {currentQ.q}
            </h2>
          </div>

          {/* 4 Iconic Curved Answer Buttons (أ ب ج د) */}
          <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
            {currentQ.options.map((opt, idx) => {
              const hidden = removedOpts.includes(idx);
              const isSelected = selected === idx;
              const isAnswer = idx === currentQ.answer;
              const showCorrect =
                (phase === 'correct' && isAnswer) || (phase === 'wrong' && isAnswer);
              const showWrong = phase === 'wrong' && isSelected && !isAnswer;
              const showLock = phase === 'locking' && isSelected;

              let styleClass =
                'border-[#93C5FD]/65 bg-gradient-to-b from-[#132C6E] to-[#081336] text-white hover:border-[#FACC15] hover:brightness-115';
              if (showCorrect) {
                styleClass =
                  'border-[#6EE7B7] bg-gradient-to-b from-[#10B981] to-[#047857] text-white shadow-[0_0_24px_rgba(16,185,129,0.65)] scale-[1.02]';
              } else if (showWrong) {
                styleClass =
                  'border-[#FCA5A5] bg-gradient-to-b from-[#EF4444] to-[#991B1B] text-white shadow-[0_0_24px_rgba(239,68,68,0.6)]';
              } else if (showLock) {
                styleClass =
                  'border-[#FEF08A] bg-gradient-to-b from-[#F59E0B] to-[#B45309] text-[#08111E] shadow-[0_0_26px_rgba(250,204,21,0.7)] animate-pulse';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={hidden || phase !== 'idle'}
                  onClick={() => handleSelect(idx)}
                  className={`flex min-h-[54px] items-center gap-3 rounded-2xl border-2 px-4 py-2.5 text-right transition-all active:scale-[0.98] ${
                    hidden ? 'pointer-events-none opacity-0' : styleClass
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-black ${
                      showLock
                        ? 'border-[#08111E] bg-white/80 text-[#08111E]'
                        : 'border-[#FACC15]/80 bg-[#060F29] text-[#FDE047]'
                    }`}
                  >
                    {ARABIC_LETTERS[idx]}
                  </span>
                  <span className="flex-1 text-sm font-extrabold sm:text-base">{opt}</span>
                  {showCorrect && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#ECFDF5]" />}
                  {showWrong && <XCircle className="h-5 w-5 shrink-0 text-[#FEF2F2]" />}
                </button>
              );
            })}
          </div>

          {/* Walk Away Button */}
          {step > 0 && phase === 'idle' && (
            <button
              type="button"
              onClick={handleWithdraw}
              className="mt-1 rounded-xl border border-[#F4C44E]/45 bg-[#0A1636]/90 px-5 py-2 text-xs font-extrabold text-[#FEF08A] transition hover:border-[#FACC15] hover:bg-[#132961]"
            >
              انسحاب والاحتفاظ بـ {formatMoney(currentMoney)}
            </button>
          )}
        </div>

        {/* Classic 15-Step Money Ladder (Always visible on wide desktop, toggleable overlay on mobile) */}
        <aside
          className={`${
            showLadder ? 'fixed inset-x-4 top-20 z-30 mx-auto max-w-xs' : 'hidden lg:flex'
          } w-52 shrink-0 flex-col rounded-2xl border-2 border-[#FACC15]/55 bg-[#060E2A]/95 p-2.5 shadow-2xl`}
        >
          <div className="mb-1.5 flex items-center justify-between px-1 text-[11px] font-black text-[#FDE047]">
            <span>سلم الجوائز</span>
            {showLadder && (
              <button type="button" onClick={() => setShowLadder(false)} className="text-white/70">
                إغلاق
              </button>
            )}
          </div>
          <div className="flex flex-col-reverse gap-0.5">
            {MONEY_LADDER.map((amt, i) => {
              const isCurrent = i === step;
              const isPassed = i < step;
              const isSafe = SAFE_MILESTONES.has(i) || i === 14;
              return (
                <div
                  key={amt}
                  className={`flex items-center justify-between rounded-lg px-2 py-0.5 text-[11px] font-extrabold tabular-nums transition ${
                    isCurrent
                      ? 'bg-[#F59E0B] text-[#060E2A] shadow-md'
                      : isPassed
                      ? 'bg-[#10B981]/20 text-[#6EE7B7]'
                      : isSafe
                      ? 'text-[#FEF08A]'
                      : 'text-white/60'
                  }`}
                >
                  <span>{i + 1}</span>
                  <span>{formatMoney(amt)}{i === 14 ? ' 👑' : isSafe ? ' ★' : ''}</span>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../game/sound';
import { GameRuntimeProps } from '../../hub/types';

// ================= 1. TIC-TAC-TOE (WITH AI / PVP TOGGLE) =================
function checkWin(board: (string | null)[], rows: number, cols: number, need: number): string | null {
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = board[r * cols + c];
      if (!p) continue;
      for (const [dr, dc] of dirs) {
        let count = 1;
        for (let k = 1; k < need; k++) {
          const nr = r + dr * k; const nc = c + dc * k;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || board[nr * cols + nc] !== p) break;
          count++;
        }
        if (count >= need) return p;
      }
    }
  }
  return null;
}

function minimax3(board: (string | null)[], isMax: boolean): number {
  const w = checkWin(board, 3, 3, 3);
  if (w === 'O') return 10;
  if (w === 'X') return -10;
  if (board.every(Boolean)) return 0;
  let best = isMax ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (board[i]) continue;
    board[i] = isMax ? 'O' : 'X';
    const val = minimax3(board, !isMax);
    board[i] = null;
    best = isMax ? Math.max(best, val) : Math.min(best, val);
  }
  return best;
}

const TicTacToeGame: React.FC<GameRuntimeProps> = ({ resetSignal, onScoreChange, onFinish }) => {
  const [pvp, setPvp] = useState(false);
  const [board, setBoard] = useState<(string | null)[]>(() => new Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [ended, setEnded] = useState(false);
  const [wins, setWins] = useState(0);
  const timerRef = useRef<number | null>(null);

  const resetBoard = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setBoard(new Array(9).fill(null)); setTurn('X'); setEnded(false);
  };
  useEffect(() => { resetBoard(); }, [resetSignal]);
  useEffect(() => () => { if (timerRef.current) window.clearTimeout(timerRef.current); }, []);

  const finishIfDone = (next: (string | null)[], nextWins: number) => {
    const w = checkWin(next, 3, 3, 3);
    if (w) {
      setEnded(true);
      if (w === 'X' || pvp) {
        const nw = nextWins + 1; setWins(nw); onScoreChange(nw); soundEngine.levelUp();
        onFinish({ won: true, score: nw, subtitle: pvp ? `فاز اللاعب ${w}` : 'أحسنت! فزت بالمباراة' });
      } else {
        soundEngine.gameOver(); onFinish({ won: false, score: nextWins, subtitle: 'فاز الجهاز هذه الجولة' });
      }
      return true;
    }
    if (next.every(Boolean)) { setEnded(true); soundEngine.tick(false); onFinish({ won: false, score: nextWins, subtitle: 'تعادل!' }); return true; }
    return false;
  };

  useEffect(() => {
    if (pvp || ended || turn !== 'O') return;
    timerRef.current = window.setTimeout(() => {
      const copy = [...board];
      const empties = copy.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
      if (empties.length === 0) return;
      let pick = empties[0]; let best = -Infinity;
      for (const idx of empties) {
        copy[idx] = 'O';
        const score = minimax3(copy, false);
        copy[idx] = null;
        if (score > best) { best = score; pick = idx; }
      }
      const next = [...board]; next[pick] = 'O'; setBoard(next); soundEngine.tile(2);
      if (!finishIfDone(next, wins)) setTurn('X');
    }, 380);
  }, [turn, pvp, ended, board, wins]);

  const tap = (i: number) => {
    if (ended || board[i] || (!pvp && turn !== 'X')) return;
    soundEngine.unlock();
    const next = [...board]; next[i] = turn; setBoard(next); soundEngine.tile(turn === 'X' ? 5 : 2);
    if (!finishIfDone(next, wins)) setTurn(turn === 'X' ? 'O' : 'X');
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3">
      <div className="mb-4 flex items-center gap-1 rounded-xl border border-[#E5C17B]/20 bg-[#0B161E] p-1">
        <button type="button" onClick={() => { setPvp(false); resetBoard(); }} className={`rounded-lg px-4 py-1.5 text-xs font-bold ${!pvp ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>ضد الجهاز</button>
        <button type="button" onClick={() => { setPvp(true); resetBoard(); }} className={`rounded-lg px-4 py-1.5 text-xs font-bold ${pvp ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>ضد صديق</button>
      </div>
      <div className="mb-3 text-sm font-semibold text-[#F4EFE6]/80">
        {ended ? 'انتهت الجولة' : pvp ? `دور اللاعب ${turn === 'X' ? '×' : '○'}` : turn === 'X' ? 'دورك (×)' : 'دور الجهاز (○)'}
      </div>
      <div className="grid aspect-square w-full max-w-[min(90vw,360px)] grid-cols-3 gap-2.5 rounded-2xl border border-[#E5C17B]/20 bg-[#0B161E] p-3" dir="ltr">
        {board.map((v, i) => (
          <button key={i} type="button" onClick={() => tap(i)} className={`flex aspect-square items-center justify-center rounded-xl border border-[#E5C17B]/15 bg-[#152631] text-5xl font-extrabold hover:bg-[#1E3646] ${v === 'X' ? 'text-[#E5C17B]' : 'text-[#38BDF8]'}`}>
            {v === 'X' ? '×' : v === 'O' ? '○' : ''}
          </button>
        ))}
      </div>
    </div>
  );
};

// ================= 2. CONNECT 4 (WITH AI / PVP TOGGLE) =================
const ConnectGame: React.FC<GameRuntimeProps> = ({ resetSignal, onScoreChange, onFinish }) => {
  const cols = 7; const rows = 6;
  const [pvp, setPvp] = useState(false);
  const [board, setBoard] = useState<(string | null)[]>(() => new Array(cols * rows).fill(null));
  const [turn, setTurn] = useState<'Y' | 'R'>('Y');
  const [ended, setEnded] = useState(false);
  const [wins, setWins] = useState(0);
  const timerRef = useRef<number | null>(null);

  const resetBoard = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setBoard(new Array(cols * rows).fill(null)); setTurn('Y'); setEnded(false);
  };
  useEffect(() => { resetBoard(); }, [resetSignal]);
  useEffect(() => () => { if (timerRef.current) window.clearTimeout(timerRef.current); }, []);

  const dropRow = (b: (string | null)[], col: number) => {
    for (let r = rows - 1; r >= 0; r--) if (!b[r * cols + col]) return r;
    return -1;
  };
  const checkC4 = (b: (string | null)[]) => checkWin(b, rows, cols, 4);

  const applyMove = (col: number, player: 'Y' | 'R') => {
    const r = dropRow(board, col);
    if (r < 0) return;
    const next = [...board]; next[r * cols + col] = player; setBoard(next); soundEngine.clink(0.65);
    const w = checkC4(next);
    if (w) {
      setEnded(true);
      if (w === 'Y' || pvp) { const nw = wins + 1; setWins(nw); onScoreChange(nw); soundEngine.levelUp(); onFinish({ won: true, score: nw, subtitle: pvp ? `فاز ${w === 'Y' ? 'الذهبي' : 'الأحمر'}` : 'صنعت الصف الفائز!' }); }
      else { soundEngine.gameOver(); onFinish({ won: false, score: wins, subtitle: 'فاز الجهاز هذه الجولة' }); }
      return;
    }
    if (next.every(Boolean)) { setEnded(true); onFinish({ won: false, score: wins, subtitle: 'تعادل!' }); return; }
    setTurn(player === 'Y' ? 'R' : 'Y');
  };

  useEffect(() => {
    if (pvp || ended || turn !== 'R') return;
    timerRef.current = window.setTimeout(() => {
      const validCols = Array.from({ length: cols }, (_, c) => c).filter((c) => dropRow(board, c) >= 0);
      if (validCols.length === 0) return;
      let chosen = validCols[Math.floor(Math.random() * validCols.length)];
      for (const c of validCols) { const r = dropRow(board, c); const t = [...board]; t[r * cols + c] = 'R'; if (checkC4(t) === 'R') { chosen = c; break; } }
      for (const c of validCols) { const r = dropRow(board, c); const t = [...board]; t[r * cols + c] = 'Y'; if (checkC4(t) === 'Y') { chosen = c; break; } }
      applyMove(chosen, 'R');
    }, 420);
  }, [turn, pvp, ended, board]);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-3 py-3">
      <div className="mb-3 flex items-center gap-1 rounded-xl border border-[#E5C17B]/20 bg-[#0B161E] p-1">
        <button type="button" onClick={() => { setPvp(false); resetBoard(); }} className={`rounded-lg px-4 py-1.5 text-xs font-bold ${!pvp ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>ضد الجهاز</button>
        <button type="button" onClick={() => { setPvp(true); resetBoard(); }} className={`rounded-lg px-4 py-1.5 text-xs font-bold ${pvp ? 'bg-[#E5C17B] text-[#0B161E]' : 'text-[#F4EFE6]/70'}`}>ضد صديق</button>
      </div>
      <div className="mb-3 text-sm font-semibold text-[#F4EFE6]/80">
        {pvp ? `دور ${turn === 'Y' ? 'الذهبي' : 'الأحمر'}` : turn === 'Y' ? 'دورك (الذهبي)' : 'دور الجهاز...'}
      </div>
      <div className="grid w-full max-w-[min(94vw,480px)] grid-cols-7 gap-1.5 rounded-2xl border border-[#E5C17B]/25 bg-[#0F2433] p-2.5 shadow-2xl" dir="ltr">
        {Array.from({ length: cols * rows }, (_, idx) => {
          const v = board[idx];
          return (
            <button key={idx} type="button" onClick={() => { if (ended || (!pvp && turn !== 'Y')) return; soundEngine.unlock(); applyMove(idx % cols, turn); }} className="flex aspect-square items-center justify-center rounded-full bg-[#081117] p-1">
              <span className={`h-full w-full rounded-full ${v === 'Y' ? 'bg-[#E5C17B]' : v === 'R' ? 'bg-[#E05A47]' : 'bg-transparent hover:bg-white/5'}`} />
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ================= 3. QUICK CLASSICS (RPS / GUESS / DICE / CODE) =================
const QuickClassicGame: React.FC<GameRuntimeProps> = ({ game, resetSignal, onScoreChange, onFinish }) => {
  const mode = game.engine;

  const [rpsMe, setRpsMe] = useState(0);
  const [rpsBot, setRpsBot] = useState(0);
  const [rpsMsg, setRpsMsg] = useState('أول من يصل إلى 5 يفوز');

  const [secret, setSecret] = useState(() => Math.floor(Math.random() * 100) + 1);
  const [low, setLow] = useState(1);
  const [high, setHigh] = useState(100);
  const [guessInput, setGuessInput] = useState('');
  const [guessTries, setGuessTries] = useState(0);
  const [guessMsg, setGuessMsg] = useState('خمّن الرقم بين 1 و 100');

  const [diceMe, setDiceMe] = useState(0);
  const [diceBot, setDiceBot] = useState(0);
  const [dicePool, setDicePool] = useState(0);
  const [diceFace, setDiceFace] = useState(6);
  const [diceMsg, setDiceMsg] = useState('ارمِ النرد أو ثبّت نقاطك للوصول إلى 100');

  const makeCode = () => ['0','1','2','3','4','5','6','7','8','9'].sort(() => Math.random() - 0.5).slice(0, 4).join('');
  const [codeSecret, setCodeSecret] = useState(makeCode);
  const [codeInput, setCodeInput] = useState('');
  const [codeHistory, setCodeHistory] = useState<Array<{ g: string; bulls: number; cows: number }>>([]);

  useEffect(() => {
    setRpsMe(0); setRpsBot(0); setRpsMsg('أول من يصل إلى 5 يفوز');
    setSecret(Math.floor(Math.random() * 100) + 1); setLow(1); setHigh(100); setGuessInput(''); setGuessTries(0); setGuessMsg('خمّن الرقم بين 1 و 100');
    setDiceMe(0); setDiceBot(0); setDicePool(0); setDiceFace(6); setDiceMsg('ارمِ النرد أو ثبّت نقاطك للوصول إلى 100');
    setCodeSecret(makeCode()); setCodeInput(''); setCodeHistory([]);
    onScoreChange(0);
  }, [resetSignal, onScoreChange]);

  if (mode === 'rps') {
    const opts = [{ id: 0, label: 'حجر', icon: '✊' }, { id: 1, label: 'ورقة', icon: '✋' }, { id: 2, label: 'مقص', icon: '✌' }];
    const play = (me: number) => {
      soundEngine.unlock();
      const bot = Math.floor(Math.random() * 3);
      if (me === bot) { setRpsMsg(`تعادل! الجهاز اختار ${opts[bot].label}`); soundEngine.tick(false); return; }
      const win = (me === 0 && bot === 2) || (me === 1 && bot === 0) || (me === 2 && bot === 1);
      if (win) {
        const nm = rpsMe + 1; setRpsMe(nm); onScoreChange(nm); setRpsMsg(`فزت! الجهاز اختار ${opts[bot].label}`); soundEngine.catchBall(3, nm);
        if (nm >= 5) { soundEngine.levelUp(); onFinish({ won: true, score: nm, subtitle: `فزت ${nm} - ${rpsBot}` }); }
      } else {
        const nb = rpsBot + 1; setRpsBot(nb); setRpsMsg(`خسرت! الجهاز اختار ${opts[bot].label}`); soundEngine.tick(false);
        if (nb >= 5) { soundEngine.gameOver(); onFinish({ won: false, score: rpsMe, subtitle: `خسرت ${rpsMe} - ${nb}` }); }
      }
    };
    return (
      <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3 text-center">
        <div className="text-4xl font-extrabold tabular-nums"><span className="text-[#34D399]">{rpsMe}</span><span className="mx-3 text-[#F4EFE6]/30">-</span><span className="text-[#E05A47]">{rpsBot}</span></div>
        <p className="mt-3 text-sm text-[#F4EFE6]/75">{rpsMsg}</p>
        <div className="mt-8 grid w-full max-w-[380px] grid-cols-3 gap-3">
          {opts.map((o) => <button key={o.id} type="button" onClick={() => play(o.id)} className="flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border border-[#E5C17B]/25 bg-[#152631] hover:bg-[#1E3646] active:scale-95"><span className="text-4xl">{o.icon}</span><span className="text-xs font-bold">{o.label}</span></button>)}
        </div>
      </div>
    );
  }

  if (mode === 'guess') {
    const submit = (e: React.FormEvent) => {
      e.preventDefault();
      const val = parseInt(guessInput, 10);
      if (Number.isNaN(val) || val < 1 || val > 100) return;
      soundEngine.unlock();
      const nt = guessTries + 1; setGuessTries(nt); setGuessInput('');
      if (val === secret) { onScoreChange(nt); soundEngine.levelUp(); onFinish({ won: true, score: nt, subtitle: `وجدت الرقم ${secret} في ${nt} محاولات` }); }
      else {
        soundEngine.tile(val % 10);
        if (val < secret) { setLow(Math.max(low, val + 1)); setGuessMsg(`أكبر من ${val} ↑`); }
        else { setHigh(Math.min(high, val - 1)); setGuessMsg(`أصغر من ${val} ↓`); }
      }
    };
    return (
      <form onSubmit={submit} className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3 text-center">
        <div className="text-xs text-[#E5C17B] tabular-nums">المحاولات: {guessTries} · النطاق المتبقي: {low}–{high}</div>
        <div className="relative mt-4 h-3 w-full max-w-[320px] overflow-hidden rounded-full bg-[#0B161E]" dir="ltr">
          <div className="absolute top-0 bottom-0 rounded-full bg-[#38BDF8] transition-all" style={{ left: `${low - 1}%`, width: `${Math.max(2, high - low + 1)}%` }} />
        </div>
        <h3 className="mt-5 text-2xl font-extrabold text-[#F4EFE6]">{guessMsg}</h3>
        <input type="number" min={1} max={100} value={guessInput} onChange={(e) => setGuessInput(e.target.value)} placeholder={`${low}–${high}`} className="mt-5 h-16 w-40 rounded-2xl border border-[#E5C17B]/35 bg-[#0B161E] text-center text-3xl font-extrabold text-[#F4EFE6] tabular-nums outline-none focus:border-[#E5C17B]" />
        <button type="submit" className="mt-4 min-h-[48px] min-w-[160px] rounded-xl bg-[#E5C17B] font-extrabold text-[#0B161E]">تحقق</button>
      </form>
    );
  }

  if (mode === 'dice') {
    const botTurn = (meScore: number) => {
      let pool = 0; let b = diceBot;
      for (let i = 0; i < 3; i++) { const r = Math.floor(Math.random() * 6) + 1; if (r === 1) { pool = 0; break; } pool += r; if (b + pool >= 100 || pool >= 16) break; }
      b += pool; setDiceBot(b);
      setDiceMsg(pool === 0 ? 'رمى الجهاز 1 وخسر جولته · دورك!' : `ثبّت الجهاز +${pool} · دورك!`);
      if (b >= 100) { soundEngine.gameOver(); onFinish({ won: false, score: meScore, subtitle: `سبقك الجهاز إلى 100 (${meScore} - ${b})` }); }
    };
    const roll = () => {
      soundEngine.unlock();
      const r = Math.floor(Math.random() * 6) + 1; setDiceFace(r);
      if (r === 1) { setDicePool(0); soundEngine.tick(false); botTurn(diceMe); }
      else { setDicePool((p) => p + r); soundEngine.catchBall(2, r); setDiceMsg(`حصلت على ${r} · إجمالي الجولة +${dicePool + r}`); }
    };
    const hold = () => {
      if (dicePool === 0) return;
      soundEngine.unlock();
      const nm = diceMe + dicePool; setDiceMe(nm); setDicePool(0); onScoreChange(nm); soundEngine.tile(6);
      if (nm >= 100) { soundEngine.levelUp(); onFinish({ won: true, score: nm, subtitle: 'وصلت إلى 100 أولاً!' }); }
      else botTurn(nm);
    };
    return (
      <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3 text-center">
        <div className="flex gap-8 text-lg font-bold tabular-nums"><span className="text-[#34D399]">أنت: {diceMe}</span><span className="text-[#E05A47]">الجهاز: {diceBot}</span></div>
        <div className="my-6 flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-[#E5C17B] bg-[#152631] text-5xl font-extrabold text-[#F4EFE6]">{diceFace}</div>
        <div className="text-xs text-[#F4EFE6]/75">{diceMsg}</div>
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={roll} className="min-h-[50px] min-w-[130px] rounded-xl bg-[#E5C17B] font-extrabold text-[#0B161E]">رمي النرد</button>
          <button type="button" onClick={hold} disabled={dicePool === 0} className="min-h-[50px] min-w-[130px] rounded-xl border border-[#10B981]/50 bg-[#10B981]/20 font-bold text-[#6EE7B7] disabled:opacity-40">تثبيت (+{dicePool})</button>
        </div>
      </div>
    );
  }

  const submitCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (codeInput.length !== 4 || new Set(codeInput).size !== 4) return;
    soundEngine.unlock();
    let bulls = 0; let cows = 0;
    for (let i = 0; i < 4; i++) {
      if (codeInput[i] === codeSecret[i]) bulls++;
      else if (codeSecret.includes(codeInput[i])) cows++;
    }
    const nextHist = [{ g: codeInput, bulls, cows }, ...codeHistory];
    setCodeHistory(nextHist); setCodeInput('');
    if (bulls === 4) { onScoreChange(nextHist.length); soundEngine.levelUp(); onFinish({ won: true, score: nextHist.length, subtitle: `كسرت الشفرة ${codeSecret} في ${nextHist.length} محاولات` }); }
    else soundEngine.tile(bulls + cows + 1);
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-y-auto px-4 py-3">
      <div className="w-full max-w-[360px] text-center">
        <div className="text-xs text-[#F4EFE6]/70">أدخل 4 أرقام مختلفة · ذهبي = موقع صحيح</div>
        <form onSubmit={submitCode} className="mt-4 flex justify-center gap-2">
          <input type="text" maxLength={4} value={codeInput} onChange={(e) => setCodeInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))} placeholder="1234" className="h-12 w-32 rounded-xl border border-[#E5C17B]/35 bg-[#0B161E] text-center text-xl font-extrabold tracking-widest text-[#F4EFE6] tabular-nums outline-none" dir="ltr" />
          <button type="submit" className="min-h-[48px] rounded-xl bg-[#E5C17B] px-5 text-sm font-extrabold text-[#0B161E]">جرّب</button>
        </form>
        <div className="mt-4 max-h-[260px] space-y-2 overflow-y-auto">
          {codeHistory.map((h, i) => (
            <div key={i} className="flex items-center justify-between rounded-xl border border-[#E5C17B]/10 bg-[#152631] px-4 py-2 text-sm tabular-nums" dir="ltr">
              <span className="font-extrabold tracking-widest text-[#F4EFE6]">{h.g}</span>
              <span className="flex gap-3 text-xs font-bold"><span className="text-[#E5C17B]">ذهبي: {h.bulls}</span><span className="text-[#94A3B8]">فضي: {h.cows}</span></span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const ClassicGames: React.FC<GameRuntimeProps> = (props) => {
  switch (props.game.engine) {
    case 'tictactoe': return <TicTacToeGame {...props} />;
    case 'connect4': return <ConnectGame {...props} />;
    default: return <QuickClassicGame {...props} />;
  }
};

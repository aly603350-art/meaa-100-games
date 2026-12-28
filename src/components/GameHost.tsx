import React, { useCallback, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronLeft, ChevronUp, RotateCcw, Star, Volume2, VolumeX } from 'lucide-react';
import { ClassicGames } from '../games/board/ClassicGames';
import { ExtraBrainGames } from '../games/board/ExtraBrainGames';
import { NumberGames } from '../games/board/NumberGames';
import { PuzzleGames } from '../games/board/PuzzleGames';
import { ReflexGames } from '../games/board/ReflexGames';
import { ActionCanvasGames } from '../games/canvas/ActionCanvasGames';
import { BallsGameView } from '../games/canvas/BallsGameView';
import { ExcitingActionGames } from '../games/canvas/ExcitingActionGames';
import { ExcitingSkillGames } from '../games/canvas/ExcitingSkillGames';
import { SkillCanvasGames } from '../games/canvas/SkillCanvasGames';
import { ExtremeActionGames } from '../games/featured/ExtremeActionGames';
import { ActionFeaturedGames } from '../games/featured/ActionFeaturedGames';
import { PartyBoardGames } from '../games/featured/PartyBoardGames';
import { SportsCombatGames } from '../games/featured/SportsCombatGames';
import { UltraAdventureGames } from '../games/ultra/UltraAdventureGames';
import { UltraCombatGames } from '../games/ultra/UltraCombatGames';
import { UltraRacingGames } from '../games/ultra/UltraRacingGames';
import { UltraSportsPartyGames } from '../games/ultra/UltraSportsPartyGames';
import { MultiplayerArenaGames } from '../games/realistic/MultiplayerArenaGames';
import { SportsFieldGames } from '../games/realistic/SportsFieldGames';
import { SportsTableGames } from '../games/realistic/SportsTableGames';
import { DIFFICULTY_META } from '../hub/catalog';
import { Difficulty, GameDef } from '../hub/types';

interface GameHostProps {
  game: GameDef;
  bestScore: number;
  isFavorite: boolean;
  muted: boolean;
  difficulty: Difficulty;
  onChangeDifficulty: (d: Difficulty) => void;
  onToggleFavorite: () => void;
  onToggleMute: () => void;
  onBack: () => void;
  onNext: () => void;
  onRecordScore: (game: GameDef, score: number) => void;
}

interface FinishState {
  won: boolean;
  score: number;
  subtitle?: string;
}

export const GameHost: React.FC<GameHostProps> = ({
  game,
  bestScore,
  isFavorite,
  muted,
  difficulty,
  onChangeDifficulty,
  onToggleFavorite,
  onToggleMute,
  onBack,
  onNext,
  onRecordScore,
}) => {
  const [score, setScore] = useState(0);
  const [resetSignal, setResetSignal] = useState(0);
  const [finishState, setFinishState] = useState<FinishState | null>(null);
  const [showGoal, setShowGoal] = useState(true);

  const toggleGoal = (next: boolean) => {
    setShowGoal(next);
    window.requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  };

  const lastScoreAtRef = useRef(0);
  const handleScore = useCallback((s: number) => {
    const now = performance.now();
    if (s === 0 || now - lastScoreAtRef.current >= 85) {
      lastScoreAtRef.current = now;
      setScore((prev) => (prev === s ? prev : s));
    }
  }, []);

  const handleFinish = useCallback(
    (res: { won: boolean; score: number; subtitle?: string }) => {
      setScore(res.score);
      setFinishState({ won: res.won, score: res.score, subtitle: res.subtitle });
      onRecordScore(game, res.score);
    },
    [game, onRecordScore]
  );

  const restart = () => {
    setFinishState(null);
    setScore(0);
    setResetSignal((n) => n + 1);
  };

  const nextGame = () => {
    setFinishState(null);
    setScore(0);
    onNext();
  };

  const cycleDifficulty = () => {
    const order: Difficulty[] = ['normal', 'hard', 'pro'];
    const next = order[(order.indexOf(difficulty) + 1) % order.length];
    onChangeDifficulty(next);
    setFinishState(null);
    setScore(0);
    setResetSignal((n) => n + 1);
  };

  const renderEngine = () => {
    const props = { game, bestScore, resetSignal, difficulty, onScoreChange: handleScore, onFinish: handleFinish };

    switch (game.engine) {
      case 'motoHighway':
      case 'rallyDunes':
      case 'f1Apex':
      case 'policeChase':
      case 'monsterCrush':
      case 'snowSki':
        return <UltraRacingGames {...props} />;
      case 'sniperElite':
      case 'mechArena':
      case 'ninjaBlade':
      case 'pirateCannons':
      case 'wildWestDuel':
      case 'gladiatorArena':
      case 'tankBattalion':
        return <UltraCombatGames {...props} />;
      case 'alienInvasion':
      case 'spaceAsteroid':
      case 'sharkHunt':
      case 'dragonFlight':
      case 'parkourRun':
      case 'parachuteDrop':
        return <UltraAdventureGames {...props} />;
      case 'volleyballMatch':
      case 'tennisMaster':
      case 'hockeyShootout':
      case 'karateTournament':
      case 'skyDunk':
      case 'brawlArena':
        return <UltraSportsPartyGames {...props} />;
      case 'driftRacer':
      case 'helicopterStrike':
      case 'jetFighter':
      case 'zombieSiege':
      case 'speedBoat':
      case 'boxingChampion':
        return <ExtremeActionGames {...props} />;
      case 'railDash':
      case 'blockWorld':
      case 'frontlineWar':
        return <ActionFeaturedGames {...props} />;
      case 'ringWrestling':
      case 'soccerMatch':
        return <SportsCombatGames {...props} />;
      case 'snakesLadders':
      case 'familyLudo':
      case 'wouldYouRather':
        return <PartyBoardGames {...props} />;
      case 'billiards':
      case 'bowling':
      case 'miniGolf':
      case 'darts':
        return <SportsTableGames {...props} />;
      case 'penalty':
      case 'archery':
      case 'basketball':
        return <SportsFieldGames {...props} />;
      case 'tankDuel':
      case 'sumoArena':
      case 'partyReflex':
        return <MultiplayerArenaGames {...props} />;
      case 'balls':
        return <BallsGameView {...props} />;
      case 'slicer':
      case 'pinball':
      case 'plinko':
      case 'gravityFlip':
      case 'orbitDash':
      case 'towerDefend':
        return <ExcitingActionGames {...props} />;
      case 'stacker':
      case 'airHockey':
      case 'doodleJump':
      case 'lander':
        return <ExcitingSkillGames {...props} />;
      case 'breakout':
      case 'snake':
      case 'catcher':
        return <ActionCanvasGames {...props} />;
      case 'flappy':
      case 'pong':
      case 'laneRace':
      case 'runner':
      case 'invaders':
      case 'ringLock':
        return <SkillCanvasGames {...props} />;
      case 'miniSudoku':
      case 'sumTarget':
        return <ExtraBrainGames {...props} />;
      case 'grid100':
      case 'knightTour':
      case 'race100':
      case 'merge2048':
      case 'math':
      case 'schulte':
        return <NumberGames {...props} />;
      case 'memory':
      case 'mines':
      case 'lights':
      case 'sliding':
        return <PuzzleGames {...props} />;
      case 'simon':
      case 'stroop':
        return <ReflexGames {...props} />;
      case 'tictactoe':
      case 'connect4':
      case 'rps':
      case 'guess':
      case 'dice':
      case 'codeBreaker':
      default:
        return <ClassicGames {...props} />;
    }
  };

  return (
    <div className="felt-surface flex h-[100dvh] w-screen flex-col overflow-hidden">
      <header className="z-20 flex shrink-0 items-center justify-between gap-2 border-b border-[#E5C17B]/15 bg-[#081219]/95 px-2.5 py-2 sm:px-5 sm:py-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="العودة لكل الألعاب"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#E5C17B]/20 bg-[#0E1B24] text-[#F4EFE6] hover:border-[#E5C17B]/55 sm:h-10 sm:w-10"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-extrabold leading-tight text-[#F4EFE6] sm:text-sm">
              <span className="ml-1 text-[11px] font-bold text-[#E5C17B] tabular-nums sm:ml-1.5 sm:text-xs">
                #{String(game.id).padStart(2, '0')}
              </span>
              {game.title}
            </div>
            <div className="truncate text-[10px] font-medium text-[#F4EFE6]/70 tabular-nums sm:text-[11px]">
              {game.scoreLabel}: <span className="font-bold text-[#F4EFE6]">{score}</span>
              {bestScore > 0 && (
                <>
                  <span className="mx-1 text-[#E5C17B]/40">·</span>
                  الأفضل: <span className="text-[#E5C17B]">{bestScore}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={cycleDifficulty}
            title="اضغط لتغيير مستوى الصعوبة"
            className={`inline-flex h-8 items-center whitespace-nowrap rounded-xl border px-2 text-[10px] font-extrabold sm:h-10 sm:px-2.5 sm:text-[11px] ${
              difficulty === 'pro'
                ? 'border-[#E05A47]/60 bg-[#E05A47]/20 text-[#FECACA]'
                : difficulty === 'hard'
                ? 'border-[#E5C17B]/50 bg-[#E5C17B]/20 text-[#FFF4DC]'
                : 'border-[#10B981]/45 bg-[#10B981]/15 text-[#6EE7B7]'
            }`}
          >
            <span>{DIFFICULTY_META[difficulty].label}</span>
          </button>
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label="إضافة للمفضلة"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E5C17B]/20 bg-[#0E1B24] text-[#F4EFE6] hover:border-[#E5C17B]/55 sm:h-10 sm:w-10"
          >
            <Star className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${isFavorite ? 'fill-[#E5C17B] text-[#E5C17B]' : 'text-[#F4EFE6]/65'}`} />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E5C17B]/20 bg-[#0E1B24] text-[#F4EFE6] hover:border-[#E5C17B]/55 sm:h-10 sm:w-10"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-[#E05A47] sm:h-4 sm:w-4" /> : <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          </button>
          <button
            type="button"
            onClick={restart}
            aria-label="إعادة اللعب"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E5C17B]/20 bg-[#0E1B24] text-[#F4EFE6] hover:border-[#E5C17B]/55 sm:h-10 sm:w-10"
          >
            <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </header>

      <main className="relative min-h-0 w-full flex-1 overflow-hidden">{renderEngine()}</main>

      {/* Non-overlapping objective & control strip — wraps cleanly on mobile */}
      {!finishState && (
        showGoal ? (
          <footer className="z-20 flex shrink-0 items-center justify-between gap-2 border-t border-[#E5C17B]/15 bg-[#081219]/95 px-2.5 py-1.5 sm:px-5 sm:py-2">
            <div className="min-w-0 flex-1 whitespace-normal break-words text-center text-[11px] leading-snug sm:text-xs">
              <span className="font-bold text-[#E5C17B]">الهدف: {game.goal}</span>
              {game.hint && (
                <span className="mt-0.5 block text-[10px] font-medium text-[#F4EFE6]/70 sm:mt-0 sm:mr-2 sm:inline sm:text-[11px]">
                  {game.hint}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => toggleGoal(false)}
              aria-label="إخفاء الشرح"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E5C17B]/20 bg-[#0E1B24] text-[#F4EFE6]/75 hover:border-[#E5C17B]/50 hover:text-[#F4EFE6]"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </footer>
        ) : (
          <footer className="z-20 flex shrink-0 items-center justify-center border-t border-[#E5C17B]/12 bg-[#081219]/95 py-0.5">
            <button
              type="button"
              onClick={() => toggleGoal(true)}
              className="inline-flex items-center gap-1 rounded-md px-3 py-0.5 text-[10px] font-bold text-[#E5C17B]/85 hover:text-[#E5C17B]"
            >
              <ChevronUp className="h-3 w-3" />
              <span>إظهار الهدف</span>
            </button>
          </footer>
        )
      )}

      {finishState && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/72 p-5">
          <div className="animate-modal-enter w-full max-w-xs rounded-2xl border border-[#E5C17B]/35 bg-[#10202A] p-6 text-center shadow-2xl">
            <h2 className={`text-2xl font-extrabold ${finishState.won ? 'text-[#34D399]' : 'text-[#F4EFE6]'}`}>
              {finishState.won ? 'أحسنت!' : 'انتهت الجولة'}
            </h2>
            {finishState.subtitle && <p className="mt-1.5 text-sm text-[#F4EFE6]/75">{finishState.subtitle}</p>}
            <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[#E5C17B]/15 bg-[#0B161E]/75 p-3.5">
              <div>
                <div className="text-[11px] text-[#F4EFE6]/55">{game.scoreLabel}</div>
                <div className="mt-0.5 text-2xl font-extrabold text-[#F4EFE6] tabular-nums">{finishState.score}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#F4EFE6]/55">الأفضل</div>
                <div className="mt-0.5 text-2xl font-extrabold text-[#E5C17B] tabular-nums">
                  {game.lowerIsBetter && bestScore > 0
                    ? Math.min(bestScore, finishState.score || bestScore)
                    : Math.max(bestScore, finishState.score)}
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" onClick={restart} className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#E5C17B] text-sm font-extrabold text-[#0B161E] active:scale-95">
                <RotateCcw className="h-4 w-4" />
                <span>إعادة اللعب</span>
              </button>
              <button type="button" onClick={nextGame} className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5C17B]/25 bg-[#162936] text-sm font-semibold text-[#F4EFE6] hover:bg-[#1E3646]">
                <span>اللعبة التالية</span>
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button type="button" onClick={onBack} className="flex min-h-[42px] w-full items-center justify-center rounded-xl text-xs font-semibold text-[#F4EFE6]/70 hover:bg-white/5 hover:text-[#F4EFE6]">
                كل الألعاب (58)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

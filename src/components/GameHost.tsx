import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronLeft, ChevronUp, Play, RotateCcw, Star, Trophy, Volume2, VolumeX } from 'lucide-react';
import { ExtremeActionGames } from '../games/featured/ExtremeActionGames';
import { ActionFeaturedGames } from '../games/featured/ActionFeaturedGames';
import { PartyBoardGames } from '../games/featured/PartyBoardGames';
import { UltraAdventureGames } from '../games/ultra/UltraAdventureGames';
import { UltraCombatGames } from '../games/ultra/UltraCombatGames';
import { UltraRacingGames } from '../games/ultra/UltraRacingGames';
import { MegaActionArena } from '../games/mega/MegaActionArena';
import { ApexActionPack } from '../games/ultra100/ApexActionPack';
import { ApexStrategyPack } from '../games/ultra100/ApexStrategyPack';
import { CrystalCannonGame } from '../games/ultra100/CrystalCannonGame';
import { ReplacedSevenPack } from '../games/ultra100/ReplacedSevenPack';
import { ReplacedThreePack } from '../games/ultra100/ReplacedThreePack';
import { NewActionPackA } from '../games/ultra100/NewActionPackA';
import { NewSportsPackB } from '../games/ultra100/NewSportsPackB';
import { ActionPack110 } from '../games/ultra110/ActionPack110';
import { PuzzlePack110 } from '../games/ultra110/PuzzlePack110';
import { ReplacementDuo110 } from '../games/ultra110/ReplacementDuo110';
import { ActionPack16A } from '../games/ultra110/ActionPack16A';
import { SportsPhysics16B } from '../games/ultra110/SportsPhysics16B';
import { PetBrainPuzzle16C } from '../games/ultra110/PetBrainPuzzle16C';
import { SportsFieldGames } from '../games/realistic/SportsFieldGames';
import { SportsTableGames } from '../games/realistic/SportsTableGames';
import { MillionaireGame } from '../games/millionaire/MillionaireGame';
import { MAX_GAME_LEVEL, setActiveStage } from '../game/realEngine';
import { ATMOSPHERE_META, getStageBlueprint } from '../game/stageBlueprints';
import { CATEGORY_LABELS, DIFFICULTY_META, GAMES_CATALOG } from '../hub/catalog';
import { Difficulty, GameDef, GameSession } from '../hub/types';
import { SagaStageMap } from './SagaStageMap';
import { StageAtmosphereLayer } from './StageAtmosphereLayer';
import { ThreeStageShowcase } from './ThreeStageShowcase';

interface GameHostProps {
  game: GameDef;
  bestScore: number;
  unlockedLevel: number;
  savedSession?: GameSession;
  isFavorite: boolean;
  muted: boolean;
  difficulty: Difficulty;
  onChangeDifficulty: (d: Difficulty) => void;
  onToggleFavorite: () => void;
  onToggleMute: () => void;
  onBack: () => void;
  onNext: () => void;
  onRecordScore: (game: GameDef, score: number) => void;
  onUnlockLevel: (game: GameDef, nextLevel: number) => void;
  onSaveSession: (gameId: number, session: GameSession) => void;
  onClearSession: (gameId: number) => void;
}

interface FinishState {
  won: boolean;
  score: number;
  subtitle?: string;
  unlockedNext?: number;
}

export const GameHost: React.FC<GameHostProps> = ({
  game,
  bestScore,
  unlockedLevel,
  savedSession,
  isFavorite,
  muted,
  difficulty,
  onChangeDifficulty,
  onToggleFavorite,
  onToggleMute,
  onBack,
  onNext,
  onRecordScore,
  onUnlockLevel,
  onSaveSession,
  onClearSession,
}) => {
  const safeUnlocked = Math.max(1, Math.min(MAX_GAME_LEVEL, unlockedLevel || 1));
  const initialLevel = savedSession ? Math.max(1, Math.min(safeUnlocked, savedSession.level)) : safeUnlocked;
  const [hasStarted, setHasStarted] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState(initialLevel);
  setActiveStage(selectedLevel, game.id);
  const activeBlueprint = getStageBlueprint(game.id, selectedLevel);
  const [score, setScore] = useState(0);
  const [resetSignal, setResetSignal] = useState(0);
  const [finishState, setFinishState] = useState<FinishState | null>(null);
  const [showGoal, setShowGoal] = useState(true);

  const liveStateRef = useRef({
    hasStarted: false,
    finished: false,
    selectedLevel: initialLevel,
    score: 0,
  });
  liveStateRef.current = {
    hasStarted,
    finished: Boolean(finishState),
    selectedLevel,
    score,
  };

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
      const canUnlock = res.won;
      let unlockedNext: number | undefined;
      if (canUnlock && selectedLevel < MAX_GAME_LEVEL) {
        const nextLvl = selectedLevel + 1;
        onUnlockLevel(game, nextLvl);
        unlockedNext = nextLvl;
      }
      onClearSession(game.id);
      setFinishState({ won: res.won, score: res.score, subtitle: res.subtitle, unlockedNext });
      onRecordScore(game, res.score);
    },
    [game, onClearSession, onRecordScore, onUnlockLevel, selectedLevel]
  );

  // Save last played stage checkpoint on unmount when leaving mid-stage
  useEffect(() => {
    return () => {
      const st = liveStateRef.current;
      if (st.hasStarted && !st.finished) {
        onSaveSession(game.id, {
          level: st.selectedLevel,
          remainingSec: 60,
          bonusScore: 0,
          score: st.score,
          combo: 0,
          updatedAt: Date.now(),
        });
      }
    };
  }, [game.id, onSaveSession]);

  const handleBackSafely = () => {
    const st = liveStateRef.current;
    if (!st.finished && (st.hasStarted || st.selectedLevel > 1)) {
      onSaveSession(game.id, {
        level: st.selectedLevel,
        remainingSec: 60,
        bonusScore: 0,
        score: st.score,
        combo: 0,
        updatedAt: Date.now(),
      });
    }
    onBack();
  };

  const startGame = (lvl = selectedLevel) => {
    const clamped = Math.max(1, Math.min(MAX_GAME_LEVEL, lvl));
    setSelectedLevel(clamped);
    setFinishState(null);
    setScore(0);
    onSaveSession(game.id, {
      level: clamped,
      remainingSec: 60,
      bonusScore: 0,
      score: 0,
      combo: 0,
      updatedAt: Date.now(),
    });
    setResetSignal((n) => n + 1);
    setHasStarted(true);
  };

  const restart = () => {
    setFinishState(null);
    setScore(0);
    setResetSignal((n) => n + 1);
    setHasStarted(true);
  };

  const playNextLevel = () => {
    const nextLvl = Math.min(MAX_GAME_LEVEL, selectedLevel + 1);
    startGame(nextLvl);
  };

  const nextGame = () => {
    setFinishState(null);
    setScore(0);
    setHasStarted(false);
    onNext();
  };

  const cycleDifficulty = () => {
    const order: Difficulty[] = ['normal', 'hard', 'pro'];
    const next = order[(order.indexOf(difficulty) + 1) % order.length];
    onChangeDifficulty(next);
    if (hasStarted) {
      restart();
    }
  };

  const renderEngine = () => {
    const props = { game, bestScore, resetSignal, difficulty, level: selectedLevel, onScoreChange: handleScore, onFinish: handleFinish };

    switch (game.engine) {
      case 'fruitNinjaPro':
      case 'ballEscape':
      case 'lastCombatZ':
      case 'womanRoller':
      case 'mrShoot':
        return <ActionPack110 {...props} />;
      case 'paoPaoOnet':
      case 'arrowGo':
      case 'slideOutPuzzle':
        return <PuzzlePack110 {...props} />;
      case 'scoreHeroPro':
        return <ReplacementDuo110 {...props} />;
      case 'mobControl':
      case 'truckersEurope3':
      case 'westernSniper':
      case 'funRace3d':
      case 'stickmanWarriors':
        return <ActionPack16A {...props} />;
      case 'basketballArena':
      case 'gettingOverIt':
      case 'stateIo':
        return <SportsPhysics16B {...props} />;
      case 'saveThePet':
        return <PetBrainPuzzle16C {...props} />;
      case 'cyberDroneRace':
      case 'hoverboardSky':
        return <ReplacedSevenPack {...props} />;
      case 'ironDomeDefense':
      case 'helixDestroyer':
      case 'neonPathDraw':
      case 'pendulumJump':
        return <NewActionPackA {...props} />;
      case 'badmintonSmash':
        return <NewSportsPackB {...props} />;
      case 'rhythmBlade':
      case 'craneStackPro':
      case 'stealthLaser':
        return <ApexActionPack {...props} />;
      case 'grandMasterChess':
        return <ApexStrategyPack {...props} />;
      case 'knifeThrowMaster':
      case 'diamondDrill':
        return <ReplacedThreePack {...props} />;
      case 'bombSquad':
      case 'laserBounce':
      case 'lavaFloorEscape':
        return <MegaActionArena {...props} />;
      case 'millionairePro':
        return <MillionaireGame {...props} />;
      case 'motoHighway':
      case 'rallyDunes':
      case 'snowSki':
        return <UltraRacingGames {...props} />;
      case 'mechArena':
      case 'ninjaBlade':
      case 'pirateCannons':
      case 'tankBattalion':
        return <UltraCombatGames {...props} />;
      case 'alienInvasion':
      case 'spaceAsteroid':
      case 'sharkHunt':
        return <UltraAdventureGames {...props} />;
      case 'driftRacer':
      case 'helicopterStrike':
      case 'jetFighter':
      case 'speedBoat':
        return <ExtremeActionGames {...props} />;
      case 'blockWorld':
      case 'frontlineWar':
        return <ActionFeaturedGames {...props} />;
      case 'snakesLadders':
      case 'familyLudo':
      case 'wouldYouRather':
        return <PartyBoardGames {...props} />;
      case 'miniGolf':
        return <SportsTableGames {...props} />;
      case 'basketball':
        return <SportsFieldGames {...props} />;
      case 'crystalBubble':
      default:
        return <CrystalCannonGame {...props} />;
    }
  };

  return (
    <div className="felt-surface flex h-[100dvh] w-screen flex-col overflow-hidden">
      <header className="z-20 flex shrink-0 items-center justify-between gap-2 border-b border-[#F4C44E]/15 bg-[#0B1730]/95 px-2.5 py-2 sm:px-5 sm:py-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            onClick={handleBackSafely}
            aria-label="العودة لكل الألعاب"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#F4C44E]/20 bg-[#122340] text-[#F0F4FA] hover:border-[#F4C44E]/55 sm:h-10 sm:w-10"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-extrabold leading-tight text-[#F0F4FA] sm:text-sm">
              <span className="ml-1 text-[11px] font-bold text-[#F4C44E] tabular-nums sm:ml-1.5 sm:text-xs">
                #{String(game.id).padStart(2, '0')}
              </span>
              {game.title}
            </div>
            <div className="truncate text-[10px] font-medium text-[#F0F4FA]/70 tabular-nums sm:text-[11px]">
              {game.scoreLabel}: <span className="font-bold text-[#F0F4FA]">{score}</span>
              {bestScore > 0 && (
                <>
                  <span className="mx-1 text-[#F4C44E]/40">·</span>
                  الأفضل: <span className="text-[#F4C44E]">{bestScore}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => {
              const st = liveStateRef.current;
              if (st.hasStarted && !st.finished) {
                onSaveSession(game.id, {
                  level: st.selectedLevel,
                  remainingSec: 60,
                  bonusScore: 0,
                  score: st.score,
                  combo: 0,
                  updatedAt: Date.now(),
                });
              }
              setFinishState(null);
              setHasStarted(false);
            }}
            title="اختيار المرحلة"
            className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-xl border border-[#F4C44E]/40 bg-[#F4C44E]/12 px-2 text-[10px] font-extrabold text-[#F4C44E] hover:border-[#F4C44E] sm:h-10 sm:px-2.5 sm:text-[11px]"
          >
            <Trophy className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            <span>م{selectedLevel}/100</span>
          </button>
          <button
            type="button"
            onClick={cycleDifficulty}
            title="اضغط لتغيير مستوى الصعوبة"
            className={`inline-flex h-8 items-center whitespace-nowrap rounded-xl border px-2 text-[10px] font-extrabold sm:h-10 sm:px-2.5 sm:text-[11px] ${
              difficulty === 'pro'
                ? 'border-[#F06A6A]/60 bg-[#F06A6A]/20 text-[#FECACA]'
                : difficulty === 'hard'
                ? 'border-[#F4C44E]/50 bg-[#F4C44E]/20 text-[#FFF6DB]'
                : 'border-[#10B981]/45 bg-[#10B981]/15 text-[#6EE7B7]'
            }`}
          >
            <span>{DIFFICULTY_META[difficulty].label}</span>
          </button>
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label="إضافة للمفضلة"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#F4C44E]/20 bg-[#122340] text-[#F0F4FA] hover:border-[#F4C44E]/55 sm:h-10 sm:w-10"
          >
            <Star className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${isFavorite ? 'fill-[#F4C44E] text-[#F4C44E]' : 'text-[#F0F4FA]/65'}`} />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#F4C44E]/20 bg-[#122340] text-[#F0F4FA] hover:border-[#F4C44E]/55 sm:h-10 sm:w-10"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-[#F06A6A] sm:h-4 sm:w-4" /> : <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          </button>
          <button
            type="button"
            onClick={restart}
            aria-label="إعادة اللعب"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#F4C44E]/20 bg-[#122340] text-[#F0F4FA] hover:border-[#F4C44E]/55 sm:h-10 sm:w-10"
          >
            <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </header>

      <main
        className="relative min-h-0 w-full flex-1 overflow-hidden"
        style={{
          borderTop: `3px solid ${activeBlueprint.palette.accent}`,
          borderBottom: `2px solid ${activeBlueprint.palette.secondary}88`,
          background: `linear-gradient(180deg, ${activeBlueprint.palette.bgTop}, ${activeBlueprint.palette.bgMid}, ${activeBlueprint.palette.bgBot})`,
        }}
      >
        {hasStarted ? (
          <div
            key={`${game.id}-${selectedLevel}-${resetSignal}`}
            className="relative h-full w-full overflow-hidden"
            style={{
              filter: `hue-rotate(${activeBlueprint.hueRotate}deg) saturate(${selectedLevel % 2 === 0 ? 1.1 : 1.02})`,
            }}
          >
            {renderEngine()}
            <StageAtmosphereLayer blueprint={activeBlueprint} />
          </div>
        ) : (
          <div className="flex h-full w-full items-center justify-center overflow-y-auto bg-[radial-gradient(circle_at_50%_18%,rgba(229,193,123,0.16),rgba(8,18,25,0.96)_62%)] p-4 sm:p-6">
            <div className="animate-modal-enter w-full max-w-md rounded-3xl border border-[#F4C44E]/35 bg-[#10203D] p-5 text-center shadow-[0_24px_60px_rgba(0,0,0,0.65)] sm:p-7">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#F4C44E]/70 text-4xl font-extrabold text-[#0A1428] shadow-[0_10px_28px_rgba(0,0,0,0.5)]"
                style={{ background: `radial-gradient(circle at 30% 25%, #FFFFFF, ${game.accent} 48%, ${game.accent})` }}>
                {game.symbol}
              </div>

              <div className="mt-3 text-[11px] font-bold text-[#F4C44E] tabular-nums">
                #{String(game.id).padStart(2, '0')} · {CATEGORY_LABELS[game.category] ?? game.category}
                {game.players && game.players !== '1' ? ` · ${game.players} لاعب` : ''}
                {' · '}Three.js PBR+ 3D
              </div>

              <h2 className="mt-1 text-2xl font-extrabold text-[#F0F4FA]">{game.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#F0F4FA]/80 sm:text-sm">{game.goal}</p>
              {game.hint && (
                <div className="mt-2.5 rounded-xl border border-[#F4C44E]/20 bg-[#122634]/80 px-3 py-2 text-[11px] font-semibold text-[#F4C44E]">
                  طريقة اللعب: {game.hint}
                </div>
              )}

              {/* Difficulty Toggle */}
              <div className="mt-4 flex items-center justify-center gap-1.5">
                {(['normal', 'hard', 'pro'] as Difficulty[]).map((d) => {
                  const active = difficulty === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onChangeDifficulty(d)}
                      className={`min-h-[36px] flex-1 rounded-xl border px-2 text-xs font-extrabold transition-colors ${
                        active
                          ? 'border-[#F4C44E] bg-[#F4C44E] text-[#0A1428]'
                          : 'border-[#F4C44E]/20 bg-[#132645] text-[#F0F4FA]/75 hover:border-[#F4C44E]/50'
                      }`}
                    >
                      {DIFFICULTY_META[d].label} ({DIFFICULTY_META[d].badge})
                    </button>
                  );
                })}
              </div>

              {/* Winding Saga Stage Map 1..100 across 10 distinct worlds */}
              <SagaStageMap
                gameId={game.id}
                selectedLevel={selectedLevel}
                unlockedLevel={safeUnlocked}
                onSelectLevel={setSelectedLevel}
              />

              {/* Live Interactive Three.js 3D Stage Monument Preview Card */}
              {(() => {
                const bp = activeBlueprint;
                return (
                  <div
                    className="mt-3 overflow-hidden rounded-xl border p-2.5 text-right"
                    style={{
                      borderColor: `${bp.palette.accent}66`,
                      background: `linear-gradient(135deg, ${bp.palette.bgMid}, ${bp.palette.bgTop})`,
                    }}
                  >
                    <ThreeStageShowcase blueprint={bp} className="mb-2 h-36 w-full border border-white/10 sm:h-40" />
                    <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
                      <span className="truncate" style={{ color: bp.palette.accent }}>
                        {bp.isBoss ? '★ ' : bp.isBonus ? '◆ ' : ''}{bp.modelName}
                      </span>
                      <span className="shrink-0 rounded-md bg-black/45 px-1.5 py-0.5 text-[9.5px] text-white/85 tabular-nums">PBR+ 3D · {bp.stageCode}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-white/90">
                      <span className="rounded-md bg-white/10 px-1.5 py-0.5">
                        {ATMOSPHERE_META[bp.atmosphere].icon} {bp.atmosphereLabel}
                      </span>
                      <span className="rounded-md bg-white/10 px-1.5 py-0.5 tabular-nums">
                        {bp.twistIcon} {bp.twistLabel}
                      </span>
                      <span className="rounded-md bg-white/10 px-1.5 py-0.5 tabular-nums">تعقيد {bp.complexityLevel}/5</span>
                      <span className="rounded-md px-1.5 py-0.5 tabular-nums" style={{ background: bp.hazardCount > 0 ? 'rgba(239,68,68,0.28)' : 'rgba(52,211,153,0.2)' }}>
                        مخاطر: {bp.hazardCount}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Primary Start / Continue Button */}
              <button
                type="button"
                onClick={() => startGame(selectedLevel)}
                className="mt-5 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#F7DB9C] via-[#F4C44E] to-[#C89B49] text-base font-extrabold text-[#0A1428] shadow-[0_8px_24px_rgba(229,193,123,0.35)] transition-transform hover:brightness-105 active:scale-95"
              >
                <Play className="h-5 w-5 fill-[#0A1428]" />
                <span>{savedSession && savedSession.level === selectedLevel ? `متابعة المرحلة ${selectedLevel}` : `ابدأ المرحلة ${selectedLevel}`}</span>
              </button>

              <button
                type="button"
                onClick={handleBackSafely}
                className="mt-2.5 flex min-h-[38px] w-full items-center justify-center rounded-xl text-xs font-bold text-[#F0F4FA]/65 hover:bg-white/5 hover:text-[#F0F4FA]"
              >
                العودة إلى نفس مكانك في القائمة
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Non-overlapping objective & control strip — wraps cleanly on mobile */}
      {hasStarted && !finishState && (
        showGoal ? (
          <footer className="z-20 flex shrink-0 items-center justify-between gap-2 border-t border-[#F4C44E]/15 bg-[#0B1730]/95 px-2.5 py-1.5 sm:px-5 sm:py-2">
            <div className="min-w-0 flex-1 whitespace-normal break-words text-center text-[11px] leading-snug sm:text-xs">
              {(() => {
                const bp = activeBlueprint;
                return (
                  <span className="font-bold" style={{ color: bp.palette.accent }}>
                    م{selectedLevel}/100 ({bp.modelName}) · {game.goal}
                  </span>
                );
              })()}
              {game.hint && (
                <span className="mt-0.5 block text-[10px] font-medium text-[#F0F4FA]/70 sm:mt-0 sm:mr-2 sm:inline sm:text-[11px]">
                  {game.hint}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => toggleGoal(false)}
              aria-label="إخفاء الشرح"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#F4C44E]/20 bg-[#122340] text-[#F0F4FA]/75 hover:border-[#F4C44E]/50 hover:text-[#F0F4FA]"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </footer>
        ) : (
          <footer className="z-20 flex shrink-0 items-center justify-center border-t border-[#F4C44E]/12 bg-[#0B1730]/95 py-0.5">
            <button
              type="button"
              onClick={() => toggleGoal(true)}
              className="inline-flex items-center gap-1 rounded-md px-3 py-0.5 text-[10px] font-bold text-[#F4C44E]/85 hover:text-[#F4C44E]"
            >
              <ChevronUp className="h-3 w-3" />
              <span>إظهار الهدف</span>
            </button>
          </footer>
        )
      )}

      {finishState && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/72 p-5">
          <div className="animate-modal-enter w-full max-w-xs rounded-2xl border border-[#F4C44E]/35 bg-[#132645] p-6 text-center shadow-2xl">
            <h2 className={`text-2xl font-extrabold ${finishState.won ? 'text-[#34D399]' : 'text-[#F0F4FA]'}`}>
              {finishState.won ? 'أحسنت!' : 'انتهت الجولة'}
            </h2>
            {finishState.unlockedNext ? (
              <div className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[#34D399]/15 px-2.5 py-1 text-[11px] font-extrabold text-[#34D399]">
                <Trophy className="h-3.5 w-3.5" />
                <span>تم فتح المرحلة {finishState.unlockedNext}!</span>
              </div>
            ) : !finishState.won ? (
              <div className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[#EF4444]/18 px-2.5 py-1 text-[11px] font-extrabold text-[#FCA5A5]">
                <span>اربح هذه المرحلة لفتح المرحلة التالية</span>
              </div>
            ) : null}
            {finishState.subtitle && <p className="mt-1.5 text-sm text-[#F0F4FA]/75">{finishState.subtitle}</p>}
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#F4C44E]/15 bg-[#0A1428]/75 p-3.5">
              <div>
                <div className="text-[11px] text-[#F0F4FA]/55">{game.scoreLabel}</div>
                <div className="mt-0.5 text-2xl font-extrabold text-[#F0F4FA] tabular-nums">{finishState.score}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#F0F4FA]/55">الأفضل</div>
                <div className="mt-0.5 text-2xl font-extrabold text-[#F4C44E] tabular-nums">
                  {game.lowerIsBetter && bestScore > 0
                    ? Math.min(bestScore, finishState.score || bestScore)
                    : Math.max(bestScore, finishState.score)}
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2">
              {finishState.unlockedNext && (
                <button
                  type="button"
                  onClick={playNextLevel}
                  className="flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#34D399] to-[#059669] text-sm font-extrabold text-[#062016] shadow-lg active:scale-95"
                >
                  <span>المرحلة التالية ({finishState.unlockedNext})</span>
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}
              <button type="button" onClick={restart} className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#F4C44E] text-sm font-extrabold text-[#0A1428] active:scale-95">
                <RotateCcw className="h-4 w-4" />
                <span>إعادة المرحلة {selectedLevel}</span>
              </button>
              <button type="button" onClick={nextGame} className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#F4C44E]/25 bg-[#162936] text-sm font-semibold text-[#F0F4FA] hover:bg-[#1E3646]">
                <span>اللعبة التالية</span>
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button type="button" onClick={onBack} className="flex min-h-[42px] w-full items-center justify-center rounded-xl text-xs font-semibold text-[#F0F4FA]/70 hover:bg-white/5 hover:text-[#F0F4FA]">
                كل الألعاب ({GAMES_CATALOG.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

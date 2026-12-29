import React, { useCallback, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronLeft, ChevronUp, Lock, Play, RotateCcw, Star, Trophy, Volume2, VolumeX } from 'lucide-react';
import { ClassicGames } from '../games/board/ClassicGames';
import { ExtraBrainGames } from '../games/board/ExtraBrainGames';
import { NumberGames } from '../games/board/NumberGames';
import { PuzzleGames } from '../games/board/PuzzleGames';
import { ReflexGames } from '../games/board/ReflexGames';
import { ActionCanvasGames } from '../games/canvas/ActionCanvasGames';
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
import { MegaActionArena } from '../games/mega/MegaActionArena';
import { MegaSportsSkills } from '../games/mega/MegaSportsSkills';
import { MegaStrategyParty } from '../games/mega/MegaStrategyParty';
import { ApexActionPack } from '../games/ultra100/ApexActionPack';
import { ApexSportsPack } from '../games/ultra100/ApexSportsPack';
import { ApexStrategyPack } from '../games/ultra100/ApexStrategyPack';
import { CrystalCannonGame } from '../games/ultra100/CrystalCannonGame';
import { ReplacedSevenPack } from '../games/ultra100/ReplacedSevenPack';
import { ReplacedThreePack } from '../games/ultra100/ReplacedThreePack';
import { NewActionPackA } from '../games/ultra100/NewActionPackA';
import { NewSportsPackB } from '../games/ultra100/NewSportsPackB';
import { NewSkillPuzzlePackC } from '../games/ultra100/NewSkillPuzzlePackC';
import { MultiplayerArenaGames } from '../games/realistic/MultiplayerArenaGames';
import { SportsFieldGames } from '../games/realistic/SportsFieldGames';
import { SportsTableGames } from '../games/realistic/SportsTableGames';
import { MAX_GAME_LEVEL } from '../game/realEngine';
import { getStageBlueprint } from '../game/stageBlueprints';
import { CATEGORY_LABELS, DIFFICULTY_META } from '../hub/catalog';
import { Difficulty, GameDef } from '../hub/types';

interface GameHostProps {
  game: GameDef;
  bestScore: number;
  unlockedLevel: number;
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
}) => {
  const safeUnlocked = Math.max(1, Math.min(MAX_GAME_LEVEL, unlockedLevel || 1));
  const [hasStarted, setHasStarted] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState(safeUnlocked);
  const [stagePage, setStagePage] = useState(() => Math.floor((safeUnlocked - 1) / 20));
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
      const canUnlock = res.won || res.score > 0;
      let unlockedNext: number | undefined;
      if (canUnlock && selectedLevel < MAX_GAME_LEVEL) {
        const nextLvl = selectedLevel + 1;
        onUnlockLevel(game, nextLvl);
        unlockedNext = nextLvl;
      }
      setFinishState({ won: res.won, score: res.score, subtitle: res.subtitle, unlockedNext });
      onRecordScore(game, res.score);
    },
    [game, onRecordScore, onUnlockLevel, selectedLevel]
  );

  const startGame = (lvl = selectedLevel) => {
    const clamped = Math.max(1, Math.min(MAX_GAME_LEVEL, lvl));
    setSelectedLevel(clamped);
    setStagePage(Math.floor((clamped - 1) / 20));
    setFinishState(null);
    setScore(0);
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
    setSelectedLevel(nextLvl);
    setStagePage(Math.floor((nextLvl - 1) / 20));
    setFinishState(null);
    setScore(0);
    setResetSignal((n) => n + 1);
    setHasStarted(true);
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
      setFinishState(null);
      setScore(0);
      setResetSignal((n) => n + 1);
    }
  };

  const renderEngine = () => {
    const props = { game, bestScore, resetSignal, difficulty, level: selectedLevel, onScoreChange: handleScore, onFinish: handleFinish };

    switch (game.engine) {
      case 'cyberDroneRace':
      case 'submarineAbyss':
      case 'volcanoHeliRescue':
      case 'hoverboardSky':
      case 'snookerMaster':
      case 'archeryWindPro':
      case 'freeThrowArena':
        return <ReplacedSevenPack {...props} />;
      case 'ironDomeDefense':
      case 'joustKnightDuel':
      case 'krakenTentacle':
      case 'portalStrike':
      case 'helixDestroyer':
      case 'neonPathDraw':
      case 'prismSerpent':
      case 'pendulumJump':
        return <NewActionPackA {...props} />;
      case 'hurdleDashPro':
      case 'cricketBlitz':
      case 'bicycleKickPro':
      case 'megaWaveSurf':
      case 'spearOlympiad':
      case 'rapidsKayak':
      case 'badmintonSmash':
      case 'sandboardDunes':
        return <NewSportsPackB {...props} />;
      case 'handballBlitz':
      case 'skeetClayShoot':
      case 'hexTerritoryDuel':
      case 'magnetBlocks':
      case 'ropeCutGold':
      case 'hexPulsePuzzle':
        return <NewSkillPuzzlePackC {...props} />;
      case 'rhythmBlade':
      case 'craneStackPro':
      case 'stealthLaser':
        return <ApexActionPack {...props} />;
      case 'cyclingSprint':
      case 'rowingRegatta':
        return <ApexSportsPack {...props} />;
      case 'pipeFlow':
      case 'sheepHerder':
      case 'grandMasterChess':
        return <ApexStrategyPack {...props} />;
      case 'knifeThrowMaster':
      case 'crownGrabParty':
      case 'diamondDrill':
        return <ReplacedThreePack {...props} />;
      case 'grapplingHook':
      case 'bombSquad':
      case 'laserBounce':
      case 'turretRail':
      case 'lavaFloorEscape':
      case 'meteorShield':
        return <MegaActionArena {...props} />;
      case 'penaltyKeeper':
      case 'tableFootball':
      case 'curlingIce':
        return <MegaSportsSkills {...props} />;
      case 'fishingMaster':
      case 'subwaySwitch':
      case 'captureFlag':
        return <MegaStrategyParty {...props} />;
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
      case 'partyReflex':
        return <MultiplayerArenaGames {...props} />;
      case 'crystalBubble':
        return <CrystalCannonGame {...props} />;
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
            onClick={() => {
              setFinishState(null);
              setHasStarted(false);
            }}
            title="اختيار المرحلة"
            className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-xl border border-[#E5C17B]/40 bg-[#E5C17B]/12 px-2 text-[10px] font-extrabold text-[#E5C17B] hover:border-[#E5C17B] sm:h-10 sm:px-2.5 sm:text-[11px]"
          >
            <Trophy className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            <span>م{selectedLevel}/500</span>
          </button>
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

      <main className="relative min-h-0 w-full flex-1 overflow-hidden">
        {hasStarted ? (
          renderEngine()
        ) : (
          <div className="flex h-full w-full items-center justify-center overflow-y-auto bg-[radial-gradient(circle_at_50%_18%,rgba(229,193,123,0.16),rgba(8,18,25,0.96)_62%)] p-4 sm:p-6">
            <div className="animate-modal-enter w-full max-w-md rounded-3xl border border-[#E5C17B]/35 bg-[#0C1922]/95 p-5 text-center shadow-[0_24px_60px_rgba(0,0,0,0.65)] backdrop-blur-md sm:p-7">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#E5C17B]/70 text-4xl font-extrabold text-[#0B161E] shadow-[0_10px_28px_rgba(0,0,0,0.5)]"
                style={{ background: `radial-gradient(circle at 30% 25%, #FFFFFF, ${game.accent} 48%, ${game.accent})` }}>
                {game.symbol}
              </div>

              <div className="mt-3 text-[11px] font-bold text-[#E5C17B] tabular-nums">
                #{String(game.id).padStart(2, '0')} · {CATEGORY_LABELS[game.category] ?? game.category}
                {game.players && game.players !== '1' ? ` · ${game.players} لاعب` : ''}
                {' · '}Engine v3.0
              </div>

              <h2 className="mt-1 text-2xl font-extrabold text-[#F4EFE6]">{game.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#F4EFE6]/80 sm:text-sm">{game.goal}</p>
              {game.hint && (
                <div className="mt-2.5 rounded-xl border border-[#E5C17B]/20 bg-[#122634]/80 px-3 py-2 text-[11px] font-semibold text-[#E5C17B]">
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
                          ? 'border-[#E5C17B] bg-[#E5C17B] text-[#0B161E]'
                          : 'border-[#E5C17B]/20 bg-[#10202A] text-[#F4EFE6]/75 hover:border-[#E5C17B]/50'
                      }`}
                    >
                      {DIFFICULTY_META[d].label} ({DIFFICULTY_META[d].badge})
                    </button>
                  );
                })}
              </div>

              {/* Stage Selector 1..500 (Paginated: 5 chapters × 5 pages × 20 stages = ZERO lag!) */}
              <div className="mt-4 text-right">
                <div className="mb-2 flex items-center justify-between text-[11px] font-bold">
                  <span className="text-[#F4EFE6]/85">اختر المرحلة</span>
                  <span className="text-[#E5C17B] tabular-nums">المفتوحة: {safeUnlocked} / {MAX_GAME_LEVEL}</span>
                </div>

                {/* Chapter Tabs (100 stages each) */}
                <div className="mb-1.5 grid grid-cols-5 gap-1">
                  {[0, 1, 2, 3, 4].map((chap) => {
                    const start = chap * 100 + 1;
                    const end = (chap + 1) * 100;
                    const activeChap = Math.floor(stagePage / 5) === chap;
                    return (
                      <button
                        key={chap}
                        type="button"
                        onClick={() => setStagePage(chap * 5)}
                        className={`rounded-lg border py-1 text-[10px] font-extrabold tabular-nums transition-colors ${
                          activeChap
                            ? 'border-[#E5C17B] bg-[#E5C17B]/25 text-[#FFF4DC]'
                            : 'border-white/10 bg-[#09131A] text-[#F4EFE6]/55 hover:border-[#E5C17B]/40'
                        }`}
                      >
                        {start}-{end}
                      </button>
                    );
                  })}
                </div>

                {/* Sub-page Tabs (20 stages per page) */}
                <div className="mb-2 grid grid-cols-5 gap-1">
                  {[0, 1, 2, 3, 4].map((sub) => {
                    const chapBase = Math.floor(stagePage / 5) * 5;
                    const pg = chapBase + sub;
                    const pStart = pg * 20 + 1;
                    const pEnd = pStart + 19;
                    const activePg = stagePage === pg;
                    return (
                      <button
                        key={pg}
                        type="button"
                        onClick={() => setStagePage(pg)}
                        className={`rounded-md border py-0.5 text-[9.5px] font-bold tabular-nums transition-colors ${
                          activePg
                            ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#BAE6FD]'
                            : 'border-white/10 bg-[#0A141C] text-[#F4EFE6]/50 hover:text-[#F4EFE6]'
                        }`}
                      >
                        {pStart}-{pEnd}
                      </button>
                    );
                  })}
                </div>

                {/* 20 Stage Buttons Grid with unique Boss (★) & Golden (◆) indicators */}
                <div className="grid grid-cols-5 gap-1.5">
                  {Array.from({ length: 20 }, (_, idx) => stagePage * 20 + idx + 1).map((lvl) => {
                    const unlocked = lvl <= safeUnlocked;
                    const active = selectedLevel === lvl;
                    const isBossLvl = lvl % 10 === 0;
                    const isBonusLvl = !isBossLvl && lvl % 7 === 0;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => setSelectedLevel(lvl)}
                        className={`relative flex h-9 items-center justify-center gap-0.5 rounded-xl border text-[11px] font-extrabold tabular-nums transition-all ${
                          active
                            ? 'scale-105 border-[#FFF4DC] bg-gradient-to-b from-[#F5D793] to-[#C89B49] text-[#0B161E] shadow-lg'
                            : unlocked
                            ? isBossLvl
                              ? 'border-[#EF4444]/60 bg-[#3B1014] text-[#FCA5A5] hover:border-[#F87171]'
                              : isBonusLvl
                              ? 'border-[#FACC15]/60 bg-[#2C2108] text-[#FDE047] hover:border-[#FACC15]'
                              : 'border-[#E5C17B]/40 bg-[#132634] text-[#F4EFE6] hover:border-[#E5C17B]'
                            : 'cursor-not-allowed border-white/10 bg-[#09131A] text-[#F4EFE6]/25'
                        }`}
                      >
                        {unlocked ? <span>{isBossLvl ? `★${lvl}` : isBonusLvl ? `◆${lvl}` : lvl}</span> : <Lock className="h-3 w-3" />}
                      </button>
                    );
                  })}
                </div>

                {/* Live Unique Stage Blueprint Preview Card */}
                {(() => {
                  const bp = getStageBlueprint(game.id, selectedLevel);
                  return (
                    <div
                      className="mt-3 rounded-xl border p-2.5 text-right"
                      style={{
                        borderColor: `${bp.palette.accent}66`,
                        background: `linear-gradient(135deg, ${bp.palette.bgMid}, ${bp.palette.bgTop})`,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
                        <span style={{ color: bp.palette.accent }}>
                          {bp.isBoss ? '★ ' : bp.isBonus ? '◆ ' : ''}{bp.chapterName} · {bp.palette.name}
                        </span>
                        <span className="rounded-md bg-black/40 px-1.5 py-0.5 text-[9.5px] text-white/80 tabular-nums">{bp.stageCode}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-white/90">
                        <span className="rounded-md bg-white/10 px-1.5 py-0.5">{bp.modifierLabel}</span>
                        <span className="rounded-md bg-white/10 px-1.5 py-0.5 tabular-nums">سرعة ×{bp.speedMult.toFixed(2)}</span>
                        <span className="rounded-md bg-white/10 px-1.5 py-0.5 tabular-nums">جاذبية ×{bp.gravityScale}</span>
                        <span className="rounded-md bg-white/10 px-1.5 py-0.5 tabular-nums">هدف: {bp.targetCount}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Primary Start Button */}
              <button
                type="button"
                onClick={() => startGame(selectedLevel)}
                className="mt-5 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#F7DB9C] via-[#E5C17B] to-[#C89B49] text-base font-extrabold text-[#0B161E] shadow-[0_8px_24px_rgba(229,193,123,0.35)] transition-transform hover:brightness-105 active:scale-95"
              >
                <Play className="h-5 w-5 fill-[#0B161E]" />
                <span>ابدأ اللعب — المرحلة {selectedLevel}</span>
              </button>

              <button
                type="button"
                onClick={onBack}
                className="mt-2.5 flex min-h-[38px] w-full items-center justify-center rounded-xl text-xs font-bold text-[#F4EFE6]/65 hover:bg-white/5 hover:text-[#F4EFE6]"
              >
                العودة إلى كل الألعاب (100)
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Non-overlapping objective & control strip — wraps cleanly on mobile */}
      {hasStarted && !finishState && (
        showGoal ? (
          <footer className="z-20 flex shrink-0 items-center justify-between gap-2 border-t border-[#E5C17B]/15 bg-[#081219]/95 px-2.5 py-1.5 sm:px-5 sm:py-2">
            <div className="min-w-0 flex-1 whitespace-normal break-words text-center text-[11px] leading-snug sm:text-xs">
              {(() => {
                const bp = getStageBlueprint(game.id, selectedLevel);
                return (
                  <span className="font-bold" style={{ color: bp.palette.accent }}>
                    م{selectedLevel} · {bp.palette.name} ({bp.modifierLabel}) · {game.goal}
                  </span>
                );
              })()}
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
            {finishState.unlockedNext && (
              <div className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[#34D399]/15 px-2.5 py-1 text-[11px] font-extrabold text-[#34D399]">
                <Trophy className="h-3.5 w-3.5" />
                <span>تم فتح المرحلة {finishState.unlockedNext}!</span>
              </div>
            )}
            {finishState.subtitle && <p className="mt-1.5 text-sm text-[#F4EFE6]/75">{finishState.subtitle}</p>}
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#E5C17B]/15 bg-[#0B161E]/75 p-3.5">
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
              <button type="button" onClick={restart} className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#E5C17B] text-sm font-extrabold text-[#0B161E] active:scale-95">
                <RotateCcw className="h-4 w-4" />
                <span>إعادة المرحلة {selectedLevel}</span>
              </button>
              <button type="button" onClick={nextGame} className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5C17B]/25 bg-[#162936] text-sm font-semibold text-[#F4EFE6] hover:bg-[#1E3646]">
                <span>اللعبة التالية</span>
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button type="button" onClick={onBack} className="flex min-h-[42px] w-full items-center justify-center rounded-xl text-xs font-semibold text-[#F4EFE6]/70 hover:bg-white/5 hover:text-[#F4EFE6]">
                كل الألعاب (100)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

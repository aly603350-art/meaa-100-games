export type Difficulty = 'normal' | 'hard' | 'pro';

export type GameCategory =
  | 'sports'
  | 'action'
  | 'skill'
  | 'numbers'
  | 'puzzle'
  | 'classic';

export type EngineId =
  | 'crystalBubble'
  | 'knifeThrowMaster'
  | 'crownGrabParty'
  | 'diamondDrill'
  | 'balls'
  | 'breakout'
  | 'snake'
  | 'catcher'
  | 'pinball'
  | 'plinko'
  | 'gravityFlip'
  | 'orbitDash'
  | 'slicer'
  | 'towerDefend'
  | 'flappy'
  | 'pong'
  | 'laneRace'
  | 'runner'
  | 'invaders'
  | 'ringLock'
  | 'stacker'
  | 'lander'
  | 'doodleJump'
  | 'airHockey'
  | 'grid100'
  | 'knightTour'
  | 'race100'
  | 'merge2048'
  | 'math'
  | 'schulte'
  | 'miniSudoku'
  | 'sumTarget'
  | 'memory'
  | 'mines'
  | 'lights'
  | 'sliding'
  | 'simon'
  | 'stroop'
  | 'tictactoe'
  | 'connect4'
  | 'rps'
  | 'guess'
  | 'dice'
  | 'codeBreaker'
  // 10 Brand-New Ultra-Realistic & Multiplayer Games (41–50)
  | 'billiards'
  | 'penalty'
  | 'bowling'
  | 'miniGolf'
  | 'archery'
  | 'basketball'
  | 'darts'
  | 'tankDuel'
  | 'sumoArena'
  | 'partyReflex'
  // 8 Brand-New High-Graphics Featured Games (51–58)
  | 'railDash'
  | 'blockWorld'
  | 'ringWrestling'
  | 'soccerMatch'
  | 'frontlineWar'
  | 'snakesLadders'
  | 'familyLudo'
  | 'wouldYouRather'
  // 6 Brand-New High-Octane Realistic Action Games (replacing #23, #24, #26, #27, #28, #38)
  | 'driftRacer'
  | 'helicopterStrike'
  | 'jetFighter'
  | 'zombieSiege'
  | 'speedBoat'
  | 'boxingChampion'
  // 25 Brand-New High-Graphics Ultra Action/Racing/Combat/Adventure/Sports Games
  | 'motoHighway'
  | 'rallyDunes'
  | 'f1Apex'
  | 'policeChase'
  | 'monsterCrush'
  | 'snowSki'
  | 'sniperElite'
  | 'mechArena'
  | 'ninjaBlade'
  | 'pirateCannons'
  | 'wildWestDuel'
  | 'gladiatorArena'
  | 'tankBattalion'
  | 'alienInvasion'
  | 'spaceAsteroid'
  | 'sharkHunt'
  | 'dragonFlight'
  | 'parkourRun'
  | 'parachuteDrop'
  | 'volleyballMatch'
  | 'tennisMaster'
  | 'hockeyShootout'
  | 'karateTournament'
  | 'skyDunk'
  | 'brawlArena'
  // Engine v2.0 + 20 Brand-New Completely Distinct Games (15 replacement + 59–78)
  | 'droneTunnel'
  | 'grapplingHook'
  | 'bombSquad'
  | 'laserBounce'
  | 'turretRail'
  | 'wreckingBall'
  | 'lavaFloorEscape'
  | 'meteorShield'
  | 'penaltyKeeper'
  | 'tableFootball'
  | 'baseballHomeRun'
  | 'golfDrive'
  | 'boxingBag'
  | 'skiJump'
  | 'curlingIce'
  | 'dominoChain'
  | 'castleSiege'
  | 'fishingMaster'
  | 'subwaySwitch'
  | 'memoryDuel'
  | 'captureFlag'
  // 7 Ultra-High-Graphics Replacements (#9, #22, #32, #33, #43, #45, #47)
  | 'cyberDroneRace'
  | 'submarineAbyss'
  | 'volcanoHeliRescue'
  | 'hoverboardSky'
  | 'snookerMaster'
  | 'archeryWindPro'
  | 'freeThrowArena'
  // 22 Brand-New Completely Distinct Games (#79–#100)
  | 'gravityMaze'
  | 'asteroidMiner'
  | 'rhythmBlade'
  | 'craneStackPro'
  | 'shieldWall'
  | 'magmaBridge'
  | 'stealthLaser'
  | 'orbitalSling'
  | 'cyclingSprint'
  | 'rowingRegatta'
  | 'fencingDuel'
  | 'weightLiftPro'
  | 'discThrow'
  | 'waterPoloStrike'
  | 'dartboard301'
  | 'pipeFlow'
  | 'safeCracker'
  | 'trafficDirector'
  | 'alchemyMatch'
  | 'sheepHerder'
  | 'solarBalance'
  | 'grandMasterChess'
  // 22 Brand-New Ultra-Distinct Replacement Games (#63, #68-71, #73-74, #77, #79-80, #83-84, #86, #89-93, #95-97, #99)
  | 'ironDomeDefense'
  | 'joustKnightDuel'
  | 'krakenTentacle'
  | 'portalStrike'
  | 'helixDestroyer'
  | 'neonPathDraw'
  | 'prismSerpent'
  | 'pendulumJump'
  | 'hurdleDashPro'
  | 'cricketBlitz'
  | 'bicycleKickPro'
  | 'megaWaveSurf'
  | 'spearOlympiad'
  | 'rapidsKayak'
  | 'badmintonSmash'
  | 'sandboardDunes'
  | 'handballBlitz'
  | 'skeetClayShoot'
  | 'hexTerritoryDuel'
  | 'magnetBlocks'
  | 'ropeCutGold'
  | 'hexPulsePuzzle';

export interface GameDef {
  id: number; // 1..100 (EXACTLY 100 unique games — zero duplicates!)
  title: string;
  subtitle: string;
  goal: string; // Crystal-clear 1-line objective in Arabic
  category: GameCategory;
  engine: EngineId;
  accent: string;
  symbol: string;
  hint: string;
  scoreLabel: string;
  players?: '1' | '1-2' | '2-4';
  lowerIsBetter?: boolean;
  isNew?: boolean;
  isRealistic?: boolean;
}

export interface CategoryMeta {
  id: GameCategory | 'all' | 'multiplayer' | 'favorites';
  label: string;
  accent: string;
}

export interface HubStats {
  scores: Record<number, number>;
  levels: Record<number, number>; // Highest unlocked stage per game (1..500)
  favorites: number[];
  recent: number[];
  muted: boolean;
  difficulty: Difficulty;
}

export interface GameRuntimeProps {
  game: GameDef;
  bestScore: number;
  resetSignal: number;
  difficulty: Difficulty;
  level?: number;
  onScoreChange: (score: number) => void;
  onFinish: (result: { won: boolean; score: number; subtitle?: string }) => void;
}

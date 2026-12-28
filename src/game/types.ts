export type GameMode = 'balls' | 'grid' | 'race';

export type GameScreen = 'title' | 'playing' | 'paused' | 'gameover' | 'victory';

export type RaceDifficulty = 'easy' | 'medium' | 'smart';

export interface BallsHudSnapshot {
  score: number;
  bestScore: number;
  ballsRemaining: number;
  ballsActive: number;
  level: number;
  levelProgress: number; // 0..1
  streak: number;
  maxStreak: number;
  multiplier: number;
  caughtTotal: number;
  isGateOpen: boolean;
}

export interface GridHudSnapshot {
  current: number;
  bestNumber: number;
  validCount: number;
  undoCount: number;
  hintsUsed: number;
}

export interface RaceHudSnapshot {
  total: number;
  turn: 'player' | 'bot';
  difficulty: RaceDifficulty;
  playerWins: number;
  botWins: number;
  streak: number;
}

export interface SavedStats {
  ballsBest: number;
  ballsBestLevel: number;
  gridBest: number;
  gridWins: number;
  raceWins: number;
  raceLosses: number;
  raceStreak: number;
  raceDifficulty: RaceDifficulty;
  muted: boolean;
  lastMode: GameMode;
}

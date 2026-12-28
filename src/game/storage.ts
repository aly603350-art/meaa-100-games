import { GameMode, RaceDifficulty, SavedStats } from './types';

const STORAGE_KEY = 'mia_100_game_stats_v1';

const DEFAULT_STATS: SavedStats = {
  ballsBest: 0,
  ballsBestLevel: 1,
  gridBest: 0,
  gridWins: 0,
  raceWins: 0,
  raceLosses: 0,
  raceStreak: 0,
  raceDifficulty: 'medium',
  muted: false,
  lastMode: 'balls',
};

export function loadStats(): SavedStats {
  if (typeof window === 'undefined') return { ...DEFAULT_STATS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATS };
    const parsed = JSON.parse(raw) as Partial<SavedStats>;
    const validModes: GameMode[] = ['balls', 'grid', 'race'];
    const validDiffs: RaceDifficulty[] = ['easy', 'medium', 'smart'];
    return {
      ballsBest: typeof parsed.ballsBest === 'number' && Number.isFinite(parsed.ballsBest) ? Math.max(0, Math.floor(parsed.ballsBest)) : 0,
      ballsBestLevel: typeof parsed.ballsBestLevel === 'number' && Number.isFinite(parsed.ballsBestLevel) ? Math.max(1, Math.floor(parsed.ballsBestLevel)) : 1,
      gridBest: typeof parsed.gridBest === 'number' && Number.isFinite(parsed.gridBest) ? Math.min(100, Math.max(0, Math.floor(parsed.gridBest))) : 0,
      gridWins: typeof parsed.gridWins === 'number' && Number.isFinite(parsed.gridWins) ? Math.max(0, Math.floor(parsed.gridWins)) : 0,
      raceWins: typeof parsed.raceWins === 'number' && Number.isFinite(parsed.raceWins) ? Math.max(0, Math.floor(parsed.raceWins)) : 0,
      raceLosses: typeof parsed.raceLosses === 'number' && Number.isFinite(parsed.raceLosses) ? Math.max(0, Math.floor(parsed.raceLosses)) : 0,
      raceStreak: typeof parsed.raceStreak === 'number' && Number.isFinite(parsed.raceStreak) ? Math.max(0, Math.floor(parsed.raceStreak)) : 0,
      raceDifficulty: validDiffs.includes(parsed.raceDifficulty as RaceDifficulty) ? (parsed.raceDifficulty as RaceDifficulty) : 'medium',
      muted: Boolean(parsed.muted),
      lastMode: validModes.includes(parsed.lastMode as GameMode) ? (parsed.lastMode as GameMode) : 'balls',
    };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function saveStats(stats: SavedStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota or private-mode failures cleanly
  }
}

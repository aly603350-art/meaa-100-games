import { Difficulty, HubStats } from './types';

const HUB_KEY = 'mia_100_arcade_hub_v1';

const DEFAULT_HUB: HubStats = {
  scores: {},
  levels: {},
  sessions: {},
  favorites: [],
  recent: [],
  muted: false,
  difficulty: 'normal',
};

const isDiff = (v: unknown): v is Difficulty => v === 'normal' || v === 'hard' || v === 'pro';

export function loadHubStats(): HubStats {
  if (typeof window === 'undefined') return { ...DEFAULT_HUB };
  try {
    const raw = window.localStorage.getItem(HUB_KEY);
    if (!raw) return { ...DEFAULT_HUB };
    const parsed = JSON.parse(raw) as Partial<HubStats>;
    const rawLevels = parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {};
    const clampedLevels: Record<number, number> = {};
    for (const [k, v] of Object.entries(rawLevels)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        clampedLevels[Number(k)] = Math.max(1, Math.min(100, Math.floor(v)));
      }
    }
    const rawSessions = parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {};
    const cleanSessions: HubStats['sessions'] = {};
    for (const [k, v] of Object.entries(rawSessions)) {
      if (v && typeof v === 'object' && typeof (v as { level?: unknown }).level === 'number') {
        const s = v as { level: number; remainingSec?: number; bonusScore?: number; score?: number; combo?: number; updatedAt?: number };
        cleanSessions[Number(k)] = {
          level: Math.max(1, Math.min(100, Math.floor(s.level))),
          remainingSec: Math.max(1, Math.min(60, Math.floor(s.remainingSec ?? 60))),
          bonusScore: Math.max(0, Math.floor(s.bonusScore ?? 0)),
          score: Math.max(0, Math.floor(s.score ?? 0)),
          combo: Math.max(0, Math.floor(s.combo ?? 0)),
          updatedAt: typeof s.updatedAt === 'number' ? s.updatedAt : Date.now(),
        };
      }
    }
    return {
      scores: parsed.scores && typeof parsed.scores === 'object' ? parsed.scores : {},
      levels: clampedLevels,
      sessions: cleanSessions,
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites.filter((x) => typeof x === 'number') : [],
      recent: Array.isArray(parsed.recent) ? parsed.recent.filter((x) => typeof x === 'number').slice(0, 12) : [],
      muted: Boolean(parsed.muted),
      difficulty: isDiff(parsed.difficulty) ? parsed.difficulty : 'normal',
    };
  } catch {
    return { ...DEFAULT_HUB };
  }
}

let pendingStats: HubStats | null = null;
let flushTimer: number | null = null;

function flushHubStats(): void {
  if (typeof window === 'undefined' || !pendingStats) return;
  const toWrite = pendingStats;
  pendingStats = null;
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
  try {
    window.localStorage.setItem(HUB_KEY, JSON.stringify(toWrite));
  } catch {
    // Ignore storage errors gracefully
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushHubStats);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushHubStats();
  });
}

export function saveHubStats(stats: HubStats): void {
  if (typeof window === 'undefined') return;
  pendingStats = stats;
  if (flushTimer !== null) return;
  flushTimer = window.setTimeout(flushHubStats, 120);
}

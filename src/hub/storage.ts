import { Difficulty, HubStats } from './types';

const HUB_KEY = 'mia_100_arcade_hub_v1';

const DEFAULT_HUB: HubStats = {
  scores: {},
  levels: {},
  favorites: [],
  recent: [],
  muted: false,
  difficulty: 'hard', // Default to engaging challenge so games never feel too easy!
};

const isDiff = (v: unknown): v is Difficulty => v === 'normal' || v === 'hard' || v === 'pro';

export function loadHubStats(): HubStats {
  if (typeof window === 'undefined') return { ...DEFAULT_HUB };
  try {
    const raw = window.localStorage.getItem(HUB_KEY);
    if (!raw) return { ...DEFAULT_HUB };
    const parsed = JSON.parse(raw) as Partial<HubStats>;
    return {
      scores: parsed.scores && typeof parsed.scores === 'object' ? parsed.scores : {},
      levels: parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites.filter((x) => typeof x === 'number') : [],
      recent: Array.isArray(parsed.recent) ? parsed.recent.filter((x) => typeof x === 'number').slice(0, 12) : [],
      muted: Boolean(parsed.muted),
      difficulty: isDiff(parsed.difficulty) ? parsed.difficulty : 'hard',
    };
  } catch {
    return { ...DEFAULT_HUB };
  }
}

export function saveHubStats(stats: HubStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HUB_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage errors gracefully
  }
}

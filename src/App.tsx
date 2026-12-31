import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GameHost } from './components/GameHost';
import { GameHub } from './components/GameHub';
import { MAX_GAME_LEVEL } from './game/realEngine';
import { soundEngine } from './game/sound';
import { GAMES_CATALOG } from './hub/catalog';
import { loadHubStats, saveHubStats } from './hub/storage';
import { Difficulty, GameCategory, GameDef, GameSession, HubStats } from './hub/types';

export default function App() {
  const [stats, setStats] = useState<HubStats>(() => {
    const loaded = loadHubStats();
    soundEngine.setMuted(loaded.muted);
    return loaded;
  });
  const [activeGameId, setActiveGameId] = useState<number | null>(null);
  // Preserve Hub filter, search & exact scroll position when entering & exiting any game
  const [hubCategory, setHubCategory] = useState<GameCategory | 'all' | 'multiplayer' | 'favorites'>('all');
  const [hubQuery, setHubQuery] = useState('');
  const hubScrollYRef = useRef(0);

  const persist = useCallback((updater: (prev: HubStats) => HubStats) => {
    setStats((prev) => {
      const next = updater(prev);
      saveHubStats(next);
      return next;
    });
  }, []);

  const activeGame = activeGameId !== null
    ? GAMES_CATALOG.find((g) => g.id === activeGameId) ?? null
    : null;

  const handleSelectGame = useCallback(
    (game: GameDef) => {
      hubScrollYRef.current = window.scrollY || document.documentElement.scrollTop || 0;
      soundEngine.unlock();
      soundEngine.tick(true);
      setActiveGameId(game.id);
      persist((prev) => ({
        ...prev,
        recent: [game.id, ...prev.recent.filter((id) => id !== game.id)].slice(0, 12),
      }));
    },
    [persist]
  );

  // Restore exact hub scroll position when returning from a game
  useLayoutEffect(() => {
    if (activeGameId === null) {
      const y = hubScrollYRef.current;
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: y, behavior: 'auto' });
      });
    }
  }, [activeGameId]);

  const handleToggleFavorite = useCallback(
    (id: number) => {
      soundEngine.unlock();
      soundEngine.tick(true);
      persist((prev) => {
        const exists = prev.favorites.includes(id);
        return {
          ...prev,
          favorites: exists
            ? prev.favorites.filter((x) => x !== id)
            : [...prev.favorites, id],
        };
      });
    },
    [persist]
  );

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    const nextMuted = !stats.muted;
    soundEngine.setMuted(nextMuted);
    if (!nextMuted) soundEngine.tick(true);
    persist((prev) => ({ ...prev, muted: nextMuted }));
  }, [stats.muted, persist]);

  const handleChangeDifficulty = useCallback(
    (difficulty: Difficulty) => {
      soundEngine.unlock();
      soundEngine.tick(true);
      persist((prev) => ({ ...prev, difficulty }));
    },
    [persist]
  );

  const handleRecordScore = useCallback(
    (game: GameDef, score: number) => {
      if (score <= 0 && !game.lowerIsBetter) return;
      persist((prev) => {
        const current = prev.scores[game.id];
        const better =
          current === undefined
            ? true
            : game.lowerIsBetter
            ? score < current
            : score > current;
        if (!better) return prev;
        return {
          ...prev,
          scores: { ...prev.scores, [game.id]: score },
        };
      });
    },
    [persist]
  );

  const handleUnlockLevel = useCallback(
    (game: GameDef, nextLevel: number) => {
      const clamped = Math.max(1, Math.min(MAX_GAME_LEVEL, nextLevel));
      persist((prev) => {
        const curr = prev.levels[game.id] ?? 1;
        if (clamped <= curr) return prev;
        return {
          ...prev,
          levels: { ...prev.levels, [game.id]: clamped },
        };
      });
    },
    [persist]
  );

  const handleSaveSession = useCallback(
    (gameId: number, session: GameSession) => {
      persist((prev) => ({
        ...prev,
        sessions: { ...(prev.sessions ?? {}), [gameId]: session },
      }));
    },
    [persist]
  );

  const handleClearSession = useCallback(
    (gameId: number) => {
      persist((prev) => {
        if (!prev.sessions || !(gameId in prev.sessions)) return prev;
        const nextSessions = { ...prev.sessions };
        delete nextSessions[gameId];
        return { ...prev, sessions: nextSessions };
      });
    },
    [persist]
  );

  const handleNextGame = useCallback(() => {
    if (!activeGame) return;
    const idx = GAMES_CATALOG.findIndex((g) => g.id === activeGame.id);
    const next = GAMES_CATALOG[(idx + 1) % GAMES_CATALOG.length];
    if (next) handleSelectGame(next);
  }, [activeGame, handleSelectGame]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeGameId !== null) {
        setActiveGameId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeGameId]);

  return (
    <>
      <div className={activeGame ? 'hidden' : 'block'} aria-hidden={Boolean(activeGame)}>
        <GameHub
          stats={stats}
          category={hubCategory}
          query={hubQuery}
          onChangeCategory={setHubCategory}
          onChangeQuery={setHubQuery}
          onSelectGame={handleSelectGame}
          onToggleFavorite={handleToggleFavorite}
          onToggleMute={handleToggleMute}
          onChangeDifficulty={handleChangeDifficulty}
        />
      </div>
      {activeGame && (
        <GameHost
          key={activeGame.id}
          game={activeGame}
          bestScore={stats.scores[activeGame.id] ?? 0}
          unlockedLevel={stats.levels[activeGame.id] ?? 1}
          savedSession={stats.sessions?.[activeGame.id]}
          isFavorite={stats.favorites.includes(activeGame.id)}
          muted={stats.muted}
          difficulty={stats.difficulty}
          onChangeDifficulty={handleChangeDifficulty}
          onToggleFavorite={() => handleToggleFavorite(activeGame.id)}
          onToggleMute={handleToggleMute}
          onBack={() => setActiveGameId(null)}
          onNext={handleNextGame}
          onRecordScore={handleRecordScore}
          onUnlockLevel={handleUnlockLevel}
          onSaveSession={handleSaveSession}
          onClearSession={handleClearSession}
        />
      )}
    </>
  );
}

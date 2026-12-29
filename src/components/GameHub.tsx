import React, { useMemo, useState } from 'react';
import { Check, Copy, Flame, Instagram, Search, Shuffle, Star, Users, Volume2, VolumeX } from 'lucide-react';
import catActionImg from '../assets/images/cat_action_1798444927551.jpg';
import catClassicImg from '../assets/images/cat_classic_1798444928973.jpg';
import catNumbersImg from '../assets/images/cat_numbers_1798444927970.jpg';
import catPuzzleImg from '../assets/images/cat_puzzle_1798444928320.jpg';
import catSkillImg from '../assets/images/cat_skill_1798444927506.jpg';
import featBlockImg from '../assets/images/feat_block_world_1798450591888.jpg';
import featMultiImg from '../assets/images/feat_multi_1798444944734.jpg';
import featRailImg from '../assets/images/feat_rail_dash_1798450592314.jpg';
import featRingImg from '../assets/images/feat_ring_arena_1798450592862.jpg';
import featSoccerImg from '../assets/images/feat_soccer_war_1798450593200.jpg';
import appIconImg from '../assets/images/ludo_iraq_avatar_clean.jpg';
import heroImg from '../assets/images/arrab_hero_1798453770134.jpg';
import { CATEGORIES, CATEGORY_LABELS, DIFFICULTY_META, GAMES_CATALOG } from '../hub/catalog';
import { Difficulty, GameCategory, GameDef, HubStats } from '../hub/types';
import { PWAInstallButton } from './PWAInstallButton';

interface GameHubProps {
  stats: HubStats;
  onSelectGame: (game: GameDef) => void;
  onToggleFavorite: (id: number) => void;
  onToggleMute: () => void;
  onChangeDifficulty: (d: Difficulty) => void;
}

const CAT_BANNER: Array<{ id: GameCategory | 'multiplayer' | 'favorites'; title: string; sub: string; img: string }> = [
  { id: 'action', title: 'أكشن وقتال', sub: 'درون FPV · غواصة · إنقاذ · ليزر', img: catActionImg },
  { id: 'sports', title: 'رياضة وواقعية', sub: 'سنوكر · قوس · سلة · مبارزة · دارتس', img: catSkillImg },
  { id: 'multiplayer', title: 'جماعية (2–4)', sub: 'دبابات · سومو · قنبلة · لودو', img: featMultiImg },
  { id: 'skill', title: 'مهارة وسرعة', sub: 'تزلج سماء · متاهة · إيقاع · مرور', img: catPuzzleImg },
  { id: 'classic', title: 'لوح وكلاسيكيات', sub: 'شطرنج ملكي · لودو · حية ودرج', img: catClassicImg },
  { id: 'favorites', title: 'المفضلة', sub: 'ألعابك المميزة بسرعة', img: catNumbersImg },
];

export const GameHub: React.FC<GameHubProps> = ({
  stats,
  onSelectGame,
  onToggleFavorite,
  onToggleMute,
  onChangeDifficulty,
}) => {
  const [category, setCategory] = useState<GameCategory | 'all' | 'multiplayer' | 'favorites'>('all');
  const [query, setQuery] = useState('');
  const [copiedSupport, setCopiedSupport] = useState(false);

  const handleCopySupport = () => {
    try {
      navigator.clipboard?.writeText('l_1931_l');
      setCopiedSupport(true);
      window.setTimeout(() => setCopiedSupport(false), 1800);
    } catch {
      setCopiedSupport(true);
      window.setTimeout(() => setCopiedSupport(false), 1800);
    }
  };

  const playedCount = Object.keys(stats.scores).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GAMES_CATALOG.filter((g) => {
      if (category === 'favorites' && !stats.favorites.includes(g.id)) return false;
      if (category === 'multiplayer' && (!g.players || g.players === '1')) return false;
      if (category !== 'all' && category !== 'favorites' && category !== 'multiplayer' && g.category !== category) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        g.goal.toLowerCase().includes(q) ||
        String(g.id) === q ||
        String(g.id).includes(q)
      );
    });
  }, [category, query, stats.favorites]);

  const realisticNew = useMemo(
    () => GAMES_CATALOG.filter((g) => g.isNew),
    []
  );

  const recentGames = useMemo(
    () =>
      stats.recent
        .map((id) => GAMES_CATALOG.find((g) => g.id === id))
        .filter((g): g is GameDef => Boolean(g))
        .slice(0, 6),
    [stats.recent]
  );

  const pickRandom = () => {
    const pool = filtered.length > 0 ? filtered : GAMES_CATALOG;
    onSelectGame(pool[Math.floor(Math.random() * pool.length)]);
  };

  return (
    <div className="felt-surface min-h-[100dvh] w-full overflow-y-auto">
      {/* Compact Sticky Top Header */}
      <header className="sticky top-0 z-20 border-b border-[#E5C17B]/18 bg-[#081219]/92 px-4 py-3 backdrop-blur-sm sm:px-6">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3">
          <div className="flex shrink-0 items-center gap-2.5 whitespace-nowrap">
            <img
              src={appIconImg}
              alt="لودو العراق"
              className="h-9 w-9 rounded-xl border border-[#E5C17B]/55 object-cover shadow-md"
            />
            <h1 className="text-base font-extrabold tracking-tight text-[#E5C17B] sm:text-lg">لودو العراق</h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={pickRandom}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#E5C17B] px-3.5 text-xs font-extrabold text-[#0B161E] transition-transform hover:bg-[#EDD095] active:scale-95"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>لعبة عشوائية</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={stats.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5C17B]/20 bg-[#152631] text-[#F4EFE6] hover:border-[#E5C17B]/50"
            >
              {stats.muted ? <VolumeX className="h-4 w-4 text-[#E05A47]" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 pt-5 pb-16 sm:px-6">
        {/* Luxury Photorealistic Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-[#E5C17B]/25 bg-[#081117] shadow-2xl">
          <img
            src={heroImg}
            alt="لودو العراق — عالم الألعاب الحركية والواقعية"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-l from-[#071016]/95 via-[#071016]/72 to-[#071016]/25" />
          <div className="relative flex min-h-[245px] flex-col justify-between gap-4 p-4 sm:min-h-[275px] sm:p-7">
            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <h2 className="text-2xl font-extrabold leading-tight text-[#F4EFE6] sm:text-4xl">
                  لودو العراق
                  <span className="block text-[#E5C17B]">100 لعبة مختلفة · 500 مرحلة لكل لعبة</span>
                </h2>
                <p className="mt-2 text-xs font-medium text-[#F4EFE6]/85 sm:text-sm tabular-nums">
                  {GAMES_CATALOG.length} لعبة فريدة بدون تكرار · لعبت {playedCount}/{GAMES_CATALOG.length} · 50,000 مرحلة · أوفلاين 100%
                </p>
              </div>

              {/* Instagram Support Account Card (Top-Left in RTL, exact user-marked spot) */}
              <div className="w-[144px] shrink-0 rounded-2xl border border-[#F97316]/60 bg-[#071016]/85 px-2 py-2 text-center shadow-lg backdrop-blur-md sm:w-auto sm:max-w-[235px] sm:px-3.5 sm:py-2.5">
                <div className="flex flex-col items-center gap-1 text-[10px] font-bold leading-snug text-[#F4EFE6]/95 sm:flex-row sm:justify-center sm:gap-1.5 sm:text-[11px]">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white">
                    <Instagram className="h-3 w-3" />
                  </span>
                  <span>حساب فريق الدعم في الانستجرام</span>
                </div>
                <div className="mt-1.5 flex items-center justify-center gap-1">
                  <a
                    href="https://instagram.com/l_1931_l"
                    target="_blank"
                    rel="noopener noreferrer"
                    dir="ltr"
                    className="rounded-lg bg-[#E5C17B]/18 px-2 py-0.5 text-[11px] font-extrabold tracking-wide text-[#E5C17B] transition-colors hover:bg-[#E5C17B]/30 sm:text-xs"
                  >
                    l_1931_l
                  </a>
                  <button
                    type="button"
                    onClick={handleCopySupport}
                    aria-label="نسخ معرف الانستجرام"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#E5C17B]/30 bg-[#10202A] text-[#F4EFE6]/80 hover:border-[#E5C17B] hover:text-[#E5C17B]"
                  >
                    {copiedSupport ? <Check className="h-3 w-3 text-[#34D399]" /> : <Copy className="h-3 w-3" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Global Difficulty Bar + Install Button */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F4EFE6]/85">
                  <Flame className="h-3.5 w-3.5 text-[#E5C17B]" />
                  مستوى التحدي:
                </span>
                <div className="flex items-center gap-1 rounded-xl border border-[#E5C17B]/25 bg-[#081219]/85 p-1 backdrop-blur-sm">
                  {(['normal', 'hard', 'pro'] as Difficulty[]).map((d) => {
                    const active = stats.difficulty === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => onChangeDifficulty(d)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition-colors sm:px-3 ${
                          active
                            ? 'bg-[#E5C17B] text-[#0B161E]'
                            : 'text-[#F4EFE6]/75 hover:text-[#F4EFE6]'
                        }`}
                      >
                        {DIFFICULTY_META[d].label} ({DIFFICULTY_META[d].badge})
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="shrink-0">
                <PWAInstallButton />
              </div>
            </div>
          </div>
        </section>

        {/* Photorealistic Category Showcase Strip */}
        <section className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {CAT_BANNER.map((item) => {
            const active = category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCategory(active ? 'all' : item.id)}
                className={`group relative overflow-hidden rounded-2xl border text-right transition-transform active:scale-95 ${
                  active ? 'border-[#E5C17B] ring-2 ring-[#E5C17B]/35' : 'border-[#E5C17B]/18 hover:border-[#E5C17B]/50'
                }`}
              >
                <img
                  src={item.img}
                  alt={item.title}
                  className="h-24 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#060E14]/95 via-[#060E14]/55 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-2.5">
                  <div className="truncate text-xs font-extrabold text-[#F4EFE6]">{item.title}</div>
                  <div className="truncate text-[10px] text-[#E5C17B]/85">{item.sub}</div>
                </div>
              </button>
            );
          })}
        </section>

        {/* Dedicated Multiplayer Arena Showcase Banner */}
        {category === 'multiplayer' && (
          <section className="relative mt-6 overflow-hidden rounded-3xl border border-[#E5C17B]/35 bg-[#0A151D] shadow-2xl">
            <img src={featMultiImg} alt="ساحة اللعب الجماعي" className="h-36 w-full object-cover object-center sm:h-40" />
            <div className="absolute inset-0 bg-gradient-to-l from-[#071016]/95 via-[#071016]/75 to-[#071016]/30" />
            <div className="absolute inset-0 flex flex-wrap items-center justify-between gap-3 p-5 sm:px-7">
              <div>
                <h3 className="text-xl font-extrabold text-[#F4EFE6] sm:text-2xl">
                  ساحة اللعب الجماعي <span className="text-[#E5C17B]">(2–4 لاعبين)</span>
                </h3>
                <p className="mt-1 text-xs text-[#F4EFE6]/80">
                  {filtered.length} لعبة محلية ممتعة على نفس الهاتف — دبابات · سومو · مصارعة · قدم · لودو · لو خيروك
                </p>
              </div>
              <button
                type="button"
                onClick={pickRandom}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#E5C17B] px-4 text-xs font-extrabold text-[#0B161E] shadow-lg transition-transform hover:bg-[#EDD095] active:scale-95"
              >
                <Users className="h-4 w-4" />
                <span>مباراة جماعية عشوائية</span>
              </button>
            </div>
          </section>
        )}

        {/* Featured 8 Brand-New High-Graphics Games Shelf (with photorealistic art!) */}
        {category === 'all' && !query && (
          <section className="mt-7">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#E5C17B]">33 لعبة جديدة ومستبدلة كلياً (500 مرحلة لكل لعبة)</h3>
              <span className="text-[11px] text-[#F4EFE6]/55">مدفع بلورات · سكاكين · تاج 2–4 · حفار · لو خيروك +1250</span>
            </div>
            <div className="mb-3 flex gap-2.5 overflow-x-auto pb-1.5">
              {GAMES_CATALOG.filter((g) => g.id >= 79 || [1, 9, 15, 22, 32, 33, 43, 45, 47, 49, 51, 58].includes(g.id)).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onSelectGame(g)}
                  className="flex min-w-[215px] shrink-0 items-center gap-3 rounded-2xl border border-[#E5C17B]/45 bg-gradient-to-br from-[#1B2E3A] to-[#0B151D] p-3 text-right shadow-md transition-transform hover:-translate-y-0.5 hover:border-[#E5C17B]"
                >
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl font-extrabold text-[#0B161E] shadow"
                    style={{ background: `radial-gradient(circle at 30% 25%, #FFFFFF, ${g.accent} 48%, ${g.accent})` }}
                  >
                    {g.symbol}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-[#F4EFE6]">{g.title}</div>
                    <div className="mt-0.5 text-[10px] font-bold text-[#34D399]">
                      {[1, 9, 15, 22, 32, 33, 43, 45, 47, 49, 51].includes(g.id)
                        ? 'مُستبدلة كلياً · Ultra'
                        : g.id === 58
                        ? '+1,250 سؤال فريد'
                        : 'جديدة كلياً · Ultra'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([
                { id: 51, img: featRailImg, tag: 'حفر الماس' },
                { id: 52, img: featBlockImg, tag: 'عالم حر' },
                { id: 53, img: featRingImg, tag: '1–2 لاعب' },
                { id: 54, img: featSoccerImg, tag: '1–2 لاعب' },
              ] as const).map((card) => {
                const g = GAMES_CATALOG.find((x) => x.id === card.id);
                if (!g) return null;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onSelectGame(g)}
                    className="group relative overflow-hidden rounded-2xl border border-[#E5C17B]/35 bg-[#0A151D] text-right shadow-lg transition-transform hover:-translate-y-0.5 hover:border-[#E5C17B]"
                  >
                    <img src={card.img} alt={g.title} className="h-28 w-full object-cover transition-transform duration-300 group-hover:scale-105 sm:h-32" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#060E14]/95 via-[#060E14]/45 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-2.5">
                      <div className="truncate text-xs font-extrabold text-[#F4EFE6] sm:text-sm">{g.title}</div>
                      <div className="text-[10px] font-bold text-[#E5C17B]">{card.tag} · واقعية</div>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
              {realisticNew.filter((g) => g.id >= 55).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onSelectGame(g)}
                  className="flex min-w-[215px] shrink-0 items-center gap-3 rounded-2xl border border-[#E5C17B]/30 bg-gradient-to-br from-[#142A38] to-[#0D1A23] p-3 text-right transition-transform hover:-translate-y-0.5 hover:border-[#E5C17B]/65"
                >
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl font-extrabold text-[#0B161E] shadow-md"
                    style={{ background: `radial-gradient(circle at 30% 25%, #FFFFFF, ${g.accent} 45%, ${g.accent})` }}
                  >
                    {g.symbol}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-[#F4EFE6]">{g.title}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#34D399]">
                      <span>جديدة</span>
                      {g.players && g.players !== '1' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 text-[#E5C17B]">
                            <Users className="h-2.5 w-2.5" />
                            {g.players}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Recently Played Shelf */}
        {recentGames.length > 0 && category === 'all' && !query && (
          <section className="mt-5">
            <h3 className="mb-2 text-xs font-bold text-[#F4EFE6]/75">لعبتها مؤخراً</h3>
            <div className="flex gap-2.5 overflow-x-auto pb-2">
              {recentGames.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onSelectGame(g)}
                  className="flex min-w-[168px] shrink-0 items-center gap-2.5 rounded-xl border border-[#E5C17B]/18 bg-[#122430] px-3 py-2 text-right transition-colors hover:border-[#E5C17B]/50 hover:bg-[#19303E]"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold text-[#0B161E]"
                    style={{ backgroundColor: g.accent }}
                  >
                    {g.symbol}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#F4EFE6]">{g.title}</div>
                    <div className="text-[10px] text-[#F4EFE6]/55 tabular-nums">#{String(g.id).padStart(2, '0')}</div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Search + Filter Row */}
        <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:max-w-sm">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F4EFE6]/45" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث باسم اللعبة أو رقمها (1–100)..."
              className="h-11 w-full rounded-xl border border-[#E5C17B]/20 bg-[#0D1A23] pr-10 pl-4 text-sm text-[#F4EFE6] placeholder:text-[#F4EFE6]/40 focus:border-[#E5C17B]/60 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="تصنيفات الألعاب">
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(cat.id)}
                  className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3 text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#E5C17B] text-[#0B161E]'
                      : 'border border-[#E5C17B]/15 bg-[#12222D] text-[#F4EFE6]/75 hover:border-[#E5C17B]/35 hover:text-[#F4EFE6]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* All 100 Unique Games Grid */}
        {filtered.length === 0 ? (
          <div className="mt-16 text-center text-sm text-[#F4EFE6]/55">
            {category === 'favorites'
              ? 'لم تُضف أي لعبة إلى المفضلة بعد. اضغط على النجمة بجانب أي لعبة.'
              : 'لا توجد نتائج مطابقة للبحث.'}
          </div>
        ) : (
          <section className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((game) => {
              const isFav = stats.favorites.includes(game.id);
              const best = stats.scores[game.id];
              return (
                <div
                  key={game.id}
                  className="group relative flex flex-col justify-between rounded-2xl border border-[#E5C17B]/16 bg-[#10202A] p-4 transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#E5C17B]/50 hover:bg-[#142936]"
                >
                  <button
                    type="button"
                    onClick={() => onSelectGame(game)}
                    className="flex w-full items-start gap-3 text-right focus-visible:outline-none"
                  >
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-lg font-extrabold text-[#0B161E] shadow-md"
                      style={{ background: `radial-gradient(circle at 30% 25%, #FFFFFF, ${game.accent} 48%, ${game.accent})` }}
                    >
                      {game.symbol}
                    </div>
                    <div className="min-w-0 flex-1 pl-7">
                      <div className="truncate text-sm font-extrabold text-[#F4EFE6] group-hover:text-[#FFF4DC]">
                        {game.title}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#F4EFE6]/65">
                        {game.subtitle}
                      </p>
                    </div>
                  </button>

                  {/* Favorite Star */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(game.id);
                    }}
                    aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                    className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg text-[#F4EFE6]/45 transition-colors hover:bg-white/5 hover:text-[#E5C17B]"
                  >
                    <Star className={`h-4 w-4 ${isFav ? 'fill-[#E5C17B] text-[#E5C17B]' : ''}`} />
                  </button>

                  {/* Unboxed clean metadata row */}
                  <div className="mt-3.5 flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-[11px] font-medium text-[#F4EFE6]/60 tabular-nums">
                    <span>
                      #{String(game.id).padStart(2, '0')}
                      <span className="mx-1" aria-hidden="true">·</span>
                      {CATEGORY_LABELS[game.category]}
                      <span className="mx-1" aria-hidden="true">·</span>
                      <span className="font-bold text-[#E5C17B]/90">م{stats.levels[game.id] ?? 1}/500</span>
                      {game.players && game.players !== '1' && (
                        <>
                          <span className="mx-1" aria-hidden="true">·</span>
                          <span className="font-bold text-[#38BDF8]">{game.players} لاعب</span>
                        </>
                      )}
                      {game.isNew && (
                        <>
                          <span className="mx-1" aria-hidden="true">·</span>
                          <span className="font-bold text-[#34D399]">جديدة</span>
                        </>
                      )}
                    </span>
                    <span className={best !== undefined ? 'font-bold text-[#E5C17B]' : ''}>
                      {best !== undefined ? `${game.scoreLabel}: ${best}` : 'ابدأ'}
                    </span>
                  </div>
                </div>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
};

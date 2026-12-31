import React from 'react';
import { Check, Crown, Lock, Star } from 'lucide-react';
import { getStageBlueprint } from '../game/stageBlueprints';
import { MAX_GAME_LEVEL, stageSpeedScale } from '../game/realEngine';

interface WorldMeta {
  index: number;
  name: string;
  icon: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
  pathColor: string;
}

export const SAGA_WORLDS: WorldMeta[] = [
  { index: 0, name: 'واحة الفجر', icon: '🌿', bgFrom: '#064E3B', bgTo: '#052E2B', accent: '#34D399', pathColor: '#6EE7B7' },
  { index: 1, name: 'قلعة الجليد', icon: '❄️', bgFrom: '#0C4A6E', bgTo: '#082F49', accent: '#38BDF8', pathColor: '#BAE6FD' },
  { index: 2, name: 'بركان الجمر', icon: '🌋', bgFrom: '#7C2D12', bgTo: '#450A0A', accent: '#FB923C', pathColor: '#FDBA74' },
  { index: 3, name: 'غابة النيون', icon: '⚡', bgFrom: '#3B0764', bgTo: '#0F172A', accent: '#C084FC', pathColor: '#67E8F9' },
  { index: 4, name: 'صحراء الذهب', icon: '🏜', bgFrom: '#78350F', bgTo: '#422006', accent: '#FBBF24', pathColor: '#FDE68A' },
  { index: 5, name: 'أعماق المحيط', icon: '🌊', bgFrom: '#134E4A', bgTo: '#0A192F', accent: '#2DD4BF', pathColor: '#5EEAD4' },
  { index: 6, name: 'برج السماء', icon: '☁️', bgFrom: '#1E3A8A', bgTo: '#0F172A', accent: '#93C5FD', pathColor: '#E0F2FE' },
  { index: 7, name: 'قصر العقيق', icon: '💎', bgFrom: '#831843', bgTo: '#2E1065', accent: '#F472B6', pathColor: '#FBCFE8' },
  { index: 8, name: 'وادي الرعد', icon: '🌩', bgFrom: '#312E81', bgTo: '#090D16', accent: '#FACC15', pathColor: '#C4B5FD' },
  { index: 9, name: 'العرش الملكي', icon: '👑', bgFrom: '#713F12', bgTo: '#3F0713', accent: '#F4C44E', pathColor: '#FEF08A' },
];

// Serpentine winding Saga coordinates inside a 320×272 SVG canvas (10 nodes per world)
const NODE_COORDS: Array<{ x: number; y: number }> = [
  { x: 52, y: 238 },
  { x: 132, y: 224 },
  { x: 214, y: 236 },
  { x: 274, y: 198 },
  { x: 228, y: 152 },
  { x: 138, y: 158 },
  { x: 60, y: 134 },
  { x: 96, y: 84 },
  { x: 190, y: 74 },
  { x: 264, y: 42 },
];

interface SagaStageMapProps {
  gameId: number;
  selectedLevel: number;
  unlockedLevel: number;
  onSelectLevel: (lvl: number) => void;
}

function buildCurvePath(points: Array<{ x: number; y: number }>): string {
  if (points.length < 2) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const cx = (prev.x + curr.x) / 2;
    d += ` Q ${cx} ${prev.y}, ${cx} ${(prev.y + curr.y) / 2} T ${curr.x} ${curr.y}`;
  }
  return d;
}

export const SagaStageMap: React.FC<SagaStageMapProps> = ({
  gameId,
  selectedLevel,
  unlockedLevel,
  onSelectLevel,
}) => {
  const safeUnlocked = Math.max(1, Math.min(MAX_GAME_LEVEL, unlockedLevel || 1));
  const initialWorld = Math.min(9, Math.floor((selectedLevel - 1) / 10));
  const [worldIdx, setWorldIdx] = React.useState(initialWorld);

  React.useEffect(() => {
    setWorldIdx(Math.min(9, Math.floor((selectedLevel - 1) / 10)));
  }, [selectedLevel]);

  const world = SAGA_WORLDS[worldIdx];
  const startLvl = worldIdx * 10 + 1;
  const levels = Array.from({ length: 10 }, (_, i) => startLvl + i);

  const unlockedInWorld = Math.max(0, Math.min(10, safeUnlocked - startLvl + 1));
  const unlockedPoints = NODE_COORDS.slice(0, Math.max(1, unlockedInWorld));
  const fullPath = buildCurvePath(NODE_COORDS);
  const donePath = unlockedPoints.length >= 2 ? buildCurvePath(unlockedPoints) : '';
  const worldScale = stageSpeedScale(startLvl + 4);

  return (
    <div className="mt-3 text-right">
      {/* Header */}
      <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold">
        <span className="text-[#F0F4FA]/90">خريطة العوالم والمراحل</span>
        <span className="text-[#F4C44E] tabular-nums">المفتوحة: {safeUnlocked} / {MAX_GAME_LEVEL}</span>
      </div>

      {/* 10 World Biome Selector Strip */}
      <div className="mb-2 grid grid-cols-5 gap-1">
        {SAGA_WORLDS.map((w) => {
          const wStart = w.index * 10 + 1;
          const active = worldIdx === w.index;
          const reached = safeUnlocked >= wStart;
          return (
            <button
              key={w.index}
              type="button"
              onClick={() => setWorldIdx(w.index)}
              style={active ? { background: `linear-gradient(135deg, ${w.bgFrom}, ${w.bgTo})`, borderColor: w.accent } : undefined}
              className={`flex flex-col items-center justify-center rounded-lg border py-1 text-[9.5px] font-extrabold transition ${
                active
                  ? 'scale-[1.03] text-white shadow-md'
                  : reached
                  ? 'border-white/15 bg-[#091322] text-white/80 hover:border-white/35'
                  : 'border-white/8 bg-[#070E1A] text-white/35 hover:border-white/20'
              }`}
            >
              <span className="text-xs leading-none">{w.icon}</span>
              <span className="mt-0.5 tabular-nums leading-none">{wStart}-{wStart + 9}</span>
            </button>
          );
        })}
      </div>

      {/* Winding Saga Map Card */}
      <div
        className="relative overflow-hidden rounded-2xl border p-2 shadow-inner"
        style={{
          borderColor: `${world.accent}66`,
          background: `radial-gradient(circle at 80% 18%, ${world.accent}26, transparent 52%), linear-gradient(160deg, ${world.bgFrom}, ${world.bgTo})`,
        }}
      >
        {/* World Title Bar */}
        <div className="mb-1 flex items-center justify-between gap-2 px-1 text-[11px] font-extrabold">
          <div className="flex items-center gap-1.5 text-white">
            <span className="text-base leading-none">{world.icon}</span>
            <span>عالم {worldIdx + 1}: {world.name}</span>
          </div>
          <span
            className="rounded-md bg-black/40 px-1.5 py-0.5 text-[9.5px] tabular-nums"
            style={{ color: world.accent }}
          >
            السرعة والتحدي ×{worldScale.toFixed(2)}
          </span>
        </div>

        {/* Interactive Winding SVG Stage Network */}
        <div className="relative mx-auto aspect-[320/272] w-full max-w-[360px]">
          <svg viewBox="0 0 320 272" className="h-full w-full overflow-visible">
            {/* Ambient decorative world landmarks */}
            <circle cx="48" cy="52" r="26" fill={world.accent} opacity="0.1" />
            <circle cx="282" cy="128" r="20" fill={world.pathColor} opacity="0.09" />
            <circle cx="170" cy="242" r="18" fill={world.accent} opacity="0.08" />

            {/* Locked full dashed road */}
            <path
              d={fullPath}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray="6 10"
            />
            <path
              d={fullPath}
              fill="none"
              stroke="rgba(10,20,40,0.55)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray="4 10"
            />

            {/* Unlocked glowing saga trail */}
            {donePath && (
              <>
                <path
                  d={donePath}
                  fill="none"
                  stroke={world.accent}
                  strokeWidth="12"
                  strokeLinecap="round"
                  opacity="0.32"
                />
                <path
                  d={donePath}
                  fill="none"
                  stroke={world.pathColor}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
              </>
            )}

            {/* Stage Nodes */}
            {levels.map((lvl, idx) => {
              const pt = NODE_COORDS[idx];
              const unlocked = lvl <= safeUnlocked;
              const cleared = lvl < safeUnlocked;
              const active = selectedLevel === lvl;
              const isBoss = lvl % 10 === 0;
              const isBonus = !isBoss && lvl % 7 === 0;
              const bp = getStageBlueprint(gameId, lvl);
              const r = isBoss ? 22 : active ? 20 : 17;

              return (
                <g
                  key={lvl}
                  transform={`translate(${pt.x}, ${pt.y})`}
                  onClick={() => unlocked && onSelectLevel(lvl)}
                  className={unlocked ? 'cursor-pointer' : 'cursor-not-allowed'}
                >
                  {/* Active pulsing selection halo */}
                  {active && (
                    <circle
                      r={r + 8}
                      fill="none"
                      stroke="#FFF6DB"
                      strokeWidth="2.5"
                      strokeDasharray="5 4"
                      opacity="0.9"
                    />
                  )}
                  {/* Boss pedestal glow */}
                  {isBoss && (
                    <circle r={r + 5} fill={unlocked ? world.accent : '#FFFFFF'} opacity={unlocked ? 0.25 : 0.08} />
                  )}
                  {/* Node drop shadow */}
                  <circle cx="0" cy="4" r={r} fill="rgba(0,0,0,0.45)" />
                  {/* Main sculpted stage medallion */}
                  <circle
                    r={r}
                    fill={
                      active
                        ? '#F4C44E'
                        : unlocked
                        ? bp.palette.bgMid
                        : '#0D1726'
                    }
                    stroke={
                      active
                        ? '#FFFBEB'
                        : isBoss && unlocked
                        ? '#FDE047'
                        : isBonus && unlocked
                        ? '#FBBF24'
                        : unlocked
                        ? bp.palette.accent
                        : 'rgba(255,255,255,0.2)'
                    }
                    strokeWidth={active || isBoss ? 3.2 : 2.2}
                  />
                  {/* Mini unique shape emblem inside unlocked nodes */}
                  {unlocked && (
                    <g opacity={active ? 0.24 : 0.35}>
                      {bp.entityShape === 'diamond' && <polygon points="0,-10 10,0 0,10 -10,0" fill={active ? '#0A1428' : bp.palette.accent} />}
                      {bp.entityShape === 'hex' && <polygon points="0,-10 9,-5 9,5 0,10 -9,5 -9,-5" fill={active ? '#0A1428' : bp.palette.accent} />}
                      {bp.entityShape === 'triangle' && <polygon points="0,-10 10,8 -10,8" fill={active ? '#0A1428' : bp.palette.accent} />}
                      {bp.entityShape === 'star' && <polygon points="0,-11 3,-3.5 11,-3 5,2.5 6.8,10 0,6 -6.8,10 -5,2.5 -11,-3 -3,-3.5" fill={active ? '#0A1428' : bp.palette.accent} />}
                      {bp.entityShape === 'shield' && <path d="M0,-10 L8,-6 V1 C8,6 4.5,9.5 0,11 C-4.5,9.5 -8,6 -8,1 V-6 Z" fill={active ? '#0A1428' : bp.palette.accent} />}
                      {(bp.entityShape === 'circle' || bp.entityShape === 'octa' || bp.entityShape === 'crystal' || bp.entityShape === 'gear' || bp.entityShape === 'prism') && (
                        <circle r="8.5" fill={active ? '#0A1428' : bp.palette.accent} />
                      )}
                    </g>
                  )}

                  {/* Stage number or Lock icon */}
                  {unlocked ? (
                    <text
                      y="4.5"
                      textAnchor="middle"
                      fontSize={isBoss ? '12.5' : '11.5'}
                      fontWeight="900"
                      fill={active ? '#0A1428' : '#FFFFFF'}
                    >
                      {lvl}
                    </text>
                  ) : (
                    <g transform="translate(-6.5, -6.5)">
                      <Lock size={13} color="rgba(255,255,255,0.35)" />
                    </g>
                  )}

                  {/* Top corner badges: Crown (Boss) / Star (Bonus) / Check (Cleared) */}
                  {isBoss && (
                    <g transform="translate(-7, -33)">
                      <Crown size={14} color={unlocked ? '#FDE047' : 'rgba(255,255,255,0.35)'} fill={unlocked ? '#FACC15' : 'none'} />
                    </g>
                  )}
                  {isBonus && unlocked && (
                    <g transform="translate(10, -20)">
                      <circle cx="0" cy="0" r="7" fill="#0B1730" stroke="#FBBF24" strokeWidth="1.2" />
                      <g transform="translate(-4.5, -4.5)">
                        <Star size={9} color="#FDE047" fill="#FDE047" />
                      </g>
                    </g>
                  )}
                  {cleared && !isBoss && (
                    <g transform="translate(-14, -15)">
                      <circle cx="0" cy="0" r="6.5" fill="#10B981" stroke="#062016" strokeWidth="1.2" />
                      <g transform="translate(-4, -4)">
                        <Check size={8} color="#FFFFFF" strokeWidth={3.5} />
                      </g>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected stage compact legend */}
        <div className="mt-1 flex items-center justify-center gap-3 text-[10px] font-bold text-white/75">
          <span className="inline-flex items-center gap-1"><Crown className="h-3 w-3 text-[#FDE047]" /> زعيم (كل 10)</span>
          <span className="inline-flex items-center gap-1"><Star className="h-3 w-3 fill-[#FDE047] text-[#FDE047]" /> مكافأة (كل 7)</span>
          <span className="inline-flex items-center gap-1"><Check className="h-3 w-3 text-[#34D399]" /> مكتملة</span>
        </div>
      </div>
    </div>
  );
};

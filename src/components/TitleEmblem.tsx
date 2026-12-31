import React from 'react';

export const TitleEmblem: React.FC = () => (
  <svg
    viewBox="0 0 280 120"
    className="h-auto w-[210px] sm:w-[260px]"
    role="img"
    aria-label="مدينة اللعب"
  >
    <defs>
      <linearGradient id="brassStroke" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFF5DC" />
        <stop offset="50%" stopColor="#E5C17B" />
        <stop offset="100%" stopColor="#B8893A" />
      </linearGradient>
      <radialGradient id="jadeDot" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#A7F3D0" />
        <stop offset="100%" stopColor="#10B981" />
      </radialGradient>
      <radialGradient id="coralDot" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#FECACA" />
        <stop offset="100%" stopColor="#E05A47" />
      </radialGradient>
      <radialGradient id="skyDot" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#BAE6FD" />
        <stop offset="100%" stopColor="#38BDF8" />
      </radialGradient>
    </defs>

    {/* Subtle geometric inlay lines */}
    <line x1="18" y1="60" x2="54" y2="60" stroke="url(#brassStroke)" strokeWidth="1.5" strokeOpacity="0.45" />
    <line x1="226" y1="60" x2="262" y2="60" stroke="url(#brassStroke)" strokeWidth="1.5" strokeOpacity="0.45" />

    {/* Floating ceramic spheres around lockup */}
    <circle cx="38" cy="40" r="6" fill="url(#jadeDot)" />
    <circle cx="242" cy="42" r="5" fill="url(#coralDot)" />
    <circle cx="246" cy="79" r="6.5" fill="url(#skyDot)" />
    <circle cx="34" cy="79" r="4.5" fill="url(#brassStroke)" />

    {/* Outer crisp hairline frame */}
    <rect
      x="62"
      y="14"
      width="156"
      height="92"
      rx="46"
      fill="rgba(14, 27, 36, 0.72)"
      stroke="url(#brassStroke)"
      strokeWidth="2"
      strokeOpacity="0.65"
    />

    {/* Bold geometric 100 */}
    <text
      x="140"
      y="78"
      textAnchor="middle"
      fontFamily="Cairo, Tajawal, system-ui, sans-serif"
      fontSize="58"
      fontWeight="800"
      letterSpacing="-1"
      fill="#F4EFE6"
    >
      100
    </text>
  </svg>
);

import React, {useId} from 'react';

interface LogoProps {
  size?: number;
  variant?: 'icon' | 'full';
  className?: string;
}

/**
 * Official JolChhobi · জলছবি Brand Logo (Inline SVG with unique IDs)
 * - variant="icon": Camera silhouette + water droplet + terraced paddy hills + golden rice panicle
 * - variant="full": Complete vertical brand lockup including "JolChhobi" & "জলছবি"
 */
export const JolChhobiLogo: React.FC<LogoProps> = ({
  size = 38,
  variant = 'icon',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const dropOuterId = `jcDropOuter-${uid}`;
  const dropSkyId = `jcDropSky-${uid}`;
  const grainGoldId = `jcGrainGold-${uid}`;
  const dropClipId = `jcDropClip-${uid}`;

  if (variant === 'full') {
    const aspectWidth = Math.round(size * (640 / 420));
    return (
      <div
        className={`inline-flex items-center justify-center rounded-xl bg-white px-2.5 py-1.5 border border-[#E5DCC4] dark:border-[#2A3D35] shadow-xs shrink-0 select-none ${className}`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 640 420"
          width={aspectWidth}
          height={size}
          fill="none"
          role="img"
          aria-label="JolChhobi — জলছবি official logo"
          className="block shrink-0"
        >
          <defs>
            <linearGradient id={dropOuterId} x1="320" y1="14" x2="320" y2="236" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#00A8F5" />
              <stop offset="55%" stopColor="#0077C8" />
              <stop offset="100%" stopColor="#004C8C" />
            </linearGradient>
            <linearGradient id={dropSkyId} x1="320" y1="30" x2="320" y2="180" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#009EE8" />
              <stop offset="55%" stopColor="#6DD5FA" />
              <stop offset="100%" stopColor="#E6F7FF" />
            </linearGradient>
            <linearGradient id={grainGoldId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFE14A" />
              <stop offset="100%" stopColor="#E59800" />
            </linearGradient>
            <clipPath id={dropClipId}>
              <path d="M320 28 C320 28 256 106 256 162 C256 199 285 228 320 228 C355 228 384 199 384 162 C384 106 320 28 320 28 Z" />
            </clipPath>
          </defs>

          {/* Dark Forest Green Camera Silhouette */}
          <path
            d="M284 74 H260 C252 74 247 79 242 88 L235 100 H216 C201 100 190 111 190 126 V202 C190 217 201 228 216 228 H424 C439 228 450 217 450 202 V126 C450 111 439 100 424 100 H405 L398 88 C393 79 388 74 380 74 H356"
            stroke="#09451A"
            strokeWidth="14"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="405" y="117" width="12" height="12" rx="2.5" fill="#09451A" />
          <rect x="422" y="117" width="12" height="12" rx="2.5" fill="#09451A" />

          {/* Central Water Droplet */}
          <path
            d="M320 16 C320 16 249 102 249 162 C249 203 281 236 320 236 C359 236 391 203 391 162 C391 102 320 16 320 16 Z"
            fill={`url(#${dropOuterId})`}
          />
          <g clipPath={`url(#${dropClipId})`}>
            <rect x="248" y="20" width="144" height="216" fill={`url(#${dropSkyId})`} />
            <path d="M308 176 Q348 148 394 164 L394 234 L308 234 Z" fill="#0D5C18" />
            <path d="M314 183 Q352 159 394 173 L394 185 Q352 172 314 193 Z" fill="#2A8C1E" />
            <path d="M248 170 Q310 161 388 198 L388 234 L248 234 Z" fill="#0A5416" />
            <path d="M248 180 Q308 172 382 208 L377 219 Q306 183 248 190 Z" fill="#5CB818" />
            <path d="M248 198 Q304 191 368 225 L359 234 Q298 204 248 209 Z" fill="#73C91C" />
            <path d="M248 215 Q292 211 338 234 L248 234 Z" fill="#1E7B1C" />

            <path d="M303 183 C296 157 284 138 262 129 C284 144 292 161 297 184 Z" fill="#136F1A" />
            <path d="M306 183 C299 150 294 120 309 94 C304 122 305 150 311 183 Z" fill="#1D8520" />
            <path d="M311 183 C314 149 324 114 350 94 C331 118 321 150 317 183 Z" fill="#2B9A22" />
            <path d="M315 183 C325 159 340 142 363 135 C342 148 328 164 320 183 Z" fill="#156C1A" />

            <path
              d="M311 183 C314 138 331 110 363 112 C374 113 380 123 382 138"
              stroke="#C98A08"
              strokeWidth="3.4"
              strokeLinecap="round"
            />
            <g fill={`url(#${grainGoldId})`} stroke="#A66504" strokeWidth="1.3">
              <ellipse cx="337" cy="113" rx="6.6" ry="3.3" transform="rotate(-24 337 113)" />
              <ellipse cx="349" cy="109" rx="6.8" ry="3.3" transform="rotate(-8 349 109)" />
              <ellipse cx="361" cy="110" rx="6.8" ry="3.3" transform="rotate(14 361 110)" />
              <ellipse cx="371" cy="117" rx="6.6" ry="3.3" transform="rotate(34 371 117)" />
              <ellipse cx="379" cy="127" rx="6.3" ry="3.1" transform="rotate(52 379 127)" />
              <ellipse cx="381" cy="139" rx="6.0" ry="3.0" transform="rotate(68 381 139)" />
              <ellipse cx="343" cy="122" rx="6.0" ry="3.0" transform="rotate(12 343 122)" />
              <ellipse cx="355" cy="120" rx="6.2" ry="3.1" transform="rotate(26 355 120)" />
              <ellipse cx="365" cy="126" rx="6.2" ry="3.1" transform="rotate(44 365 126)" />
              <ellipse cx="371" cy="137" rx="6.0" ry="3.0" transform="rotate(60 371 137)" />
              <ellipse cx="359" cy="135" rx="5.6" ry="2.9" transform="rotate(54 359 135)" />
              <ellipse cx="367" cy="146" rx="5.4" ry="2.8" transform="rotate(72 367 146)" />
            </g>
            <path
              d="M314 44 C290 76 268 117 266 158"
              stroke="#FFFFFF"
              strokeWidth="5.8"
              strokeLinecap="round"
              opacity="0.88"
            />
          </g>

          {/* JolChhobi Brand Wordmark */}
          <text
            x="320"
            y="324"
            textAnchor="middle"
            fontFamily="'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif"
            fontWeight="800"
            fontSize="88"
            letterSpacing="-2"
          >
            <tspan fill="#0073C6">Jol</tspan>
            <tspan fill="#09451A">Chhobı</tspan>
          </text>
          {/* White water-drop cutout inside the 'o' of Jol */}
          <path
            d="M178 286 C178 286 168 299 168 306 C168 312 172.5 316.5 178 316.5 C183.5 316.5 188 312 188 306 C188 299 178 286 178 286 Z"
            fill="#FFFFFF"
          />
          {/* Fresh green leaf perched atop the 'i' of Chhobi */}
          <path d="M500 264 C504 242 522 232 542 230 C540 250 526 266 504 268 Z" fill="#2A8C1E" />
          <path
            d="M503 265 C516 254 527 244 538 234"
            stroke="#7AD334"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Bengali Subtitle জলছবি + Flanking Curved Green Leaf Blades */}
          <path d="M112 372 Q164 344 216 364 Q166 356 112 372 Z" fill="#1F7A1C" />
          <path d="M528 372 Q476 344 424 364 Q474 356 528 372 Z" fill="#1F7A1C" />
          <text
            x="320"
            y="392"
            textAnchor="middle"
            fontFamily="'Noto Sans Bengali', sans-serif"
            fontWeight="700"
            fontSize="66"
            fill="#09451A"
          >
            জলছবি
          </text>
        </svg>
      </div>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width={size}
      height={size}
      fill="none"
      role="img"
      aria-label="JolChhobi logo"
      className={`block shrink-0 select-none ${className}`}
    >
      <defs>
        <linearGradient id={dropOuterId} x1="128" y1="18" x2="128" y2="232" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00A6F4" />
          <stop offset="55%" stopColor="#0077C8" />
          <stop offset="100%" stopColor="#004D8C" />
        </linearGradient>
        <linearGradient id={dropSkyId} x1="128" y1="36" x2="128" y2="178" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#009FE8" />
          <stop offset="55%" stopColor="#6DD5FA" />
          <stop offset="100%" stopColor="#E6F7FF" />
        </linearGradient>
        <linearGradient id={grainGoldId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE047" />
          <stop offset="100%" stopColor="#E59800" />
        </linearGradient>
        <clipPath id={dropClipId}>
          <path d="M128 32 C128 32 68 106 68 158 C68 193 95 220 128 220 C161 220 188 193 188 158 C188 106 128 32 128 32 Z" />
        </clipPath>
      </defs>

      {/* Crisp rounded white backing badge */}
      <rect x="4" y="4" width="248" height="248" rx="44" fill="#FFFFFF" stroke="#E5DCC4" strokeWidth="6" />

      {/* Dark Forest Green Camera Outline Silhouette */}
      <path
        d="M96 76 H76 C70 76 66 80 62 88 L56 98 H42 C29 98 20 107 20 120 V192 C20 205 29 214 42 214 H214 C227 214 236 205 236 192 V120 C236 107 227 98 214 98 H200 L194 88 C190 80 186 76 180 76 H160"
        stroke="#09451A"
        strokeWidth="14"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="193" y="114" width="11" height="11" rx="2" fill="#09451A" />
      <rect x="208" y="114" width="11" height="11" rx="2" fill="#09451A" />

      {/* Water Droplet Outer Frame */}
      <path
        d="M128 22 C128 22 61 102 61 158 C61 196.5 91 227 128 227 C165 227 195 196.5 195 158 C195 102 128 22 128 22 Z"
        fill={`url(#${dropOuterId})`}
      />

      {/* Inner Water Droplet Scene */}
      <g clipPath={`url(#${dropClipId})`}>
        <rect x="60" y="24" width="136" height="202" fill={`url(#${dropSkyId})`} />
        <path d="M116 172 Q154 146 196 160 L196 226 L116 226 Z" fill="#0D5C18" />
        <path d="M122 178 Q156 156 196 168 L196 180 Q156 168 122 188 Z" fill="#2A8C1E" />
        <path d="M60 166 Q118 158 192 192 L192 226 L60 226 Z" fill="#0A5416" />
        <path d="M60 175 Q116 168 186 202 L182 212 Q114 178 60 185 Z" fill="#5CB818" />
        <path d="M60 192 Q112 186 172 218 L164 226 Q106 198 60 202 Z" fill="#73C91C" />
        <path d="M60 208 Q100 204 144 226 L60 226 Z" fill="#1E7B1C" />

        <path d="M112 178 C106 154 94 136 74 128 C94 142 102 158 106 179 Z" fill="#136F1A" />
        <path d="M115 178 C108 148 104 120 118 96 C113 122 114 148 120 178 Z" fill="#1D8520" />
        <path d="M120 178 C122 146 132 114 156 96 C138 118 129 148 125 178 Z" fill="#2B9A22" />
        <path d="M123 178 C132 156 146 140 168 134 C148 146 135 160 128 178 Z" fill="#156C1A" />

        <path
          d="M119 178 C122 136 138 110 168 112 C178 113 184 122 186 136"
          stroke="#C98A08"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <g fill={`url(#${grainGoldId})`} stroke="#A66504" strokeWidth="1.2">
          <ellipse cx="144" cy="113" rx="6.2" ry="3.1" transform="rotate(-24 144 113)" />
          <ellipse cx="155" cy="109" rx="6.4" ry="3.1" transform="rotate(-8 155 109)" />
          <ellipse cx="166" cy="110" rx="6.4" ry="3.1" transform="rotate(14 166 110)" />
          <ellipse cx="176" cy="116" rx="6.2" ry="3.1" transform="rotate(34 176 116)" />
          <ellipse cx="183" cy="126" rx="6.0" ry="3.0" transform="rotate(52 183 126)" />
          <ellipse cx="185" cy="137" rx="5.8" ry="2.9" transform="rotate(68 185 137)" />
          <ellipse cx="149" cy="121" rx="5.8" ry="2.9" transform="rotate(12 149 121)" />
          <ellipse cx="160" cy="119" rx="6.0" ry="3.0" transform="rotate(26 160 119)" />
          <ellipse cx="170" cy="125" rx="6.0" ry="3.0" transform="rotate(44 170 125)" />
          <ellipse cx="176" cy="135" rx="5.8" ry="2.9" transform="rotate(60 176 135)" />
          <ellipse cx="165" cy="133" rx="5.4" ry="2.8" transform="rotate(54 165 133)" />
          <ellipse cx="172" cy="144" rx="5.2" ry="2.7" transform="rotate(72 172 144)" />
        </g>

        <path
          d="M122 48 C100 78 79 116 77 154"
          stroke="#FFFFFF"
          strokeWidth="5.5"
          strokeLinecap="round"
          opacity="0.88"
        />
      </g>
    </svg>
  );
};

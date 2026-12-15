'use client';

import React, { useId } from 'react';

export type SceneTheme =
  | 'tacos'
  | 'hotel'
  | 'cafe'
  | 'airport'
  | 'coffee'
  | 'chat'
  | 'custom'
  | 'market'
  | 'train'
  | 'office'
  | 'park'
  | 'home';

/**
 * Picks a fitting illustrated scene banner for any OpenLingo story
 * based on its title and ID.
 */
export function pickStorySceneTheme(storyId: string, title: string): SceneTheme {
  const haystack = `${storyId} ${title}`.toLowerCase();

  if (
    /(taco|ramen|tteokbokki|street food|pizza|pasta|tapas|dumpling|curry|sushi|midnight|dinner|spicy|gelato|noodle|churro|pho|bento)/.test(
      haystack
    )
  ) {
    return 'tacos';
  }
  if (/(latte|coffee|chai|espresso|matcha|ginger tea|tea|barista)/.test(haystack)) {
    return 'coffee';
  }
  if (/(croissant|café|cafe|bakery|bistro|terrace|pretzel|brezel|pastry|breakfast|brunch)/.test(haystack)) {
    return 'cafe';
  }
  if (/(hotel|check-in|checking in|ryokan|guesthouse|inn|lobby|room key|lost key)/.test(haystack)) {
    return 'hotel';
  }
  if (/(airport|flight|boarding|passport|suitcase|luggage|terminal|gate|plane)/.test(haystack)) {
    return 'airport';
  }
  if (/(train|metro|subway|station|platform|exit 4|tram|shinkansen|ticket|bus|ferry)/.test(haystack)) {
    return 'train';
  }
  if (
    /(market|bazaar|shop|sweater|coat|shirt|kurta|souvenir|gift|bargain|bookstore|flower|vintage|flea)/.test(
      haystack
    )
  ) {
    return 'market';
  }
  if (
    /(interview|pitch|project|office|presenting|chapter|design|meeting|podcast|startup|launch|debate|team|studio|conference)/.test(
      haystack
    )
  ) {
    return 'office';
  }
  if (
    /(park|rain|storm|downpour|monsoon|autumn|picnic|garden|walk|bike|festival|cherry|lantern|square|plaza|concert|corner|street)/.test(
      haystack
    )
  ) {
    return 'park';
  }
  if (
    /(home|apartment|kitchen|cooking|roommate|family|sunday|neighbor|cat|dog|moving|housewarming|recipe|grandma|dinner party|balcony)/.test(
      haystack
    )
  ) {
    return 'home';
  }
  if (/(chat|friend|phone|call|party|meet|club|language|karaoke|trivia|quiz)/.test(haystack)) {
    return 'chat';
  }

  const fallbacks: SceneTheme[] = ['cafe', 'park', 'market', 'train', 'home', 'chat'];
  let hash = 0;
  for (let i = 0; i < haystack.length; i += 1) {
    hash = (hash * 31 + haystack.charCodeAt(i)) >>> 0;
  }
  return fallbacks[hash % fallbacks.length];
}

export function SceneIllustration({
  theme,
  className = '',
}: {
  theme: SceneTheme;
  className?: string;
}): React.JSX.Element {
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `ol-scene-${uid}-${name}`;

  return (
    <svg
      viewBox="0 0 240 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMidYMid slice"
      className={`block select-none ${className}`}
      role="img"
      aria-label={`${theme} scene illustration`}
    >
      {theme === 'tacos' && <TacosScene id={id} />}
      {theme === 'hotel' && <HotelScene id={id} />}
      {theme === 'cafe' && <CafeScene id={id} />}
      {theme === 'airport' && <AirportScene id={id} />}
      {theme === 'coffee' && <CoffeeScene id={id} />}
      {theme === 'chat' && <ChatScene id={id} />}
      {theme === 'custom' && <CustomScene id={id} />}
      {theme === 'market' && <MarketScene id={id} />}
      {theme === 'train' && <TrainScene id={id} />}
      {theme === 'office' && <OfficeScene id={id} />}
      {theme === 'park' && <ParkScene id={id} />}
      {theme === 'home' && <HomeScene id={id} />}
    </svg>
  );
}

type IdFn = (name: string) => string;

/* -------------------------------------------------------------------------- */
/* 1. TACOS — Night taco stand, striped awning, warm string lights & salsa    */
/* -------------------------------------------------------------------------- */
function TacosScene({ id }: { id: IdFn }) {
  return (
    <g>
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2A1F4D" />
          <stop offset="65%" stopColor="#58356C" />
          <stop offset="100%" stopColor="#C95F5B" />
        </linearGradient>
        <radialGradient id={id('glow')} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#FFE17D" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FFE17D" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="240" height="120" fill={`url(#${id('sky')})`} />
      <ellipse cx="120" cy="64" rx="115" ry="52" fill={`url(#${id('glow')})`} />

      {/* Twilight stars & crescent moon */}
      <circle cx="24" cy="20" r="1.6" fill="#FFE694" />
      <circle cx="216" cy="24" r="1.8" fill="#FFE694" />
      <circle cx="196" cy="14" r="1.2" fill="#FFF4CC" />
      <path d="M22 34 A7 7 0 1 0 31 42 A5.5 5.5 0 1 1 22 34 Z" fill="#FFE17D" />

      {/* Distant warm street silhouettes */}
      <rect x="6" y="64" width="32" height="56" rx="4" fill="#3A2557" opacity="0.65" />
      <rect x="202" y="58" width="34" height="62" rx="4" fill="#3A2557" opacity="0.65" />
      {/* Little potted cactus on left */}
      <rect x="16" y="92" width="14" height="14" rx="3" fill="#D96846" />
      <rect x="20" y="74" width="6" height="20" rx="3" fill="#22C55E" />
      <path d="M16 82 C16 86 20 86 20 86 M26 84 C30 84 30 80 30 78" stroke="#22C55E" strokeWidth="3.5" strokeLinecap="round" />

      {/* Taco Stand Back Wall */}
      <rect x="44" y="34" width="152" height="86" rx="10" fill="#FFF4DE" />
      <rect x="52" y="46" width="136" height="44" rx="6" fill="#3F2442" />

      {/* Hanging Edison String Lights */}
      <path d="M44 46 Q82 57 120 47 Q158 57 196 46" stroke="#2D1930" strokeWidth="1.6" fill="none" />
      {[60, 82, 104, 120, 136, 158, 180].map((x, idx) => (
        <g key={x}>
          <circle cx={x} cy={idx % 2 === 0 ? 52 : 50} r="6.5" fill="#FFD84D" opacity="0.28" />
          <circle cx={x} cy={idx % 2 === 0 ? 52 : 50} r="3" fill="#FFF099" />
        </g>
      ))}

      {/* Festive Striped Awning */}
      <rect x="38" y="18" width="164" height="20" rx="6" fill="#FF4B4B" />
      {[42, 68, 94, 120, 146, 172].map((x) => (
        <rect key={x} x={x} y="18" width="13" height="20" fill="#FFF7E6" />
      ))}
      <g>
        {[45, 58, 71, 84, 97, 110, 123, 136, 149, 162, 175, 188].map((cx, i) => (
          <circle key={cx} cx={cx} cy="38" r="6.8" fill={i % 2 === 0 ? '#FFF7E6' : '#FF4B4B'} />
        ))}
      </g>

      {/* Wooden Counter */}
      <rect x="36" y="88" width="168" height="10" rx="5" fill="#FF9600" />
      <rect x="42" y="98" width="156" height="22" fill="#D97B00" />
      <rect x="52" y="103" width="136" height="4" rx="2" fill="#FFB84D" opacity="0.45" />

      {/* Plate of 2 Golden Tacos in Center */}
      <ellipse cx="116" cy="88" rx="34" ry="7" fill="#FFFFFF" stroke="#E7E2D8" strokeWidth="1.5" />
      {/* Back taco */}
      <path d="M90 85 C92 66 116 66 118 85 Z" fill="#FFC800" stroke="#E09600" strokeWidth="1.6" />
      <circle cx="99" cy="76" r="3" fill="#22C55E" />
      <circle cx="105" cy="74" r="2.6" fill="#FF4B4B" />
      <circle cx="111" cy="77" r="2.8" fill="#22C55E" />
      {/* Front taco */}
      <path d="M110 87 C112 67 138 67 140 87 Z" fill="#FFD93B" stroke="#E09600" strokeWidth="1.6" />
      <circle cx="120" cy="77" r="3.2" fill="#22C55E" />
      <circle cx="127" cy="75" r="2.8" fill="#FF4B4B" />
      <circle cx="133" cy="79" r="2.6" fill="#FFFFFF" />
      {/* Steam wisps */}
      <path d="M104 65 Q102 59 106 55" stroke="#FFF4D6" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
      <path d="M126 64 Q124 58 128 54" stroke="#FFF4D6" strokeWidth="2" strokeLinecap="round" opacity="0.8" />

      {/* Salsa Verde & Salsa Roja Bowls */}
      <path d="M158 84 L174 84 L171 91 L161 91 Z" fill="#2B2620" />
      <ellipse cx="166" cy="84" rx="8" ry="2.6" fill="#22C55E" />
      <path d="M62 84 L78 84 L75 91 L65 91 Z" fill="#2B2620" />
      <ellipse cx="70" cy="84" rx="8" ry="2.6" fill="#FF4B4B" />
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. HOTEL — Boutique warm lobby, hanging lanterns, brass bell & key rack    */
/* -------------------------------------------------------------------------- */
function HotelScene({ id }: { id: IdFn }) {
  return (
    <g>
      <defs>
        <linearGradient id={id('wall')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF3DE" />
          <stop offset="100%" stopColor="#F5DEC0" />
        </linearGradient>
        <linearGradient id={id('arch')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#26436E" />
          <stop offset="100%" stopColor="#4F7AB5" />
        </linearGradient>
      </defs>

      <rect width="240" height="120" fill={`url(#${id('wall')})`} />

      {/* Subtle wood slats on sides */}
      {[12, 22, 32, 206, 216, 226].map((x) => (
        <rect key={x} x={x} y="0" width="4" height="120" fill="#E3C39B" opacity="0.55" />
      ))}

      {/* Arched Night/Dusk Lobby Window */}
      <path d="M84 96 L84 44 A36 36 0 0 1 156 44 L156 96 Z" fill={`url(#${id('arch')})`} stroke="#C98A4B" strokeWidth="4" />
      <circle cx="136" cy="34" r="6" fill="#FFE694" />
      <circle cx="104" cy="30" r="1.6" fill="#FFF7D6" />
      <circle cx="116" cy="40" r="1.3" fill="#FFF7D6" />
      {/* Window Mullions */}
      <line x1="120" y1="8" x2="120" y2="96" stroke="#C98A4B" strokeWidth="2.2" />
      <line x1="84" y1="54" x2="156" y2="54" stroke="#C98A4B" strokeWidth="2.2" />

      {/* Glowing Boutique Paper Lanterns */}
      <g>
        <line x1="56" y1="0" x2="56" y2="18" stroke="#8C5327" strokeWidth="2" />
        <ellipse cx="56" cy="32" rx="16" ry="18" fill="#FF9600" opacity="0.18" />
        <rect x="46" y="18" width="20" height="26" rx="10" fill="#FF6B4A" />
        <line x1="46" y1="26" x2="66" y2="26" stroke="#D9452B" strokeWidth="1.2" />
        <line x1="46" y1="35" x2="66" y2="35" stroke="#D9452B" strokeWidth="1.2" />
        <rect x="51" y="16" width="10" height="3.5" rx="1.5" fill="#3D2618" />
        <rect x="51" y="43" width="10" height="3.5" rx="1.5" fill="#3D2618" />
      </g>

      <g>
        <line x1="184" y1="0" x2="184" y2="22" stroke="#8C5327" strokeWidth="2" />
        <ellipse cx="184" cy="36" rx="15" ry="17" fill="#FFC800" opacity="0.22" />
        <rect x="175" y="22" width="18" height="24" rx="9" fill="#FFB830" />
        <line x1="175" y1="30" x2="193" y2="30" stroke="#D98B16" strokeWidth="1.2" />
        <line x1="175" y1="38" x2="193" y2="38" stroke="#D98B16" strokeWidth="1.2" />
        <rect x="179" y="20" width="10" height="3.5" rx="1.5" fill="#3D2618" />
        <rect x="179" y="45" width="10" height="3.5" rx="1.5" fill="#3D2618" />
      </g>

      {/* Wall Room-Key Rack on right */}
      <rect x="170" y="58" width="32" height="24" rx="5" fill="#7D4C29" />
      {[178, 186, 194].map((x) => (
        <g key={x}>
          <circle cx={x} cy="66" r="2.2" fill="#FFC800" />
          <rect x={x - 1.5} y="69" width="3" height="8" rx="1.5" fill="#FFDD66" />
        </g>
      ))}

      {/* Potted Plant on left */}
      <rect x="20" y="92" width="20" height="20" rx="4" fill="#FFFFFF" stroke="#E0C8AC" strokeWidth="1.5" />
      <path d="M30 92 C24 80 14 78 16 70 C24 72 28 80 30 92 Z" fill="#22C55E" />
      <path d="M30 92 C36 78 46 76 44 68 C36 70 32 78 30 92 Z" fill="#16A34A" />
      <path d="M30 92 C29 76 26 66 32 62 C36 68 33 78 30 92 Z" fill="#4ADE80" />

      {/* Reception Desk */}
      <rect x="52" y="84" width="136" height="9" rx="4.5" fill="#FFFFFF" />
      <rect x="58" y="93" width="124" height="27" fill="#2A4A6B" />
      <rect x="70" y="99" width="100" height="15" rx="3" fill="#385E85" />

      {/* Golden Concierge Bell */}
      <path d="M108 84 A12 11 0 0 1 132 84 Z" fill="#FFC800" />
      <rect x="106" y="82.5" width="28" height="3" rx="1.5" fill="#D98B00" />
      <rect x="118.5" y="70" width="3" height="4" rx="1.5" fill="#D98B00" />
      <circle cx="120" cy="70" r="2.5" fill="#FFE67D" />
      {/* Bell shimmer */}
      <path d="M113 78 A7 7 0 0 1 119 75" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. CAFE — Parisian terrace, striped awning, croissant & espresso           */
/* -------------------------------------------------------------------------- */
function CafeScene({ id }: { id: IdFn }) {
  return (
    <g>
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9CE0FF" />
          <stop offset="65%" stopColor="#DFF4FF" />
          <stop offset="100%" stopColor="#FFF5E1" />
        </linearGradient>
      </defs>

      <rect width="240" height="120" fill={`url(#${id('sky')})`} />

      {/* Soft morning sun & clouds */}
      <circle cx="204" cy="24" r="14" fill="#FFE169" />
      <ellipse cx="44" cy="24" rx="18" ry="7" fill="#FFFFFF" opacity="0.85" />
      <ellipse cx="56" cy="20" rx="12" ry="6" fill="#FFFFFF" opacity="0.85" />

      {/* Distant Parisian tower silhouette */}
      <path d="M196 84 L201 38 L206 84 M198 66 L204 66 M199 54 L203 54" stroke="#7EB8D9" strokeWidth="2" strokeLinecap="round" opacity="0.7" />

      {/* Sidewalk horizon */}
      <rect x="0" y="84" width="240" height="36" fill="#EFE4D2" />
      <line x1="0" y1="84" x2="240" y2="84" stroke="#DECDB4" strokeWidth="2" />

      {/* Bistro Facade on Left */}
      <rect x="8" y="16" width="96" height="72" rx="8" fill="#FFF9EE" stroke="#E3D3BA" strokeWidth="2" />
      <rect x="20" y="34" width="72" height="44" rx="6" fill="#2B5982" />
      <rect x="26" y="40" width="60" height="32" rx="4" fill="#FFE6B3" opacity="0.35" />
      {/* Striped Blue & Cream Bistro Awning */}
      <rect x="4" y="14" width="104" height="18" rx="5" fill="#1CB0F6" />
      {[12, 32, 52, 72, 92].map((x) => (
        <rect key={x} x={x} y="14" width="10" height="18" fill="#FFFFFF" />
      ))}

      {/* Flower Box */}
      <rect x="18" y="76" width="76" height="10" rx="3" fill="#B5653B" />
      {[28, 42, 56, 70, 82].map((x, i) => (
        <g key={x}>
          <circle cx={x} cy="73" r="4.5" fill="#22C55E" />
          <circle cx={x} cy="71" r="2.6" fill={i % 2 === 0 ? '#FF4B4B' : '#FFC800'} />
        </g>
      ))}

      {/* Round Bistro Table on Right */}
      <rect x="157" y="84" width="6" height="32" rx="3" fill="#3B3530" />
      <ellipse cx="160" cy="116" rx="18" ry="4" fill="#3B3530" />
      <ellipse cx="160" cy="82" rx="44" ry="10" fill="#FFFFFF" stroke="#D9CEBF" strokeWidth="2" />

      {/* Golden Flaky Croissant on Plate */}
      <ellipse cx="144" cy="80" rx="16" ry="5" fill="#F6F1E7" stroke="#DFD5C5" strokeWidth="1.2" />
      <path d="M132 80 C134 69 154 69 156 80 C150 83 138 83 132 80 Z" fill="#FF9600" />
      <path d="M137 79 C139 71 149 71 151 79" stroke="#FFD073" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M142 71 L140 80 M147 71 L149 80" stroke="#C96A00" strokeWidth="1.4" strokeLinecap="round" />

      {/* Steaming Espresso Cup */}
      <ellipse cx="179" cy="81" rx="12" ry="3.8" fill="#EAE2D6" />
      <path d="M170 69 L188 69 L185 80 C184 81.5 174 81.5 173 80 Z" fill="#FFFFFF" stroke="#D8CEBF" strokeWidth="1.5" />
      <path d="M187 71 C193 71 193 78 186 78" stroke="#D8CEBF" strokeWidth="2.2" fill="none" />
      <ellipse cx="179" cy="69.5" rx="7.5" ry="2" fill="#6F4423" />
      {/* Gentle steam */}
      <path d="M176 64 Q174 58 178 54" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      <path d="M182 63 Q180 57 184 53" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. AIRPORT — Departure board, panoramic terminal window & climbing plane   */
/* -------------------------------------------------------------------------- */
function AirportScene({ id }: { id: IdFn }) {
  return (
    <g>
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1CB0F6" />
          <stop offset="60%" stopColor="#7AD4FF" />
          <stop offset="100%" stopColor="#FFE1A8" />
        </linearGradient>
      </defs>

      <rect width="240" height="120" fill="#EAE4D9" />

      {/* Panoramic Curved Terminal Window */}
      <rect x="12" y="10" width="132" height="78" rx="14" fill={`url(#${id('sky')})`} stroke="#FFFFFF" strokeWidth="4" />
      {/* Fluffy Clouds */}
      <ellipse cx="42" cy="66" rx="20" ry="8" fill="#FFFFFF" opacity="0.9" />
      <ellipse cx="56" cy="62" rx="14" ry="7" fill="#FFFFFF" opacity="0.9" />
      <ellipse cx="116" cy="30" rx="16" ry="6" fill="#FFFFFF" opacity="0.8" />

      {/* Sleek Airplane Climbing */}
      <g transform="translate(68 46) rotate(-18)">
        <ellipse cx="0" cy="0" rx="22" ry="5.5" fill="#FFFFFF" />
        <path d="M-6 -3 L8 -15 L12 -13 L3 -2 Z" fill="#1493D1" />
        <path d="M-19 -1 L-26 -10 L-20 -10 L-13 -2 Z" fill="#FF9600" />
        <circle cx="12" cy="-1" r="1.4" fill="#1CB0F6" />
        <circle cx="7" cy="-1" r="1.4" fill="#1CB0F6" />
        <circle cx="2" cy="-1" r="1.4" fill="#1CB0F6" />
      </g>
      {/* Contrail */}
      <path d="M22 62 Q40 58 50 54" stroke="#FFFFFF" strokeWidth="2.5" strokeDasharray="4 4" strokeLinecap="round" opacity="0.85" />

      {/* Departure Board on Right */}
      <rect x="154" y="12" width="76" height="58" rx="10" fill="#232B38" stroke="#3E4B5E" strokeWidth="2.5" />
      <rect x="162" y="20" width="28" height="6" rx="3" fill="#FFC800" />
      <rect x="196" y="20" width="26" height="6" rx="3" fill="#18A4E8" />
      <rect x="162" y="32" width="38" height="5" rx="2.5" fill="#84D8FF" />
      <rect x="206" y="32" width="16" height="5" rx="2.5" fill="#FFFFFF" opacity="0.85" />
      <rect x="162" y="43" width="32" height="5" rx="2.5" fill="#FFFFFF" opacity="0.7" />
      <rect x="200" y="43" width="22" height="5" rx="2.5" fill="#FF9600" />
      <rect x="162" y="54" width="44" height="5" rx="2.5" fill="#FFFFFF" opacity="0.55" />

      {/* Terminal Floor */}
      <rect x="0" y="92" width="240" height="28" fill="#DDD5C7" />

      {/* Rolling Suitcase with Travel Stickers */}
      <rect x="164" y="74" width="34" height="38" rx="7" fill="#1CB0F6" stroke="#1493D1" strokeWidth="2" />
      <rect x="174" y="64" width="14" height="12" rx="3" stroke="#3E4B5E" strokeWidth="2.5" fill="none" />
      <circle cx="171" cy="113" r="3" fill="#2B2620" />
      <circle cx="191" cy="113" r="3" fill="#2B2620" />
      {/* Travel stickers */}
      <circle cx="175" cy="87" r="4.5" fill="#FFC800" />
      <rect x="182" y="94" width="10" height="7" rx="2" fill="#FF4B4B" transform="rotate(-12 187 97)" />

      {/* Boarding Pass Accent on Left Bench */}
      <rect x="24" y="88" width="54" height="22" rx="5" fill="#FFFFFF" stroke="#D5CCBE" strokeWidth="1.5" />
      <rect x="24" y="88" width="14" height="22" rx="5" fill="#18A4E8" />
      <line x1="44" y1="95" x2="70" y2="95" stroke="#2B2620" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="44" y1="102" x2="62" y2="102" stroke="#9B9286" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. COFFEE — Warm artisan coffee bar, heart latte art & pastry cloche       */
/* -------------------------------------------------------------------------- */
function CoffeeScene({ id }: { id: IdFn }) {
  return (
    <g>
      <defs>
        <linearGradient id={id('bg')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF0DC" />
          <stop offset="100%" stopColor="#F5D7B8" />
        </linearGradient>
      </defs>

      <rect width="240" height="120" fill={`url(#${id('bg')})`} />

      {/* Hanging Pendant Lamps */}
      {[68, 172].map((x) => (
        <g key={x}>
          <line x1={x} y1="0" x2={x} y2="16" stroke="#5A3D2B" strokeWidth="2" />
          <path d={`M${x - 14} 26 A14 12 0 0 1 ${x + 14} 26 Z`} fill="#FF9600" />
          <ellipse cx={x} cy="27" rx="10" ry="3" fill="#FFF1A8" />
        </g>
      ))}

      {/* Menu Chalkboard on Wall */}
      <rect x="94" y="14" width="52" height="38" rx="6" fill="#2E3632" stroke="#9E6234" strokeWidth="3" />
      <line x1="102" y1="24" x2="136" y2="24" stroke="#FFF4D6" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="102" y1="32" x2="128" y2="32" stroke="#FFE17D" strokeWidth="2" strokeLinecap="round" />
      <line x1="102" y1="40" x2="132" y2="40" stroke="#89E219" strokeWidth="2" strokeLinecap="round" />

      {/* Countertop */}
      <rect x="0" y="88" width="240" height="10" fill="#B56E3B" />
      <rect x="0" y="98" width="240" height="22" fill="#8C5127" />

      {/* Shiny Teal Espresso Machine (Left) */}
      <rect x="18" y="42" width="50" height="46" rx="8" fill="#1CB0F6" stroke="#1493D1" strokeWidth="2" />
      <rect x="24" y="48" width="38" height="14" rx="4" fill="#EAF7FF" />
      <circle cx="34" cy="55" r="3.5" fill="#FF4B4B" />
      <circle cx="46" cy="55" r="3.5" fill="#FFC800" />
      <rect x="26" y="66" width="34" height="22" rx="3" fill="#2C3E50" />
      <rect x="37" y="72" width="12" height="14" rx="3" fill="#FFFFFF" />

      {/* Center Giant Steaming Latte Cup */}
      <ellipse cx="120" cy="88" rx="26" ry="6" fill="#FFFFFF" stroke="#E0D4C3" strokeWidth="1.5" />
      <path d="M100 62 L140 62 L135 85 C133 88 107 88 105 85 Z" fill="#FFFFFF" stroke="#DFD3C3" strokeWidth="2" />
      <path d="M138 66 C149 66 149 80 136 80" stroke="#DFD3C3" strokeWidth="3.5" fill="none" />
      <ellipse cx="120" cy="62" rx="18" ry="4.5" fill="#A66A38" />
      {/* Creamy Heart Latte Art */}
      <path d="M120 64 C116 60 112 61 114 63 C116 65 120 66 120 66 C120 66 124 65 126 63 C128 61 124 60 120 64 Z" fill="#FFF7EB" />
      {/* Warm Steam */}
      <path d="M112 53 Q109 45 114 39" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.9" />
      <path d="M126 51 Q123 44 128 38" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.9" />

      {/* Glass Pastry Cloche & Blueberry Muffin (Right) */}
      <ellipse cx="192" cy="87" rx="26" ry="5.5" fill="#F2E7D8" stroke="#D1C2AD" strokeWidth="1.5" />
      {/* Muffin */}
      <path d="M180 76 L204 76 L200 86 L184 86 Z" fill="#E89D42" />
      <path d="M178 76 C178 65 206 65 206 76 Z" fill="#C97A2B" />
      <circle cx="187" cy="71" r="2.2" fill="#463F96" />
      <circle cx="196" cy="70" r="2.2" fill="#463F96" />
      <circle cx="192" cy="74" r="2" fill="#463F96" />
      {/* Glass dome */}
      <path d="M170 86 A22 24 0 0 1 214 86" fill="#FFFFFF" fillOpacity="0.32" stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="192" cy="60" r="3.5" fill="#FFFFFF" />
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. CHAT — Joyful globe, colorful speech bubbles & sound wave arcs          */
/* -------------------------------------------------------------------------- */
function ChatScene({ id }: { id: IdFn }) {
  return (
    <g>
      <defs>
        <linearGradient id={id('bg')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#EAF7FF" />
          <stop offset="55%" stopColor="#F6ECFF" />
          <stop offset="100%" stopColor="#FFF7DC" />
        </linearGradient>
      </defs>

      <rect width="240" height="120" fill={`url(#${id('bg')})`} />

      {/* Subtle radiating sound arcs */}
      <circle cx="120" cy="64" r="46" stroke="#1CB0F6" strokeWidth="2" strokeDasharray="6 6" opacity="0.28" />
      <circle cx="120" cy="64" r="64" stroke="#CE82FF" strokeWidth="2" strokeDasharray="4 8" opacity="0.22" />

      {/* Friendly Stylized Globe */}
      <circle cx="120" cy="64" r="32" fill="#1CB0F6" stroke="#1493D1" strokeWidth="2.5" />
      <path d="M98 54 C104 46 116 48 118 56 C120 64 110 66 106 72 C100 72 95 62 98 54 Z" fill="#22C55E" />
      <path d="M126 42 C136 44 146 54 142 64 C138 72 130 68 128 60 C126 54 122 48 126 42 Z" fill="#22C55E" />
      <path d="M114 76 C120 74 132 76 134 86 C124 94 112 92 114 76 Z" fill="#4ADE80" />
      {/* Gloss sheen */}
      <ellipse cx="109" cy="46" rx="8" ry="4" fill="#FFFFFF" opacity="0.35" transform="rotate(-24 109 46)" />

      {/* Sky-Blue Speech Bubble (Left) */}
      <rect x="20" y="24" width="66" height="36" rx="14" fill="#18A4E8" stroke="#0277BD" strokeWidth="2" />
      <path d="M70 58 L82 64 L78 52 Z" fill="#18A4E8" />
      <line x1="34" y1="38" x2="72" y2="38" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
      <line x1="34" y1="47" x2="58" y2="47" stroke="#D7FFB8" strokeWidth="3.5" strokeLinecap="round" />

      {/* Purple Speech Bubble (Right Top) */}
      <rect x="154" y="18" width="66" height="34" rx="14" fill="#CE82FF" stroke="#A450E0" strokeWidth="2" />
      <path d="M164 50 L154 58 L172 52 Z" fill="#CE82FF" />
      <circle cx="174" cy="35" r="3.2" fill="#FFFFFF" />
      <circle cx="187" cy="35" r="3.2" fill="#FFFFFF" />
      <circle cx="200" cy="35" r="3.2" fill="#FFFFFF" />

      {/* Sunny Gold Speech Bubble (Right Bottom) */}
      <rect x="148" y="72" width="70" height="32" rx="13" fill="#FFC800" stroke="#E09600" strokeWidth="2" />
      <line x1="162" y1="84" x2="204" y2="84" stroke="#5B3B00" strokeWidth="3" strokeLinecap="round" />
      <line x1="162" y1="92" x2="190" y2="92" stroke="#8C5D00" strokeWidth="2.8" strokeLinecap="round" />

      {/* Coral Mini Reaction Bubble (Left Bottom) */}
      <rect x="30" y="78" width="48" height="26" rx="12" fill="#FF9600" stroke="#D97B00" strokeWidth="2" />
      <path d="M54 85 L56 89 L60 90 L57 93 L58 97 L54 95 L50 97 L51 93 L48 90 L52 89 Z" fill="#FFFFFF" />
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. CUSTOM — Magical studio clapperboard, spotlight & golden sparkles       */
/* -------------------------------------------------------------------------- */
function CustomScene({ id }: { id: IdFn }) {
  return (
    <g>
      <defs>
        <linearGradient id={id('bg')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3B1E6D" />
          <stop offset="55%" stopColor="#6E35B8" />
          <stop offset="100%" stopColor="#B85CE6" />
        </linearGradient>
      </defs>

      <rect width="240" height="120" fill={`url(#${id('bg')})`} />

      {/* Spotlight beams */}
      <polygon points="40,0 130,120 70,120" fill="#FFFFFF" opacity="0.08" />
      <polygon points="200,0 165,120 110,120" fill="#FFE67D" opacity="0.1" />

      {/* Magic Sparkles */}
      <path d="M38 30 L41 38 L49 41 L41 44 L38 52 L35 44 L27 41 L35 38 Z" fill="#FFC800" />
      <path d="M202 22 L204.5 29 L211 31.5 L204.5 34 L202 41 L199.5 34 L193 31.5 L199.5 29 Z" fill="#84D8FF" />
      <path d="M188 74 L190 79 L195 81 L190 83 L188 88 L186 83 L181 81 L186 79 Z" fill="#FFC800" />
      <circle cx="58" cy="84" r="4" fill="#89E219" />
      <circle cx="172" cy="46" r="3" fill="#FF9600" />

      {/* Tilted Cinema Clapperboard */}
      <g transform="translate(120 66) rotate(-6)">
        <rect x="-46" y="-20" width="92" height="58" rx="10" fill="#231B30" stroke="#FFFFFF" strokeWidth="2.5" />
        {/* Clapper Top Bar (slightly open) */}
        <g transform="translate(-46 -22) rotate(-11)">
          <rect x="0" y="-12" width="92" height="14" rx="5" fill="#FFFFFF" stroke="#231B30" strokeWidth="2" />
          {[12, 34, 56, 78].map((x) => (
            <polygon key={x} points={`${x},-12 ${x + 10},-12 ${x + 4},2 ${x - 6},2`} fill="#FFC800" />
          ))}
        </g>
        {/* Inner Clapper Strip */}
        <rect x="-46" y="-20" width="92" height="12" rx="4" fill="#1CB0F6" />
        {[ -34, -12, 10, 32 ].map((x) => (
          <polygon key={x} points={`${x},-20 ${x + 10},-20 ${x + 4},-8 ${x - 6},-8`} fill="#FFFFFF" />
        ))}
        {/* Scene lines */}
        <line x1="-34" y1="4" x2="34" y2="4" stroke="#CE82FF" strokeWidth="3" strokeLinecap="round" />
        <line x1="-34" y1="16" x2="12" y2="16" stroke="#84D8FF" strokeWidth="3" strokeLinecap="round" />
        <circle cx="28" cy="18" r="7" fill="#18A4E8" />
        <polygon points="26,14.5 32,18 26,21.5" fill="#FFFFFF" />
      </g>
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. MARKET — Sunny bazaar stalls, scalloped awnings, produce & bunting      */
/* -------------------------------------------------------------------------- */
function MarketScene({ id }: { id: IdFn }) {
  return (
    <g>
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8ED8FF" />
          <stop offset="100%" stopColor="#FFF7DE" />
        </linearGradient>
      </defs>

      <rect width="240" height="120" fill={`url(#${id('sky')})`} />

      {/* Festive Overhead Bunting */}
      <path d="M0 14 Q120 30 240 14" stroke="#8C5327" strokeWidth="1.5" fill="none" />
      {[20, 48, 76, 104, 132, 160, 188, 216].map((x, i) => (
        <polygon
          key={x}
          points={`${x},18 ${x + 14},20 ${x + 6},31`}
          fill={['#FF4B4B', '#FFC800', '#18A4E8', '#14B8A6'][i % 4]}
        />
      ))}

      {/* Ground Cobblestone */}
      <rect x="0" y="96" width="240" height="24" fill="#E8D8BF" />

      {/* Left Produce Stall */}
      <rect x="18" y="42" width="96" height="58" rx="6" fill="#FFF9EE" stroke="#E0C9A6" strokeWidth="2" />
      {/* Coral & White Awning */}
      <rect x="12" y="34" width="108" height="16" rx="5" fill="#FF4B4B" />
      {[20, 42, 64, 86, 108].map((x) => (
        <rect key={x} x={x} y="34" width="11" height="16" fill="#FFFFFF" />
      ))}
      {/* Wooden Crates with Oranges & Apples */}
      <rect x="24" y="70" width="38" height="26" rx="4" fill="#C97F3A" />
      <circle cx="34" cy="68" r="6" fill="#FF9600" />
      <circle cx="44" cy="66" r="6" fill="#FFB020" />
      <circle cx="53" cy="68" r="6" fill="#FF9600" />

      <rect x="68" y="70" width="38" height="26" rx="4" fill="#B56E2D" />
      <circle cx="78" cy="68" r="6" fill="#22C55E" />
      <circle cx="88" cy="66" r="6" fill="#4ADE80" />
      <circle cx="98" cy="68" r="6" fill="#FF4B4B" />

      {/* Right Textile & Craft Stall */}
      <rect x="130" y="46" width="92" height="54" rx="6" fill="#FFF9EE" stroke="#E0C9A6" strokeWidth="2" />
      <rect x="124" y="38" width="104" height="15" rx="5" fill="#1CB0F6" />
      {[134, 156, 178, 200].map((x) => (
        <rect key={x} x={x} y="38" width="11" height="15" fill="#FFC800" />
      ))}
      {/* Folded Colorful Textiles / Sweaters */}
      <rect x="140" y="72" width="30" height="8" rx="3" fill="#CE82FF" />
      <rect x="140" y="81" width="30" height="8" rx="3" fill="#FF9600" />
      <rect x="140" y="90" width="30" height="8" rx="3" fill="#1CB0F6" />
      {/* Ceramic Vase */}
      <ellipse cx="194" cy="86" rx="10" ry="12" fill="#FF4B4B" />
      <rect x="189" y="70" width="10" height="8" rx="3" fill="#FF4B4B" />
      <line x1="184" y1="86" x2="204" y2="86" stroke="#FFC800" strokeWidth="3" />
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/* 9. TRAIN — Sleek bullet train, mountain backdrop & station platform clock  */
/* -------------------------------------------------------------------------- */
function TrainScene({ id }: { id: IdFn }) {
  return (
    <g>
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#65C9FF" />
          <stop offset="100%" stopColor="#E6F7FF" />
        </linearGradient>
      </defs>

      <rect width="240" height="120" fill={`url(#${id('sky')})`} />

      {/* Distant Mountain Peak */}
      <polygon points="105,74 162,22 218,74" fill="#7EAED4" />
      <polygon points="148,35 162,22 176,35 169,39 162,33 155,39" fill="#FFFFFF" />
      <ellipse cx="52" cy="24" rx="18" ry="6.5" fill="#FFFFFF" opacity="0.88" />

      {/* Station Overhead Canopy & Round Clock */}
      <rect x="0" y="0" width="240" height="12" fill="#2A3E59" />
      <line x1="48" y1="12" x2="48" y2="24" stroke="#2A3E59" strokeWidth="3" />
      <circle cx="48" cy="36" r="14" fill="#FFFFFF" stroke="#2A3E59" strokeWidth="3" />
      <line x1="48" y1="36" x2="48" y2="27" stroke="#2B2620" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="48" y1="36" x2="55" y2="39" stroke="#FF4B4B" strokeWidth="2" strokeLinecap="round" />

      {/* Platform Sign */}
      <rect x="86" y="18" width="52" height="18" rx="4" fill="#FFFFFF" stroke="#1CB0F6" strokeWidth="2" />
      <rect x="86" y="25" width="52" height="4" fill="#18A4E8" />

      {/* Sleek Bullet Train */}
      <path d="M0 54 L152 54 C184 54 206 66 212 78 C214 82 210 86 202 86 L0 86 Z" fill="#FFFFFF" stroke="#CFDCE8" strokeWidth="2" />
      {/* Signature Blue Racing Stripe */}
      <path d="M0 73 L198 73 C202 73 206 75 207 78 L0 78 Z" fill="#1CB0F6" />
      {/* Cockpit & Passenger Windows */}
      <path d="M150 58 C166 58 178 63 184 69 L150 69 Z" fill="#23364D" />
      {[16, 46, 76, 106].map((x) => (
        <rect key={x} x={x} y="59" width="22" height="10" rx="3.5" fill="#3B5575" />
      ))}

      {/* Clean Tiled Station Platform & Yellow Safety Strip */}
      <rect x="0" y="88" width="240" height="32" fill="#EFECE5" />
      <rect x="0" y="92" width="240" height="6" fill="#FFC800" />
      <line x1="0" y1="104" x2="240" y2="104" stroke="#DED8CC" strokeWidth="1.5" />
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/* 10. OFFICE — Sunlit studio desk, laptop charts, coffee mug & whiteboard    */
/* -------------------------------------------------------------------------- */
function OfficeScene({ id }: { id: IdFn }) {
  return (
    <g>
      <defs>
        <linearGradient id={id('wall')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FAF6EE" />
          <stop offset="100%" stopColor="#EFE6D6" />
        </linearGradient>
      </defs>

      <rect width="240" height="120" fill={`url(#${id('wall')})`} />

      {/* Big Sunlit Studio Window (Left) */}
      <rect x="14" y="12" width="66" height="66" rx="10" fill="#B8E7FF" stroke="#FFFFFF" strokeWidth="3.5" />
      <rect x="24" y="42" width="16" height="36" fill="#7AB8DB" opacity="0.6" />
      <rect x="44" y="32" width="20" height="46" fill="#63A5CC" opacity="0.5" />
      <line x1="47" y1="12" x2="47" y2="78" stroke="#FFFFFF" strokeWidth="2.5" />
      <line x1="14" y1="45" x2="80" y2="45" stroke="#FFFFFF" strokeWidth="2.5" />

      {/* Whiteboard with Sticky Notes (Right) */}
      <rect x="144" y="12" width="82" height="54" rx="8" fill="#FFFFFF" stroke="#D5CCBE" strokeWidth="2.5" />
      <rect x="154" y="22" width="16" height="16" rx="3" fill="#FFE169" />
      <rect x="176" y="22" width="16" height="16" rx="3" fill="#CE82FF" />
      <rect x="198" y="22" width="18" height="16" rx="3" fill="#89E219" />
      <line x1="154" y1="48" x2="212" y2="48" stroke="#1CB0F6" strokeWidth="3" strokeLinecap="round" />
      <line x1="154" y1="56" x2="196" y2="56" stroke="#C7BEB0" strokeWidth="2.5" strokeLinecap="round" />

      {/* Oak Desk */}
      <rect x="10" y="92" width="220" height="10" rx="5" fill="#D99B58" />
      <rect x="24" y="102" width="10" height="18" fill="#B57B3E" />
      <rect x="206" y="102" width="10" height="18" fill="#B57B3E" />

      {/* Sleek Laptop Center */}
      <rect x="86" y="50" width="68" height="42" rx="6" fill="#2B3340" stroke="#475366" strokeWidth="2" />
      <rect x="92" y="56" width="56" height="30" rx="3" fill="#EAF7FF" />
      {/* Colorful Chart Bars on Screen */}
      <rect x="100" y="72" width="8" height="11" rx="2" fill="#1CB0F6" />
      <rect x="112" y="66" width="8" height="17" rx="2" fill="#18A4E8" />
      <rect x="124" y="61" width="8" height="22" rx="2" fill="#CE82FF" />
      <rect x="136" y="68" width="6" height="15" rx="2" fill="#FF9600" />
      <rect x="78" y="90" width="84" height="4" rx="2" fill="#A9B3C2" />

      {/* Desk Mug */}
      <rect x="172" y="76" width="14" height="16" rx="3.5" fill="#FF9600" />
      <path d="M186 79 C191 79 191 88 186 88" stroke="#FF9600" strokeWidth="2.4" fill="none" />

      {/* Potted Monstera Plant */}
      <rect x="34" y="76" width="18" height="16" rx="4" fill="#FFFFFF" stroke="#D9CEBF" strokeWidth="1.5" />
      <circle cx="38" cy="68" r="8" fill="#22C55E" />
      <circle cx="48" cy="66" r="9" fill="#16A34A" />
      <circle cx="43" cy="60" r="7" fill="#4ADE80" />
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/* 11. PARK — Golden afternoon, lush rounded trees, park bench & footpath     */
/* -------------------------------------------------------------------------- */
function ParkScene({ id }: { id: IdFn }) {
  return (
    <g>
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7AD4FF" />
          <stop offset="70%" stopColor="#D7F3FF" />
          <stop offset="100%" stopColor="#FFF5D6" />
        </linearGradient>
      </defs>

      <rect width="240" height="120" fill={`url(#${id('sky')})`} />

      {/* Warm Sun & Soft Clouds */}
      <circle cx="42" cy="24" r="14" fill="#FFC800" />
      <ellipse cx="146" cy="22" rx="20" ry="7" fill="#FFFFFF" opacity="0.9" />
      <ellipse cx="162" cy="18" rx="13" ry="6" fill="#FFFFFF" opacity="0.9" />

      {/* Rolling Park Hills */}
      <ellipse cx="64" cy="98" rx="90" ry="30" fill="#4ADE80" />
      <ellipse cx="188" cy="100" rx="88" ry="34" fill="#22C55E" />

      {/* Winding Cream Footpath */}
      <path d="M0 108 Q84 96 146 104 Q198 110 240 102 L240 120 L0 120 Z" fill="#F5E6CC" />

      {/* Left Lush Tree */}
      <rect x="34" y="64" width="9" height="32" rx="4" fill="#8C5327" />
      <circle cx="38" cy="54" r="22" fill="#16A34A" />
      <circle cx="24" cy="60" r="14" fill="#22C55E" />
      <circle cx="52" cy="58" r="15" fill="#4ADE80" />

      {/* Right Cherry/Blossom Tree */}
      <rect x="196" y="60" width="9" height="36" rx="4" fill="#7D4922" />
      <circle cx="200" cy="50" r="22" fill="#FF92B4" />
      <circle cx="184" cy="56" r="15" fill="#FFB3CB" />
      <circle cx="215" cy="55" r="14" fill="#FF79A3" />

      {/* Park Lamp Post */}
      <rect x="156" y="38" width="4" height="58" fill="#3B4248" />
      <circle cx="158" cy="36" r="8" fill="#FFE67D" opacity="0.35" />
      <circle cx="158" cy="36" r="4.5" fill="#FFF2A6" />

      {/* Classic Wooden Park Bench */}
      <rect x="86" y="70" width="58" height="6" rx="2.5" fill="#D98B3A" />
      <rect x="86" y="79" width="58" height="6" rx="2.5" fill="#C4782B" />
      <rect x="84" y="88" width="62" height="6" rx="2.5" fill="#E39A4B" />
      <rect x="92" y="68" width="4" height="32" rx="2" fill="#3B4248" />
      <rect x="134" y="68" width="4" height="32" rx="2" fill="#3B4248" />

      {/* Floating Petals */}
      <ellipse cx="170" cy="70" rx="3" ry="1.8" fill="#FFB3CB" transform="rotate(24 170 70)" />
      <ellipse cx="146" cy="52" rx="2.6" ry="1.6" fill="#FFB3CB" transform="rotate(-18 146 52)" />
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/* 12. HOME — Cozy evening living room, emerald sofa, warm lamp & open book   */
/* -------------------------------------------------------------------------- */
function HomeScene({ id }: { id: IdFn }) {
  return (
    <g>
      <defs>
        <linearGradient id={id('wall')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF2DC" />
          <stop offset="100%" stopColor="#F5DEC2" />
        </linearGradient>
        <linearGradient id={id('lampGlow')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFE169" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FFE169" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width="240" height="120" fill={`url(#${id('wall')})`} />

      {/* Warm Floor */}
      <rect x="0" y="96" width="240" height="24" fill="#D9A875" />

      {/* Evening Window (Left) */}
      <rect x="18" y="14" width="52" height="58" rx="10" fill="#2A3B63" stroke="#FFFFFF" strokeWidth="3.5" />
      <path d="M36 28 A7 7 0 1 0 46 37 A5.5 5.5 0 1 1 36 28 Z" fill="#FFE680" />
      <circle cx="56" cy="28" r="1.6" fill="#FFF7D6" />
      <circle cx="50" cy="44" r="1.3" fill="#FFF7D6" />
      <line x1="18" y1="46" x2="70" y2="46" stroke="#FFFFFF" strokeWidth="2.2" />

      {/* Framed Wall Art */}
      <rect x="92" y="16" width="44" height="30" rx="5" fill="#FFFFFF" stroke="#C98A4B" strokeWidth="2.5" />
      <circle cx="106" cy="28" r="5" fill="#FF9600" />
      <path d="M98 41 L110 29 L118 36 L124 31 L132 41 Z" fill="#1CB0F6" />

      {/* Cozy Glowing Floor Lamp (Right) */}
      <polygon points="184,38 214,38 228,100 170,100" fill={`url(#${id('lampGlow')})`} />
      <rect x="197" y="38" width="4" height="62" fill="#8C5327" />
      <ellipse cx="199" cy="100" rx="12" ry="3.5" fill="#8C5327" />
      <path d="M180 40 C180 24 218 24 218 40 Z" fill="#FFC800" stroke="#E09600" strokeWidth="2" />

      {/* Plush Sky-Blue Sofa */}
      <rect x="64" y="58" width="98" height="36" rx="12" fill="#18A4E8" stroke="#0277BD" strokeWidth="2" />
      <rect x="56" y="72" width="16" height="24" rx="7" fill="#0277BD" />
      <rect x="154" y="72" width="16" height="24" rx="7" fill="#0277BD" />
      <rect x="70" y="78" width="86" height="16" rx="6" fill="#52C7FF" />
      {/* Cozy Throw Pillows */}
      <rect x="74" y="64" width="18" height="16" rx="5" fill="#FFC800" transform="rotate(-8 83 72)" />
      <rect x="134" y="64" width="18" height="16" rx="5" fill="#FF9600" transform="rotate(8 143 72)" />

      {/* Low Coffee Table with Open Book & Mug */}
      <rect x="86" y="98" width="66" height="7" rx="3.5" fill="#8C5127" />
      <rect x="94" y="105" width="5" height="12" fill="#6E3E1C" />
      <rect x="139" y="105" width="5" height="12" fill="#6E3E1C" />
      {/* Open Book */}
      <path d="M98 98 Q106 93 114 98 Q122 93 130 98 Z" fill="#FFFFFF" stroke="#D6CEBF" strokeWidth="1.2" />
      {/* Steaming Cocoa Mug */}
      <rect x="135" y="88" width="10" height="10" rx="2.5" fill="#1CB0F6" />
    </g>
  );
}

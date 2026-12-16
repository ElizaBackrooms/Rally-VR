/**
 * Catalog of 50 recognizable household, public-domain, sports, food & drink,
 * parks, and cultural brands that are legally safe and free to use on tables,
 * paddles, balls, floors, and stadium barriers (zero tech/coding brands).
 * All emblems are drawn procedurally via Canvas 2D vectors.
 */

export type BrandCategory =
  | 'Parks & Outdoors'
  | 'Space & Civic Icons'
  | 'Sports & Athletics'
  | 'Food & Drink'
  | 'Culture & Travel';

export type BrandGlyphShape =
  | 'pine-badge'
  | 'geyser-peak'
  | 'half-dome'
  | 'canyon-mesa'
  | 'palm-sun'
  | 'alpine-crest'
  | 'red-arch'
  | 'lighthouse-wave'
  | 'twin-pines'
  | 'coastal-shield'
  | 'orbit-meatball'
  | 'lunar-arc'
  | 'rocket-delta'
  | 'golden-disc'
  | 'sunburst-seal'
  | 'ocean-gull'
  | 'route-shield'
  | 'liberty-bell'
  | 'heraldic-star'
  | 'crossed-paddles'
  | 'varsity-crest'
  | 'three-star-ball'
  | 'laurel-wreath'
  | 'five-star'
  | 'gold-medal'
  | 'stadium-arch'
  | 'peak-stripe'
  | 'court-net'
  | 'barbell'
  | 'bottle-cap'
  | 'coffee-cup'
  | 'frothy-mug'
  | 'citrus-wheel'
  | 'wheat-stalk'
  | 'sparkle-bubbles'
  | 'ice-cream-cone'
  | 'tea-leaf'
  | 'pizza-slice'
  | 'diamond-crest'
  | 'globe-puzzle'
  | 'open-book'
  | 'temple-columns'
  | 'art-frame'
  | 'vinyl-disc'
  | 'music-note'
  | 'film-reel'
  | 'stage-star'
  | 'winged-crest'
  | 'crown-key';

export interface OpenBrand {
  id: string;
  name: string;
  shortMark: string;
  tagline: string;
  category: BrandCategory;
  license: string;
  primaryColor: string;
  accentColor: string;
  bgColor: string;
  glyph: BrandGlyphShape;
}

export const BRAND_CATEGORIES: BrandCategory[] = [
  'Parks & Outdoors',
  'Space & Civic Icons',
  'Sports & Athletics',
  'Food & Drink',
  'Culture & Travel',
];

export const OPEN_BRANDS: OpenBrand[] = [
  // 1. Parks & Outdoors (10)
  {
    id: 'national-parks',
    name: 'National Parks',
    shortMark: 'NPS',
    tagline: "America's Best Idea",
    category: 'Parks & Outdoors',
    license: 'US Public Domain',
    primaryColor: '#4ade80',
    accentColor: '#d6b57c',
    bgColor: '#1a2e1f',
    glyph: 'pine-badge',
  },
  {
    id: 'yellowstone',
    name: 'Yellowstone',
    shortMark: 'YSTN',
    tagline: 'Est. 1872 · Geyser Basin',
    category: 'Parks & Outdoors',
    license: 'Public Domain',
    primaryColor: '#f59e0b',
    accentColor: '#38bdf8',
    bgColor: '#1c1917',
    glyph: 'geyser-peak',
  },
  {
    id: 'yosemite',
    name: 'Yosemite',
    shortMark: 'YOS',
    tagline: 'Granite Valley Heritage',
    category: 'Parks & Outdoors',
    license: 'Public Domain',
    primaryColor: '#e2e8f0',
    accentColor: '#60a5fa',
    bgColor: '#0f172a',
    glyph: 'half-dome',
  },
  {
    id: 'grand-canyon',
    name: 'Grand Canyon',
    shortMark: 'GC',
    tagline: 'Rim to River · Arizona',
    category: 'Parks & Outdoors',
    license: 'Public Domain',
    primaryColor: '#ea580c',
    accentColor: '#fde047',
    bgColor: '#29150b',
    glyph: 'canyon-mesa',
  },
  {
    id: 'everglades',
    name: 'Everglades',
    shortMark: 'EVG',
    tagline: 'River of Grass · Florida',
    category: 'Parks & Outdoors',
    license: 'Public Domain',
    primaryColor: '#22c55e',
    accentColor: '#facc15',
    bgColor: '#052e16',
    glyph: 'palm-sun',
  },
  {
    id: 'glacier-park',
    name: 'Glacier National',
    shortMark: 'GLAC',
    tagline: 'Crown of the Continent',
    category: 'Parks & Outdoors',
    license: 'Public Domain',
    primaryColor: '#38bdf8',
    accentColor: '#f8fafc',
    bgColor: '#0c1938',
    glyph: 'alpine-crest',
  },
  {
    id: 'zion-canyon',
    name: 'Zion Canyon',
    shortMark: 'ZION',
    tagline: 'Red Rock Sanctuary',
    category: 'Parks & Outdoors',
    license: 'Public Domain',
    primaryColor: '#dc2626',
    accentColor: '#fbbf24',
    bgColor: '#271110',
    glyph: 'red-arch',
  },
  {
    id: 'acadia',
    name: 'Acadia Coast',
    shortMark: 'ACAD',
    tagline: 'Atlantic Granite & Pine',
    category: 'Parks & Outdoors',
    license: 'Public Domain',
    primaryColor: '#60a5fa',
    accentColor: '#f8fafc',
    bgColor: '#0b192c',
    glyph: 'lighthouse-wave',
  },
  {
    id: 'forest-service',
    name: 'U.S. Forest Service',
    shortMark: 'USFS',
    tagline: 'Caring for the Land',
    category: 'Parks & Outdoors',
    license: 'US Public Domain',
    primaryColor: '#16a34a',
    accentColor: '#facc15',
    bgColor: '#0f2417',
    glyph: 'twin-pines',
  },
  {
    id: 'pacific-coast-hwy',
    name: 'Pacific Coast Hwy',
    shortMark: 'CA 1',
    tagline: 'Highway 1 · California',
    category: 'Parks & Outdoors',
    license: 'US Public Domain',
    primaryColor: '#f8fafc',
    accentColor: '#0ea5e9',
    bgColor: '#082f49',
    glyph: 'coastal-shield',
  },

  // 2. Space & Civic Icons (10)
  {
    id: 'nasa',
    name: 'NASA',
    shortMark: 'NASA',
    tagline: 'Space Exploration',
    category: 'Space & Civic Icons',
    license: 'US Public Domain',
    primaryColor: '#1d4ed8',
    accentColor: '#ef4444',
    bgColor: '#0b1120',
    glyph: 'orbit-meatball',
  },
  {
    id: 'apollo-11',
    name: 'Apollo 11',
    shortMark: 'A-11',
    tagline: 'Moon Landing · 1969',
    category: 'Space & Civic Icons',
    license: 'US Public Domain',
    primaryColor: '#e2e8f0',
    accentColor: '#f59e0b',
    bgColor: '#09090b',
    glyph: 'lunar-arc',
  },
  {
    id: 'artemis',
    name: 'NASA Artemis',
    shortMark: 'ARTM',
    tagline: 'Return to the Moon',
    category: 'Space & Civic Icons',
    license: 'US Public Domain',
    primaryColor: '#dc2626',
    accentColor: '#f8fafc',
    bgColor: '#111827',
    glyph: 'rocket-delta',
  },
  {
    id: 'voyager',
    name: 'Voyager',
    shortMark: 'VGR',
    tagline: 'Golden Record Mission',
    category: 'Space & Civic Icons',
    license: 'US Public Domain',
    primaryColor: '#eab308',
    accentColor: '#fef08a',
    bgColor: '#1c1917',
    glyph: 'golden-disc',
  },
  {
    id: 'smithsonian',
    name: 'Smithsonian',
    shortMark: 'SI',
    tagline: 'Museums & Culture',
    category: 'Space & Civic Icons',
    license: 'CC0 Public Domain',
    primaryColor: '#eab308',
    accentColor: '#fef9c3',
    bgColor: '#172554',
    glyph: 'sunburst-seal',
  },
  {
    id: 'noaa',
    name: 'NOAA Weather',
    shortMark: 'NOAA',
    tagline: 'Ocean & Atmosphere',
    category: 'Space & Civic Icons',
    license: 'US Public Domain',
    primaryColor: '#0284c7',
    accentColor: '#e0f2fe',
    bgColor: '#082f49',
    glyph: 'ocean-gull',
  },
  {
    id: 'route-66',
    name: 'Route 66',
    shortMark: '66',
    tagline: 'The Mother Road',
    category: 'Space & Civic Icons',
    license: 'US Public Domain',
    primaryColor: '#f8fafc',
    accentColor: '#18181b',
    bgColor: '#18181b',
    glyph: 'route-shield',
  },
  {
    id: 'highway-101',
    name: 'Highway 101',
    shortMark: '101',
    tagline: 'West Coast Classic',
    category: 'Space & Civic Icons',
    license: 'US Public Domain',
    primaryColor: '#f8fafc',
    accentColor: '#0f172a',
    bgColor: '#0f172a',
    glyph: 'route-shield',
  },
  {
    id: 'liberty-heritage',
    name: 'Liberty Heritage',
    shortMark: '1776',
    tagline: 'Philadelphia · Classic',
    category: 'Space & Civic Icons',
    license: 'US Public Domain',
    primaryColor: '#d97706',
    accentColor: '#fef3c7',
    bgColor: '#1e1b18',
    glyph: 'liberty-bell',
  },
  {
    id: 'golden-eagle',
    name: 'Golden Eagle',
    shortMark: 'USA',
    tagline: 'Classic Civic Crest',
    category: 'Space & Civic Icons',
    license: 'US Public Domain',
    primaryColor: '#f59e0b',
    accentColor: '#f8fafc',
    bgColor: '#172554',
    glyph: 'heraldic-star',
  },

  // 3. Sports & Athletics (10)
  {
    id: 'grand-slam',
    name: 'Grand Slam',
    shortMark: 'SLAM',
    tagline: 'Championship Series',
    category: 'Sports & Athletics',
    license: 'Open Sport Mark',
    primaryColor: '#ef4444',
    accentColor: '#ffffff',
    bgColor: '#18181b',
    glyph: 'crossed-paddles',
  },
  {
    id: 'varsity-athletic',
    name: 'Varsity Athletic',
    shortMark: 'V',
    tagline: 'All-American Sport',
    category: 'Sports & Athletics',
    license: 'Open Sport Mark',
    primaryColor: '#f59e0b',
    accentColor: '#1e3a8a',
    bgColor: '#0f172a',
    glyph: 'varsity-crest',
  },
  {
    id: 'pro-tour-40',
    name: 'Pro Tour 40+',
    shortMark: '40+',
    tagline: 'Official Match Grade',
    category: 'Sports & Athletics',
    license: 'Open Sport Mark',
    primaryColor: '#f8fafc',
    accentColor: '#f97316',
    bgColor: '#18181b',
    glyph: 'three-star-ball',
  },
  {
    id: 'olympia-track',
    name: 'Olympia Track',
    shortMark: '1896',
    tagline: 'Est. 1896 · Athletics',
    category: 'Sports & Athletics',
    license: 'Public Heritage',
    primaryColor: '#eab308',
    accentColor: '#fef08a',
    bgColor: '#14261c',
    glyph: 'laurel-wreath',
  },
  {
    id: 'all-star-club',
    name: 'All-Star Club',
    shortMark: 'STAR',
    tagline: 'Premier League Goods',
    category: 'Sports & Athletics',
    license: 'Open Sport Mark',
    primaryColor: '#ef4444',
    accentColor: '#f8fafc',
    bgColor: '#0f172a',
    glyph: 'five-star',
  },
  {
    id: 'gold-medal',
    name: 'Gold Medal',
    shortMark: '1ST',
    tagline: 'First Place Standard',
    category: 'Sports & Athletics',
    license: 'Open Sport Mark',
    primaryColor: '#facc15',
    accentColor: '#2563eb',
    bgColor: '#18181b',
    glyph: 'gold-medal',
  },
  {
    id: 'stadium-classic',
    name: 'Stadium Classic',
    shortMark: 'STDM',
    tagline: 'Arena Equipment',
    category: 'Sports & Athletics',
    license: 'Open Sport Mark',
    primaryColor: '#38bdf8',
    accentColor: '#f8fafc',
    bgColor: '#0b1120',
    glyph: 'stadium-arch',
  },
  {
    id: 'summit-athletics',
    name: 'Summit Athletics',
    shortMark: 'PEAK',
    tagline: 'Peak Performance',
    category: 'Sports & Athletics',
    license: 'Open Sport Mark',
    primaryColor: '#f8fafc',
    accentColor: '#ef4444',
    bgColor: '#09090b',
    glyph: 'peak-stripe',
  },
  {
    id: 'courtside-pro',
    name: 'Courtside Pro',
    shortMark: 'PRO',
    tagline: 'Indoor Championship',
    category: 'Sports & Athletics',
    license: 'Open Sport Mark',
    primaryColor: '#10b981',
    accentColor: '#f8fafc',
    bgColor: '#042f2e',
    glyph: 'court-net',
  },
  {
    id: 'iron-barbell',
    name: 'Iron Barbell',
    shortMark: 'IRON',
    tagline: 'Strength & Conditioning',
    category: 'Sports & Athletics',
    license: 'Open Sport Mark',
    primaryColor: '#e4e4e7',
    accentColor: '#f97316',
    bgColor: '#18181b',
    glyph: 'barbell',
  },

  // 4. Food & Drink (10)
  {
    id: 'classic-cola',
    name: 'Classic Cola',
    shortMark: 'COLA',
    tagline: 'Ice Cold Refreshment',
    category: 'Food & Drink',
    license: 'Household Classic',
    primaryColor: '#dc2626',
    accentColor: '#ffffff',
    bgColor: '#2a0a0a',
    glyph: 'bottle-cap',
  },
  {
    id: 'roast-house-coffee',
    name: 'Roast House Coffee',
    shortMark: 'CAFE',
    tagline: 'Small Batch Espresso',
    category: 'Food & Drink',
    license: 'Household Classic',
    primaryColor: '#d97706',
    accentColor: '#fef3c7',
    bgColor: '#231710',
    glyph: 'coffee-cup',
  },
  {
    id: 'olde-root-beer',
    name: 'Olde Root Beer',
    shortMark: 'ROOT',
    tagline: 'Draft Barrel Craft',
    category: 'Food & Drink',
    license: 'Household Classic',
    primaryColor: '#b45309',
    accentColor: '#fef9c3',
    bgColor: '#1f140c',
    glyph: 'frothy-mug',
  },
  {
    id: 'sunbelt-lemonade',
    name: 'Sunbelt Lemonade',
    shortMark: 'LEMN',
    tagline: 'Fresh Squeezed Citrus',
    category: 'Food & Drink',
    license: 'Household Classic',
    primaryColor: '#facc15',
    accentColor: '#ffffff',
    bgColor: '#262109',
    glyph: 'citrus-wheel',
  },
  {
    id: 'corner-bakery',
    name: 'Corner Bakery',
    shortMark: 'BAKE',
    tagline: 'Fresh Daily Sourdough',
    category: 'Food & Drink',
    license: 'Household Classic',
    primaryColor: '#eab308',
    accentColor: '#fde68a',
    bgColor: '#241a0d',
    glyph: 'wheat-stalk',
  },
  {
    id: 'alpine-seltzer',
    name: 'Alpine Seltzer',
    shortMark: 'FIZZ',
    tagline: 'Crisp Mineral Water',
    category: 'Food & Drink',
    license: 'Household Classic',
    primaryColor: '#38bdf8',
    accentColor: '#e0f2fe',
    bgColor: '#082f49',
    glyph: 'sparkle-bubbles',
  },
  {
    id: 'creamery-co',
    name: 'Creamery Co.',
    shortMark: 'SCOOP',
    tagline: 'Old Fashioned Scoops',
    category: 'Food & Drink',
    license: 'Household Classic',
    primaryColor: '#f472b6',
    accentColor: '#fde68a',
    bgColor: '#271220',
    glyph: 'ice-cream-cone',
  },
  {
    id: 'kyoto-tea-house',
    name: 'Kyoto Tea House',
    shortMark: 'TEA',
    tagline: 'Ceremonial Green Tea',
    category: 'Food & Drink',
    license: 'Household Classic',
    primaryColor: '#4ade80',
    accentColor: '#dcfce7',
    bgColor: '#052e16',
    glyph: 'tea-leaf',
  },
  {
    id: 'brick-oven-pizza',
    name: 'Brick Oven Pizza',
    shortMark: 'PIZZA',
    tagline: 'Wood-Fired Classic',
    category: 'Food & Drink',
    license: 'Household Classic',
    primaryColor: '#f97316',
    accentColor: '#ef4444',
    bgColor: '#26110b',
    glyph: 'pizza-slice',
  },
  {
    id: 'ginger-ale-co',
    name: 'Ginger Ale Co.',
    shortMark: 'GINGR',
    tagline: 'Crisp Botanical Soda',
    category: 'Food & Drink',
    license: 'Household Classic',
    primaryColor: '#10b981',
    accentColor: '#facc15',
    bgColor: '#062b1f',
    glyph: 'diamond-crest',
  },

  // 5. Culture & Travel (10)
  {
    id: 'wikipedia',
    name: 'Wikipedia',
    shortMark: 'W',
    tagline: 'The Free Encyclopedia',
    category: 'Culture & Travel',
    license: 'CC BY-SA 4.0',
    primaryColor: '#e4e4e7',
    accentColor: '#94a3b8',
    bgColor: '#18181b',
    glyph: 'globe-puzzle',
  },
  {
    id: 'library-of-congress',
    name: 'Library of Congress',
    shortMark: 'LOC',
    tagline: "America's Library",
    category: 'Culture & Travel',
    license: 'US Public Domain',
    primaryColor: '#d4a373',
    accentColor: '#fefae0',
    bgColor: '#241a10',
    glyph: 'open-book',
  },
  {
    id: 'the-met-open',
    name: 'The Met Open',
    shortMark: 'MET',
    tagline: 'Fine Art Collection',
    category: 'Culture & Travel',
    license: 'CC0 Public Domain',
    primaryColor: '#ef4444',
    accentColor: '#f8fafc',
    bgColor: '#260b0b',
    glyph: 'temple-columns',
  },
  {
    id: 'national-gallery',
    name: 'National Gallery',
    shortMark: 'NGA',
    tagline: 'Masterworks Archive',
    category: 'Culture & Travel',
    license: 'CC0 Public Domain',
    primaryColor: '#fbbf24',
    accentColor: '#f8fafc',
    bgColor: '#171717',
    glyph: 'art-frame',
  },
  {
    id: 'hi-fi-vinyl',
    name: 'Hi-Fi Vinyl',
    shortMark: 'LP',
    tagline: '33⅓ RPM Stereo',
    category: 'Culture & Travel',
    license: 'Open Classic',
    primaryColor: '#f8fafc',
    accentColor: '#ef4444',
    bgColor: '#09090b',
    glyph: 'vinyl-disc',
  },
  {
    id: 'brass-and-jazz',
    name: 'Brass & Jazz',
    shortMark: 'JAZZ',
    tagline: 'Live Acoustic Sessions',
    category: 'Culture & Travel',
    license: 'Open Classic',
    primaryColor: '#f59e0b',
    accentColor: '#38bdf8',
    bgColor: '#0f172a',
    glyph: 'music-note',
  },
  {
    id: 'grand-cinema',
    name: 'Grand Cinema',
    shortMark: '35MM',
    tagline: 'Classic 35mm Film',
    category: 'Culture & Travel',
    license: 'Open Classic',
    primaryColor: '#fb923c',
    accentColor: '#f8fafc',
    bgColor: '#18181b',
    glyph: 'film-reel',
  },
  {
    id: 'marquee-theatre',
    name: 'Marquee Theatre',
    shortMark: 'SHOW',
    tagline: 'Live Stage & Arts',
    category: 'Culture & Travel',
    license: 'Open Classic',
    primaryColor: '#facc15',
    accentColor: '#ef4444',
    bgColor: '#220e12',
    glyph: 'stage-star',
  },
  {
    id: 'jetstream-airways',
    name: 'Jetstream Airways',
    shortMark: 'JET',
    tagline: 'Transcontinental Travel',
    category: 'Culture & Travel',
    license: 'Open Classic',
    primaryColor: '#38bdf8',
    accentColor: '#ffffff',
    bgColor: '#0c1938',
    glyph: 'winged-crest',
  },
  {
    id: 'grand-hotel',
    name: 'Grand Hotel',
    shortMark: 'GH',
    tagline: 'Heritage Hospitality',
    category: 'Culture & Travel',
    license: 'Open Classic',
    primaryColor: '#eab308',
    accentColor: '#fef3c7',
    bgColor: '#1f1810',
    glyph: 'crown-key',
  },
];

export function getOpenBrand(id: string | null | undefined): OpenBrand | null {
  if (!id) return null;
  return OPEN_BRANDS.find((b) => b.id === id) ?? null;
}

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points = 5,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points - Math.PI / 2;
    const rad = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/**
 * Draws a crisp procedural vector emblem for any of the 50 classic household &
 * public-domain brands centered at (cx, cy) within radius r.
 */
export function drawBrandGlyph(
  ctx: CanvasRenderingContext2D,
  brand: OpenBrand,
  cx: number,
  cy: number,
  r: number,
  overrideColor?: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const primary = overrideColor ?? brand.primaryColor;
  const accent = overrideColor ?? brand.accentColor;

  ctx.strokeStyle = primary;
  ctx.fillStyle = primary;
  ctx.lineWidth = Math.max(2, r * 0.1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (brand.glyph) {
    case 'pine-badge': {
      // Classic arrowhead shield + evergreen pine
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.9);
      ctx.quadraticCurveTo(r * 0.8, -r * 0.52, r * 0.68, r * 0.15);
      ctx.lineTo(0, r * 0.9);
      ctx.lineTo(-r * 0.68, r * 0.15);
      ctx.quadraticCurveTo(-r * 0.8, -r * 0.52, 0, -r * 0.9);
      ctx.stroke();

      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.56);
      ctx.lineTo(r * 0.4, r * 0.25);
      ctx.lineTo(-r * 0.4, r * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(-r * 0.08, r * 0.25, r * 0.16, r * 0.28);
      break;
    }
    case 'geyser-peak': {
      // Mountain ridge + geyser plume
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, r * 0.64);
      ctx.lineTo(-r * 0.2, -r * 0.18);
      ctx.lineTo(r * 0.18, r * 0.25);
      ctx.lineTo(r * 0.48, -r * 0.05);
      ctx.lineTo(r * 0.82, r * 0.64);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.12);
      ctx.lineTo(0, -r * 0.82);
      ctx.moveTo(0, -r * 0.62);
      ctx.quadraticCurveTo(-r * 0.28, -r * 0.82, -r * 0.36, -r * 0.48);
      ctx.moveTo(0, -r * 0.62);
      ctx.quadraticCurveTo(r * 0.28, -r * 0.82, r * 0.36, -r * 0.48);
      ctx.stroke();
      break;
    }
    case 'half-dome': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, r * 0.64);
      ctx.lineTo(-r * 0.12, -r * 0.72);
      ctx.quadraticCurveTo(r * 0.55, -r * 0.66, r * 0.82, r * 0.64);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-r * 0.12, -r * 0.72);
      ctx.lineTo(-r * 0.18, r * 0.64);
      ctx.stroke();
      break;
    }
    case 'canyon-mesa': {
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.84, r * 0.68);
      ctx.lineTo(-r * 0.6, -r * 0.15);
      ctx.lineTo(-r * 0.22, -r * 0.15);
      ctx.lineTo(-r * 0.06, r * 0.36);
      ctx.lineTo(r * 0.12, r * 0.36);
      ctx.lineTo(r * 0.28, -r * 0.32);
      ctx.lineTo(r * 0.66, -r * 0.32);
      ctx.lineTo(r * 0.84, r * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, -r * 0.56, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'palm-sun': {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, -r * 0.22, r * 0.42, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = primary;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.62);
      ctx.quadraticCurveTo(-r * 0.08, r * 0.1, 0, -r * 0.32);
      ctx.moveTo(0, -r * 0.32);
      ctx.quadraticCurveTo(-r * 0.48, -r * 0.58, -r * 0.72, -r * 0.16);
      ctx.moveTo(0, -r * 0.32);
      ctx.quadraticCurveTo(r * 0.48, -r * 0.58, r * 0.72, -r * 0.16);
      ctx.moveTo(-r * 0.72, r * 0.62);
      ctx.lineTo(r * 0.72, r * 0.62);
      ctx.stroke();
      break;
    }
    case 'alpine-crest': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, r * 0.65);
      ctx.lineTo(-r * 0.24, -r * 0.68);
      ctx.lineTo(r * 0.08, 0);
      ctx.lineTo(r * 0.38, -r * 0.48);
      ctx.lineTo(r * 0.85, r * 0.65);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-r * 0.24, -r * 0.68);
      ctx.lineTo(-r * 0.06, -r * 0.26);
      ctx.lineTo(-r * 0.24, -r * 0.34);
      ctx.lineTo(-r * 0.42, -r * 0.24);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'red-arch': {
      ctx.beginPath();
      ctx.arc(0, r * 0.55, r * 0.76, Math.PI, 0);
      ctx.lineTo(r * 0.42, r * 0.55);
      ctx.arc(0, r * 0.55, r * 0.42, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, -r * 0.46, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'lighthouse-wave': {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-r * 0.16, -r * 0.45);
      ctx.lineTo(r * 0.16, -r * 0.45);
      ctx.lineTo(r * 0.26, r * 0.48);
      ctx.lineTo(-r * 0.26, r * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.22, -r * 0.45);
      ctx.lineTo(0, -r * 0.8);
      ctx.lineTo(r * 0.22, -r * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = primary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, r * 0.64);
      ctx.quadraticCurveTo(-r * 0.4, r * 0.42, 0, r * 0.64);
      ctx.quadraticCurveTo(r * 0.4, r * 0.86, r * 0.8, r * 0.64);
      ctx.stroke();
      break;
    }
    case 'twin-pines': {
      for (const ox of [-r * 0.34, r * 0.34]) {
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.moveTo(ox, -r * 0.72);
        ctx.lineTo(ox + r * 0.38, r * 0.32);
        ctx.lineTo(ox - r * 0.38, r * 0.32);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.fillRect(ox - r * 0.07, r * 0.32, r * 0.14, r * 0.34);
      }
      break;
    }
    case 'coastal-shield': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.84);
      ctx.quadraticCurveTo(r * 0.78, -r * 0.56, r * 0.72, r * 0.18);
      ctx.quadraticCurveTo(r * 0.62, r * 0.68, 0, r * 0.86);
      ctx.quadraticCurveTo(-r * 0.62, r * 0.68, -r * 0.72, r * 0.18);
      ctx.quadraticCurveTo(-r * 0.78, -r * 0.56, 0, -r * 0.84);
      ctx.stroke();
      ctx.fillStyle = primary;
      ctx.font = `800 ${Math.round(r * 0.62)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('1', 0, r * 0.04);
      break;
    }
    case 'orbit-meatball': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(2, r * 0.14);
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, r * 0.45);
      ctx.lineTo(0, -r * 0.65);
      ctx.lineTo(r * 0.72, r * 0.45);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, r * 0.08);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.94, r * 0.34, -0.45, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'lunar-arc': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0.45, Math.PI * 1.75);
      ctx.stroke();
      ctx.fillStyle = accent;
      drawStarPath(ctx, r * 0.32, -r * 0.24, r * 0.28, r * 0.12, 5);
      ctx.fill();
      break;
    }
    case 'rocket-delta': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.88);
      ctx.lineTo(r * 0.72, r * 0.72);
      ctx.lineTo(0, r * 0.34);
      ctx.lineTo(-r * 0.72, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, r * 0.25);
      ctx.quadraticCurveTo(0, -r * 0.18, r * 0.56, -r * 0.42);
      ctx.stroke();
      break;
    }
    case 'golden-disc': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sunburst-seal': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56);
        ctx.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
        ctx.stroke();
      }
      break;
    }
    case 'ocean-gull': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-r * 0.64, -r * 0.08);
      ctx.quadraticCurveTo(-r * 0.28, -r * 0.45, 0, -r * 0.12);
      ctx.quadraticCurveTo(r * 0.28, -r * 0.45, r * 0.64, -r * 0.08);
      ctx.moveTo(-r * 0.58, r * 0.34);
      ctx.quadraticCurveTo(0, r * 0.06, r * 0.58, r * 0.34);
      ctx.stroke();
      break;
    }
    case 'route-shield': {
      // Classic US Highway Route Shield (Route 66 / Highway 101)
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.68, -r * 0.78);
      ctx.quadraticCurveTo(-r * 0.32, -r * 0.6, 0, -r * 0.82);
      ctx.quadraticCurveTo(r * 0.32, -r * 0.6, r * 0.68, -r * 0.78);
      ctx.lineTo(r * 0.82, -r * 0.46);
      ctx.quadraticCurveTo(r * 0.68, -r * 0.22, r * 0.78, r * 0.18);
      ctx.quadraticCurveTo(r * 0.72, r * 0.66, 0, r * 0.88);
      ctx.quadraticCurveTo(-r * 0.72, r * 0.66, -r * 0.78, r * 0.18);
      ctx.quadraticCurveTo(-r * 0.68, -r * 0.22, -r * 0.82, -r * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = overrideColor ? '#09090b' : accent;
      ctx.lineWidth = Math.max(1.5, r * 0.08);
      ctx.stroke();

      ctx.fillStyle = overrideColor ? '#09090b' : accent;
      ctx.font = `900 ${Math.round(r * (brand.shortMark.length > 2 ? 0.62 : 0.78))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(brand.shortMark, 0, r * 0.1);
      break;
    }
    case 'liberty-bell': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, -r * 0.68);
      ctx.lineTo(r * 0.42, -r * 0.68);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, -r * 0.52);
      ctx.quadraticCurveTo(-r * 0.34, r * 0.15, -r * 0.66, r * 0.56);
      ctx.lineTo(r * 0.66, r * 0.56);
      ctx.quadraticCurveTo(r * 0.34, r * 0.15, r * 0.3, -r * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, r * 0.66, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'heraldic-star': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      ctx.stroke();
      drawStarPath(ctx, 0, 0, r * 0.64, r * 0.26, 5);
      ctx.fill();
      break;
    }
    case 'crossed-paddles': {
      // Crossed table tennis paddles + white ball
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.rotate(dir * 0.58);
        ctx.fillStyle = dir === -1 ? primary : accent;
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.22, r * 0.36, r * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d4a373';
        ctx.fillRect(-r * 0.1, r * 0.18, r * 0.2, r * 0.54);
        ctx.restore();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -r * 0.64, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'varsity-crest': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.76);
      ctx.lineTo(r * 0.72, -r * 0.76);
      ctx.lineTo(r * 0.72, r * 0.08);
      ctx.quadraticCurveTo(0, r * 0.88, 0, r * 0.88);
      ctx.quadraticCurveTo(0, r * 0.88, -r * 0.72, r * 0.08);
      ctx.closePath();
      ctx.stroke();
      ctx.font = `900 ${Math.round(r * 0.92)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('V', 0, -r * 0.04);
      break;
    }
    case 'three-star-ball': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = accent;
      for (const ox of [-r * 0.4, 0, r * 0.4]) {
        drawStarPath(ctx, ox, -r * 0.12, r * 0.18, r * 0.08, 5);
        ctx.fill();
      }
      ctx.fillStyle = primary;
      ctx.font = `800 ${Math.round(r * 0.44)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('40+', 0, r * 0.34);
      break;
    }
    case 'laurel-wreath': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, Math.PI * 0.22, Math.PI * 0.78, true);
      ctx.stroke();
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * 0.25 + (i / 8) * Math.PI * 1.5;
        ctx.fillStyle = i % 2 === 0 ? primary : accent;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * 0.18, r * 0.09, a + 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'five-star': {
      drawStarPath(ctx, 0, 0, r * 0.84, r * 0.34, 5);
      ctx.fill();
      ctx.fillStyle = accent;
      drawStarPath(ctx, 0, 0, r * 0.38, r * 0.16, 5);
      ctx.fill();
      break;
    }
    case 'gold-medal': {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, -r * 0.86);
      ctx.lineTo(-r * 0.06, -r * 0.86);
      ctx.lineTo(r * 0.12, -r * 0.22);
      ctx.lineTo(-r * 0.14, -r * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.42, -r * 0.86);
      ctx.lineTo(r * 0.06, -r * 0.86);
      ctx.lineTo(-r * 0.12, -r * 0.22);
      ctx.lineTo(r * 0.14, -r * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(0, r * 0.26, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      drawStarPath(ctx, 0, r * 0.26, r * 0.28, r * 0.12, 5);
      ctx.fill();
      break;
    }
    case 'stadium-arch': {
      ctx.beginPath();
      ctx.ellipse(0, r * 0.18, r * 0.84, r * 0.52, 0, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, r * 0.36, r * 0.84, r * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, -r * 0.32);
      ctx.lineTo(-r * 0.42, -r * 0.72);
      ctx.moveTo(r * 0.42, -r * 0.32);
      ctx.lineTo(r * 0.42, -r * 0.72);
      ctx.stroke();
      break;
    }
    case 'peak-stripe': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.86, r * 0.62);
      ctx.lineTo(-r * 0.16, -r * 0.76);
      ctx.lineTo(r * 0.34, r * 0.22);
      ctx.lineTo(r * 0.52, -r * 0.16);
      ctx.lineTo(r * 0.86, r * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(2, r * 0.12);
      ctx.beginPath();
      ctx.moveTo(-r * 0.76, r * 0.8);
      ctx.lineTo(r * 0.76, r * 0.8);
      ctx.stroke();
      break;
    }
    case 'court-net': {
      ctx.strokeRect(-r * 0.78, -r * 0.48, r * 1.56, r * 0.96);
      ctx.beginPath();
      for (let i = -2; i <= 2; i++) {
        ctx.moveTo(i * r * 0.26, -r * 0.48);
        ctx.lineTo(i * r * 0.26, r * 0.48);
      }
      ctx.moveTo(-r * 0.78, 0);
      ctx.lineTo(r * 0.78, 0);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillRect(-r * 0.84, -r * 0.52, r * 1.68, r * 0.16);
      break;
    }
    case 'barbell': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.84, 0);
      ctx.lineTo(r * 0.84, 0);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillRect(-r * 0.74, -r * 0.52, r * 0.22, r * 1.04);
      ctx.fillRect(r * 0.52, -r * 0.52, r * 0.22, r * 1.04);
      ctx.fillStyle = primary;
      ctx.fillRect(-r * 0.9, -r * 0.34, r * 0.14, r * 0.68);
      ctx.fillRect(r * 0.76, -r * 0.34, r * 0.14, r * 0.68);
      break;
    }
    case 'bottle-cap': {
      ctx.beginPath();
      const teeth = 16;
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i * Math.PI) / teeth;
        const rad = i % 2 === 0 ? r * 0.88 : r * 0.74;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, r * 0.08);
      ctx.quadraticCurveTo(0, -r * 0.32, r * 0.52, r * 0.08);
      ctx.stroke();
      break;
    }
    case 'coffee-cup': {
      ctx.beginPath();
      ctx.roundRect(-r * 0.56, -r * 0.2, r * 0.96, r * 0.76, [0, 0, r * 0.36, r * 0.36]);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.4, r * 0.14, r * 0.24, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.strokeStyle = accent;
      for (const sx of [-r * 0.24, r * 0.08]) {
        ctx.beginPath();
        ctx.moveTo(sx, -r * 0.36);
        ctx.quadraticCurveTo(sx - r * 0.14, -r * 0.58, sx + r * 0.06, -r * 0.78);
        ctx.stroke();
      }
      break;
    }
    case 'frothy-mug': {
      ctx.fillStyle = primary;
      ctx.fillRect(-r * 0.48, -r * 0.26, r * 0.84, r * 0.96);
      ctx.beginPath();
      ctx.arc(r * 0.36, r * 0.18, r * 0.28, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.fillStyle = accent;
      for (const [fx, fy, fr] of [
        [-r * 0.28, -r * 0.34, r * 0.24],
        [0, -r * 0.44, r * 0.28],
        [r * 0.26, -r * 0.32, r * 0.22],
      ]) {
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'citrus-wheel': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
        ctx.stroke();
      }
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'wheat-stalk': {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.82);
      ctx.lineTo(0, -r * 0.74);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const y = r * 0.32 - i * r * 0.3;
        ctx.beginPath();
        ctx.ellipse(-r * 0.26, y, r * 0.24, r * 0.1, 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(r * 0.26, y, r * 0.24, r * 0.1, -0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'sparkle-bubbles': {
      for (const [bx, by, br] of [
        [-r * 0.32, r * 0.26, r * 0.34],
        [r * 0.34, -r * 0.18, r * 0.28],
        [-r * 0.16, -r * 0.46, r * 0.18],
        [r * 0.24, r * 0.44, r * 0.16],
      ]) {
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'ice-cream-cone': {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, -r * 0.04);
      ctx.lineTo(r * 0.38, -r * 0.04);
      ctx.lineTo(0, r * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(0, -r * 0.24, r * 0.44, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'tea-leaf': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, r * 0.62);
      ctx.quadraticCurveTo(-r * 0.68, -r * 0.56, r * 0.68, -r * 0.68);
      ctx.quadraticCurveTo(r * 0.56, r * 0.68, -r * 0.62, r * 0.62);
      ctx.fill();
      ctx.strokeStyle = '#052e16';
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, r * 0.52);
      ctx.lineTo(r * 0.42, -r * 0.42);
      ctx.stroke();
      break;
    }
    case 'pizza-slice': {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.82);
      ctx.lineTo(-r * 0.66, -r * 0.56);
      ctx.quadraticCurveTo(0, -r * 0.82, r * 0.66, -r * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      for (const [px, py] of [
        [-r * 0.16, -r * 0.24],
        [r * 0.18, -r * 0.12],
        [-r * 0.02, r * 0.22],
      ]) {
        ctx.beginPath();
        ctx.arc(px, py, r * 0.13, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'diamond-crest': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.84);
      ctx.lineTo(r * 0.78, 0);
      ctx.lineTo(0, r * 0.84);
      ctx.lineTo(-r * 0.78, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.42);
      ctx.lineTo(r * 0.4, 0);
      ctx.lineTo(0, r * 0.42);
      ctx.lineTo(-r * 0.4, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'globe-puzzle': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.36, r * 0.8, 0, 0, Math.PI * 2);
      ctx.moveTo(-r * 0.8, 0);
      ctx.lineTo(r * 0.8, 0);
      ctx.stroke();
      break;
    }
    case 'open-book': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.42);
      ctx.quadraticCurveTo(-r * 0.46, -r * 0.66, -r * 0.84, -r * 0.44);
      ctx.lineTo(-r * 0.84, r * 0.56);
      ctx.quadraticCurveTo(-r * 0.42, r * 0.34, 0, r * 0.56);
      ctx.quadraticCurveTo(r * 0.42, r * 0.34, r * 0.84, r * 0.56);
      ctx.lineTo(r * 0.84, -r * 0.44);
      ctx.quadraticCurveTo(r * 0.46, -r * 0.66, 0, -r * 0.42);
      ctx.moveTo(0, -r * 0.42);
      ctx.lineTo(0, r * 0.56);
      ctx.stroke();
      break;
    }
    case 'temple-columns': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, -r * 0.34);
      ctx.lineTo(0, -r * 0.82);
      ctx.lineTo(r * 0.82, -r * 0.34);
      ctx.closePath();
      ctx.stroke();
      for (const cxCol of [-r * 0.52, 0, r * 0.52]) {
        ctx.beginPath();
        ctx.moveTo(cxCol, -r * 0.24);
        ctx.lineTo(cxCol, r * 0.56);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, r * 0.66);
      ctx.lineTo(r * 0.82, r * 0.66);
      ctx.stroke();
      break;
    }
    case 'art-frame': {
      ctx.strokeRect(-r * 0.78, -r * 0.64, r * 1.56, r * 1.28);
      ctx.strokeStyle = accent;
      ctx.strokeRect(-r * 0.52, -r * 0.4, r * 1.04, r * 0.8);
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(-r * 0.18, -r * 0.1, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'vinyl-disc': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'music-note': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.32, r * 0.44);
      ctx.lineTo(-r * 0.32, -r * 0.56);
      ctx.lineTo(r * 0.52, -r * 0.72);
      ctx.lineTo(r * 0.52, r * 0.28);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-r * 0.48, r * 0.48, r * 0.22, r * 0.16, -0.35, 0, Math.PI * 2);
      ctx.ellipse(r * 0.36, r * 0.32, r * 0.22, r * 0.16, -0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'film-reel': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'stage-star': {
      drawStarPath(ctx, 0, 0, r * 0.86, r * 0.3, 8);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'winged-crest': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.88, -r * 0.28);
      ctx.lineTo(-r * 0.18, -r * 0.28);
      ctx.lineTo(0, -r * 0.52);
      ctx.lineTo(r * 0.18, -r * 0.28);
      ctx.lineTo(r * 0.88, -r * 0.28);
      ctx.lineTo(r * 0.62, r * 0.12);
      ctx.lineTo(r * 0.26, r * 0.12);
      ctx.lineTo(0, r * 0.46);
      ctx.lineTo(-r * 0.26, r * 0.12);
      ctx.lineTo(-r * 0.62, r * 0.12);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'crown-key': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, r * 0.46);
      ctx.lineTo(-r * 0.78, -r * 0.38);
      ctx.lineTo(-r * 0.3, r * 0.04);
      ctx.lineTo(0, -r * 0.62);
      ctx.lineTo(r * 0.3, r * 0.04);
      ctx.lineTo(r * 0.78, -r * 0.38);
      ctx.lineTo(r * 0.72, r * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(-r * 0.72, r * 0.54, r * 1.44, r * 0.16);
      break;
    }
    default: {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = `800 ${Math.round(r * 0.52)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(brand.shortMark.slice(0, 4), 0, r * 0.04);
      break;
    }
  }

  ctx.restore();
}

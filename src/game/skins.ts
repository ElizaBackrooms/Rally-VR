export type TablePattern =
  | 'matte-pro'
  | 'wood-grain'
  | 'carbon-weave'
  | 'marble-vein'
  | 'slate-stone'
  | 'circuit-grid'
  | 'clay-grain'
  | 'lacquer-sheen';

export interface TableSkin {
  id: string;
  name: string;
  subtitle: string;
  surfaceColor: string;
  secondaryColor: string;
  lineColor: string;
  apronColor: string;
  legColor: string;
  netColor: string;
  netTapeColor: string;
  roughness: number;
  metalness: number;
  clearcoat: number;
  pattern: TablePattern;
  emissiveLines?: boolean;
  swatchGradient: [string, string, string];
}

export type BallPattern =
  | 'classic-star'
  | 'dual-spin'
  | 'stripe-band'
  | 'carbon-hex'
  | 'metallic-gold'
  | 'ember-ring'
  | 'jade-swirl'
  | 'pearl-blossom';

export interface BallSkin {
  id: string;
  name: string;
  subtitle: string;
  primaryColor: string;
  secondaryColor: string;
  stampColor: string;
  trailColor: string;
  roughness: number;
  metalness: number;
  clearcoat: number;
  emissive?: string;
  emissiveIntensity?: number;
  pattern: BallPattern;
  swatchColors: [string, string];
}

export interface PaddleSkin {
  id: string;
  name: string;
  subtitle: string;
  forehandColor: string;
  backhandColor: string;
  bladeWoodColor: string;
  handlePrimary: string;
  handleStripe: string;
  edgeTapeColor: string;
  buttCapColor: string;
  rubberRoughness: number;
  bladeMetalness: number;
  spinBoost: number; // Subtle visual/feel trait 0.96 - 1.06
  speedBoost: number;
  swatchColors: [string, string, string];
}

export type ArenaThemeId =
  | 'olympic-arena'
  | 'kyoto-dojo'
  | 'rooftop-skyline'
  | 'beach-pavilion'
  | 'underground-club';

export interface ArenaSkin {
  id: ArenaThemeId;
  name: string;
  subtitle: string;
  crowdStyle: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  fogDensity: number;
  floorColor: string;
  floorAccent: string;
  keyLightColor: string;
  keyLightIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  rimLightColor: string;
  rimLightIntensity: number;
  accentLightColor: string;
  crowdPalette: string[];
  crowdCount: number;
  outdoor: boolean;
  swatchColors: [string, string, string];
}

export const TABLE_SKINS: TableSkin[] = [
  {
    id: 'pro-blue',
    name: 'ITTF Pro Blue',
    subtitle: 'Tournament Matte · Steel Truss',
    surfaceColor: '#134074',
    secondaryColor: '#0e325c',
    lineColor: '#f8fafc',
    apronColor: '#0f172a',
    legColor: '#334155',
    netColor: '#18181b',
    netTapeColor: '#f8fafc',
    roughness: 0.42,
    metalness: 0.05,
    clearcoat: 0.12,
    pattern: 'matte-pro',
    swatchGradient: ['#134074', '#0e325c', '#f8fafc'],
  },
  {
    id: 'classic-green',
    name: 'Heritage Emerald',
    subtitle: 'Club Forest · Walnut Apron',
    surfaceColor: '#165b3c',
    secondaryColor: '#0f452d',
    lineColor: '#f5f0e1',
    apronColor: '#4a2e1b',
    legColor: '#27272a',
    netColor: '#1c1917',
    netTapeColor: '#f5f0e1',
    roughness: 0.48,
    metalness: 0.04,
    clearcoat: 0.08,
    pattern: 'matte-pro',
    swatchGradient: ['#165b3c', '#0f452d', '#f5f0e1'],
  },
  {
    id: 'obsidian-carbon',
    name: 'Carbon Fiber Tour',
    subtitle: 'Twill Weave · Titanium Lines',
    surfaceColor: '#1c1f26',
    secondaryColor: '#111318',
    lineColor: '#cbd5e1',
    apronColor: '#090a0d',
    legColor: '#3f3f46',
    netColor: '#09090b',
    netTapeColor: '#e2e8f0',
    roughness: 0.34,
    metalness: 0.25,
    clearcoat: 0.4,
    pattern: 'carbon-weave',
    swatchGradient: ['#1c1f26', '#111318', '#94a3b8'],
  },
  {
    id: 'imperial-walnut',
    name: 'Imperial Walnut',
    subtitle: 'Bookmatched Timber · Brass Inlay',
    surfaceColor: '#5c3a21',
    secondaryColor: '#3e2514',
    lineColor: '#e2b857',
    apronColor: '#2b180b',
    legColor: '#3b2416',
    netColor: '#29201a',
    netTapeColor: '#e2b857',
    roughness: 0.36,
    metalness: 0.08,
    clearcoat: 0.55,
    pattern: 'wood-grain',
    swatchGradient: ['#5c3a21', '#3e2514', '#e2b857'],
  },
  {
    id: 'crimson-arena',
    name: 'Beijing Crimson',
    subtitle: 'Finals Ruby · Anodized Black',
    surfaceColor: '#6f1826',
    secondaryColor: '#4e0f19',
    lineColor: '#fffbeb',
    apronColor: '#18181b',
    legColor: '#27272a',
    netColor: '#18181b',
    netTapeColor: '#fef3c7',
    roughness: 0.4,
    metalness: 0.08,
    clearcoat: 0.18,
    pattern: 'lacquer-sheen',
    swatchGradient: ['#6f1826', '#4e0f19', '#fffbeb'],
  },
  {
    id: 'arctic-slate',
    name: 'Nordic Slate',
    subtitle: 'Graphite Mineral · Pale Birch',
    surfaceColor: '#364152',
    secondaryColor: '#26303d',
    lineColor: '#e2e8f0',
    apronColor: '#d6c2a5',
    legColor: '#94a3b8',
    netColor: '#1e293b',
    netTapeColor: '#f1f5f9',
    roughness: 0.54,
    metalness: 0.06,
    clearcoat: 0.05,
    pattern: 'slate-stone',
    swatchGradient: ['#364152', '#26303d', '#d6c2a5'],
  },
  {
    id: 'tokyo-indigo',
    name: 'Tokyo Indigo',
    subtitle: 'Urushi Lacquer · Warm Gold',
    surfaceColor: '#1b264f',
    secondaryColor: '#121936',
    lineColor: '#f2c97d',
    apronColor: '#141115',
    legColor: '#6b5335',
    netColor: '#141726',
    netTapeColor: '#f2c97d',
    roughness: 0.3,
    metalness: 0.12,
    clearcoat: 0.65,
    pattern: 'lacquer-sheen',
    swatchGradient: ['#1b264f', '#121936', '#f2c97d'],
  },
  {
    id: 'terracotta-clay',
    name: 'Roland Terracotta',
    subtitle: 'Burnished Clay · Chalk Lines',
    surfaceColor: '#8d432a',
    secondaryColor: '#6b301c',
    lineColor: '#fafaf9',
    apronColor: '#292524',
    legColor: '#44403c',
    netColor: '#1c1917',
    netTapeColor: '#fafaf9',
    roughness: 0.64,
    metalness: 0.02,
    clearcoat: 0.02,
    pattern: 'clay-grain',
    swatchGradient: ['#8d432a', '#6b301c', '#fafaf9'],
  },
  {
    id: 'marble-atelier',
    name: 'Carrara Atelier',
    subtitle: 'Honed Stone · Champagne Brass',
    surfaceColor: '#d4d6d9',
    secondaryColor: '#b5bac0',
    lineColor: '#27272a',
    apronColor: '#a68b5b',
    legColor: '#78633e',
    netColor: '#27272a',
    netTapeColor: '#d4af6a',
    roughness: 0.28,
    metalness: 0.06,
    clearcoat: 0.45,
    pattern: 'marble-vein',
    swatchGradient: ['#d4d6d9', '#b5bac0', '#a68b5b'],
  },
  {
    id: 'neon-cyber',
    name: 'Midnight Circuit',
    subtitle: 'Satin Obsidian · Luminous Cyan',
    surfaceColor: '#0e131b',
    secondaryColor: '#080b10',
    lineColor: '#22d3ee',
    apronColor: '#09090b',
    legColor: '#1e293b',
    netColor: '#09090b',
    netTapeColor: '#22d3ee',
    roughness: 0.32,
    metalness: 0.22,
    clearcoat: 0.35,
    pattern: 'circuit-grid',
    emissiveLines: true,
    swatchGradient: ['#0e131b', '#080b10', '#22d3ee'],
  },
];

export const BALL_SKINS: BallSkin[] = [
  {
    id: 'ittf-white',
    name: '3-Star White',
    subtitle: 'ITTF 40+ ABS Competition',
    primaryColor: '#f8fafc',
    secondaryColor: '#e2e8f0',
    stampColor: '#0f172a',
    trailColor: '#ffffff',
    roughness: 0.38,
    metalness: 0.0,
    clearcoat: 0.1,
    pattern: 'classic-star',
    swatchColors: ['#f8fafc', '#cbd5e1'],
  },
  {
    id: 'pro-orange',
    name: 'Tournament Orange',
    subtitle: 'High-Contrast Match Spec',
    primaryColor: '#ff7a18',
    secondaryColor: '#ea580c',
    stampColor: '#1c1917',
    trailColor: '#fb923c',
    roughness: 0.36,
    metalness: 0.0,
    clearcoat: 0.12,
    pattern: 'classic-star',
    swatchColors: ['#ff7a18', '#ea580c'],
  },
  {
    id: 'dual-spin',
    name: 'Pro Spin Trainer',
    subtitle: 'Split Hemisphere Spin Read',
    primaryColor: '#f8fafc',
    secondaryColor: '#dc2626',
    stampColor: '#18181b',
    trailColor: '#f87171',
    roughness: 0.34,
    metalness: 0.0,
    clearcoat: 0.15,
    pattern: 'dual-spin',
    swatchColors: ['#f8fafc', '#dc2626'],
  },
  {
    id: 'gold-championship',
    name: '24K Championship',
    subtitle: 'Satin Brushed Gold Trophy',
    primaryColor: '#eab308',
    secondaryColor: '#a16207',
    stampColor: '#422006',
    trailColor: '#fde047',
    roughness: 0.22,
    metalness: 0.85,
    clearcoat: 0.45,
    pattern: 'metallic-gold',
    swatchColors: ['#facc15', '#a16207'],
  },
  {
    id: 'carbon-stealth',
    name: 'Carbon Hex Core',
    subtitle: 'Graphite Shell · Volt Seam',
    primaryColor: '#27272a',
    secondaryColor: '#a3e635',
    stampColor: '#bef264',
    trailColor: '#a3e635',
    roughness: 0.32,
    metalness: 0.3,
    clearcoat: 0.25,
    pattern: 'carbon-hex',
    swatchColors: ['#27272a', '#a3e635'],
  },
  {
    id: 'cobalt-comet',
    name: 'Cobalt Band',
    subtitle: 'Pearl White · Dual Royal Rings',
    primaryColor: '#f1f5f9',
    secondaryColor: '#2563eb',
    stampColor: '#1e3a8a',
    trailColor: '#60a5fa',
    roughness: 0.34,
    metalness: 0.05,
    clearcoat: 0.2,
    pattern: 'stripe-band',
    swatchColors: ['#f1f5f9', '#2563eb'],
  },
  {
    id: 'sakura-pearl',
    name: 'Sakura Pearl',
    subtitle: 'Blossom Iridescent Finish',
    primaryColor: '#fbcfe8',
    secondaryColor: '#be185d',
    stampColor: '#831843',
    trailColor: '#f472b6',
    roughness: 0.24,
    metalness: 0.15,
    clearcoat: 0.6,
    pattern: 'pearl-blossom',
    swatchColors: ['#fbcfe8', '#be185d'],
  },
  {
    id: 'emerald-tour',
    name: 'Optic Mint',
    subtitle: 'High-Vis Emerald Polymer',
    primaryColor: '#34d399',
    secondaryColor: '#065f46',
    stampColor: '#022c22',
    trailColor: '#6ee7b7',
    roughness: 0.35,
    metalness: 0.04,
    clearcoat: 0.18,
    pattern: 'stripe-band',
    swatchColors: ['#34d399', '#065f46'],
  },
  {
    id: 'obsidian-ember',
    name: 'Ember Meridian',
    subtitle: 'Matte Slate · Glowing Core',
    primaryColor: '#18181b',
    secondaryColor: '#f59e0b',
    stampColor: '#fbbf24',
    trailColor: '#f59e0b',
    roughness: 0.42,
    metalness: 0.2,
    clearcoat: 0.2,
    emissive: '#d97706',
    emissiveIntensity: 0.45,
    pattern: 'ember-ring',
    swatchColors: ['#18181b', '#f59e0b'],
  },
  {
    id: 'marble-jade',
    name: 'Celadon Jade',
    subtitle: 'Polished Mineral Swirl',
    primaryColor: '#a7f3d0',
    secondaryColor: '#0f766e',
    stampColor: '#115e59',
    trailColor: '#5eead4',
    roughness: 0.22,
    metalness: 0.1,
    clearcoat: 0.7,
    pattern: 'jade-swirl',
    swatchColors: ['#a7f3d0', '#0f766e'],
  },
];

export const PADDLE_SKINS: PaddleSkin[] = [
  {
    id: 'classic-red-black',
    name: 'ITTF Classic Pro',
    subtitle: 'Crimson / Charcoal · Hinoki Flared',
    forehandColor: '#d92626',
    backhandColor: '#26262b',
    bladeWoodColor: '#d9b382',
    handlePrimary: '#8c5a32',
    handleStripe: '#e7d2b0',
    edgeTapeColor: '#18181b',
    buttCapColor: '#cbd5e1',
    rubberRoughness: 0.48,
    bladeMetalness: 0.06,
    spinBoost: 1.0,
    speedBoost: 1.0,
    swatchColors: ['#d92626', '#26262b', '#8c5a32'],
  },
  {
    id: 'carbon-pro',
    name: 'Viscaria ALC',
    subtitle: 'Scarlet / Navy · Arylate Carbon',
    forehandColor: '#ef233c',
    backhandColor: '#1d3557',
    bladeWoodColor: '#475569',
    handlePrimary: '#1e3a5f',
    handleStripe: '#94a3b8',
    edgeTapeColor: '#0f172a',
    buttCapColor: '#38bdf8',
    rubberRoughness: 0.44,
    bladeMetalness: 0.35,
    spinBoost: 1.03,
    speedBoost: 1.05,
    swatchColors: ['#ef233c', '#1d3557', '#94a3b8'],
  },
  {
    id: 'imperial-gold',
    name: 'Sovereign Brass',
    subtitle: 'Gold Amber / Oxblood · Ebony',
    forehandColor: '#d97706',
    backhandColor: '#7f1d1d',
    bladeWoodColor: '#a87f47',
    handlePrimary: '#1c1917',
    handleStripe: '#eab308',
    edgeTapeColor: '#ca8a04',
    buttCapColor: '#facc15',
    rubberRoughness: 0.46,
    bladeMetalness: 0.45,
    spinBoost: 1.04,
    speedBoost: 1.02,
    swatchColors: ['#d97706', '#7f1d1d', '#eab308'],
  },
  {
    id: 'sakura-wood',
    name: 'Kyoto Cherry',
    subtitle: 'Rose Coral / Plum · Kiso Hinoki',
    forehandColor: '#f43f5e',
    backhandColor: '#881337',
    bladeWoodColor: '#e8c2a8',
    handlePrimary: '#9d434d',
    handleStripe: '#f8d7da',
    edgeTapeColor: '#3f3f46',
    buttCapColor: '#f43f5e',
    rubberRoughness: 0.48,
    bladeMetalness: 0.08,
    spinBoost: 1.05,
    speedBoost: 0.99,
    swatchColors: ['#f43f5e', '#881337', '#e8c2a8'],
  },
  {
    id: 'arctic-titanium',
    name: 'Nordic Titanium',
    subtitle: 'Glacier Blue / Slate · Brushed Alloy',
    forehandColor: '#0ea5e9',
    backhandColor: '#1e3a8a',
    bladeWoodColor: '#cbd5e1',
    handlePrimary: '#475569',
    handleStripe: '#e0f2fe',
    edgeTapeColor: '#334155',
    buttCapColor: '#e2e8f0',
    rubberRoughness: 0.45,
    bladeMetalness: 0.5,
    spinBoost: 1.01,
    speedBoost: 1.04,
    swatchColors: ['#0ea5e9', '#1e3a8a', '#e0f2fe'],
  },
  {
    id: 'emerald-viper',
    name: 'Emerald Spin',
    subtitle: 'Emerald / Forest · Tacky Spin Sheet',
    forehandColor: '#10b981',
    backhandColor: '#065f46',
    bladeWoodColor: '#9ca3af',
    handlePrimary: '#064e3b',
    handleStripe: '#6ee7b7',
    edgeTapeColor: '#022c22',
    buttCapColor: '#34d399',
    rubberRoughness: 0.52,
    bladeMetalness: 0.2,
    spinBoost: 1.06,
    speedBoost: 0.98,
    swatchColors: ['#10b981', '#065f46', '#6ee7b7'],
  },
  {
    id: 'royal-cobalt',
    name: 'Cobalt Control',
    subtitle: 'Royal Blue / Crimson · All-Round Maple',
    forehandColor: '#2563eb',
    backhandColor: '#b91c1c',
    bladeWoodColor: '#e2c799',
    handlePrimary: '#1e3a8a',
    handleStripe: '#f8fafc',
    edgeTapeColor: '#1e293b',
    buttCapColor: '#60a5fa',
    rubberRoughness: 0.48,
    bladeMetalness: 0.12,
    spinBoost: 1.02,
    speedBoost: 1.01,
    swatchColors: ['#2563eb', '#b91c1c', '#e2c799'],
  },
  {
    id: 'sunset-amber',
    name: 'Copper Drive',
    subtitle: 'Tangerine / Mahogany · Roasted Walnut',
    forehandColor: '#ea580c',
    backhandColor: '#7c2d12',
    bladeWoodColor: '#b47b4e',
    handlePrimary: '#5c3317',
    handleStripe: '#fb923c',
    edgeTapeColor: '#9a3412',
    buttCapColor: '#fdba74',
    rubberRoughness: 0.46,
    bladeMetalness: 0.25,
    spinBoost: 1.02,
    speedBoost: 1.04,
    swatchColors: ['#ea580c', '#7c2d12', '#fb923c'],
  },
  {
    id: 'stealth-matte',
    name: 'Obsidian Blackout',
    subtitle: 'Full Carbon Matte · Phantom Grip',
    forehandColor: '#27272a',
    backhandColor: '#09090b',
    bladeWoodColor: '#3f3f46',
    handlePrimary: '#18181b',
    handleStripe: '#52525b',
    edgeTapeColor: '#09090b',
    buttCapColor: '#71717a',
    rubberRoughness: 0.56,
    bladeMetalness: 0.4,
    spinBoost: 1.03,
    speedBoost: 1.03,
    swatchColors: ['#27272a', '#09090b', '#71717a'],
  },
  {
    id: 'ivory-atelier',
    name: 'Heritage Atelier',
    subtitle: 'Burgundy / Ivory Cream · Mahogany',
    forehandColor: '#9f1239',
    backhandColor: '#e7e5e4',
    bladeWoodColor: '#c89b6e',
    handlePrimary: '#5b2323',
    handleStripe: '#d6c19e',
    edgeTapeColor: '#44403c',
    buttCapColor: '#d4af6a',
    rubberRoughness: 0.48,
    bladeMetalness: 0.15,
    spinBoost: 1.04,
    speedBoost: 1.0,
    swatchColors: ['#9f1239', '#e7e5e4', '#5b2323'],
  },
];

export const ARENA_SKINS: ArenaSkin[] = [
  {
    id: 'olympic-arena',
    name: 'Grand Championship Arena',
    subtitle: 'World Finals Stadium · Broadcast Rig',
    crowdStyle: 'Tiered Stadium Spectators',
    skyTop: '#0b1120',
    skyBottom: '#172554',
    fogColor: '#0f172a',
    fogDensity: 0.022,
    floorColor: '#541b22',
    floorAccent: '#0f172a',
    keyLightColor: '#fff7ed',
    keyLightIntensity: 2.25,
    hemiSkyColor: '#93c5fd',
    hemiGroundColor: '#2b1216',
    hemiIntensity: 0.72,
    rimLightColor: '#60a5fa',
    rimLightIntensity: 1.15,
    accentLightColor: '#f59e0b',
    crowdPalette: ['#1e293b', '#334155', '#475569', '#7f1d1d', '#1e3a8a', '#3f3f46', '#cbd5e1'],
    crowdCount: 280,
    outdoor: false,
    swatchColors: ['#172554', '#7c2d2d', '#f59e0b'],
  },
  {
    id: 'kyoto-dojo',
    name: 'Kyoto Cedar Pavilion',
    subtitle: 'Shoji Lantern Hall · Autumn Courtyard',
    crowdStyle: 'Gallery Seated Spectators',
    skyTop: '#2c1e16',
    skyBottom: '#6b4226',
    fogColor: '#3a261b',
    fogDensity: 0.028,
    floorColor: '#8f6b47',
    floorAccent: '#5e442c',
    keyLightColor: '#ffedd5',
    keyLightIntensity: 2.1,
    hemiSkyColor: '#fde68a',
    hemiGroundColor: '#452c1a',
    hemiIntensity: 0.9,
    rimLightColor: '#fb923c',
    rimLightIntensity: 1.0,
    accentLightColor: '#f59e0b',
    crowdPalette: ['#1c1917', '#44403c', '#7c2d12', '#1e3a5f', '#d6d3d1', '#3f6212'],
    crowdCount: 140,
    outdoor: false,
    swatchColors: ['#6b4226', '#8f6b47', '#fde68a'],
  },
  {
    id: 'rooftop-skyline',
    name: 'Sunset Skyline Terrace',
    subtitle: 'Open-Air Penthouse · Twilight Horizon',
    crowdStyle: 'Terrace Lounge Crowd',
    skyTop: '#1e1b4b',
    skyBottom: '#c2593f',
    fogColor: '#4c2c3d',
    fogDensity: 0.018,
    floorColor: '#3f3f46',
    floorAccent: '#27272a',
    keyLightColor: '#fdba74',
    keyLightIntensity: 2.2,
    hemiSkyColor: '#c4b5fd',
    hemiGroundColor: '#3f2e2b',
    hemiIntensity: 0.95,
    rimLightColor: '#f97316',
    rimLightIntensity: 1.25,
    accentLightColor: '#fbbf24',
    crowdPalette: ['#f4f4f5', '#27272a', '#be185d', '#0ea5e9', '#d97706', '#a1a1aa'],
    crowdCount: 120,
    outdoor: true,
    swatchColors: ['#1e1b4b', '#c2593f', '#fdba74'],
  },
  {
    id: 'beach-pavilion',
    name: 'Coastal Surf Pavilion',
    subtitle: 'Oceanfront Timber Deck · Golden Sun',
    crowdStyle: 'Boardwalk Summer Crowd',
    skyTop: '#38bdf8',
    skyBottom: '#e0f2fe',
    fogColor: '#bae6fd',
    fogDensity: 0.014,
    floorColor: '#c29b6c',
    floorAccent: '#9c784e',
    keyLightColor: '#fffbeb',
    keyLightIntensity: 2.5,
    hemiSkyColor: '#7dd3fc',
    hemiGroundColor: '#c29b6c',
    hemiIntensity: 1.1,
    rimLightColor: '#fef08a',
    rimLightIntensity: 0.9,
    accentLightColor: '#0ea5e9',
    crowdPalette: ['#fef08a', '#fb7185', '#38bdf8', '#f8fafc', '#4ade80', '#fb923c'],
    crowdCount: 110,
    outdoor: true,
    swatchColors: ['#38bdf8', '#c29b6c', '#fef08a'],
  },
  {
    id: 'underground-club',
    name: 'Berlin Brick Club',
    subtitle: 'Industrial Vault · Street Championship',
    crowdStyle: 'Ringside Street Crowd',
    skyTop: '#09090b',
    skyBottom: '#18181b',
    fogColor: '#121113',
    fogDensity: 0.036,
    floorColor: '#27272a',
    floorAccent: '#18181b',
    keyLightColor: '#fef3c7',
    keyLightIntensity: 2.4,
    hemiSkyColor: '#94a3b8',
    hemiGroundColor: '#291714',
    hemiIntensity: 0.72,
    rimLightColor: '#ef4444',
    rimLightIntensity: 1.2,
    accentLightColor: '#22d3ee',
    crowdPalette: ['#18181b', '#3f3f46', '#991b1b', '#d4d4d8', '#ca8a04', '#0e7490'],
    crowdCount: 160,
    outdoor: false,
    swatchColors: ['#18181b', '#7f1d1d', '#fef3c7'],
  },
];

export interface SkinSelection {
  tableId: string;
  ballId: string;
  paddleId: string;
  arenaId: ArenaThemeId;
}

export const DEFAULT_SKINS: SkinSelection = {
  tableId: TABLE_SKINS[0].id,
  ballId: BALL_SKINS[0].id,
  paddleId: PADDLE_SKINS[0].id,
  arenaId: ARENA_SKINS[0].id,
};

const STORAGE_KEY = 'rally_vr_skin_selection_v1';

export function loadSkinSelection(): SkinSelection {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SKINS };
    const parsed = JSON.parse(raw) as Partial<SkinSelection>;
    const tableId = TABLE_SKINS.some((t) => t.id === parsed.tableId)
      ? parsed.tableId!
      : DEFAULT_SKINS.tableId;
    const ballId = BALL_SKINS.some((b) => b.id === parsed.ballId)
      ? parsed.ballId!
      : DEFAULT_SKINS.ballId;
    const paddleId = PADDLE_SKINS.some((p) => p.id === parsed.paddleId)
      ? parsed.paddleId!
      : DEFAULT_SKINS.paddleId;
    const arenaId = ARENA_SKINS.some((a) => a.id === parsed.arenaId)
      ? parsed.arenaId!
      : DEFAULT_SKINS.arenaId;
    return { tableId, ballId, paddleId, arenaId };
  } catch {
    return { ...DEFAULT_SKINS };
  }
}

export function saveSkinSelection(selection: SkinSelection): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // Ignore storage quota errors
  }
}

export function getTableSkin(id: string): TableSkin {
  return TABLE_SKINS.find((t) => t.id === id) ?? TABLE_SKINS[0];
}

export function getBallSkin(id: string): BallSkin {
  return BALL_SKINS.find((b) => b.id === id) ?? BALL_SKINS[0];
}

export function getPaddleSkin(id: string): PaddleSkin {
  return PADDLE_SKINS.find((p) => p.id === id) ?? PADDLE_SKINS[0];
}

export function getArenaSkin(id: ArenaThemeId): ArenaSkin {
  return ARENA_SKINS.find((a) => a.id === id) ?? ARENA_SKINS[0];
}

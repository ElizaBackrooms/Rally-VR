/**
 * Deep Custom Upload, Branding & Flooring Studio configuration and persistence.
 * Supports independent customization of Table, Ball, Paddle, and Arena Flooring.
 */

export type CustomSurfaceTarget = 'table' | 'ball' | 'paddle' | 'floor';

export type BrandFontStyle = 'athletic' | 'geometric' | 'mono' | 'editorial';

export type TablePlacement = 'dual-halves' | 'center-net' | 'corner-stamps' | 'watermark';
export type BallPlacement = 'equator-stamp' | 'dual-hemisphere' | 'wrap-band';
export type PaddlePlacement = 'center-sweetspot' | 'lower-badge' | 'both-sides';
export type FloorPlacement = 'center-court' | 'four-corners' | 'tiled-pattern' | 'under-table';

export type FloorMaterialPresetId =
  | 'arena-default'
  | 'olympic-rubber'
  | 'maple-hardwood'
  | 'herringbone-oak'
  | 'polished-concrete'
  | 'club-checkerboard'
  | 'kyoto-tatami'
  | 'terracotta-clay'
  | 'obsidian-carbon';

export interface FloorMaterialPreset {
  id: FloorMaterialPresetId;
  name: string;
  subtitle: string;
  baseColor: string;
  accentColor: string;
  roughness: number;
  pattern: 'default' | 'court' | 'wood' | 'herringbone' | 'concrete' | 'checker' | 'tatami' | 'clay' | 'carbon';
  swatchColors: [string, string];
}

export const FLOOR_MATERIAL_PRESETS: FloorMaterialPreset[] = [
  {
    id: 'arena-default',
    name: 'Arena Native',
    subtitle: 'Use active arena flooring',
    baseColor: '#541b22',
    accentColor: '#1e293b',
    roughness: 0.62,
    pattern: 'default',
    swatchColors: ['#541b22', '#1e293b'],
  },
  {
    id: 'olympic-rubber',
    name: 'ITTF Pro Mat',
    subtitle: 'Crimson tournament rubber',
    baseColor: '#691e27',
    accentColor: '#3f1016',
    roughness: 0.56,
    pattern: 'court',
    swatchColors: ['#691e27', '#3f1016'],
  },
  {
    id: 'maple-hardwood',
    name: 'Gym Maple',
    subtitle: 'Satin championship planks',
    baseColor: '#b98952',
    accentColor: '#8d6134',
    roughness: 0.36,
    pattern: 'wood',
    swatchColors: ['#b98952', '#8d6134'],
  },
  {
    id: 'herringbone-oak',
    name: 'Herringbone Oak',
    subtitle: 'Atelier chevron parquet',
    baseColor: '#8f643e',
    accentColor: '#5c3c22',
    roughness: 0.42,
    pattern: 'herringbone',
    swatchColors: ['#8f643e', '#5c3c22'],
  },
  {
    id: 'polished-concrete',
    name: 'Studio Concrete',
    subtitle: 'Architectural slate trowel',
    baseColor: '#3f444c',
    accentColor: '#272a30',
    roughness: 0.48,
    pattern: 'concrete',
    swatchColors: ['#3f444c', '#272a30'],
  },
  {
    id: 'club-checkerboard',
    name: 'Metro Checker',
    subtitle: 'Graphite & slate club tile',
    baseColor: '#27272a',
    accentColor: '#3f3f46',
    roughness: 0.44,
    pattern: 'checker',
    swatchColors: ['#27272a', '#52525b'],
  },
  {
    id: 'kyoto-tatami',
    name: 'Woven Tatami',
    subtitle: 'Natural rush grass mat',
    baseColor: '#8b995e',
    accentColor: '#5f6b3e',
    roughness: 0.85,
    pattern: 'tatami',
    swatchColors: ['#8b995e', '#5f6b3e'],
  },
  {
    id: 'terracotta-clay',
    name: 'Court Clay',
    subtitle: 'Fine matte mineral grain',
    baseColor: '#8f462d',
    accentColor: '#662f1c',
    roughness: 0.82,
    pattern: 'clay',
    swatchColors: ['#8f462d', '#662f1c'],
  },
  {
    id: 'obsidian-carbon',
    name: 'Carbon Grid',
    subtitle: 'Pro esports composite',
    baseColor: '#14171f',
    accentColor: '#22d3ee',
    roughness: 0.34,
    pattern: 'carbon',
    swatchColors: ['#14171f', '#22d3ee'],
  },
];

export interface SurfaceBrandLayer {
  enabled: boolean;
  brandId: string | null; // One of the 50 OPEN_BRANDS
  customImageDataUrl: string | null; // User-uploaded PNG/JPG/SVG data URL
  customImageName: string | null;
  brandName: string;
  tagline: string;
  fontStyle: BrandFontStyle;
  placement: string;
  scale: number; // 0.3 to 2.0
  opacity: number; // 0.15 to 1.0
  rotationDeg: number; // -180 to 180
  offsetX: number; // -0.4 to 0.4
  offsetY: number; // -0.4 to 0.4
  color: string;
  removeWhiteBg: boolean;
  monochromeTint: boolean;
}

export interface FloorCustomConfig extends SurfaceBrandLayer {
  materialPreset: FloorMaterialPresetId;
  useCustomColors: boolean;
  baseColor: string;
  accentColor: string;
  roughness: number; // 0.15 to 0.95
  tileRepeat: number; // 1 to 12
  customFloorTextureUrl: string | null;
  customFloorTextureName: string | null;
  showCourtLines: boolean;
}

export interface CustomStudioState {
  table: SurfaceBrandLayer;
  ball: SurfaceBrandLayer;
  paddle: SurfaceBrandLayer;
  floor: FloorCustomConfig;
  sponsorBarriersBrandId: string | null;
  sponsorBarriersText: string;
}

export function createDefaultSurfaceLayer(
  placement: string,
  color = '#ffffff',
): SurfaceBrandLayer {
  return {
    enabled: false,
    brandId: null,
    customImageDataUrl: null,
    customImageName: null,
    brandName: '',
    tagline: '',
    fontStyle: 'athletic',
    placement,
    scale: 1.0,
    opacity: 0.92,
    rotationDeg: 0,
    offsetX: 0,
    offsetY: 0,
    color,
    removeWhiteBg: false,
    monochromeTint: false,
  };
}

export function createDefaultCustomStudioState(): CustomStudioState {
  return {
    table: createDefaultSurfaceLayer('dual-halves', '#ffffff'),
    ball: createDefaultSurfaceLayer('equator-stamp', '#0f172a'),
    paddle: createDefaultSurfaceLayer('center-sweetspot', '#ffffff'),
    floor: {
      ...createDefaultSurfaceLayer('center-court', '#ffffff'),
      materialPreset: 'arena-default',
      useCustomColors: false,
      baseColor: '#541b22',
      accentColor: '#1e293b',
      roughness: 0.58,
      tileRepeat: 8,
      customFloorTextureUrl: null,
      customFloorTextureName: null,
      showCourtLines: true,
    },
    sponsorBarriersBrandId: 'threejs',
    sponsorBarriersText: '',
  };
}

const STUDIO_STORAGE_KEY = 'rally_vr_custom_studio_v1';

export function loadCustomStudioState(): CustomStudioState {
  const defaults = createDefaultCustomStudioState();
  try {
    const raw = localStorage.getItem(STUDIO_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<CustomStudioState>;
    return {
      table: { ...defaults.table, ...(parsed.table ?? {}) },
      ball: { ...defaults.ball, ...(parsed.ball ?? {}) },
      paddle: { ...defaults.paddle, ...(parsed.paddle ?? {}) },
      floor: { ...defaults.floor, ...(parsed.floor ?? {}) },
      sponsorBarriersBrandId:
        parsed.sponsorBarriersBrandId !== undefined
          ? parsed.sponsorBarriersBrandId
          : defaults.sponsorBarriersBrandId,
      sponsorBarriersText: parsed.sponsorBarriersText ?? '',
    };
  } catch {
    return defaults;
  }
}

export function saveCustomStudioState(state: CustomStudioState): void {
  try {
    localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded if user uploads multiple huge images; keep runtime state intact
  }
}

export function applyBrandToAllSurfaces(
  current: CustomStudioState,
  brandId: string,
  brandName: string,
  tagline: string,
  primaryColor: string,
): CustomStudioState {
  return {
    ...current,
    table: {
      ...current.table,
      enabled: true,
      brandId,
      customImageDataUrl: null,
      customImageName: null,
      brandName,
      tagline,
      color: primaryColor,
    },
    ball: {
      ...current.ball,
      enabled: true,
      brandId,
      customImageDataUrl: null,
      customImageName: null,
      brandName,
      tagline,
      color: primaryColor,
    },
    paddle: {
      ...current.paddle,
      enabled: true,
      brandId,
      customImageDataUrl: null,
      customImageName: null,
      brandName,
      tagline,
      color: primaryColor,
    },
    floor: {
      ...current.floor,
      enabled: true,
      brandId,
      customImageDataUrl: null,
      customImageName: null,
      brandName,
      tagline,
      color: primaryColor,
    },
    sponsorBarriersBrandId: brandId,
    sponsorBarriersText: brandName,
  };
}

export function getFontFamilyCss(style: BrandFontStyle): string {
  switch (style) {
    case 'athletic':
      return '"Barlow Condensed", "Impact", sans-serif';
    case 'mono':
      return '"JetBrains Mono", monospace';
    case 'editorial':
      return 'Georgia, "Times New Roman", serif';
    default:
      return '"Plus Jakarta Sans", system-ui, sans-serif';
  }
}

/**
 * Compresses an uploaded File into a crisp max-512px PNG data URL so 3D CanvasTexture
 * rendering stays instantaneous and localStorage persistence stays well under quota.
 */
export function processUploadedImageFile(file: File, maxDim = 512): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const src = String(reader.result ?? '');
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

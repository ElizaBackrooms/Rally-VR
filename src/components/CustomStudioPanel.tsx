import React, { useEffect, useRef, useState } from 'react';
import { getOpenBrand, OPEN_BRANDS } from '../game/brands';
import {
  BrandFontStyle,
  createDefaultCustomStudioState,
  createDefaultSurfaceLayer,
  CustomStudioState,
  CustomSurfaceTarget,
  FLOOR_MATERIAL_PRESETS,
  FloorCustomConfig,
  FloorMaterialPresetId,
  processUploadedImageFile,
  SurfaceBrandLayer,
} from '../game/customStudio';
import { LockerFocus } from '../three/PingPongEngine';
import { drawSurfaceBrandLayer, hasActiveBranding } from '../three/textures';

interface CustomStudioPanelProps {
  customStudio: CustomStudioState;
  onUpdateCustomStudio: (next: CustomStudioState) => void;
  onFocusChange: (focus: LockerFocus) => void;
  paddleRubberColor?: string;
}

const SURFACE_TABS: { id: CustomSurfaceTarget; label: string; noun: string }[] = [
  { id: 'table', label: 'Table', noun: 'Table' },
  { id: 'paddle', label: 'Paddle', noun: 'Paddle' },
  { id: 'ball', label: 'Ball', noun: 'Ball' },
  { id: 'floor', label: 'Floor', noun: 'Floor' },
];

const PLACEMENT_OPTIONS: Record<CustomSurfaceTarget, { id: string; label: string }[]> = {
  table: [
    { id: 'dual-halves', label: 'Dual Halves' },
    { id: 'center-net', label: 'Center Court' },
    { id: 'corner-stamps', label: '4 Corners' },
    { id: 'watermark', label: 'Watermark' },
  ],
  paddle: [
    { id: 'center-sweetspot', label: 'Sweetspot' },
    { id: 'lower-badge', label: 'Lower Badge' },
    { id: 'both-sides', label: 'Both Rubbers' },
  ],
  ball: [
    { id: 'equator-stamp', label: 'Equator Stamp' },
    { id: 'dual-hemisphere', label: 'Dual Side' },
    { id: 'wrap-band', label: 'Wrap Band' },
  ],
  floor: [
    { id: 'center-court', label: 'Court Aprons' },
    { id: 'four-corners', label: '4 Corners' },
    { id: 'tiled-pattern', label: 'Tiled Grid' },
    { id: 'under-table', label: 'Under Table' },
  ],
};

const FONT_OPTIONS: { id: BrandFontStyle; label: string }[] = [
  { id: 'athletic', label: 'Athletic' },
  { id: 'geometric', label: 'Geometric' },
  { id: 'mono', label: 'Mono' },
  { id: 'editorial', label: 'Editorial' },
];

const QUICK_COLORS = ['#ffffff', '#f59e0b', '#38bdf8', '#ef4444', '#10b981', '#0f172a'];

const SURFACE_PREVIEW_BG: Record<CustomSurfaceTarget, { fill: string; border: string; grid: string }> = {
  table: { fill: '#12386b', border: 'rgba(255,255,255,0.18)', grid: 'rgba(255,255,255,0.06)' },
  paddle: { fill: '#991b1b', border: 'rgba(255,255,255,0.18)', grid: 'rgba(255,255,255,0.06)' },
  ball: { fill: '#f4f4f5', border: 'rgba(24,24,27,0.18)', grid: 'rgba(24,24,27,0.07)' },
  floor: { fill: '#14424c', border: 'rgba(255,255,255,0.16)', grid: 'rgba(255,255,255,0.06)' },
};

const LogoLayerPreviewCanvas: React.FC<{
  layer: SurfaceBrandLayer;
  surface: CustomSurfaceTarget;
  paddleRubberColor?: string;
}> = ({ layer, surface, paddleRubberColor }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const palette = SURFACE_PREVIEW_BG[surface];
    const fill = surface === 'paddle' && paddleRubberColor ? paddleRubberColor : palette.fill;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, w, h);

    // Subtle registration crosshair so offset & rotation adjustments are immediately legible
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w / 2, 10);
    ctx.lineTo(w / 2, h - 10);
    ctx.moveTo(10, h / 2);
    ctx.lineTo(w - 10, h / 2);
    ctx.stroke();

    if (hasActiveBranding(layer)) {
      drawSurfaceBrandLayer(ctx, layer, w / 2, h / 2, h * 0.78, () => {
        setTick((t) => t + 1);
      });
    } else {
      ctx.fillStyle = surface === 'ball' ? 'rgba(24,24,27,0.42)' : 'rgba(255,255,255,0.42)';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        layer.enabled ? 'No logo or text yet' : 'Hidden on surface',
        w / 2,
        h / 2,
      );
    }
  }, [layer, surface, paddleRubberColor, tick]);

  return (
    <canvas
      ref={canvasRef}
      width={200}
      height={144}
      aria-label={`Live ${surface} logo preview`}
      className="w-[104px] h-[74px] rounded-md border border-zinc-700/90 shrink-0"
    />
  );
};

export const CustomStudioPanel: React.FC<CustomStudioPanelProps> = ({
  customStudio,
  onUpdateCustomStudio,
  onFocusChange,
  paddleRubberColor,
}) => {
  const [surface, setSurface] = useState<CustomSurfaceTarget>('table');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingLogo, setIsDraggingLogo] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const floorTexInputRef = useRef<HTMLInputElement | null>(null);

  const activeLayer: SurfaceBrandLayer = customStudio[surface];
  const surfaceMeta = SURFACE_TABS.find((t) => t.id === surface) ?? SURFACE_TABS[0];

  const handleSurfaceTab = (next: CustomSurfaceTarget) => {
    setSurface(next);
    setUploadError(null);
    onFocusChange(next);
  };

  const patchActiveLayer = (patch: Partial<SurfaceBrandLayer>) => {
    onUpdateCustomStudio({
      ...customStudio,
      [surface]: {
        ...customStudio[surface],
        ...patch,
      },
    });
  };

  const patchFloor = (patch: Partial<FloorCustomConfig>) => {
    onUpdateCustomStudio({
      ...customStudio,
      floor: {
        ...customStudio.floor,
        ...patch,
      },
    });
  };

  const handleLogoFile = async (file: File | undefined | null) => {
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await processUploadedImageFile(file, 512);
      patchActiveLayer({
        enabled: true,
        customImageDataUrl: dataUrl,
        customImageName: file.name,
        brandId: null,
      });
    } catch {
      setUploadError('Could not load that image. Please pick a PNG, JPG, SVG, or WebP file.');
    }
  };

  const handleFloorTextureFile = async (file: File | undefined | null) => {
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await processUploadedImageFile(file, 512);
      patchFloor({
        customFloorTextureUrl: dataUrl,
        customFloorTextureName: file.name,
      });
    } catch {
      setUploadError('Could not load that flooring image. Try a PNG, JPG, or WebP file.');
    }
  };

  const handleResetSurface = () => {
    if (surface === 'floor') {
      const def = createDefaultCustomStudioState().floor;
      onUpdateCustomStudio({ ...customStudio, floor: def });
    } else {
      const defaultPlacement = PLACEMENT_OPTIONS[surface][0].id;
      const defaultColor = surface === 'ball' ? '#0f172a' : '#ffffff';
      onUpdateCustomStudio({
        ...customStudio,
        [surface]: createDefaultSurfaceLayer(defaultPlacement, defaultColor),
      });
    }
  };

  const handleResetAll = () => {
    onUpdateCustomStudio(createDefaultCustomStudioState());
  };

  const placements = PLACEMENT_OPTIONS[surface];
  const placementColsClass = placements.length === 3 ? 'grid-cols-3' : 'grid-cols-2';
  const hasTransformOverride =
    activeLayer.scale !== 1 ||
    activeLayer.opacity !== 1 ||
    activeLayer.rotationDeg !== 0 ||
    activeLayer.offsetX !== 0 ||
    activeLayer.offsetY !== 0;

  return (
    <div className="flex flex-col gap-5 pb-4">
      {/* Surface Target Segmented Bar */}
      <div>
        <div
          role="tablist"
          aria-label="Custom upload surface target"
          className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-zinc-900 border border-zinc-800/90"
        >
          {SURFACE_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              data-studio-surface={item.id}
              aria-selected={surface === item.id}
              onClick={() => handleSurfaceTab(item.id)}
              className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap text-center ${
                surface === item.id
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {uploadError && (
          <div className="mt-2.5 px-3 py-2 rounded-lg bg-red-950/90 border border-red-700/70 text-xs text-red-200">
            {uploadError}
          </div>
        )}
      </div>

      {/* Live 2D Stamp Preview + Quick Surface Actions */}
      <div className="flex items-center gap-3.5">
        <LogoLayerPreviewCanvas
          layer={activeLayer}
          surface={surface}
          paddleRubberColor={paddleRubberColor}
        />
        <div className="min-w-0 flex-1 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-100 truncate">
              {surfaceMeta.noun} Stamp
            </span>
            <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={activeLayer.enabled}
                onChange={(e) => patchActiveLayer({ enabled: e.target.checked })}
                className="accent-amber-500"
              />
              Visible
            </label>
          </div>
          <div className="text-[11px] text-zinc-400">
            Edits {surfaceMeta.noun.toLowerCase()} only — other items stay unchanged.
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleResetSurface}
              className="px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-300 transition-colors cursor-pointer"
            >
              Reset {surfaceMeta.noun}
            </button>
            <button
              type="button"
              onClick={handleResetAll}
              className="px-2 py-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer"
            >
              Reset All
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated Flooring Material & Texture Section (First on Floor sub-tab) */}
      {surface === 'floor' && (
        <section className="border-t border-zinc-800/80 pt-4 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-amber-300 uppercase tracking-wider">
              Court Flooring Material
            </h3>
            <label className="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={customStudio.floor.showCourtLines}
                onChange={(e) => patchFloor({ showCourtLines: e.target.checked })}
                className="accent-amber-500"
              />
              Court Lines
            </label>
          </div>

          {/* Spacious 3×3 Grid for all 9 Flooring Presets (zero cramped/truncated titles) */}
          <div className="grid grid-cols-3 gap-2">
            {FLOOR_MATERIAL_PRESETS.map((preset) => {
              const selected =
                !customStudio.floor.customFloorTextureUrl &&
                customStudio.floor.materialPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-floor-preset={preset.id}
                  onClick={() =>
                    patchFloor({
                      materialPreset: preset.id as FloorMaterialPresetId,
                      baseColor: preset.baseColor,
                      accentColor: preset.accentColor,
                      roughness: preset.roughness,
                      useCustomColors: false,
                      customFloorTextureUrl: null,
                      customFloorTextureName: null,
                    })
                  }
                  className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-zinc-900 border-amber-400'
                      : 'bg-zinc-900/45 border-zinc-800 hover:border-zinc-600'
                  }`}
                >
                  <div
                    className="h-5 w-full rounded mb-1.5 border border-zinc-700/80"
                    style={{
                      background: `linear-gradient(135deg, ${preset.swatchColors[0]} 50%, ${preset.swatchColors[1]} 50%)`,
                    }}
                  />
                  <div className="text-[11px] font-medium text-zinc-100 leading-tight truncate">
                    {preset.name}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Custom Floor Photo Upload */}
          <div className="flex items-center justify-between gap-3 py-2 px-3 rounded-lg bg-zinc-900/60 border border-zinc-800">
            <div className="flex items-center gap-2.5 min-w-0">
              {customStudio.floor.customFloorTextureUrl ? (
                <img
                  src={customStudio.floor.customFloorTextureUrl}
                  alt="Custom floor texture"
                  className="w-9 h-9 rounded object-cover border border-zinc-700 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded bg-zinc-950 border border-zinc-800 flex items-center justify-center text-[10px] font-semibold text-zinc-500 shrink-0">
                  IMG
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-medium text-zinc-200 truncate">
                  {customStudio.floor.customFloorTextureName ?? 'Custom Floor Texture'}
                </div>
                <div className="text-[11px] text-zinc-500">PNG, JPG, or WebP</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => floorTexInputRef.current?.click()}
                className="px-2.5 py-1 rounded-md bg-zinc-100 hover:bg-white text-zinc-950 text-[11px] font-semibold cursor-pointer"
              >
                Upload
              </button>
              {customStudio.floor.customFloorTextureUrl && (
                <button
                  type="button"
                  onClick={() =>
                    patchFloor({
                      customFloorTextureUrl: null,
                      customFloorTextureName: null,
                    })
                  }
                  className="px-2 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] cursor-pointer"
                >
                  Clear
                </button>
              )}
              <input
                ref={floorTexInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  handleFloorTextureFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {/* Floor Color Override + Tile & Gloss Controls */}
          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={customStudio.floor.useCustomColors}
                onChange={(e) => patchFloor({ useCustomColors: e.target.checked })}
                className="accent-amber-500"
              />
              Custom Colors
            </label>
            <div className="flex items-center gap-3 text-xs text-zinc-400">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <span>Base</span>
                <input
                  type="color"
                  value={customStudio.floor.baseColor}
                  onChange={(e) =>
                    patchFloor({ baseColor: e.target.value, useCustomColors: true })
                  }
                  className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <span>Accent</span>
                <input
                  type="color"
                  value={customStudio.floor.accentColor}
                  onChange={(e) =>
                    patchFloor({ accentColor: e.target.value, useCustomColors: true })
                  }
                  className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="block">
              <div className="flex justify-between text-zinc-400 mb-1">
                <span>Tile Repeat</span>
                <span className="font-mono-num text-zinc-200">{customStudio.floor.tileRepeat}×</span>
              </div>
              <input
                type="range"
                min={1}
                max={12}
                step={1}
                value={customStudio.floor.tileRepeat}
                onChange={(e) => patchFloor({ tileRepeat: parseInt(e.target.value, 10) })}
                className="w-full accent-amber-500"
              />
            </label>
            <label className="block">
              <div className="flex justify-between text-zinc-400 mb-1">
                <span>Surface Gloss</span>
                <span className="font-mono-num text-zinc-200">
                  {Math.round((1 - customStudio.floor.roughness) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.15}
                max={0.95}
                step={0.05}
                value={customStudio.floor.roughness}
                onChange={(e) => patchFloor({ roughness: parseFloat(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>
          </div>
        </section>
      )}

      {/* Section 1: Logo & Emblem Source */}
      <section className="border-t border-zinc-800/80 pt-4 flex flex-col gap-3">
        <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
          Logo Source
        </h3>

        {/* Drag & Drop / File Upload Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingLogo(true);
          }}
          onDragLeave={() => setIsDraggingLogo(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingLogo(false);
            handleLogoFile(e.dataTransfer.files?.[0]);
          }}
          className={`p-3 rounded-lg border border-dashed transition-colors flex items-center justify-between gap-3 ${
            isDraggingLogo
              ? 'border-amber-400 bg-amber-500/10'
              : 'border-zinc-700/90 bg-zinc-900/50'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            {activeLayer.customImageDataUrl ? (
              <img
                src={activeLayer.customImageDataUrl}
                alt="Uploaded logo preview"
                className="w-10 h-10 rounded object-contain bg-zinc-800 border border-zinc-700 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded bg-zinc-950 border border-zinc-800 flex items-center justify-center text-[10px] font-semibold text-zinc-500 shrink-0">
                LOGO
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-medium text-zinc-200 truncate">
                {activeLayer.customImageName ?? 'Drop or upload a logo'}
              </div>
              <div className="text-[11px] text-zinc-500">PNG, SVG, JPG or WebP</div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold cursor-pointer"
            >
              Upload
            </button>
            {activeLayer.customImageDataUrl && (
              <button
                type="button"
                onClick={() =>
                  patchActiveLayer({ customImageDataUrl: null, customImageName: null })
                }
                className="px-2 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs cursor-pointer"
              >
                Remove
              </button>
            )}
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => {
                handleLogoFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {/* Built-in Brand Preset Picker */}
        <div>
          <label className="block text-xs text-zinc-400 mb-1.5">
            Or choose a classic / public-domain brand
          </label>
          <select
            aria-label="Select an open-license brand emblem"
            value={activeLayer.brandId ?? ''}
            onChange={(e) => {
              const id = e.target.value || null;
              const b = getOpenBrand(id);
              if (b) {
                patchActiveLayer({
                  enabled: true,
                  brandId: b.id,
                  customImageDataUrl: null,
                  customImageName: null,
                  brandName: b.name,
                  tagline: b.tagline,
                  color: b.primaryColor,
                });
              } else {
                patchActiveLayer({ brandId: null });
              }
            }}
            className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
          >
            <option value="">None (Custom Text / Upload Only)</option>
            {OPEN_BRANDS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} — {b.license}
              </option>
            ))}
          </select>
        </div>

        {/* Image Cleanup Options */}
        <div className="flex items-center gap-5">
          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={activeLayer.removeWhiteBg}
              onChange={(e) => patchActiveLayer({ removeWhiteBg: e.target.checked })}
              className="accent-amber-500"
            />
            Remove White BG
          </label>
          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={activeLayer.monochromeTint}
              onChange={(e) => patchActiveLayer({ monochromeTint: e.target.checked })}
              className="accent-amber-500"
            />
            Monochrome Tint
          </label>
        </div>
      </section>

      {/* Section 2: Name, Typography & Placement */}
      <section className="border-t border-zinc-800/80 pt-4 flex flex-col gap-3.5">
        <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
          Text, Color &amp; Placement
        </h3>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Brand Name</label>
            <input
              type="text"
              maxLength={28}
              value={activeLayer.brandName}
              onChange={(e) =>
                patchActiveLayer({
                  brandName: e.target.value,
                  enabled: e.target.value.trim().length > 0 ? true : activeLayer.enabled,
                })
              }
              placeholder="e.g. APEX CLUB"
              aria-label="Custom brand name"
              className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Tagline / Series</label>
            <input
              type="text"
              maxLength={32}
              value={activeLayer.tagline}
              onChange={(e) =>
                patchActiveLayer({
                  tagline: e.target.value,
                  enabled: e.target.value.trim().length > 0 ? true : activeLayer.enabled,
                })
              }
              placeholder="e.g. PRO TOUR 40+"
              aria-label="Custom brand tagline"
              className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>

        {/* Font Segmented Row */}
        <div>
          <div className="text-xs text-zinc-400 mb-1.5">Typography</div>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-zinc-900 border border-zinc-800/90">
            {FONT_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => patchActiveLayer({ fontStyle: f.id })}
                className={`py-1.5 px-1 rounded-md text-[11px] font-semibold cursor-pointer text-center transition-colors ${
                  activeLayer.fontStyle === f.id
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Ink Color Row */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-zinc-400">Ink Color</span>
          <div className="flex items-center gap-2">
            {QUICK_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Set ink color ${hex}`}
                onClick={() => patchActiveLayer({ color: hex })}
                className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                  activeLayer.color.toLowerCase() === hex
                    ? 'border-amber-400 scale-110 ring-2 ring-amber-400/30'
                    : 'border-zinc-600 hover:scale-105'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
            <input
              type="color"
              aria-label="Custom ink color"
              value={activeLayer.color}
              onChange={(e) => patchActiveLayer({ color: e.target.value })}
              className="w-7 h-6 bg-transparent border-0 cursor-pointer"
            />
          </div>
        </div>

        {/* Surface-Specific Placement Layout */}
        <div>
          <div className="text-xs text-zinc-400 mb-1.5">Placement Layout</div>
          <div className={`grid ${placementColsClass} gap-2`}>
            {placements.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => patchActiveLayer({ placement: opt.id, enabled: true })}
                className={`px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer text-center transition-colors border ${
                  activeLayer.placement === opt.id
                    ? 'bg-amber-500 text-zinc-950 border-amber-400'
                    : 'bg-zinc-900/60 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Section 3: Position & Blend */}
      <section className="border-t border-zinc-800/80 pt-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
            Position &amp; Blend
          </h3>
          {hasTransformOverride && (
            <button
              type="button"
              onClick={() =>
                patchActiveLayer({
                  scale: 1,
                  opacity: 1,
                  rotationDeg: 0,
                  offsetX: 0,
                  offsetY: 0,
                })
              }
              className="text-[11px] font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
            >
              Reset Transform
            </button>
          )}
        </div>

        <div className="space-y-2.5 text-xs">
          <label className="block">
            <div className="flex justify-between text-zinc-400 mb-1">
              <span>Scale</span>
              <span className="font-mono-num text-zinc-200">
                {Math.round(activeLayer.scale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.3}
              max={2.0}
              step={0.05}
              value={activeLayer.scale}
              onChange={(e) => patchActiveLayer({ scale: parseFloat(e.target.value) })}
              className="w-full accent-amber-500"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-zinc-400 mb-1">
              <span>Opacity</span>
              <span className="font-mono-num text-zinc-200">
                {Math.round(activeLayer.opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.15}
              max={1.0}
              step={0.05}
              value={activeLayer.opacity}
              onChange={(e) => patchActiveLayer({ opacity: parseFloat(e.target.value) })}
              className="w-full accent-amber-500"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-zinc-400 mb-1">
              <span>Rotation</span>
              <span className="font-mono-num text-zinc-200">{activeLayer.rotationDeg}°</span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              step={5}
              value={activeLayer.rotationDeg}
              onChange={(e) => patchActiveLayer({ rotationDeg: parseInt(e.target.value, 10) })}
              className="w-full accent-amber-500"
            />
          </label>

          <div className="grid grid-cols-2 gap-3 pt-0.5">
            <label className="block">
              <div className="flex justify-between text-zinc-400 mb-1">
                <span>Offset X</span>
                <span className="font-mono-num text-zinc-200">
                  {Math.round(activeLayer.offsetX * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={-0.4}
                max={0.4}
                step={0.02}
                value={activeLayer.offsetX}
                onChange={(e) => patchActiveLayer({ offsetX: parseFloat(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-zinc-400 mb-1">
                <span>Offset Y</span>
                <span className="font-mono-num text-zinc-200">
                  {Math.round(activeLayer.offsetY * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={-0.4}
                max={0.4}
                step={0.02}
                value={activeLayer.offsetY}
                onChange={(e) => patchActiveLayer({ offsetY: parseFloat(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>
          </div>
        </div>
      </section>
    </div>
  );
};

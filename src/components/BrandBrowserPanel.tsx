import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BRAND_CATEGORIES,
  BrandCategory,
  drawBrandGlyph,
  getOpenBrand,
  OPEN_BRANDS,
  OpenBrand,
} from '../game/brands';
import {
  createDefaultCustomStudioState,
  createDefaultSurfaceLayer,
  CustomStudioState,
} from '../game/customStudio';
import { LockerFocus } from '../three/PingPongEngine';

type ApplyTarget = 'table' | 'paddle' | 'ball' | 'floor' | 'barriers';

interface BrandBrowserPanelProps {
  customStudio: CustomStudioState;
  onUpdateCustomStudio: (next: CustomStudioState) => void;
  onFocusChange: (focus: LockerFocus) => void;
}

const BrandEmblemCanvas: React.FC<{ brand: OpenBrand }> = ({ brand }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = brand.bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawBrandGlyph(ctx, brand, canvas.width / 2, canvas.height / 2, canvas.width * 0.36);
  }, [brand]);

  return (
    <canvas
      ref={ref}
      width={72}
      height={72}
      className="w-10 h-10 rounded-md border border-zinc-700/80 shrink-0"
      aria-hidden="true"
    />
  );
};

const TARGET_OPTIONS: { id: ApplyTarget; label: string; defaultPlacement: string; defaultColor: string }[] = [
  { id: 'table', label: 'Table', defaultPlacement: 'dual-halves', defaultColor: '#ffffff' },
  { id: 'paddle', label: 'Paddle', defaultPlacement: 'center-sweetspot', defaultColor: '#ffffff' },
  { id: 'ball', label: 'Ball', defaultPlacement: 'equator-stamp', defaultColor: '#0f172a' },
  { id: 'floor', label: 'Floor', defaultPlacement: 'center-court', defaultColor: '#ffffff' },
  { id: 'barriers', label: 'Barriers', defaultPlacement: '', defaultColor: '#ffffff' },
];

export const BrandBrowserPanel: React.FC<BrandBrowserPanelProps> = ({
  customStudio,
  onUpdateCustomStudio,
  onFocusChange,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<BrandCategory | 'All'>('All');
  const [applyTarget, setApplyTarget] = useState<ApplyTarget>('table');

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLowerCase();
    return OPEN_BRANDS.filter((b) => {
      if (category !== 'All' && b.category !== category) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.shortMark.toLowerCase().includes(q) ||
        b.license.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.tagline.toLowerCase().includes(q)
      );
    });
  }, [search, category]);

  const handleTargetChange = (target: ApplyTarget) => {
    setApplyTarget(target);
    if (target === 'table') onFocusChange('table');
    else if (target === 'ball') onFocusChange('ball');
    else if (target === 'paddle') onFocusChange('paddle');
    else if (target === 'floor') onFocusChange('floor');
    else onFocusChange('arena');
  };

  const applyBrand = (brand: OpenBrand) => {
    // Strictly apply to the selected item only so every item can carry its own independent brand
    if (applyTarget === 'barriers') {
      onUpdateCustomStudio({
        ...customStudio,
        sponsorBarriersBrandId: brand.id,
        sponsorBarriersText: brand.name,
      });
      return;
    }

    const prevLayer = customStudio[applyTarget];
    onUpdateCustomStudio({
      ...customStudio,
      [applyTarget]: {
        ...prevLayer,
        enabled: true,
        brandId: brand.id,
        customImageDataUrl: null,
        customImageName: null,
        brandName: brand.name,
        tagline: brand.tagline,
        color: brand.primaryColor,
      },
    });
  };

  const handleClearCurrentItem = () => {
    if (applyTarget === 'barriers') {
      onUpdateCustomStudio({
        ...customStudio,
        sponsorBarriersBrandId: null,
        sponsorBarriersText: '',
      });
      return;
    }
    if (applyTarget === 'floor') {
      onUpdateCustomStudio({
        ...customStudio,
        floor: {
          ...customStudio.floor,
          enabled: false,
          brandId: null,
          customImageDataUrl: null,
          customImageName: null,
          brandName: '',
          tagline: '',
        },
      });
      return;
    }
    const meta = TARGET_OPTIONS.find((t) => t.id === applyTarget) ?? TARGET_OPTIONS[0];
    onUpdateCustomStudio({
      ...customStudio,
      [applyTarget]: createDefaultSurfaceLayer(meta.defaultPlacement, meta.defaultColor),
    });
  };

  const handleClearAllItems = () => {
    const fresh = createDefaultCustomStudioState();
    onUpdateCustomStudio({
      ...fresh,
      floor: {
        ...customStudio.floor,
        enabled: false,
        brandId: null,
        customImageDataUrl: null,
        customImageName: null,
        brandName: '',
        tagline: '',
      },
      sponsorBarriersBrandId: null,
      sponsorBarriersText: '',
    });
  };

  const getItemBrandId = (target: ApplyTarget): string | null => {
    if (target === 'barriers') return customStudio.sponsorBarriersBrandId;
    const layer = customStudio[target];
    return layer.enabled ? layer.brandId : null;
  };

  const activeBrandId = getItemBrandId(applyTarget);
  const activeBrandObj = getOpenBrand(activeBrandId);
  const targetLabel = TARGET_OPTIONS.find((t) => t.id === applyTarget)?.label ?? 'Table';

  return (
    <div className="flex flex-col gap-4">
      {/* Per-Item Target Segmented Control (each item keeps its own independent brand!) */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-medium text-zinc-300">
            Select item <span className="text-zinc-500 font-normal">(each item is independent)</span>
          </span>
          <div className="flex items-center gap-3">
            {activeBrandId && (
              <button
                type="button"
                onClick={handleClearCurrentItem}
                className="text-xs font-medium text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
              >
                Clear {targetLabel}
              </button>
            )}
            <button
              type="button"
              onClick={handleClearAllItems}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer"
            >
              Clear All
            </button>
          </div>
        </div>
        <div
          role="tablist"
          aria-label="Brand item target"
          className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-zinc-900 border border-zinc-800/90"
        >
          {TARGET_OPTIONS.map((t) => {
            const hasBrand = Boolean(getItemBrandId(t.id));
            const isActive = applyTarget === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                data-brand-target={t.id}
                aria-selected={isActive}
                onClick={() => handleTargetChange(t.id)}
                className={`py-1.5 px-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap text-center flex items-center justify-center gap-1 ${
                  isActive
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
                }`}
              >
                <span>{t.label}</span>
                {hasBrand && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isActive ? 'bg-amber-600' : 'bg-amber-400'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Active Item Brand Status Line */}
        <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-400">
          <span>
            {targetLabel} brand:{' '}
            <strong className="text-zinc-100 font-semibold">
              {activeBrandObj ? activeBrandObj.name : 'None'}
            </strong>
          </span>
          <span className="text-zinc-500">Applies to {targetLabel.toLowerCase()} only</span>
        </div>
      </div>

      {/* Single-Row Search & Category Filter */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={`Search ${OPEN_BRANDS.length} brands...`}
          aria-label="Search 50 open brands"
          className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
        />
        <select
          aria-label="Filter open brands by category"
          value={category}
          onChange={(e) => setCategory(e.target.value as BrandCategory | 'All')}
          className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
        >
          <option value="All">All Categories ({OPEN_BRANDS.length})</option>
          {BRAND_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Clean Results Count Metadata */}
      <div className="flex items-center justify-between text-xs text-zinc-400 border-b border-zinc-800/80 pb-2">
        <span>
          Showing {filteredBrands.length} of {OPEN_BRANDS.length} classic &amp; public-domain brands
        </span>
        <span className="text-zinc-500">Click to apply to {targetLabel}</span>
      </div>

      {/* Spacious 2-Column Brands Grid */}
      <div data-testid="open-brands-grid" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {filteredBrands.map((brand) => {
          const isSelected = activeBrandId === brand.id;
          return (
            <button
              key={brand.id}
              type="button"
              data-brand-id={brand.id}
              aria-pressed={isSelected}
              onClick={() => applyBrand(brand)}
              className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer flex items-center gap-3 ${
                isSelected
                  ? 'bg-zinc-900 border-amber-400'
                  : 'bg-zinc-900/45 border-zinc-800 hover:border-zinc-600'
              }`}
            >
              <BrandEmblemCanvas brand={brand} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-zinc-100 truncate">{brand.name}</div>
                <div className="text-[11px] text-amber-300/90 truncate mt-0.5">{brand.license}</div>
                <div className="text-[11px] text-zinc-400 truncate">{brand.tagline}</div>
              </div>
            </button>
          );
        })}
        {filteredBrands.length === 0 && (
          <div className="col-span-full py-10 text-center text-xs text-zinc-400">
            No matching brands found. Clear the search filter to browse all {OPEN_BRANDS.length} brands.
          </div>
        )}
      </div>
    </div>
  );
};

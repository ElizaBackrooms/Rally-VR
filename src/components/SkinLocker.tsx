import React, { useEffect, useRef } from 'react';
import { OPEN_BRANDS } from '../game/brands';
import { CustomStudioState } from '../game/customStudio';
import {
  ARENA_SKINS,
  BALL_SKINS,
  PADDLE_SKINS,
  SkinSelection,
  TABLE_SKINS,
} from '../game/skins';
import { LockerFocus } from '../three/PingPongEngine';
import { BrandBrowserPanel } from './BrandBrowserPanel';
import { CustomStudioPanel } from './CustomStudioPanel';

export type LockerTab = 'table' | 'ball' | 'paddle' | 'arena' | 'brands' | 'studio';

interface SkinLockerProps {
  open: boolean;
  activeTab: LockerTab;
  onChangeTab: (tab: LockerTab) => void;
  skins: SkinSelection;
  onUpdateSkins: (next: SkinSelection) => void;
  customStudio: CustomStudioState;
  onUpdateCustomStudio: (next: CustomStudioState) => void;
  onClose: () => void;
  onFocusChange: (focus: LockerFocus) => void;
}

const STUDIO_TABS: { id: LockerTab; label: string }[] = [
  { id: 'table', label: 'Tables' },
  { id: 'paddle', label: 'Paddles' },
  { id: 'ball', label: 'Balls' },
  { id: 'arena', label: 'Arenas' },
  { id: 'brands', label: 'Brands' },
  { id: 'studio', label: 'Custom' },
];

export const SkinLocker: React.FC<SkinLockerProps> = ({
  open,
  activeTab,
  onChangeTab,
  skins,
  onUpdateSkins,
  customStudio,
  onUpdateCustomStudio,
  onClose,
  onFocusChange,
}) => {
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bodyScrollRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  if (!open) return null;

  const handleTabClick = (tab: LockerTab) => {
    onChangeTab(tab);
    if (tab === 'table' || tab === 'ball' || tab === 'paddle' || tab === 'arena') {
      onFocusChange(tab);
    } else {
      onFocusChange('table');
    }
  };

  const tabSubtitle =
    activeTab === 'table'
      ? `${TABLE_SKINS.length} championship surfaces`
      : activeTab === 'ball'
        ? `${BALL_SKINS.length} regulation 40+ balls`
        : activeTab === 'paddle'
          ? `${PADDLE_SKINS.length} custom blade & rubber builds`
          : activeTab === 'arena'
            ? `${ARENA_SKINS.length} live spectator venues`
            : activeTab === 'brands'
              ? `${OPEN_BRANDS.length} household & public-domain brands`
              : 'Upload logos, custom text & flooring';

  return (
    <div
      role="dialog"
      aria-label="Equipment, 50 Open Brands, and Custom Upload Studio"
      className="fixed inset-x-0 bottom-0 md:inset-y-0 md:left-auto md:right-0 z-30 flex md:w-[468px] max-h-[72vh] md:max-h-screen pointer-events-none"
    >
      {/* Sleek Full-Height Right Studio Drawer leaving the left 68% live 3D viewport unobstructed */}
      <div className="pointer-events-auto flex flex-col w-full h-full bg-zinc-950/95 backdrop-blur-md border-t md:border-t-0 md:border-l border-zinc-800 shadow-2xl overflow-hidden">
        {/* Clean Single-Row Drawer Header */}
        <div className="flex items-center justify-between gap-4 px-5 pt-4 pb-3 border-b border-zinc-800/80 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-bold tracking-tight text-zinc-50 truncate">
              Equipment &amp; Brand Studio
            </h2>
            <p className="text-xs text-zinc-400 truncate mt-0.5">{tabSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Done
          </button>
        </div>

        {/* Clean Single-Row 6-Tab Segmented Navigation */}
        <div className="px-5 py-2.5 border-b border-zinc-800/80 shrink-0">
          <div
            role="tablist"
            aria-label="Locker and Studio tabs"
            className="grid grid-cols-6 gap-1 p-1 rounded-lg bg-zinc-900 border border-zinc-800/90"
          >
            {STUDIO_TABS.map((t) => {
              const selected = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  data-locker-tab={t.id}
                  aria-selected={selected}
                  onClick={() => handleTabClick(t.id)}
                  className={`py-1.5 px-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer text-center ${
                    selected
                      ? 'bg-amber-500 text-zinc-950 shadow-sm'
                      : 'text-zinc-300 hover:text-zinc-50 hover:bg-zinc-800/80'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Spacious Full-Height Scrollable Drawer Body (no cramped nested scroll traps!) */}
        <div ref={bodyScrollRef} className="flex-1 overflow-y-auto px-5 py-4 locker-scroll">
          {activeTab === 'table' && (
            <div className="grid grid-cols-2 gap-2.5">
              {TABLE_SKINS.map((table) => {
                const selected = skins.tableId === table.id;
                return (
                  <button
                    key={table.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onUpdateSkins({ ...skins, tableId: table.id })}
                    className={`group text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-zinc-900 border-amber-400'
                        : 'bg-zinc-900/50 border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    <div
                      className="h-12 w-full rounded border mb-2.5 relative overflow-hidden"
                      style={{
                        background: `linear-gradient(135deg, ${table.swatchGradient[0]}, ${table.swatchGradient[1]})`,
                        borderColor: table.swatchGradient[2],
                      }}
                    >
                      <div
                        className="absolute inset-y-0 left-1/2 w-[1.5px] -translate-x-1/2 opacity-90"
                        style={{ backgroundColor: table.swatchGradient[2] }}
                      />
                      <div
                        className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 opacity-85"
                        style={{ backgroundColor: table.netTapeColor }}
                      />
                    </div>
                    <div className="text-xs font-semibold text-zinc-100 truncate">{table.name}</div>
                    <div className="text-[11px] text-zinc-400 truncate mt-0.5">{table.subtitle}</div>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'ball' && (
            <div className="grid grid-cols-2 gap-2.5">
              {BALL_SKINS.map((ball) => {
                const selected = skins.ballId === ball.id;
                return (
                  <button
                    key={ball.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onUpdateSkins({ ...skins, ballId: ball.id })}
                    className={`text-left p-3 rounded-lg border transition-colors cursor-pointer flex items-center gap-3 ${
                      selected
                        ? 'bg-zinc-900 border-amber-400'
                        : 'bg-zinc-900/50 border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    <div
                      className="w-10 h-10 rounded-full shrink-0 border border-zinc-700 relative overflow-hidden"
                      style={{
                        background:
                          ball.pattern === 'dual-spin'
                            ? `linear-gradient(90deg, ${ball.swatchColors[0]} 50%, ${ball.swatchColors[1]} 50%)`
                            : `radial-gradient(circle at 30% 30%, ${ball.swatchColors[0]}, ${ball.swatchColors[1]})`,
                      }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-100 truncate">{ball.name}</div>
                      <div className="text-[11px] text-zinc-400 truncate mt-0.5">{ball.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'paddle' && (
            <div className="grid grid-cols-2 gap-2.5">
              {PADDLE_SKINS.map((paddle) => {
                const selected = skins.paddleId === paddle.id;
                return (
                  <button
                    key={paddle.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onUpdateSkins({ ...skins, paddleId: paddle.id })}
                    className={`text-left p-3 rounded-lg border transition-colors cursor-pointer flex items-center gap-3 ${
                      selected
                        ? 'bg-zinc-900 border-amber-400'
                        : 'bg-zinc-900/50 border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    <svg viewBox="0 0 36 44" className="w-8 h-10 shrink-0" aria-hidden="true">
                      <ellipse
                        cx="18"
                        cy="16"
                        rx="12"
                        ry="13"
                        fill={paddle.forehandColor}
                        stroke={paddle.edgeTapeColor}
                        strokeWidth="2"
                      />
                      <rect x="14.5" y="28" width="7" height="13" rx="2" fill={paddle.handlePrimary} />
                      <rect x="17" y="29" width="2" height="11" fill={paddle.handleStripe} />
                    </svg>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-100 truncate">{paddle.name}</div>
                      <div className="text-[11px] text-zinc-400 truncate mt-0.5">{paddle.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'arena' && (
            <div className="flex flex-col gap-2.5">
              {ARENA_SKINS.map((arena) => {
                const selected = skins.arenaId === arena.id;
                return (
                  <button
                    key={arena.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onUpdateSkins({ ...skins, arenaId: arena.id })}
                    className={`text-left p-3 rounded-lg border transition-colors cursor-pointer flex items-center gap-3.5 ${
                      selected
                        ? 'bg-zinc-900 border-amber-400'
                        : 'bg-zinc-900/50 border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    <div
                      className="h-12 w-20 rounded shrink-0 relative overflow-hidden border border-zinc-700/70"
                      style={{
                        background: `linear-gradient(180deg, ${arena.swatchColors[0]} 0%, ${arena.swatchColors[1]} 65%, ${arena.swatchColors[2]} 100%)`,
                      }}
                    >
                      <div className="absolute bottom-0 inset-x-0 h-3 flex items-end justify-around px-1 opacity-85">
                        {arena.crowdPalette.slice(0, 5).map((c, idx) => (
                          <span
                            key={idx}
                            className="w-2 rounded-t-full"
                            style={{ height: `${5 + (idx % 3) * 3}px`, backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-zinc-100 truncate">{arena.name}</div>
                      <div className="text-[11px] text-zinc-400 truncate mt-0.5">{arena.crowdStyle}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'brands' && (
            <BrandBrowserPanel
              customStudio={customStudio}
              onUpdateCustomStudio={onUpdateCustomStudio}
              onFocusChange={onFocusChange}
            />
          )}

          {activeTab === 'studio' && (
            <CustomStudioPanel
              customStudio={customStudio}
              onUpdateCustomStudio={onUpdateCustomStudio}
              onFocusChange={onFocusChange}
              paddleRubberColor={
                PADDLE_SKINS.find((p) => p.id === skins.paddleId)?.forehandColor
              }
            />
          )}
        </div>
      </div>
    </div>
  );
};

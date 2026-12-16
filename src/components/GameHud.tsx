import React from 'react';
import { HudSnapshot } from '../three/PingPongEngine';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenLocker: () => void;
  onToggleHand: () => void;
  onToggleVrFov: () => void;
  onEnterVR: () => void;
  onQuickAction: (intent: 'normal' | 'topspin' | 'slice') => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onOpenLocker,
  onToggleHand,
  onToggleVrFov,
  onEnterVR,
  onQuickAction,
}) => {
  const { match, rallyPhase, lastShotSpeedKmh, spinLabel, calloutText } = hud;

  const renderSetPips = (won: number, total: number, align: 'left' | 'right') => (
    <div className={`flex items-center gap-1 ${align === 'right' ? 'justify-end' : ''}`}>
      {Array.from({ length: total }, (_, idx) => {
        const filled = idx < won;
        return (
          <svg key={idx} viewBox="0 0 12 12" className="w-2.5 h-2.5" aria-hidden="true">
            <rect
              x="1.5"
              y="1.5"
              width="9"
              height="9"
              rx="1.5"
              fill={filled ? '#f59e0b' : 'transparent'}
              stroke={filled ? '#fbbf24' : '#52525b'}
              strokeWidth="1.5"
            />
          </svg>
        );
      })}
    </div>
  );

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Row: Compact Broadcast Scoreboard (Left) + Utility Icons (Right) */}
      <div className="flex items-start justify-between gap-3">
        {/* Championship Scoreboard Strip (no backdrop-blur over WebGL) */}
        <div
          data-testid="scoreboard"
          className="bg-zinc-950/88 border border-zinc-800 rounded-lg px-3.5 py-2.5 shadow-lg min-w-[240px] sm:min-w-[290px]"
        >
          {match.mode === 'practice' ? (
            <div className="flex items-center justify-between gap-6">
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-zinc-400">
                  PRACTICE RALLY
                </div>
                <div className="font-display text-3xl font-extrabold text-amber-400 font-mono-num leading-none mt-0.5">
                  {match.rallyCount}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-semibold tracking-wider text-zinc-400">BEST</div>
                <div className="font-display text-3xl font-extrabold text-zinc-100 font-mono-num leading-none mt-0.5">
                  {Math.max(match.longestRally, match.rallyCount)}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              {/* Player Side */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className="text-[11px] font-semibold tracking-wider text-zinc-300 flex items-center gap-1">
                    YOU
                    {match.server === 'player' && (
                      <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 text-amber-400" aria-label="Serving">
                        <circle cx="6" cy="6" r="4.5" fill="currentColor" />
                      </svg>
                    )}
                  </span>
                  {renderSetPips(match.playerSets, match.setsToWin, 'right')}
                </div>
                <div
                  data-testid="player-score"
                  className="font-display text-4xl font-extrabold leading-none text-amber-400 font-mono-num hud-num-stroke"
                >
                  {String(match.playerScore).padStart(2, '0')}
                </div>
              </div>

              {/* Center Divider */}
              <div className="flex flex-col items-center px-1.5 border-x border-zinc-800/90">
                <span className="text-[10px] font-semibold tracking-wider text-zinc-400">
                  {match.isDeuce ? 'DEUCE' : match.isMatchPoint ? 'SET PT' : 'SETS'}
                </span>
                <span className="font-mono-num text-sm font-bold text-zinc-200 mt-0.5">
                  {match.playerSets}-{match.aiSets}
                </span>
              </div>

              {/* Rival Side */}
              <div className="text-right">
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  {renderSetPips(match.aiSets, match.setsToWin, 'left')}
                  <span className="text-[11px] font-semibold tracking-wider text-zinc-300 flex items-center gap-1">
                    {match.server === 'ai' && (
                      <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 text-amber-400" aria-label="Rival serving">
                        <circle cx="6" cy="6" r="4.5" fill="currentColor" />
                      </svg>
                    )}
                    RIVAL
                  </span>
                </div>
                <div
                  data-testid="ai-score"
                  className="font-display text-4xl font-extrabold leading-none text-zinc-100 font-mono-num hud-num-stroke"
                >
                  {String(match.aiScore).padStart(2, '0')}
                </div>
              </div>
            </div>
          )}

          {/* Live Shot Telemetry Strip (unboxed clean inline text) */}
          <div className="mt-2 pt-1.5 border-t border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-400 font-mono-num">
            <span>
              LV {match.difficulty} · RALLY {match.rallyCount}
            </span>
            <span>{lastShotSpeedKmh > 0 ? `${lastShotSpeedKmh} KM/H · ${spinLabel}` : 'READY'}</span>
          </div>
        </div>

        {/* Top-Right Compact Utility Buttons */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Skin Locker"
            title="Locker & Skins [C]"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenLocker();
            }}
            className="h-10 px-3 rounded-lg bg-zinc-950/88 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 3a9 9 0 0 0 0 18" fill="currentColor" fillOpacity="0.25" />
              <path d="M8 15l8-6" strokeLinecap="round" />
            </svg>
            <span className="hidden sm:inline">Skins</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.leftHanded ? 'Switch to right hand' : 'Switch to left hand'}
            title={`Hand: ${hud.leftHanded ? 'Left' : 'Right'} [H]`}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleHand();
            }}
            className="h-10 w-10 rounded-lg bg-zinc-950/88 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-bold flex items-center justify-center transition-colors cursor-pointer"
          >
            {hud.leftHanded ? 'LH' : 'RH'}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.vrComfortFov ? 'Standard FOV' : 'Wide VR FOV'}
            title="Toggle Wide VR FOV [V]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleVrFov();
            }}
            className={`h-10 px-2.5 rounded-lg border text-xs font-bold flex items-center justify-center transition-colors cursor-pointer ${
              hud.vrComfortFov
                ? 'bg-amber-500 text-zinc-950 border-amber-400'
                : 'bg-zinc-950/88 hover:bg-zinc-800 border-zinc-700 text-zinc-200'
            }`}
          >
            VR
          </button>

          {hud.vrSupported && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Enter WebXR VR mode"
              onClick={(e) => {
                e.currentTarget.blur();
                onEnterVR();
              }}
              className="h-10 px-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
            >
              XR
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title="Mute [M]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="h-10 w-10 rounded-lg bg-zinc-950/88 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            {muted ? (
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause match"
            title="Pause [P / Esc]"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="h-10 w-10 rounded-lg bg-zinc-950/88 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          </button>
        </div>
      </div>

      {/* Top-Center Transient Serve / Point Callout (keeps table & paddle 100% unobstructed) */}
      {(rallyPhase === 'serve_wait' || rallyPhase === 'point_pause') && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-10 pointer-events-none hidden md:block">
          <div className="bg-zinc-950/90 border border-zinc-800 rounded-lg px-4 py-2 text-center shadow-lg">
            <div className="font-display text-2xl font-extrabold tracking-wide text-amber-400 leading-none">
              {calloutText}
            </div>
            {rallyPhase === 'serve_wait' && match.server === 'player' && (
              <div className="text-[11px] text-zinc-300 mt-1 whitespace-nowrap">
                Click / Space Serve · Shift Topspin · Right-Click Slice
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bottom Mobile Touch Action Strip + Mobile Callout */}
      <div className="flex flex-col items-center gap-2 pb-1">
        {(rallyPhase === 'serve_wait' || rallyPhase === 'point_pause') && (
          <div className="md:hidden bg-zinc-950/90 border border-zinc-800 rounded-lg px-3.5 py-1.5 text-center shadow-lg">
            <div className="font-display text-xl font-extrabold tracking-wide text-amber-400 leading-none">
              {calloutText}
            </div>
          </div>
        )}

        {/* Touch-friendly shot buttons visible on compact / touch viewports */}
        <div className="flex sm:hidden items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => onQuickAction('slice')}
            className="px-4 py-2.5 rounded-lg bg-zinc-900/95 border border-zinc-700 text-xs font-bold text-zinc-100"
          >
            Slice
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('normal')}
            className="px-5 py-2.5 rounded-lg bg-amber-500 text-zinc-950 text-xs font-extrabold"
          >
            {rallyPhase === 'serve_wait' && match.server === 'player' ? 'Serve' : 'Drive'}
          </button>
          <button
            type="button"
            onClick={() => onQuickAction('topspin')}
            className="px-4 py-2.5 rounded-lg bg-zinc-900/95 border border-zinc-700 text-xs font-bold text-zinc-100"
          >
            Topspin
          </button>
        </div>
      </div>
    </div>
  );
};

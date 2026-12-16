import React from 'react';
import { OPEN_BRANDS } from '../game/brands';
import {
  DIFFICULTY_LEVELS,
  DifficultyLevel,
  GameMode,
  getDifficultyConfig,
} from '../game/rules';
import {
  ARENA_SKINS,
  BALL_SKINS,
  getArenaSkin,
  getBallSkin,
  getPaddleSkin,
  getTableSkin,
  PADDLE_SKINS,
  SkinSelection,
  TABLE_SKINS,
} from '../game/skins';
import { LockerTab } from './SkinLocker';

interface TitleScreenProps {
  difficulty: DifficultyLevel;
  onSelectDifficulty: (d: DifficultyLevel) => void;
  onStartGame: (mode: GameMode) => void;
  onOpenLocker: (initialTab?: LockerTab) => void;
  skins: SkinSelection;
  vrSupported: boolean;
  onEnterVR: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  difficulty,
  onSelectDifficulty,
  onStartGame,
  onOpenLocker,
  skins,
  vrSupported,
  onEnterVR,
}) => {
  const activeArena = getArenaSkin(skins.arenaId);
  const activeTable = getTableSkin(skins.tableId);
  const activePaddle = getPaddleSkin(skins.paddleId);
  const activeBall = getBallSkin(skins.ballId);
  const diffCfg = getDifficultyConfig(difficulty);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
      {/* Left-side contrast scrim leaving the right 65% of the live 3D arena clear */}
      <div
        className="absolute inset-y-0 left-0 w-full md:w-[540px] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(9, 10, 14, 0.93) 0%, rgba(9, 10, 14, 0.74) 64%, rgba(9, 10, 14, 0) 100%)',
        }}
      />

      {/* Main Title & Action Stack in calm left negative space */}
      <div className="relative z-10 flex-1 flex flex-col justify-center px-6 sm:px-10 md:px-14 max-w-[515px] pointer-events-auto">
        {/* Bespoke inline SVG Table Tennis Championship Lockup */}
        <div className="flex items-center gap-4 mb-4">
          <svg
            viewBox="0 0 56 56"
            className="w-12 h-12 sm:w-14 sm:h-14 shrink-0"
            aria-hidden="true"
          >
            <circle cx="28" cy="28" r="26" fill="#18181b" stroke="#f59e0b" strokeWidth="2.5" />
            <path
              d="M23 13 C31 11 39 17 38 26 C37 33 31 37 25 36 L19 44 L14 40 L20 32 C15 27 16 15 23 13 Z"
              fill="#dc2626"
              stroke="#fafafa"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M16.5 42 L22 34.5" stroke="#d9b382" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="40" cy="18" r="5.5" fill="#f8fafc" stroke="#18181b" strokeWidth="1.5" />
            <path
              d="M34 11 C39 8 46 11 47 17"
              fill="none"
              stroke="#f59e0b"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <div>
            <h1 className="font-display text-5xl sm:text-6xl font-extrabold tracking-tight leading-none text-zinc-50 hud-text-shadow">
              RALLY VR
            </h1>
            <p className="text-xs sm:text-sm font-medium text-zinc-300 tracking-wide mt-1">
              First-Person Championship Table Tennis
            </p>
          </div>
        </div>

        {/* Active Setup Summary */}
        <div className="text-xs text-zinc-400 mb-5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-zinc-200 font-medium">{activeArena.name}</span>
          <span aria-hidden="true">·</span>
          <span>{activeTable.name}</span>
          <span aria-hidden="true">·</span>
          <span>{activePaddle.name}</span>
          <span aria-hidden="true">·</span>
          <span>{activeBall.name}</span>
        </div>

        {/* 1-10 Difficulty Level Selector */}
        <div className="mb-5">
          <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
            <span className="font-semibold text-zinc-300 whitespace-nowrap">Difficulty (1–10)</span>
            <span
              data-testid="difficulty-readout"
              className="font-mono-num font-bold text-amber-400 whitespace-nowrap"
            >
              {diffCfg.label} · {diffCfg.elo} ELO
            </span>
          </div>
          <div
            role="radiogroup"
            aria-label="Opponent difficulty level 1 to 10"
            className="grid grid-cols-10 gap-1 p-1 rounded-lg bg-zinc-900/95 border border-zinc-800"
          >
            {DIFFICULTY_LEVELS.map((lvl) => {
              const active = difficulty === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  role="radio"
                  data-difficulty={lvl}
                  aria-checked={active}
                  aria-label={`Difficulty Level ${lvl}`}
                  onClick={() => onSelectDifficulty(lvl)}
                  className={`py-2 rounded text-xs font-bold font-mono-num transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800'
                  }`}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-zinc-400 mt-1.5">{diffCfg.subtitle}</p>
        </div>

        {/* Primary & Secondary Actions */}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartGame('match');
            }}
            className="w-full py-3.5 px-6 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-zinc-950 font-display text-2xl font-extrabold tracking-wide transition-colors cursor-pointer flex items-center justify-between"
          >
            <span>PLAY MATCH</span>
            <span className="font-sans text-xs font-bold opacity-80">
              LV {difficulty} · BEST OF 3
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onStartGame('practice');
              }}
              className="py-2.5 px-4 rounded-lg bg-zinc-900/95 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Practice Rally
            </button>

            <button
              type="button"
              data-open-studio="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenLocker('studio');
              }}
              className="py-2.5 px-4 rounded-lg bg-zinc-900/95 hover:bg-zinc-800 border border-amber-500/50 text-amber-300 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Locker &amp; Brand Studio
            </button>
          </div>

          {vrSupported && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onEnterVR();
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Enter WebXR Headset VR
            </button>
          )}
        </div>

        {/* Inventory count note */}
        <p className="text-xs text-zinc-400 mt-4">
          {TABLE_SKINS.length} Tables · {BALL_SKINS.length} Balls · {PADDLE_SKINS.length} Paddles ·{' '}
          {ARENA_SKINS.length} Arenas · {OPEN_BRANDS.length} Free Brands · Custom Uploads &amp; Flooring
        </p>
      </div>

      {/* Bottom Flat Borderless Control Hint */}
      <div className="relative z-10 px-6 pb-4 text-center pointer-events-none">
        <p className="text-xs text-zinc-300/90 hud-text-shadow">
          Mouse Move Paddle · Click or Space Serve &amp; Drive · Shift / Q Topspin · Right-Click / E
          Slice · WASD Footwork · Esc Pause
        </p>
      </div>
    </div>
  );
};

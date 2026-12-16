import React from 'react';
import { MatchState } from '../game/rules';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onOpenLocker: () => void;
  onReturnTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onOpenLocker,
  onReturnTitle,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Match paused"
      className="fixed inset-0 z-30 bg-zinc-950/70 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm bg-zinc-950 border border-zinc-800 rounded-xl p-6 shadow-2xl">
        <h2 className="font-display text-3xl font-extrabold tracking-wide text-zinc-50 mb-1">
          MATCH PAUSED
        </h2>
        <p className="text-xs text-zinc-400 mb-5">
          Press Escape or P at any time to return to court.
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm transition-colors cursor-pointer"
          >
            Resume Match
          </button>
          <button
            type="button"
            onClick={onOpenLocker}
            className="w-full py-2.5 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-amber-300 font-semibold text-sm transition-colors cursor-pointer"
          >
            Locker &amp; Skins
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="py-2.5 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 font-semibold text-sm transition-colors cursor-pointer"
            >
              Restart
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="py-2.5 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-semibold text-sm transition-colors cursor-pointer"
            >
              Title Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  match: MatchState;
  onPlayAgain: () => void;
  onOpenLocker: () => void;
  onReturnTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  match,
  onPlayAgain,
  onOpenLocker,
  onReturnTitle,
}) => {
  const won = match.winner === 'player';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={won ? 'Match Victory' : 'Match Complete'}
      className="fixed inset-0 z-30 bg-zinc-950/75 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-xl p-6 shadow-2xl">
        <div className="text-xs font-semibold tracking-wider text-zinc-400 mb-1">
          {won ? 'CHAMPIONSHIP RESULT' : 'FULL TIME'}
        </div>
        <h2
          className={`font-display text-4xl font-extrabold tracking-wide mb-5 ${
            won ? 'text-amber-400' : 'text-zinc-100'
          }`}
        >
          {won ? 'MATCH VICTORY' : 'MATCH DEFEAT'}
        </h2>

        {/* 3 Tabular Match Stats */}
        <div className="grid grid-cols-3 gap-2.5 mb-6">
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
            <div className="text-[11px] font-semibold text-zinc-400">SETS</div>
            <div className="font-mono-num text-xl font-bold text-zinc-100 mt-1">
              {match.playerSets} - {match.aiSets}
            </div>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
            <div className="text-[11px] font-semibold text-zinc-400">BEST RALLY</div>
            <div className="font-mono-num text-xl font-bold text-zinc-100 mt-1">
              {match.longestRally}
            </div>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
            <div className="text-[11px] font-semibold text-zinc-400">PEAK SHOT</div>
            <div className="font-mono-num text-xl font-bold text-amber-400 mt-1">
              {match.peakSpeedKmh} <span className="text-xs font-normal text-zinc-400">km/h</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="w-full py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm transition-colors cursor-pointer"
          >
            {won ? 'Play Again' : 'Rematch'}
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenLocker}
              className="py-2.5 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-amber-300 font-semibold text-sm transition-colors cursor-pointer"
            >
              Locker &amp; Skins
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="py-2.5 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-semibold text-sm transition-colors cursor-pointer"
            >
              Title Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

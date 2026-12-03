import React from 'react';
import { Play, RotateCcw, Settings, Home, Trophy, ShieldAlert } from 'lucide-react';
import { GameState, HudSnapshot } from '../game/types';

interface PauseAndOutcomeModalProps {
  gameState: GameState;
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}

export const PauseAndOutcomeModal: React.FC<PauseAndOutcomeModalProps> = ({
  gameState,
  hud,
  onResume,
  onRestart,
  onOpenSettings,
  onMainMenu,
}) => {
  if (gameState !== 'paused' && gameState !== 'gameover') return null;

  const isPaused = gameState === 'paused';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md rounded-lg border border-slate-700 bg-[#111521] p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center gap-3">
          {isPaused ? null : hud.victory ? (
            <Trophy className="h-7 w-7 text-amber-400" />
          ) : (
            <ShieldAlert className="h-7 w-7 text-red-400" />
          )}
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wider text-white">
              {isPaused ? 'GAME PAUSED' : hud.victory ? 'MISSION COMPLETE' : 'KNOCKED OUT'}
            </h2>
            <p className="text-xs text-slate-400">
              {isPaused ? 'INDIANBHAI · Created by Ansh' : hud.outcomeReason}
            </p>
          </div>
        </div>

        {/* Stat tiles */}
        <div className="my-5 grid grid-cols-3 gap-2.5">
          <div className="rounded-md border border-slate-800 bg-slate-900/80 p-3 text-center">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Score</div>
            <div className="font-mono-num mt-0.5 text-lg font-bold text-amber-400">{hud.score}</div>
          </div>
          <div className="rounded-md border border-slate-800 bg-slate-900/80 p-3 text-center">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Eliminations</div>
            <div className="font-mono-num mt-0.5 text-lg font-bold text-white">{hud.eliminations}</div>
          </div>
          <div className="rounded-md border border-slate-800 bg-slate-900/80 p-3 text-center">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Time</div>
            <div className="font-mono-num mt-0.5 text-lg font-bold text-white">{hud.elapsedSeconds}s</div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2.5">
          {isPaused ? (
            <button
              type="button"
              onClick={onResume}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              Resume Game
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          )}

          {isPaused && (
            <button
              type="button"
              onClick={onRestart}
              className="flex min-h-[42px] items-center justify-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4 text-amber-400" />
              Restart Mode
            </button>
          )}

          {isPaused && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex min-h-[42px] items-center justify-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
            >
              <Settings className="h-4 w-4 text-amber-400" />
              Settings
            </button>
          )}

          <button
            type="button"
            onClick={onMainMenu}
            className="flex min-h-[42px] items-center justify-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <Home className="h-4 w-4" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};

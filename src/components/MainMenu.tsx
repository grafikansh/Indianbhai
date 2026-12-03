import React, { useEffect } from 'react';
import {
  Play,
  Settings,
  Users,
  Award,
  ShoppingBag,
  Target,
  DollarSign,
  Maximize2,
} from 'lucide-react';
import { CharacterPreset, GameMode, MissionId } from '../game/types';

interface MainMenuProps {
  selectedMode: GameMode;
  money: number;
  activeCharacter: CharacterPreset;
  onStart: (mode: GameMode, missionId?: MissionId) => void;
  onOpenMissions: () => void;
  onOpenShop: () => void;
  onOpenCharacters: () => void;
  onOpenSettings: () => void;
  onOpenCredits: () => void;
  onRequestLandscape: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  selectedMode,
  money,
  activeCharacter,
  onStart,
  onOpenMissions,
  onOpenShop,
  onOpenCharacters,
  onOpenSettings,
  onOpenCredits,
  onRequestLandscape,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
        e.preventDefault();
        onStart(selectedMode);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart, selectedMode]);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden bg-[#0d0f17]/70">
      {/* Menu Backdrop Art */}
      <img
        src="/src/assets/images/indianbhai_menu_backdrop_1796293273818.jpg"
        alt="INDIANBHAI"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = 'none';
        }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0d0f17]/95 via-[#0d0f17]/75 to-[#0d0f17]/50" />

      {/* Streamlined Landscape Lobby */}
      <div className="relative z-10 mx-auto flex h-full w-full max-w-6xl items-center justify-between gap-6 px-4 py-4 sm:px-8">
        {/* Left Zone: Title, Cash, Primary Play & Icon Actions */}
        <div className="flex max-h-full w-full max-w-xl flex-col justify-center gap-4">
          <div className="flex flex-col gap-1.5">
            <svg
              viewBox="0 0 420 74"
              className="h-12 w-auto max-w-[340px] sm:h-16"
              role="img"
              aria-label="INDIANBHAI"
            >
              <defs>
                <linearGradient id="bhaiGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fde68a" />
                  <stop offset="52%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#ea580c" />
                </linearGradient>
              </defs>
              <rect x="2" y="6" width="8" height="58" fill="#f59e0b" />
              <text
                x="20"
                y="54"
                fill="url(#bhaiGrad)"
                stroke="#0d0f17"
                strokeWidth="4"
                paintOrder="stroke fill"
                fontFamily="Chakra Petch, sans-serif"
                fontWeight="700"
                fontSize="54"
                letterSpacing="3"
              >
                INDIANBHAI
              </text>
            </svg>

            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold tracking-wider text-amber-300">Ansh</span>
              <span className="flex items-center gap-0.5 rounded border border-emerald-500/40 bg-emerald-950/70 px-2.5 py-0.5 font-mono-num text-xs font-bold text-emerald-400">
                <DollarSign className="h-3.5 w-3.5" />
                {money}
              </span>
            </div>
          </div>

          {/* Primary Play + Clean Action Grid */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={() => onStart(selectedMode)}
                className="flex min-h-[50px] items-center gap-2.5 rounded-md bg-amber-500 px-7 py-2.5 font-display text-lg font-bold tracking-wider text-slate-950 transition-transform active:scale-95 hover:bg-amber-400 whitespace-nowrap"
              >
                <Play className="h-5 w-5 fill-slate-950" />
                PLAY
              </button>

              <button
                type="button"
                onClick={onOpenMissions}
                className="flex min-h-[50px] items-center gap-2 rounded-md border border-amber-400/60 bg-slate-900/90 px-4 py-2.5 font-display text-sm font-bold tracking-wider text-amber-300 hover:bg-slate-800 whitespace-nowrap"
              >
                <Target className="h-4 w-4" />
                MISSIONS
              </button>

              <button
                type="button"
                onClick={onOpenShop}
                className="flex min-h-[50px] items-center gap-2 rounded-md border border-emerald-500/50 bg-slate-900/90 px-4 py-2.5 font-display text-sm font-bold tracking-wider text-emerald-400 hover:bg-slate-800 whitespace-nowrap"
              >
                <ShoppingBag className="h-4 w-4" />
                SHOP
              </button>
            </div>

            {/* Compact Utility Bar */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenCharacters}
                className="flex min-h-[42px] items-center gap-2 rounded-md border border-slate-700 bg-slate-900/90 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400/70 hover:bg-slate-800 whitespace-nowrap"
              >
                <Users className="h-4 w-4 text-amber-400" />
                {activeCharacter.name}
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Settings"
                className="flex h-[42px] w-[42px] items-center justify-center rounded-md border border-slate-700 bg-slate-900/90 text-amber-400 hover:border-amber-400/70 hover:bg-slate-800"
              >
                <Settings className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onOpenCredits}
                aria-label="Credits"
                className="flex h-[42px] w-[42px] items-center justify-center rounded-md border border-slate-700 bg-slate-900/90 text-amber-400 hover:border-amber-400/70 hover:bg-slate-800"
              >
                <Award className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onRequestLandscape}
                aria-label="Fullscreen Landscape"
                className="flex h-[42px] w-[42px] items-center justify-center rounded-md border border-slate-700 bg-slate-900/90 text-slate-200 hover:border-amber-400/70 hover:bg-slate-800"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Zone: Official Game Poster */}
        <div className="hidden h-full max-h-[430px] shrink-0 items-center justify-center md:flex">
          <div className="relative h-full aspect-[3/4] overflow-hidden rounded-lg border-2 border-amber-400/80 bg-slate-900 shadow-2xl">
            <img
              src="/src/assets/images/indianbhai_poster_art_1796293273653.jpg"
              alt="INDIANBHAI Official Game Poster"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0d0f17] via-[#0d0f17]/80 to-transparent p-4 text-center">
              <div className="font-display text-3xl font-bold tracking-wider text-white">
                INDIANBHAI
              </div>
              <div className="text-xs font-medium text-amber-300">Created by Ansh</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect } from 'react';
import { Play, Settings, Users, Award, Crosshair } from 'lucide-react';
import { GAME_MODE_META } from '../game/rules';
import { CharacterPreset, GameMode } from '../game/types';

interface MainMenuProps {
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  activeCharacter: CharacterPreset;
  onStart: (mode: GameMode) => void;
  onOpenCharacters: () => void;
  onOpenSettings: () => void;
  onOpenCredits: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  selectedMode,
  onSelectMode,
  activeCharacter,
  onStart,
  onOpenCharacters,
  onOpenSettings,
  onOpenCredits,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        // Only start if no modal/button other than start is capturing
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
        e.preventDefault();
        onStart(selectedMode);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart, selectedMode]);

  const activeMeta = GAME_MODE_META.find((m) => m.id === selectedMode) || GAME_MODE_META[0];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden bg-[#0d0f17]/70">
      {/* Menu Backdrop Art */}
      <img
        src="/src/assets/images/indianbhai_menu_backdrop_1796293273818.jpg"
        alt="INDIANBHAI Coastal City Sunset"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = 'none';
        }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0d0f17]/95 via-[#0d0f17]/75 to-[#0d0f17]/50" />

      {/* Main Landscape Layout */}
      <div className="relative z-10 mx-auto flex h-full w-full max-w-6xl items-center justify-between gap-6 px-4 py-4 sm:px-8">
        {/* Left Zone: Title Lockup, Mode Selection & Primary Actions */}
        <div className="flex max-h-full w-full max-w-2xl flex-col justify-center gap-3 overflow-y-auto modal-scroll pr-1">
          {/* Bespoke SVG Title Emblem */}
          <div className="flex flex-col gap-1">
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
            <p className="text-xs font-medium tracking-wide text-amber-300/90 sm:text-sm">
              Created by Ansh · 3D Open-World Action
            </p>
          </div>

          {/* Mode Selector Tabs */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Select Mode
            </span>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {GAME_MODE_META.map((m) => {
                const selected = m.id === selectedMode;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMode(m.id)}
                    className={`min-h-[40px] rounded-md border px-2.5 py-2 text-left text-xs font-semibold transition-colors whitespace-nowrap truncate ${
                      selected
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-slate-700/80 bg-slate-900/85 text-slate-200 hover:border-amber-400/60 hover:bg-slate-800'
                    }`}
                  >
                    {m.title}
                  </button>
                );
              })}
            </div>
            <div className="rounded-md border border-slate-700/70 bg-slate-900/80 px-3 py-2 text-xs text-slate-300">
              <div className="font-semibold text-amber-300">{activeMeta.title}</div>
              <div className="mt-0.5 text-slate-300">{activeMeta.tagline}</div>
            </div>
          </div>

          {/* Primary Play CTA + Secondary Menu Actions */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={() => onStart(selectedMode)}
              className="flex min-h-[46px] items-center gap-2 rounded-md bg-amber-500 px-5 py-2 font-display text-base font-bold tracking-wider text-slate-950 transition-transform active:scale-95 hover:bg-amber-400 whitespace-nowrap"
            >
              <Play className="h-5 w-5 fill-slate-950" />
              PLAY {activeMeta.title.toUpperCase()}
            </button>

            <button
              type="button"
              onClick={onOpenCharacters}
              className="flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400/70 hover:bg-slate-800 whitespace-nowrap"
            >
              <Users className="h-4 w-4 text-amber-400" />
              Characters ({activeCharacter.name.split(' ')[0]})
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400/70 hover:bg-slate-800 whitespace-nowrap"
            >
              <Settings className="h-4 w-4 text-amber-400" />
              Settings
            </button>

            <button
              type="button"
              onClick={onOpenCredits}
              className="flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400/70 hover:bg-slate-800 whitespace-nowrap"
            >
              <Award className="h-4 w-4 text-amber-400" />
              Credits
            </button>
          </div>

          <p className="text-[11px] text-slate-400">
            WASD / Joystick Move · Space Jump · Shift Run · E/F Pickup or Enter Vehicle · Click / Fire Shoot · R Reload
          </p>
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
              <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-amber-400">
                <Crosshair className="h-3.5 w-3.5" />
                Open World Edition
              </div>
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

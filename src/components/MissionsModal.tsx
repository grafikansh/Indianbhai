import React from 'react';
import {
  X,
  Play,
  DollarSign,
  Target,
  Truck,
  ShieldAlert,
  Anchor,
  Flame,
  Users,
  Crosshair,
  Compass,
} from 'lucide-react';
import { MISSION_CATALOG } from '../game/rules';
import { GameMode, MissionId } from '../game/types';

interface MissionsModalProps {
  onLaunchMission: (mode: GameMode, missionId?: MissionId) => void;
  onClose: () => void;
}

const MISSION_ICON: Record<MissionId, React.ReactNode> = {
  marine_gold: <Target className="h-5 w-5 text-amber-400" />,
  chai_delivery: <Truck className="h-5 w-5 text-sky-400" />,
  street_cleanup: <ShieldAlert className="h-5 w-5 text-red-400" />,
  coastal_heist: <Anchor className="h-5 w-5 text-emerald-400" />,
  survival_waves: <Flame className="h-5 w-5 text-orange-400" />,
  team_turf: <Users className="h-5 w-5 text-indigo-400" />,
  range_drill: <Crosshair className="h-5 w-5 text-teal-400" />,
};

export const MissionsModal: React.FC<MissionsModalProps> = ({ onLaunchMission, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-slate-700 bg-[#111521] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Target className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-xl font-bold tracking-wide text-amber-400">
              MISSIONS
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close missions"
            className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mission Buttons Grid */}
        <div className="grid grid-cols-1 gap-3 overflow-y-auto modal-scroll p-5 sm:grid-cols-2">
          {/* Free Roam Quick Launch */}
          <button
            type="button"
            onClick={() => onLaunchMission('free_roam', 'marine_gold')}
            className="flex items-center justify-between gap-3 rounded-md border border-slate-700 bg-slate-900/85 p-3.5 text-left transition-colors hover:border-amber-400 hover:bg-slate-800"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-slate-800">
                <Compass className="h-5 w-5 text-amber-300" />
              </span>
              <div className="min-w-0">
                <div className="font-display text-sm font-bold text-white truncate">Free Roam</div>
                <div className="text-[11px] text-slate-400 truncate">320m Open City</div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="flex items-center gap-0.5 font-mono-num text-xs font-bold text-emerald-400">
                <DollarSign className="h-3.5 w-3.5" />
                250
              </span>
              <Play className="h-4 w-4 fill-amber-400 text-amber-400" />
            </div>
          </button>

          {MISSION_CATALOG.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onLaunchMission(m.mode, m.id)}
              className="flex items-center justify-between gap-3 rounded-md border border-slate-700 bg-slate-900/85 p-3.5 text-left transition-colors hover:border-amber-400 hover:bg-slate-800"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-slate-800">
                  {MISSION_ICON[m.id]}
                </span>
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-white truncate">{m.title}</div>
                  <div className="text-[11px] text-slate-400 truncate">{m.summary}</div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="flex items-center gap-0.5 font-mono-num text-xs font-bold text-emerald-400">
                  <DollarSign className="h-3.5 w-3.5" />
                  {m.rewardCash}
                </span>
                <Play className="h-4 w-4 fill-amber-400 text-amber-400" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

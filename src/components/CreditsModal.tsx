import React from 'react';
import { X, Award, Smartphone, Cloud } from 'lucide-react';

interface CreditsModalProps {
  onClose: () => void;
}

export const CreditsModal: React.FC<CreditsModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-lg border border-slate-700 bg-[#111521] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h2 className="font-display text-xl font-bold tracking-wide text-amber-400">
            CREDITS & INFO
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close credits"
            className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-4 overflow-y-auto modal-scroll p-5 text-sm">
          <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-4 text-center">
            <div className="font-display text-3xl font-bold tracking-wider text-white">
              INDIANBHAI
            </div>
            <div className="mt-1 flex items-center justify-center gap-1.5 text-sm font-semibold text-amber-300">
              <Award className="h-4 w-4" />
              Created by Ansh
            </div>
            <p className="mt-2 text-xs text-slate-300">
              3D Open-World Action Game built with Three.js, React, TypeScript, and Web Audio synthesis.
            </p>
          </div>

          <div className="flex flex-col gap-2 rounded-md border border-slate-800 bg-slate-900/70 p-3.5 text-xs text-slate-300">
            <div className="flex items-center gap-2 font-semibold text-slate-100">
              <Smartphone className="h-4 w-4 text-amber-400" />
              Controls Guide
            </div>
            <p>
              <strong>Mobile / Touch:</strong> Left joystick to move/drive, drag right screen to orbit camera, use Fire, Aim, Jump, Run, Reload, and contextual Pickup / Enter Vehicle buttons.
            </p>
            <p>
              <strong>Keyboard / Mouse:</strong> WASD or Arrows to move/drive, Space to jump, Shift to run, Drag to look, Left-click or Fire button to shoot, Right-click to aim, R to reload, Q or 1-4 to switch weapons, E or F to pick up or enter vehicles, P/Esc to pause.
            </p>
          </div>

          <div className="flex flex-col gap-1.5 rounded-md border border-slate-800 bg-slate-900/70 p-3.5 text-xs text-slate-300">
            <div className="flex items-center gap-2 font-semibold text-slate-100">
              <Cloud className="h-4 w-4 text-amber-400" />
              Static Hosting (Netlify Ready)
            </div>
            <p>
              Configured via <code className="text-amber-300">netlify.toml</code>. Run <code className="text-amber-300">npm run build</code> and deploy the <code className="text-amber-300">dist/</code> directory directly to Netlify static hosting.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

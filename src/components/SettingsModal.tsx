import React from 'react';
import { X, Volume2, Sliders, Monitor, Gamepad2 } from 'lucide-react';
import { GameSettings, GraphicsQuality } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onChange, onClose }) => {
  const update = (patch: Partial<GameSettings>) => onChange({ ...settings, ...patch });
  const updateControls = (patch: Partial<GameSettings['controls']>) =>
    onChange({ ...settings, controls: { ...settings.controls, ...patch } });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-lg border border-slate-700 bg-[#111521] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h2 className="font-display text-xl font-bold tracking-wide text-amber-400">SETTINGS</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-5 overflow-y-auto modal-scroll p-5 text-sm">
          {/* Camera Sensitivity */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label htmlFor="cam-sens" className="flex items-center gap-2 font-semibold text-slate-200">
                <Sliders className="h-4 w-4 text-amber-400" />
                Camera Sensitivity
              </label>
              <span className="font-mono-num text-xs text-amber-300">
                {settings.cameraSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              id="cam-sens"
              type="range"
              min={0.4}
              max={2.0}
              step={0.1}
              value={settings.cameraSensitivity}
              onChange={(e) => update({ cameraSensitivity: parseFloat(e.target.value) })}
              className="accent-amber-500"
            />
          </div>

          {/* Graphics Quality */}
          <div className="flex flex-col gap-2">
            <span className="flex items-center gap-2 font-semibold text-slate-200">
              <Monitor className="h-4 w-4 text-amber-400" />
              Graphics Quality
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'balanced', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => update({ graphicsQuality: q })}
                  className={`min-h-[40px] rounded-md border px-3 py-2 text-xs font-semibold capitalize ${
                    settings.graphicsQuality === q
                      ? 'border-amber-400 bg-amber-500 text-slate-950'
                      : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Sound Volume & Music */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label htmlFor="snd-vol" className="flex items-center gap-2 font-semibold text-slate-200">
                <Volume2 className="h-4 w-4 text-amber-400" />
                Master Sound Volume
              </label>
              <span className="font-mono-num text-xs text-amber-300">
                {Math.round(settings.soundVolume * 100)}%
              </span>
            </div>
            <input
              id="snd-vol"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.soundVolume}
              onChange={(e) => update({ soundVolume: parseFloat(e.target.value) })}
              className="accent-amber-500"
            />
            <label className="mt-1 flex cursor-pointer items-center justify-between rounded-md border border-slate-800 bg-slate-900/70 px-3 py-2.5">
              <span className="text-xs font-medium text-slate-200">Background Music</span>
              <input
                type="checkbox"
                checked={settings.musicEnabled}
                onChange={(e) => update({ musicEnabled: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
          </div>

          {/* Control Customization */}
          <div className="flex flex-col gap-2.5 border-t border-slate-800 pt-4">
            <span className="flex items-center gap-2 font-semibold text-slate-200">
              <Gamepad2 className="h-4 w-4 text-amber-400" />
              Mobile Control Customization
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateControls({ joystickSide: 'left' })}
                className={`min-h-[40px] rounded-md border px-3 py-2 text-xs font-semibold ${
                  settings.controls.joystickSide === 'left'
                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                    : 'border-slate-700 bg-slate-900 text-slate-200'
                }`}
              >
                Joystick Left (Default)
              </button>
              <button
                type="button"
                onClick={() => updateControls({ joystickSide: 'right' })}
                className={`min-h-[40px] rounded-md border px-3 py-2 text-xs font-semibold ${
                  settings.controls.joystickSide === 'right'
                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                    : 'border-slate-700 bg-slate-900 text-slate-200'
                }`}
              >
                Joystick Right
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label htmlFor="btn-scale" className="text-xs text-slate-300">
                Touch Button Size ({Math.round(settings.controls.buttonScale * 100)}%)
              </label>
              <input
                id="btn-scale"
                type="range"
                min={0.85}
                max={1.25}
                step={0.05}
                value={settings.controls.buttonScale}
                onChange={(e) => updateControls({ buttonScale: parseFloat(e.target.value) })}
                className="w-40 accent-amber-500"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-md border border-slate-800 bg-slate-900/70 px-3 py-2.5">
              <span className="text-xs font-medium text-slate-200">Touch Auto-Aim Assist</span>
              <input
                type="checkbox"
                checked={settings.controls.autoAimAssist}
                onChange={(e) => updateControls({ autoAimAssist: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};

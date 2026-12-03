import React, { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Volume2,
  VolumeX,
  RotateCw,
  Crosshair,
  ArrowUp,
  Zap,
  Car,
  Package,
  MessageSquare,
  Star,
} from 'lucide-react';
import { WEAPON_SPECS } from '../game/rules';
import { GameSettings, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  settings: GameSettings;
  muted: boolean;
  onJoystick: (dx: number, dy: number) => void;
  onCameraDelta: (dx: number, dy: number) => void;
  onTouchControl: (name: 'run' | 'aim' | 'fire', active: boolean) => void;
  onJump: () => void;
  onReload: () => void;
  onCycleWeapon: () => void;
  onContextAction: () => void;
  onPause: () => void;
  onToggleMute: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  settings,
  muted,
  onJoystick,
  onCameraDelta,
  onTouchControl,
  onJump,
  onReload,
  onCycleWeapon,
  onContextAction,
  onPause,
  onToggleMute,
}) => {
  const minimapCanvasRef = useRef<HTMLCanvasElement>(null);
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const camPointerId = useRef<number | null>(null);
  const camLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [runHeld, setRunHeld] = useState(false);
  const [aimHeld, setAimHeld] = useState(false);

  // Draw crisp minimap on HUD snapshot updates
  useEffect(() => {
    const canvas = minimapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const scale = 0.65; // world meters -> pixels

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(half, half);

    // Draw city road grid relative to player
    ctx.fillStyle = '#334155';
    const roads = [-48, 0, 48];
    for (const r of roads) {
      const rx = (r - hud.playerX) * scale;
      const rz = (r - hud.playerZ) * scale;
      ctx.fillRect(rx - 3.5, -90, 7, 180);
      ctx.fillRect(-90, rz - 3.5, 180, 7);
    }

    // Blips
    for (const b of hud.blips) {
      const bx = (b.x - hud.playerX) * scale;
      const bz = (b.z - hud.playerZ) * scale;
      if (Math.abs(bx) > half || Math.abs(bz) > half) continue;
      ctx.beginPath();
      if (b.kind === 'enemy') ctx.fillStyle = '#ef4444';
      else if (b.kind === 'police') ctx.fillStyle = '#3b82f6';
      else if (b.kind === 'ally') ctx.fillStyle = '#22c55e';
      else if (b.kind === 'pickup') ctx.fillStyle = '#fbbf24';
      else ctx.fillStyle = '#94a3b8';
      ctx.arc(bx, bz, b.kind === 'vehicle' ? 2.2 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Objective marker
    if (hud.objectiveMarker) {
      const ox = THREE_CLAMP((hud.objectiveMarker.x - hud.playerX) * scale, -half + 6, half - 6);
      const oz = THREE_CLAMP((hud.objectiveMarker.z - hud.playerZ) * scale, -half + 6, half - 6);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox, oz, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Player heading arrow at center
    ctx.rotate(-hud.playerYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }, [hud]);

  const activeSlot = hud.inventory.find((s) => s.id === hud.equippedWeapon);
  const spec = WEAPON_SPECS[hud.equippedWeapon];
  const btnScale = settings.controls.buttonScale;
  const joyOnLeft = settings.controls.joystickSide === 'left';

  const contextActionLabel = hud.inVehicle
    ? 'Exit Vehicle'
    : hud.nearbyPickup
      ? `Pick Up ${hud.nearbyPickup.name}`
      : hud.nearbyVehicle
        ? `Enter ${hud.nearbyVehicle.name}`
        : hud.nearbyInteractable
          ? hud.nearbyInteractable.label
          : null;

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoyFromPoint(e.clientX, e.clientY);
  };

  const updateJoyFromPoint = (cx: number, cy: number) => {
    const maxR = 38;
    const dx = cx - joyCenter.current.x;
    const dy = cy - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0 ? Math.sin(angle) * clamped : 0;
    setJoyKnob({ x: kx, y: ky });
    onJoystick(kx / maxR, ky / maxR);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    updateJoyFromPoint(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setJoyKnob({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden select-none">
      {/* Right-side / Camera Orbit Touch Drag Surface */}
      <div
        className={`pointer-events-auto absolute top-14 bottom-0 ${
          joyOnLeft ? 'left-[35%] right-0' : 'left-0 right-[35%]'
        }`}
        onPointerDown={(e) => {
          camPointerId.current = e.pointerId;
          camLast.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (camPointerId.current !== e.pointerId) return;
          onCameraDelta(e.clientX - camLast.current.x, e.clientY - camLast.current.y);
          camLast.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          if (camPointerId.current === e.pointerId) camPointerId.current = null;
        }}
        onPointerCancel={() => {
          camPointerId.current = null;
        }}
      />

      {/* Center Crosshair */}
      {!hud.inVehicle && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="h-2 w-2 rounded-full border border-white/90 bg-amber-400/80 shadow" />
        </div>
      )}

      {/* Critical Low HP Peripheral Vignette */}
      {hud.health <= 30 && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{ boxShadow: 'inset 0 0 70px rgba(220, 38, 38, 0.55)' }}
        />
      )}

      {/* TOP-LEFT CLUSTER: Minimap + Wanted Stars + Mission Objective */}
      <div className="pointer-events-none absolute left-3 top-3 flex items-start gap-2.5">
        <div className="overflow-hidden rounded-md border-2 border-amber-400/70 bg-[#0f172a] shadow-lg">
          <canvas ref={minimapCanvasRef} width={96} height={96} className="block h-20 w-20 sm:h-24 sm:w-24" />
        </div>

        <div className="flex max-w-[230px] flex-col gap-1.5">
          {/* Wanted Stars */}
          <div className="flex items-center gap-1 rounded bg-[#0d0f17]/85 px-2 py-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`h-3.5 w-3.5 ${
                  star <= hud.wantedStars
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-slate-600'
                }`}
              />
            ))}
            {hud.wantedStars > 0 && (
              <span className="ml-1 font-mono-num text-[10px] font-bold text-red-400">
                WANTED
              </span>
            )}
          </div>

          {/* Objective Banner */}
          <div className="rounded bg-[#0d0f17]/85 px-2.5 py-1.5 text-xs">
            <div className="font-display text-[11px] font-bold uppercase tracking-wider text-amber-400">
              {hud.objectiveTitle}
            </div>
            <div className="text-[11px] leading-snug text-slate-200">{hud.objectiveDetail}</div>
            {hud.mode === 'team_battle' && (
              <div className="mt-0.5 font-mono-num text-[11px] font-bold text-emerald-400">
                Saffron Team: {hud.allyScore} / 15
              </div>
            )}
          </div>
        </div>
      </div>

      {/* TOP-RIGHT CLUSTER: Health, Weapon & Ammo, Utility Buttons */}
      <div className="pointer-events-auto absolute right-3 top-3 flex items-start gap-2">
        <div className="flex flex-col items-end gap-1.5 rounded bg-[#0d0f17]/85 px-3 py-2">
          {/* Health Bar */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">HP</span>
            <div className="h-2.5 w-28 overflow-hidden rounded-sm bg-slate-800 sm:w-32">
              <div
                className={`h-full transition-all duration-150 ${
                  hud.health > 35 ? 'bg-emerald-500' : 'bg-red-500'
                }`}
                style={{ width: `${Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100))}%` }}
              />
            </div>
            <span className="font-mono-num w-8 text-right text-xs font-bold text-white">
              {hud.health}
            </span>
          </div>

          {/* Weapon & Ammo */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleWeapon();
              }}
              className="flex items-center gap-1.5 rounded border border-slate-700 bg-slate-800/90 px-2 py-1 text-xs font-semibold text-amber-300 hover:bg-slate-700"
            >
              <span className="whitespace-nowrap">{spec.name}</span>
              <span className="text-[10px] text-slate-400">[Q]</span>
            </button>

            <span className="font-mono-num text-xs font-bold text-white">
              {hud.reloading
                ? 'RELOADING'
                : hud.equippedWeapon === 'fists'
                  ? 'MELEE'
                  : `${activeSlot?.mag ?? 0} / ${activeSlot?.reserve ?? 0}`}
            </span>
          </div>

          <div className="font-mono-num text-[11px] text-slate-400">
            Score {hud.score} · KO {hud.eliminations}
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="flex h-10 w-10 items-center justify-center rounded border border-slate-700 bg-[#0d0f17]/90 text-slate-100 hover:bg-slate-800"
        >
          {muted ? <VolumeX className="h-4 w-4 text-red-400" /> : <Volume2 className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          aria-label="Pause game"
          className="flex h-10 w-10 items-center justify-center rounded border border-slate-700 bg-[#0d0f17]/90 text-slate-100 hover:bg-slate-800"
        >
          <Pause className="h-4 w-4" />
        </button>
      </div>

      {/* TOAST & CONTEXTUAL ACTION PROMPT */}
      <div className="pointer-events-none absolute inset-x-0 top-20 flex flex-col items-center gap-2 sm:top-4">
        {hud.toastMessage && (
          <div className="rounded bg-[#0d0f17]/90 px-3 py-1 text-[11px] font-semibold text-amber-300 shadow">
            {hud.toastMessage}
          </div>
        )}
      </div>

      {contextActionLabel && (
        <div className="pointer-events-auto absolute bottom-32 left-1/2 -translate-x-1/2">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onContextAction();
            }}
            className="flex min-h-[44px] items-center gap-2 rounded-md border border-amber-300 bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg hover:bg-amber-400 whitespace-nowrap"
          >
            {hud.inVehicle || hud.nearbyVehicle ? (
              <Car className="h-4 w-4" />
            ) : hud.nearbyPickup ? (
              <Package className="h-4 w-4" />
            ) : (
              <MessageSquare className="h-4 w-4" />
            )}
            {contextActionLabel} [E]
          </button>
        </div>
      )}

      {/* BOTTOM JOYSTICK ZONE */}
      <div
        className={`pointer-events-auto absolute bottom-4 ${joyOnLeft ? 'left-4' : 'right-4'}`}
        style={{ transform: `scale(${btnScale})`, transformOrigin: joyOnLeft ? 'bottom left' : 'bottom right' }}
      >
        <div
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          aria-label="Movement joystick"
          className="relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-white/25 bg-[#0d0f17]/65 touch-none"
        >
          <div
            className="h-12 w-12 rounded-full border border-amber-300 bg-amber-500/85 shadow-lg"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>
      </div>

      {/* BOTTOM ACTION BUTTONS CLUSTER */}
      <div
        className={`pointer-events-auto absolute bottom-4 flex flex-col items-end gap-2 ${
          joyOnLeft ? 'right-4' : 'left-4'
        }`}
        style={{ transform: `scale(${btnScale})`, transformOrigin: joyOnLeft ? 'bottom right' : 'bottom left' }}
      >
        {hud.inVehicle ? (
          <div className="flex items-center gap-2.5">
            <div className="rounded bg-[#0d0f17]/85 px-3 py-2 text-right">
              <div className="text-[10px] font-semibold uppercase text-slate-400">{hud.vehicleName}</div>
              <div className="font-mono-num text-lg font-bold text-amber-400">
                {hud.vehicleSpeedKmh} <span className="text-xs text-slate-300">KM/H</span>
              </div>
            </div>
            <button
              type="button"
              onPointerDown={() => onJoystick(0, 1)}
              onPointerUp={() => onJoystick(0, 0)}
              onPointerLeave={() => onJoystick(0, 0)}
              className="flex h-14 w-16 items-center justify-center rounded-md border border-red-400/70 bg-red-600/80 text-xs font-bold text-white"
            >
              BRAKE
            </button>
            <button
              type="button"
              onPointerDown={() => onJoystick(0, -1)}
              onPointerUp={() => onJoystick(0, 0)}
              onPointerLeave={() => onJoystick(0, 0)}
              className="flex h-16 w-20 items-center justify-center rounded-md border border-emerald-300 bg-emerald-500 text-xs font-bold text-slate-950"
            >
              DRIVE
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  const next = !runHeld;
                  setRunHeld(next);
                  onTouchControl('run', next);
                }}
                aria-label="Toggle run"
                className={`flex h-11 min-w-[52px] items-center justify-center gap-1 rounded-md border px-2.5 text-xs font-bold ${
                  runHeld
                    ? 'border-amber-300 bg-amber-500 text-slate-950'
                    : 'border-slate-600 bg-[#0d0f17]/80 text-slate-200'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                RUN
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onReload();
                }}
                aria-label="Reload weapon"
                className="flex h-11 min-w-[56px] items-center justify-center gap-1 rounded-md border border-slate-600 bg-[#0d0f17]/80 px-2.5 text-xs font-bold text-slate-200 active:bg-slate-700"
              >
                <RotateCw className="h-3.5 w-3.5" />
                RLD
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  const next = !aimHeld;
                  setAimHeld(next);
                  onTouchControl('aim', next);
                }}
                aria-label="Toggle aim"
                className={`flex h-11 min-w-[52px] items-center justify-center gap-1 rounded-md border px-2.5 text-xs font-bold ${
                  aimHeld
                    ? 'border-sky-300 bg-sky-500 text-slate-950'
                    : 'border-slate-600 bg-[#0d0f17]/80 text-slate-200'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                AIM
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onJump();
                }}
                aria-label="Jump"
                className="flex h-14 w-14 items-center justify-center rounded-full border border-slate-500 bg-[#0d0f17]/85 text-xs font-bold text-white active:bg-slate-700"
              >
                <ArrowUp className="h-5 w-5" />
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onTouchControl('fire', true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onTouchControl('fire', false);
                }}
                onPointerCancel={() => onTouchControl('fire', false)}
                onPointerLeave={() => onTouchControl('fire', false)}
                aria-label="Fire weapon"
                className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-300 bg-amber-500 font-display text-sm font-bold text-slate-950 shadow-lg active:scale-95"
              >
                FIRE
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

function THREE_CLAMP(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

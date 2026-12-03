import React, { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Volume2,
  VolumeX,
  RotateCw,
  Crosshair,
  ArrowUp,
  ArrowDown,
  Zap,
  Car,
  Package,
  MessageSquare,
  Star,
  Heart,
  DollarSign,
  ShoppingBag,
  Target,
  Flame,
  Maximize2,
  Map,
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
  onOpenShop: () => void;
  onRequestLandscape: () => void;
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
  onOpenShop,
  onRequestLandscape,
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
  const [mapExpanded, setMapExpanded] = useState(false);

  // Draw crisp minimap on HUD snapshot updates (covers expanded 320m city)
  useEffect(() => {
    const canvas = minimapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const scale = mapExpanded ? 0.48 : 0.42;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(half, half);

    // 5x5 city road grid
    ctx.fillStyle = '#334155';
    const roads = [-96, -48, 0, 48, 96];
    for (const r of roads) {
      const rx = (r - hud.playerX) * scale;
      const rz = (r - hud.playerZ) * scale;
      ctx.fillRect(rx - 2.5, -size, 5, size * 2);
      ctx.fillRect(-size, rz - 2.5, size * 2, 5);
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
      else if (b.kind === 'cash') ctx.fillStyle = '#10b981';
      else if (b.kind === 'pickup') ctx.fillStyle = '#fbbf24';
      else ctx.fillStyle = '#94a3b8';
      ctx.arc(bx, bz, b.kind === 'vehicle' ? 2.0 : 3.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Objective marker
    if (hud.objectiveMarker) {
      const ox = clampVal((hud.objectiveMarker.x - hud.playerX) * scale, -half + 6, half - 6);
      const oz = clampVal((hud.objectiveMarker.z - hud.playerZ) * scale, -half + 6, half - 6);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox, oz, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Player heading arrow
    ctx.rotate(-hud.playerYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4, 4.5);
    ctx.lineTo(-4, 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }, [hud, mapExpanded]);

  const activeSlot = hud.inventory.find((s) => s.id === hud.equippedWeapon);
  const spec = WEAPON_SPECS[hud.equippedWeapon];
  const btnScale = settings.controls.buttonScale;
  const joyOnLeft = settings.controls.joystickSide === 'left';

  const contextActionLabel = hud.inVehicle
    ? hud.vehicleName
    : hud.nearbyPickup
      ? hud.nearbyPickup.name
      : hud.nearbyVehicle
        ? hud.nearbyVehicle.name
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
      {/* Camera Orbit Touch Drag Surface */}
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

      {/* Center Reticle */}
      {!hud.inVehicle && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="h-2 w-2 rounded-full border border-white/90 bg-amber-400/85 shadow" />
        </div>
      )}

      {/* Critical Low HP Peripheral Vignette */}
      {hud.health <= 30 && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{ boxShadow: 'inset 0 0 70px rgba(220, 38, 38, 0.55)' }}
        />
      )}

      {/* TOP-LEFT CLUSTER: Toggleable Minimap + Wanted Stars + Icon Objective */}
      <div className="pointer-events-none absolute left-3 top-3 flex items-start gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            setMapExpanded((v) => !v);
          }}
          aria-label="Toggle map size"
          className="pointer-events-auto relative overflow-hidden rounded-md border-2 border-amber-400/70 bg-[#0f172a] shadow-lg"
        >
          <canvas
            ref={minimapCanvasRef}
            width={mapExpanded ? 160 : 96}
            height={mapExpanded ? 160 : 96}
            className={`block transition-all ${
              mapExpanded ? 'h-36 w-36 sm:h-40 sm:w-40' : 'h-20 w-20 sm:h-24 sm:w-24'
            }`}
          />
          <Map className="absolute bottom-1 right-1 h-3.5 w-3.5 text-amber-300/80" />
        </button>

        <div className="flex max-w-[200px] flex-col gap-1.5">
          {/* Wanted Stars */}
          <div className="flex items-center gap-1 rounded bg-[#0d0f17]/85 px-2 py-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`h-3.5 w-3.5 ${
                  star <= hud.wantedStars ? 'fill-amber-400 text-amber-400' : 'text-slate-700'
                }`}
              />
            ))}
          </div>

          {/* Compact Objective */}
          <div className="flex items-center gap-1.5 rounded bg-[#0d0f17]/85 px-2 py-1.5 text-[11px] font-semibold text-slate-100">
            <Target className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="truncate">{hud.objectiveDetail}</span>
          </div>

          {hud.mode === 'team_battle' && (
            <div className="rounded bg-[#0d0f17]/85 px-2 py-1 font-mono-num text-[11px] font-bold text-emerald-400">
              {hud.allyScore} / 15
            </div>
          )}
        </div>
      </div>

      {/* TOP-RIGHT CLUSTER: $ Money, HP Heart, Weapon/Ammo, Icon Buttons */}
      <div className="pointer-events-auto absolute right-3 top-3 flex items-start gap-1.5">
        <div className="flex flex-col items-end gap-1 rounded bg-[#0d0f17]/85 px-2.5 py-1.5">
          {/* Money & Health Row */}
          <div className="flex items-center gap-2.5">
            <span className="flex items-center gap-0.5 font-mono-num text-xs font-bold text-emerald-400">
              <DollarSign className="h-3.5 w-3.5" />
              {hud.money}
            </span>

            <div className="flex items-center gap-1.5">
              <Heart className="h-3.5 w-3.5 fill-red-500 text-red-500" />
              <div className="h-2 w-20 overflow-hidden rounded-sm bg-slate-800 sm:w-24">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.health > 35 ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100))}%` }}
                />
              </div>
              <span className="font-mono-num text-xs font-bold text-white">{hud.health}</span>
            </div>
          </div>

          {/* Weapon Switch & Ammo */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleWeapon();
              }}
              aria-label="Switch weapon"
              className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800/90 px-2 py-0.5 text-[11px] font-semibold text-amber-300 hover:bg-slate-700"
            >
              <Crosshair className="h-3 w-3" />
              <span>{spec.name}</span>
            </button>

            <span className="font-mono-num text-xs font-bold text-white">
              {hud.reloading
                ? '...'
                : hud.equippedWeapon === 'fists'
                  ? '∞'
                  : `${activeSlot?.mag ?? 0}/${activeSlot?.reserve ?? 0}`}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenShop();
          }}
          aria-label="Open shop"
          className="flex h-10 w-10 items-center justify-center rounded border border-emerald-500/50 bg-[#0d0f17]/90 text-emerald-400 hover:bg-slate-800"
        >
          <ShoppingBag className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onRequestLandscape();
          }}
          aria-label="Fullscreen landscape"
          className="hidden h-10 w-10 items-center justify-center rounded border border-slate-700 bg-[#0d0f17]/90 text-slate-200 hover:bg-slate-800 sm:flex"
        >
          <Maximize2 className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Unmute' : 'Mute'}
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
          aria-label="Pause"
          className="flex h-10 w-10 items-center justify-center rounded border border-slate-700 bg-[#0d0f17]/90 text-slate-100 hover:bg-slate-800"
        >
          <Pause className="h-4 w-4" />
        </button>
      </div>

      {/* SHORT CASH/PICKUP TOAST */}
      {hud.toastMessage && (
        <div className="pointer-events-none absolute inset-x-0 top-16 flex justify-center sm:top-4">
          <div className="rounded bg-[#0d0f17]/90 px-3 py-1 font-mono-num text-xs font-bold text-emerald-400 shadow">
            {hud.toastMessage}
          </div>
        </div>
      )}

      {/* CONTEXTUAL ICON PROMPT */}
      {contextActionLabel && (
        <div className="pointer-events-auto absolute bottom-32 left-1/2 -translate-x-1/2">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onContextAction();
            }}
            aria-label={contextActionLabel}
            className="flex min-h-[44px] items-center gap-2 rounded-md border border-amber-300 bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg hover:bg-amber-400 whitespace-nowrap"
          >
            {hud.inVehicle || hud.nearbyVehicle ? (
              <Car className="h-4 w-4" />
            ) : hud.nearbyPickup?.weaponId === 'cash' ? (
              <DollarSign className="h-4 w-4" />
            ) : hud.nearbyPickup?.weaponId === 'medkit' ? (
              <Heart className="h-4 w-4" />
            ) : hud.nearbyPickup ? (
              <Package className="h-4 w-4" />
            ) : (
              <MessageSquare className="h-4 w-4" />
            )}
            <span>{contextActionLabel}</span>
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
          aria-label="Joystick"
          className="relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-white/25 bg-[#0d0f17]/65 touch-none"
        >
          <div
            className="h-12 w-12 rounded-full border border-amber-300 bg-amber-500/85 shadow-lg"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>
      </div>

      {/* BOTTOM ICON ACTION CLUSTER */}
      <div
        className={`pointer-events-auto absolute bottom-4 flex flex-col items-end gap-2 ${
          joyOnLeft ? 'right-4' : 'left-4'
        }`}
        style={{ transform: `scale(${btnScale})`, transformOrigin: joyOnLeft ? 'bottom right' : 'bottom left' }}
      >
        {hud.inVehicle ? (
          <div className="flex items-center gap-2.5">
            <div className="rounded bg-[#0d0f17]/85 px-3 py-1.5 text-right">
              <div className="font-mono-num text-lg font-bold text-amber-400">
                {hud.vehicleSpeedKmh}
              </div>
            </div>
            <button
              type="button"
              onPointerDown={() => onJoystick(0, 1)}
              onPointerUp={() => onJoystick(0, 0)}
              onPointerLeave={() => onJoystick(0, 0)}
              aria-label="Brake"
              className="flex h-14 w-14 items-center justify-center rounded-md border border-red-400/70 bg-red-600/85 text-white"
            >
              <ArrowDown className="h-6 w-6" />
            </button>
            <button
              type="button"
              onPointerDown={() => onJoystick(0, -1)}
              onPointerUp={() => onJoystick(0, 0)}
              onPointerLeave={() => onJoystick(0, 0)}
              aria-label="Accelerate"
              className="flex h-16 w-16 items-center justify-center rounded-md border border-emerald-300 bg-emerald-500 text-slate-950"
            >
              <ArrowUp className="h-7 w-7" />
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
                aria-label="Sprint"
                className={`flex h-11 w-11 items-center justify-center rounded-md border ${
                  runHeld
                    ? 'border-amber-300 bg-amber-500 text-slate-950'
                    : 'border-slate-600 bg-[#0d0f17]/80 text-slate-200'
                }`}
              >
                <Zap className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onReload();
                }}
                aria-label="Reload"
                className="flex h-11 w-11 items-center justify-center rounded-md border border-slate-600 bg-[#0d0f17]/80 text-slate-200 active:bg-slate-700"
              >
                <RotateCw className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  const next = !aimHeld;
                  setAimHeld(next);
                  onTouchControl('aim', next);
                }}
                aria-label="Aim"
                className={`flex h-11 w-11 items-center justify-center rounded-md border ${
                  aimHeld
                    ? 'border-sky-300 bg-sky-500 text-slate-950'
                    : 'border-slate-600 bg-[#0d0f17]/80 text-slate-200'
                }`}
              >
                <Crosshair className="h-5 w-5" />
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
                className="flex h-14 w-14 items-center justify-center rounded-full border border-slate-500 bg-[#0d0f17]/85 text-white active:bg-slate-700"
              >
                <ArrowUp className="h-6 w-6" />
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
                aria-label="Fire"
                className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-300 bg-amber-500 text-slate-950 shadow-lg active:scale-95"
              >
                <Flame className="h-7 w-7 fill-slate-950" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

function clampVal(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

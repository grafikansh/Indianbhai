import React from 'react';
import {
  X,
  ShoppingBag,
  DollarSign,
  Crosshair,
  Heart,
  Check,
  Zap,
} from 'lucide-react';
import { MEDKIT_PRICE, WEAPON_SPECS } from '../game/rules';
import { WeaponId } from '../game/types';

interface ShopModalProps {
  money: number;
  ownedWeapons: WeaponId[];
  health: number;
  maxHealth: number;
  inGame: boolean;
  onBuyWeapon: (weaponId: Exclude<WeaponId, 'fists'>) => void;
  onBuyMedkit: () => void;
  onClose: () => void;
}

const SHOP_WEAPONS: Exclude<WeaponId, 'fists'>[] = ['pistol', 'shotgun', 'rifle'];

export const ShopModal: React.FC<ShopModalProps> = ({
  money,
  ownedWeapons,
  health,
  maxHealth,
  inGame,
  onBuyWeapon,
  onBuyMedkit,
  onClose,
}) => {
  const canHeal = inGame && health < maxHealth;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-slate-700 bg-[#111521] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-xl font-bold tracking-wide text-amber-400">
              WEAPON SHOP
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-950/60 px-3 py-1 font-mono-num text-sm font-bold text-emerald-400">
              <DollarSign className="h-4 w-4" />
              {money}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close shop"
              className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Items Grid */}
        <div className="grid grid-cols-1 gap-3 overflow-y-auto modal-scroll p-5 sm:grid-cols-2">
          {SHOP_WEAPONS.map((id) => {
            const spec = WEAPON_SPECS[id];
            const owned = ownedWeapons.includes(id);
            const cost = owned ? spec.ammoPrice : spec.price;
            const affordable = money >= cost;

            return (
              <div
                key={id}
                className="flex flex-col justify-between gap-3 rounded-md border border-slate-800 bg-slate-900/80 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-md border border-white/10"
                      style={{ backgroundColor: `${spec.color}22`, color: spec.color }}
                    >
                      <Crosshair className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="flex items-center gap-1.5 font-display text-base font-bold text-white">
                        {spec.name}
                        {owned && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-400">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400">{spec.role}</div>
                    </div>
                  </div>
                  <div className="font-mono-num text-xs text-slate-400">
                    DMG {spec.damage}
                    {spec.pellets > 1 ? `×${spec.pellets}` : ''} · {spec.magSize}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!affordable}
                  onClick={() => onBuyWeapon(id)}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-bold transition-colors ${
                    affordable
                      ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                      : 'cursor-not-allowed bg-slate-800 text-slate-500'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  {owned ? `Ammo +` : `Unlock`} · ${cost}
                </button>
              </div>
            );
          })}

          {/* Medkit Slot */}
          <div className="flex flex-col justify-between gap-3 rounded-md border border-slate-800 bg-slate-900/80 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-md border border-red-500/20 bg-red-500/15 text-red-400">
                  <Heart className="h-5 w-5 fill-red-400/40" />
                </span>
                <div>
                  <div className="font-display text-base font-bold text-white">Medkit</div>
                  <div className="text-xs text-slate-400">+45 HP</div>
                </div>
              </div>
              <div className="font-mono-num text-xs text-slate-400">
                {health}/{maxHealth}
              </div>
            </div>

            <button
              type="button"
              disabled={!canHeal || money < MEDKIT_PRICE}
              onClick={onBuyMedkit}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-bold transition-colors ${
                canHeal && money >= MEDKIT_PRICE
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'cursor-not-allowed bg-slate-800 text-slate-500'
              }`}
            >
              <Heart className="h-3.5 w-3.5" />
              {inGame ? (health >= maxHealth ? 'Full HP' : `Heal · $${MEDKIT_PRICE}`) : `$${MEDKIT_PRICE}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

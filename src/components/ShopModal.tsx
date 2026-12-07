import { useState } from 'react';
import { Check, Coins, Crown, Gem, Magnet, Shield, X, Zap } from 'lucide-react';
import { COSMETICS, SLEDS, UPGRADES, getPowerUpDuration, getUpgradeCost } from '../config/catalog';
import type { PlayerProfile, UpgradeDefinition } from '../types/game';

interface ShopModalProps {
  profile: PlayerProfile;
  onClose: () => void;
  onUpgrade: (upgrade: UpgradeDefinition) => void;
  onBuyOrEquipSled: (sledId: string) => void;
  onBuyOrEquipCosmetic: (cosmeticId: string) => void;
}

export function ShopModal({
  profile,
  onClose,
  onUpgrade,
  onBuyOrEquipSled,
  onBuyOrEquipCosmetic,
}: ShopModalProps) {
  const [tab, setTab] = useState<'upgrades' | 'sleds' | 'gear'>('upgrades');

  const getPowerIcon = (key: UpgradeDefinition['powerUp']) => {
    if (key === 'magnet') return <Magnet className="w-5 h-5 text-rose-400" />;
    if (key === 'shield') return <Shield className="w-5 h-5 text-sky-400" />;
    return <Zap className="w-5 h-5 text-amber-400" />;
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/80 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Panda Outfitter & Upgrades</h2>
            <p className="text-xs text-slate-400 mt-0.5">Spend coins and diamonds earned from runs</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-3 text-sm font-mono-num">
              <span className="flex items-center gap-1 text-amber-300 font-semibold">
                <Coins className="w-4 h-4" />
                {profile.coins.toLocaleString()}
              </span>
              <span className="flex items-center gap-1 text-sky-300 font-semibold">
                <Gem className="w-4 h-4" />
                {profile.diamonds.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close shop"
              className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Segmented Tabs */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => setTab('upgrades')}
              className={`py-2 px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                tab === 'upgrades' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Power-Ups
            </button>
            <button
              type="button"
              onClick={() => setTab('sleds')}
              className={`py-2 px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                tab === 'sleds' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Sleds
            </button>
            <button
              type="button"
              onClick={() => setTab('gear')}
              className={`py-2 px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                tab === 'gear' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Panda Gear
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-3">
          {tab === 'upgrades' &&
            UPGRADES.map((up) => {
              const level = profile[up.key];
              const isMax = level >= up.maxLevel;
              const cost = getUpgradeCost(up, level);
              const canAfford = profile.coins >= cost;
              const curDur = getPowerUpDuration(up, level);
              const nextDur = getPowerUpDuration(up, Math.min(up.maxLevel, level + 1));

              return (
                <div
                  key={up.key}
                  className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5">
                      {getPowerIcon(up.powerUp)}
                      <h3 className="font-semibold text-white">{up.name}</h3>
                      <span className="text-xs text-slate-400 font-mono-num">
                        Lv {level}/{up.maxLevel}
                      </span>
                    </div>
                    <p className="text-sm text-slate-300">{up.description}</p>
                    <p className="text-xs text-sky-300 font-mono-num">
                      Duration: {curDur.toFixed(1)}s{!isMax ? ` -> ${nextDur.toFixed(1)}s` : ' (Max)'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isMax || !canAfford}
                    onClick={() => onUpgrade(up)}
                    className={`px-4 py-2.5 rounded-xl font-semibold text-sm whitespace-nowrap shrink-0 transition-colors ${
                      isMax
                        ? 'bg-slate-800 text-slate-400 cursor-default'
                        : canAfford
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {isMax ? 'Maxed' : `Upgrade · ${cost} Coins`}
                  </button>
                </div>
              );
            })}

          {tab === 'sleds' &&
            SLEDS.map((sled) => {
              const owned = profile.unlockedItems.includes(sled.id);
              const equipped = profile.equippedSled === sled.id;
              const canAfford = profile.coins >= sled.costCoins && profile.diamonds >= sled.costDiamonds;

              return (
                <div
                  key={sled.id}
                  className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="w-10 h-10 rounded-xl shrink-0 border border-white/20"
                      style={{ backgroundColor: `#${sled.primaryColor.toString(16).padStart(6, '0')}` }}
                    />
                    <div>
                      <h3 className="font-semibold text-white">{sled.name}</h3>
                      <p className="text-sm text-slate-300 mt-0.5">{sled.description}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={equipped || (!owned && !canAfford)}
                    onClick={() => onBuyOrEquipSled(sled.id)}
                    className={`px-4 py-2.5 rounded-xl font-semibold text-sm whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 transition-colors ${
                      equipped
                        ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 cursor-default'
                        : owned
                        ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                        : canAfford
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Equipped</span>
                      </>
                    ) : owned ? (
                      <span>Equip</span>
                    ) : (
                      <span>
                        Buy · {sled.costCoins}c{sled.costDiamonds > 0 ? ` + ${sled.costDiamonds}d` : ''}
                      </span>
                    )}
                  </button>
                </div>
              );
            })}

          {tab === 'gear' &&
            COSMETICS.map((item) => {
              const owned = profile.unlockedItems.includes(item.id);
              const equipped = profile.equippedCosmetic === item.id;
              const canAfford = profile.coins >= item.costCoins && profile.diamonds >= item.costDiamonds;

              return (
                <div
                  key={item.id}
                  className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl shrink-0 bg-slate-800 border border-slate-700 flex items-center justify-center text-amber-300">
                      <Crown className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-white">{item.name}</h3>
                      <p className="text-sm text-slate-300 mt-0.5">{item.description}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={equipped || (!owned && !canAfford)}
                    onClick={() => onBuyOrEquipCosmetic(item.id)}
                    className={`px-4 py-2.5 rounded-xl font-semibold text-sm whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 transition-colors ${
                      equipped
                        ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 cursor-default'
                        : owned
                        ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                        : canAfford
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Equipped</span>
                      </>
                    ) : owned ? (
                      <span>Equip</span>
                    ) : (
                      <span>
                        Buy · {item.costCoins}c{item.costDiamonds > 0 ? ` + ${item.costDiamonds}d` : ''}
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}

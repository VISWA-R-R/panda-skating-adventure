import { useEffect, useState } from 'react';
import { Box, Gift, Sparkles, X } from 'lucide-react';
import { DEFAULT_VAULT_ODDS } from '../config/catalog';
import { fetchVaultOdds } from '../services/localStore';
import type { MysteryOddsEntry, PlayerProfile, VaultOpenResult } from '../types/game';

interface VaultModalProps {
  profile: PlayerProfile;
  opening: boolean;
  lastReward: VaultOpenResult | null;
  onOpenBox: () => void;
  onClose: () => void;
}

export function VaultModal({ profile, opening, lastReward, onOpenBox, onClose }: VaultModalProps) {
  const [odds, setOdds] = useState<MysteryOddsEntry[]>(DEFAULT_VAULT_ODDS);

  useEffect(() => {
    fetchVaultOdds().then(setOdds);
  }, []);

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/80 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Gift className="w-5 h-5 text-violet-400" />
            <h2 className="font-display text-xl font-bold text-white">Mystery Vault</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close vault"
            className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Box Inventory & Open Action */}
          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-5 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-violet-500/20 border border-violet-400/40 flex items-center justify-center text-violet-300">
              <Box className="w-8 h-8" />
            </div>
            <div>
              <div className="font-mono-num text-3xl font-bold text-white">{profile.mysteryBoxes}</div>
              <p className="text-sm text-slate-300 mt-1">
                Mystery Boxes available · Collect purple gift boxes on the track during runs
              </p>
            </div>
            <button
              type="button"
              disabled={profile.mysteryBoxes <= 0 || opening}
              onClick={onOpenBox}
              className={`w-full py-3 px-4 rounded-xl font-semibold text-sm transition-colors ${
                profile.mysteryBoxes > 0 && !opening
                  ? 'bg-violet-500 hover:bg-violet-400 text-white'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              {opening
                ? 'Opening Box...'
                : profile.mysteryBoxes > 0
                ? 'Open 1 Mystery Box'
                : 'No Boxes Available — Play a Run to Find More'}
            </button>
          </div>

          {/* Last Reward Reveal */}
          {lastReward && (
            <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-xl p-4 flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-emerald-300 shrink-0" />
              <div>
                <div className="text-xs text-emerald-300 font-semibold">Reward Unlocked</div>
                <div className="text-sm font-semibold text-white">{lastReward.label}</div>
              </div>
            </div>
          )}

          {/* Transparent Odds Disclosure */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-white">Published Mystery Box Odds</h3>
            <p className="text-xs text-slate-400">
              All rewards are earned solely through gameplay boxes. Duplicate cosmetics automatically convert to 400 Coins and 2 Diamonds.
            </p>
            <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-950/50">
              {odds.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span className="text-slate-200">{entry.label}</span>
                  <span className="font-mono-num text-sky-300 font-semibold">{entry.probabilityPct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

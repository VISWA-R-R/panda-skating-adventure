import { Trophy, X } from 'lucide-react';
import { SLEDS } from '../config/catalog';
import type { LeaderboardEntry } from '../types/game';

interface LeaderboardModalProps {
  entries: LeaderboardEntry[];
  loading: boolean;
  error: string | null;
  currentUid: string;
  isGuest: boolean;
  onClose: () => void;
}

export function LeaderboardModal({
  entries,
  loading,
  error,
  currentUid,
  isGuest,
  onClose,
}: LeaderboardModalProps) {
  const sledName = (id: string) => SLEDS.find((s) => s.id === id)?.name ?? 'Glacier Disc';

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/80 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-xl font-bold text-white">Leaderboard</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close leaderboard"
            className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-3">
          {isGuest && (
            <p className="text-xs text-slate-300 bg-slate-950/70 border border-slate-800 rounded-xl px-3.5 py-2.5">
              Playing as Guest shows session & device rankings. Link a Google account to sync onto the global cloud leaderboard.
            </p>
          )}

          {loading ? (
            <div className="py-10 text-center text-sm text-slate-400">Loading leaderboard...</div>
          ) : error ? (
            <div className="py-8 text-center text-sm text-amber-300 bg-slate-950/60 border border-slate-800 rounded-xl p-4">
              {error}
            </div>
          ) : entries.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400 bg-slate-950/60 border border-slate-800 rounded-xl p-5">
              No runs recorded yet. Complete your first run to claim the top spot!
            </div>
          ) : (
            <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-950/60">
              {entries.map((row, idx) => {
                const isSelf = row.uid === currentUid;
                return (
                  <div
                    key={`${row.uid}_${idx}`}
                    className={`flex items-center justify-between gap-3 px-4 py-3 ${
                      isSelf ? 'bg-sky-500/15' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono-num text-sm font-bold text-slate-400 w-6 text-right shrink-0">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {row.displayName} {isSelf ? '(You)' : ''}
                        </div>
                        <div className="text-xs text-slate-400 truncate">
                          {row.bestDistance.toLocaleString()}m · {sledName(row.equippedSled)}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono-num text-sm font-bold text-amber-300 shrink-0">
                      {row.highScore.toLocaleString()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

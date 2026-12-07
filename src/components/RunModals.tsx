import { Award, Box, Coins, Gem, Home, Play, RotateCcw, Settings, ShieldCheck, Trophy } from 'lucide-react';
import type { RunSummary } from '../types/game';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onReturnMenu: () => void;
}

export function PauseModal({ onResume, onRestart, onOpenSettings, onReturnMenu }: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-40 bg-slate-950/75 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-6 space-y-5">
        <div className="text-center">
          <h2 className="font-display text-2xl font-bold text-white">Run Paused</h2>
          <p className="text-xs text-slate-400 mt-1">Take a breather before hitting the slopes</p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Resume Run</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </button>
          <button
            type="button"
            onClick={onReturnMenu}
            className="w-full py-3 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Return to Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface RunSummaryModalProps {
  summary: RunSummary;
  onRetry: () => void;
  onReturnMenu: () => void;
}

export function RunSummaryModal({ summary, onRetry, onReturnMenu }: RunSummaryModalProps) {
  return (
    <div className="fixed inset-0 z-40 bg-slate-950/80 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-6 space-y-5">
        <div className="text-center space-y-2">
          {summary.isNewHighScore && (
            <div className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-bold tracking-wide">
              <Trophy className="w-4 h-4" />
              <span>NEW HIGH SCORE</span>
            </div>
          )}
          <h2 className="font-display text-3xl font-extrabold text-white font-mono-num">
            {summary.score.toLocaleString()}
          </h2>
          <p className="text-xs text-slate-400">
            Reached {summary.worldReached} · {summary.distance.toLocaleString()}m in {summary.durationSec}s
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3 text-center">
            <Coins className="w-4 h-4 text-amber-400 mx-auto mb-1" />
            <div className="font-mono-num text-lg font-bold text-white">+{summary.coinsCollected}</div>
            <div className="text-xs text-slate-400">Coins</div>
          </div>
          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3 text-center">
            <Gem className="w-4 h-4 text-sky-400 mx-auto mb-1" />
            <div className="font-mono-num text-lg font-bold text-white">+{summary.diamondsCollected}</div>
            <div className="text-xs text-slate-400">Diamonds</div>
          </div>
          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3 text-center">
            <Box className="w-4 h-4 text-violet-400 mx-auto mb-1" />
            <div className="font-mono-num text-lg font-bold text-white">+{summary.boxesCollected}</div>
            <div className="text-xs text-slate-400">Boxes</div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400 bg-slate-950/50 border border-slate-800 rounded-xl px-3.5 py-2.5">
          <span className="flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-400" />
            <span>Best: {Math.max(summary.score, summary.previousHighScore).toLocaleString()}</span>
          </span>
          <span className="flex items-center gap-1 text-emerald-300">
            <ShieldCheck className="w-4 h-4" />
            <span>{summary.verified ? 'Verified Run' : 'Saved Locally'}</span>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onReturnMenu}
            className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Main Menu</span>
          </button>
          <button
            type="button"
            onClick={onRetry}
            className="py-3 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Play Again</span>
          </button>
        </div>
      </div>
    </div>
  );
}

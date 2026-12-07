import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Flag, Magnet, Pause, RotateCcw, Settings, Shield, Sparkles, Volume2, VolumeX, Zap } from 'lucide-react';
import type { HudSnapshot } from '../types/game';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onAction: (action: 'left' | 'right' | 'jump' | 'slide') => void;
}

export function GameHud({
  hud,
  muted,
  onToggleMute,
  onPause,
  onRestart,
  onOpenSettings,
  onAction,
}: GameHudProps) {
  const { powerUps } = hud;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Collision vignette flash */}
      {hud.collisionFlash && (
        <div className="fixed inset-0 border-8 border-rose-500/80 bg-rose-500/20 pointer-events-none transition-opacity" />
      )}

      {/* Top HUD Bar */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Score, Distance, World & Run Pickups */}
        <div className="bg-slate-950/80 border border-white/15 rounded-2xl px-4 py-2.5 text-white shadow-lg min-w-[168px]">
          <div className="flex items-baseline gap-2">
            <span className="font-mono-num text-2xl sm:text-3xl font-bold tracking-tight">
              {hud.score.toLocaleString()}
            </span>
            <span className="text-xs font-medium text-sky-300 font-mono-num">{hud.distance}m</span>
          </div>
          <div className="text-xs text-slate-300 mt-0.5 flex items-center gap-1.5">
            <span>Stage {hud.stageNumber}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[140px]">{hud.worldName}</span>
          </div>
          <div className="flex items-center gap-3 mt-1.5 text-xs font-mono-num">
            <span className="text-amber-300 font-semibold">Coins {hud.coins}</span>
            <span className="text-sky-300 font-semibold">Gems {hud.diamonds}</span>
            {hud.boxes > 0 && <span className="text-violet-300 font-semibold">Boxes {hud.boxes}</span>}
          </div>
        </div>

        {/* Top-Center: Active Power-Ups */}
        <div className="hidden sm:flex flex-col items-center gap-1.5">
          {powerUps.magnetRemaining > 0 && (
            <div className="bg-slate-950/85 border border-rose-400/40 rounded-xl px-3 py-1.5 flex items-center gap-2 text-xs text-white">
              <Magnet className="w-3.5 h-3.5 text-rose-400" />
              <span>Magnet</span>
              <span className="font-mono-num text-rose-300">{powerUps.magnetRemaining.toFixed(1)}s</span>
            </div>
          )}
          {powerUps.shieldActive && (
            <div className="bg-slate-950/85 border border-sky-400/40 rounded-xl px-3 py-1.5 flex items-center gap-2 text-xs text-white">
              <Shield className="w-3.5 h-3.5 text-sky-400" />
              <span>Shield</span>
              <span className="font-mono-num text-sky-300">{powerUps.shieldRemaining.toFixed(1)}s</span>
            </div>
          )}
          {powerUps.multiplierRemaining > 0 && (
            <div className="bg-slate-950/85 border border-amber-400/40 rounded-xl px-3 py-1.5 flex items-center gap-2 text-xs text-white">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>2x Score</span>
              <span className="font-mono-num text-amber-300">{powerUps.multiplierRemaining.toFixed(1)}s</span>
            </div>
          )}
        </div>

        {/* Top-Right: Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="w-11 h-11 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-white/15 text-white flex items-center justify-center transition-colors"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            className="w-11 h-11 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-white/15 text-white flex items-center justify-center transition-colors"
          >
            <Settings className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onRestart}
            aria-label="Restart run"
            className="w-11 h-11 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-white/15 text-white flex items-center justify-center transition-colors"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="w-11 h-11 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold flex items-center justify-center transition-colors"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Center Air-Time / Stage Clear Banner & Mobile Power-Ups */}
      <div className="flex flex-col items-center gap-2">
        {hud.airTimeBanner && (
          <div className="bg-slate-950/85 border border-amber-300/50 rounded-xl px-4 py-2 text-amber-300 font-display font-bold text-lg sm:text-xl flex items-center gap-2 shadow-xl">
            <Sparkles className="w-5 h-5" />
            <span>{hud.airTimeBanner}</span>
          </div>
        )}
        <div className="flex sm:hidden flex-wrap justify-center gap-1.5">
          {powerUps.magnetRemaining > 0 && (
            <span className="bg-slate-950/85 border border-rose-400/40 rounded-lg px-2.5 py-1 text-xs text-rose-300 font-mono-num">
              Magnet {powerUps.magnetRemaining.toFixed(0)}s
            </span>
          )}
          {powerUps.shieldActive && (
            <span className="bg-slate-950/85 border border-sky-400/40 rounded-lg px-2.5 py-1 text-xs text-sky-300 font-mono-num">
              Shield {powerUps.shieldRemaining.toFixed(0)}s
            </span>
          )}
          {powerUps.multiplierRemaining > 0 && (
            <span className="bg-slate-950/85 border border-amber-400/40 rounded-lg px-2.5 py-1 text-xs text-amber-300 font-mono-num">
              2x {powerUps.multiplierRemaining.toFixed(0)}s
            </span>
          )}
        </div>
      </div>

      {/* Right Edge Stage Progress Bar (inspired by reference) */}
      <div className="fixed right-3 sm:right-5 top-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 pointer-events-none">
        <div className="w-7 h-7 rounded-lg bg-slate-950/85 border border-white/20 flex items-center justify-center text-white">
          <Flag className="w-3.5 h-3.5" />
        </div>
        <div className="relative w-3.5 h-44 sm:h-52 rounded-full bg-slate-950/75 border border-white/25 overflow-hidden">
          <div
            className="absolute bottom-0 left-0 right-0 bg-sky-400 transition-all duration-150"
            style={{ height: `${hud.stageProgressPct}%` }}
          />
        </div>
        <span className="bg-sky-500 text-slate-950 font-mono-num font-bold text-xs px-2 py-0.5 rounded-md shadow">
          {hud.stageProgressPct}%
        </span>
      </div>

      {/* Bottom: Subtle Touch Tap Controls & Speed Readout */}
      <div className="flex items-end justify-between gap-3">
        <div className="flex items-center gap-2 pointer-events-auto md:hidden">
          <button
            type="button"
            onClick={() => onAction('left')}
            aria-label="Move left"
            className="w-12 h-12 rounded-xl bg-slate-950/70 active:bg-sky-500/80 border border-white/20 text-white flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onAction('right')}
            aria-label="Move right"
            className="w-12 h-12 rounded-xl bg-slate-950/70 active:bg-sky-500/80 border border-white/20 text-white flex items-center justify-center"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>

        <div className="hidden md:block text-xs text-slate-200 bg-slate-950/75 border border-white/15 rounded-xl px-3 py-1.5">
          Move: A/D or Left/Right · Jump: W/Up/Space · Slide: S/Down · Pause: Esc
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="md:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAction('slide')}
              aria-label="Slide"
              className="w-12 h-12 rounded-xl bg-slate-950/70 active:bg-amber-500/80 border border-white/20 text-white flex items-center justify-center"
            >
              <ArrowDown className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => onAction('jump')}
              aria-label="Jump"
              className="w-12 h-12 rounded-xl bg-sky-500/85 active:bg-sky-400 border border-white/20 text-slate-950 flex items-center justify-center"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
          </div>
          <div className="bg-slate-950/80 border border-white/15 rounded-xl px-3 py-1.5 text-xs font-mono-num text-sky-200 hidden sm:block">
            {hud.speedKmh} km/h
          </div>
        </div>
      </div>
    </div>
  );
}

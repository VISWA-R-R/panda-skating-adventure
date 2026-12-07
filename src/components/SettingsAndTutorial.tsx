import { Keyboard, Smartphone, Volume2, VolumeX, X } from 'lucide-react';
import type { GameSettings } from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (next: GameSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onUpdate, onClose }: SettingsModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <h2 className="font-display text-xl font-bold text-white">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {settings.muted ? <VolumeX className="w-5 h-5 text-slate-400" /> : <Volume2 className="w-5 h-5 text-sky-400" />}
              <div>
                <div className="text-sm font-semibold text-white">Sound Effects</div>
                <div className="text-xs text-slate-400">Mute or unmute procedural audio</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdate({ ...settings, muted: !settings.muted })}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                !settings.muted ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {settings.muted ? 'Muted' : 'On'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-white">Reduced Motion</div>
              <div className="text-xs text-slate-400">Disables snow particles, camera shake, and FOV kick</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdate({ ...settings, reducedMotion: !settings.reducedMotion })}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                settings.reducedMotion ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {settings.reducedMotion ? 'On' : 'Off'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface TutorialModalProps {
  onDismiss: () => void;
}

export function TutorialModal({ onDismiss }: TutorialModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">How to Glide</h2>
          <p className="text-sm text-slate-300 mt-1">
            Guide your panda across icy city canals, water chutes, snowy villages, and canyon tracks.
          </p>
        </div>

        <div className="space-y-3 text-sm">
          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3.5 flex items-start gap-3">
            <Keyboard className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-white">Desktop Keyboard</div>
              <div className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                Left/Right or A/D to switch lanes · Up/W/Space to jump · Down/S to slide under arches
              </div>
            </div>
          </div>

          <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3.5 flex items-start gap-3">
            <Smartphone className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-white">Phone & Touch</div>
              <div className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                Swipe Left/Right to steer · Swipe Up to jump · Swipe Down to slide · Or use the on-screen corner arrows
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="w-full py-3 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors"
        >
          Got It, Let&apos;s Ride
        </button>
      </div>
    </div>
  );
}

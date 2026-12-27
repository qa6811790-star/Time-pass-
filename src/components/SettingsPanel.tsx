import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { GameSettings, GraphicsQuality, LanguageCode } from '../types/game';
import { Translations } from '../data/i18n';

interface SettingsPanelProps {
  t: Translations;
  settings: GameSettings;
  onUpdate: (next: Partial<GameSettings>) => void;
  onClose: () => void;
}

export function SettingsPanel({ t, settings, onUpdate, onClose }: SettingsPanelProps) {
  const qualities: { id: GraphicsQuality; label: string }[] = [
    { id: 'low', label: t.low },
    { id: 'medium', label: t.medium },
    { id: 'high', label: t.high },
  ];

  const langs: { id: LanguageCode; label: string }[] = [
    { id: 'en', label: 'English' },
    { id: 'fr', label: 'Français' },
    { id: 'es', label: 'Español' },
  ];

  return (
    <div className="fixed inset-0 z-40 bg-[#0d0b10]/82 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-lg bg-[#17141c] border border-white/12 rounded-sm p-6 sm:p-8"
      >
        <div className="flex items-center justify-between pb-5 border-b border-white/10 mb-6">
          <h2 className="font-display text-3xl text-[#F6F2EE]">{t.settings}</h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="w-10 h-10 flex items-center justify-center text-[#B8B0A8] hover:text-[#F6F2EE] border border-white/10 rounded-sm hover:border-[#E2A89C]/50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-6">
          {/* Graphics Quality */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <label className="text-sm text-[#E8E2DC]">{t.graphicsQuality}</label>
              <span className="text-xs text-[#E2A89C] capitalize">{settings.graphicsQuality}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {qualities.map((q) => (
                <button
                  key={q.id}
                  onClick={() => onUpdate({ graphicsQuality: q.id })}
                  className={`min-h-[40px] text-xs font-medium rounded-sm border transition-colors whitespace-nowrap ${
                    settings.graphicsQuality === q.id
                      ? 'bg-[#E2A89C] text-[#151218] border-[#E2A89C]'
                      : 'bg-[#1f1b25] text-[#C9C0B7] border-white/10 hover:border-white/25'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sound Volume */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <label className="text-sm text-[#E8E2DC]">{t.soundVolume}</label>
              <span className="text-xs text-[#B8B0A8] tabular-nums">
                {Math.round(settings.soundVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.soundVolume}
              onChange={(e) => onUpdate({ soundVolume: parseFloat(e.target.value) })}
              className="dg-slider"
            />
          </div>

          {/* Music Volume */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <label className="text-sm text-[#E8E2DC]">{t.musicVolume}</label>
              <span className="text-xs text-[#B8B0A8] tabular-nums">
                {Math.round(settings.musicVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => onUpdate({ musicVolume: parseFloat(e.target.value) })}
              className="dg-slider"
            />
          </div>

          {/* Camera Sensitivity */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <label className="text-sm text-[#E8E2DC]">{t.cameraSensitivity}</label>
              <span className="text-xs text-[#B8B0A8] tabular-nums">
                {settings.cameraSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.0}
              step={0.1}
              value={settings.cameraSensitivity}
              onChange={(e) => onUpdate({ cameraSensitivity: parseFloat(e.target.value) })}
              className="dg-slider"
            />
          </div>

          {/* Language Selection */}
          <div>
            <label className="block text-sm text-[#E8E2DC] mb-2.5">{t.language}</label>
            <div className="grid grid-cols-3 gap-2">
              {langs.map((l) => (
                <button
                  key={l.id}
                  onClick={() => onUpdate({ language: l.id })}
                  className={`min-h-[40px] text-xs font-medium rounded-sm border transition-colors whitespace-nowrap ${
                    settings.language === l.id
                      ? 'bg-[#E2A89C] text-[#151218] border-[#E2A89C]'
                      : 'bg-[#1f1b25] text-[#C9C0B7] border-white/10 hover:border-white/25'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Touch Controls toggle */}
          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <span className="text-sm text-[#E8E2DC]">{t.touchControls}</span>
            <button
              onClick={() => onUpdate({ showTouchControls: !settings.showTouchControls })}
              className={`min-w-[68px] min-h-[36px] px-3 text-xs font-medium rounded-sm border transition-colors ${
                settings.showTouchControls
                  ? 'bg-[#E2A89C] text-[#151218] border-[#E2A89C]'
                  : 'bg-[#1f1b25] text-[#B8B0A8] border-white/12'
              }`}
            >
              {settings.showTouchControls ? 'On' : 'Off'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

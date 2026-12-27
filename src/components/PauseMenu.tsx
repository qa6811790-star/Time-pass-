import { motion } from 'framer-motion';
import { LOCATIONS } from '../data/locations';
import { LocationId } from '../types/game';
import { Translations } from '../data/i18n';

interface PauseMenuProps {
  t: Translations;
  currentLocationId: LocationId;
  hasSave: boolean;
  onResume: () => void;
  onSave: () => void;
  onLoad: () => void;
  onTravel: (id: LocationId) => void;
  onOpenCharacters: () => void;
  onOpenGallery: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}

export function PauseMenu({
  t,
  currentLocationId,
  hasSave,
  onResume,
  onSave,
  onLoad,
  onTravel,
  onOpenCharacters,
  onOpenGallery,
  onOpenSettings,
  onMainMenu,
}: PauseMenuProps) {
  return (
    <div className="fixed inset-0 z-30 bg-[#0d0b10]/84 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-2xl bg-[#17141c] border border-white/12 rounded-sm p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-6"
      >
        {/* Left: Core Actions */}
        <div>
          <h2 className="font-display text-4xl text-[#F6F2EE] mb-5">{t.pause}</h2>
          <div className="flex flex-col gap-2">
            <button
              onClick={onResume}
              className="min-h-[44px] px-4 bg-[#E2A89C] text-[#151218] font-medium text-sm rounded-sm hover:bg-[#ecc0b6] text-left transition-colors"
            >
              {t.resume}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={onSave}
                className="min-h-[40px] px-3 bg-[#211d27] border border-white/12 text-xs text-[#F6F2EE] hover:border-[#E2A89C]/60 rounded-sm transition-colors"
              >
                {t.saveProgress}
              </button>
              <button
                onClick={onLoad}
                disabled={!hasSave}
                className={`min-h-[40px] px-3 border text-xs rounded-sm transition-colors ${
                  hasSave
                    ? 'bg-[#211d27] border-white/12 text-[#F6F2EE] hover:border-[#E2A89C]/60'
                    : 'bg-[#1b1820] border-white/6 text-[#6f6863] cursor-not-allowed'
                }`}
              >
                {t.loadProgress}
              </button>
            </div>
            <div className="h-[1px] bg-white/10 my-1.5" />
            <button
              onClick={onOpenCharacters}
              className="min-h-[40px] px-2 text-left text-sm text-[#D8D0C8] hover:text-[#E2A89C] transition-colors"
            >
              {t.characterSelect}
            </button>
            <button
              onClick={onOpenGallery}
              className="min-h-[40px] px-2 text-left text-sm text-[#D8D0C8] hover:text-[#E2A89C] transition-colors"
            >
              {t.gallery}
            </button>
            <button
              onClick={onOpenSettings}
              className="min-h-[40px] px-2 text-left text-sm text-[#D8D0C8] hover:text-[#E2A89C] transition-colors"
            >
              {t.settings}
            </button>
            <button
              onClick={onMainMenu}
              className="min-h-[40px] px-2 text-left text-sm text-[#B8B0A8] hover:text-[#F6F2EE] transition-colors"
            >
              {t.mainMenu}
            </button>
          </div>
        </div>

        {/* Right: Quick Travel */}
        <div className="md:border-l md:border-white/10 md:pl-6">
          <p className="text-xs tracking-[0.2em] uppercase text-[#E2A89C] mb-3.5">
            {t.quickTravel}
          </p>
          <div className="grid grid-cols-1 gap-2">
            {LOCATIONS.map((loc) => {
              const active = loc.id === currentLocationId;
              return (
                <button
                  key={loc.id}
                  onClick={() => onTravel(loc.id)}
                  className={`min-h-[42px] px-3.5 py-2 border rounded-sm text-left flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? 'border-[#E2A89C] bg-[#2a222c] text-[#F6F2EE]'
                      : 'border-white/10 bg-[#1f1b25] text-[#C9C0B7] hover:border-white/25'
                  }`}
                >
                  <span className="text-sm truncate">{loc.name}</span>
                  <span className="text-[11px] text-[#A39A92] shrink-0">{loc.category}</span>
                </button>
              );
            })}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

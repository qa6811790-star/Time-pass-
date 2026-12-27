import { motion } from 'framer-motion';
import { Translations } from '../data/i18n';
import { SaveData } from '../types/game';
import { getLocation } from '../data/locations';
import { getCharacter } from '../data/characters';

interface MainMenuProps {
  t: Translations;
  savedGame: SaveData | null;
  onNewGame: () => void;
  onContinue: () => void;
  onCharacters: () => void;
  onGallery: () => void;
  onSettings: () => void;
  onExit: () => void;
}

export function MainMenu({
  t,
  savedGame,
  onNewGame,
  onContinue,
  onCharacters,
  onGallery,
  onSettings,
  onExit,
}: MainMenuProps) {
  const savedChar = savedGame ? getCharacter(savedGame.selectedCharacterId) : null;
  const savedLoc = savedGame ? getLocation(savedGame.locationId) : null;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
      {/* Editorial left gradient scrim so menu typography achieves strong contrast while right 3D scene stays open */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(14,12,18,0.88) 0%, rgba(14,12,18,0.62) 38%, rgba(14,12,18,0.12) 72%, rgba(14,12,18,0.28) 100%)',
        }}
      />

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex flex-col justify-center px-7 sm:px-14 lg:px-20 max-w-xl pointer-events-auto">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          <p className="text-xs tracking-[0.28em] text-[#E2A89C] uppercase mb-3">
            Evening Edition · Chapter 1
          </p>
          <h1 className="font-display text-5xl sm:text-7xl font-medium tracking-[0.08em] leading-[0.95] text-[#F6F2EE] mb-4">
            DREAM GIRLS <span className="text-[#E2A89C] font-normal italic">3D</span>
          </h1>
          <p className="text-sm sm:text-base text-[#C9C0B7] leading-relaxed max-w-sm mb-10">
            Step into a candlelit modern villa, choose your story, and linger through unhurried romantic moments beneath the twilight sky.
          </p>
        </motion.div>

        <motion.nav
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col items-start gap-2.5 w-full max-w-[260px]"
          aria-label="Main Menu"
        >
          <button
            onClick={onNewGame}
            className="w-full min-h-[46px] px-6 py-3 bg-[#E2A89C] text-[#151218] font-medium text-sm tracking-wide rounded-sm hover:bg-[#ecc0b6] active:scale-[0.99] transition-all text-left flex items-center justify-between whitespace-nowrap"
          >
            <span>{t.newGame}</span>
            <span className="text-[#151218]/65 text-xs">→</span>
          </button>

          <button
            onClick={onContinue}
            disabled={!savedGame}
            className={`w-full min-h-[44px] px-6 py-2.5 border text-sm tracking-wide rounded-sm transition-all text-left flex flex-col justify-center ${
              savedGame
                ? 'border-white/22 bg-[#16131b]/75 text-[#F6F2EE] hover:border-[#E2A89C]/70 hover:bg-[#1e1a24]/90'
                : 'border-white/8 bg-[#16131b]/40 text-[#7d7671] cursor-not-allowed'
            }`}
          >
            <span className="whitespace-nowrap">{t.continueGame}</span>
            {savedGame && savedChar && savedLoc && (
              <span className="text-[11px] text-[#B8B0A8] font-normal mt-0.5 truncate">
                {savedChar.name.split(' ')[0]} · {savedLoc.name}
              </span>
            )}
          </button>

          <div className="w-full h-[1px] bg-white/10 my-1.5" />

          {[
            { label: t.characterSelect, onClick: onCharacters },
            { label: t.gallery, onClick: onGallery },
            { label: t.settings, onClick: onSettings },
            { label: t.exit, onClick: onExit },
          ].map((item) => (
            <button
              key={item.label}
              onClick={item.onClick}
              className="w-full min-h-[40px] px-2 py-2 text-left text-[15px] text-[#DCD4CC] hover:text-[#E2A89C] hover:translate-x-1 transition-all whitespace-nowrap"
            >
              {item.label}
            </button>
          ))}
        </motion.nav>
      </div>

      {/* Subtle bottom editorial line */}
      <div className="relative z-10 px-7 sm:px-14 lg:px-20 pb-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#A39A92]">
        <span>All characters are fictional adults aged 26–31</span>
        <span>Progress saves locally on this device</span>
      </div>
    </div>
  );
}

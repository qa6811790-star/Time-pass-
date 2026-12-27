import { motion } from 'framer-motion';
import { Translations } from '../data/i18n';

interface ExitModalProps {
  t: Translations;
  onStay: () => void;
  onConfirmExit: () => void;
}

export function ExitModal({ t, onStay, onConfirmExit }: ExitModalProps) {
  return (
    <div className="fixed inset-0 z-40 bg-[#0d0b10]/85 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="w-full max-w-sm bg-[#17141c] border border-white/12 rounded-sm p-6 text-center"
      >
        <h3 className="font-display text-3xl text-[#F6F2EE] mb-2">{t.confirmExitTitle}</h3>
        <p className="text-sm text-[#B8B0A8] leading-relaxed mb-6">{t.confirmExitText}</p>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={onStay}
            className="min-h-[42px] px-4 bg-[#E2A89C] text-[#151218] font-medium text-sm rounded-sm hover:bg-[#ecc0b6] transition-colors"
          >
            {t.stay}
          </button>
          <button
            onClick={onConfirmExit}
            className="min-h-[42px] px-4 bg-[#221d27] border border-white/15 text-sm text-[#F6F2EE] hover:border-white/30 rounded-sm transition-colors"
          >
            {t.leaveGame}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

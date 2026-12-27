import { motion } from 'framer-motion';

interface LoadingScreenProps {
  progress: number;
}

export function LoadingScreen({ progress }: LoadingScreenProps) {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 bg-[#111014] flex flex-col items-center justify-center px-6"
    >
      <div className="max-w-md w-full text-center">
        <p className="font-display text-5xl sm:text-6xl font-medium tracking-[0.14em] text-[#F6F2EE] mb-3">
          DREAM GIRLS
        </p>
        <p className="text-xs tracking-[0.42em] text-[#E2A89C] uppercase mb-10">
          3D Romance Story
        </p>

        <div className="w-full h-[2px] bg-white/10 overflow-hidden rounded-full mb-4">
          <motion.div
            className="h-full bg-gradient-to-r from-[#D4AF72] via-[#E2A89C] to-[#F6F2EE]"
            initial={{ width: '8%' }}
            animate={{ width: `${Math.max(12, Math.min(100, progress))}%` }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
          />
        </div>

        <p className="text-xs text-[#B8B0A8] tracking-wide tabular-nums">
          Preparing the villa · {Math.round(progress)}%
        </p>
      </div>
    </motion.div>
  );
}

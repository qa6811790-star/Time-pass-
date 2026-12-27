import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';
import { Expression } from './types/game';
import { CharacterReaction, InteractionHit, pickReaction } from './data/reactions';
import { audioEngine } from './utils/audio';
import { InteractiveScene } from './three/InteractiveScene';

export default function App() {
  const [sceneReady, setSceneReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  const [activeReaction, setActiveReaction] = useState<CharacterReaction | null>(null);
  const [expression, setExpression] = useState<Expression>('warm');
  const [isTalking, setIsTalking] = useState(false);
  const [subtitle, setSubtitle] = useState<string | null>(null);
  const [ripplePoint, setRipplePoint] = useState<[number, number, number] | null>(null);
  const [rippleNonce, setRippleNonce] = useState(0);

  const reactionClearRef = useRef<number | null>(null);
  const welcomeTimerRef = useRef<number | null>(null);

  // Brief safety fade-in so canvas is always revealed quickly even on slower hardware
  useEffect(() => {
    const safety = window.setTimeout(() => setSceneReady(true), 2200);
    return () => window.clearTimeout(safety);
  }, []);

  useEffect(() => {
    return () => {
      if (welcomeTimerRef.current !== null) {
        window.clearTimeout(welcomeTimerRef.current);
      }
      if (reactionClearRef.current !== null) {
        window.clearTimeout(reactionClearRef.current);
      }
      audioEngine.stopSpeech();
    };
  }, []);

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  const playReaction = useCallback((reaction: CharacterReaction) => {
    if (reactionClearRef.current !== null) {
      window.clearTimeout(reactionClearRef.current);
      reactionClearRef.current = null;
    }

    setActiveReaction(reaction);
    setExpression(reaction.expression);
    setSubtitle(reaction.text);
    setIsTalking(true);

    audioEngine.speakLine(reaction.text, reaction.durationMs, () => {
      setIsTalking(false);
    });

    reactionClearRef.current = window.setTimeout(() => {
      setActiveReaction(null);
      setExpression('warm');
      setSubtitle(null);
      setIsTalking(false);
      reactionClearRef.current = null;
    }, Math.max(reaction.durationMs, 3400));
  }, []);

  const handlePlay = () => {
    audioEngine.ensureInit();
    audioEngine.playChime();
    setStarted(true);

    // Warm welcome shortly after the camera glides forward
    if (welcomeTimerRef.current !== null) {
      window.clearTimeout(welcomeTimerRef.current);
    }
    welcomeTimerRef.current = window.setTimeout(() => {
      welcomeTimerRef.current = null;
      playReaction({
        id: `welcome-${Date.now()}`,
        zone: 'hand',
        text: 'Welcome in. I am Elena—so glad you stopped by tonight.',
        expression: 'joyful',
        clip: 'talk',
        durationMs: 3900,
        handWave: true,
      });
    }, 450);
  };

  const handleZoneInteract = useCallback(
    (hit: InteractionHit) => {
      audioEngine.ensureInit();
      audioEngine.playClick();
      setHasInteracted(true);
      setRipplePoint(hit.point);
      setRippleNonce((n) => n + 1);
      playReaction(pickReaction(hit));
    },
    [playReaction],
  );

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    audioEngine.setMuted(next);
    if (!next) {
      audioEngine.ensureInit();
      audioEngine.playClick();
    }
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#111014]">
      {/* Persistent Full-Bleed Realistic 3D Character Scene */}
      <InteractiveScene
        started={started}
        isTalking={isTalking}
        expression={expression}
        activeReaction={activeReaction}
        ripplePoint={ripplePoint}
        rippleNonce={rippleNonce}
        onZoneInteract={handleZoneInteract}
        onReady={handleSceneReady}
      />

      {/* Minimal Dark Veil While Model Streams In */}
      <AnimatePresence>
        {!sceneReady && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-40 bg-[#111014] flex flex-col items-center justify-center pointer-events-none"
          >
            <p className="font-display text-3xl sm:text-4xl tracking-[0.22em] text-[#F6F2EE]/90">
              DREAM GIRLS 3D
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Start Screen: ONLY Title + One Beautiful PLAY Button */}
      <AnimatePresence>
        {!started && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-20 flex flex-col items-center justify-end pb-14 sm:pb-16 px-6 pointer-events-none"
            style={{
              background:
                'linear-gradient(to top, rgba(14, 11, 17, 0.82) 0%, rgba(14, 11, 17, 0.28) 38%, rgba(14, 11, 17, 0) 68%)',
            }}
          >
            <h1 className="font-display text-5xl sm:text-6xl md:text-7xl font-medium tracking-[0.14em] text-[#F6F2EE] text-center drop-shadow-[0_6px_28px_rgba(0,0,0,0.55)] mb-7">
              DREAM GIRLS 3D
            </h1>
            <motion.button
              type="button"
              onClick={handlePlay}
              whileHover={{ scale: 1.035 }}
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto min-w-[196px] min-h-[54px] px-12 py-3.5 bg-[#E2A89C] text-[#151218] font-medium text-sm tracking-[0.26em] uppercase rounded-sm shadow-[0_14px_40px_rgba(226,168,156,0.28)] hover:bg-[#ecc0b6] transition-colors"
            >
              PLAY
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Interaction Scene Minimal Overlay */}
      <AnimatePresence>
        {started && (
          <>
            {/* Minimal Top-Right Mute Toggle */}
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, delay: 0.2 }}
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute audio and voice' : 'Mute audio and voice'}
              className="fixed top-5 right-5 z-20 w-11 h-11 rounded-full bg-[#15121a]/75 border border-white/15 text-[#F6F2EE] hover:border-[#E2A89C]/65 flex items-center justify-center transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </motion.button>

            {/* Subtle One-Time Interaction Hint */}
            <AnimatePresence>
              {!hasInteracted && !subtitle && (
                <motion.p
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.4 }}
                  className="fixed bottom-8 inset-x-0 z-20 text-center text-xs sm:text-sm tracking-[0.06em] text-[#E9E0D7]/80 pointer-events-none px-6"
                >
                  Tap her face, head, hands, or shoulders
                </motion.p>
              )}
            </AnimatePresence>

            {/* Fleeting Minimal Spoken Dialogue Subtitle */}
            <AnimatePresence mode="wait">
              {subtitle && (
                <motion.div
                  key={activeReaction?.id ?? subtitle}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="fixed bottom-8 sm:bottom-10 inset-x-0 z-20 flex justify-center px-5 pointer-events-none"
                >
                  <div className="max-w-lg text-center px-6 py-3.5 bg-[#120f16]/82 border border-white/12 rounded-sm">
                    <p className="font-display text-xl sm:text-2xl text-[#F6F2EE] leading-snug">
                      “{subtitle}”
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </AnimatePresence>
    </main>
  );
}

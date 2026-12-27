import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Pause, Settings as SettingsIcon, MapPin, MessageCircle } from 'lucide-react';
import {
  CharacterId,
  DialogueChoice,
  DialogueNode,
  InteractableDef,
  LocationDef,
  MissionDef,
} from '../types/game';
import { getCharacter } from '../data/characters';
import { getAffectionTier } from '../data/story';
import { Translations } from '../data/i18n';

interface GameHUDProps {
  t: Translations;
  location: LocationDef;
  mission: MissionDef;
  playerId: CharacterId;
  partnerId: CharacterId;
  affection: number;
  nearestInteractable: InteractableDef | null;
  activeDialogue: DialogueNode | null;
  showTouchControls: boolean;
  noticeText: string | null;
  onInteract: () => void;
  onAdvanceDialogue: () => void;
  onSelectChoice: (choice: DialogueChoice) => void;
  onPause: () => void;
  onOpenSettings: () => void;
  onJoystickMove: (vec: { x: number; y: number }) => void;
}

function VirtualJoystick({ onMove }: { onMove: (vec: { x: number; y: number }) => void }) {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeId = useRef<number | null>(null);

  const updateFromClient = (clientX: number, clientY: number) => {
    if (!baseRef.current) return;
    const rect = baseRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove({ x: dx / maxR, y: dy / maxR });
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={(e) => {
        activeId.current = e.pointerId;
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activeId.current !== e.pointerId) return;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={() => {
        activeId.current = null;
        setKnob({ x: 0, y: 0 });
        onMove({ x: 0, y: 0 });
      }}
      onPointerCancel={() => {
        activeId.current = null;
        setKnob({ x: 0, y: 0 });
        onMove({ x: 0, y: 0 });
      }}
      className="w-24 h-24 rounded-full border border-white/20 bg-[#15121a]/70 flex items-center justify-center touch-none select-none"
      aria-label="Movement joystick"
    >
      <div
        className="w-10 h-10 rounded-full bg-[#E2A89C]/85 border border-[#F6F2EE]/40 transition-transform duration-75"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}

export function GameHUD({
  t,
  location,
  mission,
  partnerId,
  affection,
  nearestInteractable,
  activeDialogue,
  showTouchControls,
  noticeText,
  onInteract,
  onAdvanceDialogue,
  onSelectChoice,
  onPause,
  onOpenSettings,
  onJoystickMove,
}: GameHUDProps) {
  const partner = getCharacter(partnerId);
  const [typedText, setTypedText] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  // Subtle typewriter reveal for dialogue prose
  useEffect(() => {
    if (!activeDialogue) {
      setTypedText('');
      setIsTyping(false);
      return;
    }
    const full = activeDialogue.text;
    let idx = 0;
    setTypedText('');
    setIsTyping(true);
    const id = window.setInterval(() => {
      idx += 2;
      if (idx >= full.length) {
        setTypedText(full);
        setIsTyping(false);
        window.clearInterval(id);
      } else {
        setTypedText(full.slice(0, idx));
      }
    }, 18);
    return () => window.clearInterval(id);
  }, [activeDialogue?.id, activeDialogue?.text]);

  const speakerProfile =
    activeDialogue && activeDialogue.speakerId !== 'narrator'
      ? getCharacter(activeDialogue.speakerId)
      : null;

  const handleBoxClick = () => {
    if (!activeDialogue) return;
    if (isTyping) {
      setTypedText(activeDialogue.text);
      setIsTyping(false);
      return;
    }
    if (!activeDialogue.choices || activeDialogue.choices.length === 0) {
      onAdvanceDialogue();
    }
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
      {/* Top Bar: Location + Mission (left), Companion info + Pause/Settings (right) */}
      <div className="flex items-start justify-between gap-3 p-4 sm:p-6">
        {/* Location & Mission Info */}
        <div className="pointer-events-auto max-w-[260px] sm:max-w-xs bg-[#15121a]/86 border border-white/12 rounded-sm px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-xs text-[#E2A89C]">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="font-medium truncate">{location.name}</span>
          </div>
          <p className="text-[11px] text-[#B8B0A8] mt-1 leading-snug line-clamp-2">
            <span className="text-[#F6F2EE] font-medium">{mission.title}</span> — {mission.description}
          </p>
        </div>

        {/* Character Affection Info & Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-2.5 bg-[#15121a]/86 border border-white/12 rounded-sm px-3 py-1.5">
            <img
              src={partner.portraitUrl}
              alt={partner.name}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-[2px] object-cover object-top"
            />
            <div className="min-w-[100px]">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#F6F2EE] font-medium truncate">
                  {partner.name.split(' ')[0]}
                </span>
                <span className="inline-flex items-center gap-1 text-[#E2A89C] tabular-nums">
                  <Heart className="w-3 h-3 fill-current" />
                  {affection}
                </span>
              </div>
              <div className="w-full h-[3px] bg-white/12 rounded-full overflow-hidden mt-1">
                <div
                  className="h-full bg-[#E2A89C] transition-all duration-500"
                  style={{ width: `${Math.min(100, affection)}%` }}
                />
              </div>
              <p className="text-[10px] text-[#A39A92] mt-0.5 truncate">
                {getAffectionTier(affection)}
              </p>
            </div>
          </div>

          <button
            onClick={onOpenSettings}
            aria-label={t.settings}
            className="w-10 h-10 bg-[#15121a]/88 border border-white/12 rounded-sm flex items-center justify-center text-[#E8E2DC] hover:border-[#E2A89C]/60 hover:text-[#E2A89C] transition-colors"
          >
            <SettingsIcon className="w-4 h-4" />
          </button>

          <button
            onClick={onPause}
            aria-label={t.pause}
            className="min-h-[40px] px-3.5 bg-[#15121a]/88 border border-white/12 rounded-sm flex items-center gap-2 text-xs font-medium text-[#F6F2EE] hover:border-[#E2A89C]/60 transition-colors whitespace-nowrap"
          >
            <Pause className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.pause}</span>
          </button>
        </div>
      </div>

      {/* Transient toast notice (Save / Unlock / Affection) */}
      <AnimatePresence>
        {noticeText && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-30 bg-[#1a1620]/94 border border-[#E2A89C]/55 px-4 py-2 rounded-sm text-xs text-[#F6F2EE] whitespace-nowrap"
          >
            {noticeText}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Area: Touch Controls, Interact Prompt, OR Dialogue Box */}
      <div className="relative px-4 sm:px-8 pb-5 flex items-end justify-between gap-4">
        {/* Active Dialogue Box */}
        <AnimatePresence>
          {activeDialogue ? (
            <motion.div
              key={activeDialogue.id}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto w-full max-w-3xl mx-auto bg-[#141119]/94 border border-white/15 rounded-sm p-4 sm:p-6"
            >
              <div onClick={handleBoxClick} className="flex gap-4 cursor-pointer">
                {speakerProfile && (
                  <img
                    src={speakerProfile.portraitUrl}
                    alt={speakerProfile.name}
                    referrerPolicy="no-referrer"
                    className="hidden sm:block w-20 h-24 object-cover object-top rounded-[2px] border border-white/12 shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-3 mb-1.5">
                    <h3 className="font-display text-2xl sm:text-3xl text-[#E2A89C] leading-none">
                      {activeDialogue.speakerName}
                    </h3>
                    {speakerProfile && (
                      <span className="text-[11px] text-[#A39A92] whitespace-nowrap">
                        {getAffectionTier(affection)} · {affection}%
                      </span>
                    )}
                  </div>
                  <p className="text-sm sm:text-[15px] text-[#F6F2EE] leading-relaxed min-h-[48px]">
                    {typedText}
                  </p>
                  {!isTyping && (!activeDialogue.choices || activeDialogue.choices.length === 0) && (
                    <p className="text-[11px] text-[#A39A92] mt-2 text-right">
                      {t.continuePrompt}
                    </p>
                  )}
                </div>
              </div>

              {/* Branching Choices */}
              {!isTyping && activeDialogue.choices && activeDialogue.choices.length > 0 && (
                <div className="mt-4 pt-3.5 border-t border-white/10 grid grid-cols-1 gap-2">
                  {activeDialogue.choices.map((choice) => (
                    <button
                      key={choice.label}
                      onClick={() => onSelectChoice(choice)}
                      className="min-h-[42px] px-4 py-2.5 text-left text-sm bg-[#211c27] border border-white/12 hover:border-[#E2A89C] hover:bg-[#2a222c] text-[#F6F2EE] rounded-sm transition-colors flex items-center justify-between gap-3"
                    >
                      <span>{choice.label}</span>
                      {choice.affectionDelta ? (
                        <span className="text-xs text-[#E2A89C] shrink-0 inline-flex items-center gap-1 tabular-nums">
                          <Heart className="w-3 h-3 fill-current" />+{choice.affectionDelta}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          ) : (
            <div className="w-full flex items-end justify-between gap-4">
              {/* Left: Mobile Touch Joystick OR subtle Desktop hint */}
              <div className="pointer-events-auto">
                {showTouchControls ? (
                  <VirtualJoystick onMove={onJoystickMove} />
                ) : (
                  <div className="bg-[#15121a]/78 border border-white/10 rounded-sm px-3 py-2 text-[11px] text-[#B8B0A8]">
                    WASD / Arrows move · Drag look · E interact
                  </div>
                )}
              </div>

              {/* Right / Center: Contextual Interact Prompt */}
              <AnimatePresence>
                {nearestInteractable && (
                  <motion.button
                    key={nearestInteractable.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    onClick={onInteract}
                    className="pointer-events-auto min-h-[48px] px-5 py-2.5 bg-[#E2A89C] text-[#151218] hover:bg-[#ecc0b6] rounded-sm font-medium text-sm flex items-center gap-2.5 transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <div className="text-left">
                      <span className="block leading-tight">{nearestInteractable.label}</span>
                      <span className="block text-[10px] text-[#151218]/75 font-normal">
                        {t.interact} · E
                      </span>
                    </div>
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

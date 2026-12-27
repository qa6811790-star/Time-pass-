import { useRef } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ChevronLeft, ChevronRight, Check } from 'lucide-react';
import { CHARACTERS, getCharacter } from '../data/characters';
import { CharacterId } from '../types/game';
import { Translations } from '../data/i18n';

interface CharacterSelectProps {
  t: Translations;
  previewCharacterId: CharacterId;
  selectedCharacterId: CharacterId;
  selectedOutfits: Record<CharacterId, string>;
  previewYaw: number;
  onChangePreview: (id: CharacterId) => void;
  onRotateYaw: (delta: number) => void;
  onSelectOutfit: (charId: CharacterId, outfitId: string) => void;
  onConfirmSelect: (id: CharacterId) => void;
  onStartStory: (id: CharacterId) => void;
  onBack: () => void;
}

export function CharacterSelect({
  t,
  previewCharacterId,
  selectedCharacterId,
  selectedOutfits,
  onChangePreview,
  onRotateYaw,
  onSelectOutfit,
  onConfirmSelect,
  onStartStory,
  onBack,
}: CharacterSelectProps) {
  const char = getCharacter(previewCharacterId);
  const partner = getCharacter(char.defaultPartnerId);
  const isSelected = selectedCharacterId === char.id;
  const activeOutfitId = selectedOutfits[char.id] ?? char.outfits[0].id;
  const dragRef = useRef<{ active: boolean; x: number }>({ active: false, x: 0 });

  const handlePointerDown = (e: React.PointerEvent) => {
    dragRef.current = { active: true, x: e.clientX };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    dragRef.current.x = e.clientX;
    onRotateYaw(dx * 0.012);
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
      {/* Interactive transparent drag region across center for smooth 360 rotation */}
      <div
        className="absolute inset-0 pointer-events-auto cursor-grab active:cursor-grabbing"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        aria-label="Rotate 3D character preview"
      />

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between px-5 sm:px-10 pt-5 pointer-events-none">
        <button
          onClick={onBack}
          className="pointer-events-auto inline-flex items-center gap-2 min-h-[42px] px-4 py-2 bg-[#16131b]/88 border border-white/12 text-sm text-[#F6F2EE] hover:border-[#E2A89C]/60 transition-colors rounded-sm whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.back}</span>
        </button>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={() => onRotateYaw(-0.65)}
            aria-label="Rotate left"
            className="w-10 h-10 bg-[#16131b]/88 border border-white/12 text-[#F6F2EE] hover:border-[#E2A89C]/60 flex items-center justify-center rounded-sm transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="hidden sm:inline text-xs text-[#B8B0A8] px-2">
            {t.rotateHint}
          </span>
          <button
            onClick={() => onRotateYaw(0.65)}
            aria-label="Rotate right"
            className="w-10 h-10 bg-[#16131b]/88 border border-white/12 text-[#F6F2EE] hover:border-[#E2A89C]/60 flex items-center justify-center rounded-sm transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom editorial panel keeping center 3D model clearly visible */}
      <div className="relative z-10 px-4 sm:px-8 pb-5 pointer-events-none">
        <motion.div
          key={char.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-5xl mx-auto bg-[#15121a]/92 border border-white/12 rounded-sm p-4 sm:p-6 pointer-events-auto"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            {/* Character Switcher Strip */}
            <div className="lg:col-span-4 flex lg:grid lg:grid-cols-2 gap-2 overflow-x-auto dg-scroll pb-1 lg:pb-0">
              {CHARACTERS.map((item) => {
                const active = item.id === char.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onChangePreview(item.id)}
                    className={`flex items-center gap-3 p-2 border rounded-sm transition-all text-left shrink-0 min-w-[146px] lg:min-w-0 ${
                      active
                        ? 'border-[#E2A89C] bg-[#241e28]'
                        : 'border-white/10 bg-[#1a1620] hover:border-white/25'
                    }`}
                  >
                    <img
                      src={item.portraitUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-12 object-cover object-top rounded-[2px] shrink-0 bg-[#2a232e]"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#F6F2EE] truncate">
                        {item.name.split(' ')[0]}
                      </p>
                      <p className="text-[11px] text-[#B8B0A8] truncate">
                        Age {item.age}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Details & Outfit selector */}
            <div className="lg:col-span-5 space-y-2.5">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="font-display text-3xl text-[#F6F2EE] leading-none">
                  {char.name}
                </h2>
                <span className="text-xs text-[#E2A89C]">
                  Age {char.age} · {char.role}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#C9C0B7] leading-relaxed line-clamp-3">
                {char.personality}
              </p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#A39A92]">
                <span>{char.traits.join(' · ')}</span>
                <span aria-hidden="true">·</span>
                <span>{t.partnerLabel}: {partner.name.split(' ')[0]}</span>
              </div>

              {/* Outfit selector */}
              <div className="flex flex-wrap gap-2 pt-1">
                {char.outfits.map((outfit) => {
                  const worn = outfit.id === activeOutfitId;
                  return (
                    <button
                      key={outfit.id}
                      onClick={() => onSelectOutfit(char.id, outfit.id)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs border rounded-sm transition-colors whitespace-nowrap ${
                        worn
                          ? 'border-[#E2A89C] bg-[#2a222b] text-[#F6F2EE]'
                          : 'border-white/10 bg-transparent text-[#B8B0A8] hover:border-white/30'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25"
                        style={{ backgroundColor: outfit.primaryColor }}
                      />
                      <span>{outfit.name}</span>
                      {outfit.isSwimwear && (
                        <span className="text-[10px] text-[#E2A89C] tracking-wide uppercase">
                          · {outfit.styleTag}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="lg:col-span-3 flex flex-row lg:flex-col gap-2.5">
              <button
                onClick={() => onConfirmSelect(char.id)}
                className={`flex-1 min-h-[44px] px-4 py-2.5 text-sm font-medium rounded-sm border transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#2a222b] border-[#E2A89C] text-[#E2A89C]'
                    : 'bg-[#1f1a24] border-white/20 text-[#F6F2EE] hover:border-[#E2A89C]'
                }`}
              >
                {isSelected && <Check className="w-4 h-4" />}
                <span>{isSelected ? t.selected : t.selectCharacter}</span>
              </button>
              <button
                onClick={() => onStartStory(char.id)}
                className="flex-1 min-h-[44px] px-4 py-2.5 text-sm font-medium bg-[#E2A89C] text-[#151218] hover:bg-[#ecc0b6] rounded-sm transition-colors whitespace-nowrap"
              >
                {t.startStory}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

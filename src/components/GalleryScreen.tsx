import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Check, Lock, X } from 'lucide-react';
import { CHARACTERS } from '../data/characters';
import { GALLERY_SCENES } from '../data/story';
import { CharacterId, CharacterProfile, GallerySceneDef } from '../types/game';
import { Translations } from '../data/i18n';

interface GalleryScreenProps {
  t: Translations;
  unlockedSceneIds: string[];
  selectedOutfits: Record<CharacterId, string>;
  onSelectOutfit: (charId: CharacterId, outfitId: string) => void;
  onBack: () => void;
}

type GalleryTab = 'portraits' | 'outfits' | 'scenes';

export function GalleryScreen({
  t,
  unlockedSceneIds,
  selectedOutfits,
  onSelectOutfit,
  onBack,
}: GalleryScreenProps) {
  const [tab, setTab] = useState<GalleryTab>('portraits');
  const [lightboxPortrait, setLightboxPortrait] = useState<CharacterProfile | null>(null);
  const [lightboxScene, setLightboxScene] = useState<GallerySceneDef | null>(null);

  return (
    <div className="fixed inset-0 z-20 bg-[#121016]/94 flex flex-col">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 sm:px-10 py-5 border-b border-white/10">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 border border-white/12 bg-[#1a1720] text-sm text-[#F6F2EE] hover:border-[#E2A89C]/60 rounded-sm transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.back}</span>
          </button>
          <div>
            <h2 className="font-display text-3xl text-[#F6F2EE] leading-none">{t.gallery}</h2>
          </div>
        </div>

        {/* Segmented Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#1b1821] border border-white/10 rounded-sm">
          {(
            [
              { id: 'portraits', label: t.portraits },
              { id: 'outfits', label: t.outfits },
              { id: 'scenes', label: t.storyScenes },
            ] as { id: GalleryTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`min-h-[36px] px-4 text-xs font-medium rounded-[2px] transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-[#E2A89C] text-[#151218]'
                  : 'text-[#B8B0A8] hover:text-[#F6F2EE]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto dg-scroll px-5 sm:px-10 py-7">
        <div className="max-w-6xl mx-auto">
          {tab === 'portraits' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {CHARACTERS.map((char) => (
                <button
                  key={char.id}
                  onClick={() => setLightboxPortrait(char)}
                  className="group text-left bg-[#18151d] border border-white/10 hover:border-[#E2A89C]/60 rounded-sm overflow-hidden transition-colors"
                >
                  <div className="relative aspect-[3/4] overflow-hidden bg-[#221d28]">
                    <img
                      src={char.portraitUrl}
                      alt={char.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                    />
                    <div
                      className="absolute inset-x-0 bottom-0 h-28 pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(to top, rgba(16,13,20,0.92), rgba(16,13,20,0))',
                      }}
                    />
                    <div className="absolute bottom-3 left-3.5 right-3.5">
                      <p className="font-display text-2xl text-[#F6F2EE] leading-tight">
                        {char.name}
                      </p>
                      <p className="text-xs text-[#E2A89C] mt-0.5">
                        Age {char.age} · {char.role}
                      </p>
                    </div>
                  </div>
                  <div className="p-3.5">
                    <p className="text-xs text-[#B8B0A8] leading-relaxed line-clamp-2">
                      “{char.quote}”
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {tab === 'outfits' && (
            <div className="space-y-8">
              {CHARACTERS.map((char) => {
                const activeOutfit = selectedOutfits[char.id] ?? char.outfits[0].id;
                return (
                  <div key={char.id} className="border-b border-white/10 pb-7 last:border-b-0">
                    <div className="flex items-baseline gap-3 mb-4">
                      <h3 className="font-display text-2xl text-[#F6F2EE]">{char.name}</h3>
                      <span className="text-xs text-[#B8B0A8]">
                        Age {char.age} · {char.role}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {char.outfits.map((outfit) => {
                        const worn = activeOutfit === outfit.id;
                        return (
                          <div
                            key={outfit.id}
                            className={`p-4 border rounded-sm transition-colors flex flex-col justify-between gap-4 ${
                              worn
                                ? 'bg-[#221c24] border-[#E2A89C]'
                                : 'bg-[#18151d] border-white/10'
                            }`}
                          >
                            <div>
                              {/* Swatch palette preview */}
                              <div
                                className="h-24 rounded-[2px] mb-3.5 border border-white/10 flex items-end justify-between p-3"
                                style={{
                                  background: `linear-gradient(135deg, ${outfit.primaryColor} 0%, ${outfit.secondaryColor} 78%, ${outfit.accentColor} 100%)`,
                                }}
                              >
                                <span className="text-[11px] font-medium px-2 py-0.5 bg-[#121016]/82 text-[#F6F2EE] rounded-[2px]">
                                  {outfit.styleTag}
                                </span>
                                <span
                                  className="w-5 h-5 rounded-full border border-white/40"
                                  style={{ backgroundColor: outfit.accentColor }}
                                />
                              </div>
                              <p className="text-sm font-medium text-[#F6F2EE]">{outfit.name}</p>
                              <p className="text-xs text-[#B8B0A8] mt-1 leading-relaxed">
                                {outfit.description}
                              </p>
                            </div>
                            <button
                              onClick={() => onSelectOutfit(char.id, outfit.id)}
                              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-sm border inline-flex items-center justify-center gap-1.5 transition-colors ${
                                worn
                                  ? 'border-[#E2A89C] bg-[#2e242c] text-[#E2A89C]'
                                  : 'border-white/15 bg-[#201c26] text-[#F6F2EE] hover:border-[#E2A89C]/70'
                              }`}
                            >
                              {worn && <Check className="w-3.5 h-3.5" />}
                              <span>{worn ? t.wearing : t.wearOutfit}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              <p className="text-[11px] text-[#8F8780] pt-2">
                3D human characters & motion capture: Microsoft Rocketbox Avatar Library (MIT License).
              </p>
            </div>
          )}

          {tab === 'scenes' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {GALLERY_SCENES.map((scene) => {
                const isUnlocked = unlockedSceneIds.includes(scene.id);
                return (
                  <button
                    key={scene.id}
                    disabled={!isUnlocked}
                    onClick={() => isUnlocked && setLightboxScene(scene)}
                    className={`text-left border rounded-sm overflow-hidden transition-colors ${
                      isUnlocked
                        ? 'border-white/12 bg-[#18151d] hover:border-[#E2A89C]/70'
                        : 'border-white/8 bg-[#151319] opacity-75 cursor-default'
                    }`}
                  >
                    <div
                      className="relative aspect-[16/9] overflow-hidden flex items-center justify-center"
                      style={{ background: scene.themeGradient }}
                    >
                      {isUnlocked && scene.imageUrl && (
                        <img
                          src={scene.imageUrl}
                          alt={scene.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                      {isUnlocked && !scene.imageUrl && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-5 bg-black/20">
                          <div
                            className="w-12 h-[1px] mb-3"
                            style={{ backgroundColor: scene.accentColor }}
                          />
                          <p className="font-display text-2xl text-[#F6F2EE] tracking-wide">
                            {scene.title}
                          </p>
                          <p className="text-[11px] text-[#E8DFD6]/85 mt-1">{scene.chapter}</p>
                        </div>
                      )}
                      {!isUnlocked && (
                        <div className="absolute inset-0 bg-[#121016]/72 flex flex-col items-center justify-center p-4 text-center">
                          <Lock className="w-5 h-5 text-[#A39A92] mb-2" />
                          <p className="text-xs text-[#C9C0B7]">{t.locked}</p>
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <p className="text-[11px] text-[#E2A89C] mb-1">{scene.chapter}</p>
                      <p className="font-display text-xl text-[#F6F2EE] leading-snug">
                        {scene.title}
                      </p>
                      <p className="text-xs text-[#B8B0A8] mt-1.5 leading-relaxed">
                        {isUnlocked ? scene.description : scene.unlockHint}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Portrait Lightbox */}
      <AnimatePresence>
        {lightboxPortrait && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxPortrait(null)}
            className="fixed inset-0 z-50 bg-[#0a080c]/92 flex items-center justify-center p-4 sm:p-8"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-3xl w-full bg-[#17141c] border border-white/12 rounded-sm overflow-hidden grid grid-cols-1 md:grid-cols-2"
            >
              <img
                src={lightboxPortrait.portraitUrl}
                alt={lightboxPortrait.name}
                referrerPolicy="no-referrer"
                className="w-full h-72 md:h-full object-cover object-top"
              />
              <div className="p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div>
                      <h3 className="font-display text-4xl text-[#F6F2EE]">
                        {lightboxPortrait.name}
                      </h3>
                      <p className="text-xs text-[#E2A89C] mt-1">
                        Age {lightboxPortrait.age} · {lightboxPortrait.role} · {lightboxPortrait.cityOrigin}
                      </p>
                    </div>
                    <button
                      onClick={() => setLightboxPortrait(null)}
                      aria-label="Close"
                      className="w-9 h-9 border border-white/12 rounded-sm flex items-center justify-center text-[#B8B0A8] hover:text-[#F6F2EE]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-sm text-[#C9C0B7] leading-relaxed mb-5">
                    {lightboxPortrait.personality}
                  </p>
                  <p className="font-display italic text-lg text-[#F0D5CE] leading-snug">
                    “{lightboxPortrait.quote}”
                  </p>
                </div>
                <div className="pt-5 mt-5 border-t border-white/10 text-xs text-[#A39A92]">
                  {lightboxPortrait.traits.join(' · ')}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Unlocked Scene Lightbox */}
      <AnimatePresence>
        {lightboxScene && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxScene(null)}
            className="fixed inset-0 z-50 bg-[#0a080c]/92 flex items-center justify-center p-4 sm:p-8"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-3xl w-full bg-[#17141c] border border-white/12 rounded-sm overflow-hidden"
            >
              <div
                className="relative aspect-[16/9] flex items-center justify-center"
                style={{ background: lightboxScene.themeGradient }}
              >
                {lightboxScene.imageUrl && (
                  <img
                    src={lightboxScene.imageUrl}
                    alt={lightboxScene.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
                {!lightboxScene.imageUrl && (
                  <div className="text-center px-6">
                    <p className="text-xs tracking-[0.26em] uppercase text-[#E8DFD6]/80 mb-2">
                      {lightboxScene.chapter}
                    </p>
                    <p className="font-display text-4xl sm:text-5xl text-[#F6F2EE]">
                      {lightboxScene.title}
                    </p>
                  </div>
                )}
                <button
                  onClick={() => setLightboxScene(null)}
                  aria-label="Close scene"
                  className="absolute top-3 right-3 w-9 h-9 bg-[#121016]/80 border border-white/15 rounded-sm flex items-center justify-center text-[#F6F2EE]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6">
                <p className="text-xs text-[#E2A89C] mb-1">{lightboxScene.chapter}</p>
                <h3 className="font-display text-3xl text-[#F6F2EE] mb-2">{lightboxScene.title}</h3>
                <p className="text-sm text-[#C9C0B7] leading-relaxed">{lightboxScene.description}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

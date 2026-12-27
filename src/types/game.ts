export type ScreenId =
  | 'loading'
  | 'menu'
  | 'characters'
  | 'game'
  | 'gallery'
  | 'settings'
  | 'exited';

export type LocationId =
  | 'living_room'
  | 'bedroom'
  | 'kitchen'
  | 'garden'
  | 'rooftop'
  | 'cafe';

export type CharacterId = 'aria' | 'elena' | 'maya' | 'camille';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type LanguageCode = 'en' | 'fr' | 'es';

export type Expression = 'neutral' | 'warm' | 'shy' | 'joyful' | 'thoughtful';

export type HairStyle = 'waves' | 'bob' | 'long_side' | 'updo';

export type DressStyle = 'slip_gown' | 'tailored_midi' | 'couture_drape' | 'blazer_dress';

export interface CharacterOutfit {
  id: string;
  name: string;
  description: string;
  modelUrl: string;
  styleTag: 'Evening' | 'Tailored' | 'Casual' | 'Swimwear' | 'Lounge';
  isSwimwear?: boolean;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  shoeColor: string;
  fabricType: 'silk' | 'velvet' | 'satin' | 'cashmere';
  dressStyle: DressStyle;
}

export interface CharacterProfile {
  id: CharacterId;
  name: string;
  age: number;
  role: string;
  cityOrigin: string;
  personality: string;
  quote: string;
  portraitUrl: string;
  traits: string[];
  favoritePlace: LocationId;
  defaultPartnerId: CharacterId;
  appearance: {
    skinTone: string;
    hairColor: string;
    hairHighlight: string;
    hairStyle: HairStyle;
    eyeColor: string;
    lipColor: string;
    blushColor: string;
    heightScale: number;
    jewelryColor: string;
    pearlAccents: boolean;
  };
  outfits: CharacterOutfit[];
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface InteractableDef {
  id: string;
  kind: 'door' | 'object' | 'companion';
  label: string;
  subtitle: string;
  position: [number, number, number];
  radius: number;
  targetLocation?: LocationId;
  targetSpawn?: [number, number, number];
  targetYaw?: number;
  dialogueId?: string;
}

export interface LocationDef {
  id: LocationId;
  name: string;
  category: 'Villa' | 'City';
  subtitle: string;
  ambience: string;
  skyColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  spawn: [number, number, number];
  spawnYaw: number;
  companionSpot: [number, number, number];
  companionYaw: number;
  colliders: ColliderBox[];
  interactables: InteractableDef[];
  isOutdoor: boolean;
}

export interface DialogueChoice {
  label: string;
  nextNodeId: string | null;
  affectionDelta?: number;
  expression?: Expression;
  unlockSceneId?: string;
  completeMissionId?: string;
  setMissionId?: string;
  travelTo?: LocationId;
}

export interface DialogueNode {
  id: string;
  speakerId: CharacterId | 'narrator';
  speakerName: string;
  text: string;
  expression?: Expression;
  choices?: DialogueChoice[];
  nextNodeId?: string | null;
  unlockSceneId?: string;
  completeMissionId?: string;
  setMissionId?: string;
  travelTo?: LocationId;
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  targetLocation: LocationId;
}

export interface GallerySceneDef {
  id: string;
  title: string;
  chapter: string;
  locationId: LocationId;
  description: string;
  unlockHint: string;
  imageUrl?: string;
  themeGradient: string;
  accentColor: string;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  soundVolume: number; // 0 to 1
  musicVolume: number; // 0 to 1
  cameraSensitivity: number; // 0.4 to 2.0
  language: LanguageCode;
  showTouchControls: boolean;
}

export interface SaveData {
  version: number;
  savedAt: string;
  selectedCharacterId: CharacterId;
  partnerCharacterId: CharacterId;
  selectedOutfits: Record<CharacterId, string>;
  locationId: LocationId;
  playerPosition: [number, number, number];
  playerYaw: number;
  affection: Record<CharacterId, number>;
  currentMissionId: string;
  completedMissionIds: string[];
  seenDialogueIds: string[];
  unlockedSceneIds: string[];
  chapterNumber: number;
}

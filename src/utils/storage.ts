import { GameSettings, SaveData } from '../types/game';
import { getDefaultOutfits } from '../data/characters';

const SAVE_KEY = 'dream_girls_3d_save_v1';
const SETTINGS_KEY = 'dream_girls_3d_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'high',
  soundVolume: 0.7,
  musicVolume: 0.45,
  cameraSensitivity: 1.0,
  language: 'en',
  showTouchControls:
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || window.innerWidth <= 900),
};

export function createNewSave(selectedCharacterId: SaveData['selectedCharacterId'] = 'aria'): SaveData {
  const partnerCharacterId =
    selectedCharacterId === 'aria'
      ? 'elena'
      : selectedCharacterId === 'elena'
        ? 'aria'
        : selectedCharacterId === 'maya'
          ? 'camille'
          : 'maya';

  return {
    version: 1,
    savedAt: new Date().toISOString(),
    selectedCharacterId,
    partnerCharacterId,
    selectedOutfits: getDefaultOutfits(),
    locationId: 'living_room',
    playerPosition: [0, 0, 2.8],
    playerYaw: Math.PI,
    affection: {
      aria: 10,
      elena: 10,
      maya: 10,
      camille: 10,
    },
    currentMissionId: 'm1_greeting',
    completedMissionIds: [],
    seenDialogueIds: [],
    unlockedSceneIds: [],
    chapterNumber: 1,
  };
}

export function saveGame(data: SaveData): void {
  try {
    const payload: SaveData = {
      ...data,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadGame(): SaveData | null {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveData;
    if (!parsed || typeof parsed !== 'object' || !parsed.selectedCharacterId) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasSavedGame(): boolean {
  return loadGame() !== null;
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota errors
  }
}

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

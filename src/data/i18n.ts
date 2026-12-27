import { LanguageCode } from '../types/game';

export interface Translations {
  newGame: string;
  continueGame: string;
  characterSelect: string;
  gallery: string;
  settings: string;
  exit: string;
  back: string;
  selectCharacter: string;
  startStory: string;
  selected: string;
  rotateHint: string;
  interact: string;
  pause: string;
  resume: string;
  saveProgress: string;
  loadProgress: string;
  mainMenu: string;
  quickTravel: string;
  missionLabel: string;
  affectionLabel: string;
  graphicsQuality: string;
  soundVolume: string;
  musicVolume: string;
  cameraSensitivity: string;
  language: string;
  touchControls: string;
  low: string;
  medium: string;
  high: string;
  portraits: string;
  outfits: string;
  storyScenes: string;
  unlocked: string;
  locked: string;
  wearOutfit: string;
  wearing: string;
  confirmExitTitle: string;
  confirmExitText: string;
  stay: string;
  leaveGame: string;
  savedNotice: string;
  loadedNotice: string;
  partnerLabel: string;
  continuePrompt: string;
}

const EN: Translations = {
  newGame: 'New Game',
  continueGame: 'Continue',
  characterSelect: 'Characters',
  gallery: 'Gallery',
  settings: 'Settings',
  exit: 'Exit',
  back: 'Back',
  selectCharacter: 'Select Character',
  startStory: 'Begin Story',
  selected: 'Selected',
  rotateHint: 'Drag to rotate preview',
  interact: 'Interact',
  pause: 'Pause',
  resume: 'Resume',
  saveProgress: 'Save Progress',
  loadProgress: 'Load Progress',
  mainMenu: 'Main Menu',
  quickTravel: 'Locations',
  missionLabel: 'Current Mission',
  affectionLabel: 'Connection',
  graphicsQuality: 'Graphics Quality',
  soundVolume: 'Sound Volume',
  musicVolume: 'Music Volume',
  cameraSensitivity: 'Camera Sensitivity',
  language: 'Language',
  touchControls: 'Touch Controls',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  portraits: 'Portraits',
  outfits: 'Outfits',
  storyScenes: 'Story Scenes',
  unlocked: 'Unlocked',
  locked: 'Locked',
  wearOutfit: 'Equip Outfit',
  wearing: 'Equipped',
  confirmExitTitle: 'Leave DREAM GIRLS 3D?',
  confirmExitText: 'Your latest story progress is saved automatically on this device.',
  stay: 'Stay',
  leaveGame: 'Exit Game',
  savedNotice: 'Progress saved',
  loadedNotice: 'Save loaded',
  partnerLabel: 'Evening Companion',
  continuePrompt: 'Tap or press Enter to continue',
};

const FR: Translations = {
  newGame: 'Nouvelle Partie',
  continueGame: 'Continuer',
  characterSelect: 'Personnages',
  gallery: 'Galerie',
  settings: 'Paramètres',
  exit: 'Quitter',
  back: 'Retour',
  selectCharacter: 'Choisir',
  startStory: 'Commencer',
  selected: 'Sélectionnée',
  rotateHint: 'Glisser pour pivoter',
  interact: 'Interagir',
  pause: 'Pause',
  resume: 'Reprendre',
  saveProgress: 'Sauvegarder',
  loadProgress: 'Charger',
  mainMenu: 'Menu Principal',
  quickTravel: 'Lieux',
  missionLabel: 'Mission Actuelle',
  affectionLabel: 'Affinité',
  graphicsQuality: 'Qualité Graphique',
  soundVolume: 'Volume Effets',
  musicVolume: 'Volume Musique',
  cameraSensitivity: 'Sensibilité Caméra',
  language: 'Langue',
  touchControls: 'Commandes Tactiles',
  low: 'Basse',
  medium: 'Moyenne',
  high: 'Haute',
  portraits: 'Portraits',
  outfits: 'Tenues',
  storyScenes: 'Scènes',
  unlocked: 'Débloquée',
  locked: 'Verrouillée',
  wearOutfit: 'Porter',
  wearing: 'Équipée',
  confirmExitTitle: 'Quitter DREAM GIRLS 3D ?',
  confirmExitText: 'Votre progression est sauvegardée automatiquement sur cet appareil.',
  stay: 'Rester',
  leaveGame: 'Quitter',
  savedNotice: 'Progression sauvegardée',
  loadedNotice: 'Partie chargée',
  partnerLabel: 'Compagne de Soirée',
  continuePrompt: 'Touchez ou Entrée pour continuer',
};

const ES: Translations = {
  newGame: 'Nueva Partida',
  continueGame: 'Continuar',
  characterSelect: 'Personajes',
  gallery: 'Galería',
  settings: 'Ajustes',
  exit: 'Salir',
  back: 'Volver',
  selectCharacter: 'Seleccionar',
  startStory: 'Comenzar',
  selected: 'Seleccionada',
  rotateHint: 'Arrastra para girar',
  interact: 'Interactuar',
  pause: 'Pausa',
  resume: 'Reanudar',
  saveProgress: 'Guardar',
  loadProgress: 'Cargar',
  mainMenu: 'Menú Principal',
  quickTravel: 'Lugares',
  missionLabel: 'Misión Actual',
  affectionLabel: 'Afinidad',
  graphicsQuality: 'Calidad Gráfica',
  soundVolume: 'Volumen de Sonido',
  musicVolume: 'Volumen de Música',
  cameraSensitivity: 'Sensibilidad Cámara',
  language: 'Idioma',
  touchControls: 'Controles Táctiles',
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  portraits: 'Retratos',
  outfits: 'Atuendos',
  storyScenes: 'Escenas',
  unlocked: 'Desbloqueada',
  locked: 'Bloqueada',
  wearOutfit: 'Equipar',
  wearing: 'Equipada',
  confirmExitTitle: '¿Salir de DREAM GIRLS 3D?',
  confirmExitText: 'Tu progreso se guarda automáticamente en este dispositivo.',
  stay: 'Quedarse',
  leaveGame: 'Salir',
  savedNotice: 'Progreso guardado',
  loadedNotice: 'Partida cargada',
  partnerLabel: 'Compañera',
  continuePrompt: 'Toca o pulsa Enter para continuar',
};

export const I18N: Record<LanguageCode, Translations> = {
  en: EN,
  fr: FR,
  es: ES,
};

export function tFor(lang: LanguageCode): Translations {
  return I18N[lang] ?? EN;
}

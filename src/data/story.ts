import { CharacterId, DialogueNode, GallerySceneDef, MissionDef } from '../types/game';
import { getCharacter } from './characters';

export const MISSIONS: MissionDef[] = [
  {
    id: 'm1_greeting',
    title: 'Golden Hour Invitation',
    description: 'Approach your companion in the Living Room and share your first conversation.',
    targetLocation: 'living_room',
  },
  {
    id: 'm2_garden',
    title: 'Lanterns by the Pool',
    description: 'Step through the glass doors into the Courtyard Garden as dusk settles.',
    targetLocation: 'garden',
  },
  {
    id: 'm3_rooftop',
    title: 'Above the City Lights',
    description: 'Visit the Skyline Terrace for a quiet evening toast overlooking the city.',
    targetLocation: 'rooftop',
  },
  {
    id: 'm4_cafe',
    title: 'Midnight at Lumière',
    description: 'Discover the evening corner café and make a lasting promise beneath the awning.',
    targetLocation: 'cafe',
  },
  {
    id: 'm5_free',
    title: 'An Unhurried Evening',
    description: 'Explore every room of the villa and city freely to unlock every memory.',
    targetLocation: 'living_room',
  },
];

export function getMission(id: string): MissionDef {
  return MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
}

export const GALLERY_SCENES: GallerySceneDef[] = [
  {
    id: 'scene_first_glance',
    title: 'First Glance at Dusk',
    chapter: 'Chapter 1 · Living Room',
    locationId: 'living_room',
    description:
      'Amber firelight flickered against the travertine hearth as she turned from the window with a quiet smile.',
    unlockHint: 'Begin Chapter 1 in the Living Room',
    themeGradient: 'linear-gradient(135deg, #2b1f24 0%, #5c3c3a 48%, #c98f79 100%)',
    accentColor: '#E2A89C',
  },
  {
    id: 'scene_garden_reflection',
    title: 'Lanterns on Still Water',
    chapter: 'Chapter 2 · Courtyard Garden',
    locationId: 'garden',
    description:
      'Brass lanterns lined the limestone steps beside the infinity pool while white roses scented the twilight air.',
    unlockHint: 'Speak together in the Courtyard Garden',
    imageUrl: '/src/assets/images/scene_garden_dusk_1798375221713.jpg',
    themeGradient: 'linear-gradient(135deg, #1d2233 0%, #4b3847 52%, #b88473 100%)',
    accentColor: '#D4AF72',
  },
  {
    id: 'scene_kitchen_espresso',
    title: 'Warmth After Nine',
    chapter: 'Interlude · Marble Kitchen',
    locationId: 'kitchen',
    description:
      'Two porcelain cups rested on the Calacatta island while laughter stretched effortlessly into the night.',
    unlockHint: 'Share a drink in the Marble Kitchen',
    themeGradient: 'linear-gradient(135deg, #1c1917 0%, #463a31 50%, #c6a17a 100%)',
    accentColor: '#D9B98C',
  },
  {
    id: 'scene_bedroom_note',
    title: 'Jasmine & Moonlight',
    chapter: 'Interlude · Bedroom Suite',
    locationId: 'bedroom',
    description:
      'Soft sheer curtains swayed at the balcony edge, carrying a hush that made every whispered word linger.',
    unlockHint: 'Visit the Bedroom Suite vanity or talk quietly',
    themeGradient: 'linear-gradient(135deg, #161826 0%, #37324b 50%, #a592b0 100%)',
    accentColor: '#C4B1D0',
  },
  {
    id: 'scene_rooftop_toast',
    title: 'A Toast to the Skyline',
    chapter: 'Chapter 3 · Skyline Terrace',
    locationId: 'rooftop',
    description:
      'High above a thousand golden windows, she raised her glass to an evening neither of you wanted to rush.',
    unlockHint: 'Toast the skyline at the Rooftop Terrace',
    themeGradient: 'linear-gradient(135deg, #14172b 0%, #3a2d4c 55%, #d69888 100%)',
    accentColor: '#E2A89C',
  },
  {
    id: 'scene_cafe_promise',
    title: 'Beneath the Awning',
    chapter: 'Chapter 4 · Lumière Café',
    locationId: 'cafe',
    description:
      'Streetlamps shimmered along the cobblestones as she traced the rim of her cup and asked you to stay longer.',
    unlockHint: 'Meet beneath the awning at Lumière Café',
    themeGradient: 'linear-gradient(135deg, #1a1622 0%, #4f2f3c 55%, #d4a373 100%)',
    accentColor: '#D4AF72',
  },
];

export function buildDialogueMap(partnerId: CharacterId): Record<string, DialogueNode> {
  const partner = getCharacter(partnerId);
  const name = partner.name.split(' ')[0];

  return {
    ch1_intro: {
      id: 'ch1_intro',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'warm',
      text: `You actually made it before the light faded. I was hoping the golden hour would keep you here a little longer tonight.`,
      unlockSceneId: 'scene_first_glance',
      nextNodeId: 'ch1_q1',
    },
    ch1_q1: {
      id: 'ch1_q1',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'thoughtful',
      text: `The house feels wonderfully quiet once the city slows down. Tell me—what were you hoping to find when you walked through that door?`,
      choices: [
        {
          label: `Honestly? I came to see you, ${name}.`,
          nextNodeId: 'ch1_r_bold',
          affectionDelta: 18,
          expression: 'shy',
          completeMissionId: 'm1_greeting',
          setMissionId: 'm2_garden',
        },
        {
          label: 'A peaceful evening away from the noise.',
          nextNodeId: 'ch1_r_calm',
          affectionDelta: 12,
          expression: 'warm',
          completeMissionId: 'm1_greeting',
          setMissionId: 'm2_garden',
        },
        {
          label: 'A story worth remembering tomorrow.',
          nextNodeId: 'ch1_r_poetic',
          affectionDelta: 15,
          expression: 'joyful',
          completeMissionId: 'm1_greeting',
          setMissionId: 'm2_garden',
        },
      ],
    },
    ch1_r_bold: {
      id: 'ch1_r_bold',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'shy',
      text: `Careful saying things like that so early in the evening—you might make me smile for the rest of the night. Come, meet me out in the garden by the pool whenever you are ready.`,
      nextNodeId: null,
    },
    ch1_r_calm: {
      id: 'ch1_r_calm',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'warm',
      text: `Then you chose the right place. The courtyard lanterns just turned on outside—meet me by the water when you feel like stepping into the dusk air.`,
      nextNodeId: null,
    },
    ch1_r_poetic: {
      id: 'ch1_r_poetic',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'joyful',
      text: `I think we can manage that. Step through the glass doors to the Courtyard Garden whenever you are ready—I have a favorite spot by the white roses.`,
      nextNodeId: null,
    },

    obj_living_note: {
      id: 'obj_living_note',
      speakerId: 'narrator',
      speakerName: 'Handwritten Card',
      text: `"Fresh white roses for a slow evening. Leave the rush at the threshold—tonight belongs to good light and unhurried company." — ${name}`,
      nextNodeId: null,
    },
    obj_living_fire: {
      id: 'obj_living_fire',
      speakerId: 'narrator',
      speakerName: 'Travertine Hearth',
      text: 'Warm amber flames cast soft dancing reflections across the herringbone oak floor. The whole lounge smells faintly of cedar and vanilla.',
      nextNodeId: null,
    },

    scene_garden_talk: {
      id: 'scene_garden_talk',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'warm',
      text: `Look how still the water is tonight. It holds the entire twilight sky without spilling a single star.`,
      unlockSceneId: 'scene_garden_reflection',
      nextNodeId: 'scene_garden_q',
    },
    scene_garden_q: {
      id: 'scene_garden_q',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'thoughtful',
      text: `If we left the villa for just one hour tonight, where would you take us?`,
      choices: [
        {
          label: 'Up to the Skyline Terrace for a quiet toast.',
          nextNodeId: 'scene_garden_r1',
          affectionDelta: 16,
          expression: 'joyful',
          completeMissionId: 'm2_garden',
          setMissionId: 'm3_rooftop',
        },
        {
          label: 'Stay right here—this view is already perfect.',
          nextNodeId: 'scene_garden_r2',
          affectionDelta: 14,
          expression: 'shy',
          completeMissionId: 'm2_garden',
          setMissionId: 'm3_rooftop',
        },
      ],
    },
    scene_garden_r1: {
      id: 'scene_garden_r1',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'joyful',
      text: `Perfect. I saved us a marble table on the Skyline Terrace. Walk back through the Living Room door whenever you are ready to head up.`,
      nextNodeId: null,
    },
    scene_garden_r2: {
      id: 'scene_garden_r2',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'warm',
      text: `You always know how to slow time down. Still, promise we will visit the Skyline Terrace before the city turns out its lights.`,
      nextNodeId: null,
    },
    obj_garden_roses: {
      id: 'obj_garden_roses',
      speakerId: 'narrator',
      speakerName: 'White Rose Pergola',
      text: 'Dewy white petals sway gently beneath the warm lantern glow. It feels like a quiet secret hidden inside the villa walls.',
      nextNodeId: null,
    },

    scene_kitchen_talk: {
      id: 'scene_kitchen_talk',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'joyful',
      text: `I was debating between sparkling pear and a slow late-night espresso. Tell me which matches your mood tonight.`,
      unlockSceneId: 'scene_kitchen_espresso',
      choices: [
        {
          label: 'Sparkling pear—let us celebrate tonight.',
          nextNodeId: 'scene_kitchen_r1',
          affectionDelta: 12,
          expression: 'joyful',
        },
        {
          label: 'Two espressos and a long conversation.',
          nextNodeId: 'scene_kitchen_r2',
          affectionDelta: 14,
          expression: 'warm',
        },
      ],
    },
    scene_kitchen_r1: {
      id: 'scene_kitchen_r1',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'warm',
      text: `My exact instinct. Cheers to effortless evenings—and to the fact that you walked into my kitchen.`,
      nextNodeId: null,
    },
    scene_kitchen_r2: {
      id: 'scene_kitchen_r2',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'shy',
      text: `Careful, espresso means I will keep you talking until midnight. That might be my favorite part of the plan.`,
      nextNodeId: null,
    },
    obj_kitchen_coffee: {
      id: 'obj_kitchen_coffee',
      speakerId: 'narrator',
      speakerName: 'Espresso Bar',
      text: 'Two warmed porcelain cups wait neatly beside the brushed brass espresso machine.',
      nextNodeId: null,
    },

    scene_bedroom_talk: {
      id: 'scene_bedroom_talk',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'shy',
      text: `I always leave the balcony cracked a little in the evening so the breeze moves the curtains. It is my favorite room to unwind after a long week.`,
      unlockSceneId: 'scene_bedroom_note',
      choices: [
        {
          label: 'It feels serene—just like being around you.',
          nextNodeId: 'scene_bedroom_r1',
          affectionDelta: 15,
          expression: 'shy',
        },
        {
          label: 'Every detail feels thoughtfully chosen.',
          nextNodeId: 'scene_bedroom_r2',
          affectionDelta: 10,
          expression: 'warm',
        },
      ],
    },
    scene_bedroom_r1: {
      id: 'scene_bedroom_r1',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'warm',
      text: `That might be the sweetest compliment anyone has given me all season. Thank you for being here tonight.`,
      nextNodeId: null,
    },
    scene_bedroom_r2: {
      id: 'scene_bedroom_r2',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'joyful',
      text: `I believe a room should greet you kindly at the end of the day. Much like good company.`,
      nextNodeId: null,
    },
    obj_bedroom_vanity: {
      id: 'obj_bedroom_vanity',
      speakerId: 'narrator',
      speakerName: 'Crystal Vanity',
      text: 'A delicate glass flacon glows beside a gold tray—soft notes of bergamot, warm amber, and night-blooming jasmine.',
      unlockSceneId: 'scene_bedroom_note',
      nextNodeId: null,
    },

    scene_rooftop_talk: {
      id: 'scene_rooftop_talk',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'joyful',
      text: `Look out across the skyline. Every amber window down there holds a different story—yet somehow my favorite one is right across this table.`,
      unlockSceneId: 'scene_rooftop_toast',
      choices: [
        {
          label: 'To the night ahead—and to us.',
          nextNodeId: 'scene_rooftop_r1',
          affectionDelta: 18,
          expression: 'shy',
          completeMissionId: 'm3_rooftop',
          setMissionId: 'm4_cafe',
        },
        {
          label: 'Shall we take a stroll down to Lumière Café next?',
          nextNodeId: 'scene_rooftop_r2',
          affectionDelta: 14,
          expression: 'warm',
          completeMissionId: 'm3_rooftop',
          setMissionId: 'm4_cafe',
        },
      ],
    },
    scene_rooftop_r1: {
      id: 'scene_rooftop_r1',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'warm',
      text: `To us. When you are ready for one last stop tonight, the awning lights at Lumière Café stay warm past eleven.`,
      nextNodeId: null,
    },
    scene_rooftop_r2: {
      id: 'scene_rooftop_r2',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'joyful',
      text: `I was secretly hoping you would ask. Take the boulevard exit over there and meet me under the café lights.`,
      nextNodeId: null,
    },
    obj_rooftop_view: {
      id: 'obj_rooftop_view',
      speakerId: 'narrator',
      speakerName: 'City Overlook',
      text: 'Warm golden lights stretch toward the twilight horizon while the soft evening breeze brushes past the glass rail.',
      nextNodeId: null,
    },

    scene_cafe_talk: {
      id: 'scene_cafe_talk',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'warm',
      text: `I have been looking forward to ending an evening right here—just cobblestones, warm streetlamps, and someone I truly never run out of words with.`,
      unlockSceneId: 'scene_cafe_promise',
      choices: [
        {
          label: 'Same time tomorrow evening? Just the two of us.',
          nextNodeId: 'scene_cafe_r1',
          affectionDelta: 22,
          expression: 'joyful',
          completeMissionId: 'm4_cafe',
          setMissionId: 'm5_free',
        },
        {
          label: 'I never want this evening to end.',
          nextNodeId: 'scene_cafe_r2',
          affectionDelta: 18,
          expression: 'shy',
          completeMissionId: 'm4_cafe',
          setMissionId: 'm5_free',
        },
      ],
    },
    scene_cafe_r1: {
      id: 'scene_cafe_r1',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'joyful',
      text: `It is a promise. Until then, the whole villa and city are ours to wander tonight. Every memory we unlocked is waiting in your Gallery.`,
      nextNodeId: null,
    },
    scene_cafe_r2: {
      id: 'scene_cafe_r2',
      speakerId: partnerId,
      speakerName: partner.name,
      expression: 'warm',
      text: `Then let us keep it alive a little longer. Take your time exploring any corner you like—I will be right there waiting for you.`,
      nextNodeId: null,
    },
    obj_cafe_lamp: {
      id: 'obj_cafe_lamp',
      speakerId: 'narrator',
      speakerName: 'Boulevard Streetlamp',
      text: 'Soft amber light ripples across the evening stones, turning the quiet corner into a frame from a classic film.',
      nextNodeId: null,
    },
  };
}

export function getAffectionTier(score: number): string {
  if (score >= 85) return 'Soulmates';
  if (score >= 60) return 'Secret Admirer';
  if (score >= 35) return 'Close Confidante';
  if (score >= 15) return 'Warm Spark';
  return 'New Acquaintance';
}

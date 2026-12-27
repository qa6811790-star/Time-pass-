export type InteractionZone = 'face' | 'head' | 'hand' | 'shoulder' | 'body';
export type InteractionSide = 'left' | 'right';

export interface CharacterReaction {
  id: string;
  zone: InteractionZone;
  text: string;
  expression: 'neutral' | 'warm' | 'shy' | 'joyful' | 'thoughtful';
  clip: 'idle' | 'touchHair' | 'talk';
  durationMs: number;
  handWave?: boolean;
  headTilt?: number;
  headLift?: number;
  turnAngle?: number;
}

export interface InteractionHit {
  zone: InteractionZone;
  side: InteractionSide;
  point: [number, number, number];
}

export const HEROINE_ID = 'elena' as const;

export const REACTIONS_BY_ZONE: Record<InteractionZone, Omit<CharacterReaction, 'id' | 'zone'>[]> = {
  face: [
    {
      text: 'You always know how to make me smile.',
      expression: 'joyful',
      clip: 'idle',
      durationMs: 3600,
    },
    {
      text: 'Is there something on my mind—or just a nice thought?',
      expression: 'warm',
      clip: 'talk',
      durationMs: 3800,
    },
    {
      text: 'That was really sweet of you.',
      expression: 'shy',
      clip: 'idle',
      durationMs: 3500,
    },
    {
      text: 'It is nice simply pausing for a quiet moment together.',
      expression: 'thoughtful',
      clip: 'idle',
      durationMs: 4000,
    },
  ],
  head: [
    {
      text: 'Hmm? You have my full attention.',
      expression: 'warm',
      clip: 'touchHair',
      durationMs: 3800,
      headLift: 0.14,
      headTilt: 0.08,
    },
    {
      text: 'Careful, I just finished styling my hair this evening.',
      expression: 'joyful',
      clip: 'touchHair',
      durationMs: 4000,
      headLift: 0.12,
      headTilt: -0.1,
    },
    {
      text: 'Hello there. Did you want to tell me something?',
      expression: 'shy',
      clip: 'idle',
      durationMs: 3700,
      headLift: 0.16,
      headTilt: 0.06,
    },
  ],
  hand: [
    {
      text: 'Hi! I am really glad you stopped by tonight.',
      expression: 'joyful',
      clip: 'talk',
      durationMs: 3800,
      handWave: true,
    },
    {
      text: 'It is lovely to see you again. How has your day been?',
      expression: 'warm',
      clip: 'talk',
      durationMs: 4200,
      handWave: true,
    },
    {
      text: 'Come join me by the fireplace whenever you are ready.',
      expression: 'warm',
      clip: 'talk',
      durationMs: 4000,
      handWave: true,
    },
  ],
  shoulder: [
    {
      text: 'Oh—hello! You caught my attention right away.',
      expression: 'warm',
      clip: 'idle',
      durationMs: 3800,
      turnAngle: 0.42,
    },
    {
      text: 'Yes? I was just enjoying the twilight outside the window.',
      expression: 'thoughtful',
      clip: 'idle',
      durationMs: 4100,
      turnAngle: 0.36,
    },
    {
      text: 'I am listening—tell me what is on your mind.',
      expression: 'joyful',
      clip: 'talk',
      durationMs: 3800,
      turnAngle: 0.34,
    },
  ],
  body: [
    {
      text: 'Thank you—a tailored charcoal pinstripe suit always makes an evening feel sharp and effortless.',
      expression: 'warm',
      clip: 'idle',
      durationMs: 4200,
    },
    {
      text: 'The evening light in this room always makes everything feel calm.',
      expression: 'thoughtful',
      clip: 'talk',
      durationMs: 4200,
    },
    {
      text: 'You are welcome to take a closer look around the salon.',
      expression: 'joyful',
      clip: 'idle',
      durationMs: 3800,
    },
  ],
};

const lastIndexByZone: Partial<Record<InteractionZone, number>> = {};

export function pickReaction(hit: InteractionHit): CharacterReaction {
  const pool = REACTIONS_BY_ZONE[hit.zone];
  const prev = lastIndexByZone[hit.zone] ?? -1;
  let idx = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && idx === prev) {
    idx = (idx + 1) % pool.length;
  }
  lastIndexByZone[hit.zone] = idx;
  const chosen = pool[idx];

  // Turn naturally toward whichever shoulder was tapped
  let turnAngle = chosen.turnAngle;
  if (hit.zone === 'shoulder' && turnAngle !== undefined) {
    turnAngle = hit.side === 'left' ? -Math.abs(turnAngle) : Math.abs(turnAngle);
  }

  return {
    id: `${hit.zone}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    zone: hit.zone,
    ...chosen,
    turnAngle,
  };
}

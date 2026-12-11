import type { ExpressionId, VoiceEmotion } from '../shared/types';

export type ReferencePose = 'normal' | 'hmph' | 'happy';

export interface ExpressionSpec {
  id: ExpressionId;
  label: string;
  group: 'Normal' | 'Tsundere' | 'Expressive';
  pose: ReferencePose;
  defaultEmotion: VoiceEmotion;
  blushIntensity: number; // 0..1
  sweatdrop?: boolean;
  angerVein?: boolean;
  sparkles?: boolean;
  sleepyZzz?: boolean;
  thinkingDots?: boolean;
  questionMark?: boolean;
  exclamationMark?: boolean;
  puffCheeks?: boolean;
  squintBrows?: boolean;
  sadTint?: boolean;
  flipHorizontal?: boolean;
  headTiltDeg?: number;
}

export const REFERENCE_SPRITES: Record<ReferencePose, { src: string; label: string; description: string }> = {
  normal: {
    src: '/assets/aistudio/image_cbf16c60.png',
    label: 'Normal Reference',
    description: 'Default Natsuki appearance & calm standing pose',
  },
  hmph: {
    src: '/assets/aistudio/image_edc3ded9.png',
    label: 'Tsundere / HMPH Reference',
    description: 'Signature crossed-arms side-profile HMPH reaction',
  },
  happy: {
    src: '/assets/aistudio/image_6ea1a8d3.png',
    label: 'Happy / Laughing Reference',
    description: 'Bright closed-eyes joyful smile',
  },
};

export const EXPRESSION_CATALOG: Record<ExpressionId, ExpressionSpec> = {
  neutral: {
    id: 'neutral',
    label: 'Neutral',
    group: 'Normal',
    pose: 'normal',
    defaultEmotion: 'normal',
    blushIntensity: 0.1,
  },
  gentle_smile: {
    id: 'gentle_smile',
    label: 'Gentle Smile',
    group: 'Normal',
    pose: 'normal',
    defaultEmotion: 'happy',
    blushIntensity: 0.25,
    headTiltDeg: 1.5,
  },
  happy: {
    id: 'happy',
    label: 'Happy',
    group: 'Normal',
    pose: 'happy',
    defaultEmotion: 'happy',
    blushIntensity: 0.2,
    sparkles: true,
  },
  cute_smile: {
    id: 'cute_smile',
    label: 'Cute Smile',
    group: 'Normal',
    pose: 'happy',
    defaultEmotion: 'happy',
    blushIntensity: 0.35,
    headTiltDeg: -2,
  },
  blinking: {
    id: 'blinking',
    label: 'Blinking',
    group: 'Normal',
    pose: 'normal',
    defaultEmotion: 'normal',
    blushIntensity: 0.1,
  },
  hmph: {
    id: 'hmph',
    label: 'HMPH!',
    group: 'Tsundere',
    pose: 'hmph',
    defaultEmotion: 'annoyed',
    blushIntensity: 0.55,
  },
  annoyed: {
    id: 'annoyed',
    label: 'Annoyed',
    group: 'Tsundere',
    pose: 'hmph',
    defaultEmotion: 'annoyed',
    blushIntensity: 0.3,
    angerVein: true,
  },
  looking_away: {
    id: 'looking_away',
    label: 'Looking Away',
    group: 'Tsundere',
    pose: 'hmph',
    defaultEmotion: 'embarrassed',
    blushIntensity: 0.75,
  },
  blushing: {
    id: 'blushing',
    label: 'Blushing',
    group: 'Tsundere',
    pose: 'normal',
    defaultEmotion: 'embarrassed',
    blushIntensity: 0.9,
    headTiltDeg: 2,
  },
  puffing_cheeks: {
    id: 'puffing_cheeks',
    label: 'Puffing Cheeks',
    group: 'Tsundere',
    pose: 'hmph',
    defaultEmotion: 'annoyed',
    blushIntensity: 0.65,
    puffCheeks: true,
  },
  crossed_arms: {
    id: 'crossed_arms',
    label: 'Crossed Arms',
    group: 'Tsundere',
    pose: 'hmph',
    defaultEmotion: 'annoyed',
    blushIntensity: 0.35,
  },
  slightly_angry: {
    id: 'slightly_angry',
    label: 'Slightly Angry',
    group: 'Tsundere',
    pose: 'hmph',
    defaultEmotion: 'angry',
    blushIntensity: 0.4,
    angerVein: true,
    squintBrows: true,
  },
  embarrassed: {
    id: 'embarrassed',
    label: 'Embarrassed',
    group: 'Expressive',
    pose: 'normal',
    defaultEmotion: 'embarrassed',
    blushIntensity: 0.95,
    sweatdrop: true,
    headTiltDeg: -2.5,
  },
  surprised: {
    id: 'surprised',
    label: 'Surprised',
    group: 'Expressive',
    pose: 'normal',
    defaultEmotion: 'excited',
    blushIntensity: 0.3,
    exclamationMark: true,
  },
  laughing: {
    id: 'laughing',
    label: 'Laughing',
    group: 'Expressive',
    pose: 'happy',
    defaultEmotion: 'happy',
    blushIntensity: 0.3,
    sparkles: true,
  },
  confused: {
    id: 'confused',
    label: 'Confused',
    group: 'Expressive',
    pose: 'normal',
    defaultEmotion: 'normal',
    blushIntensity: 0.15,
    questionMark: true,
    headTiltDeg: 5,
  },
  sleepy: {
    id: 'sleepy',
    label: 'Sleepy',
    group: 'Expressive',
    pose: 'normal',
    defaultEmotion: 'sleepy',
    blushIntensity: 0.15,
    sleepyZzz: true,
    headTiltDeg: -4,
  },
  thinking: {
    id: 'thinking',
    label: 'Thinking',
    group: 'Expressive',
    pose: 'normal',
    defaultEmotion: 'normal',
    blushIntensity: 0.1,
    thinkingDots: true,
    headTiltDeg: 3,
  },
  excited: {
    id: 'excited',
    label: 'Excited',
    group: 'Expressive',
    pose: 'happy',
    defaultEmotion: 'excited',
    blushIntensity: 0.35,
    sparkles: true,
  },
  sad: {
    id: 'sad',
    label: 'Sad',
    group: 'Expressive',
    pose: 'normal',
    defaultEmotion: 'whispering',
    blushIntensity: 0.1,
    sadTint: true,
    headTiltDeg: -3,
  },
  proud: {
    id: 'proud',
    label: 'Proud',
    group: 'Expressive',
    pose: 'hmph',
    defaultEmotion: 'happy',
    blushIntensity: 0.3,
    sparkles: true,
  },
  talking: {
    id: 'talking',
    label: 'Talking',
    group: 'Expressive',
    pose: 'normal',
    defaultEmotion: 'normal',
    blushIntensity: 0.2,
  },
};

export const EXPRESSION_LIST = Object.values(EXPRESSION_CATALOG);

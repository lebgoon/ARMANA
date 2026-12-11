import type { ExpressionId, VoiceEmotion } from '../shared/types';

export type ReferencePose = 'normal' | 'shy' | 'hmph' | 'annoyed' | 'pointing' | 'sad';

export interface ExpressionSpec {
  id: ExpressionId;
  label: string;
  group: 'Normal' | 'Tsundere' | 'Expressive';
  pose: ReferencePose;
  defaultEmotion: VoiceEmotion;
  headTiltDeg?: number;
}

export const REFERENCE_SPRITES: Record<ReferencePose, { src: string; label: string; description: string }> = {
  normal: {
    src: '/assets/aistudio/b773db10-eda4-401e-83db-80339fbec448_removalai_preview_9434f9ef.png',
    label: 'Normal / Calm',
    description: 'Crossed arms with a confident gentle Natsuki smile',
  },
  shy: {
    src: '/assets/aistudio/0a89131e-9229-4f10-808e-635d6541e228_removalai_preview_75b3accd.png',
    label: 'Shy / Flustered',
    description: 'Blushing and poking fingers together nervously',
  },
  hmph: {
    src: '/assets/aistudio/1c8b8389-2e70-49c3-a62e-4cade4da0bc1_removalai_preview_9d4020bf.png',
    label: 'HMPH / Side Look',
    description: 'Signature crossed-arms side-profile HMPH reaction',
  },
  annoyed: {
    src: '/assets/aistudio/a2a2a897-c50e-4643-87db-2845e447ba1c_removalai_preview_fa0c848f.png',
    label: 'Annoyed / Glare',
    description: 'Hand on hip with sharp tsundere glare',
  },
  pointing: {
    src: '/assets/aistudio/85c56517-e70b-4345-8f9a-1e04a52a67b2_removalai_preview_b5f052f9.png',
    label: 'Pointing / Passionate',
    description: 'Energetic pointing & outspoken anime reaction',
  },
  sad: {
    src: '/assets/aistudio/26b104c7-7b7f-4798-a0ec-f18957196a11_removalai_preview_3100e3ac.png',
    label: 'Sad / Hurt',
    description: 'Softly upset, hurt, or tearing up quietly',
  },
};

export const EXPRESSION_CATALOG: Record<ExpressionId, ExpressionSpec> = {
  neutral: {
    id: 'neutral',
    label: 'Neutral',
    group: 'Normal',
    pose: 'normal',
    defaultEmotion: 'normal',
  },
  gentle_smile: {
    id: 'gentle_smile',
    label: 'Gentle Smile',
    group: 'Normal',
    pose: 'normal',
    defaultEmotion: 'happy',
    headTiltDeg: 1.5,
  },
  happy: {
    id: 'happy',
    label: 'Happy',
    group: 'Normal',
    pose: 'normal',
    defaultEmotion: 'happy',
  },
  cute_smile: {
    id: 'cute_smile',
    label: 'Cute Smile',
    group: 'Normal',
    pose: 'normal',
    defaultEmotion: 'happy',
    headTiltDeg: -1.5,
  },
  blinking: {
    id: 'blinking',
    label: 'Blinking',
    group: 'Normal',
    pose: 'normal',
    defaultEmotion: 'normal',
  },
  hmph: {
    id: 'hmph',
    label: 'HMPH!',
    group: 'Tsundere',
    pose: 'hmph',
    defaultEmotion: 'annoyed',
  },
  annoyed: {
    id: 'annoyed',
    label: 'Annoyed',
    group: 'Tsundere',
    pose: 'annoyed',
    defaultEmotion: 'annoyed',
  },
  looking_away: {
    id: 'looking_away',
    label: 'Looking Away',
    group: 'Tsundere',
    pose: 'hmph',
    defaultEmotion: 'embarrassed',
  },
  blushing: {
    id: 'blushing',
    label: 'Blushing',
    group: 'Tsundere',
    pose: 'shy',
    defaultEmotion: 'embarrassed',
    headTiltDeg: 1,
  },
  puffing_cheeks: {
    id: 'puffing_cheeks',
    label: 'Puffing Cheeks',
    group: 'Tsundere',
    pose: 'hmph',
    defaultEmotion: 'annoyed',
  },
  crossed_arms: {
    id: 'crossed_arms',
    label: 'Crossed Arms',
    group: 'Tsundere',
    pose: 'normal',
    defaultEmotion: 'annoyed',
  },
  slightly_angry: {
    id: 'slightly_angry',
    label: 'Slightly Angry',
    group: 'Tsundere',
    pose: 'annoyed',
    defaultEmotion: 'angry',
  },
  embarrassed: {
    id: 'embarrassed',
    label: 'Embarrassed',
    group: 'Expressive',
    pose: 'shy',
    defaultEmotion: 'embarrassed',
    headTiltDeg: -1.5,
  },
  surprised: {
    id: 'surprised',
    label: 'Surprised',
    group: 'Expressive',
    pose: 'pointing',
    defaultEmotion: 'excited',
  },
  laughing: {
    id: 'laughing',
    label: 'Laughing',
    group: 'Expressive',
    pose: 'pointing',
    defaultEmotion: 'happy',
  },
  confused: {
    id: 'confused',
    label: 'Confused',
    group: 'Expressive',
    pose: 'shy',
    defaultEmotion: 'normal',
    headTiltDeg: 3,
  },
  sleepy: {
    id: 'sleepy',
    label: 'Sleepy',
    group: 'Expressive',
    pose: 'normal',
    defaultEmotion: 'sleepy',
    headTiltDeg: -3,
  },
  thinking: {
    id: 'thinking',
    label: 'Thinking',
    group: 'Expressive',
    pose: 'normal',
    defaultEmotion: 'normal',
    headTiltDeg: 2,
  },
  excited: {
    id: 'excited',
    label: 'Excited',
    group: 'Expressive',
    pose: 'pointing',
    defaultEmotion: 'excited',
  },
  sad: {
    id: 'sad',
    label: 'Sad',
    group: 'Expressive',
    pose: 'sad',
    defaultEmotion: 'whispering',
    headTiltDeg: -2,
  },
  proud: {
    id: 'proud',
    label: 'Proud',
    group: 'Expressive',
    pose: 'pointing',
    defaultEmotion: 'happy',
  },
  talking: {
    id: 'talking',
    label: 'Talking',
    group: 'Expressive',
    pose: 'pointing',
    defaultEmotion: 'normal',
  },
};

export const EXPRESSION_LIST = Object.values(EXPRESSION_CATALOG);

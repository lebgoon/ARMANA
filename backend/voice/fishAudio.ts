import type { VoiceEmotion } from '../../src/shared/types.js';

export const DEFAULT_NATSUKI_FISH_VOICE_ID = '66266e76119b49fa9b377913bd63d40c';

export function isFishAudioConfigured(): boolean {
  const key = process.env.FISH_AUDIO_API_KEY;
  return Boolean(key && key.trim().length > 0 && !key.includes('YOUR_'));
}

function applyFishEmotionTag(text: string, emotion: VoiceEmotion): string {
  const clean = text.trim();
  const tagMap: Record<VoiceEmotion, string> = {
    normal: '',
    happy: '(happy) ',
    annoyed: '(annoyed) ',
    embarrassed: '(embarrassed) ',
    angry: '(angry) ',
    sleepy: '(tired) ',
    excited: '(excited) ',
    whispering: '(whispering) ',
  };
  const prefix = tagMap[emotion] || '';
  return `${prefix}${clean}`;
}

export async function synthesizeWithFishAudio(options: {
  text: string;
  referenceId?: string;
  model?: 's3-pro' | 's1';
  emotion: VoiceEmotion;
  speed: number;
}): Promise<{ base64Audio: string; mimeType: string; referenceId: string; model: string }> {
  const apiKey = process.env.FISH_AUDIO_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error('FISH_AUDIO_API_KEY is not configured in Settings > Secrets.');
  }

  const referenceId = (options.referenceId || DEFAULT_NATSUKI_FISH_VOICE_ID).trim();
  const model = options.model || 's3-pro';
  const styledText = applyFishEmotionTag(options.text, options.emotion);

  const response = await fetch('https://api.fish.audio/v1/tts', {
    method: 'POST',
    signal: AbortSignal.timeout(18000),
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
      'Content-Type': 'application/json',
      model,
    },
    body: JSON.stringify({
      text: styledText,
      reference_id: referenceId,
      format: 'wav',
      prosody: {
        speed: Math.max(0.5, Math.min(2.0, options.speed || 1.0)),
        volume: 0,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Fish Audio TTS error (${response.status}): ${errText || response.statusText}`);
  }

  const arrayBuf = await response.arrayBuffer();
  if (arrayBuf.byteLength === 0) {
    throw new Error('Fish Audio TTS returned an empty audio stream.');
  }
  const base64Audio = Buffer.from(arrayBuf).toString('base64');

  return {
    base64Audio,
    mimeType: response.headers.get('content-type') || 'audio/wav',
    referenceId,
    model,
  };
}

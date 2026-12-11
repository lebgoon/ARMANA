import type { ExpressionId, PendingAutomationAction, VoiceEmotion } from '../shared/types';

export interface TtsSpeakOptions {
  text: string;
  emotion: VoiceEmotion;
  provider?: 'fish_audio' | 'gemini_tts';
  fishReferenceId?: string;
  fishModel?: 's3-pro' | 's1';
  strictProvider?: boolean;
  voiceName: string;
  ttsModel: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts';
  speed: number;
  volume: number;
  onStart?: (meta?: { provider: string; voiceName: string; ttsModel: string }) => void;
  onMouthAmplitude?: (amp: number) => void;
  onEnd?: () => void;
}

class ArmanaVoiceController {
  private currentAudio: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private rafId: number | null = null;
  private smoothedAmp = 0;

  stopSpeaking(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.smoothedAmp = 0;
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.src = '';
      this.currentAudio = null;
    }
  }

  async speak(opts: TtsSpeakOptions): Promise<{ provider: string; voiceName: string; ttsModel: string } | void> {
    this.stopSpeaking();
    if (!opts.text.trim()) return;

    const resp = await fetch('/api/voice/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: opts.text,
        emotion: opts.emotion,
        provider: opts.provider,
        fishReferenceId: opts.fishReferenceId,
        fishModel: opts.fishModel,
        strictProvider: opts.strictProvider,
        voiceName: opts.voiceName,
        ttsModel: opts.ttsModel,
      }),
    });

    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      throw new Error(errData.error || 'Voice synthesis failed');
    }

    const { base64Audio, mimeType, provider, voiceName, ttsModel } = await resp.json();
    const safeMime = typeof mimeType === 'string' && mimeType.startsWith('audio/') ? mimeType.split(';')[0] : 'audio/wav';
    const audio = new Audio(`data:${safeMime};base64,${base64Audio}`);
    // Fish Audio natively generates prosody at opts.speed; keep HTML playbackRate at 1.0 to avoid double-speeding
    audio.playbackRate = provider === 'fish_audio' ? 1.0 : Math.max(0.75, Math.min(1.4, opts.speed));
    audio.volume = Math.max(0, Math.min(1, opts.volume));
    this.currentAudio = audio;

    let analyser: AnalyserNode | null = null;
    let dataArray: Uint8Array<ArrayBuffer> | null = null;

    try {
      if (!this.audioCtx) {
        this.audioCtx = new AudioContext();
      }
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }
      const source = this.audioCtx.createMediaElementSource(audio);
      analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);
      analyser.connect(this.audioCtx.destination);
      dataArray = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    } catch {
      // Fallback: smooth synthetic envelope if MediaElementAudioSource is unavailable
    }

    const pumpAmplitude = () => {
      if (!this.currentAudio || this.currentAudio.paused || this.currentAudio.ended) {
        this.smoothedAmp = 0;
        opts.onMouthAmplitude?.(0);
        return;
      }
      let targetAmp = 0;
      if (analyser && dataArray) {
        analyser.getByteTimeDomainData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const v = (dataArray[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / dataArray.length);
        targetAmp = Math.min(1, rms * 4.8);
      } else {
        targetAmp = 0.28 + Math.sin(performance.now() * 0.018) * 0.25 + Math.random() * 0.2;
      }
      this.smoothedAmp = this.smoothedAmp * 0.58 + targetAmp * 0.42;
      opts.onMouthAmplitude?.(this.smoothedAmp);
      this.rafId = requestAnimationFrame(pumpAmplitude);
    };

    const meta = { provider: String(provider || 'gemini_tts'), voiceName: String(voiceName || opts.voiceName), ttsModel: String(ttsModel || opts.ttsModel) };

    return new Promise((resolve) => {
      audio.onplay = () => {
        opts.onStart?.(meta);
        this.rafId = requestAnimationFrame(pumpAmplitude);
      };
      audio.onended = () => {
        if (this.rafId !== null) cancelAnimationFrame(this.rafId);
        this.rafId = null;
        this.smoothedAmp = 0;
        this.currentAudio = null;
        opts.onMouthAmplitude?.(0);
        opts.onEnd?.();
        resolve(meta);
      };
      audio.onerror = () => {
        if (this.rafId !== null) cancelAnimationFrame(this.rafId);
        this.rafId = null;
        this.smoothedAmp = 0;
        this.currentAudio = null;
        opts.onMouthAmplitude?.(0);
        opts.onEnd?.();
        resolve(meta);
      };
      audio.play().catch(() => {
        this.smoothedAmp = 0;
        opts.onMouthAmplitude?.(0);
        opts.onEnd?.();
        resolve(meta);
      });
    });
  }
}

export const voiceController = new ArmanaVoiceController();

function float32ToPcm16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const floats = new Float32Array(bytes.byteLength / 2);
  for (let i = 0; i < floats.length; i++) {
    floats[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return floats;
}

export interface LiveVoiceCallbacks {
  onConnected?: () => void;
  onDisconnected?: () => void;
  onInputTranscript?: (text: string) => void;
  onOutputTranscript?: (text: string, expression?: ExpressionId, emotion?: VoiceEmotion) => void;
  onToolActivity?: (activity: {
    name: string;
    status: string;
    result: string;
    action?: PendingAutomationAction;
  }) => void;
  onMouthAmplitude?: (amp: number) => void;
  onSpeakingChange?: (speaking: boolean) => void;
  onError?: (msg: string) => void;
}

export class GeminiLiveVoiceSession {
  private ws: WebSocket | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private nextStartTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();

  async start(microphoneId: string, volume: number, callbacks: LiveVoiceCallbacks): Promise<void> {
    this.stop();

    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    this.ws = new WebSocket(`${wsProto}//${window.location.host}/live`);

    this.inputCtx = new AudioContext({ sampleRate: 16000 });
    this.outputCtx = new AudioContext({ sampleRate: 24000 });
    this.nextStartTime = this.outputCtx.currentTime;

    const audioConstraint: boolean | MediaTrackConstraints =
      microphoneId && microphoneId !== 'default'
        ? { deviceId: { exact: microphoneId }, channelCount: 1 }
        : { channelCount: 1 };

    this.stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint });
    const source = this.inputCtx.createMediaStreamSource(this.stream);
    this.processor = this.inputCtx.createScriptProcessor(4096, 1, 1);
    source.connect(this.processor);
    this.processor.connect(this.inputCtx.destination);

    this.processor.onaudioprocess = (e) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      const samples = e.inputBuffer.getChannelData(0);
      const base64 = float32ToPcm16Base64(samples);
      this.ws.send(JSON.stringify({ audio: base64 }));
    };

    const gainNode = this.outputCtx.createGain();
    gainNode.gain.value = Math.max(0, Math.min(1, volume));
    gainNode.connect(this.outputCtx.destination);

    this.ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.connected) callbacks.onConnected?.();
      if (msg.error) callbacks.onError?.(msg.error);
      if (msg.inputTranscript) callbacks.onInputTranscript?.(msg.inputTranscript);
      if (msg.outputTranscript) {
        callbacks.onOutputTranscript?.(msg.outputTranscript, msg.expression, msg.emotion);
      }
      if (msg.toolActivity) callbacks.onToolActivity?.(msg.toolActivity);

      if (msg.interrupted) {
        this.clearPlaybackQueue(callbacks);
        return;
      }

      if (msg.audio && this.outputCtx) {
        const floatData = base64Pcm16ToFloat32(msg.audio);
        const audioBuffer = this.outputCtx.createBuffer(1, floatData.length, 24000);
        audioBuffer.copyToChannel(new Float32Array(floatData), 0);

        const srcNode = this.outputCtx.createBufferSource();
        srcNode.buffer = audioBuffer;
        srcNode.connect(gainNode);

        const startAt = Math.max(this.outputCtx.currentTime, this.nextStartTime);
        srcNode.start(startAt);
        this.nextStartTime = startAt + audioBuffer.duration;
        this.activeSources.add(srcNode);

        // Drive lip-sync mouth amplitude from chunk RMS
        let sum = 0;
        for (let i = 0; i < floatData.length; i += 8) {
          sum += floatData[i] * floatData[i];
        }
        const rms = Math.sqrt(sum / Math.max(1, floatData.length / 8));
        callbacks.onSpeakingChange?.(true);
        callbacks.onMouthAmplitude?.(Math.min(1, rms * 3.8));

        srcNode.onended = () => {
          this.activeSources.delete(srcNode);
          if (this.activeSources.size === 0) {
            callbacks.onMouthAmplitude?.(0);
            callbacks.onSpeakingChange?.(false);
          }
        };
      }
    };

    this.ws.onclose = () => {
      callbacks.onDisconnected?.();
    };
  }

  private clearPlaybackQueue(callbacks: LiveVoiceCallbacks): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    this.activeSources.clear();
    if (this.outputCtx) {
      this.nextStartTime = this.outputCtx.currentTime;
    }
    callbacks.onMouthAmplitude?.(0);
    callbacks.onSpeakingChange?.(false);
  }

  sendText(text: string): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ text }));
    }
  }

  stop(): void {
    try {
      this.processor?.disconnect();
    } catch {
      // ignore
    }
    this.processor = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.inputCtx?.close().catch(() => {});
    this.inputCtx = null;
    this.outputCtx?.close().catch(() => {});
    this.outputCtx = null;
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.activeSources.clear();
  }
}

export class LiveTranscribeSession {
  private ws: WebSocket | null = null;
  private inputCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;

  async start(
    microphoneId: string,
    onInterim: (text: string) => void,
    onFinal: (text: string) => void,
    onError: (err: string) => void
  ): Promise<void> {
    this.stop();
    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    this.ws = new WebSocket(`${wsProto}//${window.location.host}/transcribe-live`);
    this.inputCtx = new AudioContext({ sampleRate: 16000 });

    const audioConstraint: boolean | MediaTrackConstraints =
      microphoneId && microphoneId !== 'default'
        ? { deviceId: { exact: microphoneId }, channelCount: 1 }
        : { channelCount: 1 };

    this.stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint });
    const source = this.inputCtx.createMediaStreamSource(this.stream);
    this.processor = this.inputCtx.createScriptProcessor(4096, 1, 1);
    source.connect(this.processor);
    this.processor.connect(this.inputCtx.destination);

    this.processor.onaudioprocess = (e) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      const base64 = float32ToPcm16Base64(e.inputBuffer.getChannelData(0));
      this.ws.send(JSON.stringify({ audio: base64 }));
    };

    this.ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.error) onError(msg.error);
      if (msg.interimTranscript) onInterim(msg.interimTranscript);
      if (msg.transcript) onFinal(msg.transcript);
    };
  }

  stop(): void {
    try {
      this.processor?.disconnect();
    } catch {
      // ignore
    }
    this.processor = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.inputCtx?.close().catch(() => {});
    this.inputCtx = null;
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

export async function transcribeAudioBlob(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);
  const resp = await fetch('/api/voice/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audio: base64, mimeType: blob.type || 'audio/webm' }),
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.error || 'Audio transcription failed');
  }
  const data = await resp.json();
  return data.text || '';
}

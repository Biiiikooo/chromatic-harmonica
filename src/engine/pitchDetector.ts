/**
 * Real-Time Local Microphone Pitch Detection (YIN Algorithm)
 * Runs 100% locally in the browser (audio never leaves the device).
 * Detects the player's blown harmonica note in real time and maps it to MIDI + cents offset.
 */

export interface PitchDetectionResult {
  frequency: number | null;
  midi: number | null;
  centsOff: number;
  rms: number;
}

export function estimatePitchYIN(
  buffer: Float32Array,
  sampleRate: number,
  threshold = 0.14
): number | null {
  // Reject silence / ambient noise
  let rms = 0;
  for (let i = 0; i < buffer.length; i++) {
    rms += buffer[i] * buffer[i];
  }
  rms = Math.sqrt(rms / buffer.length);
  if (rms < 0.015) return null;

  const halfSize = Math.floor(buffer.length / 2);
  const yinBuffer = new Float32Array(halfSize);

  for (let tau = 0; tau < halfSize; tau++) {
    let sum = 0;
    for (let i = 0; i < halfSize; i++) {
      const delta = buffer[i] - buffer[i + tau];
      sum += delta * delta;
    }
    yinBuffer[tau] = sum;
  }

  yinBuffer[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau < halfSize; tau++) {
    runningSum += yinBuffer[tau];
    yinBuffer[tau] = runningSum === 0 ? 1 : (yinBuffer[tau] * tau) / runningSum;
  }

  // Chromatic harmonica 12-hole range is C4 (261Hz) to D7 (2349Hz)
  const minTau = Math.max(2, Math.floor(sampleRate / 2600));
  const maxTau = Math.min(halfSize - 1, Math.ceil(sampleRate / 220));

  let tauEstimate = -1;
  for (let tau = minTau; tau < maxTau; tau++) {
    if (yinBuffer[tau] < threshold) {
      while (tau + 1 < maxTau && yinBuffer[tau + 1] < yinBuffer[tau]) {
        tau++;
      }
      tauEstimate = tau;
      break;
    }
  }

  if (tauEstimate === -1) return null;

  // Parabolic interpolation for sub-sample accuracy
  const prev = yinBuffer[Math.max(0, tauEstimate - 1)];
  const curr = yinBuffer[tauEstimate];
  const next = yinBuffer[Math.min(halfSize - 1, tauEstimate + 1)];
  const denom = 2 * (2 * curr - next - prev);
  const refinedTau = denom !== 0 ? tauEstimate + (next - prev) / denom : tauEstimate;

  return sampleRate / refinedTau;
}

export function frequencyToMidiCents(freq: number): { midi: number; centsOff: number } {
  const exactMidi = 69 + 12 * Math.log2(freq / 440);
  const midi = Math.round(exactMidi);
  const centsOff = Math.round((exactMidi - midi) * 100);
  return { midi, centsOff };
}

export class MicrophonePitchListener {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;
  private buffer: Float32Array<ArrayBuffer> | null = null;

  public static isSupported(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  }

  public async start(onResult: (res: PitchDetectionResult) => void): Promise<void> {
    this.stop();
    if (!MicrophonePitchListener.isSupported()) {
      throw new Error('当前浏览器不支持麦克风权限');
    }

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx();
    const source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    source.connect(this.analyser);

    this.buffer = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));

    const tick = () => {
      if (!this.analyser || !this.buffer || !this.ctx) return;
      this.analyser.getFloatTimeDomainData(this.buffer);

      let sumSq = 0;
      for (let i = 0; i < this.buffer.length; i++) {
        sumSq += this.buffer[i] * this.buffer[i];
      }
      const rms = Math.sqrt(sumSq / this.buffer.length);
      const freq = estimatePitchYIN(this.buffer, this.ctx.sampleRate);

      if (freq) {
        const { midi, centsOff } = frequencyToMidiCents(freq);
        onResult({ frequency: freq, midi, centsOff, rms });
      } else {
        onResult({ frequency: null, midi: null, centsOff: 0, rms });
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.analyser = null;
    this.buffer = null;
  }
}

export interface ExternalScoreImporter {
  importMidiFile?: (file: File) => Promise<{ title: string; notation: string; bpm: number }>;
  transcribeAudio?: (audioBlob: Blob) => Promise<{ notation: string; confidence: number }>;
}

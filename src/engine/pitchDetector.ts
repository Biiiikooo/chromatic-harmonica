/**
 * Real-Time Local Microphone Pitch Detection (Enhanced YIN Algorithm)
 * Runs 100% locally in the browser (audio never leaves the device).
 *
 * Harmonica-Specific Upgrades (v2.0):
 * - Hardware Web Audio Bandpass Chain (215Hz Highpass + 2750Hz Lowpass) to strip
 *   low-frequency air/desk rumble and high-frequency breath hiss before YIN analysis.
 * - 3-Frame Median Pitch Stabilization to reject single-frame octave jumps.
 * - Configurable RMS noise-gate sensitivity (live adjustable for quiet/noisy rooms).
 */

export interface PitchDetectionResult {
  frequency: number | null;
  midi: number | null;
  centsOff: number;
  rms: number;
  confidence: number;
}

export function estimatePitchYIN(
  buffer: Float32Array,
  sampleRate: number,
  threshold = 0.14,
  minRms = 0.014
): { frequency: number; confidence: number } | null {
  // Reject silence / ambient noise
  let rms = 0;
  for (let i = 0; i < buffer.length; i++) {
    rms += buffer[i] * buffer[i];
  }
  rms = Math.sqrt(rms / buffer.length);
  if (rms < minRms) return null;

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

  // Chromatic harmonica 12-hole range is C4 (261.6Hz) to D7 (2349.3Hz)
  const minTau = Math.max(2, Math.floor(sampleRate / 2650));
  const maxTau = Math.min(halfSize - 1, Math.ceil(sampleRate / 225));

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

  const minVal = yinBuffer[tauEstimate];
  const confidence = Math.max(0, Math.min(1, 1 - minVal));

  // Parabolic interpolation for sub-sample accuracy
  const prev = yinBuffer[Math.max(0, tauEstimate - 1)];
  const curr = yinBuffer[tauEstimate];
  const next = yinBuffer[Math.min(halfSize - 1, tauEstimate + 1)];
  const denom = 2 * (2 * curr - next - prev);
  const refinedTau = denom !== 0 ? tauEstimate + (next - prev) / denom : tauEstimate;

  return { frequency: sampleRate / refinedTau, confidence };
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
  private minRms = 0.014;
  private recentFreqs: number[] = [];

  public static isSupported(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  }

  /** Sensitivity: 0.006 (very sensitive / quiet room) .. 0.035 (noisy room) */
  public setMinRms(val: number): void {
    this.minRms = Math.max(0.005, Math.min(0.045, val));
  }

  public async start(
    onResult: (res: PitchDetectionResult) => void,
    options?: { minRms?: number }
  ): Promise<void> {
    this.stop();
    if (!MicrophonePitchListener.isSupported()) {
      throw new Error('当前浏览器不支持麦克风权限');
    }
    if (options?.minRms !== undefined) {
      this.setMinRms(options.minRms);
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

    // Bandpass filter chain tuned strictly for 12-hole Chromatic Harmonica (C4=261Hz .. D7=2349Hz)
    const highpass = this.ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 215;
    highpass.Q.value = 0.7;

    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 2750;
    lowpass.Q.value = 0.7;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;

    source.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(this.analyser);

    this.buffer = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));
    this.recentFreqs = [];

    const tick = () => {
      if (!this.analyser || !this.buffer || !this.ctx) return;
      this.analyser.getFloatTimeDomainData(this.buffer);

      let sumSq = 0;
      for (let i = 0; i < this.buffer.length; i++) {
        sumSq += this.buffer[i] * this.buffer[i];
      }
      const rms = Math.sqrt(sumSq / this.buffer.length);
      const est = estimatePitchYIN(this.buffer, this.ctx.sampleRate, 0.14, this.minRms);

      if (est && est.frequency >= 245 && est.frequency <= 2480) {
        this.recentFreqs.push(est.frequency);
        if (this.recentFreqs.length > 3) {
          this.recentFreqs.shift();
        }
        // 3-frame median smoothing eliminates single-frame octave glitches while preserving <45ms responsiveness!
        const sorted = [...this.recentFreqs].sort((a, b) => a - b);
        const smoothedFreq = sorted[Math.floor(sorted.length / 2)];
        const { midi, centsOff } = frequencyToMidiCents(smoothedFreq);
        onResult({
          frequency: smoothedFreq,
          midi,
          centsOff,
          rms,
          confidence: est.confidence,
        });
      } else {
        this.recentFreqs = [];
        onResult({ frequency: null, midi: null, centsOff: 0, rms, confidence: 0 });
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
    this.recentFreqs = [];
  }
}

export interface ExternalScoreImporter {
  importMidiFile?: (file: File) => Promise<{ title: string; notation: string; bpm: number }>;
  transcribeAudio?: (audioBlob: Blob) => Promise<{ notation: string; confidence: number }>;
}

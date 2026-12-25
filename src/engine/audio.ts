import { ArticulationMode, SoundTimbre } from '../types';
import { midiToFrequency } from './harmonica';

interface ActiveVoice {
  stop: () => void;
}

interface DecodedSample {
  buffer: AudioBuffer;
  normGain: number;
  onsetOffsetSec: number;
}

/**
 * 3 Studio-Quality Sample Banks (offline PWA precached):
 * - 'harmonica': 39-Note Real Chromatic Harmonica (C4..D7)
 * - 'nylon': Acoustic Nylon Guitar (dry, crisp, zero-buzz practice tone)
 * - 'piano': Acoustic Grand Piano (warm concert hall piano)
 */
const FLAT_NOTE_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const ALL_39_ANCHORS: { name: string; midi: number }[] = Array.from({ length: 39 }, (_, i) => {
  const midi = 60 + i;
  const oct = Math.floor(midi / 12) - 1;
  return { midi, name: `${FLAT_NOTE_NAMES[midi % 12]}${oct}` };
});
const COMPACT_14_NAMES = ['C4', 'Eb4', 'Gb4', 'A4', 'C5', 'Eb5', 'Gb5', 'A5', 'C6', 'Eb6', 'Gb6', 'A6', 'C7', 'D7'];
const COMPACT_14_ANCHORS: { name: string; midi: number }[] = COMPACT_14_NAMES.map((name) => {
  const found = ALL_39_ANCHORS.find((a) => a.name === name)!;
  return found;
});

function getAnchorsForTimbre(timbre: SoundTimbre): { name: string; midi: number }[] {
  const list = timbre === 'harmonica' ? ALL_39_ANCHORS : COMPACT_14_ANCHORS;
  // Prioritize middle octave (C5..C6) first for instant first-note playback
  return [
    ...list.filter((a) => a.midi >= 72 && a.midi <= 84),
    ...list.filter((a) => a.midi < 72),
    ...list.filter((a) => a.midi > 84),
  ];
}

function nearestAnchorForMidi(timbre: SoundTimbre, midi: number): { name: string; midi: number } {
  const list = timbre === 'harmonica' ? ALL_39_ANCHORS : COMPACT_14_ANCHORS;
  let best = list[0];
  let bestDist = Infinity;
  for (const a of list) {
    const d = Math.abs(midi - a.midi);
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}

class HarmonicaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private reedWaveWarm: PeriodicWave | null = null;
  private reedWaveBright: PeriodicWave | null = null;
  private breathNoiseBuffer: AudioBuffer | null = null;
  private timbre: SoundTimbre = 'harmonica';
  private sampleBanks: Record<SoundTimbre, Map<number, DecodedSample>> = {
    nylon: new Map(),
    piano: new Map(),
    harmonica: new Map(),
  };
  private rawBanks: Record<SoundTimbre, Map<number, ArrayBuffer>> = {
    nylon: new Map(),
    piano: new Map(),
    harmonica: new Map(),
  };
  private loadingBanks: Record<SoundTimbre, boolean> = {
    nylon: false,
    piano: false,
    harmonica: false,
  };
  private masterVolume = 0.85;
  private sfxEnabled = true;
  private currentMelodyVoice: ActiveVoice | null = null;
  private activeVoices = new Map<string, ActiveVoice>();

  public setTimbre(timbre: SoundTimbre): void {
    this.timbre = timbre;
    this.prefetchSamples(timbre);
    if (this.ctx) {
      void this.preloadSamples(this.ctx, timbre);
    }
  }

  public getTimbre(): SoundTimbre {
    return this.timbre;
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0.05, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.02);
    }
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  private createWarmImpulseResponse(ctx: AudioContext): AudioBuffer {
    const duration = 0.65;
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        // One-pole lowpass smoothed impulse for silky concert hall air (no gritty white noise!)
        const raw = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2);
        prev = prev * 0.72 + raw * 0.28;
        data[i] = prev * 0.3;
      }
    }
    return impulse;
  }

  private createReedWaves(ctx: AudioContext): void {
    // Authentic brass free-reed harmonic spectrum (warm singing fundamental + sweet 2nd/3rd/4th harmonics, smooth rolloff)
    const warmImag = new Float32Array([0, 1.0, 0.52, 0.28, 0.13, 0.06, 0.025, 0.01]);
    const warmReal = new Float32Array(warmImag.length);
    this.reedWaveWarm = ctx.createPeriodicWave(warmReal, warmImag, { disableNormalization: false });

    const brightImag = new Float32Array([0, 1.0, 0.64, 0.38, 0.21, 0.11, 0.055, 0.025, 0.01]);
    const brightReal = new Float32Array(brightImag.length);
    this.reedWaveBright = ctx.createPeriodicWave(brightReal, brightImag, { disableNormalization: false });

    // Short soft noise buffer for subtle acoustic reed breath-chiff transient
    const len = Math.floor(ctx.sampleRate * 0.06);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    }
    this.breathNoiseBuffer = buf;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.createReedWaves(this.ctx);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;

      // Subtle silky concert-room reverb bus (clean & musical, never muddy!)
      const convolver = this.ctx.createConvolver();
      convolver.buffer = this.createWarmImpulseResponse(this.ctx);
      const reverbFilter = this.ctx.createBiquadFilter();
      reverbFilter.type = 'lowpass';
      reverbFilter.frequency.value = 1700;

      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.05;

      // Transparent gentle safety limiter (high threshold so loud notes NEVER duck/pump the next note quiet!)
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -2;
      comp.knee.value = 6;
      comp.ratio.value = 2.5;
      comp.attack.value = 0.005;
      comp.release.value = 0.08;

      this.masterGain.connect(comp);
      this.reverbSend.connect(convolver);
      convolver.connect(reverbFilter);
      reverbFilter.connect(comp);
      comp.connect(this.ctx.destination);

      void this.preloadSamples(this.ctx, this.timbre);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getSamplePrefix(): string {
    const meta = import.meta as unknown as { env?: { BASE_URL?: string } };
    const base = meta?.env?.BASE_URL || './';
    return base.endsWith('/') ? base : `${base}/`;
  }

  private computeNormGain(buffer: AudioBuffer, timbre: SoundTimbre): number {
    // Measure representative loudness window per instrument so every note plays evenly!
    const ch = buffer.getChannelData(0);
    const sr = buffer.sampleRate;
    const winStartSec = timbre === 'harmonica' ? 0.08 : 0.02;
    const winEndSec = timbre === 'harmonica' ? 0.65 : 0.35;
    const start = Math.min(ch.length - 1, Math.floor(sr * winStartSec));
    const end = Math.min(ch.length, Math.floor(sr * winEndSec));
    if (end <= start) return 1.0;
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      const s = ch[i];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / (end - start));
    if (rms < 0.002) return 1.0;
    const TARGET_RMS = timbre === 'harmonica' ? 0.165 : 0.19;
    return Math.max(0.45, Math.min(2.6, TARGET_RMS / rms));
  }

  private detectOnsetSec(buffer: AudioBuffer, timbre: SoundTimbre): number {
    // Auto-detect exact leading MP3 encoder silence / attack dead-zone per sample so
    // EVERY note speaks on the EXACT millisecond of the metronome & score beat!
    const ch = buffer.getChannelData(0);
    const sr = buffer.sampleRate;
    const scanEnd = Math.min(ch.length, Math.floor(sr * 0.35));
    let peak = 0;
    for (let i = 0; i < scanEnd; i++) {
      const a = Math.abs(ch[i]);
      if (a > peak) peak = a;
    }
    if (peak < 0.005) return 0.02;
    const threshold = Math.max(0.01, peak * (timbre === 'harmonica' ? 0.08 : 0.04));
    let onsetSample = 0;
    for (let i = 0; i < scanEnd; i++) {
      if (Math.abs(ch[i]) >= threshold) {
        onsetSample = i;
        break;
      }
    }
    const preRoll = timbre === 'harmonica' ? 0.004 : 0.002;
    let targetSample = Math.max(0, onsetSample - Math.floor(sr * preRoll));
    // Snap to nearest waveform zero-crossing to eliminate any micro-click on note transitions!
    for (let i = targetSample; i > Math.max(0, targetSample - 200); i--) {
      if ((ch[i] >= 0 && ch[i - 1] <= 0) || (ch[i] <= 0 && ch[i - 1] >= 0)) {
        targetSample = i;
        break;
      }
    }
    const offsetSec = targetSample / sr;
    return Math.min(0.16, offsetSec, Math.max(0, buffer.duration - 0.15));
  }

  private storeDecodedSample(timbre: SoundTimbre, midi: number, decoded: AudioBuffer): void {
    const normGain = this.computeNormGain(decoded, timbre);
    const onsetOffsetSec = this.detectOnsetSec(decoded, timbre);
    this.sampleBanks[timbre].set(midi, { buffer: decoded, normGain, onsetOffsetSec });
  }

  /**
   * Prefetches studio samples for the active timbre into RAM before first click.
   */
  public prefetchSamples(targetTimbre: SoundTimbre = this.timbre): void {
    if (typeof window === 'undefined') return;
    const anchors = getAnchorsForTimbre(targetTimbre);
    const rawCache = this.rawBanks[targetTimbre];
    const decBank = this.sampleBanks[targetTimbre];
    if (rawCache.size >= anchors.length) return;
    const prefix = this.getSamplePrefix();

    anchors.forEach((anchor) => {
      if (rawCache.has(anchor.midi)) return;
      fetch(`${prefix}samples/${targetTimbre}/${anchor.name}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((buf) => {
          if (buf) {
            rawCache.set(anchor.midi, buf);
            if (this.ctx && !decBank.has(anchor.midi)) {
              this.ctx
                .decodeAudioData(buf.slice(0))
                .then((decoded) => {
                  this.storeDecodedSample(targetTimbre, anchor.midi, decoded);
                })
                .catch(() => {});
            }
          }
        })
        .catch(() => {});
    });
  }

  private async preloadSamples(ctx: AudioContext, targetTimbre: SoundTimbre = this.timbre): Promise<void> {
    const anchors = getAnchorsForTimbre(targetTimbre);
    const decBank = this.sampleBanks[targetTimbre];
    const rawCache = this.rawBanks[targetTimbre];
    if (this.loadingBanks[targetTimbre] || decBank.size >= anchors.length) return;
    this.loadingBanks[targetTimbre] = true;
    const prefix = this.getSamplePrefix();

    await Promise.all(
      anchors.map(async (anchor) => {
        if (decBank.has(anchor.midi)) return;
        try {
          let arrayBuf = rawCache.get(anchor.midi);
          if (!arrayBuf) {
            const res = await fetch(`${prefix}samples/${targetTimbre}/${anchor.name}.mp3`);
            if (!res.ok) return;
            arrayBuf = await res.arrayBuffer();
            rawCache.set(anchor.midi, arrayBuf);
          }
          const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
          this.storeDecodedSample(targetTimbre, anchor.midi, decoded);
        } catch {
          // Gracefully fall back if offline/unavailable
        }
      })
    );
    this.loadingBanks[targetTimbre] = false;
  }

  private findClosestSample(
    targetMidi: number,
    targetTimbre: SoundTimbre = this.timbre
  ): (DecodedSample & { anchorMidi: number }) | null {
    const decBank = this.sampleBanks[targetTimbre];
    const exact = decBank.get(targetMidi);
    if (exact) return { ...exact, anchorMidi: targetMidi };
    if (decBank.size === 0) return null;
    let bestMidi: number | null = null;
    let bestDist = Infinity;
    for (const anchorMidi of decBank.keys()) {
      const dist = Math.abs(targetMidi - anchorMidi);
      if (dist < bestDist) {
        bestDist = dist;
        bestMidi = anchorMidi;
      }
    }
    if (bestMidi === null) return null;
    const entry = decBank.get(bestMidi);
    return entry ? { ...entry, anchorMidi: bestMidi } : null;
  }

  /**
   * Builds a clean single-trigger acoustic voice (NEVER re-triggers or loops mid-note!).
   */
  private buildSampleVoice(
    midi: number,
    startTime: number,
    options: {
      articulation?: ArticulationMode;
      volume?: number;
      detuneCents?: number;
      noteDurationSec?: number;
    } = {}
  ) {
    const timbre = this.timbre;
    const match = this.findClosestSample(midi, timbre);
    if (!match) return null;

    const ctx = this.ensureContext();
    const {
      articulation = 'normal',
      volume = 0.44,
      detuneCents = 0,
      noteDurationSec = 0.5,
    } = options;

    const source = ctx.createBufferSource();
    source.buffer = match.buffer;
    const semitoneDiff = midi - match.anchorMidi;
    const playbackRate = semitoneDiff === 0 ? 1 : Math.pow(2, semitoneDiff / 12);
    source.playbackRate.setValueAtTime(playbackRate, startTime);
    if (detuneCents !== 0) {
      source.detune.setValueAtTime(detuneCents, startTime);
    }

    const envGain = ctx.createGain();
    const vibGain = ctx.createGain();
    vibGain.gain.setValueAtTime(1, startTime);

    const isPlucked = timbre === 'nylon' || timbre === 'piano';
    const gainScale = timbre === 'harmonica' ? 1.48 : 1.55;
    const targetGain = Math.min(1.45, volume * gainScale * match.normGain);

    const attackTime = isPlucked
      ? 0.004
      : articulation === 'staccato'
        ? 0.006
        : Math.min(0.018, Math.max(0.009, noteDurationSec * 0.05));

    // Clean single-attack envelope: NEVER re-attacks, NEVER fights scheduled ramps!
    envGain.gain.setValueAtTime(0.0001, startTime);
    envGain.gain.linearRampToValueAtTime(targetGain, startTime + attackTime);

    let lfoOsc: OscillatorNode | null = null;
    if (articulation === 'vibrato') {
      lfoOsc = ctx.createOscillator();
      lfoOsc.type = 'sine';
      lfoOsc.frequency.setValueAtTime(5.1, startTime);

      const pitchLfoGain = ctx.createGain();
      pitchLfoGain.gain.setValueAtTime(isPlucked ? 8 : 11, startTime);
      lfoOsc.connect(pitchLfoGain);
      pitchLfoGain.connect(source.detune);

      const ampLfoGain = ctx.createGain();
      ampLfoGain.gain.setValueAtTime(isPlucked ? 0.08 : 0.16, startTime);
      lfoOsc.connect(ampLfoGain);
      ampLfoGain.connect(vibGain.gain);

      lfoOsc.start(startTime);
    }

    const gentleAir = ctx.createBiquadFilter();
    gentleAir.type = 'lowpass';
    gentleAir.frequency.setValueAtTime(
      timbre === 'harmonica' ? (midi >= 88 ? 5800 : 7800) : timbre === 'nylon' ? 6800 : 8200,
      startTime
    );
    gentleAir.Q.value = 0.5;
    source.connect(gentleAir);
    gentleAir.connect(vibGain);

    vibGain.connect(envGain);
    envGain.connect(this.masterGain!);
    if (this.reverbSend && timbre !== 'nylon') {
      envGain.connect(this.reverbSend);
    }

    // Start ONCE at the exact zero-crossing onset — NEVER double-trigger!
    source.start(startTime, match.onsetOffsetSec);

    let stopped = false;

    return {
      scheduleStop: (endTime: number, customRelease?: number) => {
        if (stopped) return;
        const defaultRelease = isPlucked
          ? articulation === 'staccato'
            ? 0.04
            : timbre === 'nylon'
              ? 0.17
              : 0.21
          : articulation === 'staccato'
            ? 0.022
            : 0.028;
        const release = isPlucked ? defaultRelease : customRelease ?? defaultRelease;
        const safeEnd = Math.max(startTime + attackTime + 0.004, endTime);
        try {
          envGain.gain.setValueAtTime(targetGain, safeEnd);
          envGain.gain.exponentialRampToValueAtTime(0.0001, safeEnd + release);
          const stopT = safeEnd + release + 0.015;
          source.stop(stopT);
          if (lfoOsc) lfoOsc.stop(stopT);
        } catch {
          // ignore
        }
      },
      stopImmediately: () => {
        if (stopped) return;
        stopped = true;
        const now = ctx.currentTime;
        try {
          envGain.gain.cancelScheduledValues(now);
          envGain.gain.setValueAtTime(Math.max(0.0001, envGain.gain.value), now);
          envGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
          source.stop(now + 0.03);
          if (lfoOsc) lfoOsc.stop(now + 0.03);
        } catch {
          // ignore
        }
      },
    };
  }

  private buildBestVoice(
    midi: number,
    startTime: number,
    options: {
      articulation?: ArticulationMode;
      volume?: number;
      detuneCents?: number;
      noteDurationSec?: number;
    } = {}
  ) {
    const sampleVoice = this.buildSampleVoice(midi, startTime, options);
    if (sampleVoice) return sampleVoice;
    return this.buildReedVoice(midiToFrequency(midi), startTime, options);
  }

  public unlock(): void {
    this.ensureContext();
  }

  /**
   * Ensures AudioContext is running AND priority samples for the active timbre are decoded
   * BEFORE scheduling Note 1 — zero synth fallback, zero uneven first note!
   */
  public async ensureReady(priorityMidis: number[] = []): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // ignore
      }
    }

    const timbre = this.timbre;
    const prefix = this.getSamplePrefix();
    const decBank = this.sampleBanks[timbre];
    const rawCache = this.rawBanks[timbre];

    const targetAnchors = new Map<number, { name: string; midi: number }>();
    for (const m of priorityMidis) {
      if (m >= 60 && m <= 98) {
        const a = nearestAnchorForMidi(timbre, m);
        targetAnchors.set(a.midi, a);
      }
    }
    if (targetAnchors.size === 0) {
      for (const a of getAnchorsForTimbre(timbre).slice(0, 6)) {
        targetAnchors.set(a.midi, a);
      }
    }

    await Promise.all(
      Array.from(targetAnchors.values()).map(async (anchor) => {
        if (decBank.has(anchor.midi)) return;
        try {
          let arrayBuf = rawCache.get(anchor.midi);
          if (!arrayBuf) {
            const res = await fetch(`${prefix}samples/${timbre}/${anchor.name}.mp3`);
            if (!res.ok) return;
            arrayBuf = await res.arrayBuffer();
            rawCache.set(anchor.midi, arrayBuf);
          }
          const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
          this.storeDecodedSample(timbre, anchor.midi, decoded);
        } catch {
          // ignore
        }
      })
    );

    // Continue decoding remaining anchors smoothly in background
    void this.preloadSamples(ctx, timbre);
  }

  public getCurrentTime(): number {
    return this.ensureContext().currentTime;
  }

  private buildReedVoice(
    freq: number,
    startTime: number,
    options: {
      articulation?: ArticulationMode;
      volume?: number;
      detuneCents?: number;
      noteDurationSec?: number;
    } = {}
  ) {
    const ctx = this.ensureContext();
    const {
      articulation = 'normal',
      volume = 0.36,
      detuneCents = 0,
      noteDurationSec = 0.5,
    } = options;

    // Singing acoustic chromatic harmonica voice using custom Fourier free-reed PeriodicWave
    // + pure warm fundamental sine for body; zero harsh digital sawtooth buzz!
    const oscReed = ctx.createOscillator();
    const wave = freq > 760 ? this.reedWaveWarm : this.reedWaveBright;
    if (wave) {
      oscReed.setPeriodicWave(wave);
    } else {
      oscReed.type = 'triangle';
    }
    oscReed.frequency.setValueAtTime(freq, startTime);
    oscReed.detune.setValueAtTime(detuneCents, startTime);

    const oscBody = ctx.createOscillator();
    oscBody.type = 'sine';
    oscBody.frequency.setValueAtTime(freq, startTime);
    oscBody.detune.setValueAtTime(detuneCents, startTime);

    const reedGain = ctx.createGain();
    reedGain.gain.value = freq > 900 ? 0.58 : 0.76;
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.36;

    // Gentle acoustic comb resonance filter — dynamically brighter on accented/strong notes!
    const brightnessScale = Math.min(1.35, Math.max(0.75, volume / 0.35));
    const baseCutoff = Math.min(3600, Math.max(1350, freq * 3.1 * brightnessScale));
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(baseCutoff * 0.82, startTime);
    lowpass.frequency.linearRampToValueAtTime(baseCutoff, startTime + Math.min(0.09, noteDurationSec * 0.3));
    lowpass.Q.value = 0.65;

    const warmth = ctx.createBiquadFilter();
    warmth.type = 'peaking';
    warmth.frequency.setValueAtTime(1120, startTime);
    warmth.Q.value = 1.0;
    warmth.gain.value = 2.0;

    // Subtle acoustic breath-chiff onset (makes notes feel blown by a real person, not a beep)
    if (this.breathNoiseBuffer && noteDurationSec >= 0.14) {
      try {
        const noise = ctx.createBufferSource();
        noise.buffer = this.breathNoiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(Math.min(2800, Math.max(900, freq * 2.1)), startTime);
        bp.Q.value = 1.6;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(volume * 0.065, startTime);
        ng.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.045);
        noise.connect(bp);
        bp.connect(ng);
        ng.connect(this.masterGain!);
        noise.start(startTime);
        noise.stop(startTime + 0.055);
      } catch {
        // ignore
      }
    }

    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0.0001, startTime);
    const attackTime =
      articulation === 'staccato'
        ? 0.007
        : Math.min(0.028, Math.max(0.009, noteDurationSec * 0.08));
    if (noteDurationSec >= 0.7 && articulation !== 'staccato') {
      // Expressive breath bloom on long singing notes (gentle swell then warm settle)
      envGain.gain.linearRampToValueAtTime(volume * 0.92, startTime + attackTime);
      envGain.gain.linearRampToValueAtTime(volume * 1.04, startTime + Math.min(0.28, noteDurationSec * 0.35));
      envGain.gain.setTargetAtTime(volume * 0.86, startTime + Math.min(0.32, noteDurationSec * 0.42), 0.38);
    } else {
      envGain.gain.linearRampToValueAtTime(volume, startTime + attackTime);
    }

    const vibGain = ctx.createGain();
    vibGain.gain.setValueAtTime(1, startTime);

    let lfoOsc: OscillatorNode | null = null;
    // Explicit vibrato mode OR automatic subtle human delayed vibrato on sustained singing notes (>= 0.65s)!
    const useAutoDelayedVib = articulation === 'normal' && noteDurationSec >= 0.65;
    if (articulation === 'vibrato' || useAutoDelayedVib) {
      lfoOsc = ctx.createOscillator();
      lfoOsc.type = 'sine';
      lfoOsc.frequency.setValueAtTime(articulation === 'vibrato' ? 5.2 : 4.7, startTime);

      const pitchLfoGain = ctx.createGain();
      const ampLfoGain = ctx.createGain();
      if (articulation === 'vibrato') {
        pitchLfoGain.gain.setValueAtTime(10, startTime);
        ampLfoGain.gain.setValueAtTime(0.16, startTime);
      } else {
        // Gentle delayed singing vibrato fades in smoothly after 0.24s so sustained notes breathe like a real player
        pitchLfoGain.gain.setValueAtTime(0.01, startTime);
        pitchLfoGain.gain.setValueAtTime(0.01, startTime + 0.24);
        pitchLfoGain.gain.linearRampToValueAtTime(4.8, startTime + 0.55);

        ampLfoGain.gain.setValueAtTime(0.001, startTime);
        ampLfoGain.gain.setValueAtTime(0.001, startTime + 0.24);
        ampLfoGain.gain.linearRampToValueAtTime(0.065, startTime + 0.55);
      }

      lfoOsc.connect(pitchLfoGain);
      pitchLfoGain.connect(oscReed.detune);
      pitchLfoGain.connect(oscBody.detune);

      lfoOsc.connect(ampLfoGain);
      ampLfoGain.connect(vibGain.gain);

      lfoOsc.start(startTime);
    }

    oscReed.connect(reedGain);
    oscBody.connect(bodyGain);
    reedGain.connect(lowpass);
    bodyGain.connect(lowpass);
    lowpass.connect(warmth);
    warmth.connect(vibGain);
    vibGain.connect(envGain);

    envGain.connect(this.masterGain!);
    if (this.reverbSend) {
      envGain.connect(this.reverbSend);
    }

    oscReed.start(startTime);
    oscBody.start(startTime);

    let stopped = false;

    return {
      scheduleStop: (endTime: number, customRelease?: number) => {
        if (stopped) return;
        const release =
          customRelease ??
          (articulation === 'staccato'
            ? 0.022
            : Math.min(0.036, Math.max(0.016, noteDurationSec * 0.12)));
        const safeEnd = Math.max(startTime + attackTime + 0.008, endTime);
        try {
          envGain.gain.cancelScheduledValues(safeEnd);
          envGain.gain.setTargetAtTime(0.0001, safeEnd, release / 3);
          const stopT = safeEnd + release + 0.04;
          oscReed.stop(stopT);
          oscBody.stop(stopT);
          if (lfoOsc) lfoOsc.stop(stopT);
        } catch {
          // ignore
        }
      },
      stopImmediately: () => {
        if (stopped) return;
        stopped = true;
        const now = ctx.currentTime;
        try {
          envGain.gain.cancelScheduledValues(now);
          envGain.gain.setValueAtTime(Math.max(0.0001, envGain.gain.value), now);
          envGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.016);
          oscReed.stop(now + 0.024);
          oscBody.stop(now + 0.024);
          if (lfoOsc) lfoOsc.stop(now + 0.024);
        } catch {
          // ignore
        }
      },
    };
  }

  /**
   * Sample-accurate hardware-clock note scheduling (ZERO React/DOM jitter!).
   * Uses true legato crossfading between different pitches so melodies sing smoothly,
   * and crisp micro-tonguing ONLY when the same pitch repeats consecutively (e.g. 3-3-3).
   */
  public playNoteAt(
    midi: number,
    startTime: number,
    durationSec = 0.55,
    options: {
      articulation?: ArticulationMode;
      volume?: number;
      sameAsNext?: boolean;
      breathChange?: boolean;
      slideChange?: boolean;
      phraseLift?: boolean;
    } = {}
  ): void {
    const ctx = this.ensureContext();
    const safeStart = Math.max(ctx.currentTime + 0.003, startTime);
    const articulation = options.articulation ?? 'normal';
    const sameAsNext = options.sameAsNext ?? false;
    const breathChange = options.breathChange ?? false;
    const slideChange = options.slideChange ?? false;
    const phraseLift = options.phraseLift ?? false;

    const isPlucked = this.timbre === 'nylon' || this.timbre === 'piano';
    let effectiveDur: number;
    let releaseSec: number;
    if (articulation === 'staccato') {
      effectiveDur = Math.min(durationSec * 0.52, 0.18);
      releaseSec = 0.024;
    } else if (isPlucked) {
      // Plucked acoustic phrasing: 100% full beat sustain with natural acoustic decay!
      effectiveDur = Math.max(0.06, durationSec);
      releaseSec = this.timbre === 'nylon' ? 0.17 : 0.21;
    } else if (sameAsNext) {
      // Crisp, subtle tongue separation when repeating the exact same pitch (e.g. Twinkle 1-1-5-5)
      const tongueGap = Math.min(0.022, Math.max(0.012, durationSec * 0.08));
      effectiveDur = Math.max(0.045, durationSec - tongueGap);
      releaseSec = 0.015;
    } else if (breathChange) {
      // Ultra-clean Blow <-> Draw breath turn: closes cleanly right at the beat boundary with zero gap & zero clash!
      effectiveDur = Math.max(0.045, durationSec - 0.006);
      releaseSec = 0.016;
    } else if (slideChange) {
      // Clean chromatic slide turn
      effectiveDur = Math.max(0.045, durationSec - 0.005);
      releaseSec = 0.016;
    } else {
      // Same breath direction (Blow -> Blow or Draw -> Draw): silky legato crossfade!
      effectiveDur = Math.max(0.05, durationSec);
      releaseSec = 0.026;
    }
    void phraseLift;

    const voiceKey = `sched-${safeStart}-${Math.random()}`;
    const voice = this.buildBestVoice(midi, safeStart, {
      articulation,
      volume: options.volume ?? 0.36,
      noteDurationSec: durationSec,
    });
    voice.scheduleStop(safeStart + effectiveDur, releaseSec);

    const handle = { stop: voice.stopImmediately };
    this.activeVoices.set(voiceKey, handle);
    const cleanupMs = Math.max(100, (safeStart - ctx.currentTime + effectiveDur + releaseSec + 0.12) * 1000);
    window.setTimeout(() => {
      this.activeVoices.delete(voiceKey);
    }, cleanupMs);
  }

  public playMetronomeTickAt(startTime: number, isAccent: boolean): void {
    const ctx = this.ensureContext();
    const safeStart = Math.max(ctx.currentTime + 0.003, startTime);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isAccent ? 1280 : 880, safeStart);
    gain.gain.setValueAtTime(0.0001, safeStart);
    gain.gain.linearRampToValueAtTime(isAccent ? 0.32 : 0.18, safeStart + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, safeStart + 0.048);
    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(safeStart);
    osc.stop(safeStart + 0.055);
  }

  public playNote(
    midi: number,
    durationSec = 0.55,
    options: { articulation?: ArticulationMode; volume?: number; monophonic?: boolean } = {}
  ): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const articulation = options.articulation ?? 'normal';
    const monophonic = options.monophonic ?? true;

    if (monophonic && this.currentMelodyVoice) {
      this.currentMelodyVoice.stop();
      this.currentMelodyVoice = null;
    }

    const effectiveDur =
      articulation === 'staccato'
        ? Math.min(durationSec * 0.45, 0.14)
        : Math.max(0.08, durationSec * 0.94);

    const voiceKey = `note-${now}-${Math.random()}`;
    const voice = this.buildBestVoice(midi, now, {
      articulation,
      volume: options.volume ?? 0.36,
      noteDurationSec: durationSec,
    });
    voice.scheduleStop(now + effectiveDur);

    const handle = { stop: voice.stopImmediately };
    if (monophonic) {
      this.currentMelodyVoice = handle;
    }
    this.activeVoices.set(voiceKey, handle);
    window.setTimeout(() => {
      this.activeVoices.delete(voiceKey);
      if (this.currentMelodyVoice === handle) {
        this.currentMelodyVoice = null;
      }
    }, (effectiveDur + 0.15) * 1000);
  }

  public playDoubleStop(
    midiA: number,
    midiB: number,
    durationSec = 1.15,
    articulation: ArticulationMode = 'normal'
  ): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const voiceA = this.buildBestVoice(midiA, now, {
      articulation,
      volume: 0.28,
      detuneCents: -2,
      noteDurationSec: durationSec,
    });
    const voiceB = this.buildBestVoice(midiB, now, {
      articulation,
      volume: 0.28,
      detuneCents: 2,
      noteDurationSec: durationSec,
    });
    voiceA.scheduleStop(now + durationSec);
    voiceB.scheduleStop(now + durationSec);
  }

  public startSustainedNote(
    voiceKey: string,
    midi: number,
    articulation: ArticulationMode = 'normal'
  ): void {
    this.stopSustainedNote(voiceKey);
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const voice = this.buildBestVoice(midi, now, {
      articulation,
      volume: 0.36,
      noteDurationSec: 2.5,
    });
    this.activeVoices.set(voiceKey, {
      stop: voice.stopImmediately,
    });
  }

  public playTonguingPattern(midi: number, pattern: 'single' | 'double' | 'triple'): void {
    this.unlock();
    const delays =
      pattern === 'single'
        ? [0, 260, 520, 780]
        : pattern === 'double'
          ? [0, 140, 280, 420, 560, 700]
          : [0, 120, 240, 440, 560, 680];
    delays.forEach((ms, i) => {
      window.setTimeout(() => {
        const vol = i % (pattern === 'triple' ? 3 : 2) === 0 ? 0.38 : 0.28;
        this.playNote(midi, 0.14, { articulation: 'staccato', volume: vol });
      }, ms);
    });
  }

  public playTrill(mainMidi: number, upperMidi: number, cycles = 5): void {
    this.unlock();
    const stepMs = 88;
    for (let i = 0; i < cycles * 2; i++) {
      const m = i % 2 === 0 ? mainMidi : upperMidi;
      window.setTimeout(() => {
        this.playNote(m, 0.085, { articulation: 'normal', volume: 0.3 });
      }, i * stepMs);
    }
    window.setTimeout(() => {
      this.playNote(mainMidi, 0.45, { articulation: 'normal', volume: 0.34 });
    }, cycles * 2 * stepMs);
  }

  public playBend(midi: number, direction: 'up' | 'down'): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const targetFreq = midiToFrequency(midi);
    const bentFreq = midiToFrequency(midi - 1);

    const oscFund = ctx.createOscillator();
    const oscTri = ctx.createOscillator();
    oscFund.type = 'sine';
    oscTri.type = 'triangle';

    const startF = direction === 'up' ? bentFreq : targetFreq;
    const midF = direction === 'up' ? targetFreq : bentFreq;

    oscFund.frequency.setValueAtTime(startF, now);
    oscTri.frequency.setValueAtTime(startF, now);

    if (direction === 'up') {
      oscFund.frequency.exponentialRampToValueAtTime(midF, now + 0.28);
      oscTri.frequency.exponentialRampToValueAtTime(midF, now + 0.28);
    } else {
      oscFund.frequency.setValueAtTime(targetFreq, now + 0.16);
      oscTri.frequency.setValueAtTime(targetFreq, now + 0.16);
      oscFund.frequency.exponentialRampToValueAtTime(bentFreq, now + 0.56);
      oscTri.frequency.exponentialRampToValueAtTime(bentFreq, now + 0.56);
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2200;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.03);
    gain.gain.setValueAtTime(0.32, now + 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.86);

    oscFund.connect(filter);
    oscTri.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    if (this.reverbSend) gain.connect(this.reverbSend);

    oscFund.start(now);
    oscTri.start(now);
    oscFund.stop(now + 0.9);
    oscTri.stop(now + 0.9);
  }

  public playArpeggio(midis: number[] = [72, 76, 79, 84]): void {
    this.unlock();
    midis.forEach((m, i) => {
      const isLast = i === midis.length - 1;
      window.setTimeout(() => {
        this.playNote(m, isLast ? 0.68 : 0.12, { volume: isLast ? 0.36 : 0.26 });
      }, i * 68);
    });
  }

  public playRhythmDemo(kind: 'straight' | 'triplet' | 'syncopation'): void {
    this.unlock();
    if (kind === 'straight') {
      [0, 250, 500, 750].forEach((ms, i) => {
        window.setTimeout(() => {
          this.playMetronomeTick(i === 0 || i === 2);
          this.playNote(72 + (i % 2 === 0 ? 0 : 2), 0.2, { articulation: 'staccato' });
        }, ms);
      });
      window.setTimeout(() => {
        this.playMetronomeTick(true);
        this.playNote(76, 0.45);
      }, 1000);
    } else if (kind === 'triplet') {
      const step = 500 / 3;
      [0, 1, 2, 3, 4, 5].forEach((i) => {
        window.setTimeout(() => {
          if (i % 3 === 0) this.playMetronomeTick(i === 0);
          const pitch = [72, 74, 76, 77, 79, 81][i];
          this.playNote(pitch, 0.14, { articulation: 'staccato' });
        }, Math.round(i * step));
      });
      window.setTimeout(() => {
        this.playMetronomeTick(true);
        this.playNote(84, 0.48);
      }, 1000);
    } else {
      const events = [
        { ms: 0, midi: 76, dur: 0.2, accent: false },
        { ms: 250, midi: 79, dur: 0.46, accent: true },
        { ms: 750, midi: 76, dur: 0.2, accent: false },
        { ms: 1000, midi: 72, dur: 0.5, accent: false },
      ];
      [0, 500, 1000].forEach((ms, i) => {
        window.setTimeout(() => this.playMetronomeTick(i === 0), ms);
      });
      events.forEach((ev) => {
        window.setTimeout(() => {
          this.playNote(ev.midi, ev.dur, {
            articulation: ev.accent ? 'normal' : 'staccato',
            volume: ev.accent ? 0.42 : 0.28,
          });
        }, ev.ms);
      });
    }
  }

  public stopSustainedNote(voiceKey: string): void {
    const voice = this.activeVoices.get(voiceKey);
    if (voice) {
      voice.stop();
      this.activeVoices.delete(voiceKey);
    }
  }

  public stopAll(): void {
    this.activeVoices.forEach((v) => v.stop());
    this.activeVoices.clear();
    this.currentMelodyVoice = null;
  }

  public playMetronomeTick(isAccent: boolean): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isAccent ? 1180 : 820, now);
    osc.frequency.exponentialRampToValueAtTime(isAccent ? 640 : 460, now + 0.038);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(isAccent ? 0.3 : 0.16, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.masterGain!);

    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playSfx(type: 'click' | 'correct' | 'wrong' | 'victory'): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    if (type === 'click') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.055);
      return;
    }

    if (type === 'wrong') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(165, now + 0.18);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.24);
      return;
    }

    if (type === 'correct') {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const t = now + i * 0.075;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 0.26);
      });
      return;
    }

    if (type === 'victory') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.095;
        const dur = i === notes.length - 1 ? 0.55 : 0.22;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.22, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + dur + 0.03);
      });
    }
  }

  /** Punchy retro-RPG combat SFX synthesized via Web Audio (zero external assets) */
  public playCombatSfx(type: 'hit' | 'crit' | 'shieldBreak' | 'hurt' | 'ultimate'): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    if (type === 'hit') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.12);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.16);
      return;
    }

    if (type === 'shieldBreak') {
      [880, 1174.66, 1567.98].forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        const t = now + i * 0.035;
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.14);
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 0.18);
      });
      return;
    }

    if (type === 'crit' || type === 'ultimate') {
      const seq = type === 'ultimate' ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [659.25, 987.77, 1318.5];
      seq.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        const t = now + i * 0.045;
        const dur = i === seq.length - 1 ? 0.28 : 0.11;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.12, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      });
      return;
    }

    if (type === 'hurt') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.24);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  }
}

export const audioEngine = new HarmonicaAudioEngine();

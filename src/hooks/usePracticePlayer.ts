import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArticulationMode, ResolvedNote, TimeSignature } from '../types';
import { audioEngine } from '../engine/audio';

interface UsePracticePlayerOptions {
  notes: ResolvedNote[];
  bpm: number;
  timeSignature: TimeSignature;
  metronomeEnabled: boolean;
  demoSoundEnabled: boolean;
  articulation: ArticulationMode;
  loopRange: { a: number | null; b: number | null };
  onNotePlayed?: (note: ResolvedNote) => void;
}

interface VisualEvent {
  index: number;
  startAudioTime: number;
  stopAfter?: boolean;
}

/**
 * Hardware-Clock Web Audio Lookahead Player (Chris Wilson "Two Clocks" Architecture)
 * - Audio notes & metronome ticks are scheduled 160ms ahead directly on AudioContext.currentTime
 *   so React re-renders, SVG redraws, and smooth-scrolling NEVER cause stutter or audio gaps!
 * - Visual highlight syncs via lightweight requestAnimationFrame reading AudioContext.currentTime.
 */
export function usePracticePlayer({
  notes,
  bpm,
  timeSignature,
  metronomeEnabled,
  demoSoundEnabled,
  articulation,
  loopRange,
  onNotePlayed,
}: UsePracticePlayerOptions) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const schedulerIdRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const scheduleIdxRef = useRef(0);
  const nextNoteAudioTimeRef = useRef(0);
  const beatCounterRef = useRef(0);
  const finishedSchedulingRef = useRef(false);
  const visualQueueRef = useRef<VisualEvent[]>([]);
  const currentIndexRef = useRef(0);
  currentIndexRef.current = currentIndex;

  // Dynamic refs so tweaking BPM, mute, articulation, or loop live NEVER restarts/stutters playback
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const onNotePlayedRef = useRef(onNotePlayed);
  onNotePlayedRef.current = onNotePlayed;
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
  const articulationRef = useRef(articulation);
  articulationRef.current = articulation;
  const metronomeRef = useRef(metronomeEnabled);
  metronomeRef.current = metronomeEnabled;
  const demoSoundRef = useRef(demoSoundEnabled);
  demoSoundRef.current = demoSoundEnabled;
  const loopRangeRef = useRef(loopRange);
  loopRangeRef.current = loopRange;

  const beatsPerMeasure = timeSignature === '2/4' ? 2 : timeSignature === '3/4' ? 3 : 4;
  const beatsPerMeasureRef = useRef(beatsPerMeasure);
  beatsPerMeasureRef.current = beatsPerMeasure;

  // Precompute the EXACT beat-in-measure position of EVERY note, automatically handling
  // pickup measures (弱起小节) and barlines `|` so the metronome NEVER drifts or misaligns!
  const noteBeatInBar = useMemo(() => {
    const offsets: number[] = new Array(notes.length).fill(0);
    if (notes.length === 0) return offsets;

    // Measure 0 beat sum: if < beatsPerMeasure, it's a pickup bar (e.g. 1 beat in 3/4 starts on beat 2)
    let m0Beats = 0;
    for (let i = 0; i < notes.length; i++) {
      if (notes[i].measureIndex === 0) m0Beats += notes[i].beats;
      else break;
    }
    const isPickup = m0Beats > 0 && m0Beats < beatsPerMeasure - 0.01;
    let cursor = isPickup ? Math.max(0, beatsPerMeasure - m0Beats) : 0;

    for (let i = 0; i < notes.length; i++) {
      if (i > 0 && (notes[i].barBefore || notes[i].measureIndex !== notes[i - 1].measureIndex)) {
        cursor = 0;
      }
      offsets[i] = cursor;
      cursor += notes[i].beats;
    }
    return offsets;
  }, [notes, beatsPerMeasure]);
  const noteBeatInBarRef = useRef(noteBeatInBar);
  noteBeatInBarRef.current = noteBeatInBar;

  const stopLoops = useCallback(() => {
    if (schedulerIdRef.current !== null) {
      window.clearInterval(schedulerIdRef.current);
      schedulerIdRef.current = null;
    }
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    visualQueueRef.current = [];
    finishedSchedulingRef.current = false;
  }, []);

  useEffect(() => {
    if (!demoSoundEnabled) {
      audioEngine.stopAll();
    }
  }, [demoSoundEnabled]);

  // Reset cleanly when the song/notes sequence itself changes
  useEffect(() => {
    setIsPlaying(false);
    stopLoops();
    audioEngine.stopAll();
    setCurrentIndex(0);
    scheduleIdxRef.current = 0;
    beatCounterRef.current = 0;
  }, [notes, stopLoops]);

  const playSingleNoteManual = useCallback((note: ResolvedNote | undefined) => {
    if (!note) return;
    if (demoSoundRef.current && note.midi !== null && !note.outOfRange) {
      audioEngine.playNote(note.midi, 0.52, { articulation: articulationRef.current, monophonic: true });
    }
    onNotePlayedRef.current?.(note);
  }, []);

  const stepTo = useCallback(
    (idx: number, shouldPlaySound = true) => {
      if (notes.length === 0) return;
      const clamped = Math.max(0, Math.min(notes.length - 1, idx));
      setCurrentIndex(clamped);
      if (shouldPlaySound) {
        audioEngine.unlock();
        playSingleNoteManual(notes[clamped]);
      }
    },
    [notes, playSingleNoteManual]
  );

  const stepNext = useCallback(() => {
    if (notes.length === 0) return;
    audioEngine.unlock();
    const next = currentIndexRef.current + 1 < notes.length ? currentIndexRef.current + 1 : 0;
    setCurrentIndex(next);
    playSingleNoteManual(notes[next]);
  }, [notes, playSingleNoteManual]);

  const stepPrev = useCallback(() => {
    if (notes.length === 0) return;
    audioEngine.unlock();
    const prev = currentIndexRef.current - 1 >= 0 ? currentIndexRef.current - 1 : 0;
    setCurrentIndex(prev);
    playSingleNoteManual(notes[prev]);
  }, [notes, playSingleNoteManual]);

  const stop = useCallback(() => {
    setIsPlaying(false);
    stopLoops();
    audioEngine.stopAll();
  }, [stopLoops]);

  const togglePlay = useCallback(() => {
    audioEngine.unlock();
    setIsPlaying((prev) => {
      if (!prev) {
        const lr = loopRangeRef.current;
        let startIdx = currentIndexRef.current;
        if (lr.a !== null && lr.b !== null && (startIdx < lr.a || startIdx > lr.b)) {
          startIdx = lr.a;
        } else if (startIdx >= notesRef.current.length - 1) {
          startIdx = lr.a ?? 0;
        }
        setCurrentIndex(startIdx);
        scheduleIdxRef.current = startIdx;
        beatCounterRef.current = 0;
        finishedSchedulingRef.current = false;
        visualQueueRef.current = [];
        return true;
      } else {
        stopLoops();
        audioEngine.stopAll();
        return false;
      }
    });
  }, [stopLoops]);

  // Core Two-Clock Lookahead Engine (awaits AudioContext resume + real sample decode before Note 1!)
  useEffect(() => {
    if (!isPlaying || notes.length === 0) {
      stopLoops();
      return;
    }

    let cancelled = false;
    const LOOKAHEAD_SEC = 0.16; // Schedule 160ms ahead on hardware audio clock

    const startPlaybackLoops = () => {
      if (cancelled) return;
      const now = audioEngine.getCurrentTime();
      nextNoteAudioTimeRef.current = now + 0.05; // 50ms warm lead-in so Note 1 is rock-solid
      finishedSchedulingRef.current = false;
      visualQueueRef.current = [];

      const scheduleStep = () => {
        if (finishedSchedulingRef.current) return;
        const curTime = audioEngine.getCurrentTime();
        const list = notesRef.current;
        if (list.length === 0) return;

        while (!finishedSchedulingRef.current && nextNoteAudioTimeRef.current < curTime + LOOKAHEAD_SEC) {
          const idx = scheduleIdxRef.current;
          const note = list[idx];
          if (!note) {
            finishedSchedulingRef.current = true;
            break;
          }

          const secPerBeat = 60 / bpmRef.current;
          const durationSec = Math.max(0.05, note.beats * secPerBeat);
          const startAt = nextNoteAudioTimeRef.current;

          const lr = loopRangeRef.current;
          const hasLoop = lr.a !== null && lr.b !== null && lr.a <= lr.b;
          const loopStart = hasLoop ? lr.a! : 0;
          const loopEnd = hasLoop ? lr.b! : list.length - 1;

          const nextIdx = idx >= loopEnd ? (hasLoop ? loopStart : -1) : idx + 1;
          const nextNote = nextIdx >= 0 ? list[nextIdx] : null;
          const sameAsNext =
            nextNote !== null &&
            note.midi !== null &&
            nextNote.midi !== null &&
            nextNote.midi === note.midi;
          const breathChange =
            nextNote !== null &&
            note.breath !== null &&
            nextNote.breath !== null &&
            nextNote.breath !== note.breath;
          const slideChange =
            nextNote !== null &&
            note.midi !== null &&
            nextNote.midi !== null &&
            nextNote.slide !== note.slide;

          // Gentle, realistic human breath shading aligned to TRUE barline beats!
          const startBeatInBar = noteBeatInBarRef.current[idx] ?? 0;
          const endBeatInBar = startBeatInBar + note.beats;
          const isDownbeat = startBeatInBar < 0.02 || Boolean(note.barBefore);
          const isSecondaryStrong =
            beatsPerMeasureRef.current === 4 && Math.abs(startBeatInBar - 2) < 0.05;
          let dynVol = 0.43;
          if (isDownbeat) dynVol = 0.46;
          else if (isSecondaryStrong) dynVol = 0.44;
          else if (note.beats <= 0.3) dynVol = 0.41;

          // 1. Schedule exact harmonica-physics audio on hardware clock
          if (demoSoundRef.current && note.midi !== null && !note.outOfRange) {
            audioEngine.playNoteAt(note.midi, startAt, durationSec, {
              articulation: articulationRef.current,
              volume: dynVol,
              sameAsNext,
              breathChange,
              slideChange,
            });
          }

          // 2. Schedule sample-accurate metronome clicks locked to TRUE measure beats (pickup-aware!)
          if (metronomeRef.current) {
            const firstTickBeat = Math.ceil(startBeatInBar - 0.0001);
            for (let b = firstTickBeat; b < endBeatInBar - 0.0001; b += 1) {
              const tickTime = startAt + (b - startBeatInBar) * secPerBeat;
              const isAccent = b % beatsPerMeasureRef.current === 0;
              audioEngine.playMetronomeTickAt(tickTime, isAccent);
            }
          }
          beatCounterRef.current = endBeatInBar;

          // 3. Queue visual highlight event
          visualQueueRef.current.push({ index: idx, startAudioTime: startAt });

          // 4. Advance schedule pointer
          nextNoteAudioTimeRef.current = startAt + durationSec;

          if (idx >= loopEnd) {
            if (hasLoop) {
              scheduleIdxRef.current = loopStart;
              beatCounterRef.current = 0;
            } else {
              finishedSchedulingRef.current = true;
              visualQueueRef.current.push({
                index: idx,
                startAudioTime: nextNoteAudioTimeRef.current,
                stopAfter: true,
              });
            }
          } else {
            scheduleIdxRef.current = idx + 1;
          }
        }
      };

      const syncVisuals = () => {
        if (cancelled) return;
        const curTime = audioEngine.getCurrentTime();
        const q = visualQueueRef.current;

        let latestIdx: number | null = null;
        let shouldStop = false;

        while (q.length > 0 && q[0].startAudioTime <= curTime + 0.012) {
          const ev = q.shift()!;
          if (ev.stopAfter) {
            shouldStop = true;
          } else {
            latestIdx = ev.index;
          }
        }

        if (latestIdx !== null && latestIdx !== currentIndexRef.current) {
          setCurrentIndex(latestIdx);
          const note = notesRef.current[latestIdx];
          if (note) onNotePlayedRef.current?.(note);
        }

        if (shouldStop) {
          setIsPlaying(false);
          stopLoops();
          return;
        }

        rafIdRef.current = window.requestAnimationFrame(syncVisuals);
      };

      scheduleStep();
      schedulerIdRef.current = window.setInterval(scheduleStep, 25);
      rafIdRef.current = window.requestAnimationFrame(syncVisuals);
    };

    // Pre-decode opening notes of this song so Note 1 NEVER falls back to synth!
    const openingMidis = notes
      .slice(scheduleIdxRef.current, scheduleIdxRef.current + 16)
      .map((n) => n.midi)
      .filter((m): m is number => m !== null);

    void audioEngine.ensureReady(openingMidis).then(startPlaybackLoops);

    return () => {
      cancelled = true;
      stopLoops();
      audioEngine.stopAll();
    };
  }, [isPlaying, notes, stopLoops]);

  return {
    currentIndex,
    isPlaying,
    setCurrentIndex,
    togglePlay,
    stop,
    stepNext,
    stepPrev,
    stepTo,
  };
}

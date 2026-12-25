import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BreathDirection, MiddleCMode, Song } from '../types';
import { parseJianpuNotation } from '../engine/parser';
import { midiToNoteName, resolveTokensToNotes, selectBestHoleAction } from '../engine/harmonica';
import { audioEngine } from '../engine/audio';
import { MicrophonePitchListener, PitchDetectionResult } from '../engine/pitchDetector';
import { HarmonicaVisual } from './HarmonicaVisual';
import { useArtUrl } from '../engine/artAssets';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useViewportSize } from '../hooks/useViewportSize';
import {
  ChevronLeft,
  Flame,
  Hand,
  Lock,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';

interface ChartNote {
  idx: number;
  timeMs: number;
  durationMs: number;
  midi: number;
  hole: number;
  breath: BreathDirection;
  slide: boolean;
  jianpu: string;
  judgement: 'pending' | 'perfect' | 'great' | 'miss';
}

export interface RhythmScoreRecord {
  highScore: number;
  bestRank: string;
  bestAccuracy: number;
  bestCombo: number;
}

interface RhythmCascadeProps {
  allSongs: Song[];
  initialSongId?: string;
  middleCMode: MiddleCMode;
  onBack?: () => void;
  onEarnXp: (xp: number, triggerConfetti?: boolean) => void;
}

const LEAD_IN_MS = 1800; // Time before first note reaches judgement line
const LOOKAHEAD_MS = 2300; // Visible vertical falling window
const PERFECT_WINDOW_MS = 145;
const GREAT_WINDOW_MS = 290;
const MISS_AFTER_MS = 330;

function computeRank(accuracy: number): { rank: string; color: string } {
  if (accuracy >= 96) return { rank: 'S+', color: '#facc15' };
  if (accuracy >= 88) return { rank: 'S', color: '#f59e0b' };
  if (accuracy >= 75) return { rank: 'A', color: '#38bdf8' };
  if (accuracy >= 60) return { rank: 'B', color: '#34d399' };
  return { rank: 'C', color: '#94a3b8' };
}

export const RhythmCascade: React.FC<RhythmCascadeProps> = ({
  allSongs,
  initialSongId,
  middleCMode,
  onBack,
  onEarnXp,
}) => {
  const vp = useViewportSize();
  const isPhoneLand = vp.tier === 'phone-landscape';

  const [records, setRecords] = useLocalStorage<Record<string, RhythmScoreRecord>>(
    'harmonica_rhythm_scores_v1',
    {}
  );
  const bgRhythmUrl = useArtUrl('bgRhythm');

  const [selectedSongId, setSelectedSongId] = useState<string>(
    () => initialSongId || allSongs.find((s) => s.id === 'twinkle-star')?.id || allSongs[0].id
  );
  const [speedMult, setSpeedMult] = useState<0.75 | 1 | 1.25>(1);
  const [inputMode, setInputMode] = useState<'touch' | 'mic'>('touch');
  const [guideBeatOn, setGuideBeatOn] = useState(true);
  const [micSensitivity, setMicSensitivity] = useState(0.014);
  const [manualSlide, setManualSlide] = useState(false);

  const [phase, setPhase] = useState<'select' | 'playing' | 'paused' | 'result'>('select');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [perfectCount, setPerfectCount] = useState(0);
  const [greatCount, setGreatCount] = useState(0);
  const [missCount, setMissCount] = useState(0);
  const [lastJudge, setLastJudge] = useState<{ id: number; label: string; color: string; hole: number } | null>(null);
  const [laneFlash, setLaneFlash] = useState<{ hole: number; color: string; id: number } | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [micPitch, setMicPitch] = useState<PitchDetectionResult | null>(null);

  const song = useMemo(
    () => allSongs.find((s) => s.id === selectedSongId) || allSongs[0],
    [allSongs, selectedSongId]
  );

  // Build falling-note chart from the selected song's real notation & BPM!
  const baseChart = useMemo<ChartNote[]>(() => {
    const { tokens } = parseJianpuNotation(song.notation);
    const resolved = resolveTokensToNotes(tokens, {
      transposeSemitones: 0,
      middleCMode,
      modelId: '12-hole-c',
    });
    const msPerBeat = (60 / Math.max(40, song.bpm * speedMult)) * 1000;
    let cursorMs = LEAD_IN_MS;
    const out: ChartNote[] = [];
    resolved.forEach((n) => {
      const durMs = n.beats * msPerBeat;
      if (n.midi !== null && n.hole !== null && n.breath !== null) {
        out.push({
          idx: out.length,
          timeMs: cursorMs,
          durationMs: durMs,
          midi: n.midi,
          hole: n.hole,
          breath: n.breath,
          slide: n.slide,
          jianpu: n.jianpuDisplay,
          judgement: 'pending',
        });
      }
      cursorMs += durMs;
    });
    return out;
  }, [song.notation, song.bpm, speedMult, middleCMode]);

  const totalSongMs = useMemo(() => {
    if (baseChart.length === 0) return 5000;
    const last = baseChart[baseChart.length - 1];
    return last.timeMs + Math.max(800, last.durationMs) + 700;
  }, [baseChart]);

  // Mutable live chart refs for silky 60fps loop
  const chartRef = useRef<ChartNote[]>([]);
  const startPerfRef = useRef<number>(0);
  const pausedElapsedRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastBeatIndexRef = useRef<number>(-1);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const perfectRef = useRef(0);
  const greatRef = useRef(0);
  const missRef = useRef(0);
  const rewardClaimedRef = useRef(false);
  const micListenerRef = useRef<MicrophonePitchListener | null>(null);
  const micLastHitIdxRef = useRef<number>(-1);

  const stopMic = useCallback(() => {
    micListenerRef.current?.stop();
    micListenerRef.current = null;
    setMicPitch(null);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      stopMic();
    };
  }, [stopMic]);

  useEffect(() => {
    micListenerRef.current?.setMinRms(micSensitivity);
  }, [micSensitivity]);

  const handleToggleInputMode = async (mode: 'touch' | 'mic') => {
    setMicError(null);
    if (mode === 'touch') {
      stopMic();
      setInputMode('touch');
      return;
    }
    try {
      const listener = new MicrophonePitchListener();
      micListenerRef.current = listener;
      await listener.start((res) => setMicPitch(res), { minRms: micSensitivity });
      setInputMode('mic');
    } catch {
      setMicError('未获得麦克风权限，请在浏览器或系统权限里允许麦克风');
      setInputMode('touch');
    }
  };

  const finishSong = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setPhase('result');
    if (rewardClaimedRef.current) return;
    rewardClaimedRef.current = true;

    const totalNotes = Math.max(1, chartRef.current.length);
    const hitScore = perfectRef.current + greatRef.current * 0.75;
    const accuracy = Math.round((hitScore / totalNotes) * 100);
    const { rank } = computeRank(accuracy);
    const earnedXp = Math.max(15, Math.round(accuracy * 0.9 + maxComboRef.current * 1.5));

    audioEngine.playSfx('victory');
    onEarnXp(earnedXp, accuracy >= 75);

    setRecords((prev) => {
      const old = prev[song.id];
      return {
        ...prev,
        [song.id]: {
          highScore: Math.max(old?.highScore || 0, scoreRef.current),
          bestRank: old && old.highScore > scoreRef.current ? old.bestRank : rank,
          bestAccuracy: Math.max(old?.bestAccuracy || 0, accuracy),
          bestCombo: Math.max(old?.bestCombo || 0, maxComboRef.current),
        },
      };
    });
  }, [onEarnXp, setRecords, song.id]);

  const startGame = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playSfx('click');
    chartRef.current = baseChart.map((n) => ({ ...n, judgement: 'pending' }));
    scoreRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    perfectRef.current = 0;
    greatRef.current = 0;
    missRef.current = 0;
    lastBeatIndexRef.current = -1;
    micLastHitIdxRef.current = -1;
    rewardClaimedRef.current = false;

    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setPerfectCount(0);
    setGreatCount(0);
    setMissCount(0);
    setLastJudge(null);
    setManualSlide(false);
    setElapsedMs(0);
    pausedElapsedRef.current = 0;
    startPerfRef.current = performance.now();
    setPhase('playing');
  }, [baseChart]);

  // 60fps Game Loop (advances notes, marks misses, fires subtle beat tick)
  useEffect(() => {
    if (phase !== 'playing') return;
    const msPerBeat = (60 / Math.max(40, song.bpm * speedMult)) * 1000;
    const beatsPerBar = song.timeSignature === '3/4' ? 3 : song.timeSignature === '2/4' ? 2 : 4;

    const frame = () => {
      const nowElapsed = performance.now() - startPerfRef.current;
      setElapsedMs(nowElapsed);

      // Gentle guide metronome tick
      if (guideBeatOn) {
        const beatIdx = Math.floor(nowElapsed / msPerBeat);
        if (beatIdx > lastBeatIndexRef.current) {
          lastBeatIndexRef.current = beatIdx;
          audioEngine.playMetronomeTick(beatIdx % beatsPerBar === 0);
        }
      }

      // Check overdue notes -> MISS
      let missedNow = false;
      for (let i = 0; i < chartRef.current.length; i++) {
        const n = chartRef.current[i];
        if (n.judgement === 'pending' && nowElapsed - n.timeMs > MISS_AFTER_MS) {
          n.judgement = 'miss';
          missRef.current += 1;
          comboRef.current = 0;
          missedNow = true;
          setLastJudge({ id: nowElapsed + i, label: 'MISS', color: '#ef4444', hole: n.hole });
        }
      }
      if (missedNow) {
        setMissCount(missRef.current);
        setCombo(0);
      }

      if (nowElapsed >= totalSongMs) {
        finishSong();
        return;
      }

      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [phase, song.bpm, song.timeSignature, speedMult, guideBeatOn, totalSongMs, finishSong]);

  // Judge a player's note input (works identically for Touch AND Live Mic!)
  const evaluateInput = useCallback(
    (midi: number, tappedHole?: number) => {
      if (phase !== 'playing') return;
      const nowElapsed = performance.now() - startPerfRef.current;

      // Find nearest pending note matching MIDI within the judgement window
      let bestNote: ChartNote | null = null;
      let bestDiff = Infinity;
      for (let i = 0; i < chartRef.current.length; i++) {
        const n = chartRef.current[i];
        if (n.judgement !== 'pending') continue;
        const diff = Math.abs(nowElapsed - n.timeMs);
        if (diff <= GREAT_WINDOW_MS && n.midi === midi && diff < bestDiff) {
          bestDiff = diff;
          bestNote = n;
        }
      }

      if (!bestNote) return;

      const isPerfect = bestDiff <= PERFECT_WINDOW_MS;
      bestNote.judgement = isPerfect ? 'perfect' : 'great';
      const feverMult = comboRef.current >= 8 ? 2 : 1;
      const pts = (isPerfect ? 100 : 60) * feverMult;

      scoreRef.current += pts;
      comboRef.current += 1;
      maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
      if (isPerfect) perfectRef.current += 1;
      else greatRef.current += 1;

      setScore(scoreRef.current);
      setCombo(comboRef.current);
      setMaxCombo(maxComboRef.current);
      setPerfectCount(perfectRef.current);
      setGreatCount(greatRef.current);

      const label = isPerfect
        ? feverMult > 1
          ? 'FEVER PERFECT!'
          : 'PERFECT!'
        : 'GREAT';
      const color = isPerfect ? (feverMult > 1 ? '#facc15' : '#38bdf8') : '#34d399';
      setLastJudge({ id: nowElapsed, label, color, hole: bestNote.hole });
      setLaneFlash({ hole: tappedHole || bestNote.hole, color, id: nowElapsed });
    },
    [phase]
  );

  // Live Microphone auto-hit inside Rhythm Cascade!
  useEffect(() => {
    if (inputMode !== 'mic' || phase !== 'playing' || !micPitch?.midi) return;
    if (Math.abs(micPitch.centsOff) > 40) return;

    const nowElapsed = performance.now() - startPerfRef.current;
    for (let i = 0; i < chartRef.current.length; i++) {
      const n = chartRef.current[i];
      if (n.judgement !== 'pending') continue;
      const diff = Math.abs(nowElapsed - n.timeMs);
      if (diff <= GREAT_WINDOW_MS && n.midi === micPitch.midi && micLastHitIdxRef.current !== n.idx) {
        micLastHitIdxRef.current = n.idx;
        evaluateInput(micPitch.midi, n.hole);
        break;
      }
    }
  }, [inputMode, phase, micPitch, evaluateInput]);

  const isFever = combo >= 8;
  const visibleNotes = useMemo(() => {
    if (phase !== 'playing' && phase !== 'paused') return [];
    return chartRef.current.filter(
      (n) =>
        n.judgement === 'pending' &&
        n.timeMs - elapsedMs <= LOOKAHEAD_MS &&
        n.timeMs + n.durationMs - elapsedMs >= -260
    );
  }, [phase, elapsedMs]);

  const nextUpcomingNote = useMemo(() => {
    if (phase !== 'playing') return null;
    return chartRef.current.find((n) => n.judgement === 'pending' && n.timeMs - elapsedMs > -200) || null;
  }, [phase, elapsedMs]);

  const micHole = useMemo(() => {
    if (inputMode !== 'mic' || !micPitch?.midi) return null;
    return selectBestHoleAction(micPitch.midi, null, null, '12-hole-c').action;
  }, [inputMode, micPitch?.midi]);

  // === SONG SELECTOR SCREEN (1-Screen Fit!) ===
  if (phase === 'select') {
    const quickSongs = allSongs.slice(0, 24);
    const curRec = records[song.id];
    return (
      <div className="viewport-fit-height flex flex-col justify-between gap-2 animate-pop-in">
        {/* Top Bar */}
        <div
          className="hero-banner staff-bg-pattern rounded-2xl px-3.5 py-2.5 shrink-0 flex items-center justify-between gap-2"
          style={{ background: 'linear-gradient(135deg, #102542 0%, #24194a 55%, #3a1c3b 100%)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={() => {
                  stopMic();
                  onBack();
                }}
                className="inline-flex items-center gap-0.5 rounded-xl bg-white/15 px-2.5 py-1 text-xs font-bold text-white cursor-pointer shrink-0 whitespace-nowrap"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> 街机厅
              </button>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-sky-300 shrink-0" />
                <h1 className="text-sm sm:text-base font-extrabold truncate">
                  音符瀑布 · 12 孔节奏音游
                </h1>
              </div>
              <p className="mobile-land-hide text-[11px] text-white/80 truncate mt-0.5">
                音符沿 12 孔轨道踩节拍下落，到达判定线吹响或点击打出 PERFECT 与 FEVER 狂热双倍分！
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="inline-flex rounded-full bg-black/30 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => void handleToggleInputMode('touch')}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: inputMode === 'touch' ? '#ffffff' : 'transparent',
                  color: inputMode === 'touch' ? '#111827' : '#e5e7eb',
                }}
              >
                <Hand className="h-3 w-3" /> 触屏
              </button>
              <button
                type="button"
                onClick={() => void handleToggleInputMode('mic')}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: inputMode === 'mic' ? '#10b981' : 'transparent',
                  color: '#ffffff',
                }}
              >
                <Mic className="h-3 w-3" /> 麦克风真吹
              </button>
            </div>
          </div>
        </div>

        {micError && (
          <div className="rounded-xl px-3 py-1 text-xs font-semibold shrink-0" style={{ backgroundColor: 'var(--draw-bg)', color: 'var(--draw-color)' }}>
            {micError}
          </div>
        )}

        {/* Selected Song Launch Card + Quick Song Grid */}
        <div className="flex-1 min-h-0 lg:max-h-[480px] lg:my-auto grid grid-cols-1 sm:grid-cols-12 gap-2.5 lg:gap-4">
          {/* Left: Selected Song & Speed / Start */}
          <div className="sm:col-span-5 studio-card rounded-2xl p-3.5 lg:p-5 flex flex-col justify-between gap-2.5">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
                已选打谱曲目 · {baseChart.length} 音符
              </span>
              <h2 className="font-music-serif text-base sm:text-xl lg:text-2xl font-extrabold truncate">
                《{song.title}》
              </h2>
              <p className="text-[11px] sm:text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                {song.composer || '经典名曲'} · 原速 {song.bpm} BPM · {song.timeSignature}
              </p>
              {curRec ? (
                <div className="inline-flex items-center gap-2 rounded-xl px-2.5 py-1 text-[11px] font-bold" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <span style={{ color: 'var(--accent-text)' }}>最高 {curRec.bestRank}</span>
                  <span>·</span>
                  <span className="tabular-nums">{curRec.highScore} 分</span>
                  <span>·</span>
                  <span className="tabular-nums">{curRec.bestCombo} 连击</span>
                </div>
              ) : (
                <div className="hidden lg:inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[11px] font-semibold" style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-muted)' }}>
                  尚未留下打谱记录，快来冲击首个 S+ 段位！
                </div>
              )}

              <div className="hidden lg:grid grid-cols-2 gap-2 pt-2">
                <div className="studio-inset rounded-xl p-2.5">
                  <div className="text-[10px] font-bold" style={{ color: 'var(--blow-color)' }}>判定规则</div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    音符踩线吹响拿 <strong>PERFECT</strong>，8 连触发双倍 <strong>FEVER</strong>
                  </div>
                </div>
                <div className="studio-inset rounded-xl p-2.5">
                  <div className="text-[10px] font-bold" style={{ color: 'var(--slide-color)' }}>颜色提示</div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    蓝条=吹气 · 红条=吸气 · 橙锁=按住右侧推键
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>下落速度</span>
                <div className="inline-flex gap-1">
                  {([0.75, 1, 1.25] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpeedMult(sp)}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer tabular-nums"
                      style={{
                        backgroundColor: speedMult === sp ? 'var(--accent)' : 'var(--bg-elevated)',
                        color: speedMult === sp ? 'var(--accent-fg)' : 'var(--text-secondary)',
                      }}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={startGame}
                className="btn-primary w-full inline-flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-sm font-extrabold cursor-pointer active:scale-[0.98]"
              >
                <Play className="h-4 w-4" /> 开始打谱！
              </button>
            </div>
          </div>

          {/* Right: Quick Pick from All 63 Songs */}
          <div className="sm:col-span-7 studio-card rounded-2xl p-3 flex flex-col gap-2 min-h-0">
            <div className="flex items-center justify-between text-xs font-bold shrink-0">
              <span>选择挑战曲目（共 {allSongs.length} 首）</span>
              <select
                value={selectedSongId}
                onChange={(e) => setSelectedSongId(e.target.value)}
                className="studio-inset rounded-lg px-2 py-1 text-[11px] font-semibold max-w-[180px]"
              >
                {allSongs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.bpm} BPM)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto slim-scroll grid grid-cols-2 lg:grid-cols-3 gap-1.5 pr-0.5 content-start">
              {quickSongs.map((s) => {
                const active = s.id === song.id;
                const rec = records[s.id];
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSongId(s.id)}
                    className="rounded-xl px-2.5 py-2 text-left transition-all cursor-pointer flex items-center justify-between gap-1"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      border: `1px solid ${active ? 'var(--accent)' : 'var(--border-color)'}`,
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold truncate">{s.title}</div>
                      <div className="text-[9px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {s.bpm} BPM
                      </div>
                    </div>
                    {rec && (
                      <span className="rounded px-1.5 py-0.5 text-[9px] font-extrabold shrink-0" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>
                        {rec.bestRank}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // === ACTIVE RHYTHM CASCADE STAGE (1-Screen Fit!) ===
  const progressPct = Math.min(100, Math.max(0, (elapsedMs / totalSongMs) * 100));
  const totalCount = Math.max(1, chartRef.current.length);
  const finalAcc = Math.round(((perfectCount + greatCount * 0.75) / totalCount) * 100);
  const rankInfo = computeRank(finalAcc);

  return (
    <div className="relative viewport-fit-height flex flex-col justify-between gap-1.5 sm:gap-2 animate-pop-in">
      {/* Compact Rhythm HUD */}
      <div className="studio-card mobile-land-card-pad shrink-0 rounded-2xl px-3 py-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
              setPhase('select');
            }}
            className="studio-inset inline-flex items-center gap-0.5 rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> 选歌
          </button>
          <span className="font-music-serif text-xs sm:text-sm font-bold truncate max-w-[130px]">
            {song.title}
          </span>
          <span className="text-xs sm:text-sm font-extrabold tabular-nums whitespace-nowrap" style={{ color: 'var(--accent-text)' }}>
            {score.toLocaleString()} 分
          </span>
          {combo >= 2 && (
            <span
              className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums whitespace-nowrap shrink-0"
              style={{
                background: isFever ? 'linear-gradient(90deg,#f59e0b,#ec4899)' : 'var(--accent-soft)',
                color: isFever ? '#ffffff' : 'var(--accent-text)',
              }}
            >
              <Flame className="h-3 w-3" /> {combo} {isFever ? 'FEVER ×2' : 'COMBO'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {inputMode === 'mic' && (
            <div className="hidden sm:flex items-center gap-1 text-[10px] rounded-full px-2 py-0.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              <span style={{ color: 'var(--text-muted)' }}>灵敏度</span>
              <input
                type="range"
                min={0.006}
                max={0.032}
                step={0.002}
                value={0.038 - micSensitivity}
                onChange={(e) => setMicSensitivity(0.038 - Number(e.target.value))}
                className="w-14 accent-emerald-400"
                title="调整麦克风收音灵敏度"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => setGuideBeatOn((v) => !v)}
            className="studio-inset flex h-7 w-7 items-center justify-center rounded-full cursor-pointer"
            title={guideBeatOn ? '关闭节拍提示音' : '开启节拍提示音'}
          >
            {guideBeatOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 opacity-60" />}
          </button>

          <button
            type="button"
            onClick={() => {
              if (phase === 'playing') {
                pausedElapsedRef.current = performance.now() - startPerfRef.current;
                setPhase('paused');
              } else if (phase === 'paused') {
                startPerfRef.current = performance.now() - pausedElapsedRef.current;
                setPhase('playing');
              }
            }}
            className="btn-primary inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap"
          >
            {phase === 'playing' ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            <span>{phase === 'playing' ? '暂停' : '继续'}</span>
          </button>

          <button
            type="button"
            onClick={startGame}
            className="studio-inset flex h-7 w-7 items-center justify-center rounded-full cursor-pointer"
            title="重来"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 12-LANE FALLING NOTE WATERFALL (Aligned directly over the 12 Harmonica Holes!) */}
      <div
        className={`relative flex-1 min-h-[145px] rounded-2xl overflow-hidden border select-none transition-shadow ${
          isFever ? 'ring-2 ring-amber-400/75' : ''
        }`}
        style={{
          background: isFever
            ? 'linear-gradient(180deg, #1b1035 0%, #2a1438 65%, #3b1c2a 100%)'
            : 'linear-gradient(180deg, #0b0e18 0%, #121728 70%, #1a1822 100%)',
          borderColor: isFever ? '#f59e0b' : 'var(--border-strong)',
        }}
      >
        {bgRhythmUrl && (
          <img
            src={bgRhythmUrl}
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
          />
        )}
        {/* Top Song Progress Line */}
        <div className="absolute inset-x-0 top-0 h-1 bg-white/10 z-20">
          <div
            className="h-full transition-all duration-100"
            style={{
              width: `${progressPct}%`,
              background: isFever ? 'linear-gradient(90deg,#facc15,#ec4899)' : 'var(--accent)',
            }}
          />
        </div>

        {/* Floating Judgement Banner (PERFECT / GREAT / MISS) */}
        {lastJudge && (
          <div
            key={lastJudge.id}
            className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-30 text-sm sm:text-lg font-black tracking-wider drop-shadow animate-pop-in whitespace-nowrap"
            style={{ color: lastJudge.color }}
          >
            {lastJudge.label}
          </div>
        )}

        {/* Live Mic Status Pill */}
        {inputMode === 'mic' && (
          <div className="pointer-events-none absolute top-2 right-2.5 z-20 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-400/30">
            🎙️ {micPitch?.midi ? `${midiToNoteName(micPitch.midi)} (${micHole ? `${micHole.hole}${micHole.breath === 'blow' ? '吹' : '吸'}` : ''})` : '听音中...'}
          </div>
        )}

        {/* 12 Vertical Lanes (Match HarmonicaVisual width minus slide button gutter on right!) */}
        <div className="relative h-full w-full flex">
          <div className="flex-1 relative grid grid-cols-12 h-full px-1.5 sm:px-2">
            {Array.from({ length: 12 }, (_, idx) => {
              const holeNum = idx + 1;
              const isFlashing = laneFlash && laneFlash.hole === holeNum;
              const isMid = holeNum >= 5 && holeNum <= 8;
              return (
                <div
                  key={holeNum}
                  className="relative h-full border-r border-white/6 last:border-r-0"
                  style={{
                    backgroundColor: isFlashing
                      ? `${laneFlash.color}22`
                      : isMid
                        ? 'rgba(216,162,74,0.035)'
                        : 'transparent',
                  }}
                >
                  <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] font-bold text-white/30 tabular-nums">
                    {holeNum}
                  </span>
                </div>
              );
            })}

            {/* Glowing Horizontal Judgement Line at bottom 12% */}
            <div
              className="pointer-events-none absolute inset-x-1.5 bottom-[12%] h-1 rounded-full z-10"
              style={{
                background: isFever
                  ? 'linear-gradient(90deg, #f59e0b, #ec4899, #38bdf8)'
                  : 'linear-gradient(90deg, rgba(56,189,248,0.6), rgba(216,162,74,0.95), rgba(251,113,133,0.6))',
                boxShadow: isFever ? '0 0 14px rgba(245,158,11,0.8)' : '0 0 10px rgba(216,162,74,0.55)',
              }}
            />

            {/* Falling Note Tiles */}
            {visibleNotes.map((n) => {
              const dt = n.timeMs - elapsedMs; // 0 = right on judgement line!
              const pctFromTop = 88 - (dt / LOOKAHEAD_MS) * 88;
              const tileHeightPct = Math.min(34, Math.max(12, (n.durationMs / LOOKAHEAD_MS) * 62));
              const leftPct = ((n.hole - 1) / 12) * 100;
              const widthPct = 100 / 12;
              const bg = n.slide
                ? 'linear-gradient(180deg,#f59e0b,#d97706)'
                : n.breath === 'blow'
                  ? 'linear-gradient(180deg,#38bdf8,#0284c7)'
                  : 'linear-gradient(180deg,#fb7185,#e11d48)';

              return (
                <div
                  key={n.idx}
                  className="pointer-events-none absolute z-20 px-[2px]"
                  style={{
                    left: `${leftPct}%`,
                    width: `${widthPct}%`,
                    top: `${pctFromTop - tileHeightPct}%`,
                    height: `${tileHeightPct}%`,
                  }}
                >
                  <div
                    className="w-full h-full rounded-lg flex flex-col items-center justify-end pb-0.5 text-white font-extrabold shadow-md"
                    style={{
                      background: bg,
                      border: n.slide ? '1.5px solid #fef08a' : '1px solid rgba(255,255,255,0.35)',
                      boxShadow: n.slide ? '0 0 10px rgba(245,158,11,0.75)' : '0 2px 8px rgba(0,0,0,0.45)',
                    }}
                  >
                    <span className="text-[9px] sm:text-[10px] leading-none flex items-center gap-0.5">
                      {n.slide && <Lock className="h-2.5 w-2.5 shrink-0" />}
                      {n.jianpu}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Slide Cue Column (Aligned above Slide Button!) */}
          <div className="w-[54px] sm:w-[66px] shrink-0 border-l border-white/10 flex flex-col items-center justify-center p-1 text-center">
            {nextUpcomingNote?.slide ? (
              <div className="rounded-xl px-1.5 py-2 bg-amber-500/25 border border-amber-400 text-amber-300 animate-pulse space-y-0.5">
                <Lock className="h-3.5 w-3.5 mx-auto" />
                <div className="text-[9px] font-extrabold leading-tight">按推键</div>
              </div>
            ) : (
              <span className="text-[9px] text-white/30 font-semibold leading-tight">
                {isPhoneLand ? '推键区' : '变音推键区'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM 12-HOLE INTERACTIVE HARMONICA */}
      <div className="studio-card mobile-land-harmonica-pad shrink-0 rounded-2xl p-2 sm:p-2.5">
        <HarmonicaVisual
          activeHole={
            inputMode === 'mic'
              ? micHole?.hole ?? null
              : nextUpcomingNote?.hole ?? null
          }
          activeBreath={
            inputMode === 'mic'
              ? micHole?.breath ?? null
              : nextUpcomingNote?.breath ?? null
          }
          activeSlide={inputMode === 'mic' ? micHole?.slide ?? false : false}
          manualSlide={manualSlide}
          onManualSlideChange={setManualSlide}
          onManualPlay={(hole, _breath, _slide, midi) => evaluateInput(midi, hole)}
          middleCMode={middleCMode}
          compact
          interactive
        />
      </div>

      {/* RESULT RANK MODAL */}
      {phase === 'result' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div
            className="w-full max-w-md rounded-3xl p-5 space-y-4 text-center animate-pop-in"
            style={{
              backgroundColor: 'var(--bg-card-solid)',
              border: '1px solid var(--border-strong)',
              boxShadow: '0 24px 60px rgba(0,0,0,0.5)',
            }}
          >
            <div className="space-y-1">
              <div className="text-4xl font-black tracking-tight" style={{ color: rankInfo.color }}>
                {rankInfo.rank}
              </div>
              <h2 className="font-music-serif text-lg font-extrabold">《{song.title}》演出结算</h2>
              <p className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                得分 {score.toLocaleString()} · 准确率 {finalAcc}% · 最高 {maxCombo} 连击
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="studio-inset rounded-2xl p-2">
                <div className="text-[10px] text-sky-400 font-bold">PERFECT</div>
                <div className="text-lg font-extrabold tabular-nums">{perfectCount}</div>
              </div>
              <div className="studio-inset rounded-2xl p-2">
                <div className="text-[10px] text-emerald-400 font-bold">GREAT</div>
                <div className="text-lg font-extrabold tabular-nums">{greatCount}</div>
              </div>
              <div className="studio-inset rounded-2xl p-2">
                <div className="text-[10px] text-rose-400 font-bold">MISS</div>
                <div className="text-lg font-extrabold tabular-nums">{missCount}</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={startGame}
                className="btn-primary flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-bold cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5" /> 再打一遍
              </button>
              <button
                type="button"
                onClick={() => setPhase('select')}
                className="studio-inset flex-1 inline-flex items-center justify-center gap-1 rounded-2xl py-2.5 text-xs font-bold cursor-pointer"
              >
                <Trophy className="h-3.5 w-3.5" /> 换首打谱
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArticulationMode,
  MiddleCMode,
  ScoreViewMode,
  Song,
  SoundTimbre,
} from '../types';
import { parseJianpuNotation } from '../engine/parser';
import {
  getKeyById,
  MAJOR_KEYS,
  midiToNoteName,
  resolveTokensToNotes,
  selectBestHoleAction,
} from '../engine/harmonica';
import { MicrophonePitchListener, PitchDetectionResult } from '../engine/pitchDetector';
import { usePracticePlayer } from '../hooks/usePracticePlayer';
import { HarmonicaVisual, JianpuPitchGlyph } from './HarmonicaVisual';
import { DualScoreView } from './DualScoreView';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Library,
  Lock,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sliders,
  Smartphone,
  Timer,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';

function formatPlainDuration(beats: number): string {
  if (beats >= 3.75) return '超长音(数4下)';
  if (beats >= 2.75) return '长音(数3下)';
  if (beats >= 1.75) return '拉长(数2下)';
  if (beats >= 1.25) return '稍长(1下半)';
  if (beats >= 0.8) return '正常(数1下)';
  if (beats >= 0.4) return '轻快(半下)';
  return '飞快(1/4下)';
}

interface PracticeStageProps {
  song: Song;
  middleCMode: MiddleCMode;
  defaultArticulation: ArticulationMode;
  soundTimbre: SoundTimbre;
  onSoundTimbreChange: (timbre: SoundTimbre) => void;
  isMastered: boolean;
  onToggleMastered: () => void;
  onNotePracticed?: () => void;
  onOpenLibrary: () => void;
  onOpenTheory: () => void;
  onOpenSettings: () => void;
}

export const PracticeStage: React.FC<PracticeStageProps> = ({
  song,
  middleCMode,
  defaultArticulation,
  soundTimbre,
  onSoundTimbreChange,
  isMastered,
  onToggleMastered,
  onNotePracticed,
  onOpenLibrary,
  onOpenTheory,
}) => {
  const [bpm, setBpm] = useState(song.bpm);
  const [selectedKeyId, setSelectedKeyId] = useState(song.defaultKeyId || 'C');
  const [scoreViewMode, setScoreViewMode] = useState<ScoreViewMode>('dual');
  const [metronomeEnabled, setMetronomeEnabled] = useState(false);
  const [demoSoundEnabled, setDemoSoundEnabled] = useState(true);
  const [articulation, setArticulation] = useState<ArticulationMode>(defaultArticulation);
  const [controlsExpanded, setControlsExpanded] = useState(false);
  const [landscapeFocus, setLandscapeFocus] = useState(false);
  const [dismissRotateTip, setDismissRotateTip] = useState(false);
  const [loopRange, setLoopRange] = useState<{ a: number | null; b: number | null }>({
    a: null,
    b: null,
  });

  // Live local microphone pitch detection
  const [micActive, setMicActive] = useState(false);
  const [micWaitAdvance, setMicWaitAdvance] = useState(true);
  const [micError, setMicError] = useState<string | null>(null);
  const [micPitch, setMicPitch] = useState<PitchDetectionResult | null>(null);
  const micListenerRef = useRef<MicrophonePitchListener | null>(null);
  const micHitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setArticulation(defaultArticulation);
  }, [defaultArticulation]);

  useEffect(() => {
    setBpm(song.bpm);
    setSelectedKeyId(song.defaultKeyId || 'C');
    setLoopRange({ a: null, b: null });
  }, [song.id, song.bpm, song.defaultKeyId]);

  useEffect(() => {
    return () => {
      micListenerRef.current?.stop();
    };
  }, []);

  const toggleMicListen = async () => {
    setMicError(null);
    if (micActive) {
      micListenerRef.current?.stop();
      setMicActive(false);
      setMicPitch(null);
      setDemoSoundEnabled(true);
      return;
    }
    try {
      const listener = new MicrophonePitchListener();
      micListenerRef.current = listener;
      await listener.start((res) => {
        setMicPitch(res);
      });
      // Automatically mute built-in synth demo sound when mic turns on so it never fights the user's real harmonica!
      setDemoSoundEnabled(false);
      setMicActive(true);
    } catch {
      setMicError('未获得麦克风权限，请在浏览器地址栏允许麦克风后重试');
      setMicActive(false);
    }
  };

  const toggleLandscapeFocus = async () => {
    const next = !landscapeFocus;
    setLandscapeFocus(next);
    try {
      if (next) {
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
        }
        const orient = screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
        if (orient?.lock) await orient.lock('landscape');
      } else {
        const orient = screen.orientation as unknown as { unlock?: () => void };
        if (orient?.unlock) orient.unlock();
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      }
    } catch {
      // ignore if browser disallows programmatic orientation lock
    }
  };

  const activeKey = useMemo(() => getKeyById(selectedKeyId), [selectedKeyId]);

  const resolvedNotes = useMemo(() => {
    const { tokens } = parseJianpuNotation(song.notation);
    return resolveTokensToNotes(tokens, {
      transposeSemitones: activeKey.semitoneOffset,
      middleCMode,
      modelId: '12-hole-c',
      preferFlat: activeKey.accidentalsCount < 0,
    });
  }, [song.notation, activeKey, middleCMode]);

  const player = usePracticePlayer({
    notes: resolvedNotes,
    bpm,
    timeSignature: song.timeSignature,
    metronomeEnabled,
    demoSoundEnabled,
    articulation,
    loopRange,
    onNotePlayed: () => onNotePracticed?.(),
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        player.togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        player.stepNext();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        player.stepPrev();
      } else if (e.code === 'Escape') {
        setControlsExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [player]);

  const currentNote = resolvedNotes[player.currentIndex] || null;
  const hasActiveLoop =
    loopRange.a !== null && loopRange.b !== null && loopRange.a <= loopRange.b;

  // Map live mic pitch to harmonica hole + match status against current note
  const micDetectedHole = useMemo(() => {
    if (!micActive || !micPitch?.midi) return null;
    const { action } = selectBestHoleAction(micPitch.midi, null, null, '12-hole-c');
    return action;
  }, [micActive, micPitch?.midi]);

  const isMicHit =
    micActive &&
    currentNote?.midi !== null &&
    micPitch?.midi !== null &&
    micPitch?.midi === currentNote?.midi &&
    Math.abs(micPitch.centsOff) <= 35;

  // Waiting Mode: when mic is active (and not auto-playing), hitting the right note cleanly advances to the next note!
  useEffect(() => {
    if (!micActive || !micWaitAdvance || player.isPlaying) {
      if (micHitTimerRef.current !== null) {
        window.clearTimeout(micHitTimerRef.current);
        micHitTimerRef.current = null;
      }
      return;
    }

    // If current note is a rest, gently step past it after a short pause so the player isn't stuck on a rest
    if (currentNote && currentNote.midi === null) {
      micHitTimerRef.current = window.setTimeout(() => {
        if (player.currentIndex + 1 < resolvedNotes.length) {
          player.stepTo(player.currentIndex + 1, false);
        }
      }, 420);
      return () => {
        if (micHitTimerRef.current !== null) window.clearTimeout(micHitTimerRef.current);
      };
    }

    if (isMicHit) {
      if (micHitTimerRef.current === null) {
        micHitTimerRef.current = window.setTimeout(() => {
          micHitTimerRef.current = null;
          onNotePracticed?.();
          if (player.currentIndex + 1 < resolvedNotes.length) {
            player.stepTo(player.currentIndex + 1, false);
          }
        }, 180);
      }
    } else if (micHitTimerRef.current !== null) {
      window.clearTimeout(micHitTimerRef.current);
      micHitTimerRef.current = null;
    }

    return () => {
      if (micHitTimerRef.current !== null) {
        window.clearTimeout(micHitTimerRef.current);
        micHitTimerRef.current = null;
      }
    };
  }, [micActive, micWaitAdvance, isMicHit, player.isPlaying, player.currentIndex, currentNote, resolvedNotes.length]);

  const setLoopA = () => {
    const idx = player.currentIndex;
    setLoopRange((prev) => ({
      a: idx,
      b: prev.b !== null && prev.b >= idx ? prev.b : null,
    }));
  };

  const setLoopB = () => {
    const idx = player.currentIndex;
    setLoopRange((prev) => {
      if (prev.a === null) return { a: 0, b: idx };
      if (idx < prev.a) return { a: idx, b: prev.a };
      return { a: prev.a, b: idx };
    });
  };

  return (
    <div className="relative flex flex-col justify-between gap-1.5 sm:gap-2 viewport-fit-height animate-pop-in">
      {/* Gentle Portrait-Only Rotate Hint */}
      {!dismissRotateTip && !landscapeFocus && (
        <div
          className="sm:hidden landscape-hide-mobile flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-[11px]"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
        >
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Smartphone className="h-3.5 w-3.5 rotate-90 shrink-0" />
            横握手机体验更佳，一屏看全 12 孔与双谱
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleLandscapeFocus}
              className="btn-primary rounded-full px-2.5 py-0.5 font-bold cursor-pointer"
            >
              横屏
            </button>
            <button
              type="button"
              onClick={() => setDismissRotateTip(true)}
              className="opacity-70 px-1 cursor-pointer"
              aria-label="关闭提示"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* UNIFIED TOP CONSOLE: Song + Inline Transport + Compact 1-Line Note Ribbon */}
      <div className="studio-card mobile-land-card-pad relative z-20 shrink-0 rounded-2xl px-3 py-2 space-y-1.5">
        {/* Row 1: Title + Inline Compact Note Pill (Mobile Landscape) + Clean Single-Row Transport */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <div className="min-w-0 flex items-center gap-1.5">
              <h1 className="font-music-serif text-sm sm:text-base font-bold tracking-wide truncate max-w-[115px] lg:max-w-[220px]">
                {song.title}
              </h1>
              {song.composer && (
                <span className="hidden xl:inline text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                  — {song.composer}
                </span>
              )}
              <span
                className="mobile-land-hide shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                {activeKey.id}调 · {song.timeSignature}
              </span>
              {/* Inline Active Note Pill shown ONLY on compact mobile landscape so Top Console is 1 sleek row! */}
              {currentNote && (
                <div className="hidden mobile-land-show items-center gap-1 shrink-0">
                  <span
                    className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-white whitespace-nowrap"
                    style={{
                      backgroundColor:
                        currentNote.breath === 'blow'
                          ? 'var(--blow-color)'
                          : currentNote.breath === 'draw'
                            ? 'var(--draw-color)'
                            : 'var(--text-muted)',
                    }}
                  >
                    {currentNote.hole !== null ? `${currentNote.hole}孔` : '休'}
                    {currentNote.breath === 'blow' ? '↑吹' : currentNote.breath === 'draw' ? '↓吸' : ''}
                  </span>
                  {currentNote.slide && (
                    <span
                      className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap"
                      style={{
                        backgroundColor: 'var(--slide-bg)',
                        color: 'var(--slide-color)',
                        border: '1px solid var(--slide-color)',
                      }}
                    >
                      <Lock className="h-2.5 w-2.5" /> 按键
                    </span>
                  )}
                  <span className="text-[11px] font-bold whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                    {currentNote.jianpuDisplay}
                  </span>
                  <span className="text-[10px] tabular-nums whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                    {player.currentIndex + 1}/{resolvedNotes.length}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={onToggleMastered}
                title={isMastered ? '已学会，点击取消标记' : '吹会这首歌后点此打卡收藏'}
                className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold cursor-pointer transition-colors"
                style={{
                  backgroundColor: isMastered ? 'var(--success-bg)' : 'var(--bg-elevated)',
                  color: isMastered ? 'var(--success-color)' : 'var(--text-muted)',
                  border: `1px solid ${isMastered ? 'var(--success-color)' : 'var(--border-color)'}`,
                }}
              >
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                <span className="hidden xl:inline">{isMastered ? '已学会' : '学会打卡'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onOpenLibrary}
              className="sm:hidden studio-inset shrink-0 whitespace-nowrap inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold cursor-pointer"
            >
              <Library className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>换曲</span>
            </button>
          </div>

          {/* Integrated Playback + Mic + Tuning + Switch Song (Zero vertical text wrapping!) */}
          <div className="flex items-center justify-between sm:justify-end gap-1 sm:gap-1.5 shrink-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  player.stop();
                  player.stepTo(0, false);
                }}
                title="回到开头"
                className="studio-inset flex h-8 w-8 shrink-0 items-center justify-center rounded-full cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={player.togglePlay}
                title="播放 / 暂停 (空格)"
                className="btn-primary inline-flex h-8 shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-3.5 text-xs font-bold cursor-pointer transition-transform active:scale-95"
              >
                {player.isPlaying ? <Pause className="h-3.5 w-3.5 shrink-0" /> : <Play className="h-3.5 w-3.5 shrink-0" />}
                <span>{player.isPlaying ? '暂停' : '跟吹'}</span>
              </button>
            </div>

            <span className="hidden sm:inline h-4 w-px mx-0.5 shrink-0" style={{ backgroundColor: 'var(--border-strong)' }} />

            <div className="flex items-center gap-1">
              {/* Quick 1-Tap Metronome Button */}
              <button
                type="button"
                onClick={() => setMetronomeEnabled((v) => !v)}
                title={`节拍器 (${song.timeSignature})：点击一键开/关`}
                className="inline-flex h-8 shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-2 xl:px-2.5 text-[11px] font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: metronomeEnabled ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  color: metronomeEnabled ? 'var(--accent-text)' : 'var(--text-secondary)',
                  border: `1px solid ${metronomeEnabled ? 'var(--accent)' : 'var(--border-color)'}`,
                }}
              >
                <Timer className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden xl:inline">{metronomeEnabled ? '节拍开' : '节拍器'}</span>
              </button>

              {/* Demo Sound Switch */}
              <button
                type="button"
                onClick={() => setDemoSoundEnabled((v) => !v)}
                title={
                  demoSoundEnabled
                    ? '示范音已开启：点一下静音，单纯看灯跟吹'
                    : '示范音已静音：点一下恢复示范声音'
                }
                className="inline-flex h-8 shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-2 xl:px-2.5 text-[11px] font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: demoSoundEnabled ? 'var(--bg-elevated)' : 'var(--slide-bg)',
                  color: demoSoundEnabled ? 'var(--text-secondary)' : 'var(--slide-color)',
                  border: `1px solid ${demoSoundEnabled ? 'var(--border-color)' : 'var(--slide-color)'}`,
                }}
              >
                {demoSoundEnabled ? <Volume2 className="h-3.5 w-3.5 shrink-0" /> : <VolumeX className="h-3.5 w-3.5 shrink-0" />}
                <span className="hidden xl:inline">{demoSoundEnabled ? '示范音' : '已静音'}</span>
              </button>

              {/* Live Mic Pitch Listener */}
              <button
                type="button"
                onClick={toggleMicListen}
                title="开启麦克风听音：吹响口琴实时检测音准"
                className="inline-flex h-8 shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-2 xl:px-2.5 text-[11px] font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: micActive ? 'var(--success-bg)' : 'var(--bg-elevated)',
                  color: micActive ? 'var(--success-color)' : 'var(--text-secondary)',
                  border: `1px solid ${micActive ? 'var(--success-color)' : 'var(--border-color)'}`,
                }}
              >
                {micActive ? <Mic className="h-3.5 w-3.5 shrink-0" /> : <MicOff className="h-3.5 w-3.5 shrink-0" />}
                <span className="hidden xl:inline">{micActive ? '听音中' : '麦克风'}</span>
              </button>

              {/* Expandable BPM / Transpose / AB Loop Console */}
              <button
                type="button"
                onClick={() => setControlsExpanded((v) => !v)}
                className="studio-inset inline-flex h-8 shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold cursor-pointer"
                title="展开调音台（变速 / 音色 / AB循环 / 12大调移调）"
              >
                <Sliders className="h-3 w-3 shrink-0" style={{ color: 'var(--accent)' }} />
                <span className="tabular-nums">{bpm}</span>
                {controlsExpanded ? <ChevronUp className="h-3 w-3 shrink-0" /> : <ChevronDown className="h-3 w-3 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={toggleLandscapeFocus}
                title={landscapeFocus ? '退出全屏' : '全屏横屏练琴'}
                className="studio-inset hidden lg:inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full cursor-pointer"
              >
                {landscapeFocus ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                onClick={onOpenLibrary}
                className="hidden sm:inline-flex studio-inset h-8 shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold cursor-pointer"
              >
                <Library className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>换曲</span>
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Full Note Strip (shown on Desktop/Portrait; merged inline on short landscape phones!) */}
        {currentNote && (
          <div
            className="mobile-land-hide flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs"
            style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span
                className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-extrabold tabular-nums text-white"
                style={{
                  backgroundColor:
                    currentNote.breath === 'blow'
                      ? 'var(--blow-color)'
                      : currentNote.breath === 'draw'
                        ? 'var(--draw-color)'
                        : 'var(--text-muted)',
                }}
              >
                {currentNote.hole !== null ? `${currentNote.hole}孔` : '休止'}
                {currentNote.breath === 'blow' && <ArrowUp className="h-3 w-3" />}
                {currentNote.breath === 'draw' && <ArrowDown className="h-3 w-3" />}
                {currentNote.breath === 'blow' ? '吹' : currentNote.breath === 'draw' ? '吸' : ''}
              </span>

              <span
                className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold"
                style={{
                  backgroundColor: currentNote.slide ? 'var(--slide-bg)' : 'transparent',
                  color: currentNote.slide ? 'var(--slide-color)' : 'var(--text-muted)',
                  border: currentNote.slide ? '1px solid var(--slide-color)' : '1px solid var(--border-color)',
                }}
              >
                {currentNote.slide ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3 opacity-60" />}
                {currentNote.slide ? '按推键' : '松推键'}
              </span>

              <span className="inline-flex items-center gap-1.5 font-bold">
                <JianpuPitchGlyph label={currentNote.jianpuDisplay} size="sm" />
                <span className="text-[11px] font-normal" style={{ color: 'var(--text-muted)' }}>
                  {formatPlainDuration(currentNote.beats)}
                  {currentNote.midi !== null ? ` · ${currentNote.noteName}` : ''}
                </span>
              </span>

              {/* Live Mic Pitch Readout + Auto-Advance toggle when listening */}
              {micActive && (
                <div className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: isMicHit ? 'var(--success-bg)' : 'var(--accent-soft)',
                      color: isMicHit ? 'var(--success-color)' : 'var(--accent-text)',
                    }}
                  >
                    {isMicHit
                      ? '✓ 吹对了！'
                      : micPitch?.midi
                        ? `听到 ${midiToNoteName(micPitch.midi)}${micDetectedHole ? ` (${micDetectedHole.hole}${micDetectedHole.breath === 'blow' ? '吹' : '吸'})` : ''}`
                        : '请吹响当前亮灯的孔...'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMicWaitAdvance((v) => !v)}
                    className="rounded-full px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: micWaitAdvance ? 'var(--accent-soft)' : 'var(--bg-card)',
                      color: micWaitAdvance ? 'var(--accent-text)' : 'var(--text-muted)',
                      border: '1px solid var(--border-color)',
                    }}
                    title="开启后：吹对当前音会自动跳到下一个音，完全不用追速度！"
                  >
                    {micWaitAdvance ? '✓ 吹对自动跳' : '手动换音'}
                  </button>
                </div>
              )}

              {!micActive && (
                <span
                  className="hidden lg:inline text-[11px] pl-2 border-l"
                  style={{ color: 'var(--text-secondary)', borderColor: 'var(--border-strong)' }}
                >
                  {currentNote.beginnerTip}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] font-semibold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {player.currentIndex + 1}/{resolvedNotes.length}
              </span>
            </div>
          </div>
        )}

        {micError && (
          <div className="rounded-xl px-3 py-1.5 text-[11px] font-semibold" style={{ backgroundColor: 'var(--draw-bg)', color: 'var(--draw-color)' }}>
            {micError}
          </div>
        )}

        {currentNote?.radarAlert && (
          <div
            className="rounded-xl px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 animate-pop-in"
            style={{
              backgroundColor: 'var(--slide-bg)',
              color: 'var(--slide-color)',
              border: '1px solid var(--slide-color)',
            }}
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{currentNote.radarAlert.text.replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/, '')}</span>
          </div>
        )}

        {/* Floating Fine-Tuning Popover Drawer (Scrolls internally if needed; main stage stays 100% locked!) */}
        {controlsExpanded && (
          <div
            className="sm:absolute sm:left-0 sm:right-0 sm:top-full sm:mt-1.5 z-30 max-h-[calc(100dvh-64px)] overflow-y-auto slim-scroll rounded-2xl p-3 shadow-2xl space-y-2.5 animate-pop-in"
            style={{
              backgroundColor: 'var(--bg-card-solid)',
              border: '1px solid var(--border-strong)',
            }}
          >
            <div className="flex items-center justify-between text-xs font-bold pb-1.5 border-b" style={{ borderColor: 'var(--border-color)' }}>
              <span>练琴调音台（变速 / 音色 / AB循环 / 12大调移调）</span>
              <button
                type="button"
                onClick={() => setControlsExpanded(false)}
                className="rounded-lg px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
              >
                收起 ✕
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="studio-inset rounded-xl p-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>
                  演奏速度 <strong className="tabular-nums" style={{ color: 'var(--accent-text)' }}>{bpm} BPM</strong>
                </span>
                <div className="flex items-center gap-1">
                  {[60, 84, 110].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setBpm(v)}
                      className="rounded-md px-2 py-0.5 text-[11px] font-bold tabular-nums cursor-pointer"
                      style={{
                        backgroundColor: bpm === v ? 'var(--accent)' : 'var(--bg-card-solid)',
                        color: bpm === v ? 'var(--accent-fg)' : 'var(--text-muted)',
                      }}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="range"
                min={40}
                max={180}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="studio-slider w-full"
                aria-label="调整速度 BPM"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setMetronomeEnabled((v) => !v)}
                  className="rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: metronomeEnabled ? 'var(--accent)' : 'var(--bg-card-solid)',
                    color: metronomeEnabled ? 'var(--accent-fg)' : 'var(--text-secondary)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  节拍器 ({song.timeSignature}) · {metronomeEnabled ? '开' : '关'}
                </button>

                <div className="inline-flex items-center gap-1">
                  <Volume2 className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
                  {(
                    [
                      { id: 'harmonica', label: '真口琴' },
                      { id: 'nylon', label: '清澈吉他' },
                      { id: 'piano', label: '纯净钢琴' },
                    ] as { id: SoundTimbre; label: string }[]
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onSoundTimbreChange(t.id)}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                      style={{
                        backgroundColor: soundTimbre === t.id ? 'var(--accent)' : 'var(--bg-card-solid)',
                        color: soundTimbre === t.id ? 'var(--accent-fg)' : 'var(--text-muted)',
                      }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t" style={{ borderColor: 'var(--border-color)' }}>
                <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  演奏颗粒
                </span>
                <div className="inline-flex items-center gap-1">
                  {(
                    [
                      { id: 'normal', label: '连贯' },
                      { id: 'staccato', label: '吐音' },
                      { id: 'vibrato', label: '震音' },
                    ] as { id: ArticulationMode; label: string }[]
                  ).map((art) => (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => setArticulation(art.id)}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                      style={{
                        backgroundColor: articulation === art.id ? 'var(--accent)' : 'var(--bg-card-solid)',
                        color: articulation === art.id ? 'var(--accent-fg)' : 'var(--text-muted)',
                      }}
                    >
                      {art.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="studio-inset rounded-xl p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold inline-flex items-center gap-1">
                  <Repeat className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} /> AB 循环慢练
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={setLoopA}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-bold tabular-nums cursor-pointer"
                    style={{
                      backgroundColor: loopRange.a !== null ? 'var(--accent-soft)' : 'var(--bg-card-solid)',
                      color: loopRange.a !== null ? 'var(--accent-text)' : 'var(--text-secondary)',
                    }}
                  >
                    A {loopRange.a !== null ? `#${loopRange.a + 1}` : ''}
                  </button>
                  <button
                    type="button"
                    onClick={setLoopB}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-bold tabular-nums cursor-pointer"
                    style={{
                      backgroundColor: loopRange.b !== null ? 'var(--slide-bg)' : 'var(--bg-card-solid)',
                      color: loopRange.b !== null ? 'var(--slide-color)' : 'var(--text-secondary)',
                    }}
                  >
                    B {loopRange.b !== null ? `#${loopRange.b + 1}` : ''}
                  </button>
                  {(loopRange.a !== null || loopRange.b !== null) && (
                    <button
                      type="button"
                      onClick={() => setLoopRange({ a: null, b: null })}
                      className="text-[11px] font-semibold px-1 cursor-pointer"
                      style={{ color: 'var(--draw-color)' }}
                    >
                      清除
                    </button>
                  )}
                </div>
              </div>
              {hasActiveLoop && (
                <div className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--accent-text)' }}>
                  已锁定循环：第 {loopRange.a! + 1} — {loopRange.b! + 1} 音
                </div>
              )}

              <div className="pt-2 border-t" style={{ borderColor: 'var(--border-color)' }}>
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold">
                  <span>12 大调实时移调（一键切原调或 C 调免推键）</span>
                  {selectedKeyId !== 'C' && (
                    <button
                      type="button"
                      onClick={() => setSelectedKeyId('C')}
                      className="underline cursor-pointer"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      切回 C 调
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {MAJOR_KEYS.map((k) => {
                    const active = selectedKeyId === k.id;
                    return (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => setSelectedKeyId(k.id)}
                        className="rounded-md px-2 py-1 text-[11px] font-bold cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--accent)' : 'var(--bg-card-solid)',
                          color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                        }}
                      >
                        {k.id}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            </div>
          </div>
        )}
      </div>

      {/* HERO CENTERPIECE: Generous 12-Hole Chromatic Harmonica */}
      <div className="studio-card mobile-land-harmonica-pad shrink-0 rounded-2xl p-2 sm:p-2.5">
        <HarmonicaVisual
          activeHole={
            micActive && !player.isPlaying && micDetectedHole
              ? micDetectedHole.hole
              : currentNote?.hole ?? null
          }
          activeBreath={
            micActive && !player.isPlaying && micDetectedHole
              ? micDetectedHole.breath
              : currentNote?.breath ?? null
          }
          activeSlide={
            micActive && !player.isPlaying && micDetectedHole
              ? micDetectedHole.slide
              : currentNote?.slide ?? false
          }
          middleCMode={middleCMode}
          compact
          interactive
        />
      </div>

      {/* Synchronized Sheet Music Score (Always sits cleanly BELOW Harmonica — fits 100% on 1 screen!) */}
      <div className="shrink-0 flex flex-col">
        <DualScoreView
          notes={resolvedNotes}
          currentIndex={player.currentIndex}
          viewMode={scoreViewMode}
          onViewModeChange={setScoreViewMode}
          onSelectNote={(idx) => {
            player.stop();
            player.stepTo(idx, true);
          }}
          onOpenTheory={onOpenTheory}
          loopRange={loopRange}
        />
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { BreathDirection, MiddleCMode } from '../types';
import { getHoleMidi, LAYOUT_12_HOLE, midiToJianpu, midiToNoteName } from '../engine/harmonica';
import { audioEngine } from '../engine/audio';
import { Lock, Unlock } from 'lucide-react';

interface HarmonicaVisualProps {
  activeHole?: number | null;
  activeBreath?: BreathDirection | null;
  activeSlide?: boolean;
  soundHoles?: number[];
  blockedHoles?: number[];
  interactive?: boolean;
  onManualPlay?: (hole: number, breath: BreathDirection, slide: boolean, midi: number) => void;
  manualSlide?: boolean;
  onManualSlideChange?: (pressed: boolean) => void;
  highlightRange?: [number, number];
  middleCMode?: MiddleCMode;
  compact?: boolean;
}

/**
 * Renders Jianpu pitch with authentic dots ABOVE for high octave and BELOW for low octave
 * so zero-foundation beginners immediately understand "点在上面=高音，点在下面=低音"!
 */
export const JianpuPitchGlyph: React.FC<{ label: string; size?: 'sm' | 'md' | 'lg' }> = ({
  label,
  size = 'sm',
}) => {
  if (label === '0') {
    return <span className="font-bold tabular-nums leading-none">0</span>;
  }

  const highDots = (label.match(/'/g) || []).length;
  const lowDots = (label.match(/\./g) || []).length;
  const core = label.replace(/['.]/g, '');

  const dotSize = size === 'lg' ? 'h-1.5 w-1.5' : size === 'md' ? 'h-1 w-1' : 'h-[3px] w-[3px]';
  const textClass =
    size === 'lg'
      ? 'text-xl sm:text-2xl font-extrabold'
      : size === 'md'
        ? 'text-base font-bold'
        : 'text-xs font-bold';
  // Fixed dot box heights guarantee ZERO vertical layout jump when toggling slide (e.g. Hole 12 B6 -> D7 double dots)!
  const dotBoxH = size === 'lg' ? 'h-[13px]' : size === 'md' ? 'h-[9px]' : 'h-[7px]';

  return (
    <span className="inline-flex flex-col items-center justify-center leading-none">
      {/* Upper dots (High / Double-high octave) */}
      <span className={`flex flex-col items-center gap-[1px] ${dotBoxH} justify-end mb-[1px]`}>
        {Array.from({ length: highDots }).map((_, i) => (
          <span key={`h-${i}`} className={`${dotSize} rounded-full bg-current shrink-0`} />
        ))}
      </span>
      <span className={`${textClass} tabular-nums leading-none`}>{core}</span>
      {/* Lower dots (Low octave) */}
      <span className={`flex flex-col items-center gap-[1px] ${dotBoxH} justify-start mt-[1px]`}>
        {Array.from({ length: lowDots }).map((_, i) => (
          <span key={`l-${i}`} className={`${dotSize} rounded-full bg-current shrink-0`} />
        ))}
      </span>
    </span>
  );
};

export const HarmonicaVisual: React.FC<HarmonicaVisualProps> = ({
  activeHole = null,
  activeBreath = null,
  activeSlide = false,
  soundHoles = [],
  blockedHoles = [],
  interactive = true,
  onManualPlay,
  manualSlide,
  onManualSlideChange,
  highlightRange,
  middleCMode = 'standard-c5',
  compact = false,
}) => {
  const [internalSlide, setInternalSlide] = useState(false);
  const [lastTapped, setLastTapped] = useState<{
    hole: number;
    breath: BreathDirection;
    slide: boolean;
  } | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const holeRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const isSlideControlled = manualSlide !== undefined;
  const userSlidePressed = isSlideControlled ? manualSlide : internalSlide;
  const effectiveSlide = activeSlide || userSlidePressed;

  const setSlidePressed = (val: boolean) => {
    if (isSlideControlled) {
      onManualSlideChange?.(val);
    } else {
      setInternalSlide(val);
    }
  };

  useEffect(() => {
    const targetHole = activeHole ?? (soundHoles.length > 0 ? soundHoles[0] : null);
    if (!targetHole || !scrollContainerRef.current) return;
    const holeEl = holeRefs.current[targetHole];
    if (!holeEl) return;

    const container = scrollContainerRef.current;
    const targetScrollLeft =
      holeEl.offsetLeft - container.clientWidth / 2 + holeEl.clientWidth / 2;

    container.scrollTo({
      left: Math.max(0, targetScrollLeft),
      behavior: 'smooth',
    });
  }, [activeHole, soundHoles]);

  const handleHoleTap = (hole: number, breath: BreathDirection) => {
    if (!interactive) return;
    const midi = getHoleMidi(hole, breath, userSlidePressed, '12-hole-c');
    if (midi === null) return;
    audioEngine.playNote(midi, 0.55);
    setLastTapped({ hole, breath, slide: userSlidePressed });
    onManualPlay?.(hole, breath, userSlidePressed, midi);
    window.setTimeout(() => {
      setLastTapped((prev) =>
        prev && prev.hole === hole && prev.breath === breath ? null : prev
      );
    }, 380);
  };

  return (
    <div className="w-full max-w-full overflow-hidden select-none">
      {/* Compact Legend (hidden on tight mobile landscape since note ribbon shows colors) */}
      <div className="mobile-land-hide mb-1 flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--text-secondary)' }}>
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--blow-color)' }} />
            蓝=吹气
          </span>
          <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--text-secondary)' }}>
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--draw-color)' }} />
            红=吸气
          </span>
          <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--text-secondary)' }}>
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--slide-color)' }} />
            橙=按推键(+半音)
          </span>
        </div>
        <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
          点在数字上=高音 · 点在数字下=低音
        </span>
      </div>

      {/* Hardware Frame: Flex row where Scrollable 12-Hole Body is flex-1 min-w-0 and Slide Button is shrink-0 (NEVER clips at ANY screen width!) */}
      <div className="flex items-center w-full max-w-full min-w-0">
        {/* Scrollable 12-Hole Brushed Metal Body */}
        <div
          ref={scrollContainerRef}
          className="mobile-land-harmonica-pad flex-1 min-w-0 overflow-x-auto sm:overflow-x-hidden no-scrollbar rounded-l-2xl rounded-r-md p-1.5 sm:p-2"
          style={{
            background:
              'linear-gradient(180deg, var(--harp-metal-1) 0%, var(--harp-metal-2) 55%, var(--harp-metal-3) 100%)',
            border: '1px solid var(--border-strong)',
            borderRight: 'none',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45), 0 8px 20px -12px rgba(0,0,0,0.3)',
          }}
        >
          {/* In landscape/tablet (>= 640px) fit all 12 holes cleanly inside flex-1; on narrow portrait phones allow smooth horizontal centering */}
          <div className="min-w-[500px] sm:min-w-0 w-full">
            <div className="mobile-land-hide flex items-center justify-between px-1.5 mb-1">
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-black/25" />
                <span
                  className="text-[9px] font-bold tracking-[0.16em] uppercase hidden sm:inline"
                  style={{ color: 'var(--text-secondary)', opacity: 0.8 }}
                >
                  12 HOLE · KEY OF C
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3 text-[9px] font-bold tracking-wider uppercase" style={{ color: 'var(--text-muted)' }}>
                <span>低音 1–4</span>
                <span style={{ color: 'var(--accent-text)' }}>中音 5–8</span>
                <span>高音 9–12</span>
              </div>
              <span className="h-1.5 w-1.5 rounded-full bg-black/25" />
            </div>

            <div
              className="grid grid-cols-12 gap-1 rounded-xl p-1 sm:p-1.5"
              style={{
                backgroundColor: 'var(--harp-comb)',
                boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.6)',
              }}
            >
              {LAYOUT_12_HOLE.map((reed) => {
                const isSoundMulti = soundHoles.includes(reed.hole);
                const isBlocked = blockedHoles.includes(reed.hole);
                const isActive =
                  activeHole === reed.hole ||
                  isSoundMulti ||
                  lastTapped?.hole === reed.hole;

                const shownBreath: BreathDirection | null =
                  activeHole === reed.hole
                    ? activeBreath
                    : isSoundMulti
                      ? activeBreath ?? 'blow'
                      : lastTapped?.hole === reed.hole
                        ? lastTapped.breath
                        : null;

                const isBlowLit = isActive && shownBreath === 'blow';
                const isDrawLit = isActive && shownBreath === 'draw';

                const blowMidi = effectiveSlide ? reed.blowSlide : reed.blow;
                const drawMidi = effectiveSlide ? reed.drawSlide : reed.draw;
                const blowLabel = midiToJianpu(blowMidi, middleCMode);
                const drawLabel = midiToJianpu(drawMidi, middleCMode);

                const inHighlightRange =
                  highlightRange &&
                  reed.hole >= highlightRange[0] &&
                  reed.hole <= highlightRange[1];

                return (
                  <div
                    key={reed.hole}
                    ref={(el) => {
                      holeRefs.current[reed.hole] = el;
                    }}
                    className={`relative flex flex-col items-center rounded-lg p-0.5 sm:p-1 transition-all duration-150 ${
                      compact ? 'gap-0.5' : 'gap-1'
                    }`}
                    style={{
                      backgroundColor: isBlocked
                        ? 'rgba(139, 92, 246, 0.22)'
                        : isActive
                          ? isBlowLit
                            ? 'rgba(56, 189, 248, 0.16)'
                            : 'rgba(251, 113, 133, 0.16)'
                          : 'var(--harp-chamber)',
                      border: isBlocked
                        ? '1px dashed rgba(167, 139, 250, 0.75)'
                        : isActive
                          ? `1.5px solid ${isBlowLit ? 'var(--blow-color)' : 'var(--draw-color)'}`
                          : inHighlightRange
                            ? '1px solid var(--accent)'
                            : '1px solid rgba(255,255,255,0.06)',
                      boxShadow: isBlowLit
                        ? '0 0 14px var(--blow-glow)'
                        : isDrawLit
                          ? '0 0 14px var(--draw-glow)'
                          : 'none',
                    }}
                  >
                    <div className="flex items-center justify-between w-full px-0.5 h-3.5 shrink-0">
                      <span
                        className="text-[9px] font-bold tabular-nums leading-none"
                        style={{
                          color: isActive
                            ? isBlowLit
                              ? 'var(--blow-color)'
                              : 'var(--draw-color)'
                            : 'rgba(148,163,184,0.75)',
                        }}
                      >
                        {reed.hole}
                      </span>
                      {reed.isSpecial12DrawSlide && effectiveSlide && (
                        <span
                          className="text-[7px] font-bold px-0.5 leading-tight rounded-sm"
                          style={{ backgroundColor: 'var(--slide-color)', color: '#fff' }}
                          title="12孔推键吸气特例为 D7"
                        >
                          D7
                        </span>
                      )}
                    </div>

                    {isBlocked ? (
                      <div className="flex flex-col items-center justify-center py-3 text-center">
                        <span className="text-[10px] font-bold text-violet-300">舌堵</span>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={!interactive}
                          onClick={() => handleHoleTap(reed.hole, 'blow')}
                          title={`第${reed.hole}孔 吹气${effectiveSlide ? '+推键' : ''}: ${midiToNoteName(blowMidi)}`}
                          className={`mobile-land-hole-btn w-full rounded-md flex flex-col items-center justify-center transition-all ${
                            compact ? 'py-0.5' : 'py-1'
                          } ${interactive ? 'cursor-pointer hover:brightness-125 active:scale-95' : ''}`}
                          style={{
                            backgroundColor: isBlowLit
                              ? 'var(--blow-color)'
                              : 'rgba(56, 189, 248, 0.1)',
                            color: isBlowLit ? '#ffffff' : 'rgba(186, 230, 253, 0.92)',
                          }}
                        >
                          <span className="mobile-land-hide text-[8px] opacity-65 leading-none mb-0.5">吹</span>
                          <JianpuPitchGlyph label={blowLabel} size="sm" />
                        </button>

                        <button
                          type="button"
                          disabled={!interactive}
                          onClick={() => handleHoleTap(reed.hole, 'draw')}
                          title={`第${reed.hole}孔 吸气${effectiveSlide ? '+推键' : ''}: ${midiToNoteName(drawMidi)}`}
                          className={`mobile-land-hole-btn w-full rounded-md flex flex-col items-center justify-center transition-all ${
                            compact ? 'py-0.5' : 'py-1'
                          } ${interactive ? 'cursor-pointer hover:brightness-125 active:scale-95' : ''}`}
                          style={{
                            backgroundColor: isDrawLit
                              ? 'var(--draw-color)'
                              : 'rgba(251, 113, 133, 0.1)',
                            color: isDrawLit ? '#ffffff' : 'rgba(254, 205, 211, 0.92)',
                          }}
                        >
                          <span className="mobile-land-hide text-[8px] opacity-65 leading-none mb-0.5">吸</span>
                          <JianpuPitchGlyph label={drawLabel} size="sm" />
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Always-Visible Machined Metallic Slide Button (Pinned & Never Clipped) */}
        <div className="shrink-0 flex items-center pr-0.5">
          <div
            className="h-5 transition-all duration-150"
            style={{
              width: effectiveSlide ? '4px' : '10px',
              background: 'linear-gradient(180deg, #e5e7eb 0%, #9ca3af 55%, #6b7280 100%)',
            }}
          />
          <button
            type="button"
            onClick={() => {
              if (!interactive) return;
              audioEngine.playSfx('click');
              setSlidePressed(!userSlidePressed);
            }}
            aria-pressed={effectiveSlide}
            title="半音阶变音推键：按下后升高半音 (+1)"
            className={`mobile-land-slide-btn relative flex flex-col items-center justify-center rounded-r-2xl rounded-l-md px-2.5 sm:px-3 py-3 sm:py-3.5 transition-all duration-150 ${
              interactive ? 'cursor-pointer active:scale-95' : ''
            } ${effectiveSlide ? 'slide-pulse' : ''}`}
            style={{
              transform: effectiveSlide ? 'translateX(-4px)' : 'translateX(0)',
              background: effectiveSlide
                ? 'linear-gradient(180deg, #f59e0b 0%, #ea580c 100%)'
                : 'linear-gradient(180deg, var(--harp-metal-1) 0%, var(--harp-metal-2) 60%, var(--harp-metal-3) 100%)',
              color: effectiveSlide ? '#ffffff' : 'var(--text-primary)',
              border: `1.5px solid ${effectiveSlide ? 'var(--slide-color)' : 'var(--border-strong)'}`,
              boxShadow: effectiveSlide
                ? '0 0 16px var(--slide-glow)'
                : 'inset 0 1px 0 rgba(255,255,255,0.5), 0 4px 10px rgba(0,0,0,0.12)',
            }}
          >
            {effectiveSlide ? (
              <Lock className="h-3.5 w-3.5 mb-0.5" />
            ) : (
              <Unlock className="h-3.5 w-3.5 mb-0.5 opacity-70" />
            )}
            <span className="text-[11px] font-bold whitespace-nowrap">
              {effectiveSlide ? '已按' : '推键'}
            </span>
            <span className="text-[9px] font-semibold opacity-80 whitespace-nowrap">
              {effectiveSlide ? '# / b' : '+半音'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

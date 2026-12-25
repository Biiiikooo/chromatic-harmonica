import React, { useEffect, useRef, useState } from 'react';
import { ResolvedNote, ScoreViewMode } from '../types';
import { StaffNotation } from './StaffNotation';
import { JianpuPitchGlyph } from './HarmonicaVisual';
import { Eye, EyeOff, HelpCircle, Music2 } from 'lucide-react';

type HoleHintMode = 'all' | 'slide-only' | 'hidden';

interface DualScoreViewProps {
  notes: ResolvedNote[];
  currentIndex: number;
  viewMode: ScoreViewMode;
  onViewModeChange: (mode: ScoreViewMode) => void;
  onSelectNote: (index: number) => void;
  onOpenTheory?: () => void;
  loopRange?: { a: number | null; b: number | null };
}

const NOTE_COL_WIDTH = 56;
const CLEF_WIDTH = 54;

function formatBeatsLabel(beats: number): string {
  if (beats >= 4) return '— — —';
  if (beats >= 3) return '— —';
  if (beats >= 2) return '—';
  if (Math.abs(beats - 1.5) < 0.05) return '·';
  if (beats <= 0.3) return '‗';
  if (beats <= 0.6) return '_';
  return '';
}

export const DualScoreView: React.FC<DualScoreViewProps> = ({
  notes,
  currentIndex,
  viewMode,
  onViewModeChange,
  onSelectNote,
  onOpenTheory,
  loopRange,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [holeHintMode, setHoleHintMode] = useState<HoleHintMode>('all');
  const [isCompactLandscape, setIsCompactLandscape] = useState(
    () => typeof window !== 'undefined' && window.innerHeight <= 540 && window.innerWidth > window.innerHeight
  );

  useEffect(() => {
    const onResize = () => {
      setIsCompactLandscape(window.innerHeight <= 540 && window.innerWidth > window.innerHeight);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const cycleHoleHintMode = () => {
    setHoleHintMode((m) => (m === 'all' ? 'slide-only' : m === 'slide-only' ? 'hidden' : 'all'));
  };

  useEffect(() => {
    const container = scrollRef.current;
    if (!container || notes.length === 0) return;

    // Only scroll when active note drifts out of the comfortable center zone (avoids 60fps scroll fights on fast 16th notes!)
    const offsetBase = viewMode === 'jianpu' ? 12 : CLEF_WIDTH;
    const targetCenter = offsetBase + currentIndex * NOTE_COL_WIDTH + NOTE_COL_WIDTH / 2;
    const viewLeft = container.scrollLeft;
    const viewRight = viewLeft + container.clientWidth;
    const margin = Math.min(180, container.clientWidth * 0.25);

    if (targetCenter < viewLeft + margin || targetCenter > viewRight - margin) {
      const targetLeft = Math.max(0, targetCenter - container.clientWidth * 0.35);
      container.scrollTo({
        left: targetLeft,
        behavior: 'smooth',
      });
    }
  }, [currentIndex, viewMode, notes.length]);

  return (
    <div className="studio-card mobile-land-card-pad rounded-2xl p-2 sm:p-2.5">
      {/* Header + Refined 3-in-1 Segmented Switch + Staff Quick Help */}
      <div className="mb-1 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 shrink-0">
          <Music2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
          <span className="text-xs font-semibold tracking-tight whitespace-nowrap">互动乐谱</span>
          <span className="hidden lg:inline text-[11px] whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
            点击音符定位跟吹
          </span>
          {onOpenTheory && (
            <button
              type="button"
              onClick={onOpenTheory}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold cursor-pointer transition-opacity hover:opacity-85 whitespace-nowrap shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              title="查看五线谱符号图解与乐理速查"
            >
              <HelpCircle className="h-3 w-3 shrink-0" />
              <span>看懂五线谱</span>
            </button>
          )}
          <button
            type="button"
            onClick={cycleHoleHintMode}
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0"
            style={{
              backgroundColor: holeHintMode === 'all' ? 'var(--bg-elevated)' : 'var(--accent-soft)',
              color: holeHintMode === 'all' ? 'var(--text-secondary)' : 'var(--accent-text)',
              border: '1px solid var(--border-color)',
            }}
            title="渐进脱谱训练：点击切换「全部孔位 → 仅提示推键 → 隐藏孔位(视奏)」"
          >
            {holeHintMode === 'hidden' ? <EyeOff className="h-3 w-3 shrink-0" /> : <Eye className="h-3 w-3 shrink-0" />}
            <span>
              {holeHintMode === 'all' ? '孔位:全显' : holeHintMode === 'slide-only' ? '孔位:仅推键' : '视奏模式'}
            </span>
          </button>
        </div>

        <div
          className="inline-flex rounded-xl p-0.5 text-[11px] sm:text-xs font-medium shrink-0"
          style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}
        >
          {(
            [
              { id: 'jianpu', label: '简谱' },
              { id: 'staff', label: '五线谱' },
              { id: 'dual', label: '双谱' },
            ] as { id: ScoreViewMode; label: string }[]
          ).map((tab) => {
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onViewModeChange(tab.id)}
                className="rounded-lg px-2.5 py-0.5 sm:py-1 transition-all cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: active ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Horizontally Scrollable Score Strip */}
      <div
        ref={scrollRef}
        className="w-full overflow-x-auto slim-scroll rounded-xl border"
        style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--staff-bg)' }}
      >
        <div className="inline-block min-w-full">
          {(viewMode === 'staff' || viewMode === 'dual') && (
            <StaffNotation
              notes={notes}
              currentIndex={currentIndex}
              onSelectNote={onSelectNote}
              loopRange={loopRange}
              noteWidth={NOTE_COL_WIDTH}
              clefAreaWidth={CLEF_WIDTH}
              compact={isCompactLandscape}
            />
          )}

          {(viewMode === 'jianpu' || viewMode === 'dual') && (
            <div
              className="mobile-land-jianpu-row flex items-stretch py-1.5"
              style={{
                paddingLeft: viewMode === 'dual' ? `${CLEF_WIDTH}px` : '12px',
                paddingRight: '24px',
                borderTop: viewMode === 'dual' ? '1px solid var(--border-color)' : 'none',
              }}
            >
              {notes.map((note, idx) => {
                const isCurrent = idx === currentIndex;
                const inLoop =
                  loopRange &&
                  loopRange.a !== null &&
                  loopRange.b !== null &&
                  idx >= loopRange.a &&
                  idx <= loopRange.b;

                const durDecor = formatBeatsLabel(note.beats);
                const isUnderlined = note.beats <= 0.6;

                return (
                  <button
                    key={note.token.id}
                    type="button"
                    onClick={() => onSelectNote(idx)}
                    style={{
                      width: `${NOTE_COL_WIDTH}px`,
                      backgroundColor: isCurrent
                        ? note.breath === 'draw'
                          ? 'var(--draw-bg)'
                          : note.breath === 'blow'
                            ? 'var(--blow-bg)'
                            : 'var(--accent-soft)'
                        : inLoop
                          ? 'var(--accent-soft)'
                          : 'transparent',
                      borderLeft: note.barBefore
                        ? '1.5px solid var(--border-strong)'
                        : '1px solid transparent',
                    }}
                    className="shrink-0 flex flex-col items-center justify-between rounded-lg py-0.5 sm:py-1 px-0.5 transition-all cursor-pointer hover:opacity-90"
                  >
                    {viewMode === 'jianpu' && (loopRange?.a === idx || loopRange?.b === idx) && (
                      <span
                        className="text-[9px] font-bold px-1.5 rounded-full mb-0.5"
                        style={{
                          backgroundColor:
                            loopRange?.a === idx ? 'var(--accent)' : 'var(--slide-color)',
                          color: '#fff',
                        }}
                      >
                        {loopRange?.a === idx ? 'A' : 'B'}
                      </span>
                    )}

                    {/* Authentic Jianpu Symbol with dots above/below */}
                    <div
                      className="flex items-center justify-center gap-0.5"
                      style={{
                        color: isCurrent
                          ? note.breath === 'draw'
                            ? 'var(--draw-color)'
                            : 'var(--blow-color)'
                          : 'var(--text-primary)',
                      }}
                    >
                      <span
                        className={
                          isUnderlined ? 'border-b-2 border-current pb-0.5' : ''
                        }
                      >
                        <JianpuPitchGlyph label={note.jianpuDisplay} size={isCompactLandscape ? 'sm' : 'md'} />
                      </span>
                      {!isUnderlined && durDecor && (
                        <span
                          className="text-[10px] font-medium"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {durDecor}
                        </span>
                      )}
                    </div>

                    {/* Hole + Breath + Slide Indicator (Supports progressive scaffolding!) */}
                    {holeHintMode !== 'hidden' && (
                      <div className="mt-0.5 min-h-[16px] flex items-center justify-center">
                        {note.midi === null ? (
                          holeHintMode === 'all' ? (
                            <span
                              className="inline-block rounded px-1 py-0 text-[9px] font-medium"
                              style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--text-muted)' }}
                            >
                              休
                            </span>
                          ) : null
                        ) : note.outOfRange ? (
                          <span className="inline-block rounded px-1 py-0 text-[9px] font-semibold bg-amber-500/15 text-amber-600">
                            超域
                          </span>
                        ) : holeHintMode === 'all' || note.slide ? (
                          <span
                            className="inline-flex items-center gap-0.5 rounded px-1.5 py-0 text-[9px] sm:text-[10px] font-semibold tabular-nums whitespace-nowrap leading-tight"
                            style={{
                              backgroundColor:
                                note.breath === 'blow' ? 'var(--blow-bg)' : 'var(--draw-bg)',
                              color:
                                note.breath === 'blow' ? 'var(--blow-color)' : 'var(--draw-color)',
                              border: note.slide
                                ? '1px solid var(--slide-color)'
                                : '1px solid transparent',
                            }}
                          >
                            <span>{note.hole}</span>
                            <span>{note.breath === 'blow' ? '吹' : '吸'}</span>
                            {note.slide && (
                              <span
                                className="inline-block h-1.5 w-1.5 rounded-full ml-0.5"
                                style={{ backgroundColor: 'var(--slide-color)' }}
                              />
                            )}
                          </span>
                        ) : (
                          <span className="text-[10px] opacity-25">·</span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

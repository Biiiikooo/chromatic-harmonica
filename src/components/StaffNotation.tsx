import React from 'react';
import { ResolvedNote } from '../types';

interface StaffNotationProps {
  notes: ResolvedNote[];
  currentIndex: number;
  onSelectNote: (index: number) => void;
  loopRange?: { a: number | null; b: number | null };
  /** Column width in px so DualScoreView can align Jianpu & Hole row pixel-for-pixel */
  noteWidth?: number;
  clefAreaWidth?: number;
  compact?: boolean;
  density?: 'compact' | 'medium' | 'full';
}

/**
 * Converts a MIDI pitch to a treble-clef diatonic staff step where:
 * step 0 = E4 (bottom line), step 2 = G4 (2nd line), step 4 = B4 (3rd line),
 * step 5 = C5 (3rd space — standard chromatic harmonica middle 1!),
 * step 8 = F5 (top line).
 */
function midiToStaffPosition(midi: number, preferFlat = false): {
  step: number;
  accidental: '#' | 'b' | '';
} {
  const octave = Math.floor(midi / 12) - 1; // MIDI 60 => C4 (octave 4)
  const pc = ((midi % 12) + 12) % 12;

  // Map pitch class to diatonic letter index (0=C, 1=D, 2=E, 3=F, 4=G, 5=A, 6=B)
  const sharpMap: [number, '#' | ''][] = [
    [0, ''], // C
    [0, '#'], // C#
    [1, ''], // D
    [1, '#'], // D#
    [2, ''], // E
    [3, ''], // F
    [3, '#'], // F#
    [4, ''], // G
    [4, '#'], // G#
    [5, ''], // A
    [5, '#'], // A#
    [6, ''], // B
  ];

  const flatMap: [number, 'b' | ''][] = [
    [0, ''], // C
    [1, 'b'], // Db
    [1, ''], // D
    [2, 'b'], // Eb
    [2, ''], // E
    [3, ''], // F
    [4, 'b'], // Gb
    [4, ''], // G
    [5, 'b'], // Ab
    [5, ''], // A
    [6, 'b'], // Bb
    [6, ''], // B
  ];

  const [diatonicIdx, accidental] = preferFlat ? flatMap[pc] : sharpMap[pc];
  // E4 has octave=4, diatonicIdx=2 => globalStep = 4*7 + 2 = 30
  const step = octave * 7 + diatonicIdx - 30;
  return { step, accidental };
}

export const StaffNotation: React.FC<StaffNotationProps> = ({
  notes,
  currentIndex,
  onSelectNote,
  loopRange,
  noteWidth = 56,
  clefAreaWidth = 54,
  compact = false,
  density,
}) => {
  const mode = density || (compact ? 'compact' : 'full');
  const isCompact = mode === 'compact';
  const isMedium = mode === 'medium';
  const staffHeight = isCompact ? 48 : isMedium ? 74 : 94;
  const lineGap = isCompact ? 4.8 : isMedium ? 6.6 : 8; // px between staff lines
  const stepPx = lineGap / 2;
  const bottomLineY = isCompact ? 34 : isMedium ? 52 : 65; // E4 (step 0)

  const totalWidth = Math.max(320, clefAreaWidth + notes.length * noteWidth + 24);
  const stepToY = (step: number) => bottomLineY - step * stepPx;

  return (
    <svg
      width={totalWidth}
      height={staffHeight}
      viewBox={`0 0 ${totalWidth} ${staffHeight}`}
      className="block select-none"
      style={{ backgroundColor: 'var(--staff-bg)' }}
      role="img"
      aria-label="动态五线谱"
    >
      {/* 5 Standard Treble Staff Lines: E4(0), G4(2), B4(4), D5(6), F5(8) */}
      {[0, 2, 4, 6, 8].map((step) => {
        const y = stepToY(step);
        return (
          <line
            key={step}
            x1={8}
            y1={y}
            x2={totalWidth - 8}
            y2={y}
            stroke="var(--staff-line)"
            strokeWidth={1.1}
            opacity={0.75}
          />
        );
      })}

      {/* Treble Clef Glyph */}
      <text
        x={isCompact ? 12 : 14}
        y={bottomLineY + (isCompact ? 1 : 2)}
        fontSize={isCompact ? 29 : isMedium ? 38 : 44}
        fill="var(--staff-ink)"
        fontFamily="serif"
        style={{ userSelect: 'none' }}
      >
        𝄞
      </text>

      {/* Notes & Rests */}
      {notes.map((note, idx) => {
        const cx = clefAreaWidth + idx * noteWidth + noteWidth / 2;
        const isCurrent = idx === currentIndex;
        const inLoop =
          loopRange &&
          loopRange.a !== null &&
          loopRange.b !== null &&
          idx >= loopRange.a &&
          idx <= loopRange.b;

        const inkColor = isCurrent
          ? note.breath === 'draw'
            ? 'var(--draw-color)'
            : 'var(--staff-active)'
          : 'var(--staff-ink)';

        const isWhole = note.beats >= 3.75;
        const isHalf = note.beats >= 1.75 && note.beats < 3.75;
        const isEighth = note.beats <= 0.6 && note.beats > 0.3;
        const isSixteenth = note.beats <= 0.3;
        const isDotted =
          Math.abs(note.beats - 1.5) < 0.05 ||
          Math.abs(note.beats - 3) < 0.05 ||
          Math.abs(note.beats - 0.75) < 0.05;

        const preferFlat = note.jianpuDisplay.includes('b');

        // Measure barline before this note
        const barX = clefAreaWidth + idx * noteWidth;

        return (
          <g
            key={note.token.id}
            onClick={() => onSelectNote(idx)}
            className="cursor-pointer"
          >
            {/* Interactive hover / active background highlight */}
            <rect
              x={barX + 2}
              y={8}
              width={noteWidth - 4}
              height={staffHeight - 16}
              rx={8}
              fill={
                isCurrent
                  ? note.breath === 'draw'
                    ? 'var(--draw-bg)'
                    : 'var(--blow-bg)'
                  : inLoop
                    ? 'var(--accent-soft)'
                    : 'transparent'
              }
              opacity={isCurrent ? 0.9 : inLoop ? 0.45 : 0}
            />

            {/* Barline */}
            {note.barBefore && (
              <line
                x1={barX}
                y1={stepToY(8)}
                x2={barX}
                y2={stepToY(0)}
                stroke="var(--staff-line)"
                strokeWidth={1.5}
              />
            )}

            {/* AB loop markers */}
            {loopRange?.a === idx && (
              <text x={cx - 10} y={18} fontSize={10} fontWeight="bold" fill="var(--accent)">
                A
              </text>
            )}
            {loopRange?.b === idx && (
              <text x={cx + 3} y={18} fontSize={10} fontWeight="bold" fill="var(--slide-color)">
                B
              </text>
            )}

            {note.midi === null ? (
              /* Rest Symbol */
              <g>
                {note.beats >= 2 ? (
                  <rect
                    x={cx - 6}
                    y={stepToY(4) - 4}
                    width={12}
                    height={4.5}
                    fill={inkColor}
                  />
                ) : note.beats <= 0.6 ? (
                  <text
                    x={cx}
                    y={stepToY(2)}
                    textAnchor="middle"
                    fontSize={22}
                    fill={inkColor}
                  >
                    𝄾
                  </text>
                ) : (
                  <text
                    x={cx}
                    y={stepToY(1.5)}
                    textAnchor="middle"
                    fontSize={24}
                    fill={inkColor}
                  >
                    𝄽
                  </text>
                )}
              </g>
            ) : (
              (() => {
                const { step, accidental } = midiToStaffPosition(note.midi, preferFlat);
                // Clamp visual display for extreme top notes with 8va indicator
                const displayStep = Math.min(16, Math.max(-4, step));
                const ny = stepToY(displayStep);
                const stemDown = displayStep >= 4;
                const stemOffset = isCompact ? 3.8 : isMedium ? 4.6 : 5.4;
                const baseStemLen = isCompact ? 18 : isMedium ? 24 : 28;
                const stemLen = isSixteenth ? baseStemLen + (isCompact ? 2 : 3) : baseStemLen;
                const stemX = stemDown ? cx - stemOffset : cx + stemOffset;
                const stemY2 = stemDown ? ny + stemLen : ny - stemLen;
                const flagW = isCompact ? 6.5 : isMedium ? 8.0 : 9.2;
                const flagH = isCompact ? 8.2 : isMedium ? 11.0 : 13.0;
                const flagGap = isCompact ? 4.0 : isMedium ? 5.2 : 6.0;

                // Ledger lines below step 0: -2, -4...
                const ledgerLines: number[] = [];
                if (displayStep <= -2) {
                  for (let s = -2; s >= displayStep; s -= 2) {
                    ledgerLines.push(s);
                  }
                }
                // Ledger lines above step 8: 10, 12, 14, 16...
                if (displayStep >= 10) {
                  for (let s = 10; s <= displayStep; s += 2) {
                    ledgerLines.push(s);
                  }
                }

                return (
                  <g>
                    {/* Ledger lines */}
                    {ledgerLines.map((ls) => (
                      <line
                        key={ls}
                        x1={cx - 10}
                        y1={stepToY(ls)}
                        x2={cx + 10}
                        y2={stepToY(ls)}
                        stroke="var(--staff-line)"
                        strokeWidth={1.2}
                      />
                    ))}

                    {/* Accidental (# / b) — right-aligned cleanly clear of the notehead */}
                    {accidental && (
                      <text
                        x={cx - (isCompact ? 6.2 : isMedium ? 7.5 : 8.8)}
                        y={ny + (isCompact ? 3.2 : 4)}
                        textAnchor="end"
                        fontSize={isCompact ? 10.5 : isMedium ? 12 : 13}
                        fontWeight="bold"
                        fill={note.slide ? 'var(--slide-color)' : inkColor}
                      >
                        {accidental === '#' ? '♯' : '♭'}
                      </text>
                    )}

                    {/* Notehead (Hollow for whole/half, Solid for quarter/eighth/sixteenth) */}
                    <ellipse
                      cx={cx}
                      cy={ny}
                      rx={isCompact ? 4.3 : isMedium ? 5.0 : 5.8}
                      ry={isCompact ? 3.1 : isMedium ? 3.6 : 4.2}
                      transform={`rotate(-18 ${cx} ${ny})`}
                      fill={isWhole || isHalf ? 'var(--staff-bg)' : inkColor}
                      stroke={inkColor}
                      strokeWidth={isWhole || isHalf ? (isCompact ? 1.6 : 2) : 1.2}
                    />

                    {/* Stem (not for whole notes) */}
                    {!isWhole && (
                      <line
                        x1={stemX}
                        y1={ny}
                        x2={stemX}
                        y2={stemY2}
                        stroke={inkColor}
                        strokeWidth={1.6}
                      />
                    )}

                    {/* Eighth / Sixteenth Flag (proportional sleek musical tail — never loops back into notehead!) */}
                    {(isEighth || isSixteenth) && (
                      <path
                        d={
                          stemDown
                            ? `M ${stemX} ${stemY2} C ${stemX + flagW * 0.45} ${stemY2 - flagH * 0.32}, ${stemX + flagW} ${stemY2 - flagH * 0.65}, ${stemX + flagW * 0.72} ${stemY2 - flagH}`
                            : `M ${stemX} ${stemY2} C ${stemX + flagW * 0.45} ${stemY2 + flagH * 0.32}, ${stemX + flagW} ${stemY2 + flagH * 0.65}, ${stemX + flagW * 0.72} ${stemY2 + flagH}`
                        }
                        fill="none"
                        stroke={inkColor}
                        strokeWidth={isCompact ? 1.55 : 1.8}
                        strokeLinecap="round"
                      />
                    )}
                    {isSixteenth && (
                      <path
                        d={
                          stemDown
                            ? `M ${stemX} ${stemY2 - flagGap} C ${stemX + flagW * 0.45} ${stemY2 - flagGap - flagH * 0.32}, ${stemX + flagW} ${stemY2 - flagGap - flagH * 0.65}, ${stemX + flagW * 0.72} ${stemY2 - flagGap - flagH}`
                            : `M ${stemX} ${stemY2 + flagGap} C ${stemX + flagW * 0.45} ${stemY2 + flagGap + flagH * 0.32}, ${stemX + flagW} ${stemY2 + flagGap + flagH * 0.65}, ${stemX + flagW * 0.72} ${stemY2 + flagGap + flagH}`
                        }
                        fill="none"
                        stroke={inkColor}
                        strokeWidth={isCompact ? 1.55 : 1.8}
                        strokeLinecap="round"
                      />
                    )}

                    {/* Augmentation dot for dotted notes */}
                    {isDotted && (
                      <circle
                        cx={cx + 10}
                        cy={displayStep % 2 === 0 ? ny - 2.5 : ny}
                        r={2}
                        fill={inkColor}
                      />
                    )}
                  </g>
                );
              })()
            )}
          </g>
        );
      })}
    </svg>
  );
};

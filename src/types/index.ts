export type ThemeId = 'light' | 'dark' | 'warm' | 'cyber';

export type TabId = 'home' | 'practice' | 'library' | 'quests' | 'theory';

export type HarmonicaModelId = '12-hole-c' | '14-hole-c' | '16-hole-c';

export type MiddleCMode = 'standard-c5' | 'low-c4';

export type HintLevel = 'beginner' | 'pro';

export type ScoreViewMode = 'jianpu' | 'staff' | 'dual';

export type ArticulationMode = 'normal' | 'staccato' | 'vibrato';

export type SoundTimbre = 'nylon' | 'piano' | 'harmonica';

export type BreathDirection = 'blow' | 'draw';

export type SongCategory = 'festive' | 'classic' | 'advanced' | 'beginner' | 'cheerful' | 'etude' | 'custom';

export type TimeSignature = '2/4' | '3/4' | '4/4';

export interface HarmonicaModelConfig {
  id: HarmonicaModelId;
  name: string;
  holes: number;
  startMidi: number;
  maxMidi: number;
  supported: boolean;
  description: string;
}

export interface HoleReedInfo {
  hole: number;
  group: number; // 0: low, 1: mid, 2: high
  posInGroup: number; // 0..3
  blow: number;
  blowSlide: number;
  draw: number;
  drawSlide: number;
  isSpecial12DrawSlide?: boolean;
}

export interface HoleAction {
  hole: number;
  breath: BreathDirection;
  slide: boolean;
  midi: number;
}

export interface ParsedToken {
  id: string;
  raw: string;
  isRest: boolean;
  degree?: number; // 1..7
  accidental?: '#' | 'b' | '';
  octaveOffset?: number; // -2..+2
  beats: number;
  measureIndex: number;
  barBefore?: boolean;
}

export interface RadarAlert {
  type: 'hold-slide' | 'descend-slide';
  text: string;
}

export interface ResolvedNote {
  index: number;
  token: ParsedToken;
  midi: number | null;
  noteName: string;
  jianpuDisplay: string;
  beats: number;
  measureIndex: number;
  barBefore?: boolean;
  hole: number | null;
  breath: BreathDirection | null;
  slide: boolean;
  outOfRange?: boolean;
  beginnerTip: string;
  proTip: string;
  radarAlert?: RadarAlert;
  enharmonicHint?: string;
}

export interface Song {
  id: string;
  title: string;
  composer?: string;
  year?: string;
  story?: string;
  subtitle?: string;
  category: SongCategory;
  difficulty: 1 | 2 | 3 | 4 | 5;
  bpm: number;
  timeSignature: TimeSignature;
  keyName?: string;
  /** Optional default transposition key so classics like Canon in D play in their iconic original pitch */
  defaultKeyId?: string;
  notation: string;
  tips?: string;
  isCustom?: boolean;
}

export interface MajorKeyInfo {
  id: string;
  name: string;
  shortLabel: string;
  semitoneOffset: number; // relative to C
  accidentalsCount: number; // positive = sharps, negative = flats
  accidentalsText: string;
  recommended: boolean;
  scaleNotes: string; // Jianpu in C-chromatic playing terms or description
  scaleMidis: number[]; // 1 octave major scale starting in comfortable register
  tip: string;
}

export interface UserProgress {
  xp: number;
  completedQuests: string[];
  unlockedBadges: string[];
  practicedNotes: number;
  totalPracticeSeconds?: number;
  todayPracticeSeconds?: number;
  lastPracticeDate?: string; // YYYY-MM-DD
  streakDays?: number;
  masteredSongIds?: string[];
  completedPomodoros?: number;
  dailyGoalMinutes?: number;
  dailyHistory?: Record<string, number>; // YYYY-MM-DD -> practice seconds
}

export interface DoubleStopPreset {
  id: 'third' | 'fifth' | 'octave';
  title: string;
  subtitle: string;
  symbol: string;
  mouthSpan: number; // holes covered by mouth
  blockedCount: number; // holes blocked by tongue
  exampleName: string;
  breath: BreathDirection;
  soundHoles: number[];
  blockedHoles: number[];
  midis: [number, number];
  techniqueTip: string;
  proTip: string;
}

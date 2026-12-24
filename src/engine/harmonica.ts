import {
  BreathDirection,
  HarmonicaModelConfig,
  HarmonicaModelId,
  HoleAction,
  HoleReedInfo,
  MajorKeyInfo,
  MiddleCMode,
  ParsedToken,
  RadarAlert,
  ResolvedNote,
} from '../types';

/**
 * Decoupled Harmonica Model Configurations
 * Default: 12-hole C Chromatic (C4 MIDI 60 ~ D7 MIDI 98)
 * Extensible for Phase 2: 14-hole & 16-hole models.
 */
export const HARMONICA_MODELS: Record<HarmonicaModelId, HarmonicaModelConfig> = {
  '12-hole-c': {
    id: '12-hole-c',
    name: '12孔 C 调半音阶口琴',
    holes: 12,
    startMidi: 60, // C4
    maxMidi: 98, // D7 (12孔按推键吸气特例)
    supported: true,
    description: '标准 3 组四孔循环（C4 ~ D7），流行与考级最通用',
  },
  '14-hole-c': {
    id: '14-hole-c',
    name: '14孔 C 调半音阶口琴（二期预留）',
    holes: 14,
    startMidi: 55, // G3
    maxMidi: 98,
    supported: false,
    description: '向下扩展至 G3，二期将开放切换',
  },
  '16-hole-c': {
    id: '16-hole-c',
    name: '16孔 C 调半音阶口琴（二期预留）',
    holes: 16,
    startMidi: 48, // C3
    maxMidi: 98,
    supported: false,
    description: '4 组完整八度（C3 ~ D7），二期将开放切换',
  },
};

const BLOW_OFFSETS = [0, 4, 7, 12]; // C, E, G, high C
const DRAW_OFFSETS = [2, 5, 9, 11]; // D, F, A, B
const MAJOR_SCALE_SEMITONES = [0, 2, 4, 5, 7, 9, 11]; // 1..7

const NOTE_NAMES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NOTE_NAMES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const JIANPU_SHARP_PC = ['1', '#1', '2', '#2', '3', '4', '#4', '5', '#5', '6', '#6', '7'];
const JIANPU_FLAT_PC = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'];

export const MAJOR_KEYS: MajorKeyInfo[] = [
  {
    id: 'C',
    name: 'C 大调',
    shortLabel: '1=C',
    semitoneOffset: 0,
    accidentalsCount: 0,
    accidentalsText: '无升降号（全程不按推键）',
    recommended: true,
    scaleNotes: '1 2 3 4 5 6 7 1\'',
    scaleMidis: [72, 74, 76, 77, 79, 81, 83, 84],
    tip: '新手零负担入门调！完全不用按推键，专注练稳呼吸与找孔。',
  },
  {
    id: 'G',
    name: 'G 大调',
    shortLabel: '1=G',
    semitoneOffset: -5,
    accidentalsCount: 1,
    accidentalsText: '1个升号：#F（#4）',
    recommended: true,
    scaleNotes: '5. 6. 7. 1 2 3 #4 5',
    scaleMidis: [67, 69, 71, 72, 74, 76, 78, 79],
    tip: '最友好的进阶调！全音阶只多按一个 #4（6孔推键吸气），马上解锁巴赫小步舞曲。',
  },
  {
    id: 'F',
    name: 'F 大调',
    shortLabel: '1=F',
    semitoneOffset: -7,
    accidentalsCount: -1,
    accidentalsText: '1个降号：bB（b7）',
    recommended: true,
    scaleNotes: '4. 5. 6. b7. 1 2 3 4',
    scaleMidis: [65, 67, 69, 70, 72, 74, 76, 77],
    tip: '温暖抒情流行调！只需要记住 b7（按推键吸第3/7孔）。',
  },
  {
    id: 'D',
    name: 'D 大调',
    shortLabel: '1=D',
    semitoneOffset: 2,
    accidentalsCount: 2,
    accidentalsText: '2个升号：#F、#C',
    recommended: true,
    scaleNotes: '2 3 #4 5 6 7 #1\' 2\'',
    scaleMidis: [74, 76, 78, 79, 81, 83, 85, 86],
    tip: '明亮辉煌的独奏常用调，需按下推键吹 #1 和吸 #4。',
  },
  {
    id: 'Bb',
    name: 'bB 大调',
    shortLabel: '1=bB',
    semitoneOffset: -2,
    accidentalsCount: -2,
    accidentalsText: '2个降号：bB、bE',
    recommended: true,
    scaleNotes: 'b7. 1 2 b3 4 5 6 b7',
    scaleMidis: [70, 72, 74, 75, 77, 79, 81, 82],
    tip: '爵士与动漫金曲高频调，练熟 b7 和 b3 的推键衔接就拿捏了！',
  },
  {
    id: 'A',
    name: 'A 大调',
    shortLabel: '1=A',
    semitoneOffset: -3,
    accidentalsCount: 3,
    accidentalsText: '3个升号：#F、#C、#G',
    recommended: false,
    scaleNotes: '6. 7. #1 2 3 #4 #5 6',
    scaleMidis: [69, 71, 73, 74, 76, 78, 80, 81],
    tip: '含 3 个推键音，适合练习“吹吸间无缝按推键”。',
  },
  {
    id: 'Eb',
    name: 'bE 大调',
    shortLabel: '1=bE',
    semitoneOffset: 3,
    accidentalsCount: -3,
    accidentalsText: '3个降号：bB、bE、bA',
    recommended: false,
    scaleNotes: 'b3 4 5 b6 b7 1 2 b3\'',
    scaleMidis: [75, 77, 79, 80, 82, 84, 86, 87],
    tip: '高贵浑厚，连续 b6 → b7 可锁住推键不松手！',
  },
  {
    id: 'E',
    name: 'E 大调',
    shortLabel: '1=E',
    semitoneOffset: 4,
    accidentalsCount: 4,
    accidentalsText: '4个升号：#F、#C、#G、#D',
    recommended: false,
    scaleNotes: '3 #4 #5 6 7 #1\' #2\' 3\'',
    scaleMidis: [76, 78, 80, 81, 83, 85, 87, 88],
    tip: '四个升号！注意 #4→#5 和 #1\'→#2\' 都可以按住推键不松手。',
  },
  {
    id: 'Ab',
    name: 'bA 大调',
    shortLabel: '1=bA',
    semitoneOffset: -4,
    accidentalsCount: -4,
    accidentalsText: '4个降号：bB、bE、bA、bD',
    recommended: false,
    scaleNotes: 'b6. b7. 1 b2 b3 4 5 b6',
    scaleMidis: [68, 70, 72, 73, 75, 77, 79, 80],
    tip: '浪漫柔美，b2→b3 同在5孔推键吹吸，超顺手。',
  },
  {
    id: 'B',
    name: 'B 大调',
    shortLabel: '1=B',
    semitoneOffset: -1,
    accidentalsCount: 5,
    accidentalsText: '5个升号：#F、#C、#G、#D、#A',
    recommended: false,
    scaleNotes: '7. #1 #2 3 #4 #5 #6 7',
    scaleMidis: [71, 73, 75, 76, 78, 80, 82, 83],
    tip: '几乎全是按推键，只在 3 和 7 松开推键！',
  },
  {
    id: 'Db',
    name: 'bD 大调',
    shortLabel: '1=bD',
    semitoneOffset: 1,
    accidentalsCount: -5,
    accidentalsText: '5个降号：bB、bE、bA、bD、bG',
    recommended: false,
    scaleNotes: 'b2 b3 4 b5 b6 b7 1\' b2\'',
    scaleMidis: [73, 75, 77, 78, 80, 82, 84, 85],
    tip: '半音阶口琴的“隐藏神调”！善用等音 #3=4、#7=1，全程几乎可以锁死推键吹完！',
  },
  {
    id: 'F#',
    name: '#F / bG 大调',
    shortLabel: '1=#F',
    semitoneOffset: 6,
    accidentalsCount: 6,
    accidentalsText: '6个升号：#F #C #G #D #A #E',
    recommended: false,
    scaleNotes: '#4 #5 #6 7 #1\' #2\' #3\' #4\'',
    scaleMidis: [78, 80, 82, 83, 85, 87, 89, 90],
    tip: '终极试炼调！6孔推键吸气起步，注意 #3\' 就是高音 4\'（10孔推键吹气）。',
  },
];

/**
 * Generates the exact physical reed layout for a 12-hole C chromatic harmonica.
 * Strictly follows:
 * - Holes 1-4: C4..B4 (Hole 4 blow = C5)
 * - Holes 5-8: C5..B5 (Hole 8 blow = C6)
 * - Holes 9-12: C6..D7 (Hole 12 draw+slide = D7 MIDI 98, NOT duplicate C7)
 */
export function getHarmonicaLayout(modelId: HarmonicaModelId = '12-hole-c'): HoleReedInfo[] {
  const model = HARMONICA_MODELS[modelId] || HARMONICA_MODELS['12-hole-c'];
  const totalHoles = model.id === '12-hole-c' ? 12 : model.holes;
  const layout: HoleReedInfo[] = [];

  for (let hole = 1; hole <= totalHoles; hole++) {
    const group = Math.floor((hole - 1) / 4);
    const pos = (hole - 1) % 4;
    const baseMidi = 60 + group * 12;
    const blow = baseMidi + BLOW_OFFSETS[pos];
    const blowSlide = blow + 1;
    const draw = baseMidi + DRAW_OFFSETS[pos];
    const isSpecial12DrawSlide = hole === 12;
    const drawSlide = isSpecial12DrawSlide ? 98 : draw + 1; // D7 special rule!

    layout.push({
      hole,
      group,
      posInGroup: pos,
      blow,
      blowSlide,
      draw,
      drawSlide,
      isSpecial12DrawSlide,
    });
  }

  return layout;
}

export const LAYOUT_12_HOLE = getHarmonicaLayout('12-hole-c');

export function midiToNoteName(midi: number, preferFlat = false): string {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const names = preferFlat ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP;
  return `${names[pc]}${octave}`;
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToJianpu(
  midi: number,
  middleCMode: MiddleCMode = 'standard-c5',
  preferFlat = false
): string {
  const baseC = middleCMode === 'standard-c5' ? 72 : 60;
  const diff = midi - baseC;
  const octave = Math.floor(diff / 12);
  const pc = ((diff % 12) + 12) % 12;
  const symbol = (preferFlat ? JIANPU_FLAT_PC : JIANPU_SHARP_PC)[pc];

  if (octave === 0) return symbol;
  if (octave === -1) return `${symbol}.`;
  if (octave === -2) return `${symbol}..`;
  if (octave === 1) return `${symbol}'`;
  if (octave >= 2) return `${symbol}''`;
  return symbol;
}

export function getHoleMidi(
  hole: number,
  breath: BreathDirection,
  slide: boolean,
  modelId: HarmonicaModelId = '12-hole-c'
): number | null {
  const layout = getHarmonicaLayout(modelId);
  const info = layout.find((h) => h.hole === hole);
  if (!info) return null;
  if (breath === 'blow') return slide ? info.blowSlide : info.blow;
  return slide ? info.drawSlide : info.draw;
}

/**
 * Finds all physical hole actions that can produce a target MIDI note on the harmonica.
 */
export function findAllActionsForMidi(
  midi: number,
  modelId: HarmonicaModelId = '12-hole-c'
): HoleAction[] {
  const layout = getHarmonicaLayout(modelId);
  const matches: HoleAction[] = [];

  for (const h of layout) {
    if (h.blow === midi) matches.push({ hole: h.hole, breath: 'blow', slide: false, midi });
    if (h.draw === midi) matches.push({ hole: h.hole, breath: 'draw', slide: false, midi });
    if (h.blowSlide === midi) matches.push({ hole: h.hole, breath: 'blow', slide: true, midi });
    if (h.drawSlide === midi) matches.push({ hole: h.hole, breath: 'draw', slide: true, midi });
  }
  return matches;
}

/**
 * Smart Hole Selection Algorithm for 12-Hole C Chromatic Harmonica:
 * - Resolves duplicate C5 (Hole 4 blow vs Hole 5 blow) & C6 (Hole 8 blow vs Hole 9 blow)
 * - Prefers non-slide natural reeds unless chromatic accidental / D7
 * - Generates Beginner & Pro coaching tips + Slide Anti-Mistake Radar alerts
 */
export function selectBestHoleAction(
  midi: number,
  prevMidi: number | null,
  nextMidi: number | null,
  modelId: HarmonicaModelId = '12-hole-c'
): { action: HoleAction | null; smartReason?: string; enharmonicHint?: string } {
  const candidates = findAllActionsForMidi(midi, modelId);
  if (candidates.length === 0) {
    return { action: null };
  }

  let chosen: HoleAction;
  let smartReason: string | undefined;
  let enharmonicHint: string | undefined;

  // Special smart routing for C5 (MIDI 72)
  if (midi === 72) {
    const hole4 = candidates.find((c) => c.hole === 4 && c.breath === 'blow' && !c.slide);
    const hole5 = candidates.find((c) => c.hole === 5 && c.breath === 'blow' && !c.slide);
    const descendingToLow = nextMidi !== null && nextMidi < 72;
    const stayingFromLow = prevMidi !== null && prevMidi < 72 && (nextMidi === null || nextMidi <= 72);

    if (hole4 && (descendingToLow || stayingFromLow)) {
      chosen = hole4;
      smartReason = descendingToLow
        ? '智能选4孔：顺手接低音不折返'
        : '智能选4孔：从低音上来更省力';
    } else if (hole5) {
      chosen = hole5;
      smartReason = '中音基准起手位，放松轻吹';
    } else {
      chosen = candidates[0];
    }
    enharmonicHint = '等音捷径：也可用 4孔吸+推键 (#7)';
  }
  // Special smart routing for C6 (MIDI 84)
  else if (midi === 84) {
    const hole8 = candidates.find((c) => c.hole === 8 && c.breath === 'blow' && !c.slide);
    const hole9 = candidates.find((c) => c.hole === 9 && c.breath === 'blow' && !c.slide);
    const ascendingToHigh = nextMidi !== null && nextMidi > 84;
    const stayingFromHigh = prevMidi !== null && prevMidi > 84 && (nextMidi === null || nextMidi >= 84);

    if (hole9 && (ascendingToHigh || stayingFromHigh)) {
      chosen = hole9;
      smartReason = ascendingToHigh
        ? '智能选9孔：顺手上高音更连贯'
        : '智能选9孔：从高音回来不折返';
    } else if (hole8) {
      chosen = hole8;
      smartReason = '智能选8孔：留在中音区不跳手';
    } else {
      chosen = candidates[0];
    }
    enharmonicHint = '等音捷径：也可用 8孔吸+推键 (#7)';
  } else {
    // Prefer natural (non-slide) action first
    const natural = candidates.filter((c) => !c.slide);
    chosen = natural.length > 0 ? natural[0] : candidates[0];

    const pc = ((midi % 12) + 12) % 12;
    if (pc === 5 && !chosen.slide) {
      // F natural (4)
      enharmonicHint = `等音捷径：也可 ${chosen.hole}孔吹+推键`;
    }
    if (midi === 98) {
      smartReason = '12孔特例最高音 D7（按推键吸气）';
    }
  }

  return { action: chosen, smartReason, enharmonicHint };
}

export function resolveTokensToNotes(
  tokens: ParsedToken[],
  options: {
    transposeSemitones?: number;
    middleCMode?: MiddleCMode;
    modelId?: HarmonicaModelId;
    preferFlat?: boolean;
  } = {}
): ResolvedNote[] {
  const {
    transposeSemitones = 0,
    middleCMode = 'standard-c5',
    modelId = '12-hole-c',
    preferFlat = false,
  } = options;

  const baseMiddleC = middleCMode === 'standard-c5' ? 72 : 60;

  // Step 1: compute raw MIDI for each token
  const rawMidis: (number | null)[] = tokens.map((token) => {
    if (token.isRest || !token.degree) return null;
    const degOffset = MAJOR_SCALE_SEMITONES[token.degree - 1] ?? 0;
    const accOffset = token.accidental === '#' ? 1 : token.accidental === 'b' ? -1 : 0;
    const octOffset = (token.octaveOffset ?? 0) * 12;
    return baseMiddleC + degOffset + accOffset + octOffset + transposeSemitones;
  });

  // Helper to find nearest non-rest MIDI before/after
  const findPrevMidi = (idx: number): number | null => {
    for (let i = idx - 1; i >= 0; i--) {
      if (rawMidis[i] !== null) return rawMidis[i];
    }
    return null;
  };
  const findNextMidi = (idx: number): number | null => {
    for (let i = idx + 1; i < rawMidis.length; i++) {
      if (rawMidis[i] !== null) return rawMidis[i];
    }
    return null;
  };

  const resolved: ResolvedNote[] = [];
  let lastPlayableNote: ResolvedNote | null = null;

  tokens.forEach((token, idx) => {
    const midi = rawMidis[idx];
    if (midi === null) {
      resolved.push({
        index: idx,
        token,
        midi: null,
        noteName: '休止',
        jianpuDisplay: '0',
        beats: token.beats,
        measureIndex: token.measureIndex,
        barBefore: token.barBefore,
        hole: null,
        breath: null,
        slide: false,
        beginnerTip: '收气停顿一下，趁机用鼻子换口气',
        proTip: '休止：稳住节奏，放松下巴准备下一音',
      });
      return;
    }

    const prevMidi = findPrevMidi(idx);
    const nextMidi = findNextMidi(idx);
    const { action, smartReason, enharmonicHint } = selectBestHoleAction(
      midi,
      prevMidi,
      nextMidi,
      modelId
    );

    const useFlat = preferFlat || (transposeSemitones === 0 && token.accidental === 'b');
    const noteName = midiToNoteName(midi, useFlat);
    const jianpuDisplay =
      transposeSemitones === 0
        ? formatTokenJianpu(token)
        : midiToJianpu(midi, middleCMode, useFlat);

    if (!action) {
      const outNote: ResolvedNote = {
        index: idx,
        token,
        midi,
        noteName,
        jianpuDisplay,
        beats: token.beats,
        measureIndex: token.measureIndex,
        barBefore: token.barBefore,
        hole: null,
        breath: null,
        slide: false,
        outOfRange: true,
        beginnerTip: `超出 12 孔音域（C4~D7），试试换个调或切换中音位置！`,
        proTip: `MIDI ${midi} (${noteName}) 超出 12 孔 C 调物理音域 [60..98]。`,
      };
      resolved.push(outNote);
      return;
    }

    // Slide anti-mistake radar
    let radarAlert: RadarAlert | undefined;
    if (action.slide && lastPlayableNote && lastPlayableNote.slide) {
      radarAlert = {
        type: 'hold-slide',
        text: '🔒 保持按住推键不松手！连续两个半音，直接移孔就好',
      };
    } else if (
      action.slide &&
      lastPlayableNote &&
      lastPlayableNote.midi !== null &&
      midi < lastPlayableNote.midi
    ) {
      radarAlert = {
        type: 'descend-slide',
        text: '💡 推键防错雷达：右手食指顶住推键不动，左手把口琴向右推！',
      };
    }

    const breathCN = action.breath === 'blow' ? '轻吹' : '轻吸';
    const baseTip =
      smartReason ||
      (action.slide
        ? `右手食指按到底推键再${breathCN}`
        : action.hole <= 4
          ? `低音区：放宽口腔、轻柔${breathCN}`
          : action.hole >= 9
            ? `高音区：收细气流、轻柔${breathCN}`
            : `松开推键，放松${breathCN}第 ${action.hole} 孔`);

    const unifiedTip = enharmonicHint ? `${baseTip} · ${enharmonicHint}` : baseTip;
    const beginnerTip = unifiedTip;
    const proTip = unifiedTip;

    const resolvedNote: ResolvedNote = {
      index: idx,
      token,
      midi,
      noteName,
      jianpuDisplay,
      beats: token.beats,
      measureIndex: token.measureIndex,
      barBefore: token.barBefore,
      hole: action.hole,
      breath: action.breath,
      slide: action.slide,
      beginnerTip,
      proTip,
      radarAlert,
      enharmonicHint,
    };

    resolved.push(resolvedNote);
    lastPlayableNote = resolvedNote;
  });

  return resolved;
}

export function formatTokenJianpu(token: ParsedToken): string {
  if (token.isRest || !token.degree) return '0';
  const acc = token.accidental || '';
  const oct = token.octaveOffset ?? 0;
  let octMark = '';
  if (oct === -1) octMark = '.';
  else if (oct <= -2) octMark = '..';
  else if (oct === 1) octMark = "'";
  else if (oct >= 2) octMark = "''";
  return `${acc}${token.degree}${octMark}`;
}

export function getKeyById(keyId: string): MajorKeyInfo {
  return MAJOR_KEYS.find((k) => k.id === keyId) || MAJOR_KEYS[0];
}

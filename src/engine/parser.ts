import { ParsedToken, Song, TimeSignature } from '../types';

/**
 * Minimalist Jianpu Plain-Text Parser
 *
 * Supported tokens (whitespace-separated):
 * - Notes: `1`~`7` (middle octave)
 * - Low octave: `5.` (low), `5..` (double low)
 * - High octave: `1'` (high), `1''` (double high)
 * - Accidentals: `#4`, `b7.`, `#1'`
 * - Duration modifiers:
 *   - default: 1 beat (quarter note)
 *   - `/` suffix: 0.5 beat (eighth note), e.g., `3/`, `5./`
 *   - `//` suffix: 0.25 beat (sixteenth note)
 *   - `-` standalone token: extends previous note by +1 beat
 *   - `-/` standalone token: extends previous note by +0.5 beat (dotted note)
 * - Rest: `0`, `0/`, `0` followed by `-`
 * - Barline: `|`
 */
export function parseJianpuNotation(input: string): {
  tokens: ParsedToken[];
  errors: string[];
} {
  const cleaned = input
    .replace(/\|/g, ' | ')
    .replace(/\r?\n/g, ' ')
    .trim();

  if (!cleaned) {
    return { tokens: [], errors: [] };
  }

  const parts = cleaned.split(/\s+/).filter(Boolean);
  const tokens: ParsedToken[] = [];
  const errors: string[] = [];

  let measureIndex = 0;
  let pendingBarBefore = false;

  const noteRegex = /^([#b]?)([1-7])(\.{1,2}|'{1,2})?(\/{1,2})?$/;
  const restRegex = /^0(\/{1,2})?$/;

  parts.forEach((raw, rawIdx) => {
    if (raw === '|') {
      if (tokens.length > 0) {
        measureIndex += 1;
        pendingBarBefore = true;
      }
      return;
    }

    // Sustain extension tokens: `-` (+1 beat) or `-/` (+0.5 beat)
    if (raw === '-' || raw === '-/') {
      const prev = tokens[tokens.length - 1];
      if (prev) {
        prev.beats += raw === '-' ? 1 : 0.5;
        prev.raw += ` ${raw}`;
      } else {
        errors.push(`第 ${rawIdx + 1} 个符号 "${raw}" 前面没有音符可以延长`);
      }
      return;
    }

    // Rest token: `0`, `0/`, `0//`
    const restMatch = raw.match(restRegex);
    if (restMatch) {
      const slash = restMatch[1] || '';
      const beats = slash === '//' ? 0.25 : slash === '/' ? 0.5 : 1;
      tokens.push({
        id: `tok-${tokens.length}-${rawIdx}`,
        raw,
        isRest: true,
        beats,
        measureIndex,
        barBefore: pendingBarBefore,
      });
      pendingBarBefore = false;
      return;
    }

    // Note token
    const noteMatch = raw.match(noteRegex);
    if (noteMatch) {
      const accidental = (noteMatch[1] || '') as '#' | 'b' | '';
      const degree = Number(noteMatch[2]);
      const octStr = noteMatch[3] || '';
      const slash = noteMatch[4] || '';

      let octaveOffset = 0;
      if (octStr === '.') octaveOffset = -1;
      else if (octStr === '..') octaveOffset = -2;
      else if (octStr === "'") octaveOffset = 1;
      else if (octStr === "''") octaveOffset = 2;

      const beats = slash === '//' ? 0.25 : slash === '/' ? 0.5 : 1;

      tokens.push({
        id: `tok-${tokens.length}-${rawIdx}`,
        raw,
        isRest: false,
        degree,
        accidental,
        octaveOffset,
        beats,
        measureIndex,
        barBefore: pendingBarBefore,
      });
      pendingBarBefore = false;
      return;
    }

    errors.push(`无法识别的记号 "${raw}"`);
  });

  return { tokens, errors };
}

/**
 * Serializes a Song into a clean shareable .txt format
 */
export function exportSongToTxt(song: Song): string {
  const lines = [
    `# 标题: ${song.title}`,
    `# 拍号: ${song.timeSignature}`,
    `# 速度: ${song.bpm}`,
    `# 调性: ${song.keyName || 'C'}`,
    song.tips ? `# 提示: ${song.tips}` : '',
    '',
    song.notation.trim(),
  ].filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''));
  return lines.join('\n') + '\n';
}

/**
 * Parses an imported .txt file with optional `# 标题:` / `# 速度:` / `# 拍号:` metadata headers
 */
export function importSongFromTxt(content: string, fallbackTitle = '导入曲谱'): Omit<Song, 'id'> {
  const lines = content.split(/\r?\n/);
  let title = fallbackTitle.replace(/\.txt$/i, '');
  let bpm = 84;
  let timeSignature: TimeSignature = '4/4';
  let keyName = 'C';
  let tips = '';
  const bodyLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const titleMatch = trimmed.match(/^#\s*(?:标题|title)\s*[:：]\s*(.+)$/i);
    if (titleMatch) {
      title = titleMatch[1].trim();
      continue;
    }
    const bpmMatch = trimmed.match(/^#\s*(?:速度|bpm)\s*[:：]\s*(\d+)/i);
    if (bpmMatch) {
      bpm = Math.max(40, Math.min(160, Number(bpmMatch[1])));
      continue;
    }
    const tsMatch = trimmed.match(/^#\s*(?:拍号|time)\s*[:：]\s*(2\/4|3\/4|4\/4)/i);
    if (tsMatch) {
      timeSignature = tsMatch[1] as TimeSignature;
      continue;
    }
    const keyMatch = trimmed.match(/^#\s*(?:调性|key)\s*[:：]\s*([#b]?[A-G])/i);
    if (keyMatch) {
      keyName = keyMatch[1];
      continue;
    }
    const tipMatch = trimmed.match(/^#\s*(?:提示|tips?)\s*[:：]\s*(.+)$/i);
    if (tipMatch) {
      tips = tipMatch[1].trim();
      continue;
    }
    if (trimmed.startsWith('#') && !/^#[1-7]/.test(trimmed)) {
      // Ignore comment lines unless it starts with a sharp note like `#4`
      continue;
    }

    bodyLines.push(trimmed);
  }

  return {
    title,
    category: 'custom',
    difficulty: 2,
    bpm,
    timeSignature,
    keyName,
    notation: bodyLines.join('\n'),
    tips: tips || '来自外部导入的自定义曲谱',
    isCustom: true,
  };
}

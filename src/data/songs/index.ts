import { MajorKeyInfo, Song } from '../../types';
import { midiToJianpu } from '../../engine/harmonica';
import { FESTIVE_SONGS } from './festive';
import { CLASSIC_SONGS } from './classic';
import { ADVANCED_SONGS } from './advanced';
import { BEGINNER_SONGS } from './beginner';
import { ETUDE_SONGS } from './etude';

/**
 * 曲库总入口：所有曲目按分类拆分在同目录独立文件中，增减曲子直接改对应文件即可。
 */
export const BUILTIN_SONGS: Song[] = [
  ...FESTIVE_SONGS,
  ...CLASSIC_SONGS,
  ...ADVANCED_SONGS,
  ...BEGINNER_SONGS,
  ...ETUDE_SONGS,
];

export { FESTIVE_SONGS, CLASSIC_SONGS, ADVANCED_SONGS, BEGINNER_SONGS, ETUDE_SONGS };

export function buildMajorScaleSong(keyInfo: MajorKeyInfo): Song {
  const preferFlat = keyInfo.accidentalsCount < 0;
  const asc = keyInfo.scaleMidis.map((m) => midiToJianpu(m, 'standard-c5', preferFlat));
  const desc = [...keyInfo.scaleMidis]
    .reverse()
    .slice(1)
    .map((m) => midiToJianpu(m, 'standard-c5', preferFlat));

  const m1 = asc.slice(0, 4).join(' ');
  const m2 = asc.slice(4, 8).join(' ');
  const m3 = desc.slice(0, 4).join(' ');
  const m4 = `${desc.slice(4, 7).join(' ')} -`;

  return {
    id: `scale-${keyInfo.id}`,
    title: `${keyInfo.name} 音阶`,
    composer: keyInfo.shortLabel,
    year: '12大调专项',
    story: keyInfo.tip,
    category: 'etude',
    difficulty: keyInfo.recommended ? 2 : 4,
    bpm: 78,
    timeSignature: '4/4',
    keyName: keyInfo.id,
    notation: `${m1} | ${m2} | ${m3} | ${m4}`,
    tips: keyInfo.tip,
  };
}

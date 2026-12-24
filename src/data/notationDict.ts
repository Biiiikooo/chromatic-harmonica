import { DoubleStopPreset } from '../types';

export const DOUBLE_STOP_PRESETS: DoubleStopPreset[] = [
  {
    id: 'third',
    title: '三度双音 (3rd)',
    subtitle: '甜美温暖 · 含 2 孔直接齐响',
    symbol: '③───',
    mouthSpan: 2,
    blockedCount: 0,
    exampleName: '中音 1 + 3（5孔吹 + 6孔吹）',
    breath: 'blow',
    soundHoles: [5, 6],
    blockedHoles: [],
    midis: [72, 76], // C5 + E5
    techniqueTip: '最容易上手的双音！嘴唇放松含住相邻的 5孔 和 6孔，同时轻吹就能发出温暖的大三度和声（也可用舌堵左孔法含3孔堵最左1孔）。',
    proTip: '半音阶常见可吹三度：7.+2（吸）、1+3（吹）、3+5（吹）、2+4（吸）、4+6（吸）。注意一吹一吸的组合无法同时发声。',
  },
  {
    id: 'fifth',
    title: '五度双音 (5th)',
    subtitle: '空旷宏大 · 含 3 孔，舌堵中间 1 孔',
    symbol: '⑤───',
    mouthSpan: 3,
    blockedCount: 1,
    exampleName: '中音 1 + 5（5孔吹 + 7孔吹，堵住6孔）',
    breath: 'blow',
    soundHoles: [5, 7],
    blockedHoles: [6],
    midis: [72, 79], // C5 + G5
    techniqueTip: '嘴巴含住 5、6、7 三个孔，把舌尖轻轻顶在正中间的 6孔 上堵住气流，让气流从舌头左右两边缝隙进入 5孔 和 7孔！',
    proTip: '适合 1+5（吹）、2+6（吸）。舌尖要轻贴而非死压，确保左右两个发声孔音量平衡。',
  },
  {
    id: 'octave',
    title: '八度双音 (8th)',
    subtitle: '气势磅礴 · 含 5 孔，舌堵中间 3 孔',
    symbol: '⑧───',
    mouthSpan: 5,
    blockedCount: 3,
    exampleName: '中音 1 + 高音 1\'（5孔吹 + 9孔吹，堵住6/7/8孔）',
    breath: 'blow',
    soundHoles: [5, 9],
    blockedHoles: [6, 7, 8],
    midis: [72, 84], // C5 + C6
    techniqueTip: '终极炫技！嘴角舒展含住 5~9 共五个孔，把舌面自然摊平轻堵住中间的 6、7、8 三个孔，左右嘴角各留 1 个孔位同时吹响，立刻像两把口琴齐奏！',
    proTip: '12孔口琴的八度音程任意音都能吹出！因为每 4 孔一个循环，相差 4 个孔距（共含 5 孔）正好同吹同吸差一个纯八度。',
  },
];

export interface NotationDictItem {
  id: string;
  symbol: string;
  name: string;
  category: 'articulation' | 'ornament' | 'accidental' | 'dynamics' | 'repeat';
  plainDesc: string;
  harmonicaHowTo: string;
}

export const NOTATION_DICT: NotationDictItem[] = [
  // 演奏法
  {
    id: 'staccato',
    symbol: '▼ / •',
    name: '顿音（跳音 Staccato）',
    category: 'articulation',
    plainDesc: '把音吹得短促、轻巧、有弹性，像皮球落地弹起一样。',
    harmonicaHowTo: '舌尖轻触上齿龈发 "tu"（吹）或 "du/ku"（吸），出音立刻收气切断。',
  },
  {
    id: 'accent',
    symbol: '>',
    name: '重音记号（Accent）',
    category: 'articulation',
    plainDesc: '这个音要吹得比周围更突出、坚强有力。',
    harmonicaHowTo: '腹部丹田瞬间加一点气力，配合清晰的舌头吐音起头。',
  },
  {
    id: 'slur-tie',
    symbol: '⌒',
    name: '连音线 / 圆滑线',
    category: 'articulation',
    plainDesc: '连相同音高时合成一个长音；连不同音高时要求圆滑连贯不断气。',
    harmonicaHowTo: '气息保持不断流，掌根丝滑移琴，不要在音符间做吐音切断。',
  },
  {
    id: 'tenuto',
    symbol: '—',
    name: '保持音记号',
    category: 'articulation',
    plainDesc: '把这个音的时值吹得饱满满格，音色扎实。',
    harmonicaHowTo: '平稳送气撑满整拍，直到下一拍最后一刻再切换。',
  },

  // 装饰音
  {
    id: 'trill',
    symbol: 'tr / tr~~~',
    name: '颤音（Trill）',
    category: 'ornament',
    plainDesc: '主音和它上方相邻的半音或全音快速均匀地交替响起。',
    harmonicaHowTo: '半音颤音（如 3-#3、7-1）最简单：左手稳住琴，右手食指极速连续按放推键即可！',
  },
  {
    id: 'mordent',
    symbol: '〰',
    name: '波音（Mordent）',
    category: 'ornament',
    plainDesc: '主音与上方或下方相邻音快速来回“抖一下”（一到两次）后回到主音。',
    harmonicaHowTo: '比颤音更短促精巧，常用于民族风或巴洛克乐曲点缀。',
  },
  {
    id: 'glissando',
    symbol: '↗ / ↘',
    name: '滑音（压音 / Bend）',
    category: 'ornament',
    plainDesc: '音高像滑梯一样无级平滑升高（上滑音）或降低（下滑音）。',
    harmonicaHowTo: '舌尖微拱靠近发声孔收窄气道，气压变化让音高微降半音再放开恢复。',
  },
  {
    id: 'arpeggio',
    symbol: '⌇ / ↗',
    name: '琶音 / 刮奏',
    category: 'ornament',
    plainDesc: '把和弦里的音由低到高快速像拨竖琴一样依次扫过。',
    harmonicaHowTo: '因为吹气孔全是 C 大三和弦（1-3-5-1），吹气同时双手快速向右滑琴就是超炫琶音！',
  },

  // 升降还原号
  {
    id: 'sharp',
    symbol: '#',
    name: '升记号（Sharp）',
    category: 'accidental',
    plainDesc: '把这个音升高半个音（楼梯往上踩半级）。',
    harmonicaHowTo: '右手食指果断将推键按到底！',
  },
  {
    id: 'flat',
    symbol: 'b',
    name: '降记号（Flat）',
    category: 'accidental',
    plainDesc: '把这个音降低半个音（如 b7 等于 #6）。',
    harmonicaHowTo: '找它左边相邻音的孔位，按下推键即可（如 b7 = 按推键吸 6 孔所在位置即 3/7 孔吸+推键）。',
  },
  {
    id: 'natural',
    symbol: '♮',
    name: '还原记号（Natural）',
    category: 'accidental',
    plainDesc: '取消前面出现过的升号或降号，恢复成自然本音。',
    harmonicaHowTo: '松开右侧推键，让弹簧完全弹回原位！',
  },

  // 力度记号
  {
    id: 'dynamics-soft',
    symbol: 'ppp / pp / p / mp',
    name: '弱力度家族（最弱 → 中弱）',
    category: 'dynamics',
    plainDesc: 'ppp 最弱、pp 很弱、p 弱、mp 中弱，营造细腻耳语感。',
    harmonicaHowTo: '不是憋气，而是放慢流速、保持气息温暖贴合簧片轻响。',
  },
  {
    id: 'dynamics-loud',
    symbol: 'mf / f / ff / fff',
    name: '强力度家族（中强 → 最强）',
    category: 'dynamics',
    plainDesc: 'mf 中强、f 强、ff 很强、fff 最强，情绪推向高潮。',
    harmonicaHowTo: '打开口腔与喉咙共鸣腔，靠腹式深呼吸发力，切忌猛吸猛吹伤簧片！',
  },
  {
    id: 'cresc-dim',
    symbol: 'cresc. <  /  dim. >',
    name: '渐强 / 渐弱 & fp / sf',
    category: 'dynamics',
    plainDesc: '音量平滑变大（渐强）或变小（渐弱）；fp 强后突弱，sf 突强。',
    harmonicaHowTo: '配合左手掌心开合（合拢更柔和，打开更明亮）能让渐强渐弱更有画面感！',
  },

  // 反复记号
  {
    id: 'repeat-bar',
    symbol: '‖:  :‖',
    name: '段落反复记号',
    category: 'repeat',
    plainDesc: '夹在两个带点双竖线之间的乐段要再演奏一遍（可配 1. / 2. 跳房子不同结尾）。',
    harmonicaHowTo: '遇到跳房子时：第一遍走 [1.] 回到起点，第二遍直接跳过 [1.] 走 [2.]。',
  },
  {
    id: 'dc-fine',
    symbol: 'D.C. / Fine',
    name: '从头反复至结束',
    category: 'repeat',
    plainDesc: 'D.C. (Da Capo) 表示回到整首曲子最开头重吹，一直吹到写着 Fine 的地方结束。',
    harmonicaHowTo: '提前看清 Fine 的位置，避免吹过头哦！',
  },
  {
    id: 'ds-segno',
    symbol: 'D.S. / 𝄋 / ⊕',
    name: '中途反复 & 尾声跳转',
    category: 'repeat',
    plainDesc: 'D.S. (Dal Segno) 表示回到 𝄋 记号处重吹；遇到 ⊕(Coda) 则跳转到尾声段结束。',
    harmonicaHowTo: '口诀：D.C. 回最头，D.S. 找花 S（𝄋），见 Fine 就收尾！',
  },
];

import { Song } from '../../types';

/** 基本功专项练习 — 增删曲目直接编辑本数组即可 */
export const ETUDE_SONGS: Song[] = [
  {
    "id": "etude-mid-scale",
    "title": "中音爬楼梯",
    "composer": "基本功 01",
    "year": "每日热身",
    "story": "从最稳定的中音 5 孔起步，练熟一吹一吸音阶与 1-3-5-1' 吹气和弦，建立最初的口腔与孔位记忆。",
    "category": "etude",
    "difficulty": 1,
    "bpm": 78,
    "timeSignature": "4/4",
    "keyName": "C",
    "notation": "1 2 3 4 | 5 6 7 1' | 1' 7 6 5 | 4 3 2 1 | 1 3 5 1' | 1' 5 3 1 | 2 4 6 7 | 6 4 2 1 | 1 2 3 5 | 6 5 3 2 | 1 - - -",
    "tips": "全程松开推键，每个音起头干净利落。"
  },
  {
    "id": "etude-thirds",
    "title": "三度模进移琴",
    "composer": "基本功 02",
    "year": "手眼协调",
    "story": "1-3-2-4 交替跨孔模进，专门训练“头不动、靠双手掌根像雨刷一样精准移琴”，快速告别串音。",
    "category": "etude",
    "difficulty": 2,
    "bpm": 84,
    "timeSignature": "4/4",
    "keyName": "C",
    "notation": "1 3 2 4 | 3 5 4 6 | 5 7 6 1' | 7 2' 1' - | 1' 6 7 5 | 6 4 5 3 | 4 2 3 1 | 2 7. 1 - | 1/ 3/ 2/ 4/ 3/ 5/ 4/ 6/ | 5/ 7/ 6/ 1'/ 1' -",
    "tips": "保持嘴唇内侧湿润贴合，手腕放松。"
  },
  {
    "id": "etude-low-register",
    "title": "低音区浑厚长音",
    "composer": "基本功 03",
    "year": "低音专攻",
    "story": "针对 1–4 孔厚重簧片设计的长音练习，练会放宽口腔、轻柔送气，彻底解决低音发闷发哑。",
    "category": "etude",
    "difficulty": 2,
    "bpm": 68,
    "timeSignature": "4/4",
    "keyName": "C",
    "notation": "1. - 2. - | 3. - 4. - | 5. - 6. - | 7. - 1 - | 1 - 7. - | 6. - 5. - | 4. - 3. - | 2. - 1. - | 1. 3. 5. 1 | 5. 3. 1. -",
    "tips": "力度放轻、口腔放大、稍微深含一点。"
  },
  {
    "id": "etude-high-register",
    "title": "高音区清亮聚焦",
    "composer": "基本功 04",
    "year": "高音专攻",
    "story": "针对 9–12 孔短薄簧片，训练微收口型与集中柔和气流，并包含 12 孔推键吸气最高音 D7。",
    "category": "etude",
    "difficulty": 3,
    "bpm": 72,
    "timeSignature": "4/4",
    "keyName": "C",
    "notation": "1' 2' 3' 4' | 5' 6' 7' 1'' | 1'' 2'' 1'' 7' | 6' 5' 4' 3' | 2' 1' 2' 3' | 5' 3' 1' -",
    "tips": "切忌猛吹，气息收细集中即可清亮发音。"
  },
  {
    "id": "etude-tonguing",
    "title": "吐音颗粒感连击",
    "composer": "基本功 05",
    "year": "吐音专攻",
    "story": "同音连续八分音符节奏操，专门训练单吐（tu）与双吐（tu-ku）的清晰颗粒感与稳定节拍。",
    "category": "etude",
    "difficulty": 2,
    "bpm": 98,
    "timeSignature": "4/4",
    "keyName": "C",
    "notation": "1/ 1/ 1/ 1/ 2/ 2/ 2/ 2/ | 3/ 3/ 3/ 3/ 4/ 4/ 4/ 4/ | 5/ 5/ 5/ 5/ 6/ 6/ 6/ 6/ | 7/ 7/ 7/ 7/ 1' - | 1'/ 1'/ 5/ 5/ 3/ 3/ 1/ 1/ | 2/ 2/ 5./ 5./ 1 -",
    "tips": "切到「吐音」音色，跟着节拍器练稳颗粒感。"
  },
  {
    "id": "smart-hole-bridge",
    "title": "高低音智能衔接",
    "composer": "基本功 06",
    "year": "选孔专攻",
    "story": "集中训练同音异孔（4孔吹 vs 5孔吹、8孔吹 vs 9孔吹）的顺滑切换，减少手部多余折返。",
    "category": "etude",
    "difficulty": 2,
    "bpm": 78,
    "timeSignature": "4/4",
    "keyName": "C",
    "notation": "3 2 1 7. | 6. 7. 1 2 | 5 6 7 1' | 2' 3' 2' 1' | 7 6 5 4 | 3 2 1 7. | 1 - - -",
    "tips": "留意 2→1→7. 自动切 4 孔吹，7→1'→2' 自动切 9 孔吹。"
  },
  {
    "id": "chromatic-12",
    "title": "12半音爬楼梯",
    "composer": "基本功 07",
    "year": "推键专攻",
    "story": "完整走遍一个八度全部 12 个半音的上下行推键练习，并触发下行左手推琴提示。",
    "category": "etude",
    "difficulty": 4,
    "bpm": 74,
    "timeSignature": "4/4",
    "keyName": "C",
    "notation": "1 #1 2 #2 | 3 4 #4 5 | #5 6 #6 7 | 1' 7 b7 6 | b6 5 b5 4 | 3 b3 2 b2 | 1 - - -",
    "tips": "上行果断按到底；下行遇降半音看雷达提示用左手推琴法。"
  }
];

export interface QuestDef {
  id: string;
  number: number;
  chapter: 'zero' | 'foundation' | 'registers' | 'chromatic' | 'mastery';
  chapterLabel: string;
  title: string;
  subtitle: string;
  xpReward: number;
  badgeName: string;
  coachLine: string;
  objective: string;
  practiceSongId?: string;
  practiceSongLabel?: string;
}

export const QUEST_CHAPTERS: {
  id: QuestDef['chapter'];
  code: string;
  title: string;
  subtitle: string;
  gradient: string;
  accentColor: string;
}[] = [
  {
    id: 'zero',
    code: 'STAGE 00',
    title: '零基础乐理 & 选琴保养',
    subtitle: '上下小圆点含义、吹吸簧片解剖、什么是调、有膜 vs 无膜与护琴',
    gradient: 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)',
    accentColor: '#06b6d4',
  },
  {
    id: 'foundation',
    code: 'STAGE 01',
    title: '持琴含法与中音阶梯',
    subtitle: '第5孔与干净音头、四孔密码、什么是舌堵与 U 型含法',
    gradient: 'linear-gradient(135deg, #10b981 0%, #0ea5e9 100%)',
    accentColor: '#10b981',
  },
  {
    id: 'registers',
    code: 'STAGE 02',
    title: '三区音域与节奏律动',
    subtitle: '低高音发声秘诀、智能选孔、拍号附点与三连音切分音',
    gradient: 'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)',
    accentColor: '#6366f1',
  },
  {
    id: 'chromatic',
    code: 'STAGE 03',
    title: '推键、等音与 12 大调',
    subtitle: '半音阶推键、左手推琴法、等音黑科技与 G 大调实战',
    gradient: 'linear-gradient(135deg, #f59e0b 0%, #f43f5e 100%)',
    accentColor: '#f59e0b',
  },
  {
    id: 'mastery',
    code: 'STAGE 04',
    title: '大师炫技与双音和声',
    subtitle: '吐音、震音 vs 颤音区别、压音滑音、琶音与舌堵双音',
    gradient: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
    accentColor: '#a855f7',
  },
];

export const QUESTS: QuestDef[] = [
  // === STAGE 00: 零基础乐理与选琴保养 ===
  {
    id: 'quest-01',
    number: 1,
    chapter: 'zero',
    chapterLabel: '零基础启蒙',
    title: '读懂 1234567 与上下小圆点',
    subtitle: '为什么有的点在上面、有的在下面、甚至有两个点？',
    xpReward: 100,
    badgeName: '识谱启蒙生',
    coachLine:
      '完全零乐理也能 1 分钟看懂简谱！数字 1~7 就是唱的 Do Re Mi Fa Sol La Si。数字光秃秃是【中音】；正下方加一点是【低八度】（更粗浑厚）；正上方加一点是【高八度】（更明亮）；正上方两点就是【倍高八度】（超高音）！',
    objective: '依次点击下方 4 个不同八度的 Do，亲耳听清上下圆点的区别！',
  },
  {
    id: 'quest-02',
    number: 2,
    chapter: 'zero',
    chapterLabel: '零基础启蒙',
    title: '口琴内部解剖：为啥吹吸音不同？',
    subtitle: '1 个孔里藏着 4 片簧片！吹/吸 × 松键/按键',
    xpReward: 100,
    badgeName: '簧片解剖师',
    coachLine:
      '为什么同一个孔上排和下排数字不一样？因为每个琴孔内部藏着独立的【吹气簧片】和【吸气簧片】！吹气时只有吹簧震动，吸气时只有吸簧震动。再加上推键切换上下两排音道，一个孔能吹出整整 4 个不同的音！',
    objective: '点击解剖图里的 4 片簧片，听完第 5 孔能发出的全部 4 个音！',
  },
  {
    id: 'quest-03',
    number: 3,
    chapter: 'zero',
    chapterLabel: '零基础启蒙',
    title: '什么是“调”与全音 / 半音？',
    subtitle: '用 KTV 升降调和钢琴黑白键一秒听懂',
    xpReward: 120,
    badgeName: '音律破壁人',
    coachLine:
      '“C调、G调、F调”听着玄乎，其实就是 KTV 里的【升调/降调】！不同调决定了整首歌听起来更高亮还是更柔和，也决定了要按几次推键（踩几个黑键）。钢琴相邻两键（白到黑）叫【半音】，隔开一个键（白到白中间夹黑键）叫【全音】！',
    objective: '点击下方迷你钢琴键，对比听清「全音」与「半音」，并体验 KTV 一键变调！',
  },
  {
    id: 'quest-04',
    number: 4,
    chapter: 'zero',
    chapterLabel: '零基础启蒙',
    title: '有膜 vs 无膜区别 & 保养护琴',
    subtitle: '防风膜片作用、冷天暖琴防粘膜、正确洗琴法',
    xpReward: 120,
    badgeName: '护琴小卫士',
    coachLine:
      '半音阶口琴分【有膜（带防风膜片）】和【无膜】两类：有膜气密性超高、省气、能压音，但冷天易冷凝水粘膜（吹前先用手捂热！）且严禁热水洗；无膜不怕粘膜、更皮实耐冲洗，但稍微费气一点。无论哪种，吹前漱口、严禁猛吹都是长寿铁律！',
    objective: '看完对比卡片，答对 2 道选琴与保养问答即可通关',
  },

  // === STAGE 01: 持琴含法与中音阶梯 ===
  {
    id: 'quest-05',
    number: 5,
    chapter: 'foundation',
    chapterLabel: '持琴与中音',
    title: '唤醒第 5 孔 & 干净音头',
    subtitle: '吹气 1 · 吸气 2 · 告别“吹蜡烛”猛吹',
    xpReward: 120,
    badgeName: '初啼新星',
    coachLine:
      '先搞定最核心的【第 5 孔】：轻吹是中音 1(Do)，轻吸是 2(Re)。发声别像吹蜡烛猛吹，舌根微弓轻挡一下气再利落放开，就能吹出水晶般清脆的“音头”！',
    objective: '在口琴上依次点亮试听【5孔吹(1)】和【5孔吸(2)】',
    practiceSongId: 'etude-mid-scale',
    practiceSongLabel: '专项01 · 中音爬楼梯',
  },
  {
    id: 'quest-06',
    number: 6,
    chapter: 'foundation',
    chapterLabel: '持琴与中音',
    title: '破解四孔密码 & 掌根移琴',
    subtitle: '5–8 孔听音寻宝 · 头不动、掌根平推',
    xpReward: 150,
    badgeName: '四孔破译者',
    coachLine:
      '12 孔口琴是“四孔复读机”：每 4 个孔是一组完整音阶（吹气 1-3-5-高1，吸气 2-4-6-7）。换孔时头稳如泰山，两掌根紧贴像雨刷一样摆动——向左推近高音，向右推近低音！',
    objective: '连续找出 3 个指定的 5–8 孔吹/吸音位',
    practiceSongId: 'etude-thirds',
    practiceSongLabel: '专项02 · 三度模进移琴训练',
  },
  {
    id: 'quest-07',
    number: 7,
    chapter: 'foundation',
    chapterLabel: '持琴与中音',
    title: '什么是“舌堵”？双含法全解析',
    subtitle: '舌堵单音（浑厚抒情）vs U型卷舌（灵动欢快）',
    xpReward: 150,
    badgeName: '单音掌控者',
    coachLine:
      '新手常问“舌堵到底是啥？”其实超好懂：嘴巴自然含住 3 个孔，用舌尖像“小塞子”一样轻贴堵住左边 2 个孔，让气流只从最右边 1 个孔进出！另一种则是噘嘴 U 型卷舌直接含 1 个孔。记住用湿润的【嘴唇内侧】含琴，并学会【鼻子辅助换气】！',
    objective: '查看含法图解，点击切换感受两种含法与鼻换气要领并答对小测！',
    practiceSongId: 'find-friend-book',
    practiceSongLabel: '找朋友 · 完整版',
  },

  // === STAGE 02: 三区音域与节奏律动 ===
  {
    id: 'quest-08',
    number: 8,
    chapter: 'registers',
    chapterLabel: '三区与律动',
    title: '低音与高音发声秘籍 + D7 彩蛋',
    subtitle: '专治低音吹不响、高音发尖卡音',
    xpReward: 150,
    badgeName: '三区漫游者',
    coachLine:
      '低音簧片厚，要【深含 + 放大口腔 + 轻柔送气】才圆润不哑；高音簧片薄，要【缩小口型 + 口腔微收 + 气息集中】才清亮不刺耳！另外第 12 孔按推键吸气是全琴最高音 D7（倍高音 2）！',
    objective: '依次试听低音【1孔吹】、高音【9孔吹】及彩蛋【12孔推键吸(D7)】',
    practiceSongId: 'etude-low-register',
    practiceSongLabel: '专项03 · 低音区浑厚长音',
  },
  {
    id: 'quest-09',
    number: 9,
    chapter: 'registers',
    chapterLabel: '三区与律动',
    title: '智能选孔谜题（4孔吹 vs 5孔吹）',
    subtitle: '同音异孔怎么选才不手忙脚乱？',
    xpReward: 150,
    badgeName: '最强大脑',
    coachLine:
      '4 孔吹和 5 孔吹都能吹出中音 1(C5)！当旋律下行 `2 → 1 → 7.`（从 5 孔吸往下走到 4 孔吸），中间的 1 应该选哪一孔才最顺滑？听听两种方案对比！',
    objective: '对比试听两种走法，选出最优孔位解开谜题',
    practiceSongId: 'smart-hole-bridge',
    practiceSongLabel: '专项06 · 高低音智能选孔衔接',
  },
  {
    id: 'quest-10',
    number: 10,
    chapter: 'registers',
    chapterLabel: '三区与律动',
    title: '拍号、附点、三连音与切分音',
    subtitle: '数字后面的横线/下划线/小圆点都是啥时值？',
    xpReward: 160,
    badgeName: '节奏大师',
    coachLine:
      '纯零基础节奏速记：单独数字=1拍；后面加 `-` =再拉长1拍；数字底下加横线 = 缩短成半拍；数字右边加小附点 = 延长一半时值！进阶炫酷节奏则是 1 拍均分 3 下的【三连音】和弱拍抢强拍的【切分音】！',
    objective: '在节奏对比台逐一试听八分音符、三连音与切分音',
    practiceSongId: 'ode-to-joy',
    practiceSongLabel: '欢乐颂 · 完整 A-B-A 版',
  },

  // === STAGE 03: 推键、等音与 12 大调 ===
  {
    id: 'quest-11',
    number: 11,
    chapter: 'chromatic',
    chapterLabel: '推键与转调',
    title: '推键黑魔法 & 左手推琴法',
    subtitle: '楼梯半级台阶 (#/b) + 下行降音秘籍',
    xpReward: 180,
    badgeName: '半音魔法师',
    coachLine:
      '按下右侧推键，所有吹/吸立刻升高半音！旋律下行遇到降半音（如 1→b7.）时，右手食指顶住推键不动、左手把口琴向右轻推，推键就会自然顺滑地按进去！',
    objective: '先听松开推键的 5 孔吹(1)，再按住推键听 5 孔吹(#1)',
    practiceSongId: 'chromatic-12',
    practiceSongLabel: '12半音爬楼梯 · 推键雷达专项',
  },
  {
    id: 'quest-12',
    number: 12,
    chapter: 'chromatic',
    chapterLabel: '推键与转调',
    title: '等音黑科技 (#3=4, #7=1)',
    subtitle: '换个吹吸方向，乐句立刻丝滑一倍',
    xpReward: 180,
    badgeName: '等音策士',
    coachLine:
      '因为 3 和 4、7 和 1 之间天生只差半音，所以【6孔按推键吹(#3)】和【6孔吸(4)】是完全相同的音！同样【4孔按推键吸(#7)】也等于【5孔吹(1)】。亲耳验证这个独门捷径吧！',
    objective: '在口琴上对比试听【6孔吸(4)】和【6孔推键吹(#3)】',
  },
  {
    id: 'quest-13',
    number: 13,
    chapter: 'chromatic',
    chapterLabel: '推键与转调',
    title: '勇闯 12 大调（G 大调入门）',
    subtitle: '只按 #4 一个推键解锁巴赫名曲',
    xpReward: 200,
    badgeName: '转调先锋',
    coachLine:
      '一把 C 调半音阶就能吹遍 12 大调！先拿下最友好的【G 大调】：整个音阶只需在 #4（6 孔推键吸气）按一次推键，其余全是自然音，吹完立刻能挑战巴赫小步舞曲！',
    objective: '在音阶或口琴上亲手吹响 G 大调唯一黑键【6孔推键吸(#4)】',
    practiceSongId: 'bach-minuet-g',
    practiceSongLabel: '巴赫 G 大调小步舞曲 · 完整版',
  },

  // === STAGE 04: 炫技与双音和声 ===
  {
    id: 'quest-14',
    number: 14,
    chapter: 'mastery',
    chapterLabel: '大师炫技',
    title: '吐音家族 & 震音魔法（什么是震音？）',
    subtitle: '平吹 · 单吐(tu) · 双吐(tu-ku) · 左手手震音',
    xpReward: 200,
    badgeName: '音色魔术师',
    coachLine:
      '【吐音】是用舌尖轻发 "tu" 把音切出清脆颗粒感；【震音 (Vibrato)】则是让**同一个音**像歌手拉长音一样产生温暖的波浪起伏（左手掌心在琴背有节奏开合即可制造“瓦瓦”手震音）！',
    objective: '在音效对比台逐一试听 4 种专业音色表现',
    practiceSongId: 'etude-tonguing',
    practiceSongLabel: '专项05 · 吐音颗粒感连击',
  },
  {
    id: 'quest-15',
    number: 15,
    chapter: 'mastery',
    chapterLabel: '大师炫技',
    title: '颤音、压音滑音 & 琶音（颤音 vs 震音！）',
    subtitle: '颤音是两音极速抖动 · 压音滑音 · C 和弦刮奏',
    xpReward: 220,
    badgeName: '炫技演奏家',
    coachLine:
      '千万别混！【震音】是 1 个音微微起伏；【颤音 (Trill)】是**两个相邻音极速来回抖动**（如 3-4-3-4，只需右手食指极速按放推键！）。再搭配【压音滑音】和【C和弦吹气琶音刮奏】，你就能驾驭《野蜂飞舞》和《单簧管波尔卡》！',
    objective: '逐一试听对比推键颤音、大二度颤音、压音滑音与琶音刮奏',
    practiceSongId: 'bumblebee',
    practiceSongLabel: '野蜂飞舞 (炫技挑战)',
  },
  {
    id: 'quest-16',
    number: 16,
    chapter: 'mastery',
    chapterLabel: '大师炫技',
    title: '终极 Boss：舌堵双音和声',
    subtitle: '三度(含2孔) · 五度(含3堵1) · 八度(含5堵3)',
    xpReward: 300,
    badgeName: '半音阶大师',
    coachLine:
      '终极试炼！一个人吹出重奏和声：三度含 2 孔齐响；五度含 3 孔、舌尖轻堵正中 1 孔；八度含 5 孔、舌面轻堵中间 3 孔，让左右两端同时共振！',
    objective: '逐一体验并试听三度、五度、八度真实双音和声',
    practiceSongId: 'canon-in-d',
    practiceSongLabel: '卡农 · 完整四段变奏版',
  },
];

export function computeLevelInfo(xp: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const levels = [
    { minXp: 0, title: '音乐萌新' },
    { minXp: 250, title: '识谱学徒' },
    { minXp: 600, title: '单音旅人' },
    { minXp: 1050, title: '推键见习生' },
    { minXp: 1600, title: '半音阶骑士' },
    { minXp: 2200, title: '独奏大师' },
  ];

  let idx = 0;
  for (let i = levels.length - 1; i >= 0; i--) {
    if (xp >= levels[i].minXp) {
      idx = i;
      break;
    }
  }

  const currMin = levels[idx].minXp;
  const nextMin = levels[idx + 1]?.minXp ?? currMin + 500;
  const span = nextMin - currMin;
  const currentLevelXp = xp - currMin;
  const progressPct = Math.min(100, Math.round((currentLevelXp / span) * 100));

  return {
    level: idx + 1,
    title: levels[idx].title,
    currentLevelXp,
    nextLevelXp: span,
    progressPct,
  };
}

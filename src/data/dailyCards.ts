export type DailyCardKind = 'encourage' | 'theory' | 'story';

export interface DailyCardItem {
  id: string;
  kind: DailyCardKind;
  badge: string;
  text: string;
}

/**
 * 每日音乐签（独立配置文件：增删条目直接编辑这里即可）
 * - encourage: 每日励志
 * - theory: 乐理小知识
 * - story: 音乐小故事
 */
export const DAILY_CARDS: DailyCardItem[] = [
  // 励志鼓励
  {
    id: 'enc-1',
    kind: 'encourage',
    badge: '今日鼓励',
    text: '每天只吹稳 10 分钟，一个月后你会惊讶地发现自己已经能完整吹完好几首歌。',
  },
  {
    id: 'enc-2',
    kind: 'encourage',
    badge: '今日鼓励',
    text: '吹错音一点都不丢人，卡壳的那两个音单独慢吹 4 遍，比从头重吹 20 遍管用得多。',
  },
  {
    id: 'enc-3',
    kind: 'encourage',
    badge: '今日鼓励',
    text: '好听的秘诀从来不是吹得快，而是把每一个慢音吹得平稳、干净、有呼吸感。',
  },
  {
    id: 'enc-4',
    kind: 'encourage',
    badge: '今日鼓励',
    text: '别和别人比进度，你今天比昨天少串了一个孔，就已经是在变强了。',
  },
  {
    id: 'enc-5',
    kind: 'encourage',
    badge: '今日鼓励',
    text: '半音阶口琴是可以装进口袋陪你走一辈子的乐器，放轻松，享受声音响起的那一刻。',
  },

  // 乐理小知识
  {
    id: 'thy-1',
    kind: 'theory',
    badge: '乐理小知识',
    text: '为什么 12 孔半音阶不用背 48 个孔位？因为它只是把「吹 1-3-5-高1、吸 2-4-6-7」这 4 个孔重复了 3 遍。',
  },
  {
    id: 'thy-2',
    kind: 'theory',
    badge: '乐理小知识',
    text: '高音区（9–12 孔）的簧片又短又薄，越用力猛吹越容易卡住哑音，把气流收细轻轻送进去反而最响亮。',
  },
  {
    id: 'thy-3',
    kind: 'theory',
    badge: '乐理小知识',
    text: '音符右边只要带一个小圆点（附点），就代表把原来的时长再多拖一半，比如原本数 2 下，加点就数 3 下。',
  },
  {
    id: 'thy-4',
    kind: 'theory',
    badge: '乐理小知识',
    text: '3/4 拍就是华尔兹圆舞曲的「咚-恰-恰」，第一拍重、后两拍轻，《平安夜》《蓝色多瑙河》都是它。',
  },
  {
    id: 'thy-5',
    kind: 'theory',
    badge: '乐理小知识',
    text: '中音 1（C5）在 12 孔琴上有 3 种吹法：5 孔吹、4 孔吹，还有 4 孔按推键吸，按前后旋律顺手选最省力。',
  },
  {
    id: 'thy-6',
    kind: 'theory',
    badge: '乐理小知识',
    text: '吹久了觉得胸闷头晕？记住用鼻子偷偷换气：气不够用鼻补吸，气太满用鼻悄悄吐出去。',
  },

  // 音乐小故事
  {
    id: 'sty-1',
    kind: 'story',
    badge: '音乐小故事',
    text: '1965 年双子座 6 号宇航员偷偷带了一把口琴飞上太空，并在轨道上吹了《铃儿响叮当》，它是人类第一件在太空演奏的乐器！',
  },
  {
    id: 'sty-2',
    kind: 'story',
    badge: '音乐小故事',
    text: '1818 年平安夜奥地利小教堂管风琴突然坏了，神父和风琴师连夜改用吉他首演了《平安夜》，没想到就此传遍全世界。',
  },
  {
    id: 'sty-3',
    kind: 'story',
    badge: '音乐小故事',
    text: '1877 年爱迪生发明留声机后，录下的第一段人类声音就是童谣《玛丽有只小羊羔》。',
  },
  {
    id: 'sty-4',
    kind: 'story',
    badge: '音乐小故事',
    text: '贝多芬写完《欢乐颂》首演时双耳已经全聋，曲终后他没听见雷鸣掌声，直到女低音牵着他转身才看到沸腾的人群。',
  },
  {
    id: 'sty-5',
    kind: 'story',
    badge: '音乐小故事',
    text: '舒伯特著名的《小夜曲》，相传是他某天在维也纳小酒馆里灵感突发，直接翻过菜单背面一气呵成写出来的。',
  },
  {
    id: 'sty-6',
    kind: 'story',
    badge: '音乐小故事',
    text: '意大利歌剧大师普契尼非常喜爱中国民歌《茉莉花》，1926 年特意把这段江南旋律写进了传世歌剧《图兰朵》。',
  },
];

import React, { useEffect, useMemo, useState } from 'react';
import { BreathDirection, MiddleCMode, Song, UserProgress } from '../types';
import { computeLevelInfo, QUEST_CHAPTERS, QUESTS, QuestDef } from '../data/quests';
import { DOUBLE_STOP_PRESETS } from '../data/notationDict';
import { HarmonicaVisual, JianpuPitchGlyph } from './HarmonicaVisual';
import { ArcadeHub } from './ArcadeHub';
import { audioEngine } from '../engine/audio';
import { useViewportSize } from '../hooks/useViewportSize';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  Flame,
  Gamepad2,
  Music2,
  Play,
  Sparkles,
  Target,
  Trophy,
  Volume2,
} from 'lucide-react';

interface QuestAdventureProps {
  progress: UserProgress;
  allSongs: Song[];
  activeSongId?: string;
  middleCMode: MiddleCMode;
  initialMode?: 'quests' | 'arcade';
  onModeHandled?: () => void;
  onCompleteQuest: (quest: QuestDef) => void;
  onEarnXp: (xp: number, triggerConfetti?: boolean) => void;
  onJumpToPracticeSong: (songId: string) => void;
}

const Q4_CARE_QUESTIONS = [
  {
    q: '冬天拿起【有膜（带防风膜片）】半音阶口琴直接猛吹，容易发生“噗噗”粘膜声，正确做法是？',
    options: [
      { text: '吹之前先用手心把琴身捂热几秒钟，减少温差冷凝水，且平时绝不用热水泡洗', correct: true },
      { text: '用开水烫一下吹嘴再用力吹开', correct: false },
    ],
    explain: '完全正确！热水会把内部防风膜片烫卷报废，手心暖琴 + 吹前漱口 + 冷水轻刷才是正解！',
  },
  {
    q: '新手选琴时，【无膜】半音阶口琴相比【有膜】最大的特点是？',
    options: [
      { text: '不怕粘膜、冷水更好洗、皮实省心，但气密性略低、稍微费气一点', correct: true },
      { text: '无膜音域更窄、少几个半音', correct: false },
    ],
    explain: '答对了！音域和 12 半音完全一样，差别主要在气密性、省气度与防粘膜打理难易度！',
  },
];

const Q6_TARGETS: { label: string; hole: number; breath: BreathDirection; hint: string }[] = [
  { label: '中音 3 (Mi)', hole: 6, breath: 'blow', hint: '5–8 孔吹气顺序是 1-3-5-高1，试试第 6 孔吹气。' },
  { label: '中音 4 (Fa)', hole: 6, breath: 'draw', hint: '5–8 孔吸气顺序是 2-4-6-7，试试第 6 孔吸气。' },
  { label: '中音 6 (La)', hole: 7, breath: 'draw', hint: '第 7 孔吹是 5，吸气就是 6。' },
];

const Q7_QUESTIONS = [
  {
    q: '练久了嘴角干痛、吹一会儿头晕胸闷，应该怎么调整？',
    options: [
      { text: '改用湿润的【嘴唇内侧】含琴，并学会用【鼻子】悄悄辅助吐气/吸气', correct: true },
      { text: '憋住气继续用嘴唇外侧硬吹', correct: false },
    ],
    explain: '答对了！湿润唇内侧更顺滑，鼻辅助换气彻底告别头晕胸闷！',
  },
];

const G_SCALE_STEPS = [
  { label: '5.', hole: 3, breath: 'blow' as BreathDirection, slide: false, midi: 67 },
  { label: '6.', hole: 3, breath: 'draw' as BreathDirection, slide: false, midi: 69 },
  { label: '7.', hole: 4, breath: 'draw' as BreathDirection, slide: false, midi: 71 },
  { label: '1', hole: 5, breath: 'blow' as BreathDirection, slide: false, midi: 72 },
  { label: '2', hole: 5, breath: 'draw' as BreathDirection, slide: false, midi: 74 },
  { label: '3', hole: 6, breath: 'blow' as BreathDirection, slide: false, midi: 76 },
  { label: '#4', hole: 6, breath: 'draw' as BreathDirection, slide: true, midi: 78 },
  { label: '5', hole: 7, breath: 'blow' as BreathDirection, slide: false, midi: 79 },
];

export const QuestAdventure: React.FC<QuestAdventureProps> = ({
  progress,
  allSongs,
  activeSongId,
  middleCMode,
  initialMode = 'quests',
  onModeHandled,
  onCompleteQuest,
  onEarnXp,
  onJumpToPracticeSong,
}) => {
  const vp = useViewportSize();
  const [academyMode, setAcademyMode] = useState<'quests' | 'arcade'>(initialMode);
  const [activeQuestId, setActiveQuestId] = useState<string | null>(null);

  useEffect(() => {
    if (initialMode === 'arcade') {
      setAcademyMode('arcade');
      setActiveQuestId(null);
      onModeHandled?.();
    }
  }, [initialMode, onModeHandled]);
  // Default directly to the user's current active chapter so there is ZERO endless scrolling!
  const [chapterFilter, setChapterFilter] = useState<QuestDef['chapter']>(() => {
    const nextQ = QUESTS.find((q) => !progress.completedQuests.includes(q.id));
    return nextQ ? nextQ.chapter : 'zero';
  });
  const [feedback, setFeedback] = useState<{ type: 'info' | 'good' | 'warn'; text: string } | null>(
    null
  );

  // Per-quest sandbox states
  const [q1Octaves, setQ1Octaves] = useState<Record<string, boolean>>({});
  const [q2Reeds, setQ2Reeds] = useState<Record<string, boolean>>({});
  const [q3KeysHeard, setQ3KeysHeard] = useState<{ whole: boolean; half: boolean; ktv: boolean }>({
    whole: false,
    half: false,
    ktv: false,
  });
  const [q4Index, setQ4Index] = useState(0);
  const [q5Done, setQ5Done] = useState<{ blow: boolean; draw: boolean }>({ blow: false, draw: false });
  const [q6Round, setQ6Round] = useState(0);
  const [q7Style, setQ7Style] = useState<'tongue' | 'pucker'>('tongue');
  const [q8Slide, setQ8Slide] = useState(false);
  const [q8Done, setQ8Done] = useState<{ low: boolean; high: boolean; d7: boolean }>({
    low: false,
    high: false,
    d7: false,
  });
  const [q9DemoStep, setQ9DemoStep] = useState<{ hole: number | null; breath: BreathDirection | null }>({
    hole: null,
    breath: null,
  });
  const [q10Heard, setQ10Heard] = useState<{ straight: boolean; triplet: boolean; syncopation: boolean }>({
    straight: false,
    triplet: false,
    syncopation: false,
  });
  const [q11Slide, setQ11Slide] = useState(false);
  const [q11Done, setQ11Done] = useState<{ plain: boolean; sharp: boolean }>({ plain: false, sharp: false });
  const [q12Slide, setQ12Slide] = useState(false);
  const [q12Done, setQ12Done] = useState<{ naturalF: boolean; sharpE: boolean }>({
    naturalF: false,
    sharpE: false,
  });
  const [q13Slide, setQ13Slide] = useState(false);
  const [q13StepIdx, setQ13StepIdx] = useState(0);
  const [q14Heard, setQ14Heard] = useState<{
    normal: boolean;
    single: boolean;
    double: boolean;
    vibrato: boolean;
  }>({ normal: false, single: false, double: false, vibrato: false });
  const [q15Heard, setQ15Heard] = useState<{
    trillMinor: boolean;
    trillMajor: boolean;
    bend: boolean;
    arp: boolean;
  }>({ trillMinor: false, trillMajor: false, bend: false, arp: false });
  const [q16Selected, setQ16Selected] = useState<'third' | 'fifth' | 'octave'>('third');
  const [q16Heard, setQ16Heard] = useState<Record<'third' | 'fifth' | 'octave', boolean>>({
    third: false,
    fifth: false,
    octave: false,
  });

  const levelInfo = useMemo(() => computeLevelInfo(progress.xp), [progress.xp]);
  const activeQuest = QUESTS.find((q) => q.id === activeQuestId) || null;
  const nextRecommendedQuest =
    QUESTS.find((q) => !progress.completedQuests.includes(q.id)) || QUESTS[QUESTS.length - 1];

  const openQuest = (questId: string) => {
    audioEngine.unlock();
    audioEngine.playSfx('click');
    setActiveQuestId(questId);
    setFeedback(null);
    setQ1Octaves({});
    setQ2Reeds({});
    setQ3KeysHeard({ whole: false, half: false, ktv: false });
    setQ4Index(0);
    setQ5Done({ blow: false, draw: false });
    setQ6Round(0);
    setQ7Style('tongue');
    setQ8Slide(false);
    setQ8Done({ low: false, high: false, d7: false });
    setQ9DemoStep({ hole: null, breath: null });
    setQ10Heard({ straight: false, triplet: false, syncopation: false });
    setQ11Slide(false);
    setQ11Done({ plain: false, sharp: false });
    setQ12Slide(false);
    setQ12Done({ naturalF: false, sharpE: false });
    setQ13Slide(false);
    setQ13StepIdx(0);
    setQ14Heard({ normal: false, single: false, double: false, vibrato: false });
    setQ15Heard({ trillMinor: false, trillMajor: false, bend: false, arp: false });
    setQ16Selected('third');
    setQ16Heard({ third: false, fifth: false, octave: false });
  };

  const triggerVictory = (quest: QuestDef, msg: string) => {
    setFeedback({ type: 'good', text: msg });
    onCompleteQuest(quest);
  };

  // === ARCADE HUB (RHYTHM CASCADE + ROGUELIKE MONSTER BATTLE) ===
  if (academyMode === 'arcade') {
    return (
      <ArcadeHub
        allSongs={allSongs}
        activeSongId={activeSongId}
        middleCMode={middleCMode}
        onBackToAcademy={() => setAcademyMode('quests')}
        onEarnXp={onEarnXp}
      />
    );
  }

  // === ADVENTURE MAP VIEW ===
  if (!activeQuest) {
    const visibleChapters = QUEST_CHAPTERS.filter((c) => c.id === chapterFilter);
    const shortStageLabels = ['零基础', '持琴中音', '音域节奏', '推键大调', '炫技双音'];
    const isPhoneLand = vp.tier === 'phone-landscape';

    return (
      <div className="viewport-fit-height flex flex-col justify-between gap-2 sm:gap-2.5 animate-pop-in">
        {/* Ultra-Compact 1-Row Hero Bar on Phone Landscape (HALF the height!); Concert Banner on Tablet/Desktop */}
        {isPhoneLand ? (
          <div className="hero-banner staff-bg-pattern relative overflow-hidden rounded-2xl px-3 py-2 shrink-0 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold whitespace-nowrap shrink-0">
                <Flame className="h-3 w-3 text-amber-300 shrink-0" />
                Lv.{levelInfo.level} · {progress.completedQuests.length}/{QUESTS.length}
              </span>
              <h1 className="text-xs font-extrabold tracking-tight truncate">
                下一课《{nextRecommendedQuest.title}》
              </h1>
              <div className="hidden sm:block w-16 h-1.5 overflow-hidden rounded-full bg-white/20 shrink-0">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${Math.max(6, levelInfo.progressPct)}%` }}
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  audioEngine.unlock();
                  audioEngine.playSfx('click');
                  setAcademyMode('arcade');
                }}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-extrabold text-white shadow cursor-pointer shrink-0 whitespace-nowrap"
                style={{ background: 'linear-gradient(135deg, #0284c7 0%, #7c3aed 55%, #f59e0b 100%)' }}
              >
                <Gamepad2 className="h-3 w-3 shrink-0" />
                街机厅
              </button>
              <button
                type="button"
                onClick={() => openQuest(nextRecommendedQuest.id)}
                className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1 text-[11px] font-bold text-slate-900 shadow cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Sparkles className="h-3 w-3 text-indigo-600 shrink-0" />
                开始第 {nextRecommendedQuest.number} 课
                <ArrowRight className="h-3 w-3 shrink-0" />
              </button>
            </div>
          </div>
        ) : (
          <div className="hero-banner staff-bg-pattern relative overflow-hidden rounded-3xl p-4 sm:p-5 shrink-0">
            <svg
              className="pointer-events-none absolute -right-8 -top-8 h-48 w-48 opacity-20"
              viewBox="0 0 200 200"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="100" cy="100" r="88" stroke="white" strokeWidth="1.5" strokeDasharray="6 6" />
              <circle cx="100" cy="100" r="62" stroke="white" strokeWidth="2" />
              <circle cx="100" cy="100" r="34" fill="white" fillOpacity="0.2" />
              <rect x="64" y="88" width="72" height="24" rx="6" stroke="white" strokeWidth="2.5" />
              <line x1="82" y1="88" x2="82" y2="112" stroke="white" strokeWidth="2" />
              <line x1="100" y1="88" x2="100" y2="112" stroke="white" strokeWidth="2" />
              <line x1="118" y1="88" x2="118" y2="112" stroke="white" strokeWidth="2" />
            </svg>

            <div className="relative z-10 flex items-center justify-between gap-2.5">
              <div className="min-w-0 space-y-0.5">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap">
                  <Flame className="h-3 w-3 text-amber-300 shrink-0" />
                  <span>Lv.{levelInfo.level} · {levelInfo.title}</span>
                  <span className="opacity-60">|</span>
                  <span className="tabular-nums">
                    {progress.completedQuests.length} / {QUESTS.length} 课
                  </span>
                </div>
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight truncate">
                  16 关互动闯关 · 下一课《{nextRecommendedQuest.title}》
                </h1>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playSfx('click');
                    setAcademyMode('arcade');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-extrabold text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
                  style={{ background: 'linear-gradient(135deg, #0284c7 0%, #7c3aed 55%, #f59e0b 100%)' }}
                >
                  <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
                  口琴街机厅
                </button>
                <button
                  type="button"
                  onClick={() => openQuest(nextRecommendedQuest.id)}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2 text-xs font-bold text-slate-900 shadow-lg transition-transform hover:scale-[1.02] active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                  开始第 {nextRecommendedQuest.number} 课
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>
            </div>

            <div className="relative z-10 mt-2 space-y-1">
              <div className="flex justify-between text-[11px] font-medium text-white/80 tabular-nums">
                <span>当前经验 {progress.xp} XP</span>
                <span>
                  升级还需 {Math.max(0, levelInfo.nextLevelXp - levelInfo.currentLevelXp)} XP ({levelInfo.progressPct}%)
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${Math.max(4, levelInfo.progressPct)}%` }}
                />
              </div>
            </div>

            {progress.unlockedBadges.length > 0 && (
              <div className="relative z-10 mt-3 flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-white/15">
                <span className="text-[11px] font-medium text-white/75 mr-1 inline-flex items-center gap-1">
                  <Award className="h-3.5 w-3.5" /> 徽章
                </span>
                {QUESTS.filter((q) => progress.completedQuests.includes(q.id)).map((q) => (
                  <span
                    key={q.id}
                    className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white"
                  >
                    <Check className="h-3 w-3 text-emerald-300" />
                    {q.badgeName}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Instant Category Stage Switcher — All 5 stages fit side-by-side cleanly on 1 line with ZERO right-edge clipping! */}
        <div className="grid grid-cols-5 gap-1.5 shrink-0">
          {QUEST_CHAPTERS.map((c, idx) => {
            const active = chapterFilter === c.id;
            const stageQs = QUESTS.filter((q) => q.chapter === c.id);
            const cleared = stageQs.filter((q) => progress.completedQuests.includes(q.id)).length;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setChapterFilter(c.id)}
                className="inline-flex items-center justify-center gap-1 rounded-full px-2 py-1 text-[10px] sm:text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap truncate"
                style={{
                  background: active ? c.gradient : 'var(--bg-card)',
                  color: active ? '#ffffff' : 'var(--text-secondary)',
                  border: active ? '1px solid transparent' : '1px solid var(--border-color)',
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: active ? '#ffffff' : c.accentColor }}
                />
                <span className="lg:hidden truncate">{idx + 1}.{shortStageLabels[idx] || c.title}</span>
                <span className="hidden lg:inline truncate">{idx + 1}. {c.title}</span>
                <span className="opacity-75 text-[9px] sm:text-[10px] tabular-nums shrink-0">
                  ({cleared}/{stageQs.length})
                </span>
              </button>
            );
          })}
        </div>

        {/* 5 Stages Roadmap (stretches cleanly to fill remaining viewport height with zero dead bottom void!) */}
        <div className="sm:flex-1 sm:min-h-0 flex flex-col">
          {visibleChapters.map((chap) => {
            const chapterQuests = QUESTS.filter((q) => q.chapter === chap.id);
            const clearedCount = chapterQuests.filter((q) =>
              progress.completedQuests.includes(q.id)
            ).length;

            return (
              <section key={chap.id} className="sm:flex-1 sm:min-h-0 flex flex-col gap-2">
                <div className="mobile-land-hide flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-7 w-1.5 shrink-0 rounded-full"
                      style={{ background: chap.gradient }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="text-[10px] font-extrabold uppercase tracking-widest"
                          style={{ color: chap.accentColor }}
                        >
                          {chap.code}
                        </span>
                        <h2 className="text-base font-bold tracking-tight truncate">
                          {chap.title}
                        </h2>
                      </div>
                      <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                        {chap.subtitle}
                      </p>
                    </div>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums"
                    style={{
                      backgroundColor:
                        clearedCount === chapterQuests.length
                          ? 'var(--success-bg)'
                          : 'var(--bg-card)',
                      color:
                        clearedCount === chapterQuests.length
                          ? 'var(--success-color)'
                          : 'var(--text-secondary)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    {clearedCount}/{chapterQuests.length}
                  </span>
                </div>

                <div
                  className={`sm:flex-1 lg:flex-none lg:my-auto grid gap-2.5 lg:gap-3.5 ${
                    vp.tier === 'phone-portrait'
                      ? 'grid-cols-1'
                      : vp.tier === 'tablet-portrait'
                        ? 'grid-cols-2'
                        : chapterQuests.length === 4
                          ? 'grid-cols-4'
                          : 'grid-cols-3'
                  }`}
                >
                  {chapterQuests.map((quest) => {
                    const done = progress.completedQuests.includes(quest.id);
                    const isNext = nextRecommendedQuest.id === quest.id && !done;

                    return (
                      <button
                        key={quest.id}
                        type="button"
                        onClick={() => openQuest(quest.id)}
                        className="studio-card mobile-land-card-pad group relative overflow-hidden flex flex-col gap-2.5 lg:min-h-[225px] lg:max-h-[265px] rounded-2xl p-3 lg:p-4 text-left transition-all hover:-translate-y-0.5 cursor-pointer"
                        style={{
                          borderColor: isNext
                            ? chap.accentColor
                            : done
                              ? 'var(--success-color)'
                              : 'var(--border-color)',
                        }}
                      >
                        <div
                          className="absolute inset-x-0 top-0 h-1"
                          style={{
                            background: done
                              ? 'linear-gradient(90deg, #10b981, #34d399)'
                              : chap.gradient,
                            opacity: isNext || done ? 1 : 0.45,
                          }}
                        />

                        <div className="flex items-center justify-between gap-1.5 pt-0.5">
                          <span
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[11px] font-extrabold tabular-nums text-white shadow-sm shrink-0"
                            style={{
                              background: done
                                ? 'linear-gradient(135deg, #16a34a, #34d399)'
                                : chap.gradient,
                            }}
                          >
                            {done ? <Check className="h-4 w-4" /> : String(quest.number).padStart(2, '0')}
                          </span>
                          {isNext ? (
                            <span
                              className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                              style={{ background: chap.gradient }}
                            >
                              推荐学习
                            </span>
                          ) : done ? (
                            <span
                              className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                              style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success-color)' }}
                            >
                              已通关
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                              +{quest.xpReward} XP
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="text-xs sm:text-sm font-bold tracking-tight leading-snug">
                            {quest.title}
                          </h3>
                          <p
                            className="mt-1 text-[11px] sm:text-xs leading-snug"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {quest.subtitle}
                          </p>
                        </div>

                        {/* Rich Mission Objective Pill (shown on tablet/desktop where cards have extra vertical space — keeps phone cards spacious with ZERO text truncation!) */}
                        {!isPhoneLand && (
                          <div
                            className="rounded-xl px-2 py-1.5 text-[10px] leading-snug flex items-start gap-1.5"
                            style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}
                          >
                            <Target className="h-3 w-3 shrink-0 mt-0.5" style={{ color: chap.accentColor }} />
                            <span>{quest.objective}</span>
                          </div>
                        )}

                        <div
                          className="mt-auto flex items-center justify-between pt-2.5 border-t text-[11px] font-semibold"
                          style={{ borderColor: 'var(--border-color)' }}
                        >
                          <span style={{ color: 'var(--text-muted)' }}>{quest.badgeName}</span>
                          <span
                            className="inline-flex items-center gap-0.5 transition-transform group-hover:translate-x-0.5"
                            style={{ color: chap.accentColor }}
                          >
                            {done ? '重温课程' : '进入学习'} <ArrowRight className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  // === ACTIVE LESSON SANDBOX ===
  const activeChapter =
    QUEST_CHAPTERS.find((c) => c.id === activeQuest.chapter) || QUEST_CHAPTERS[0];
  const isAlreadyCompleted = progress.completedQuests.includes(activeQuest.id);
  const currentQ16Preset =
    DOUBLE_STOP_PRESETS.find((d) => d.id === q16Selected) || DOUBLE_STOP_PRESETS[0];

  const playQ9Sequence = (useHole4: boolean) => {
    audioEngine.unlock();
    const seq: { hole: number; breath: BreathDirection; midi: number }[] = [
      { hole: 5, breath: 'draw', midi: 74 },
      { hole: useHole4 ? 4 : 5, breath: 'blow', midi: 72 },
      { hole: 4, breath: 'draw', midi: 71 },
    ];
    seq.forEach((step, idx) => {
      window.setTimeout(() => {
        setQ9DemoStep({ hole: step.hole, breath: step.breath });
        audioEngine.playNote(step.midi, 0.45);
      }, idx * 520);
    });
    window.setTimeout(() => setQ9DemoStep({ hole: null, breath: null }), 1700);
  };

  return (
    <div className="h-full overflow-y-auto slim-scroll space-y-3 pb-3 pr-1 animate-pop-in">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setActiveQuestId(null)}
          className="studio-card inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer hover:opacity-85"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> 返回 16 关地图
        </button>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          <span
            className="rounded-full px-3 py-1 text-white tabular-nums"
            style={{ background: activeChapter.gradient }}
          >
            第 {String(activeQuest.number).padStart(2, '0')} 课 · +{activeQuest.xpReward} XP
          </span>
          {isAlreadyCompleted && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1"
              style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success-color)' }}
            >
              <Trophy className="h-3 w-3" /> {activeQuest.badgeName}
            </span>
          )}
        </div>
      </div>

      {/* Colored Lesson Hero */}
      <div
        className="relative overflow-hidden rounded-3xl p-5 text-white shadow-lg"
        style={{ background: activeChapter.gradient }}
      >
        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/80">
          {activeChapter.code} · {activeQuest.chapterLabel}
        </div>
        <h2 className="mt-1 text-xl font-extrabold tracking-tight">{activeQuest.title}</h2>
        <p className="mt-2 text-xs sm:text-sm leading-relaxed text-white/95">
          {activeQuest.coachLine}
        </p>
        <div className="mt-3.5 rounded-2xl bg-black/20 backdrop-blur-md px-3.5 py-2.5 text-xs font-semibold">
          本课任务：{activeQuest.objective}
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className="rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold animate-pop-in flex flex-wrap items-center justify-between gap-2 border"
          style={{
            backgroundColor:
              feedback.type === 'good'
                ? 'var(--success-bg)'
                : feedback.type === 'warn'
                  ? 'var(--draw-bg)'
                  : 'var(--accent-soft)',
            borderColor:
              feedback.type === 'good'
                ? 'var(--success-color)'
                : feedback.type === 'warn'
                  ? 'var(--draw-color)'
                  : 'var(--accent)',
            color:
              feedback.type === 'good'
                ? 'var(--success-color)'
                : feedback.type === 'warn'
                  ? 'var(--draw-color)'
                  : 'var(--accent-text)',
          }}
        >
          <span>{feedback.text}</span>
          {feedback.type === 'good' && activeQuest.number < QUESTS.length && (
            <button
              type="button"
              onClick={() => openQuest(QUESTS[activeQuest.number].id)}
              className="inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--success-color)' }}
            >
              下一课 <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* === QUEST 01: 读懂 1234567 与上下小圆点 === */}
      {activeQuest.id === 'quest-01' && (
        <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { id: 'low', label: '1.', name: '低音 Do', desc: '点在数字下面 · 浑厚深沉（1孔吹）', midi: 60, color: '#6366f1' },
              { id: 'mid', label: '1', name: '中音 Do', desc: '上下无圆点 · 最常用舒适区（5孔吹）', midi: 72, color: '#0ea5e9' },
              { id: 'high', label: "1'", name: '高音 Do', desc: '点在数字上面 · 明亮清脆（9孔吹）', midi: 84, color: '#10b981' },
              { id: 'dhigh', label: "1''", name: '倍高音 Do', desc: '上面两个点 · 超高音区（12孔吹）', midi: 96, color: '#f59e0b' },
            ].map((item) => {
              const heard = !!q1Octaves[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    audioEngine.playNote(item.midi, 0.7);
                    const next = { ...q1Octaves, [item.id]: true };
                    setQ1Octaves(next);
                    if (Object.keys(next).length >= 4) {
                      triggerVictory(
                        activeQuest,
                        '太棒了！你已经听懂上下圆点的秘密：点在下方=更低沉，点在上方=更尖亮，两个点=再高一个八度！'
                      );
                    }
                  }}
                  className="rounded-2xl p-4 text-center flex flex-col items-center gap-2 transition-all cursor-pointer border"
                  style={{
                    backgroundColor: heard ? 'var(--success-bg)' : 'var(--bg-elevated)',
                    borderColor: heard ? 'var(--success-color)' : 'var(--border-color)',
                  }}
                >
                  <div
                    className="flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-sm"
                    style={{ backgroundColor: heard ? 'var(--success-color)' : item.color }}
                  >
                    <JianpuPitchGlyph label={item.label} size="lg" />
                  </div>
                  <div className="text-sm font-bold">{item.name}</div>
                  <div className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                    {item.desc}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="studio-inset rounded-2xl p-3.5 text-xs leading-relaxed space-y-1" style={{ color: 'var(--text-secondary)' }}>
            <div className="font-bold" style={{ color: 'var(--text-primary)' }}>
              顺便记住 3 个超简单时长符号：
            </div>
            <div>• <strong>数字后面加横线（如 1 —）</strong>：声音多拉长 1 拍</div>
            <div>• <strong>数字底下加下划线（如 <u>3</u>）</strong>：唱得更快，缩短成半拍</div>
            <div>• <strong>数字 0</strong>：休止符，这里安静停顿不吹气</div>
          </div>
        </div>
      )}

      {/* === QUEST 02: 口琴内部解剖（1孔4簧片） === */}
      {activeQuest.id === 'quest-02' && (
        <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            透视【第 5 孔】内部：点击 4 片独立金属簧片，亲耳听为什么一个孔能发出 4 个不同的音！
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { id: 'b0', title: '吹气 + 松开推键', glyph: '1', midi: 72, tag: '吹气自然簧片 (C5)', color: 'var(--blow-color)', bg: 'var(--blow-bg)' },
              { id: 'd0', title: '吸气 + 松开推键', glyph: '2', midi: 74, tag: '吸气自然簧片 (D5)', color: 'var(--draw-color)', bg: 'var(--draw-bg)' },
              { id: 'b1', title: '吹气 + 按住推键', glyph: '#1', midi: 73, tag: '吹气半音簧片 (C#5)', color: 'var(--slide-color)', bg: 'var(--slide-bg)' },
              { id: 'd1', title: '吸气 + 按住推键', glyph: '#2', midi: 75, tag: '吸气半音簧片 (D#5)', color: 'var(--slide-color)', bg: 'var(--slide-bg)' },
            ].map((reed) => {
              const heard = !!q2Reeds[reed.id];
              return (
                <button
                  key={reed.id}
                  type="button"
                  onClick={() => {
                    audioEngine.playNote(reed.midi, 0.65);
                    const next = { ...q2Reeds, [reed.id]: true };
                    setQ2Reeds(next);
                    if (Object.keys(next).length >= 4) {
                      triggerVictory(
                        activeQuest,
                        '瞬间秒懂！口琴每一孔都装了 4 片簧片，所以上面吹气和下面吸气发出的数字完全不一样！'
                      );
                    }
                  }}
                  className="rounded-2xl p-4 text-left transition-all cursor-pointer border flex items-center gap-3"
                  style={{
                    backgroundColor: heard ? 'var(--success-bg)' : reed.bg,
                    borderColor: heard ? 'var(--success-color)' : reed.color,
                  }}
                >
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white font-extrabold text-lg"
                    style={{ backgroundColor: heard ? 'var(--success-color)' : reed.color }}
                  >
                    {reed.glyph}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold">{reed.title}</div>
                    <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {reed.tag}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* === QUEST 03: 什么是“调”与全音/半音 === */}
      {activeQuest.id === 'quest-03' && (
        <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="studio-inset rounded-2xl p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-sm font-bold flex items-center justify-between">
                  <span>1. 什么是「半音」？</span>
                  {q3KeysHeard.half && <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--success-color)' }} />}
                </div>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  钢琴上紧挨着的两个键（如 1 到 #1，或者 3 到 4），音高跨度最小，叫<strong>半音</strong>。按下口琴推键就是升高半音！
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playNote(72, 0.4);
                  window.setTimeout(() => audioEngine.playNote(73, 0.55), 420);
                  const next = { ...q3KeysHeard, half: true };
                  setQ3KeysHeard(next);
                  if (next.half && next.whole && next.ktv) {
                    triggerVictory(activeQuest, '恭喜打通乐理任督二脉！全音、半音和 12 个调的秘密彻底懂啦！');
                  }
                }}
                className="btn-primary rounded-xl py-2 text-xs font-bold cursor-pointer"
              >
                听半音：1 → #1
              </button>
            </div>

            <div className="studio-inset rounded-2xl p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-sm font-bold flex items-center justify-between">
                  <span>2. 什么是「全音」？</span>
                  {q3KeysHeard.whole && <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--success-color)' }} />}
                </div>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  两个半音拼起来叫<strong>全音</strong>（如 1 到 2，中间夹了一个黑键 #1），听起来跨度明显更宽一步！
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playNote(72, 0.4);
                  window.setTimeout(() => audioEngine.playNote(74, 0.55), 420);
                  const next = { ...q3KeysHeard, whole: true };
                  setQ3KeysHeard(next);
                  if (next.half && next.whole && next.ktv) {
                    triggerVictory(activeQuest, '恭喜打通乐理任督二脉！全音、半音和 12 个调的秘密彻底懂啦！');
                  }
                }}
                className="btn-primary rounded-xl py-2 text-xs font-bold cursor-pointer"
              >
                听全音：1 → 2
              </button>
            </div>

            <div className="studio-inset rounded-2xl p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-sm font-bold flex items-center justify-between">
                  <span>3. 什么是 C调 / G调？</span>
                  {q3KeysHeard.ktv && <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--success-color)' }} />}
                </div>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  就像 KTV 升降调！把同一句《小星星》用不同高度起音，就是不同的“调”：C 调全白键最简单，G 调更高亮只需多按 1 个推键。
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  // Play C major 1-1-5-5 then G major 5-5-2'-2'
                  [72, 72, 79, 79].forEach((m, i) =>
                    window.setTimeout(() => audioEngine.playNote(m, 0.25), i * 260)
                  );
                  [79, 79, 86, 86].forEach((m, i) =>
                    window.setTimeout(() => audioEngine.playNote(m, 0.25), 1250 + i * 260)
                  );
                  const next = { ...q3KeysHeard, ktv: true };
                  setQ3KeysHeard(next);
                  if (next.half && next.whole && next.ktv) {
                    triggerVictory(activeQuest, '恭喜打通乐理任督二脉！全音、半音和 12 个调的秘密彻底懂啦！');
                  }
                }}
                className="btn-primary rounded-xl py-2 text-xs font-bold cursor-pointer"
              >
                对比听：C调 vs G调
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === QUEST 04: 有膜 vs 无膜 & 保养护琴 === */}
      {activeQuest.id === 'quest-04' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="studio-card rounded-2xl p-4 border-l-4" style={{ borderLeftColor: '#3b82f6' }}>
              <div className="text-sm font-bold text-blue-500">有膜半音阶（带防风膜片 Valves）</div>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                <strong>优点：</strong>气密性极佳、超省气、低音浑厚、能玩细腻压音。<br />
                <strong>注意：</strong>天冷时口水遇冷容易“粘膜”噗噗响（吹前用手心把琴身捂热几秒！）；<strong>严禁直接泡水或用热水冲洗</strong>，会烫坏膜片！
              </p>
            </div>
            <div className="studio-card rounded-2xl p-4 border-l-4" style={{ borderLeftColor: '#10b981' }}>
              <div className="text-sm font-bold text-emerald-500">无膜半音阶（Valveless）</div>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                <strong>优点：</strong>彻底没有粘膜烦恼、冬天拿起来就能直接吹、冷水冲洗更皮实耐用，非常适合日常随手练。<br />
                <strong>注意：</strong>比有膜稍漏一点气（更费气），高音极弱音控制略逊于高端有膜琴。
              </p>
            </div>
          </div>

          <div className="studio-card rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent-text)' }}>
              护琴问答 {Math.min(q4Index + 1, Q4_CARE_QUESTIONS.length)} / {Q4_CARE_QUESTIONS.length}
            </div>
            <h3 className="text-sm sm:text-base font-bold">
              {Q4_CARE_QUESTIONS[Math.min(q4Index, Q4_CARE_QUESTIONS.length - 1)].q}
            </h3>
            <div className="grid grid-cols-1 gap-2">
              {Q4_CARE_QUESTIONS[Math.min(q4Index, Q4_CARE_QUESTIONS.length - 1)].options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    const currQ = Q4_CARE_QUESTIONS[Math.min(q4Index, Q4_CARE_QUESTIONS.length - 1)];
                    if (opt.correct) {
                      if (q4Index + 1 >= Q4_CARE_QUESTIONS.length) {
                        triggerVictory(activeQuest, `${currQ.explain} 护琴指南通关！`);
                      } else {
                        audioEngine.playSfx('correct');
                        setQ4Index(q4Index + 1);
                        setFeedback({ type: 'info', text: currQ.explain });
                      }
                    } else {
                      audioEngine.playSfx('wrong');
                      setFeedback({ type: 'warn', text: '再看看上面的有膜 vs 无膜对比卡哦！' });
                    }
                  }}
                  className="studio-inset rounded-xl p-3.5 text-left text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  <span className="font-bold mr-2" style={{ color: 'var(--accent-text)' }}>
                    {idx === 0 ? 'A.' : 'B.'}
                  </span>
                  {opt.text}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* === QUEST 05: 唤醒第5孔 === */}
      {activeQuest.id === 'quest-05' && (
        <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div
              className="rounded-2xl p-3.5 text-center text-xs font-bold border"
              style={{
                backgroundColor: q5Done.blow ? 'var(--success-bg)' : 'var(--blow-bg)',
                borderColor: q5Done.blow ? 'var(--success-color)' : 'var(--blow-color)',
                color: q5Done.blow ? 'var(--success-color)' : 'var(--blow-color)',
              }}
            >
              {q5Done.blow ? '已完成 · 第 5 孔吹 (1)' : '1. 点击第 5 孔吹气 (1)'}
            </div>
            <div
              className="rounded-2xl p-3.5 text-center text-xs font-bold border"
              style={{
                backgroundColor: q5Done.draw ? 'var(--success-bg)' : 'var(--draw-bg)',
                borderColor: q5Done.draw ? 'var(--success-color)' : 'var(--draw-color)',
                color: q5Done.draw ? 'var(--success-color)' : 'var(--draw-color)',
              }}
            >
              {q5Done.draw ? '已完成 · 第 5 孔吸 (2)' : '2. 点击第 5 孔吸气 (2)'}
            </div>
          </div>

          <HarmonicaVisual
            highlightRange={[5, 5]}
            activeHole={5}
            activeBreath={!q5Done.blow ? 'blow' : !q5Done.draw ? 'draw' : null}
            onManualPlay={(hole, breath, slide) => {
              if (hole === 5 && !slide) {
                const next = {
                  blow: q5Done.blow || breath === 'blow',
                  draw: q5Done.draw || breath === 'draw',
                };
                setQ5Done(next);
                if (next.blow && next.draw) {
                  triggerVictory(activeQuest, '成功唤醒第 5 孔 1(Do) 与 2(Re)！');
                } else {
                  audioEngine.playSfx('correct');
                  setFeedback({
                    type: 'info',
                    text: breath === 'blow' ? '现在点第 5 孔下半部分的吸气 (2)！' : '现在点第 5 孔上半部分的吹气 (1)！',
                  });
                }
              }
            }}
          />
        </div>
      )}

      {/* === QUEST 06: 四孔密码 === */}
      {activeQuest.id === 'quest-06' && (
        <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-4">
          {q6Round < Q6_TARGETS.length ? (
            <div className="studio-inset rounded-2xl p-4 text-center">
              <div className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>
                第 {q6Round + 1} / {Q6_TARGETS.length} 题
              </div>
              <div className="mt-1 text-lg font-extrabold" style={{ color: 'var(--accent-text)' }}>
                请在 5–8 孔找出：{Q6_TARGETS[q6Round].label}
              </div>
              <div className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {Q6_TARGETS[q6Round].hint}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl p-4 text-center text-sm font-bold" style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success-color)' }}>
              全部 3 个中音密码破解完成！
            </div>
          )}

          <HarmonicaVisual
            highlightRange={[5, 8]}
            onManualPlay={(hole, breath, slide) => {
              if (q6Round >= Q6_TARGETS.length) return;
              const target = Q6_TARGETS[q6Round];
              if (hole === target.hole && breath === target.breath && !slide) {
                const nextRound = q6Round + 1;
                setQ6Round(nextRound);
                if (nextRound >= Q6_TARGETS.length) {
                  triggerVictory(activeQuest, '四孔规律破译成功！记住：吹 1-3-5-高1，吸 2-4-6-7！');
                } else {
                  audioEngine.playSfx('correct');
                  setFeedback({ type: 'info', text: `精准命中第 ${hole} 孔！继续下一题。` });
                }
              } else {
                audioEngine.playSfx('wrong');
                setFeedback({ type: 'warn', text: `差一点，${target.hint}` });
              }
            }}
          />
        </div>
      )}

      {/* === QUEST 07: 什么是“舌堵”？双含法全解析 === */}
      {activeQuest.id === 'quest-07' && (
        <div className="space-y-4">
          <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setQ7Style('tongue')}
                className="rounded-2xl p-3.5 text-left cursor-pointer border"
                style={{
                  background: q7Style === 'tongue' ? 'var(--accent-grad)' : 'var(--bg-elevated)',
                  color: q7Style === 'tongue' ? '#ffffff' : 'var(--text-primary)',
                  borderColor: q7Style === 'tongue' ? 'transparent' : 'var(--border-color)',
                }}
              >
                <div className="text-sm font-bold">含法 A：舌堵左孔（抒情派）</div>
                <div className="text-[11px] opacity-85 mt-0.5">含 3 孔，舌尖堵住左边 2 孔，最右 1 孔发声</div>
              </button>
              <button
                type="button"
                onClick={() => setQ7Style('pucker')}
                className="rounded-2xl p-3.5 text-left cursor-pointer border"
                style={{
                  background: q7Style === 'pucker' ? 'var(--accent-grad)' : 'var(--bg-elevated)',
                  color: q7Style === 'pucker' ? '#ffffff' : 'var(--text-primary)',
                  borderColor: q7Style === 'pucker' ? 'transparent' : 'var(--border-color)',
                }}
              >
                <div className="text-sm font-bold">含法 B：U 型卷舌（欢快派）</div>
                <div className="text-[11px] opacity-85 mt-0.5">嘴唇像发“呜”一样直接含住单个琴孔</div>
              </button>
            </div>

            <HarmonicaVisual
              interactive={false}
              activeBreath="blow"
              soundHoles={[6]}
              blockedHoles={q7Style === 'tongue' ? [4, 5] : []}
            />

            <div className="studio-inset rounded-2xl p-3.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {q7Style === 'tongue'
                ? '👅 看上图第 4、5、6 孔：嘴含住这 3 个孔，舌尖像柔软的小塞子轻堵在 4、5 孔上，只让第 6 孔清晰发声！这种含法共鸣腔大、音色特别厚实温暖，也是后面吹八度/五度双音的必备基础！'
                : '👄 看上图第 6 孔：嘴唇放松微噘直接含住第 6 孔单孔，舌尖轻抵孔下缘。这种含法轻巧敏捷，特别适合《野蜂飞舞》《土耳其进行曲》这类欢快吐音曲！'}
            </div>
          </div>

          <div className="studio-card rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-bold">{Q7_QUESTIONS[0].q}</h3>
            {Q7_QUESTIONS[0].options.map((opt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  if (opt.correct) {
                    triggerVictory(activeQuest, `${Q7_QUESTIONS[0].explain} 两种含法你都弄懂啦！`);
                  } else {
                    audioEngine.playSfx('wrong');
                    setFeedback({ type: 'warn', text: '再想想哦，用湿润的嘴唇内侧 + 鼻子辅助换气才轻松！' });
                  }
                }}
                className="studio-inset w-full rounded-xl p-3 text-left text-xs sm:text-sm font-semibold cursor-pointer"
              >
                {idx === 0 ? 'A. ' : 'B. '}
                {opt.text}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* === QUEST 08: 低音高音 + D7 === */}
      {activeQuest.id === 'quest-08' && (
        <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {[
              { done: q8Done.low, title: '低音区 1–4 孔', desc: '深含 + 宽口腔 + 轻气。点【1孔吹(低1)】。' },
              { done: q8Done.high, title: '高音区 9–12 孔', desc: '收窄口型 + 集中气息。点【9孔吹(高1)】。' },
              { done: q8Done.d7, title: '12 孔 D7 彩蛋', desc: '按亮右侧推键再点【12孔吸气】听最高音！' },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl p-3.5 border"
                style={{
                  backgroundColor: item.done ? 'var(--success-bg)' : 'var(--bg-elevated)',
                  borderColor: item.done ? 'var(--success-color)' : 'var(--border-color)',
                }}
              >
                <div className="font-bold flex items-center justify-between">
                  <span>{item.title}</span>
                  {item.done && <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--success-color)' }} />}
                </div>
                <p className="mt-1" style={{ color: 'var(--text-secondary)' }}>
                  {item.desc}
                </p>
              </div>
            ))}
          </div>

          <HarmonicaVisual
            manualSlide={q8Slide}
            onManualSlideChange={setQ8Slide}
            onManualPlay={(hole, breath, slide) => {
              const next = {
                low: q8Done.low || (hole === 1 && breath === 'blow' && !slide),
                high: q8Done.high || (hole === 9 && breath === 'blow' && !slide),
                d7: q8Done.d7 || (hole === 12 && breath === 'draw' && slide),
              };
              setQ8Done(next);
              if (next.low && next.high && next.d7) {
                triggerVictory(activeQuest, '恭喜贯通 12 孔全音域发声秘籍！');
              } else if (next.low !== q8Done.low || next.high !== q8Done.high || next.d7 !== q8Done.d7) {
                audioEngine.playSfx('correct');
                setFeedback({ type: 'info', text: '已点亮一个音区，继续完成剩余两个！' });
              }
            }}
          />
        </div>
      )}

      {/* === QUEST 09: 智能选孔谜题 === */}
      {activeQuest.id === 'quest-09' && (
        <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => playQ9Sequence(false)}
              className="studio-inset inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" /> 方案 A：5吸 → 5吹 → 4吸
            </button>
            <button
              type="button"
              onClick={() => playQ9Sequence(true)}
              className="btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" /> 方案 B：5吸 → 4吹 → 4吸
            </button>
          </div>
          <HarmonicaVisual activeHole={q9DemoStep.hole} activeBreath={q9DemoStep.breath} highlightRange={[4, 5]} />
          <div className="studio-inset rounded-2xl p-4 space-y-3">
            <div className="text-xs sm:text-sm font-bold">
              下行乐句 2 → 1 → 低7（5孔吸 → ? → 4孔吸），中间的 1 选哪孔最顺滑？
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => triggerVictory(activeQuest, '判断精准！提前用 4 孔吹，下一音低7原地 4 孔吸即可！')}
                className="btn-primary rounded-xl p-3 text-xs sm:text-sm font-bold cursor-pointer"
              >
                选 4 孔吹（紧贴 4 孔吸）
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playSfx('wrong');
                  setFeedback({ type: 'warn', text: '5 孔吹到 4 孔吸要同时换气和移孔，选 4 孔吹更顺畅！' });
                }}
                className="studio-card rounded-xl p-3 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                选 5 孔吹
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === QUEST 10: 拍号、附点、三连音与切分音 === */}
      {activeQuest.id === 'quest-10' && (
        <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
            {[
              { ts: '2/4', read: '二四拍', pat: '强 · 弱' },
              { ts: '3/4', read: '三四拍', pat: '强 · 弱 · 弱' },
              { ts: '4/4', read: '四四拍', pat: '强 · 弱 · 次强 · 弱' },
            ].map((m) => (
              <div key={m.ts} className="studio-inset rounded-2xl p-3">
                <div className="text-base font-extrabold tabular-nums" style={{ color: 'var(--accent-text)' }}>
                  {m.ts}
                </div>
                <div className="mt-0.5 font-semibold">{m.read}</div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {m.pat}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                { id: 'straight' as const, title: '普通八分音符', desc: '1 拍平均分 2 下（手落前半拍、抬后半拍）。' },
                { id: 'triplet' as const, title: '三连音', desc: '1 拍均分 3 等份，流畅摇曳推进。' },
                { id: 'syncopation' as const, title: '切分音', desc: '弱拍起步并拉长跨过强拍（短-长-短）。' },
              ] as const
            ).map((item) => {
              const heard = q10Heard[item.id];
              return (
                <div
                  key={item.id}
                  className="rounded-2xl p-4 flex flex-col justify-between gap-3 border"
                  style={{
                    backgroundColor: heard ? 'var(--success-bg)' : 'var(--bg-elevated)',
                    borderColor: heard ? 'var(--success-color)' : 'var(--border-color)',
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold">{item.title}</h3>
                      {heard && <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--success-color)' }} />}
                    </div>
                    <p className="mt-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {item.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playRhythmDemo(item.id);
                      const next = { ...q10Heard, [item.id]: true };
                      setQ10Heard(next);
                      if (next.straight && next.triplet && next.syncopation) {
                        triggerVictory(activeQuest, '三种节奏律动听辨通关！');
                      }
                    }}
                    className="btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> 带节拍器试听
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* === QUEST 11: 推键黑魔法 === */}
      {activeQuest.id === 'quest-11' && (
        <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-4">
          <HarmonicaVisual
            highlightRange={[5, 5]}
            activeHole={5}
            activeBreath="blow"
            manualSlide={q11Slide}
            onManualSlideChange={setQ11Slide}
            onManualPlay={(hole, breath, slide) => {
              if (hole === 5 && breath === 'blow') {
                const next = { plain: q11Done.plain || !slide, sharp: q11Done.sharp || slide };
                setQ11Done(next);
                if (next.plain && next.sharp) {
                  triggerVictory(activeQuest, '已掌握推键半音阶原理与下行左手推琴秘籍！');
                } else {
                  audioEngine.playSfx('correct');
                  setFeedback({
                    type: 'info',
                    text: !slide ? '现在点亮右侧橙色推键，再点第 5 孔吹气对比！' : '再松开推键听一次原音 1 就通关！',
                  });
                }
              }
            }}
          />
        </div>
      )}

      {/* === QUEST 12: 等音黑科技 === */}
      {activeQuest.id === 'quest-12' && (
        <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-4">
          <HarmonicaVisual
            highlightRange={[6, 6]}
            activeHole={6}
            activeBreath={!q12Done.naturalF ? 'draw' : 'blow'}
            manualSlide={q12Slide}
            onManualSlideChange={setQ12Slide}
            onManualPlay={(hole, breath, slide) => {
              if (hole === 6) {
                const next = {
                  naturalF: q12Done.naturalF || (breath === 'draw' && !slide),
                  sharpE: q12Done.sharpE || (breath === 'blow' && slide),
                };
                setQ12Done(next);
                if (next.naturalF && next.sharpE) {
                  triggerVictory(activeQuest, '听出来了吧！完全同音！#3=4 和 #7=1 是高手连奏神器！');
                } else if (next.naturalF !== q12Done.naturalF || next.sharpE !== q12Done.sharpE) {
                  audioEngine.playSfx('correct');
                  setFeedback({
                    type: 'info',
                    text: !slide ? '记住这个音高，点亮右侧推键再点第 6 孔吹气对比！' : '松开推键再点第 6 孔吸气对比！',
                  });
                }
              }
            }}
          />
        </div>
      )}

      {/* === QUEST 13: G大调 === */}
      {activeQuest.id === 'quest-13' && (
        <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              点击音阶或直接在口琴上按亮推键吸【第 6 孔 #4】通关
            </span>
            <button
              type="button"
              onClick={() => {
                audioEngine.unlock();
                G_SCALE_STEPS.forEach((st, i) => {
                  window.setTimeout(() => {
                    setQ13StepIdx(i);
                    setQ13Slide(st.slide);
                    audioEngine.playNote(st.midi, 0.38);
                  }, i * 380);
                });
              }}
              className="btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5" /> 示范 G 大调音阶
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {G_SCALE_STEPS.map((st, idx) => (
              <button
                key={st.label}
                type="button"
                onClick={() => {
                  setQ13StepIdx(idx);
                  setQ13Slide(st.slide);
                  audioEngine.playNote(st.midi, 0.45);
                  if (st.slide) triggerVictory(activeQuest, '成功解锁 G 大调唯一黑键 #4！');
                }}
                className="rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: st.slide ? 'var(--slide-color)' : idx === q13StepIdx ? 'var(--accent)' : 'var(--bg-elevated)',
                  color: st.slide || idx === q13StepIdx ? '#ffffff' : 'var(--text-primary)',
                }}
              >
                {st.label} ({st.hole}{st.breath === 'blow' ? '吹' : '吸'}{st.slide ? '+键' : ''})
              </button>
            ))}
          </div>
          <HarmonicaVisual
            activeHole={G_SCALE_STEPS[q13StepIdx].hole}
            activeBreath={G_SCALE_STEPS[q13StepIdx].breath}
            manualSlide={q13Slide}
            onManualSlideChange={setQ13Slide}
            onManualPlay={(hole, breath, slide) => {
              if (hole === 6 && breath === 'draw' && slide) {
                triggerVictory(activeQuest, '精准吹响 G 大调核心音 #4！');
              }
            }}
          />
        </div>
      )}

      {/* === QUEST 14: 吐音 & 震音 === */}
      {activeQuest.id === 'quest-14' && (
        <div className="studio-card rounded-3xl p-4 sm:p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                { key: 'normal' as const, title: '普通平吹', desc: '平稳匀速送气，纯净通透。', action: () => audioEngine.playNote(79, 1.2, { articulation: 'normal' }) },
                { key: 'single' as const, title: '单吐音 / 咳音 (tu-tu)', desc: '舌尖轻触上齿龈发 "tu"，切出欢快颗粒感。', action: () => audioEngine.playTonguingPattern(79, 'single') },
                { key: 'double' as const, title: '双吐 / 三吐 (tu-ku)', desc: '舌尖与舌根交替发力，驾驭急速乐句。', action: () => audioEngine.playTonguingPattern(79, 'double') },
                { key: 'vibrato' as const, title: '左手手震音 (Vibrato)', desc: '单个音的波浪起伏！左手掌心开合营造温暖歌唱感。', action: () => audioEngine.playNote(79, 1.4, { articulation: 'vibrato' }) },
              ] as const
            ).map((item) => {
              const heard = q14Heard[item.key];
              return (
                <div
                  key={item.key}
                  className="rounded-2xl p-4 flex flex-col justify-between gap-3 border"
                  style={{
                    backgroundColor: heard ? 'var(--success-bg)' : 'var(--bg-elevated)',
                    borderColor: heard ? 'var(--success-color)' : 'var(--border-color)',
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold">{item.title}</h3>
                      {heard && <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--success-color)' }} />}
                    </div>
                    <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {item.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      item.action();
                      const next = { ...q14Heard, [item.key]: true };
                      setQ14Heard(next);
                      if (next.normal && next.single && next.double && next.vibrato) {
                        triggerVictory(activeQuest, '吐音与震音 4 种音色表现全部掌握！');
                      }
                    }}
                    className="btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> 试听 7 孔吹 (中音 5)
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* === QUEST 15: 颤音 vs 震音、压音滑音 & 琶音 === */}
      {activeQuest.id === 'quest-15' && (
        <div className="studio-card rounded-3xl p-4 sm:p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                { key: 'trillMinor' as const, title: '小二度推键颤音 (3-#3 / 7-1)', desc: '两个相邻音极速交替抖动！左手稳握琴、右手食指快按推键。', action: () => audioEngine.playTrill(76, 77, 5) },
                { key: 'trillMajor' as const, title: '大二度等音颤音 (#7-2)', desc: '把 1 换成等音 #7(吸)，右手顶推键、左手左右快移即可流畅吸气颤音。', action: () => audioEngine.playTrill(79, 81, 5) },
                { key: 'bend' as const, title: '压音滑音 Bend (上滑 / 下滑)', desc: '微拱舌尖收窄气道令音高平滑降半音再恢复，布鲁斯与民族风灵魂！', action: () => { audioEngine.playBend(76, 'up'); window.setTimeout(() => audioEngine.playBend(76, 'down'), 950); } },
                { key: 'arp' as const, title: 'C 和弦琶音刮奏', desc: '吹气孔天生是 1-3-5-1 和弦，平稳向右一扫落主音气场全开！', action: () => audioEngine.playArpeggio([72, 76, 79, 84]) },
              ] as const
            ).map((item) => {
              const heard = q15Heard[item.key];
              return (
                <div
                  key={item.key}
                  className="rounded-2xl p-4 flex flex-col justify-between gap-3 border"
                  style={{
                    backgroundColor: heard ? 'var(--success-bg)' : 'var(--bg-elevated)',
                    borderColor: heard ? 'var(--success-color)' : 'var(--border-color)',
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold">{item.title}</h3>
                      {heard && <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--success-color)' }} />}
                    </div>
                    <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {item.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      item.action();
                      const next = { ...q15Heard, [item.key]: true };
                      setQ15Heard(next);
                      if (next.trillMinor && next.trillMajor && next.bend && next.arp) {
                        triggerVictory(activeQuest, '炫技绝招全掌握！去挑战《野蜂飞舞》或《单簧管波尔卡》吧！');
                      }
                    }}
                    className="btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> 试听技巧示范
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* === QUEST 16: 舌堵双音 === */}
      {activeQuest.id === 'quest-16' && (
        <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            {DOUBLE_STOP_PRESETS.map((preset) => {
              const selected = q16Selected === preset.id;
              const heard = q16Heard[preset.id];
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setQ16Selected(preset.id);
                    audioEngine.playDoubleStop(preset.midis[0], preset.midis[1], 1.25);
                    const next = { ...q16Heard, [preset.id]: true };
                    setQ16Heard(next);
                    if (next.third && next.fifth && next.octave) {
                      triggerVictory(activeQuest, '16 关全部终极通关！恭喜晋升「半音阶大师」！');
                    }
                  }}
                  className="rounded-2xl p-3 text-center transition-all cursor-pointer border"
                  style={{
                    background: selected ? 'var(--accent-grad)' : 'var(--bg-elevated)',
                    color: selected ? '#ffffff' : 'var(--text-primary)',
                    borderColor: heard ? 'var(--success-color)' : selected ? 'transparent' : 'var(--border-color)',
                  }}
                >
                  <div className="text-sm font-bold">{preset.title.split(' ')[0]}</div>
                  <div className="text-[11px] opacity-80 mt-0.5">
                    含{preset.mouthSpan}孔{preset.blockedCount > 0 ? `堵中${preset.blockedCount}孔` : '齐响'}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="studio-inset rounded-2xl p-3.5 text-xs space-y-1">
            <div className="font-bold text-sm">{currentQ16Preset.exampleName}</div>
            <p style={{ color: 'var(--text-secondary)' }}>{currentQ16Preset.techniqueTip}</p>
          </div>
          <HarmonicaVisual
            interactive={false}
            activeBreath={currentQ16Preset.breath}
            soundHoles={currentQ16Preset.soundHoles}
            blockedHoles={currentQ16Preset.blockedHoles}
          />
        </div>
      )}

      {/*配套专项练习直达卡 */}
      {activeQuest.practiceSongId && (
        <div className="studio-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-xs">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-xl text-white"
              style={{ background: activeChapter.gradient }}
            >
              <Music2 className="h-4 w-4" />
            </div>
            <div>
              <div className="font-bold">本课配套专项跟练</div>
              <div style={{ color: 'var(--text-muted)' }}>{activeQuest.practiceSongLabel}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onJumpToPracticeSong(activeQuest.practiceSongId!)}
            className="btn-primary inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer"
          >
            去练琴台跟吹 <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

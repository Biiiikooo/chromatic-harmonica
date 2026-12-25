import React, { useMemo, useState } from 'react';
import { Song, TabId, ThemeId, UserProgress } from '../types';
import { computeLevelInfo, QUESTS } from '../data/quests';
import { DAILY_CARDS } from '../data/dailyCards';
import { getTimeSlotForHour } from '../data/recommendations';
import { AUTHOR_PROFILE } from '../data/about';
import { AboutModal } from './AboutModal';
import { CustomArtImg } from './CustomArtImg';
import { useViewportSize } from '../hooks/useViewportSize';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Disc3,
  Flame,
  Gamepad2,
  GraduationCap,
  Library,
  Lightbulb,
  Megaphone,
  Music2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';

export interface PomodoroControlProps {
  mode: 'focus' | 'break';
  durationMinutes: number;
  remainingSeconds: number;
  isRunning: boolean;
  onSelectPreset: (minutes: number, mode: 'focus' | 'break') => void;
  onToggle: () => void;
  onReset: () => void;
}

interface HomeDashboardProps {
  progress: UserProgress;
  activeSong: Song;
  allSongs: Song[];
  theme: ThemeId;
  onThemeChange: (t: ThemeId) => void;
  pomodoro: PomodoroControlProps;
  onNavigate: (tab: TabId) => void;
  onOpenBattle: () => void;
  onSelectSong: (song: Song) => void;
  onToggleMastered: (songId: string) => void;
}

const POMODORO_PRESETS: { label: string; minutes: number; mode: 'focus' | 'break' }[] = [
  { label: '10分热身', minutes: 10, mode: 'focus' },
  { label: '15分练曲', minutes: 15, mode: 'focus' },
  { label: '25分番茄', minutes: 25, mode: 'focus' },
  { label: '5分休息', minutes: 5, mode: 'break' },
];

const QUICK_THEMES: { id: ThemeId; label: string; swatch: string }[] = [
  { id: 'dark', label: '黑胶夜', swatch: 'linear-gradient(135deg,#2a2118,#d8a24a)' },
  { id: 'light', label: '象牙白', swatch: 'linear-gradient(135deg,#f8f5ef,#c68a34)' },
  { id: 'warm', label: '胡桃木', swatch: 'linear-gradient(135deg,#e5d3b7,#a6571b)' },
  { id: 'cyber', label: '液态蓝', swatch: 'linear-gradient(135deg,#1d2d5c,#38bdf8)' },
];

function formatTotalDuration(totalSec: number): { big: string; unit: string } {
  const mins = Math.floor(totalSec / 60);
  if (mins < 60) return { big: String(mins), unit: '分钟' };
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return { big: rem > 0 ? `${hrs}h ${rem}m` : `${hrs}`, unit: rem > 0 ? '' : '小时' };
}

function getLast7DaysData(dailyHistory: Record<string, number> | undefined, todaySec: number) {
  const res: { label: string; mins: number }[] = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const sec = i === 0 ? Math.max(todaySec, dailyHistory?.[key] || 0) : dailyHistory?.[key] || 0;
    res.push({
      label: i === 0 ? '今' : '日一二三四五六'[d.getDay()],
      mins: Math.round(sec / 60),
    });
  }
  return res;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  progress,
  activeSong,
  allSongs,
  theme,
  onThemeChange,
  pomodoro,
  onNavigate,
  onOpenBattle,
  onSelectSong,
  onToggleMastered,
}) => {
  const vp = useViewportSize();
  const useTwoColBento = vp.tier !== 'phone-portrait' && vp.tier !== 'tablet-portrait';
  const [masteredDrawerOpen, setMasteredDrawerOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(() => {
    try {
      return window.localStorage.getItem('harmonica_notice_seen_v22') !== '1';
    } catch {
      return false;
    }
  });
  const [isFirstLaunchNotice, setIsFirstLaunchNotice] = useState(() => {
    try {
      return window.localStorage.getItem('harmonica_notice_seen_v22') !== '1';
    } catch {
      return false;
    }
  });
  const handleCloseAbout = () => {
    setAboutOpen(false);
    setIsFirstLaunchNotice(false);
    try {
      window.localStorage.setItem('harmonica_notice_seen_v22', '1');
    } catch {
      // ignore storage errors
    }
  };
  const [recOffset, setRecOffset] = useState(() => new Date().getDate());
  const [cardIdx, setCardIdx] = useState(() => (new Date().getDate() + new Date().getHours()) % DAILY_CARDS.length);

  const now = new Date();
  const timeSlot = getTimeSlotForHour(now.getHours());
  const clockStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const dateLabel = `${now.getMonth() + 1}月${now.getDate()}日 · 周${'日一二三四五六'[now.getDay()]}`;
  const greeting =
    now.getHours() < 12
      ? '早安，开启今日半音阶练琴'
      : now.getHours() < 18
        ? '午安，来吹一首喜欢的曲子'
        : '晚上好，安静吹一首放松片刻';

  const levelInfo = useMemo(() => computeLevelInfo(progress.xp), [progress.xp]);
  const masteredIds = progress.masteredSongIds || [];
  const masteredSongs = useMemo(
    () => allSongs.filter((s) => masteredIds.includes(s.id)),
    [allSongs, masteredIds]
  );

  const todaySec = progress.todayPracticeSeconds || 0;
  const totalSec = progress.totalPracticeSeconds || 0;
  const totalFmt = formatTotalDuration(totalSec);
  const streakDays = Math.max(todaySec > 0 ? 1 : 0, progress.streakDays || 0);
  const completedPomodoros = progress.completedPomodoros || 0;
  const dailyGoalMin = progress.dailyGoalMinutes ?? 0; // 0 = no fixed target (clean display!)
  const todayMin = Math.floor(todaySec / 60);

  // 7-day trend curve data
  const weekData = useMemo(
    () => getLast7DaysData(progress.dailyHistory, todaySec),
    [progress.dailyHistory, todaySec]
  );
  const maxWeekMin = Math.max(dailyGoalMin || 20, ...weekData.map((d) => d.mins), 10);

  // Automatically pick song matching device time of day
  const recommendedSong = useMemo(() => {
    const pool = timeSlot.songIds
      .map((id) => allSongs.find((s) => s.id === id))
      .filter((s): s is Song => Boolean(s));
    if (pool.length === 0) return allSongs[0];
    return pool[recOffset % pool.length];
  }, [timeSlot, allSongs, recOffset]);

  // Daily Inspiration / Theory Tip / Music Story Card
  const dailyCard = DAILY_CARDS[cardIdx % DAILY_CARDS.length];
  const DailyCardIcon =
    dailyCard.kind === 'theory' ? Lightbulb : dailyCard.kind === 'story' ? BookOpen : Sparkles;

  // Split-flap clock digits (MM : SS)
  const mins = Math.floor(pomodoro.remainingSeconds / 60);
  const secs = pomodoro.remainingSeconds % 60;
  const mStr = String(mins).padStart(2, '0');
  const sStr = String(secs).padStart(2, '0');

  // Smooth SVG polyline path for 7-day trend curve
  const chartW = 210;
  const chartH = 44;
  const points = weekData.map((d, i) => {
    const x = 8 + (i / 6) * (chartW - 16);
    const y = chartH - 6 - (d.mins / maxWeekMin) * (chartH - 12);
    return { x, y, ...d };
  });
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${chartH} L ${points[0].x.toFixed(1)} ${chartH} Z`;

  return (
    <div className="relative viewport-fit-height flex flex-col justify-between gap-2 animate-pop-in">
      {/* Top Minimal Atmospheric Header */}
      <div className="flex items-center justify-between gap-2 px-0.5 shrink-0">
        <div className="flex items-baseline gap-2 min-w-0">
          <h1 className="font-music-serif text-base sm:text-lg lg:text-xl font-bold tracking-wide truncate">
            {greeting}
          </h1>
          <span className="hidden md:inline text-xs font-medium whitespace-nowrap shrink-0" style={{ color: 'var(--text-muted)' }}>
            {dateLabel}
          </span>
        </div>

        {/* Right Controls: Author/Anti-Resale Chip + 1-Tap Theme Orbs */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsFirstLaunchNotice(false);
              setAboutOpen(true);
            }}
            title="查看作者公告、B站反馈入口与免费防倒卖声明"
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] sm:text-[11px] font-semibold cursor-pointer transition-opacity hover:opacity-85 whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-secondary)',
            }}
          >
            <Megaphone className="h-3 w-3 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>公告</span>
            <span className="opacity-70">· {AUTHOR_PROFILE.id}</span>
          </button>

          <div
            className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 sm:px-2 sm:py-1 shrink-0"
            style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
          >
            {QUICK_THEMES.map((t) => {
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onThemeChange(t.id)}
                  title={t.label}
                  className="flex items-center gap-1 rounded-full px-1.5 sm:px-2 py-0.5 text-[11px] font-semibold cursor-pointer transition-all whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent-text)' : 'var(--text-muted)',
                  }}
                >
                  <span
                    className="h-3 w-3 rounded-full shrink-0 shadow-sm"
                    style={{
                      background: t.swatch,
                      border: active ? '1.5px solid var(--accent)' : '1px solid rgba(128,128,128,0.35)',
                    }}
                  />
                  <span className="hidden lg:inline">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* MAIN FLUID BENTO GRID (Adapts cleanly across Phone, Portrait/Landscape Tablet & Desktop!) */}
      <div className={`sm:flex-1 sm:min-h-0 grid gap-2.5 lg:gap-3 ${useTwoColBento ? 'grid-cols-12' : 'grid-cols-1'}`}>
        {/* LEFT COLUMN (5 cols): Flip-Clock Pomodoro + Daily Inspiration/Theory/Story Card */}
        <div className={`${useTwoColBento ? 'col-span-5' : ''} flex flex-col gap-2.5 lg:gap-3 sm:min-h-0`}>
          {/* Flip-Clock Pomodoro Widget */}
          <section className="mobile-land-card-pad sm:flex-1 liquid-glass rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 flex flex-col justify-between gap-2 relative overflow-hidden">
            <div
              className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full blur-3xl opacity-25"
              style={{ background: pomodoro.mode === 'break' ? 'var(--success-color)' : 'var(--accent)' }}
            />

            <div className="relative flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: 'var(--accent-grad)', color: 'var(--accent-fg)' }}
                >
                  <Clock className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-xs sm:text-sm font-bold leading-tight truncate">
                    {pomodoro.mode === 'break' ? '护唇休息中' : '练琴番茄钟'}
                  </h2>
                  <p className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
                    已完成 {completedPomodoros} 个番茄 · 切页照常计时
                  </p>
                </div>
              </div>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums whitespace-nowrap shrink-0"
                style={{ backgroundColor: 'var(--slide-bg)', color: 'var(--slide-color)' }}
              >
                <Flame className="h-3 w-3" /> 连胜 {streakDays} 天
              </span>
            </div>

            {/* Split-Flap Digits */}
            <div className="relative flex items-center justify-center gap-1.5 py-0.5">
              {[mStr[0], mStr[1]].map((d, idx) => (
                <div key={`m-${idx}`} className="flip-digit mobile-land-flip-digit flex h-14 w-11 lg:h-20 lg:w-15 items-center justify-center rounded-2xl text-2xl lg:text-4xl font-extrabold tabular-nums">
                  {d}
                </div>
              ))}
              <div className="flex flex-col gap-1.5 px-0.5">
                <span className={`h-1.5 w-1.5 rounded-full ${pomodoro.isRunning ? 'animate-pulse' : 'opacity-45'}`} style={{ backgroundColor: 'var(--accent)' }} />
                <span className={`h-1.5 w-1.5 rounded-full ${pomodoro.isRunning ? 'animate-pulse' : 'opacity-45'}`} style={{ backgroundColor: 'var(--accent)' }} />
              </div>
              {[sStr[0], sStr[1]].map((d, idx) => (
                <div key={`s-${idx}`} className="flip-digit mobile-land-flip-digit flex h-14 w-11 lg:h-20 lg:w-15 items-center justify-center rounded-2xl text-2xl lg:text-4xl font-extrabold tabular-nums">
                  {d}
                </div>
              ))}
            </div>

            <div className="relative grid grid-cols-4 gap-1">
              {POMODORO_PRESETS.map((p) => {
                const active = pomodoro.durationMinutes === p.minutes && pomodoro.mode === p.mode;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => pomodoro.onSelectPreset(p.minutes, p.mode)}
                    className="rounded-lg sm:rounded-xl py-1 text-[10px] sm:text-[11px] font-semibold cursor-pointer transition-all whitespace-nowrap"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                      border: `1px solid ${active ? 'var(--accent)' : 'var(--border-color)'}`,
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <div className="relative flex items-center gap-1.5">
              <button
                type="button"
                onClick={pomodoro.onToggle}
                className="btn-primary flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl sm:rounded-2xl py-1.5 sm:py-2 text-xs font-bold cursor-pointer active:scale-[0.98] whitespace-nowrap"
              >
                {pomodoro.isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{pomodoro.isRunning ? '暂停专注' : '开始专注练琴'}</span>
              </button>
              <button
                type="button"
                onClick={pomodoro.onReset}
                title="重置"
                className="studio-inset flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>

          {/* Daily Inspiration / Music Theory / Music Story Card */}
          <section className="mobile-land-card-pad liquid-glass rounded-2xl sm:rounded-3xl p-3 space-y-1 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap"
                style={{
                  backgroundColor:
                    dailyCard.kind === 'theory'
                      ? 'var(--blow-bg)'
                      : dailyCard.kind === 'story'
                        ? 'var(--accent-soft)'
                        : 'var(--success-bg)',
                  color:
                    dailyCard.kind === 'theory'
                      ? 'var(--blow-color)'
                      : dailyCard.kind === 'story'
                        ? 'var(--accent-text)'
                        : 'var(--success-color)',
                }}
              >
                <DailyCardIcon className="h-3 w-3" />
                <span>{dailyCard.badge}</span>
              </span>
              <button
                type="button"
                onClick={() => setCardIdx((i) => (i + 1) % DAILY_CARDS.length)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer hover:opacity-80 whitespace-nowrap"
                style={{ color: 'var(--text-muted)' }}
              >
                <RefreshCw className="h-3 w-3" /> 换一条
              </button>
            </div>
            <p className="text-[11px] sm:text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {dailyCard.text}
            </p>
          </section>
        </div>

        {/* RIGHT COLUMN (7 cols): Total Practice + 7-Day Curve, Auto-Time Vinyl Recommender, Mastered & Shortcuts */}
        <div className={`${useTwoColBento ? 'col-span-7' : ''} flex flex-col gap-2.5 lg:gap-3 sm:min-h-0`}>
          {/* Top Row: Total Practice Time & 7-Day Curve + Mastered Songs */}
          <div className="grid grid-cols-12 gap-2.5 sm:flex-1 sm:min-h-0">
            {/* Total Practice Time + 7-Day Trend Wave Widget */}
            <div className="mobile-land-card-pad col-span-7 liquid-glass rounded-2xl sm:rounded-3xl p-3.5 flex flex-col justify-between gap-1.5 relative overflow-hidden">
              <div className="flex items-start justify-between gap-1.5">
                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                    累计总练习时长
                  </span>
                  <div className="flex flex-wrap items-baseline gap-x-1.5 mt-0.5">
                    <span className="text-xl sm:text-2xl lg:text-3xl font-extrabold tabular-nums" style={{ color: 'var(--accent-text)' }}>
                      {totalFmt.big}
                    </span>
                    {totalFmt.unit && (
                      <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        {totalFmt.unit}
                      </span>
                    )}
                    <span className="text-[10px] sm:text-[11px] tabular-nums whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                      {dailyGoalMin > 0 ? `今日 ${todayMin}/${dailyGoalMin} 分` : `今日 ${todayMin} 分钟`}
                    </span>
                  </div>
                </div>
                <span className="rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums whitespace-nowrap shrink-0" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
                  {progress.practicedNotes} 音
                </span>
              </div>

              {/* Mini 7-Day Smooth Wave Curve */}
              <div className="space-y-0.5">
                <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-9 lg:h-11 overflow-visible" aria-label="近7天练琴趋势">
                  <defs>
                    <linearGradient id="practiceAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.38" />
                      <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <path d={areaPath} fill="url(#practiceAreaGrad)" />
                  <path d={linePath} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  {points.map((p, i) => (
                    <circle
                      key={i}
                      cx={p.x}
                      cy={p.y}
                      r={i === 6 ? 3.5 : 2.3}
                      fill={i === 6 ? 'var(--accent)' : 'var(--bg-card-solid)'}
                      stroke="var(--accent)"
                      strokeWidth="1.6"
                    />
                  ))}
                </svg>
                <div className="flex items-center justify-between px-1 text-[9px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                  {weekData.map((d, i) => (
                    <span key={i}>{d.label}</span>
                  ))}
                </div>
              </div>
            </div>

            {/* Mastered Songs Widget */}
            <button
              type="button"
              onClick={() => setMasteredDrawerOpen(true)}
              className="mobile-land-card-pad col-span-5 liquid-glass rounded-2xl sm:rounded-3xl p-3.5 flex flex-col justify-between gap-1.5 text-left cursor-pointer hover:-translate-y-0.5 transition-transform"
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-[11px] sm:text-xs font-bold whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                  已学会的歌
                </span>
                <Trophy className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              </div>

              <div className="flex items-baseline gap-1">
                <span className="text-2xl lg:text-3xl font-extrabold tabular-nums" style={{ color: 'var(--success-color)' }}>
                  {masteredSongs.length}
                </span>
                <span className="text-[11px] font-semibold whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                  / {allSongs.length} 首
                </span>
              </div>

              <div className="flex flex-wrap gap-1 pt-1 border-t w-full" style={{ borderColor: 'var(--border-color)' }}>
                {masteredSongs.length === 0 ? (
                  <span className="text-[10px] leading-tight" style={{ color: 'var(--text-muted)' }}>
                    点「学会打卡」收藏 →
                  </span>
                ) : (
                  masteredSongs.slice(0, 2).map((s) => (
                    <span
                      key={s.id}
                      className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold truncate max-w-[90px]"
                      style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success-color)' }}
                    >
                      ✓ {s.title}
                    </span>
                  ))
                )}
              </div>
            </button>
          </div>

          {/* Middle Row: Auto-Time Spinning Vinyl Recommender */}
          <div className="mobile-land-card-pad liquid-glass rounded-2xl sm:rounded-3xl p-3 flex items-center justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="relative flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-full shadow-lg"
                style={{
                  background: timeSlot.discColor,
                  padding: '2.5px',
                }}
              >
                <div className="flex h-full w-full items-center justify-center rounded-full bg-zinc-900/90 text-white animate-spin overflow-hidden" style={{ animationDuration: '10s' }}>
                  <CustomArtImg
                    slot="vinylCover"
                    alt="唱片封面"
                    className="h-full w-full object-cover"
                    fallback={<Disc3 className="h-5 w-5 opacity-90" />}
                  />
                </div>
              </div>

              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 text-[10px] font-bold">
                  <span className="rounded-full px-2 py-0.5 whitespace-nowrap" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
                    {timeSlot.label} · {clockStr}
                  </span>
                </div>
                <div className="font-music-serif text-xs sm:text-sm font-bold truncate">
                  此刻推荐：《{recommendedSong.title}》
                </div>
                <div className="text-[10px] sm:text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                  {timeSlot.tagline}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setRecOffset((v) => v + 1)}
                title="随机换一首推荐"
                className="studio-inset inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                <Shuffle className="h-3 w-3 shrink-0" /> 换一首
              </button>
              <button
                type="button"
                onClick={() => onSelectSong(recommendedSong)}
                className="btn-primary inline-flex h-8 items-center gap-1 rounded-full px-3 text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                <Play className="h-3 w-3 shrink-0" /> 去吹
              </button>
            </div>
          </div>

          {/* Bottom Row: Continue Active Song + Library + Academy + RPG Monster Battle */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('practice')}
              className="liquid-glass rounded-2xl p-2 text-left flex items-center gap-2 cursor-pointer hover:-translate-y-0.5 transition-transform min-w-0"
            >
              <div className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl" style={{ background: 'var(--accent-grad)', color: 'var(--accent-fg)' }}>
                <Music2 className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold whitespace-nowrap" style={{ color: 'var(--accent-text)' }}>继续练习</div>
                <div className="text-[11px] font-bold truncate">{activeSong.title}</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="liquid-glass rounded-2xl p-2 text-left flex items-center gap-2 cursor-pointer hover:-translate-y-0.5 transition-transform min-w-0"
            >
              <div className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: 'var(--blow-bg)', color: 'var(--blow-color)' }}>
                <Library className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>曲库选歌</div>
                <div className="text-[11px] font-bold tabular-nums truncate">{allSongs.length} 首曲目</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('quests')}
              className="liquid-glass rounded-2xl p-2 text-left flex items-center gap-2 cursor-pointer hover:-translate-y-0.5 transition-transform min-w-0"
            >
              <div className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success-color)' }}>
                <GraduationCap className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>闯关学院</div>
                <div className="text-[11px] font-bold tabular-nums truncate">
                  {progress.completedQuests.length}/{QUESTS.length} 关
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenBattle}
              className="liquid-glass rounded-2xl p-2 text-left flex items-center gap-2 cursor-pointer hover:-translate-y-0.5 transition-transform min-w-0"
              style={{ borderColor: 'rgba(124, 58, 237, 0.45)' }}
            >
              <div
                className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl text-white overflow-hidden"
                style={{ background: 'linear-gradient(135deg, #0284c7 0%, #7c3aed 55%, #f59e0b 100%)' }}
              >
                <CustomArtImg
                  slot="iconArcade"
                  alt="街机厅"
                  className="h-full w-full object-contain p-0.5"
                  fallback={<Gamepad2 className="h-3.5 w-3.5" />}
                />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold whitespace-nowrap">街机厅</div>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Mastered Songs Modal Overlay */}
      {masteredDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setMasteredDrawerOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[80vh] flex flex-col rounded-3xl p-5 space-y-3 animate-pop-in"
            style={{
              backgroundColor: 'var(--bg-card-solid)',
              border: '1px solid var(--border-strong)',
              boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <h3 className="font-music-serif text-base font-bold">
                  我学会的歌（{masteredSongs.length} / {allSongs.length}）
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMasteredDrawerOpen(false)}
                className="rounded-full p-1.5 cursor-pointer"
                style={{ backgroundColor: 'var(--bg-elevated)' }}
                aria-label="关闭"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {masteredSongs.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm font-semibold">还没有标记已学会的曲子</p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  在练琴台或曲库卡片上点一下「学会打卡」，就会收藏进这里！
                </p>
              </div>
            ) : (
              <div className="overflow-y-auto slim-scroll space-y-2 pr-1">
                {masteredSongs.map((song) => (
                  <div
                    key={song.id}
                    className="flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5"
                    style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{song.title}</div>
                      {song.composer && (
                        <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                          {song.composer} · {song.bpm} BPM
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setMasteredDrawerOpen(false);
                          onSelectSong(song);
                        }}
                        className="btn-primary rounded-full px-3 py-1 text-xs font-bold cursor-pointer"
                      >
                        重温
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleMastered(song.id)}
                        className="rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)' }}
                      >
                        取消
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {/* About Author, First-Launch Announcement & Anti-Resale Disclaimer Modal */}
      <AboutModal open={aboutOpen} onClose={handleCloseAbout} firstLaunch={isFirstLaunchNotice} />
    </div>
  );
};

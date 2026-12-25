import React, { useEffect, useMemo, useState } from 'react';
import {
  ArticulationMode,
  MiddleCMode,
  Song,
  SoundTimbre,
  TabId,
  ThemeId,
  UserProgress,
} from './types';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useViewportSize } from './hooks/useViewportSize';
import { BUILTIN_SONGS } from './data/songs';
import { computeLevelInfo, QuestDef } from './data/quests';
import { audioEngine } from './engine/audio';
import { SettingsModal } from './components/SettingsModal';
import { ArtStudioModal } from './components/ArtStudioModal';
import { CustomArtImg } from './components/CustomArtImg';
import { ArtSlotId, useArtStore, useArtUrl } from './engine/artAssets';
import { ConfettiBurst } from './components/ConfettiBurst';
import { HomeDashboard } from './components/HomeDashboard';
import { QuestAdventure } from './components/QuestAdventure';
import { PracticeStage } from './components/PracticeStage';
import { SongLibrary } from './components/SongLibrary';
import { TheoryReference, TheorySubTab } from './components/TheoryReference';
import { BookOpen, Clock, GraduationCap, Home, Library, Music2, Settings, Zap } from 'lucide-react';

const NAV_TABS: {
  id: TabId;
  icon: React.ComponentType<{ className?: string }>;
  artSlot: ArtSlotId;
  label: string;
}[] = [
  { id: 'practice', icon: Music2, artSlot: 'navPractice', label: '练琴' },
  { id: 'library', icon: Library, artSlot: 'navLibrary', label: '曲库' },
  { id: 'home', icon: Home, artSlot: 'navHome', label: '主页' },
  { id: 'quests', icon: GraduationCap, artSlot: 'navQuests', label: '学院' },
  { id: 'theory', icon: BookOpen, artSlot: 'navTheory', label: '指南' },
];

function getTodayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function App() {
  const [theme, setTheme] = useLocalStorage<ThemeId>('harmonica_theme_v2', 'dark');
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [theorySubTab, setTheorySubTab] = useState<TheorySubTab>('technique');
  const [academyLaunchMode, setAcademyLaunchMode] = useState<'quests' | 'arcade'>('quests');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [artStudioOpen, setArtStudioOpen] = useState(false);
  const { cmsSongs } = useArtStore();
  const bgHomeUrl = useArtUrl('bgHome');

  const [middleCMode, setMiddleCMode] = useLocalStorage<MiddleCMode>(
    'harmonica_middle_c_v1',
    'standard-c5'
  );
  const [defaultArticulation, setDefaultArticulation] = useLocalStorage<ArticulationMode>(
    'harmonica_articulation_v1',
    'normal'
  );
  const [soundTimbre, setSoundTimbre] = useLocalStorage<SoundTimbre>(
    'harmonica_timbre_v2',
    'harmonica'
  );
  const [masterVolume, setMasterVolume] = useLocalStorage<number>('harmonica_volume_v1', 0.8);
  const [sfxEnabled, setSfxEnabled] = useLocalStorage<boolean>('harmonica_sfx_v1', true);

  const [customSongs, setCustomSongs] = useLocalStorage<Song[]>('harmonica_custom_songs_v1', []);
  const [progress, setProgress] = useLocalStorage<UserProgress>('harmonica_progress_v1', {
    xp: 0,
    completedQuests: [],
    unlockedBadges: [],
    practicedNotes: 0,
    totalPracticeSeconds: 0,
    todayPracticeSeconds: 0,
    lastPracticeDate: getTodayDateKey(),
    streakDays: 0,
    masteredSongIds: [],
    completedPomodoros: 0,
  });

  // Global Practice Pomodoro Timer (persists smoothly even while switching tabs to Practice!)
  const [pomoMode, setPomoMode] = useState<'focus' | 'break'>('focus');
  const [pomoDurationMin, setPomoDurationMin] = useState(15);
  const [pomoRemainingSec, setPomoRemainingSec] = useState(15 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);

  const [activeSong, setActiveSong] = useState<Song>(
    () => BUILTIN_SONGS.find((s) => s.id === 'canon-in-d') || BUILTIN_SONGS[0]
  );
  const [confettiKey, setConfettiKey] = useState(0);

  // Daily rollover check for today's practice minutes
  useEffect(() => {
    const today = getTodayDateKey();
    if (progress.lastPracticeDate && progress.lastPracticeDate !== today) {
      setProgress((prev) => ({
        ...prev,
        todayPracticeSeconds: 0,
        lastPracticeDate: today,
      }));
    }
  }, [progress.lastPracticeDate, setProgress]);

  // Global Pomodoro tick (counts down every second + credits focus seconds to daily/total practice time!)
  useEffect(() => {
    if (!pomoRunning) return;
    const id = window.setInterval(() => {
      setPomoRemainingSec((cur) => {
        if (cur <= 1) {
          setPomoRunning(false);
          audioEngine.playSfx('victory');
          if (pomoMode === 'focus') {
            setConfettiKey((k) => k + 1);
            setProgress((prev) => ({
              ...prev,
              xp: prev.xp + 30,
              completedPomodoros: (prev.completedPomodoros || 0) + 1,
            }));
          }
          return pomoDurationMin * 60;
        }
        return cur - 1;
      });

      if (pomoMode === 'focus') {
        const today = getTodayDateKey();
        setProgress((prev) => {
          const sameDay = prev.lastPracticeDate === today;
          const nextToday = (sameDay ? prev.todayPracticeSeconds || 0 : 0) + 1;
          const nextStreak =
            prev.streakDays && prev.streakDays > 0
              ? sameDay
                ? prev.streakDays
                : prev.streakDays + 1
              : 1;
          return {
            ...prev,
            totalPracticeSeconds: (prev.totalPracticeSeconds || 0) + 1,
            todayPracticeSeconds: nextToday,
            lastPracticeDate: today,
            streakDays: nextStreak,
            dailyHistory: {
              ...(prev.dailyHistory || {}),
              [today]: nextToday,
            },
          };
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomoRunning, pomoMode, pomoDurationMin, setProgress]);

  const handleToggleMastered = (songId: string) => {
    audioEngine.playSfx('click');
    setProgress((prev) => {
      const list = prev.masteredSongIds || [];
      const exists = list.includes(songId);
      const nextList = exists ? list.filter((id) => id !== songId) : [...list, songId];
      if (!exists) {
        audioEngine.playSfx('correct');
      }
      return {
        ...prev,
        masteredSongIds: nextList,
        xp: exists ? prev.xp : prev.xp + 20,
      };
    });
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    audioEngine.setTimbre(soundTimbre);
  }, [soundTimbre]);

  useEffect(() => {
    audioEngine.prefetchSamples(soundTimbre);
  }, []);

  useEffect(() => {
    audioEngine.setMasterVolume(masterVolume);
  }, [masterVolume]);

  useEffect(() => {
    audioEngine.setSfxEnabled(sfxEnabled);
  }, [sfxEnabled]);

  const levelInfo = useMemo(() => computeLevelInfo(progress.xp), [progress.xp]);

  const handleEarnXp = (xp: number, triggerConfetti = false) => {
    if (triggerConfetti) {
      setConfettiKey((k) => k + 1);
    }
    setProgress((prev) => ({
      ...prev,
      xp: prev.xp + xp,
    }));
  };

  const handleCompleteQuest = (quest: QuestDef) => {
    audioEngine.playSfx('victory');
    setConfettiKey((k) => k + 1);
    setProgress((prev) => {
      const alreadyDone = prev.completedQuests.includes(quest.id);
      if (alreadyDone) return prev;
      return {
        ...prev,
        xp: prev.xp + quest.xpReward,
        completedQuests: [...prev.completedQuests, quest.id],
        unlockedBadges: prev.unlockedBadges.includes(quest.badgeName)
          ? prev.unlockedBadges
          : [...prev.unlockedBadges, quest.badgeName],
      };
    });
  };

  const handleNotePracticed = () => {
    const today = getTodayDateKey();
    setProgress((prev) => {
      const nextCount = prev.practicedNotes + 1;
      const bonusXp = nextCount % 20 === 0 ? 5 : 0;
      const sameDay = prev.lastPracticeDate === today;
      // Credit ~1s per practiced note when Pomodoro isn't already ticking
      const addSec = pomoRunning ? 0 : 1;
      const nextToday = (sameDay ? prev.todayPracticeSeconds || 0 : 0) + addSec;
      return {
        ...prev,
        practicedNotes: nextCount,
        xp: prev.xp + bonusXp,
        totalPracticeSeconds: (prev.totalPracticeSeconds || 0) + addSec,
        todayPracticeSeconds: nextToday,
        lastPracticeDate: today,
        streakDays: prev.streakDays && prev.streakDays > 0 ? (sameDay ? prev.streakDays : prev.streakDays + 1) : 1,
        dailyHistory: {
          ...(prev.dailyHistory || {}),
          [today]: nextToday,
        },
      };
    });
  };

  const handleSelectSong = (song: Song) => {
    setActiveSong(song);
    setActiveTab('practice');
  };

  const handleJumpToSongById = (songId: string) => {
    const found =
      customSongs.find((s) => s.id === songId) ||
      BUILTIN_SONGS.find((s) => s.id === songId);
    if (found) {
      setActiveSong(found);
      setActiveTab('practice');
    }
  };

  const handleSaveCustomSong = (song: Song) => {
    setCustomSongs((prev) => {
      const exists = prev.some((s) => s.id === song.id);
      if (exists) return prev.map((s) => (s.id === song.id ? song : s));
      return [song, ...prev];
    });
  };

  const handleDeleteCustomSong = (songId: string) => {
    setCustomSongs((prev) => prev.filter((s) => s.id !== songId));
    if (activeSong.id === songId) {
      setActiveSong(BUILTIN_SONGS[0]);
    }
  };

  const handleResetProgress = () => {
    setProgress({
      xp: 0,
      completedQuests: [],
      unlockedBadges: [],
      practicedNotes: 0,
      totalPracticeSeconds: 0,
      todayPracticeSeconds: 0,
      lastPracticeDate: getTodayDateKey(),
      streakDays: 0,
      masteredSongIds: [],
      completedPomodoros: 0,
    });
  };

  const allSongs = useMemo(
    () => [...customSongs, ...cmsSongs, ...BUILTIN_SONGS],
    [customSongs, cmsSongs]
  );
  const pomoClockMini = `${String(Math.floor(pomoRemainingSec / 60)).padStart(2, '0')}:${String(
    pomoRemainingSec % 60
  ).padStart(2, '0')}`;

  const vp = useViewportSize();
  const lockSingleScreen =
    vp.tier !== 'phone-portrait' &&
    vp.tier !== 'tablet-portrait';

  return (
    <div className="relative flex flex-col sm:flex-row h-dvh overflow-hidden">
      {/* Optional User-Drawn Global Atmosphere Background (from Art Studio / Pages CMS) */}
      {bgHomeUrl && (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
          <img src={bgHomeUrl} alt="" className="h-full w-full object-cover opacity-30" />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at center, color-mix(in srgb, var(--bg-page) 45%, transparent) 0%, color-mix(in srgb, var(--bg-page) 86%, transparent) 100%)',
            }}
          />
        </div>
      )}
      <ConfettiBurst triggerKey={confettiKey} />

      {/* SEAMLESS FULL-BLEED LEFT RAIL (Background extends flush under front camera cutout — ZERO black bar!
          5 tabs symmetrically centered around 主页 + balanced Settings button!) */}
      <aside
        className="mobile-land-rail hidden sm:flex shrink-0 flex-col items-center justify-evenly border-r backdrop-blur-xl z-30 py-2 pr-0.5"
        style={{
          paddingLeft: 'calc(2px + var(--cutout-left, 0px))',
          width: 'calc(48px + var(--cutout-left, 0px))',
          backgroundColor: 'color-mix(in srgb, var(--bg-card-solid) 92%, transparent)',
          borderColor: 'var(--border-color)',
        }}
        aria-label="左侧主导航"
      >
        <nav className="flex flex-col items-center justify-evenly flex-1 w-full gap-1" aria-label="功能切换">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const isHome = tab.id === 'home';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                title={tab.label}
                className={`flex flex-col items-center justify-center gap-0.5 w-full rounded-xl py-1.5 transition-all cursor-pointer shrink-0 ${
                  isHome ? 'ring-1 ring-inset' : ''
                }`}
                style={{
                  background: active ? 'var(--accent-grad)' : isHome ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent-fg)' : isHome ? 'var(--accent-text)' : 'var(--text-secondary)',
                  boxShadow: isHome && !active ? 'inset 0 0 0 1px var(--border-strong)' : undefined,
                }}
              >
                <CustomArtImg
                  slot={tab.artSlot}
                  alt={tab.label}
                  className="h-[19px] w-[19px] object-contain shrink-0"
                  fallback={<Icon className="h-[17px] w-[17px] shrink-0" />}
                />
                <span className="text-[10px] font-bold leading-none whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}

          {pomoRunning && (
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="flex flex-col items-center justify-center w-full rounded-xl py-1 text-[9px] font-extrabold tabular-nums cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success-color)' }}
              title="番茄钟专注计时中，点击返回主页"
            >
              <Clock className="h-3 w-3" />
              <span>{pomoClockMini}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 w-full rounded-xl py-1.5 text-[10px] font-semibold cursor-pointer hover:opacity-85 shrink-0"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border-color)',
            }}
            title="设置（主题 / 音量 / 琴型标准）"
          >
            <CustomArtImg
              slot="navSettings"
              alt="设置"
              className="h-[19px] w-[19px] object-contain shrink-0"
              fallback={<Settings className="h-[17px] w-[17px] shrink-0" />}
            />
            <span className="leading-none whitespace-nowrap">设置</span>
          </button>
        </nav>
      </aside>

      {/* Mobile Portrait Minimal Top Bar (Hidden on sm+ / landscape where Slim Left Rail takes over) */}
      <header
        className="sm:hidden sticky top-0 z-30 backdrop-blur-xl border-b px-3 h-10 shrink-0 flex items-center justify-between"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-page) 88%, transparent)',
          borderColor: 'var(--border-color)',
        }}
      >
        <span className="font-music-serif text-xs font-bold tracking-wide">半音阶音乐厅</span>
        <div className="flex items-center gap-1.5">
          {pomoRunning && (
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums"
              style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success-color)' }}
            >
              <Clock className="h-3 w-3" /> {pomoClockMini}
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('quests')}
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <Zap className="h-3 w-3" /> Lv.{levelInfo.level}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex h-7 w-7 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
            aria-label="打开设置"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Main Content Stage (Fluidly locks 1-screen on Landscape Phone / Landscape Tablet / Desktop; smooth scroll on Portrait Phone / Portrait Tablet / Guide!) */}
      <main
        className={`relative z-10 landscape-compact-main flex-1 min-w-0 min-h-0 px-2 sm:px-3 lg:px-5 py-2 sm:py-2.5 pb-20 sm:pb-2.5 flex flex-col overscroll-none ${
          lockSingleScreen ? 'overflow-hidden' : 'overflow-y-auto slim-scroll'
        }`}
      >
        <div
          className={`mx-auto w-full max-w-6xl ${
            activeTab === 'home' || activeTab === 'practice' || activeTab === 'library' || activeTab === 'quests' || activeTab === 'theory'
              ? 'viewport-fit-height xl:max-h-[820px] xl:my-auto flex flex-col'
              : ''
          }`}
        >
          {activeTab === 'home' && (
            <HomeDashboard
              progress={progress}
              activeSong={activeSong}
              allSongs={allSongs}
              theme={theme}
              onThemeChange={setTheme}
              pomodoro={{
                mode: pomoMode,
                durationMinutes: pomoDurationMin,
                remainingSeconds: pomoRemainingSec,
                isRunning: pomoRunning,
                onSelectPreset: (minutes, mode) => {
                  setPomoRunning(false);
                  setPomoMode(mode);
                  setPomoDurationMin(minutes);
                  setPomoRemainingSec(minutes * 60);
                },
                onToggle: () => {
                  audioEngine.unlock();
                  setPomoRunning((r) => !r);
                },
                onReset: () => {
                  setPomoRunning(false);
                  setPomoRemainingSec(pomoDurationMin * 60);
                },
              }}
              onNavigate={setActiveTab}
              onOpenBattle={() => {
                setAcademyLaunchMode('arcade');
                setActiveTab('quests');
              }}
              onSelectSong={handleSelectSong}
              onToggleMastered={handleToggleMastered}
            />
          )}

          {activeTab === 'practice' && (
            <PracticeStage
              song={activeSong}
              middleCMode={middleCMode}
              defaultArticulation={defaultArticulation}
              soundTimbre={soundTimbre}
              onSoundTimbreChange={(t) => {
                setSoundTimbre(t);
                audioEngine.setTimbre(t);
                void audioEngine.ensureReady([72, 76, 79]).then(() => {
                  audioEngine.playNote(72, 0.55);
                });
              }}
              isMastered={(progress.masteredSongIds || []).includes(activeSong.id)}
              onToggleMastered={() => handleToggleMastered(activeSong.id)}
              onNotePracticed={handleNotePracticed}
              onOpenLibrary={() => setActiveTab('library')}
              onOpenTheory={() => {
                setTheorySubTab('staff');
                setActiveTab('theory');
              }}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {activeTab === 'library' && (
            <SongLibrary
              builtinSongs={BUILTIN_SONGS}
              customSongs={customSongs}
              activeSongId={activeSong.id}
              masteredSongIds={progress.masteredSongIds || []}
              onToggleMastered={handleToggleMastered}
              onSelectSong={handleSelectSong}
              onSaveCustomSong={handleSaveCustomSong}
              onDeleteCustomSong={handleDeleteCustomSong}
            />
          )}

          {activeTab === 'quests' && (
            <QuestAdventure
              progress={progress}
              allSongs={allSongs}
              activeSongId={activeSong.id}
              middleCMode={middleCMode}
              initialMode={academyLaunchMode}
              onModeHandled={() => setAcademyLaunchMode('quests')}
              onCompleteQuest={handleCompleteQuest}
              onEarnXp={handleEarnXp}
              onJumpToPracticeSong={handleJumpToSongById}
            />
          )}

          {activeTab === 'theory' && (
            <TheoryReference
              initialSubTab={theorySubTab}
              onJumpToSong={handleJumpToSongById}
            />
          )}
        </div>
      </main>

      {/* Mobile Portrait Compact Bottom Tab Bar (4 crisp tabs) */}
      <nav
        className="sm:hidden fixed bottom-0 left-0 right-0 z-30 px-3 pt-1.5 pb-2.5 pointer-events-none"
        style={{ paddingBottom: 'max(0.6rem, env(safe-area-inset-bottom))' }}
        aria-label="底部主导航"
      >
        <div
          className="pointer-events-auto mx-auto max-w-md grid grid-cols-5 rounded-2xl p-1 backdrop-blur-xl shadow-lg"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-card-solid) 94%, transparent)',
            border: '1px solid var(--border-strong)',
          }}
        >
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 cursor-pointer transition-all"
                style={{
                  background: active ? 'var(--accent-grad)' : 'transparent',
                  color: active ? 'var(--accent-fg)' : 'var(--text-muted)',
                }}
              >
                <CustomArtImg
                  slot={tab.artSlot}
                  alt={tab.label}
                  className="h-4 w-4 object-contain"
                  fallback={<Icon className="h-4 w-4" />}
                />
                <span className="text-[10px] font-bold">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Settings Drawer */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        onThemeChange={setTheme}
        middleCMode={middleCMode}
        onMiddleCModeChange={setMiddleCMode}
        defaultArticulation={defaultArticulation}
        onDefaultArticulationChange={setDefaultArticulation}
        soundTimbre={soundTimbre}
        onSoundTimbreChange={(t) => {
          setSoundTimbre(t);
          audioEngine.setTimbre(t);
          void audioEngine.ensureReady([72, 76, 79]).then(() => {
            audioEngine.playNote(72, 0.55);
          });
        }}
        dailyGoalMinutes={progress.dailyGoalMinutes ?? 0}
        onDailyGoalMinutesChange={(mins) =>
          setProgress((prev) => ({ ...prev, dailyGoalMinutes: mins }))
        }
        masterVolume={masterVolume}
        onMasterVolumeChange={setMasterVolume}
        sfxEnabled={sfxEnabled}
        onSfxEnabledChange={setSfxEnabled}
        progress={progress}
        onResetProgress={handleResetProgress}
        onOpenArtStudio={() => {
          setSettingsOpen(false);
          setArtStudioOpen(true);
        }}
      />

      {/* Built-in Drag-and-Drop Visual Art Studio */}
      <ArtStudioModal open={artStudioOpen} onClose={() => setArtStudioOpen(false)} />
    </div>
  );
}

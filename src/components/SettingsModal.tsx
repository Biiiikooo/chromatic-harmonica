import React, { useState } from 'react';
import { ArticulationMode, MiddleCMode, SoundTimbre, ThemeId, UserProgress } from '../types';
import { AboutAuthorCard } from './AboutModal';
import {
  Check,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onOpenArtStudio: () => void;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  middleCMode: MiddleCMode;
  onMiddleCModeChange: (mode: MiddleCMode) => void;
  defaultArticulation: ArticulationMode;
  onDefaultArticulationChange: (art: ArticulationMode) => void;
  soundTimbre: SoundTimbre;
  onSoundTimbreChange: (timbre: SoundTimbre) => void;
  dailyGoalMinutes: number;
  onDailyGoalMinutesChange: (mins: number) => void;
  masterVolume: number;
  onMasterVolumeChange: (vol: number) => void;
  sfxEnabled: boolean;
  onSfxEnabledChange: (enabled: boolean) => void;
  progress: UserProgress;
  onResetProgress: () => void;
}

const THEME_CARDS: {
  id: ThemeId;
  name: string;
  desc: string;
  swatch: string;
  bgPreview: string;
}[] = [
  {
    id: 'dark',
    name: '音乐厅黑胶夜',
    desc: '乌木舞台与香槟黄铜',
    swatch: 'linear-gradient(135deg, #e2b464 0%, #b97d28 100%)',
    bgPreview: 'linear-gradient(135deg, #14110e 0%, #2a2118 100%)',
  },
  {
    id: 'light',
    name: '古典象牙琴谱',
    desc: '象牙乐谱纸与古典青铜',
    swatch: 'linear-gradient(135deg, #c68a34 0%, #1f64a8 100%)',
    bgPreview: 'linear-gradient(135deg, #f6f1e7 0%, #fffdf8 100%)',
  },
  {
    id: 'warm',
    name: '爵士胡桃木',
    desc: '暖木唱片行与琥珀护眼',
    swatch: 'linear-gradient(135deg, #c26d27 0%, #0f766e 100%)',
    bgPreview: 'linear-gradient(135deg, #ede2cf 0%, #dfc9a8 100%)',
  },
  {
    id: 'cyber',
    name: 'Live 演出舞台',
    desc: '深蓝舞台灯与香槟流光',
    swatch: 'linear-gradient(135deg, #38bdf8 0%, #d8a24a 100%)',
    bgPreview: 'linear-gradient(135deg, #0a0b14 0%, #1c2038 100%)',
  },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  onOpenArtStudio,
  theme,
  onThemeChange,
  middleCMode,
  onMiddleCModeChange,
  defaultArticulation,
  onDefaultArticulationChange,
  soundTimbre,
  onSoundTimbreChange,
  dailyGoalMinutes,
  onDailyGoalMinutesChange,
  masterVolume,
  onMasterVolumeChange,
  sfxEnabled,
  onSfxEnabledChange,
  progress,
  onResetProgress,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="应用设置"
    >
      <div
        className="w-full sm:max-w-xl max-h-[90dvh] overflow-y-auto slim-scroll rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 space-y-4 animate-pop-in"
        style={{
          backgroundColor: 'var(--bg-card-solid)',
          border: '1px solid var(--border-strong)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)',
          color: 'var(--text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden mx-auto h-1 w-10 rounded-full opacity-30 bg-current mb-1" />

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight">偏好设置</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              外观主题、音频合成与口琴标准（自动本地保存）
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full cursor-pointer transition-opacity hover:opacity-75"
            style={{ backgroundColor: 'var(--bg-elevated)' }}
            aria-label="关闭设置"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Section 1: 4 Visual Themes */}
        <section className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            外观主题
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {THEME_CARDS.map((t) => {
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onThemeChange(t.id)}
                  className="relative flex items-center gap-3 rounded-2xl p-3 text-left transition-all cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    border: active ? '2px solid var(--accent)' : '1px solid var(--border-color)',
                  }}
                >
                  <div
                    className="relative h-10 w-10 shrink-0 rounded-xl shadow-sm overflow-hidden flex items-center justify-center"
                    style={{ background: t.bgPreview, border: '1px solid rgba(128,128,128,0.2)' }}
                  >
                    <span
                      className="h-5 w-5 rounded-full shadow-sm"
                      style={{ background: t.swatch }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold flex items-center justify-between">
                      <span>{t.name}</span>
                      {active && (
                        <Check className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                      )}
                    </div>
                    <div className="text-[10px] truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {t.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 1B: Built-in Visual Art Studio & Online CMS Entry */}
        <section className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-color)' }}>
          <button
            type="button"
            onClick={onOpenArtStudio}
            className="w-full rounded-2xl p-3 text-left flex items-center justify-between gap-3 cursor-pointer transition-transform hover:scale-[1.01] active:scale-[0.99]"
            style={{
              background: 'linear-gradient(135deg, rgba(236,72,153,0.14) 0%, rgba(139,92,246,0.16) 55%, rgba(56,189,248,0.14) 100%)',
              border: '1px solid rgba(168,85,247,0.4)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow"
                style={{ background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 55%, #38bdf8 100%)' }}
              >
                <Palette className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold">🎨 美术素材工坊 & 可视化后台</div>
                <div className="text-[10px] sm:text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                  拖入你画的主角、Boss、图标、壁纸秒看效果，或直达 Pages CMS 网页后台免代码发布
                </div>
              </div>
            </div>
            <span className="btn-primary rounded-full px-3 py-1 text-[11px] font-bold shrink-0">
              打开工坊
            </span>
          </button>
        </section>

        {/* Section 2: Audio & Sound */}
        <section className="space-y-3 pt-3 border-t" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            <Volume2 className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            音频与音色
          </div>

          <div className="studio-inset rounded-2xl p-3.5 space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium">
                <span>主输出音量</span>
                <span className="font-bold tabular-nums" style={{ color: 'var(--accent-text)' }}>
                  {Math.round(masterVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={Math.round(masterVolume * 100)}
                onChange={(e) => onMasterVolumeChange(Number(e.target.value) / 100)}
                className="studio-slider w-full"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-color)' }}>
              <div>
                <div className="text-xs font-medium">示范乐器音色</div>
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  默认 39 音实录半音阶真口琴，也可随时切吉他或钢琴
                </div>
              </div>
              <div className="inline-flex rounded-xl p-0.5 text-[11px] font-medium" style={{ backgroundColor: 'var(--bg-card-solid)', border: '1px solid var(--border-color)' }}>
                {(
                  [
                    { id: 'harmonica', label: '真口琴' },
                    { id: 'nylon', label: '清澈吉他' },
                    { id: 'piano', label: '纯净钢琴' },
                  ] as { id: SoundTimbre; label: string }[]
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSoundTimbreChange(t.id)}
                    className="rounded-lg px-2.5 py-1 cursor-pointer"
                    style={{
                      backgroundColor: soundTimbre === t.id ? 'var(--accent)' : 'transparent',
                      color: soundTimbre === t.id ? '#fff' : 'var(--text-secondary)',
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-color)' }}>
              <span className="text-xs font-medium">默认吹奏颗粒</span>
              <div className="inline-flex rounded-xl p-0.5 text-[11px] font-medium" style={{ backgroundColor: 'var(--bg-card-solid)', border: '1px solid var(--border-color)' }}>
                {(
                  [
                    { id: 'normal', label: '柔和原声' },
                    { id: 'staccato', label: '清脆吐音' },
                    { id: 'vibrato', label: '歌唱震音' },
                  ] as { id: ArticulationMode; label: string }[]
                ).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onDefaultArticulationChange(a.id)}
                    className="rounded-lg px-2.5 py-1 cursor-pointer"
                    style={{
                      backgroundColor: defaultArticulation === a.id ? 'var(--accent)' : 'transparent',
                      color: defaultArticulation === a.id ? '#fff' : 'var(--text-secondary)',
                    }}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--border-color)' }}>
              <div>
                <div className="text-xs font-medium">交互与通关提示音</div>
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  闯关撒花音效与按钮反馈
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSfxEnabledChange(!sfxEnabled)}
                className="relative h-6 w-11 rounded-full transition-colors cursor-pointer"
                style={{ backgroundColor: sfxEnabled ? 'var(--accent)' : 'var(--bg-muted)' }}
                aria-pressed={sfxEnabled}
              >
                <span
                  className="block h-5 w-5 rounded-full bg-white shadow transition-transform"
                  style={{ transform: sfxEnabled ? 'translateX(22px)' : 'translateX(2px)' }}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Section 3: Harmonica & Notation Standard */}
        <section className="space-y-3 pt-3 border-t" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            <Sliders className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            口琴与乐谱标准
          </div>

          <div className="studio-inset rounded-2xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-medium">简谱中音 1 对应位置</div>
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  流行与考级默认 C5（第5孔吹）
                </div>
              </div>
              <div className="inline-flex rounded-xl p-0.5 text-[11px] font-medium" style={{ backgroundColor: 'var(--bg-card-solid)', border: '1px solid var(--border-color)' }}>
                <button
                  type="button"
                  onClick={() => onMiddleCModeChange('standard-c5')}
                  className="rounded-lg px-2.5 py-1 cursor-pointer"
                  style={{
                    backgroundColor: middleCMode === 'standard-c5' ? 'var(--accent)' : 'transparent',
                    color: middleCMode === 'standard-c5' ? '#fff' : 'var(--text-secondary)',
                  }}
                >
                  5孔吹 (C5)
                </button>
                <button
                  type="button"
                  onClick={() => onMiddleCModeChange('low-c4')}
                  className="rounded-lg px-2.5 py-1 cursor-pointer"
                  style={{
                    backgroundColor: middleCMode === 'low-c4' ? 'var(--accent)' : 'transparent',
                    color: middleCMode === 'low-c4' ? '#fff' : 'var(--text-secondary)',
                  }}
                >
                  1孔吹 (C4)
                </button>
              </div>
            </div>

            <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border-color)' }}>
              <div>
                <div className="text-xs font-medium">每日练琴目标（可选）</div>
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  自由填写分钟数，或点「不设目标」只记总时长
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onDailyGoalMinutesChange(0)}
                  className="rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                  style={{
                    backgroundColor: dailyGoalMinutes === 0 ? 'var(--accent)' : 'var(--bg-card-solid)',
                    color: dailyGoalMinutes === 0 ? '#fff' : 'var(--text-secondary)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  不设目标
                </button>
                <div
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px]"
                  style={{ backgroundColor: 'var(--bg-card-solid)', border: '1px solid var(--border-color)' }}
                >
                  <input
                    type="number"
                    min={0}
                    max={240}
                    value={dailyGoalMinutes}
                    onChange={(e) => {
                      const val = Math.max(0, Math.min(240, Number(e.target.value) || 0));
                      onDailyGoalMinutesChange(val);
                    }}
                    className="w-12 bg-transparent text-center font-bold tabular-nums outline-none"
                    aria-label="自定义每日练琴目标分钟数"
                  />
                  <span style={{ color: 'var(--text-muted)' }}>分钟</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Author Profile, Official Links & Anti-Resale Disclaimer */}
        <section className="space-y-2.5 pt-1">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--success-color)' }} />
            作者公告 & 免责防倒卖声明
          </div>
          <AboutAuthorCard compact />
        </section>

        {/* Footer: Compact Local Stats & Reset */}
        <section className="pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs" style={{ borderColor: 'var(--border-color)' }}>
          <span style={{ color: 'var(--text-muted)' }}>
            累计 <strong className="tabular-nums">{Math.floor((progress.totalPracticeSeconds || 0) / 60)}</strong> 分钟 ·{' '}
            已学会 <strong className="tabular-nums">{(progress.masteredSongIds || []).length}</strong> 首 ·{' '}
            <strong className="tabular-nums">{progress.xp}</strong> XP
          </span>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-medium cursor-pointer"
              style={{ color: 'var(--draw-color)', backgroundColor: 'var(--draw-bg)' }}
            >
              <RotateCcw className="h-3 w-3" /> 清空本地数据
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="rounded-full px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--draw-color)' }}
              >
                确认清空
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-full px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--bg-elevated)' }}
              >
                取消
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

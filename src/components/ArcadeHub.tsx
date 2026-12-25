import React, { useState } from 'react';
import { MiddleCMode, Song } from '../types';
import { RhythmCascade } from './RhythmCascade';
import { MonsterBattle } from './MonsterBattle';
import { ChevronLeft, Gamepad2, Sparkles, Swords } from 'lucide-react';

interface ArcadeHubProps {
  allSongs: Song[];
  activeSongId?: string;
  middleCMode: MiddleCMode;
  initialGame?: 'hub' | 'rhythm' | 'battle';
  onBackToAcademy: () => void;
  onEarnXp: (xp: number, triggerConfetti?: boolean) => void;
}

export const ArcadeHub: React.FC<ArcadeHubProps> = ({
  allSongs,
  activeSongId,
  middleCMode,
  initialGame = 'hub',
  onBackToAcademy,
  onEarnXp,
}) => {
  const [game, setGame] = useState<'hub' | 'rhythm' | 'battle'>(initialGame);

  if (game === 'rhythm') {
    return (
      <RhythmCascade
        allSongs={allSongs}
        initialSongId={activeSongId}
        middleCMode={middleCMode}
        onBack={() => setGame('hub')}
        onEarnXp={onEarnXp}
      />
    );
  }

  if (game === 'battle') {
    return (
      <MonsterBattle
        middleCMode={middleCMode}
        onBack={() => setGame('hub')}
        onEarnXp={onEarnXp}
      />
    );
  }

  return (
    <div className="viewport-fit-height flex flex-col justify-between gap-2.5 animate-pop-in">
      {/* Compact Arcade Banner */}
      <div
        className="hero-banner staff-bg-pattern rounded-2xl px-4 py-2.5 sm:py-3.5 shrink-0 flex items-center justify-between gap-2"
        style={{ background: 'linear-gradient(135deg, #13203d 0%, #2b1840 52%, #3a1a24 100%)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBackToAcademy}
            className="inline-flex items-center gap-0.5 rounded-xl bg-white/15 px-2.5 py-1 text-xs font-bold text-white cursor-pointer hover:bg-white/25 shrink-0 whitespace-nowrap"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> 学院
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Gamepad2 className="h-4 w-4 text-amber-300 shrink-0" />
              <h1 className="text-sm sm:text-lg font-extrabold tracking-tight truncate">
                口琴街机厅 · 边玩边成高手
              </h1>
            </div>
            <p className="mobile-land-hide text-[11px] text-white/80 truncate mt-0.5">
              全部玩法均支持「👆 触屏口琴」与「🎙️ 麦克风真吹声控（已升级滤波防抖）」，赢得 XP 实时同步升级！
            </p>
          </div>
        </div>
      </div>

      {/* 2 Rich Arcade Game Cards (1-Screen Side-by-Side, Balanced on Phone & Desktop!) */}
      <div className="flex-1 min-h-0 lg:flex-none lg:my-auto grid grid-cols-1 sm:grid-cols-2 gap-3 lg:gap-5">
        {/* Card 1: Rhythm Cascade */}
        <button
          type="button"
          onClick={() => setGame('rhythm')}
          className="studio-card group relative overflow-hidden rounded-3xl p-4 sm:p-5 lg:p-6 lg:min-h-[300px] lg:max-h-[360px] text-left flex flex-col justify-between gap-3 cursor-pointer transition-transform hover:-translate-y-0.5"
          style={{ borderColor: 'rgba(56, 189, 248, 0.45)' }}
        >
          <div
            className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full blur-3xl opacity-25"
            style={{ background: 'linear-gradient(135deg, #38bdf8, #a855f7)' }}
          />

          <div className="relative space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] sm:text-[11px] font-extrabold text-white"
                style={{ background: 'linear-gradient(135deg, #0284c7, #7c3aed)' }}
              >
                <Sparkles className="h-3 w-3" /> 推荐 · 音游模式
              </span>
              <span className="text-[11px] font-bold" style={{ color: 'var(--blow-color)' }}>
                内置全部 {allSongs.length} 首歌
              </span>
            </div>

            <h2 className="font-music-serif text-lg sm:text-2xl font-extrabold tracking-tight">
              🎵 音符瀑布 · 节奏音游
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              音符踩着真实节拍沿 12 孔轨道倾泻下落！到达判定线吹响或点击打出 <strong>PERFECT / GREAT</strong>，8 连触发 <strong>FEVER 狂热双倍分</strong>，结算 <strong>S+ / S / A / B</strong> 段位！
            </p>
            <div className="hidden lg:grid grid-cols-3 gap-2 pt-2">
              <div className="studio-inset rounded-xl px-2.5 py-2">
                <div className="text-[10px] font-bold" style={{ color: 'var(--blow-color)' }}>12 孔真音位</div>
                <div className="text-[11px] font-semibold mt-0.5">蓝吹 · 红吸 · 橙推键</div>
              </div>
              <div className="studio-inset rounded-xl px-2.5 py-2">
                <div className="text-[10px] font-bold" style={{ color: 'var(--accent-text)' }}>FEVER 狂热</div>
                <div className="text-[11px] font-semibold mt-0.5">8 连击起全场 ×2 分</div>
              </div>
              <div className="studio-inset rounded-xl px-2.5 py-2">
                <div className="text-[10px] font-bold" style={{ color: 'var(--success-color)' }}>双模式打谱</div>
                <div className="text-[11px] font-semibold mt-0.5">触屏 / 开麦真吹</div>
              </div>
            </div>
          </div>

          <div className="relative flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-color)' }}>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>
              <span className="rounded-full px-2 py-0.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>0.75x~1.25x 变速</span>
              <span className="rounded-full px-2 py-0.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>触屏 / 麦克风真吹</span>
            </div>
            <span className="btn-primary rounded-full px-4 py-1.5 text-xs font-extrabold">
              立即打谱 →
            </span>
          </div>
        </button>

        {/* Card 2: Roguelike Monster Battle */}
        <button
          type="button"
          onClick={() => setGame('battle')}
          className="studio-card group relative overflow-hidden rounded-3xl p-4 sm:p-5 lg:p-6 lg:min-h-[300px] lg:max-h-[360px] text-left flex flex-col justify-between gap-3 cursor-pointer transition-transform hover:-translate-y-0.5"
          style={{ borderColor: 'rgba(245, 158, 11, 0.48)' }}
        >
          <div
            className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full blur-3xl opacity-25"
            style={{ background: 'linear-gradient(135deg, #f59e0b, #ef4444)' }}
          />

          <div className="relative space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] sm:text-[11px] font-extrabold text-white"
                style={{ background: 'linear-gradient(135deg, #f59e0b, #ef4444)' }}
              >
                <Swords className="h-3 w-3" /> 肉鸽爬塔 RPG
              </span>
              <span className="text-[11px] font-bold" style={{ color: 'var(--slide-color)' }}>
                8 大遗物 · 4 大副本
              </span>
            </div>

            <h2 className="font-music-serif text-lg sm:text-2xl font-extrabold tracking-tight">
              ⚔️ 音浪打怪 · 魔王塔
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              像素小猫勇者逐层挑战史莱姆王、护盾傀儡、迷雾飞龙与节拍魔王！每过一层 <strong>三选一遗物卡</strong>，攒满能量放 <strong>⚡ 全屏音浪斩</strong>，吹准目标音 <strong>🔥 弹反火球</strong>！
            </p>
            <div className="hidden lg:grid grid-cols-3 gap-2 pt-2">
              <div className="studio-inset rounded-xl px-2.5 py-2">
                <div className="text-[10px] font-bold" style={{ color: 'var(--slide-color)' }}>三选一遗物</div>
                <div className="text-[11px] font-semibold mt-0.5">吸血 / 圣盾 / 狂暴</div>
              </div>
              <div className="studio-inset rounded-xl px-2.5 py-2">
                <div className="text-[10px] font-bold text-amber-400">⚡ 全屏必杀</div>
                <div className="text-[11px] font-semibold mt-0.5">满能秒杀兼回血</div>
              </div>
              <div className="studio-inset rounded-xl px-2.5 py-2">
                <div className="text-[10px] font-bold text-rose-400">动态机制</div>
                <div className="text-[11px] font-semibold mt-0.5">弹反火球 · 迷雾盲吹</div>
              </div>
            </div>
          </div>

          <div className="relative flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-color)' }}>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>
              <span className="rounded-full px-2 py-0.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>三选一遗物</span>
              <span className="rounded-full px-2 py-0.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>火球弹反 · 迷雾盲吹</span>
            </div>
            <span
              className="rounded-full px-4 py-1.5 text-xs font-extrabold text-white shadow"
              style={{ background: 'linear-gradient(135deg, #f59e0b, #ef4444)' }}
            >
              进入爬塔 →
            </span>
          </div>
        </button>
      </div>
    </div>
  );
};

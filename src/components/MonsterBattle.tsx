import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BreathDirection, MiddleCMode } from '../types';
import {
  midiToJianpu,
  midiToNoteName,
  selectBestHoleAction,
} from '../engine/harmonica';
import { audioEngine } from '../engine/audio';
import { MicrophonePitchListener, PitchDetectionResult } from '../engine/pitchDetector';
import { HarmonicaVisual, JianpuPitchGlyph } from './HarmonicaVisual';
import { CustomArtImg } from './CustomArtImg';
import { ArtSlotId, useArtUrl } from '../engine/artAssets';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useViewportSize } from '../hooks/useViewportSize';
import {
  Check,
  ChevronLeft,
  CloudFog,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Hand,
  Heart,
  Infinity as InfinityIcon,
  Mic,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';

export type DungeonId = 'slime-meadow' | 'shield-dungeon' | 'canyon-leap' | 'boss-combo';

type RelicId =
  | 'slide-blade'
  | 'heal-combo'
  | 'bullet-time'
  | 'crit-surge'
  | 'holy-aegis'
  | 'double-charge'
  | 'frost-trill'
  | 'greedy-xp';

interface RelicDef {
  id: RelicId;
  name: string;
  emoji: string;
  desc: string;
  color: string;
}

const RELIC_POOL: RelicDef[] = [
  { id: 'slide-blade', name: '推键狂刃', emoji: '🔥', desc: '按推键命中伤害 +65%', color: '#f59e0b' },
  { id: 'heal-combo', name: '共鸣治愈', emoji: '💚', desc: '每达 3 连击回复 +12 HP', color: '#10b981' },
  { id: 'bullet-time', name: '子弹时间', emoji: '⏳', desc: '怪兽蓄力速度减慢 25%', color: '#38bdf8' },
  { id: 'crit-surge', name: '音浪暴击', emoji: '⚡', desc: '暴击更频繁且伤害 +50%', color: '#ec4899' },
  { id: 'holy-aegis', name: '圣音护盾', emoji: '🛡️', desc: '每层自带 1 次免伤护盾', color: '#60a5fa' },
  { id: 'double-charge', name: '双倍蓄能', emoji: '💥', desc: '必杀技大招充能翻倍', color: '#a855f7' },
  { id: 'frost-trill', name: '冰霜颤音', emoji: '❄️', desc: '命中冻结怪兽蓄力 0.8s', color: '#22d3ee' },
  { id: 'greedy-xp', name: '贪婪节拍', emoji: '👑', desc: '通关 XP 奖励提升 +50%', color: '#eab308' },
];

type WaveMechanic = 'normal' | 'fireball-parry' | 'mist-blind';

interface TargetNote {
  midi: number;
  jianpu: string;
  noteName: string;
  hole: number;
  breath: BreathDirection;
  slide: boolean;
  hit?: boolean;
}

interface DungeonDef {
  id: DungeonId;
  name: string;
  badge: string;
  subtitle: string;
  monsterName: string;
  monsterMaxHp: number;
  attackIntervalMs: number;
  xpReward: number;
  accentColor: string;
  stageBg: string;
  comboLength: number;
  towerStartFloor?: number;
}

export interface DungeonRecord {
  clears: number;
  bestAccuracy: number;
  bestCombo: number;
  bestAvgMs: number;
  bestFloor?: number;
}

const DUNGEONS: DungeonDef[] = [
  {
    id: 'slime-meadow',
    name: '史莱姆草原',
    badge: '1层 · 零基础',
    subtitle: '5–8 孔自然音起步，爬塔过关抽遗物强化！',
    monsterName: '果冻史莱姆王',
    monsterMaxHp: 170,
    attackIntervalMs: 7500,
    xpReward: 65,
    accentColor: '#10b981',
    stageBg: 'linear-gradient(135deg, #0d261e 0%, #163b2d 55%, #1d2d3b 100%)',
    comboLength: 1,
    towerStartFloor: 1,
  },
  {
    id: 'shield-dungeon',
    name: '护盾地牢',
    badge: '2层 · 推键破盾',
    subtitle: '橙色半音护盾 + 火球弹幕格挡，按推键破甲弹反！',
    monsterName: '半音黑铁傀儡',
    monsterMaxHp: 230,
    attackIntervalMs: 7000,
    xpReward: 100,
    accentColor: '#f59e0b',
    stageBg: 'linear-gradient(135deg, #271a0e 0%, #3d2410 55%, #1f1926 100%)',
    comboLength: 1,
    towerStartFloor: 2,
  },
  {
    id: 'canyon-leap',
    name: '跨区峡谷',
    badge: '3层 · 全音域迷雾',
    subtitle: '1–12 孔大跨度移琴 + 迷雾遮孔盲吹加伤！',
    monsterName: '疾风音翼飞龙',
    monsterMaxHp: 270,
    attackIntervalMs: 6600,
    xpReward: 135,
    accentColor: '#8b5cf6',
    stageBg: 'linear-gradient(135deg, #1b1331 0%, #2e1d52 55%, #192438 100%)',
    comboLength: 1,
    towerStartFloor: 3,
  },
  {
    id: 'boss-combo',
    name: '魔王塔 · 旋律连招',
    badge: 'Boss · 4音连击',
    subtitle: '4 音经典乐句连招 + 火球格挡 + 终极音浪斩！',
    monsterName: '节拍暗金魔王',
    monsterMaxHp: 420,
    attackIntervalMs: 12000,
    xpReward: 220,
    accentColor: '#ef4444',
    stageBg: 'linear-gradient(135deg, #2b0f17 0%, #451520 52%, #1d152b 100%)',
    comboLength: 4,
    towerStartFloor: 4,
  },
];

const MEADOW_MIDIS = [72, 74, 76, 77, 79, 81, 83, 84];
const SHIELD_MIDIS = [73, 75, 78, 80, 82, 72, 74, 76, 78, 80, 82];
const CANYON_MIDIS = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 79, 81, 83, 84, 86, 88, 91, 96];
const BOSS_PHRASES: number[][] = [
  [72, 74, 76, 79],
  [79, 77, 76, 74],
  [72, 76, 79, 84],
  [79, 81, 83, 84],
  [76, 78, 79, 81],
  [84, 83, 81, 79],
  [72, 73, 74, 76],
  [67, 72, 76, 79],
];

function makeTarget(midi: number, middleCMode: MiddleCMode): TargetNote {
  const { action } = selectBestHoleAction(midi, null, null, '12-hole-c');
  return {
    midi,
    jianpu: midiToJianpu(midi, middleCMode),
    noteName: midiToNoteName(midi),
    hole: action?.hole ?? 5,
    breath: action?.breath ?? 'blow',
    slide: action?.slide ?? false,
    hit: false,
  };
}

function pickRandomRelics(owned: RelicId[], count = 3): RelicDef[] {
  const candidates = RELIC_POOL.filter((r) => !owned.includes(r.id));
  const src = candidates.length >= count ? candidates : RELIC_POOL;
  const shuffled = [...src].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

function generateWave(
  dungeon: DungeonDef,
  middleCMode: MiddleCMode,
  lastMidi: number | null,
  turnCount: number
): { notes: TargetNote[]; mechanic: WaveMechanic } {
  // Special dynamic monster mechanics!
  let mechanic: WaveMechanic = 'normal';
  if (turnCount >= 2 && dungeon.id !== 'slime-meadow') {
    const roll = Math.random();
    if (roll < 0.28) {
      mechanic = 'fireball-parry';
    } else if (roll < 0.48 && (dungeon.id === 'canyon-leap' || dungeon.id === 'boss-combo')) {
      mechanic = 'mist-blind';
    }
  }

  if (dungeon.id === 'boss-combo' && mechanic !== 'fireball-parry') {
    const phrase = BOSS_PHRASES[Math.floor(Math.random() * BOSS_PHRASES.length)];
    return { notes: phrase.map((m) => makeTarget(m, middleCMode)), mechanic };
  }

  const pool =
    dungeon.id === 'slime-meadow'
      ? MEADOW_MIDIS
      : dungeon.id === 'shield-dungeon'
        ? SHIELD_MIDIS
        : CANYON_MIDIS;
  let picked = pool[Math.floor(Math.random() * pool.length)];
  if (pool.length > 1 && picked === lastMidi) {
    picked = pool[(pool.indexOf(picked) + 1) % pool.length];
  }
  return { notes: [makeTarget(picked, middleCMode)], mechanic };
}

/** Cute Pixel-Art Cat Harmonica Hero SVG */
const HeroCatSprite: React.FC<{ className?: string; aegis?: boolean }> = ({
  className = 'h-16 w-16',
  aegis = false,
}) => (
  <div className="relative inline-flex items-center justify-center">
    {aegis && (
      <div
        className="pointer-events-none absolute -inset-1 rounded-full"
        style={{
          border: '2px solid rgba(96,165,250,0.85)',
          boxShadow: '0 0 14px rgba(96,165,250,0.55)',
          background: 'radial-gradient(circle, rgba(96,165,250,0.08) 45%, rgba(96,165,250,0.28) 100%)',
        }}
      />
    )}
    <CustomArtImg
      slot="heroCat"
      alt="口琴勇者"
      className={`${className} object-contain`}
      fallback={
        <svg viewBox="0 0 32 32" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="4" y="18" width="6" height="3" fill="#f59e0b" />
          <rect x="2" y="20" width="4" height="3" fill="#d97706" />
          <rect x="9" y="5" width="3" height="4" fill="#334155" />
          <rect x="19" y="5" width="3" height="4" fill="#334155" />
          <rect x="10" y="6" width="1" height="2" fill="#fb7185" />
          <rect x="20" y="6" width="1" height="2" fill="#fb7185" />
          <rect x="9" y="8" width="13" height="10" fill="#1e293b" />
          <rect x="10" y="9" width="11" height="8" fill="#334155" />
          <rect x="13" y="11" width="2" height="2" fill="#fde047" />
          <rect x="18" y="11" width="2" height="2" fill="#fde047" />
          <rect x="16" y="14" width="2" height="1" fill="#fb7185" />
          <rect x="9" y="18" width="12" height="9" fill="#0f172a" />
          <rect x="10" y="18" width="10" height="2" fill="#f59e0b" />
          <rect x="11" y="20" width="8" height="6" fill="#475569" />
          <rect x="10" y="27" width="3" height="2" fill="#1e293b" />
          <rect x="17" y="27" width="3" height="2" fill="#1e293b" />
          <rect x="19" y="15" width="9" height="4" fill="#e2e8f0" />
          <rect x="20" y="16" width="7" height="2" fill="#0f172a" />
          <rect x="21" y="16" width="2" height="2" fill="#38bdf8" />
          <rect x="28" y="16" width="2" height="2" fill="#f59e0b" />
        </svg>
      }
    />
  </div>
);

const MONSTER_ART_SLOT: Record<DungeonId, ArtSlotId> = {
  'slime-meadow': 'bossSlime',
  'shield-dungeon': 'bossGolem',
  'canyon-leap': 'bossDragon',
  'boss-combo': 'bossLord',
};

/** 4 Handcrafted Pixel-Art Monster SVG Sprites (auto-replaced when custom art is uploaded!) */
const MonsterSprite: React.FC<{ id: DungeonId; shielded?: boolean; className?: string }> = ({
  id,
  shielded = false,
  className = 'h-16 w-16',
}) => (
  <div className="relative inline-flex items-center justify-center">
    {shielded && (
      <div
        className="pointer-events-none absolute -inset-1.5 rounded-full animate-pulse"
        style={{
          background: 'radial-gradient(circle, rgba(245,158,11,0.12) 40%, rgba(245,158,11,0.45) 100%)',
          border: '2px solid rgba(245,158,11,0.85)',
          boxShadow: '0 0 18px rgba(245,158,11,0.55)',
        }}
      />
    )}
    <CustomArtImg
      slot={MONSTER_ART_SLOT[id]}
      alt={id}
      className={`${className} object-contain`}
      fallback={
        <>
          {id === 'slime-meadow' && (
      <svg viewBox="0 0 32 32" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="11" y="5" width="2" height="3" fill="#facc15" />
        <rect x="15" y="4" width="2" height="4" fill="#facc15" />
        <rect x="19" y="5" width="2" height="3" fill="#facc15" />
        <rect x="11" y="8" width="10" height="2" fill="#eab308" />
        <rect x="7" y="12" width="18" height="14" fill="#10b981" />
        <rect x="5" y="15" width="22" height="11" fill="#10b981" />
        <rect x="9" y="10" width="14" height="3" fill="#34d399" />
        <rect x="7" y="24" width="18" height="3" fill="#059669" />
        <rect x="8" y="13" width="3" height="2" fill="#a7f3d0" />
        <rect x="10" y="17" width="3" height="3" fill="#064e3b" />
        <rect x="19" y="17" width="3" height="3" fill="#064e3b" />
        <rect x="11" y="17" width="1" height="1" fill="#ffffff" />
        <rect x="20" y="17" width="1" height="1" fill="#ffffff" />
        <rect x="14" y="21" width="4" height="1" fill="#064e3b" />
      </svg>
    )}
    {id === 'shield-dungeon' && (
      <svg viewBox="0 0 32 32" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="8" y="6" width="16" height="10" fill="#475569" />
        <rect x="10" y="8" width="12" height="6" fill="#334155" />
        <rect x="11" y="10" width="10" height="2" fill="#f59e0b" />
        <rect x="13" y="10" width="6" height="1" fill="#fef08a" />
        <rect x="6" y="16" width="20" height="10" fill="#64748b" />
        <rect x="12" y="18" width="8" height="6" fill="#f59e0b" />
        <rect x="14" y="20" width="4" height="2" fill="#fffbeb" />
        <rect x="3" y="15" width="5" height="11" fill="#d97706" />
        <rect x="4" y="17" width="3" height="7" fill="#fef3c7" />
        <rect x="9" y="26" width="5" height="3" fill="#334155" />
        <rect x="18" y="26" width="5" height="3" fill="#334155" />
      </svg>
    )}
    {id === 'canyon-leap' && (
      <svg viewBox="0 0 32 32" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="2" y="9" width="7" height="8" fill="#7c3aed" />
        <rect x="23" y="9" width="7" height="8" fill="#7c3aed" />
        <rect x="4" y="11" width="4" height="5" fill="#a78bfa" />
        <rect x="24" y="11" width="4" height="5" fill="#a78bfa" />
        <rect x="9" y="8" width="14" height="16" fill="#5b21b6" />
        <rect x="11" y="6" width="2" height="3" fill="#c4b5fd" />
        <rect x="19" y="6" width="2" height="3" fill="#c4b5fd" />
        <rect x="12" y="17" width="8" height="6" fill="#c4b5fd" />
        <rect x="11" y="12" width="3" height="2" fill="#38bdf8" />
        <rect x="18" y="12" width="3" height="2" fill="#38bdf8" />
        <rect x="14" y="24" width="4" height="4" fill="#6d28d9" />
      </svg>
    )}
    {id === 'boss-combo' && (
      <svg viewBox="0 0 32 32" shapeRendering="crispEdges" className={className} aria-hidden="true">
        <rect x="5" y="4" width="3" height="6" fill="#f59e0b" />
        <rect x="24" y="4" width="3" height="6" fill="#f59e0b" />
        <rect x="11" y="4" width="10" height="4" fill="#dc2626" />
        <rect x="15" y="2" width="2" height="4" fill="#fde047" />
        <rect x="8" y="8" width="16" height="11" fill="#18181b" />
        <rect x="10" y="12" width="4" height="2" fill="#ef4444" />
        <rect x="18" y="12" width="4" height="2" fill="#ef4444" />
        <rect x="11" y="12" width="1" height="1" fill="#fef08a" />
        <rect x="19" y="12" width="1" height="1" fill="#fef08a" />
        <rect x="5" y="19" width="22" height="10" fill="#7f1d1d" />
        <rect x="9" y="19" width="14" height="9" fill="#27272a" />
        <rect x="13" y="21" width="6" height="4" fill="#f59e0b" />
      </svg>
    )}
        </>
      }
    />
  </div>
);

interface MonsterBattleProps {
  middleCMode: MiddleCMode;
  onBack?: () => void;
  onEarnXp: (xp: number, triggerConfetti?: boolean) => void;
}

const HERO_MAX_HP = 100;
const MIC_HOLD_MS = 120;

export const MonsterBattle: React.FC<MonsterBattleProps> = ({
  middleCMode,
  onBack,
  onEarnXp,
}) => {
  const vp = useViewportSize();
  const isPhoneLand = vp.tier === 'phone-landscape';
  const bgBattleUrl = useArtUrl('bgBattle');

  const [records, setRecords] = useLocalStorage<Partial<Record<DungeonId, DungeonRecord>>>(
    'harmonica_battle_records_v1',
    {}
  );
  const [endlessBest, setEndlessBest] = useLocalStorage<{
    bestFloor: number;
    bestHits: number;
    bestSpeed: number;
  }>('harmonica_endless_best_v1', { bestFloor: 0, bestHits: 0, bestSpeed: 1 });

  const [activeDungeon, setActiveDungeon] = useState<DungeonDef | null>(null);
  const [endlessMode, setEndlessMode] = useState(false);
  const [endlessBonusStacks, setEndlessBonusStacks] = useState(0);
  const [towerFloor, setTowerFloor] = useState(1);
  const [ownedRelics, setOwnedRelics] = useState<RelicId[]>([]);
  const [relicChoices, setRelicChoices] = useState<RelicDef[]>([]);
  const [aegisCharges, setAegisCharges] = useState(0);

  const [inputMode, setInputMode] = useState<'touch' | 'mic'>('touch');
  const [micSensitivity, setMicSensitivity] = useState(0.014);
  const [showHoleHint, setShowHoleHint] = useState(true);
  const [manualSlide, setManualSlide] = useState(false);

  // Live Battle State
  const [heroHp, setHeroHp] = useState(HERO_MAX_HP);
  const [monsterHp, setMonsterHp] = useState(180);
  const [currentMonsterMaxHp, setCurrentMonsterMaxHp] = useState(180);
  const [ultCharge, setUltCharge] = useState(0); // 0..100%
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [reactionSamples, setReactionSamples] = useState<number[]>([]);
  const [wave, setWave] = useState<TargetNote[]>([]);
  const [waveMechanic, setWaveMechanic] = useState<WaveMechanic>('normal');
  const [waveCursor, setWaveCursor] = useState(0);
  const [countdownPct, setCountdownPct] = useState(100);
  const [battleStatus, setBattleStatus] = useState<'playing' | 'relic-draft' | 'victory' | 'defeat'>('playing');

  // Visual Juice
  const [beamKey, setBeamKey] = useState(0);
  const [beamColor, setBeamColor] = useState('#38bdf8');
  const [monsterShakeKey, setMonsterShakeKey] = useState(0);
  const [heroLungeKey, setHeroLungeKey] = useState(0);
  const [heroHurtFlash, setHeroHurtFlash] = useState(false);
  const [damagePopup, setDamagePopup] = useState<{ id: number; text: string; color: string } | null>(null);
  const [statusTip, setStatusTip] = useState<string>('');

  // Mic State
  const [micError, setMicError] = useState<string | null>(null);
  const [micPitch, setMicPitch] = useState<PitchDetectionResult | null>(null);
  const [micHoldPct, setMicHoldPct] = useState(0);
  const micListenerRef = useRef<MicrophonePitchListener | null>(null);
  const micHoldStartRef = useRef<number | null>(null);
  const micFiredWaveKeyRef = useRef<string>('');

  const waveStartTimeRef = useRef<number>(Date.now());
  const turnCountRef = useRef<number>(0);
  const lastMidiRef = useRef<number | null>(null);
  const rewardClaimedRef = useRef(false);

  const hasRelic = useCallback((id: RelicId) => ownedRelics.includes(id), [ownedRelics]);
  const currentTarget = wave[waveCursor] || null;
  const isMonsterShielded = Boolean(
    activeDungeon?.id === 'shield-dungeon' && currentTarget?.slide
  );
  const isMistActive = waveMechanic === 'mist-blind';
  const isParryActive = waveMechanic === 'fireball-parry';

  const stopMic = useCallback(() => {
    micListenerRef.current?.stop();
    micListenerRef.current = null;
    setMicPitch(null);
    setMicHoldPct(0);
    micHoldStartRef.current = null;
  }, []);

  useEffect(() => {
    return () => stopMic();
  }, [stopMic]);

  useEffect(() => {
    micListenerRef.current?.setMinRms(micSensitivity);
  }, [micSensitivity]);

  const launchFloor = useCallback(
    (
      dungeon: DungeonDef,
      floorNum: number,
      relics: RelicId[],
      keepHeroHp?: number,
      isEndless = false
    ) => {
      const scaledMaxHp = isEndless
        ? Math.round(dungeon.monsterMaxHp * (1 + Math.max(0, floorNum - 1) * 0.16))
        : dungeon.monsterMaxHp;
      setActiveDungeon(dungeon);
      setTowerFloor(floorNum);
      setHeroHp(keepHeroHp !== undefined ? Math.min(HERO_MAX_HP, keepHeroHp + 20) : HERO_MAX_HP);
      setMonsterHp(scaledMaxHp);
      setCurrentMonsterMaxHp(scaledMaxHp);
      setAegisCharges(relics.includes('holy-aegis') ? 1 : 0);
      setBattleStatus('playing');
      setManualSlide(false);
      setStatusTip(
        floorNum > 1
          ? isEndless
            ? `♾️ 无限第 ${floorNum} 层！速度再加快，HP 回复 +20`
            : `进入第 ${floorNum} 层！HP 回复 +20`
          : isEndless
            ? '♾️ 无限加速模式：每 3 击 & 每层都会越来越快，冲向极限！'
            : ''
      );
      setDamagePopup(null);
      turnCountRef.current = 0;
      lastMidiRef.current = null;

      const first = generateWave(dungeon, middleCMode, null, 0);
      setWave(first.notes);
      setWaveMechanic(first.mechanic);
      setWaveCursor(0);
      setCountdownPct(100);
      waveStartTimeRef.current = Date.now();
      micFiredWaveKeyRef.current = '';
    },
    [middleCMode]
  );

  const startDungeon = useCallback(
    (dungeon: DungeonDef, asEndless = false) => {
      audioEngine.unlock();
      audioEngine.playSfx('click');
      setEndlessMode(asEndless);
      setEndlessBonusStacks(0);
      setOwnedRelics([]);
      setRelicChoices([]);
      setUltCharge(0);
      setCombo(0);
      setMaxCombo(0);
      setHits(0);
      setMisses(0);
      setReactionSamples([]);
      rewardClaimedRef.current = false;
      launchFloor(dungeon, asEndless ? 1 : dungeon.towerStartFloor || 1, [], undefined, asEndless);
    },
    [launchFloor]
  );

  const endlessSpeedMult = useMemo(() => {
    if (!endlessMode) return 1;
    return Math.min(2.8, Number((1 + (towerFloor - 1) * 0.14 + Math.floor(hits / 3) * 0.04).toFixed(2)));
  }, [endlessMode, towerFloor, hits]);

  const handleSelectInputMode = async (mode: 'touch' | 'mic') => {
    setMicError(null);
    if (mode === 'touch') {
      stopMic();
      setInputMode('touch');
      return;
    }
    try {
      const listener = new MicrophonePitchListener();
      micListenerRef.current = listener;
      await listener.start((res) => setMicPitch(res), { minRms: micSensitivity });
      setInputMode('mic');
    } catch {
      setMicError('未获得麦克风权限，请在系统或浏览器中允许麦克风后重试');
      setInputMode('touch');
    }
  };

  const finalizeRun = useCallback(
    (
      outcome: 'victory' | 'defeat',
      dungeon: DungeonDef,
      finalHits: number,
      finalMisses: number,
      finalMaxCombo: number,
      samples: number[]
    ) => {
      setBattleStatus(outcome);
      if (rewardClaimedRef.current) return;
      rewardClaimedRef.current = true;

      const totalAttempts = Math.max(1, finalHits + finalMisses);
      const accuracy = Math.round((finalHits / totalAttempts) * 100);
      const avgMs =
        samples.length > 0
          ? Math.round(samples.reduce((a, b) => a + b, 0) / samples.length)
          : 0;
      const xpMult = hasRelic('greedy-xp') ? 1.5 : 1;
      const xpGain = Math.round(dungeon.xpReward * xpMult);

      if (outcome === 'victory') {
        audioEngine.playSfx('victory');
        onEarnXp(xpGain, true);
        setRecords((prev) => {
          const old = prev[dungeon.id];
          return {
            ...prev,
            [dungeon.id]: {
              clears: (old?.clears || 0) + 1,
              bestAccuracy: Math.max(old?.bestAccuracy || 0, accuracy),
              bestCombo: Math.max(old?.bestCombo || 0, finalMaxCombo),
              bestAvgMs:
                old?.bestAvgMs && old.bestAvgMs > 0
                  ? Math.min(old.bestAvgMs, avgMs || old.bestAvgMs)
                  : avgMs,
              bestFloor: Math.max(old?.bestFloor || 0, towerFloor),
            },
          };
        });
      } else {
        audioEngine.playCombatSfx('hurt');
        if (endlessMode) {
          const endlessXp = Math.round((towerFloor * 30 + finalHits * 4) * xpMult);
          onEarnXp(endlessXp, towerFloor >= 4);
          setEndlessBest((prev) => ({
            bestFloor: Math.max(prev.bestFloor, towerFloor),
            bestHits: Math.max(prev.bestHits, finalHits),
            bestSpeed: Math.max(prev.bestSpeed, endlessSpeedMult),
          }));
        } else if (finalHits >= 3) {
          onEarnXp(20, false);
        }
      }
    },
    [endlessMode, endlessSpeedMult, hasRelic, onEarnXp, setEndlessBest, setRecords, towerFloor]
  );

  // Advance to Relic Draft (3-choice Roguelike upgrade) OR Final Victory if Boss defeated!
  const handleMonsterDefeated = useCallback(
    (
      dungeon: DungeonDef,
      finalHits: number,
      finalMisses: number,
      finalMaxCombo: number,
      samples: number[]
    ) => {
      const curIdx = DUNGEONS.findIndex((d) => d.id === dungeon.id);
      if (endlessMode || (curIdx >= 0 && curIdx < DUNGEONS.length - 1)) {
        // Award floor clear XP & open 3-choice Roguelike Relic Draft!
        audioEngine.playSfx('victory');
        onEarnXp(Math.round(dungeon.xpReward * (hasRelic('greedy-xp') ? 1.5 : 1)), false);
        if (endlessMode) {
          setEndlessBest((prev) => ({
            bestFloor: Math.max(prev.bestFloor, towerFloor),
            bestHits: Math.max(prev.bestHits, finalHits),
            bestSpeed: Math.max(prev.bestSpeed, endlessSpeedMult),
          }));
        }
        setRelicChoices(pickRandomRelics(ownedRelics, 3));
        setBattleStatus('relic-draft');
      } else {
        finalizeRun('victory', dungeon, finalHits, finalMisses, finalMaxCombo, samples);
      }
    },
    [endlessMode, endlessSpeedMult, finalizeRun, hasRelic, onEarnXp, ownedRelics, setEndlessBest, towerFloor]
  );

  const handlePickRelic = (relic: RelicDef) => {
    if (!activeDungeon) return;
    audioEngine.playSfx('correct');
    const alreadyOwned = ownedRelics.includes(relic.id);
    const nextRelics = alreadyOwned ? ownedRelics : [...ownedRelics, relic.id];
    if (alreadyOwned) {
      setEndlessBonusStacks((s) => s + 1);
    }
    setOwnedRelics(nextRelics);
    const nextFloor = towerFloor + 1;
    const curIdx = DUNGEONS.findIndex((d) => d.id === activeDungeon.id);
    const nextDungeon = endlessMode
      ? DUNGEONS[nextFloor % DUNGEONS.length === 0 ? DUNGEONS.length - 1 : (nextFloor - 1) % DUNGEONS.length]
      : DUNGEONS[Math.min(DUNGEONS.length - 1, curIdx + 1)];
    launchFloor(nextDungeon, nextFloor, nextRelics, heroHp, endlessMode);
  };

  // Trigger Ultimate Skill (100% Charge!)
  const handleCastUltimate = () => {
    if (!activeDungeon || battleStatus !== 'playing' || ultCharge < 100) return;
    const ultDmg = 145 + ownedRelics.length * 15;
    audioEngine.playCombatSfx('ultimate');
    setUltCharge(0);
    setBeamColor('#facc15');
    setBeamKey((k) => k + 1);
    setHeroLungeKey((k) => k + 1);
    setMonsterShakeKey((k) => k + 1);
    setDamagePopup({ id: Date.now(), text: `⚡ 全屏音浪斩 -${ultDmg}!!`, color: '#facc15' });
    setHeroHp((h) => Math.min(HERO_MAX_HP, h + 15));
    setStatusTip('释放必杀技！回复 +15 HP 并震退怪兽蓄力！');
    waveStartTimeRef.current = Date.now();
    setCountdownPct(100);

    const nextMonsterHp = Math.max(0, monsterHp - ultDmg);
    setMonsterHp(nextMonsterHp);
    if (nextMonsterHp <= 0) {
      handleMonsterDefeated(activeDungeon, hits, misses, maxCombo, reactionSamples);
    }
  };

  const registerHit = useCallback(() => {
    if (!activeDungeon || battleStatus !== 'playing' || !currentTarget) return;

    const now = Date.now();
    const reactionMs = Math.max(120, Math.min(9000, now - waveStartTimeRef.current));
    const nextCombo = combo + 1;
    const nextMaxCombo = Math.max(maxCombo, nextCombo);
    const nextHits = hits + 1;
    const nextSamples = [...reactionSamples, reactionMs];

    setCombo(nextCombo);
    setMaxCombo(nextMaxCombo);
    setHits(nextHits);
    setReactionSamples(nextSamples);
    setStatusTip('');

    // Relic: Heal on every 3 combo!
    if (hasRelic('heal-combo') && nextCombo % 3 === 0) {
      setHeroHp((h) => Math.min(HERO_MAX_HP, h + 12));
    }
    // Ultimate charge (+25% or +50% with double-charge relic)
    setUltCharge((u) => Math.min(100, u + (hasRelic('double-charge') ? 50 : 25)));

    const isLastInWave = waveCursor >= wave.length - 1;
    const isBossFinisher = activeDungeon.id === 'boss-combo' && isLastInWave && !isParryActive;
    const isShieldHit = activeDungeon.id === 'shield-dungeon' && currentTarget.slide;
    const critThreshold = hasRelic('crit-surge') ? 2 : 3;
    const isCrit = nextCombo >= 3 && nextCombo % critThreshold === 0;

    let dmg = 34 + Math.min(24, nextCombo * 3) + endlessBonusStacks * 8;
    if (currentTarget.slide && hasRelic('slide-blade')) dmg = Math.round(dmg * 1.65);
    if (isMistActive) dmg = Math.round(dmg * 1.5);

    let label = `-${dmg}`;
    let color = '#38bdf8';

    if (isParryActive) {
      dmg = 115 + Math.min(30, nextCombo * 3);
      label = `🔥 弹反火球 -${dmg}!!`;
      color = '#fb923c';
      audioEngine.playCombatSfx('ultimate');
    } else if (isBossFinisher) {
      dmg = 130 + Math.min(45, nextCombo * 4);
      label = `大招连击 -${dmg}!!`;
      color = '#facc15';
      audioEngine.playCombatSfx('ultimate');
    } else if (isShieldHit) {
      dmg = Math.round((64 + Math.min(20, nextCombo * 2)) * (hasRelic('slide-blade') ? 1.5 : 1));
      label = `破盾 -${dmg}!`;
      color = '#f59e0b';
      audioEngine.playCombatSfx('shieldBreak');
    } else if (isCrit) {
      dmg = Math.round(dmg * (hasRelic('crit-surge') ? 2.1 : 1.6));
      label = `暴击 -${dmg}!`;
      color = '#f472b6';
      audioEngine.playCombatSfx('crit');
    } else if (isMistActive) {
      label = `破雾 -${dmg}!`;
      color = '#c084fc';
      audioEngine.playCombatSfx('crit');
    } else {
      audioEngine.playCombatSfx('hit');
    }

    setBeamColor(color);
    setBeamKey((k) => k + 1);
    setHeroLungeKey((k) => k + 1);
    setMonsterShakeKey((k) => k + 1);
    setDamagePopup({ id: now, text: label, color });

    const nextMonsterHp = Math.max(0, monsterHp - dmg);
    setMonsterHp(nextMonsterHp);

    if (nextMonsterHp <= 0) {
      handleMonsterDefeated(activeDungeon, nextHits, misses, nextMaxCombo, nextSamples);
      return;
    }

    if (!isLastInWave) {
      setWave((prev) => prev.map((n, i) => (i === waveCursor ? { ...n, hit: true } : n)));
      setWaveCursor((c) => c + 1);
      // Frost trill relic gives extra breathing time inside combo!
      waveStartTimeRef.current = now + (hasRelic('frost-trill') ? 800 : 0);
    } else {
      turnCountRef.current += 1;
      lastMidiRef.current = currentTarget.midi;
      const next = generateWave(activeDungeon, middleCMode, currentTarget.midi, turnCountRef.current);
      setWave(next.notes);
      setWaveMechanic(next.mechanic);
      setWaveCursor(0);
      setCountdownPct(100);
      waveStartTimeRef.current = now + (hasRelic('frost-trill') ? 800 : 0);
    }
  }, [
    activeDungeon,
    battleStatus,
    currentTarget,
    combo,
    maxCombo,
    hits,
    misses,
    reactionSamples,
    hasRelic,
    waveCursor,
    wave.length,
    isParryActive,
    isMistActive,
    monsterHp,
    middleCMode,
    handleMonsterDefeated,
  ]);

  // Countdown loop for monster attack timer (accelerates continuously in Endless Turbo Mode!)
  useEffect(() => {
    if (!activeDungeon || battleStatus !== 'playing') return;
    const rawBaseMs = isParryActive ? 4200 : activeDungeon.attackIntervalMs;
    const minSafeMs = activeDungeon.id === 'boss-combo' && !isParryActive ? 3400 : 1750;
    const speedAdjustedMs = endlessMode
      ? Math.max(minSafeMs, Math.round(rawBaseMs / endlessSpeedMult))
      : rawBaseMs;
    const intervalMs = hasRelic('bullet-time') ? Math.round(speedAdjustedMs * 1.3) : speedAdjustedMs;

    const tick = window.setInterval(() => {
      const elapsed = Math.max(0, Date.now() - waveStartTimeRef.current);
      const remainingPct = Math.max(0, 100 - (elapsed / intervalMs) * 100);
      setCountdownPct(remainingPct);

      if (elapsed >= intervalMs) {
        if (aegisCharges > 0) {
          setAegisCharges((c) => c - 1);
          audioEngine.playCombatSfx('shieldBreak');
          setStatusTip('🛡️ 圣音护盾抵挡了怪兽攻击！');
        } else {
          const monsterDmg = isParryActive ? 28 : activeDungeon.id === 'boss-combo' ? 24 : 20;
          audioEngine.playCombatSfx('hurt');
          setHeroHurtFlash(true);
          window.setTimeout(() => setHeroHurtFlash(false), 360);
          setCombo(0);
          setMisses((m) => m + 1);
          setStatusTip(`${activeDungeon.monsterName} 命中勇者 -${monsterDmg} HP！`);

          setHeroHp((cur) => {
            const nextHp = Math.max(0, cur - monsterDmg);
            if (nextHp <= 0) {
              finalizeRun('defeat', activeDungeon, hits, misses + 1, maxCombo, reactionSamples);
            }
            return nextHp;
          });
        }

        turnCountRef.current += 1;
        const next = generateWave(activeDungeon, middleCMode, lastMidiRef.current, turnCountRef.current);
        setWave(next.notes);
        setWaveMechanic(next.mechanic);
        setWaveCursor(0);
        setCountdownPct(100);
        waveStartTimeRef.current = Date.now();
      }
    }, 60);

    return () => window.clearInterval(tick);
  }, [
    activeDungeon,
    battleStatus,
    endlessMode,
    endlessSpeedMult,
    isParryActive,
    hasRelic,
    aegisCharges,
    hits,
    misses,
    maxCombo,
    reactionSamples,
    middleCMode,
    finalizeRun,
  ]);

  // Live Microphone 120ms sustained pitch-match lock-on!
  useEffect(() => {
    if (inputMode !== 'mic' || !activeDungeon || battleStatus !== 'playing' || !currentTarget) {
      micHoldStartRef.current = null;
      setMicHoldPct(0);
      return;
    }

    const waveKey = `${turnCountRef.current}-${waveCursor}-${currentTarget.midi}`;
    const isMatched =
      micPitch?.midi !== null &&
      micPitch?.midi === currentTarget.midi &&
      Math.abs(micPitch.centsOff) <= 35;

    if (!isMatched) {
      micHoldStartRef.current = null;
      setMicHoldPct(0);
      return;
    }

    if (micFiredWaveKeyRef.current === waveKey) return;

    const now = performance.now();
    if (micHoldStartRef.current === null) {
      micHoldStartRef.current = now;
    }
    const heldMs = now - micHoldStartRef.current;
    const pct = Math.min(100, Math.round((heldMs / MIC_HOLD_MS) * 100));
    setMicHoldPct(pct);

    if (heldMs >= MIC_HOLD_MS) {
      micFiredWaveKeyRef.current = waveKey;
      micHoldStartRef.current = null;
      setMicHoldPct(0);
      registerHit();
    }
  }, [inputMode, activeDungeon, battleStatus, currentTarget, waveCursor, micPitch, registerHit]);

  const handleManualHarmonicaTap = (
    hole: number,
    breath: BreathDirection,
    slide: boolean,
    midi: number
  ) => {
    if (!activeDungeon || battleStatus !== 'playing' || !currentTarget) return;

    if (midi === currentTarget.midi) {
      if (activeDungeon.id === 'shield-dungeon' && currentTarget.slide && !slide) {
        audioEngine.playSfx('wrong');
        setMisses((m) => m + 1);
        setStatusTip('护盾挡住了！必须按住右侧「推键」才能破盾！');
        return;
      }
      registerHit();
    } else {
      audioEngine.playSfx('wrong');
      setMisses((m) => m + 1);
      setCombo(0);
      if (currentTarget.slide && !slide) {
        setStatusTip(`差点！目标 ${currentTarget.jianpu} 需要先点亮右侧「推键」`);
      } else if (hole === currentTarget.hole && breath !== currentTarget.breath) {
        setStatusTip(`孔找对了！第 ${hole} 孔要改用「${currentTarget.breath === 'blow' ? '吹气' : '吸气'}」`);
      } else {
        setStatusTip(`点了 ${hole}孔${breath === 'blow' ? '吹' : '吸'}，目标是 ${currentTarget.jianpu}`);
      }
    }
  };

  const summaryStats = useMemo(() => {
    const total = Math.max(1, hits + misses);
    const accuracy = Math.round((hits / total) * 100);
    const avgMs =
      reactionSamples.length > 0
        ? Math.round(reactionSamples.reduce((a, b) => a + b, 0) / reactionSamples.length)
        : 0;
    return { accuracy, avgMs };
  }, [hits, misses, reactionSamples]);

  const micDetectedHole = useMemo(() => {
    if (inputMode !== 'mic' || !micPitch?.midi) return null;
    return selectBestHoleAction(micPitch.midi, null, null, '12-hole-c').action;
  }, [inputMode, micPitch?.midi]);

  // === DUNGEON SELECT LOBBY ===
  if (!activeDungeon) {
    return (
      <div className="viewport-fit-height flex flex-col justify-between gap-2 sm:gap-2.5 animate-pop-in">
        <div
          className="hero-banner staff-bg-pattern rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3 shrink-0 flex items-center justify-between gap-2"
          style={{ background: 'linear-gradient(135deg, #27172b 0%, #3d1c2e 55%, #192638 100%)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={() => {
                  stopMic();
                  onBack();
                }}
                className="inline-flex items-center gap-0.5 rounded-xl bg-white/15 px-2.5 py-1 text-xs font-bold text-white cursor-pointer hover:bg-white/25 shrink-0 whitespace-nowrap"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> 街机厅
              </button>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Swords className="h-4 w-4 text-amber-300 shrink-0" />
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                  音浪打怪 · 肉鸽爬塔 RPG
                </h1>
              </div>
              <p className="mobile-land-hide text-[11px] text-white/80 truncate mt-0.5">
                逐层爬塔三选一遗物卡 + 必杀技大招 + 火球弹幕弹反 + 迷雾盲吹，触屏与真口琴开麦双支持！
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => startDungeon(DUNGEONS[0], true)}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold text-white shadow-lg cursor-pointer transition-transform hover:scale-[1.03] active:scale-95 whitespace-nowrap"
              style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 55%, #a855f7 100%)' }}
              title="速度越来越快、层数无上限，冲向极限层数！"
            >
              <InfinityIcon className="h-3.5 w-3.5 shrink-0" />
              <span>无限加速</span>
              {endlessBest.bestFloor > 0 && (
                <span className="rounded-full bg-black/25 px-1.5 py-0.2 text-[9px] tabular-nums">
                  最高{endlessBest.bestFloor}层
                </span>
              )}
            </button>

            <div className="inline-flex rounded-full bg-black/30 p-0.5 text-[11px] font-bold shrink-0">
              <button
                type="button"
                onClick={() => void handleSelectInputMode('touch')}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: inputMode === 'touch' ? '#ffffff' : 'transparent',
                  color: inputMode === 'touch' ? '#111827' : '#e5e7eb',
                }}
              >
                <Hand className="h-3 w-3" /> 触屏
              </button>
              <button
                type="button"
                onClick={() => void handleSelectInputMode('mic')}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: inputMode === 'mic' ? '#10b981' : 'transparent',
                  color: '#ffffff',
                }}
              >
                <Mic className="h-3 w-3" /> 麦克风真吹
              </button>
            </div>
          </div>
        </div>

        {micError && (
          <div className="rounded-xl px-3 py-1.5 text-xs font-semibold shrink-0" style={{ backgroundColor: 'var(--draw-bg)', color: 'var(--draw-color)' }}>
            {micError}
          </div>
        )}

        <div
          className={`sm:flex-1 lg:flex-none lg:my-auto grid gap-2.5 ${
            vp.tier === 'phone-portrait'
              ? 'grid-cols-1'
              : vp.tier === 'tablet-portrait'
                ? 'grid-cols-2'
                : 'grid-cols-4'
          }`}
        >
          {DUNGEONS.map((d) => {
            const rec = records[d.id];
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => startDungeon(d)}
                className="studio-card group relative overflow-hidden flex flex-col gap-2 rounded-2xl p-3 lg:p-4 lg:min-h-[265px] lg:max-h-[305px] text-left cursor-pointer transition-transform hover:-translate-y-0.5"
                style={{ borderColor: `${d.accentColor}66` }}
              >
                <div className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: d.accentColor }} />
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white whitespace-nowrap"
                    style={{ backgroundColor: d.accentColor }}
                  >
                    {d.badge}
                  </span>
                  <span className="text-[10px] font-bold tabular-nums whitespace-nowrap" style={{ color: 'var(--accent-text)' }}>
                    +{d.xpReward} XP
                  </span>
                </div>

                <div
                  className="rounded-xl py-2 flex items-center justify-center relative overflow-hidden"
                  style={{ background: d.stageBg }}
                >
                  <MonsterSprite
                    id={d.id}
                    shielded={d.id === 'shield-dungeon'}
                    className={isPhoneLand ? 'h-12 w-12 animate-monster-bob' : 'h-16 w-16 animate-monster-bob'}
                  />
                </div>

                <div className="space-y-0.5">
                  <h2 className="text-xs sm:text-sm font-extrabold tracking-tight truncate">{d.name}</h2>
                  <p className="text-[10px] sm:text-[11px] leading-snug line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                    {d.subtitle}
                  </p>
                </div>

                <div
                  className="mt-auto pt-2 border-t flex items-center justify-between text-[10px] font-semibold"
                  style={{ borderColor: 'var(--border-color)' }}
                >
                  <span style={{ color: 'var(--text-muted)' }}>
                    {rec ? `通关 ${rec.clears} 次 · ${rec.bestCombo}连` : `HP ${d.monsterMaxHp}`}
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-bold" style={{ color: d.accentColor }}>
                    挑战 <Swords className="h-3 w-3" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // === ACTIVE COMBAT ARENA (1-Screen Fit!) ===
  const monsterHpPct = Math.max(0, Math.round((monsterHp / Math.max(1, currentMonsterMaxHp)) * 100));
  const heroHpPct = Math.max(0, Math.round((heroHp / HERO_MAX_HP) * 100));
  const clampedCents = micPitch ? Math.max(-50, Math.min(50, micPitch.centsOff)) : 0;

  return (
    <div className="relative viewport-fit-height flex flex-col justify-between gap-1.5 sm:gap-2 animate-pop-in">
      {/* Compact Top Combat HUD */}
      <div className="studio-card mobile-land-card-pad shrink-0 rounded-2xl px-3 py-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              stopMic();
              setActiveDungeon(null);
            }}
            className="studio-inset inline-flex items-center gap-0.5 rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> 副本
          </button>
          <span className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold whitespace-nowrap shrink-0" style={{ backgroundColor: endlessMode ? 'rgba(168,85,247,0.22)' : 'var(--accent-soft)', color: endlessMode ? '#d8b4fe' : 'var(--accent-text)' }}>
            {endlessMode && <InfinityIcon className="h-3 w-3" />}
            第 {towerFloor} 层
          </span>
          {endlessMode && (
            <span
              className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums whitespace-nowrap shrink-0 text-white"
              style={{ background: 'linear-gradient(135deg, #f59e0b, #ef4444)' }}
            >
              ⚡ {endlessSpeedMult.toFixed(2)}x
            </span>
          )}
          <span className="font-music-serif text-xs sm:text-sm font-bold truncate">
            {activeDungeon.name}
          </span>
          {/* Owned Relics Strip */}
          {ownedRelics.length > 0 && (
            <div className="hidden md:flex items-center gap-1 shrink-0">
              {ownedRelics.map((rid) => {
                const r = RELIC_POOL.find((x) => x.id === rid);
                if (!r) return null;
                return (
                  <span
                    key={rid}
                    title={`${r.name}：${r.desc}`}
                    className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                    style={{ backgroundColor: 'var(--bg-elevated)', border: `1px solid ${r.color}66` }}
                  >
                    {r.emoji}
                  </span>
                );
              })}
            </div>
          )}
          {combo >= 2 && (
            <span
              className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums whitespace-nowrap shrink-0"
              style={{ backgroundColor: 'var(--slide-bg)', color: 'var(--slide-color)' }}
            >
              <Flame className="h-3 w-3" /> {combo} 连击
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {inputMode === 'mic' && (
            <div className="hidden sm:flex items-center gap-1 text-[10px] rounded-full px-2 py-0.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              <span style={{ color: 'var(--text-muted)' }}>灵敏度</span>
              <input
                type="range"
                min={0.006}
                max={0.032}
                step={0.002}
                value={0.038 - micSensitivity}
                onChange={(e) => setMicSensitivity(0.038 - Number(e.target.value))}
                className="w-12 accent-emerald-400"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowHoleHint((v) => !v)}
            className="studio-inset inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] sm:text-[11px] font-semibold cursor-pointer whitespace-nowrap"
          >
            {showHoleHint ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            <span className="hidden sm:inline">{showHoleHint ? '孔位开' : '盲吹'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSelectInputMode(inputMode === 'touch' ? 'mic' : 'touch')}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] sm:text-[11px] font-bold cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: inputMode === 'mic' ? 'var(--success-bg)' : 'var(--bg-elevated)',
              color: inputMode === 'mic' ? 'var(--success-color)' : 'var(--text-primary)',
              border: `1px solid ${inputMode === 'mic' ? 'var(--success-color)' : 'var(--border-color)'}`,
            }}
          >
            {inputMode === 'mic' ? <Mic className="h-3 w-3" /> : <Hand className="h-3 w-3" />}
            <span>{inputMode === 'mic' ? '真吹' : '触屏'}</span>
          </button>

          <button
            type="button"
            onClick={() => startDungeon(endlessMode ? DUNGEONS[0] : activeDungeon, endlessMode)}
            title="重新开始"
            className="studio-inset flex h-7 w-7 items-center justify-center rounded-full cursor-pointer shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* UPPER HALF: 2D PIXEL ROGUELIKE BATTLE ARENA */}
      <div
        className={`relative flex-1 min-h-[146px] rounded-2xl sm:rounded-3xl overflow-hidden border p-2.5 sm:p-4 flex flex-col justify-between transition-colors ${
          heroHurtFlash ? 'ring-2 ring-rose-500' : isParryActive ? 'ring-2 ring-orange-400/80' : ''
        }`}
        style={{
          background: activeDungeon.stageBg,
          borderColor: 'var(--border-strong)',
        }}
      >
        {bgBattleUrl && (
          <img
            src={bgBattleUrl}
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
          />
        )}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-10 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
        {heroHurtFlash && <div className="pointer-events-none absolute inset-0 bg-rose-500/25 z-10" />}

        {/* Top HP + Ultimate Gauge Row */}
        <div className="relative z-10 grid grid-cols-2 gap-4 sm:gap-10">
          {/* Hero HP + Ultimate Bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] sm:text-xs font-bold text-white">
              <span className="inline-flex items-center gap-1">
                <Heart className="h-3 w-3 text-rose-400 fill-rose-400" /> 口琴勇者
                {aegisCharges > 0 && <Shield className="h-3 w-3 text-sky-400" />}
              </span>
              <span className="tabular-nums opacity-85">
                {heroHp}/{HERO_MAX_HP}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-black/45 overflow-hidden border border-white/15">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${heroHpPct}%`,
                  background: heroHpPct > 35 ? 'linear-gradient(90deg,#10b981,#34d399)' : 'linear-gradient(90deg,#ef4444,#f97316)',
                }}
              />
            </div>
            {/* Ultimate Charge Bar + Instant Cast Button when 100%! */}
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-bold text-amber-300 whitespace-nowrap">必杀技</span>
              <div className="h-1.5 flex-1 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full transition-all duration-200"
                  style={{
                    width: `${ultCharge}%`,
                    background: ultCharge >= 100 ? 'linear-gradient(90deg,#facc15,#f97316)' : '#fbbf24',
                  }}
                />
              </div>
              {ultCharge >= 100 && (
                <button
                  type="button"
                  onClick={handleCastUltimate}
                  className="rounded-full px-2 py-0.5 text-[9px] font-black text-slate-900 bg-amber-300 animate-pulse cursor-pointer whitespace-nowrap shadow"
                >
                  ⚡ 放大招!
                </button>
              )}
            </div>
          </div>

          {/* Monster HP + Countdown */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] sm:text-xs font-bold text-white">
              <span className="inline-flex items-center gap-1 truncate">
                {isMonsterShielded && <Shield className="h-3 w-3 text-amber-400 shrink-0" />}
                {isMistActive && <CloudFog className="h-3 w-3 text-purple-300 shrink-0" />}
                {activeDungeon.monsterName}
              </span>
              <span className="tabular-nums opacity-85 shrink-0">
                {monsterHp}/{currentMonsterMaxHp}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-black/45 overflow-hidden border border-white/15">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${monsterHpPct}%`,
                  background: 'linear-gradient(90deg,#f59e0b,#ef4444)',
                }}
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-bold text-white/70 whitespace-nowrap">
                {isParryActive ? '🔥 火球袭来!' : '反击蓄力'}
              </span>
              <div className="h-1 flex-1 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${countdownPct}%`,
                    backgroundColor: isParryActive || countdownPct < 28 ? '#ef4444' : '#38bdf8',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Center Stage */}
        <div className="relative z-10 flex items-center justify-between gap-2 my-auto px-2 sm:px-6">
          <div key={`hero-${heroLungeKey}`} className={heroLungeKey > 0 ? 'animate-hero-lunge shrink-0' : 'shrink-0'}>
            <HeroCatSprite aegis={aegisCharges > 0} className={isPhoneLand ? 'h-13 w-13' : 'h-20 w-20 lg:h-24 lg:w-24'} />
          </div>

          <div className="relative flex-1 flex flex-col items-center justify-center gap-1 min-w-0">
            {beamKey > 0 && (
              <div
                key={`beam-${beamKey}`}
                className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-3 rounded-full animate-beam-shoot"
                style={{
                  background: `linear-gradient(90deg, transparent 0%, ${beamColor} 35%, #ffffff 80%, ${beamColor} 100%)`,
                  boxShadow: `0 0 18px ${beamColor}`,
                }}
              />
            )}

            {/* Special Mechanic Banner */}
            {isParryActive && (
              <span className="rounded-full bg-orange-500/90 px-2.5 py-0.5 text-[10px] font-black text-white animate-pulse">
                🔥 火球弹幕！快吹目标音弹反！
              </span>
            )}
            {isMistActive && (
              <span className="rounded-full bg-purple-600/85 px-2.5 py-0.5 text-[10px] font-bold text-white">
                🌫️ 迷雾遮孔！盲吹命中伤害 +50%
              </span>
            )}

            {/* Weakness Target Note Bubbles */}
            <div className="relative z-10 flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap">
              {wave.map((t, idx) => {
                const isCur = idx === waveCursor;
                const isDone = Boolean(t.hit);
                const revealHint = showHoleHint && !isMistActive;
                return (
                  <div
                    key={`${idx}-${t.midi}`}
                    className={`rounded-2xl px-2.5 py-1 sm:px-3.5 sm:py-1.5 flex items-center gap-1.5 transition-all ${
                      isCur ? 'scale-105 shadow-lg' : 'opacity-65 scale-95'
                    }`}
                    style={{
                      backgroundColor: isDone
                        ? 'rgba(16,185,129,0.28)'
                        : isParryActive
                          ? 'rgba(124,45,18,0.92)'
                          : isCur
                            ? 'rgba(15,23,42,0.88)'
                            : 'rgba(15,23,42,0.55)',
                      border: `2px solid ${
                        isDone
                          ? '#34d399'
                          : isParryActive
                            ? '#fb923c'
                            : isCur
                              ? t.slide
                                ? '#f59e0b'
                                : t.breath === 'blow'
                                  ? '#38bdf8'
                                  : '#fb7185'
                              : 'rgba(255,255,255,0.2)'
                      }`,
                      color: '#ffffff',
                    }}
                  >
                    {isDone ? (
                      <Check className="h-4 w-4 text-emerald-300" />
                    ) : (
                      <>
                        <JianpuPitchGlyph label={t.jianpu} size={isPhoneLand ? 'sm' : 'md'} />
                        <div className="flex flex-col leading-tight text-left">
                          <span className="text-[9px] sm:text-[10px] font-mono opacity-80">{t.noteName}</span>
                          {revealHint && (
                            <span
                              className="text-[9px] sm:text-[10px] font-extrabold whitespace-nowrap"
                              style={{
                                color: t.slide ? '#fbbf24' : t.breath === 'blow' ? '#7dd3fc' : '#fda4af',
                              }}
                            >
                              {t.hole}孔{t.breath === 'blow' ? '吹' : '吸'}
                              {t.slide ? '+按键' : ''}
                            </span>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {inputMode === 'mic' ? (
              <div className="relative z-10 w-full max-w-xs bg-black/45 backdrop-blur-md rounded-xl px-2.5 py-1 border border-white/15 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold text-white">
                  <span className="inline-flex items-center gap-1">
                    <Mic className="h-3 w-3 text-emerald-400" />
                    {micPitch?.midi
                      ? `听到 ${midiToNoteName(micPitch.midi)}${
                          micDetectedHole
                            ? ` (${micDetectedHole.hole}${micDetectedHole.breath === 'blow' ? '吹' : '吸'})`
                            : ''
                        }`
                      : '请吹响目标音...'}
                  </span>
                  <span className="tabular-nums text-emerald-300">
                    {micHoldPct > 0 ? `蓄力 ${micHoldPct}%` : micPitch?.midi ? `${clampedCents > 0 ? '+' : ''}${Math.round(clampedCents)}分` : ''}
                  </span>
                </div>
                <div className="relative h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-emerald-400/80" />
                  {micHoldPct > 0 ? (
                    <div className="h-full bg-emerald-400 transition-all duration-75" style={{ width: `${micHoldPct}%` }} />
                  ) : micPitch?.midi ? (
                    <div
                      className="absolute top-0 bottom-0 w-2.5 -ml-1.25 rounded-full bg-amber-300 transition-all duration-75"
                      style={{ left: `${50 + (clampedCents / 50) * 46}%` }}
                    />
                  ) : null}
                </div>
              </div>
            ) : (
              statusTip && (
                <span className="relative z-10 rounded-full bg-black/50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200 truncate max-w-full">
                  {statusTip}
                </span>
              )
            )}
          </div>

          <div className="relative shrink-0">
            {damagePopup && (
              <div
                key={damagePopup.id}
                className="pointer-events-none absolute -top-2 left-1/2 z-20 whitespace-nowrap text-sm sm:text-lg font-extrabold drop-shadow animate-damage-float"
                style={{ color: damagePopup.color }}
              >
                {damagePopup.text}
              </div>
            )}
            <div
              key={`mon-${monsterShakeKey}`}
              className={monsterShakeKey > 0 ? 'animate-battle-shake' : 'animate-monster-bob'}
            >
              <MonsterSprite
                id={activeDungeon.id}
                shielded={isMonsterShielded}
                className={isPhoneLand ? 'h-13 w-13' : 'h-20 w-20 lg:h-24 lg:w-24'}
              />
            </div>
          </div>
        </div>
      </div>

      {/* LOWER HALF: 12-HOLE INTERACTIVE HARMONICA */}
      <div className="studio-card mobile-land-harmonica-pad shrink-0 rounded-2xl p-2 sm:p-2.5">
        <HarmonicaVisual
          activeHole={
            inputMode === 'mic'
              ? micDetectedHole?.hole ?? null
              : showHoleHint && !isMistActive
                ? currentTarget?.hole ?? null
                : null
          }
          activeBreath={
            inputMode === 'mic'
              ? micDetectedHole?.breath ?? null
              : showHoleHint && !isMistActive
                ? currentTarget?.breath ?? null
                : null
          }
          activeSlide={inputMode === 'mic' ? micDetectedHole?.slide ?? false : false}
          manualSlide={manualSlide}
          onManualSlideChange={setManualSlide}
          onManualPlay={handleManualHarmonicaTap}
          middleCMode={middleCMode}
          compact
          interactive
        />
      </div>

      {/* ROGUELIKE 3-CHOICE RELIC DRAFT MODAL */}
      {battleStatus === 'relic-draft' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-3">
          <div
            className="w-full max-w-xl rounded-3xl p-4 sm:p-5 space-y-3 text-center animate-pop-in"
            style={{
              backgroundColor: 'var(--bg-card-solid)',
              border: '1px solid var(--border-strong)',
              boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
            }}
          >
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-bold" style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success-color)' }}>
                <Crown className="h-3.5 w-3.5" /> 第 {towerFloor} 层突破！HP 已回复 +20
              </div>
              <h2 className="font-music-serif text-base sm:text-lg font-extrabold">
                选择 1 张肉鸽遗物卡，继续向下一层进发！
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {relicChoices.map((relic) => (
                <button
                  key={relic.id}
                  type="button"
                  onClick={() => handlePickRelic(relic)}
                  className="studio-inset group rounded-2xl p-3 flex flex-col items-center justify-between gap-2 text-center cursor-pointer transition-transform hover:-translate-y-1"
                  style={{ borderColor: `${relic.color}88` }}
                >
                  <span className="text-2xl sm:text-3xl">{relic.emoji}</span>
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold" style={{ color: relic.color }}>
                      {relic.name}
                    </div>
                    <p className="text-[10px] sm:text-[11px] mt-1 leading-snug" style={{ color: 'var(--text-secondary)' }}>
                      {relic.desc}
                    </p>
                  </div>
                  <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white" style={{ backgroundColor: relic.color }}>
                    装备此卡
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT RESULTS MODAL */}
      {(battleStatus === 'victory' || battleStatus === 'defeat') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div
            className="w-full max-w-md rounded-3xl p-5 space-y-4 text-center animate-pop-in"
            style={{
              backgroundColor: 'var(--bg-card-solid)',
              border: '1px solid var(--border-strong)',
              boxShadow: '0 24px 60px rgba(0,0,0,0.5)',
            }}
          >
            <div className="flex flex-col items-center gap-1.5">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg"
                style={{
                  background:
                    battleStatus === 'victory'
                      ? 'linear-gradient(135deg,#10b981,#f59e0b)'
                      : 'linear-gradient(135deg,#ef4444,#7f1d1d)',
                }}
              >
                {battleStatus === 'victory' ? <Trophy className="h-6 w-6" /> : <Swords className="h-6 w-6" />}
              </div>
              <h2 className="font-music-serif text-xl font-extrabold">
                {battleStatus === 'victory'
                  ? '魔王塔全通关！'
                  : endlessMode
                    ? `♾️ 无限冲层 · 第 ${towerFloor} 层！`
                    : `止步第 ${towerFloor} 层…`}
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {battleStatus === 'victory'
                  ? `击败 ${activeDungeon.monsterName}！收获遗物 ${ownedRelics.length} 件，战绩已同步总等级`
                  : endlessMode
                    ? `最高速度飙升至 ${endlessSpeedMult.toFixed(2)}x · 共命中 ${hits} 次，历史纪录 ${Math.max(endlessBest.bestFloor, towerFloor)} 层！`
                    : hits >= 3
                      ? '虽败犹荣！获得 +20 XP 参与奖励，再试一次就能拿下！'
                      : '调整呼吸与孔位，再来挑战一次吧！'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="studio-inset rounded-2xl p-2.5">
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>准确率</div>
                <div className="text-lg font-extrabold tabular-nums" style={{ color: 'var(--success-color)' }}>
                  {summaryStats.accuracy}%
                </div>
              </div>
              <div className="studio-inset rounded-2xl p-2.5">
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>最高连击</div>
                <div className="text-lg font-extrabold tabular-nums" style={{ color: 'var(--slide-color)' }}>
                  {maxCombo} 连
                </div>
              </div>
              <div className="studio-inset rounded-2xl p-2.5">
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>平均反应</div>
                <div className="text-lg font-extrabold tabular-nums" style={{ color: 'var(--accent-text)' }}>
                  {summaryStats.avgMs > 0 ? `${(summaryStats.avgMs / 1000).toFixed(2)}s` : '--'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => startDungeon(DUNGEONS[0], endlessMode)}
                className="btn-primary flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-bold cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5" /> {endlessMode ? '再冲无限加速' : '从1层再爬塔'}
              </button>
              <button
                type="button"
                onClick={() => setActiveDungeon(null)}
                className="studio-inset flex-1 inline-flex items-center justify-center gap-1 rounded-2xl py-2.5 text-xs font-bold cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" /> 切换副本
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

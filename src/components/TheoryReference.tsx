import React, { useEffect, useRef, useState } from 'react';
import { NOTATION_DICT } from '../data/notationDict';
import { audioEngine } from '../engine/audio';
import {
  findAllActionsForMidi,
  LAYOUT_12_HOLE,
  midiToJianpu,
  midiToNoteName,
  selectBestHoleAction,
} from '../engine/harmonica';
import { MicrophonePitchListener, PitchDetectionResult } from '../engine/pitchDetector';
import { JianpuPitchGlyph } from './HarmonicaVisual';
import {
  Activity,
  BookOpen,
  Compass,
  Footprints,
  Grid,
  Hand,
  HeartPulse,
  Layers,
  Mic,
  MicOff,
  Music,
  Pause,
  Play,
  Sparkles,
  Timer,
  TrendingUp,
  Volume2,
  Wind,
  Wrench,
} from 'lucide-react';

export type TheorySubTab = 'technique' | 'chart' | 'drills' | 'staff';

type TopicId =
  | 'intro'
  | 'hold'
  | 'breath'
  | 'first3'
  | 'beats'
  | 'staff'
  | 'notesigns'
  | 'symbols'
  | 'chart'
  | 'zones'
  | 'tools'
  | 'skills'
  | 'care';

interface DirectoryChapter {
  id: string;
  title: string;
  topics: {
    id: TopicId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const DIRECTORY: DirectoryChapter[] = [
  {
    id: 'start',
    title: '新手起步',
    topics: [
      { id: 'intro', label: '认识口琴', icon: Compass },
      { id: 'hold', label: '持琴姿势', icon: Hand },
      { id: 'breath', label: '呼吸与口型', icon: Wind },
      { id: 'first3', label: '中音阶 1~1\'', icon: Sparkles },
    ],
  },
  {
    id: 'reading',
    title: '认谱与拍子',
    topics: [
      { id: 'beats', label: '节拍基础', icon: Footprints },
      { id: 'staff', label: '五线谱音高', icon: Music },
      { id: 'notesigns', label: '音符与谱号', icon: Sparkles },
      { id: 'symbols', label: '演奏记号', icon: BookOpen },
    ],
  },
  {
    id: 'layout',
    title: '孔位与音区',
    topics: [
      { id: 'chart', label: '12孔音位表', icon: Grid },
      { id: 'zones', label: '三区与推键', icon: Layers },
    ],
  },
  {
    id: 'practice',
    title: '练琴工具',
    topics: [
      { id: 'tools', label: '节拍与音准', icon: Timer },
      { id: 'skills', label: '进阶技巧', icon: Wrench },
    ],
  },
  {
    id: 'care-group',
    title: '护琴保养',
    topics: [
      { id: 'care', label: '清洁与排障', icon: HeartPulse },
    ],
  },
];

interface StaffPitchItem {
  midi: number;
  noteName: string;
  jianpu: string;
  step: number;
  positionText: string;
  holeText: string;
  breath: 'blow' | 'draw';
}

const INTERACTIVE_STAFF_PITCHES: StaffPitchItem[] = [
  { midi: 60, noteName: 'C4', jianpu: '1.', step: -2, positionText: '下加一线（低音1）', holeText: '1孔 吹', breath: 'blow' },
  { midi: 62, noteName: 'D4', jianpu: '2.', step: -1, positionText: '下加一间', holeText: '1孔 吸', breath: 'draw' },
  { midi: 64, noteName: 'E4', jianpu: '3.', step: 0, positionText: '第一线', holeText: '2孔 吹', breath: 'blow' },
  { midi: 65, noteName: 'F4', jianpu: '4.', step: 1, positionText: '第一间', holeText: '2孔 吸', breath: 'draw' },
  { midi: 67, noteName: 'G4', jianpu: '5.', step: 2, positionText: '第二线', holeText: '3孔 吹', breath: 'blow' },
  { midi: 69, noteName: 'A4', jianpu: '6.', step: 3, positionText: '第二间', holeText: '3孔 吸', breath: 'draw' },
  { midi: 71, noteName: 'B4', jianpu: '7.', step: 4, positionText: '第三线', holeText: '4孔 吸', breath: 'draw' },
  { midi: 72, noteName: 'C5', jianpu: '1', step: 5, positionText: '第三间（中音基准1）', holeText: '5孔 吹', breath: 'blow' },
  { midi: 74, noteName: 'D5', jianpu: '2', step: 6, positionText: '第四线', holeText: '5孔 吸', breath: 'draw' },
  { midi: 76, noteName: 'E5', jianpu: '3', step: 7, positionText: '第四间', holeText: '6孔 吹', breath: 'blow' },
  { midi: 77, noteName: 'F5', jianpu: '4', step: 8, positionText: '第五线', holeText: '6孔 吸', breath: 'draw' },
  { midi: 79, noteName: 'G5', jianpu: '5', step: 9, positionText: '上加一间', holeText: '7孔 吹', breath: 'blow' },
  { midi: 81, noteName: 'A5', jianpu: '6', step: 10, positionText: '上加一线', holeText: '7孔 吸', breath: 'draw' },
  { midi: 83, noteName: 'B5', jianpu: '7', step: 11, positionText: '上加二间', holeText: '8孔 吸', breath: 'draw' },
  { midi: 84, noteName: 'C6', jianpu: "1'", step: 12, positionText: '上加二线（高音1）', holeText: '8/9孔 吹', breath: 'blow' },
];

interface RhythmGlyphDef {
  id: 'whole' | 'half' | 'quarter' | 'eighth' | 'sixteenth' | 'dotted';
  name: string;
  beatsLabel: string;
  jianpuEquiv: string;
  plainDesc: string;
  demoDurationSec: number;
}

const RHYTHM_GLYPHS: RhythmGlyphDef[] = [
  {
    id: 'whole',
    name: '全音符',
    beatsLabel: '数 4 下',
    jianpuEquiv: '1 — — —',
    plainDesc: '空心椭圆没有竖杠。稳稳吹住，心里数完 1-2-3-4。',
    demoDurationSec: 1.6,
  },
  {
    id: 'half',
    name: '二分音符',
    beatsLabel: '数 2 下',
    jianpuEquiv: '1 —',
    plainDesc: '空心圆头配一根竖杠。吹住拉长，心里数完 1-2。',
    demoDurationSec: 0.9,
  },
  {
    id: 'quarter',
    name: '四分音符',
    beatsLabel: '数 1 下',
    jianpuEquiv: '1',
    plainDesc: '实心黑头配竖杠。最常见，像走路迈出 1 步吹 1 下。',
    demoDurationSec: 0.45,
  },
  {
    id: 'eighth',
    name: '八分音符',
    beatsLabel: '半下',
    jianpuEquiv: '数字下加 1 横',
    plainDesc: '实心黑头带 1 条小尾巴。走 1 步的时间里轻快吹 2 个音。',
    demoDurationSec: 0.24,
  },
  {
    id: 'sixteenth',
    name: '十六分音符',
    beatsLabel: '1/4 下',
    jianpuEquiv: '数字下加 2 横',
    plainDesc: '实心黑头带 2 条小尾巴。走 1 步的时间里飞快吹 4 个音。',
    demoDurationSec: 0.14,
  },
  {
    id: 'dotted',
    name: '附点音符',
    beatsLabel: '多拖一半',
    jianpuEquiv: '右边加小圆点',
    plainDesc: '右边只要带小黑点，就把原本时长再拉长一半（如 2 拍变 3 拍）。',
    demoDurationSec: 1.25,
  },
];

const ESSENTIAL_STAFF_SIGNS = [
  { symbol: '𝄞', name: '高音谱号', desc: '定音高的总开关，画圈中心固定代表“第二线 = 低音 5 (G4)”。' },
  { symbol: '♯', name: '升记号', desc: '升高半音。口琴上直接右手食指按住推键吹/吸。' },
  { symbol: '♭', name: '降记号', desc: '降低半音（如 b7 = #6）。找左边相邻音按推键即可。' },
  { symbol: '♮', name: '还原记号', desc: '取消之前的升降号，直接松开推键吹白键本音。' },
  { symbol: '𝄽 / 𝄾', name: '休止符', desc: '闪电是停 1 拍，小 7 是停半拍；正好趁机收气换气。' },
  { symbol: '4/4 · 3/4', name: '拍号', desc: '4/4 每 4 下循环一次（强弱次强弱）；3/4 每 3 下循环（圆舞曲）。' },
];

const MiniRhythmSvg: React.FC<{ kind: RhythmGlyphDef['id'] }> = ({ kind }) => {
  const hollow = kind === 'whole' || kind === 'half' || kind === 'dotted';
  const hasStem = kind !== 'whole';
  const hasOneFlag = kind === 'eighth' || kind === 'sixteenth';
  const hasTwoFlags = kind === 'sixteenth';
  const hasDot = kind === 'dotted';
  const showDualDirection = kind === 'half' || kind === 'quarter' || kind === 'eighth' || kind === 'sixteenth';

  if (showDualDirection) {
    // Show BOTH stem-up (low/mid note) and stem-down (high note) side-by-side so beginners recognize both instantly!
    return (
      <svg width="44" height="32" viewBox="0 0 68 48" className="shrink-0" aria-hidden="true">
        {[16, 24, 32].map((y) => (
          <line key={y} x1="2" y1={y} x2="66" y2={y} stroke="var(--staff-line)" strokeWidth="1" opacity="0.45" />
        ))}
        {/* Left: Stem UP */}
        <ellipse
          cx="16"
          cy="33"
          rx="5.2"
          ry="3.8"
          transform="rotate(-18 16 33)"
          fill={hollow ? 'var(--bg-card-solid)' : 'var(--accent)'}
          stroke="var(--accent)"
          strokeWidth={hollow ? '2.1' : '1'}
        />
        <line x1="20.8" y1="32" x2="20.8" y2="7" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
        {hasOneFlag && (
          <path d="M 20.8 7 C 25 10.5, 29.5 14, 27 18.5" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
        )}
        {hasTwoFlags && (
          <path d="M 20.8 13 C 25 16.5, 29.5 20, 27 24.5" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
        )}

        {/* Right: Stem DOWN (high note) */}
        <ellipse
          cx="49"
          cy="15"
          rx="5.2"
          ry="3.8"
          transform="rotate(-18 49 15)"
          fill={hollow ? 'var(--bg-card-solid)' : 'var(--accent)'}
          stroke="var(--accent)"
          strokeWidth={hollow ? '2.1' : '1'}
        />
        <line x1="44.2" y1="16" x2="44.2" y2="41" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
        {hasOneFlag && (
          <path d="M 44.2 41 C 48.4 37.5, 52.9 34, 50.4 29.5" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
        )}
        {hasTwoFlags && (
          <path d="M 44.2 35 C 48.4 31.5, 52.9 28, 50.4 23.5" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
        )}
      </svg>
    );
  }

  return (
    <svg width="44" height="32" viewBox="0 0 68 48" className="shrink-0" aria-hidden="true">
      {[16, 24, 32].map((y) => (
        <line key={y} x1="2" y1={y} x2="66" y2={y} stroke="var(--staff-line)" strokeWidth="1" opacity="0.45" />
      ))}
      <ellipse
        cx="31"
        cy="31"
        rx="5.8"
        ry="4.1"
        transform="rotate(-18 31 31)"
        fill={hollow ? 'var(--bg-card-solid)' : 'var(--accent)'}
        stroke="var(--accent)"
        strokeWidth={hollow ? '2.2' : '1.2'}
      />
      {hasStem && (
        <line x1="36.2" y1="30" x2="36.2" y2="7" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
      )}
      {hasDot && <circle cx="43" cy="31" r="2.4" fill="var(--accent)" />}
    </svg>
  );
};

const HoldingPostureDiagram: React.FC = () => (
  <div
    className="w-full overflow-x-auto slim-scroll rounded-2xl p-2 sm:p-3"
    style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}
  >
    <svg
      viewBox="0 0 720 206"
      className="w-full max-w-[660px] max-h-[168px] lg:max-w-[780px] lg:max-h-[250px] mx-auto block select-none"
      role="img"
      aria-label="12孔半音阶口琴正确拿琴姿势图解"
    >
      <g>
        <rect x="200" y="6" width="320" height="24" rx="12" fill="var(--accent-soft)" />
        <text x="360" y="22" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--accent-text)">
          ← 头不动，只靠双手左右平移口琴 →
        </text>
      </g>

      <g>
        <path d="M 272 52 Q 288 41 304 52 Q 288 61 272 52 Z" fill="var(--draw-bg)" stroke="var(--draw-color)" strokeWidth="1.6" />
        <line x1="288" y1="60" x2="288" y2="78" stroke="var(--draw-color)" strokeWidth="1.8" strokeDasharray="3 2" />
        <polygon points="284,74 292,74 288,81" fill="var(--draw-color)" />
        <text x="312" y="55" fontSize="11" fontWeight="700" fill="var(--draw-color)">
          嘴唇内侧轻含第 5 孔起步
        </text>
      </g>

      <g>
        <path
          d="M 46 126 C 46 96, 72 86, 118 86 L 160 86 L 160 140 L 100 140 C 66 140, 46 138, 46 126 Z"
          fill="var(--blow-bg)"
          stroke="var(--blow-color)"
          strokeWidth="1.6"
          strokeDasharray="4 2"
        />
        <text x="110" y="178" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--blow-color)">
          ① 左手虎口托住左边
        </text>
        <text x="110" y="194" textAnchor="middle" fontSize="10" fill="var(--text-muted)">
          大拇指在下 · 食指在上 · 1孔在左
        </text>
      </g>

      <g>
        <path
          d="M 526 86 L 566 86 C 606 86, 628 96, 628 126 C 628 138, 608 140, 570 140 L 526 140 Z"
          fill="var(--slide-bg)"
          stroke="var(--slide-color)"
          strokeWidth="1.6"
          strokeDasharray="4 2"
        />
        <rect x="618" y="102" width="54" height="20" rx="10" fill="var(--slide-color)" opacity="0.92" />
        <text x="645" y="116" textAnchor="middle" fontSize="10" fontWeight="800" fill="#ffffff">
          右手食指
        </text>
        <text x="580" y="178" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--slide-color)">
          ② 右手轻包右边 + 食指搭推键
        </text>
        <text x="580" y="194" textAnchor="middle" fontSize="10" fill="var(--text-muted)">
          全琴唯一按键 · 永远在最右侧
        </text>
      </g>

      <g>
        <rect x="120" y="84" width="444" height="56" rx="12" fill="var(--bg-card-solid)" stroke="var(--accent)" strokeWidth="2" />
        <rect x="564" y="106" width="16" height="12" rx="2" fill="var(--text-muted)" />
        <rect x="578" y="96" width="36" height="32" rx="8" fill="var(--slide-color)" stroke="#ffffff" strokeWidth="1.5" />
        <text x="596" y="116" textAnchor="middle" fontSize="11" fontWeight="800" fill="#ffffff">
          推键
        </text>

        {Array.from({ length: 12 }, (_, idx) => {
          const hole = idx + 1;
          const x = 132 + idx * 35;
          const isMid = hole >= 5 && hole <= 8;
          const isHole5 = hole === 5;
          return (
            <g key={hole}>
              <rect
                x={x}
                y="94"
                width="28"
                height="36"
                rx="6"
                fill={isHole5 ? 'var(--blow-color)' : isMid ? 'var(--accent-soft)' : 'var(--bg-elevated)'}
                stroke={isHole5 ? 'var(--blow-color)' : isMid ? 'var(--accent)' : 'var(--border-color)'}
                strokeWidth={isHole5 ? '2' : '1'}
              />
              <text
                x={x + 14}
                y="116"
                textAnchor="middle"
                fontSize="12"
                fontWeight="800"
                fill={isHole5 ? '#ffffff' : isMid ? 'var(--accent-text)' : 'var(--text-secondary)'}
              >
                {hole}
              </text>
            </g>
          );
        })}

        <text x="206" y="156" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text-muted)">
          低音 1–4（在左）
        </text>
        <text x="342" y="156" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="var(--accent-text)">
          中音 5–8（新手主区）
        </text>
        <text x="478" y="156" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text-muted)">
          高音 9–12（在右）
        </text>
      </g>
    </svg>
  </div>
);

interface TheoryReferenceProps {
  initialSubTab?: TheorySubTab;
  onJumpToSong?: (songId: string) => void;
}

function mapLegacySubTab(tab: TheorySubTab): TopicId {
  if (tab === 'chart') return 'chart';
  if (tab === 'drills') return 'tools';
  if (tab === 'staff') return 'staff';
  return 'hold';
}

export const TheoryReference: React.FC<TheoryReferenceProps> = ({
  initialSubTab = 'technique',
}) => {
  const [activeTopic, setActiveTopic] = useState<TopicId>(() => mapLegacySubTab(initialSubTab));

  useEffect(() => {
    setActiveTopic(mapLegacySubTab(initialSubTab));
  }, [initialSubTab]);

  // Complete middle-octave scale (5–8 holes: Do Re Mi Fa Sol La Si High-Do)
  const [scaleActiveMidi, setScaleActiveMidi] = useState<number>(72);
  const [c5AltMode, setC5AltMode] = useState<'5-blow' | '4-blow' | '4-draw-slide'>('5-blow');

  // 12-hole chart states: beginner-friendly 24-note white-key view by default!
  const [chartDisplayMode, setChartDisplayMode] = useState<'jianpu' | 'note'>('jianpu');
  const [showSlideRows, setShowSlideRows] = useState(false);
  const [selectedChartCell, setSelectedChartCell] = useState<{
    hole: number;
    breath: 'blow' | 'draw';
    slide: boolean;
    midi: number;
  }>({ hole: 5, breath: 'blow', slide: false, midi: 72 });

  // Staff & beat demo states
  const [selectedPitch, setSelectedPitch] = useState<StaffPitchItem>(INTERACTIVE_STAFF_PITCHES[7]);
  const [noteSignTab, setNoteSignTab] = useState<'rhythm' | 'signs'>('rhythm');
  const [symbolFilter, setSymbolFilter] = useState<'all' | 'articulation' | 'ornament' | 'dynamics' | 'repeat'>('all');
  const [beatDemoMode, setBeatDemoMode] = useState<'none' | 'one' | 'two' | 'four' | 'half' | 'waltz'>('none');
  const [activeBeatStep, setActiveBeatStep] = useState<number>(0);
  const beatTimersRef = useRef<number[]>([]);

  // Standalone Metronome
  const [metRunning, setMetRunning] = useState(false);
  const [metBpm, setMetBpm] = useState(72);
  const [metBeatsPerBar, setMetBeatsPerBar] = useState<2 | 3 | 4 | 6>(4);
  const [metCurrentBeat, setMetCurrentBeat] = useState(0);
  const [speedLadder, setSpeedLadder] = useState(false);
  const metIntervalRef = useRef<number | null>(null);
  const metStepRef = useRef(0);
  const tapTimesRef = useRef<number[]>([]);

  // Live Cent-Bar Pitch Tuner
  const [tunerActive, setTunerActive] = useState(false);
  const [tunerError, setTunerError] = useState<string | null>(null);
  const [tunerPitch, setTunerPitch] = useState<PitchDetectionResult | null>(null);
  const tunerListenerRef = useRef<MicrophonePitchListener | null>(null);

  const clearBeatTimers = () => {
    beatTimersRef.current.forEach((id) => window.clearTimeout(id));
    beatTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearBeatTimers();
      if (metIntervalRef.current !== null) window.clearInterval(metIntervalRef.current);
      tunerListenerRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (!metRunning) {
      if (metIntervalRef.current !== null) {
        window.clearInterval(metIntervalRef.current);
        metIntervalRef.current = null;
      }
      setMetCurrentBeat(0);
      metStepRef.current = 0;
      return;
    }

    audioEngine.unlock();
    const tick = () => {
      const step = metStepRef.current;
      const beatNum = (step % metBeatsPerBar) + 1;
      setMetCurrentBeat(beatNum);
      audioEngine.playMetronomeTick(beatNum === 1);
      metStepRef.current += 1;
      if (speedLadder && step > 0 && step % (metBeatsPerBar * 4) === 0) {
        setMetBpm((cur) => Math.min(160, cur + 5));
      }
    };

    tick();
    const intervalMs = Math.max(150, Math.round((60 / metBpm) * 1000));
    metIntervalRef.current = window.setInterval(tick, intervalMs);
    return () => {
      if (metIntervalRef.current !== null) {
        window.clearInterval(metIntervalRef.current);
        metIntervalRef.current = null;
      }
    };
  }, [metRunning, metBpm, metBeatsPerBar, speedLadder]);

  const handleTapTempo = () => {
    const now = performance.now();
    const recent = tapTimesRef.current.filter((t) => now - t < 2500);
    recent.push(now);
    tapTimesRef.current = recent.slice(-5);
    if (recent.length >= 2) {
      let sum = 0;
      for (let i = 1; i < recent.length; i++) sum += recent[i] - recent[i - 1];
      const calcBpm = Math.round(60000 / (sum / (recent.length - 1)));
      setMetBpm(Math.max(40, Math.min(200, calcBpm)));
    }
  };

  const toggleTuner = async () => {
    setTunerError(null);
    if (tunerActive) {
      tunerListenerRef.current?.stop();
      setTunerActive(false);
      setTunerPitch(null);
      return;
    }
    try {
      const listener = new MicrophonePitchListener();
      tunerListenerRef.current = listener;
      await listener.start((res) => setTunerPitch(res));
      setTunerActive(true);
    } catch {
      setTunerError('未获得麦克风权限，请在浏览器地址栏允许麦克风后重试');
      setTunerActive(false);
    }
  };

  const startDrillAtBpm = (targetBpm: number, beats: 2 | 3 | 4 = 4) => {
    setMetBpm(targetBpm);
    setMetBeatsPerBar(beats);
    setMetRunning(true);
    setActiveTopic('tools');
  };

  const runBeatDemo = (mode: 'one' | 'two' | 'four' | 'half' | 'waltz') => {
    clearBeatTimers();
    audioEngine.unlock();
    audioEngine.stopAll();
    setBeatDemoMode(mode);
    const stepMs = 520;

    if (mode === 'one') {
      [72, 74, 76, 79].forEach((midi, idx) => {
        beatTimersRef.current.push(
          window.setTimeout(() => {
            setActiveBeatStep(idx + 1);
            audioEngine.playMetronomeTick(idx === 0);
            audioEngine.playNote(midi, 0.42);
          }, idx * stepMs)
        );
      });
    } else if (mode === 'two') {
      [1, 2, 3, 4].forEach((step, idx) => {
        beatTimersRef.current.push(
          window.setTimeout(() => {
            setActiveBeatStep(step);
            audioEngine.playMetronomeTick(step === 1);
            if (step === 1) audioEngine.playNote(72, (stepMs * 1.9) / 1000);
            if (step === 3) audioEngine.playNote(76, (stepMs * 1.9) / 1000);
          }, idx * stepMs)
        );
      });
    } else if (mode === 'four') {
      [1, 2, 3, 4].forEach((step, idx) => {
        beatTimersRef.current.push(
          window.setTimeout(() => {
            setActiveBeatStep(step);
            audioEngine.playMetronomeTick(step === 1);
            if (step === 1) audioEngine.playNote(72, (stepMs * 3.8) / 1000);
          }, idx * stepMs)
        );
      });
    } else if (mode === 'half') {
      [72, 74, 76, 77, 79, 77, 76, 74].forEach((midi, idx) => {
        beatTimersRef.current.push(
          window.setTimeout(() => {
            setActiveBeatStep(Math.floor(idx / 2) + 1);
            if (idx % 2 === 0) audioEngine.playMetronomeTick(idx === 0);
            audioEngine.playNote(midi, 0.21);
          }, idx * (stepMs / 2))
        );
      });
    } else if (mode === 'waltz') {
      [72, 76, 79, 74, 77, 79].forEach((midi, idx) => {
        beatTimersRef.current.push(
          window.setTimeout(() => {
            setActiveBeatStep((idx % 3) + 1);
            audioEngine.playMetronomeTick(idx % 3 === 0);
            audioEngine.playNote(midi, 0.42);
          }, idx * stepMs)
        );
      });
    }

    const endMs = mode === 'waltz' ? 6 * stepMs + 200 : 4 * stepMs + 200;
    beatTimersRef.current.push(
      window.setTimeout(() => {
        setActiveBeatStep(0);
        setBeatDemoMode('none');
      }, endMs)
    );
  };

  const handleSelectStaffPitch = (item: StaffPitchItem) => {
    setSelectedPitch(item);
    audioEngine.unlock();
    audioEngine.playNote(item.midi, 0.7);
  };

  const handlePreviewRhythm = (item: RhythmGlyphDef) => {
    audioEngine.unlock();
    if (item.id === 'sixteenth') {
      [72, 74, 76, 79].forEach((m, i) => window.setTimeout(() => audioEngine.playNote(m, 0.14), i * 135));
    } else if (item.id === 'eighth') {
      [72, 76].forEach((m, i) => window.setTimeout(() => audioEngine.playNote(m, 0.24), i * 250));
    } else {
      audioEngine.playNote(72, item.demoDurationSec);
    }
  };

  const tunerHole = tunerPitch?.midi
    ? selectBestHoleAction(tunerPitch.midi, null, null, '12-hole-c').action
    : null;
  const clampedCents = tunerPitch ? Math.max(-50, Math.min(50, tunerPitch.centsOff)) : 0;
  const isTunerInTune = tunerPitch !== null && tunerPitch.midi !== null && Math.abs(tunerPitch.centsOff) <= 15;

  const filteredSymbols =
    symbolFilter === 'all' ? NOTATION_DICT : NOTATION_DICT.filter((n) => n.category === symbolFilter);

  const activeChapter =
    DIRECTORY.find((c) => c.topics.some((t) => t.id === activeTopic)) || DIRECTORY[0];

  // Interactive staff geometry (shorter & responsive — zero scrollbar on mobile & desktop!)
  const staffHeight = 104;
  const bottomLineY = 74;
  const stepToY = (s: number) => bottomLineY - s * 4.2;

  const isOneScreenTopic = activeTopic !== 'symbols';

  return (
    <div className="viewport-fit-height flex flex-col gap-1.5 sm:gap-2 animate-pop-in">
      {/* Mobile Sleek Single-Row Chapter + Topic Bar (NEVER wraps to 2 rows and steals vertical height!) */}
      <div className="lg:hidden shrink-0 flex flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar snap-x py-0.5">
        {DIRECTORY.map((chap) => {
          const isCur = chap.id === activeChapter.id;
          return (
            <button
              key={chap.id}
              type="button"
              onClick={() => setActiveTopic(chap.topics[0].id)}
              className="shrink-0 snap-start rounded-full px-2 py-0.5 text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap"
              style={{
                background: isCur ? 'var(--accent-grad)' : 'var(--bg-card)',
                color: isCur ? 'var(--accent-fg)' : 'var(--text-secondary)',
                border: isCur ? '1px solid transparent' : '1px solid var(--border-color)',
              }}
            >
              {chap.title}
            </button>
          );
        })}
        {activeChapter.topics.length > 1 && (
          <>
            <span className="shrink-0 text-xs opacity-35 px-0.5">|</span>
            {activeChapter.topics.map((t) => {
              const active = activeTopic === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTopic(t.id)}
                  className="shrink-0 snap-start rounded-full px-2 py-0.5 text-[11px] font-semibold cursor-pointer transition-all whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                    border: `1px solid ${active ? 'var(--accent)' : 'var(--border-color)'}`,
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </>
        )}
      </div>

      {/* Desktop 2-Column Layout: Minimal Clean Left Directory + Focused Topic View */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[204px_minmax(0,1fr)] gap-3 lg:gap-4 items-stretch">
        {/* Left Compact Directory Sidebar (Fits 100% cleanly on 1 screen with ZERO bottom clipping!) */}
        <aside className="hidden lg:block liquid-glass rounded-2xl p-2 space-y-1.5 overflow-y-auto slim-scroll">
          {DIRECTORY.map((chap) => (
            <div key={chap.id} className="space-y-0.5">
              <div className="px-2 pt-1 pb-0.5 text-[10px] font-bold tracking-wider uppercase" style={{ color: 'var(--text-muted)' }}>
                {chap.title}
              </div>
              {chap.topics.map((t) => {
                const Icon = t.icon;
                const active = activeTopic === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTopic(t.id)}
                    className="w-full flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-semibold transition-all cursor-pointer"
                    style={{
                      background: active ? 'var(--accent-grad)' : 'transparent',
                      color: active ? 'var(--accent-fg)' : 'var(--text-primary)',
                    }}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 opacity-85" />
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        {/* Right Focused Topic Content (Zero visible scrollbar on touch; NEVER hard-clips text on enlarged Android fonts!) */}
        <div
          className={`min-w-0 min-h-0 space-y-2 sm:space-y-2.5 overflow-y-auto ${
            isOneScreenTopic ? 'no-scrollbar' : 'slim-scroll pr-0.5'
          }`}
        >
          {/* === TOPIC 1: INTRO === */}
          {activeTopic === 'intro' && (
            <div className="studio-card rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div>
                <h2 className="font-music-serif text-lg font-bold">认识 12 孔半音阶口琴</h2>
                <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--text-secondary)' }}>
                  松开推键吹吸得到自然音阶（白键），按下右侧推键整体升高半音（黑键），任何调式的乐曲都能完整演奏。
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-xl p-3.5 space-y-1" style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
                  <div className="text-xs font-bold" style={{ color: 'var(--accent-text)' }}>三组四孔循环</div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    1–4 孔为低音，<strong>5–8 孔为中音（最常用）</strong>，9–12 孔为高音，每 4 孔音位排列完全相同。
                  </p>
                </div>
                <div className="rounded-xl p-3.5 space-y-1" style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
                  <div className="text-xs font-bold" style={{ color: 'var(--blow-color)' }}>单键变音</div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    全琴只有一个变音推键（右手食指操控），依靠吹吸切换与双手平移完成全部半音。
                  </p>
                </div>
                <div className="rounded-xl p-3.5 space-y-1" style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
                  <div className="text-xs font-bold" style={{ color: 'var(--success-color)' }}>有膜与无膜</div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    有膜气密省气但遇冷易粘膜；无膜不怕粘膜、冷水好冲洗、更耐用，两者音域与吹法完全一致。
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* === TOPIC 2: HOLD === */}
          {activeTopic === 'hold' && (
            <div className="studio-card mobile-land-card-pad rounded-2xl p-3.5 sm:p-4 space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-music-serif text-base sm:text-lg font-bold">持琴姿势</h2>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  挺胸把琴送到嘴边，不要低头凑琴
                </span>
              </div>

              <HoldingPostureDiagram />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="rounded-xl p-2 sm:p-2.5 space-y-0.5" style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
                  <div className="text-[11px] font-bold" style={{ color: 'var(--blow-color)' }}>1. 认清左右</div>
                  <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                    1 孔低音在最左，金属推键在最右，琴身保持水平。
                  </p>
                </div>
                <div className="rounded-xl p-2 sm:p-2.5 space-y-0.5" style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
                  <div className="text-[11px] font-bold" style={{ color: 'var(--slide-color)' }}>2. 左托右按</div>
                  <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                    左手虎口轻托左侧承重，右手轻包右侧，食指自然搭在推键上。
                  </p>
                </div>
                <div className="rounded-xl p-2 sm:p-2.5 space-y-0.5" style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
                  <div className="text-[11px] font-bold" style={{ color: 'var(--accent-text)' }}>3. 头不动手移琴</div>
                  <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                    换孔时头部保持静止，仅靠双手带动口琴在嘴前左右平移。
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* === TOPIC 3: BREATH & EMBOUCHURE === */}
          {activeTopic === 'breath' && (
            <div className="studio-card mobile-land-card-pad rounded-2xl p-3.5 sm:p-4 space-y-2.5">
              <h2 className="font-music-serif text-base sm:text-lg font-bold">呼吸与单音口型</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl p-3.5 space-y-2" style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
                  <div className="text-xs font-bold" style={{ color: 'var(--blow-color)' }}>腹式呼吸</div>
                  <ul className="space-y-1.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    <li>• 吸气时小腹微鼓、双肩放松不耸肩。</li>
                    <li>• 轻吹轻吸即可发声，避免用力猛吹猛吸。</li>
                    <li>• 气不足用鼻补吸，气过满用鼻悄悄吐出。</li>
                  </ul>
                </div>

                <div className="rounded-xl p-3.5 space-y-2" style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
                  <div className="text-xs font-bold" style={{ color: 'var(--success-color)' }}>单音含法</div>
                  <ul className="space-y-1.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    <li>• <strong>撅嘴含法</strong>：双唇微嘟对准单孔，新手最易上手。</li>
                    <li>• <strong>嘴唇内侧贴琴</strong>：含深一点用湿润内侧贴吹嘴，平移顺滑不磨嘴。</li>
                    <li>• <strong>舌堵含法</strong>：含 3 孔、舌尖轻堵左 2 孔，仅留最右 1 孔出声。</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* === TOPIC 4: FULL MIDDLE-OCTAVE SCALE (Do Re Mi Fa Sol La Si High-Do, Holes 5-8) === */}
          {activeTopic === 'first3' && (() => {
            const MIDDLE_SCALE = [
              { midi: 72, jianpu: '1', solfege: 'Do', note: 'C5', hole: '5孔 · 吹', breath: 'blow' as const, cue: '中音起点，轻轻送气就响' },
              { midi: 74, jianpu: '2', solfege: 'Re', note: 'D5', hole: '5孔 · 吸', breath: 'draw' as const, cue: '嘴和琴不动，原地轻吸' },
              { midi: 76, jianpu: '3', solfege: 'Mi', note: 'E5', hole: '6孔 · 吹', breath: 'blow' as const, cue: '头不动，手把琴向左平移一孔' },
              { midi: 77, jianpu: '4', solfege: 'Fa', note: 'F5', hole: '6孔 · 吸', breath: 'draw' as const, cue: '原地轻吸，力度与吹气一致' },
              { midi: 79, jianpu: '5', solfege: 'Sol', note: 'G5', hole: '7孔 · 吹', breath: 'blow' as const, cue: '平移到第 7 孔平稳轻吹' },
              { midi: 81, jianpu: '6', solfege: 'La', note: 'A5', hole: '7孔 · 吸', breath: 'draw' as const, cue: '第 7 孔原地轻吸' },
              { midi: 83, jianpu: '7', solfege: 'Si', note: 'B5', hole: '8孔 · 吸', breath: 'draw' as const, cue: '第 8 孔反转：先吸气出 7' },
              { midi: 84, jianpu: "1'", solfege: '高Do', note: 'C6', hole: '8孔 · 吹', breath: 'blow' as const, cue: '第 8 孔吹气出高音 1' },
            ];

            const playFullScale = () => {
              audioEngine.unlock();
              MIDDLE_SCALE.forEach((item, idx) => {
                window.setTimeout(() => {
                  setScaleActiveMidi(item.midi);
                  audioEngine.playNote(item.midi, 0.45);
                }, idx * 420);
              });
            };

            return (
              <div className="studio-card mobile-land-card-pad rounded-2xl p-3 sm:p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-music-serif text-base sm:text-lg font-bold">
                      中音阶 1 2 3 4 5 6 7 1&apos;
                    </h2>
                    <p className="text-[11px] sm:text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      5、6、7 孔均为先吹后吸；第 8 孔反转，先吸 7 再吹高 1&apos;。点击卡片试听。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={playFullScale}
                    className="btn-primary inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> 试听整条音阶
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MIDDLE_SCALE.map((item) => {
                    const active = scaleActiveMidi === item.midi;
                    const color = item.breath === 'blow' ? 'var(--blow-color)' : 'var(--draw-color)';
                    return (
                      <button
                        key={item.midi}
                        type="button"
                        onClick={() => {
                          setScaleActiveMidi(item.midi);
                          audioEngine.unlock();
                          audioEngine.playNote(item.midi, 0.8);
                        }}
                        className="rounded-xl lg:rounded-2xl p-2 lg:p-3 text-left space-y-0.5 cursor-pointer transition-all active:scale-[0.98]"
                        style={{
                          backgroundColor: active
                            ? item.breath === 'blow'
                              ? 'var(--blow-bg)'
                              : 'var(--draw-bg)'
                            : 'var(--bg-elevated)',
                          border: `1.5px solid ${active ? color : 'var(--border-color)'}`,
                        }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-base font-extrabold" style={{ color }}>
                            {item.jianpu} <span className="text-xs font-bold opacity-80">{item.solfege}</span>
                          </span>
                          <span className="rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white" style={{ backgroundColor: color }}>
                            {item.hole}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                          {item.note}
                        </div>
                        <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                          {item.cue}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* === TOPIC 5: BEATS (1-Screen Zero-Scroll!) === */}
          {activeTopic === 'beats' && (
            <div className="studio-card mobile-land-card-pad rounded-2xl p-3 sm:p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <h2 className="font-music-serif text-base sm:text-lg font-bold">节拍基础</h2>
                  <p className="text-[11px] sm:text-xs leading-snug" style={{ color: 'var(--text-secondary)' }}>
                    把 1 拍当成匀速迈出 1 步：2 拍拉长数 1-2，半拍是 1 步快吹 2 音。点击按钮听声看灯。
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {(beatDemoMode === 'waltz' ? [1, 2, 3] : [1, 2, 3, 4]).map((step) => {
                    const lit = activeBeatStep === step;
                    return (
                      <div
                        key={step}
                        className="flex h-8 w-8 sm:h-9 sm:w-9 flex-col items-center justify-center rounded-xl text-xs font-extrabold tabular-nums transition-all duration-100"
                        style={{
                          background: lit ? 'var(--accent-grad)' : 'var(--bg-elevated)',
                          color: lit ? 'var(--accent-fg)' : 'var(--text-muted)',
                          border: `1px solid ${lit ? 'transparent' : 'var(--border-color)'}`,
                          transform: lit ? 'scale(1.1)' : 'scale(1)',
                        }}
                      >
                        <span className="leading-none">{step}</span>
                        <span className="text-[8px] font-normal opacity-80">{step === 1 ? '重' : '轻'}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'one', label: '1 拍（一步一音）' },
                    { id: 'two', label: '2 拍（拉长数 1-2）' },
                    { id: 'four', label: '4 拍（数 1-2-3-4）' },
                    { id: 'half', label: '半拍（一步快吹俩）' },
                    { id: 'waltz', label: '3/4 拍（咚-恰-恰）' },
                  ] as const
                ).map((btn) => {
                  const active = beatDemoMode === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => runBeatDemo(btn.id)}
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold cursor-pointer transition-all active:scale-95"
                      style={{
                        background: active ? 'var(--accent-grad)' : 'var(--bg-elevated)',
                        color: active ? 'var(--accent-fg)' : 'var(--text-primary)',
                        border: `1px solid ${active ? 'transparent' : 'var(--border-color)'}`,
                      }}
                    >
                      <Volume2 className="h-3 w-3" />
                      <span>{btn.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px] sm:text-xs">
                <div className="rounded-xl p-2 sm:p-2.5 leading-snug" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <strong>4/4 拍</strong>：每 4 下循环（1重-2-3-4），流行歌与童谣最常见。
                </div>
                <div className="rounded-xl p-2 sm:p-2.5 leading-snug" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <strong>3/4 拍</strong>：每 3 下循环（咚-恰-恰），圆舞曲如《平安夜》《生日快乐》。
                </div>
                <div className="rounded-xl p-2 sm:p-2.5 leading-snug" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <strong>2/4 拍</strong>：每 2 下循环（1重-2），轻快进行曲如《喜洋洋》。
                </div>
              </div>
            </div>
          )}

          {/* === TOPIC 6: JIANPU DOTS & SHORT INTERACTIVE STAFF PITCH (1-Screen Zero-Scroll!) === */}
          {activeTopic === 'staff' && (
            <div className="space-y-2">
              {/* Compact 1-row Jianpu dots bar — NO truncation! */}
              <div className="studio-card mobile-land-card-pad rounded-2xl px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-music-serif text-xs sm:text-sm font-bold shrink-0">简谱高低音</span>
                <div className="grid grid-cols-3 gap-1.5 flex-1 min-w-[240px] text-[10px] sm:text-xs">
                  <div className="rounded-lg px-1.5 py-1 text-center" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                    <strong>下点 5̣</strong> 低音1–4孔
                  </div>
                  <div className="rounded-lg px-1.5 py-1 text-center" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                    <strong>无点 5</strong> 中音5–8孔
                  </div>
                  <div className="rounded-lg px-1.5 py-1 text-center" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                    <strong>上点 5̇</strong> 高音9–12孔
                  </div>
                </div>
              </div>

              {/* Compact Shorter Interactive Staff Pitch Clicker (Zero Horizontal/Vertical Scroll!) */}
              <div className="studio-card mobile-land-card-pad rounded-2xl p-2.5 sm:p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                    <h2 className="text-xs sm:text-sm font-bold shrink-0">五线谱音高对照</h2>
                    <span className="text-[10px] sm:text-xs" style={{ color: 'var(--text-muted)' }}>
                      下加一线=低音1 · 第三间=中音1 · 点击试听
                    </span>
                  </div>
                  <div
                    className="inline-flex items-center gap-1 rounded-xl px-2.5 py-0.5 text-[11px] font-bold shrink-0"
                    style={{
                      backgroundColor: selectedPitch.breath === 'blow' ? 'var(--blow-bg)' : 'var(--draw-bg)',
                      color: selectedPitch.breath === 'blow' ? 'var(--blow-color)' : 'var(--draw-color)',
                    }}
                  >
                    <Volume2 className="h-3 w-3 shrink-0" />
                    <span>
                      {selectedPitch.noteName} · 简谱 {selectedPitch.jianpu} · {selectedPitch.positionText} → {selectedPitch.holeText}
                    </span>
                  </div>
                </div>

                <div className="w-full rounded-xl border px-1 py-0.5" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--staff-bg)' }}>
                  <svg viewBox={`0 0 640 ${staffHeight}`} className="w-full h-auto max-h-[116px] lg:max-h-[172px] block select-none">
                    {[0, 2, 4, 6, 8].map((s) => (
                      <line key={s} x1={8} y1={stepToY(s)} x2={632} y2={stepToY(s)} stroke="var(--staff-line)" strokeWidth={1.05} opacity={0.75} />
                    ))}
                    <text x={10} y={bottomLineY + 2} fontSize={44} fill="var(--staff-ink)" fontFamily="serif">
                      𝄞
                    </text>
                    {INTERACTIVE_STAFF_PITCHES.map((item, idx) => {
                      const cx = 64 + idx * 38.5;
                      const ny = stepToY(item.step);
                      const isSel = selectedPitch.midi === item.midi;
                      const isAnchor = item.midi === 60 || item.midi === 72 || item.midi === 84;
                      const color = isSel
                        ? item.breath === 'blow'
                          ? 'var(--blow-color)'
                          : 'var(--draw-color)'
                        : isAnchor
                          ? 'var(--accent)'
                          : 'var(--staff-ink)';
                      const ledgers: number[] = [];
                      if (item.step <= -2) for (let l = -2; l >= item.step; l -= 2) ledgers.push(l);
                      if (item.step >= 10) for (let l = 10; l <= item.step; l += 2) ledgers.push(l);
                      return (
                        <g key={item.midi} onClick={() => handleSelectStaffPitch(item)} className="cursor-pointer">
                          <rect
                            x={cx - 16}
                            y={4}
                            width={32}
                            height={staffHeight - 8}
                            rx={7}
                            fill={isSel ? (item.breath === 'blow' ? 'var(--blow-bg)' : 'var(--draw-bg)') : 'transparent'}
                          />
                          {ledgers.map((l) => (
                            <line key={l} x1={cx - 9} y1={stepToY(l)} x2={cx + 9} y2={stepToY(l)} stroke="var(--staff-line)" strokeWidth={1.2} />
                          ))}
                          <ellipse cx={cx} cy={ny} rx={5.2} ry={3.8} transform={`rotate(-18 ${cx} ${ny})`} fill={color} />
                          <text x={cx} y={96} textAnchor="middle" fontSize={10.5} fontWeight={isSel || isAnchor ? 'bold' : 'normal'} fill={color}>
                            {item.jianpu}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                <div className="flex items-center justify-between text-[10px] sm:text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  <span>想查「全音符 / 二分 / 四分 / 八分」与「高音谱号 / 升降号」？</span>
                  <button
                    type="button"
                    onClick={() => setActiveTopic('notesigns')}
                    className="font-bold cursor-pointer hover:underline"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    切换「音符与谱号」→
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* === TOPIC 6B: NOTE SHAPES (全音符~附点) & CLEF/SIGNS (高音谱号~拍号) — Spacious 6-Card Split on Mobile (ZERO Truncation!) & Full 12-Card View on Desktop! === */}
          {activeTopic === 'notesigns' && (
            <div className="space-y-2">
              {/* Top Switcher Bar (Mobile/Tablet switches cleanly between 6 Note Shapes & 6 Clefs/Signs so EVERY single word shows 100% in full!) */}
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="lg:hidden inline-flex rounded-full p-0.5 text-[11px] font-bold shrink-0" style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
                  <button
                    type="button"
                    onClick={() => setNoteSignTab('rhythm')}
                    className="rounded-full px-3 py-1 cursor-pointer transition-all"
                    style={{
                      background: noteSignTab === 'rhythm' ? 'var(--accent-grad)' : 'transparent',
                      color: noteSignTab === 'rhythm' ? 'var(--accent-fg)' : 'var(--text-secondary)',
                    }}
                  >
                    音符时值 (6)
                  </button>
                  <button
                    type="button"
                    onClick={() => setNoteSignTab('signs')}
                    className="rounded-full px-3 py-1 cursor-pointer transition-all"
                    style={{
                      background: noteSignTab === 'signs' ? 'var(--accent-grad)' : 'transparent',
                      color: noteSignTab === 'signs' ? 'var(--accent-fg)' : 'var(--text-secondary)',
                    }}
                  >
                    高音谱号与记号 (6)
                  </button>
                </div>

                <div
                  className="flex-1 min-w-[220px] rounded-xl px-2.5 py-1 text-[10px] sm:text-[11px] leading-snug"
                  style={{ backgroundColor: 'var(--accent-soft)', border: '1px solid var(--accent)', color: 'var(--text-primary)' }}
                >
                  <strong style={{ color: 'var(--accent-text)' }}>💡 竖杠朝上/朝下一样：</strong>
                  高音画在第三线以上时竖杠自动朝下、小尾巴仍朝右弯，时长完全相同（点卡片可试听）
                </div>
              </div>

              {/* 6 Rhythm Note Cards — ZERO line-clamp, ZERO truncation! */}
              <div className={`${noteSignTab === 'rhythm' ? 'grid' : 'hidden lg:grid'} grid-cols-2 sm:grid-cols-3 gap-2`}>
                {RHYTHM_GLYPHS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePreviewRhythm(item)}
                    className="studio-card rounded-2xl p-2.5 lg:p-3 text-left flex items-start gap-2 cursor-pointer hover:brightness-105"
                  >
                    <div className="rounded-lg p-0.5 shrink-0 mt-0.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                      <MiniRhythmSvg kind={item.id} />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-xs font-bold">{item.name}</span>
                        <span className="rounded-full px-1.5 py-0.5 text-[10px] font-bold shrink-0" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
                          {item.beatsLabel}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                        简谱：{item.jianpuEquiv}
                      </div>
                      <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                        {item.plainDesc}
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              {/* 6 Essential Clef & Sign Cards — ZERO line-clamp, ZERO truncation! */}
              <div className={`${noteSignTab === 'signs' ? 'grid' : 'hidden lg:grid'} grid-cols-2 sm:grid-cols-3 gap-2`}>
                {ESSENTIAL_STAFF_SIGNS.map((item) => (
                  <div key={item.name} className="studio-card rounded-2xl p-2.5 lg:p-3 flex items-start gap-2.5">
                    <div className="flex h-9 min-w-[38px] lg:h-10 lg:min-w-[42px] shrink-0 items-center justify-center rounded-xl px-1.5 text-xs lg:text-sm font-bold font-music-serif" style={{ background: 'var(--accent-grad)', color: 'var(--accent-fg)' }}>
                      {item.symbol}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-xs font-bold">{item.name}</div>
                      <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                        {item.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* === TOPIC 7: MUSICAL SYMBOLS === */}
          {activeTopic === 'symbols' && (
            <div className="space-y-3">
              <div className="studio-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-music-serif text-base font-bold">演奏记号速查词典</h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    在谱子上遇到看不懂的字母或符号？按分类一秒查到口琴怎么吹
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: '全部' },
                      { id: 'articulation', label: '顿音与连音' },
                      { id: 'ornament', label: '颤音与滑音' },
                      { id: 'dynamics', label: '强弱力度' },
                      { id: 'repeat', label: '反复跳转' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSymbolFilter(f.id)}
                      className="rounded-full px-3 py-1 text-xs font-semibold cursor-pointer"
                      style={{
                        background: symbolFilter === f.id ? 'var(--accent-grad)' : 'var(--bg-elevated)',
                        color: symbolFilter === f.id ? 'var(--accent-fg)' : 'var(--text-secondary)',
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filteredSymbols.map((item) => (
                  <div key={item.id} className="studio-card rounded-2xl p-3.5 flex items-start gap-3">
                    <div className="flex min-w-[50px] h-11 shrink-0 items-center justify-center rounded-xl px-2 font-mono font-bold text-xs" style={{ background: 'var(--accent-grad)', color: 'var(--accent-fg)' }}>
                      {item.symbol}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-xs font-bold">{item.name}</h3>
                      <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {item.plainDesc}
                      </p>
                      <p className="text-[11px] font-medium" style={{ color: 'var(--accent-text)' }}>
                        怎么吹：{item.harmonicaHowTo}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* === TOPIC 8: 12-HOLE CHART (SIMPLIFIED BY DEFAULT + CRYSTAL-CLEAR PURPOSE!) === */}
          {activeTopic === 'chart' && (() => {
            const altActions = findAllActionsForMidi(selectedChartCell.midi, '12-hole-c');
            const selNoteName = midiToNoteName(selectedChartCell.midi);
            const selJianpu = midiToJianpu(selectedChartCell.midi, 'standard-c5');

            const handlePickCell = (hole: number, breath: 'blow' | 'draw', slide: boolean, midi: number) => {
              setSelectedChartCell({ hole, breath, slide, midi });
              audioEngine.unlock();
              audioEngine.playNote(midi, 0.85);
            };

            return (
              <div className="space-y-2 sm:space-y-2.5">
                {/* Clean Selected Cell Readout + View Toggles */}
                <div className="studio-card mobile-land-card-pad rounded-2xl p-3 sm:p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-music-serif text-sm sm:text-base font-bold">12 孔 C 调音位表</h2>
                      <p className="mobile-land-hide text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        每 4 孔为一个循环（吹 1-3-5-高1，吸 2-4-6-7），点击任意格子试听并查看同音替代。
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowSlideRows((v) => !v)}
                        className="rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor: showSlideRows ? 'var(--slide-bg)' : 'var(--bg-elevated)',
                          color: showSlideRows ? 'var(--slide-color)' : 'var(--text-secondary)',
                          border: `1px solid ${showSlideRows ? 'var(--slide-color)' : 'var(--border-color)'}`,
                        }}
                      >
                        {showSlideRows ? '仅看白键' : '显示推键音'}
                      </button>
                      <div className="inline-flex rounded-xl p-0.5 text-xs font-semibold" style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
                        <button
                          type="button"
                          onClick={() => setChartDisplayMode('jianpu')}
                          className="rounded-lg px-2.5 py-1 cursor-pointer"
                          style={{
                            backgroundColor: chartDisplayMode === 'jianpu' ? 'var(--bg-card)' : 'transparent',
                            color: chartDisplayMode === 'jianpu' ? 'var(--text-primary)' : 'var(--text-muted)',
                          }}
                        >
                          简谱
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartDisplayMode('note')}
                          className="rounded-lg px-2.5 py-1 cursor-pointer"
                          style={{
                            backgroundColor: chartDisplayMode === 'note' ? 'var(--bg-card)' : 'transparent',
                            color: chartDisplayMode === 'note' ? 'var(--text-primary)' : 'var(--text-muted)',
                          }}
                        >
                          音名
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t" style={{ borderColor: 'var(--border-color)' }}>
                    <div
                      className="flex h-10 min-w-[46px] items-center justify-center rounded-xl px-2 text-white font-extrabold"
                      style={{
                        backgroundColor: selectedChartCell.breath === 'blow' ? 'var(--blow-color)' : 'var(--draw-color)',
                      }}
                    >
                      <JianpuPitchGlyph label={selJianpu} size="md" />
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-bold">
                        <span>
                          第 {selectedChartCell.hole} 孔 · {selectedChartCell.breath === 'blow' ? '吹气' : '吸气'}
                          {selectedChartCell.slide ? ' + 推键' : ''}
                        </span>
                        <span className="rounded-md px-1.5 py-0.5 text-[10px] font-mono" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
                          {selNoteName}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        <span>同音孔位：</span>
                        {altActions.map((act) => {
                          const isPicked =
                            act.hole === selectedChartCell.hole &&
                            act.breath === selectedChartCell.breath &&
                            act.slide === selectedChartCell.slide;
                          return (
                            <button
                              key={`${act.hole}-${act.breath}-${act.slide}`}
                              type="button"
                              onClick={() => handlePickCell(act.hole, act.breath, act.slide, act.midi)}
                              className="rounded-full px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
                              style={{
                                backgroundColor: isPicked ? 'var(--accent)' : 'var(--bg-elevated)',
                                color: isPicked ? 'var(--accent-fg)' : 'var(--text-primary)',
                                border: '1px solid var(--border-color)',
                              }}
                            >
                              {act.hole}孔{act.breath === 'blow' ? '吹' : '吸'}
                              {act.slide ? '+推键' : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Clean 2-Row (Beginner) or 4-Row (Full 48-Note) Interactive Chart — Tight left alignment & 1-Screen Zero Scroll! */}
                <div className="studio-card mobile-land-card-pad rounded-2xl px-2 py-2 sm:px-2.5 sm:py-2.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    <span>点击任意格子发声 · 彩色孔号 1 / 5 / 9 是每组循环起点</span>
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-slate-500" />低音 1–4</span>
                      <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-amber-500" />中音 5–8</span>
                      <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-rose-500" />高音 9–12</span>
                    </div>
                  </div>

                  <div className="w-full overflow-x-auto sm:overflow-x-hidden no-scrollbar">
                    <div className="min-w-[440px] sm:min-w-0 space-y-1">
                      {showSlideRows && (
                        <div className="grid grid-cols-[20px_repeat(12,minmax(0,1fr))] sm:grid-cols-[24px_repeat(12,minmax(0,1fr))] gap-0.5 sm:gap-1 items-center">
                          <span className="text-[9px] sm:text-[10px] font-bold text-left whitespace-nowrap" style={{ color: 'var(--slide-color)' }}>
                            #吹
                          </span>
                          {LAYOUT_12_HOLE.map((r) => {
                            const active = selectedChartCell.hole === r.hole && selectedChartCell.breath === 'blow' && selectedChartCell.slide;
                            const label = chartDisplayMode === 'jianpu' ? midiToJianpu(r.blowSlide, 'standard-c5') : midiToNoteName(r.blowSlide);
                            return (
                              <button
                                key={`bs-${r.hole}`}
                                type="button"
                                onClick={() => handlePickCell(r.hole, 'blow', true, r.blowSlide)}
                                className="h-7 lg:h-9 rounded-lg flex items-center justify-center text-xs font-bold cursor-pointer hover:brightness-110"
                                style={{
                                  backgroundColor: active ? 'var(--slide-color)' : 'var(--slide-bg)',
                                  color: active ? '#fff' : 'var(--slide-color)',
                                }}
                              >
                                {chartDisplayMode === 'jianpu' ? <JianpuPitchGlyph label={label} size="sm" /> : label}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="grid grid-cols-[20px_repeat(12,minmax(0,1fr))] sm:grid-cols-[24px_repeat(12,minmax(0,1fr))] gap-0.5 sm:gap-1 items-center">
                        <span className="text-[10px] sm:text-[11px] font-bold text-left whitespace-nowrap" style={{ color: 'var(--blow-color)' }}>
                          吹
                        </span>
                        {LAYOUT_12_HOLE.map((r) => {
                          const active = selectedChartCell.hole === r.hole && selectedChartCell.breath === 'blow' && !selectedChartCell.slide;
                          const label = chartDisplayMode === 'jianpu' ? midiToJianpu(r.blow, 'standard-c5') : midiToNoteName(r.blow);
                          return (
                            <button
                              key={`b-${r.hole}`}
                              type="button"
                              onClick={() => handlePickCell(r.hole, 'blow', false, r.blow)}
                              className={`${showSlideRows ? 'h-8 lg:h-10' : 'h-10 lg:h-11'} rounded-lg flex items-center justify-center text-xs font-bold cursor-pointer hover:brightness-110`}
                              style={{
                                backgroundColor: active ? 'var(--blow-color)' : 'var(--blow-bg)',
                                color: active ? '#fff' : 'var(--blow-color)',
                              }}
                            >
                              {chartDisplayMode === 'jianpu' ? <JianpuPitchGlyph label={label} size="sm" /> : label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-[20px_repeat(12,minmax(0,1fr))] sm:grid-cols-[24px_repeat(12,minmax(0,1fr))] gap-0.5 sm:gap-1 items-center py-0.5">
                        <span className="text-[10px] sm:text-[11px] font-extrabold text-left whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                          孔
                        </span>
                        {LAYOUT_12_HOLE.map((r) => {
                          const isAnchor = r.hole === 1 || r.hole === 5 || r.hole === 9;
                          const regColor = r.hole <= 4 ? '#64748b' : r.hole <= 8 ? '#d8a24a' : '#e11d48';
                          return (
                            <div
                              key={`h-${r.hole}`}
                              className={`${showSlideRows ? 'h-6 lg:h-8' : 'h-8'} rounded-lg flex items-center justify-center text-xs font-extrabold tabular-nums`}
                              style={{
                                backgroundColor: isAnchor ? regColor : 'var(--bg-elevated)',
                                color: isAnchor ? '#ffffff' : 'var(--text-primary)',
                                border: selectedChartCell.hole === r.hole ? `2px solid ${regColor}` : `1px solid ${regColor}55`,
                              }}
                            >
                              {r.hole}
                            </div>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-[20px_repeat(12,minmax(0,1fr))] sm:grid-cols-[24px_repeat(12,minmax(0,1fr))] gap-0.5 sm:gap-1 items-center">
                        <span className="text-[10px] sm:text-[11px] font-bold text-left whitespace-nowrap" style={{ color: 'var(--draw-color)' }}>
                          吸
                        </span>
                        {LAYOUT_12_HOLE.map((r) => {
                          const active = selectedChartCell.hole === r.hole && selectedChartCell.breath === 'draw' && !selectedChartCell.slide;
                          const label = chartDisplayMode === 'jianpu' ? midiToJianpu(r.draw, 'standard-c5') : midiToNoteName(r.draw);
                          return (
                            <button
                              key={`d-${r.hole}`}
                              type="button"
                              onClick={() => handlePickCell(r.hole, 'draw', false, r.draw)}
                              className={`${showSlideRows ? 'h-8 lg:h-10' : 'h-10 lg:h-11'} rounded-lg flex items-center justify-center text-xs font-bold cursor-pointer hover:brightness-110`}
                              style={{
                                backgroundColor: active ? 'var(--draw-color)' : 'var(--draw-bg)',
                                color: active ? '#fff' : 'var(--draw-color)',
                              }}
                            >
                              {chartDisplayMode === 'jianpu' ? <JianpuPitchGlyph label={label} size="sm" /> : label}
                            </button>
                          );
                        })}
                      </div>

                      {showSlideRows && (
                        <div className="grid grid-cols-[20px_repeat(12,minmax(0,1fr))] sm:grid-cols-[24px_repeat(12,minmax(0,1fr))] gap-0.5 sm:gap-1 items-center">
                          <span className="text-[9px] sm:text-[10px] font-bold text-left whitespace-nowrap" style={{ color: 'var(--slide-color)' }}>
                            #吸
                          </span>
                          {LAYOUT_12_HOLE.map((r) => {
                            const active = selectedChartCell.hole === r.hole && selectedChartCell.breath === 'draw' && selectedChartCell.slide;
                            const label = chartDisplayMode === 'jianpu' ? midiToJianpu(r.drawSlide, 'standard-c5') : midiToNoteName(r.drawSlide);
                            return (
                              <button
                                key={`ds-${r.hole}`}
                                type="button"
                                onClick={() => handlePickCell(r.hole, 'draw', true, r.drawSlide)}
                                className="relative h-7 lg:h-9 rounded-lg flex items-center justify-center text-xs font-bold cursor-pointer hover:brightness-110"
                                style={{
                                  backgroundColor: active ? 'var(--slide-color)' : 'var(--slide-bg)',
                                  color: active ? '#fff' : 'var(--slide-color)',
                                }}
                              >
                                {chartDisplayMode === 'jianpu' ? <JianpuPitchGlyph label={label} size="sm" /> : label}
                                {r.isSpecial12DrawSlide && (
                                  <span className="absolute -top-1 -right-1 rounded px-1 text-[8px] font-extrabold bg-rose-600 text-white">
                                    特
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* === TOPIC 9: ZONES & SLIDE === */}
          {activeTopic === 'zones' && (
            <div className="space-y-2">
              <div className="studio-card mobile-land-card-pad rounded-2xl p-3 lg:p-4 space-y-2">
                <h2 className="font-music-serif text-sm sm:text-base font-bold">低中高三区口型秘诀（低音不哑、高音不尖）</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] lg:text-xs">
                  <div className="rounded-xl p-2 lg:p-3 space-y-0.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                    <div className="font-extrabold">低音 1–4 孔</div>
                    <p className="leading-snug" style={{ color: 'var(--text-secondary)' }}>
                      簧片最厚：放大口腔（像含半口温水）、喉咙放松，宽厚轻柔送气。
                    </p>
                  </div>
                  <div className="rounded-xl p-2 lg:p-3 space-y-0.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                    <div className="font-extrabold" style={{ color: 'var(--accent-text)' }}>中音 5–8 孔</div>
                    <p className="leading-snug" style={{ color: 'var(--text-secondary)' }}>
                      最省力黄金区！自然平稳吹吸，前期 80% 练习都在这里完成。
                    </p>
                  </div>
                  <div className="rounded-xl p-2 lg:p-3 space-y-0.5" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                    <div className="font-extrabold" style={{ color: 'var(--draw-color)' }}>高音 9–12 孔</div>
                    <p className="leading-snug" style={{ color: 'var(--text-secondary)' }}>
                      簧片短薄：微收嘴唇把气流收细轻吹，越猛吹越容易卡哑！
                    </p>
                  </div>
                </div>
              </div>

              <div className="studio-card mobile-land-card-pad rounded-2xl p-3 lg:p-4 space-y-2">
                <h2 className="font-music-serif text-sm sm:text-base font-bold">右侧推键 3 要点 + 同音省气捷径</h2>
                <ul className="space-y-1 text-[11px] lg:text-xs leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  <li>• <strong>一步按到底</strong>：推键要干脆按到底，按一半会漏气发虚；连续黑键按住别松手。</li>
                  <li>• <strong>同音捷径</strong>：点听中音 1 的 3 种吹法（音高相同，按旋律顺路省气）：</li>
                </ul>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: '5-blow', label: '① 5孔吹（默认首选）' },
                      { id: '4-blow', label: '② 4孔吹（要接低音7.时用）' },
                      { id: '4-draw-slide', label: '③ 4孔吸+推键（连吸不换气）' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setC5AltMode(opt.id);
                        audioEngine.unlock();
                        audioEngine.playNote(72, 0.7);
                      }}
                      className="rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: c5AltMode === opt.id ? 'var(--accent)' : 'var(--bg-elevated)',
                        color: c5AltMode === opt.id ? 'var(--accent-fg)' : 'var(--text-secondary)',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* === TOPIC 10: METRONOME & TUNER === */}
          {activeTopic === 'tools' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 lg:gap-3">
              {/* Standalone Metronome */}
              <section className="studio-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Timer className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                    <h2 className="text-sm font-bold">独立节拍器</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMetRunning((v) => !v)}
                    className="btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    {metRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    <span>{metRunning ? '停止' : '开启'}</span>
                  </button>
                </div>

                <div className="flex items-center justify-center gap-2 py-1">
                  {Array.from({ length: metBeatsPerBar }, (_, i) => i + 1).map((b) => {
                    const lit = metRunning && metCurrentBeat === b;
                    return (
                      <div
                        key={b}
                        className="flex h-10 w-10 flex-col items-center justify-center rounded-xl text-xs font-extrabold tabular-nums transition-all duration-75"
                        style={{
                          background: lit ? (b === 1 ? 'var(--accent-grad)' : 'var(--blow-color)') : 'var(--bg-elevated)',
                          color: lit ? '#ffffff' : 'var(--text-muted)',
                          border: `1px solid ${lit ? 'transparent' : 'var(--border-color)'}`,
                          transform: lit ? 'scale(1.12)' : 'scale(1)',
                        }}
                      >
                        <span>{b}</span>
                        <span className="text-[8px] font-normal opacity-80">{b === 1 ? '重' : '轻'}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold tabular-nums">
                      <strong className="text-base" style={{ color: 'var(--accent-text)' }}>{metBpm}</strong> BPM
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => setMetBpm((v) => Math.max(40, v - 5))} className="studio-inset rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer">
                        -5
                      </button>
                      <button type="button" onClick={() => setMetBpm((v) => Math.min(200, v + 5))} className="studio-inset rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer">
                        +5
                      </button>
                      <button type="button" onClick={handleTapTempo} className="studio-inset rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer">
                        点拍测速
                      </button>
                    </div>
                  </div>
                  <input type="range" min={40} max={200} value={metBpm} onChange={(e) => setMetBpm(Number(e.target.value))} className="studio-slider w-full" aria-label="节拍器速度" />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1">
                      {([2, 3, 4, 6] as const).map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setMetBeatsPerBar(n)}
                          className="rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer"
                          style={{
                            backgroundColor: metBeatsPerBar === n ? 'var(--accent)' : 'var(--bg-elevated)',
                            color: metBeatsPerBar === n ? 'var(--accent-fg)' : 'var(--text-secondary)',
                          }}
                        >
                          {n === 6 ? '6/8' : `${n}/4`}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSpeedLadder((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                      style={{
                        backgroundColor: speedLadder ? 'var(--success-bg)' : 'var(--bg-elevated)',
                        color: speedLadder ? 'var(--success-color)' : 'var(--text-secondary)',
                      }}
                      title="开启后每吹满 4 小节自动提速 +5 BPM"
                    >
                      <TrendingUp className="h-3 w-3" />
                      <span>{speedLadder ? '自动提速:开' : '自动提速'}</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Live Cent-Bar Pitch Tuner */}
              <section className="studio-card rounded-2xl p-4 flex flex-col justify-between space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                    <h2 className="text-sm font-bold">实时音准仪</h2>
                  </div>
                  <button
                    type="button"
                    onClick={toggleTuner}
                    className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: tunerActive ? 'var(--success-bg)' : 'var(--bg-elevated)',
                      color: tunerActive ? 'var(--success-color)' : 'var(--text-primary)',
                      border: `1px solid ${tunerActive ? 'var(--success-color)' : 'var(--border-color)'}`,
                    }}
                  >
                    {tunerActive ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                    <span>{tunerActive ? '收音中' : '开启调音'}</span>
                  </button>
                </div>

                {tunerError && (
                  <div className="rounded-xl px-3 py-1.5 text-xs" style={{ backgroundColor: 'var(--draw-bg)', color: 'var(--draw-color)' }}>
                    {tunerError}
                  </div>
                )}

                <div className="rounded-2xl p-3 text-center space-y-2" style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
                  <div className="flex items-baseline justify-center gap-3">
                    <span className="text-2xl font-extrabold tabular-nums" style={{ color: isTunerInTune ? 'var(--success-color)' : 'var(--text-primary)' }}>
                      {tunerPitch?.midi ? midiToNoteName(tunerPitch.midi) : '--'}
                    </span>
                    <span className="text-sm font-bold" style={{ color: 'var(--accent-text)' }}>
                      {tunerPitch?.midi ? `简谱 ${midiToJianpu(tunerPitch.midi, 'standard-c5')}` : '吹响任意一孔'}
                    </span>
                    {tunerHole && (
                      <span className="rounded-md px-2 py-0.5 text-xs font-bold text-white" style={{ backgroundColor: tunerHole.breath === 'blow' ? 'var(--blow-color)' : 'var(--draw-color)' }}>
                        {tunerHole.hole}孔{tunerHole.breath === 'blow' ? '吹' : '吸'}
                        {tunerHole.slide ? '+推键' : ''}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="relative h-4 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-card-solid)', border: '1px solid var(--border-color)' }}>
                      <div className="absolute inset-y-0 left-[35%] right-[35%] opacity-25" style={{ backgroundColor: 'var(--success-color)' }} />
                      <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-current opacity-40" />
                      {tunerPitch?.midi && (
                        <div
                          className="absolute top-0.5 bottom-0.5 w-3 -ml-1.5 rounded-full transition-all duration-75"
                          style={{
                            left: `${50 + clampedCents}%`,
                            backgroundColor: isTunerInTune ? 'var(--success-color)' : 'var(--slide-color)',
                          }}
                        />
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      <span>← 偏低 / 压音</span>
                      <span style={{ color: isTunerInTune ? 'var(--success-color)' : 'var(--text-muted)' }}>
                        {tunerPitch?.midi ? (isTunerInTune ? '✓ 音准完美' : `${tunerPitch.centsOff > 0 ? '+' : ''}${tunerPitch.centsOff} 音分`) : '0 音分'}
                      </span>
                      <span>偏高 →</span>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  练长音看圆点稳在绿色中线；练压音看圆点平滑往左滑降半音。全程本地计算，不上传录音。
                </p>
              </section>
            </div>
          )}

          {/* === TOPIC 11: 4 ADVANCED SKILLS === */}
          {activeTopic === 'skills' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 lg:gap-3">
              <div className="studio-card mobile-land-card-pad rounded-2xl p-3 lg:p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: 'var(--slide-bg)', color: 'var(--slide-color)' }}>
                    技巧 01 · 推键颤音
                  </span>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => startDrillAtBpm(60, 4)} className="studio-inset rounded-lg px-2 py-1 text-[11px] font-semibold cursor-pointer">
                      开 60 BPM
                    </button>
                    <button type="button" onClick={() => audioEngine.playTrill(76, 77, 6)} className="btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer">
                      <Volume2 className="h-3 w-3" /> 试听
                    </button>
                  </div>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  左手稳住琴身，稳定吹 6 孔（或吸 4 孔），右手食指贴着推键像快速双击鼠标一样均匀按放，先慢练每拍 2 下再提速到 4 下。
                </p>
              </div>

              <div className="studio-card mobile-land-card-pad rounded-2xl p-3 lg:p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: 'var(--blow-bg)', color: 'var(--blow-color)' }}>
                    技巧 02 · 手震音 / 气震音
                  </span>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => startDrillAtBpm(68, 4)} className="studio-inset rounded-lg px-2 py-1 text-[11px] font-semibold cursor-pointer">
                      开 68 BPM
                    </button>
                    <button type="button" onClick={() => audioEngine.playNote(76, 1.8, { articulation: 'vibrato' })} className="btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer">
                      <Volume2 className="h-3 w-3" /> 试听
                    </button>
                  </div>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  吹长音时，右手掌心像扇贝一样规律轻轻开合（手震音），或小腹微微起伏如轻轻笑“哈-哈-哈”（气震音），长音立刻像唱歌一样有感情。
                </p>
              </div>

              <div className="studio-card mobile-land-card-pad rounded-2xl p-3 lg:p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
                    技巧 03 · 单吐 / 双吐 / 三吐
                  </span>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => audioEngine.playTonguingPattern(72, 'single')} className="studio-inset rounded-lg px-2 py-1 text-[11px] font-semibold cursor-pointer">
                      单吐
                    </button>
                    <button type="button" onClick={() => audioEngine.playTonguingPattern(72, 'double')} className="btn-primary rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer">
                      双吐
                    </button>
                    <button type="button" onClick={() => audioEngine.playTonguingPattern(72, 'triple')} className="studio-inset rounded-lg px-2 py-1 text-[11px] font-semibold cursor-pointer">
                      三吐
                    </button>
                  </div>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  吹快歌想要颗粒分明：舌尖轻点上牙龈默念“tu”是单吐；超快同音交替发“tu-ku-tu-ku”是双吐，只用舌头断气、头别跟着晃。
                </p>
              </div>

              <div className="studio-card mobile-land-card-pad rounded-2xl p-3 lg:p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: 'var(--draw-bg)', color: 'var(--draw-color)' }}>
                    技巧 04 · 压音与双音
                  </span>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => audioEngine.playBend(74, 'down')} className="studio-inset rounded-lg px-2 py-1 text-[11px] font-semibold cursor-pointer">
                      听压音
                    </button>
                    <button type="button" onClick={() => audioEngine.playDoubleStop(72, 84, 1.3)} className="btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer">
                      <Volume2 className="h-3 w-3" /> 听八度双音
                    </button>
                  </div>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  压音：吸气时口腔从“伊”变“欧”把音轻轻压低半音；双音：含 2 孔同吹出三度，含 5 孔用舌头堵住中间 3 孔可吹出宏大八度和声。
                </p>
              </div>
            </div>
          )}

          {/* === TOPIC 12: CARE & TROUBLESHOOTING (1-Screen Zero-Scroll!) === */}
          {activeTopic === 'care' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 lg:gap-3">
              <div className="studio-card mobile-land-card-pad rounded-2xl p-3 lg:p-4 space-y-1.5">
                <span className="inline-block rounded-md px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
                  有膜 vs 无膜怎么保养
                </span>
                <ul className="space-y-1 text-[11px] lg:text-xs leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  <li>• <strong>有膜琴</strong>：严禁热水泡洗（防烫卷膜片）；冬天吹前用手心暖琴 10 秒防粘膜。</li>
                  <li>• <strong>无膜琴</strong>：不怕粘膜、冷水冲洗甩干阴干即可，最适合新手高频练习。</li>
                </ul>
              </div>

              <div className="studio-card mobile-land-card-pad rounded-2xl p-3 lg:p-4 space-y-1.5">
                <span className="inline-block rounded-md px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: 'var(--blow-bg)', color: 'var(--blow-color)' }}>
                  日常清洁 3 条铁律
                </span>
                <ul className="space-y-1 text-[11px] lg:text-xs leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  <li>• 吹前先漱口，防止碎屑吹进琴格卡住簧片。</li>
                  <li>• 吹完吹孔朝下轻拍甩水，通风晾干再装回琴盒。</li>
                  <li>• 推键发涩拆吹嘴清水冲干，绝不滴食用油。</li>
                </ul>
              </div>

              <div className="studio-card mobile-land-card-pad rounded-2xl p-3 lg:p-4 space-y-1.5">
                <span className="inline-block rounded-md px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: 'var(--draw-bg)', color: 'var(--draw-color)' }}>
                  低音吹不响 / 哑音 10 秒排查
                </span>
                <ul className="space-y-1 text-[11px] lg:text-xs leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  <li>• <strong>一上来吹不响</strong>：先轻吹第 5 孔找感觉，再回第 1 孔放宽口腔、力度减半。</li>
                  <li>• <strong>吹着突然噗噗响</strong>：多半冷凝水粘膜，轻甩琴身 + 手心暖热 10 秒即解。</li>
                </ul>
              </div>

              <div className="studio-card mobile-land-card-pad rounded-2xl p-3 lg:p-4 space-y-1.5">
                <span className="inline-block rounded-md px-2 py-0.5 text-[10px] font-bold" style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success-color)' }}>
                  磨嘴与串音怎么破？
                </span>
                <ul className="space-y-1 text-[11px] lg:text-xs leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  <li>• <strong>嘴角磨痛</strong>：把琴含深一点，改用湿润光滑的嘴唇内侧贴吹嘴。</li>
                  <li>• <strong>总串到旁边孔</strong>：停下来单练第 5 孔，头部绝对不动、只靠双手平移。</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useRef, useState } from 'react';
import { Song, SongCategory, TimeSignature } from '../types';
import { importSongFromTxt, parseJianpuNotation } from '../engine/parser';
import { MAJOR_KEYS, resolveTokensToNotes } from '../engine/harmonica';
import { buildMajorScaleSong } from '../data/songs';
import { audioEngine } from '../engine/audio';
import { useViewportSize } from '../hooks/useViewportSize';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  FilePlus2,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';

const NOTATION_TEMPLATES: { name: string; bpm: number; timeSignature: TimeSignature; notation: string }[] = [
  {
    name: '小星星片段',
    bpm: 96,
    timeSignature: '4/4',
    notation: '1 1 5 5 | 6 6 5 - | 4 4 3 3 | 2 2 1 -',
  },
  {
    name: '三拍圆舞曲',
    bpm: 108,
    timeSignature: '3/4',
    notation: '1 1 1 | 5. - 3 | 3 3 3 | 1 - -',
  },
  {
    name: '推键半音示例',
    bpm: 80,
    timeSignature: '4/4',
    notation: "1 2 3 #4 | 5 6 7 1' | 7 b7 6 5 | 1 - - -",
  },
];

const SAMPLE_TXT_CONTENT = `title: 我的第一首自建谱
bpm: 92
time: 4/4
key: C
tips: 用空格分隔音符，| 分隔小节
---
1 2 3 5 | 6 5 3 2 | 1 2 3 1 | 2 - 5. - | 1 - - -`;

interface SongLibraryProps {
  builtinSongs: Song[];
  customSongs: Song[];
  activeSongId: string;
  masteredSongIds: string[];
  onToggleMastered: (songId: string) => void;
  onSelectSong: (song: Song) => void;
  onSaveCustomSong: (song: Song) => void;
  onDeleteCustomSong: (songId: string) => void;
}

const CATEGORY_TABS: { id: SongCategory | 'all' | 'scales' | 'mastered'; label: string; dot: string }[] = [
  { id: 'all', label: '全部曲目', dot: '#d8a24a' },
  { id: 'mastered', label: '已学会', dot: '#22c55e' },
  { id: 'beginner', label: '零基础入门', dot: '#10b981' },
  { id: 'festive', label: '节日庆典', dot: '#dc2626' },
  { id: 'classic', label: '古典与民谣', dot: '#6366f1' },
  { id: 'advanced', label: '进阶炫技', dot: '#ec4899' },
  { id: 'etude', label: '基本功专项', dot: '#14b8a6' },
  { id: 'scales', label: '12大调音阶', dot: '#38bdf8' },
  { id: 'custom', label: '我的本地谱', dot: '#06b6d4' },
];

const CATEGORY_ORDER: Record<SongCategory, number> = {
  custom: 0,
  beginner: 1,
  festive: 2,
  classic: 3,
  advanced: 4,
  cheerful: 1,
  etude: 5,
};

const CATEGORY_COVER: Record<SongCategory, { bg: string; label: string }> = {
  festive: { bg: 'linear-gradient(145deg, #692323 0%, #3a1414 100%)', label: '节日' },
  etude: { bg: 'linear-gradient(145deg, #273e3c 0%, #172729 100%)', label: '基本功' },
  beginner: { bg: 'linear-gradient(145deg, #284237 0%, #182b24 100%)', label: '入门' },
  classic: { bg: 'linear-gradient(145deg, #3c2f23 0%, #241b13 100%)', label: '古典' },
  cheerful: { bg: 'linear-gradient(145deg, #4b351e 0%, #2d1f11 100%)', label: '民谣' },
  advanced: { bg: 'linear-gradient(145deg, #47252e 0%, #29151c 100%)', label: '名曲' },
  custom: { bg: 'linear-gradient(145deg, #243547 0%, #16212e 100%)', label: '本地' },
};

export const SongLibrary: React.FC<SongLibraryProps> = ({
  builtinSongs,
  customSongs,
  activeSongId,
  masteredSongIds,
  onToggleMastered,
  onSelectSong,
  onSaveCustomSong,
  onDeleteCustomSong,
}) => {
  const [category, setCategory] = useState<SongCategory | 'all' | 'scales' | 'mastered'>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorTab, setEditorTab] = useState<'write' | 'import'>('write');
  const [copiedSample, setCopiedSample] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [bpm, setBpm] = useState(84);
  const [timeSignature, setTimeSignature] = useState<TimeSignature>('4/4');
  const [notation, setNotation] = useState("1 2 3 4 | 5 6 7 1' | 5 3 1 -");
  const [tips, setTips] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allSongs = useMemo(() => {
    const merged = [...customSongs, ...builtinSongs];
    return merged.sort((a, b) => (CATEGORY_ORDER[a.category] ?? 9) - (CATEGORY_ORDER[b.category] ?? 9));
  }, [customSongs, builtinSongs]);

  const filteredSongs = useMemo(() => {
    if (category === 'scales') return [];
    const q = query.trim().toLowerCase();
    return allSongs.filter((song) => {
      if (category === 'mastered') {
        if (!masteredSongIds.includes(song.id)) return false;
      } else if (category !== 'all' && song.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        song.title.toLowerCase().includes(q) ||
        (song.composer || '').toLowerCase().includes(q) ||
        (song.subtitle || '').toLowerCase().includes(q) ||
        (song.story || '').toLowerCase().includes(q) ||
        (song.tips || '').toLowerCase().includes(q)
      );
    });
  }, [allSongs, category, query, masteredSongIds]);

  const vp = useViewportSize();
  // Universal fluid grid calculation across Phone Portrait/Landscape, Tablet Portrait/Landscape, and Desktop!
  const gridCols =
    vp.tier === 'tablet-portrait'
      ? 2
      : vp.width >= 720
        ? 3
        : vp.width >= 540
          ? 2
          : 1;
  const gridRows =
    vp.tier === 'tablet-portrait'
      ? 4
      : vp.tier === 'phone-portrait'
        ? 5
        : vp.height >= 740
          ? 4
          : vp.height >= 520
            ? 3
            : 2;
  const ITEMS_PER_PAGE = gridCols * gridRows;
  const gridColsClass =
    gridCols === 3 ? 'grid-cols-3' : gridCols === 2 ? 'grid-cols-2' : 'grid-cols-1';
  const gridRowsClass =
    gridRows === 4 ? 'sm:grid-rows-4' : gridRows === 3 ? 'sm:grid-rows-3' : 'sm:grid-rows-2';

  const totalPages = Math.max(
    1,
    Math.ceil((category === 'scales' ? MAJOR_KEYS.length : filteredSongs.length) / ITEMS_PER_PAGE)
  );
  const safePage = Math.min(page, totalPages - 1);
  const pagedSongs = useMemo(
    () => filteredSongs.slice(safePage * ITEMS_PER_PAGE, (safePage + 1) * ITEMS_PER_PAGE),
    [filteredSongs, safePage, ITEMS_PER_PAGE]
  );
  const pagedScales = useMemo(
    () => MAJOR_KEYS.slice(safePage * ITEMS_PER_PAGE, (safePage + 1) * ITEMS_PER_PAGE),
    [safePage, ITEMS_PER_PAGE]
  );

  const parsedPreview = useMemo(() => parseJianpuNotation(notation), [notation]);

  const openNewEditor = (tab: 'write' | 'import' = 'write') => {
    setEditingId(null);
    setTitle('我的新曲谱');
    setBpm(92);
    setTimeSignature('4/4');
    setNotation('1 2 3 5 | 6 5 3 2 | 1 2 3 1 | 2 - 5. - | 1 - - -');
    setTips('保存在本机浏览器中，随时可编辑');
    setEditorTab(tab);
    setEditorOpen(true);
  };

  const openEditSong = (song: Song) => {
    setEditingId(song.id);
    setTitle(song.title);
    setBpm(song.bpm);
    setTimeSignature(song.timeSignature);
    setNotation(song.notation);
    setTips(song.tips || '');
    setEditorTab('write');
    setEditorOpen(true);
  };

  const handlePreviewDraft = () => {
    if (parsedPreview.tokens.length === 0) return;
    audioEngine.unlock();
    const resolved = resolveTokensToNotes(parsedPreview.tokens, {
      middleCMode: 'standard-c5',
      transposeSemitones: 0,
      modelId: '12-hole-c',
    });
    let delayMs = 0;
    const msPerBeat = (60 / Math.max(40, bpm)) * 1000;
    resolved.slice(0, 16).forEach((n) => {
      const durMs = n.beats * msPerBeat;
      if (n.midi !== null) {
        const start = delayMs;
        window.setTimeout(() => audioEngine.playNote(n.midi!, Math.max(0.15, (durMs / 1000) * 0.9)), start);
      }
      delayMs += durMs;
    });
  };

  const handleCopySampleTxt = () => {
    void navigator.clipboard?.writeText(SAMPLE_TXT_CONTENT);
    setCopiedSample(true);
    window.setTimeout(() => setCopiedSample(false), 1600);
  };

  const handleSave = (jumpToPractice = false) => {
    const trimmedTitle = title.trim() || '未命名曲谱';
    const songObj: Song = {
      id: editingId || `custom-${Date.now()}`,
      title: trimmedTitle,
      subtitle: `本地自建 · ${parsedPreview.tokens.length} 音符`,
      category: 'custom',
      difficulty: 2,
      bpm: Math.max(40, Math.min(200, bpm)),
      timeSignature,
      keyName: 'C',
      notation: notation.trim(),
      tips: tips.trim() || '用户本地自定义曲谱',
      isCustom: true,
    };
    onSaveCustomSong(songObj);
    setEditorOpen(false);
    setCategory('custom');
    if (jumpToPractice) {
      onSelectSong(songObj);
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const imported = importSongFromTxt(content, file.name);
      const newSong: Song = {
        ...imported,
        id: `custom-${Date.now()}`,
        subtitle: '本地导入 (.txt)',
      };
      onSaveCustomSong(newSong);
      setEditorOpen(false);
      setCategory('custom');
      onSelectSong(newSong);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="viewport-fit-height flex flex-col justify-between gap-2 animate-pop-in">
      {/* Header Banner + Actions */}
      <div className="liquid-glass mobile-land-card-pad shrink-0 rounded-2xl sm:rounded-3xl p-2.5 sm:p-3.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <h1 className="font-music-serif text-base sm:text-lg font-bold tracking-wide shrink-0 whitespace-nowrap">曲库</h1>
            <div className="studio-inset flex items-center rounded-full px-2.5 flex-1 max-w-[240px]">
              <Search className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
                placeholder="搜曲名 / 作者..."
                className="w-full bg-transparent px-1.5 py-1 text-xs outline-none"
              />
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openNewEditor('write')}
              className="btn-primary inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="h-3.5 w-3.5 shrink-0" /> 写谱
            </button>
            <button
              type="button"
              onClick={() => openNewEditor('import')}
              className="studio-inset inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 shrink-0" /> 导入
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,text/plain"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
        </div>

        {/* Single-Row Horizontal Category Rail */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.id;
            const count =
              tab.id === 'all'
                ? allSongs.length
                : tab.id === 'scales'
                  ? MAJOR_KEYS.length
                  : tab.id === 'mastered'
                    ? masteredSongIds.length
                    : allSongs.filter((s) => s.category === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCategory(tab.id);
                  setPage(0);
                }}
                className="shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer tabular-nums whitespace-nowrap"
                style={{
                  background: active ? 'var(--accent-grad)' : 'var(--bg-elevated)',
                  color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  border: active ? '1px solid transparent' : '1px solid var(--border-color)',
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: active ? 'var(--accent-fg)' : tab.dot }}
                />
                {tab.label}
                <span className="opacity-70">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Floating Write / Import Modal (ZERO page push or scrollbar, with built-in templates & .txt example!) */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setEditorOpen(false)}
        >
          <div
            className="w-full max-w-xl max-h-[86vh] overflow-y-auto slim-scroll rounded-3xl p-5 space-y-4 animate-pop-in"
            style={{
              backgroundColor: 'var(--bg-card-solid)',
              border: '1px solid var(--border-strong)',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex rounded-full p-0.5 text-xs font-bold" style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
                <button
                  type="button"
                  onClick={() => setEditorTab('write')}
                  className="rounded-full px-3.5 py-1 cursor-pointer"
                  style={{
                    background: editorTab === 'write' ? 'var(--accent-grad)' : 'transparent',
                    color: editorTab === 'write' ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  }}
                >
                  {editingId ? '编辑曲谱' : '自己写谱'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditorTab('import')}
                  className="rounded-full px-3.5 py-1 cursor-pointer"
                  style={{
                    background: editorTab === 'import' ? 'var(--accent-grad)' : 'transparent',
                    color: editorTab === 'import' ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  }}
                >
                  导入 .txt 与示例
                </button>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-full p-1.5 cursor-pointer"
                style={{ backgroundColor: 'var(--bg-elevated)' }}
                aria-label="关闭"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {editorTab === 'write' ? (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <label className="text-xs font-semibold space-y-1">
                    <span style={{ color: 'var(--text-secondary)' }}>曲名</span>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="studio-inset w-full rounded-xl px-3 py-2 text-sm outline-none"
                    />
                  </label>
                  <label className="text-xs font-semibold space-y-1">
                    <span style={{ color: 'var(--text-secondary)' }}>速度 BPM</span>
                    <input
                      type="number"
                      min={40}
                      max={180}
                      value={bpm}
                      onChange={(e) => setBpm(Number(e.target.value))}
                      className="studio-inset w-full rounded-xl px-3 py-2 text-sm tabular-nums outline-none"
                    />
                  </label>
                  <label className="text-xs font-semibold space-y-1">
                    <span style={{ color: 'var(--text-secondary)' }}>拍号</span>
                    <select
                      value={timeSignature}
                      onChange={(e) => setTimeSignature(e.target.value as TimeSignature)}
                      className="studio-inset w-full rounded-xl px-3 py-2 text-sm outline-none"
                    >
                      <option value="4/4">4/4 拍</option>
                      <option value="3/4">3/4 拍</option>
                      <option value="2/4">2/4 拍</option>
                    </select>
                  </label>
                </div>

                {/* One-Click Starter Templates */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span style={{ color: 'var(--text-muted)' }}>套用示例：</span>
                  {NOTATION_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.name}
                      type="button"
                      onClick={() => {
                        setTitle(tpl.name);
                        setBpm(tpl.bpm);
                        setTimeSignature(tpl.timeSignature);
                        setNotation(tpl.notation);
                      }}
                      className="rounded-full px-2.5 py-0.5 font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--accent-text)', border: '1px solid var(--border-color)' }}
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      简谱内容（空格隔开）
                    </span>
                    <span className="font-bold tabular-nums" style={{ color: 'var(--accent-text)' }}>
                      已识别 {parsedPreview.tokens.length} 音符
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    value={notation}
                    onChange={(e) => setNotation(e.target.value)}
                    className="studio-inset w-full rounded-2xl p-3 font-mono text-sm outline-none"
                  />
                  <div className="studio-inset rounded-xl px-3 py-2 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    <code>1~7</code> 中音 · <code>5.</code> 低音 · <code>1&apos;</code> 高音 ·{' '}
                    <code>#4</code>/<code>b7.</code> 升降 · <code>3/</code> 半拍 · <code>-</code> 延1拍 ·{' '}
                    <code>0</code> 休止 · <code>|</code> 小节线
                  </div>
                  {parsedPreview.errors.length > 0 && (
                    <div className="rounded-xl px-3 py-2 text-xs font-semibold" style={{ backgroundColor: 'var(--draw-bg)', color: 'var(--draw-color)' }}>
                      格式提示：{parsedPreview.errors.slice(0, 3).join('；')}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handlePreviewDraft}
                    disabled={parsedPreview.tokens.length === 0}
                    className="studio-inset inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> 试听前段
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSave(false)}
                      disabled={parsedPreview.tokens.length === 0}
                      className="studio-inset rounded-full px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40"
                    >
                      保存
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSave(true)}
                      disabled={parsedPreview.tokens.length === 0}
                      className="btn-primary rounded-full px-5 py-2 text-xs font-bold cursor-pointer disabled:opacity-40"
                    >
                      保存并去吹
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  在电脑或手机记事本里新建一个 <code>.txt</code> 文件，按下面格式写好就能直接导入成互动曲谱：
                </p>

                <div className="relative rounded-2xl p-3.5 font-mono text-xs leading-relaxed" style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
                  <pre className="whitespace-pre-wrap">{SAMPLE_TXT_CONTENT}</pre>
                  <button
                    type="button"
                    onClick={handleCopySampleTxt}
                    className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-sans font-bold cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-card)', color: 'var(--accent-text)', border: '1px solid var(--border-color)' }}
                  >
                    <Copy className="h-3 w-3" /> {copiedSample ? '已复制' : '复制模板'}
                  </button>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" /> 选择本地 .txt 文件导入
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Paginated 1-Screen Content Deck (ZERO Vertical Scrollbar — Click to Flip Pages!) */}
      <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5">
      {category === 'scales' ? (
        <div className={`sm:flex-1 sm:min-h-0 grid gap-2 sm:gap-2.5 ${gridColsClass} ${gridRowsClass}`}>
          {pagedScales.map((k) => (
            <div key={k.id} className="liquid-glass rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between gap-1.5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-music-serif text-base font-bold">{k.name}</span>
                    <span
                      className="rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold"
                      style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
                    >
                      {k.shortLabel}
                    </span>
                  </div>
                  {k.recommended && (
                    <span
                      className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                    >
                      <Sparkles className="h-2.5 w-2.5" /> 推荐
                    </span>
                  )}
                </div>
                <div className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--slide-color)' }}>
                  {k.accidentalsText}
                </div>
                <div className="studio-inset mt-2 rounded-xl px-2.5 py-1.5 font-mono text-xs font-bold">
                  {k.scaleNotes}
                </div>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-color)' }}>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    k.scaleMidis.forEach((m, i) =>
                      window.setTimeout(() => audioEngine.playNote(m, 0.34), i * 260)
                    );
                  }}
                  className="studio-inset inline-flex flex-1 items-center justify-center gap-1 rounded-full py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" /> 试听
                </button>
                <button
                  type="button"
                  onClick={() => onSelectSong(buildMajorScaleSong(k))}
                  className="btn-primary inline-flex flex-1 items-center justify-center gap-1 rounded-full py-1.5 text-xs font-bold cursor-pointer"
                >
                  <Play className="h-3 w-3" /> 跟吹
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : filteredSongs.length === 0 ? (
        <div className="liquid-glass rounded-3xl p-10 text-center space-y-2 my-auto">
          <p className="text-sm font-bold">
            {category === 'mastered'
              ? '还没有标记学会的曲目'
              : category === 'custom'
                ? '本地曲库暂无曲谱'
                : '没有找到匹配的曲目'}
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {category === 'mastered'
              ? '吹会任意一首后点击卡片上的「已学会」即可收藏。'
              : '点击上方「写谱」或「导入」把你喜欢的歌装进本机浏览器。'}
          </p>
        </div>
      ) : (
        <div className={`sm:flex-1 sm:min-h-0 grid gap-2 sm:gap-2.5 ${gridColsClass} ${gridRowsClass}`}>
          {pagedSongs.map((song) => {
            const isActive = song.id === activeSongId;
            const isMastered = masteredSongIds.includes(song.id);
            const cover = CATEGORY_COVER[song.category];
            return (
              <div
                key={song.id}
                className="liquid-glass group rounded-2xl p-2.5 sm:p-3 flex items-center gap-2.5 sm:gap-3 transition-all hover:-translate-y-0.5"
                style={{
                  borderColor: isActive ? 'var(--accent)' : 'var(--border-color)',
                }}
              >
                {/* Album Cover Tile */}
                <button
                  type="button"
                  onClick={() => onSelectSong(song)}
                  className="relative flex h-14 w-12 lg:h-16 lg:w-14 shrink-0 flex-col items-center justify-center rounded-xl text-amber-100 shadow-md overflow-hidden cursor-pointer transition-transform group-hover:scale-[1.03]"
                  style={{
                    background: cover.bg,
                    border: '1px solid rgba(226, 198, 150, 0.25)',
                  }}
                  title={`演奏 ${song.title}`}
                >
                  <span className="text-[8px] font-semibold tracking-wider opacity-70">
                    {cover.label}
                  </span>
                  <span className="font-music-serif text-base lg:text-lg font-bold leading-tight text-amber-200">
                    {song.keyName || 'C'}
                  </span>
                  <span className="text-[8px] opacity-75 tabular-nums">
                    {song.timeSignature}
                  </span>
                </button>

                {/* Editorial Song Info (compact natural flow — never leaves giant inner gap on desktop!) */}
                <div className="min-w-0 flex-1 flex flex-col justify-center gap-1">
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <h3
                        onClick={() => onSelectSong(song)}
                        className="font-music-serif text-xs sm:text-sm font-bold tracking-wide truncate cursor-pointer hover:underline"
                      >
                        {song.title}
                      </h3>
                      {song.year && (
                        <span
                          className="shrink-0 rounded px-1 py-0.5 text-[9px] font-medium tabular-nums"
                          style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
                        >
                          {song.year}
                        </span>
                      )}
                    </div>

                    {song.composer && (
                      <p className="text-[10px] lg:text-[11px] truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {song.composer} · {song.bpm} BPM
                      </p>
                    )}

                    {(song.story || song.subtitle) && (
                      <p
                        className="text-[10px] lg:text-[11px] line-clamp-1 lg:line-clamp-2 mt-0.5 leading-snug"
                        style={{ color: 'var(--text-secondary)', opacity: 0.88 }}
                      >
                        {song.story || song.subtitle}
                      </p>
                    )}
                  </div>

                  <div className="mt-1 flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectSong(song)}
                        className="btn-primary inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold cursor-pointer whitespace-nowrap"
                      >
                        <Play className="h-2.5 w-2.5" /> 演奏
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleMastered(song.id)}
                        className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                        style={{
                          backgroundColor: isMastered ? 'var(--success-bg)' : 'var(--bg-elevated)',
                          color: isMastered ? 'var(--success-color)' : 'var(--text-muted)',
                          border: `1px solid ${isMastered ? 'var(--success-color)' : 'var(--border-color)'}`,
                        }}
                      >
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        <span>{isMastered ? '已会' : '打卡'}</span>
                      </button>
                      <span className="hidden xl:inline text-[10px] font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {song.bpm}
                      </span>
                    </div>

                    {song.isCustom && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditSong(song)}
                          title="编辑"
                          className="rounded-lg p-1.5 cursor-pointer hover:opacity-75"
                          style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCustomSong(song.id)}
                          title="删除"
                          className="rounded-lg p-1.5 cursor-pointer hover:opacity-75"
                          style={{ backgroundColor: 'var(--draw-bg)', color: 'var(--draw-color)' }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Clean Click-to-Switch Pagination Bar (Replaces Scrollbar!) */}
      <div className="flex items-center justify-between gap-2 pt-1 shrink-0">
        <div className="hidden sm:flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--success-color)' }} />
          <span>内置曲目均为公版无版权作品</span>
        </div>

        <div className="mx-auto sm:mx-0 inline-flex items-center gap-1.5 rounded-full px-2 py-1" style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)' }}>
          <button
            type="button"
            disabled={safePage <= 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold cursor-pointer disabled:opacity-35"
            style={{ backgroundColor: 'var(--bg-elevated)' }}
          >
            <ChevronLeft className="h-3.5 w-3.5" /> 上一页
          </button>
          <span className="px-2.5 text-xs font-bold tabular-nums" style={{ color: 'var(--accent-text)' }}>
            {safePage + 1} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold cursor-pointer disabled:opacity-35"
            style={{ backgroundColor: 'var(--bg-elevated)' }}
          >
            下一页 <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      </div>
    </div>
  );
};

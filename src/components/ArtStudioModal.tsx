import React, { useRef, useState } from 'react';
import {
  ART_SLOTS,
  ArtCategory,
  ArtSlotMeta,
  processImageFileForSlot,
  resolveAssetUrl,
  useArtStore,
} from '../engine/artAssets';
import {
  Check,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Palette,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';

interface ArtStudioModalProps {
  open: boolean;
  onClose: () => void;
}

const CATEGORY_TABS: { id: ArtCategory; label: string }[] = [
  { id: 'characters', label: '角色与怪兽 (5)' },
  { id: 'icons', label: '导航与图标 (8)' },
  { id: 'scenes', label: '场景背景与头像 (4)' },
];

export const ArtStudioModal: React.FC<ArtStudioModalProps> = ({ open, onClose }) => {
  const { overrides, manifest, setOverride, clearOverride, clearAllOverrides } = useArtStore();
  const [activeCat, setActiveCat] = useState<ArtCategory>('characters');
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingSlotRef = useRef<ArtSlotMeta | null>(null);

  if (!open) return null;

  const visibleSlots = ART_SLOTS.filter((s) => s.category === activeCat);
  const overrideCount = Object.keys(overrides).length;

  const handleFileForSlot = async (file: File, meta: ArtSlotMeta) => {
    setNotice(null);
    try {
      const dataUrl = await processImageFileForSlot(file, meta);
      const ok = setOverride(meta.id, dataUrl);
      if (!ok) {
        setNotice('本地浏览器预览空间快满啦，建议把旧预览图清一下或直接去 Pages CMS 上传原图！');
      } else {
        setNotice(`✓ 「${meta.label}」已实时替换生效！关掉弹窗就能直接看到上屏效果`);
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '图片处理失败，请换一张 PNG/JPG/WebP/GIF');
    }
  };

  const triggerPick = (meta: ArtSlotMeta) => {
    pendingSlotRef.current = meta;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleDownloadSlotImage = (meta: ArtSlotMeta, dataUrl: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = meta.fileName;
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="美术素材可视化工坊"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && pendingSlotRef.current) {
            void handleFileForSlot(f, pendingSlotRef.current);
          }
        }}
      />

      <div
        className="w-full sm:max-w-3xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 space-y-3 animate-pop-in"
        style={{
          backgroundColor: 'var(--bg-card-solid)',
          border: '1px solid var(--border-strong)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.5)',
          color: 'var(--text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
              style={{ background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 55%, #38bdf8 100%)' }}
            >
              <Palette className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                🎨 美术素材可视化工坊 · 拖图实时预览
              </h2>
              <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                本地拖图秒看上屏效果；定稿后点右侧去 Pages CMS 网页后台上传，2 分钟自动同步全网 & 离线 APK！
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href="https://app.pagescms.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold"
              title="打开 Pages CMS 免费网页后台，用 GitHub 账号登录后即可在线上传定稿图片与修改公告"
            >
              <Sparkles className="h-3 w-3" />
              <span>打开 Pages CMS 后台</span>
              <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full cursor-pointer hover:opacity-75"
              style={{ backgroundColor: 'var(--bg-elevated)' }}
              aria-label="关闭美术工坊"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Category Switcher + Reset All */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {CATEGORY_TABS.map((tab) => {
              const active = activeCat === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveCat(tab.id)}
                  className="rounded-full px-3 py-1 text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                  style={{
                    background: active ? 'var(--accent-grad)' : 'var(--bg-elevated)',
                    color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                    border: `1px solid ${active ? 'transparent' : 'var(--border-color)'}`,
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {overrideCount > 0 && (
            <button
              type="button"
              onClick={() => {
                clearAllOverrides();
                setNotice('已还原全部本地预览图为默认素材');
              }}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--draw-bg)', color: 'var(--draw-color)' }}
            >
              <RotateCcw className="h-3 w-3" /> 还原全部预览 ({overrideCount})
            </button>
          )}
        </div>

        {notice && (
          <div
            className="rounded-xl px-3 py-1.5 text-xs font-semibold shrink-0 flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success-color)' }}
          >
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* Art Slot Cards Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto slim-scroll grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pr-0.5 content-start">
          {visibleSlots.map((meta) => {
            const overrideUrl = overrides[meta.id];
            const publishedUrl = resolveAssetUrl(manifest[meta.id]);
            const previewUrl = overrideUrl || publishedUrl;
            const isDragging = dragOverSlot === meta.id;

            return (
              <div
                key={meta.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverSlot(meta.id);
                }}
                onDragLeave={() => setDragOverSlot(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverSlot(null);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handleFileForSlot(f, meta);
                }}
                className="rounded-2xl p-3 flex flex-col justify-between gap-2 transition-all"
                style={{
                  backgroundColor: isDragging ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  border: `1.5px ${isDragging ? 'dashed var(--accent)' : overrideUrl ? 'solid var(--success-color)' : 'solid var(--border-color)'}`,
                }}
              >
                <div className="flex items-start gap-2.5">
                  {/* Live Thumbnail Box */}
                  <button
                    type="button"
                    onClick={() => triggerPick(meta)}
                    className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-xl overflow-hidden cursor-pointer group"
                    style={{
                      backgroundColor: 'var(--bg-card-solid)',
                      border: '1px solid var(--border-strong)',
                    }}
                    title="点击选择图片或直接把画拖进来"
                  >
                    {previewUrl ? (
                      <img src={previewUrl} alt={meta.label} className="h-full w-full object-contain p-0.5" />
                    ) : (
                      <ImageIcon className="h-5 w-5 opacity-40 group-hover:opacity-80 transition-opacity" />
                    )}
                    {overrideUrl && (
                      <span
                        className="absolute bottom-0 inset-x-0 text-[8px] font-extrabold text-center text-white py-0.5"
                        style={{ backgroundColor: 'rgba(16,185,129,0.9)' }}
                      >
                        预览中
                      </span>
                    )}
                  </button>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-xs font-extrabold truncate">{meta.label}</div>
                    <div className="text-[10px] font-mono" style={{ color: 'var(--accent-text)' }}>
                      {meta.recommendedSize}
                    </div>
                    <p className="text-[10px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                      {meta.tip}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-1 border-t" style={{ borderColor: 'var(--border-color)' }}>
                  <button
                    type="button"
                    onClick={() => triggerPick(meta)}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-bold cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-card-solid)', border: '1px solid var(--border-strong)' }}
                  >
                    <Upload className="h-3 w-3" /> {previewUrl ? '更换图片' : '选图 / 拖入'}
                  </button>
                  {overrideUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDownloadSlotImage(meta, overrideUrl)}
                        className="inline-flex items-center justify-center rounded-xl px-2 py-1.5 text-[11px] font-bold cursor-pointer"
                        style={{ backgroundColor: 'var(--blow-bg)', color: 'var(--blow-color)' }}
                        title={`下载重命名好的 ${meta.fileName} 以便上传到后台`}
                      >
                        <Download className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => clearOverride(meta.id)}
                        className="inline-flex items-center justify-center rounded-xl px-2 py-1.5 text-[11px] font-bold cursor-pointer"
                        style={{ backgroundColor: 'var(--draw-bg)', color: 'var(--draw-color)' }}
                        title="还原默认图标"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Plain-Chinese 3-Step Publishing Guide */}
        <div
          className="rounded-2xl px-3.5 py-2 text-[11px] leading-snug shrink-0 flex flex-wrap items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}
        >
          <span>
            <strong style={{ color: 'var(--accent-text)' }}>怎么永久发布到所有人的手机和 APK？</strong>
            ① 在这里拖图看效果 → ② 点上方「打开 Pages CMS 后台」用 GitHub 登录 → ③ 选「🎨 美术立绘与图标替换」上传保存，2 分钟自动生效！
          </span>
        </div>
      </div>
    </div>
  );
};

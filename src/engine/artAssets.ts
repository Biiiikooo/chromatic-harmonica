import { useEffect, useState } from 'react';
import { Song } from '../types';
import { ANTI_RESALE_NOTICE, AUTHOR_ANNOUNCEMENT, AUTHOR_PROFILE } from '../data/about';

export type ArtSlotId =
  | 'heroCat'
  | 'bossSlime'
  | 'bossGolem'
  | 'bossDragon'
  | 'bossLord'
  | 'navPractice'
  | 'navLibrary'
  | 'navHome'
  | 'navQuests'
  | 'navTheory'
  | 'navSettings'
  | 'iconArcade'
  | 'vinylCover'
  | 'authorAvatar'
  | 'bgHome'
  | 'bgBattle'
  | 'bgRhythm';

export type ArtCategory = 'characters' | 'icons' | 'scenes';

export interface ArtSlotMeta {
  id: ArtSlotId;
  label: string;
  category: ArtCategory;
  recommendedSize: string;
  fileName: string;
  tip: string;
  maxDim: number;
  preserveAlpha: boolean;
}

export const ART_SLOTS: ArtSlotMeta[] = [
  // Characters & Monsters
  {
    id: 'heroCat',
    label: '主角 · 口琴勇者',
    category: 'characters',
    recommendedSize: '256×256 透明底',
    fileName: 'hero-cat.png',
    tip: '打怪舞台左侧主角立绘（支持 PNG / WebP / 动图 GIF）',
    maxDim: 360,
    preserveAlpha: true,
  },
  {
    id: 'bossSlime',
    label: '1层 · 果冻史莱姆王',
    category: 'characters',
    recommendedSize: '256×256 透明底',
    fileName: 'boss-slime.png',
    tip: '史莱姆草原 Boss 立绘',
    maxDim: 360,
    preserveAlpha: true,
  },
  {
    id: 'bossGolem',
    label: '2层 · 半音黑铁傀儡',
    category: 'characters',
    recommendedSize: '256×256 透明底',
    fileName: 'boss-golem.png',
    tip: '护盾地牢 Boss 立绘',
    maxDim: 360,
    preserveAlpha: true,
  },
  {
    id: 'bossDragon',
    label: '3层 · 疾风音翼飞龙',
    category: 'characters',
    recommendedSize: '256×256 透明底',
    fileName: 'boss-dragon.png',
    tip: '跨区峡谷 Boss 立绘',
    maxDim: 360,
    preserveAlpha: true,
  },
  {
    id: 'bossLord',
    label: '4层 · 节拍暗金魔王',
    category: 'characters',
    recommendedSize: '256×256 透明底',
    fileName: 'boss-lord.png',
    tip: '魔王塔终极 Boss 立绘',
    maxDim: 360,
    preserveAlpha: true,
  },

  // Navigation & UI Icons
  {
    id: 'navPractice',
    label: '导航 · 练琴图标',
    category: 'icons',
    recommendedSize: '128×128 透明底',
    fileName: 'nav-practice.png',
    tip: '左侧导航栏「练琴」自定义图标',
    maxDim: 192,
    preserveAlpha: true,
  },
  {
    id: 'navLibrary',
    label: '导航 · 曲库图标',
    category: 'icons',
    recommendedSize: '128×128 透明底',
    fileName: 'nav-library.png',
    tip: '左侧导航栏「曲库」自定义图标',
    maxDim: 192,
    preserveAlpha: true,
  },
  {
    id: 'navHome',
    label: '导航 · 主页图标',
    category: 'icons',
    recommendedSize: '128×128 透明底',
    fileName: 'nav-home.png',
    tip: '左侧导航栏「主页」自定义图标',
    maxDim: 192,
    preserveAlpha: true,
  },
  {
    id: 'navQuests',
    label: '导航 · 学院图标',
    category: 'icons',
    recommendedSize: '128×128 透明底',
    fileName: 'nav-quests.png',
    tip: '左侧导航栏「学院」自定义图标',
    maxDim: 192,
    preserveAlpha: true,
  },
  {
    id: 'navTheory',
    label: '导航 · 指南图标',
    category: 'icons',
    recommendedSize: '128×128 透明底',
    fileName: 'nav-theory.png',
    tip: '左侧导航栏「指南」自定义图标',
    maxDim: 192,
    preserveAlpha: true,
  },
  {
    id: 'navSettings',
    label: '导航 · 设置图标',
    category: 'icons',
    recommendedSize: '128×128 透明底',
    fileName: 'nav-settings.png',
    tip: '左侧导航栏「设置」自定义图标',
    maxDim: 192,
    preserveAlpha: true,
  },
  {
    id: 'iconArcade',
    label: '主页 · 街机厅图标',
    category: 'icons',
    recommendedSize: '128×128 透明底',
    fileName: 'icon-arcade.png',
    tip: '主页右下角「街机厅」入口图标',
    maxDim: 192,
    preserveAlpha: true,
  },
  {
    id: 'vinylCover',
    label: '主页 · 黑胶唱片封面',
    category: 'icons',
    recommendedSize: '256×256 方形图',
    fileName: 'vinyl-cover.png',
    tip: '主页旋转唱片中间的专辑封面（自动裁圆）',
    maxDim: 320,
    preserveAlpha: true,
  },

  // Scenes & Brand
  {
    id: 'authorAvatar',
    label: '个人 · 作者头像',
    category: 'scenes',
    recommendedSize: '256×256 方形图',
    fileName: 'author-avatar.png',
    tip: '展示在「作者公告 / 关于我」卡片里的头像',
    maxDim: 320,
    preserveAlpha: true,
  },
  {
    id: 'bgHome',
    label: '场景 · 主页全局背景',
    category: 'scenes',
    recommendedSize: '1600×900 横图',
    fileName: 'bg-home.webp',
    tip: '整个应用的氛围背景图（自动叠加柔和暗罩保证字清）',
    maxDim: 1280,
    preserveAlpha: false,
  },
  {
    id: 'bgBattle',
    label: '场景 · 打怪舞台背景',
    category: 'scenes',
    recommendedSize: '1200×420 横图',
    fileName: 'bg-battle.webp',
    tip: '音浪打怪战斗舞台的自定义场景插画',
    maxDim: 1080,
    preserveAlpha: false,
  },
  {
    id: 'bgRhythm',
    label: '场景 · 音符瀑布背景',
    category: 'scenes',
    recommendedSize: '1200×420 横图',
    fileName: 'bg-rhythm.webp',
    tip: '音符瀑布节奏音游的自定义轨道背景',
    maxDim: 1080,
    preserveAlpha: false,
  },
];

export interface LiveSiteConfig {
  authorId: string;
  tagline: string;
  websiteUrl: string;
  websiteLabel: string;
  githubUrl: string;
  githubHandle: string;
  bilibiliUrl: string;
  bilibiliLabel: string;
  announcementHeadline: string;
  announcementBody: string;
  announcementFeedbackBtn: string;
  antiResaleHeadline: string;
  antiResaleSummary: string;
}

const DEFAULT_SITE_CONFIG: LiveSiteConfig = {
  authorId: AUTHOR_PROFILE.id,
  tagline: AUTHOR_PROFILE.tagline,
  websiteUrl: AUTHOR_PROFILE.websiteUrl,
  websiteLabel: AUTHOR_PROFILE.websiteLabel,
  githubUrl: AUTHOR_PROFILE.githubUrl,
  githubHandle: AUTHOR_PROFILE.githubHandle,
  bilibiliUrl: AUTHOR_PROFILE.bilibiliUrl,
  bilibiliLabel: AUTHOR_PROFILE.bilibiliLabel,
  announcementHeadline: AUTHOR_ANNOUNCEMENT.headline,
  announcementBody: AUTHOR_ANNOUNCEMENT.body,
  announcementFeedbackBtn: AUTHOR_ANNOUNCEMENT.feedbackBtn,
  antiResaleHeadline: ANTI_RESALE_NOTICE.headline,
  antiResaleSummary: ANTI_RESALE_NOTICE.summary,
};

const OVERRIDES_KEY = 'harmonica_art_overrides_v1';

interface ArtStoreState {
  overrides: Partial<Record<ArtSlotId, string>>;
  manifest: Partial<Record<ArtSlotId, string>>;
  siteConfig: LiveSiteConfig;
  cmsSongs: Song[];
  loaded: boolean;
}

function readStoredOverrides(): Partial<Record<ArtSlotId, string>> {
  try {
    const raw = window.localStorage.getItem(OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

let store: ArtStoreState = {
  overrides: typeof window !== 'undefined' ? readStoredOverrides() : {},
  manifest: {},
  siteConfig: DEFAULT_SITE_CONFIG,
  cmsSongs: [],
  loaded: false,
};

const listeners = new Set<() => void>();
let bootStarted = false;

function emit() {
  listeners.forEach((fn) => fn());
}

function getBaseUrl(): string {
  const raw = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || './';
  return raw.replace(/\/+$/, '/');
}

export function resolveAssetUrl(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:') || /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `${getBaseUrl()}${trimmed.replace(/^\/+/, '')}`;
}

export function getResolvedArtUrl(slot: ArtSlotId): string | null {
  return resolveAssetUrl(store.overrides[slot]) || resolveAssetUrl(store.manifest[slot]);
}

async function fetchJsonSafe<T>(relPath: string): Promise<T | null> {
  try {
    const resp = await fetch(`${getBaseUrl()}${relPath}`, { cache: 'no-cache' });
    if (!resp.ok) return null;
    return (await resp.json()) as T;
  } catch {
    return null;
  }
}

export function bootCmsContent(): void {
  if (bootStarted || typeof window === 'undefined') return;
  bootStarted = true;

  void Promise.all([
    fetchJsonSafe<Partial<Record<ArtSlotId, string>>>('content/art-manifest.json'),
    fetchJsonSafe<Partial<LiveSiteConfig>>('content/site-config.json'),
    fetchJsonSafe<{ songs?: Partial<Song>[] }>('content/extra-songs.json'),
  ]).then(([manifest, cfg, extraSongs]) => {
    const cleanSongs: Song[] = [];
    if (extraSongs && Array.isArray(extraSongs.songs)) {
      extraSongs.songs.forEach((s, idx) => {
        if (!s || !s.title || !s.notation) return;
        const validCategories = ['beginner', 'festival', 'classic', 'upbeat', 'advanced', 'exercise'] as const;
        const cat = validCategories.includes(s.category as (typeof validCategories)[number])
          ? (s.category as Song['category'])
          : 'classic';
        const diff = Math.min(5, Math.max(1, Number(s.difficulty) || 2)) as 1 | 2 | 3 | 4 | 5;
        cleanSongs.push({
          id: s.id || `cms-song-${idx + 1}`,
          title: String(s.title),
          composer: s.composer ? String(s.composer) : undefined,
          category: cat,
          difficulty: diff,
          bpm: Math.min(200, Math.max(40, Number(s.bpm) || 96)),
          timeSignature: s.timeSignature === '3/4' || s.timeSignature === '2/4' ? s.timeSignature : '4/4',
          notation: String(s.notation),
          story: s.story ? String(s.story) : undefined,
        });
      });
    }

    store = {
      ...store,
      manifest: manifest && typeof manifest === 'object' ? manifest : store.manifest,
      siteConfig: cfg && typeof cfg === 'object' ? { ...DEFAULT_SITE_CONFIG, ...cfg } : store.siteConfig,
      cmsSongs: cleanSongs,
      loaded: true,
    };
    emit();
  });
}

export function setArtOverride(slot: ArtSlotId, dataUrl: string): boolean {
  const nextOverrides = { ...store.overrides, [slot]: dataUrl };
  try {
    window.localStorage.setItem(OVERRIDES_KEY, JSON.stringify(nextOverrides));
    store = { ...store, overrides: nextOverrides };
    emit();
    return true;
  } catch {
    return false;
  }
}

export function clearArtOverride(slot: ArtSlotId): void {
  const nextOverrides = { ...store.overrides };
  delete nextOverrides[slot];
  try {
    window.localStorage.setItem(OVERRIDES_KEY, JSON.stringify(nextOverrides));
  } catch {
    // ignore storage errors
  }
  store = { ...store, overrides: nextOverrides };
  emit();
}

export function clearAllArtOverrides(): void {
  try {
    window.localStorage.removeItem(OVERRIDES_KEY);
  } catch {
    // ignore
  }
  store = { ...store, overrides: {} };
  emit();
}

/**
 * Compresses an uploaded image file for safe live localStorage preview.
 * Preserves GIF animation directly; preserves alpha transparency on PNG/WebP icons & sprites.
 */
export async function processImageFileForSlot(file: File, meta: ArtSlotMeta): Promise<string> {
  // Keep animated GIFs intact as-is if <= 1.2 MB
  if (file.type === 'image/gif' && file.size <= 1_200_000) {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('读取图片失败'));
      reader.readAsDataURL(file);
    });
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('无法解析这张图片，请使用 PNG / JPG / WebP / GIF'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, meta.maxDim / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('画布初始化失败');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);

    if (meta.preserveAlpha) {
      return canvas.toDataURL('image/webp', 0.9);
    }
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function useArtStore() {
  const [snap, setSnap] = useState<ArtStoreState>(store);

  useEffect(() => {
    bootCmsContent();
    const onChange = () => setSnap({ ...store });
    listeners.add(onChange);
    // Sync immediately in case boot resolved before effect ran
    setSnap({ ...store });
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  return {
    ...snap,
    setOverride: setArtOverride,
    clearOverride: clearArtOverride,
    clearAllOverrides: clearAllArtOverrides,
  };
}

export function useArtUrl(slot: ArtSlotId): string | null {
  const snap = useArtStore();
  return resolveAssetUrl(snap.overrides[slot]) || resolveAssetUrl(snap.manifest[slot]);
}

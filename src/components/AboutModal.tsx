import React from 'react';
import { ANTI_RESALE_NOTICE, AUTHOR_PROFILE } from '../data/about';
import { useArtStore } from '../engine/artAssets';
import { CustomArtImg } from './CustomArtImg';
import { ExternalLink, Github, Globe, Megaphone, ShieldAlert, Tv, X } from 'lucide-react';

interface AboutAuthorCardProps {
  compact?: boolean;
}

export const AboutAuthorCard: React.FC<AboutAuthorCardProps> = ({ compact = false }) => {
  const { siteConfig } = useArtStore();
  const links: {
    label: string;
    sub: string;
    url: string;
    icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  }[] = [
    {
      label: '个人网站',
      sub: siteConfig.websiteLabel,
      url: siteConfig.websiteUrl,
      icon: Globe,
    },
    {
      label: 'GitHub 开源仓库',
      sub: siteConfig.githubHandle,
      url: siteConfig.githubUrl,
      icon: Github,
    },
    ...(siteConfig.bilibiliUrl
      ? [
          {
            label: siteConfig.bilibiliLabel,
            sub: siteConfig.authorId,
            url: siteConfig.bilibiliUrl,
            icon: Tv,
          },
        ]
      : []),
  ];

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
      {/* Author's Warm Honest Announcement ("叠甲公告") */}
      <div
        className="rounded-2xl p-3.5 space-y-2"
        style={{
          backgroundColor: 'var(--accent-soft)',
          border: '1px solid var(--accent)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold" style={{ color: 'var(--accent-text)' }}>
            <Megaphone className="h-4 w-4 shrink-0" />
            <span>{siteConfig.announcementHeadline}</span>
          </div>
          {siteConfig.bilibiliUrl && (
            <a
              href={siteConfig.bilibiliUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold"
            >
              <Tv className="h-3 w-3 shrink-0" />
              <span>{siteConfig.announcementFeedbackBtn}</span>
              <ExternalLink className="h-2.5 w-2.5 shrink-0" />
            </a>
          )}
        </div>
        <p className="text-[11px] sm:text-xs leading-relaxed font-medium" style={{ color: 'var(--text-primary)' }}>
          {siteConfig.announcementBody}
        </p>
      </div>

      {/* Author Identity & Official Links */}
      <div
        className="rounded-2xl p-3.5 space-y-2.5"
        style={{ backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <CustomArtImg
              slot="authorAvatar"
              alt={siteConfig.authorId}
              className="h-10 w-10 rounded-full object-cover shrink-0 border"
              style={{ borderColor: 'var(--accent)' }}
              fallback={null}
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-music-serif text-sm sm:text-base font-bold">
                  {siteConfig.authorId}
                </span>
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  {AUTHOR_PROFILE.appVersion}
                </span>
              </div>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {siteConfig.tagline} · 独立制作与开源维护
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.url}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-card-solid)',
                  border: '1px solid var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>{item.label}</span>
                <span className="text-[10px] opacity-65">{item.sub}</span>
                <ExternalLink className="h-3 w-3 opacity-50 shrink-0" />
              </a>
            );
          })}
        </div>
      </div>

      {/* Anti-Resale & Legal Disclaimer */}
      <div
        className="rounded-2xl p-3.5 space-y-2"
        style={{
          backgroundColor: 'var(--slide-bg)',
          border: '1px solid var(--slide-color)',
        }}
      >
        <div className="flex items-center gap-1.5 text-xs font-extrabold" style={{ color: 'var(--slide-color)' }}>
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{siteConfig.antiResaleHeadline}</span>
        </div>
        <p className="text-[11px] sm:text-xs leading-relaxed font-medium" style={{ color: 'var(--text-primary)' }}>
          {siteConfig.antiResaleSummary}
        </p>
        <ul className="space-y-1 pt-1 border-t text-[11px] leading-relaxed" style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}>
          {ANTI_RESALE_NOTICE.clauses.map((clause, i) => (
            <li key={i}>• {clause}</li>
          ))}
        </ul>
      </div>
    </div>
  );
};

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  firstLaunch?: boolean;
}

export const AboutModal: React.FC<AboutModalProps> = ({ open, onClose, firstLaunch = false }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="作者公告与免责声明"
    >
      <div
        className="w-full sm:max-w-xl max-h-[90dvh] overflow-y-auto slim-scroll rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 space-y-3.5 animate-pop-in"
        style={{
          backgroundColor: 'var(--bg-card-solid)',
          border: '1px solid var(--border-strong)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.4)',
          color: 'var(--text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight">作者公告 · 免费开源与免责声明</h2>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
              半音阶音乐厅 · 12孔半音阶口琴互动跟练工具
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full cursor-pointer hover:opacity-75"
            style={{ backgroundColor: 'var(--bg-elevated)' }}
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <AboutAuthorCard />

        {firstLaunch && (
          <div className="pt-1 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="btn-primary w-full sm:w-auto rounded-full px-6 py-2 text-xs font-extrabold cursor-pointer"
            >
              我知道啦，开始练琴 🎵
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

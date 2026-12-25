import { useEffect, useState } from 'react';

export type ViewportTier =
  | 'phone-portrait'
  | 'phone-landscape'
  | 'tablet-portrait'
  | 'tablet-landscape'
  | 'desktop';

export interface ViewportInfo {
  width: number;
  height: number;
  isLandscape: boolean;
  tier: ViewportTier;
}

function measureViewport(): ViewportInfo {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 768, isLandscape: true, tier: 'desktop' };
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  const isLandscape = width >= height;

  let tier: ViewportTier;
  if (width < 640 && !isLandscape) {
    tier = 'phone-portrait';
  } else if (isLandscape && height <= 540) {
    tier = 'phone-landscape';
  } else if (!isLandscape && width >= 640) {
    tier = 'tablet-portrait';
  } else if (width < 1240 || height < 680) {
    tier = 'tablet-landscape';
  } else {
    tier = 'desktop';
  }

  return { width, height, isLandscape, tier };
}

/**
 * Live fluid viewport detector covering:
 * - Phone Portrait (e.g. 390x844)
 * - Phone Landscape (e.g. 667x375, 800x360, 844x390, 915x412)
 * - Tablet Portrait (e.g. iPad 768x1024, 820x1180)
 * - Tablet Landscape (e.g. iPad 1024x768, 1180x820)
 * - Desktop / Ultrawide (e.g. 1366x768, 1920x1080, 2560x1440)
 */
export function useViewportSize(): ViewportInfo {
  const [info, setInfo] = useState<ViewportInfo>(measureViewport);

  useEffect(() => {
    let raf = 0;
    const onResize = () => {
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(() => {
        setInfo((prev) => {
          const next = measureViewport();
          if (
            prev.width === next.width &&
            prev.height === next.height &&
            prev.tier === next.tier
          ) {
            return prev;
          }
          return next;
        });
      });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return info;
}

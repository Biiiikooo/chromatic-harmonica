import React, { useEffect, useState } from 'react';
import { ArtSlotId, useArtUrl } from '../engine/artAssets';

interface CustomArtImgProps {
  slot: ArtSlotId;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  fallback: React.ReactNode;
}

/**
 * Renders the user's custom artwork for `slot` (either live Studio drag-drop preview
 * or published Pages CMS `/art/...` asset), automatically falling back to `fallback`
 * if the slot is empty or fails to load — zero broken image icons ever!
 */
export const CustomArtImg: React.FC<CustomArtImgProps> = ({
  slot,
  alt,
  className = 'h-full w-full object-contain',
  style,
  fallback,
}) => {
  const url = useArtUrl(slot);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  if (!url || failed) {
    return <>{fallback}</>;
  }

  return (
    <img
      src={url}
      alt={alt}
      className={className}
      style={style}
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
};

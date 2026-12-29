import { cx, MapCover } from '@haruhimemoe/ui';
import { useState } from 'react';
import { mapPicture } from '../images.js';
import { openPicture } from '../store.js';

// Capa do mapa. Se o osu! não tiver a imagem, mostra a nota musical do kit.
export function Cover({ setId, size, className }) {
  const [missing, setMissing] = useState(false);
  return (
    <MapCover
      beatmapsetId={missing || !setId ? null : setId}
      size={size}
      className={className}
      onError={() => setMissing(true)}
    />
  );
}

// Uma imagem que abre no cartão 3D ao ser clicada.
export function PictureButton({ picture, className, children }) {
  return (
    <button
      type="button" aria-label={`View the cover of ${picture.title}`} className={cx('block shrink-0 cursor-zoom-in overflow-hidden', className)}
      onClick={(e) => openPicture(picture, e.currentTarget.getBoundingClientRect())}
    >
      {children}
    </button>
  );
}

export function SongCover({ song, size, className }) {
  if (!song.setId) return <Cover size={size} className={className} />;
  return (
    <PictureButton picture={mapPicture(song)} className={className}>
      <Cover setId={song.setId} size={size} className="size-full rounded-none" />
    </PictureButton>
  );
}

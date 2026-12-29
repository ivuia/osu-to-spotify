import { cx } from '@haruhimemoe/ui';
import { albumImage } from '../images.js';

// A capa que o Spotify monta para uma playlist: as quatro primeiras capas diferentes.
export function Mosaic({ tracks, large = false, className }) {
  const images = [...new Set(tracks.map((t) => t.image).filter(Boolean))].slice(0, 4);
  const tiles = images.length === 4 ? images : images.slice(0, 1);
  return (
    <div aria-hidden="true" className={cx('grid shrink-0 overflow-hidden rounded-md bg-b3', tiles.length === 4 && 'grid-cols-2 grid-rows-2', className)}>
      {tiles.map((url) => (
        <img key={url} src={large ? albumImage(url, 300) : url} alt="" className="size-full object-cover" onError={(e) => { if (e.target.src !== url) e.target.src = url; }} />
      ))}
    </div>
  );
}

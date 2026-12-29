import { cx } from '@haruhimemoe/ui';
import { Line } from './Line.jsx';

// O nome da música abre a página do mapa no osu!. O link só tem a largura do texto:
// na lista, clicar ao lado dele continua marcando a música.
export function MapTitle({ song, className }) {
  const name = song.titleUnicode || song.title;
  if (!song.setId) return <span className={cx('block truncate font-bold', className)} title={name}>{song.title}</span>;
  return (
    <a
      href={`https://osu.ppy.sh/beatmapsets/${song.setId}`} target="_blank" rel="noreferrer" title={`${name}\nOpen the beatmap page on osu!`}
      className={cx('group/map flex w-fit max-w-full items-center gap-1.5 font-bold underline-offset-3 hover:underline', className)}
    >
      <span className="truncate">{song.title}</span>
      <Line name="external" className="size-3.5 opacity-0 transition-opacity group-hover/map:opacity-100 group-focus-visible/map:opacity-100 coarse:opacity-60" />
    </a>
  );
}

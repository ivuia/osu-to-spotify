import { Badge, Button, cx, StarRating, surfaceClasses, TextLink } from '@haruhimemoe/ui';
import { memo, useId, useState } from 'react';
import { clock } from '../format.js';
import { albumPicture } from '../images.js';
import { canPlay, playSong, usePlayer } from '../player.js';
import { pickTrack, resolve, toggleSong } from '../store.js';
import { PictureButton, SongCover } from './Cover.jsx';
import { Icon } from './Icon.jsx';
import { MapTitle } from './MapTitle.jsx';
import { PlayerIcon } from './PlayerIcon.jsx';
import { PRESS } from './press.js';

const DOUBTS = {
  speed: 'different speed',
  remix: 'different remix',
  instrumental: 'instrumental version',
  live: 'live version',
  arrange: 'different arrangement',
  short: 'track shorter than the map',
  artist: 'different artist',
  title: 'similar title',
};
const OTHER_MODES = ['taiko', 'catch', 'mania'];

function PlayButton({ song, current }) {
  const playing = usePlayer((s) => s.playing && s.song?.id === song.id);
  return (
    <button
      type="button" aria-label={`${playing ? 'Pause' : 'Play'} ${song.artist} - ${song.title}`} onClick={() => playSong(song)}
      className={cx('relative ml-9 grid size-9 place-items-center self-center rounded-full text-c1 transition-colors', current ? 'bg-h2' : 'bg-b6/45 hover:bg-b6/65')}
    >
      <PlayerIcon name={playing ? 'pause' : 'play'} className="size-4" />
    </button>
  );
}

function MapSide({ song, labelFor }) {
  const Text = labelFor ? 'label' : 'div';
  const current = usePlayer((s) => s.song?.id === song.id);
  const onlyMode = song.modes.length === 1 && OTHER_MODES.includes(song.modes[0]) ? song.modes[0] : null;
  return (
    <>
      <div className="grid *:[grid-area:1/1]">
        <SongCover song={song} size="card" className="cover-fade h-14 w-32 rounded-lg" />
        {canPlay(song) && <PlayButton song={song} current={current} />}
      </div>
      <Text htmlFor={labelFor} className={cx('min-w-0', labelFor && 'cursor-pointer')}>
        <MapTitle song={song} className={current ? 'text-h1' : 'text-c1'} />
        <span className="mt-0.5 flex items-center gap-2 text-c3 text-sm">
          {song.maxStars > 0 && <StarRating value={song.maxStars} unit="stars" />}
          {onlyMode && <Icon name={`mode-${onlyMode}`} />}
          <span className="truncate" title={song.artistUnicode || song.artist}>{song.artist}</span>
          {song.lengthMs > 0 && <span className="text-c4 tabular-nums">{clock(song.lengthMs)}</span>}
        </span>
      </Text>
    </>
  );
}

function Track({ track, badge, zoom = false }) {
  const image = track.image && <img src={track.image} alt="" width="44" height="44" loading="lazy" className="size-11 shrink-0 rounded-sm bg-b5 object-cover" />;
  return (
    <>
      {image && zoom ? <PictureButton picture={albumPicture(track)} className="rounded-sm">{image}</PictureButton> : image}
      <div className="min-w-0 flex-1">
        <TextLink href={track.url} target="_blank" variant="plain" className="block truncate" title={track.name}>{track.name}</TextLink>
        <span className="mt-0.5 flex items-center gap-2 text-c3 text-sm">
          {badge}
          <span className="truncate" title={track.artists.join(', ')}>{track.artists.join(', ')}</span>
          <span className="text-c4 tabular-nums">{clock(track.durationMs)}</span>
        </span>
      </div>
    </>
  );
}

function SpotifySide({ song, result }) {
  const { level, doubt, track, on, retry } = result;
  if (track) {
    const badge = level === 'maybe' && doubt && !on ? <Badge tone="warning">{DOUBTS[doubt]}</Badge> : null;
    return <Track track={track} badge={badge} zoom />;
  }
  if (level === 'pending') return <span className="flex-1 text-c4 text-sm">Not searched yet</span>;
  return (
    <span className="flex-1 text-c3 text-sm">
      {retry ? 'Not found in the first search.' : 'Not found.'}{' '}
      <TextLink href={`https://open.spotify.com/search/${encodeURIComponent(`${song.title} ${song.artist}`)}`} target="_blank">Search on Spotify</TextLink>
    </span>
  );
}

function Options({ song, result, onPick }) {
  const name = useId();
  return (
    <fieldset className="mt-3 flex flex-col gap-1 rounded-lg bg-b5 p-2">
      <legend className="sr-only">Tracks for {song.title}</legend>
      {result.options.map((track) => (
        <label key={track.uri} className="flex cursor-pointer items-center gap-3 rounded-md p-2 transition-colors hover:bg-b4">
          <input
            type="radio" name={name} className="size-5 shrink-0 accent-h1" checked={track.uri === result.track?.uri}
            onChange={() => onPick(track)}
          />
          <Track track={track} />
        </label>
      ))}
    </fieldset>
  );
}

export const SongRow = memo(function SongRow({ song, match, choice }) {
  const [open, setOpen] = useState(false);
  const result = resolve(match, choice);
  const { track, options, on } = result;
  const canSwap = options.length > (track ? 1 : 0);
  const id = `musica-${song.id}`;
  return (
    <li className={cx('song transition-colors', surfaceClasses(), !on && 'bg-b4/45')}>
      <div className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 md:grid-cols-[auto_auto_minmax(0,1fr)_auto_minmax(0,1.1fr)]">
        <input
          id={id} type="checkbox" className="size-6 cursor-pointer accent-h1 disabled:cursor-default" checked={on} disabled={!track}
          onChange={(e) => toggleSong(song.id, e.target.checked)}
        />
        <MapSide song={song} labelFor={id} />
        <Icon name="next" className="hidden size-5 text-c4 md:block" />
        <div className="col-span-2 col-start-2 flex min-h-11 items-center gap-3 md:col-span-1 md:col-start-auto">
          <SpotifySide song={song} result={result} />
          {canSwap && (
            <Button variant="secondary" className={PRESS} aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? 'Close' : track ? 'Change' : 'Options'}
            </Button>
          )}
        </div>
      </div>
      {open && (
        <Options
          song={song} result={result}
          onPick={(picked) => {
            pickTrack(song.id, picked);
            setOpen(false);
          }}
        />
      )}
    </li>
  );
});

// Antes da busca não há par para mostrar: só o mapa, em um cartão menor.
export const SongCard = memo(function SongCard({ song }) {
  return (
    <li className={cx('song grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3', surfaceClasses())}>
      <MapSide song={song} />
    </li>
  );
});

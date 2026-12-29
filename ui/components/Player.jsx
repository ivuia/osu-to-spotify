import { Badge, cx } from '@haruhimemoe/ui';
import { clock } from '../format.js';
import { closePlayer, cycleRepeat, seek, setVolume, skip, togglePlay, toggleShuffle, usePlayer } from '../player.js';
import { resolve, toggleSong, useStore } from '../store.js';
import { SongCover } from './Cover.jsx';
import { MapTitle } from './MapTitle.jsx';
import { PlayerIcon } from './PlayerIcon.jsx';

const REPEAT = { off: 'Repeat the list', all: 'Repeat this song', one: 'Stop repeating' };
// O fundo dos modos ligados: aleatório e repetir.
const ACTIVE = 'bg-h1/20 hover:bg-h1/30';

function Control({ icon, label, on, solid, className, children, ...props }) {
  return (
    <button
      type="button" aria-label={label} title={label} aria-pressed={on}
      className={cx('relative grid size-9 shrink-0 place-items-center rounded-full transition-[color,background-color,scale] active:scale-95 coarse:size-11', on ? 'text-h1' : 'text-c3 hover:text-c1', className)}
      {...props}
    >
      <PlayerIcon name={icon} solid={solid} />
      {children}
    </button>
  );
}

// Barra de um controle só, com a parte percorrida em rosa.
function Slider({ value, max, className, ...props }) {
  return (
    <input
      type="range" min="0" max={max || 1} step="any" value={Math.min(value, max || 1)}
      className={cx('slider', className)} style={{ '--fill': `${max ? Math.min(100, (value / max) * 100) : 0}%` }} {...props}
    />
  );
}

function SeekBar() {
  const time = usePlayer((s) => s.time);
  const duration = usePlayer((s) => s.duration);
  const now = clock(time * 1000);
  const total = clock(duration * 1000);
  return (
    <div className="flex items-center gap-2 text-c3 text-xs tabular-nums">
      <span className="w-9 text-right">{now}</span>
      <Slider
        aria-label="Position in the song" aria-valuetext={`${now} of ${total}`} className="flex-1"
        value={time} max={duration} onChange={(e) => seek(Number(e.target.value))}
        onKeyDown={(e) => {
          // Com step="any" as setas quase não andam: aqui valem 5 segundos.
          const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
          if (!step) return;
          e.preventDefault();
          seek(Math.max(0, Math.min(duration, time + step)));
        }}
      />
      <span className="w-9">{total}</span>
    </div>
  );
}

// O coração marca a faixa para a playlist, como a caixa de seleção da lista.
function Heart({ song }) {
  const match = useStore('matches').get(song.id);
  const { track, on } = resolve(match, useStore('choices')[song.id]);
  if (!track) return null;
  return <Control icon="heart" solid={on} on={on} label={on ? 'Remove from playlist' : 'Add to playlist'} onClick={() => toggleSong(song.id, !on)} />;
}

function Volume() {
  const volume = usePlayer((s) => s.volume);
  return (
    <div className="hidden min-w-0 flex-1 items-center gap-1 md:flex">
      <Control icon={volume ? 'volume' : 'muted'} label={volume ? 'Mute' : 'Unmute'} onClick={() => setVolume(volume ? 0 : 0.5)} />
      <Slider
        aria-label="Volume" aria-valuetext={`${Math.round(volume * 100)}%`} className="w-full"
        value={volume} max={1} step="0.05" onChange={(e) => setVolume(Number(e.target.value))}
      />
    </div>
  );
}

export function Player() {
  const song = usePlayer((s) => s.song);
  const playing = usePlayer((s) => s.playing);
  const preview = usePlayer((s) => s.preview);
  const failed = usePlayer((s) => s.failed);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  if (!song) return null;
  return (
    <section aria-label="Now playing" className="player mx-auto mb-3 w-[calc(100%-2rem)] max-w-[45rem] rounded-2xl border border-b2 bg-b6/90 shadow-[0_12px_40px_rgb(0_0_0/0.55)] backdrop-blur-md">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 p-3 md:grid-cols-[minmax(0,1fr)_15.5rem_minmax(0,1fr)]">
        <div className="flex min-w-0 items-center gap-3">
          <SongCover key={song.id} song={song} size="list@2x" className="size-14 shrink-0 rounded-xl" />
          <div className="min-w-0">
            <MapTitle song={song} className="text-c1" />
            <span className="flex items-center gap-2 text-c3 text-sm">
              <span className="truncate" title={song.artistUnicode || song.artist}>{song.artist}</span>
              {failed ? <Badge tone="warning">could not play</Badge> : preview && <Badge>preview</Badge>}
            </span>
          </div>
        </div>
        <div className="max-md:order-1 max-md:col-span-2">
          <div className="flex items-center justify-center gap-1.5">
            <Control icon="shuffle" on={shuffle} className={shuffle && ACTIVE} label="Shuffle" onClick={toggleShuffle} />
            <Control icon="previous" className="text-c2" label="Previous" onClick={() => skip(-1)} />
            <button
              type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={togglePlay}
              className="grid size-10 shrink-0 place-items-center rounded-full bg-c1 text-b6 transition-[scale] active:scale-95 coarse:size-11"
            >
              <PlayerIcon name={playing ? 'pause' : 'play'} />
            </button>
            <Control icon="next" className="text-c2" label="Next" onClick={() => skip(1)} />
            <Control icon="repeat" on={repeat !== 'off'} className={repeat !== 'off' && ACTIVE} label={REPEAT[repeat]} onClick={cycleRepeat}>
              {repeat === 'one' && <span aria-hidden="true" className="absolute top-0.5 right-0.5 grid size-3.5 place-items-center rounded-full bg-h1 font-extrabold text-[10px] text-b6">1</span>}
            </Control>
          </div>
          <SeekBar />
        </div>
        <div className="flex items-center justify-end gap-1">
          <Heart song={song} />
          <Volume />
          <Control icon="close" label="Close the player" onClick={closePlayer} />
        </div>
      </div>
    </section>
  );
}

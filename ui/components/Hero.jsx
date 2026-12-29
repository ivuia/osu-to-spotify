import { Button, cx, useMotionAllowed } from '@haruhimemoe/ui';
import { useEffect, useRef, useState } from 'react';
import { moment, num, plural } from '../format.js';
import { mapTime, usePlayer } from '../player.js';
import { connect, search, stopSearch } from '../store.js';
import { Cover } from './Cover.jsx';
import { Icon } from './Icon.jsx';
import { PRESS } from './press.js';

const songsText = (n) => plural(n, 'song', 'songs');

// Uma frase para o momento: o que aconteceu e o que falta.
function headline({ server, reading, job, count, toReview, limited }) {
  if (reading) {
    const p = server.library.progress;
    return { title: 'Reading your maps…', lead: p?.total ? `${num(p.done)} of ${num(p.total)} lazer files. Only the first time is slow.` : '' };
  }
  if (job?.status === 'running') {
    return { title: job.second ? 'Running second searches' : 'Searching Spotify', lead: `${num(job.done)} of ${songsText(job.total)}` };
  }
  if (server.library.status === 'error') return { title: 'Could not read your maps', lead: 'Reload the page to try again.' };
  if (!count.all) return { title: 'No songs match these filters', lead: 'Change or clear the filters below.' };

  const found = count.sure + count.maybe;
  const searched = found + count.none;
  const back = `Spotify limited your account. You can search again ${moment(server.searchesBackAt)}.`;
  if (!searched) {
    let lead = 'Connect your account to look up each one on Spotify.';
    if (server.connected) lead = limited ? back : 'Search them all, or open the filters to choose which ones to include.';
    return { title: `${songsText(count.all)} in your maps`, lead };
  }
  const title = `${num(found)} of ${songsText(searched)} on Spotify`;
  if (count.pending) {
    const missing = `${songsText(count.pending)} left to search.`;
    return { title, lead: limited ? `${missing} ${back}` : missing };
  }
  if (count.retry) {
    const again = `Every song was searched once. ${songsText(count.retry)} can get a second search with different words.`;
    return { title, lead: limited ? `${again} ${back}` : again };
  }
  return { title, lead: toReview ? `${plural(toReview, 'unsure match was', 'unsure matches were')} left out. Select the ones that are right.` : 'Ready to create the playlist.' };
}

function Actions({ server, reading, job, count, toReview, limited, onReview }) {
  if (reading) return null;
  if (job?.status === 'running') return <Button size="lg" variant="secondary" className={PRESS} onClick={stopSearch}>Stop</Button>;
  if (!server.connected) {
    return server.clientId ? <Button size="lg" className={PRESS} onClick={connect}>Connect to Spotify</Button> : null;
  }
  const fresh = count.pending === count.all;
  const canSearch = count.pending + count.retry > 0 && !limited;
  return (
    <>
      {canSearch && (
        <Button size="lg" className={PRESS} onClick={search}>
          <Icon name="search" className="size-5" />
          {fresh ? 'Search Spotify' : count.pending ? 'Search the rest' : 'Run second searches'}
        </Button>
      )}
      {toReview > 0 && (
        <Button size="lg" variant={canSearch ? 'secondary' : 'primary'} className={PRESS} onClick={onReview}>Review unsure matches</Button>
      )}
    </>
  );
}

const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
const LATE_MS = 90; // depois disso a batida já passou (ao mudar o ponto da música, por exemplo)

// Pulsa o disco em cada batida do mapa, com mais força e uma onda no começo do compasso.
function useBeat(disc) {
  const playing = usePlayer((s) => s.playing);
  const beats = usePlayer((s) => s.beats);
  const motion = useMotionAllowed();
  const synced = playing && motion && Boolean(beats?.points.length);
  useEffect(() => {
    if (!synced) return undefined;
    const { points } = beats;
    let at = 0;
    let last = null;
    let frame;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const now = mapTime();
      if (now < points[at][0]) at = 0;
      while (at + 1 < points.length && now >= points[at + 1][0]) at++;
      const [start, length, meter] = points[at];
      const n = Math.floor((now - start) / length);
      const beat = `${at}|${n}`;
      if (beat === last) return;
      last = beat;
      if (now - start - n * length > LATE_MS) return;
      const strong = n % meter === 0;
      const face = disc.current.querySelector('.disc-face');
      face.animate([{ scale: strong ? 1.08 : 1.045 }, { scale: 1 }], { duration: Math.min(length * 0.95, 700), easing: EASE });
      if (strong) {
        disc.current.querySelector('.ripple')?.animate(
          [{ scale: 1, opacity: 0.6 }, { scale: 1.42, opacity: 0 }],
          { duration: Math.min(length * meter * 0.9, 1000), easing: 'ease-out' },
        );
      }
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [synced, beats, disc]);
  return { playing, synced };
}

// O disco do menu do osu!, com as capas dos mapas; o anel mostra o resultado da busca.
function Disc({ songs, count, running }) {
  const disc = useRef(null);
  const { playing, synced } = useBeat(disc);
  const found = songs.filter((s) => s.setId).slice(0, 4);
  // Com menos de quatro capas, uma só ocupa o disco inteiro.
  const covers = found.length === 4 ? found : found.slice(0, 1);
  const arcs = [];
  let from = 0;
  for (const level of ['sure', 'maybe', 'none']) {
    const size = count.all ? (count[level] / count.all) * 100 : 0;
    arcs.push(<circle key={level} className={level} r="103" pathLength="100" style={{ strokeDasharray: `${size} 100`, strokeDashoffset: -from }} />);
    from += size;
  }
  return (
    <div
      ref={disc} className="disc" data-playing={playing || undefined} data-synced={synced || undefined}
      role="img"
      aria-label={`Results: ${num(count.sure)} matched, ${num(count.maybe)} unsure, ${num(count.none)} not found, ${num(count.pending)} not searched`}
    >
      <svg viewBox="-108 -108 216 216" aria-hidden="true">
        <circle className="rail" r="103" />
        {arcs}
      </svg>
      {running ? <span className="approach" /> : <span className="ripple" />}
      <div className="disc-face">
        <div className={cx('disc-covers', covers.length === 4 && 'grid-cols-2 grid-rows-2')}>
          {covers.map((s) => <Cover key={s.id} setId={s.setId} size="list@2x" />)}
        </div>
      </div>
    </div>
  );
}

// Enquanto o limite do Spotify vale, confere de tempos em tempos se ele já passou.
function useLimited(until) {
  const [now, setNow] = useState(Date.now);
  const limited = until > now;
  useEffect(() => {
    if (!limited) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, [limited]);
  return limited;
}

export function Hero({ server, reading, job, songs, summary, onReview }) {
  const { count, toReview } = summary;
  const limited = useLimited(server.searchesBackAt);
  const now = { server, reading, job, count, toReview, limited };
  const { title, lead } = headline(now);
  return (
    <section className="hero grid items-center gap-6 p-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:py-7 sm:pr-11 sm:pl-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-balance font-extrabold text-3xl text-c1 leading-tight tracking-tight sm:text-4xl">{title}</h1>
        <p className="min-h-7 max-w-lg text-pretty text-c2 text-lg tabular-nums">{lead}</p>
        <div className={cx('mt-3 flex min-h-11 flex-wrap gap-2', !reading && 'empty:hidden')}>
          <Actions {...now} onReview={onReview} />
        </div>
      </div>
      <Disc songs={songs} count={count} running={job?.status === 'running'} />
    </section>
  );
}

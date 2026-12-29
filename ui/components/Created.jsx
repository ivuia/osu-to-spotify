import { Button, ButtonLink, Dialog, Notice, useMotionAllowed } from '@haruhimemoe/ui';
import { useEffect, useRef } from 'react';
import star from '../assets/osu/fountain-star.png';
import { duration, num, plural } from '../format.js';
import { closeCreated, useStore } from '../store.js';
import { Mosaic } from './Mosaic.jsx';

const STARS = 40;
const STEPS = 14;

// A fonte de estrelas do menu do osu!lazer: um jato de cada canto, uma vez só.
function StarFountain() {
  const box = useRef(null);
  const allowed = useMotionAllowed();
  useEffect(() => {
    if (!allowed) return undefined;
    const { innerWidth: width, innerHeight: height } = window;
    const runs = [...box.current.children].map((el, i) => {
      const inward = i % 2 === 0 ? 1 : -1;
      const reach = inward * width * (0.06 + Math.random() * 0.34);
      const peak = height * (0.45 + Math.random() * 0.45);
      const spin = inward * (90 + Math.random() * 300);
      const size = 0.35 + Math.random() * 0.5;
      const frames = Array.from({ length: STEPS + 1 }, (_, k) => {
        const t = k / STEPS;
        return {
          transform: `translate(${reach * t}px, ${-4 * peak * t * (1 - t * 0.8)}px) rotate(${spin * t}deg) scale(${size})`,
          opacity: k === 0 ? 0 : Math.min(1, (1 - t) * 2.5),
        };
      });
      return el.animate(frames, { duration: 1500 + Math.random() * 700, delay: 120 + Math.random() * 450, fill: 'backwards' });
    });
    return () => runs.forEach((run) => run.cancel());
  }, [allowed]);
  return (
    <div ref={box} aria-hidden="true" className="fountain">
      {Array.from({ length: STARS }, (_, i) => <img key={i} src={star} alt="" width="66" height="68" />)}
    </div>
  );
}

export function Created() {
  const created = useStore('created');
  const open = useRef(null);
  return (
    <Dialog
      open={created !== null} onDismiss={closeCreated} initialFocus={open} aria-labelledby="criada"
      className="m-0 h-dvh max-h-none w-full max-w-none open:flex"
    >
      {created && (
        <>
          {created.added > 0 && <StarFountain />}
          <div className="relative m-auto flex w-[calc(100%-2rem)] max-w-sm flex-col items-center gap-4 rounded-xl border border-b3 bg-b6 p-7 text-center shadow-2xl">
            {created.cover && !created.coverError
              ? <img src={created.cover} alt="" className="size-44 rounded-lg object-cover shadow-lg" />
              : <Mosaic tracks={created.tracks} large className="size-44 rounded-lg shadow-lg" />}
            <div className="flex flex-col gap-1">
              <h2 id="criada" className="text-balance font-extrabold text-2xl text-c1">
                {created.isNew ? 'Playlist created' : created.added ? 'Playlist updated' : 'Nothing new to add'}
              </h2>
              <p className="break-words font-bold text-c2">{created.name}</p>
              <p className="text-c3 text-sm">
                {created.isNew
                  ? `${plural(created.added, 'track', 'tracks')}, ${duration(created.tracks.reduce((sum, t) => sum + t.durationMs, 0))}`
                  : [created.added > 0 && `${plural(created.added, 'new track', 'new tracks')}`, created.already > 0 && `${num(created.already)} already in it`].filter(Boolean).join(', ')}
              </p>
            </div>
            {created.coverError && <Notice tone="warning">The playlist is ready, but the cover was not set. {created.coverError}</Notice>}
            <div className="flex flex-wrap justify-center gap-2">
              <ButtonLink ref={open} href={created.url} target="_blank" size="lg">Open in Spotify</ButtonLink>
              <Button variant="ghost" size="lg" onClick={closeCreated}>Close</Button>
            </div>
          </div>
        </>
      )}
    </Dialog>
  );
}

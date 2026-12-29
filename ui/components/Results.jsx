import { Button, EmptyState, fieldClasses, SegmentedControl } from '@haruhimemoe/ui';
import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { num } from '../format.js';
import { setPlayerList } from '../player.js';
import { resolve, toggleSongs, useStore } from '../store.js';
import { Icon } from './Icon.jsx';
import { SongCard, SongRow } from './SongRow.jsx';

const PAGE = 80;
const TABS = [
  ['all', 'All'],
  ['sure', 'Matched'],
  ['maybe', 'Unsure'],
  ['none', 'Not found'],
];

const tabOptions = (count) => TABS.map(([value, label]) => ({
  value,
  label: (
    <span className="flex items-center gap-2 whitespace-nowrap">
      {value !== 'all' && <span aria-hidden="true" className="size-2.5 rounded-full ring-2 ring-b6/40" style={{ background: `var(--${value})` }} />}
      {label}
      <span className="font-bold tabular-nums">{num(count[value])}</span>
    </span>
  ),
}));

function SongList({ songs, paired }) {
  const matches = useStore('matches');
  const choices = useStore('choices');
  const [shown, setShown] = useState(PAGE);
  const end = useRef(null);
  const more = songs.length > shown;

  useEffect(() => {
    if (!more) return undefined;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setShown((n) => n + PAGE);
    }, { rootMargin: '800px' });
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [more, shown]);

  const visible = songs.slice(0, shown);
  return (
    <>
      <ul className={paired ? 'flex flex-col gap-2' : 'grid gap-2 sm:grid-cols-2'}>
        {visible.map((song) => (paired
          ? <SongRow key={song.id} song={song} match={matches.get(song.id)} choice={choices[song.id]} />
          : <SongCard key={song.id} song={song} />))}
      </ul>
      {more && <div ref={end} className="h-px" />}
    </>
  );
}

// `children` é o cartão de salvar, que gruda no alto da janela junto com a barra da lista.
export function Results({ songs, summary, tab, onTab, headingRef, children }) {
  const matches = useStore('matches');
  const choices = useStore('choices');
  const listId = useStore('listId');
  const [text, setText] = useState('');
  const query = useDeferredValue(text.trim().toLowerCase());
  const { count } = summary;
  const paired = count.pending < count.all;

  const visible = useMemo(() => songs.filter((s) => {
    if (paired && tab !== 'all' && matches.get(s.id)?.level !== tab) return false;
    return !query || `${s.artist} ${s.title} ${s.artistUnicode} ${s.titleUnicode}`.toLowerCase().includes(query);
  }), [songs, matches, paired, tab, query]);

  // "Próxima" e "Anterior" seguem o que está à vista na hora do play.
  useEffect(() => setPlayerList(visible), [visible]);

  // Outra lista com a página no meio da anterior: volta para o começo.
  useLayoutEffect(() => {
    const heading = headingRef.current;
    if (heading.getBoundingClientRect().top < 0) heading.scrollIntoView();
  }, [tab, query, headingRef]);

  const usable = visible.map((s) => ({ id: s.id, ...resolve(matches.get(s.id), choices[s.id]) })).filter((r) => r.track);
  const allOn = usable.every((r) => r.on);

  // Com a altura mínima, a barra continua no alto da janela mesmo quando sobram poucas músicas.
  return (
    <section aria-labelledby="lista" className="flex min-h-dvh flex-col gap-3">
      <h2 id="lista" ref={headingRef} tabIndex={-1} className="sr-only">Songs</h2>
      <div className="-mx-4 sticky top-0 z-10 flex flex-col gap-3 bg-b5 px-4 py-3">
        {children}
        <div className="flex flex-wrap items-center gap-2">
          {paired && (
            // "relative" prende aqui os botões de rádio invisíveis, que senão alargam a página.
            <div className="relative max-w-full overflow-x-auto [scrollbar-width:none]">
              <SegmentedControl label="Show" hideLabel options={tabOptions(count)} value={tab} onChange={onTab} />
            </div>
          )}
          <div className="relative min-w-44 flex-1">
            <Icon name="search" className="-translate-y-1/2 absolute top-1/2 left-3.5 text-c4" />
            <input
              type="search" aria-label="Search the list" placeholder="Search the list" className={fieldClasses('h-10 rounded-full pl-10')}
              value={text} onChange={(e) => setText(e.target.value)}
            />
          </div>
          {usable.length > 0 && (
            <Button variant="ghost" onClick={() => toggleSongs(usable.map((r) => r.id), !allOn)}>
              {allOn ? 'Deselect all' : 'Select all'}
            </Button>
          )}
        </div>
      </div>
      {visible.length > 0
        ? <SongList key={`${listId}|${tab}|${query}`} songs={visible} paired={paired} />
        : <EmptyState>{songs.length ? 'No songs here.' : 'No maps match the filters.'}</EmptyState>}
    </section>
  );
}

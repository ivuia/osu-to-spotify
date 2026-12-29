import { Button, EmptyState, Notice, PageShell, Surface, useMotionAllowed } from '@haruhimemoe/ui';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { About } from './components/About.jsx';
import { Created } from './components/Created.jsx';
import { Filters } from './components/Filters.jsx';
import { Footer } from './components/Footer.jsx';
import { Header } from './components/Header.jsx';
import { Hero } from './components/Hero.jsx';
import { Icon } from './components/Icon.jsx';
import { PictureCard } from './components/PictureCard.jsx';
import { Player } from './components/Player.jsx';
import { Results } from './components/Results.jsx';
import { SaveBar } from './components/SaveBar.jsx';
import { Setup } from './components/Setup.jsx';
import { readDraft, writeDraft } from './draft.js';
import { restoreScroll, usePage } from './page.js';
import { dismissNotice, useStore, useSummary } from './store.js';

// Gruda no alto da janela: o erro de salvar, por exemplo, aparece com a página rolada.
function PageNotice({ notice }) {
  return (
    <Surface className="sticky top-3 z-30 flex items-center gap-3 bg-b6 shadow-lg inset-ring inset-ring-b3">
      <Notice as="div" tone={notice.tone} live className="flex-1 text-base">{notice.text}</Notice>
      <Button variant="ghost" size="sm" aria-label="Dismiss message" onClick={dismissNotice}><Icon name="cross-circle" className="size-5" /></Button>
    </Surface>
  );
}

export function App() {
  const server = useStore('server');
  const notice = useStore('notice');
  const reading = useStore('reading');
  const job = useStore('job');
  const songs = useStore('songs');
  const summary = useSummary();
  const [tab, setTab] = useState('all');
  const [draft, setDraft] = useState(readDraft);
  useEffect(() => writeDraft(draft), [draft]);
  const list = useRef(null);
  const motion = useMotionAllowed();
  const page = usePage();
  const shown = useRef(page);
  const aboutHeading = useRef(null);
  const searching = job?.status === 'running';

  // A busca pode levar minutos: o andamento aparece também no título da aba.
  const percent = searching && job.total ? Math.floor((job.done / job.total) * 100) : null;
  useEffect(() => {
    document.title = `${percent === null ? '' : `${percent}% | `}${page === 'about' ? 'About | ' : ''}osu! to Spotify`;
  }, [percent, page]);

  useLayoutEffect(() => {
    if (shown.current === page) return;
    shown.current = page;
    if (page === 'about') aboutHeading.current?.focus({ preventScroll: true });
    restoreScroll();
  }, [page]);

  if (!server) return notice ? <main className="mx-auto max-w-6xl p-4"><PageNotice notice={notice} /></main> : null;

  const installed = Boolean(server.installs.stable || server.installs.lazer);
  const busy = reading || searching;
  const review = () => {
    setTab('maybe');
    list.current.focus({ preventScroll: true });
    list.current.scrollIntoView({ behavior: motion ? 'smooth' : 'auto' });
  };

  return (
    <PageShell
      skipLabel="Skip to content"
      header={<Header server={server} page={page} />}
      footer={(
        <>
          {/* O player flutua sobre a lista; em volta dele os cliques passam para ela. */}
          <div className="pointer-events-none sticky bottom-0 z-20 *:pointer-events-auto">
            <Player />
          </div>
          <Footer />
        </>
      )}
      mainClassName="flex max-w-6xl flex-col gap-5 py-5"
    >
      {notice && <PageNotice notice={notice} />}
      {page === 'about' && <About headingRef={aboutHeading} />}
      {/* Só escondida: assim a busca, a aba e os filtros abertos continuam como estavam. */}
      {installed ? (
        <div hidden={page !== 'playlist'} className="flex flex-col gap-5 [&[hidden]]:hidden">
          <Hero server={server} reading={reading} job={job} songs={songs} summary={summary} onReview={review} />
          {!server.connected && <Setup server={server} />}
          <Filters server={server} total={songs.length} disabled={busy} />
          {!reading && (
            <Results songs={songs} summary={summary} tab={tab} onTab={setTab} headingRef={list}>
              <SaveBar server={server} summary={summary} draft={draft} onDraft={setDraft} />
            </Results>
          )}
        </div>
      ) : page === 'playlist' && (
        <EmptyState title="osu! was not found on this computer">Install osu! stable or lazer, open the game once, then reload this page.</EmptyState>
      )}
      <Created />
      <PictureCard />
    </PageShell>
  );
}

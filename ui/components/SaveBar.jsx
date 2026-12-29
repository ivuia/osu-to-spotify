import { Button, ChevronDownIcon, cx, HeaderMenu } from '@haruhimemoe/ui';
import { useEffect, useState } from 'react';
import { forgetForm, readForm } from '../draft.js';
import { duration, plural } from '../format.js';
import { savePlaylist, useStore } from '../store.js';
import { Customize } from './Customize.jsx';
import { Line } from './Line.jsx';
import { Mosaic } from './Mosaic.jsx';
import { closeMenu, PILL, PRESS } from './press.js';

// Onde salvar: uma playlist nova ou uma que a ferramenta já criou.
function Target({ playlists, value, onChange }) {
  const pick = (id) => (event) => {
    const toggle = event.currentTarget.closest('.target').querySelector('button');
    closeMenu(event.currentTarget);
    toggle.focus({ focusVisible: false });
    onChange(id);
  };
  const option = (id, text) => (
    <button
      key={id} type="button" aria-pressed={id === value} onClick={pick(id)}
      className="flex w-full items-center gap-3 rounded px-3 py-2 text-left font-semibold text-c1 text-sm transition-colors hover:bg-b4 coarse:py-3"
    >
      <span className="min-w-0 flex-1 truncate" title={text}>{text}</span>
      {id === value && <Line name="check" className="text-h1" />}
    </button>
  );
  return (
    <HeaderMenu className="target" buttonClassName={PILL} buttonLabel={value ? 'Save to: existing playlist' : 'Save to: new playlist'} label={<>{value ? 'Update' : 'New'}<ChevronDownIcon className="size-4" /></>}>
      {option('', 'New playlist')}
      <p className="px-3 pt-2 text-c3 text-xs">Update an existing one</p>
      <div className="max-h-60 overflow-y-auto">{playlists.map((p) => option(p.id, p.name))}</div>
    </HeaderMenu>
  );
}

// O rascunho mora no App: a lista some enquanto os mapas são relidos, e o que foi digitado não pode ir junto.
export function SaveBar({ server, summary, draft, onDraft }) {
  const { name, isPublic, target, description, cover } = draft;
  const change = (patch) => onDraft({ ...draft, ...patch });
  const [busy, setBusy] = useState(false);
  // Na volta do login a janela reabre como estava.
  const [resumed, setResumed] = useState(() => (server.canSetCover ? readForm() : null));
  const [open, setOpen] = useState(Boolean(resumed));
  useEffect(forgetForm, []);
  const details = useStore('details')[target];
  const { tracks, count } = summary;
  if (count.pending === count.all) return null;

  const existing = server.playlists.find((p) => p.id === target);
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    await savePlaylist({ name, isPublic, description, cover: cover?.image, playlistId: existing?.id ?? '' }, tracks);
    setBusy(false);
  };

  const close = () => {
    setOpen(false);
    setResumed(null);
  };
  const picture = existing ? details?.image : cover?.image;

  return (
    <>
      <form onSubmit={submit} aria-label="Save playlist" className="rounded-[10px] bg-b4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-3 p-3">
          <button
            type="button" aria-label="Customize the playlist" title="Customize the playlist" disabled={!server.connected} onClick={() => setOpen(true)}
            className="group relative mr-1 size-14 shrink-0 overflow-hidden rounded-xl enabled:cursor-pointer"
          >
            {picture ? <img src={picture} alt="" className="size-full object-cover" /> : <Mosaic tracks={tracks} className="size-full rounded-none" />}
            {server.connected && <span className="absolute right-1 bottom-1 grid size-5 place-items-center rounded-full bg-b6/85 text-c1 transition-colors group-hover:bg-h1 group-hover:text-b6"><Line name="pencil" className="size-3" /></span>}
          </button>
          <div className="min-w-0 flex-1 leading-tight max-sm:basis-[calc(100%-5rem)]">
            {existing ? (
              <strong className="block truncate py-1 text-c1" title={existing.name}>{existing.name}</strong>
            ) : (
              <label className="-ml-2 flex w-fit max-w-full cursor-text items-center gap-2 rounded-md px-2 py-1 text-c4 transition-colors focus-within:bg-b5 hover:bg-b5 hover:text-c2">
                <input
                  id="nome" aria-label="Playlist name" required maxLength={100} value={name} onChange={(e) => change({ name: e.target.value })}
                  className="field-sizing-content min-w-8 max-w-full bg-transparent font-bold text-c1 outline-none"
                />
                <Line name="pencil" />
              </label>
            )}
            <span className="block truncate text-c3 text-sm tabular-nums">{plural(tracks.length, 'track', 'tracks')} · {duration(tracks.reduce((sum, t) => sum + t.durationMs, 0))}</span>
          </div>
          {server.playlists.length > 0 && <Target playlists={server.playlists} value={existing?.id ?? ''} onChange={(id) => change({ target: id })} />}
          {!existing && (
            <button type="button" className={PILL} title={isPublic ? 'Shown on your profile' : 'Not shown on your profile'} onClick={() => change({ isPublic: !isPublic })}>
              <Line name={isPublic ? 'globe' : 'lock'} className={cx(isPublic && 'text-h1')} />
              {isPublic ? 'Public' : 'Private'}
            </button>
          )}
          {/* No celular falta espaço, e a capa abre a mesma janela. */}
          <button type="button" className={cx(PILL, 'max-sm:hidden')} disabled={!server.connected} onClick={() => setOpen(true)}><Line name="pencil" />Customize</button>
          {/* Enquanto salva, só aria-disabled: com disabled o foco do teclado se perderia. */}
          <Button
            type="submit" className={cx('h-11 px-5 max-sm:ml-auto aria-disabled:cursor-wait aria-disabled:opacity-70', PRESS)}
            disabled={!tracks.length || !server.connected} aria-disabled={busy || undefined}
          >
            {busy ? 'Saving…' : existing ? 'Add tracks' : 'Create playlist'}
          </Button>
        </div>
      </form>
      <Customize open={open} onClose={close} existing={existing} start={resumed} draft={draft} onDraft={onDraft} tracks={tracks} server={server} />
    </>
  );
}

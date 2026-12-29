import { Button, CharCounter, cx, Dialog, Notice, SegmentedControl, Textarea, TextInput } from '@haruhimemoe/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { COMMUNITY } from '../community.js';
import { DESIGNS, designImage, loadFont, mapImage, squareImage } from '../covers.js';
import { leaveForm } from '../draft.js';
import { mapThumb } from '../images.js';
import { changePlaylist, connect, loadDetails, resolve, useStore } from '../store.js';
import { Line } from './Line.jsx';
import { Mosaic } from './Mosaic.jsx';
import { PlayerIcon } from './PlayerIcon.jsx';
import { PILL, PRESS } from './press.js';

const MAX_TEXT = 300;
const MAX_MAPS = 60;
const TABS = [{ value: 'design', label: 'Designs' }, { value: 'community', label: 'Community' }, { value: 'map', label: 'Your maps' }];
const READY = { design: DESIGNS, community: COMMUNITY };

function Tile({ label, on, busy, onClick, children }) {
  return (
    <button
      type="button" aria-label={label} title={label} aria-pressed={on} onClick={onClick}
      className={cx('relative aspect-square cursor-pointer overflow-hidden rounded-lg bg-b4 outline-offset-2 transition-[scale] active:scale-97', on && 'ring-3 ring-h1', busy && 'animate-pulse')}
    >
      {children}
      {on && <span className="absolute right-1.5 bottom-1.5 grid size-6 place-items-center rounded-full bg-h1 text-b6"><Line name="check" /></span>}
    </button>
  );
}

function MapTile({ song, ...tile }) {
  const [missing, setMissing] = useState(false);
  if (missing) return null;
  return <Tile label={`${song.artist} - ${song.title}`} {...tile}><img src={mapThumb(song)} alt="" loading="lazy" className="size-full object-cover" onError={() => setMissing(true)} /></Tile>;
}

// Os mapas das músicas marcadas, um por conjunto.
function useMaps() {
  const songs = useStore('songs');
  const matches = useStore('matches');
  const choices = useStore('choices');
  return useMemo(() => {
    const maps = new Map();
    for (const song of songs) {
      if (maps.size === MAX_MAPS) break;
      if (song.setId && resolve(matches.get(song.id), choices[song.id]).on) maps.set(song.setId, song);
    }
    return [...maps.values()];
  }, [songs, matches, choices]);
}

function Gallery({ cover, busy, onPick, onUpload, automatic }) {
  const [tab, setTab] = useState(TABS.find((t) => cover?.key.startsWith(t.value))?.value ?? 'design');
  const [font, setFont] = useState(false);
  useEffect(() => { loadFont().then(() => setFont(true)); }, []);
  const maps = useMaps();
  const tile = (key) => ({ on: cover?.key === key, busy: busy === key });
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl label="Ready-made covers" hideLabel options={TABS} value={tab} onChange={setTab} />
        <button type="button" className={PILL} onClick={onUpload}><Line name="upload" />Upload image</button>
      </div>
      <div className="grid grid-cols-4 gap-2.5 p-1 sm:grid-cols-6">
        <Tile label={automatic.label} on={!cover} onClick={() => onPick(null)}>
          {automatic.picture}
          <span className="absolute inset-x-0 top-0 bg-b6/75 py-0.5 text-center font-bold text-c1 text-xs">{automatic.short}</span>
        </Tile>
        {tab !== 'map'
          ? font && READY[tab].map((d) => {
            const key = `${tab} ${d.name}`;
            return <Tile key={key} label={d.about ? `${d.name}: ${d.about}` : d.name} {...tile(key)} onClick={() => onPick(key, () => designImage(d))}><img src={designImage(d)} alt="" className="size-full" /></Tile>;
          })
          : maps.map((s) => <MapTile key={s.setId} song={s} {...tile(`map ${s.setId}`)} onClick={() => onPick(`map ${s.setId}`, () => mapImage(s.setId))} />)}
      </div>
      {tab === 'map' && !maps.length && <p className="text-c3 text-sm">Select some songs in the list to use their map backgrounds.</p>}
    </>
  );
}

function CustomizeForm({ start, target, details, tracks, server, onSave, onClose }) {
  const [form, setForm] = useState(start);
  const [busy, setBusy] = useState(''); // a capa que está carregando, ou 'save'
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const turn = useRef(0);
  const file = useRef(null);
  const change = (patch) => setForm((now) => ({ ...now, ...patch }));
  const { name, description, cover } = form;

  const pick = async (key, load) => {
    const mine = ++turn.current;
    setError('');
    if (!key) {
      setBusy('');
      change({ cover: null });
      return;
    }
    setBusy(key);
    try {
      const image = await load();
      if (mine === turn.current) change({ cover: { key, image } });
    } catch (err) {
      if (mine === turn.current) setError(err.message);
    }
    if (mine === turn.current) setBusy('');
  };
  const upload = (chosen) => { if (chosen) pick('file', () => squareImage(chosen)); };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy('save');
    setError('');
    try {
      await onSave({ ...form, name: name.trim(), description: description.trim() });
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy('');
    }
  };
  const allow = () => {
    leaveForm({ target, name, description });
    connect();
  };

  const mosaic = <Mosaic tracks={tracks} large className="size-full rounded-none" />;
  const original = details?.image ? <img src={details.image} alt="" className="size-full object-cover" /> : mosaic;
  const canUpload = server.canSetCover;
  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="flex gap-5 max-sm:flex-col max-sm:items-center">
        <button
          type="button" disabled={!canUpload} aria-label="Upload a cover image" onClick={() => file.current.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); if (canUpload) upload(e.dataTransfer.files[0]); }}
          className={cx('group relative size-48 shrink-0 overflow-hidden rounded-lg shadow-lg enabled:cursor-pointer', over && 'ring-3 ring-h1')}
        >
          {cover ? <img src={cover.image} alt="" className="size-full" /> : original}
          {canUpload && (
            <span className={cx('absolute inset-0 grid place-content-center justify-items-center gap-2 bg-b6/70 font-bold text-c1 text-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100', over ? 'opacity-100' : 'opacity-0')}>
              <Line name="upload" className="size-8" />
              {over ? 'Drop the image' : 'Upload image'}
            </span>
          )}
        </button>
        <div className="flex w-full min-w-0 flex-1 flex-col gap-3">
          <TextInput id="playlist-name" label="Name" required maxLength={100} value={name} onChange={(e) => change({ name: e.target.value })} />
          <div>
            <Textarea
              id="playlist-description" label="Description" placeholder="Add an optional description" maxLength={MAX_TEXT} className="resize-none"
              value={description} onChange={(e) => change({ description: e.target.value.replace(/\s*\n\s*/g, ' ') })}
            />
            <CharCounter count={description.length} limit={MAX_TEXT} className="mt-1 text-xs" />
          </div>
        </div>
      </div>

      <section aria-labelledby="capas" className="flex flex-col gap-3">
        <h3 id="capas" className="font-bold text-c1">Cover</h3>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files[0]); e.target.value = ''; }} />
        {canUpload ? (
          <Gallery
            cover={cover} busy={busy} onPick={pick} onUpload={() => file.current.click()}
            automatic={target ? { label: 'Keep the current cover', short: 'Current', picture: original } : { label: 'Album collage made by Spotify', short: 'Automatic', picture: mosaic }}
          />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-b5 p-4">
            <p className="min-w-52 flex-1 text-c2">To set a cover, Spotify needs one more permission from you. You only do this once.</p>
            <Button className={PRESS} onClick={allow}>Allow covers</Button>
          </div>
        )}
      </section>

      <div className="-mx-5 -mb-5 -bottom-5 sticky flex items-center justify-end gap-2 border-b3 border-t bg-b6 px-5 py-4 sm:-mx-6 sm:px-6">
        {error && <Notice as="div" tone="error" live className="mr-auto">{error}</Notice>}
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" className={PRESS} disabled={!name.trim()} aria-disabled={Boolean(busy) || undefined}>{busy === 'save' ? 'Saving…' : 'Save'}</Button>
      </div>
    </form>
  );
}

// Uma playlist que já existe: busca o texto e a capa atuais e grava direto no Spotify.
function Existing({ target, start, ...props }) {
  const known = useStore('details')[target];
  const [error, setError] = useState('');
  useEffect(() => {
    loadDetails(target).catch((err) => setError(err.message));
  }, [target]);
  if (error && !known) return <Notice as="div" tone="error" live className="py-6">{error}</Notice>;
  if (!known) return <p role="status" className="py-6 text-c3">Loading the playlist…</p>;
  const save = async ({ name, description, cover }) => {
    const patch = {
      ...(name !== known.name && { name }),
      ...(description !== known.description && { description }),
      ...(cover && { cover: cover.image }),
    };
    if (Object.keys(patch).length) await changePlaylist(target, patch);
  };
  return <CustomizeForm {...props} target={target} details={known} start={{ ...known, cover: null, ...start }} onSave={save} />;
}

export function Customize({ open, onClose, existing, start, draft, onDraft, tracks, server }) {
  const close = useRef(null);
  const props = { tracks, server, onClose };
  return (
    <Dialog open={open} onDismiss={onClose} initialFocus={close} aria-labelledby="personalizar" className="m-0 h-dvh max-h-none w-full max-w-none open:flex">
      {open && (
        <div className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-xl border border-b3 bg-b6 p-5 shadow-2xl sm:px-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="personalizar" className="font-extrabold text-c1 text-xl">Customize playlist</h2>
            <button ref={close} type="button" aria-label="Close" onClick={onClose} className="-mr-2 grid size-10 place-items-center rounded-full text-c2 transition-colors hover:bg-b4 hover:text-c1"><PlayerIcon name="close" /></button>
          </div>
          {existing
            ? <Existing key={existing.id} {...props} target={existing.id} start={start} />
            : <CustomizeForm {...props} target="" start={{ name: draft.name, description: draft.description, cover: draft.cover, ...start }} onSave={(form) => onDraft({ ...draft, ...form })} />}
        </div>
      )}
    </Dialog>
  );
}

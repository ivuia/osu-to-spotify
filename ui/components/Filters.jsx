import { ChevronDownIcon, ChipGroup, ChoiceChips, cx, FilterRow, TextInput } from '@haruhimemoe/ui';
import { useRef, useState } from 'react';
import { num, plural } from '../format.js';
import { NO_FILTERS, setFilters, setGames, useStore } from '../store.js';
import { Icon } from './Icon.jsx';
import { StarRange } from './StarRange.jsx';

const withIcon = (icon, text) => <span className="flex items-center gap-1.5"><Icon name={icon} /><span className="self-baseline">{text}</span></span>;

const MODES = [
  { value: 'osu', label: withIcon('mode-osu', 'osu!') },
  { value: 'taiko', label: withIcon('mode-taiko', 'taiko') },
  { value: 'catch', label: withIcon('mode-catch', 'catch') },
  { value: 'mania', label: withIcon('mode-mania', 'mania') },
];
const PLAYED = [
  { value: '', label: 'All downloaded' },
  { value: 'played', label: 'Played' },
  { value: 'passed', label: 'Passed' },
];
const ORDERS = [
  { value: 'played', label: 'Last played' },
  { value: 'added', label: 'Last downloaded' },
  { value: 'stars', label: 'Hardest' },
  { value: 'artist', label: 'Artist' },
];
const FEW_COLLECTIONS = 14;
const starsText = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 1 });

// O que está filtrando agora, para a linha recolhida.
function describe(filters, games) {
  const { modes, played, minStars, maxStars, collections, limit } = filters;
  const parts = [];
  if (games.lazer) parts.push(games.stable ? 'stable and lazer' : 'lazer only');
  if (modes.length) parts.push(modes.map((m) => (m === 'osu' ? 'osu!' : m)).join(', '));
  if (played) parts.push(PLAYED.find((p) => p.value === played).label);
  if (minStars && maxStars) parts.push(`${starsText(Number(minStars))} to ${starsText(Number(maxStars))} stars`);
  else if (minStars) parts.push(`${starsText(Number(minStars))} stars or more`);
  else if (maxStars) parts.push(`up to ${starsText(Number(maxStars))} stars`);
  if (collections.length) parts.push(collections.length === 1 ? collections[0] : `${num(collections.length)} collections`);
  if (limit) parts.push(`limit of ${num(Number(limit))}`);
  return parts.join(' · ');
}

function Collections({ all, value, onChange }) {
  const [open, setOpen] = useState(false);
  const picked = new Set(value);
  // As escolhidas ficam sempre à vista, mesmo com a lista recolhida.
  const shown = open ? all : all.filter((c, i) => i < FEW_COLLECTIONS || picked.has(c.name));
  const options = shown.map((c) => ({
    value: c.name,
    label: <span className="flex items-center gap-1.5"><span className="max-w-64 truncate">{c.name}</span><span className="font-normal opacity-70">{num(c.maps)}</span></span>,
  }));
  return (
    <div className="flex flex-col items-start gap-2">
      <ChipGroup label="Collections" hideLabel options={options} value={value} onChange={onChange} />
      {all.length > FEW_COLLECTIONS && (
        <button type="button" className="font-bold text-h1 text-xs hover:text-c1" onClick={() => setOpen(!open)}>
          {open ? 'Show less' : `Show all (${num(all.length)})`}
        </button>
      )}
    </div>
  );
}

export function Filters({ server, total, disabled }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef(null);
  const filters = useStore('filters');
  const games = useStore('games');
  const { installs, library } = server;
  const usesHistory = Boolean(filters.played || filters.minStars || filters.maxStars || filters.collections.length);
  const active = usesHistory || filters.modes.length > 0 || Boolean(filters.limit);

  const gameOptions = ['stable', 'lazer'].map((game) => ({
    value: game,
    label: `osu! ${game}`,
    disabled,
    unavailableReason: installs[game] ? undefined : 'Not found on this computer',
  }));
  const pickGames = (picked) => {
    if (picked.length) setGames({ stable: picked.includes('stable'), lazer: picked.includes('lazer') });
  };

  return (
    <section aria-labelledby="filtros" className="rounded-[10px] bg-b4 text-c2">
      <div className="flex items-center gap-4 pr-5">
        <h2 className="min-w-0 flex-1">
          <button
            ref={toggle} type="button" aria-expanded={open} aria-controls="filtros-opcoes" onClick={() => setOpen(!open)}
            className="flex w-full items-center gap-3 rounded-[10px] py-4 pl-5 text-left"
          >
            <span id="filtros" className="font-bold text-c1 text-lg">Filters</span>
            <ChevronDownIcon className={cx('size-5 shrink-0 transition-[rotate] duration-150', open && 'rotate-180')} />
            <span className="shrink-0 text-c3 text-sm">{plural(total, 'song', 'songs')}</span>
            {!open && <span className="truncate text-c1 text-sm">{describe(filters, games)}</span>}
          </button>
        </h2>
        {active && !disabled && (
          <button
            type="button" className="shrink-0 font-bold text-h1 text-sm transition-colors hover:text-c1"
            onClick={() => {
              setFilters({ ...NO_FILTERS, order: filters.order });
              toggle.current.focus(); // este botão some ao limpar
            }}
          >
            Clear filters
          </button>
        )}
      </div>
      <div id="filtros-opcoes" hidden={!open} className="flex flex-col gap-3 px-5 pt-1 pb-5 [&[hidden]]:hidden">
        <FilterRow label="Game">
          <ChipGroup label="Game" hideLabel options={gameOptions} value={Object.keys(games).filter((g) => games[g])} onChange={pickGames} />
        </FilterRow>
        <FilterRow label="Mode">
          <ChipGroup label="Mode" hideLabel disabled={disabled} options={MODES} value={filters.modes} onChange={(modes) => setFilters({ modes })} />
        </FilterRow>
        <FilterRow label="Maps">
          <ChoiceChips label="Maps" hideLabel disabled={disabled} options={PLAYED} value={filters.played} onChange={(played) => setFilters({ played })} />
        </FilterRow>
        <FilterRow label="Stars" className="sm:items-center">
          <StarRange
            disabled={disabled} value={[Number(filters.minStars) || 0, filters.maxStars === '' ? 10 : Number(filters.maxStars)]}
            onChange={([low, high]) => setFilters({ minStars: low || '', maxStars: high === 10 ? '' : high })}
          />
        </FilterRow>
        {library.collections.length > 0 && (
          <FilterRow label="Collections">
            <fieldset disabled={disabled}>
              <Collections all={library.collections} value={filters.collections} onChange={(collections) => setFilters({ collections })} />
            </fieldset>
          </FilterRow>
        )}
        <FilterRow label="Order">
          <ChoiceChips label="Order" hideLabel disabled={disabled} options={ORDERS} value={filters.order} onChange={(order) => setFilters({ order })} />
        </FilterRow>
        <FilterRow label="Limit">
          <TextInput
            id="limite" label="Maximum number of songs" hideLabel type="number" min="1" placeholder="No limit" className="w-32" disabled={disabled}
            value={filters.limit} onChange={(e) => setFilters({ limit: e.target.value })}
          />
        </FilterRow>
        {games.lazer && usesHistory && (
          <p className="text-c3 text-sm">Play history, stars and collections are only available for stable. With these filters, lazer maps are left out.</p>
        )}
      </div>
    </section>
  );
}

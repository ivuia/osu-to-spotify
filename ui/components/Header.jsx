import { cx, GitHubIcon, HeaderMenu, SiteHeader } from '@haruhimemoe/ui';
import { useState } from 'react';
import { REPO } from '../repo.js';
import { logout } from '../store.js';
import { Icon } from './Icon.jsx';
import { closeMenu } from './press.js';

const TABS = [
  { page: 'playlist', href: '#playlist', label: 'Playlist' },
  { page: 'about', href: '#about', label: 'About' },
];

function Tabs({ page }) {
  return (
    <nav aria-label="Main" className="max-sm:order-last max-sm:basis-full">
      <ul className="flex gap-1">
        {TABS.map((tab) => (
          <li key={tab.page}>
            <a
              href={tab.href} aria-current={page === tab.page ? 'page' : undefined}
              className={cx('block rounded-full px-4 py-1.5 font-bold text-sm coarse:py-2.5', page === tab.page ? 'bg-b3 text-c1' : 'text-c3 hover:text-c1')}
            >
              {tab.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function SourceCode() {
  if (!REPO) {
    return <span role="img" aria-label="Source code on GitHub, coming soon" title="Source code (coming soon)" className="github grid size-9 place-items-center text-c4"><GitHubIcon /></span>;
  }
  return (
    <a href={REPO} target="_blank" rel="noreferrer" aria-label="Source code on GitHub" title="Source code" className="github grid size-9 place-items-center rounded-full text-c2 coarse:size-11">
      <GitHubIcon />
    </a>
  );
}

// A foto do perfil no Spotify, ou uma silhueta quando não há foto.
function Avatar({ photo }) {
  const [broken, setBroken] = useState(false);
  if (photo && !broken) return <img src={photo} alt="" referrerPolicy="no-referrer" className="size-8 rounded-full bg-b3 object-cover" onError={() => setBroken(true)} />;
  return (
    <span aria-hidden="true" className="grid size-8 place-items-center overflow-hidden rounded-full bg-b3 text-c2">
      <svg viewBox="0 0 24 24" fill="currentColor" className="size-5"><circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.600-6 8-6s8 2 8 6z" /></svg>
    </span>
  );
}

const MENU_ITEM = 'flex w-full items-center justify-between gap-3 rounded px-3 py-2 text-left font-semibold text-c1 text-sm transition-colors hover:bg-b4 coarse:py-3';

// Abre no site do Spotify, em outra aba.
function MenuLink({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={MENU_ITEM} onClick={(e) => closeMenu(e.currentTarget)}>
      {children}
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-4 text-c3"><path d="M7 2.500H2.500v11h11V9M9.500 2.500h4v4M13.500 2.500 7.500 8.500" /></svg>
    </a>
  );
}

export function Header({ server, page }) {
  return (
    <SiteHeader
      className="[&>div]:max-w-6xl"
      brand={(
        <>
          <span className="flex items-center gap-2 font-extrabold text-c1 text-lg">
            <Icon name="mode-osu" className="size-6 text-h1" />
            osu! to Spotify
          </span>
          <Tabs page={page} />
        </>
      )}
      actions={(
        <>
          <SourceCode />
          {server.connected && (
            <HeaderMenu className="account" label={<><span className="avatar"><Avatar photo={server.photo} /></span><span aria-hidden="true" className="name-tip"><span>{server.user}</span></span></>} buttonLabel={`Spotify account: ${server.user}`} buttonClassName="rounded-full coarse:min-w-11 coarse:justify-center">
              <MenuLink href="https://www.spotify.com/account/overview/">Account</MenuLink>
              {server.profileUrl && <MenuLink href={server.profileUrl}>Profile</MenuLink>}
              <button type="button" className={MENU_ITEM} onClick={logout}>Log out</button>
            </HeaderMenu>
          )}
        </>
      )}
    />
  );
}

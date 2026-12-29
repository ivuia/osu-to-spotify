import { useSyncExternalStore } from 'react';

// As abas ficam no endereço, para o botão voltar do navegador funcionar.
const PAGES = { '': 'playlist', '#playlist': 'playlist', '#about': 'about' };
let page = PAGES[location.hash] ?? 'playlist';
const scrolls = {};
// Senão o navegador rola a página antes de avisar da troca, e a posição guardada sai errada.
history.scrollRestoration = 'manual';

function follow(listener) {
  const onHash = () => {
    const next = PAGES[location.hash];
    if (!next || next === page) return; // "#main" é só o atalho para o conteúdo
    scrolls[page] = window.scrollY;
    page = next;
    listener();
  };
  window.addEventListener('hashchange', onHash);
  return () => window.removeEventListener('hashchange', onHash);
}

export const usePage = () => useSyncExternalStore(follow, () => page);
// Cada aba volta para onde estava.
export const restoreScroll = () => window.scrollTo(0, scrolls[page] ?? 0);

// O menu do kit fecha ao perder o foco. Nem todo navegador dá foco ao item clicado, por isso o focus antes.
export const closeMenu = (item) => { item.focus(); item.blur(); };

// O botão afunda um pouco ao ser pressionado.
export const PRESS = 'transition-[color,background-color,scale] active:not-disabled:scale-97';

// Botão secundário pequeno, com ícone.
export const PILL = 'flex h-9 items-center gap-2 whitespace-nowrap rounded-full bg-b3 px-3.5 font-bold text-c2 text-sm transition-colors hover:bg-b2 hover:text-c1 coarse:h-11';

import { cx } from '@haruhimemoe/ui';

// Ícones de traço, no mesmo peso dos do Spotify.
const LINES = {
  pencil: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  check: 'M5 12.500 10 17.500 19.500 7',
  external: 'M14 5h5v5M19 5l-8 8M18 14v5H5V6h5',
  upload: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4',
};
export const Line = ({ name, className }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cx('size-4 shrink-0', className)}><path d={LINES[name]} /></svg>
);

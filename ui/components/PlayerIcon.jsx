const FILLED = {
  play: 'M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.500 3.640A1 1 0 0 0 7 4.500z',
  pause: 'M6 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm8 0h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z',
  previous: 'M5 4h1.500a1 1 0 0 1 1 1v6L18.500 4.300A1 1 0 0 1 20 5.150v13.700a1 1 0 0 1-1.500.850L7.500 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z',
  next: 'M19 4h-1.500a1 1 0 0 0-1 1v6L5.500 4.300A1 1 0 0 0 4 5.150v13.700a1 1 0 0 0 1.500.850L16.500 13v6a1 1 0 0 0 1 1H19a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1z',
};
const DRAWN = {
  shuffle: 'M3 6h3.500c2 0 3.200 1 4.300 2.600l3.400 5.800C15.300 16 16.500 17 18.500 17H21M3 17h3.500c1.500 0 2.600-.600 3.500-1.600M14 8.600C15 7 16.500 6 18.500 6H21M18.500 3.500 21 6l-2.500 2.500M18.500 14.500 21 17l-2.500 2.500',
  repeat: 'M4 12V10a4 4 0 0 1 4-4h12M17 3l3 3-3 3M20 12v2a4 4 0 0 1-4 4H4M7 21l-3-3 3-3',
  volume: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',
  muted: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5',
  close: 'M6 6l12 12M18 6 6 18',
  heart: 'M12 20S3.500 15 3.500 9.200A4.700 4.700 0 0 1 12 6.500a4.700 4.700 0 0 1 8.500 2.700C20.500 15 12 20 12 20z',
};

// Ícones dos controles, na cor do texto. `solid` preenche os que são só contorno.
export function PlayerIcon({ name, solid = false, className = 'size-5' }) {
  const line = DRAWN[name];
  return (
    <svg
      aria-hidden="true" viewBox="0 0 24 24" className={className} fill={line && !solid ? 'none' : 'currentColor'}
      stroke={line ? 'currentColor' : 'none'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    >
      <path d={line ?? FILLED[name]} />
    </svg>
  );
}

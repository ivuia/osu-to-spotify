import { cx } from '@haruhimemoe/ui';
import crossCircle from '../assets/osu/cross-circle.png';
import modeCatch from '../assets/osu/mode-catch.png';
import modeMania from '../assets/osu/mode-mania.png';
import modeOsu from '../assets/osu/mode-osu.png';
import modeTaiko from '../assets/osu/mode-taiko.png';
import next from '../assets/osu/next.png';
import search from '../assets/osu/search.png';

const ICONS = {
  'cross-circle': crossCircle,
  'mode-catch': modeCatch,
  'mode-mania': modeMania,
  'mode-osu': modeOsu,
  'mode-taiko': modeTaiko,
  next,
  search,
};

export function Icon({ name, className }) {
  return <span aria-hidden="true" className={cx('icon size-4', className)} style={{ maskImage: `url("${ICONS[name]}")` }} />;
}

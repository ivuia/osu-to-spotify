import { Badge, SectionHeading, Surface, TextLink } from '@haruhimemoe/ui';
import { version } from '../../package.json';
import { Icon } from './Icon.jsx';

const link = (href, text) => <TextLink href={href} target="_blank">{text}</TextLink>;

const STEPS = [
  ['Reads your maps', 'Opens the osu! stable and lazer map lists. It only reads the game folder and never changes anything in it.'],
  ['Searches Spotify', 'Looks up each song by title and artist, then compares the name, artist and length.'],
  ['You review', 'Matched songs are already selected. Unsure ones stay out until you select them.'],
  ['Creates the playlist', 'Makes a new playlist or updates one that this tool created before.'],
];

const FACTS = [
  ['Search limit', 'Spotify limits the requests from each account and does not say how many are allowed. When you reach the limit, the page shows when it ends. Finished searches are saved.'],
  ['Stable and lazer', 'Stars, play history and collections are only available for stable. Stable songs play in full. Songs found only in lazer play a 10-second preview.'],
  ['New maps', 'Stable usually saves its map list only when it closes. If a map is missing, close the game and reload this page.'],
];

const PRIVACY = [
  ['On your computer', 'Access to your account, saved searches and settings stay in the tool’s data folder. Do not share that folder.'],
  ['Sent to Spotify', 'The title and artist of the songs you search, and the playlists you create or update, with their description and cover.'],
  ['Loaded from osu!', 'Covers and previews, requested by map number.'],
  ['Spotify permissions', 'See your private playlists, create or edit playlists, and upload their covers. The tool never sees your password.'],
];

const CREDITS = [
  { name: '@haruhimemoe/ui', href: 'https://github.com/haruhimemoe/ui', by: 'David (@dvhsh)', license: 'MIT', use: <>Interface components and colors, from {link('https://www.haruhime.moe/', 'haruhime.moe')}.</> },
  { name: 'osu-resources', href: 'https://github.com/ppy/osu-resources', by: 'ppy Pty Ltd', license: 'CC BY-NC 4.0', licenseHref: 'https://creativecommons.org/licenses/by-nc/4.0/deed.en', use: 'Background image, icons and stars. The files were recompressed, and the background was also resized.' },
  { name: 'osu!lazer', href: 'https://github.com/ppy/osu', by: 'ppy Pty Ltd', license: 'MIT', use: 'Look, colors and behavior of the star filter, rebuilt from the game’s code.' },
  { name: 'osu! game resources', href: 'https://resources.osucord.moe/', use: 'List of links to osu! resources, used as a reference.' },
  { name: 'Nunito', href: 'https://github.com/googlefonts/nunito', by: 'The Nunito Project Authors', license: 'OFL 1.1', licenseHref: 'https://openfontlicense.org/', use: 'Text font.' },
  { name: 'React', href: 'https://react.dev/', by: 'Meta', license: 'MIT', use: 'Interface foundation.' },
];

function Facts({ title, items }) {
  return (
    <Surface as="section" className="p-5">
      <SectionHeading>{title}</SectionHeading>
      <dl className="mt-4 flex flex-col gap-4">
        {items.map(([name, text]) => (
          <div key={name}>
            <dt className="font-bold text-c1">{name}</dt>
            <dd className="mt-0.5 text-c2">{text}</dd>
          </div>
        ))}
      </dl>
    </Surface>
  );
}

export function About({ headingRef }) {
  return (
    <>
      <Surface as="section" className="flex items-center gap-5 p-5 sm:p-8">
        <span className="shrink-0 max-sm:hidden"><Icon name="mode-osu" className="size-16 text-h1" /></span>
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 ref={headingRef} tabIndex={-1} className="font-extrabold text-3xl text-c1 outline-none">osu! to Spotify</h1>
            <Badge>version {version}</Badge>
          </div>
          <p className="mt-2 max-w-2xl text-c2 text-lg">Turns the songs in your osu! maps into a Spotify playlist. It runs on your computer.</p>
        </div>
      </Surface>

      <Surface as="section" className="p-5">
        <SectionHeading>How it works</SectionHeading>
        <ol className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([name, text], i) => (
            <li key={name}>
              <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-h1 font-extrabold text-b6">{i + 1}</span>
              <h3 className="mt-3 font-bold text-c1">{name}</h3>
              <p className="mt-0.5 text-c2">{text}</p>
            </li>
          ))}
        </ol>
      </Surface>

      <div className="grid gap-5 md:grid-cols-2">
        <Facts title="Good to know" items={FACTS} />
        <Facts title="Your data" items={PRIVACY} />
      </div>

      <Surface as="section" className="p-5">
        <SectionHeading>Credits</SectionHeading>
        <ul className="mt-2 divide-y divide-b3">
          {CREDITS.map(({ name, href, by, license, licenseHref, use }) => (
            <li key={name} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[14rem_minmax(0,1fr)_auto] sm:items-baseline">
              <div>
                <span className="font-bold">{link(href, name)}</span>
                {by && <span className="block text-c3 text-sm">{by}</span>}
              </div>
              <p className="text-c2">{use}</p>
              {license && <span className="text-c3 text-sm">{licenseHref ? link(licenseHref, license) : license}</span>}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-c2">Songs, covers and map images belong to their creators. Track data comes from Spotify.</p>
        <p className="mt-3 text-c2">Full text of the {link('/licenses.md', 'licenses for the code used on this page')}.</p>
      </Surface>
    </>
  );
}

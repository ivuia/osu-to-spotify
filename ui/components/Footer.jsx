import { TextLink } from '@haruhimemoe/ui';
import { REPO } from '../repo.js';

export function Footer() {
  return (
    <footer className="border-b4 border-t bg-b6 text-c4 text-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-6 gap-y-2 px-4 py-6">
        <p>Personal, non-commercial project. Not affiliated with osu!, ppy Pty Ltd or Spotify.</p>
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          <li>{REPO ? <TextLink href={REPO} target="_blank" className="text-c3">Source code</TextLink> : 'Source code (coming soon)'}</li>
          <li><TextLink href="#about" className="text-c3">About and credits</TextLink></li>
        </ul>
      </div>
    </footer>
  );
}

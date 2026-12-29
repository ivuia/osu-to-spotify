# osu! to Spotify

Reads the osu! maps (stable and lazer) on this computer, looks up each song on Spotify and builds a playlist.

You need Windows, [Node.js](https://nodejs.org) 22 or newer and a Spotify Premium account. There is nothing to install besides Node.

## First time

1. [Download the ZIP](https://github.com/ivuia/osu-to-spotify/archive/refs/heads/main.zip) and extract it, or clone the repository. Double-click `iniciar.bat`. The page opens at `http://127.0.0.1:8888`.
2. In the [Spotify developer dashboard](https://developer.spotify.com/dashboard), click **Create app**.
   - **Redirect URI**: `http://127.0.0.1:8888/callback`
   - Under APIs, check **Web API**.
3. Copy the app's **Client ID**, paste it on the page and authorize access.

Spotify requires Premium from whoever creates the app. To let someone else use the same app, add their account under **User Management** (up to five).

## How to use

1. If you only want some of your maps, open **Filters**: collections, played, passed, mode, stars.
2. Click **Search Spotify**.
3. Review. **Matched** songs are already selected. **Unsure** ones are left out and show why, such as "live version". Click a song's name to open its beatmap page on osu!, or a cover to see it large, as a 3D card. The ▶ on a cover opens the player and plays the map's song, and **Change** shows other tracks.
4. Create the playlist. **Customize** changes its name, description and cover: pick a ready-made design, one of the osu! community covers (727 included), the background of one of your maps, or upload your own image. It also works on playlists the tool already created. Later, when you download new maps, choose **Update** to add only what is missing.

## Good to know

- **Spotify limit**: each account has a request quota, and Spotify does not publish its size. In real use, it ran out after about 700 searches and only came back the next day. The page shows when you can search again. Finished searches are saved and never use quota twice. Each song is searched once; only at the end does the tool try again, with different words, for songs without a sure match. If you have many maps, start with the filters that matter most.
- **New maps in stable**: osu! usually saves the map list only when it closes. If a map is missing, close the game and reload the tool's page.
- **Lazer**: its files do not include stars, play history or collections, so those filters only work for stable.
- **Cut versions**: a "(TV Size)" or "(Cut Ver.)" map becomes the full song, when there is one.
- **Your data**: the tool only reads the osu! folder. Login, cache and settings stay in `data/`. Do not share that folder, because it contains the access to your account.
- **Sound**: stable songs play in full, straight from the osu! folder. Songs found only in lazer play a 10-second preview, because lazer does not say which file is the audio. The heart in the player selects the track for the tool's playlist; it does not like the song on Spotify.
- **Covers and previews**: they come from the osu! servers, by map number. Without internet, the list shows up without them.

## Code

| File | What it does |
| - | - |
| `server.mjs` | Local server and routes |
| `src/osu-stable.mjs` | Reads `osu!.db` and `collection.db` |
| `src/osu-lazer.mjs` | Reads lazer's `.osu` files |
| `src/songs.mjs` | Filters, and grouping of maps of the same song |
| `src/text.mjs`, `src/match.mjs` | Title cleanup and track matching |
| `src/audio.mjs` | Serves map audio to the page |
| `src/beats.mjs` | Reads the beat timing from the maps |
| `src/spotify.mjs` | Login, search, limits and playlists |
| `ui/` | Interface, in React with [@haruhimemoe/ui](https://www.npmjs.com/package/@haruhimemoe/ui) |
| `public/` | Built interface, which the server serves. Do not edit it: `npm run build` deletes and rebuilds the folder |

To change the interface, run `npm install` once. With the tool opened through `iniciar.bat`, `npm run dev:ui` shows changes right away. When you are done, `npm run build` updates `public/`.

Tests: `npm test`. They use a fake Spotify and never go online.

## Credits

The tool's **About** tab shows the same credits.

- Components and colors: [@haruhimemoe/ui](https://github.com/haruhimemoe/ui), from [haruhime.moe](https://www.haruhime.moe/) (MIT).
- Background, icons and stars: [ppy/osu-resources](https://github.com/ppy/osu-resources) (CC BY-NC 4.0, non-commercial use only). The changes are listed in [ui/assets/osu/LICENSE.md](ui/assets/osu/LICENSE.md).
- Star filter: look and colors from [osu!lazer](https://github.com/ppy/osu) (MIT).
- Font: [Nunito](https://github.com/googlefonts/nunito) (OFL 1.1).
- The licenses for everything bundled in the page are in `public/licenses.md`.

Personal, non-commercial project. Not affiliated with osu!, ppy Pty Ltd or Spotify.

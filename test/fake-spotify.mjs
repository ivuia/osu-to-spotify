// Imitação mínima da API do Spotify para testes. Não acessa a internet.
import { createHash } from 'node:crypto';
import http from 'node:http';

export async function startFakeSpotify({ port = 0, searchTracks = () => [] } = {}) {
  const fake = {
    scope: null, searches: [], playlists: new Map(), failNext: [], validTokens: new Set(), refreshes: 0, challenge: '',
  };
  let serial = 0;
  const issue = () => { const t = `token-${++serial}`; fake.validTokens.add(t); return t; };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://fake');
    let raw = '';
    for await (const c of req) raw += c;
    const send = (status, body, headers = {}) => {
      res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
      res.end(JSON.stringify(body));
    };

    if (url.pathname === '/authorize') {
      fake.challenge = url.searchParams.get('code_challenge');
      fake.scope = process.env.FAKE_SCOPE ?? url.searchParams.get('scope');
      delete process.env.FAKE_SCOPE; // só no primeiro login
      const back = new URL(url.searchParams.get('redirect_uri'));
      back.search = new URLSearchParams({ code: 'code-1', state: url.searchParams.get('state') });
      res.writeHead(302, { Location: String(back) });
      return res.end();
    }
    if (url.pathname === '/api/token') {
      const form = new URLSearchParams(raw);
      if (form.get('grant_type') === 'authorization_code') {
        const ok = createHash('sha256').update(form.get('code_verifier')).digest('base64url') === fake.challenge;
        if (!ok) return send(400, { error: 'invalid_grant', error_description: 'code_verifier was incorrect' });
      } else {
        fake.refreshes++;
        if (form.get('refresh_token') !== 'refresh-1') return send(400, { error: 'invalid_grant' });
      }
      return send(200, { access_token: issue(), token_type: 'Bearer', expires_in: 3600, scope: fake.scope, refresh_token: 'refresh-1' });
    }

    if (!fake.validTokens.has(req.headers.authorization?.replace('Bearer ', ''))) {
      return send(401, { error: { status: 401, message: 'The access token expired' } });
    }
    const failure = fake.failNext.shift();
    if (failure) return send(failure.status, { error: { status: failure.status, message: 'falha', ...failure.error } }, failure.headers);

    if (url.pathname === '/v1/me') return send(200, { id: 'teste', display_name: 'Conta de teste', images: [{ url: 'foto-300', width: 300 }, { url: 'foto-64', width: 64 }] });
    if (url.pathname === '/v1/search') {
      const limit = Number(url.searchParams.get('limit'));
      if (limit > 10) return send(400, { error: { status: 400, message: 'Invalid limit' } });
      const q = url.searchParams.get('q');
      fake.searches.push(q);
      return send(200, { tracks: { items: searchTracks(q) } });
    }
    if (url.pathname === '/v1/me/playlists' && req.method === 'POST') {
      const id = `pl${fake.playlists.size + 1}`;
      fake.playlists.set(id, { ...JSON.parse(raw), uris: [] });
      return send(201, { id, external_urls: { spotify: `https://open.spotify.com/playlist/${id}` } });
    }
    const list = url.pathname.match(/^\/v1\/playlists\/(\w+)(\/images)?$/);
    if (list && fake.playlists.has(list[1])) {
      const playlist = fake.playlists.get(list[1]);
      if (list[2]) {
        if (!fake.scope.includes('ugc-image-upload')) return send(403, { error: { status: 403, message: 'Insufficient client scope' } });
        if (req.headers['content-type'] !== 'image/jpeg' || !raw.startsWith('/9j/') || raw.length > 256 * 1024) return send(400, { error: { status: 400, message: 'Bad image' } });
        playlist.cover = raw;
        res.writeHead(202);
        return res.end();
      }
      if (req.method === 'PUT') {
        Object.assign(playlist, JSON.parse(raw));
        res.writeHead(200);
        return res.end();
      }
      const escaped = playlist.description?.replaceAll('&', '&amp;').replaceAll("'", '&#x27;');
      return send(200, { name: playlist.name, description: escaped, images: playlist.cover ? [{ url: `data:image/jpeg;base64,${playlist.cover}` }] : null });
    }
    const items = url.pathname.match(/^\/v1\/playlists\/(\w+)\/items$/);
    if (items && fake.playlists.has(items[1])) {
      const list = fake.playlists.get(items[1]).uris;
      if (req.method === 'POST') {
        const { uris } = JSON.parse(raw);
        if (uris.length > 100) return send(400, { error: { status: 400, message: 'Too many items' } });
        list.push(...uris);
        return send(201, { snapshot_id: 'x' });
      }
      const offset = Number(url.searchParams.get('offset'));
      const page = list.slice(offset, offset + 100);
      return send(200, { items: page.map((uri) => ({ item: { uri } })), next: offset + 100 < list.length ? 'mais' : null });
    }
    return send(404, { error: { status: 404, message: 'Not found' } });
  });
  await new Promise((r) => { server.listen(port, '127.0.0.1', r); });
  fake.url = `http://127.0.0.1:${server.address().port}`;
  fake.close = () => { server.closeAllConnections(); return new Promise((r) => { server.close(r); }); };
  return fake;
}

export const track = (id, name, artists, sec) => ({
  uri: `spotify:track:${id}`, name, duration_ms: sec * 1000,
  artists: artists.map((a) => ({ name: a })), album: { name: 'Álbum', images: [] },
  external_urls: { spotify: `https://open.spotify.com/track/${id}` },
});

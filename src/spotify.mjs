// Cliente da Web API do Spotify: login PKCE (sem client secret), busca e playlists.
import { createHash, randomBytes } from 'node:crypto';
import { appendFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ACCOUNTS = process.env.SPOTIFY_ACCOUNTS_URL ?? 'https://accounts.spotify.com';
const API = process.env.SPOTIFY_API_URL ?? 'https://api.spotify.com/v1';
const COVER_SCOPE = 'ugc-image-upload';
const SCOPES = `playlist-modify-private playlist-modify-public playlist-read-private ${COVER_SCOPE}`;
const MAX_ATTEMPTS = 5;
const LONGEST_WAIT_S = 90; // espera maior que isso é tratada como cota esgotada

// O Spotify devolve a descrição com &amp; e afins.
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plainText = (html) => html.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
  if (name) return ENTITIES[name] ?? all;
  return String.fromCodePoint(hex ? parseInt(hex, 16) : Number(dec));
});

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

export class SpotifyError extends Error {
  constructor(message, { status = 0, kind = 'error', retryAt = 0 } = {}) {
    super(message);
    this.status = status;
    this.kind = kind; // 'error' | 'auth' | 'quota'
    this.retryAt = retryAt;
  }
}

export function quotaError(retryAt) {
  const when = new Date(retryAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
  return new SpotifyError(`Spotify limited requests from your account until ${when}.`, { status: 429, kind: 'quota', retryAt });
}

export class Spotify {
  constructor(dataDir) {
    this.dir = dataDir;
    this.tokenFile = path.join(dataDir, 'token.json');
    this.cacheFile = path.join(dataDir, 'buscas.jsonl');
    this.clientId = '';
    this.token = null;
    this.pending = null; // login em andamento
    this.cache = new Map();
    this.nextSlot = 0;
    this.gapMs = 150; // intervalo entre pedidos; cresce se o Spotify reclamar
  }

  async load(clientId) {
    this.clientId = clientId;
    await mkdir(this.dir, { recursive: true });
    try {
      const saved = JSON.parse(await readFile(this.tokenFile, 'utf8'));
      if (saved.clientId === clientId) this.token = saved;
    } catch { /* ainda sem login */ }
    try {
      for (const line of (await readFile(this.cacheFile, 'utf8')).split('\n')) {
        if (!line) continue;
        try {
          const { q, t } = JSON.parse(line);
          this.cache.set(q, t);
        } catch { /* linha cortada por um fechamento no meio da gravação */ }
      }
    } catch { /* cache vazio */ }
  }

  async setClientId(clientId) {
    if (clientId === this.clientId) return;
    this.clientId = clientId;
    await this.logout();
  }

  async logout() {
    this.token = null;
    await rm(this.tokenFile, { force: true });
  }

  get connected() {
    return Boolean(this.token?.refreshToken);
  }

  // Quem entrou antes de a capa existir só dá essa permissão ao conectar de novo.
  get canSetCover() {
    return Boolean(this.token?.scope?.split(' ').includes(COVER_SCOPE));
  }

  // ---- login ----

  loginUrl(redirectUri) {
    const verifier = randomBytes(64).toString('base64url');
    const state = randomBytes(16).toString('base64url');
    this.pending = { verifier, state, redirectUri };
    const query = new URLSearchParams({
      client_id: this.clientId,
      response_type: 'code',
      redirect_uri: redirectUri,
      state,
      scope: SCOPES,
      code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    });
    return `${ACCOUNTS}/authorize?${query}`;
  }

  async finishLogin(params) {
    const pending = this.pending;
    if (!pending || params.get('state') !== pending.state) {
      throw new SpotifyError('The login response does not match. Try connecting again.', { kind: 'auth' });
    }
    this.pending = null;
    if (params.get('error')) {
      throw new SpotifyError('Access was not authorized on Spotify.', { kind: 'auth' });
    }
    await this.requestToken({
      grant_type: 'authorization_code',
      code: params.get('code') ?? '',
      redirect_uri: pending.redirectUri,
      client_id: this.clientId,
      code_verifier: pending.verifier,
    });
    await this.loadProfile();
  }

  async loadProfile() {
    const me = await this.api('GET', '/me');
    // A menor foto que ainda fica nítida no cabeçalho; '' quando o perfil não tem foto.
    const photos = (me.images ?? []).toSorted((a, b) => a.width - b.width);
    this.token.user = me.display_name || me.id;
    this.token.photo = (photos.find((p) => p.width >= 64) ?? photos.at(-1))?.url ?? '';
    this.token.profileUrl = me.external_urls?.spotify ?? `https://open.spotify.com/user/${encodeURIComponent(me.id)}`;
    await this.saveToken();
  }

  async requestToken(fields) {
    const res = await fetch(`${ACCOUNTS}/api/token`, { method: 'POST', body: new URLSearchParams(fields) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status >= 500) throw new SpotifyError('Spotify login is down. Try again in a little while.', { status: res.status });
      await this.logout();
      throw new SpotifyError(`Connect to Spotify again (${json.error_description ?? json.error ?? res.status}).`, { status: res.status, kind: 'auth' });
    }
    this.token = {
      ...this.token,
      clientId: this.clientId,
      accessToken: json.access_token,
      refreshToken: json.refresh_token ?? this.token?.refreshToken,
      scope: json.scope ?? this.token?.scope,
      expiresAt: Date.now() + json.expires_in * 1000,
    };
    await this.saveToken();
  }

  saveToken() {
    return writeFile(this.tokenFile, JSON.stringify(this.token), { mode: 0o600 });
  }

  // Vários pedidos simultâneos compartilham a mesma renovação.
  refresh() {
    this.refreshing ??= this.requestToken({
      grant_type: 'refresh_token',
      refresh_token: this.token.refreshToken,
      client_id: this.clientId,
    }).finally(() => { this.refreshing = null; });
    return this.refreshing;
  }

  // ---- pedidos ----

  async waitTurn() {
    const now = Date.now();
    const slot = Math.max(now, this.nextSlot);
    this.nextSlot = slot + this.gapMs;
    if (slot > now) await sleep(slot - now);
  }

  // Um objeto vai como JSON; um texto é uma imagem JPEG em base64.
  async api(method, route, body) {
    if (!this.connected) throw new SpotifyError('Connect to Spotify first.', { kind: 'auth' });
    let refreshed = false;
    for (let attempt = 1; ; attempt++) {
      if (this.token.expiresAt - Date.now() < 60_000) await this.refresh();
      await this.waitTurn();

      let res;
      try {
        res = await fetch(API + route, {
          method,
          headers: {
            Authorization: `Bearer ${this.token.accessToken}`,
            ...(body ? { 'Content-Type': typeof body === 'string' ? 'image/jpeg' : 'application/json' } : {}),
          },
          body: typeof body === 'object' ? JSON.stringify(body) : body,
          signal: AbortSignal.timeout(20_000),
        });
      } catch (err) {
        // Criar playlist ou adicionar faixas pode ter funcionado mesmo sem resposta;
        // repetir duplicaria, então só o resto é refeito.
        if (method === 'POST' || attempt >= MAX_ATTEMPTS) {
          throw new SpotifyError(`No response from Spotify (${err.name}).`);
        }
        await sleep(1000 * attempt);
        continue;
      }

      if (res.ok) {
        const text = await res.text();
        return text ? JSON.parse(text) : {};
      }
      const error = (await res.json().catch(() => ({}))).error ?? {};

      if (res.status === 401 && !refreshed) {
        refreshed = true;
        await this.refresh();
        continue;
      }
      if (res.status === 429) {
        const wait = Number(res.headers.get('retry-after')) || 2 ** attempt;
        if (error.reason === 'QUOTA_EXCEEDED' || wait > LONGEST_WAIT_S) throw quotaError(Date.now() + wait * 1000);
        if (attempt < MAX_ATTEMPTS) {
          this.gapMs = Math.min(this.gapMs * 1.5, 2000);
          this.nextSlot = Math.max(this.nextSlot, Date.now() + wait * 1000);
          continue;
        }
      }
      if (res.status >= 500 && method !== 'POST' && attempt < MAX_ATTEMPTS) {
        await sleep(1000 * attempt);
        continue;
      }
      if (res.status === 403) {
        throw new SpotifyError(
          `Spotify refused the request (${error.message ?? 'no details'}). Check that the account that owns the app has Premium and that your account is added under User Management.`,
          { status: 403 },
        );
      }
      throw new SpotifyError(`Spotify error ${res.status}: ${error.message ?? 'no details'}`, {
        status: res.status, kind: res.status === 401 ? 'auth' : 'error',
      });
    }
  }

  savedSearch(query) {
    return this.cache.get(query);
  }

  async search(query) {
    if (this.cache.has(query)) return this.cache.get(query);
    const params = new URLSearchParams({ q: query, type: 'track', limit: '10' });
    const json = await this.api('GET', `/search?${params}`);
    const tracks = (json.tracks?.items ?? []).filter(Boolean).map((t) => ({
      uri: t.uri,
      url: t.external_urls?.spotify ?? '',
      name: t.name,
      artists: t.artists.map((a) => a.name),
      album: t.album?.name ?? '',
      image: t.album?.images?.at(-1)?.url ?? '',
      durationMs: t.duration_ms,
    }));
    this.cache.set(query, tracks);
    await appendFile(this.cacheFile, `${JSON.stringify({ q: query, t: tracks })}\n`);
    return tracks;
  }

  // ---- playlists ----

  createPlaylist({ name, isPublic, description }) {
    return this.api('POST', '/me/playlists', { name, public: isPublic, description });
  }

  async playlistDetails(id) {
    const list = await this.api('GET', `/playlists/${id}?fields=name,description,images`);
    return { name: list.name, description: plainText(list.description ?? ''), image: list.images?.[0]?.url ?? '' };
  }

  changePlaylist(id, details) {
    return this.api('PUT', `/playlists/${id}`, details);
  }

  setCover(id, jpegBase64) {
    return this.api('PUT', `/playlists/${id}/images`, jpegBase64);
  }

  async playlistUris(id) {
    const uris = new Set();
    for (let offset = 0; ; offset += 100) {
      const page = await this.api('GET', `/playlists/${id}/items?limit=100&offset=${offset}`);
      for (const entry of page.items ?? []) {
        const uri = (entry.item ?? entry.track)?.uri;
        if (uri) uris.add(uri);
      }
      if (!page.next) return uris;
    }
  }

  async addToPlaylist(id, uris, onProgress = () => {}) {
    for (let i = 0; i < uris.length; i += 100) {
      await this.api('POST', `/playlists/${id}/items`, { uris: uris.slice(i, i + 100) });
      onProgress(Math.min(i + 100, uris.length));
    }
  }
}

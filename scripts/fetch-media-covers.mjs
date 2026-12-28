import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument } from 'yaml';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT_DIR, '.env');
const MEDIA_YAML_PATH = path.join(ROOT_DIR, 'src', 'data', 'media.yaml');
const OUTPUT_DIR = path.join(ROOT_DIR, 'public', 'assets', 'images', 'media');
const PUBLIC_URL_PREFIX = '/assets/images/media';

const FETCH_TIMEOUT_MS = 15000;
const MIN_IMAGE_BYTES = 1024;
const USER_AGENT = 'lyonwu21.github.io/fetch-media-covers';

function printHelp() {
  console.log(`Usage: node scripts/fetch-media-covers.mjs [options]

Fetch missing Library cover images into public/assets/images/media/ and update
src/data/media.yaml in place while preserving comments and formatting.

Options:
  --dry-run       Resolve cover URLs without downloading or writing files
  --force         Re-fetch covers even when an item already has a cover field
  --id <id>       Only process matching item ID(s) (repeatable or comma-separated)
  -h, --help      Show this help message

Environment variables (loaded from .env if present, without overriding process.env):
  TMDB_ACCESS_TOKEN     TMDB v4 Read Access Token (recommended)
  TMDB_API_KEY          TMDB v3 API Key (optional fallback)
  IGDB_CLIENT_ID        Twitch / IGDB Client ID
  IGDB_CLIENT_SECRET    Twitch / IGDB Client Secret (for OAuth token exchange)
  IGDB_ACCESS_TOKEN     Pre-generated IGDB Bearer token (optional)
  GOOGLE_BOOKS_API_KEY  Google Books API Key (optional)`);
}

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    const key = match[1];
    if (process.env[key] !== undefined && process.env[key] !== '') continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function parseArgs(argv) {
  const options = {
    help: false,
    dryRun: false,
    force: false,
    ids: new Set(),
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      options.help = true;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--force') {
      options.force = true;
    } else if (arg === '--id') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error('Missing value for --id');
      }
      i += 1;
      for (const id of next.split(',')) {
        const trimmed = id.trim();
        if (trimmed) options.ids.add(trimmed);
      }
    } else if (arg.startsWith('--id=')) {
      const value = arg.slice('--id='.length);
      for (const id of value.split(',')) {
        const trimmed = id.trim();
        if (trimmed) options.ids.add(trimmed);
      }
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  return options;
}

function formatFetchError(err) {
  const cause = err?.cause?.code || err?.cause?.message;
  if (cause && !String(err?.message || '').includes(String(cause))) {
    return `${err.message} (${cause})`;
  }
  return err?.message || String(err);
}

const SENSITIVE_QUERY_PARAMS = new Set(['api_key', 'key', 'client_secret', 'access_token']);

function redactUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    for (const param of SENSITIVE_QUERY_PARAMS) {
      if (parsed.searchParams.has(param)) {
        parsed.searchParams.set(param, '***');
      }
    }
    return parsed.toString();
  } catch {
    return String(rawUrl).replace(
      /([?&](?:api_key|key|client_secret|access_token)=)[^&]*/gi,
      '$1***'
    );
  }
}

async function fetchJson(url, init = {}) {
  const headers = new Headers(init.headers);
  if (!headers.has('User-Agent')) {
    headers.set('User-Agent', USER_AGENT);
  }
  let res;
  try {
    res = await fetch(url, {
      ...init,
      headers,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (err) {
    throw new Error(formatFetchError(err), { cause: err });
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const snippet = detail.replace(/\s+/g, ' ').slice(0, 160);
    const httpErr = new Error(`HTTP ${res.status} for ${redactUrl(url)}${snippet ? `: ${snippet}` : ''}`);
    httpErr.status = res.status;
    throw httpErr;
  }
  return res.json();
}

function hasTmdbCreds() {
  return Boolean(process.env.TMDB_ACCESS_TOKEN || process.env.TMDB_API_KEY);
}

function buildTmdbRequest(pathname, params = {}) {
  const url = new URL(`https://api.themoviedb.org/3${pathname}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      url.searchParams.set(k, String(v));
    }
  }
  const headers = {};
  if (process.env.TMDB_ACCESS_TOKEN) {
    headers.Authorization = `Bearer ${process.env.TMDB_ACCESS_TOKEN}`;
  } else if (process.env.TMDB_API_KEY) {
    url.searchParams.set('api_key', process.env.TMDB_API_KEY);
  }
  return { url: url.toString(), headers };
}

function pickTmdbPosterUrl(item) {
  return item?.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : null;
}

async function resolveTmdbById(mediaType, id) {
  const { url, headers } = buildTmdbRequest(`/${mediaType}/${id}`, { language: 'zh-CN' });
  const data = await fetchJson(url, { headers });
  const poster = pickTmdbPosterUrl(data);
  if (poster) return poster;
  const fallbackReq = buildTmdbRequest(`/${mediaType}/${id}`);
  const fallbackData = await fetchJson(fallbackReq.url, { headers: fallbackReq.headers });
  return pickTmdbPosterUrl(fallbackData);
}

async function resolveTmdbBySearch(title) {
  const firstReq = buildTmdbRequest('/search/multi', {
    query: title,
    language: 'zh-CN',
    include_adult: 'false',
  });
  const firstData = await fetchJson(firstReq.url, { headers: firstReq.headers });
  const firstHit = (firstData?.results || []).find(
    (entry) => (entry.media_type === 'movie' || entry.media_type === 'tv') && entry.poster_path
  );
  if (firstHit) return pickTmdbPosterUrl(firstHit);

  const retryReq = buildTmdbRequest('/search/multi', {
    query: title,
    include_adult: 'false',
  });
  const retryData = await fetchJson(retryReq.url, { headers: retryReq.headers });
  const retryHit = (retryData?.results || []).find(
    (entry) => (entry.media_type === 'movie' || entry.media_type === 'tv') && entry.poster_path
  );
  return retryHit ? pickTmdbPosterUrl(retryHit) : null;
}

function pickBangumiImage(images) {
  return images?.large || images?.common || images?.medium || null;
}

async function resolveBangumiById(id) {
  const data = await fetchJson(`https://api.bgm.tv/v0/subjects/${id}`);
  return pickBangumiImage(data?.images);
}

async function resolveBangumiBySearch(title) {
  const data = await fetchJson('https://api.bgm.tv/v0/search/subjects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      keyword: title,
      filter: { type: [2, 6] },
    }),
  });
  const hit = (data?.data || []).find((entry) => pickBangumiImage(entry?.images));
  return hit ? pickBangumiImage(hit.images) : null;
}

async function resolveScreenCandidates({ title, link }) {
  const candidates = [];
  const errors = [];

  if (link) {
    const tmdbMatch = link.match(/themoviedb\.org\/(movie|tv)\/(\d+)/i);
    if (tmdbMatch && hasTmdbCreds()) {
      try {
        const url = await resolveTmdbById(tmdbMatch[1].toLowerCase(), tmdbMatch[2]);
        if (url) candidates.push({ url, source: 'TMDB (link)' });
      } catch (err) {
        errors.push(`TMDB (link): ${err.message}`);
      }
    }

    const bgmMatch = link.match(/(?:bgm\.tv|bangumi\.tv)\/subject\/(\d+)/i);
    if (bgmMatch) {
      try {
        const url = await resolveBangumiById(bgmMatch[1]);
        if (url) candidates.push({ url, source: 'Bangumi (link)' });
      } catch (err) {
        errors.push(`Bangumi (link): ${err.message}`);
      }
    }
  }

  if (candidates.length === 0 && hasTmdbCreds()) {
    try {
      const url = await resolveTmdbBySearch(title);
      if (url) candidates.push({ url, source: 'TMDB' });
    } catch (err) {
      errors.push(`TMDB: ${err.message}`);
    }
  }

  if (candidates.length === 0) {
    try {
      const url = await resolveBangumiBySearch(title);
      if (url) candidates.push({ url, source: 'Bangumi' });
    } catch (err) {
      errors.push(`Bangumi: ${err.message}`);
    }
  }

  return { candidates, errors };
}

let cachedIgdbToken = null;

function hasIgdbCreds() {
  return Boolean(
    process.env.IGDB_CLIENT_ID && (process.env.IGDB_ACCESS_TOKEN || process.env.IGDB_CLIENT_SECRET)
  );
}

async function getIgdbAccessToken(forceRefresh = false) {
  if (!forceRefresh && cachedIgdbToken) {
    return cachedIgdbToken;
  }
  if (!forceRefresh && process.env.IGDB_ACCESS_TOKEN) {
    return process.env.IGDB_ACCESS_TOKEN;
  }
  if (!process.env.IGDB_CLIENT_SECRET) {
    throw new Error('Missing IGDB_CLIENT_SECRET for Twitch OAuth token exchange');
  }
  const body = new URLSearchParams({
    client_id: process.env.IGDB_CLIENT_ID,
    client_secret: process.env.IGDB_CLIENT_SECRET,
    grant_type: 'client_credentials',
  });
  const data = await fetchJson('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    body,
  });
  if (!data?.access_token) {
    throw new Error('Twitch OAuth response did not include access_token');
  }
  cachedIgdbToken = data.access_token;
  return cachedIgdbToken;
}

function escapeApicalypseString(value) {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

async function queryIgdbGames(title, token) {
  const escapedTitle = escapeApicalypseString(title);
  const query = `search "${escapedTitle}"; fields name,cover.image_id; where cover != null; limit 5;`;
  return fetchJson('https://api.igdb.com/v4/games', {
    method: 'POST',
    headers: {
      'Client-ID': process.env.IGDB_CLIENT_ID,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'text/plain',
    },
    body: query,
  });
}

async function resolveIgdbBySearch(title) {
  let token = await getIgdbAccessToken(false);
  let results;
  try {
    results = await queryIgdbGames(title, token);
  } catch (err) {
    if (err.status === 401 && process.env.IGDB_CLIENT_SECRET) {
      token = await getIgdbAccessToken(true);
      results = await queryIgdbGames(title, token);
    } else {
      throw err;
    }
  }
  if (!Array.isArray(results) || results.length === 0) return null;
  const lower = title.trim().toLowerCase();
  const exact = results.find((entry) => entry?.name?.trim().toLowerCase() === lower && entry?.cover?.image_id);
  const chosen = exact || results.find((entry) => entry?.cover?.image_id);
  if (!chosen) return null;
  return `https://images.igdb.com/igdb/image/upload/t_cover_big/${chosen.cover.image_id}.jpg`;
}

async function resolveSteamBySearch(title) {
  const url = new URL('https://store.steampowered.com/api/storesearch/');
  url.searchParams.set('term', title);
  url.searchParams.set('l', 'english');
  url.searchParams.set('cc', 'US');
  const data = await fetchJson(url.toString());
  const first = (data?.items || [])[0];
  if (!first?.id) return [];
  const urls = [
    {
      url: `https://cdn.akamai.steamstatic.com/steam/apps/${first.id}/library_600x900.jpg`,
      source: 'Steam',
    },
  ];
  if (first.tiny_image) {
    urls.push({ url: first.tiny_image, source: 'Steam (tiny_image)' });
  }
  return urls;
}

async function resolveGameCandidates({ title, link }) {
  const candidates = [];
  const errors = [];

  if (link) {
    const steamMatch = link.match(/store\.steampowered\.com\/app\/(\d+)/i);
    if (steamMatch) {
      candidates.push({
        url: `https://cdn.akamai.steamstatic.com/steam/apps/${steamMatch[1]}/library_600x900.jpg`,
        source: 'Steam (link)',
      });
    }
  }

  if (candidates.length === 0 && hasIgdbCreds()) {
    try {
      const url = await resolveIgdbBySearch(title);
      if (url) candidates.push({ url, source: 'IGDB' });
    } catch (err) {
      errors.push(`IGDB: ${err.message}`);
    }
  }

  if (candidates.length === 0) {
    try {
      const steamUrls = await resolveSteamBySearch(title);
      candidates.push(...steamUrls);
    } catch (err) {
      errors.push(`Steam: ${err.message}`);
    }
  }

  return { candidates, errors };
}

function buildGoogleBooksImageCandidates(rawUrl) {
  const httpsUrl = rawUrl.replace(/^http:\/\//i, 'https://');
  const results = [];
  try {
    const upgraded = new URL(httpsUrl);
    upgraded.searchParams.delete('edge');
    upgraded.searchParams.set('zoom', '2');
    const upgradedStr = upgraded.toString();
    if (upgradedStr !== httpsUrl) {
      results.push({ url: upgradedStr, source: 'Google Books (zoom=2)' });
    }
  } catch {
    // Ignore URL parsing issues and keep original URL.
  }
  results.push({ url: httpsUrl, source: 'Google Books' });
  return results;
}

async function searchGoogleBooks(query) {
  const url = new URL('https://www.googleapis.com/books/v1/volumes');
  url.searchParams.set('q', query);
  url.searchParams.set('maxResults', '5');
  if (process.env.GOOGLE_BOOKS_API_KEY) {
    url.searchParams.set('key', process.env.GOOGLE_BOOKS_API_KEY);
  }
  const data = await fetchJson(url.toString());
  const hit = (data?.items || []).find(
    (entry) => entry?.volumeInfo?.imageLinks?.thumbnail || entry?.volumeInfo?.imageLinks?.smallThumbnail
  );
  const rawUrl = hit?.volumeInfo?.imageLinks?.thumbnail || hit?.volumeInfo?.imageLinks?.smallThumbnail;
  return rawUrl ? buildGoogleBooksImageCandidates(rawUrl) : [];
}

async function searchOpenLibrary(title, creator) {
  const params = new URLSearchParams({ title, limit: '5' });
  if (creator) params.set('author', creator);
  let data = await fetchJson(`https://openlibrary.org/search.json?${params.toString()}`);
  let hit = (data?.docs || []).find((doc) => doc?.cover_i);
  if (!hit && creator) {
    const fallbackParams = new URLSearchParams({ title, limit: '5' });
    data = await fetchJson(`https://openlibrary.org/search.json?${fallbackParams.toString()}`);
    hit = (data?.docs || []).find((doc) => doc?.cover_i);
  }
  if (!hit?.cover_i) return [];
  return [
    {
      url: `https://covers.openlibrary.org/b/id/${hit.cover_i}-L.jpg?default=false`,
      source: 'Open Library',
    },
  ];
}

async function resolveBookCandidates({ id, title, creator }) {
  const candidates = [];
  const errors = [];
  const isNonAscii = /[^\x00-\x7F]/.test(title);
  const slugTitle = id ? id.replace(/[-_]+/g, ' ').trim() : '';

  try {
    const primaryQuery = creator ? `${title} ${creator}` : title;
    let gb = await searchGoogleBooks(primaryQuery);
    if (gb.length === 0 && creator) {
      gb = await searchGoogleBooks(title);
    }
    candidates.push(...gb);
  } catch (err) {
    errors.push(`Google Books: ${err.message}`);
  }

  try {
    let ol = await searchOpenLibrary(title, creator);
    if (ol.length === 0 && isNonAscii && slugTitle) {
      ol = await searchOpenLibrary(slugTitle, creator);
    }
    candidates.push(...ol);
  } catch (err) {
    errors.push(`Open Library: ${err.message}`);
  }

  try {
    const primaryTerm = creator ? `${title} ${creator}` : title;
    let ebookUrl = await searchItunes(primaryTerm, 'ebook');
    if (!ebookUrl && creator) {
      ebookUrl = await searchItunes(title, 'ebook');
    }
    if (!ebookUrl && isNonAscii && slugTitle) {
      ebookUrl = await searchItunes(creator ? `${slugTitle} ${creator}` : slugTitle, 'ebook');
      if (!ebookUrl && creator) {
        ebookUrl = await searchItunes(slugTitle, 'ebook');
      }
    }
    if (ebookUrl) {
      candidates.push({ url: ebookUrl, source: 'iTunes ebook' });
    }
  } catch (err) {
    errors.push(`iTunes ebook: ${err.message}`);
  }

  return { candidates, errors };
}

async function searchItunes(term, entity) {
  const url = new URL('https://itunes.apple.com/search');
  url.searchParams.set('term', term);
  url.searchParams.set('entity', entity);
  url.searchParams.set('limit', '5');
  const data = await fetchJson(url.toString());
  const hit = (data?.results || []).find((entry) => entry?.artworkUrl100);
  if (!hit) return null;
  return hit.artworkUrl100.replace('100x100bb', '600x600bb');
}

async function resolveMusicCandidates({ title, creator }) {
  const candidates = [];
  const errors = [];
  const attempts = [
    { term: creator ? `${title} ${creator}` : title, entity: 'album', label: 'iTunes album' },
  ];
  if (creator) {
    attempts.push({ term: title, entity: 'album', label: 'iTunes album (title)' });
  }
  attempts.push({ term: creator ? `${title} ${creator}` : title, entity: 'song', label: 'iTunes song' });

  for (const attempt of attempts) {
    try {
      const url = await searchItunes(attempt.term, attempt.entity);
      if (url) {
        candidates.push({ url, source: attempt.label });
        break;
      }
    } catch (err) {
      errors.push(`${attempt.label}: ${err.message}`);
    }
  }

  return { candidates, errors };
}

async function resolveCoverCandidates(entry) {
  switch (entry.type) {
    case 'screen':
      return resolveScreenCandidates(entry);
    case 'game':
      return resolveGameCandidates(entry);
    case 'book':
      return resolveBookCandidates(entry);
    case 'music':
      return resolveMusicCandidates(entry);
    default:
      return { candidates: [], errors: [`Unsupported type: ${entry.type}`] };
  }
}

function extensionFromContentType(contentType) {
  const mime = (contentType || '').split(';')[0].trim().toLowerCase();
  if (mime === 'image/png') return '.png';
  if (mime === 'image/webp') return '.webp';
  return '.jpg';
}

async function downloadImage(url) {
  let res;
  try {
    res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (err) {
    throw new Error(formatFetchError(err), { cause: err });
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.toLowerCase().startsWith('image/')) {
    throw new Error(`Unexpected content-type: ${contentType || '(empty)'}`);
  }
  const arrayBuffer = await res.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  if (buffer.length <= MIN_IMAGE_BYTES) {
    throw new Error(`Image too small (${buffer.length} bytes)`);
  }
  return { buffer, ext: extensionFromContentType(contentType) };
}

function sanitizeFilenameId(id) {
  return String(id).replace(/[^a-zA-Z0-9_-]/g, '-');
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${err.message}`);
    printHelp();
    process.exit(1);
  }

  if (options.help) {
    printHelp();
    return;
  }

  loadEnvFile(ENV_PATH);

  const rawYaml = fs.readFileSync(MEDIA_YAML_PATH, 'utf8');
  const doc = parseDocument(rawYaml);
  const items = doc.contents?.items;
  if (!Array.isArray(items)) {
    throw new Error('src/data/media.yaml must contain a YAML sequence.');
  }

  const stats = { ok: 0, dryRun: 0, skip: 0, miss: 0, err: 0 };
  let modified = false;

  for (const node of items) {
    const id = String(node.get('id') ?? '').trim();
    const title = String(node.get('title') ?? '').trim();
    const creator = String(node.get('creator') ?? '').trim();
    const type = String(node.get('type') ?? '').trim();
    const link = String(node.get('link') ?? '').trim();
    const existingCover = String(node.get('cover') ?? '').trim();

    if (!id || !title || !type) {
      stats.skip += 1;
      console.log(`[SKIP] (invalid entry) missing id/title/type`);
      continue;
    }

    if (options.ids.size > 0 && !options.ids.has(id)) {
      continue;
    }

    if (existingCover && !options.force) {
      stats.skip += 1;
      console.log(`[SKIP] ${id} (already has cover: ${existingCover})`);
      continue;
    }

    const { candidates, errors } = await resolveCoverCandidates({ id, title, creator, type, link });

    if (candidates.length === 0) {
      if (errors.length > 0) {
        stats.err += 1;
        console.log(`[ERR]  ${id} (${type}: ${title}) -> ${errors.join(' | ')}`);
      } else {
        stats.miss += 1;
        console.log(`[MISS] ${id} (${type}: ${title}) -> no cover found`);
      }
      continue;
    }

    if (options.dryRun) {
      stats.dryRun += 1;
      const primary = candidates[0];
      const fallbackNote = errors.length > 0 ? `; fallback after: ${errors.join(' | ')}` : '';
      console.log(`[DRY-RUN] ${id} (${type}: ${title}) -> [${primary.source}] ${primary.url}${fallbackNote}`);
      continue;
    }

    let downloaded = null;
    let chosenCandidate = null;
    const downloadErrors = [];

    for (const candidate of candidates) {
      try {
        downloaded = await downloadImage(candidate.url);
        chosenCandidate = candidate;
        break;
      } catch (err) {
        downloadErrors.push(`${candidate.source}: ${err.message}`);
      }
    }

    if (!downloaded || !chosenCandidate) {
      stats.err += 1;
      console.log(
        `[ERR]  ${id} (${type}: ${title}) -> download failed (${[...errors, ...downloadErrors].join(' | ')})`
      );
      continue;
    }

    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    const filename = `${sanitizeFilenameId(id)}${downloaded.ext}`;
    const destPath = path.join(OUTPUT_DIR, filename);
    fs.writeFileSync(destPath, downloaded.buffer);

    const coverPath = `${PUBLIC_URL_PREFIX}/${filename}`;
    node.set('cover', coverPath);
    modified = true;
    stats.ok += 1;
    const priorErrors = [...errors, ...downloadErrors];
    const fallbackNote = priorErrors.length > 0 ? `; fallback after: ${priorErrors.join(' | ')}` : '';
    console.log(
      `[OK]   ${id} (${type}: ${title}) -> ${coverPath} (${downloaded.buffer.length} bytes, ${chosenCandidate.source}${fallbackNote})`
    );
  }

  if (modified && !options.dryRun) {
    fs.writeFileSync(MEDIA_YAML_PATH, doc.toString(), 'utf8');
  }

  console.log(
    `\nSummary: ok=${stats.ok}, dry-run=${stats.dryRun}, skip=${stats.skip}, miss=${stats.miss}, err=${stats.err}`
  );
  if (modified && !options.dryRun) {
    console.log('Updated src/data/media.yaml.');
  }
}

main().catch((err) => {
  console.error(`Fatal error: ${err.message}`);
  process.exit(1);
});

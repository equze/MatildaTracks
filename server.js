const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const TRACKS_FILE = path.join(ROOT, 'data', 'tracks.txt');
const PLAYLISTS_FILE = path.join(ROOT, 'playlists', 'playlists.json');
const RATINGS_FILE = path.join(ROOT, 'data', 'ratings.json');
const STATS_FILE = path.join(ROOT, 'data', 'stats.json');
const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac'];
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.flac': 'audio/flac'
};

let ratingsQueue = Promise.resolve();
let statsQueue = Promise.resolve();

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.promises.readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
}

async function writeJsonAtomic(file, value) {
  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  const tempFile = `${file}.tmp`;
  await fs.promises.writeFile(tempFile, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  await fs.promises.rename(tempFile, file);
}

function queueUpdate(queueName, file, fallback, updater) {
  const previous = queueName === 'ratings' ? ratingsQueue : statsQueue;
  const next = previous.then(async () => {
    const data = await readJson(file, fallback);
    const result = await updater(data);
    await writeJsonAtomic(file, data);
    return result;
  });
  if (queueName === 'ratings') ratingsQueue = next.catch(() => {});
  else statsQueue = next.catch(() => {});
  return next;
}

function safeFilename(value) {
  if (!value) return '';
  const input = String(value).trim();
  if (input.includes('/') || input.includes('\\') || input === '.' || input === '..') return '';
  return input;
}

function parseTracksFile(contents) {
  const tracks = [];
  const seenIds = new Set();

  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const fields = rawLine.split('|').map((part) => part.trim());
    if (fields.length < 5) continue;
    const [id, title, pfpValue, textValue, playsValue] = fields;
    if (!/^\d+$/.test(id) || !title || seenIds.has(id)) continue;
    seenIds.add(id);

    const initialPlays = Number.parseInt(playsValue || '0', 10);
    const pfp = safeFilename(pfpValue);
    const text = safeFilename(textValue);
    const audioExtension = AUDIO_EXTENSIONS.find((extension) =>
      fs.existsSync(path.join(ROOT, 'audio', `${id}${extension}`))
    );

    tracks.push({
      id,
      title,
      pfp: pfp ? `/pfps/${encodeURIComponent(pfp)}` : '',
      text: text ? `/texts/${encodeURIComponent(text)}` : '',
      audio: audioExtension ? `/audio/${id}${audioExtension}` : '',
      initialPlays: Number.isFinite(initialPlays) && initialPlays >= 0 ? initialPlays : 0
    });
  }
  return tracks;
}

function parsePlaylists(raw, knownTrackIds) {
  const source = Array.isArray(raw) ? raw : raw.playlists;
  if (!Array.isArray(source)) return [];

  return source.map((playlist, index) => {
    const rawTracks = Array.isArray(playlist.tracks)
      ? playlist.tracks.map(String)
      : String(playlist.tracks || '').split(',').map((id) => id.trim()).filter(Boolean);
    const tracks = rawTracks.filter((id) => knownTrackIds.has(id));
    const pfp = safeFilename(playlist.pfp || '');
    return {
      id: String(playlist.id || `playlist_${index + 1}`),
      name: String(playlist.name || `Playlist ${index + 1}`),
      pfp: pfp ? `/playlists/${encodeURIComponent(pfp)}` : '',
      tracks
    };
  });
}

function validDeviceId(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{8,100}$/.test(value);
}

function validScore(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 18 &&
    Math.abs(value * 10 - Math.round(value * 10)) < 0.000001;
}

async function loadCatalog() {
  const [trackContents, playlistData, stats] = await Promise.all([
    fs.promises.readFile(TRACKS_FILE, 'utf8'),
    readJson(PLAYLISTS_FILE, { playlists: [] }),
    readJson(STATS_FILE, { extraPlays: {} })
  ]);
  const tracks = parseTracksFile(trackContents).map((track) => ({
    ...track,
    plays: track.initialPlays + Number(stats.extraPlays?.[track.id] || 0)
  }));
  const knownTrackIds = new Set(tracks.map((track) => track.id));
  return { tracks, playlists: parsePlaylists(playlistData, knownTrackIds) };
}

function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 32 * 1024) {
        reject(new Error('Размер запроса слишком большой.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try { resolve(JSON.parse(body)); }
      catch { reject(new Error('Некорректный JSON в запросе.')); }
    });
    req.on('error', reject);
  });
}

async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean).map((part) => decodeURIComponent(part));

  if (req.method === 'GET' && url.pathname === '/api/data') {
    try { sendJson(res, 200, await loadCatalog()); }
    catch (error) {
      console.error('Ошибка чтения каталога:', error);
      sendJson(res, 500, { error: 'Не удалось прочитать data/tracks.txt или playlists/playlists.json.' });
    }
    return true;
  }

  if (parts[0] === 'api' && parts[1] === 'ratings' && parts.length === 3 && req.method === 'GET') {
    const deviceId = parts[2];
    if (!validDeviceId(deviceId)) { sendJson(res, 400, { error: 'Некорректный ID браузера.' }); return true; }
    try {
      const data = await readJson(RATINGS_FILE, { devices: {} });
      sendJson(res, 200, data.devices?.[deviceId] || {});
    } catch (error) {
      console.error('Ошибка чтения оценок:', error);
      sendJson(res, 500, { error: 'Не удалось загрузить оценки.' });
    }
    return true;
  }

  if (parts[0] === 'api' && parts[1] === 'ratings' && parts.length === 4 && req.method === 'PUT') {
    const [, , deviceId, trackId] = parts;
    if (!validDeviceId(deviceId)) { sendJson(res, 400, { error: 'Некорректный ID браузера.' }); return true; }
    if (!/^\d+$/.test(trackId)) { sendJson(res, 400, { error: 'Некорректный ID трека.' }); return true; }

    try {
      const score = await readRequestBody(req);
      const criteria = ['beat', 'lyrics', 'flow', 'vibe'];
      if (!criteria.every((key) => validScore(score[key]))) {
        sendJson(res, 400, { error: 'Каждая оценка должна быть от 0 до 18 с точностью до десятых.' });
        return true;
      }
      const catalog = await loadCatalog();
      if (!catalog.tracks.some((track) => track.id === trackId)) {
        sendJson(res, 404, { error: 'Трек не найден.' });
        return true;
      }
      const saved = await queueUpdate('ratings', RATINGS_FILE, { devices: {} }, (data) => {
        if (!data.devices || typeof data.devices !== 'object') data.devices = {};
        if (!data.devices[deviceId]) data.devices[deviceId] = {};
        const entry = {
          beat: score.beat, lyrics: score.lyrics, flow: score.flow, vibe: score.vibe,
          updatedAt: new Date().toISOString()
        };
        data.devices[deviceId][trackId] = entry;
        return entry;
      });
      sendJson(res, 200, { ok: true, rating: saved });
    } catch (error) {
      console.error('Ошибка сохранения оценки:', error);
      if (!res.headersSent) sendJson(res, 500, { error: error.message || 'Не удалось сохранить оценку.' });
    }
    return true;
  }

  if (parts[0] === 'api' && parts[1] === 'plays' && parts.length === 3 && req.method === 'POST') {
    const trackId = parts[2];
    if (!/^\d+$/.test(trackId)) { sendJson(res, 400, { error: 'Некорректный ID трека.' }); return true; }
    try {
      const catalog = await loadCatalog();
      const track = catalog.tracks.find((item) => item.id === trackId);
      if (!track) { sendJson(res, 404, { error: 'Трек не найден.' }); return true; }
      const extra = await queueUpdate('stats', STATS_FILE, { extraPlays: {} }, (data) => {
        if (!data.extraPlays || typeof data.extraPlays !== 'object') data.extraPlays = {};
        data.extraPlays[trackId] = Number(data.extraPlays[trackId] || 0) + 1;
        return data.extraPlays[trackId];
      });
      sendJson(res, 200, { ok: true, plays: track.initialPlays + extra });
    } catch (error) {
      console.error('Ошибка обновления прослушиваний:', error);
      sendJson(res, 500, { error: 'Не удалось обновить прослушивания.' });
    }
    return true;
  }

  return false;
}

function getStaticFile(pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); }
  catch { return null; }

  if (decoded === '/' || decoded === '/index.html') return path.join(ROOT, 'index.html');
  if (decoded === '/style.css') return path.join(ROOT, 'style.css');
  if (decoded === '/script.js') return path.join(ROOT, 'script.js');

  const folders = ['audio', 'pfps', 'texts', 'playlists'];
  const match = folders.find((folder) => decoded.startsWith(`/${folder}/`));
  if (!match) return null;

  const relative = decoded.slice(match.length + 2);
  const base = path.join(ROOT, match);
  const resolved = path.resolve(base, relative);
  if (!resolved.startsWith(`${base}${path.sep}`)) return null;
  return resolved;
}

function serveStatic(req, res, pathname) {
  const file = getStaticFile(pathname);
  if (!file) { res.writeHead(404); res.end('Not found'); return; }

  fs.stat(file, (error, stats) => {
    if (error || !stats.isFile()) { res.writeHead(404); res.end('Not found'); return; }
    const contentType = MIME_TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const headers = { 'Content-Type': contentType, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' };
    const range = req.headers.range;

    if (range && contentType.startsWith('audio/')) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match) {
        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2] ? Math.min(Number(match[2]), stats.size - 1) : stats.size - 1;
        if (start <= end && start < stats.size) {
          res.writeHead(206, { ...headers, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${stats.size}`, 'Content-Length': end - start + 1 });
          if (req.method === 'HEAD') return res.end();
          fs.createReadStream(file, { start, end }).pipe(res);
          return;
        }
      }
      res.writeHead(416, { 'Content-Range': `bytes */${stats.size}` });
      res.end();
      return;
    }

    res.writeHead(200, { ...headers, ...(contentType.startsWith('audio/') ? { 'Accept-Ranges': 'bytes' } : {}), 'Content-Length': stats.size });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) {
    try {
      const handled = await handleApi(req, res, url);
      if (!handled) sendJson(res, 404, { error: 'API endpoint не найден.' });
    } catch (error) {
      console.error('Ошибка API:', error);
      if (!res.headersSent) sendJson(res, 500, { error: 'Внутренняя ошибка сервера.' });
    }
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end('Method not allowed');
    return;
  }
  serveStatic(req, res, url.pathname);
});

server.listen(PORT, () => {
  console.log(`MatildaTracks открыт: http://localhost:${PORT}`);
});

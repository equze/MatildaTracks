'use strict';

/* MatildaTracks — статическая версия. Данные автоматически читаются из соседних папок через локальный Python-сервер. */

const STORAGE = {
  ratings: 'matildaTracksRatingsV2',
  plays: 'matildaTracksLocalPlaysV2',
  volume: 'matildaTracksVolumeV1',
  pinkIntroDismissed: 'matildaTracksPinkIntroDismissedV1'
};

const BACKUP_FORMAT = 'matildatracks-user-data';
const BACKUP_VERSION = 1;
const STORAGE_PREFIX = 'matildaTracks';

const DEMO_TRACKS = [
  { id: '1', title: 'Demo Artist - Night Drive', pfp: '1.webp', text: '1.txt', plays: 32000, audio: './audio/1.mp3' },
  { id: '2', title: 'Sample Duo - Pink Sky', pfp: '2.webp', text: '2.txt', plays: 1210000, audio: './audio/2.mp3' },
  { id: '3', title: 'Another Artist - Empty Fields', pfp: '', text: '', plays: 850, audio: './audio/3.mp3' }
];

const DEMO_CATEGORIES = [
  { id: 'albums', name: 'Альбомы', pfp: '', description: 'Полные альбомы и авторские релизы' },
  { id: 'compilations', name: 'Сборники', pfp: '', description: 'Треки, собранные в одну подборку' }
];

const DEMO_PLAYLISTS = [
  { id: 'playlist_1', name: 'Example Playlist', pfp: '', tracks: ['1', '2', '3'], random: 0, category: 'albums' },
  { id: 'playlist_2', name: 'Pink Selection', pfp: '', tracks: ['2', '1'], random: 1, category: 'compilations' },
  { id: 'playlist_3', name: 'Night Drive Repeat', pfp: '', tracks: ['1', '3'], random: 2, category: 'compilations' }
];

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const state = {
  // Каталог читается напрямую из соседних data/tracks.txt и playlists/playlists.json.
  // localStorage используется только для оценок, локальных прослушиваний и настроек.
  tracks: DEMO_TRACKS,
  playlists: DEMO_PLAYLISTS.map((playlist) => ({ ...playlist, tracks: expandTrackIds(playlist.tracks) })),
  categories: DEMO_CATEGORIES,
  currentCategoryId: null,
  pendingPinkCriterion: null,
  texts: {},
  ratings: safeRead(STORAGE.ratings, {}),
  localPlays: safeRead(STORAGE.plays, {}),
  currentPlaylist: null,
  currentTrack: null,
  ratingQueue: [],
  ratingIndex: 0,
  ratingDirty: false,
  playedThisListen: false,
  dataLoaded: false,
  dataLoadMessage: '',
  volume: Math.max(0, Math.min(1, Number(safeRead(STORAGE.volume, 0.8))))
};

const $ = (id) => document.getElementById(id);
const elements = {
  homeView: $('homeView'),
  playlistsView: $('playlistsView'),
  pinkView: $('pinkView'),
  statsView: $('statsView'),
  rulesView: $('rulesView'),
  dataView: $('dataView'),
  dataRatingsCount: $('dataRatingsCount'),
  dataPinkCount: $('dataPinkCount'),
  dataPlaysCount: $('dataPlaysCount'),
  dataActionStatus: $('dataActionStatus'),
  exportUserDataButton: $('exportUserDataButton'),
  importUserDataButton: $('importUserDataButton'),
  importUserDataFile: $('importUserDataFile'),
  playlistView: $('playlistView'),
  trackView: $('trackView'),
  resultsView: $('resultsView'),
  playlistList: $('playlistList'),
  categoryList: $('categoryList'),
  categoryNavigation: $('categoryNavigation'),
  categoryBackButton: $('categoryBackButton'),
  activeCategoryTitle: $('activeCategoryTitle'),
  activeCategoryDescription: $('activeCategoryDescription'),
  evaluateHeading: $('evaluateHeading'),
  evaluateDescription: $('evaluateDescription'),
  orderChoiceModal: $('orderChoiceModal'),
  orderRandomCheckbox: $('orderRandomCheckbox'),
  orderStartButton: $('orderStartButton'),
  pinkIntroModal: $('pinkIntroModal'),
  pinkIntroDontShow: $('pinkIntroDontShow'),
  playlistCount: $('playlistCount'),
  playlistTitle: $('playlistTitle'),
  playlistMeta: $('playlistMeta'),
  playlistCover: $('playlistCover'),
  playlistCompletedStats: $('playlistCompletedStats'),
  playlistCompletedAverage: $('playlistCompletedAverage'),
  playlistCompletedPink: $('playlistCompletedPink'),
  startPlaylistRating: $('startPlaylistRating'),
  startPlaylistRatingLabel: $('startPlaylistRatingLabel'),
  progressText: $('progressText'),
  progressPercent: $('progressPercent'),
  progressFill: $('progressFill'),
  playlistTotalTracks: $('playlistTotalTracks'),
  playlistRankingSection: $('playlistRankingSection'),
  playlistRankedTracks: $('playlistRankedTracks'),
  trackCover: $('trackCover'),
  trackTitle: $('trackTitle'),
  trackArtist: $('trackArtist'),
  trackPlays: $('trackPlays'),
  audioPlayer: $('audioPlayer'),
  audioMissing: $('audioMissing'),
  playPauseButton: $('playPauseButton'),
  playIcon: $('playIcon'),
  pauseIcon: $('pauseIcon'),
  playerCurrent: $('playerCurrent'),
  playerDuration: $('playerDuration'),
  playerState: $('playerState'),
  seekRange: $('seekRange'),
  volumeButton: $('volumeButton'),
  volumeIcon: $('volumeIcon'),
  muteIcon: $('muteIcon'),
  volumeRange: $('volumeRange'),
  volumeValue: $('volumeValue'),
  lyricsSection: $('lyricsSection'),
  lyricsText: $('lyricsText'),
  lyricsEmpty: $('lyricsEmpty'),
  lyricsStatus: $('lyricsStatus'),
  previousRating: $('previousRating'),
  previousRatingTotal: $('previousRatingTotal'),
  previousRatingValues: $('previousRatingValues'),
  pinkStatus: $('pinkStatus'),
  totalScore: $('totalScore'),
  saveMessage: $('saveMessage'),
  globalError: $('globalError'),
  dataStatus: $('dataStatus'),
  ratingQueuePosition: $('ratingQueuePosition'),
  nextTrackButton: $('nextTrackButton'),
  resultsPlaylistName: $('resultsPlaylistName'),
  resultsPlaylistCover: $('resultsPlaylistCover'),
  resultsDescription: $('resultsDescription'),
  resultsAverage: $('resultsAverage'),
  resultsRated: $('resultsRated'),
  resultsPink: $('resultsPink'),
  resultsBest: $('resultsBest'),
  resultsBestName: $('resultsBestName'),
  resultsCriteria: $('resultsCriteria'),
  resultsTrackCount: $('resultsTrackCount'),
  resultsTrackList: $('resultsTrackList'),
  resultsRetakeButton: $('resultsRetakeButton'),
  resultsBackButton: $('resultsBackButton'),
  homeDataStatus: $('homeDataStatus'),
  homePlaylistTotal: $('homePlaylistTotal'),
  homeTrackTotal: $('homeTrackTotal'),
  homeRatedTotal: $('homeRatedTotal'),
  homePinkTotal: $('homePinkTotal'),
  statsAverage: $('statsAverage'),
  statsRated: $('statsRated'),
  statsPink: $('statsPink'),
  statsPlaylists: $('statsPlaylists'),
  statsCriteria: $('statsCriteria'),
  statsTrackCount: $('statsTrackCount'),
  statsTrackList: $('statsTrackList'),
  statsPlaylistList: $('statsPlaylistList'),
  statsCriterionLeaders: $('statsCriterionLeaders'),
  pinkTrackList: $('pinkTrackList'),
  pinkTrackCount: $('pinkTrackCount'),
  pinkTrackEmpty: $('pinkTrackEmpty')
};

const criteria = [
  { key: 'beat', label: 'Бит', range: $('beatRange'), output: $('beatValue'), toggle: document.querySelector('[data-criterion="beat"]') },
  { key: 'lyrics', label: 'Текст', range: $('lyricsRange'), output: $('lyricsValue'), toggle: document.querySelector('[data-criterion="lyrics"]') },
  { key: 'flow', label: 'Флоу', range: $('flowRange'), output: $('flowValue'), toggle: document.querySelector('[data-criterion="flow"]') },
  { key: 'vibe', label: 'Вайб', range: $('vibeRange'), output: $('vibeValue'), toggle: document.querySelector('[data-criterion="vibe"]') }
];

function formatCount(value) {
  const number = Math.max(0, Number(value) || 0);
  const trim = (text) => text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text;
  if (number >= 1_000_000) {
    const digits = number >= 10_000_000 ? 1 : 2;
    return `${trim((number / 1_000_000).toFixed(digits))}М`;
  }
  if (number >= 1_000) {
    const digits = number >= 100_000 ? 0 : 1;
    return `${trim((number / 1_000).toFixed(digits))}К`;
  }
  return new Intl.NumberFormat('ru-RU').format(number);
}

function formatScore(value) {
  return Number(value || 0).toFixed(1);
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

function getScore(rating) {
  if (!rating) return null;
  return criteria.reduce((sum, item) => sum + Number(rating[item.key] || 0), 0);
}

function isPink(rating) {
  return Boolean(rating && criteria.some((item) => Number(rating[item.key]) > 12));
}

function getTrack(id) {
  return state.tracks.find((track) => track.id === String(id));
}

function trackPlays(track) {
  return Number(track.plays || 0) + Number(state.localPlays[track.id] || 0);
}

function splitArtistTitle(fullTitle) {
  const separator = fullTitle.indexOf(' - ');
  if (separator < 0) return { artist: 'Неизвестный исполнитель', title: fullTitle };
  return {
    artist: fullTitle.slice(0, separator).trim(),
    title: fullTitle.slice(separator + 3).trim()
  };
}

const PROJECT_ROOT_FOLDERS = new Set(['audio', 'data', 'pfps', 'playlists', 'texts']);

function projectUrl(relativePath) {
  // Resolve from the document directory, preserving GitHub Pages project subpaths.
  return new URL(String(relativePath).replace(/^\.\//, ''), document.baseURI).href;
}

function encodeAssetPath(path) {
  return path.split('/').map((part) => {
    try { return encodeURIComponent(decodeURIComponent(part)); }
    catch { return encodeURIComponent(part); }
  }).join('/');
}

function resolveAssetUrl(folder, value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (/^(https?:|data:|blob:|file:)/i.test(raw) || raw.startsWith('//')) return raw;

  const usesRootRelativePath = raw.startsWith('/') || raw.startsWith('./');
  const normalized = raw.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '').replace(/^\/+/, '');
  const segments = normalized.split('/').filter((part) => part && part !== '.');
  if (!segments.length || segments.includes('..')) return '';

  // Preserve explicit project-root paths (./assets/cover.png), and recognize
  // known folder prefixes even if a repository name was included before them.
  const rootFolderIndex = segments.findIndex((part) => PROJECT_ROOT_FOLDERS.has(part.toLowerCase()));
  const rootedPath = rootFolderIndex >= 0
    ? segments.slice(rootFolderIndex).join('/')
    : (usesRootRelativePath ? segments.join('/') : `${folder}/${segments.join('/')}`);
  return `./${encodeAssetPath(rootedPath)}`;
}

function imageFallbackCandidates(source) {
  const raw = String(source || '').trim();
  if (!raw) return [];
  if (/^(https?:|data:|blob:|file:)/i.test(raw) || raw.startsWith('//')) return [raw];

  const normalized = raw.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '').replace(/^\/+/, '');
  const segments = normalized.split('/').filter(Boolean);
  if (!segments.length || segments.includes('..')) return [];
  const first = segments[0].toLowerCase();
  const rest = segments.slice(1).join('/');
  const candidates = [raw];

  // Playlist and category artwork has historically been stored in either
  // playlists/ or pfps/. Try both, then the project root for older collections.
  if ((first === 'playlists' || first === 'pfps') && rest) {
    const otherFolder = first === 'playlists' ? 'pfps' : 'playlists';
    candidates.push(`./${otherFolder}/${encodeAssetPath(rest)}`);
    candidates.push(`./${encodeAssetPath(rest)}`);
  } else if (!PROJECT_ROOT_FOLDERS.has(first)) {
    candidates.push(`./pfps/${encodeAssetPath(normalized)}`);
    candidates.push(`./playlists/${encodeAssetPath(normalized)}`);
    candidates.push(`./${encodeAssetPath(normalized)}`);
  }
  return [...new Set(candidates.map((candidate) => {
    if (/^(https?:|data:|blob:|file:|\/\/)/i.test(candidate)) return candidate;
    return projectUrl(candidate);
  }))];
}

function appendImageWithFallback(container, source) {
  const candidates = imageFallbackCandidates(source);
  if (!candidates.length) return false;

  const image = document.createElement('img');
  image.alt = '';
  image.loading = 'eager';
  image.decoding = 'async';
  image.draggable = false;
  let candidateIndex = 0;
  image.onerror = () => {
    candidateIndex += 1;
    if (candidateIndex < candidates.length) {
      image.src = candidates[candidateIndex];
      return;
    }
    image.remove();
    container.classList.add('placeholder-cover');
  };
  container.append(image);
  image.src = candidates[0];
  return true;
}

function setCover(container, url, sizeClass) {
  const source = String(url || '').trim();
  container.className = `cover ${sizeClass} ${source ? '' : 'placeholder-cover'}`.trim();
  container.replaceChildren();
  if (source) appendImageWithFallback(container, source);
}

function showError(message) {
  elements.globalError.textContent = message;
  elements.globalError.hidden = false;
}

function hideError() {
  elements.globalError.hidden = true;
  elements.globalError.textContent = '';
}

function showView(name) {
  elements.homeView.hidden = name !== 'home';
  elements.playlistsView.hidden = name !== 'playlists';
  elements.pinkView.hidden = name !== 'pink';
  elements.statsView.hidden = name !== 'stats';
  elements.rulesView.hidden = name !== 'rules';
  if (elements.dataView) elements.dataView.hidden = name !== 'data';
  elements.playlistView.hidden = name !== 'playlist';
  elements.trackView.hidden = name !== 'track';
  elements.resultsView.hidden = name !== 'results';
  const activeSection = name === 'playlist' || name === 'track' || name === 'results' ? 'evaluate' : name;
  [['navHome', 'home'], ['navEvaluate', 'evaluate'], ['navPink', 'pink'], ['navStats', 'stats'], ['navRules', 'rules'], ['navData', 'data']].forEach(([id, section]) => {
    const button = $(id);
    if (button) button.classList.toggle('is-current', activeSection === section);
  });
  hideError();
}

function expandTrackIds(value) {
  // Accepts "1-44, 48, 52", "1 – 44" and arrays such as ["1-44", 48].
  const source = Array.isArray(value) ? value : String(value ?? '').split(/[;,\n]+/);
  const tokens = source.flatMap((entry) => Array.isArray(entry) ? entry : [entry]);
  const result = [];
  const seen = new Set();
  const add = (id) => {
    const normalized = String(id).trim();
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    result.push(normalized);
  };

  for (const entry of tokens) {
    const token = String(entry ?? '').trim();
    if (!token) continue;

    const range = token.match(/^(\d+)\s*[-–—−]\s*(\d+)$/);
    if (!range) {
      // A token that looks like a malformed numeric range should not silently become an ID.
      if (/^\d+\s*[-–—−]\s*\d+$/.test(token)) continue;
      add(token);
      continue;
    }

    const start = Number(range[1]);
    const end = Number(range[2]);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) continue;
    const distance = Math.abs(end - start);
    if (distance > 5000) {
      throw new Error(`Слишком большой диапазон ID: ${token}. Максимум — 5001 трек.`);
    }

    const step = start <= end ? 1 : -1;
    const padding = range[1].length === range[2].length && range[1].length > 1 ? range[1].length : 0;
    for (let id = start; step > 0 ? id <= end : id >= end; id += step) {
      add(padding ? String(id).padStart(padding, '0') : String(id));
    }
  }
  return result;
}

function getPlaylistTracks(playlist) {
  return expandTrackIds(playlist.tracks).map(getTrack).filter(Boolean);
}

function getPlaylistProgress(playlist) {
  const playlistTracks = getPlaylistTracks(playlist);
  const rated = playlistTracks.filter((track) => state.ratings[track.id]);
  const pinkCount = rated.filter((track) => isPink(state.ratings[track.id])).length;
  const total = rated.reduce((sum, track) => sum + getScore(state.ratings[track.id]), 0);
  return {
    count: playlistTracks.length,
    rated: rated.length,
    percent: playlistTracks.length ? (rated.length / playlistTracks.length) * 100 : 0,
    average: rated.length ? total / rated.length : null,
    pinkCount
  };
}

function renderPlaylists() {
  state.currentCategoryId = null;
  elements.categoryList.hidden = false;
  elements.playlistList.hidden = true;
  elements.categoryNavigation.hidden = true;
  elements.evaluateHeading.textContent = 'Выбери категорию';
  elements.evaluateDescription.textContent = 'Сначала выбери раздел, затем открой нужный плейлист.';
  elements.playlistCount.textContent = `${state.categories.length} ${pluralize(state.categories.length, 'категория', 'категории', 'категорий')}`;
  elements.dataStatus.innerHTML = `<span class="status-dot"></span>${state.dataLoaded ? 'Каталог загружен из папки MatildaTracks' : (state.dataLoadMessage || 'Демонстрационные данные')}`;
  renderCategoryCards();
}

function renderCategoryCards() {
  elements.categoryList.replaceChildren();
  if (!state.categories.length) {
    elements.categoryList.innerHTML = '<p class="empty-state">Категорий пока нет. Добавь их в playlists/playlists.json.</p>';
    return;
  }

  state.categories.forEach((category, index) => {
    const playlists = state.playlists.filter((playlist) => playlist.category === category.id);
    const totalTracks = playlists.reduce((sum, playlist) => sum + getPlaylistTracks(playlist).length, 0);
    const completed = playlists.filter((playlist) => {
      const progress = getPlaylistProgress(playlist);
      return progress.count > 0 && progress.rated === progress.count;
    }).length;

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'category-card';
    card.addEventListener('click', () => openCategory(category.id));

    const cover = document.createElement('div');
    setCover(cover, category.pfp, 'category-card-cover');

    const copy = document.createElement('div');
    copy.className = 'category-card-copy';
    const kicker = document.createElement('span');
    kicker.className = 'card-kicker';
    kicker.textContent = `КАТЕГОРИЯ ${String(index + 1).padStart(2, '0')}`;
    const title = document.createElement('h3');
    title.textContent = category.name;
    const description = document.createElement('p');
    description.textContent = category.description || 'Плейлисты этой категории';
    const meta = document.createElement('span');
    meta.className = 'category-card-meta';
    meta.textContent = `${playlists.length} ${pluralize(playlists.length, 'плейлист', 'плейлиста', 'плейлистов')} · ${totalTracks} ${pluralize(totalTracks, 'трек', 'трека', 'треков')}`;
    copy.append(kicker, title, description, meta);

    const completion = document.createElement('div');
    completion.className = 'category-card-completion';
    const completionValue = document.createElement('strong');
    completionValue.textContent = `${completed}/${playlists.length}`;
    const completionLabel = document.createElement('small');
    completionLabel.textContent = 'завершено';
    completion.append(completionValue, completionLabel);

    card.append(cover, copy, completion);
    elements.categoryList.append(card);
  });
}

function openCategory(categoryId) {
  state.currentCategoryId = categoryId;
  renderCategoryPlaylists();
}

function renderCategoryPlaylists() {
  const category = state.categories.find((item) => item.id === state.currentCategoryId);
  if (!category) return renderPlaylists();

  const playlists = state.playlists.filter((playlist) => playlist.category === category.id);
  elements.categoryList.hidden = true;
  elements.playlistList.hidden = false;
  elements.categoryNavigation.hidden = false;
  elements.activeCategoryTitle.textContent = category.name;
  elements.activeCategoryDescription.textContent = category.description || 'Плейлисты этой категории';
  elements.evaluateHeading.textContent = 'Плейлисты';
  elements.evaluateDescription.textContent = 'Выбери подборку, чтобы посмотреть результат или начать оценивание.';
  elements.playlistCount.textContent = `${playlists.length} ${pluralize(playlists.length, 'плейлист', 'плейлиста', 'плейлистов')}`;
  renderPlaylistCards(playlists);
}

function renderPlaylistCards(playlists) {
  elements.playlistList.replaceChildren();
  if (!playlists.length) {
    elements.playlistList.innerHTML = '<p class="empty-state">В этой категории пока нет плейлистов.</p>';
    return;
  }

  playlists.forEach((playlist, index) => {
    const progress = getPlaylistProgress(playlist);
    const completed = progress.count > 0 && progress.rated === progress.count;
    const row = document.createElement('button');
    row.type = 'button';
    row.className = `playlist-card${completed ? ' is-complete' : ''}`;
    row.addEventListener('click', () => openPlaylist(playlist.id));

    const cover = document.createElement('div');
    setCover(cover, playlist.pfp, 'cover-small');

    const info = document.createElement('div');
    info.className = 'playlist-card-copy';
    const kicker = document.createElement('span');
    kicker.className = 'card-kicker';
    kicker.textContent = `PLAYLIST ${String(index + 1).padStart(2, '0')}`;
    const title = document.createElement('h3');
    title.textContent = playlist.name;
    const meta = document.createElement('p');
    meta.className = 'card-meta';
    meta.textContent = `${progress.count} ${pluralize(progress.count, 'трек', 'трека', 'треков')}`;

    const progressLine = document.createElement('div');
    progressLine.className = 'card-progress-line';
    const progressLabel = document.createElement('span');
    progressLabel.textContent = 'Прогресс';
    const progressValue = document.createElement('span');
    progressValue.textContent = `${Math.round(progress.percent)}%`;
    progressLine.append(progressLabel, progressValue);
    const progressTrack = document.createElement('div');
    progressTrack.className = 'mini-progress';
    const fill = document.createElement('span');
    fill.style.width = `${Math.min(100, Math.max(0, progress.percent))}%`;
    progressTrack.append(fill);
    info.append(kicker, title, meta, progressLine, progressTrack);

    const quickStats = document.createElement('div');
    quickStats.className = `playlist-card-quickstats${completed ? ' is-complete' : ' is-incomplete'}`;
    if (completed) {
      const label = document.createElement('small');
      label.className = 'playlist-card-score-label';
      label.textContent = 'ОЦЕНКА ПЛЕЙЛИСТА';
      const scoreLine = document.createElement('div');
      scoreLine.className = 'playlist-card-score-line';
      const score = document.createElement('strong');
      score.className = 'playlist-card-score';
      score.textContent = formatScore(progress.average);
      const max = document.createElement('span');
      max.className = 'playlist-card-score-max';
      max.textContent = '/ 72';
      scoreLine.append(score, max);
      const pink = document.createElement('span');
      pink.className = 'playlist-card-pink-count';
      pink.innerHTML = `<b>${progress.pinkCount}</b><span>Pink Tracks</span>`;
      quickStats.append(label, scoreLine, pink);
    } else {
      const progressStatus = document.createElement('span');
      progressStatus.className = 'playlist-card-unrated';
      progressStatus.textContent = `${progress.rated} из ${progress.count} оценено`;
      quickStats.append(progressStatus);
    }

    row.append(cover, info, quickStats);
    elements.playlistList.append(row);
  });
}

function renderHome() {
  const rated = state.tracks.filter((track) => Boolean(state.ratings[track.id]));
  const pink = rated.filter((track) => isPink(state.ratings[track.id]));
  if (elements.homePlaylistTotal) elements.homePlaylistTotal.textContent = String(state.playlists.length);
  if (elements.homeTrackTotal) elements.homeTrackTotal.textContent = String(state.tracks.length);
  if (elements.homeRatedTotal) elements.homeRatedTotal.textContent = String(rated.length);
  if (elements.homePinkTotal) elements.homePinkTotal.textContent = String(pink.length);
  if (elements.homeDataStatus) elements.homeDataStatus.textContent = state.dataLoaded
    ? 'Каталог автоматически загружен из папки проекта'
    : (state.dataLoadMessage || 'Демонстрационные данные');
}

function makeCoverNode(track, className = 'stats-track-cover') {
  const cover = document.createElement('span');
  cover.className = `${className} cover ${track?.pfp ? '' : 'placeholder-cover'}`.trim();
  if (track?.pfp) appendImageWithFallback(cover, track.pfp);
  return cover;
}

function renderStats() {
  const ratedTracks = state.tracks
    .filter((track) => Boolean(state.ratings[track.id]))
    .map((track) => ({ track, rating: state.ratings[track.id] }));
  const pinkTracks = ratedTracks.filter((entry) => isPink(entry.rating));
  const average = ratedTracks.length
    ? ratedTracks.reduce((sum, entry) => sum + getScore(entry.rating), 0) / ratedTracks.length
    : null;

  elements.statsAverage.textContent = average === null ? '—' : formatScore(average);
  elements.statsRated.textContent = String(ratedTracks.length);
  elements.statsPink.textContent = String(pinkTracks.length);
  elements.statsPlaylists.textContent = String(state.playlists.length);
  elements.statsTrackCount.textContent = `${ratedTracks.length} ${pluralize(ratedTracks.length, 'трек', 'трека', 'треков')}`;

  elements.statsCriteria.replaceChildren();
  criteria.forEach((criterion) => {
    const criterionAverage = ratedTracks.length
      ? ratedTracks.reduce((sum, entry) => sum + Number(entry.rating[criterion.key] || 0), 0) / ratedTracks.length
      : null;
    const row = document.createElement('div');
    row.className = 'stats-criterion-row';
    const label = document.createElement('span');
    label.textContent = criterion.label;
    const bar = document.createElement('div');
    bar.className = 'stats-criterion-track';
    const fill = document.createElement('i');
    fill.style.width = `${criterionAverage === null ? 0 : (criterionAverage / 18) * 100}%`;
    bar.append(fill);
    const value = document.createElement('strong');
    value.textContent = criterionAverage === null ? '—' : formatScore(criterionAverage);
    row.append(label, bar, value);
    elements.statsCriteria.append(row);
  });

  elements.statsTrackList.replaceChildren();
  ratedTracks.sort((a, b) => getScore(b.rating) - getScore(a.rating));
  if (!ratedTracks.length) {
    elements.statsTrackList.innerHTML = '<div class="empty-state">Пока нет оценённых треков. Открой раздел «Оценивать» и начни с любого плейлиста.</div>';
  } else {
    ratedTracks.slice(0, 10).forEach(({ track, rating }, index) => {
      const parts = splitArtistTitle(track.title);
      const row = document.createElement('div');
      row.className = `stats-track-row${isPink(rating) ? ' is-pink' : ''}`;
      const rank = document.createElement('span');
      rank.className = 'stats-rank';
      rank.textContent = String(index + 1).padStart(2, '0');
      const cover = makeCoverNode(track);
      const info = document.createElement('span');
      info.className = 'stats-track-info';
      const name = document.createElement('strong');
      name.textContent = parts.title;
      const artist = document.createElement('small');
      artist.textContent = parts.artist;
      const listens = document.createElement('span');
      listens.className = 'stats-track-plays';
      listens.textContent = `${formatCount(trackPlays(track))} прослушиваний`;
      info.append(name, artist, listens);
      const score = document.createElement('strong');
      score.className = 'stats-track-score';
      score.textContent = formatScore(getScore(rating));
      row.append(rank, cover, info, score);
      if (isPink(rating)) {
        const badge = document.createElement('span');
        badge.className = 'result-pink-badge';
        badge.textContent = 'PINK';
        row.append(badge);
      }
      elements.statsTrackList.append(row);
    });
  }

  // Best completed playlists only: unfinished playlists do not show a final average.
  elements.statsPlaylistList.replaceChildren();
  const playlistRankings = state.playlists.map((playlist) => ({ playlist, progress: getPlaylistProgress(playlist) }))
    .filter(({ progress }) => progress.count > 0 && progress.rated === progress.count)
    .sort((a, b) => b.progress.average - a.progress.average);
  if (!playlistRankings.length) {
    elements.statsPlaylistList.innerHTML = '<div class="empty-state">Здесь появятся плейлисты после полного оценивания.</div>';
  } else {
    playlistRankings.slice(0, 5).forEach(({ playlist, progress }, index) => {
      const row = document.createElement('div');
      row.className = 'stats-playlist-row';
      const rank = document.createElement('span');
      rank.className = 'stats-rank';
      rank.textContent = String(index + 1).padStart(2, '0');
      const cover = document.createElement('span');
      setCover(cover, playlist.pfp, 'stats-playlist-cover');
      const info = document.createElement('span');
      info.className = 'stats-playlist-info';
      const name = document.createElement('strong');
      name.textContent = playlist.name;
      const meta = document.createElement('small');
      meta.textContent = `${progress.count} ${pluralize(progress.count, 'трек', 'трека', 'треков')} · ${progress.pinkCount} Pink Tracks`;
      info.append(name, meta);
      const score = document.createElement('strong');
      score.className = 'stats-playlist-score';
      score.textContent = formatScore(progress.average);
      row.append(rank, cover, info, score);
      elements.statsPlaylistList.append(row);
    });
  }

  // Top-rated track within each individual criterion.
  elements.statsCriterionLeaders.replaceChildren();
  criteria.forEach((criterion) => {
    const leader = ratedTracks.slice().sort((a, b) => Number(b.rating[criterion.key]) - Number(a.rating[criterion.key]))[0];
    const row = document.createElement('div');
    row.className = 'stats-leader-row';
    const label = document.createElement('span');
    label.className = 'stats-leader-label';
    label.textContent = criterion.label;
    const cover = makeCoverNode(leader?.track, 'stats-leader-cover');
    const info = document.createElement('span');
    info.className = 'stats-leader-info';
    const name = document.createElement('strong');
    name.textContent = leader ? splitArtistTitle(leader.track.title).title : 'Пока нет оценок';
    const artist = document.createElement('small');
    artist.textContent = leader ? splitArtistTitle(leader.track.title).artist : 'Оцени несколько треков';
    info.append(name, artist);
    const score = document.createElement('strong');
    score.className = 'stats-leader-score';
    score.textContent = leader ? formatScore(leader.rating[criterion.key]) : '—';
    if (leader && Number(leader.rating[criterion.key]) > 12) score.classList.add('is-pink-score');
    row.append(label, cover, info, score);
    elements.statsCriterionLeaders.append(row);
  });
}

function renderPinkTracks() {
  const pinkTracks = state.tracks
    .filter((track) => state.ratings[track.id] && isPink(state.ratings[track.id]))
    .map((track) => ({ track, rating: state.ratings[track.id] }))
    .sort((a, b) => getScore(b.rating) - getScore(a.rating));
  elements.pinkTrackCount.textContent = String(pinkTracks.length);
  elements.pinkTrackEmpty.hidden = pinkTracks.length > 0;
  elements.pinkTrackList.replaceChildren();
  pinkTracks.forEach(({ track, rating }, index) => {
    const parts = splitArtistTitle(track.title);
    const card = document.createElement('article');
    card.className = 'pink-track-card';
    const top = document.createElement('div');
    top.className = 'pink-track-card-top';
    const rank = document.createElement('span');
    rank.className = 'pink-track-rank';
    rank.textContent = `#${index + 1}`;
    const badge = document.createElement('span');
    badge.className = 'pink-track-badge';
    badge.textContent = 'PINK TRACK';
    top.append(rank, badge);
    const cover = makeCoverNode(track, 'pink-track-cover');
    const title = document.createElement('h3');
    title.textContent = parts.title;
    const artist = document.createElement('p');
    artist.className = 'pink-track-artist';
    artist.textContent = parts.artist;
    const score = document.createElement('strong');
    score.className = 'pink-track-total';
    score.textContent = formatScore(getScore(rating));
    const plays = document.createElement('span');
    plays.className = 'pink-track-plays';
    plays.textContent = `${formatCount(trackPlays(track))} прослушиваний`;
    const criteriaWrap = document.createElement('div');
    criteriaWrap.className = 'pink-track-criteria';
    criteria.forEach((criterion) => {
      const chip = document.createElement('span');
      chip.className = Number(rating[criterion.key]) > 12 ? 'is-pink-score' : '';
      chip.textContent = `${criterion.label} ${formatScore(rating[criterion.key])}`;
      criteriaWrap.append(chip);
    });
    card.append(top, cover, title, artist, score, plays, criteriaWrap);
    elements.pinkTrackList.append(card);
  });
}

function pluralize(number, one, few, many) {
  const n = Math.abs(number) % 100;
  const last = n % 10;
  if (n > 10 && n < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
}

function openPlaylist(playlistId) {
  state.currentPlaylist = state.playlists.find((playlist) => playlist.id === playlistId);
  if (!state.currentPlaylist) return;
  renderPlaylist();
  showView('playlist');
}

function renderPlaylist() {
  const playlist = state.currentPlaylist;
  if (!playlist) return;
  const progress = getPlaylistProgress(playlist);
  const completed = progress.count > 0 && progress.rated === progress.count;

  elements.playlistTitle.textContent = playlist.name;
  elements.playlistMeta.textContent = `${progress.count} ${pluralize(progress.count, 'трек', 'трека', 'треков')}`;
  setCover(elements.playlistCover, playlist.pfp, 'cover-large');

  elements.playlistCompletedStats.hidden = !completed;
  if (completed) {
    elements.playlistCompletedAverage.textContent = formatScore(progress.average);
    elements.playlistCompletedPink.textContent = String(progress.pinkCount);
  }

  const percent = Math.min(100, Math.max(0, progress.percent || 0));
  elements.progressText.textContent = `${progress.rated} / ${progress.count}`;
  elements.progressPercent.textContent = `${Math.round(percent)}%`;
  elements.progressFill.style.width = percent >= 99.999 ? '100%' : `${percent}%`;
  elements.playlistTotalTracks.textContent = String(progress.count);
  elements.startPlaylistRating.disabled = progress.count === 0;
  elements.startPlaylistRatingLabel.textContent = completed ? 'Переоценить плейлист' : 'Начать оценивание';
  renderPlaylistRankedTracks(playlist, completed);
}

function renderPlaylistRankedTracks(playlist, completed) {
  const section = elements.playlistRankingSection;
  const list = elements.playlistRankedTracks;
  if (!section || !list) return;

  list.replaceChildren();
  section.hidden = !completed;
  if (!completed) return;

  const rankedTracks = getPlaylistTracks(playlist)
    .map((track) => ({ track, rating: state.ratings[track.id] }))
    .filter((entry) => Boolean(entry.rating))
    .sort((a, b) => {
      const scoreDifference = getScore(b.rating) - getScore(a.rating);
      return scoreDifference || a.track.title.localeCompare(b.track.title, 'ru');
    });

  rankedTracks.forEach(({ track, rating }, index) => {
    const parts = splitArtistTitle(track.title);
    const pink = isPink(rating);
    const row = document.createElement('article');
    row.className = `playlist-ranked-track${pink ? ' is-pink' : ''}`;

    const rank = document.createElement('span');
    rank.className = 'playlist-ranked-position';
    rank.textContent = String(index + 1).padStart(2, '0');

    const cover = makeCoverNode(track, 'playlist-ranked-cover');

    const info = document.createElement('div');
    info.className = 'playlist-ranked-info';
    const title = document.createElement('strong');
    title.textContent = parts.title;
    const artist = document.createElement('span');
    artist.textContent = parts.artist;
    const plays = document.createElement('small');
    plays.textContent = `${formatCount(trackPlays(track))} прослушиваний`;
    info.append(title, artist, plays);

    const criteriaScores = document.createElement('div');
    criteriaScores.className = 'playlist-ranked-criteria';
    criteria.forEach((criterion) => {
      const chip = document.createElement('span');
      chip.className = `playlist-ranked-criterion${Number(rating[criterion.key]) > 12 ? ' is-pink-score' : ''}`;
      const label = document.createElement('small');
      label.textContent = criterion.label;
      const value = document.createElement('strong');
      value.textContent = formatScore(rating[criterion.key]);
      chip.append(label, value);
      criteriaScores.append(chip);
    });

    const scoreBox = document.createElement('div');
    scoreBox.className = `playlist-ranked-score${pink ? ' is-pink-score' : ''}`;
    const scoreLine = document.createElement('div');
    scoreLine.className = 'playlist-ranked-score-main';
    const score = document.createElement('strong');
    score.textContent = formatScore(getScore(rating));
    const maximum = document.createElement('small');
    maximum.textContent = '/ 72';
    scoreLine.append(score, maximum);
    scoreBox.append(scoreLine);
    if (pink) {
      const badge = document.createElement('span');
      badge.className = 'playlist-ranked-pink-badge';
      badge.textContent = 'PINK';
      scoreBox.append(badge);
    }

    row.append(rank, cover, info, criteriaScores, scoreBox);
    list.append(row);
  });
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function buildRatingQueue(playlist, randomOverride = null) {
  let tracks = getPlaylistTracks(playlist).map((track) => track.id);
  const mode = randomOverride === null ? Number(playlist.random) : Number(randomOverride);
  if (mode === 1) tracks = shuffle(tracks);
  return tracks;
}

function startPlaylistRating(randomOverride = null) {
  if (!state.currentPlaylist) return;
  const randomMode = Number(state.currentPlaylist.random);
  if (randomMode === 2 && randomOverride === null) {
    if (elements.orderRandomCheckbox) elements.orderRandomCheckbox.checked = false;
    elements.orderChoiceModal.hidden = false;
    return;
  }
  elements.orderChoiceModal.hidden = true;
  state.ratingQueue = buildRatingQueue(state.currentPlaylist, randomOverride);
  state.ratingIndex = 0;
  if (!state.ratingQueue.length) return;
  openQueuedTrack();
}

function openQueuedTrack() {
  const id = state.ratingQueue[state.ratingIndex];
  if (!id) return;
  openTrack(id);
}

function readRatingControls() {
  return Object.fromEntries(criteria.map((item) => [item.key, Number(item.range.value)]));
}

function setRangeMode(item, extended, clampValue = true) {
  const current = Number(item.range.value);
  item.range.max = extended ? '18' : '12';
  if (!extended && clampValue && current > 12) item.range.value = '12';
  item.toggle?.classList.toggle('is-active', extended);
  item.toggle?.setAttribute('aria-pressed', String(extended));
  if (item.toggle) {
    item.toggle.textContent = extended ? 'до 18' : '12+';
    item.toggle.title = extended ? 'Вернуть максимум 12' : 'Открыть диапазон от 12.1 до 18';
  }
}

function closePinkIntro(enableRange = false) {
  elements.pinkIntroModal.hidden = true;
  if (enableRange && state.pendingPinkCriterion) {
    if (elements.pinkIntroDontShow.checked) safeWrite(STORAGE.pinkIntroDismissed, true);
    const item = criteria.find((criterion) => criterion.key === state.pendingPinkCriterion);
    if (item) {
      setRangeMode(item, true, true);
      state.ratingDirty = true;
      updateRatingPreview();
      elements.saveMessage.textContent = 'Дополнительная шкала Pink открыта.';
      elements.saveMessage.className = 'save-message';
    }
  }
  state.pendingPinkCriterion = null;
  elements.pinkIntroDontShow.checked = false;
}

function requestPinkRange(item) {
  const currentlyExtended = Number(item.range.max) > 12;
  if (currentlyExtended) {
    setRangeMode(item, false, true);
    state.ratingDirty = true;
    updateRatingPreview();
    elements.saveMessage.textContent = 'Максимум возвращён к 12.';
    elements.saveMessage.className = 'save-message';
    return;
  }

  if (!safeRead(STORAGE.pinkIntroDismissed, false)) {
    state.pendingPinkCriterion = item.key;
    elements.pinkIntroDontShow.checked = false;
    elements.pinkIntroModal.hidden = false;
    return;
  }

  setRangeMode(item, true, true);
  state.ratingDirty = true;
  updateRatingPreview();
  elements.saveMessage.textContent = 'Дополнительная шкала Pink открыта.';
  elements.saveMessage.className = 'save-message';
}

function setRatingControls(rating) {
  criteria.forEach((item) => {
    const value = rating ? Number(rating[item.key]) : 0;
    setRangeMode(item, value > 12, false);
    item.range.value = String(Math.max(0, Math.min(Number(item.range.max), value)));
    item.output.textContent = formatScore(value);
  });
  updateRatingPreview();
  state.ratingDirty = false;
}

function updateRatingPreview() {
  const rating = readRatingControls();
  const total = getScore(rating);
  const maximum = criteria.reduce((sum, item) => sum + Number(item.range.max), 0);
  elements.totalScore.innerHTML = `${formatScore(total)} <span>/ ${maximum}</span>`;
  const pink = isPink(rating);
  elements.pinkStatus.hidden = !pink;
  elements.trackView.classList.toggle('is-pink-track', pink);
  criteria.forEach((item) => {
    const value = Number(item.range.value);
    item.output.textContent = formatScore(value);
    item.output.classList.toggle('pink-value', value > 12);
    item.range.closest('.criterion')?.classList.toggle('is-pink-criterion', value > 12);
    item.range.style.setProperty('--range-fill', `${(value / Number(item.range.max)) * 100}%`);
  });
}

function renderPreviousRating(rating) {
  const box = elements.previousRating;
  const grid = elements.previousRatingValues;
  grid.replaceChildren();
  if (!rating) {
    box.hidden = true;
    return;
  }

  box.hidden = false;
  const total = getScore(rating);
  elements.previousRatingTotal.textContent = `${formatScore(total)} / 72${isPink(rating) ? ' · PINK' : ''}`;
  criteria.forEach((criterion) => {
    const chip = document.createElement('span');
    chip.className = `previous-rating-chip${Number(rating[criterion.key]) > 12 ? ' is-pink-score' : ''}`;
    const label = document.createElement('small');
    label.textContent = criterion.label;
    const value = document.createElement('strong');
    value.textContent = formatScore(rating[criterion.key]);
    chip.append(label, value);
    grid.append(chip);
  });
}
function setPlayerState(text) {
  elements.playerState.textContent = text;
}

function updatePlayButton() {
  const isPlaying = !elements.audioPlayer.paused && !elements.audioPlayer.ended;
  elements.playIcon.hidden = isPlaying;
  elements.pauseIcon.hidden = !isPlaying;
  elements.playPauseButton.setAttribute('aria-label', isPlaying ? 'Пауза' : 'Воспроизвести');
}

function updateVolumeUI() {
  const audio = elements.audioPlayer;
  const muted = audio.muted || audio.volume === 0;
  elements.volumeIcon.hidden = muted;
  elements.muteIcon.hidden = !muted;
  elements.volumeButton.setAttribute('aria-label', muted ? 'Включить звук' : 'Выключить звук');
  const shownVolume = audio.muted ? 0 : audio.volume;
  elements.volumeRange.value = String(shownVolume);
  elements.volumeValue.textContent = `${Math.round(shownVolume * 100)}%`;
  elements.volumeRange.style.setProperty('--volume-fill', `${shownVolume * 100}%`);
}

function resetPlayer() {
  const audio = elements.audioPlayer;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  elements.seekRange.value = '0';
  elements.playerCurrent.textContent = '0:00';
  elements.playerDuration.textContent = '0:00';
  elements.playIcon.hidden = false;
  elements.pauseIcon.hidden = true;
  elements.playPauseButton.disabled = false;
  setPlayerState('Готов к воспроизведению');
}

function openTrack(trackId) {
  const track = getTrack(trackId);
  if (!track) return;
  state.currentTrack = track;
  state.playedThisListen = false;
  resetPlayer();

  const parts = splitArtistTitle(track.title);
  elements.trackTitle.textContent = parts.title;
  elements.trackArtist.textContent = parts.artist;
  elements.trackPlays.textContent = `${formatCount(trackPlays(track))} прослушиваний`;
  setCover(elements.trackCover, track.pfp, 'detail-cover');

  if (track.audio) {
    elements.audioPlayer.src = track.audio;
    elements.audioPlayer.hidden = false;
    elements.audioPlayer.volume = state.volume;
    elements.audioMissing.hidden = true;
    elements.playPauseButton.disabled = false;
    setPlayerState('Готов к воспроизведению');
  } else {
    elements.audioPlayer.hidden = true;
    elements.audioMissing.hidden = false;
    elements.playPauseButton.disabled = true;
    setPlayerState('Аудиофайл не указан');
  }
  updateVolumeUI();

  elements.lyricsText.textContent = '';
  elements.lyricsEmpty.hidden = !track.text;
  elements.lyricsStatus.textContent = track.text ? 'Загрузка текста…' : 'Нет текста';
  elements.lyricsSection.hidden = false;
  $('lyricsScroll').scrollTop = 0;
  if (track.text) {
    const requestedTrackId = track.id;
    loadTrackText(track).then((lyricText) => {
      if (state.currentTrack?.id !== requestedTrackId) return;
      elements.lyricsText.textContent = lyricText || '';
      elements.lyricsEmpty.hidden = Boolean(lyricText);
      elements.lyricsStatus.textContent = lyricText ? 'Текст песни' : 'Не удалось найти файл текста';
    });
  }

  const existing = state.ratings[track.id];
  renderPreviousRating(existing || null);
  elements.saveMessage.textContent = '';
  elements.saveMessage.className = 'save-message';
  setRatingControls(null);

  const queueLength = state.ratingQueue.length || 1;
  elements.ratingQueuePosition.textContent = `Трек ${state.ratingIndex + 1} из ${queueLength}`;
  elements.nextTrackButton.disabled = !state.ratingQueue.length;
  elements.nextTrackButton.textContent = state.ratingIndex >= queueLength - 1 ? 'Показать результаты' : 'Следующий трек';
  showView('track');
}

function saveCurrentRating(options = {}) {
  if (!state.currentTrack) return false;
  const rating = readRatingControls();
  state.ratings[state.currentTrack.id] = rating;
  const saved = safeWrite(STORAGE.ratings, state.ratings);
  if (!saved) {
    elements.saveMessage.textContent = 'Не удалось сохранить оценку. Возможно, хранилище браузера заполнено.';
    elements.saveMessage.className = 'save-message error';
    return false;
  }
  state.ratingDirty = false;
  renderPreviousRating(rating);
  if (!options.quiet) {
    elements.saveMessage.textContent = 'Оценка сохранена.';
    elements.saveMessage.className = 'save-message success';
  }
  updateRatingPreview();
  if (state.currentPlaylist) renderPlaylist();
  return true;
}

function navigateQueue() {
  if (!state.ratingQueue.length) return;
  if (!saveCurrentRating({ quiet: true })) return;

  const nextIndex = state.ratingIndex + 1;
  if (nextIndex >= state.ratingQueue.length) {
    renderResults();
    showView('results');
    return;
  }

  state.ratingIndex = nextIndex;
  openQueuedTrack();
}

function renderResults() {
  const playlist = state.currentPlaylist;
  if (!playlist) return;

  const tracks = getPlaylistTracks(playlist);
  const ratedTracks = tracks
    .map((track) => ({ track, rating: state.ratings[track.id] || null }))
    .filter((entry) => entry.rating);
  const average = ratedTracks.length
    ? ratedTracks.reduce((sum, entry) => sum + getScore(entry.rating), 0) / ratedTracks.length
    : null;
  const pinkTracks = ratedTracks.filter((entry) => isPink(entry.rating));
  const best = ratedTracks.slice().sort((a, b) => getScore(b.rating) - getScore(a.rating))[0] || null;

  elements.resultsPlaylistName.textContent = playlist.name;
  setCover(elements.resultsPlaylistCover, playlist.pfp, 'results-playlist-cover');
  elements.resultsDescription.textContent = `${tracks.length} ${pluralize(tracks.length, 'трек', 'трека', 'треков')} · итоги текущего оценивания`;
  elements.resultsAverage.textContent = average === null ? '—' : formatScore(average);
  elements.resultsRated.textContent = `${ratedTracks.length} / ${tracks.length}`;
  elements.resultsPink.textContent = String(pinkTracks.length);
  elements.resultsBest.textContent = best ? formatScore(getScore(best.rating)) : '—';
  elements.resultsBestName.textContent = best ? best.track.title : 'Пока нет оценок';
  elements.resultsTrackCount.textContent = `${ratedTracks.length} из ${tracks.length} оценено`;

  elements.resultsCriteria.replaceChildren();
  criteria.forEach((criterion) => {
    const value = ratedTracks.length
      ? ratedTracks.reduce((sum, entry) => sum + Number(entry.rating[criterion.key] || 0), 0) / ratedTracks.length
      : null;
    const card = document.createElement('div');
    card.className = 'result-criterion-card';
    const label = document.createElement('span');
    label.textContent = criterion.label;
    const score = document.createElement('strong');
    score.textContent = value === null ? '—' : formatScore(value);
    card.append(label, score);
    elements.resultsCriteria.append(card);
  });

  elements.resultsTrackList.replaceChildren();
  tracks.forEach((track, index) => {
    const rating = state.ratings[track.id] || null;
    const pink = rating ? isPink(rating) : false;
    const parts = splitArtistTitle(track.title);
    const row = document.createElement('div');
    row.className = `results-track-row${pink ? ' is-pink' : ''}${!rating ? ' is-unrated' : ''}`;

    const trackCell = document.createElement('span');
    trackCell.className = 'result-track-main';
    const number = document.createElement('span');
    number.className = 'result-track-number';
    number.textContent = String(index + 1).padStart(2, '0');
    const cover = document.createElement('span');
    setCover(cover, track.pfp, 'result-track-cover');
    const nameWrap = document.createElement('span');
    nameWrap.className = 'result-track-name-wrap';
    const name = document.createElement('strong');
    name.textContent = parts.title;
    const artist = document.createElement('small');
    artist.textContent = parts.artist;
    nameWrap.append(name, artist);
    trackCell.append(number, cover, nameWrap);

    const scoreCells = criteria.map((criterion) => {
      const cell = document.createElement('span');
      cell.className = `result-score-cell${rating && Number(rating[criterion.key]) > 12 ? ' is-pink-score' : ''}`;
      cell.dataset.label = criterion.label;
      cell.textContent = rating ? formatScore(rating[criterion.key]) : '—';
      return cell;
    });

    const total = document.createElement('span');
    total.className = 'result-total-cell';
    if (rating) {
      total.textContent = formatScore(getScore(rating));
      if (pink) {
        const badge = document.createElement('small');
        badge.className = 'result-pink-badge';
        badge.textContent = 'PINK';
        total.append(badge);
      }
    } else {
      total.textContent = 'Не оценён';
    }

    row.append(trackCell, ...scoreCells, total);
    elements.resultsTrackList.append(row);
  });
}

function countPlay() {
  const track = state.currentTrack;
  if (!track || state.playedThisListen) return;
  state.playedThisListen = true;
  state.localPlays[track.id] = Number(state.localPlays[track.id] || 0) + 1;
  safeWrite(STORAGE.plays, state.localPlays);
  elements.trackPlays.textContent = `${formatCount(trackPlays(track))} прослушиваний`;
  if (state.currentPlaylist) renderPlaylist();
}

function parseTracksFile(text, audioPaths) {
  const tracks = [];
  text.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const parts = line.split('|').map((part) => part.trim());
    if (parts.length < 5) return;
    const [id, title, pfp, lyricFile, plays] = parts;
    if (!id || !title) return;
    tracks.push({
      id: String(id),
      title,
      pfp: resolveAssetUrl('pfps', pfp),
      text: lyricFile,
      plays: Math.max(0, Number(plays) || 0),
      audio: audioPaths[String(id)] || `./audio/${id}.mp3`
    });
  });
  return tracks;
}

function parsePlaylistsFile(text) {
  const parsed = JSON.parse(text);
  const raw = Array.isArray(parsed) ? parsed : parsed.playlists;
  if (!Array.isArray(raw)) throw new Error('В playlists.json должен быть массив playlists.');

  const rawCategories = Array.isArray(parsed.categories) ? parsed.categories : [];
  let categories = rawCategories.map((category, index) => ({
    id: String(category.id || `category_${index + 1}`),
    name: String(category.name || `Категория ${index + 1}`),
    pfp: resolveAssetUrl('playlists', category.pfp),
    description: String(category.description || '')
  }));

  const playlists = raw.map((playlist, index) => {
    const trackIds = expandTrackIds(playlist.tracks);
    return {
      id: String(playlist.id || `playlist_${index + 1}`),
      name: String(playlist.name || `Плейлист ${index + 1}`),
      pfp: resolveAssetUrl('playlists', playlist.pfp),
      tracks: trackIds,
      random: [0, 1, 2].includes(Number(playlist.random)) ? Number(playlist.random) : 0,
      category: String(playlist.category || playlist.categoryId || 'uncategorized')
    };
  });

  // Backward compatibility: infer categories from playlist.category when no categories array exists.
  const categoryMap = new Map(categories.map((category) => [category.id, category]));
  playlists.forEach((playlist) => {
    if (!categoryMap.has(playlist.category)) {
      const fallbackCategory = {
        id: playlist.category,
        name: playlist.category === 'uncategorized' ? 'Мои плейлисты' : playlist.category,
        pfp: '',
        description: 'Плейлисты этой категории'
      };
      categoryMap.set(playlist.category, fallbackCategory);
      categories.push(fallbackCategory);
    }
  });
  if (!categories.length) {
    categories = [{ id: 'all', name: 'Все плейлисты', pfp: '', description: 'Все доступные подборки' }];
    playlists.forEach((playlist) => { playlist.category = 'all'; });
  }

  return { categories, playlists };
}

async function fetchFirstProjectFile(relativePaths, label) {
  const failures = [];
  for (const relativePath of relativePaths) {
    try {
      const response = await fetch(projectUrl(relativePath), { cache: 'no-store' });
      if (response.ok) return { response, path: relativePath };
      failures.push(`${relativePath}: HTTP ${response.status}`);
    } catch (error) {
      failures.push(`${relativePath}: ${error.message || 'ошибка сети'}`);
    }
  }
  throw new Error(`Не удалось загрузить ${label}. Проверены пути: ${failures.join('; ')}`);
}

async function loadProjectFromSiblingFiles() {
  // Browsers block fetch() from file://. Locally use start_matildatracks.bat,
  // which starts Python's built-in HTTP server; GitHub Pages works directly.
  if (location.protocol === 'file:') {
    state.dataLoadMessage = 'Для локального запуска открой start_matildatracks.bat. На GitHub Pages сайт загружается автоматически.';
    if (elements.homeDataStatus) elements.homeDataStatus.textContent = state.dataLoadMessage;
    if (elements.dataStatus) elements.dataStatus.innerHTML = `<span class="status-dot"></span>${state.dataLoadMessage}`;
    return false;
  }

  try {
    const [tracksFile, playlistsFile] = await Promise.all([
      fetchFirstProjectFile(['data/tracks.txt', 'tracks.txt'], 'tracks.txt'),
      fetchFirstProjectFile(['playlists/playlists.json', 'playlists.json'], 'playlists.json')
    ]);
    const [tracksSource, playlistsSource] = await Promise.all([
      tracksFile.response.text(),
      playlistsFile.response.text()
    ]);
    const tracks = parseTracksFile(tracksSource, {});
    const parsedPlaylists = parsePlaylistsFile(playlistsSource);
    if (!tracks.length) throw new Error('В data/tracks.txt не найдено ни одного трека.');

    const knownIds = new Set(tracks.map((track) => track.id));
    const missingIds = parsedPlaylists.playlists.flatMap((playlist) => playlist.tracks).filter((id) => !knownIds.has(id));
    if (missingIds.length) {
      const unique = [...new Set(missingIds)];
      throw new Error(`В плейлистах есть ID, которых нет в data/tracks.txt: ${unique.join(', ')}.`);
    }

    state.tracks = tracks;
    state.playlists = parsedPlaylists.playlists;
    state.categories = parsedPlaylists.categories;
    state.texts = {};
    state.dataLoaded = true;
    state.dataLoadMessage = `Каталог загружен · ${tracksFile.path} · ${playlistsFile.path}`;
    renderHome();
    renderPlaylists();
    return true;
  } catch (error) {
    state.dataLoaded = false;
    state.dataLoadMessage = `Не удалось загрузить каталог: ${error.message}`;
    if (elements.homeDataStatus) elements.homeDataStatus.textContent = state.dataLoadMessage;
    if (elements.dataStatus) elements.dataStatus.innerHTML = `<span class="status-dot"></span>${state.dataLoadMessage}`;
    showError(`${state.dataLoadMessage} На устройстве запусти start_matildatracks.bat; на GitHub Pages проверь, что файлы опубликованы в корне сайта.`);
    return false;
  }
}

async function loadTrackText(track) {
  const fileName = String(track?.text || '').trim();
  if (!fileName) return '';
  if (Object.prototype.hasOwnProperty.call(state.texts, fileName)) return state.texts[fileName];

  const cleanName = fileName.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '').replace(/^\/?texts\//i, '').replace(/^\/+/, '');
  if (!cleanName || cleanName.split('/').includes('..')) return '';
  try {
    const response = await fetch(projectUrl(`texts/${encodeAssetPath(cleanName)}`), { cache: 'no-store' });
    if (!response.ok) return '';
    const text = await response.text();
    state.texts[fileName] = text;
    return text;
  } catch {
    return '';
  }
}

function getMatildaStorageSnapshot() {
  const storage = {};
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key && key.startsWith(STORAGE_PREFIX)) storage[key] = localStorage.getItem(key);
  }
  // Ensure the currently supported keys are included even when not set yet.
  for (const key of Object.values(STORAGE)) {
    if (!(key in storage)) storage[key] = null;
  }
  return storage;
}

function getPersonalDataSummary() {
  const rated = state.tracks.filter((track) => Boolean(state.ratings?.[track.id])).length;
  const pink = state.tracks.filter((track) => state.ratings?.[track.id] && isPink(state.ratings[track.id])).length;
  const plays = Object.values(state.localPlays || {}).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0);
  return { rated, pink, plays };
}

function renderDataPage() {
  const summary = getPersonalDataSummary();
  if (elements.dataRatingsCount) elements.dataRatingsCount.textContent = String(summary.rated);
  if (elements.dataPinkCount) elements.dataPinkCount.textContent = String(summary.pink);
  if (elements.dataPlaysCount) elements.dataPlaysCount.textContent = formatCount(summary.plays);
}

function setDataStatus(message, kind = '') {
  if (!elements.dataActionStatus) return;
  elements.dataActionStatus.textContent = message;
  elements.dataActionStatus.className = `data-action-status${kind ? ` is-${kind}` : ''}`;
}

function exportUserData() {
  try {
    const backup = {
      app: 'MatildaTracks',
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      summary: getPersonalDataSummary(),
      storage: getMatildaStorageSnapshot()
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const date = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `MatildaTracks-backup-${date}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
    setDataStatus('Резервная копия создана. Сохрани JSON-файл в надёжном месте.', 'success');
  } catch (error) {
    console.error('MatildaTracks export failed:', error);
    setDataStatus('Не удалось создать резервную копию. Проверь доступность хранилища браузера.', 'error');
  }
}

function validateBackup(backup) {
  if (!backup || typeof backup !== 'object' || Array.isArray(backup)) throw new Error('Файл не является резервной копией MatildaTracks.');
  if (backup.format !== BACKUP_FORMAT || Number(backup.version) !== BACKUP_VERSION) throw new Error('Неизвестный формат или версия резервной копии.');
  if (!backup.storage || typeof backup.storage !== 'object' || Array.isArray(backup.storage)) throw new Error('В файле отсутствует раздел сохранённых данных.');

  const entries = Object.entries(backup.storage);
  if (entries.length > 200) throw new Error('В резервной копии слишком много элементов.');
  let totalSize = 0;
  const storage = {};
  for (const [key, rawValue] of entries) {
    if (!key.startsWith(STORAGE_PREFIX)) throw new Error(`Недопустимый ключ данных: ${key}`);
    if (rawValue !== null && typeof rawValue !== 'string') throw new Error(`Некорректное значение для ${key}.`);
    if (typeof rawValue === 'string') totalSize += rawValue.length;
    storage[key] = rawValue;
  }
  if (totalSize > 15 * 1024 * 1024) throw new Error('Резервная копия слишком большая (максимум 15 МБ).');

  const readStoredJson = (key) => {
    if (!(key in storage) || storage[key] === null) return null;
    try { return JSON.parse(storage[key]); }
    catch { throw new Error(`Не удалось прочитать данные ${key}.`); }
  };

  const ratings = readStoredJson(STORAGE.ratings);
  if (ratings !== null) {
    if (!ratings || typeof ratings !== 'object' || Array.isArray(ratings)) throw new Error('Раздел оценок повреждён.');
    for (const [trackId, rating] of Object.entries(ratings)) {
      if (!trackId || !rating || typeof rating !== 'object' || Array.isArray(rating)) throw new Error('В резервной копии найдена некорректная оценка.');
      for (const key of ['beat', 'lyrics', 'flow', 'vibe']) {
        const value = Number(rating[key]);
        if (!Number.isFinite(value) || value < 0 || value > 18) throw new Error(`Некорректная оценка ${key} у трека ${trackId}.`);
      }
    }
  }

  const plays = readStoredJson(STORAGE.plays);
  if (plays !== null) {
    if (!plays || typeof plays !== 'object' || Array.isArray(plays)) throw new Error('Раздел прослушиваний повреждён.');
    for (const [trackId, value] of Object.entries(plays)) {
      if (!trackId || !Number.isFinite(Number(value)) || Number(value) < 0) throw new Error('В резервной копии найдены некорректные прослушивания.');
    }
  }

  const volume = readStoredJson(STORAGE.volume);
  if (volume !== null && (!Number.isFinite(Number(volume)) || Number(volume) < 0 || Number(volume) > 1)) throw new Error('Некорректная настройка громкости.');
  const pinkIntro = readStoredJson(STORAGE.pinkIntroDismissed);
  if (pinkIntro !== null && typeof pinkIntro !== 'boolean') throw new Error('Некорректная настройка Pink-окна.');
  return storage;
}

async function importUserData(file) {
  if (!file) return;
  if (file.size > 15 * 1024 * 1024) {
    setDataStatus('Файл слишком большой. Максимальный размер — 15 МБ.', 'error');
    return;
  }

  let importedStorage;
  try {
    const backup = JSON.parse(await file.text());
    importedStorage = validateBackup(backup);
  } catch (error) {
    setDataStatus(error.message || 'Не удалось прочитать резервную копию.', 'error');
    return;
  }

  const importedRatings = importedStorage[STORAGE.ratings] ? JSON.parse(importedStorage[STORAGE.ratings]) : {};
  const importedPlays = importedStorage[STORAGE.plays] ? JSON.parse(importedStorage[STORAGE.plays]) : {};
  const importedPink = Object.values(importedRatings).filter(isPink).length;
  const importedPlayCount = Object.values(importedPlays).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0);
  const confirmed = window.confirm(
    `Импортировать резервную копию MatildaTracks?\n\n` +
    `Оценок: ${Object.keys(importedRatings).length}\n` +
    `Pink Tracks: ${importedPink}\n` +
    `Локальных прослушиваний: ${formatCount(importedPlayCount)}\n\n` +
    `Текущие сохранения MatildaTracks в этом браузере будут заменены.`
  );
  if (!confirmed) return;

  const before = getMatildaStorageSnapshot();
  try {
    const existingKeys = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key && key.startsWith(STORAGE_PREFIX)) existingKeys.push(key);
    }
    existingKeys.forEach((key) => localStorage.removeItem(key));
    for (const [key, rawValue] of Object.entries(importedStorage)) {
      if (rawValue !== null) localStorage.setItem(key, rawValue);
    }
  } catch (error) {
    // Roll back to the old values if quota or browser policy blocks the import.
    try {
      for (let index = localStorage.length - 1; index >= 0; index -= 1) {
        const key = localStorage.key(index);
        if (key && key.startsWith(STORAGE_PREFIX)) localStorage.removeItem(key);
      }
      for (const [key, rawValue] of Object.entries(before)) {
        if (rawValue !== null) localStorage.setItem(key, rawValue);
      }
    } catch (rollbackError) {
      console.error('MatildaTracks import rollback failed:', rollbackError);
    }
    setDataStatus('Не удалось записать данные в браузер. Старые сохранения восстановлены, если это позволило хранилище.', 'error');
    return;
  }

  setDataStatus('Данные импортированы. Обновляю сайт…', 'success');
  window.setTimeout(() => window.location.reload(), 350);
}

function initPlayer() {
  elements.audioPlayer.volume = state.volume;
  elements.volumeRange.value = String(state.volume);

  elements.playPauseButton.addEventListener('click', async () => {
    if (!elements.audioPlayer.src) return;
    if (elements.audioPlayer.paused) {
      try {
        await elements.audioPlayer.play();
      } catch {
        setPlayerState('Не удалось воспроизвести файл');
      }
    } else {
      elements.audioPlayer.pause();
    }
  });

  elements.audioPlayer.addEventListener('play', () => {
    updatePlayButton();
    setPlayerState('Сейчас играет');
    countPlay();
  });
  elements.audioPlayer.addEventListener('pause', () => {
    updatePlayButton();
    if (!elements.audioPlayer.ended && elements.audioPlayer.currentTime > 0) setPlayerState('На паузе');
  });
  elements.audioPlayer.addEventListener('ended', () => {
    updatePlayButton();
    setPlayerState('Трек завершён');
    state.playedThisListen = false;
  });
  elements.audioPlayer.addEventListener('timeupdate', () => {
    const audio = elements.audioPlayer;
    const percent = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
    elements.seekRange.value = String(percent);
    elements.seekRange.style.setProperty('--seek-fill', `${percent}%`);
    elements.playerCurrent.textContent = formatTime(audio.currentTime);
  });
  elements.audioPlayer.addEventListener('loadedmetadata', () => {
    elements.playerDuration.textContent = formatTime(elements.audioPlayer.duration);
  });
  elements.audioPlayer.addEventListener('durationchange', () => {
    elements.playerDuration.textContent = formatTime(elements.audioPlayer.duration);
  });
  elements.audioPlayer.addEventListener('volumechange', updateVolumeUI);
  elements.audioPlayer.addEventListener('error', () => {
    if (state.currentTrack && elements.audioPlayer.src) setPlayerState('Не удалось загрузить аудиофайл');
  });

  elements.seekRange.addEventListener('input', () => {
    const audio = elements.audioPlayer;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = (Number(elements.seekRange.value) / 100) * audio.duration;
      elements.seekRange.style.setProperty('--seek-fill', `${elements.seekRange.value}%`);
    }
  });

  elements.volumeRange.addEventListener('input', () => {
    const volume = Number(elements.volumeRange.value);
    elements.audioPlayer.volume = volume;
    elements.audioPlayer.muted = volume === 0;
    state.volume = volume;
    safeWrite(STORAGE.volume, volume);
    updateVolumeUI();
  });

  elements.volumeButton.addEventListener('click', () => {
    const audio = elements.audioPlayer;
    if (audio.muted || audio.volume === 0) {
      audio.muted = false;
      if (audio.volume === 0) audio.volume = state.volume || 0.8;
    } else {
      state.volume = audio.volume;
      audio.muted = true;
    }
    updateVolumeUI();
  });
}

function init() {
  const leaveCurrentRatingSafely = () => {
    if (state.currentTrack && state.ratingDirty) saveCurrentRating({ quiet: true });
  };
  const goHome = () => { leaveCurrentRatingSafely(); renderHome(); showView('home'); };
  const goEvaluate = () => { leaveCurrentRatingSafely(); renderPlaylists(); showView('playlists'); };
  const goBackToCategory = () => { if (state.currentCategoryId) renderCategoryPlaylists(); else renderPlaylists(); showView('playlists'); };
  const goPink = () => { leaveCurrentRatingSafely(); renderPinkTracks(); showView('pink'); };
  const goStats = () => { leaveCurrentRatingSafely(); renderStats(); showView('stats'); };
  const goRules = () => { leaveCurrentRatingSafely(); showView('rules'); };

  $('backToPlaylists').addEventListener('click', goBackToCategory);
  elements.categoryBackButton.addEventListener('click', renderPlaylists);
  $('brandHome').addEventListener('click', (event) => { event.preventDefault(); goHome(); });
  $('navHome').addEventListener('click', goHome);
  $('navEvaluate').addEventListener('click', goEvaluate);
  $('navPink').addEventListener('click', goPink);
  $('navStats').addEventListener('click', goStats);
  $('navRules').addEventListener('click', goRules);
  $('navData').addEventListener('click', () => { leaveCurrentRatingSafely(); renderDataPage(); showView('data'); });
  $('homeEvaluateButton').addEventListener('click', goEvaluate);
  $('homePinkButton').addEventListener('click', goPink);
  $('homeStatsButton').addEventListener('click', goStats);
  $('homeRulesButton').addEventListener('click', goRules);
  $('homeDataButton').addEventListener('click', () => { leaveCurrentRatingSafely(); renderDataPage(); showView('data'); });

  elements.startPlaylistRating.addEventListener('click', startPlaylistRating);
  elements.nextTrackButton.addEventListener('click', navigateQueue);
  elements.resultsRetakeButton.addEventListener('click', startPlaylistRating);
  elements.orderStartButton.addEventListener('click', () => {
    const randomOrder = Boolean(elements.orderRandomCheckbox.checked);
    startPlaylistRating(randomOrder ? 1 : 0);
  });
  $('orderCancelButton').addEventListener('click', () => { elements.orderChoiceModal.hidden = true; });
  $('pinkIntroContinue').addEventListener('click', () => closePinkIntro(true));
  $('pinkIntroModal').addEventListener('click', (event) => { if (event.target === elements.pinkIntroModal) closePinkIntro(false); });
  $('orderChoiceModal').addEventListener('click', (event) => { if (event.target === elements.orderChoiceModal) elements.orderChoiceModal.hidden = true; });
  elements.resultsBackButton.addEventListener('click', () => { if (!state.currentPlaylist) return goEvaluate(); renderPlaylist(); showView('playlist'); });
  criteria.forEach((item) => {
    item.range.addEventListener('input', () => {
      state.ratingDirty = true;
      updateRatingPreview();
      elements.saveMessage.textContent = 'Оценка сохранится после нажатия «Следующий трек».';
      elements.saveMessage.className = 'save-message';
    });
    item.toggle?.addEventListener('click', () => requestPinkRange(item));
  });


  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!elements.pinkIntroModal.hidden) closePinkIntro(false);
      if (!elements.orderChoiceModal.hidden) elements.orderChoiceModal.hidden = true;
    }
  });

  elements.exportUserDataButton?.addEventListener('click', exportUserData);
  elements.importUserDataButton?.addEventListener('click', () => elements.importUserDataFile?.click());
  elements.importUserDataFile?.addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    await importUserData(file);
    event.target.value = '';
  });

  initPlayer();
  renderHome();
  showView('home');
  loadProjectFromSiblingFiles();
}

init();

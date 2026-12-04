'use strict';

/* MatildaTracks — статическая версия. Данные автоматически читаются из соседних папок через локальный Python-сервер. */

const STORAGE = {
  ratings: 'matildaTracksRatingsV2',
  plays: 'matildaTracksLocalPlaysV2',
  volume: 'matildaTracksVolumeV1',
  pinkIntroDismissed: 'matildaTracksPinkIntroDismissedV1',
  ratingSession: 'matildaTracksRatingSessionV1',
  ratingSessions: 'matildaTracksRatingSessionsV1'
};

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
  tracks: [],
  playlists: [],
  categories: [],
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
  ratingScoreTouched: false,
  ratingSession: safeRead(STORAGE.ratingSession, null),
  ratingSessions: safeRead(STORAGE.ratingSessions, {}),
  currentRatingScope: null,
  pendingRatingScope: null,
  ratingMode: 'normal',
  ratingCompletedIds: [],
  pendingRatingMode: null,
  isSeeking: false,
  playedThisListen: false,
  dataLoaded: false,
  dataLoadMessage: 'Загрузка каталога…',
  volume: Math.max(0, Math.min(1, Number(safeRead(STORAGE.volume, 0.8))))
};

const $ = (id) => document.getElementById(id);
const elements = {
  homeView: $('homeView'),
  playlistsView: $('playlistsView'),
  pinkView: $('pinkView'),
  statsView: $('statsView'),
  rulesView: $('rulesView'),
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
  orderStartButton: $('orderStartButton'),
  orderChoiceTitle: $('orderChoiceTitle'),
  orderChoiceDescription: $('orderChoiceDescription'),
  ratingModeModal: $('ratingModeModal'),
  ratingModeDescription: $('ratingModeDescription'),
  ratingModeAllButton: $('ratingModeAllButton'),
  ratingModeNewButton: $('ratingModeNewButton'),
  ratingModeNewCount: $('ratingModeNewCount'),
  ratingModeCancelButton: $('ratingModeCancelButton'),
  orderRandomCheckbox: $('orderRandomCheckbox'),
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
  playlistDiscsSection: $('playlistDiscsSection'),
  playlistDiscsList: $('playlistDiscsList'),
  playlistDatesSection: $('playlistDatesSection'),
  playlistDatesList: $('playlistDatesList'),
  playlistDatesCount: $('playlistDatesCount'),
  trackCover: $('trackCover'),
  trackDiscLabel: $('trackDiscLabel'),
  trackPlaylistProgressText: $('trackPlaylistProgressText'),
  trackPlaylistProgressFill: $('trackPlaylistProgressFill'),
  trackPlaylistProgressCount: $('trackPlaylistProgressCount'),
  trackDiscProgressItem: $('trackDiscProgressItem'),
  trackDiscProgressName: $('trackDiscProgressName'),
  trackDiscProgressText: $('trackDiscProgressText'),
  trackDiscProgressFill: $('trackDiscProgressFill'),
  trackDiscProgressCount: $('trackDiscProgressCount'),
  exitRatingButton: $('exitRatingButton'),
  resumeRatingHint: $('resumeRatingHint'),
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
  resultsDiscsSection: $('resultsDiscsSection'),
  resultsDiscsList: $('resultsDiscsList'),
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

function resolveAssetUrl(folder, value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  // Allow an absolute URL, or a filename / folder-prefixed path from tracks.txt.
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
  let normalized = raw.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '').replace(/^\/+/, '');
  const folderPrefix = `${folder.toLowerCase()}/`;
  if (normalized.toLowerCase().startsWith(folderPrefix)) normalized = normalized.slice(folder.length + 1);
  const segments = normalized.split('/').filter((part) => part && part !== '.');
  if (!segments.length || segments.includes('..')) return '';
  return `./${folder}/${segments.map((part) => encodeURIComponent(part)).join('/')}`;
}

function setCover(container, url, sizeClass) {
  const source = String(url || '').trim();
  container.className = `cover ${sizeClass} ${source ? '' : 'placeholder-cover'}`.trim();
  container.replaceChildren();
  if (!source) return;
  const image = document.createElement('img');
  image.src = source;
  image.alt = '';
  image.loading = 'eager';
  image.decoding = 'async';
  image.draggable = false;
  image.onerror = () => {
    image.remove();
    container.classList.add('placeholder-cover');
  };
  container.append(image);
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
  elements.playlistView.hidden = name !== 'playlist';
  elements.trackView.hidden = name !== 'track';
  elements.resultsView.hidden = name !== 'results';
  const activeSection = name === 'playlist' || name === 'track' || name === 'results' ? 'evaluate' : name;
  [['navHome', 'home'], ['navEvaluate', 'evaluate'], ['navPink', 'pink'], ['navStats', 'stats'], ['navRules', 'rules']].forEach(([id, section]) => {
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
  const ids = [...new Set(getPlaylistTracks(playlist).map((track) => String(track.id)))];
  // Date playlists have independent assessment sessions for each date.
  const scopeType = playlist?.type === 'date' ? 'date' : 'playlist';
  const summary = getRatingSummaryForIds(ids, playlist.id, scopeType);
  return {
    count: ids.length,
    rated: summary.rated,
    percent: summary.percent,
    average: summary.average,
    pinkCount: summary.pinkCount
  };
}

function getPlaylistDiscs(playlist) {
  if (!Array.isArray(playlist?.discs) || !playlist.discs.length) return [];
  const discs = playlist.discs.map((disc, index) => ({
    id: String(disc.id || `disc_${index + 1}`),
    name: String(disc.name || `Диск ${index + 1}`),
    tracks: expandTrackIds(disc.tracks)
  })).filter((disc) => disc.tracks.length);
  const assigned = new Set(discs.flatMap((disc) => disc.tracks));
  const unassigned = expandTrackIds(playlist.tracks).filter((id) => !assigned.has(id));
  if (unassigned.length) discs.push({ id: 'disc_unassigned', name: 'Без диска', tracks: unassigned });
  return discs;
}

function renderDiscScoreCards(section, list, playlist, variant = 'playlist') {
  if (!section || !list) return;
  const discs = playlist?.type === 'date' ? [] : getPlaylistDiscs(playlist);
  section.hidden = discs.length === 0;
  list.replaceChildren();
  if (!discs.length) return;

  discs.forEach((disc, index) => {
    const progress = getRatingSummaryForIds(disc.tracks);
    const card = document.createElement('article');
    card.className = `disc-score-card${progress.complete ? ' is-complete' : ''}${progress.pinkCount ? ' has-pink' : ''}${variant === 'results' ? ' is-result-disc' : ''}`;
    const head = document.createElement('div');
    head.className = 'disc-score-card-head';
    const identity = document.createElement('div');
    identity.className = 'disc-score-identity';
    const eyebrow = document.createElement('span');
    eyebrow.className = 'disc-score-index';
    eyebrow.textContent = `DISC ${String(index + 1).padStart(2, '0')}`;
    const name = document.createElement('h3');
    name.textContent = disc.name;
    identity.append(eyebrow, name);
    const scoreWrap = document.createElement('div');
    scoreWrap.className = `disc-score-value${progress.pinkCount ? ' is-pink' : ''}`;
    const score = document.createElement('strong');
    score.textContent = progress.complete && progress.average !== null ? formatScore(progress.average) : '—';
    const max = document.createElement('small');
    max.textContent = '/ 72';
    scoreWrap.append(score, max);
    head.append(identity, scoreWrap);
    const meta = document.createElement('div');
    meta.className = 'disc-score-meta';
    const count = document.createElement('span');
    count.textContent = `${progress.rated} / ${progress.total} оценено`;
    const pink = document.createElement('span');
    pink.textContent = `${progress.pinkCount} Pink`;
    meta.append(count, pink);
    const track = document.createElement('div');
    track.className = 'disc-score-progress';
    const fill = document.createElement('span');
    fill.style.width = `${progress.percent}%`;
    track.append(fill);
    card.append(head, meta, track);
    list.append(card);
  });
}

function getDiscForTrack(playlist, trackId) {
  if (!playlist || playlist.type === 'date' || !Array.isArray(playlist.discs)) return null;
  const id = String(trackId);
  return playlist.discs.find((disc) => disc.tracks.includes(id)) || null;
}

function getDateGroupForTrack(playlist, trackId) {
  if (!playlist || playlist.type !== 'date' || !Array.isArray(playlist.dates)) return null;
  const id = String(trackId);
  return playlist.dates.find((group) => group.tracks.includes(id)) || null;
}

function formatDateHeading(value) {
  const match = String(value || '').match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!match) return String(value || 'Без даты');
  const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  return `${Number(match[1])} ${months[Number(match[2]) - 1]} ${match[3]}`;
}

function getCurrentPassRatedIds(ids, playlistId = state.currentPlaylist?.id, scopeType = 'playlist') {
  const uniqueIds = [...new Set((ids || []).map(String))].filter((id) => Boolean(getTrack(id)));
  let sessions = Object.values(state.ratingSessions || {}).filter((session) => session && session.playlistId === playlistId);
  if (state.ratingSession && state.ratingSession.playlistId === playlistId) {
    const activeKey = state.ratingSession.sessionKey || ratingSessionKey(
      state.ratingSession.playlistId,
      state.ratingSession.scopeType || 'playlist',
      state.ratingSession.scopeId || state.ratingSession.playlistId
    );
    const existingIndex = sessions.findIndex((session) => (session.sessionKey || ratingSessionKey(
      session.playlistId, session.scopeType || 'playlist', session.scopeId || session.playlistId
    )) === activeKey);
    if (existingIndex >= 0) sessions[existingIndex] = state.ratingSession;
    else sessions.push(state.ratingSession);
  }
  // Date cards must not be masked by a stale full-playlist session from an older build.
  // Filter after merging the active session so a legacy parent session cannot be re-added.
  if (scopeType === 'date') {
    sessions = sessions.filter((session) => (session.scopeType || 'playlist') === 'date');
  }

  // A full pass resets progress only for its own scope. This lets a user pause
  // one date, launch another date, and keep both date-specific progress states.
  const sessionByTrack = new Map();
  sessions.forEach((session) => {
    if (session.mode !== 'full') return;
    const scopeIds = (session.scopeTrackIds || session.queue || []).map(String);
    const completed = new Set((session.completedIds || []).map(String));
    const specificity = session.scopeType === 'date' ? 2 : 1;
    scopeIds.forEach((id) => {
      const existing = sessionByTrack.get(id);
      if (!existing || specificity > existing.specificity || session === state.ratingSession) {
        sessionByTrack.set(id, { completed: completed.has(id), specificity, session });
      }
    });
  });

  const ratedSet = new Set();
  uniqueIds.forEach((id) => {
    const currentPass = sessionByTrack.get(id);
    if (currentPass) {
      if (currentPass.completed) ratedSet.add(id);
    } else if (state.ratings[id]) {
      ratedSet.add(id);
    }
  });

  if (state.currentPlaylist?.id === playlistId && state.currentTrack && state.ratingDirty && state.ratingScoreTouched
      && uniqueIds.includes(String(state.currentTrack.id))) {
    ratedSet.add(String(state.currentTrack.id));
  }
  return uniqueIds.filter((id) => ratedSet.has(id));
}

function getRatedProgressForIds(ids, playlistId = state.currentPlaylist?.id, scopeType = 'playlist') {
  const uniqueIds = [...new Set((ids || []).map(String))].filter((id) => Boolean(getTrack(id)));
  const rated = getCurrentPassRatedIds(uniqueIds, playlistId, scopeType).length;
  const total = uniqueIds.length;
  return { rated, total, percent: total ? Math.round((rated / total) * 100) : 0 };
}

function getRatingSummaryForIds(ids, playlistId = state.currentPlaylist?.id, scopeType = 'playlist') {
  const uniqueIds = [...new Set((ids || []).map(String))].filter((id) => Boolean(getTrack(id)));
  const ratedIds = getCurrentPassRatedIds(uniqueIds, playlistId, scopeType);
  const ratings = ratedIds.map((id) => state.ratings[id]).filter(Boolean);
  const average = ratings.length
    ? ratings.reduce((sum, rating) => sum + getScore(rating), 0) / ratings.length
    : null;
  return {
    rated: ratedIds.length,
    total: uniqueIds.length,
    percent: uniqueIds.length ? Math.round((ratedIds.length / uniqueIds.length) * 100) : 0,
    average,
    pinkCount: ratings.filter(isPink).length,
    complete: uniqueIds.length > 0 && ratedIds.length === uniqueIds.length,
    ratedIds: new Set(ratedIds)
  };
}

function updateTrackProgressIndicators(track = state.currentTrack) {
  if (!track || !state.currentPlaylist) return;
  const playlistScopeType = state.currentPlaylist.type === 'date' ? 'date' : 'playlist';
  const playlistProgress = getRatedProgressForIds(state.currentPlaylist.tracks, state.currentPlaylist.id, playlistScopeType);
  elements.trackPlaylistProgressText.textContent = `${playlistProgress.percent}%`;
  elements.trackPlaylistProgressCount.textContent = `${playlistProgress.rated} из ${playlistProgress.total} треков`;
  elements.trackPlaylistProgressFill.style.width = `${playlistProgress.percent}%`;

  const dateGroup = getDateGroupForTrack(state.currentPlaylist, track.id);
  const disc = dateGroup ? null : getDiscForTrack(state.currentPlaylist, track.id);
  const currentGroup = dateGroup || disc;
  elements.trackDiscLabel.hidden = !currentGroup;
  elements.trackDiscProgressItem.hidden = !currentGroup;
  elements.trackDiscLabel.classList.toggle('is-date-label', Boolean(dateGroup));
  if (currentGroup) {
    elements.trackDiscLabel.textContent = dateGroup ? formatDateHeading(dateGroup.date) : disc.name;
    elements.trackDiscProgressName.textContent = dateGroup ? 'ДАТА' : disc.name.toLocaleUpperCase('ru');
    const groupProgress = getRatedProgressForIds(currentGroup.tracks, state.currentPlaylist.id, dateGroup ? 'date' : 'playlist');
    elements.trackDiscProgressText.textContent = `${groupProgress.percent}%`;
    elements.trackDiscProgressCount.textContent = `${groupProgress.rated} из ${groupProgress.total} треков`;
    elements.trackDiscProgressFill.style.width = `${groupProgress.percent}%`;
  }
}

function makePlaylistRatingScope(playlist) {
  return {
    type: 'playlist',
    id: String(playlist.id),
    label: playlist.name,
    date: null,
    trackIds: [...new Set(getPlaylistTracks(playlist).map((track) => String(track.id)))]
  };
}

function makeDateRatingScope(playlist, group, groupIndex = 0) {
  const date = String(group?.date || '').trim();
  return {
    type: 'date',
    id: date || `undated_${groupIndex + 1}`,
    label: date ? formatDateHeading(date) : 'Без даты',
    date,
    trackIds: [...new Set((group?.tracks || []).map(String))]
  };
}

function normalizeRatingScope(playlist, scope = null) {
  const fallback = makePlaylistRatingScope(playlist);
  if (!scope || scope.type !== 'date') return fallback;
  return {
    type: 'date',
    id: String(scope.id || scope.date || 'undated'),
    label: String(scope.label || (scope.date ? formatDateHeading(scope.date) : 'Без даты')),
    date: String(scope.date || ''),
    trackIds: [...new Set((scope.trackIds || []).map(String))]
  };
}

function ratingSessionKey(playlistId, scopeType, scopeId) {
  return `${String(playlistId)}::${scopeType || 'playlist'}::${String(scopeId || playlistId)}`;
}

function saveRatingSession() {
  if (!state.currentPlaylist || !state.ratingQueue.length) return;
  const scope = normalizeRatingScope(state.currentPlaylist, state.currentRatingScope);
  const session = {
    playlistId: state.currentPlaylist.id,
    scopeType: scope.type,
    scopeId: scope.id,
    scopeLabel: scope.label,
    scopeDate: scope.date,
    scopeTrackIds: [...scope.trackIds],
    queue: [...state.ratingQueue],
    index: state.ratingIndex,
    mode: state.ratingMode || 'normal',
    completedIds: [...new Set((state.ratingCompletedIds || []).map(String))],
    draftTrackId: state.ratingDirty && state.currentTrack ? state.currentTrack.id : null,
    draft: state.ratingDirty ? readRatingControls() : null,
    draftScoreTouched: state.ratingDirty && state.ratingScoreTouched
  };
  session.sessionKey = ratingSessionKey(session.playlistId, session.scopeType, session.scopeId);
  state.ratingSession = session;
  state.ratingSessions = state.ratingSessions || {};
  state.ratingSessions[session.sessionKey] = session;
  safeWrite(STORAGE.ratingSessions, state.ratingSessions);
  // Keep the legacy active-session key for older app builds and smooth migration.
  safeWrite(STORAGE.ratingSession, session);
  if (elements.resumeRatingHint && state.currentPlaylist && scope.type === 'playlist') {
    elements.resumeRatingHint.hidden = false;
    elements.resumeRatingHint.textContent = `Сохранён прогресс: трек ${Math.min(state.ratingIndex + 1, state.ratingQueue.length)} из ${state.ratingQueue.length}. Можно продолжить с этого места.`;
  }
}

function clearRatingSession(options = {}) {
  const session = state.ratingSession;
  if (session && !options.preserveStored) {
    const key = session.sessionKey || ratingSessionKey(
      session.playlistId,
      session.scopeType || 'playlist',
      session.scopeId || session.playlistId
    );
    if (state.ratingSessions && state.ratingSessions[key]) {
      delete state.ratingSessions[key];
      safeWrite(STORAGE.ratingSessions, state.ratingSessions);
    }
    try {
      const legacy = safeRead(STORAGE.ratingSession, null);
      if (legacy && legacy.playlistId === session.playlistId
          && (legacy.sessionKey || ratingSessionKey(legacy.playlistId, legacy.scopeType || 'playlist', legacy.scopeId || legacy.playlistId)) === key) {
        localStorage.removeItem(STORAGE.ratingSession);
      }
    } catch { /* ignore storage errors */ }
  } else if (session && options.preserveStored) {
    // Migrate a legacy single-session save into the multi-session map before
    // switching to another date or to the parent playlist.
    const key = session.sessionKey || ratingSessionKey(
      session.playlistId,
      session.scopeType || 'playlist',
      session.scopeId || session.playlistId
    );
    state.ratingSessions = state.ratingSessions || {};
    state.ratingSessions[key] = { ...session, sessionKey: key };
    safeWrite(STORAGE.ratingSessions, state.ratingSessions);
    // The legacy key is only a pointer to the active slot; the map keeps the save.
    try { localStorage.removeItem(STORAGE.ratingSession); } catch { /* ignore storage errors */ }
  }
  state.ratingSession = null;
  state.ratingCompletedIds = [];
  state.ratingMode = 'normal';
  state.pendingRatingMode = null;
  state.pendingRatingScope = null;
}

function getResumableSession(playlist, requestedScope = null) {
  const scope = normalizeRatingScope(playlist, requestedScope);
  const key = ratingSessionKey(playlist.id, scope.type, scope.id);
  const legacySession = state.ratingSession;
  const session = state.ratingSessions?.[key]
    || (legacySession && legacySession.playlistId === playlist.id
      && (legacySession.sessionKey || ratingSessionKey(legacySession.playlistId, legacySession.scopeType || 'playlist', legacySession.scopeId || legacySession.playlistId)) === key ? legacySession : null)
    || (() => {
      const legacy = safeRead(STORAGE.ratingSession, null);
      if (!legacy || legacy.playlistId !== playlist.id) return null;
      const legacyKey = legacy.sessionKey || ratingSessionKey(legacy.playlistId, legacy.scopeType || 'playlist', legacy.scopeId || legacy.playlistId);
      return legacyKey === key ? legacy : null;
    })();
  if (!session || !Array.isArray(session.queue)) return null;
  const validIds = new Set(scope.trackIds);
  const queue = session.queue.map(String).filter((id) => validIds.has(id) && Boolean(getTrack(id)));
  if (!queue.length || Number(session.index) >= queue.length) return null;
  return {
    ...session,
    sessionKey: key,
    scopeType: scope.type,
    scopeId: scope.id,
    scopeLabel: scope.label,
    scopeDate: scope.date,
    scopeTrackIds: scope.trackIds,
    queue,
    index: Math.max(0, Number(session.index) || 0),
    mode: session.mode || 'normal',
    completedIds: Array.isArray(session.completedIds) ? session.completedIds.map(String) : []
  };
}

function updateResumeHint(playlist) {
  if (!elements.resumeRatingHint) return;
  const session = getResumableSession(playlist, makePlaylistRatingScope(playlist));
  elements.resumeRatingHint.hidden = !session;
  if (session) elements.resumeRatingHint.textContent = `Сохранён прогресс: трек ${session.index + 1} из ${session.queue.length}. Нажми «Продолжить оценивание», чтобы вернуться.`;
}

function renderPlaylists() {
  state.currentCategoryId = null;
  elements.categoryList.hidden = false;
  elements.playlistList.hidden = true;
  elements.categoryNavigation.hidden = true;
  elements.evaluateHeading.textContent = 'Выбери категорию';
  elements.evaluateDescription.textContent = 'Сначала выбери раздел, затем открой нужный плейлист.';
  elements.playlistCount.textContent = `${state.categories.length} ${pluralize(state.categories.length, 'категория', 'категории', 'категорий')}`;
  elements.dataStatus.replaceChildren(Object.assign(document.createElement('span'), { className: 'status-dot' }), document.createTextNode(state.dataLoadMessage || (state.dataLoaded ? 'Каталог загружен' : 'Каталог не загружен')));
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
    meta.textContent = `${progress.count} ${pluralize(progress.count, 'трек', 'трека', 'треков')}${playlist.type === 'date' ? ` · ${playlist.dates.length} ${pluralize(playlist.dates.length, 'дата', 'даты', 'дат')}` : ''}`;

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
  if (elements.homeDataStatus) elements.homeDataStatus.textContent = state.dataLoadMessage || (state.dataLoaded
    ? 'Каталог загружен'
    : 'Каталог не загружен');
}

function makeCoverNode(track, className = 'stats-track-cover') {
  const cover = document.createElement('span');
  cover.className = `${className} cover ${track?.pfp ? '' : 'placeholder-cover'}`.trim();
  if (track?.pfp) {
    const image = document.createElement('img');
    image.src = track.pfp;
    image.alt = '';
    image.loading = 'eager';
    image.decoding = 'async';
    image.draggable = false;
    image.onerror = () => { image.remove(); cover.classList.add('placeholder-cover'); };
    cover.append(image);
  }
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
      cover.className = `stats-playlist-cover cover ${playlist.pfp ? '' : 'placeholder-cover'}`.trim();
      if (playlist.pfp) {
        const image = document.createElement('img');
        image.src = playlist.pfp;
        image.alt = '';
        image.loading = 'eager';
        image.decoding = 'async';
        image.draggable = false;
        image.onerror = () => { image.remove(); cover.classList.add('placeholder-cover'); };
        cover.append(image);
      }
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
  elements.playlistMeta.textContent = `${progress.count} ${pluralize(progress.count, 'трек', 'трека', 'треков')}${playlist.type === 'date' ? ` · ${playlist.dates.length} ${pluralize(playlist.dates.length, 'дата', 'даты', 'дат')}` : ''}`;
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
  const isDatePlaylist = playlist.type === 'date';
  // Date playlists are evaluated one date at a time. Hide the parent-level
  // start/continue action so the user always launches a specific date card.
  elements.startPlaylistRating.hidden = isDatePlaylist;
  elements.startPlaylistRating.disabled = progress.count === 0;
  const resumableSession = getResumableSession(playlist);
  elements.startPlaylistRatingLabel.textContent = resumableSession ? 'Продолжить' : (completed ? 'Переоценить плейлист' : 'Начать оценивание');
  updateResumeHint(playlist);
  if (isDatePlaylist) elements.resumeRatingHint.hidden = true;
  renderDiscScoreCards(elements.playlistDiscsSection, elements.playlistDiscsList, playlist, 'playlist');
  renderPlaylistDateGroups(playlist);
  renderPlaylistRankedTracks(playlist, completed && playlist.type !== 'date');
}

function renderPlaylistDateGroups(playlist) {
  const section = elements.playlistDatesSection;
  const list = elements.playlistDatesList;
  if (!section || !list) return;
  const groups = Array.isArray(playlist?.dates) ? playlist.dates : [];
  section.hidden = playlist?.type !== 'date' || groups.length === 0;
  list.replaceChildren();
  if (section.hidden) return;

  if (elements.playlistDatesCount) {
    elements.playlistDatesCount.textContent = `${groups.length} ${pluralize(groups.length, 'дата', 'даты', 'дат')}`;
  }

  groups.forEach((group, groupIndex) => {
    const tracks = group.tracks.map(getTrack).filter(Boolean);
    const progress = getRatingSummaryForIds(group.tracks, playlist.id, 'date');
    const card = document.createElement('section');
    card.className = `date-group-card${progress.complete ? ' is-complete' : ''}${progress.pinkCount ? ' has-pink' : ''}`;

    const heading = document.createElement('div');
    heading.className = 'date-group-header';
    const titleWrap = document.createElement('div');
    titleWrap.className = 'date-group-title-wrap';
    const eyebrow = document.createElement('span');
    eyebrow.className = 'date-group-index';
    eyebrow.textContent = `ДАТА ${String(groupIndex + 1).padStart(2, '0')}`;
    const title = document.createElement('h3');
    title.textContent = group.date ? formatDateHeading(group.date) : 'Без даты';
    const summary = document.createElement('p');
    summary.textContent = `${tracks.length} ${pluralize(tracks.length, 'трек', 'трека', 'треков')} · ${progress.rated} из ${progress.total} оценено`;
    titleWrap.append(eyebrow, title, summary);

    const scoreWrap = document.createElement('div');
    scoreWrap.className = `date-group-score${progress.pinkCount ? ' is-pink' : ''}`;
    const score = document.createElement('strong');
    score.textContent = progress.complete && progress.average !== null ? formatScore(progress.average) : '—';
    const scoreCaption = document.createElement('small');
    scoreCaption.textContent = progress.complete ? 'СРЕДНЯЯ ОЦЕНКА' : 'ПОСЛЕ ЗАВЕРШЕНИЯ';
    scoreWrap.append(score, scoreCaption);
    heading.append(titleWrap, scoreWrap);

    const progressRow = document.createElement('div');
    progressRow.className = 'date-group-progress-row';
    const progressMeta = document.createElement('span');
    progressMeta.textContent = 'Прогресс даты';
    const progressValue = document.createElement('strong');
    progressValue.textContent = `${progress.percent}%`;
    progressRow.append(progressMeta, progressValue);
    const progressTrack = document.createElement('div');
    progressTrack.className = 'date-group-progress-track';
    const progressFill = document.createElement('span');
    progressFill.style.width = `${progress.percent}%`;
    progressTrack.append(progressFill);

    const trackList = document.createElement('div');
    trackList.className = 'date-group-track-list';
    tracks.forEach((track, trackIndex) => {
      const rating = state.ratings[track.id] || null;
      const countedThisPass = progress.ratedIds.has(String(track.id));
      const pink = rating ? isPink(rating) : false;
      const parts = splitArtistTitle(track.title);
      const row = document.createElement('article');
      row.className = `date-track-row${pink ? ' is-pink' : ''}${!rating ? ' is-unrated' : ''}`;
      const number = document.createElement('span');
      number.className = 'date-track-number';
      number.textContent = String(trackIndex + 1).padStart(2, '0');
      const cover = makeCoverNode(track, 'date-track-cover');
      const info = document.createElement('div');
      info.className = 'date-track-info';
      const trackTitle = document.createElement('strong');
      trackTitle.textContent = parts.title;
      const artist = document.createElement('span');
      artist.textContent = parts.artist;
      const plays = document.createElement('small');
      plays.textContent = `${formatCount(trackPlays(track))} прослушиваний`;
      info.append(trackTitle, artist, plays);
      const ratingBox = document.createElement('div');
      ratingBox.className = `date-track-rating${pink ? ' is-pink' : ''}${rating && !countedThisPass ? ' is-previous' : ''}`;
      const ratingValue = document.createElement('strong');
      ratingValue.textContent = rating ? formatScore(getScore(rating)) : '—';
      const ratingLabel = document.createElement('small');
      ratingLabel.textContent = rating ? (countedThisPass ? 'ИТОГО / 72' : 'ПРЕЖНЯЯ ОЦЕНКА') : 'НЕ ОЦЕНЁН';
      ratingBox.append(ratingValue, ratingLabel);
      if (pink) {
        const badge = document.createElement('span');
        badge.className = 'date-track-pink-badge';
        badge.textContent = 'PINK';
        ratingBox.append(badge);
      }
      row.append(number, cover, info, ratingBox);
      trackList.append(row);
    });

    const scope = makeDateRatingScope(playlist, group, groupIndex);
    const resumable = getResumableSession(playlist, scope);
    const savedCount = scope.trackIds.filter((id) => Boolean(state.ratings[id])).length;
    const action = document.createElement('button');
    action.type = 'button';
    const actionState = resumable ? 'is-resumable' : (progress.complete ? 'is-complete' : (savedCount > 0 ? 'is-partial' : 'is-new'));
    action.className = `date-group-start-button ${actionState}`;
    action.textContent = resumable
      ? 'Продолжить оценивание'
      : (progress.complete ? 'Переоценить дату' : 'Оценить дату');
    action.title = resumable
      ? `Продолжить дату ${scope.label} с сохранённого трека`
      : `Оценить только дату ${scope.label}`;
    action.setAttribute('aria-label', `${action.textContent}: ${scope.label}`);
    action.addEventListener('click', () => startDateRating(group, groupIndex));

    // Keep the action beside the date title and score, so every date reads as
    // its own playlist with its own start/continue/retake button.
    heading.append(action);
    card.append(heading, progressRow, progressTrack, trackList);
    list.append(card);
  });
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

function buildRatingQueue(playlist, randomOverride = null, mode = 'normal', ratingScope = null) {
  const scope = normalizeRatingScope(playlist, ratingScope);
  let tracks = [...scope.trackIds];
  if (mode === 'new') tracks = tracks.filter((id) => !state.ratings[id]);
  const orderMode = randomOverride === null ? Number(playlist.random) : Number(randomOverride);
  if (orderMode === 1) tracks = shuffle(tracks);
  return tracks;
}

function resumePlaylistRating(session) {
  if (!session) return false;
  state.ratingSession = session;
  state.ratingSessions = state.ratingSessions || {};
  if (session.sessionKey) state.ratingSessions[session.sessionKey] = session;
  state.ratingQueue = session.queue;
  state.ratingIndex = session.index;
  state.ratingMode = session.mode || 'normal';
  state.ratingCompletedIds = [...(session.completedIds || [])];
  state.currentRatingScope = {
    type: session.scopeType || 'playlist',
    id: String(session.scopeId || state.currentPlaylist?.id || ''),
    label: String(session.scopeLabel || state.currentPlaylist?.name || ''),
    date: String(session.scopeDate || ''),
    trackIds: [...(session.scopeTrackIds || session.queue).map(String)]
  };
  state.pendingRatingScope = null;
  state.ratingDirty = false;
  state.ratingScoreTouched = false;
  elements.orderChoiceModal.hidden = true;
  elements.ratingModeModal.hidden = true;
  openQueuedTrack(
    session.draftTrackId === session.queue[session.index] ? session.draft : null,
    session.draftTrackId === session.queue[session.index] && Boolean(session.draftScoreTouched)
  );
  return true;
}

function showRatingModeChoice(ratingScope = null) {
  if (!state.currentPlaylist) return;
  const scope = normalizeRatingScope(state.currentPlaylist, ratingScope);
  state.pendingRatingScope = scope;
  const ids = [...new Set(scope.trackIds)];
  const ratedCount = ids.filter((id) => Boolean(state.ratings[id])).length;
  const newCount = ids.length - ratedCount;
  const scopeNoun = scope.type === 'date' ? 'дату' : 'плейлист';
  const modeTitle = $('ratingModeTitle');
  if (modeTitle) modeTitle.textContent = ratedCount === ids.length ? `Переоценить ${scopeNoun}?` : `Как оценим ${scope.type === 'date' ? 'дату' : 'плейлист'}?`;
  if (elements.ratingModeDescription) {
    const subject = scope.type === 'date' ? `дату «${scope.label}»` : `плейлист «${state.currentPlaylist.name}»`;
    elements.ratingModeDescription.textContent = ratedCount === ids.length
      ? `Внимание: ты заново выставишь оценку каждому треку в ${subject}. Старые баллы останутся на ползунках как ориентир, но прогресс этого прохождения начнётся с нуля.`
      : `Можно пройти все треки в ${subject} заново или оценить только новые композиции. При полной переоценке старые баллы останутся на ползунках как ориентир, но прогресс начнётся с нуля.`;
  }
  elements.ratingModeNewCount.textContent = `Новых треков без оценки: ${newCount}`;
  elements.ratingModeNewButton.disabled = newCount === 0;
  elements.ratingModeNewButton.title = newCount === 0 ? 'В этой подборке нет новых треков' : 'Оценить только композиции без оценки';
  elements.ratingModeModal.hidden = false;
}

function startFreshRating(mode = 'normal', randomOverride = null, ratingScope = null) {
  if (!state.currentPlaylist) return;
  const scope = normalizeRatingScope(state.currentPlaylist, ratingScope || state.pendingRatingScope);
  const queue = buildRatingQueue(state.currentPlaylist, randomOverride, mode, scope);
  if (!queue.length) {
    elements.ratingModeModal.hidden = false;
    if (elements.ratingModeDescription) elements.ratingModeDescription.textContent = `В ${scope.type === 'date' ? `дате «${scope.label}»` : 'этом плейлисте'} нет новых композиций без оценки.`;
    elements.ratingModeNewButton.disabled = true;
    elements.ratingModeNewCount.textContent = 'Новых треков без оценки: 0';
    return;
  }
  clearRatingSession({ preserveStored: true });
  state.currentRatingScope = scope;
  state.ratingMode = mode;
  state.ratingCompletedIds = [];
  state.ratingQueue = queue;
  state.ratingIndex = 0;
  state.ratingDirty = false;
  state.ratingScoreTouched = false;
  state.pendingRatingMode = null;
  state.pendingRatingScope = null;
  elements.ratingModeModal.hidden = true;
  elements.orderChoiceModal.hidden = true;
  saveRatingSession();
  openQueuedTrack();
}

function beginPlaylistRating(mode = 'normal', ratingScope = null) {
  if (!state.currentPlaylist) return;
  const scope = normalizeRatingScope(state.currentPlaylist, ratingScope || state.pendingRatingScope);
  state.pendingRatingMode = mode;
  state.pendingRatingScope = scope;
  const randomMode = Number(state.currentPlaylist.random);
  if (randomMode === 2) {
    elements.ratingModeModal.hidden = true;
    if (elements.orderRandomCheckbox) elements.orderRandomCheckbox.checked = false;
    if (elements.orderChoiceTitle) {
      elements.orderChoiceTitle.textContent = scope.type === 'date'
        ? `Как пройти дату ${scope.label}?`
        : 'Как пройти плейлист?';
    }
    if (elements.orderChoiceDescription) {
      elements.orderChoiceDescription.textContent = scope.type === 'date'
        ? `Выбери порядок прохождения даты «${scope.label}». В очередь попадут только треки этой даты.`
        : 'Выбери порядок прохождения. Если случайный порядок выключен, треки будут идти так, как записаны в плейлисте. Повторов не будет.';
    }
    elements.orderChoiceModal.hidden = false;
    return;
  }
  startFreshRating(mode, randomMode === 1 ? 1 : 0, scope);
}

function startPlaylistRating() {
  if (!state.currentPlaylist) return;
  const scope = makePlaylistRatingScope(state.currentPlaylist);
  const resumable = getResumableSession(state.currentPlaylist, scope);
  if (resumable) {
    resumePlaylistRating(resumable);
    return;
  }

  const hasSavedRatings = scope.trackIds.some((id) => Boolean(state.ratings[id]));
  if (hasSavedRatings) {
    showRatingModeChoice(scope);
    return;
  }
  beginPlaylistRating('normal', scope);
}

function startDateRating(group, groupIndex = 0) {
  if (!state.currentPlaylist || !group) return;
  const scope = makeDateRatingScope(state.currentPlaylist, group, groupIndex);
  if (!scope.trackIds.length) return;

  const resumable = getResumableSession(state.currentPlaylist, scope);
  if (resumable) {
    resumePlaylistRating(resumable);
    return;
  }

  const hasSavedRatings = scope.trackIds.some((id) => Boolean(state.ratings[id]));
  if (hasSavedRatings) {
    showRatingModeChoice(scope);
    return;
  }
  beginPlaylistRating('normal', scope);
}

function openQueuedTrack(draftOverride = null, draftScoreTouched = false) {
  const id = state.ratingQueue[state.ratingIndex];
  if (!id) return;
  openTrack(id, draftOverride, draftScoreTouched);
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
      updateTrackProgressIndicators(state.currentTrack);
      saveRatingSession();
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
    updateTrackProgressIndicators(state.currentTrack);
    saveRatingSession();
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
  updateTrackProgressIndicators(state.currentTrack);
  saveRatingSession();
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
  const audio = elements.audioPlayer;
  const isPlaying = Boolean(audio && !audio.paused && !audio.ended);

  // Use both the hidden attribute and inline display so the icon remains reliable
  // even when a browser or another stylesheet overrides the UA [hidden] rule.
  if (elements.playIcon) {
    elements.playIcon.hidden = isPlaying;
    elements.playIcon.style.display = isPlaying ? 'none' : 'block';
  }
  if (elements.pauseIcon) {
    elements.pauseIcon.hidden = !isPlaying;
    elements.pauseIcon.style.display = isPlaying ? 'block' : 'none';
  }
  if (elements.playPauseButton) {
    elements.playPauseButton.dataset.state = isPlaying ? 'playing' : 'paused';
    elements.playPauseButton.classList.toggle('is-playing', isPlaying);
    elements.playPauseButton.setAttribute('aria-label', isPlaying ? 'Пауза' : 'Воспроизвести');
    elements.playPauseButton.setAttribute('aria-pressed', String(isPlaying));
  }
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
  elements.seekRange.disabled = true;
  elements.seekRange.style.setProperty('--seek-fill', '0%');
  state.isSeeking = false;
  elements.playerCurrent.textContent = '0:00';
  elements.playerDuration.textContent = '0:00';
  // Reset both the hidden attributes and inline icon display left by the last track.
  updatePlayButton();
  elements.playPauseButton.disabled = false;
  setPlayerState('Готов к воспроизведению');
}

function openTrack(trackId, draftOverride = null, draftScoreTouched = false) {
  const track = getTrack(trackId);
  if (!track) return;
  state.currentTrack = track;
  state.playedThisListen = false;
  state.ratingDirty = false;
  state.ratingScoreTouched = false;
  resetPlayer();

  const parts = splitArtistTitle(track.title);
  elements.trackTitle.textContent = parts.title;
  elements.trackArtist.textContent = parts.artist;
  elements.trackPlays.textContent = `${formatCount(trackPlays(track))} прослушиваний`;
  setCover(elements.trackCover, track.pfp, 'detail-cover');
  updateTrackProgressIndicators(track);

  if (track.audio) {
    elements.audioPlayer.src = track.audio;
    elements.audioPlayer.hidden = false;
    elements.audioPlayer.volume = state.volume;
    elements.audioMissing.hidden = true;
    elements.playPauseButton.disabled = false;
    elements.seekRange.disabled = false;
    elements.audioPlayer.load();
    setPlayerState('Готов к воспроизведению');
  } else {
    elements.audioPlayer.hidden = true;
    elements.audioMissing.hidden = false;
    elements.playPauseButton.disabled = true;
    elements.seekRange.disabled = true;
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
  setRatingControls(draftOverride || existing || null);
  state.ratingDirty = Boolean(draftOverride);
  state.ratingScoreTouched = Boolean(draftScoreTouched);
  updateTrackProgressIndicators(track);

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
  if (state.ratingSession && state.ratingSession.playlistId === state.currentPlaylist?.id
      && state.ratingMode === 'full' && state.currentTrack) {
    const completed = new Set((state.ratingCompletedIds || []).map(String));
    completed.add(String(state.currentTrack.id));
    state.ratingCompletedIds = [...completed];
    // Update the live session immediately so progress UI sees the latest item
    // before saveRatingSession() rebuilds and persists the full session object.
    state.ratingSession.completedIds = [...state.ratingCompletedIds];
  }
  state.ratingDirty = false;
  state.ratingScoreTouched = false;
  renderPreviousRating(rating);
  if (!options.quiet) {
    elements.saveMessage.textContent = 'Оценка сохранена.';
    elements.saveMessage.className = 'save-message success';
  }
  updateRatingPreview();
  if (state.currentPlaylist) renderPlaylist();
  updateTrackProgressIndicators(state.currentTrack);
  saveRatingSession();
  return true;
}

function navigateQueue() {
  if (!state.ratingQueue.length) return;
  if (!saveCurrentRating({ quiet: true })) return;

  const nextIndex = state.ratingIndex + 1;
  if (nextIndex >= state.ratingQueue.length) {
    elements.audioPlayer.pause();
    updatePlayButton();
    setPlayerState('Оценивание завершено');
    clearRatingSession();
    renderResults();
    showView('results');
    return;
  }

  state.ratingIndex = nextIndex;
  saveRatingSession();
  openQueuedTrack();
}

function renderResults() {
  const playlist = state.currentPlaylist;
  if (!playlist) return;

  const resultScope = normalizeRatingScope(playlist, state.currentRatingScope);
  let resultIds = resultScope.type === 'date' ? resultScope.trackIds : playlist.tracks;
  // Recover the date's track IDs from the playlist definition if a stale session
  // snapshot contains an empty scopeTrackIds array.
  if (resultScope.type === 'date' && (!resultIds || resultIds.length === 0)) {
    const matchingGroup = (playlist.dates || []).find((group, index) => {
      const groupId = group.date || `undated_${index + 1}`;
      return String(groupId) === String(resultScope.id);
    });
    if (matchingGroup) resultIds = matchingGroup.tracks;
  }
  const tracks = [...new Set((resultIds || []).map(String))].map(getTrack).filter(Boolean);
  const ratedTracks = tracks
    .map((track) => ({ track, rating: state.ratings[track.id] || null }))
    .filter((entry) => entry.rating);
  const average = ratedTracks.length
    ? ratedTracks.reduce((sum, entry) => sum + getScore(entry.rating), 0) / ratedTracks.length
    : null;
  const pinkTracks = ratedTracks.filter((entry) => isPink(entry.rating));
  const best = ratedTracks.slice().sort((a, b) => getScore(b.rating) - getScore(a.rating))[0] || null;

  elements.resultsPlaylistName.textContent = resultScope.type === 'date'
    ? `${playlist.name} · ${resultScope.label}`
    : playlist.name;
  setCover(elements.resultsPlaylistCover, playlist.pfp, 'results-playlist-cover');
  elements.resultsDescription.textContent = resultScope.type === 'date'
    ? `${resultScope.label} · ${tracks.length} ${pluralize(tracks.length, 'трек', 'трека', 'треков')} · итоги оценки даты`
    : `${tracks.length} ${pluralize(tracks.length, 'трек', 'трека', 'треков')} · итоги текущего оценивания`;
  elements.resultsRetakeButton.textContent = resultScope.type === 'date' ? 'Переоценить эту дату' : 'Переоценить весь плейлист';
  elements.resultsAverage.textContent = average === null ? '—' : formatScore(average);
  elements.resultsRated.textContent = `${ratedTracks.length} / ${tracks.length}`;
  elements.resultsPink.textContent = String(pinkTracks.length);
  elements.resultsBest.textContent = best ? formatScore(getScore(best.rating)) : '—';
  elements.resultsBestName.textContent = best ? best.track.title : 'Пока нет оценок';
  elements.resultsTrackCount.textContent = `${ratedTracks.length} из ${tracks.length} оценено`;
  if (resultScope.type === 'date') {
    if (elements.resultsDiscsSection) elements.resultsDiscsSection.hidden = true;
    if (elements.resultsDiscsList) elements.resultsDiscsList.replaceChildren();
  } else {
    renderDiscScoreCards(elements.resultsDiscsSection, elements.resultsDiscsList, playlist, 'results');
  }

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
    cover.className = `result-track-cover cover ${track.pfp ? '' : 'placeholder-cover'}`.trim();
    if (track.pfp) {
      const image = document.createElement('img');
      image.src = track.pfp;
      image.alt = '';
      image.loading = 'eager';
      image.decoding = 'async';
      image.draggable = false;
      image.onerror = () => { image.remove(); cover.classList.add('placeholder-cover'); };
      cover.append(image);
    }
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

function normalizePlaylistDate(value, playlistName) {
  const raw = String(value || '').trim();
  const match = raw.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!match) {
    throw new Error(`В плейлисте «${playlistName}» дата «${raw || '(пусто)'}» должна быть в формате ДД.ММ.ГГГГ, например 04.12.2026.`);
  }
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const daysInMonth = month >= 1 && month <= 12 ? new Date(Date.UTC(year, month, 0)).getUTCDate() : 0;
  if (year < 1 || day < 1 || day > daysInMonth) {
    throw new Error(`В плейлисте «${playlistName}» указана несуществующая дата «${raw}».`);
  }
  return { value: `${match[1]}.${match[2]}.${match[3]}`, sortKey: year * 10000 + month * 100 + day };
}

function normalizePlaylistDates(rawDates, declaredTrackIds, playlistName) {
  if (!Array.isArray(rawDates) || rawDates.length === 0) {
    throw new Error(`У плейлиста «${playlistName}» указан type: "date", но нет массива dates. Добавь dates с датой и ID треков.`);
  }

  const byDate = new Map();
  const assignedTrackDates = new Map();
  rawDates.forEach((entry) => {
    const parsedDate = normalizePlaylistDate(entry?.date, playlistName);
    const ids = expandTrackIds(entry?.tracks);
    if (!ids.length) throw new Error(`В плейлисте «${playlistName}» для даты ${parsedDate.value} не указаны треки.`);
    let group = byDate.get(parsedDate.value);
    if (!group) {
      group = { date: parsedDate.value, sortKey: parsedDate.sortKey, tracks: [] };
      byDate.set(parsedDate.value, group);
    }
    ids.forEach((id) => {
      const previousDate = assignedTrackDates.get(id);
      if (previousDate && previousDate !== parsedDate.value) {
        throw new Error(`Трек ID ${id} в плейлисте «${playlistName}» указан сразу в двух датах: ${previousDate} и ${parsedDate.value}. Каждый трек должен относиться только к одной дате.`);
      }
      assignedTrackDates.set(id, parsedDate.value);
      if (!group.tracks.includes(id)) group.tracks.push(id);
    });
  });

  const groups = [...byDate.values()].sort((a, b) => a.sortKey - b.sortKey);
  const assigned = new Set(groups.flatMap((group) => group.tracks));
  const unassigned = (declaredTrackIds || []).filter((id) => !assigned.has(id));
  if (unassigned.length) groups.push({ date: '', sortKey: Number.MAX_SAFE_INTEGER, tracks: unassigned });
  return groups.map(({ date, tracks }) => ({ date, tracks }));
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
    const id = String(playlist.id || `playlist_${index + 1}`);
    const name = String(playlist.name || `Плейлист ${index + 1}`);
    const type = String(playlist.type || 'basic').trim().toLowerCase() === 'date' ? 'date' : 'basic';
    const discs = Array.isArray(playlist.discs) ? playlist.discs.map((disc, discIndex) => ({
      id: String(disc.id || `disc_${discIndex + 1}`),
      name: String(disc.name || `Диск ${discIndex + 1}`),
      tracks: expandTrackIds(disc.tracks)
    })) : [];
    const declaredTrackIds = expandTrackIds(playlist.tracks);
    let dates = [];
    let trackIds;
    if (type === 'date') {
      dates = normalizePlaylistDates(playlist.dates, declaredTrackIds, name);
      trackIds = dates.flatMap((group) => group.tracks);
    } else {
      const discTrackIds = discs.flatMap((disc) => disc.tracks);
      trackIds = declaredTrackIds.length ? declaredTrackIds : [...new Set(discTrackIds)];
    }
    return {
      id,
      name,
      type,
      pfp: resolveAssetUrl('playlists', playlist.pfp),
      tracks: [...new Set(trackIds)],
      discs,
      dates,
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

async function loadProjectFromSiblingFiles() {
  // The app can be hosted at a GitHub Pages subpath or served locally.
  // Accept both the current nested layout and the older root-level file layout.
  if (location.protocol === 'file:') {
    state.dataLoadMessage = 'Открой сайт через start_matildatracks.bat или VS Code Live Server, чтобы браузер мог читать файлы каталога.';
    if (elements.homeDataStatus) elements.homeDataStatus.textContent = state.dataLoadMessage;
    if (elements.dataStatus) elements.dataStatus.innerHTML = `<span class="status-dot"></span>${state.dataLoadMessage}`;
    return false;
  }

  async function fetchCandidates(paths, label) {
    const results = await Promise.all(paths.map(async (path, priority) => {
      try {
        const response = await fetch(path, { cache: 'no-store' });
        if (!response.ok) return { path, priority, error: `HTTP ${response.status}` };
        const text = await response.text();
        return { path, priority, text };
      } catch (error) {
        return { path, priority, error: error?.message || String(error) };
      }
    }));
    return results;
  }

  try {
    const [trackAttempts, playlistAttempts] = await Promise.all([
      fetchCandidates(['./data/tracks.txt', './tracks.txt'], 'tracks.txt'),
      fetchCandidates(['./playlists/playlists.json', './playlists.json'], 'playlists.json')
    ]);

    const trackCandidates = trackAttempts
      .filter((entry) => typeof entry.text === 'string')
      .map((entry) => ({ ...entry, tracks: parseTracksFile(entry.text, {}) }))
      .filter((entry) => entry.tracks.length > 0);
    const playlistCandidates = playlistAttempts
      .filter((entry) => typeof entry.text === 'string')
      .map((entry) => {
        try { return { ...entry, parsed: parsePlaylistsFile(entry.text) }; }
        catch (error) { return { ...entry, parseError: error?.message || String(error) }; }
      })
      .filter((entry) => entry.parsed);

    if (!trackCandidates.length) {
      const details = trackAttempts.map((entry) => `${entry.path}: ${entry.error || 'файл пустой или не содержит строк формата ID | Artist - Name | pfp | text | plays'}`).join('; ');
      throw new Error(`Не найден каталог треков. Проверены: ${details}`);
    }
    if (!playlistCandidates.length) {
      const details = playlistAttempts.map((entry) => `${entry.path}: ${entry.error || entry.parseError || 'не удалось разобрать JSON'}`).join('; ');
      throw new Error(`Не найден файл плейлистов. Проверены: ${details}`);
    }

    // Pick the pair with the fewest broken playlist references. If both layouts are valid,
    // prefer the nested data/ and playlists/ structure, but use root-level files as fallback.
    let selected = null;
    for (const trackCandidate of trackCandidates) {
      const ids = new Set(trackCandidate.tracks.map((track) => track.id));
      for (const playlistCandidate of playlistCandidates) {
        const referenced = playlistCandidate.parsed.playlists.flatMap((playlist) => playlist.tracks);
        const missing = [...new Set(referenced.filter((id) => !ids.has(id)))];
        const matched = referenced.length - missing.length;
        const score = matched * 100000 - missing.length * 1000000 + trackCandidate.tracks.length * 10
          - trackCandidate.priority - playlistCandidate.priority;
        if (!selected || score > selected.score) {
          selected = { trackCandidate, playlistCandidate, missing, score };
        }
      }
    }

    if (!selected) throw new Error('Не удалось выбрать совместимые файлы каталога.');
    if (selected.missing.length) {
      throw new Error(`В выбранном ${selected.trackCandidate.path} отсутствуют ID, указанные в ${selected.playlistCandidate.path}: ${selected.missing.join(', ')}. Проверь, что используешь соответствующие tracks.txt и playlists.json.`);
    }

    state.tracks = selected.trackCandidate.tracks;
    state.playlists = selected.playlistCandidate.parsed.playlists;
    state.categories = selected.playlistCandidate.parsed.categories;
    state.texts = {};
    state.dataLoaded = true;
    state.dataLoadMessage = `Загружено ${state.tracks.length} треков · ${state.playlists.length} плейлистов`; 
    renderHome();
    renderPlaylists();
    return true;
  } catch (error) {
    state.dataLoaded = false;
    state.dataLoadMessage = `Не удалось загрузить каталог: ${error.message}`;
    if (elements.homeDataStatus) elements.homeDataStatus.textContent = state.dataLoadMessage;
    if (elements.dataStatus) elements.dataStatus.replaceChildren(Object.assign(document.createElement('span'), { className: 'status-dot' }), document.createTextNode(state.dataLoadMessage));
    renderHome();
    renderPlaylists();
    showError(`${state.dataLoadMessage} Проверь расположение файлов и формат строк.`);
    console.error('[MatildaTracks] Ошибка загрузки каталога:', error);
    return false;
  }
}

async function loadTrackText(track) {
  const fileName = String(track?.text || '').trim();
  if (!fileName) return '';
  if (Object.prototype.hasOwnProperty.call(state.texts, fileName)) return state.texts[fileName];

  const cleanName = fileName.replace(/\\/g, '/').replace(/^\/?texts\//i, '').replace(/^\/+/, '');
  if (!cleanName || cleanName.split('/').includes('..')) return '';
  try {
    const response = await fetch(`./texts/${cleanName.split('/').map(encodeURIComponent).join('/')}`, { cache: 'no-store' });
    if (!response.ok) return '';
    const text = await response.text();
    state.texts[fileName] = text;
    return text;
  } catch {
    return '';
  }
}

function initPlayer() {
  const audio = elements.audioPlayer;
  let lastCommittedSeekPercent = null;
  audio.volume = state.volume;
  elements.volumeRange.value = String(state.volume);
  elements.seekRange.disabled = true;
  updatePlayButton();
  updateVolumeUI();

  elements.playPauseButton.addEventListener('click', async (event) => {
    event.preventDefault();
    event.stopPropagation();
    const source = audio.currentSrc || audio.getAttribute('src');
    if (!source || elements.playPauseButton.disabled) return;

    if (audio.paused || audio.ended) {
      if (audio.ended) {
        try { audio.currentTime = 0; } catch { /* metadata may not be ready */ }
      }
      try {
        await audio.play();
      } catch (error) {
        updatePlayButton();
        setPlayerState(error?.name === 'NotAllowedError' ? 'Нажми Play ещё раз для запуска' : 'Не удалось воспроизвести файл');
      }
    } else {
      audio.pause();
      updatePlayButton();
    }
  });

  audio.addEventListener('loadstart', () => {
    elements.seekRange.disabled = true;
    elements.seekRange.value = '0';
    elements.seekRange.style.setProperty('--seek-fill', '0%');
    elements.playerCurrent.textContent = '0:00';
    elements.playerDuration.textContent = '0:00';
    updatePlayButton();
    setPlayerState('Загрузка аудио…');
  });
  audio.addEventListener('loadedmetadata', () => {
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    elements.playerDuration.textContent = formatTime(duration);
    elements.seekRange.disabled = !(duration > 0);
    setPlayerState(duration > 0 ? 'Готов к воспроизведению' : 'Не удалось определить длительность');
  });
  audio.addEventListener('canplay', () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) elements.seekRange.disabled = false;
  });
  audio.addEventListener('play', () => {
    updatePlayButton();
    setPlayerState('Сейчас играет');
    countPlay();
  });
  audio.addEventListener('playing', updatePlayButton);
  audio.addEventListener('pause', () => {
    updatePlayButton();
    if (!audio.ended && audio.currentTime > 0) setPlayerState('На паузе');
  });
  audio.addEventListener('ended', () => {
    updatePlayButton();
    setPlayerState('Трек завершён');
    state.playedThisListen = false;
  });
  audio.addEventListener('timeupdate', () => {
    if (!state.isSeeking) {
      const percent = audio.duration > 0 ? (audio.currentTime / audio.duration) * 100 : 0;
      elements.seekRange.value = String(percent);
      elements.seekRange.style.setProperty('--seek-fill', `${percent}%`);
      elements.playerCurrent.textContent = formatTime(audio.currentTime);
    }
  });
  audio.addEventListener('seeking', () => setPlayerState('Перемотка…'));
  audio.addEventListener('seeked', () => {
    if (audio.paused) setPlayerState('На паузе');
  });
  audio.addEventListener('durationchange', () => {
    elements.playerDuration.textContent = formatTime(audio.duration);
    elements.seekRange.disabled = !(Number.isFinite(audio.duration) && audio.duration > 0);
  });
  audio.addEventListener('volumechange', updateVolumeUI);
  audio.addEventListener('emptied', updatePlayButton);
  audio.addEventListener('waiting', updatePlayButton);
  audio.addEventListener('stalled', updatePlayButton);
  audio.addEventListener('error', () => {
    updatePlayButton();
    elements.seekRange.disabled = true;
    if (state.currentTrack && (audio.currentSrc || audio.src)) setPlayerState('Не удалось загрузить аудиофайл');
  });

  // While the user drags the seek bar, update only the visual preview.
  // Assigning audio.currentTime on every input event causes repeated seeks and audible stutter.
  const previewSeekPosition = () => {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const percent = Math.max(0, Math.min(100, Number(elements.seekRange.value) || 0));
    const previewTime = (percent / 100) * audio.duration;
    elements.seekRange.style.setProperty('--seek-fill', `${percent}%`);
    elements.playerCurrent.textContent = formatTime(previewTime);
  };

  const commitSeekPosition = () => {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
      state.isSeeking = false;
      return;
    }

    const percent = Math.max(0, Math.min(100, Number(elements.seekRange.value) || 0));
    const targetTime = (percent / 100) * audio.duration;
    const currentTime = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;

    try {
      // Browsers may fire both pointerup and change for one drag. Do not seek twice.
      const normalizedPercent = Math.round(percent * 10) / 10;
      if (lastCommittedSeekPercent !== normalizedPercent && Math.abs(currentTime - targetTime) > 0.18) {
        audio.currentTime = targetTime;
      }
      lastCommittedSeekPercent = normalizedPercent;
      elements.seekRange.style.setProperty('--seek-fill', `${percent}%`);
      elements.playerCurrent.textContent = formatTime(targetTime);
      state.isSeeking = false;
      if (audio.paused && !audio.ended) setPlayerState('На паузе');
      else if (!audio.paused) setPlayerState('Сейчас играет');
    } catch (error) {
      state.isSeeking = false;
      setPlayerState('Не удалось перемотать аудио');
    }
  };

  const restoreSeekPosition = () => {
    state.isSeeking = false;
    const percent = Number.isFinite(audio.duration) && audio.duration > 0
      ? (audio.currentTime / audio.duration) * 100
      : 0;
    elements.seekRange.value = String(percent);
    elements.seekRange.style.setProperty('--seek-fill', `${percent}%`);
    elements.playerCurrent.textContent = formatTime(audio.currentTime || 0);
  };

  elements.seekRange.addEventListener('pointerdown', () => {
    state.isSeeking = true;
    lastCommittedSeekPercent = null;
  });
  elements.seekRange.addEventListener('input', () => {
    state.isSeeking = true;
    lastCommittedSeekPercent = null;
    previewSeekPosition();
  });
  elements.seekRange.addEventListener('pointerup', commitSeekPosition);
  elements.seekRange.addEventListener('pointercancel', () => {
    lastCommittedSeekPercent = null;
    restoreSeekPosition();
  });
  elements.seekRange.addEventListener('change', commitSeekPosition);
  elements.seekRange.addEventListener('blur', () => {
    if (state.isSeeking) commitSeekPosition();
  });

  elements.volumeRange.addEventListener('input', () => {
    const volume = Number(elements.volumeRange.value);
    audio.volume = volume;
    audio.muted = volume === 0;
    state.volume = volume;
    safeWrite(STORAGE.volume, volume);
    updateVolumeUI();
  });

  elements.volumeButton.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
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
    if (state.currentPlaylist && state.ratingQueue.length) saveRatingSession();
    if (elements.audioPlayer && !elements.audioPlayer.paused) {
      elements.audioPlayer.pause();
      updatePlayButton();
    }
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
  $('homeEvaluateButton').addEventListener('click', goEvaluate);
  $('homePinkButton').addEventListener('click', goPink);
  $('homeStatsButton').addEventListener('click', goStats);
  $('homeRulesButton').addEventListener('click', goRules);

  elements.startPlaylistRating.addEventListener('click', () => startPlaylistRating());
  elements.nextTrackButton.addEventListener('click', navigateQueue);
  if (elements.ratingModeAllButton) {
    elements.ratingModeAllButton.addEventListener('click', () => beginPlaylistRating('full', state.pendingRatingScope));
  }
  if (elements.ratingModeNewButton) {
    elements.ratingModeNewButton.addEventListener('click', () => beginPlaylistRating('new', state.pendingRatingScope));
  }
  if (elements.ratingModeCancelButton) {
    elements.ratingModeCancelButton.addEventListener('click', () => { elements.ratingModeModal.hidden = true; state.pendingRatingScope = null; });
  }
  if (elements.ratingModeModal) {
    elements.ratingModeModal.addEventListener('click', (event) => {
      if (event.target === elements.ratingModeModal) { elements.ratingModeModal.hidden = true; state.pendingRatingScope = null; }
    });
  }
  elements.exitRatingButton.addEventListener('click', () => {
    if (state.ratingDirty) saveCurrentRating({ quiet: true });
    saveRatingSession();
    elements.audioPlayer.pause();
    updatePlayButton();
    setPlayerState('Оценивание приостановлено');
    if (state.currentPlaylist) {
      renderPlaylist();
      showView('playlist');
    } else {
      renderPlaylists();
      showView('playlists');
    }
  });
  elements.resultsRetakeButton.addEventListener('click', () => showRatingModeChoice(state.currentRatingScope || (state.currentPlaylist ? makePlaylistRatingScope(state.currentPlaylist) : null)));
  // Current order modal uses one Start button and a checkbox. Older builds
  // had two separate buttons; binding those removed IDs stopped init() before
  // project data could load. Keep the optional lookup guarded for compatibility.
  const orderStartButton = $('orderStartButton');
  const orderRandomCheckbox = $('orderRandomCheckbox');
  if (orderStartButton) {
    orderStartButton.addEventListener('click', () => {
      const useRandomOrder = Boolean(orderRandomCheckbox && orderRandomCheckbox.checked);
      const mode = state.pendingRatingMode || 'normal';
      startFreshRating(mode, useRandomOrder ? 1 : 0, state.pendingRatingScope);
    });
  }
  $('orderCancelButton').addEventListener('click', () => {
    elements.orderChoiceModal.hidden = true;
    state.pendingRatingMode = null;
    state.pendingRatingScope = null;
  });
  $('pinkIntroContinue').addEventListener('click', () => closePinkIntro(true));
  $('pinkIntroModal').addEventListener('click', (event) => { if (event.target === elements.pinkIntroModal) closePinkIntro(false); });
  $('orderChoiceModal').addEventListener('click', (event) => { if (event.target === elements.orderChoiceModal) { elements.orderChoiceModal.hidden = true; state.pendingRatingMode = null; state.pendingRatingScope = null; } });
  elements.resultsBackButton.addEventListener('click', () => { if (!state.currentPlaylist) return goEvaluate(); renderPlaylist(); showView('playlist'); });
  criteria.forEach((item) => {
    item.range.addEventListener('input', () => {
      state.ratingDirty = true;
      state.ratingScoreTouched = true;
      updateRatingPreview();
      updateTrackProgressIndicators(state.currentTrack);
      saveRatingSession();
      elements.saveMessage.textContent = 'Черновик сохранён. Итоговая оценка зафиксируется при переходе дальше.';
      elements.saveMessage.className = 'save-message';
    });
    item.toggle?.addEventListener('click', () => requestPinkRange(item));
  });


  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!elements.pinkIntroModal.hidden) closePinkIntro(false);
      if (!elements.orderChoiceModal.hidden) { elements.orderChoiceModal.hidden = true; state.pendingRatingMode = null; }
      if (elements.ratingModeModal && !elements.ratingModeModal.hidden) elements.ratingModeModal.hidden = true;
    }
  });

  window.addEventListener('beforeunload', () => {
    if (state.ratingDirty) saveRatingSession();
    if (state.currentPlaylist && state.ratingQueue.length) saveRatingSession();
    elements.audioPlayer.pause();
  });

  initPlayer();
  renderHome();
  showView('home');
  loadProjectFromSiblingFiles();
}

init();

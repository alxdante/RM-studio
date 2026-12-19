const SERVICE_UUID = '9ecadc24-0ee5-a9e0-93f3-a3b50100406e';
const RX_UUID = '9ecadc24-0ee5-a9e0-93f3-a3b50200406e';
const TX_UUID = '9ecadc24-0ee5-a9e0-93f3-a3b50300406e';
const OTA_CONTROL_UUID = '9ecadc24-0ee5-a9e0-93f3-a3b50400406e';
const OTA_DATA_UUID = '9ecadc24-0ee5-a9e0-93f3-a3b50500406e';
const OTA_CHUNK_SIZE = 180;
const BLE_PROFILES = [{ service: SERVICE_UUID, rx: RX_UUID, tx: TX_UUID }, { service: '6e400001-b5a3-f393-e0a9-e50e24dcca9e', rx: '6e400002-b5a3-f393-e0a9-e50e24dcca9e', tx: '6e400003-b5a3-f393-e0a9-e50e24dcca9e' }];
const BLE_AUTH_PUBLIC_KEY_SPKI = 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEel/B6fB2e2RcxI63rNqiBxsuEgkRpYT+QxV6AeJFp/a+kw415Szg4DR3kr20u6l9qgedRK0J1YcDsZBA8IHALA==';
const STORAGE_KEY = 'slalom-timing-control-v4';
const THEME_KEY = 'slalom-timing-theme';
const isDisplayMode = typeof location !== 'undefined' && new URLSearchParams(location.search).has('display');
const TIMER_LIMIT_SECONDS = 9 * 60 + 59.99;

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
}

function applyTheme(theme) {
  const dark = theme === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const button = $('#themeToggle');
  if (button) { button.textContent = dark ? 'Светлая тема' : 'Тёмная тема'; button.setAttribute('aria-label', dark ? 'Переключить на светлую тему' : 'Переключить на тёмную тему'); }
}
function closeSettingsMenu() { const menu = $('#settingsMenu'); if (!menu) return; menu.dataset.open = 'false'; menu.classList.add('hidden'); $('#settingsToggle')?.setAttribute('aria-expanded', 'false'); }
function toggleTheme() { const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem(THEME_KEY, next); applyTheme(next); closeSettingsMenu(); }
function toggleSettingsMenu() { const menu = $('#settingsMenu'); const button = $('#settingsToggle'); if (!menu) return; const open = menu.dataset.open === 'true'; if (open) closeSettingsMenu(); else { menu.dataset.open = 'true'; menu.classList.remove('hidden'); button?.setAttribute('aria-expanded', 'true'); } }
function isFullscreenActive() { return Boolean(document.fullscreenElement || document.webkitFullscreenElement); }
function updateFullscreenControl() { const button = $('#fullscreenToggle'); if (!button) return; const active = isFullscreenActive(); button.textContent = active ? 'Выйти из полного экрана' : 'Полный экран'; button.setAttribute('aria-pressed', String(active)); }
async function toggleFullscreen() { closeSettingsMenu(); try { if (document.fullscreenElement) await document.exitFullscreen(); else if (document.webkitFullscreenElement && document.webkitExitFullscreen) document.webkitExitFullscreen(); else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen(); else if (document.documentElement.webkitRequestFullscreen) document.documentElement.webkitRequestFullscreen(); else throw new Error('Fullscreen API unavailable'); } catch (_) { showToast('Полноэкранный режим недоступен в этом браузере'); } updateFullscreenControl(); }
function handleFullscreenChange() { updateFullscreenControl(); updateViewportHeight(); requestAnimationFrame(updateViewportHeight); }
let fullscreenPullStartY = null;
let touchScrollActive = false;
let viewportHeightUpdatePending = false;
function handleFullscreenTouchStart(event) { touchScrollActive = true; if (!isFullscreenActive() || event.target.closest('.lane-waiting, .bracket-board')) return; fullscreenPullStartY = event.touches?.[0]?.clientY ?? null; }
function handleFullscreenTouchMove(event) { if (!isFullscreenActive() || fullscreenPullStartY == null || event.target.closest('.lane-waiting, .bracket-board')) return; const currentY = event.touches?.[0]?.clientY; const scrollTop = document.scrollingElement?.scrollTop || window.scrollY || 0; if (Number.isFinite(currentY) && currentY > fullscreenPullStartY && scrollTop <= 0) event.preventDefault(); }
function clearFullscreenTouchStart() { fullscreenPullStartY = null; touchScrollActive = false; viewportHeightUpdatePending = false; updateViewportHeight(); }

const STANDARD_AGE_GROUPS = [
  { id: 'g8', label: '8–9 лет', short: '8—9', min: 8, max: 9, standard: true },
  { id: 'g10', label: '10–14 лет', short: '10—14', min: 10, max: 14, standard: true },
  { id: 'g15', label: '15–18 лет', short: '15—18', min: 15, max: 18, standard: true },
  { id: 'g19', label: '19+ лет', short: '19+', min: 19, max: 150, standard: true }
];
function storedAgeGroups() { if (typeof localStorage === 'undefined' || (typeof location !== 'undefined' && location.search.includes('factory-reset='))) return [...STANDARD_AGE_GROUPS]; try { const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); if (Array.isArray(saved?.ageGroups)) return saved.ageGroups; return [...STANDARD_AGE_GROUPS, ...(Array.isArray(saved?.customAgeGroups) ? saved.customAgeGroups : [])]; } catch (_) { return [...STANDARD_AGE_GROUPS]; } }
const AGE_GROUPS = storedAgeGroups();
const FINAL_SIZES = [4, 8, 16, 32, 64];
const DEMO_ROSTER = [
  ['Алиса Морозова', 8, 'девочки', 'Москва', 'Roller Lab', 842], ['Тимур Алиев', 9, 'мальчики', 'Казань', 'Vortex', 776],
  ['Ева Ким', 9, 'девочки', 'Москва', 'Flow Kids', 918], ['Марк Волков', 8, 'мальчики', 'Сочи', 'South Wheels', 704],
  ['София Лебедева', 12, 'девушки', 'Санкт-Петербург', 'North Line', 956], ['Илья Миронов', 14, 'юноши', 'Казань', 'Vortex', 812],
  ['Полина Барышева', 13, 'девушки', 'Москва', 'Roller Lab', 889], ['Арсений Соколов', 11, 'юноши', 'Тула', 'Spin City', 745],
  ['Дарья Орлова', 16, 'девушки', 'Москва', 'Flow Team', 978], ['Никита Власов', 18, 'юноши', 'Санкт-Петербург', 'North Line', 901],
  ['Ксения Фёдорова', 17, 'девушки', 'Сочи', 'South Wheels', 838], ['Лев Андреев', 21, 'мужчины', 'Москва', 'Roller Lab', 965],
  ['Анна Крылова', 25, 'женщины', 'Казань', 'Vortex', 884], ['Роман Зайцев', 32, 'мужчины', 'Санкт-Петербург', 'North Line', 821]
].map(([name, age, gender, city, club, rating], index) => ({ id: `demo-${index + 1}`, name, age, gender: normalizeGenderKey(gender, age), city, club, rating, source: 'demo' }));

const EXTRA_DEMO_NAMES = ['Артём Козлов','Михаил Егоров','Вера Панина','Иван Беляев','Лиза Романова','Данил Фомин','Нина Тихонова','Степан Комаров','Майя Громова','Пётр Нестеров','Лада Сафонова','Глеб Макаров','Мила Жукова','Олег Воронцов','Элина Котова','Ярослав Брагин','Злата Уварова','Матвей Лосев','Ирина Власова','Семён Дорофеев','Таисия Боброва','Родион Мельников','Агата Лукина','Филипп Гусев'];
const EXTRA_DEMO_AGES = [8,9,8,10,11,12,13,14,15,16,17,18,19,21,24,27,31,34,8,10,12,15,17,22];
DEMO_ROSTER.push(...EXTRA_DEMO_NAMES.map((name, index) => { const age = EXTRA_DEMO_AGES[index]; const female = index % 3 === 0; const gender = normalizeGenderKey(female ? 'девочки' : 'мальчики', age); return { id: `demo-extra-${index + 1}`, name, age, gender, city: 'Демо', club: index % 2 ? 'Flow Team' : 'Roller Lab', rating: 620 + index * 13, birthDate: `01.0${(index % 9) + 1}.${new Date().getFullYear() - age}`, source: 'demo' }; }));
DEMO_ROSTER.forEach((athlete, index) => { athlete.birthDate = athlete.birthDate || `01.${String((index % 9) + 1).padStart(2, '0')}.${new Date().getFullYear() - athlete.age}`; });

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function updateViewportHeight() {
  if (touchScrollActive) { viewportHeightUpdatePending = true; return; }
  const height = Number(window.visualViewport?.height) || Number(window.innerHeight);
  if (!Number.isFinite(height) || height <= 0) return;
  const topbarHeight = document.querySelector('.topbar')?.getBoundingClientRect().height;
  const laneCardHeight = document.querySelector('.lane-grid:not(.finals-mode) .lane-card')?.getBoundingClientRect().height;
  document.documentElement.style.setProperty('--app-vh', `${Math.round(height)}px`);
  document.documentElement.style.setProperty('--topbar-height', `${Math.round(topbarHeight || 76)}px`);
  document.documentElement.style.setProperty('--lane-card-height', `${Math.round(laneCardHeight || 312)}px`);
}
updateViewportHeight();
window.addEventListener('resize', updateViewportHeight, { passive: true });
window.visualViewport?.addEventListener('resize', updateViewportHeight, { passive: true });

function matchingAgeGroupForAge(age) { return sortedAgeGroups().sort((a, b) => Number(b.min) - Number(a.min)).find((group) => Number(age) >= group.min && Number(age) <= group.max) || null; }
function ageGroupForAge(age) { return matchingAgeGroupForAge(age) || sortedAgeGroups()[sortedAgeGroups().length - 1]; }
function normalizeGenderKey(value, age) {
  const text = String(value ?? '').trim().toLowerCase().replace(/ё/g, 'е');
  const female = /жен|дев|girl|female|woman|women|(^|[\s./_-])[ждf](?=$|[\s./_-])/i.test(text);
  const male = /муж|маль|юнош|boy|male|man|men|(^|[\s./_-])[мm](?=$|[\s./_-])/i.test(text);
  if (female) return Number(age) >= 19 ? 'women' : 'girls';
  if (male) return Number(age) >= 19 ? 'men' : 'boys';
  return Number(age) >= 19 ? 'men' : 'boys';
}
function ageGroupGenderProfile(age) { const upper = Number(age.max); if (upper <= 7) return { maleKey: 'boys', femaleKey: 'girls', maleLabel: 'мальчики', femaleLabel: 'девочки', maleShort: 'мальч.', femaleShort: 'дев.' }; if (upper <= 14) return { maleKey: 'boys', femaleKey: 'girls', maleLabel: 'юноши', femaleLabel: 'девушки', maleShort: 'юнош.', femaleShort: 'дев.' }; if (upper <= 18) return { maleKey: 'boys', femaleKey: 'girls', maleLabel: 'юниоры', femaleLabel: 'юниорки', maleShort: 'юниор.', femaleShort: 'юниор.' }; return { maleKey: 'men', femaleKey: 'women', maleLabel: 'мужчины', femaleLabel: 'женщины', maleShort: 'муж.', femaleShort: 'жен.' }; }
function categoryDefinitionsForAge(age) { const profile = ageGroupGenderProfile(age); const definitions = [{ id: `${age.id}-${profile.maleKey}`, ageId: age.id, gender: profile.maleKey, label: `${age.label} · ${profile.maleLabel}`, short: `${age.short} · ${profile.maleShort}` }, { id: `${age.id}-${profile.femaleKey}`, ageId: age.id, gender: profile.femaleKey, label: `${age.label} · ${profile.femaleLabel}`, short: `${age.short} · ${profile.femaleShort}` }]; if (age.genderMode === 'male') return definitions.slice(0, 1); if (age.genderMode === 'female') return definitions.slice(1); return definitions; }
function categoryDefinitions() { return AGE_GROUPS.flatMap(categoryDefinitionsForAge); }
function sortedAgeGroups() { return [...AGE_GROUPS].sort((a, b) => Number(a.min) - Number(b.min) || Number(a.max) - Number(b.max) || a.label.localeCompare(b.label, 'ru')); }
const CATEGORIES = categoryDefinitions();
let activeMergedGroups = [];
let disabledCategoryIds = [];
function categoryById(id) { return CATEGORIES.find((category) => category.id === id) || CATEGORIES[0]; }
function baseCategoryForAthlete(athlete) { const age = ageGroupForAge(athlete.age); const profile = ageGroupGenderProfile(age); const gender = normalizeGenderKey(athlete.gender, athlete.age); const female = gender === 'girls' || gender === 'women'; const id = `${age.id}-${female ? profile.femaleKey : profile.maleKey}`; return categoryDefinitions().find((category) => category.id === id) || { id, ageId: age.id, gender: female ? profile.femaleKey : profile.maleKey, label: `${age.label} · ${female ? profile.femaleLabel : profile.maleLabel}`, short: `${age.short} · ${female ? profile.femaleShort : profile.maleShort}` }; }
function categoryForAthlete(athlete) { const base = baseCategoryForAthlete(athlete); const merged = activeMergedGroups.find((group) => group.sourceCategoryIds?.includes(base.id)); return merged ? categoryById(merged.id) : base; }
function categoryLabelForAthlete(athlete) { return categoryForAthlete(athlete).label; }
function activeCategoryIds() { const enabled = Array.isArray(state.enabledCategories) ? state.enabledCategories : CATEGORIES.filter((category) => state.enabledAgeGroups?.includes(category.ageId)).map((category) => category.id); return CATEGORIES.filter((category) => !disabledCategoryIds.includes(category.id) && (athletesForCategory(category.id).length > 0 || enabled.includes(category.id))).map((category) => category.id); }

function mergedCategoryDefinition(group) { return { id: group.id, ageId: group.ageId, ageIds: group.ageIds, gender: 'merged', genderLabels: group.genderLabels, sourceCategoryIds: [...group.sourceCategoryIds], min: group.min, max: group.max, label: group.label, short: group.short }; }
function rebuildCategoryDefinitions() {
  const base = categoryDefinitions();
  const mergedSourceIds = new Set(activeMergedGroups.flatMap((group) => group.sourceCategoryIds || []));
  CATEGORIES.splice(0, CATEGORIES.length, ...base.filter((category) => !mergedSourceIds.has(category.id)), ...activeMergedGroups.map(mergedCategoryDefinition));
}

function emptyCategoryState() { return { attempt: 1, attempts: { 1: {}, 2: {} }, rawAttempts: { 1: {}, 2: {} }, penalties: { 1: {}, 2: {} }, dq: { 1: {}, 2: {} }, falseStarts: { 1: {}, 2: {} }, finalSize: 4, bracket: null, selectedMatchId: null, selectedRaceIndex: 0, standings: [] }; }
function emptyFrsState() { return { serverUrl: '', eventId: null, writeToken: '', viewToken: '', revision: 0, pendingChanges: [], online: false }; }
function createCategoryStates() { return Object.fromEntries(CATEGORIES.map((category) => [category.id, emptyCategoryState()])); }
function createLane(categoryId = null) { return { categoryId, athleteId: null, time: null, penalties: 0, dq: false, falseStarts: 0, running: false, startedAt: null, error: null, queueHistory: [], queueFalseStarts: {}, pendingResult: null, reviewOnly: false, reviewDqOnly: false, finalStageLastRunEditable: false, historyDqTime: null, historyResult: null, historyPenalties: 0, historyDq: false, dqResultTime: null }; }
function firstActiveCategory(exclude = [], roster = DEMO_ROSTER) { const ids = CATEGORIES.filter((category) => roster.some((athlete) => categoryForAthlete(athlete).id === category.id)).map((category) => category.id); return ids.find((id) => !exclude.includes(id)) || ids[0] || CATEGORIES[0].id; }
function lanesForRoster(roster = DEMO_ROSTER) { const first = firstActiveCategory([], roster); const second = firstActiveCategory([first], roster); return [createLane(first), createLane(second === first ? CATEGORIES[1]?.id || CATEGORIES[0].id : second)]; }

function createInitialState() {
  const roster = [];
  const state = { eventName: 'Urban Flow Open', eventDate: new Date().toISOString().slice(0, 10), roster, enabledAgeGroups: AGE_GROUPS.map((group) => group.id), enabledCategories: CATEGORIES.map((category) => category.id), disabledCategories: [], mergedGroups: [], ageGroups: [...AGE_GROUPS], customAgeGroups: AGE_GROUPS.filter((group) => !group.standard), categories: createCategoryStates(), lanes: lanesForRoster(roster), selectedFinalCategory: CATEGORIES[0].id, activity: [], raceLog: [], timerMode: { mode: null, qualificationDisable: false, raceDisable: false, voiceMode: false }, frs: emptyFrsState() };
  state.lanes.forEach((lane) => { lane.athleteId = state.roster.filter((athlete) => categoryForAthlete(athlete).id === lane.categoryId).sort((a, b) => Number(a.rating) - Number(b.rating))[0]?.id || null; });
  return state;
}

function normalizeRating(value) { const raw = String(value ?? '').trim().replace(/\s+/g, ''); if (!raw) return 0; const parsed = Number(raw.replace(',', '.')); return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0; }
function normalizeAge(value) { const raw = String(value ?? '').trim().replace(',', '.'); if (!raw) return NaN; const numeric = Number(raw); if (Number.isFinite(numeric)) return Math.floor(numeric); const match = raw.match(/\d{1,3}/); const parsed = match ? Number(match[0]) : NaN; return Number.isFinite(parsed) ? parsed : NaN; }
function normalizeRoster(roster) { return roster.map((athlete, index) => ({ ...athlete, id: athlete.id || `athlete-${Date.now()}-${index}`, age: Number(athlete.age), rating: normalizeRating(athlete.rating), gender: normalizeGenderKey(athlete.gender, athlete.age), birthDate: athlete.birthDate || `01.01.${new Date().getFullYear() - Number(athlete.age)}` })); }
function migrateState(saved) {
  disabledCategoryIds = Array.isArray(saved?.disabledCategories) ? saved.disabledCategories : [];
  if (Array.isArray(saved?.ageGroups)) { saved.ageGroups.forEach((savedAge) => { const age = AGE_GROUPS.find((item) => item.id === savedAge.id); if (age && ['male', 'female', 'both'].includes(savedAge.genderMode)) age.genderMode = savedAge.genderMode; }); }
  activeMergedGroups = Array.isArray(saved?.mergedGroups) ? saved.mergedGroups.filter((group) => group?.id && Array.isArray(group.sourceCategoryIds) && group.sourceCategoryIds.length >= 2) : [];
  rebuildCategoryDefinitions();
  const base = createInitialState();
  const roster = normalizeRoster(saved.roster || DEMO_ROSTER);
  const categories = createCategoryStates();
  if (saved.categories) {
    CATEGORIES.forEach((category) => { const old = saved.categories[category.id] || {}; categories[category.id] = { ...categories[category.id], ...old, attempts: { 1: {}, 2: {}, ...(old.attempts || {}) }, rawAttempts: { 1: {}, 2: {}, ...(old.rawAttempts || {}) }, penalties: { 1: {}, 2: {}, ...(old.penalties || {}) }, dq: { 1: {}, 2: {}, ...(old.dq || {}) }, falseStarts: { 1: {}, 2: {}, ...(old.falseStarts || {}) }, finalSize: FINAL_SIZES.includes(Number(old.finalSize)) ? Number(old.finalSize) : 4 }; });
  } else if (saved.groups) {
    AGE_GROUPS.forEach((age) => { const old = saved.groups[age.id]; if (!old) return; const target = categories[`${age.id}-boys`]; target.attempts = { 1: { ...(old.attempts?.[1] || {}) }, 2: { ...(old.attempts?.[2] || {}) } }; });
  }
  Object.values(categories).forEach((category) => { category.dq ||= { 1: {}, 2: {} }; [1, 2].forEach((attempt) => { category.dq[attempt] ||= {}; Object.entries(category.penalties[attempt] || {}).forEach(([athleteId, value]) => { if (Number(value) >= 5) category.dq[attempt][athleteId] = true; }); }); });
  const savedLanes = Array.isArray(saved.lanes) && saved.lanes.length ? saved.lanes : base.lanes;
  const enabledAgeGroups = AGE_GROUPS.map((group) => group.id);
  const enabledCategories = CATEGORIES.map((category) => category.id);
  const lanes = savedLanes.slice(0, 2).map((lane, index) => ({ ...createLane(lane.categoryId || base.lanes[index]?.categoryId || CATEGORIES[index].id), ...lane, running: false, startedAt: null }));
  while (lanes.length < 2) lanes.push(createLane(CATEGORIES[lanes.length].id));
  const savedPhase = saved.phase === 'finals' ? 'finals' : 'qualification';
  const phaseLanes = saved.phaseLanes || { qualification: savedPhase === 'qualification' ? lanes : lanesForRoster(roster), finals: savedPhase === 'finals' ? lanes : [createLane(), createLane()] };
  const next = { ...base, ...saved, roster, enabledAgeGroups, enabledCategories: CATEGORIES.map((category) => category.id).filter((id) => !disabledCategoryIds.includes(id)), disabledCategories: disabledCategoryIds, mergedGroups: activeMergedGroups, ageGroups: [...AGE_GROUPS], customAgeGroups: AGE_GROUPS.filter((group) => !group.standard), categories, selectedFinalCategory: saved.selectedFinalCategory || firstActiveCategory([], roster), lanes, phaseLanes, raceLog: Array.isArray(saved.raceLog) ? saved.raceLog : [], frs: { ...emptyFrsState(), ...(saved.frs || {}), pendingChanges: Array.isArray(saved.frs?.pendingChanges) ? saved.frs.pendingChanges : [] } };
  return next;
}
const isFactoryReset = typeof location !== 'undefined' && location.search.includes('factory-reset=');
let state;
try { state = isFactoryReset ? createInitialState() : migrateState(JSON.parse(localStorage.getItem(STORAGE_KEY))); } catch (error) { state = createInitialState(); }
if (isFactoryReset && typeof history !== 'undefined') history.replaceState(null, '', `${location.pathname}${location.hash}`);
function ensurePhaseLanes() { state.phaseLanes ||= { qualification: state.lanes || lanesForRoster(state.roster), finals: [createLane(), createLane()] }; state.phaseLanes.qualification ||= lanesForRoster(state.roster); state.phaseLanes.finals ||= [createLane(), createLane()]; state.lanes = state.phaseLanes[state.phase] || state.phaseLanes.qualification; }
ensurePhaseLanes();
let ble = { device: null, server: null, rx: null, tx: null, otaControl: null, otaData: null, connected: false, authorized: false, buffer: '', authChallenge: null, preAuthTelemetry: [], reconnectTimer: null, reconnectAttempt: 0, manualDisconnect: false, otaWaiters: new Map(), otaBusy: false };
let pendingModeChange = null;
let bleState = {
  mode: null,
  raceDisable: false,
  qualificationDisable: false,
  voiceMode: false,
  errors: { 1: null, 2: null },
  rssi: null,
  signalAt: 0
};
let timerHandle = null;
let voiceStartPending = false;
let resetPointerHandledAt = 0;
let falseStartPointerHandledAt = 0;
let toastHandle = null;
let pendingImport = null;
let pendingFinalBracketCategoryId = null;
let xlsxLoader = null;

function ensureXlsx() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (xlsxLoader) return xlsxLoader;
  xlsxLoader = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'xlsx.full.min.js';
    script.async = true;
    script.onload = () => window.XLSX ? resolve(window.XLSX) : reject(new Error('XLSX library is unavailable'));
    script.onerror = () => reject(new Error('XLSX library failed to load'));
    document.head.append(script);
  });
  return xlsxLoader;
}

function persist(message = 'Сохранено только что') { ensurePhaseLanes(); state.lanes.forEach((lane, index) => { lane.displayNextAthleteId = state.phase === 'qualification' ? (nextAthleteForLane(index)?.id || null) : null; }); state.phaseLanes[state.phase] = state.lanes; state.eventName = $('#eventName')?.value || state.eventName; state.eventDate = $('#eventDate')?.value || state.eventDate; localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); updateDocumentTitle(); if ($('#saveStatus')) $('#saveStatus').textContent = message; }
let frsSyncTimer = null; let frsFullSyncTimer = null;
function setFrsStatus(online, message = online ? 'online' : 'offline') { state.frs ||= emptyFrsState(); state.frs.online = online; const indicator = $('#frsOnlineStatus'); if (indicator) { indicator.textContent = message; indicator.classList.toggle('online', online); } }
function frsApiUrl(pathname) { return `${String(state.frs?.serverUrl || '').replace(/\/$/, '')}${pathname}`; }
function queueFrsChange(record) { if (!state.frs?.eventId || !state.frs.serverUrl || !record?.id) return; state.frs.pendingChanges ||= []; const index = state.frs.pendingChanges.findIndex((item) => item.id === record.id); if (index >= 0) state.frs.pendingChanges[index] = record; else state.frs.pendingChanges.push(record); scheduleFrsSync(); }
function scheduleFrsSync() { clearTimeout(frsSyncTimer); frsSyncTimer = setTimeout(() => syncFrsJournal().catch(() => setFrsStatus(false)), 350); }
async function syncFrsJournal({ full = false } = {}) { if (!state.frs?.eventId || !state.frs.serverUrl || !state.frs.writeToken || (!full && !state.frs.pendingChanges?.length)) return; const body = { eventName: state.eventName, raceLog: full ? state.raceLog : [], changes: full ? [] : state.frs.pendingChanges }; const response = await fetch(frsApiUrl(`/api/events/${encodeURIComponent(state.frs.eventId)}/sync`), { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.frs.writeToken}` }, body: JSON.stringify(body) }); if (!response.ok) throw new Error(`FRS sync failed: ${response.status}`); const result = await response.json(); state.frs.revision = result.revision || state.frs.revision; state.frs.pendingChanges = []; setFrsStatus(true); persist('Синхронизировано с ФРС'); return result; }
async function connectFrsServer() { const serverUrl = String($('#frsServerUrl')?.value || '').trim().replace(/\/$/, ''); const writeToken = String($('#frsWriteToken')?.value || '').trim(); if (!serverUrl) return showToast('Укажите адрес сервера ФРС'); state.frs = { ...emptyFrsState(), ...state.frs, serverUrl, writeToken, online: false }; setFrsStatus(false, 'connecting'); const response = await fetch(frsApiUrl('/api/events/connect'), { method: 'POST', headers: { 'Content-Type': 'application/json', ...(writeToken ? { Authorization: `Bearer ${writeToken}` } : {}) }, body: JSON.stringify({ eventName: state.eventName, writeToken }) }); if (!response.ok) throw new Error(`FRS connect failed: ${response.status}`); const result = await response.json(); state.frs.eventId = result.eventId; state.frs.writeToken = result.writeToken || writeToken; state.frs.viewToken = result.viewToken || ''; state.frs.revision = result.revision || 0; $('#frsWriteToken').value = state.frs.writeToken; await syncFrsJournal({ full: true }); clearInterval(frsFullSyncTimer); frsFullSyncTimer = setInterval(() => syncFrsJournal({ full: true }).catch(() => setFrsStatus(false)), 5 * 60 * 1000); persist('Подключено к ФРС'); showToast('Сервер ФРС подключён'); }
function openFrsConnectModal() { $('#frsServerUrl').value = state.frs?.serverUrl || 'http://127.0.0.1:8787'; $('#frsWriteToken').value = state.frs?.writeToken || ''; $('#frsConnectModal').classList.remove('hidden'); }
function closeFrsConnectModal() { $('#frsConnectModal').classList.add('hidden'); }
function markPendingBleCorrection(pending) { if (!pending || pending.source !== 'ble') return; pending.bleOriginalRawTime = pending.rawTime; pending.bleOriginalAdjustedTime = pending.adjustedTime; pending.source = 'manual'; pending.correction = true; }
function appendRaceLog(entry) { state.raceLog ||= []; const source = entry.source || 'manual'; const existing = entry.raceKey ? latestRaceLog((item) => item.raceKey === entry.raceKey) : null; if (existing && source === 'manual') { const wasBle = existing.source === 'ble' || existing.correction === true; const bleOriginalRawTime = existing.bleOriginalRawTime ?? (wasBle ? existing.rawTime : undefined); const bleOriginalAdjustedTime = existing.bleOriginalAdjustedTime ?? (wasBle ? existing.adjustedTime : undefined); Object.assign(existing, entry, { source, updatedAt: Date.now(), revision: existing.revision || 1, ...(wasBle ? { correction: true, bleOriginalRawTime, bleOriginalAdjustedTime } : {}) }); queueFrsChange(existing); return existing; } const record = { id: `race-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, at: Date.now(), ...entry, source, ...(existing && source === 'ble' ? { correction: true, correctionOf: existing.id } : {}) }; state.raceLog.push(record); if (state.raceLog.length > 5000) state.raceLog = state.raceLog.slice(-5000); queueFrsChange(record); return record; }
function latestRaceLog(filter) { return (state.raceLog || []).slice().reverse().find(filter) || null; }
function latestQualificationLog(categoryId, athleteId, attempt) { const superseded = new Set((state.raceLog || []).filter((entry) => entry.correctionOf && entry.correctionAction).map((entry) => entry.correctionOf)); return latestRaceLog((entry) => entry.phase === 'qualification' && !entry.correctionAction && !superseded.has(entry.id) && entry.categoryId === categoryId && entry.athleteId === athleteId && entry.attempt === attempt); }
function finalRaceStoredValue(categoryId, match, raceIndex, athleteId) { const side = match.athlete1 === athleteId ? 'time1' : 'time2'; const penaltyKey = side === 'time1' ? 'penalty1' : 'penalty2'; const falseStartKey = side === 'time1' ? 'falseStarts1' : 'falseStarts2'; const sourceKey = side === 'time1' ? 'source1' : 'source2'; const race = ensureMatchRaces(match)[raceIndex] || {}; const hasValue = race[side] !== null && race[side] !== undefined; return { value: hasValue ? race[side] : null, penalties: hasValue ? Number(race[penaltyKey] || 0) : 0, falseStarts: Number(race[falseStartKey] || 0), source: race[sourceKey] || '' }; }
function finalProtocolStoredValue(categoryId, match, raceIndex, athleteId) { const current = match && [match.athlete1, match.athlete2].includes(athleteId) ? finalRaceStoredValue(categoryId, match, raceIndex, athleteId) : { value: null, penalties: 0, falseStarts: 0, source: '' }; const entry = latestRaceLog((item) => item.phase === 'finals' && item.categoryId === categoryId && item.matchId === match?.id && item.raceIndex === raceIndex && item.athleteId === athleteId); if (!entry) return current; const journalValue = entry.dq ? 'DQ' : Number.isFinite(entry.adjustedTime) ? entry.adjustedTime : null; return { value: journalValue !== null ? journalValue : current.value, penalties: entry.penalties == null ? current.penalties : Number(entry.penalties || 0), falseStarts: entry.falseStarts == null ? current.falseStarts : Number(entry.falseStarts || 0), source: entry.source || current.source }; }
function hasActiveTimers() {
  const phaseLanes = Object.values(state.phaseLanes || {});
  return phaseLanes.some((lanes) => Array.isArray(lanes) && lanes.some((lane) => lane?.running));
}
function finalStageSelectionLocked() { return hasActiveTimers() || voiceStartPending; }
function setVoiceStartPending(value) {
  const nextValue = Boolean(value);
  if (voiceStartPending === nextValue) return;
  voiceStartPending = nextValue;
  if (state.phase === 'finals') renderAll();
}
function phaseToBleMode(phase) { return phase === 'qualification' ? 'qualification' : 'race'; }
function phaseToBleCommand(phase) { return phase === 'qualification' ? 'Q' : 'R'; }
function currentModeDisabled() { return state.phase === 'qualification' ? bleState.qualificationDisable : bleState.raceDisable; }
function laneIsReviewOnly(lane) { return state.phase === 'finals' && Boolean(lane?.reviewOnly); }
function laneIsReviewDqOnly(lane) { return laneIsReviewOnly(lane) && Boolean(lane?.reviewDqOnly); }
function modeDisabledLabel() { return state.phase === 'qualification' ? 'qualification_disable' : 'race_disable'; }
function modeIsSynchronized() { return ble.connected && bleState.mode === phaseToBleMode(state.phase); }
function clearBleTelemetry() { setVoiceStartPending(false); ble.buffer = ''; ble.authorized = false; ble.authChallenge = null; ble.preAuthTelemetry = []; bleState = { mode: null, raceDisable: false, qualificationDisable: false, voiceMode: false, errors: { 1: null, 2: null }, rssi: null, signalAt: 0 }; state.timerMode = { mode: null, qualificationDisable: false, raceDisable: false, voiceMode: false }; persist(); renderLanes(); renderBle(); }
function switchPhase(phase, { notifyBle = true } = {}) {
  if (!['qualification', 'finals'].includes(phase) || phase === state.phase) return false;
  if (finalStageSelectionLocked()) {
    showToast('Нельзя сменить режим: таймер или голосовые команды активны');
    return false;
  }
  ensurePhaseLanes();
  state.phaseLanes[state.phase] = state.lanes;
  state.phase = phase;
  if (phase === 'finals') {
    state.selectedFinalCategory = null;
    state.lanes = [createLane(), createLane()];
    state.phaseLanes.finals = state.lanes;
  } else {
    state.lanes = state.phaseLanes[phase];
  }
  pendingModeChange = null;
  persist();
  renderAll();
  if (notifyBle) sendBleModeCommand(phaseToBleCommand(phase));
  return true;
}
function athletesForCategory(categoryId, sourceState = state) { return (sourceState.roster || []).filter((athlete) => categoryForAthlete(athlete).id === categoryId); }
function athleteById(id) { return state.roster.find((athlete) => athlete.id === id) || null; }
function categoryState(categoryId) { if (!state.categories[categoryId]) state.categories[categoryId] = emptyCategoryState(); return state.categories[categoryId]; }
function getTime(categoryId, athleteId, attempt) { return categoryState(categoryId).attempts?.[attempt]?.[athleteId] ?? null; }
function getPenalty(categoryId, athleteId, attempt) { return Number(categoryState(categoryId).penalties?.[attempt]?.[athleteId] || 0); }
function isQualificationDQ(categoryId, athleteId, attempt) { return Boolean(categoryState(categoryId).dq?.[attempt]?.[athleteId]); }
function hasRecordedResult(categoryId, athleteId, attempt) { return Number.isFinite(getTime(categoryId, athleteId, attempt)) || isQualificationDQ(categoryId, athleteId, attempt); }
function qualificationTimes(categoryId, athleteId) { return [1, 2].map((attempt) => qualificationAttemptSortValue(categoryId, athleteId, attempt)).filter((value) => Number.isFinite(value)).sort((a, b) => a - b); }
function bestTime(categoryId, athleteId) { return qualificationTimes(categoryId, athleteId)[0] ?? null; }
function secondBestTime(categoryId, athleteId) { return qualificationTimes(categoryId, athleteId)[1] ?? null; }
function qualificationAttemptSortValue(categoryId, athleteId, attempt) { return isQualificationDQ(categoryId, athleteId, attempt) ? Infinity : (getTime(categoryId, athleteId, attempt) ?? Infinity); }
function qualificationBestSortValue(categoryId, athleteId) { const value = bestTime(categoryId, athleteId); return Number.isFinite(value) ? value : Infinity; }
function formatTime(value) { return Number.isFinite(value) ? `${Number(value).toFixed(3)} s` : '—'; }
function formatBestTime(value) { return Number.isFinite(value) ? Number(value).toFixed(3) : '—'; }
function formatClock(value) { return Number.isFinite(value) ? Number(value).toFixed(3) : '0.000'; }
function formatTimerDisplay(value) {
  if (!Number.isFinite(value)) return '0.000';
  if (value < 60) return Number(value).toFixed(3);
  const minutes = Math.floor(value / 60);
  const seconds = (value - minutes * 60).toFixed(2).padStart(5, '0');
  return `${minutes}:${seconds}`;
}
function updateDocumentTitle() {
  const eventName = String(state?.eventName || '').trim();
  document.title = eventName ? `SpeedSlalom Timing · ${eventName}` : 'SpeedSlalom Timing';
}
let timerFontObserver = null;
function fitTimerFonts() {
  $$('.lane-timer-row').forEach((row) => {
    const timerBlock = row.querySelector('.lane-timer-block');
    const timer = row.querySelector('.lane-time');
    if (!timerBlock || !timer) return;
    const penaltyWidth = 132;
    if (row.dataset.paneMode !== 'scaled') {
      row.style.setProperty('--timer-pane-main', '1fr');
      row.style.setProperty('--timer-pane-penalty', `${penaltyWidth}px`);
      const baseFontSize = Number.parseFloat(getComputedStyle(timer).fontSize) || 92;
      timer.style.fontSize = `${baseFontSize}px`;
      const available = Math.max(1, timerBlock.clientWidth - 24);
      if (timer.getBoundingClientRect().width > available) {
        row.dataset.paneMode = 'scaled';
      }
    }
    if (row.dataset.paneMode === 'scaled') {
      row.style.setProperty('--timer-pane-main', '3.55fr');
      row.style.setProperty('--timer-pane-penalty', '1fr');
    }
  });
  $$('.lane-time').forEach((element) => {
    const block = element.closest('.lane-timer-block');
    if (!block) return;
    const available = Math.max(1, block.clientWidth - 24);
    const baseFontSize = isDisplayMode ? 160 : Number.parseFloat(getComputedStyle(element).fontSize) || 92;
    const penaltyInput = block.closest('.lane-timer-row')?.querySelector('.penalty-panel input');
    const penaltyBaseFontSize = penaltyInput ? Number.parseFloat(getComputedStyle(penaltyInput).fontSize) || 76 : 76;
    element.style.fontSize = `${baseFontSize}px`;
    const renderedWidth = element.getBoundingClientRect().width;
    const scale = renderedWidth > available ? Math.max(24 / baseFontSize, available / renderedWidth) : 1;
    element.style.fontSize = `${baseFontSize * scale}px`;
    if (penaltyInput) penaltyInput.style.fontSize = `${penaltyBaseFontSize * scale}px`;
  });
  if (!timerFontObserver && window.ResizeObserver) timerFontObserver = new ResizeObserver(fitTimerFonts);
  if (timerFontObserver) $$('.lane-timer-block').forEach((block) => timerFontObserver.observe(block));
}
function birthYearOnly(value) { const raw = String(value ?? '').trim(); const match = raw.match(/^(\d{4})(?:\.0+)?$/); const year = match ? Number(match[1]) : NaN; return year >= 1900 && year <= 2100 ? year : null; }
function parseBirthDateValue(value) { const yearOnly = birthYearOnly(value); if (yearOnly) return new Date(Date.UTC(yearOnly, 0, 1)); if (value instanceof Date) return new Date(value.getTime()); if (typeof value === 'number' && Number.isFinite(value)) return new Date(Date.UTC(1899, 11, 30) + value * 86400000); const raw = String(value ?? '').trim(); if (!raw) return null; if (/^\d{4,6}(?:\.0+)?$/.test(raw)) return new Date(Date.UTC(1899, 11, 30) + Number(raw) * 86400000); const rus = raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:\s+.*)?$/); const parsed = rus ? new Date(Number(rus[3]), Number(rus[2]) - 1, Number(rus[1])) : new Date(raw); return Number.isNaN(parsed.getTime()) ? null : parsed; }
function normalizeBirthDate(value) { const yearOnly = birthYearOnly(value); if (yearOnly) return String(yearOnly); const parsed = parseBirthDateValue(value); return parsed ? `${String(parsed.getDate()).padStart(2, '0')}.${String(parsed.getMonth() + 1).padStart(2, '0')}.${parsed.getFullYear()}` : String(value ?? '').trim(); }
function formatBirthDate(value, age) { if (!value) { const normalizedAge = normalizeAge(age); return Number.isFinite(normalizedAge) ? `${normalizedAge} лет` : 'дата не указана'; } const yearOnly = birthYearOnly(value); if (yearOnly) return String(yearOnly); const parsed = parseBirthDateValue(value); return parsed ? new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(parsed) : String(value); }
function ageFromBirthDate(value, referenceDate = state?.eventDate || new Date().toISOString().slice(0, 10)) { const birth = parseBirthDateValue(value); const reference = new Date(`${referenceDate}T12:00:00`); if (!birth || Number.isNaN(reference.getTime())) return NaN; return reference.getFullYear() - birth.getFullYear(); }
function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
function showToast(text) { const toast = $('#toast'); toast.textContent = text; toast.classList.add('show'); clearTimeout(toastHandle); toastHandle = setTimeout(() => toast.classList.remove('show'), 2900); }
function addActivity(text) { state.activity = [{ at: Date.now(), text }, ...(state.activity || [])].slice(0, 20); persist(); }

function qualificationOrder(categoryId, attempt = categoryState(categoryId).attempt) {
  const baseOrder = athletesForCategory(categoryId).slice().sort((a, b) => Number(a.rating) - Number(b.rating) || a.name.localeCompare(b.name, 'ru'));
  const ratingOrder = (a, b) => normalizeRating(a.rating) - normalizeRating(b.rating) || a.name.localeCompare(b.name, 'ru');
  if (attempt === 1) {
    const waiting = baseOrder.filter((athlete) => !hasRecordedResult(categoryId, athlete.id, 1));
    const finished = baseOrder.filter((athlete) => hasRecordedResult(categoryId, athlete.id, 1)).sort((a, b) => qualificationAttemptSortValue(categoryId, b.id, 1) - qualificationAttemptSortValue(categoryId, a.id, 1) || ratingOrder(a, b));
    return [...waiting, ...finished];
  }
  if (attempt === 2) {
    const waiting = baseOrder.filter((athlete) => !hasRecordedResult(categoryId, athlete.id, 2)).sort((a, b) => qualificationAttemptSortValue(categoryId, b.id, 1) - qualificationAttemptSortValue(categoryId, a.id, 1) || ratingOrder(a, b));
    const finished = baseOrder.filter((athlete) => hasRecordedResult(categoryId, athlete.id, 2)).sort((a, b) => { const aDQ = isQualificationDQ(categoryId, a.id, 2); const bDQ = isQualificationDQ(categoryId, b.id, 2); if (aDQ !== bDQ) return aDQ ? -1 : 1; return qualificationAttemptSortValue(categoryId, b.id, 2) - qualificationAttemptSortValue(categoryId, a.id, 2) || qualificationAttemptSortValue(categoryId, b.id, 1) - qualificationAttemptSortValue(categoryId, a.id, 1) || ratingOrder(a, b); });
    return [...waiting, ...finished];
  }
  return baseOrder.sort((a, b) => qualificationBestSortValue(categoryId, b.id) - qualificationBestSortValue(categoryId, a.id) || Number(a.rating) - Number(b.rating) || a.name.localeCompare(b.name, 'ru'));
}
// When one category is assigned to both qualification lanes, keep the athlete
// already occupying the other lane out of this lane's candidates. This makes
// the shared category queue advance alternately instead of duplicating a start.
function reservedAthletes(categoryId, laneIndex) { return state.lanes.filter((lane, index) => index !== laneIndex && lane.categoryId === categoryId && lane.athleteId).map((lane) => lane.athleteId); }
function pendingForCategory(categoryId, laneIndex = -1, sourceState = state) { const category = categoryState(categoryId); if (category.attempt > 2) return []; const attempt = category.attempt; const reserved = sourceState === state ? reservedAthletes(categoryId, laneIndex) : []; return qualificationOrder(categoryId, attempt).filter((athlete) => !hasRecordedResult(categoryId, athlete.id, attempt) && !reserved.includes(athlete.id)); }
function qualificationSequence(categoryId, attempt) {
  const athletes = athletesForCategory(categoryId).slice();
  const base = (a, b) => Number(a.rating) - Number(b.rating) || a.name.localeCompare(b.name, 'ru');
  if (attempt === 1) return athletes.sort(base);
  if (attempt === 2) return athletes.sort((a, b) => qualificationAttemptSortValue(categoryId, b.id, 1) - qualificationAttemptSortValue(categoryId, a.id, 1) || base(a, b));
  return athletes.sort((a, b) => qualificationBestSortValue(categoryId, b.id) - qualificationBestSortValue(categoryId, a.id) || base(a, b));
}
function nextAthleteForLane(index, advancing = false) {
  const lane = state.lanes[index];
  if (!lane?.categoryId) return null;
  const categoryId = lane.categoryId;
  const attempt = categoryState(categoryId).attempt;
  const currentId = lane.athleteId;
  const otherCurrentIds = new Set(state.lanes
    .filter((other, otherIndex) => otherIndex !== index && other.categoryId === categoryId && other.athleteId)
    .map((other) => other.athleteId));
  const skipped = new Set();
  state.lanes
    .filter((other) => other.categoryId === categoryId)
    .forEach((other) => (other.queueHistory || []).forEach((athleteId) => {
      if (!hasRecordedResult(categoryId, athleteId, attempt)) skipped.add(athleteId);
    }));
  const currentRecorded = currentId && hasRecordedResult(categoryId, currentId, attempt);
  if (advancing && currentId && !currentRecorded) skipped.add(currentId);
  const order = qualificationSequence(categoryId, attempt);
  const currentPosition = order.findIndex((athlete) => athlete.id === currentId);
  if (currentPosition < 0) return null;
  const sharedCategory = state.lanes.some((other, otherIndex) => otherIndex !== index && other.categoryId === categoryId && other.athleteId);
  const queueStep = sharedCategory ? 2 : 1;
  for (let position = currentPosition + queueStep; position < order.length; position += queueStep) {
    const athlete = order[position];
    if (!skipped.has(athlete.id) && !hasRecordedResult(categoryId, athlete.id, attempt) && !otherCurrentIds.has(athlete.id)) return athlete;
  }
  // A lane may reach the end of its visible sequence while its last
  // odd/even participant is still available earlier in the stable order.
  // Always exhaust the lane's own parity before borrowing from the neighbour.
  for (let position = index; position < order.length; position += 2) {
    const athlete = order[position];
    if (!skipped.has(athlete.id) && !hasRecordedResult(categoryId, athlete.id, attempt) && athlete.id !== currentId && !otherCurrentIds.has(athlete.id)) return athlete;
  }
  // If this lane has exhausted its fixed odd/even queue, use the first
  // still-unrecorded athlete from the neighbouring queue instead of leaving
  // the remaining participants without a lane.
  return order.find((athlete) => !skipped.has(athlete.id) && !hasRecordedResult(categoryId, athlete.id, attempt) && athlete.id !== currentId && !otherCurrentIds.has(athlete.id)) || null;
}
function finishedCount(categoryId, attempt) { return athletesForCategory(categoryId).filter((athlete) => hasRecordedResult(categoryId, athlete.id, attempt)).length; }
function categoryComplete(categoryId, attempt) { const total = athletesForCategory(categoryId).length; return total > 0 && finishedCount(categoryId, attempt) >= total; }
function autoAssignLanes() { state.lanes.forEach((lane, index) => { if (!lane.categoryId || lane.athleteId || categoryState(lane.categoryId).attempt > 2) return; lane.athleteId = pendingForCategory(lane.categoryId, index)[0]?.id || null; }); }
function resetQualificationLanesForAttempt(categoryId) {
  state.lanes.forEach((lane, index) => {
    if (lane.categoryId !== categoryId) return;
    state.lanes[index] = createLane(categoryId);
  });
  autoAssignLanes();
}
function prepareLaneForStart(index) { const lane = state.lanes[index]; if (!lane) return; if (state.phase === 'finals') { const category = categoryState(state.selectedFinalCategory); const match = category.bracket?.matches?.find((item) => item.id === category.selectedMatchId); const race = match && ensureMatchRaces(match)[category.selectedRaceIndex]; if (match?.winnerId) return false; if (race && (race.time1 !== null || race.time2 !== null)) { showToast('Заезд уже начат — выберите следующий заезд после второго результата'); return false; } commitFinalLaneResult(index); return true; } if (state.phase !== 'qualification' || !lane.categoryId) return; if (categoryState(lane.categoryId).attempt > 2) { lane.athleteId = null; lane.time = null; lane.running = false; return; } if (lane.falseStarts === 1 && lane.athleteId) { lane.time = null; lane.running = false; lane.startedAt = null; lane.error = null; return true; } const committed = commitLaneResult(index); const attempt = categoryState(lane.categoryId).attempt; const recorded = lane.athleteId && attempt <= 2 && hasRecordedResult(lane.categoryId, lane.athleteId, attempt); if (!committed && !recorded) return; const next = pendingForCategory(lane.categoryId, index).find((athlete) => athlete.id !== lane.athleteId) || null; lane.athleteId = next?.id || null; lane.time = null; lane.penalties = 0; lane.dq = false; lane.dqResultTime = null; lane.falseStarts = 0; lane.error = null; lane.startedAt = null; }
function advanceCategoryIfComplete(categoryId) { const category = categoryState(categoryId); if (category.attempt === 1 && categoryComplete(categoryId, 1)) { category.attempt = 2; resetQualificationLanesForAttempt(categoryId); addActivity(`${categoryById(categoryId).label} · попытка 01 завершена, очередь 02 готова`); } if (category.attempt === 2 && categoryComplete(categoryId, 2)) { category.attempt = 3; resetQualificationLanesForAttempt(categoryId); addActivity(`${categoryById(categoryId).label} · квалификация завершена, финальный посев готов`); } }

function renderSummary() {
  const active = activeCategoryIds(); const ready = active.filter((id) => categoryState(id).attempt > 2).length;
  updateDocumentTitle();
  $('#eventName').value = state.eventName; $('#eventDate').value = state.eventDate; $('#queueMeta').textContent = `${active.length} ${active.length === 1 ? 'category' : 'categories'}`; $('#categoryMeta').textContent = `${ready} / ${active.length} KO`;
}

function laneCategoryPicker(lane, laneIndex) {
  const isEnabled = (category) => Array.isArray(state.enabledCategories) ? state.enabledCategories.includes(category.id) : state.enabledAgeGroups?.includes(category.ageId);
  const categoryForAgeGender = (age, gender) => { const profile = ageGroupGenderProfile(age); const baseId = `${age.id}-${gender === 'girls' ? profile.femaleKey : profile.maleKey}`; const merged = activeMergedGroups.find((group) => group.sourceCategoryIds?.includes(baseId)); return merged ? categoryById(merged.id) : CATEGORIES.find((category) => category.id === baseId) || null; };
  const visibleAges = sortedAgeGroups().filter((age) => ['girls', 'boys'].some((gender) => { const category = categoryForAgeGender(age, gender); return category && !disabledCategoryIds.includes(category.id) && (isEnabled(category) || athletesForCategory(category.id).length > 0); }));
  const renderGenderRow = (gender) => { const rowAges = visibleAges.filter((age) => { const category = categoryForAgeGender(age, gender); return category && !disabledCategoryIds.includes(category.id) && (isEnabled(category) || athletesForCategory(category.id).length > 0); }); const columnStyle = `style="grid-template-columns: repeat(${Math.max(1, rowAges.length)}, minmax(0, 1fr));"`; return `<div class="lane-tab-row"><div class="lane-tabs" role="tablist" ${columnStyle}>${rowAges.map((age) => { const profile = ageGroupGenderProfile(age); const category = categoryForAgeGender(age, gender); if (!category) return ''; const count = athletesForCategory(category.id).length; const genderLabel = gender === 'girls' ? profile.femaleLabel : profile.maleLabel; const completed = categoryState(category.id).attempt > 2; const finalsMode = state.phase === 'finals'; const selectable = finalsMode ? completed && !finalStageSelectionLocked() : true; return `<button class="lane-tab ${category.id === lane.categoryId || (finalsMode && category.id === state.selectedFinalCategory) ? 'active' : ''} ${completed ? 'completed' : ''} ${completed && !finalsMode ? 'viewable' : ''} ${finalsMode && !completed ? 'unavailable' : ''}" ${selectable ? '' : 'disabled'} data-lane-tab="${laneIndex}" data-category-id="${category.id}"><span class="lane-tab-gender">${escapeHtml(genderLabel)}</span><span class="lane-tab-age">${escapeHtml(age.label)}</span><small>${count}</small></button>`; }).join('')}</div></div>`; };
  return `<div class="lane-group-picker" data-lane-picker="${laneIndex}">${renderGenderRow('girls')}${renderGenderRow('boys')}</div>`;
}
function categoryHasAthletes(categoryId) { return athletesForCategory(categoryId).length > 0; }
function demoStartAllowed() {
  if (state.phase === 'finals') return !categoryState(state.selectedFinalCategory).bracket;
  if (state.phase !== 'qualification') return false;
  return !activeCategoryIds().some((categoryId) => athletesForCategory(categoryId).length > 0);
}
let pendingMergeSourceId = null;
function mergeAgeLabel(min, max) { return max >= 150 ? `${min}+ лет` : min === max ? `${min} лет` : `${min}–${max} лет`; }
function mergeCategoryState(sourceIds) { const merged = emptyCategoryState(); sourceIds.forEach((id) => { const source = state.categories?.[id]; if (!source) return; merged.attempt = Math.max(merged.attempt, Number(source.attempt || 1)); ['attempts', 'rawAttempts', 'penalties', 'dq', 'falseStarts'].forEach((key) => { [1, 2].forEach((attempt) => { Object.assign(merged[key][attempt], source[key]?.[attempt] || {}); }); }); if (source.bracket) merged.bracket = source.bracket; if (source.selectedMatchId) merged.selectedMatchId = source.selectedMatchId; if (Number.isInteger(source.selectedRaceIndex)) merged.selectedRaceIndex = source.selectedRaceIndex; merged.finalSize = Number(source.finalSize) || merged.finalSize; }); return merged; }
function categorySourceIds(categoryId) { return activeMergedGroups.find((group) => group.id === categoryId)?.sourceCategoryIds?.slice() || [categoryId]; }
function categoryGenderLabels(categoryId) { const category = categoryById(categoryId); return activeMergedGroups.find((group) => group.id === categoryId)?.genderLabels?.slice() || [category.label.split(' · ')[1]]; }
function categoryBounds(categoryId) { const merged = activeMergedGroups.find((item) => item.id === categoryId); if (merged) return { min: merged.min, max: merged.max }; const category = categoryDefinitions().find((item) => item.id === categoryId) || categoryById(categoryId); const group = AGE_GROUPS.find((age) => age.id === category?.ageId); return { min: Number(group?.min || 0), max: Number(group?.max || 150) }; }
function remapLaneCategory(oldIds, nextId) { state.lanes.forEach((lane) => { if (oldIds.includes(lane.categoryId)) lane.categoryId = nextId; }); if (oldIds.includes(state.selectedFinalCategory)) state.selectedFinalCategory = nextId; }
function mergeCategories(firstId, secondId) {
  if (!firstId || !secondId || firstId === secondId) return showToast('Выберите другую группу для объединения');
  const first = categoryById(firstId); const second = categoryById(secondId); if (!first || !second) return;
  const sourceIds = [...new Set([...categorySourceIds(firstId), ...categorySourceIds(secondId)])];
  if (sourceIds.length < 2) return showToast('Нельзя объединить группу саму с собой');
  if (sourceIds.some((id) => state.categories?.[id]?.bracket)) return showToast('Группу с готовой финальной сеткой нельзя объединить');
  const bounds = sourceIds.map((id) => categoryBounds(id)); const min = Math.min(...bounds.map((item) => item.min)); const max = Math.max(...bounds.map((item) => item.max));
  const genderLabels = [...new Set([...categoryGenderLabels(firstId), ...categoryGenderLabels(secondId)])];
  const mergedGroup = { id: `merged-${Date.now()}`, sourceCategoryIds: sourceIds, ageIds: [...new Set(sourceIds.map((id) => categoryById(id)?.ageId).filter(Boolean))], ageId: first.ageId, min, max, genderLabels, label: `${genderLabels.join('-')} ${mergeAgeLabel(min, max)}`, short: `${genderLabels.join('-')} ${max >= 150 ? `${min}+` : `${min}-${max}`}` };
  const oldIds = [firstId, secondId]; activeMergedGroups = activeMergedGroups.filter((group) => !oldIds.includes(group.id)); activeMergedGroups.push(mergedGroup); state.categories[mergedGroup.id] = mergeCategoryState(sourceIds); state.mergedGroups = activeMergedGroups; rebuildCategoryDefinitions(); remapLaneCategory(oldIds, mergedGroup.id); state.enabledCategories = CATEGORIES.map((category) => category.id); pendingMergeSourceId = null; persist(); renderAgeGroupEditor(); renderAll(); showToast(`Группы объединены: ${mergedGroup.label}`);
}
function beginMergeCategory(categoryId) { pendingMergeSourceId = categoryId; showToast('Выберите группу, с которой хотите объединить'); renderAgeGroupEditor(); }
function splitMergedCategory(categoryId) {
  const mergedGroup = activeMergedGroups.find((group) => group.id === categoryId); const mergedState = state.categories?.[categoryId]; if (!mergedGroup || !mergedState) return;
  if (mergedState.bracket) return showToast('Разъединение запрещено: финальная сетка уже сформирована');
  const sourceIds = mergedGroup.sourceCategoryIds; sourceIds.forEach((sourceId) => { const source = emptyCategoryState(); source.attempt = mergedState.attempt; source.finalSize = mergedState.finalSize; [1, 2].forEach((attempt) => Object.keys(mergedState.attempts?.[attempt] || {}).forEach((athleteId) => { const athlete = athleteById(athleteId); if (athlete && baseCategoryForAthlete(athlete).id === sourceId) ['attempts', 'rawAttempts', 'penalties', 'dq', 'falseStarts'].forEach((key) => { source[key][attempt][athleteId] = mergedState[key]?.[attempt]?.[athleteId]; }); })); state.categories[sourceId] = source; });
  delete state.categories[categoryId]; activeMergedGroups = activeMergedGroups.filter((group) => group.id !== categoryId); state.mergedGroups = activeMergedGroups; rebuildCategoryDefinitions(); remapLaneCategory([categoryId], sourceIds[0]); state.enabledCategories = CATEGORIES.map((category) => category.id); pendingMergeSourceId = null; persist(); renderAgeGroupEditor(); renderAll(); showToast('Группа разъединена');
}
function renderAgeGroupEditor() { const host = $('#ageGroupEditorList'); if (!host) return; host.innerHTML = sortedAgeGroups().map((age) => { const definitions = CATEGORIES.filter((category) => category.ageId === age.id); const total = definitions.reduce((sum, category) => sum + athletesForCategory(category.id).length, 0); const categories = definitions.map((category) => { const count = athletesForCategory(category.id).length; const selected = pendingMergeSourceId === category.id; const isMerged = activeMergedGroups.some((group) => group.id === category.id); const canRemove = !count && !isMerged; const deleted = disabledCategoryIds.includes(category.id); return `<div class="age-editor-category ${selected ? 'merge-selected' : ''}"><div><strong>${escapeHtml(category.gender === 'merged' ? category.label : category.label.split(' · ')[1])}</strong><small>${deleted ? 'отключена' : `${count} уч.`}</small></div><div class="age-editor-category-actions">${!deleted ? `<button type="button" class="text-button" data-merge-category="${category.id}">${selected ? 'Выберите группу…' : 'Объединить'}</button>` : ''}${isMerged ? `<button type="button" class="text-button" data-split-category="${category.id}">Разъединить</button>` : `<button type="button" class="text-button age-editor-remove" data-remove-category-group="${category.id}" ${canRemove ? '' : 'disabled'}>${deleted ? 'Удалена' : 'Удалить группу'}</button>`}</div></div>`; }).join(''); return `<article class="age-editor-row"><div class="age-editor-head"><div><strong>${escapeHtml(age.label)}</strong><small> · группа · ${total} уч.</small></div></div><div class="age-editor-categories">${categories}</div></article>`; }).join(''); }
function deleteCategoryGroup(categoryId) { if (activeMergedGroups.some((group) => group.id === categoryId)) return showToast('Сначала разъедините объединённую группу'); const category = categoryDefinitions().find((item) => item.id === categoryId); if (!category) return; if (athletesForCategory(categoryId).length) return showToast('Нельзя удалить группу: в ней есть участники'); disabledCategoryIds = [...new Set([...disabledCategoryIds, categoryId])]; state.enabledCategories = (state.enabledCategories || []).filter((id) => id !== categoryId); state.lanes.forEach((lane) => { if (lane.categoryId === categoryId) Object.assign(lane, createLane()); }); if (state.selectedFinalCategory === categoryId) state.selectedFinalCategory = CATEGORIES.find((item) => item.id !== categoryId && !disabledCategoryIds.includes(item.id))?.id || null; persistAgeGroupState(); renderAgeGroupEditor(); renderAll(); showToast(`${category.label} удалена`); }
function openAddGroup() { renderAgeGroupEditor(); $('#addGroupModal').classList.remove('hidden'); }
function closeAddGroup() { $('#addGroupModal').classList.add('hidden'); }
function persistAgeGroupState() { state.ageGroups = [...AGE_GROUPS]; state.customAgeGroups = AGE_GROUPS.filter((group) => !group.standard); state.disabledCategories = [...disabledCategoryIds]; state.enabledCategories = (state.enabledCategories || []).filter((id) => CATEGORIES.some((category) => category.id === id) && !disabledCategoryIds.includes(id)); state.enabledAgeGroups = AGE_GROUPS.map((group) => group.id); persist(); }
function removeAgeGroup(ageId) { const age = AGE_GROUPS.find((group) => group.id === ageId); if (!age) return; if (activeMergedGroups.some((group) => group.sourceCategoryIds.some((id) => id.startsWith(`${age.id}-`)))) return showToast('Сначала разъедините объединённую группу'); if (AGE_GROUPS.length <= 1) return showToast('Нельзя удалить последнюю возрастную группу'); const definitions = categoryDefinitionsForAge(age); if (definitions.some((category) => categoryHasAthletes(category.id))) return showToast('Нельзя удалить группу: в ней есть участники'); const ids = new Set(definitions.map((category) => category.id)); state.enabledCategories = (state.enabledCategories || []).filter((id) => !ids.has(id)); AGE_GROUPS.splice(AGE_GROUPS.indexOf(age), 1); ids.forEach((id) => { const categoryIndex = CATEGORIES.findIndex((category) => category.id === id); if (categoryIndex >= 0) CATEGORIES.splice(categoryIndex, 1); delete state.categories[id]; }); state.lanes.forEach((lane) => { if (ids.has(lane.categoryId)) Object.assign(lane, createLane()); }); if (ids.has(state.selectedFinalCategory)) state.selectedFinalCategory = CATEGORIES[0]?.id || null; persistAgeGroupState(); renderAgeGroupEditor(); renderAll(); showToast(`${age.label} удалена`); }
function addCustomAgeGroup() { const min = Number($('#ageGroupMin')?.value); const max = Number($('#ageGroupMax')?.value); const genderMode = $('#ageGroupGender')?.value || 'both'; if (!Number.isInteger(min) || min < 1 || min > 150 || !Number.isInteger(max) || max < min || max > 150) return showToast('Укажите корректный диапазон возраста'); if (AGE_GROUPS.some((group) => group.min === min && group.max === max)) return showToast('Такая возрастная группа уже существует'); const id = `custom-${Date.now()}`; const singleAge = min === max; const group = { id, label: singleAge ? `${min} лет` : `${min}–${max} лет`, short: singleAge ? `${min}` : `${min}—${max}`, min, max, genderMode, standard: false }; AGE_GROUPS.push(group); const definitions = categoryDefinitionsForAge(group); CATEGORIES.push(...definitions); state.categories ||= {}; definitions.forEach((category) => { state.categories[category.id] = emptyCategoryState(); }); state.enabledCategories = [...new Set([...(state.enabledCategories || []), ...definitions.map((category) => category.id)])]; persistAgeGroupState(); $('#ageGroupMin').value = ''; $('#ageGroupMax').value = ''; renderAgeGroupEditor(); renderAll(); showToast(`${group.label} добавлена`); }
function setLaneCategory(index, categoryId) {
  const lane = state.lanes[index];
  if (state.phase === 'finals') { if (finalStageSelectionLocked()) return showToast('Нельзя переключить этап: таймер или голосовые команды активны'); if (categoryState(categoryId).attempt <= 2) return showToast('Сначала завершите обе квалификационные попытки'); commitFinalLaneResult(index); state.selectedFinalCategory = categoryId; lane.categoryId = categoryId; lane.athleteId = null; lane.time = null; lane.pendingResult = null; lane.pendingFinalResult = null; lane.running = false; persist(); renderAll(); return; }
  if (lane.running || lane.pendingResult || Number.isFinite(lane.time)) return showToast('Сначала зафиксируйте результат или выполните сброс до 0.000');
  commitLaneResult(index); state.lanes[index].categoryId = categoryId; state.lanes[index].athleteId = null; state.lanes[index].time = null; state.lanes[index].penalties = 0; state.lanes[index].dq = false; state.lanes[index].falseStarts = 0; state.lanes[index].running = false; autoAssignLanes(); persist(); renderAll();
}
function commitLaneResult(index) {
  const lane = state.lanes[index]; const pending = lane?.pendingResult;
  if (!lane || !pending || !lane.categoryId || !lane.athleteId) return false;
  const category = categoryState(pending.categoryId || lane.categoryId); const attempt = pending.attempt;
  if (attempt > 2 || (Number.isFinite(category.attempts[attempt]?.[lane.athleteId]) && !pending.overwrite)) return false;
  category.rawAttempts ||= { 1: {}, 2: {} }; category.rawAttempts[attempt] ||= {};
  category.dq ||= { 1: {}, 2: {} }; category.dq[attempt] ||= {};
  category.falseStarts ||= { 1: {}, 2: {} }; category.falseStarts[attempt] ||= {};
  category.attempts[attempt][lane.athleteId] = pending.adjustedTime;
  category.rawAttempts[attempt][lane.athleteId] = pending.rawTime;
  category.penalties[attempt][lane.athleteId] = pending.penalties || 0;
  category.dq[attempt][lane.athleteId] = Boolean(pending.dq);
  category.falseStarts[attempt][lane.athleteId] = lane.falseStarts || 0;
  appendRaceLog({ phase: 'qualification', raceKey: `qualification|${pending.categoryId || lane.categoryId}|${lane.athleteId}|${attempt}`, categoryId: pending.categoryId || lane.categoryId, athleteId: lane.athleteId, attempt, rawTime: pending.rawTime, adjustedTime: pending.dq ? null : pending.adjustedTime, penalties: pending.penalties || 0, falseStarts: lane.falseStarts || 0, dq: pending.dq, source: pending.source, correction: Boolean(pending.correction), bleOriginalRawTime: pending.bleOriginalRawTime, bleOriginalAdjustedTime: pending.bleOriginalAdjustedTime });
  lane.dqResultTime = pending.dq && Number.isFinite(pending.rawTime) ? pending.rawTime : null;
  lane.pendingResult = null;
  addActivity(`${pending.source === 'ble' ? 'BLE' : 'Ручной ввод'} · ${categoryById(pending.categoryId || lane.categoryId).label} · ${athleteById(lane.athleteId)?.name || ''} · ${pending.dq ? 'DQ' : formatTime(pending.adjustedTime)}`);
  advanceCategoryIfComplete(pending.categoryId || lane.categoryId);
  return true;
}
function recalculateLanePenalty(index) {
  const lane = state.lanes[index];
  if (laneIsReviewOnly(lane)) return;
  if (lane && !lane.athleteId && Number.isFinite(lane.demoRawTime)) {
    lane.time = Number((lane.demoRawTime + lane.penalties * 0.2).toFixed(3));
  }
  if (lane?.pendingResult) {
    markPendingBleCorrection(lane.pendingResult);
    lane.pendingResult.penalties = lane.penalties;
    lane.pendingResult.dq = lane.dq;
    lane.pendingResult.adjustedTime = Number((lane.pendingResult.rawTime + (lane.dq ? 0 : lane.penalties * 0.2)).toFixed(3));
    lane.time = lane.dq ? null : lane.pendingResult.adjustedTime;
  }
  if (state.phase === 'finals' && lane?.pendingFinalResult) {
    markPendingBleCorrection(lane.pendingFinalResult);
    lane.pendingFinalResult.penalties = lane.penalties;
    lane.pendingFinalResult.dq = lane.dq;
    lane.pendingFinalResult.adjustedTime = lane.dq ? null : Number((lane.pendingFinalResult.rawTime + lane.penalties * 0.2).toFixed(3));
    lane.time = lane.dq ? null : lane.pendingFinalResult.adjustedTime;
  }
  if (state.phase === 'finals' && lane?.athleteId && !lane.pendingFinalResult) {
    const category = categoryState(state.selectedFinalCategory);
    const activeRaceKey = `${category.selectedMatchId}|${category.selectedRaceIndex}|${lane.athleteId}`;
    if (lane.finalRaceKey !== activeRaceKey) return;
    const match = category.bracket?.matches?.find((item) => item.id === category.selectedMatchId);
    if (match) {
      const side = match.athlete1 === lane.athleteId ? 'time1' : match.athlete2 === lane.athleteId ? 'time2' : null;
      const races = side ? ensureMatchRaces(match) : [];
      const selectedRaceIndex = Number.isInteger(category.selectedRaceIndex) && races[category.selectedRaceIndex] ? category.selectedRaceIndex : -1;
      const raceIndex = selectedRaceIndex >= 0 ? selectedRaceIndex : races.reduce((last, race, current) => race[side] !== null && race[side] !== undefined ? current : last, -1);
      if (side && raceIndex >= 0) {
        const rawTime = Number(lane.finalRawTime);
      races[raceIndex][side] = lane.dq ? 'DQ' : (Number.isFinite(rawTime) ? Number((rawTime + lane.penalties * 0.2).toFixed(3)) : races[raceIndex][side]);
      races[raceIndex][`penalty${side === 'time1' ? 1 : 2}`] = lane.penalties;
      lane.time = lane.dq ? null : races[raceIndex][side];
      appendRaceLog({ phase: 'finals', raceKey: `finals|${state.selectedFinalCategory}|${match.id}|${raceIndex}|${lane.athleteId}`, categoryId: state.selectedFinalCategory, athleteId: lane.athleteId, matchId: match.id, raceIndex, rawTime: Number.isFinite(rawTime) ? rawTime : null, adjustedTime: lane.dq ? null : races[raceIndex][side], penalties: lane.penalties, falseStarts: lane.falseStarts || 0, dq: Boolean(lane.dq), source: lane.dq ? 'manual-dq' : 'manual' });
      resolveMatch(state.selectedFinalCategory, match.id);
      }
    }
  }
  if (state.phase === 'qualification' && lane?.athleteId && lane.categoryId) {
    const category = categoryState(lane.categoryId); const attempt = category.attempt;
    if (attempt <= 2 && Number.isFinite(category.attempts[attempt]?.[lane.athleteId])) {
      category.rawAttempts ||= { 1: {}, 2: {} };
      category.rawAttempts[attempt] ||= {};
      category.dq ||= { 1: {}, 2: {} }; category.dq[attempt] ||= {};
      const rawTime = category.rawAttempts[attempt][lane.athleteId] ?? category.attempts[attempt][lane.athleteId];
      category.rawAttempts[attempt][lane.athleteId] = rawTime;
      category.attempts[attempt][lane.athleteId] = Number((rawTime + (lane.dq ? 0 : lane.penalties * 0.2)).toFixed(3));
      category.penalties[attempt][lane.athleteId] = lane.penalties;
      category.dq[attempt][lane.athleteId] = Boolean(lane.dq);
      lane.time = lane.dq ? null : category.attempts[attempt][lane.athleteId];
    }
  }
  persist(); renderAll();
}
function commitPendingManualInput(index) {
  const selector = `[data-manual-time="${index}"]`;
  const input = activeNumericInput?.matches(selector) ? activeNumericInput : document.querySelector(selector);
  if (!input) return true;
  const digits = String(input.dataset.rawDigits || '').replace(/\D/g, '');
  if (digits && /^0+$/.test(digits)) { if (manualOverwriteExists(index)) { requestManualDelete(index, input); return false; } resetLaneFromManualInput(index, input); return true; }
  if (digits.length < 4) return true;
  const time = Number(`${digits.slice(0, -3)}.${digits.slice(-3)}`);
  if (!Number.isFinite(time) || time < 0.001 || time > 59.999) return true;
  if (manualOverwriteExists(index)) {
    requestManualOverwrite(index, time, input);
    return false;
  }
  applyLaneResult(index, time, 'manual');
  input.dataset.rawDigits = '';
  input.value = '';
  if (activeNumericInput === input) closeNumericPad();
  return true;
}
function setLanePenalties(index, value) {
  if (!commitPendingManualInput(index)) return;
  const lane = state.lanes[index];
  if (laneIsReviewOnly(lane)) return showToast('Review mode: completed RUN is read-only'); const parsed = Number(value); const numeric = Number.isFinite(parsed) ? Math.min(25, Math.max(0, Math.floor(parsed))) : 0; lane.penalties = numeric; lane.dq = numeric >= 5; recalculateLanePenalty(index);
}
function setLaneDQ(index) {
  if (!commitPendingManualInput(index)) return;
  const lane = state.lanes[index];
  if (laneIsReviewOnly(lane) && !laneIsReviewDqOnly(lane)) return showToast('Review mode: completed RUN is read-only'); lane.dq = true;
  if (state.phase === 'finals' && recordFinalDQ(index)) return;
  recalculateLanePenalty(index);
}
// The race log is intentionally consulted only when a judge undoes a mistaken
// DQ. The previous non-DQ result must survive that correction and be restored.
function clearFinalDQ(index) {
  const lane = state.lanes[index];
  if (laneIsReviewOnly(lane) && !laneIsReviewDqOnly(lane)) return showToast('Review mode: completed RUN is read-only'); const category = categoryState(state.selectedFinalCategory); const match = category.bracket?.matches?.find((item) => item.id === category.selectedMatchId); if (!lane?.athleteId || !match) return;
  const raceIndex = Number.isInteger(category.selectedRaceIndex) ? category.selectedRaceIndex : finalRaceForAthlete(match, lane.athleteId); const side = match.athlete1 === lane.athleteId ? 'time1' : 'time2'; const penaltyKey = side === 'time1' ? 'penalty1' : 'penalty2'; const sourceKey = side === 'time1' ? 'source1' : 'source2'; const race = ensureMatchRaces(match)[raceIndex]; const previous = [...(state.raceLog || [])].reverse().find((entry) => entry.phase === 'finals' && entry.categoryId === state.selectedFinalCategory && entry.matchId === match.id && entry.raceIndex === raceIndex && entry.athleteId === lane.athleteId && !entry.dq && Number.isFinite(entry.rawTime));
  lane.dq = false; lane.penalties = 0; lane.pendingFinalResult = null;
  if (previous) { const penalties = Number(previous.penalties || 0); race[side] = Number.isFinite(previous.adjustedTime) ? previous.adjustedTime : Number((previous.rawTime + penalties * 0.2).toFixed(3)); race[penaltyKey] = penalties; race[side === 'time1' ? 'falseStarts1' : 'falseStarts2'] = Number(previous.falseStarts || 0); race[sourceKey] = previous.source || 'manual'; lane.finalRawTime = previous.rawTime; lane.penalties = penalties; lane.time = race[side]; } else { race[side] = null; race[penaltyKey] = 0; race[side === 'time1' ? 'falseStarts1' : 'falseStarts2'] = 0; race[sourceKey] = null; lane.finalRawTime = null; lane.time = null; }
  appendRaceLog({ phase: 'finals', raceKey: `finals|${state.selectedFinalCategory}|${match.id}|${raceIndex}|${lane.athleteId}`, categoryId: state.selectedFinalCategory, athleteId: lane.athleteId, matchId: match.id, raceIndex, rawTime: previous?.rawTime ?? null, adjustedTime: previous?.adjustedTime ?? null, penalties: previous?.penalties || 0, falseStarts: previous?.falseStarts || 0, dq: false, source: 'manual-dq-clear' });
  resolveMatch(state.selectedFinalCategory, match.id); persist(); renderAll();
}
function recordFalseStartEvent(index) {
  const lane = state.lanes[index];
  if (!lane?.athleteId) return;
  if (state.phase === 'qualification') {
    const category = categoryState(lane.categoryId);
    appendRaceLog({ phase: 'qualification', raceKey: `qualification|${lane.categoryId}|${lane.athleteId}|${category.attempt}|false-start-${lane.falseStarts}-${Date.now()}`, categoryId: lane.categoryId, athleteId: lane.athleteId, attempt: category.attempt, rawTime: null, adjustedTime: null, penalties: 0, falseStarts: lane.falseStarts || 0, dq: Boolean(lane.dq), source: 'false-start' });
    return;
  }
  const category = categoryState(state.selectedFinalCategory);
  const match = category.bracket?.matches?.find((item) => item.id === category.selectedMatchId);
  if (!match) return;
  appendRaceLog({ phase: 'finals', raceKey: `finals|${state.selectedFinalCategory}|${match.id}|${category.selectedRaceIndex}|${lane.athleteId}|false-start-${lane.falseStarts}-${Date.now()}`, categoryId: state.selectedFinalCategory, athleteId: lane.athleteId, matchId: match.id, raceIndex: category.selectedRaceIndex, rawTime: null, adjustedTime: null, penalties: 0, falseStarts: lane.falseStarts || 0, dq: Boolean(lane.dq), source: 'false-start' });
}
function captureFalseStartRestore(lane) { return { time: lane.time, finalRawTime: lane.finalRawTime, demoRawTime: lane.demoRawTime, pendingResult: lane.pendingResult ? { ...lane.pendingResult } : null, pendingFinalResult: lane.pendingFinalResult ? { ...lane.pendingFinalResult } : null, penalties: lane.penalties, dq: lane.dq, dqResultTime: lane.dqResultTime, falseStarts: lane.falseStarts }; }
function restoreFalseStartState(lane) { const restore = lane.falseStartRestore; if (!restore) return; lane.time = restore.time; lane.finalRawTime = restore.finalRawTime; lane.demoRawTime = restore.demoRawTime; lane.pendingResult = restore.pendingResult ? { ...restore.pendingResult } : null; lane.pendingFinalResult = restore.pendingFinalResult ? { ...restore.pendingFinalResult } : null; lane.penalties = restore.penalties; lane.dq = restore.dq; lane.dqResultTime = restore.dqResultTime; lane.falseStarts = restore.falseStarts; lane.running = false; lane.startedAt = null; lane.falseStartRestore = null; }
function handleFalseStart(index, number) {
  const lane = state.lanes[index];
  if (laneIsReviewOnly(lane)) return showToast('Review mode: completed RUN is read-only');
  if (!lane?.athleteId) return;
  if (number === 1 && lane.falseStarts === 1) { if (state.phase === 'finals') state.lanes.forEach((item) => restoreFalseStartState(item)); else restoreFalseStartState(lane); lane.falseStarts = 0; recordFalseStartEvent(index); persist(); renderAll(); return; }
  if (number === 2 && lane.falseStarts === 2) { if (state.phase === 'finals') state.lanes.forEach((item) => restoreFalseStartState(item)); else restoreFalseStartState(lane); lane.falseStarts = 1; lane.dq = false; recordFalseStartEvent(index); persist(); renderAll(); return; }
  if (lane.pendingResult) return;
  const timerWasRunning = state.phase === 'finals' ? state.lanes.some((item) => item.running) : Boolean(lane.running);
  if (state.phase === 'finals') {
    state.lanes.forEach((item) => { if (!item.falseStartRestore) item.falseStartRestore = captureFalseStartRestore(item); });
    state.lanes.forEach((item) => {
      item.running = false;
      item.startedAt = null;
      item.time = 0;
      item.finalRawTime = null;
      item.pendingFinalResult = null;
    });
    if (!state.lanes.some((item) => item.running)) clearInterval(timerHandle);
  } else if (lane.running) {
    if (!lane.falseStartRestore) lane.falseStartRestore = captureFalseStartRestore(lane);
    lane.running = false;
    lane.startedAt = null;
    lane.time = 0;
  } else {
    if (!lane.falseStartRestore) lane.falseStartRestore = captureFalseStartRestore(lane);
  }
  if (timerWasRunning) sendBleCommand('reset');
  if (lane.falseStarts === 0) {
    lane.falseStarts = 1; recordFalseStartEvent(index); persist(); renderLanes(); return;
  }
  lane.falseStarts = 2; lane.running = false; lane.startedAt = null; lane.time = null; lane.penalties = 0; lane.dq = true;
  recordFalseStartEvent(index);
  if (state.phase === 'finals') { const category = categoryState(state.selectedFinalCategory); lane.pendingFinalResult = { categoryId: state.selectedFinalCategory, matchId: category.selectedMatchId, raceIndex: category.selectedRaceIndex, athleteId: lane.athleteId, rawTime: null, adjustedTime: null, penalties: 0, falseStarts: 2, dq: true, source: 'false-start' }; commitFinalLaneResult(index); persist(); renderAll(); return; }
  const category = categoryState(lane.categoryId);
  lane.pendingResult = { categoryId: lane.categoryId, attempt: category.attempt, rawTime: 0, adjustedTime: 0, penalties: 0, dq: true, source: 'false-start' };
  persist(); renderLanes();
}
function triggerFalseStart(button) {
  const index = Number(button.dataset.falseStart);
  const lane = state.lanes[index];
  const number = Number(button.dataset.fsNumber);
  if ((number === 1 && lane.falseStarts <= 1) || (number === 2 && lane.falseStarts >= 1)) handleFalseStart(index, number);
}
function handleFalseStartClick(event) {
  if (performance.now() - falseStartPointerHandledAt < 500) { event.preventDefault(); return; }
  event.preventDefault();
  triggerFalseStart(event.currentTarget);
}
function handleFalseStartPointerDown(event) {
  if (event.button !== undefined && event.button !== 0) return;
  event.preventDefault();
  falseStartPointerHandledAt = performance.now();
  triggerFalseStart(event.currentTarget);
}
function promoteNextAthlete(index) {
  const lane = state.lanes[index];
  const previousAthleteId = lane.athleteId;
  const attemptBefore = lane.categoryId ? categoryState(lane.categoryId).attempt : null;
  commitLaneResult(index);
  if (lane.categoryId && categoryState(lane.categoryId).attempt !== attemptBefore) {
    persist();
    renderAll();
    return;
  }
  lane.queueHistory = Array.isArray(lane.queueHistory) ? lane.queueHistory : [];
  const attempt = lane.categoryId ? categoryState(lane.categoryId).attempt : null;
  const recorded = previousAthleteId && Number.isInteger(attempt) && hasRecordedResult(lane.categoryId, previousAthleteId, attempt);
  if (previousAthleteId) {
    lane.queueHistory.push(previousAthleteId);
    lane.queueFalseStarts ||= {};
    lane.queueFalseStarts[previousAthleteId] = lane.falseStarts || 0;
  }
  const next = nextAthleteForLane(index, !recorded);
  if (!next) { lane.athleteId = null; lane.time = null; lane.dqResultTime = null; lane.penalties = 0; lane.dq = false; lane.falseStarts = 0; lane.running = false; lane.startedAt = null; lane.error = null; persist(); renderAll(); return showToast('Результат сохранён'); }
  lane.athleteId = next.id;
  lane.time = null; lane.dqResultTime = null; lane.penalties = 0; lane.dq = false; lane.falseStarts = 0; lane.running = false; lane.startedAt = null; lane.error = null;
  persist(); renderAll();
}
function promotePreviousAthlete(index) {
  const lane = state.lanes[index];
  const attempt = lane?.categoryId ? categoryState(lane.categoryId).attempt : null;
  commitLaneResult(index);
  lane.queueHistory = Array.isArray(lane.queueHistory) ? lane.queueHistory : [];
  let previousId = null;
  while (lane.queueHistory.length) {
    const candidateId = lane.queueHistory.pop();
    if (!Number.isInteger(attempt) || !hasRecordedResult(lane.categoryId, candidateId, attempt)) { previousId = candidateId; break; }
  }
  if (!previousId) { persist(); renderAll(); return; }
  lane.athleteId = previousId;
  const restoredFalseStarts = Number(lane.queueFalseStarts?.[previousId] || 0);
  lane.time = restoredFalseStarts > 0 && restoredFalseStarts < 2 ? 0 : null; lane.dqResultTime = null; lane.penalties = restoredFalseStarts >= 2 ? 5 : 0; lane.dq = restoredFalseStarts >= 2; lane.falseStarts = Math.min(2, restoredFalseStarts); lane.running = false; lane.startedAt = null; lane.error = null;
  persist(); renderAll();
}
function resultCell(categoryId, athleteId, attempt) {
  const value = getTime(categoryId, athleteId, attempt);
  return isQualificationDQ(categoryId, athleteId, attempt) ? 'DQ' : Number.isFinite(value) ? formatClock(value) : '—';
}
function finalWinsForAthlete(athleteId) { if (state.phase !== 'finals' || !state.selectedFinalCategory) return 0; const category = categoryState(state.selectedFinalCategory); const match = category.bracket?.matches?.find((item) => item.id === category.selectedMatchId); if (!match || !athleteId || ![match.athlete1, match.athlete2].includes(athleteId)) return 0; return ensureMatchRaces(match).reduce((wins, _, index) => { const stored1 = finalRaceStoredValue(state.selectedFinalCategory, match, index, match.athlete1); const stored2 = finalRaceStoredValue(state.selectedFinalCategory, match, index, match.athlete2); if ((stored1.value === null || stored1.value === undefined) && !stored1.falseStarts && (stored2.value === null || stored2.value === undefined) && !stored2.falseStarts) return wins; return wins + (finalRaceWinner({ time1: stored1.value, time2: stored2.value, falseStarts1: stored1.falseStarts, falseStarts2: stored2.falseStarts }, match.athlete1, match.athlete2) === athleteId ? 1 : 0); }, 0); }
function waitingListHtml(lane, index) {
  const athletes = lane.categoryId ? qualificationOrder(lane.categoryId, categoryState(lane.categoryId).attempt) : [];
  const attempt = categoryState(lane.categoryId).attempt;
  return athletes.length ? athletes.map((athlete, position) => { const completedAttempt = hasRecordedResult(lane.categoryId, athlete.id, attempt); const currentAthlete = lane.athleteId === athlete.id; return `<div class="queue-result-row ${completedAttempt ? 'attempt-complete ' : ''}${currentAthlete ? 'lane-current-athlete' : ''}"><span class="queue-result-number">${athletes.length - position}</span><span>${escapeHtml(athlete.name)}</span><span>${escapeHtml(formatBirthDate(athlete.birthDate, athlete.age))}</span><span>${escapeHtml(athlete.region || athlete.city || '—')}</span><span class="queue-result-value">${resultCell(lane.categoryId, athlete.id, 1)}</span><span class="queue-result-value">${resultCell(lane.categoryId, athlete.id, 2)}</span><strong class="queue-result-value">${formatBestTime(bestTime(lane.categoryId, athlete.id))}</strong></div>`; }).join('') : '<div class="queue-result-empty">Нет спортсменов в списке</div>';
}
const QUEUE_WIDTHS_KEY = 'rm-studio-queue-column-widths-v6';
const queueResizeLimits = { athlete: [150, 255], region: [70, 220] };
let activeQueueResize = null;
let queueDobObserver = null;
function queueColumnWidths() { try { const saved = JSON.parse(localStorage.getItem(QUEUE_WIDTHS_KEY) || '{}'); return Object.fromEntries(['athlete', 'region'].filter((column) => Number.isFinite(saved[column])).map((column) => [column, saved[column]])); } catch { return {}; } }
function syncQueueColumnCompression() { const saved = queueColumnWidths(); $$('.lane-waiting').forEach((waiting) => { const header = waiting.querySelector('.queue-result-header'); if (!header) return; const style = getComputedStyle(header); const padding = Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight); const gap = Number.parseFloat(style.columnGap) || 0; const available = Math.max(0, waiting.clientWidth - padding - gap * 6); let number = 28; let athlete = Number.isFinite(saved.athlete) ? saved.athlete : 255; let dob = 40; let region = Number.isFinite(saved.region) ? saved.region : 94; let tt1 = 64; let tt2 = 64; let best = 70; let deficit = Math.max(0, number + athlete + dob + region + tt1 + tt2 + best - available); const shrink = (value, minimum) => { const amount = Math.min(deficit, value - minimum); deficit -= amount; return value - amount; }; number = shrink(number, 22); tt1 = shrink(tt1, 60); tt2 = shrink(tt2, 60); best = shrink(best, 64); dob = shrink(dob, 0); region = shrink(region, 70); athlete = shrink(athlete, 150); if (!deficit) dob += Math.max(0, available - (number + athlete + region + tt1 + tt2 + best + dob)); waiting.style.setProperty('--queue-number-width', `${number}px`); waiting.style.setProperty('--queue-athlete-width', `${athlete}px`); waiting.style.setProperty('--queue-dob-width', `${dob}px`); waiting.style.setProperty('--queue-region-width', `${region}px`); waiting.style.setProperty('--queue-tt1-width', `${tt1}px`); waiting.style.setProperty('--queue-tt2-width', `${tt2}px`); waiting.style.setProperty('--queue-best-width', `${best}px`); waiting.classList.toggle('queue-hide-dob', dob < 40); }); }
function applyQueueColumnWidths() { const widths = queueColumnWidths(); $$('.lane-waiting').forEach((waiting) => Object.entries(widths).forEach(([column, width]) => { if (Number.isFinite(width)) waiting.style.setProperty(`--queue-${column}-width`, `${width}px`); })); syncQueueColumnCompression(); if (!queueDobObserver && window.ResizeObserver) queueDobObserver = new ResizeObserver(syncQueueColumnCompression); if (queueDobObserver) $$('.lane-waiting').forEach((waiting) => queueDobObserver.observe(waiting)); }
function updateQueueResizeLabels() { const widths = queueColumnWidths(); $$('.queue-resize-handle').forEach((handle) => { const column = handle.dataset.queueResize; if (!Number.isFinite(widths[column])) return; handle.title = `${column.toUpperCase()}: ${Math.round(widths[column])} px`; }); }
function finishQueueResize() {
  if (!activeQueueResize) return;
  const widths = queueColumnWidths();
  localStorage.setItem(QUEUE_WIDTHS_KEY, JSON.stringify(widths));
  updateQueueResizeLabels();
  const boundary = activeQueueResize.handle && activeQueueResize.waiting ? activeQueueResize.handle.getBoundingClientRect().left - activeQueueResize.waiting.getBoundingClientRect().left : null;
  const message = ['athlete', 'region'].filter((column) => Number.isFinite(widths[column])).map((column) => `${column.toUpperCase()} ${Math.round(widths[column])}px`).join(' · ');
  showToast(`Column widths: ${message}${Number.isFinite(boundary) ? ` · separator X ${Math.round(boundary)}px` : ''}`);
  activeQueueResize = null;
  document.body.classList.remove('resizing-queue-columns');
}
function wireQueueResizers() {
  if (document.body.dataset.queueResizersWired) return;
  document.body.dataset.queueResizersWired = 'true';
  document.addEventListener('pointerdown', (event) => {
    const handle = event.target.closest('.queue-resize-handle');
    if (!handle) return;
    const header = handle.closest('.queue-result-header');
    const waiting = handle.closest('.lane-waiting');
    const column = handle.dataset.queueResize;
    const handleIndex = Number(handle.dataset.queueColumnIndex);
    const cell = header?.children[handleIndex];
    const targetCell = column === 'region' ? header?.children[3] : cell;
    if (!header || !waiting || !targetCell || !queueResizeLimits[column]) return;
    event.preventDefault();
    activeQueueResize = {
      column,
      startX: event.clientX,
      startLeftWidth: targetCell.getBoundingClientRect().width,
      boundaryMode: column === 'region' ? 'region-start' : 'column-end',
      waiting,
      handle
    };
    document.body.classList.add('resizing-queue-columns');
  });
  document.addEventListener('pointermove', (event) => {
    if (!activeQueueResize) return;
    const column = activeQueueResize.column;
    const [leftMin, leftMax] = queueResizeLimits[column];
    const delta = event.clientX - activeQueueResize.startX;
    let leftWidth = activeQueueResize.boundaryMode === 'region-start'
      ? activeQueueResize.startLeftWidth - delta
      : activeQueueResize.startLeftWidth + delta;
    leftWidth = Math.max(leftMin, Math.min(leftMax, leftWidth));
    const widths = queueColumnWidths();
    widths[column] = leftWidth;
    localStorage.setItem(QUEUE_WIDTHS_KEY, JSON.stringify(widths));
    applyQueueColumnWidths();
    updateQueueResizeLabels();
  });
  document.addEventListener('pointerup', finishQueueResize);
  document.addEventListener('pointercancel', finishQueueResize);
}
function shouldUseNumericPad() {
  const userAgent = navigator.userAgent || '';
  const isMobileUserAgent = /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent);
  const isDesktopModeIpad = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return isMobileUserAgent || isDesktopModeIpad;
}

function isAppleMobilePlatform() {
  const userAgent = navigator.userAgent || '';
  return /iPhone|iPad|iPod/i.test(userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

let activeNumericInput = null;
let numericPadWired = false;
let pendingManualOverwrite = null;

function setManualTimeDigits(input, digits) {
  const clean = String(digits || '').replace(/\D/g, '').slice(0, 5);
  input.dataset.rawDigits = clean;
  input.value = clean.length > 4 ? `${clean.slice(0, -3)}.${clean.slice(-3)}` : clean ? `${clean[0]}.${clean.slice(1)}` : '';
}

function closeNumericPad() {
  const input = activeNumericInput;
  activeNumericInput = null;
  $('#numericKeypad')?.classList.add('hidden');
  if (input?.matches('[data-manual-time]') && !String(input.dataset.rawDigits || '')) input.blur();
}

function manualOverwriteExists(index) {
  const lane = state.lanes[index];
  if (!lane?.athleteId) return false;
  if (state.phase === 'qualification') {
    const category = categoryState(lane.categoryId);
    return category.attempt <= 2 && hasRecordedResult(lane.categoryId, lane.athleteId, category.attempt);
  }
  const category = categoryState(state.selectedFinalCategory);
  const match = category.bracket?.matches?.find((item) => item.id === category.selectedMatchId);
  const race = match && ensureMatchRaces(match)[category.selectedRaceIndex];
  const side = match?.athlete1 === lane.athleteId ? 'time1' : match?.athlete2 === lane.athleteId ? 'time2' : null;
  return Boolean(race && side && race[side] !== null && race[side] !== undefined);
}

function clearManualOverwriteInput() {
  const input = pendingManualOverwrite?.input;
  if (input) { input.dataset.rawDigits = ''; input.value = ''; }
}

function closeManualOverwrite() {
  clearManualOverwriteInput();
  pendingManualOverwrite = null;
  $('#manualOverwriteConfirmTitle').textContent = 'Перезапись результата';
  $('#manualOverwriteYes').textContent = 'Да';
  $('#manualOverwriteConfirm')?.classList.add('hidden');
}

function requestManualOverwrite(index, time, input) {
  pendingManualOverwrite = { index, time, input };
  const athlete = athleteById(state.lanes[index]?.athleteId)?.name || 'спортсмена';
  const title = $('#manualOverwriteConfirmTitle'); const text = $('#manualOverwriteConfirmText'); const confirmButton = $('#manualOverwriteYes');
  if (title) title.textContent = 'Перезапись результата';
  if (text) text.textContent = `Результат ${athlete} уже введён. Перезаписать?`;
  if (confirmButton) confirmButton.textContent = 'Да';
  closeNumericPad();
  $('#manualOverwriteConfirm')?.classList.remove('hidden');
}
function requestManualDelete(index, input) {
  pendingManualOverwrite = { index, input, action: 'delete' };
  const athlete = athleteById(state.lanes[index]?.athleteId)?.name || 'спортсмена';
  const title = $('#manualOverwriteConfirmTitle'); const text = $('#manualOverwriteConfirmText'); const confirmButton = $('#manualOverwriteYes');
  if (title) title.textContent = 'Удаление результата';
  if (text) text.textContent = `Результат ${athlete} уже введён. Удалить?`;
  if (confirmButton) confirmButton.textContent = 'Удалить';
  closeNumericPad();
  $('#manualOverwriteConfirm')?.classList.remove('hidden');
}

function confirmManualOverwrite() {
  const pending = pendingManualOverwrite;
  if (!pending) return;
  const input = pending.input;
  pendingManualOverwrite = null;
  $('#manualOverwriteConfirm')?.classList.add('hidden');
  if (pending.action === 'delete') resetLaneFromManualInput(pending.index, input);
  else applyLaneResult(pending.index, pending.time, 'manual', true);
  if (input) { input.dataset.rawDigits = ''; input.value = ''; }
}

function openNumericPad(input) {
  if (!shouldUseNumericPad()) return;
  activeNumericInput = input;
  const pad = $('#numericKeypad');
  if (!pad) return;
  $('#numericKeypadLabel').textContent = input.matches('[data-lane-penalties]') ? 'Штраф' : 'Время';
  pad.classList.toggle('penalty-mode', input.matches('[data-lane-penalties]'));
  pad.style.left = '0px';
  pad.style.top = '0px';
  pad.style.right = 'auto';
  pad.style.bottom = 'auto';
  pad.classList.remove('hidden');
  input.focus({ preventScroll: true });
  const rect = input.getBoundingClientRect();
  const gap = 8;
  const margin = 12;
  const keypadWidth = pad.offsetWidth;
  const keypadHeight = pad.offsetHeight;
  const left = Math.max(margin, Math.min(rect.left, window.innerWidth - keypadWidth - margin));
  const below = rect.bottom + gap;
  const top = below + keypadHeight <= window.innerHeight - margin
    ? below
    : Math.max(margin, rect.top - keypadHeight - gap);
  pad.style.left = `${left}px`;
  pad.style.top = `${top}px`;
}

function handleNumericPadKey(key) {
  const input = activeNumericInput;
  if (!input) return;
  if (key === 'done') {
    if (input.matches('[data-manual-time]')) {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    } else {
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.blur();
    }
    closeNumericPad();
    return;
  }
  if (input.matches('[data-manual-time]')) {
    const digits = input.dataset.rawDigits || '';
    setManualTimeDigits(input, key === 'backspace' ? digits.slice(0, -1) : `${digits}${key}`);
  } else {
    const digits = (input.value || '').replace(/\D/g, '');
    const nextDigits = (key === 'backspace' ? digits.slice(0, -1) : `${digits}${key}`).replace(/^0+/, '').slice(0, 2);
    input.value = nextDigits || '0';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

function wireNumericPad() {
  if (numericPadWired) return;
  numericPadWired = true;
  $('#numericKeypad')?.addEventListener('pointerdown', (event) => event.preventDefault());
  $$('[data-numeric-key]').forEach((button) => button.addEventListener('click', () => handleNumericPadKey(button.dataset.numericKey)));
}

function displayTimerValue(lane, now) {
  if (lane.error) return 'ERR';
  if (lane.dq) return '--';
  const elapsed = lane.running && Number.isFinite(lane.startedAt) ? (now - lane.startedAt) / 1000 : lane.time;
  return formatTimerDisplay(elapsed);
}
function renderDisplayLanes() {
  const host = $('#laneCards');
  if (!host) return;
  const now = Date.now();
  host.className = 'display-lane-grid';
  host.innerHTML = state.lanes.slice(0, 2).map((lane, index) => {
    const athlete = athleteById(lane.athleteId);
    const timerError = Boolean(lane.error);
    const penaltyValue = lane.penalties >= 5 ? lane.penalties : lane.dq ? 'DQ' : lane.penalties;
    return `<article class="display-lane-card"><div class="display-lane-head"><span>LANE ${index + 1}</span><span>${lane.running ? 'RUNNING' : lane.dq ? 'DQ' : 'READY'}</span></div><div class="display-athlete">${escapeHtml(athlete?.name || '—')}</div><div class="display-timer-row"><div class="lane-timer-block${timerError ? ' timer-error' : ''}"><strong class="lane-time">${displayTimerValue(lane, now)}</strong></div><div class="display-penalty"><span>ШТРАФЫ</span><strong>${penaltyValue}</strong></div></div></article>`;
  }).join('');
  fitTimerFonts();
}
function timerStatusForLane(index) {
  const lane = state.lanes[index];
  const timerDisabled = modeIsSynchronized() && currentModeDisabled();
  const timerError = Boolean(lane?.error) || (ble.connected && Boolean(bleState.errors[index + 1]));
  if (timerError) return 'error';
  if (timerDisabled) return 'disabled';
  if (modeIsSynchronized()) return 'ready';
  return 'neutral';
}
let publishedTimerStatuses = '';
function publishTimerStatuses() {
  const statuses = state.lanes.slice(0, 2).map((_, index) => timerStatusForLane(index));
  const snapshot = JSON.stringify({ phase: state.phase, statuses });
  if (snapshot === publishedTimerStatuses) return;
  publishedTimerStatuses = snapshot;
  state.timerStatuses = statuses;
  persist();
}
function renderLanes() {
  if (isDisplayMode) return renderDisplayLanes();
  wireNumericPad();
  publishTimerStatuses();
  const numericInputMode = shouldUseNumericPad() ? 'inputmode=\"none\" readonly' : 'inputmode=\"numeric\"';
  const now = Date.now();
  const existingFinalsPanel = $('#finalsPanel'); const laneCardsHost = $('#laneCards'); if (existingFinalsPanel && laneCardsHost && existingFinalsPanel.parentElement === laneCardsHost) document.querySelector('.main-content')?.append(existingFinalsPanel);
  $('#laneCards').innerHTML = state.lanes.map((lane, index) => {
    const runningTime = lane.running && Number.isFinite(lane.startedAt) ? (now - lane.startedAt) / 1000 : lane.time; const dqDisplayTime = Number.isFinite(lane.historyDqTime) ? lane.historyDqTime : Number.isFinite(lane.dqResultTime) ? lane.dqResultTime : Number.isFinite(lane.pendingResult?.rawTime) ? lane.pendingResult.rawTime : Number.isFinite(lane.pendingFinalResult?.rawTime) ? lane.pendingFinalResult.rawTime : null; const displayTime = lane.error ? 'ERR' : lane.dq ? (Number.isFinite(dqDisplayTime) ? formatTimerDisplay(dqDisplayTime) : '--') : formatTimerDisplay(runningTime); const nextAthlete = nextAthleteForLane(index); const nextCandidates = nextAthlete ? [nextAthlete] : []; const crownCount = finalWinsForAthlete(lane.athleteId); const crowns = crownCount ? `<span class="lane-win-crowns" aria-label="Duel wins: ${crownCount}">${'♛ '.repeat(crownCount).trim()}</span>` : ''; const timerState = timerStatusForLane(index); const timerDisabled = timerState === 'disabled'; const timerError = timerState === 'error'; const timerReady = timerState === 'ready'; const timerStatus = `${timerReady ? ' timer-ready' : ''}${timerDisabled ? ' timer-disabled' : ''}${timerError ? ' timer-error' : ''}`; const timerLabel = timerError ? `ERROR LANE ${index + 1}` : timerDisabled ? 'DISABLED' : timerReady ? 'READY' : '';
    return `<div class="lane-card-wrap"><article class="lane-card ${lane.running ? 'active' : ''} ${Number.isFinite(lane.time) && !lane.running ? 'finished' : ''} ${lane.dq ? 'dq' : ''}${laneIsReviewOnly(lane) ? ' review-only' : ''}"><div class="lane-top lane-group-toggle"><span class="lane-number">LANE ${index + 1}</span></div>${laneCategoryPicker(lane, index)}<div class="lane-athlete-name"><span class="lane-athlete-label">${escapeHtml(athleteById(lane.athleteId)?.name || 'Next skater')}</span></div><div class="lane-fs-controls"><button type="button" class="fs-button ${lane.falseStarts >= 1 ? 'active' : ''}" data-false-start="${index}" data-fs-number="1"${laneIsReviewOnly(lane) ? ' disabled' : ''}>FS</button><button type="button" class="fs-button ${lane.falseStarts >= 2 ? 'active' : ''}" data-false-start="${index}" data-fs-number="2"${laneIsReviewOnly(lane) ? ' disabled' : ''}>FS</button></div><div class="lane-timer-cluster"><div class="lane-timer-row"><div class="lane-timer-block${timerStatus}" title="${timerError ? escapeHtml(bleState.errors[index + 1]) : timerDisabled ? `${modeDisabledLabel()} = true` : ''}">${timerLabel ? `<span class="timer-state-label">${timerLabel}</span>` : ''}${crowns}<strong class="lane-time">${displayTime}</strong></div><div class="penalty-panel"><input data-lane-penalties="${index}" type="text" pattern="[0-9]*" autocomplete="off" ${numericInputMode} maxlength="2" max="25" value="${lane.penalties}" aria-label="Penalties lane ${index + 1}"${laneIsReviewOnly(lane) ? ' disabled' : ''} /></div></div></div><div class="lane-next-row"><button data-promote-prev="${index}" class="queue-arrow queue-arrow-prev" ${lane.queueHistory?.length ? '' : 'disabled'} aria-label="Previous skater">←</button><button data-promote-next="${index}" class="next-athlete-trigger" ${nextCandidates.length || lane.pendingResult ? '' : 'disabled'}><span>${nextCandidates.length ? 'NEXT' : lane.pendingResult ? 'SAVE' : 'NO NEXT'}</span><strong>${escapeHtml(nextAthlete?.name || (lane.pendingResult ? 'record result' : ''))}</strong><b>${nextCandidates.length ? '→' : lane.pendingResult ? '✓' : ''}</b></button><div class="manual-result"><input data-manual-time="${index}" type="text" pattern="[0-9]*" autocomplete="off" ${numericInputMode} readonly maxlength="6" placeholder="---" aria-label="Manual time lane ${index + 1}" /></div><div class="penalty-quick-controls"><div class="penalty-quick-row">${[1, 2, 3, 4].map((value) => `<button type="button" class="${lane.penalties === value && !lane.dq ? 'active' : ''}" data-quick-penalty="${index}" data-penalty-value="${value}"${laneIsReviewOnly(lane) ? ' disabled' : ''}>${value}</button>`).join('')}</div><button type="button" class="penalty-dq ${lane.dq ? 'active' : ''}" data-lane-dq="${index}"${laneIsReviewOnly(lane) && !laneIsReviewDqOnly(lane) ? ' disabled' : ''}>DQ</button></div></div></article><section class="lane-waiting"><div class="queue-result-header"><span>№</span><span data-queue-column="athlete">ATHLETE<i class="queue-resize-handle" data-queue-resize="athlete" data-queue-column-index="1" aria-label="Resize ATHLETE column"></i></span><span data-queue-column="dob">DOB<i class="queue-resize-handle" data-queue-resize="region" data-queue-column-index="2" aria-label="Resize REGION boundary"></i></span><span data-queue-column="region">REGION</span><span>TT1</span><span>TT2</span><span>BEST TT</span></div><div class="waiting-list">${waitingListHtml(lane, index)}</div></section></div>`;
  }).join('');
  fitTimerFonts();
  applyQueueColumnWidths(); updateQueueResizeLabels();
  $$('[data-lane-tab]').forEach((button) => button.addEventListener('click', () => setLaneCategory(Number(button.dataset.laneTab), button.dataset.categoryId)));
  $$('[data-promote-next]').forEach((button) => button.addEventListener('click', () => promoteNextAthlete(Number(button.dataset.promoteNext))));
  $$('[data-promote-prev]').forEach((button) => button.addEventListener('click', () => promotePreviousAthlete(Number(button.dataset.promotePrev))));
  $$('[data-lane-penalties]').forEach((input) => { input.addEventListener('click', (event) => { if (!shouldUseNumericPad()) return; event.preventDefault(); openNumericPad(input); }); input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 2) || '0'; }); input.addEventListener('change', () => { input.value = input.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 2) || '0'; const index = Number(input.dataset.lanePenalties); setLanePenalties(index, input.value); }); });
  $$('[data-quick-penalty]').forEach((button) => button.addEventListener('click', () => { const index = Number(button.dataset.quickPenalty); const lane = state.lanes[index]; const value = Number(button.dataset.penaltyValue); setLanePenalties(index, lane.penalties === value && !lane.dq ? 0 : value); }));
  $$('[data-lane-dq]').forEach((button) => button.addEventListener('click', () => { const index = Number(button.dataset.laneDq); const lane = state.lanes[index]; if (state.phase === 'finals') { if (!lane.athleteId) { lane.dq = !lane.dq; recalculateLanePenalty(index); return; } if (lane.dq) clearFinalDQ(index); else setLaneDQ(index); return; } if (lane.dq) { lane.dq = false; recalculateLanePenalty(index); } else setLaneDQ(index); }));
  $$('[data-false-start]').forEach((button) => { button.addEventListener('pointerdown', handleFalseStartPointerDown); button.addEventListener('click', handleFalseStartClick); });
  $$('[data-manual-time]').forEach((input) => { input.dataset.rawDigits = ''; const setDigits = (digits) => setManualTimeDigits(input, digits); input.addEventListener('focus', () => setDigits('')); input.addEventListener('click', (event) => { if (!shouldUseNumericPad()) return; event.preventDefault(); openNumericPad(input); }); input.addEventListener('input', () => setDigits(input.value)); input.addEventListener('keydown', (event) => { if (event.key === 'Enter') { const digits = input.dataset.rawDigits || ''; const index = Number(input.dataset.manualTime); if (digits && /^0+$/.test(digits)) { if (manualOverwriteExists(index)) { requestManualDelete(index, input); return; } resetLaneFromManualInput(index, input); return; } if (digits.length < 4) return; const time = Number(`${digits.slice(0, -3)}.${digits.slice(-3)}`); if (!Number.isFinite(time) || time < 0.001 || time > 59.999) return; applyLaneResult(index, time, 'manual'); setDigits(''); return; } if (/^\d$/.test(event.key)) { event.preventDefault(); setDigits(`${input.dataset.rawDigits || ''}${event.key}`); return; } if (event.key === 'Backspace' || event.key === 'Delete') { event.preventDefault(); setDigits((input.dataset.rawDigits || '').slice(0, -1)); return; } if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) event.preventDefault(); }); });
}
function renderGlobalQueue() { const lanes = state.lanes.map((lane, index) => { const category = categoryById(lane.categoryId); const next = lane.athleteId ? athleteById(lane.athleteId) : pendingForCategory(lane.categoryId, index)[0]; return `<div class="queue-lane"><span class="queue-lane-number">0${index + 1}</span><div><strong>${escapeHtml(category.label)}</strong><span>${next ? `at start · ${escapeHtml(next.name)}` : 'no skater at start'}</span></div><b>${categoryState(lane.categoryId).attempt > 2 ? 'KO' : `TT${categoryState(lane.categoryId).attempt}`}</b></div>`; }).join(''); const nextCategories = activeCategoryIds().filter((id) => !state.lanes.some((lane) => lane.categoryId === id)).slice(0, 4).map((id) => `<div class="queue-next"><span>next category</span><strong>${escapeHtml(categoryById(id).label)}</strong><button data-queue-category="${id}" class="text-button">select →</button></div>`).join(''); $('#globalQueue').innerHTML = lanes + (nextCategories || '<div class="queue-empty">All active categories are assigned to lanes.</div>'); $$('[data-queue-category]').forEach((button) => button.addEventListener('click', () => { const laneIndex = state.lanes.findIndex((lane) => categoryState(lane.categoryId).attempt > 2 || !lane.athleteId); const index = laneIndex >= 0 ? laneIndex : 0; state.lanes[index].categoryId = button.dataset.queueCategory; state.lanes[index].athleteId = null; autoAssignLanes(); persist(); renderAll(); })); }
function renderCategoryBoard() { const active = activeCategoryIds(); $('#categoryBoard').innerHTML = active.length ? active.map((id) => { const category = categoryById(id); const cat = categoryState(id); const total = athletesForCategory(id).length; const first = finishedCount(id, 1); const second = finishedCount(id, 2); const progress = cat.attempt > 2 ? 100 : Math.round(((first + second) / (total * 2)) * 100); const status = cat.attempt === 1 ? 'TT1' : cat.attempt === 2 ? 'TT2 · slowest → fastest' : 'KO ready'; return `<div class="category-row ${cat.attempt > 2 ? 'ready' : ''}"><div class="category-row-title"><strong>${escapeHtml(category.label)}</strong><span>${status}</span></div><div class="category-progress"><i><b style="width:${progress}%"></b></i><small>${first}/${total} · ${second}/${total}</small></div><select data-final-size="${id}" aria-label="KO size ${category.label}">${FINAL_SIZES.map((size) => `<option value="${size}" ${Number(cat.finalSize) === size ? 'selected' : ''}>KO size: ${size}</option>`).join('')}</select><button data-open-finals="${id}" class="text-button">${cat.attempt > 2 ? 'Open KO →' : 'Manage →'}</button></div>`; }).join('') : '<div class="queue-empty">Загрузите список спортсменов, чтобы увидеть категории.</div>'; $$('[data-final-size]').forEach((select) => select.addEventListener('change', () => { categoryState(select.dataset.finalSize).finalSize = Number(select.value); persist(); })); $$('[data-open-finals]').forEach((button) => button.addEventListener('click', () => { if (finalStageSelectionLocked()) return showToast('Нельзя переключить этап: таймер или голосовые команды активны'); state.selectedFinalCategory = button.dataset.openFinals; switchPhase('finals'); })); }

function qualifiedFinalists(categoryId) { return qualificationRanking(categoryId).filter((athlete) => Number.isFinite(bestTime(categoryId, athlete.id))); }
function availableFinalSizes(categoryId) { const count = qualifiedFinalists(categoryId).length; if (count < 2) return []; if (count < 4) return [4]; return FINAL_SIZES.filter((size) => size <= count); }
function openFinalSizeModal(categoryId) { const qualifiedCount = qualifiedFinalists(categoryId).length; const availableSizes = availableFinalSizes(categoryId); if (!availableSizes.length) return showToast('Для финальной сетки нужно минимум 2 спортсмена с результатом'); pendingFinalBracketCategoryId = categoryId; $('#finalSizeQualifiedCount').textContent = `В финал прошли: ${qualifiedCount}`; $('#finalSizeOptions').innerHTML = FINAL_SIZES.map((size) => { const participantLabel = size === 8 || size === 16 ? 'участников' : 'участника'; return `<button type="button" class="final-size-option ${size === (availableSizes.includes(Number(categoryState(categoryId).finalSize)) ? Number(categoryState(categoryId).finalSize) : availableSizes[0]) ? 'selected' : ''}" data-final-size-option="${size}"${availableSizes.includes(size) ? '' : ' disabled'}><strong>${size}</strong><span>${participantLabel}</span></button>`; }).join(''); $('#finalSizeOptions').querySelectorAll('[data-final-size-option]').forEach((button) => button.addEventListener('click', () => { $('#finalSizeOptions').querySelectorAll('[data-final-size-option]').forEach((option) => option.classList.remove('selected')); button.classList.add('selected'); })); $('#finalSizeModal').classList.remove('hidden'); }
function closeFinalSizeModal() { pendingFinalBracketCategoryId = null; $('#finalSizeModal').classList.add('hidden'); }
function confirmFinalSize() { const categoryId = pendingFinalBracketCategoryId; const size = Number($('#finalSizeOptions [data-final-size-option].selected')?.dataset.finalSizeOption); if (!categoryId || !availableFinalSizes(categoryId).includes(size)) return; const cat = categoryState(categoryId); cat.finalSize = size; cat.bracket = buildBracket(categoryId, size); cat.selectedMatchId = cat.bracket.selectedMatchId; state.lanes.forEach((lane) => { lane.categoryId = categoryId; lane.athleteId = null; lane.time = null; lane.pendingResult = null; lane.pendingFinalResult = null; lane.running = false; }); closeFinalSizeModal(); persist(); renderAll(); showToast(`Сетка ${size} участников собрана`); }
function setFinalCategory(categoryId) { if (finalStageSelectionLocked()) return showToast('Нельзя переключить этап: таймер или голосовые команды активны'); commitPendingFinalResults(); const cat = categoryState(categoryId); if (cat.attempt <= 2) return showToast('Сначала завершите обе квалификационные попытки'); state.selectedFinalCategory = categoryId; if (cat.bracket) { cat.selectedMatchId ||= cat.bracket.selectedMatchId; state.lanes = [createLane(categoryId), createLane(categoryId)]; state.phaseLanes.finals = state.lanes; persist(); renderAll(); return showToast('Готовая сетка открыта'); } if (qualifiedFinalists(categoryId).length < 2) return showToast('Для финальной сетки нужно минимум 2 спортсмена с результатом'); openFinalSizeModal(categoryId); }
function resetFinalBracket() { const categoryId = state.selectedFinalCategory; const category = categoryState(categoryId); if (!category.bracket) return showToast('Финальная сетка уже пустая'); if (!confirm(`Сбросить финальную сетку категории «${categoryById(categoryId).label}»? Квалификационные результаты сохранятся.`)) return; state.raceLog = (state.raceLog || []).filter((entry) => !(entry.phase === 'finals' && entry.categoryId === categoryId)); category.bracket = null; category.selectedMatchId = null; category.standings = []; state.lanes = [createLane(categoryId), createLane(categoryId)]; state.phaseLanes.finals = state.lanes; persist(); renderAll(); showToast('Финальная сетка и её история сброшены. Выберите плитку категории, чтобы собрать её заново.'); }
function renderFinalGroupPanel() { const host = $('#finalsGroupPanel'); if (!host) return; const finalsPanel = $('#finalsPanel'); const workspace = document.querySelector('.workspace'); if (state.phase !== 'finals') { host.classList.add('hidden'); if (finalsPanel && finalsPanel.parentElement === host) document.querySelector('.main-content')?.append(finalsPanel); return; } host.classList.remove('hidden'); if (finalsPanel && workspace && finalsPanel.parentElement !== workspace) workspace.append(finalsPanel); const active = new Set(activeCategoryIds()); const ageOrder = new Map(sortedAgeGroups().map((group, index) => [group.id, index])); const tiles = CATEGORIES.filter((category) => active.has(category.id)).sort((a, b) => ageOrder.get(a.ageId) - ageOrder.get(b.ageId) || ((a.gender === 'girls' || a.gender === 'women') ? -1 : 1) - ((b.gender === 'girls' || b.gender === 'women') ? -1 : 1)).map((category) => { const categoryData = categoryState(category.id); const completed = categoryData.attempt > 2; const bracket = categoryData.bracket; const finalRound = bracket ? Math.log2(bracket.size) - 1 : -1; const finalMatch = bracket?.matches?.find((match) => match.round === finalRound); const finalsCompleted = Boolean(finalMatch?.winnerId); const selected = state.selectedFinalCategory === category.id; const count = athletesForCategory(category.id).length; const gender = category.gender === 'merged' ? category.label : category.label.split(' · ')[1]; const age = AGE_GROUPS.find((group) => group.id === category.ageId); return `<button class="lane-tab ${selected ? 'active' : ''} ${completed ? 'completed' : ''}${finalsCompleted ? ' finals-completed' : ''}" ${completed && !finalStageSelectionLocked() ? '' : 'disabled'} data-final-category="${category.id}"><span class="lane-tab-gender">${escapeHtml(gender)}</span><span class="lane-tab-age">${escapeHtml(age?.label || category.label)}</span><small>${count}</small></button>`; }).join(''); const tileCount = Math.max(1, CATEGORIES.filter((category) => active.has(category.id)).length); host.innerHTML = `<div class="finals-group-strip"><div class="finals-group-tiles" style="grid-template-columns:repeat(${tileCount}, minmax(0, 1fr));">${tiles}</div></div>`; $$('[data-final-category]').forEach((button) => button.addEventListener('click', () => setFinalCategory(button.dataset.finalCategory))); }
function renderPanels() { $$('.phase-tab').forEach((button) => button.classList.toggle('active', button.dataset.phase === state.phase)); $('#qualificationPanel').classList.toggle('hidden', state.phase !== 'qualification'); $('#finalsPanel').classList.toggle('hidden', state.phase !== 'finals'); $('#laneCards').classList.toggle('finals-mode', state.phase === 'finals'); document.body.classList.toggle('finals-layout', state.phase === 'finals'); }
function openDisplayWindow() {
  persist();
  const url = new URL('display.html', location.href);
  const displayWindow = window.open(url.toString(), 'sst-display', 'popup=yes,width=1280,height=720');
  if (!displayWindow) showToast('Разрешите открытие всплывающих окон для табло');
}
function signalLevelForRssi(rssi) { const value = Number(rssi); if (!Number.isFinite(value)) return 0; if (value >= -55) return 4; if (value >= -67) return 3; if (value >= -80) return 2; return 1; }
function renderBle() { const online = ble.connected; const voiceToggle = $('#bleVoiceToggle'); const voiceLabel = $('#bleVoiceLabel'); if (voiceToggle) { voiceToggle.checked = Boolean(bleState.voiceMode); voiceToggle.disabled = !online || !ble.authorized; } if (voiceLabel) { voiceLabel.textContent = bleState.voiceMode ? 'ON · голосовой старт' : 'OFF · обычный старт'; voiceLabel.classList.toggle('active', Boolean(bleState.voiceMode)); } const signalFresh = online && bleState.signalAt > 0 && Date.now() - bleState.signalAt <= 3000; const signalLevel = signalFresh ? signalLevelForRssi(bleState.rssi) : 0; const reviewOnly = state.phase === 'finals' && state.lanes.length === 2 && state.lanes.every((lane) => lane.reviewOnly); const qualificationVoiceRequired = state.phase === 'qualification' && !bleState.voiceMode; const modeDisabled = currentModeDisabled(); const startDisabled = !online || !ble.authorized || reviewOnly || modeDisabled || qualificationVoiceRequired; const button = $('#bleBtn'); button.classList.toggle('connected', online); button.dataset.signalLevel = String(signalLevel); button.title = signalLevel ? `Уровень BLE: ${signalLevel}/4 (${bleState.rssi} dBm)` : (online ? 'Уровень BLE определяется…' : 'BLE отключён'); $('#bleBtnText').textContent = online ? 'BLE подключён' : 'Подключить BLE'; $('#bleDeviceMenu')?.classList.toggle('hidden', !online || $('#bleDeviceMenu')?.dataset.open !== 'true'); const future = $('#futureFunctionsBtn'); if (future) future.classList.remove('hidden'); $('#startAllBtn').disabled = startDisabled; $('#startAllBtn').title = qualificationVoiceRequired ? 'Включите голосовой режим для старта квалификации' : modeDisabled ? `${modeDisabledLabel()} = true` : ''; $('#resetAllBtn').disabled = !online || !ble.authorized; }
function renderFinals() { if (!state.selectedFinalCategory) { $('#bracketBoard').innerHTML = '<div class="bracket-empty">Выберите группу, чтобы открыть финальную сетку.</div>'; return; } const active = activeCategoryIds(); const current = active.includes(state.selectedFinalCategory) ? state.selectedFinalCategory : active.find((id) => categoryState(id).attempt > 2) || active[0] || CATEGORIES[0].id; state.selectedFinalCategory = current; renderBracket(); }
function renderAll() { renderSummary(); renderLanes(); renderFinalGroupPanel(); renderGlobalQueue(); renderCategoryBoard(); renderPanels(); renderFinals(); renderBle(); renderListsSummary(); updateViewportHeight(); }

function stopExpiredTimers() {
  let changed = false;
  state.lanes.forEach((lane) => {
    if (!lane.running || !Number.isFinite(lane.startedAt)) return;
    const elapsed = (Date.now() - lane.startedAt) / 1000;
    if (elapsed >= TIMER_LIMIT_SECONDS) {
      lane.running = false;
      lane.startedAt = null;
      lane.time = null;
      lane.error = 'ERR';
      changed = true;
    }
  });
  if (changed) persist();
  return changed;
}
function updateRunningLaneDisplays() {
  const timerElements = $$('.lane-card .lane-time');
  const now = Date.now();
  state.lanes.forEach((lane, index) => {
    if (!lane.running || !timerElements[index]) return;
    const elapsed = Number.isFinite(lane.startedAt) ? (now - lane.startedAt) / 1000 : lane.time;
    timerElements[index].textContent = formatTimerDisplay(elapsed);
  });
}
function startTicker() {
  clearInterval(timerHandle);
  timerHandle = setInterval(() => {
    const expired = stopExpiredTimers();
    if (expired) renderLanes();
    if (!state.lanes.some((lane) => lane.running)) return clearInterval(timerHandle);
    updateRunningLaneDisplays();
  }, 1000 / 30);
}
function advanceFromCompletedFinalStage() {
  if (state.phase !== 'finals') return false;
  const category = categoryState(state.selectedFinalCategory);
  const bracket = category.bracket;
  const match = bracket?.matches?.find((item) => item.id === category.selectedMatchId);
  const races = match ? ensureMatchRaces(match) : [];
  const selectedRaceIndex = Number(category.selectedRaceIndex);
  const selectedRace = Number.isInteger(selectedRaceIndex) ? races[selectedRaceIndex] : null;
  if (!match || !selectedRace || !finalRaceComplete(selectedRace)) return false;
  const nextRaceIndex = selectedRaceIndex + 1;
  if (races[nextRaceIndex]) {
    selectFinalRaceForTiming(state.selectedFinalCategory, match.id, nextRaceIndex);
    return 'advanced';
  }
  return match.winnerId ? 'completed' : false;
}

function startAllLanes() {
  if (currentModeDisabled()) return showToast(`${modeDisabledLabel()} = true`);
  const finalRunAdvance = advanceFromCompletedFinalStage();
  if (finalRunAdvance === 'completed') return showToast('Выберите сначала следующий этап');
  if (bleState.voiceMode) {
    setVoiceStartPending(true);
    sendBleCommand('start');
    return;
  }
  const demoStart = demoStartAllowed();
  let started = 0;
  state.lanes.forEach((lane, index) => {
    if (prepareLaneForStart(index) === false) return;
    if (!demoStart && !lane.athleteId) return;
    lane.running = true;
    lane.startedAt = Date.now();
    lane.time = null;
    lane.error = null;
    started += 1;
  });
  if (!started) { if (state.phase === 'finals') { const category = categoryState(state.selectedFinalCategory); const match = category.bracket?.matches?.find((item) => item.id === category.selectedMatchId); return showToast(match?.winnerId ? 'Выберите другую пару' : 'Выберите следующий заезд'); } return showToast('На дорожках нет спортсменов'); }
  sendBleCommand('start');
  addActivity(`Старт · запущено дорожек: ${started}`);
  persist();
  renderAll();
  startTicker();
}
function clearLaneForReset(lane) {
  lane.running = false;
  lane.startedAt = null;
  lane.time = null;
  lane.demoRawTime = null;
  lane.pendingResult = null;
  lane.pendingFinalResult = null;
  lane.finalRawTime = null;
  lane.dqResultTime = null;
  if (lane.falseStarts < 2) { lane.penalties = 0; lane.dq = false; } else { lane.penalties = 5; lane.dq = true; }
  lane.error = null;
}

function resetLaneState(index, { recordActivity = true } = {}) {
  const lane = state.lanes[index];
  if (!lane) return false;
  clearLaneForReset(lane);
  if (recordActivity) addActivity(`Сброс · дорожка ${index + 1}`);
  return true;
}

function deleteCurrentRunResult(index) {
  const lane = state.lanes[index];
  if (!lane?.athleteId) return;
  if (state.phase === 'qualification' && lane.categoryId) {
    const category = categoryState(lane.categoryId); const attempt = category.attempt;
    if (attempt <= 2) {
      ['attempts', 'rawAttempts', 'penalties', 'dq', 'falseStarts'].forEach((key) => { if (category[key]?.[attempt]) delete category[key][attempt][lane.athleteId]; });
      state.raceLog = (state.raceLog || []).filter((entry) => !(entry.phase === 'qualification' && entry.categoryId === lane.categoryId && entry.athleteId === lane.athleteId && entry.attempt === attempt));
    }
    return;
  }
  if (state.phase !== 'finals') return;
  const category = categoryState(state.selectedFinalCategory); const match = category.bracket?.matches?.find((item) => item.id === category.selectedMatchId); const raceIndex = Number(category.selectedRaceIndex); if (!match || !Number.isInteger(raceIndex)) return;
  const race = ensureMatchRaces(match)[raceIndex]; const side = match.athlete1 === lane.athleteId ? '1' : match.athlete2 === lane.athleteId ? '2' : null; if (!race || !side) return;
  race[`time${side}`] = null; race[`penalty${side}`] = 0; race[`falseStarts${side}`] = 0; race[`source${side}`] = null;
  state.raceLog = (state.raceLog || []).filter((entry) => !(entry.phase === 'finals' && entry.categoryId === state.selectedFinalCategory && entry.matchId === match.id && entry.raceIndex === raceIndex && entry.athleteId === lane.athleteId));
  match.time1 = ensureMatchRaces(match)[0]?.time1 ?? null; match.time2 = ensureMatchRaces(match)[0]?.time2 ?? null;
  resolveMatch(state.selectedFinalCategory, match.id);
}

function resetLaneFromManualInput(index, input) {
  const lane = state.lanes[index];
  if (!lane || laneIsReviewOnly(lane)) return false;
  if (input) { input.dataset.rawDigits = ''; input.value = ''; }
  if (activeNumericInput === input) closeNumericPad();
  deleteCurrentRunResult(index);
  if (!resetLaneState(index)) return false;
  if (!state.lanes.some((item) => item.running)) clearInterval(timerHandle);
  persist();
  renderAll();
  return true;
}

function resetAllLanes({ sendCommand = true } = {}) {
  setVoiceStartPending(false);
  if (sendCommand && !ble.connected) return false;
  const hadRunningLanes = state.lanes.some((lane) => lane.running);
  if (sendCommand) sendBleCommand('reset');
  if (!hadRunningLanes) return true;
  clearInterval(timerHandle);
  timerHandle = null;
  state.lanes.forEach((lane) => {
    if (!lane.running) return;
    // RESET clears only the current, not-yet-recorded run. Keep falseStarts:
    // an FS belongs to the athlete's current run and must survive a hardware
    // timer reset. clearLaneForReset also preserves FS=1 and keeps FS=2 as DQ.
    clearLaneForReset(lane);
  });
  persist();
  renderAll();
}
function handleResetButtonClick(event) {
  if (performance.now() - resetPointerHandledAt < 500) {
    event.preventDefault();
    return;
  }
  event.preventDefault();
  resetAllLanes({ sendCommand: true });
}
function handleResetButtonPointerDown(event) {
  if (event.button !== undefined && event.button !== 0) return;
  event.preventDefault();
  resetPointerHandledAt = performance.now();
  resetAllLanes({ sendCommand: true });
}

function handleDesktopShortcut(event) {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || !(window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? true)) return;
  const target = event.target;
  if (target?.closest?.('input, textarea, select, [contenteditable="true"]') || target?.isContentEditable) return;
  if (document.querySelector('.modal:not(.hidden), .numeric-keypad:not(.hidden)')) return;
  const key = String(event.key || '').toLowerCase();
  const isStart = key === 's' || key === 'ы' || event.code === 'KeyS';
  const isReset = key === 'r' || key === 'к' || event.code === 'KeyR';
  if (!isStart && !isReset) return;
  event.preventDefault();
  const button = isStart ? $('#startAllBtn') : $('#resetAllBtn');
  if (!button || button.disabled) return;
  button.classList.remove('keyboard-pressed');
  void button.offsetWidth;
  button.classList.add('keyboard-pressed');
  window.setTimeout(() => button.classList.remove('keyboard-pressed'), 150);
  button.click();
}

function commitFinalLaneResult(index) {
  const lane = state.lanes[index]; const pending = lane?.pendingFinalResult;
  if (!pending) return false;
  if (!pending.dq && !Number.isFinite(pending.adjustedTime)) return false;
  const category = categoryState(pending.categoryId); const match = category.bracket?.matches?.find((item) => item.id === pending.matchId);
  if (!match) return false;
  const raceIndex = Number.isInteger(pending.raceIndex) ? pending.raceIndex : finalRaceForAthlete(match, pending.athleteId);
  if (raceIndex < 0) return false;
  const side = match.athlete1 === pending.athleteId ? 'time1' : 'time2';
  const race = ensureMatchRaces(match)[raceIndex];
  race[side] = pending.dq ? 'DQ' : pending.adjustedTime;
  race[`penalty${side === 'time1' ? 1 : 2}`] = pending.penalties || 0;
  race[`falseStarts${side === 'time1' ? 1 : 2}`] = pending.falseStarts || 0;
  race[`source${side === 'time1' ? 1 : 2}`] = pending.source;
  appendRaceLog({ phase: 'finals', raceKey: `finals|${pending.categoryId}|${pending.matchId}|${raceIndex}|${pending.athleteId}`, categoryId: pending.categoryId, athleteId: pending.athleteId, matchId: pending.matchId, raceIndex, rawTime: pending.rawTime, adjustedTime: pending.dq ? null : pending.adjustedTime, penalties: pending.penalties || 0, falseStarts: pending.falseStarts || 0, dq: pending.dq, source: pending.source, correction: Boolean(pending.correction), bleOriginalRawTime: pending.bleOriginalRawTime, bleOriginalAdjustedTime: pending.bleOriginalAdjustedTime });
  lane.pendingFinalResult = null; lane.dqResultTime = pending.dq && Number.isFinite(pending.rawTime) ? pending.rawTime : null; lane.finalRawTime = pending.dq ? null : pending.rawTime; lane.time = pending.dq ? null : pending.adjustedTime;
  resolveMatch(pending.categoryId, match.id);
  addActivity(`Финал · ${athleteById(pending.athleteId)?.name || ''} · ${pending.dq ? 'DQ' : formatTime(pending.adjustedTime)}`);
  return true;
}
function commitPendingFinalResults(render = true) { state.lanes.forEach((_, index) => commitFinalLaneResult(index)); persist(); if (render) renderAll(); }
function recordFinalDQ(index) {
  const lane = state.lanes[index];
  if (!lane?.athleteId) return false;
  const category = categoryState(state.selectedFinalCategory);
  const match = category.bracket?.matches?.find((item) => item.id === category.selectedMatchId);
  if (!match) return false;
  const raceIndex = Number.isInteger(category.selectedRaceIndex) ? category.selectedRaceIndex : finalRaceForAthlete(match, lane.athleteId);
  if (raceIndex < 0) return false;
  if (match.winnerId) return false;
  const previous = latestRaceLog((entry) => entry.phase === 'finals' && entry.categoryId === state.selectedFinalCategory && entry.matchId === match.id && entry.raceIndex === raceIndex && entry.athleteId === lane.athleteId && Number.isFinite(entry.rawTime));
  lane.pendingFinalResult = { categoryId: state.selectedFinalCategory, matchId: match.id, raceIndex: category.selectedRaceIndex, athleteId: lane.athleteId, rawTime: previous?.rawTime ?? null, adjustedTime: null, penalties: lane.penalties || 0, falseStarts: lane.falseStarts || 0, dq: true, source: 'manual-dq' };
  lane.running = false; lane.startedAt = null; lane.time = null; lane.finalRawTime = null;
  commitFinalLaneResult(index); persist(); renderAll();
  return true;
}
function applyLaneResult(index, time, source = 'ble', allowOverwrite = false) {
  const lane = state.lanes[index];
  if (laneIsReviewOnly(lane)) return showToast('Review mode: completed RUN is read-only');
  if (!lane) return showToast(`Дорожка ${index + 1} не найдена`);
  const result = Number(time);
  if (!Number.isFinite(result) || result <= 0) return showToast('Получено некорректное время');
  if (source === 'manual' && !allowOverwrite && manualOverwriteExists(index)) {
    return requestManualOverwrite(index, result, document.querySelector(`[data-manual-time="${index}"]`));
  }

  lane.running = false;
  lane.startedAt = null;
  if (!lane.athleteId) {
    lane.demoRawTime = result;
    lane.time = Number((result + lane.penalties * 0.2).toFixed(3));
    lane.error = null;
    persist();
    renderAll();
    addActivity(`Демо · дорожка ${index + 1} · ${formatTime(lane.time)}`);
    return;
  }
  const adjustedTime = Number((result + (lane.dq ? 0 : lane.penalties * 0.2)).toFixed(3));
  if (state.phase === 'qualification') {
    const category = categoryState(lane.categoryId);
    if (category.attempt > 2) return showToast('Эта категория уже завершила квалификацию');
    const attempt = category.attempt;
    if (lane.pendingResult) {
      if (source === 'manual') markPendingBleCorrection(lane.pendingResult);
      lane.pendingResult.rawTime = result;
      lane.pendingResult.penalties = lane.penalties;
      lane.pendingResult.dq = lane.dq;
      lane.pendingResult.adjustedTime = Number((result + (lane.dq ? 0 : lane.penalties * 0.2)).toFixed(3));
      lane.time = lane.dq ? null : lane.pendingResult.adjustedTime;
      persist();
      renderAll();
      return;
    }
    lane.time = lane.dq ? null : adjustedTime;
    lane.pendingResult = { categoryId: lane.categoryId, attempt, rawTime: result, adjustedTime, penalties: lane.penalties, dq: lane.dq, source, overwrite: allowOverwrite };
  } else {
    if (source === 'manual') markPendingBleCorrection(lane.pendingFinalResult);
    const bleCorrection = lane.pendingFinalResult?.correction ? { correction: true, bleOriginalRawTime: lane.pendingFinalResult.bleOriginalRawTime, bleOriginalAdjustedTime: lane.pendingFinalResult.bleOriginalAdjustedTime } : {};
    lane.finalRawTime = result;
    lane.time = lane.dq ? null : adjustedTime;
    lane.queueHistory = [];
    const cat = categoryState(state.selectedFinalCategory);
    const match = cat.bracket?.matches?.find((item) => item.id === cat.selectedMatchId);
    if (match?.winnerId && !lane.finalStageLastRunEditable) return false;
    if (match) {
      lane.pendingFinalResult = { categoryId: state.selectedFinalCategory, matchId: match.id, raceIndex: categoryState(state.selectedFinalCategory).selectedRaceIndex, athleteId: lane.athleteId, rawTime: result, adjustedTime: lane.dq ? null : adjustedTime, penalties: lane.penalties, falseStarts: lane.falseStarts || 0, dq: lane.dq, source, ...bleCorrection };
      commitFinalLaneResult(index);
    }
  }
  if (!state.lanes.some((item) => item.running)) clearInterval(timerHandle);
  persist();
  renderAll();
}
function waitForOtaState(stateName, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { ble.otaWaiters.delete(stateName); reject(new Error(`Тайм-аут OTA: ${stateName}`)); }, timeoutMs);
    ble.otaWaiters.set(stateName, { resolve: (payload) => { clearTimeout(timer); ble.otaWaiters.delete(stateName); resolve(payload); }, reject: (error) => { clearTimeout(timer); ble.otaWaiters.delete(stateName); reject(error); } });
  });
}
function handleOtaStatus(payload) {
  const status = $('#otaStatus');
  const progress = $('#otaProgress');
  const written = Number(payload.written || 0);
  const size = Number(payload.size || 0);
  if (progress && size > 0) { progress.value = Math.min(100, written * 100 / size); }
  if (status) status.textContent = payload.state === 'progress' && size > 0 ? `Передано ${Math.round(written * 100 / size)}%` : ({ ready: 'Готово к передаче', complete: 'Готово, плата перезапускается', error: 'Ошибка OTA', aborted: 'Обновление отменено' }[payload.state] || payload.state || '');
  if (payload.state === 'error' || payload.state === 'aborted') {
    [...ble.otaWaiters.values()].forEach((waiter) => waiter.reject(new Error(`OTA: ${payload.state}`)));
    ble.otaWaiters.clear();
    return;
  }
  const waiter = ble.otaWaiters.get(payload.state);
  if (waiter) {
    waiter.resolve(payload);
  }
}
function base64ToBytes(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
function bytesToBase64(value) {
  let binary = '';
  value.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}
async function verifyBleAuth(signatureBase64) {
  if (!ble.authChallenge || !window.crypto?.subtle) return false;
  try {
    const publicKey = await crypto.subtle.importKey(
      'spki', base64ToBytes(BLE_AUTH_PUBLIC_KEY_SPKI),
      { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']
    );
    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' }, publicKey,
      base64ToBytes(signatureBase64), ble.authChallenge
    );
    if (!valid || !ble.connected) return false;
    ble.authorized = true;
    renderBle();
    renderLanes();
    const pendingTelemetry = ble.preAuthTelemetry.splice(0);
    pendingTelemetry.forEach((payload) => parseBleLine(JSON.stringify(payload)));
    sendBleModeCommand(state.phase === 'qualification' ? 'Q' : 'R');
    setTimeout(() => sendBleCommand('SYNC'), 100);
    return true;
  } catch (_) {
    return false;
  }
}
async function sendBleAuthChallenge() {
  if (!ble.rx || !window.crypto?.getRandomValues) return false;
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const request = new Uint8Array(33);
  request[0] = 0xA1;
  request.set(challenge, 1);
  ble.authChallenge = challenge;
  ble.authorized = false;
  renderBle();
  try {
    const write = typeof ble.rx.writeValueWithResponse === 'function'
      ? ble.rx.writeValueWithResponse(request) : ble.rx.writeValue(request);
    await write;
    return true;
  } catch (_) {
    ble.authChallenge = null;
    return false;
  }
}
function parseBleLine(line) {
  let payload;
  try { payload = JSON.parse(line); }
  catch (error) { return; }
  const type = payload.type;
  if (type === 'auth') { verifyBleAuth(String(payload.signature || '')).then((valid) => { if (!valid) { ble.authorized = false; ble.preAuthTelemetry = []; renderBle(); } }); return; }
  if (!ble.authorized) {
    if (type === 'mode' || type === 'error') ble.preAuthTelemetry.push(payload);
    return;
  }
  if (type === 'ota') {
    handleOtaStatus(payload);
  } else if (type === 'mode') {
    const nextMode = payload.mode === 'qualification' || payload.mode === 'race' ? payload.mode : null;
    const nextRaceDisable = typeof payload.race_disable === 'boolean' ? payload.race_disable : bleState.raceDisable;
    const nextQualificationDisable = typeof payload.qualification_disable === 'boolean' ? payload.qualification_disable : bleState.qualificationDisable;
    const nextVoiceMode = typeof payload.voice === 'boolean' ? payload.voice : bleState.voiceMode;
    if (nextMode) {
      bleState.errors = { 1: null, 2: null };
      renderLanes();
    }
    const stateChanged = bleState.mode !== nextMode || bleState.raceDisable !== nextRaceDisable || bleState.qualificationDisable !== nextQualificationDisable || bleState.voiceMode !== nextVoiceMode;
    bleState.mode = nextMode || bleState.mode;
    bleState.raceDisable = nextRaceDisable;
    bleState.qualificationDisable = nextQualificationDisable;
    bleState.voiceMode = nextVoiceMode;
    state.timerMode = { mode: bleState.mode, qualificationDisable: bleState.qualificationDisable, raceDisable: bleState.raceDisable, voiceMode: bleState.voiceMode };
    if (stateChanged) persist();
    const nextPhase = payload.mode === 'qualification' ? 'qualification' : payload.mode === 'race' ? 'finals' : null;
    if (!nextPhase) { if (stateChanged) { renderLanes(); renderBle(); } return; }
    if (nextPhase === state.phase) { if (stateChanged) { renderLanes(); renderBle(); } return; }
    if (!switchPhase(nextPhase, { notifyBle: false })) {
      sendBleModeCommand(phaseToBleCommand(state.phase));
    }
  } else if (type === 'mode_rejected') {
    pendingModeChange = null;
  } else if (type === 'signal') {
    const rssi = Number(payload.rssi);
    if (!Number.isFinite(rssi)) return;
    bleState.rssi = rssi;
    bleState.signalAt = Date.now();
    renderBle();
  } else if (type === 'error') {
    const errorName = String(payload.name || '');
    if (errorName === 'err_finish_1_lane_1' || errorName === 'err_finish_1_lane_2') return;
    if (state.phase === 'finals' && errorName !== 'err_finish_2_lane_1' && errorName !== 'err_finish_2_lane_2') return;
    const lane = Number(payload.lane);
    if (lane !== 1 && lane !== 2) return;
    if (payload.active === false) {
      bleState.errors[lane] = null;
    } else {
      bleState.errors[lane] = String(payload.name || 'Аппаратная ошибка');
    }
    renderLanes();
  } else if (type === 'start') {
    if (currentModeDisabled()) return showToast(`Старт заблокирован: ${modeDisabledLabel()} = true`);
    const indices = payload.lane == null ? [0, 1] : [Number(payload.lane) - 1];
    const demoStart = demoStartAllowed();
    indices.forEach((index) => { if (!state.lanes[index] || prepareLaneForStart(index) === false || (!demoStart && !state.lanes[index].athleteId)) return; state.lanes[index].error = null; state.lanes[index].running = true; state.lanes[index].startedAt = Date.now(); });
    setVoiceStartPending(false);
    persist(); renderLanes(); startTicker();
  } else if (type === 'reset') {
    resetAllLanes({ sendCommand: false });
  } else if (['qualification', 'race', 'laser', 'finish'].includes(type)) {
    const index = Number(payload.lane) - 1;
    const time = Number(payload.time ?? payload.result ?? payload.seconds);
    if (index >= 0 && index < 2 && Number.isFinite(time)) applyLaneResult(index, time, 'ble');
  }
}
function handleBleNotification(event) { const text = new TextDecoder().decode(event.target.value); ble.buffer += text; const lines = ble.buffer.split(/\r?\n/); ble.buffer = lines.pop() || ''; lines.filter(Boolean).forEach(parseBleLine); }
function otaWrite(characteristic, data) { if (!characteristic) return Promise.reject(new Error('OTA недоступен на этом устройстве')); const write = typeof characteristic.writeValueWithResponse === 'function' ? characteristic.writeValueWithResponse(data) : characteristic.writeValue(data); return Promise.resolve(write); }
function writeOtaControl(command) { return otaWrite(ble.otaControl, new TextEncoder().encode(command)); }
function writeOtaData(data) { return otaWrite(ble.otaData, data); }
async function uploadFirmware(file) {
  if (!ble.connected || !ble.otaControl || !ble.otaData) throw new Error('OTA-характеристики не найдены');
  if (!file || !file.name.toLowerCase().endsWith('.bin')) throw new Error('Выберите файл прошивки .bin');
  if (ble.otaBusy) return;
  ble.otaBusy = true;
  const button = $('#otaFirmwareBtn');
  if (button) button.disabled = true;
  const progress = $('#otaProgress');
  if (progress) progress.value = 0;
  try {
    const ready = waitForOtaState('ready', 20000);
    await writeOtaControl(`BEGIN:${file.size}`);
    await ready;
    for (let offset = 0; offset < file.size; offset += OTA_CHUNK_SIZE) {
      await writeOtaData(new Uint8Array(await file.slice(offset, offset + OTA_CHUNK_SIZE).arrayBuffer()));
    }
    await writeOtaControl('END');
    await waitForOtaState('complete', 30000);
    if (progress) progress.value = 100;
  } catch (error) {
    try { await writeOtaControl('ABORT'); } catch (_) {}
    throw error;
  } finally {
    ble.otaBusy = false;
    if (button) button.disabled = !ble.otaControl || !ble.otaData;
  }
}
async function connectToBleDevice(device, isReconnect = false) { ble.device = device; $('#bleBtnText').textContent = 'Подключение…'; const connectPromise = device.gatt.connect(); const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('тайм-аут GATT-подключения')), 10000)); ble.server = await Promise.race([connectPromise, timeoutPromise]); let lastError; for (const profile of BLE_PROFILES) { try { const service = await ble.server.getPrimaryService(profile.service); ble.rx = await service.getCharacteristic(profile.rx); ble.tx = await service.getCharacteristic(profile.tx); ble.otaControl = null; ble.otaData = null; try { ble.otaControl = await service.getCharacteristic(OTA_CONTROL_UUID); ble.otaData = await service.getCharacteristic(OTA_DATA_UUID); } catch (_) {} break; } catch (error) { lastError = error; ble.rx = null; ble.tx = null; ble.otaControl = null; ble.otaData = null; } } if (!ble.rx || !ble.tx) throw lastError || new Error('BLE service/characteristics not found'); ble.tx.removeEventListener('characteristicvaluechanged', handleBleNotification); ble.tx.addEventListener('characteristicvaluechanged', handleBleNotification); await ble.tx.startNotifications(); ble.connected = true; ble.authorized = false; ble.reconnectAttempt = 0; if (!await sendBleAuthChallenge()) throw new Error('не удалось отправить BLE-запрос авторизации'); const status = $('#otaStatus'); if (status) status.textContent = ble.otaControl && ble.otaData ? 'Выберите файл прошивки' : 'OTA не поддерживается этой прошивкой'; const otaButton = $('#otaFirmwareBtn'); if (otaButton) otaButton.disabled = !ble.otaControl || !ble.otaData || !$('#otaFirmwareInput')?.files?.[0]; renderBle(); }
function scheduleBleReconnect() { if (!ble.device || ble.manualDisconnect || ble.reconnectTimer || ble.reconnectAttempt >= 5) return; const delay = Math.min(8000, 900 * (2 ** ble.reconnectAttempt)); ble.reconnectTimer = setTimeout(async () => { ble.reconnectTimer = null; ble.reconnectAttempt += 1; try { await connectToBleDevice(ble.device, true); } catch (error) { renderBle(); scheduleBleReconnect(); } }, delay); }
async function connectBle() { if (ble.connected) { const menu = $('#bleDeviceMenu'); if (menu) { const open = menu.dataset.open === 'true'; menu.dataset.open = String(!open); menu.classList.toggle('hidden', open); } return; } if (!window.isSecureContext) { $('#bleBtnText').textContent = 'Требуется HTTPS'; return showToast('Откройте страницу через HTTPS'); } if (!navigator.bluetooth) { const hint = isAppleMobilePlatform() ? 'Нужен Bluefy или аналог' : 'Нужен Chrome или Edge'; const browserName = isAppleMobilePlatform() ? 'Bluefy или аналогичный браузер с поддержкой Web Bluetooth' : 'Chrome или Edge'; $('#bleBtnText').textContent = hint; return showToast(`Web Bluetooth недоступен. Откройте страницу в ${browserName}.`); } let deviceChosen = false; try { clearTimeout(ble.reconnectTimer); ble.reconnectTimer = null; ble.reconnectAttempt = 0; ble.manualDisconnect = false; const optionalServices = [...new Set(BLE_PROFILES.map((profile) => profile.service).concat(SERVICE_UUID))]; const filters = BLE_PROFILES.map((profile) => ({ services: [profile.service] })); const requestOptions = { filters, optionalServices }; const device = await navigator.bluetooth.requestDevice(requestOptions); deviceChosen = true; $('#bleBtnText').textContent = 'Подключение…'; device.addEventListener('gattserverdisconnected', () => { ble.connected = false; ble.server = null; ble.rx = null; ble.tx = null; ble.otaControl = null; ble.otaData = null; $('#bleDeviceMenu')?.classList.add('hidden'); $('#bleDeviceMenu')?.setAttribute('data-open', 'false'); clearBleTelemetry(); scheduleBleReconnect(); }); await connectToBleDevice(device); } catch (error) { if (error?.name === 'NotFoundError' && !deviceChosen) { showToast('Подходящее устройство хронометража не найдено'); return; } ble.connected = false; clearBleTelemetry(); const message = error?.message || error?.name || 'неизвестная ошибка'; $('#bleBtnText').textContent = 'Ошибка BLE'; showToast(`Не удалось подключить BLE: ${message}`); } }
function sendBleModeCommand(command) { if (!ble.connected || !ble.authorized || !ble.rx) return; const data = new TextEncoder().encode(command); const writeWithResponse = typeof ble.rx.writeValueWithResponse === 'function' ? ble.rx.writeValueWithResponse(data) : null; const firstWrite = writeWithResponse || ble.rx.writeValue(data); Promise.resolve(firstWrite).catch(() => typeof ble.rx.writeValue === 'function' ? ble.rx.writeValue(data).catch(() => {}) : undefined); }
function sendBleCommand(command) { if (!ble.connected || !ble.authorized || !ble.rx) return; const data = new TextEncoder().encode(command); const write = typeof ble.rx.writeValueWithResponse === 'function' ? ble.rx.writeValueWithResponse(data) : ble.rx.writeValue(data); Promise.resolve(write).catch(() => typeof ble.rx.writeValue === 'function' ? ble.rx.writeValue(data).catch(() => {}) : undefined); }
function disconnectBle() { ble.manualDisconnect = true; clearTimeout(ble.reconnectTimer); ble.reconnectTimer = null; if (ble.device?.gatt?.connected) ble.device.gatt.disconnect(); ble.connected = false; clearBleTelemetry(); const menu = $('#bleDeviceMenu'); if (menu) { menu.dataset.open = 'false'; menu.classList.add('hidden'); } ble.otaControl = null; ble.otaData = null; renderBle(); renderLanes(); }

function normalizeHeader(value) { return String(value ?? '').replace(/^\uFEFF/, '').trim().toLowerCase().replace(/ё/g, 'е').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ''); }
function detectRosterHeaderRow(sheet) {
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: false });
  const nameAliases = ['фио', 'фамилия', 'имя', 'спортсмен', 'участник', 'name', 'athlete', 'participant'];
  const birthAliases = ['дата рождения', 'год рождения', 'дата рожд', 'год рожд', 'датарожд', 'birth date', 'birth year', 'birthdate', 'birthday', 'dob', 'возраст', 'age'];
  const genderAliases = ['пол', 'мж', 'gender', 'sex'];
  const matches = (value, aliases) => { const header = normalizeHeader(value); return aliases.some((alias) => { const normalized = normalizeHeader(alias); return header === normalized || (normalized.length >= 4 && header.includes(normalized)); }); };
  let bestRow = 0;
  let bestScore = 0;
  matrix.slice(0, 50).forEach((row, rowIndex) => {
    const values = Array.isArray(row) ? row : [];
    const score = [nameAliases, birthAliases, genderAliases].reduce((total, aliases) => total + (values.some((value) => matches(value, aliases)) ? 1 : 0), 0);
    if (score > bestScore) { bestScore = score; bestRow = rowIndex; }
  });
  return bestScore >= 2 ? bestRow : 0;
}
function parseRosterRows(rows) {
  const headers = rows[0] ? Object.keys(rows[0]) : [];
  const normalizedHeaders = headers.map((header) => [header, normalizeHeader(header)]);
  const find = (aliases) => {
    const normalizedAliases = aliases.map(normalizeHeader).filter(Boolean);
    const exact = normalizedHeaders.find(([, header]) => normalizedAliases.includes(header));
    if (exact) return exact[0];
    const partial = normalizedHeaders.find(([, header]) => normalizedAliases.some((alias) => alias.length >= 4 && header.includes(alias)));
    return partial?.[0];
  };
  const nameKey = find(['фио', 'фамилия имя', 'фамилия имя отчество', 'имя спортсмена', 'спортсмен', 'участник', 'name', 'full name', 'full_name', 'athlete', 'participant']);
  const surnameKey = find(['фамилия', 'last name', 'surname']);
  const firstNameKey = find(['имя', 'first name', 'given name']);
  const patronymicKey = find(['отчество', 'middle name', 'patronymic']);
  const ratingKey = find(['рейтинг', 'спортивный рейтинг', 'rating', 'rank', 'elo']);
  const genderKey = find(['пол', 'пол участника', 'мж', 'gender', 'sex']);
  const birthKey = find(['дата рождения', 'год рождения', 'день рождения', 'дата рожд', 'год рожд', 'датарожд', 'birth date', 'birth year', 'year of birth', 'birthdate', 'birthday', 'dob']);
  const ageKey = find(['возраст', 'age', 'age years', 'years old']);
  const regionKey = find(['регион', 'субъект рф', 'субъект российской федерации', 'область', 'край', 'республика', 'region', 'oblast', 'area']);
  const cityKey = find(['город', 'населенный пункт', 'место проживания', 'city', 'town']);
  const clubKey = find(['клуб', 'команда', 'спортивная школа', 'club', 'team']);
  const errors = [];
  const ageGroupWarnings = [];
  if (!nameKey && !(surnameKey && firstNameKey)) errors.push('Не найдена колонка ФИО / Name или отдельные колонки Фамилия + Имя');
  if (!birthKey && !ageKey) errors.push('Не найдена обязательная колонка Дата рождения или Возраст / Birth date or Age');
  if (!genderKey) errors.push('Не найдена обязательная колонка Пол / Gender');
  if ((!nameKey && !(surnameKey && firstNameKey)) || (!birthKey && !ageKey) || !genderKey) return { roster: [], errors };
  const roster = rows.map((row, index) => {
    const rawBirthDate = birthKey ? row[birthKey] : '';
    const normalizedBirthDate = normalizeBirthDate(rawBirthDate);
    const birthAge = ageFromBirthDate(rawBirthDate || normalizedBirthDate);
    const importedAge = ageKey ? normalizeAge(row[ageKey]) : NaN;
    const age = Number.isFinite(birthAge) ? birthAge : importedAge;
    const birthDate = Number.isFinite(birthAge) ? normalizedBirthDate : '';
    const rating = ratingKey ? normalizeRating(row[ratingKey]) : 0;
    const name = nameKey ? String(row[nameKey] ?? '').trim() : [row[surnameKey], row[firstNameKey], patronymicKey ? row[patronymicKey] : ''].map((value) => String(value ?? '').trim()).filter(Boolean).join(' ');
    if (!name || !Number.isFinite(age) || age < 1 || age > 120) {
      errors.push(`Строка ${index + 2}: проверьте ФИО и год рождения`);
      return null;
    }
    if (!matchingAgeGroupForAge(age)) {
      ageGroupWarnings.push({ age, name });
      return null;
    }
    return { id: `import-${Date.now()}-${index}`, name, age, rating, gender: normalizeGenderKey(genderKey ? row[genderKey] : '', age), birthDate, region: String(regionKey ? row[regionKey] ?? '' : cityKey ? row[cityKey] ?? '' : '').trim(), city: String(cityKey ? row[cityKey] ?? '' : '').trim(), club: String(clubKey ? row[clubKey] ?? '' : '').trim(), source: 'import' };
  }).filter(Boolean);
  return { roster, errors, ageGroupWarnings };
}
function formatAgeGroupWarnings(warnings) { const grouped = new Map(); warnings.forEach(({ age, name }) => { if (!grouped.has(age)) grouped.set(age, []); grouped.get(age).push(name); }); const details = [...grouped.entries()].sort((a, b) => a[0] - b[0]).map(([age, names]) => { const shown = names.slice(0, 2).join(', '); const extra = names.length > 2 ? ` и ещё ${names.length - 2}` : ''; const countLabel = names.length === 1 ? 'участник' : names.length < 5 ? 'участника' : 'участников'; return `${age} лет — ${names.length} ${countLabel}${shown ? `: ${shown}${extra}` : ''}`; }); return details.length ? `Нет возрастных групп для ${details.join('; ')}. Сначала создайте подходящие группы и повторите импорт.` : ''; }
function openImportPreview(fileName, parsed) { const ageWarning = formatAgeGroupWarnings(parsed.ageGroupWarnings || []); const issues = [...(parsed.errors || []), ...(ageWarning ? [ageWarning] : [])]; const hasAgeGroupWarnings = (parsed.ageGroupWarnings || []).length > 0; pendingImport = { fileName, roster: parsed.roster }; const hasExistingRoster = state.roster.length > 0; $('#importModalMeta').textContent = `${fileName} · корректных строк: ${parsed.roster.length}${issues.length ? ` · замечаний: ${issues.length}` : ''}`; $('#importReplaceWarning').classList.toggle('hidden', !hasExistingRoster); $('#importReplaceWarning').textContent = hasExistingRoster ? `В системе уже есть ${state.roster.length} спортсменов. Импорт полностью заменит текущий состав, результаты и очереди. Старые данные будут потеряны.` : ''; $('#importErrors').classList.toggle('hidden', !issues.length); $('#importErrors').classList.toggle('import-errors', !hasAgeGroupWarnings); $('#importErrors').classList.toggle('import-warning', hasAgeGroupWarnings); $('#importErrors').textContent = issues.slice(0, 7).join(' · '); $('#importPreviewRows').innerHTML = parsed.roster.map((athlete, index) => { const category = categoryForAthlete(athlete); const gender = category.gender === 'merged' ? category.label : category.label.split(' · ')[1]; return `<tr><td>${index + 1}</td><td>${escapeHtml(athlete.name)}</td><td>${escapeHtml(formatBirthDate(athlete.birthDate, athlete.age))}</td><td>${escapeHtml(gender)}</td><td>${escapeHtml(category.label)}</td><td>${escapeHtml(athlete.region || athlete.city || '—')}</td><td>${athlete.rating > 0 ? escapeHtml(String(athlete.rating)) : ''}</td></tr>`; }).join('') || '<tr><td colspan="7">Нет корректных строк</td></tr>'; $('#importModal').classList.remove('hidden'); }
function importWorkbook(file) { ensureXlsx().then(() => new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = resolve; reader.onerror = reject; reader.readAsArrayBuffer(file); })).then((event) => { try { const workbook = XLSX.read(event.target.result, { type: 'array', cellDates: true }); const sheet = workbook.Sheets[workbook.SheetNames[0]]; const headerRow = detectRosterHeaderRow(sheet); const rows = XLSX.utils.sheet_to_json(sheet, { range: headerRow, defval: '' }); const parsed = parseRosterRows(rows); if (!parsed.roster.length && !parsed.ageGroupWarnings?.length) return showToast(parsed.errors[0] || 'Не найдено корректных строк'); openImportPreview(file.name, parsed); } catch (error) { showToast('Не удалось прочитать файл Excel'); } }).catch(() => showToast('Не удалось загрузить библиотеку Excel')); }
function confirmImport() { if (!pendingImport?.roster?.length) return; if (state.roster.length && !confirm(`В системе уже есть ${state.roster.length} спортсменов. Импортировать новый список и удалить старый состав вместе с результатами?`)) return; const roster = normalizeRoster(pendingImport.roster); const enabledCategories = [...new Set(roster.map((athlete) => categoryForAthlete(athlete).id))]; state = { eventName: state.eventName, eventDate: state.eventDate, phase: 'qualification', roster, enabledAgeGroups: [...new Set(roster.map((athlete) => ageGroupForAge(athlete.age).id))], enabledCategories, disabledCategories: disabledCategoryIds, mergedGroups: activeMergedGroups, ageGroups: [...AGE_GROUPS], customAgeGroups: AGE_GROUPS.filter((group) => !group.standard), categories: createCategoryStates(), lanes: [], phaseLanes: null, selectedFinalCategory: null, activity: [], frs: { ...emptyFrsState(), ...(state.frs || {}), pendingChanges: [] } }; state.lanes = lanesForRoster(state.roster); state.phaseLanes = { qualification: state.lanes, finals: [createLane(), createLane()] }; autoAssignLanes(); state.selectedFinalCategory = firstActiveCategory([], state.roster); addActivity(`Импортировано ${state.roster.length} спортсменов из ${pendingImport.fileName}`); pendingImport = null; $('#importModal').classList.add('hidden'); closeListsModal(); renderAll(); if (ble.connected) sendBleModeCommand('Q'); if (state.frs?.eventId) syncFrsJournal({ full: true }).catch(() => setFrsStatus(false)); showToast(`Загружено ${state.roster.length} спортсменов`); }
function openListsModal() { renderListsSummary(); $('#listsModal').classList.remove('hidden'); }
function closeListsModal() { $('#listsModal').classList.add('hidden'); }
function renderListsSummary() { const count = $('#listsRosterCount'); if (count) count.textContent = String(state.roster.length); }
function qualificationLogEntries() {
  const entries = [];
  state.roster.forEach((athlete) => {
    const categoryId = categoryForAthlete(athlete).id;
    [1, 2].forEach((attempt) => {
      if (!hasRecordedResult(categoryId, athlete.id, attempt)) return;
      const log = latestQualificationLog(categoryId, athlete.id, attempt);
      if (!log) return;
      entries.push({ ...log, adjustedTime: isQualificationDQ(categoryId, athlete.id, attempt) ? null : getTime(categoryId, athlete.id, attempt), penalties: getPenalty(categoryId, athlete.id, attempt), dq: isQualificationDQ(categoryId, athlete.id, attempt) });
    });
  });
  return entries.sort((a, b) => (b.at || 0) - (a.at || 0));
}
function openCorrectionsModal() { closeListsModal(); renderCorrections(); $('#correctionsModal').classList.remove('hidden'); }
function closeCorrectionsModal() { $('#correctionsModal').classList.add('hidden'); }
function backToListsFromCorrections() { closeCorrectionsModal(); openListsModal(); }
function backToListsFromAddGroup() { closeAddGroup(); openListsModal(); }
function formatBirthDateInput(event) { const input = event.target; const digits = String(input.value || '').replace(/\D/g, '').slice(0, 8); input.value = digits.length > 4 ? `${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4)}` : digits.length > 2 ? `${digits.slice(0, 2)}.${digits.slice(2)}` : digits; }
function addAthleteFromCorrections() {
  const name = String($('#addAthleteName')?.value || '').trim(); const rawBirthDate = String($('#addAthleteBirthDate')?.value || '').trim(); const gender = String($('#addAthleteGender')?.value || ''); const region = String($('#addAthleteRegion')?.value || '').trim(); const ratingInput = $('#addAthleteRating')?.value; const rating = normalizeRating(ratingInput);
  const birthDate = /^\d{2}\.\d{2}\.\d{4}$/.test(rawBirthDate) ? normalizeBirthDate(rawBirthDate) : ''; const age = birthDate ? ageFromBirthDate(birthDate) : NaN;
  if (!name || !birthDate || !Number.isInteger(age) || age < 1 || age > 150 || !gender || !region) return showToast('Заполните ФИО, дату рождения в формате ДД.ММ.ГГГГ, пол и регион');
  const ageGroup = matchingAgeGroupForAge(age); if (!ageGroup) return showToast('Для этого возраста нет подходящей группы');
  const athlete = { id: `athlete-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name, age, gender: normalizeGenderKey(gender, age), rating, birthDate, region, city: region, club: '', source: 'manual' };
  state.roster.push(athlete); const categoryId = categoryForAthlete(athlete).id; state.enabledAgeGroups = [...new Set([...(state.enabledAgeGroups || []), ageGroup.id])]; state.enabledCategories = [...new Set([...(state.enabledCategories || []), categoryId])]; autoAssignLanes(); persist('Спортсмен добавлен'); renderCorrections(); renderAll(); $('#addAthleteForm').reset(); showToast(`Спортсмен «${name}» добавлен в соревнование`);
}
function finalBracketMatchesForAthlete(athleteId) { return CATEGORIES.flatMap((category) => { const bracket = categoryState(category.id).bracket; return bracket ? bracket.matches.filter((match) => match.athlete1 === athleteId || match.athlete2 === athleteId).map((match) => ({ categoryId: category.id, bracket, match })) : []; }); }
function markAthleteFinalDQ(athleteId) {
  const athlete = athleteById(athleteId); const matches = finalBracketMatchesForAthlete(athleteId); if (!athlete || !matches.length) return;
  if (!confirm(`Отметить спортсмена «${athlete.name}» как DQ во всех его финальных заездах?`)) return;
  matches.forEach(({ categoryId, bracket, match }) => { const side = match.athlete1 === athleteId ? '1' : '2'; const races = ensureMatchRaces(match); races.forEach((race, raceIndex) => { race[`time${side}`] = 'DQ'; race[`penalty${side}`] = 5; race[`falseStarts${side}`] = 0; const raceKey = `finals|${categoryId}|${match.id}|${raceIndex}|${athleteId}`; const existing = latestRaceLog((entry) => entry.raceKey === raceKey); if (!existing || !existing.dq) appendRaceLog({ phase: 'finals', raceKey, categoryId, athleteId, matchId: match.id, raceIndex, rawTime: null, adjustedTime: null, penalties: 5, falseStarts: 0, dq: true, source: 'manual-dq' }); }); match.time1 = races[0]?.time1 ?? null; match.time2 = races[0]?.time2 ?? null; recalculateBracket(bracket, categoryId); updateStandings(categoryId); });
  persist('Спортсмен отмечен как DQ во всех финалах'); renderCorrections(); renderAll(); showToast(`Спортсмен «${athlete.name}» отмечен как DQ во всех финальных заездах`);
}
function renderCorrections() {
  const rosterHost = $('#correctionsRosterRows');
  if (rosterHost) {
    const query = String($('#correctionsAthleteSearch')?.value || '').trim().toLocaleLowerCase('ru-RU');
    const roster = state.roster.filter((athlete) => query && athlete.name.toLocaleLowerCase('ru-RU').includes(query)).sort((a, b) => categoryLabelForAthlete(a).localeCompare(categoryLabelForAthlete(b), 'ru') || a.name.localeCompare(b.name, 'ru'));
    rosterHost.innerHTML = !query ? '' : roster.length ? roster.map((athlete) => { const category = categoryForAthlete(athlete); const tt = (attempt) => isQualificationDQ(category.id, athlete.id, attempt) ? 'DQ' : (getTime(category.id, athlete.id, attempt) ?? '—'); const pen = (attempt) => getPenalty(category.id, athlete.id, attempt) || '—'; const inFinals = finalBracketMatchesForAthlete(athlete.id).length > 0; const action = inFinals ? `<button type="button" class="text-button" data-final-dq="${escapeHtml(athlete.id)}">DQ во всех финальных заездах</button>` : `<button type="button" class="text-button correction-delete" data-roster-delete="${escapeHtml(athlete.id)}">Удалить из соревнования</button>`; return `<tr><td>${escapeHtml(category.label)}</td><td>${escapeHtml(athlete.name)}</td><td>${tt(1)}</td><td>${pen(1)}</td><td>${tt(2)}</td><td>${pen(2)}</td><td>${bestTime(category.id, athlete.id) ?? '—'}</td><td>${action}</td></tr>`; }).join('') : '<tr><td colspan="8" class="queue-empty">Спортсмен не найден.</td></tr>';
  }
  const host = $('#correctionsRows'); if (!host) return;
  const entries = qualificationLogEntries();
  const rows = new Map();
  entries.forEach((entry) => {
    const key = `${entry.categoryId}|${entry.athleteId}`;
    if (!rows.has(key)) rows.set(key, { categoryId: entry.categoryId, athleteId: entry.athleteId, attempts: {} });
    rows.get(key).attempts[Number(entry.attempt)] = entry;
  });
  const renderAttempt = (entry, attempt) => {
    const tone = attempt === 1 ? 'correction-attempt-one' : 'correction-attempt-two';
    if (!entry) return `<td class="correction-attempt-cell ${tone}">—</td><td class="correction-attempt-cell ${tone}">—</td><td class="correction-attempt-actions ${tone}">—</td>`;
    const result = entry.dq ? '' : (entry.adjustedTime ?? '');
    const category = categoryState(entry.categoryId); const deleteLockedBySecondAttempt = attempt === 1 && category.attempt >= 2 && finishedCount(entry.categoryId, 2) > 0; const deleteLockedByFinals = qualificationHasFinalBracket(entry.categoryId); const deleteLocked = deleteLockedBySecondAttempt || deleteLockedByFinals; const deleteTitle = deleteLockedByFinals ? 'Результат нельзя удалить после формирования финальной сетки' : 'TT1 нельзя удалить после первого результата TT2';
    return `<td class="correction-attempt-cell ${tone}"><input class="correction-value-input" data-correction-result="${escapeHtml(entry.id)}" type="number" min="0.001" step="0.001" value="${result}" placeholder="DQ" /></td><td class="correction-attempt-cell ${tone}"><input class="correction-value-input correction-penalty-input" data-correction-penalty="${escapeHtml(entry.id)}" type="number" min="0" max="25" step="1" value="${entry.penalties || 0}" /></td><td class="correction-attempt-actions ${tone}"><button type="button" class="text-button correction-delete${deleteLocked ? ' correction-delete-locked' : ''}" data-correction-delete="${escapeHtml(entry.id)}" ${deleteLocked ? `disabled title="${deleteTitle}"` : ''}>DEL</button><button type="button" class="text-button correction-dq${entry.dq ? ' correction-dq-active' : ''}" data-correction-dq="${escapeHtml(entry.id)}">DQ</button></td>`;
  };
  host.innerHTML = rows.size ? [...rows.values()].map((row) => {
    const athlete = athleteById(row.athleteId); const category = categoryById(row.categoryId); const first = row.attempts[1]; const second = row.attempts[2];
    return `<tr><td>${escapeHtml(category?.label || row.categoryId)}</td><td>${escapeHtml(athlete?.name || row.athleteId)}</td>${renderAttempt(first, 1)}${renderAttempt(second, 2)}<td><button type="button" class="text-button correction-save" data-correction-save="${escapeHtml(first?.id || '')}" data-correction-save-second="${escapeHtml(second?.id || '')}" ${first || second ? '' : 'disabled'}>Сохранить</button></td></tr>`;
  }).join('') : '<tr><td colspan="9" class="queue-empty">В журнале квалификации пока нет записей.</td></tr>';
}
function correctionEntryById(id) { return (state.raceLog || []).find((entry) => entry.id === id && entry.phase === 'qualification' && !entry.correctionAction) || null; }
function qualificationHasFinalBracket(categoryId) { return Boolean(categoryState(categoryId).bracket); }
function recomputeQualificationAttempt(categoryId) { const category = categoryState(categoryId); category.attempt = categoryComplete(categoryId, 1) ? (categoryComplete(categoryId, 2) ? 3 : 2) : 1; }
function clearQualificationValue(categoryId, athleteId, attempt) { const category = categoryState(categoryId); for (const key of ['attempts', 'rawAttempts', 'penalties', 'dq', 'falseStarts']) { if (category[key]?.[attempt]) delete category[key][attempt][athleteId]; } }
function recordCorrection(entry, action, extra = {}) { const correction = { id: `correction-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, at: Date.now(), phase: 'qualification', correctionAction: action, correctionOf: entry.id, categoryId: entry.categoryId, attempt: entry.attempt, source: 'correction', ...extra }; state.raceLog.push(correction); }
function qualificationDqRestoreTime(entry) {
  if (Number.isFinite(Number(entry.preDqAdjustedTime)) && Number(entry.preDqAdjustedTime) > 0) return Number(entry.preDqAdjustedTime);
  const rawTime = Number(entry.rawTime);
  if (!Number.isFinite(rawTime) || rawTime <= 0) return null;
  const penalties = Number(entry.penalties || 0);
  return Number((rawTime + (penalties >= 5 ? 0 : penalties * 0.2)).toFixed(3));
}
function editQualificationResults(entryIds, forceDqIds = [], forceClearDqIds = []) {
  const entries = entryIds.map((id) => id ? correctionEntryById(id) : null).filter(Boolean);
  if (!entries.length) return;
  if (entries.some((entry) => qualificationHasFinalBracket(entry.categoryId))) return showToast('Для категории уже создана финальная сетка.');
  for (const entry of entries) {
    const resultInput = $(`[data-correction-result="${entry.id}"]`); const penaltyInput = $(`[data-correction-penalty="${entry.id}"]`);
    const penalties = Math.min(25, Math.max(0, Math.floor(Number(penaltyInput?.value || 0)))); const result = Number(resultInput?.value); const forceDq = forceDqIds.includes(entry.id); const forceClearDq = forceClearDqIds.includes(entry.id); const dq = forceDq || (!forceClearDq && penalties >= 5);
    if (!dq && (!Number.isFinite(result) || result <= 0)) return showToast('Введите корректное время или штраф 5 для DQ');
    if (dq && !entry.dq) { entry.preDqAdjustedTime = Number.isFinite(result) && result > 0 ? Number(result.toFixed(3)) : entry.adjustedTime; entry.preDqPenalties = penalties; entry.preDqRawTime = Number.isFinite(entry.rawTime) && entry.rawTime > 0 ? entry.rawTime : Number.isFinite(entry.preDqAdjustedTime) ? Number((entry.preDqAdjustedTime - penalties * 0.2).toFixed(3)) : null; }
    const adjustedTime = dq ? null : Number(result.toFixed(3)); const rawTime = dq ? (Number.isFinite(entry.preDqRawTime) && entry.preDqRawTime > 0 ? entry.preDqRawTime : null) : Number((adjustedTime - penalties * 0.2).toFixed(3)); const category = categoryState(entry.categoryId); category.attempts[entry.attempt][entry.athleteId] = dq ? 0 : adjustedTime; category.rawAttempts[entry.attempt][entry.athleteId] = rawTime; category.penalties[entry.attempt][entry.athleteId] = penalties; category.dq[entry.attempt][entry.athleteId] = dq;
    entry.adjustedTime = adjustedTime; entry.rawTime = rawTime; entry.penalties = penalties; entry.dq = dq; entry.updatedAt = Date.now();
    recomputeQualificationAttempt(entry.categoryId);
  }
  persist('Результаты исправлены'); renderCorrections(); renderAll();
}
function markQualificationDq(entryId) {
  const entry = correctionEntryById(entryId); const resultInput = $(`[data-correction-result="${entryId}"]`); const penaltyInput = $(`[data-correction-penalty="${entryId}"]`);
  if (!entry || !resultInput || !penaltyInput) return;
  if (entry.dq) {
    const restoredTime = qualificationDqRestoreTime(entry);
    if (!Number.isFinite(restoredTime) || restoredTime <= 0) return deleteQualificationResult(entryId);
    resultInput.value = restoredTime;
    const restoredPenalties = Number(entry.preDqPenalties ?? entry.penalties ?? 0);
    penaltyInput.value = restoredPenalties >= 5 ? '0' : restoredPenalties;
    editQualificationResults([entryId], [], [entryId]);
  } else {
    entry.preDqAdjustedTime = entry.adjustedTime ?? '';
    entry.preDqPenalties = entry.penalties ?? 0;
    resultInput.value = '';
    editQualificationResults([entryId], [entryId]);
  }
}
function deleteQualificationResult(entryId) {
  const entry = correctionEntryById(entryId); if (!entry) return; const category = categoryState(entry.categoryId); if (entry.attempt === 1 && category.attempt >= 2 && finishedCount(entry.categoryId, 2) > 0) return showToast('Нельзя удалить TT1 после первого результата TT2'); if (qualificationHasFinalBracket(entry.categoryId)) return showToast('Для категории уже создана финальная сетка. Корректировки финалов будут добавлены отдельно.'); if (!confirm('Удалить этот результат? Спортсмен снова сможет пройти эту попытку. Запись останется в журнале.')) return; clearQualificationValue(entry.categoryId, entry.athleteId, entry.attempt); recordCorrection(entry, 'delete', { athleteId: entry.athleteId }); state.lanes.forEach((lane) => { if (lane.categoryId === entry.categoryId && lane.athleteId === entry.athleteId) Object.assign(lane, createLane(entry.categoryId)); }); recomputeQualificationAttempt(entry.categoryId); autoAssignLanes(); persist('Результат удалён для повторного старта'); renderCorrections(); renderAll(); showToast('Результат удалён, спортсмен снова доступен в очереди');
}
function removeAthleteFromCompetition(athleteId) {
  const athlete = athleteById(athleteId); if (!athlete) return;
  const categoryId = categoryForAthlete(athlete).id;
  if (finalBracketMatchesForAthlete(athleteId).length) return showToast('Удаление запрещено: спортсмен уже включён в финальную сетку. Для неявки используйте DQ во всех финальных заездах.');
  if (!confirm(`Удалить спортсмена «${athlete.name}» из текущего соревнования? Его результаты и записи журнала будут удалены.`)) return;
  state.roster = state.roster.filter((item) => item.id !== athleteId);
  clearQualificationValue(categoryId, athleteId, 1); clearQualificationValue(categoryId, athleteId, 2);
  state.raceLog = (state.raceLog || []).filter((entry) => entry.athleteId !== athleteId && entry.fromAthleteId !== athleteId);
  const category = categoryState(categoryId); category.selectedMatchId = null; category.selectedRaceIndex = 0; category.standings = [];
  state.lanes.forEach((lane, index) => { if (lane.athleteId === athleteId) Object.assign(state.lanes[index], createLane(lane.categoryId)); });
  recomputeQualificationAttempt(categoryId); autoAssignLanes(); persist('Спортсмен удалён из соревнования'); renderCorrections(); renderAll(); showToast(`Спортсмен «${athlete.name}» удалён из соревнования`);
}

function raceSourceLabel(source) { return source === 'ble' ? 'BLE' : source === 'manual' ? 'MAN' : ''; }
function raceLogMatchLabel(entry) { const bracket = categoryState(entry.categoryId).bracket; const match = bracket?.matches?.find((item) => item.id === entry.matchId); if (!match) return entry.matchId || ''; const label = finalProtocolRoundLabel(bracket, match); const pair = match.id === 'small-final' || label === 'F' || label === 'CF' ? '' : `-${match.index + 1}`; return `${label}${pair}`; }
function downloadWorkbookBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
function saveWorkbookFile(workbook, filename) {
  const bytes = XLSX.write(workbook, { bookType: 'xlsx', type: 'array', cellStyles: true });
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const blob = new Blob([bytes], { type: mime });
  const file = new File([blob], filename, { type: mime });
  const canShareFile = typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  if (canShareFile) {
    navigator.share({ files: [file], title: filename }).catch((error) => {
      if (error?.name !== 'AbortError') downloadWorkbookBlob(blob, filename);
    });
    return;
  }
  downloadWorkbookBlob(blob, filename);
}
function exportRaceLogWorkbook() { const entries = state.raceLog || []; if (!entries.length) return showToast('Журнал заездов пока пуст'); ensureXlsx().then(() => { const rows = entries.map((entry) => ({ 'Дата и время': new Date(entry.at).toLocaleString('ru-RU'), 'Этап': entry.phase === 'qualification' ? 'Квалификация' : 'Финалы', 'Категория': categoryById(entry.categoryId).label, 'Спортсмен': athleteById(entry.athleteId)?.name || entry.athleteId || '', 'Попытка': entry.attempt || '', 'Этап / пара': raceLogMatchLabel(entry), 'Заезд': entry.raceIndex == null ? '' : Number(entry.raceIndex) + 1, 'Исходное время': entry.rawTime ?? '', 'Итоговое время': entry.adjustedTime ?? '', 'DQ': entry.dq ? 'Да' : 'Нет', 'Штрафы': entry.penalties || 0, 'Фальстарты': entry.falseStarts || 0, 'Источник': raceSourceLabel(entry.source), 'Исправление BLE': entry.correction ? 'Да' : '', 'Исправлена запись': entry.correction ? (Number.isFinite(entry.bleOriginalAdjustedTime) ? formatTime(entry.bleOriginalAdjustedTime) : Number.isFinite(entry.bleOriginalRawTime) ? formatTime(entry.bleOriginalRawTime) : 'Да') : (entry.correctionOf || '') })); const sheet = XLSX.utils.json_to_sheet(rows); const matchColumn = Object.keys(rows[0] || {}).indexOf('Этап / пара'); if (matchColumn >= 0) for (let rowIndex = 1; rowIndex <= rows.length; rowIndex += 1) { const cell = sheet[XLSX.utils.encode_cell({ c: matchColumn, r: rowIndex })]; if (cell) { cell.t = 's'; cell.v = String(cell.v || ''); cell.z = '@'; } } sheet['!cols'] = Object.keys(rows[0] || {}).map((key) => ({ wch: key === 'Спортсмен' ? 24 : key === 'Категория' ? 20 : key === 'Источник' ? 6 : key === 'Дата и время' ? 18 : key === 'Этап' ? 16 : key === 'Этап / пара' ? 10 : key === 'Исправлена запись' ? 18 : key === 'Исправление BLE' ? 12 : 6 })); const workbook = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(workbook, sheet, 'Журнал заездов'); const eventPart = (state.eventName || 'соревнование').replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 40); saveWorkbookFile(workbook, `${eventPart || 'соревнование'}_журнал_заездов.xlsx`); showToast('Журнал заездов выгружен'); }).catch(() => showToast('Не удалось загрузить библиотеку Excel')); }
function finalProtocolRoundLabel(bracket, match) { if (match.id === 'small-final') return 'CF'; if (bracket.compactSize === 3) return match.id === 'r0m0' ? '1/2' : 'F'; if (bracket.compactSize === 2) return 'F'; const finalRound = Math.log2(bracket.size) - 1; if (match.round === finalRound) return 'F'; const stageSize = 2 ** (finalRound - match.round + 1); return `1/${stageSize}`; }
function finalProtocolMatches() { const columns = []; CATEGORIES.forEach((category) => { const bracket = categoryState(category.id).bracket; if (!bracket) return; const orderedMatches = bracket.matches.slice().filter((item) => !(bracket.compactSize === 3 && item.id === 'small-final')); const smallIndex = orderedMatches.findIndex((item) => item.id === 'small-final'); if (smallIndex >= 0) { const [smallMatch] = orderedMatches.splice(smallIndex, 1); const finalIndex = orderedMatches.findIndex((item) => finalProtocolRoundLabel(bracket, item) === 'F'); orderedMatches.splice(finalIndex >= 0 ? finalIndex : orderedMatches.length, 0, smallMatch); } orderedMatches.forEach((match) => { const label = finalProtocolRoundLabel(bracket, match); const pair = match.id === 'small-final' || label === 'F' || label === 'CF' ? '' : `${match.index + 1}`; const currentCount = ensureMatchRaces(match).length; const loggedCount = (state.raceLog || []).filter((entry) => entry.phase === 'finals' && entry.categoryId === category.id && entry.matchId === match.id && Number.isInteger(entry.raceIndex)).reduce((count, entry) => Math.max(count, entry.raceIndex + 1), 0); const raceCount = Math.max(currentCount, loggedCount); for (let raceIndex = 0; raceIndex < raceCount; raceIndex += 1) { const shortLabel = `${label}${pair}-R${raceIndex + 1}`; columns.push({ categoryId: category.id, matchId: match.id, raceIndex, key: shortLabel, penaltyKey: `Pen ${shortLabel}`, falseStartKey: `FS ${shortLabel}` }); } }); }); return columns; }
function finalProtocolValue(value) { return value === 'DQ' ? 'DQ' : Number.isFinite(value) ? value : ''; }
function finalProtocolPlace(categoryId, athleteId) {
  const bracket = categoryState(categoryId).bracket;
  if (!bracket) return null;
  if (bracket.compactSize === 2 || bracket.compactSize === 3) {
    const finalMatch = bracket.matches.find((match) => match.id === (bracket.compactSize === 2 ? 'r0m0' : 'r1m0'));
    const semi = getMatch(bracket, 'r0m0');
    if (finalMatch?.winnerId === athleteId) return 1;
    if (finalMatch?.loserId === athleteId) return 2;
    if (bracket.compactSize === 3 && semi?.loserId === athleteId) return 3;
    return null;
  }
  const finalRound = Math.log2(bracket.size) - 1;
  const finalMatch = bracket.matches.find((match) => match.round === finalRound);
  const smallMatch = getMatch(bracket, 'small-final');
  if (finalMatch?.winnerId === athleteId) return 1;
  if (finalMatch?.loserId === athleteId) return 2;
  if (smallMatch?.winnerId === athleteId) return 3;
  if (smallMatch?.loserId === athleteId) return 4;
  return null;
}
function finalProtocolGridComplete(categoryId) {
  const bracket = categoryState(categoryId).bracket;
  if (!bracket?.matches?.length) return false;
  const finalRound = Math.max(...bracket.matches.map((match) => match.round ?? 0));
  const finalMatch = bracket.matches.find((match) => match.round === finalRound && match.id !== 'small-final') || bracket.matches.find((match) => match.round === finalRound);
  if (!finalMatch?.winnerId) return false;
  return bracket.matches.every((match) => (!match.athlete1 && !match.athlete2) || Boolean(match.winnerId));
}
function finalProtocolFinalistIds(categoryId) {
  const ids = new Set();
  categoryState(categoryId).bracket?.matches?.forEach((match) => {
    if (match.athlete1) ids.add(match.athlete1);
    if (match.athlete2) ids.add(match.athlete2);
  });
  return ids;
}
function finalProtocolExportCompare(categoryId, a, b, gridComplete) {
  if (!gridComplete) return (bestTime(categoryId, a.id) ?? Infinity) - (bestTime(categoryId, b.id) ?? Infinity) || String(a.name || '').localeCompare(String(b.name || ''), 'ru');
  const finalistIds = finalProtocolFinalistIds(categoryId);
  const finalistA = finalistIds.has(a.id);
  const finalistB = finalistIds.has(b.id);
  if (finalistA !== finalistB) return finalistA ? -1 : 1;
  if (finalistA && finalistB) {
    const placeA = finalProtocolPlace(categoryId, a.id) ?? Infinity;
    const placeB = finalProtocolPlace(categoryId, b.id) ?? Infinity;
    if (placeA !== placeB) return placeA - placeB;
    const eliminationA = finalProtocolEliminationRank(categoryId, a.id);
    const eliminationB = finalProtocolEliminationRank(categoryId, b.id);
    if (eliminationA !== eliminationB) return eliminationA - eliminationB;
    const koA = finalProtocolBestKoTime(categoryId, a.id);
    const koB = finalProtocolBestKoTime(categoryId, b.id);
    if (koA !== koB) return koA - koB;
  }
  return (bestTime(categoryId, a.id) ?? Infinity) - (bestTime(categoryId, b.id) ?? Infinity) || String(a.name || '').localeCompare(String(b.name || ''), 'ru');
}
function finalProtocolEliminationRank(categoryId, athleteId) {
  const bracket = categoryState(categoryId).bracket;
  if (!bracket) return Infinity;
  const finalRound = Math.log2(bracket.size) - 1;
  const match = bracket.matches.find((item) => item.loserId === athleteId && item.id !== 'small-final' && item.round < finalRound);
  if (!match) return Infinity;
  let start = 5;
  for (let round = finalRound - 2; round > match.round; round -= 1) start += bracket.size / (2 ** (round + 1));
  return start;
}
function finalProtocolBestKoTime(categoryId, athleteId) {
  const logged = (state.raceLog || []).filter((entry) => entry.phase === 'finals' && entry.categoryId === categoryId && entry.athleteId === athleteId && !entry.dq && Number.isFinite(entry.adjustedTime)).map((entry) => entry.adjustedTime);
  const bracket = categoryState(categoryId).bracket;
  bracket?.matches?.forEach((match) => { if (![match.athlete1, match.athlete2].includes(athleteId)) return; ensureMatchRaces(match).forEach((race, index) => { const stored = finalRaceStoredValue(categoryId, match, index, athleteId); if (Number.isFinite(stored.value)) logged.push(stored.value); }); });
  return logged.length ? Math.min(...logged) : Infinity;
}
function finalProtocolHasResult(categoryId, athleteId) { const category = categoryState(categoryId); if ([1, 2].some((attempt) => Number.isFinite(getTime(categoryId, athleteId, attempt)))) return true; if ([1, 2].some((attempt) => Number(category.falseStarts?.[attempt]?.[athleteId] || 0) > 0)) return true; return (state.raceLog || []).some((entry) => entry.categoryId === categoryId && entry.athleteId === athleteId && (Number.isFinite(entry.rawTime) || Number.isFinite(entry.adjustedTime) || Number(entry.falseStarts || 0) > 0)); }
function finalProtocolAthleteCompare(a, b) {
  const categoryA = categoryForAthlete(a);
  const categoryB = categoryForAthlete(b);
  const hasResultA = finalProtocolHasResult(categoryA.id, a.id);
  const hasResultB = finalProtocolHasResult(categoryB.id, b.id);
  if (categoryA.id === categoryB.id && hasResultA !== hasResultB) return hasResultA ? -1 : 1;
  const noResultDqA = !hasResultA && (categoryA.dq?.[1]?.[a.id] || categoryA.dq?.[2]?.[a.id]);
  const noResultDqB = !hasResultB && (categoryB.dq?.[1]?.[b.id] || categoryB.dq?.[2]?.[b.id]);
  if (categoryA.id === categoryB.id && noResultDqA !== noResultDqB) return noResultDqA ? 1 : -1;
  const ageA = sortedAgeGroups().findIndex((group) => group.id === categoryA.ageId);
  const ageB = sortedAgeGroups().findIndex((group) => group.id === categoryB.ageId);
  if (ageA !== ageB) return ageA - ageB;
  const girlsA = categoryA.gender === 'girls' || categoryA.gender === 'women';
  const girlsB = categoryB.gender === 'girls' || categoryB.gender === 'women';
  if (girlsA !== girlsB) return girlsA ? -1 : 1;
  if (categoryA.id !== categoryB.id) return categoryA.label.localeCompare(categoryB.label, 'ru');
  const placeA = finalProtocolPlace(categoryA.id, a.id) ?? Infinity;
  const placeB = finalProtocolPlace(categoryB.id, b.id) ?? Infinity;
  if (placeA !== placeB) return placeA - placeB;
  const eliminationA = finalProtocolEliminationRank(categoryA.id, a.id);
  const eliminationB = finalProtocolEliminationRank(categoryB.id, b.id);
  if (eliminationA !== eliminationB) return eliminationA - eliminationB;
  const koA = finalProtocolBestKoTime(categoryA.id, a.id);
  const koB = finalProtocolBestKoTime(categoryB.id, b.id);
  if (koA !== koB) return koA - koB;
  const qualificationA = bestTime(categoryA.id, a.id) ?? Infinity;
  const qualificationB = bestTime(categoryB.id, b.id) ?? Infinity;
  if (qualificationA !== qualificationB) return qualificationA - qualificationB;
  return String(a.name || '').localeCompare(String(b.name || ''), 'ru');
}

function finalProtocolBestDisplay(categoryId, athleteId, gridComplete = true) {
  if (!gridComplete) return '';
  const values = [];
  const bracket = categoryState(categoryId).bracket;
  bracket?.matches?.forEach((match) => {
    if (![match.athlete1, match.athlete2].includes(athleteId)) return;
    ensureMatchRaces(match).forEach((race, index) => {
      const stored = finalProtocolStoredValue(categoryId, match, index, athleteId);
      if (Number.isFinite(stored?.value)) values.push(stored.value);
    });
  });
  (state.raceLog || []).filter((entry) => entry.phase === 'finals' && entry.categoryId === categoryId && entry.athleteId === athleteId && !entry.dq).forEach((entry) => {
    if (Number.isFinite(entry.adjustedTime)) values.push(entry.adjustedTime);
    else if (Number.isFinite(entry.rawTime)) values.push(entry.rawTime);
  });
  if (values.length) return Math.min(...values);
  const hasDq = (state.raceLog || []).some((entry) => entry.phase === 'finals' && entry.categoryId === categoryId && entry.athleteId === athleteId && entry.dq)
    || bracket?.matches?.some((match) => [match.athlete1, match.athlete2].includes(athleteId) && ensureMatchRaces(match).some((race, index) => finalProtocolStoredValue(categoryId, match, index, athleteId)?.value === 'DQ'));
  return hasDq ? 'DQ' : '';
}

function exportFinalProtocolWorkbook() {
  if (!state.roster.length) return showToast('В текущем списке нет спортсменов');
  ensureXlsx().then(() => {
    const categories = publishableProtocolCategories();
    const rows = [[state.eventName || 'СОРЕВНОВАНИЕ'], [`${state.eventDate || ''} · ИТОГОВЫЙ ПРОТОКОЛ`], []];
    const merges = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } },
    ];
    const categoryRows = [];
    const headerRows = [];
    const resultRows = [];
    categories.forEach((category) => {
      const categoryStart = rows.length;
      rows.push([`Категория: ${category.label}`, '', '', '', '', '', '']);
      merges.push({ s: { r: categoryStart, c: 0 }, e: { r: categoryStart, c: 6 } });
      categoryRows.push(categoryStart);
      const headerRow = rows.length;
      rows.push(['Место', 'ФИО', 'Д.Р.', 'Субъект РФ', 'Разряд/звание', 'ЛВК', 'ЛВФ']);
      headerRows.push(headerRow);
      const gridComplete = finalProtocolGridComplete(category.id);
      const athletes = state.roster.filter((athlete) => categoryForAthlete(athlete)?.id === category.id).sort((a, b) => finalProtocolExportCompare(category.id, a, b, gridComplete));
      athletes.forEach((athlete, index) => {
        resultRows.push(rows.length);
        rows.push([
          index + 1,
          athlete.name || '',
          formatBirthDate(athlete.birthDate, athlete.age),
          athlete.region || athlete.city || '',
          '',
          bestTime(category.id, athlete.id) ?? '',
          finalProtocolBestDisplay(category.id, athlete.id, gridComplete),
        ].map((value) => value === '' || value === null || value === undefined ? '-' : value));
      });
      rows.push([]);
    });
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    sheet['!merges'] = merges;
    publishableProtocolSetup(sheet, 'portrait', 7);
    publishableProtocolStyleRow(sheet, 0, 7, '0D2224', 'FFFFFF', true);
    publishableProtocolStyleRow(sheet, 1, 7, 'D8E8E2', '0D2224', true);
    categoryRows.forEach((row) => publishableProtocolStyleRow(sheet, row, 7, 'F2A65A', '0D2224', true));
    headerRows.forEach((row) => publishableProtocolStyleRow(sheet, row, 7, '6E7FA4', 'FFFFFF', true));
    rows.forEach((row, rowIndex) => row.forEach((value, columnIndex) => {
      const cell = sheet[XLSX.utils.encode_cell({ c: columnIndex, r: rowIndex })];
      if (columnIndex === 0 && rowIndex > 1 && value !== '' && !categoryRows.includes(rowIndex) && !headerRows.includes(rowIndex)) publishableProtocolStyle(cell, 'FADBD8', 'C00000', true);
      if (value === 'DQ') publishableProtocolStyle(cell, 'FADBD8', '9C1818', true);
    }));
    publishableProtocolNoWrapRows(sheet, [{ row: 0, width: 7 }, { row: 1, width: 7 }, ...categoryRows.map((row) => ({ row, width: 7 })), ...headerRows.map((row) => ({ row, width: 7 }))]);
    publishableProtocolSetFontSize(sheet, Array.from({ length: rows.length - 2 }, (_, index) => index + 2), 7, 12);
    publishableProtocolSetFontSize(sheet, [0, 1, ...categoryRows, ...headerRows], 7, 11);
    resultRows.forEach((row) => [0, 5, 6].forEach((column) => publishableProtocolBold(sheet, row, column)));
    sheet['!cols'] = [{ wch: 8 }, { wch: 30 }, { wch: 14 }, { wch: 24 }, { wch: 11 }, { wch: 12 }, { wch: 12 }];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Итоговый протокол');
    const eventPart = (state.eventName || 'соревнование').replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 40);
    saveWorkbookFile(workbook, `${eventPart || 'соревнование'}_итоговый_протокол.xlsx`);
    showToast('Итоговый протокол выгружен');
  }).catch(() => showToast('Не удалось загрузить библиотеку Excel'));
}

function exportTechnicalProtocolWorkbook() { if (!state.roster.length) return showToast('В текущем списке нет спортсменов'); ensureXlsx().then(() => { const finalColumns = finalProtocolMatches(); const protocolRoster = state.roster.slice().sort(finalProtocolAthleteCompare); const groupPlaceCounters = new Map(); const rows = protocolRoster.map((athlete) => { const category = categoryForAthlete(athlete); const bracket = categoryState(category.id).bracket; const categoryColumns = finalColumns.filter((column) => column.categoryId === category.id); const attempt1Log = latestQualificationLog(category.id, athlete.id, 1); const attempt2Log = latestQualificationLog(category.id, athlete.id, 2); const row = { Athlete: athlete.name, Category: category.label, Region: athlete.region || athlete.city || '', RR: athlete.rating || '', 'TT1': isQualificationDQ(category.id, athlete.id, 1) ? 'DQ' : (getTime(category.id, athlete.id, 1) ?? ''), 'TT1 Pen': getPenalty(category.id, athlete.id, 1) || '', 'TT1 FS': categoryState(category.id).falseStarts?.[1]?.[athlete.id] || '', 'TT2': isQualificationDQ(category.id, athlete.id, 2) ? 'DQ' : (getTime(category.id, athlete.id, 2) ?? ''), 'TT2 Pen': getPenalty(category.id, athlete.id, 2) || '', 'TT2 FS': categoryState(category.id).falseStarts?.[2]?.[athlete.id] || '', 'Best TT': bestTime(category.id, athlete.id) ?? '' }; const finalValues = []; categoryColumns.forEach((column) => { const match = bracket ? getMatch(bracket, column.matchId) : null; const stored = match ? finalProtocolStoredValue(category.id, match, column.raceIndex, athlete.id) : null; const value = stored?.value ?? null; row[column.key] = finalProtocolValue(value); row[column.penaltyKey] = stored?.penalties || ''; row[column.falseStartKey] = stored?.falseStarts || ''; if (stored && value !== null && value !== undefined) finalValues.push(value); }); const numericFinalValues = finalValues.filter((value) => Number.isFinite(value)); row['Best KO Time'] = numericFinalValues.length ? Math.min(...numericFinalValues) : finalValues.includes('DQ') ? 'DQ' : ''; const hasResult = finalProtocolHasResult(category.id, athlete.id); const groupPlace = (groupPlaceCounters.get(category.id) || 0) + 1; if (hasResult) groupPlaceCounters.set(category.id, groupPlace); row.Place = hasResult ? groupPlace : ''; return row; }); const sheet = XLSX.utils.json_to_sheet(rows); sheet['!cols'] = Object.keys(rows[0] || {}).map((key) => ({ wch: key === 'Athlete' ? 24 : key === 'Category' ? 20 : key === 'RR' ? 6 : key === 'Region' ? 22 : key.startsWith('Pen ') || key.startsWith('FS ') ? 6 : 6 })); const workbook = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(workbook, sheet, 'Final Protocol'); const eventPart = (state.eventName || 'competition').replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 40); saveWorkbookFile(workbook, `${eventPart || 'competition'}_final_protocol.xlsx`); showToast('Final protocol exported'); }).catch(() => showToast('Не удалось загрузить библиотеку Excel')); }
function publishableProtocolCategories() {
  const ageOrder = new Map(sortedAgeGroups().map((group, index) => [group.id, index]));
  return CATEGORIES.filter((category) => activeCategoryIds().includes(category.id)).sort((a, b) => (ageOrder.get(a.ageId) ?? 999) - (ageOrder.get(b.ageId) ?? 999) || a.label.localeCompare(b.label, 'ru'));
}
function publishableProtocolStyle(cell, fill, fontColor = '0D2224', bold = false) {
  if (!cell) return;
  cell.s = { fill: { patternType: 'solid', fgColor: { rgb: fill } }, font: { name: 'Arial', sz: 10, bold, color: { rgb: fontColor } }, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } };
}
function publishableProtocolBold(sheet, row, column) {
  const cell = sheet[XLSX.utils.encode_cell({ c: column, r: row })];
  if (!cell) return;
  cell.s ||= {};
  cell.s.font ||= { name: 'Arial', color: { rgb: '0D2224' } };
  cell.s.font.bold = true;
}
function publishableProtocolStyleRow(sheet, row, width, fill, fontColor = '0D2224', bold = false) {
  for (let column = 0; column < width; column += 1) {
    const address = XLSX.utils.encode_cell({ c: column, r: row });
    if (!sheet[address]) sheet[address] = { t: 's', v: '' };
    publishableProtocolStyle(sheet[address], fill, fontColor, bold);
  }
}
function publishableProtocolSetFontSize(sheet, rows, width, size = 14) {
  rows.forEach((row) => {
    for (let column = 0; column < width; column += 1) {
      const cell = sheet[XLSX.utils.encode_cell({ c: column, r: row })];
      if (!cell) continue;
      cell.s ||= {};
      cell.s.font ||= { name: 'Arial', color: { rgb: '0D2224' } };
      cell.s.font.name ||= 'Arial';
      cell.s.font.sz = size;
    }
  });
}
function publishableProtocolNoWrapRows(sheet, rows) {
  rows.forEach(({ row, width }) => {
    for (let column = 0; column < width; column += 1) {
      const cell = sheet[XLSX.utils.encode_cell({ c: column, r: row })];
      if (!cell?.s) continue;
      cell.s.alignment ||= {};
      cell.s.alignment.wrapText = false;
      cell.s.alignment.shrinkToFit = true;
    }
  });
}
function publishableProtocolSetup(sheet, orientation, width) {
  const raceColumns = width >= 18 && (width - 6) % 4 === 0 ? width - 6 : 0;
  sheet['!cols'] = raceColumns ? [{ wch: 23 }, { wch: 19 }, { wch: 5 }, { wch: 2 }, ...Array.from({ length: raceColumns }, (_, index) => ({ wch: [8, 5, 5, 8][index % 4] })), { wch: 8 }, { wch: 6 }] : Array.from({ length: width }, (_, index) => ({ wch: index === 1 ? 27 : index === 2 ? 20 : index === 3 ? 7 : index >= 4 ? 9 : 6 }));
  sheet['!pageSetup'] = { paperSize: 9, orientation, fitToWidth: 1, fitToHeight: 0, scale: 80 };
  sheet['!margins'] = { left: 0.25, right: 0.25, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 };
  sheet['!printOptions'] = { gridLines: false };
}
function publishableProtocolRaceTime(stored) {
  if (!stored || stored.value === null || stored.value === undefined) return '';
  if (stored.value === 'DQ') return 'DQ';
  return Number.isFinite(stored.value) && stored.penalties < 5 ? Number((stored.value - stored.penalties * 0.2).toFixed(3)) : stored.value;
}
function exportPublishableProtocolWorkbook() {
  if (!state.roster.length) return showToast('В текущем списке нет спортсменов');
  ensureXlsx().then(() => {
    const categories = publishableProtocolCategories();
    const qualificationRows = [[state.eventName || 'СОРЕВНОВАНИЕ'], [`${state.eventDate || ''} · КВАЛИФИКАЦИОННЫЕ ЗАБЕГИ`], []];
    const qualificationMerges = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 12 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: 12 } }];
    const qualificationCategoryRows = [];
    categories.forEach((category) => {
      const start = qualificationRows.length;
      qualificationRows.push([category.label, '', '', '', '', '', '', '', '', '', '', '', '']);
      qualificationMerges.push({ s: { r: start, c: 0 }, e: { r: start, c: 12 } });
      qualificationCategoryRows.push(start);
      qualificationRows.push(['№', 'Спортсмен', 'Субъект РФ', 'RR', 'Time1', 'Pen1', 'FS1', 'Total1', 'Time2', 'Pen2', 'FS2', 'Total2', 'Лучшее']);
      const athletes = state.roster.filter((athlete) => categoryForAthlete(athlete)?.id === category.id).sort((a, b) => (bestTime(category.id, a.id) ?? Infinity) - (bestTime(category.id, b.id) ?? Infinity) || String(a.name || '').localeCompare(String(b.name || ''), 'ru'));
      athletes.forEach((athlete, index) => {
        const cat = categoryState(category.id);
        const t1 = isQualificationDQ(category.id, athlete.id, 1) ? 'DQ' : (getTime(category.id, athlete.id, 1) ?? '');
        const t2 = isQualificationDQ(category.id, athlete.id, 2) ? 'DQ' : (getTime(category.id, athlete.id, 2) ?? '');
        const p1 = getPenalty(category.id, athlete.id, 1) || '';
        const p2 = getPenalty(category.id, athlete.id, 2) || '';
        qualificationRows.push([index + 1, athlete.name, athlete.region || athlete.city || '', athlete.rating || '', t1, p1, cat.falseStarts?.[1]?.[athlete.id] || '', t1, t2, p2, cat.falseStarts?.[2]?.[athlete.id] || '', t2, bestTime(category.id, athlete.id) ?? '']);
      });
      qualificationRows.push([]);
    });
    const qualificationSheet = XLSX.utils.aoa_to_sheet(qualificationRows);
    qualificationSheet['!merges'] = qualificationMerges;
    publishableProtocolSetup(qualificationSheet, 'portrait', 13);
    publishableProtocolStyleRow(qualificationSheet, 0, 13, '0D2224', 'FFFFFF', true);
    publishableProtocolStyleRow(qualificationSheet, 1, 13, 'D8E8E2', '0D2224', true);
    qualificationCategoryRows.forEach((row) => { publishableProtocolStyleRow(qualificationSheet, row, 13, 'F2A65A', '0D2224', true); publishableProtocolStyleRow(qualificationSheet, row + 1, 13, 'CFE2F3', '0D2224', true); });
    qualificationRows.forEach((row, rowIndex) => { row.forEach((value, columnIndex) => { if (['Total1', 'Total2', 'Лучшее'].includes(String(value))) publishableProtocolStyle(qualificationSheet[XLSX.utils.encode_cell({ c: columnIndex, r: rowIndex })], 'D9EAD3', '0D2224', true); if (value === 'DQ') publishableProtocolStyle(qualificationSheet[XLSX.utils.encode_cell({ c: columnIndex, r: rowIndex })], 'FADBD8', '9C1818', true); }); if (Number.isInteger(row[0])) [7, 11, 12].forEach((column) => publishableProtocolBold(qualificationSheet, rowIndex, column)); });
    publishableProtocolNoWrapRows(qualificationSheet, [{ row: 0, width: 13 }, { row: 1, width: 13 }, ...qualificationCategoryRows.flatMap((row) => [{ row, width: 13 }, { row: row + 1, width: 13 }])]);
    publishableProtocolSetFontSize(qualificationSheet, Array.from({ length: qualificationRows.length - 2 }, (_, index) => index + 2), 13, 12);
    publishableProtocolSetFontSize(qualificationSheet, [0, 1, ...qualificationCategoryRows], 13, 11);
    publishableProtocolSetFontSize(qualificationSheet, qualificationCategoryRows.map((row) => row + 1), 13, 10);

    const finalRows = [[state.eventName || 'СОРЕВНОВАНИЕ'], [`${state.eventDate || ''} · ФИНАЛЬНЫЕ ЗАЕЗДЫ`], []];
    const finalMerges = [];
    const finalCategoryRows = [];
    const finalMatchHeaderRows = [];
    const finalMatchFieldHeaderRows = [];
    const finalResultCells = [];
    let finalWidth = 18;
    categories.forEach((category) => {
      const bracket = categoryState(category.id).bracket;
      const matches = bracket ? bracket.matches.slice().filter((match) => !(bracket.compactSize === 3 && match.id === 'small-final')) : [];
      if (bracket) {
        const smallIndex = matches.findIndex((match) => match.id === 'small-final');
        if (smallIndex >= 0) { const [smallMatch] = matches.splice(smallIndex, 1); const finalIndex = matches.findIndex((match) => finalProtocolRoundLabel(bracket, match) === 'F'); matches.splice(finalIndex >= 0 ? finalIndex : matches.length, 0, smallMatch); }
      }
      const categoryStart = finalRows.length;
      finalRows.push([`${state.eventName || 'ФРИСТАЙЛ'} — ${category.label}, финалы`, '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']);
      finalMerges.push({ s: { r: categoryStart, c: 0 }, e: { r: categoryStart, c: finalWidth - 1 } });
      finalCategoryRows.push({ start: categoryStart, width: finalWidth });
      if (!bracket) finalRows.push(['', 'Финальная сетка не сформирована']);
      matches.forEach((match) => {
        const matchStart = finalRows.length;
        const loggedRaceCount = (state.raceLog || []).filter((entry) => entry.phase === 'finals' && entry.categoryId === category.id && entry.matchId === match.id && Number.isInteger(entry.raceIndex)).reduce((count, entry) => Math.max(count, entry.raceIndex + 1), 0);
        const raceCount = Math.min(5, Math.max(3, ensureMatchRaces(match).length, loggedRaceCount));
        const matchWidth = 6 + raceCount * 4;
        finalWidth = Math.max(finalWidth, matchWidth);
        finalRows.push(['Спортсмен', '', '', '', ...Array.from({ length: raceCount }, (_, raceIndex) => [`Забег ${raceIndex + 1}`, '', '', '']).flat(), 'Результат', '']);
        finalMerges.push({ s: { r: matchStart, c: 0 }, e: { r: matchStart, c: 3 } });
        Array.from({ length: raceCount }, (_, index) => 4 + index * 4).forEach((column) => finalMerges.push({ s: { r: matchStart, c: column }, e: { r: matchStart, c: column + 3 } }));
        finalMerges.push({ s: { r: matchStart, c: matchWidth - 2 }, e: { r: matchStart, c: matchWidth - 1 } });
        finalMatchHeaderRows.push({ row: matchStart, width: matchWidth }, { row: matchStart + 1, width: matchWidth });
        finalMatchFieldHeaderRows.push({ row: matchStart + 1, width: matchWidth });
        finalRows.push(['Фамилия Имя', 'Субъект РФ', 'RR', '', ...Array.from({ length: raceCount }, () => ['Time', 'Pen', 'FS', 'Total']).flat(), 'Победы', 'Plc']);
        [match.athlete1, match.athlete2].forEach((athleteId) => {
          const athlete = athleteById(athleteId);
          const values = Array.from({ length: raceCount }, (_, raceIndex) => raceIndex).flatMap((raceIndex) => {
            const stored = athleteId ? finalProtocolStoredValue(category.id, match, raceIndex, athleteId) : null;
            return [publishableProtocolRaceTime(stored), stored?.penalties || '', stored?.falseStarts || '', stored ? finalProtocolValue(stored.value) : ''];
          });
          let wins = 0;
          if (athleteId) Array.from({ length: raceCount }, (_, raceIndex) => raceIndex).forEach((raceIndex) => {
            const own = finalProtocolStoredValue(category.id, match, raceIndex, athleteId);
            const opponentId = athleteId === match.athlete1 ? match.athlete2 : match.athlete1;
            const opponent = opponentId ? finalProtocolStoredValue(category.id, match, raceIndex, opponentId) : null;
            if (Number.isFinite(own?.value) && (opponent?.value === 'DQ' || (Number.isFinite(opponent?.value) && own.value < opponent.value))) wins += 1;
          });
          const place = athleteId && match.winnerId === athleteId ? 1 : athleteId && match.loserId === athleteId ? 2 : '';
          finalResultCells.push({ row: finalRows.length, columns: [...Array.from({ length: raceCount }, (_, index) => 7 + index * 4), matchWidth - 2, matchWidth - 1] });
          finalRows.push([athlete?.name || '', athlete?.region || athlete?.city || '', athlete?.rating || '', '', ...values, wins || '', place]);
        });
        finalRows.push([]);
      });
      finalRows.push([]);
    });
    finalMerges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: finalWidth - 1 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: finalWidth - 1 } });
    const finalSheet = XLSX.utils.aoa_to_sheet(finalRows);
    finalSheet['!merges'] = finalMerges;
    publishableProtocolSetup(finalSheet, 'portrait', finalWidth);
    publishableProtocolStyleRow(finalSheet, 0, finalWidth, '0D2224', 'FFFFFF', true);
    publishableProtocolStyleRow(finalSheet, 1, finalWidth, 'D8E8E2', '0D2224', true);
    finalCategoryRows.forEach(({ start, width }) => publishableProtocolStyleRow(finalSheet, start, width, 'F2A65A', '0D2224', true));
    finalMatchHeaderRows.forEach(({ row, width }) => publishableProtocolStyleRow(finalSheet, row, width, '6E7FA4', 'FFFFFF', true));
    finalRows.forEach((row, rowIndex) => row.forEach((value, columnIndex) => {
      const cell = finalSheet[XLSX.utils.encode_cell({ c: columnIndex, r: rowIndex })];
      if (['Забег 1', 'Забег 2', 'Забег 3', 'Забег 4', 'Забег 5', 'Результат', 'Фамилия Имя', 'Субъект РФ', 'RR', 'Time', 'Pen', 'FS', 'Total', 'Победы', 'Plc'].includes(String(value))) publishableProtocolStyle(cell, '6E7FA4', 'FFFFFF', true);
      if (['Total', 'Победы', 'Plc'].includes(String(value))) publishableProtocolStyle(cell, 'D9EAD3', '0D2224', true);
      if (value === 'DQ') publishableProtocolStyle(cell, 'FADBD8', '9C1818', true);
    }));
    finalResultCells.forEach(({ row, columns }) => columns.forEach((column) => publishableProtocolBold(finalSheet, row, column)));
    publishableProtocolNoWrapRows(finalSheet, [{ row: 0, width: finalWidth }, { row: 1, width: finalWidth }, ...finalCategoryRows.map(({ start, width }) => ({ row: start, width })), ...finalMatchHeaderRows]);
    publishableProtocolSetFontSize(finalSheet, Array.from({ length: finalRows.length - 2 }, (_, index) => index + 2), finalWidth, 12);
    publishableProtocolSetFontSize(finalSheet, [0, 1, ...finalCategoryRows.map(({ start }) => start), ...finalMatchHeaderRows.map(({ row }) => row)], finalWidth, 11);
    publishableProtocolSetFontSize(finalSheet, finalMatchFieldHeaderRows.map(({ row }) => row), finalWidth, 10);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, qualificationSheet, 'Квалификация');
    XLSX.utils.book_append_sheet(workbook, finalSheet, 'Финалы');
    const eventPart = (state.eventName || 'соревнование').replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 40);
    saveWorkbookFile(workbook, `${eventPart || 'соревнование'}_подробный_протокол.xlsx`);
    showToast('Подробный протокол выгружен');
  }).catch(() => showToast('Не удалось загрузить библиотеку Excel'));
}
function closeProtocolExportModal() { $('#protocolExportModal').classList.add('hidden'); }
function openProtocolExportModal() { if (!state.roster.length) return showToast('В текущем списке нет спортсменов'); closeListsModal(); $('#protocolExportModal').classList.remove('hidden'); }
function exportSelectedProtocol(mode) { closeProtocolExportModal(); if (mode === 'publishable') exportPublishableProtocolWorkbook(); else exportFinalProtocolWorkbook(); }
function closeQualificationExportModal() { $('#qualificationExportModal').classList.add('hidden'); }
function backToListsFromQualificationExport() { closeQualificationExportModal(); openListsModal(); }
function wireListsModalOutsideClose() {
  const closeHandlers = { listsModal: closeListsModal, protocolExportModal: closeProtocolExportModal, qualificationExportModal: closeQualificationExportModal, importModal: cancelImport, correctionsModal: closeCorrectionsModal, addGroupModal: closeAddGroup };
  let suppressNextClick = false;
  document.addEventListener('pointerdown', (event) => { const modal = event.target.closest('.modal'); if (!modal || modal.classList.contains('hidden') || event.target !== modal) return; event.preventDefault(); event.stopPropagation(); suppressNextClick = true; closeHandlers[modal.id]?.(); });
  document.addEventListener('click', (event) => { if (!suppressNextClick) return; suppressNextClick = false; event.preventDefault(); event.stopPropagation(); }, true);
}
function openQualificationExportModal() { if (!state.roster.length) return showToast('В текущем списке нет спортсменов'); closeListsModal(); const host = $('#qualificationExportGroups'); const ageOrder = new Map(sortedAgeGroups().map((group, index) => [group.id, index])); const categories = CATEGORIES.filter((category) => activeCategoryIds().includes(category.id)).sort((a, b) => ageOrder.get(a.ageId) - ageOrder.get(b.ageId) || a.label.localeCompare(b.label, 'ru')); host.innerHTML = categories.map((category) => { const count = athletesForCategory(category.id).length; return `<label class="qualification-export-option"><input type="checkbox" value="${category.id}" /><span><strong>${escapeHtml(category.label)}</strong><small>${count} уч.</small></span></label>`; }).join(''); $('#qualificationExportModal').classList.remove('hidden'); }
function exportSelectedQualification() { const selectedCategoryIds = $$('#qualificationExportGroups input[type="checkbox"]:checked').map((input) => input.value); if (!selectedCategoryIds.length) return showToast('Выберите хотя бы одну группу для выгрузки'); closeQualificationExportModal(); exportRosterWorkbook(selectedCategoryIds); }
function qualificationExportGroupLabel(athlete) { const category = categoryForAthlete(athlete); const age = AGE_GROUPS.find((group) => group.id === category.ageId); const shortAge = (age?.short || String(athlete.age)).replace('—', '-'); return category.gender === 'merged' ? category.label : `${shortAge} ${category.label.split(' · ')[1]}`; }
function exportRosterWorkbook(selectedCategoryIds = activeCategoryIds()) { if (!state.roster.length) return showToast('В текущем списке нет спортсменов'); const selected = new Set(selectedCategoryIds); const roster = state.roster.filter((athlete) => selected.has(categoryForAthlete(athlete)?.id)); if (!roster.length) return showToast('В выбранных группах нет спортсменов'); ensureXlsx().then(() => { const rows = roster.map((athlete) => { const category = categoryForAthlete(athlete); const falseStarts = categoryState(category.id).falseStarts || {}; const result = (attempt) => isQualificationDQ(category.id, athlete.id, attempt) ? 'DQ' : (getTime(category.id, athlete.id, attempt) ?? ''); const penalty = (attempt) => getPenalty(category.id, athlete.id, attempt) || ''; return { 'Спортсмен': athlete.name, 'Группа': qualificationExportGroupLabel(athlete), 'TT1': result(1), 'Штраф 1': penalty(1), 'ФС 1': falseStarts[1]?.[athlete.id] || '', 'TT2': result(2), 'Штраф 2': penalty(2), 'ФС 2': falseStarts[2]?.[athlete.id] || '', 'Лучшее': bestTime(category.id, athlete.id) ?? '' }; }); const sheet = XLSX.utils.json_to_sheet(rows); sheet['!cols'] = [{ wch: 30 }, { wch: 19 }, { wch: 10 }, { wch: 10 }, { wch: 7 }, { wch: 10 }, { wch: 10 }, { wch: 7 }, { wch: 11 }]; sheet['!pageSetup'] = { paperSize: 9, orientation: 'portrait', fitToWidth: 1, fitToHeight: 0, scale: 80 }; sheet['!margins'] = { left: 0.25, right: 0.25, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 }; sheet['!printOptions'] = { gridLines: false }; sheet['!autofilter'] = { ref: `A1:I${rows.length + 1}` }; const workbook = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(workbook, sheet, 'Квалификация'); const eventPart = (state.eventName || 'соревнование').replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 40); saveWorkbookFile(workbook, `${eventPart || 'соревнование'}_квалификация.xlsx`); showToast('Результаты квалификации выгружены'); }).catch(() => showToast('Не удалось загрузить библиотеку Excel')); }
function resetSavedData() { if (!confirm('Очистить сохранённые данные и вернуть заводские настройки?')) return; localStorage.clear(); sessionStorage.clear(); const separator = location.pathname.includes('?') ? '&' : '?'; location.replace(`${location.pathname}${separator}factory-reset=${Date.now()}${location.hash}`); }
function cancelImport() { pendingImport = null; $('#importModal').classList.add('hidden'); }
function backToListsFromImport() { cancelImport(); openListsModal(); }
function clearRoster() {
  if (!confirm('Очистить список спортсменов и результаты?')) return;
  state.roster = [];
  state.enabledAgeGroups = AGE_GROUPS.map((group) => group.id);
  state.enabledCategories = CATEGORIES.map((category) => category.id);
  state.disabledCategories = [...disabledCategoryIds];
  state.categories = createCategoryStates();
  state.phase = 'qualification';
  state.lanes = lanesForRoster([]);
  state.phaseLanes = { qualification: state.lanes, finals: [createLane(), createLane()] };
  state.selectedFinalCategory = CATEGORIES[0].id;
  state.activity = [];
  state.raceLog = [];
  persist('Список и результаты очищены');
  renderAll();
  showToast('Список, результаты и финальные сетки очищены');
}

function qualificationRanking(categoryId) { return athletesForCategory(categoryId).slice().sort((a, b) => qualificationBestSortValue(categoryId, a.id) - qualificationBestSortValue(categoryId, b.id) || Number(b.rating) - Number(a.rating)); }
function roundLabel(size, round) { const finalRound = Math.log2(size) - 1; if (round === finalRound) return 'Final'; if (round === finalRound - 1) return 'Semi-Final'; const stageSize = 2 ** (finalRound - round + 1); return stageSize === 8 ? 'Quarter-Final' : `Round of ${stageSize}`; }
function buildBracket(categoryId, size) { const seeded = qualificationRanking(categoryId).filter((athlete) => Number.isFinite(bestTime(categoryId, athlete.id))); const count = seeded.length; if (count === 2) { const matches = [{ id: 'r0m0', round: 0, index: 0, label: 'Final', athlete1: seeded[0]?.id || null, athlete2: seeded[1]?.id || null, time1: null, time2: null, winnerId: null, loserId: null }]; const bracket = { size: 2, compactSize: 2, matches, selectedMatchId: 'r0m0' }; resolveAutoAdvances(bracket, categoryId); return bracket; } if (count === 3) { const matches = [{ id: 'r0m0', round: 0, index: 0, label: 'Semi-Final', athlete1: seeded[1]?.id || null, athlete2: seeded[2]?.id || null, time1: null, time2: null, winnerId: null, loserId: null, isThirdPlaceSource: true }, { id: 'r1m0', round: 1, index: 0, label: 'Final', athlete1: seeded[0]?.id || null, athlete2: null, time1: null, time2: null, winnerId: null, loserId: null }]; const bracket = { size: 4, compactSize: 3, matches, selectedMatchId: 'r0m0' }; resolveAutoAdvances(bracket, categoryId); return bracket; } const seededFinalists = seeded.slice(0, size); const matches = []; const rounds = Math.log2(size); for (let index = 0; index < size / 2; index += 1) matches.push({ id: `r0m${index}`, round: 0, index, label: roundLabel(size, 0), athlete1: seededFinalists[index]?.id || null, athlete2: seededFinalists[size - index - 1]?.id || null, time1: null, time2: null, winnerId: null, loserId: null }); for (let round = 1; round < rounds; round += 1) for (let index = 0; index < size / (2 ** (round + 1)); index += 1) matches.push({ id: `r${round}m${index}`, round, index, label: roundLabel(size, round), athlete1: null, athlete2: null, time1: null, time2: null, winnerId: null, loserId: null }); matches.push({ id: 'small-final', round: rounds, index: 0, label: 'Consolation Final', athlete1: null, athlete2: null, time1: null, time2: null, winnerId: null, loserId: null, isSmall: true }); const bracket = { size, matches, selectedMatchId: matches[0]?.id || null }; resolveAutoAdvances(bracket, categoryId); return bracket; }
function getMatch(bracket, id) { return bracket.matches.find((match) => match.id === id); }
function emptyFinalRaces(count = 2) { return Array.from({ length: count }, () => ({ time1: null, time2: null, penalty1: 0, penalty2: 0, falseStarts1: 0, falseStarts2: 0, source1: null, source2: null })); }
function ensureMatchRaces(match) {
  if (!Array.isArray(match.races)) {
    match.races = [];
    if (match.time1 !== null || match.time2 !== null) match.races.push({ time1: match.time1 ?? null, time2: match.time2 ?? null, penalty1: 0, penalty2: 0, falseStarts1: 0, falseStarts2: 0, source1: null, source2: null });
  }
  while (match.races.length < 2) match.races.push({ time1: null, time2: null, penalty1: 0, penalty2: 0, falseStarts1: 0, falseStarts2: 0, source1: null, source2: null });
  match.races.forEach((race) => { race.penalty1 ??= 0; race.penalty2 ??= 0; race.falseStarts1 ??= 0; race.falseStarts2 ??= 0; race.source1 ??= null; race.source2 ??= null; });

  // Keep historical race buttons and timer values available after a bracket
  // recalculation. This restores only missing race data; it never recalculates
  // the bracket and never overwrites a value already present in match.races.
  const logged = new Map();
  (state.raceLog || [])
    .filter((entry) => entry.phase === 'finals' && entry.matchId === match.id && Number.isInteger(entry.raceIndex) && (entry.athleteId === match.athlete1 || entry.athleteId === match.athlete2))
    .forEach((entry) => logged.set(`${entry.raceIndex}|${entry.athleteId}`, entry));
  const maxLoggedRace = [...logged.values()].reduce((max, entry) => Math.max(max, entry.raceIndex), -1);
  while (match.races.length <= maxLoggedRace) match.races.push({ time1: null, time2: null, penalty1: 0, penalty2: 0, falseStarts1: 0, falseStarts2: 0, source1: null, source2: null });
  logged.forEach((entry) => {
    const race = match.races[entry.raceIndex];
    if (!race) return;
    const side = entry.athleteId === match.athlete1 ? '1' : entry.athleteId === match.athlete2 ? '2' : null;
    if (!side) return;
    if (race[`time${side}`] === null || race[`time${side}`] === undefined) race[`time${side}`] = entry.dq ? 'DQ' : entry.adjustedTime;
    if (entry.penalties !== undefined) race[`penalty${side}`] = Number(entry.penalties || 0);
    if (entry.falseStarts !== undefined) race[`falseStarts${side}`] = Number(entry.falseStarts || 0);
    if (entry.source !== undefined) race[`source${side}`] = entry.source || null;
  });
  return match.races;
}
function finalRaceWinner(race, athlete1, athlete2) {
  const dq1 = race.time1 === 'DQ';
  const dq2 = race.time2 === 'DQ';
  const falseStartDQ1 = Number(race.falseStarts1 || 0) >= 2;
  const falseStartDQ2 = Number(race.falseStarts2 || 0) >= 2;
  if (falseStartDQ1 && falseStartDQ2) return null;
  if (falseStartDQ1) return athlete2;
  if (falseStartDQ2) return athlete1;
  if (dq1 && dq2) return null;
  if (dq1 && race.time2 !== null) return athlete2;
  if (dq2 && race.time1 !== null) return athlete1;
  if (Number.isFinite(race.time1) && Number.isFinite(race.time2) && race.time1 !== race.time2) return race.time1 < race.time2 ? athlete1 : athlete2;
  return null;
}
function finalRaceComplete(race) { return Boolean(race && ((race.time1 !== null && race.time1 !== undefined && race.time2 !== null && race.time2 !== undefined) || Number(race.falseStarts1 || 0) >= 2 || Number(race.falseStarts2 || 0) >= 2)); }
function trimUnusedFinalRaces(match) {
  const races = ensureMatchRaces(match);
  while (races.length > 2) {
    const last = races[races.length - 1];
    const hasStoredResult = [last.time1, last.time2].some((value) => value !== null && value !== undefined);
    if (hasStoredResult) break;
    races.pop();
  }
  return races;
}
function finalRaceSelectionAllowed(match, raceIndex) { if (raceIndex <= 0) return true; const races = ensureMatchRaces(match); const previous = races[raceIndex - 1]; return finalRaceComplete(previous); }
function finalMatchHasResult(match) { return ensureMatchRaces(match).some((race) => [race.time1, race.time2].some((value) => value !== null && value !== undefined) || Number(race.falseStarts1 || 0) > 0 || Number(race.falseStarts2 || 0) > 0); }
function laterStageHasResult(bracket, match) {
  const athletes = new Set([match.athlete1, match.athlete2].filter(Boolean));
  if (!athletes.size) return false;
  return bracket.matches.some((candidate) => candidate !== match && candidate.round > match.round && [candidate.athlete1, candidate.athlete2].some((athleteId) => athletes.has(athleteId)) && finalMatchHasResult(candidate));
}
function resolveMatchWinner(match, categoryId) {
  const races = ensureMatchRaces(match);
  const wins = { [match.athlete1]: 0, [match.athlete2]: 0 };
  races.forEach((race) => { const winner = finalRaceWinner(race, match.athlete1, match.athlete2); if (winner) wins[winner] += 1; });
  const allRacesComplete = races.every(finalRaceComplete);
  let winnerId = wins[match.athlete1] >= 2 ? match.athlete1 : wins[match.athlete2] >= 2 ? match.athlete2 : null;
  if (!winnerId && allRacesComplete && races.length >= 5) {
    const athlete1QualificationTime = bestTime(categoryId, match.athlete1);
    const athlete2QualificationTime = bestTime(categoryId, match.athlete2);
    if (Number.isFinite(athlete1QualificationTime) && Number.isFinite(athlete2QualificationTime)) {
      if (athlete1QualificationTime !== athlete2QualificationTime) winnerId = athlete1QualificationTime < athlete2QualificationTime ? match.athlete1 : match.athlete2;
      else {
        const athlete1SecondBest = secondBestTime(categoryId, match.athlete1);
        const athlete2SecondBest = secondBestTime(categoryId, match.athlete2);
        if (Number.isFinite(athlete1SecondBest) || Number.isFinite(athlete2SecondBest)) {
          const athlete1TieBreak = athlete1SecondBest ?? Infinity;
          const athlete2TieBreak = athlete2SecondBest ?? Infinity;
          if (athlete1TieBreak !== athlete2TieBreak) winnerId = athlete1TieBreak < athlete2TieBreak ? match.athlete1 : match.athlete2;
        }
      }
    }
  }
  if (winnerId) trimUnusedFinalRaces(match);
  match.winnerId = winnerId;
  match.loserId = winnerId ? (winnerId === match.athlete1 ? match.athlete2 : match.athlete1) : null;
  if (!winnerId && allRacesComplete && races.length < 5) races.push({ time1: null, time2: null, penalty1: 0, penalty2: 0, falseStarts1: 0, falseStarts2: 0, source1: null, source2: null });
  return winnerId;
}
function finalRaceForAthlete(match, athleteId) { return ensureMatchRaces(match).findIndex((race) => (athleteId === match.athlete1 ? race.time1 : race.time2) === null); }
function matchReadyForAdvance(match) { return !match || Boolean(match.winnerId) || (!match.athlete1 && !match.athlete2); }
function resolveAutoAdvances(bracket, categoryId) {
  if (bracket.compactSize === 3) {
    const semi = getMatch(bracket, 'r0m0');
    const final = getMatch(bracket, 'r1m0');
    semi.isThirdPlaceSource = true;
    ensureMatchRaces(semi); ensureMatchRaces(final);
    if (semi.athlete1 && semi.athlete2) resolveMatchWinner(semi, categoryId);
    const finalist = semi.winnerId || null;
    if (final.athlete2 !== finalist) { final.athlete2 = finalist; final.time1 = null; final.time2 = null; final.races = emptyFinalRaces(); final.winnerId = null; final.loserId = null; }
    if (final.athlete1 && final.athlete2) resolveMatchWinner(final, categoryId);
    return;
  }
  const finalRound = Math.log2(bracket.size) - 1;
  for (let round = 0; round <= finalRound; round += 1) bracket.matches.filter((match) => match.round === round).forEach((match) => {
    ensureMatchRaces(match);
    if (round > 0) {
      const feederA = getMatch(bracket, `r${round - 1}m${match.index * 2}`);
      const feederB = getMatch(bracket, `r${round - 1}m${match.index * 2 + 1}`);
      const feederAReady = matchReadyForAdvance(feederA);
      const feederBReady = matchReadyForAdvance(feederB);
      const athlete1 = feederAReady ? feederA?.winnerId || null : null;
      const athlete2 = feederBReady ? feederB?.winnerId || null : null;
      if (match.athlete1 !== athlete1 || match.athlete2 !== athlete2) {
        match.athlete1 = athlete1; match.athlete2 = athlete2; match.time1 = null; match.time2 = null; match.races = emptyFinalRaces(); match.winnerId = null; match.loserId = null;
      }
      if (!feederAReady || !feederBReady) {
        match.winnerId = null; match.loserId = null;
        return;
      }
    }
    const only = match.athlete1 && !match.athlete2 ? match.athlete1 : !match.athlete1 && match.athlete2 ? match.athlete2 : null;
    if (only) { match.winnerId = only; match.loserId = null; } else if (match.athlete1 && match.athlete2) resolveMatchWinner(match, categoryId); else { match.winnerId = null; match.loserId = null; }
  });
  const small = getMatch(bracket, 'small-final');
  const semis = bracket.matches.filter((match) => match.round === finalRound - 1);
  const semi1Ready = matchReadyForAdvance(semis[0]);
  const semi2Ready = matchReadyForAdvance(semis[1]);
  const loser1 = semi1Ready && semis[0]?.loserId && semis[0].loserId !== semis[0].winnerId ? semis[0].loserId : null;
  const loser2 = semi2Ready && semis[1]?.loserId && semis[1].loserId !== semis[1].winnerId ? semis[1].loserId : null;
  if (small && (small.athlete1 !== loser1 || small.athlete2 !== loser2)) { small.athlete1 = loser1; small.athlete2 = loser2; small.time1 = null; small.time2 = null; small.races = emptyFinalRaces(); small.winnerId = null; small.loserId = null; }
  if (small && (!semi1Ready || !semi2Ready)) { small.winnerId = null; small.loserId = null; return; }
  if (small) { if (small.athlete1 && small.athlete2) resolveMatchWinner(small, categoryId); else if (small.athlete1 || small.athlete2) small.winnerId = small.athlete1 || small.athlete2; }
}
function recalculateBracket(bracket, categoryId) { if (!bracket) return; for (let pass = 0; pass < Math.max(2, Math.log2(bracket.size)); pass += 1) resolveAutoAdvances(bracket, categoryId); }
function syncBracketBeforeRender(categoryId) { const bracket = categoryState(categoryId).bracket; if (!bracket) return; bracket.matches.forEach((match) => { if (bracket.compactSize === 3 && match.id === 'r0m0') match.isThirdPlaceSource = true; match.label = match.id === 'small-final' ? 'Consolation Final' : roundLabel(bracket.size, match.round); }); }

function updateStandings(categoryId) { const bracket = categoryState(categoryId).bracket; if (!bracket) return; if (bracket.compactSize === 2 || bracket.compactSize === 3) { const big = getMatch(bracket, bracket.compactSize === 2 ? 'r0m0' : 'r1m0'); const third = bracket.compactSize === 3 ? getMatch(bracket, 'r0m0')?.loserId : null; categoryState(categoryId).standings = [big?.winnerId, big?.loserId, third].filter(Boolean); return; } const finalRound = Math.log2(bracket.size) - 1; const big = bracket.matches.find((match) => match.round === finalRound); const small = getMatch(bracket, 'small-final'); categoryState(categoryId).standings = [big?.winnerId, big?.loserId, small?.winnerId, small?.loserId].filter(Boolean); }
function resolveMatch(categoryId, matchId) { const category = categoryState(categoryId); const bracket = category.bracket; const match = bracket && getMatch(bracket, matchId); if (!match) return; ensureMatchRaces(match); match.time1 = match.races[0].time1; match.time2 = match.races[0].time2; recalculateBracket(bracket, categoryId); if (category.selectedMatchId === matchId && Number(category.selectedRaceIndex) >= match.races.length) category.selectedRaceIndex = Math.max(0, match.races.length - 1); updateStandings(categoryId); persist(); }

function finalPlaceForAthlete(match, athleteId) { if (!match.winnerId || !athleteId || (!match.isSmall && !match.isThirdPlaceSource && match.label !== 'Final')) return ''; if (match.isThirdPlaceSource) return match.loserId === athleteId ? 3 : ''; const winnerPlace = match.isSmall ? 3 : 1; const loserPlace = match.isSmall ? 4 : 2; return match.winnerId === athleteId ? winnerPlace : match.loserId === athleteId ? loserPlace : ''; }
function renderMatch(categoryId, match) { const races = ensureMatchRaces(match); const raceSelectionLocked = state.phase === 'finals' && (finalStageSelectionLocked() || state.lanes.some((lane) => lane.running || lane.pendingFinalResult)); const a1 = athleteById(match.athlete1); const a2 = athleteById(match.athlete2); const category = categoryState(categoryId); const selected = category.selectedMatchId === match.id; const completed = Boolean(match.winnerId); const hasPlaceColumn = match.isSmall || match.isThirdPlaceSource || match.label === 'Final'; const gridStyle = `style="grid-template-columns:minmax(120px,1fr)${hasPlaceColumn ? ' 42px' : ''} repeat(${races.length},64px)"`; const raceHeaders = races.map((_, index) => `<button type="button" class="match-race-button ${category.selectedMatchId === match.id && category.selectedRaceIndex === index ? 'active' : ''}" data-final-race="${match.id}" data-race-index="${index}"${finalRaceSelectionAllowed(match, index) && !raceSelectionLocked ? '' : ' disabled'}>RUN ${index + 1}</button>`).join(''); const row = (athlete, side) => `<div class="match-athlete ${match.winnerId === athlete?.id ? 'winner' : ''}" ${gridStyle}><strong class="${match.winnerId === athlete?.id ? 'winner-name' : ''}">${athlete ? escapeHtml(athlete.name) : '— / bye'}</strong>${hasPlaceColumn ? `<span class="match-place">${finalPlaceForAthlete(match, athlete?.id)}</span>` : ''}${races.map((race, index) => { const stored = athlete ? finalRaceStoredValue(categoryId, match, index, athlete.id) : { value: null, falseStarts: 0 }; const opponent = athlete?.id === match.athlete1 ? finalRaceStoredValue(categoryId, match, index, match.athlete2) : finalRaceStoredValue(categoryId, match, index, match.athlete1); const hasRaceData = (stored.value !== null && stored.value !== undefined) || stored.falseStarts > 0 || (opponent.value !== null && opponent.value !== undefined) || opponent.falseStarts > 0; const raceWinner = athlete && hasRaceData ? finalRaceWinner({ time1: athlete.id === match.athlete1 ? stored.value : opponent.value, time2: athlete.id === match.athlete2 ? stored.value : opponent.value, falseStarts1: athlete.id === match.athlete1 ? stored.falseStarts : opponent.falseStarts, falseStarts2: athlete.id === match.athlete2 ? stored.falseStarts : opponent.falseStarts }, match.athlete1, match.athlete2) : null; return `<span class="match-race-value ${raceWinner === athlete?.id ? 'race-winner' : ''}">${stored.value ?? '—'}</span>`; }).join('')}</div>`; return `<article class="match-card ${match.isSmall ? 'final-match' : ''} ${selected ? 'selected' : ''}" data-match="${match.id}"><div class="match-title ${completed ? 'match-title-complete' : ''}"><span>${match.label}</span>${completed ? '<span class="match-completed-label">COMPLETED</span>' : ''}</div><div class="match-race-head" ${gridStyle}><span>ATHLETE</span>${hasPlaceColumn ? '<span class="match-place-header">PLACE</span>' : ''}${raceHeaders}</div>${row(a1, 1)}${row(a2, 2)}</article>`; }
function renderBracket() { const categoryId = state.selectedFinalCategory; syncBracketBeforeRender(categoryId); const bracket = categoryState(categoryId).bracket; if (!bracket) { $('#bracketBoard').innerHTML = `<div class="bracket-empty">Сетка ещё не собрана. Когда категория завершит обе попытки, выберите размер финала и соберите сетку.</div>`; return; } const rounds = Math.log2(bracket.size); const columns = []; for (let round = 0; round < rounds; round += 1) { const matches = bracket.matches.filter((match) => match.round === round && !(bracket.compactSize === 3 && match.id === 'small-final')); const small = bracket.compactSize === 3 ? null : getMatch(bracket, 'small-final'); if (small && round === rounds - 1) columns.push(`<div class="bracket-column">${renderMatch(categoryId, small)}</div>`); columns.push(`<div class="bracket-column">${matches.map((match) => renderMatch(categoryId, match)).join('')}</div>`); } const compactClass = bracket.compactSize === 2 ? ' compact-two-bracket' : bracket.compactSize === 3 ? ' compact-three-bracket' : ''; $('#bracketBoard').innerHTML = `<div class="bracket-grid${compactClass}">${columns.join('')}</div>`; const board = $('#bracketBoard'); board.querySelectorAll('[data-final-race]').forEach((raceButton) => raceButton.addEventListener('click', (event) => { event.preventDefault(); event.stopPropagation(); selectFinalRaceForTiming(categoryId, raceButton.dataset.finalRace, Number(raceButton.dataset.raceIndex)); })); board.onclick = (event) => { if (event.target.closest('[data-final-race]')) return; const card = event.target.closest('[data-match]'); if (card && board.contains(card)) selectMatchForTiming(categoryId, card.dataset.match); }; }

function finalLaneAthletes(match, raceIndex) { return raceIndex % 2 === 1 ? [match.athlete2, match.athlete1] : [match.athlete1, match.athlete2]; }
function selectFinalRaceForTiming(categoryId, matchId, raceIndex) {
  const category = categoryState(categoryId);
  if (state.phase === 'finals' && voiceStartPending) return false;
  if (state.phase === 'finals' && finalStageSelectionLocked() && categoryId !== state.selectedFinalCategory) return false;
  if (state.phase === 'finals' && state.lanes.some((lane) => lane.running || lane.pendingFinalResult)) return false;
  const match = getMatch(category.bracket, matchId);
  const index = Number(raceIndex);
  const races = match ? ensureMatchRaces(match) : [];
  if (!match?.athlete1 || !match?.athlete2) return showToast('Заезд пока недоступен — сначала завершите более ранние этапы сетки');
  if (!Number.isInteger(index) || !races[index]) return showToast('Этот заезд ещё не создан'); if (!finalRaceSelectionAllowed(match, index)) return false;
  resolveMatchWinner(match, categoryId);
  category.selectedMatchId = matchId;
  category.selectedRaceIndex = index;
  state.selectedFinalCategory = categoryId;
  if (state.phase !== 'finals') { state.phaseLanes[state.phase] = state.lanes; state.phase = 'finals'; }
  state.lanes = [createLane(categoryId), createLane(categoryId)];
  state.phaseLanes.finals = state.lanes;
  const runComplete = finalRaceComplete(races[index]);
  const laterRaceStarted = races.slice(index + 1).some((race) => [race.time1, race.time2].some((value) => value !== null && value !== undefined) || Number(race.falseStarts1 || 0) > 0 || Number(race.falseStarts2 || 0) > 0) || laterStageHasResult(category.bracket, match);
  // A completed RUN remains the current editable RUN until any later RUN
  // receives a result. Merely opening/creating the next RUN must not lock the
  // previous one; FS, DQ and penalties are still corrections to this RUN.
  const finalStageLastRunEditable = runComplete && !laterRaceStarted;
  const reviewOnly = runComplete && !finalStageLastRunEditable;
  const reviewDqOnly = reviewOnly && !match.winnerId && !laterRaceStarted;
  finalLaneAthletes(match, index).forEach((athleteId, laneIndex) => {
    const lane = state.lanes[laneIndex];
    const stored = finalRaceStoredValue(categoryId, match, index, athleteId);
    const historyEntry = latestRaceLog((entry) => entry.phase === 'finals' && entry.categoryId === categoryId && entry.matchId === match.id && entry.raceIndex === index && entry.athleteId === athleteId);
    const historyTimeEntry = latestRaceLog((entry) => entry.phase === 'finals' && entry.categoryId === categoryId && entry.matchId === match.id && entry.raceIndex === index && entry.athleteId === athleteId && Number.isFinite(entry.rawTime));
    lane.athleteId = athleteId;
    lane.penalties = stored.penalties;
    lane.falseStarts = Number(stored.falseStarts || historyEntry?.falseStarts || 0);
    lane.dq = stored.value === 'DQ';
    lane.time = Number.isFinite(stored.value) ? stored.value : null;
    lane.finalRawTime = Number.isFinite(stored.value) ? Number((stored.value - stored.penalties * 0.2).toFixed(3)) : null;
    lane.finalRaceKey = `${match.id}|${index}|${athleteId}`;
    lane.reviewOnly = reviewOnly;
    lane.reviewDqOnly = reviewDqOnly;
    lane.finalStageLastRunEditable = finalStageLastRunEditable;
    lane.historyDq = runComplete ? (stored.value === 'DQ' || Boolean(historyEntry?.dq)) : false;
    lane.historyResult = runComplete ? (lane.historyDq ? (Number.isFinite(historyEntry?.rawTime) ? historyEntry.rawTime : historyTimeEntry?.rawTime ?? null) : (Number.isFinite(historyEntry?.adjustedTime) ? historyEntry.adjustedTime : (Number.isFinite(stored.value) ? stored.value : null))) : null;
    lane.historyPenalties = runComplete ? Number(historyEntry?.penalties ?? stored.penalties ?? 0) : 0;
    lane.historyDqTime = lane.historyDq ? lane.historyResult : null;
  });
  addActivity(`Selected Run ${index + 1} · ${match.label}`);
  persist();
  renderAll();
}
function selectMatchForTiming(categoryId, matchId) { commitPendingFinalResults(false); const match = getMatch(categoryState(categoryId).bracket, matchId); if (!match?.athlete1 || !match?.athlete2) return showToast('Заезд пока недоступен — сначала завершите более ранние этапы сетки'); const races = ensureMatchRaces(match); const unfinishedIndex = races.findIndex((race) => !finalRaceComplete(race)); const raceIndex = unfinishedIndex >= 0 ? unfinishedIndex : Math.max(0, races.length - 1); selectFinalRaceForTiming(categoryId, matchId, raceIndex); }

  function wireEvents() { document.addEventListener('keydown', handleDesktopShortcut); $('#startAllBtn').addEventListener('click', startAllLanes); $('#resetAllBtn').addEventListener('pointerdown', handleResetButtonPointerDown); $('#resetAllBtn').addEventListener('click', handleResetButtonClick); $('#bleBtn').addEventListener('click', connectBle); $('#bleVoiceToggle').addEventListener('change', (event) => { sendBleCommand(event.target.checked ? 'voice on' : 'voice off'); }); $('#confirmDisconnectBtn').addEventListener('click', disconnectBle); $('#otaFirmwareInput').addEventListener('change', () => { const file = $('#otaFirmwareInput').files?.[0]; const button = $('#otaFirmwareBtn'); const status = $('#otaStatus'); const otaAvailable = Boolean(ble.otaControl && ble.otaData); if (button) button.disabled = !file || !otaAvailable || ble.otaBusy; if (status) status.textContent = !file ? (otaAvailable ? 'Выберите файл прошивки' : 'OTA не поддерживается этой прошивкой') : otaAvailable ? file.name : 'OTA не поддерживается этой прошивкой'; }); $('#otaFirmwareBtn').addEventListener('click', async () => { const file = $('#otaFirmwareInput').files?.[0]; try { await uploadFirmware(file); } catch (error) { $('#otaStatus').textContent = error.message || 'Ошибка OTA'; showToast(`Ошибка OTA: ${error.message || 'неизвестная ошибка'}`); } }); $('#futureFunctionsBtn').addEventListener('click', openDisplayWindow); document.addEventListener('pointerdown', (event) => { const menu = $('#bleDeviceMenu'); if (menu?.dataset.open === 'true' && !event.target.closest('.ble-action-wrap')) { menu.dataset.open = 'false'; menu.classList.add('hidden'); } const settingsMenu = $('#settingsMenu'); if (settingsMenu?.dataset.open === 'true' && !event.target.closest('.settings-action-wrap')) closeSettingsMenu(); }); document.addEventListener('pointerup', (event) => { if (event.pointerType === 'mouse') return; const button = event.target.closest('button'); if (button) requestAnimationFrame(() => button.blur()); }, true); $('#settingsToggle').addEventListener('click', toggleSettingsMenu); $('#themeToggle').addEventListener('click', toggleTheme); $('#fullscreenToggle').addEventListener('click', toggleFullscreen); document.addEventListener('fullscreenchange', handleFullscreenChange); document.addEventListener('webkitfullscreenchange', handleFullscreenChange); document.addEventListener('touchstart', handleFullscreenTouchStart, { passive: true }); document.addEventListener('touchmove', handleFullscreenTouchMove, { passive: false }); document.addEventListener('touchend', clearFullscreenTouchStart, { passive: true }); document.addEventListener('touchcancel', clearFullscreenTouchStart, { passive: true }); updateFullscreenControl(); $('#manualOverwriteNo').addEventListener('click', closeManualOverwrite); $('#manualOverwriteYes').addEventListener('click', confirmManualOverwrite); $('#listsBtn').addEventListener('click', openListsModal); $('#closeListsBtn').addEventListener('click', closeListsModal); $('#rosterFileInput').addEventListener('change', () => { const file = $('#rosterFileInput').files?.[0]; if (file) importWorkbook(file); $('#rosterFileInput').value = ''; }); $('#exportRosterBtn').addEventListener('click', openQualificationExportModal); $('#exportProtocolBtn').addEventListener('click', openProtocolExportModal); $('#closeProtocolExportBtn').addEventListener('click', closeProtocolExportModal); $('#cancelProtocolExportBtn').addEventListener('click', closeProtocolExportModal); $('#finalProtocolBtn').addEventListener('click', () => exportSelectedProtocol('final')); $('#publishableProtocolBtn').addEventListener('click', () => exportSelectedProtocol('publishable')); $('#cancelQualificationExportBtn').addEventListener('click', closeQualificationExportModal); $('#backToListsFromExportBtn').addEventListener('click', backToListsFromQualificationExport); $('#cancelQualificationExportBtnBottom').addEventListener('click', closeQualificationExportModal); $('#confirmQualificationExportBtn').addEventListener('click', exportSelectedQualification); $('#exportRaceLogBtn').addEventListener('click', exportRaceLogWorkbook); $('#openCorrectionsBtn').addEventListener('click', openCorrectionsModal); $('#backToListsFromCorrectionsBtn').addEventListener('click', backToListsFromCorrections); $('#closeCorrectionsBtn').addEventListener('click', closeCorrectionsModal); $('#closeCorrectionsBtnBottom').addEventListener('click', closeCorrectionsModal); $('#correctionsRows').addEventListener('click', (event) => { const save = event.target.closest('[data-correction-save]'); const remove = event.target.closest('[data-correction-delete]'); const dq = event.target.closest('[data-correction-dq]'); if (save) editQualificationResults([save.dataset.correctionSave, save.dataset.correctionSaveSecond]); if (remove) deleteQualificationResult(remove.dataset.correctionDelete); if (dq) markQualificationDq(dq.dataset.correctionDq); }); $('#addGroupFromListsBtn').addEventListener('click', () => { closeListsModal(); openAddGroup(); }); $('#clearRosterBtn').addEventListener('click', clearRoster); $('#resetStorageBtn').addEventListener('click', resetSavedData); $('#resetFinalBracketBtn').addEventListener('click', resetFinalBracket); $('#closeFinalSizeBtn').addEventListener('click', closeFinalSizeModal); $('#cancelFinalSizeBtn').addEventListener('click', closeFinalSizeModal); $('#confirmFinalSizeBtn').addEventListener('click', confirmFinalSize); $('#confirmImportBtn').addEventListener('click', confirmImport); $('#cancelImportBtn').addEventListener('click', cancelImport); $('#backToListsFromImportBtn').addEventListener('click', backToListsFromImport); $('#cancelImportBtnBottom').addEventListener('click', cancelImport); $('#closeAddGroupBtn').addEventListener('click', closeAddGroup); $('#backToListsFromAddGroupBtn').addEventListener('click', backToListsFromAddGroup); $('#ageGroupEditorList').addEventListener('click', (event) => { const merge = event.target.closest('[data-merge-category]'); const split = event.target.closest('[data-split-category]'); const remove = event.target.closest('[data-remove-category-group]'); if (merge) { const categoryId = merge.dataset.mergeCategory; if (pendingMergeSourceId) mergeCategories(pendingMergeSourceId, categoryId); else beginMergeCategory(categoryId); } if (split) splitMergedCategory(split.dataset.splitCategory); if (remove) deleteCategoryGroup(remove.dataset.removeCategoryGroup); }); $('#ageGroupForm').addEventListener('submit', (event) => { event.preventDefault(); addCustomAgeGroup(); }); $('#eventName').addEventListener('change', () => { state.eventName = $('#eventName').value; persist(); }); $('#eventDate').addEventListener('change', () => { state.eventDate = $('#eventDate').value; persist(); }); $$('.phase-tab').forEach((button) => button.addEventListener('click', () => switchPhase(button.dataset.phase))); }
  function wireFrsEvents() { $('#frsConnectBtn').addEventListener('click', () => { closeListsModal(); openFrsConnectModal(); }); $('#closeFrsConnectBtn').addEventListener('click', closeFrsConnectModal); $('#cancelFrsConnectBtn').addEventListener('click', closeFrsConnectModal); $('#confirmFrsConnectBtn').addEventListener('click', () => connectFrsServer().catch((error) => { setFrsStatus(false); showToast(`Ошибка ФРС: ${error.message}`); })); }
  function wireRosterCorrectionEvents() { $('#correctionsRosterRows').addEventListener('click', (event) => { const remove = event.target.closest('[data-roster-delete]'); const dq = event.target.closest('[data-final-dq]'); if (remove) removeAthleteFromCompetition(remove.dataset.rosterDelete); if (dq) markAthleteFinalDQ(dq.dataset.finalDq); }); $('#correctionsAthleteSearch').addEventListener('input', renderCorrections); $('#addAthleteBirthDate').addEventListener('input', formatBirthDateInput); $('#addAthleteForm').addEventListener('submit', (event) => { event.preventDefault(); addAthleteFromCorrections(); }); }

applyTheme(localStorage.getItem(THEME_KEY) || 'dark');
if (isDisplayMode) {
  document.body.classList.add('display-mode');
  renderDisplayLanes();
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    try { state = migrateState(JSON.parse(event.newValue)); ensurePhaseLanes(); renderDisplayLanes(); } catch (_) { /* keep the last valid display state */ }
  });
} else {
  wireQueueResizers();
  wireEvents();
  wireListsModalOutsideClose();
  wireFrsEvents();
  wireRosterCorrectionEvents();
  renderAll();
  setFrsStatus(Boolean(state.frs?.online), state.frs?.online ? 'online' : 'offline');
}
setInterval(() => { if (state.lanes.some((lane) => lane.running)) renderLanes(); }, 500);
if (!isDisplayMode) window.addEventListener('beforeunload', () => persist());

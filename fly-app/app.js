/* «Куда улететь» — adrenalinspots.com/fly. Click an airport: direct flights (or destinations with one stop) from it,
   coloured by the entry rules for your passport. Uses the site's own MapLibre, fonts, glyphs, spare basemap and
   statistics. Data: /fly-app/data.json (built by backend/fly.py), shapes: /fly-app/countries.json. */
import { initAnalytics, track } from '/js/analytics.js';
import DICT from '/fly-app/i18n.js';

const $ = (id) => document.getElementById(id);
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- language (same rules and storage as the main site: web/js/i18n.js) ----------
const LANGS = [['ru', 'Русский'], ['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano']];
const CODES = LANGS.map((l) => l[0]);
const BOT = /bot|crawl|spider|slurp|yandex|google|bing|baidu|duckduck|facebookexternalhit|telegram|whatsapp|vkshare|skype|discord|slack|lighthouse/i;
const seg = location.pathname.split('/')[1];
const pathLang = CODES.includes(seg) && seg !== 'ru' ? seg : null;
const flyUrl = (code) => `${code === 'ru' ? '' : `/${code}`}/fly${location.search}${location.hash}`;
function detectLang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (CODES.includes(q)) return q;
  if (pathLang) return pathLang;
  if (BOT.test(navigator.userAgent || '')) return 'ru';
  try { const s = localStorage.getItem('lang'); if (CODES.includes(s)) return s; } catch { /* storage unavailable */ }
  for (const l of navigator.languages || [navigator.language || '']) {
    const c = String(l).slice(0, 2).toLowerCase();
    if (CODES.includes(c)) return c;
    if (['uk', 'be', 'kk', 'ky', 'hy', 'ka', 'az', 'uz', 'tg'].includes(c)) return 'ru';
  }
  return 'en';
}
const lang = detectLang();
if (!pathLang && lang !== 'ru' && !new URLSearchParams(location.search).get('lang')) {
  location.replace(flyUrl(lang));          // Russian address, other language: switch the address like the main site does
  await new Promise(() => {});             // stop here while the browser navigates
}
document.documentElement.lang = lang;
const D_UI = DICT[lang] || DICT.en;
const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));
const t = (k, v) => fill(D_UI[k] ?? DICT.en[k] ?? k, v);
const plural = new Intl.PluralRules(lang);
const tn = (k, n) => { const e = D_UI[k] || DICT.en[k]; if (!e || typeof e === 'string') return String(n); return fill(e[plural.select(n)] ?? e.other ?? e.one, { n: n.toLocaleString(lang) }); };
const PREFIX = lang === 'ru' ? '' : `/${lang}`;

// ---------- entry regimes ----------
const COLORS = ['#145D78', '#1F9254', '#6E9F1D', '#C49A00', '#E07B10', '#D4572E', '#B3213F', '#4B5563', '#9AA8B0'];
const ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const LIST_ORDER = [1, 2, 3, 4, 5, 6, 7, 0, 8];   // own country last in the list
const stLabel = (k) => t(`st.${k}`);
const stShort = (k) => (D_UI[`st.${k}s`] || DICT.en[`st.${k}s`] ? t(`st.${k}s`) : stLabel(k));

// Airports in territories the visa table doesn't list separately → the sovereign's rules.
const TERR = {
  PR: 'US', GU: 'US', AS: 'US', MP: 'US', VI: 'US',
  GG: 'GB', JE: 'GB', IM: 'GB', GI: 'GB', AI: 'GB', BM: 'GB', KY: 'GB', VG: 'GB', TC: 'GB', MS: 'GB', FK: 'GB', SH: 'GB',
  AX: 'FI', SJ: 'NO', FO: 'DK', GL: 'DK',
  PF: 'FR', GF: 'FR', YT: 'FR', MQ: 'FR', PM: 'FR', WF: 'FR', NC: 'FR', GP: 'FR', RE: 'FR', BL: 'FR', MF: 'FR',
  AW: 'NL', CW: 'NL', SX: 'NL', BQ: 'NL',
  CK: 'NZ', NU: 'NZ', CC: 'AU', CX: 'AU', NF: 'AU', EH: 'MA',
};
const TERR_EXACT = new Set(['PR', 'GU', 'VI', 'MP', 'AX', 'EH']);

// ---------- helpers ----------
let region = null;
try { region = new Intl.DisplayNames([lang], { type: 'region' }); } catch { /* old browser */ }
const cname = (cc) => { if (cc === 'XK') return lang === 'ru' ? 'Косово' : 'Kosovo'; try { return (region && region.of(cc)) || cc; } catch { return cc; } };
const flag = (cc) => (cc && /^[A-Z]{2}$/.test(cc) && cc !== 'XK') ? String.fromCodePoint(...[...cc].map((ch) => 127397 + ch.charCodeAt(0))) : '🏳️';
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const fmtTime = (m) => { if (!m) return '—'; const h = Math.floor(m / 60), mm = m % 60; return h ? (mm ? `${h} ${t('u.h')} ${mm} ${t('u.min')}` : `${h} ${t('u.h')}`) : `${mm} ${t('u.min')}`; };
const fmtKm = (km) => `${Math.round(km).toLocaleString(lang)} ${t('u.km')}`;
const fmtDay = (s) => { const [y, m, d] = String(s).split('-').map(Number); try { return new Date(y, m - 1, d || 1).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\.$/, ''); } catch { return s; } };
const monthYear = (ym) => { const [y, m] = String(ym).split('-').map(Number); try { return new Date(y, m - 1, 1).toLocaleDateString(lang, { month: 'long', year: 'numeric' }); } catch { return ym; } };
const unwrapNear = (lon, ref) => { while (lon - ref > 180) lon -= 360; while (lon - ref < -180) lon += 360; return lon; };

// static texts
document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
document.querySelectorAll('[data-t-title]').forEach((el) => { el.title = t(el.dataset.tTitle); });
document.querySelectorAll('[data-t-ph]').forEach((el) => { el.placeholder = t(el.dataset.tPh); });
document.querySelectorAll('[data-t-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.tAria)); });
$('brand').href = `${PREFIX}/`;
$('foot-as').href = `${PREFIX}/`;
$('maxtime-out').textContent = t('time.any');
$('proj').textContent = t('proj.globe');
document.querySelector('#seo')?.remove();   // the text for robots; the app shows the same, live
initAnalytics();

// ---------- data ----------
const [D, GEO] = await Promise.all([
  fetch('/fly-app/data.json').then((r) => r.json()),
  fetch('/fly-app/countries.json').then((r) => r.json()),
]);
const A = D.airports;   // [iata, city, name, cc, lat, lon, nRoutes]
const C = D.carriers;   // [[iata, name]]
const R = D.routes.map((s) => (s ? s.split(';').map((r) => {
  const p = r.split('.').map((x) => parseInt(x, 36));
  return [p[0], p[1], p.slice(2)];
}) : []));
const cIdx = new Map(D.countries.map((c, i) => [c, i]));
const byIata = new Map(A.map((a, i) => [a[0], i]));
function gcKm(a, b) {
  const r = Math.PI / 180;
  const s = Math.sin((b[4] - a[4]) * r / 2) ** 2 + Math.cos(a[4] * r) * Math.cos(b[4] * r) * Math.sin((b[5] - a[5]) * r / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(s));
}

// One passport, one country. Russian citizens: hand-checked rules first.
function visaOne(p, cc) {
  const hand = (k) => { const [code, days, label, notes, checked] = D.ru[k]; return { code, days, label, notes, checked, hand: true }; };
  if (p === 'RU' && D.ru[cc]) return hand(cc);
  let key = cc, approx = false, sov = null;
  if (!cIdx.has(key) && TERR[key]) { sov = TERR[key]; approx = !TERR_EXACT.has(cc); key = sov; }
  if (p === 'RU' && sov && !approx && D.ru[sov]) return hand(sov);
  if (key === p) return { code: 0, days: 0, approx, sov };
  const di = cIdx.get(key), row = D.visa[p];
  if (di === undefined || !row || row[di] < 0) return { code: 8, days: 0, approx, sov };
  return { code: Math.floor(row[di] / 1000), days: row[di] % 1000, approx, sov };
}
function visaFor(passports, cc) {
  let best = null;
  for (const p of passports) {
    if (!p) continue;
    const v = { ...visaOne(p, cc), via: p };
    if (!best || v.code < best.code || (v.code === best.code && v.days > best.days)) best = v;
  }
  return best || { code: 8, days: 0 };
}
// The Russian hand-checked labels are in Russian: other interfaces get the regime and the stay.
const visaShort = (v) => (lang === 'ru' && v.label) ? v.label
  : (v.days ? t('visa.upto', { label: stLabel(v.code), days: tn('n.days', v.days) }) : stLabel(v.code));

// ---------- start: airport and passport ----------
// Departure airport by the visitor's time zone (no permission prompt), then by language.
const TZ_AIRPORT = {
  'Europe/Belgrade': 'BEG', 'Europe/Moscow': 'SVO', 'Europe/Kaliningrad': 'KGD', 'Europe/Samara': 'KUF', 'Europe/Volgograd': 'VOG',
  'Asia/Yekaterinburg': 'SVX', 'Asia/Omsk': 'OMS', 'Asia/Novosibirsk': 'OVB', 'Asia/Krasnoyarsk': 'KJA', 'Asia/Irkutsk': 'IKT',
  'Asia/Yakutsk': 'YKS', 'Asia/Vladivostok': 'VVO', 'Asia/Kamchatka': 'PKC', 'Asia/Magadan': 'GDX', 'Europe/Minsk': 'MSQ',
  'Europe/Kiev': 'KBP', 'Europe/Kyiv': 'KBP', 'Asia/Tbilisi': 'TBS', 'Asia/Yerevan': 'EVN', 'Asia/Baku': 'GYD', 'Asia/Almaty': 'ALA',
  'Asia/Tashkent': 'TAS', 'Asia/Bishkek': 'FRU', 'Asia/Dushanbe': 'DYU', 'Europe/Istanbul': 'IST', 'Asia/Dubai': 'DXB',
  'Europe/London': 'LHR', 'Europe/Dublin': 'DUB', 'Europe/Lisbon': 'LIS', 'Europe/Madrid': 'MAD', 'Europe/Paris': 'CDG',
  'Europe/Brussels': 'BRU', 'Europe/Amsterdam': 'AMS', 'Europe/Berlin': 'BER', 'Europe/Zurich': 'ZRH', 'Europe/Vienna': 'VIE',
  'Europe/Rome': 'FCO', 'Europe/Prague': 'PRG', 'Europe/Warsaw': 'WAW', 'Europe/Budapest': 'BUD', 'Europe/Bucharest': 'OTP',
  'Europe/Sofia': 'SOF', 'Europe/Athens': 'ATH', 'Europe/Zagreb': 'ZAG', 'Europe/Ljubljana': 'LJU', 'Europe/Sarajevo': 'SJJ',
  'Europe/Podgorica': 'TGD', 'Europe/Skopje': 'SKP', 'Europe/Tirane': 'TIA', 'Europe/Chisinau': 'KIV', 'Europe/Riga': 'RIX',
  'Europe/Vilnius': 'VNO', 'Europe/Tallinn': 'TLL', 'Europe/Helsinki': 'HEL', 'Europe/Stockholm': 'ARN', 'Europe/Oslo': 'OSL',
  'Europe/Copenhagen': 'CPH', 'Atlantic/Reykjavik': 'KEF', 'Asia/Nicosia': 'LCA', 'Asia/Jerusalem': 'TLV', 'Africa/Cairo': 'CAI',
  'Asia/Bangkok': 'BKK', 'Asia/Ho_Chi_Minh': 'SGN', 'Asia/Saigon': 'SGN', 'Asia/Makassar': 'DPS', 'Asia/Jakarta': 'CGK', 'Asia/Kolkata': 'DEL',
  'Asia/Colombo': 'CMB', 'Asia/Shanghai': 'PVG', 'Asia/Hong_Kong': 'HKG', 'Asia/Singapore': 'SIN', 'Asia/Kuala_Lumpur': 'KUL',
  'Asia/Tokyo': 'HND', 'Asia/Seoul': 'ICN', 'Asia/Manila': 'MNL', 'Australia/Sydney': 'SYD', 'Australia/Melbourne': 'MEL',
  'Pacific/Auckland': 'AKL', 'America/New_York': 'JFK', 'America/Chicago': 'ORD', 'America/Denver': 'DEN', 'America/Los_Angeles': 'LAX',
  'America/Toronto': 'YYZ', 'America/Vancouver': 'YVR', 'America/Mexico_City': 'MEX', 'America/Bogota': 'BOG', 'America/Lima': 'LIM',
  'America/Santiago': 'SCL', 'America/Argentina/Buenos_Aires': 'EZE', 'America/Sao_Paulo': 'GRU', 'Africa/Johannesburg': 'JNB',
  'Africa/Casablanca': 'CMN', 'Africa/Nairobi': 'NBO',
};
const LANG_AIRPORT = { ru: 'SVO', en: 'LHR', es: 'MAD', pt: 'GRU', fr: 'CDG', de: 'FRA', it: 'FCO' };
const LANG_PASSPORT = { ru: 'RU', en: 'US', es: 'ES', pt: 'BR', fr: 'FR', de: 'DE', it: 'IT' };
function startAirport() {
  try { const s = localStorage.getItem('flyOrigin'); if (byIata.has(s)) return byIata.get(s); } catch { /* ignore */ }
  let tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* ignore */ }
  const code = TZ_AIRPORT[tz] || LANG_AIRPORT[lang] || 'LHR';
  return byIata.get(code) ?? byIata.get('LHR') ?? 0;
}
function startPassport() {
  try { const s = localStorage.getItem('passport'); if (s && D.visa[s]) return s; } catch { /* ignore */ }   // the main site's choice
  for (const l of navigator.languages || []) {
    const m = String(l).match(/^[a-z]{2,3}-([A-Z]{2})$/i);
    if (m && D.visa[m[1].toUpperCase()]) return m[1].toUpperCase();
  }
  return LANG_PASSPORT[lang] || 'US';
}

const S = { origin: startAirport(), pass: [startPassport(), null], on: new Set([0, 1, 2, 3, 4]), maxMin: Infinity, history: [], globe: false, mode: 'direct', expanded: new Set() };
(function readHash() {
  const m = decodeURIComponent(location.hash.replace('#', '')).split('/');
  if (m[0] && byIata.has(m[0].toUpperCase())) S.origin = byIata.get(m[0].toUpperCase());
  if (m[1]) {
    const ps = m[1].toUpperCase().split('+').filter((p) => D.visa[p]);
    if (ps[0]) S.pass = [ps[0], ps[1] || null];
  }
  if (m[2] === '1') S.mode = 'one';
})();
const writeHash = () => {
  const h = `#${A[S.origin][0]}/${S.pass.filter(Boolean).join('+')}${S.mode === 'one' ? '/1' : ''}`;
  if (location.hash !== h) history.replaceState(null, '', h);
  try { localStorage.setItem('flyOrigin', A[S.origin][0]); } catch { /* ignore */ }
};

// ---------- geometry ----------
function greatCircle(lon1, lat1, lon2, lat2, km) {
  const r = Math.PI / 180;
  const p1 = lat1 * r, l1 = lon1 * r, p2 = lat2 * r, l2 = lon2 * r;
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
  if (!d) return [[lon1, lat1], [lon2, lat2]];
  const n = Math.max(12, Math.min(96, Math.ceil(km / 120)));
  const pts = [];
  let prev = lon1;
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const a = Math.sin((1 - f) * d) / Math.sin(d), b = Math.sin(f * d) / Math.sin(d);
    const x = a * Math.cos(p1) * Math.cos(l1) + b * Math.cos(p2) * Math.cos(l2);
    const y = a * Math.cos(p1) * Math.sin(l1) + b * Math.cos(p2) * Math.sin(l2);
    const z = a * Math.sin(p1) + b * Math.sin(p2);
    const lon = unwrapNear(Math.atan2(y, x) / r, prev);
    prev = lon;
    pts.push([lon, Math.atan2(z, Math.sqrt(x * x + y * y)) / r]);
  }
  return pts;
}
function angDeg(lon1, lat1, lon2, lat2) {
  const r = Math.PI / 180;
  const c = Math.sin(lat1 * r) * Math.sin(lat2 * r) + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.cos((lon2 - lon1) * r);
  return Math.acos(Math.max(-1, Math.min(1, c))) / r;
}

// ---------- basemap: the main site's chain — OpenFreeMap «Морская» → spare VersaTiles → simple outlines ----------
// A failure is remembered for 24 h in the same place as on the main map (localStorage.basemapFail = 'time|reserve|lite').
const GLYPHS = `${location.origin}/basemap/fonts/{fontstack}/{range}.pbf`;
const LABEL_FONT = ['Noto Sans Regular'];
const WATER = '#C9DFE6', LAND = '#F4F6F4';
const FAIL_KEY = 'basemapFail', WAIT_MS = 6000;
const nameExpr = ['coalesce', ['get', `name:${lang}`], ['get', `name_${lang}`], ['get', 'name:latin'], ['get', 'name']];
function recentlyFailed() {
  try {
    const [ts, to] = String(localStorage.getItem(FAIL_KEY) || '').split('|');
    if (!Number(ts) || Date.now() - Number(ts) > 24 * 3600e3) return null;
    return to === 'lite' ? 'lite' : 'reserve';
  } catch { return null; }
}
function prepare(st) {
  st.glyphs = GLYPHS;
  st.layers = st.layers.filter((l) => !/poi|housenumber/.test(l.id));
  for (const l of st.layers) {
    if (/^water$|^water_|ocean|^lake/.test(l.id) && l.type === 'fill') l.paint = { ...(l.paint || {}), 'fill-color': WATER };
    if (l.type === 'background') l.paint = { ...(l.paint || {}), 'background-color': LAND };
    if (l.type === 'symbol' && l.layout && l.layout['text-field']) {
      l.layout['text-font'] = LABEL_FONT;
      if (/name/.test(JSON.stringify(l.layout['text-field']))) l.layout['text-field'] = nameExpr;
    }
  }
  return st;
}
const lite = () => ({ version: 8, glyphs: GLYPHS, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': WATER } }] });
async function styleFor(id) {
  if (id === 'lite') return lite();
  if (id === 'reserve') return prepare(structuredClone((await import('/basemap/reserve.js')).default));
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), WAIT_MS);
  try {
    const r = await fetch('https://tiles.openfreemap.org/styles/positron', { signal: ctrl.signal });
    if (!r.ok) throw new Error(String(r.status));
    return prepare(await r.json());
  } finally { clearTimeout(timer); }
}
let baseId = recentlyFailed() || 'sea';
let baseStyle;
try { baseStyle = await styleFor(baseId); } catch {
  baseId = 'reserve';
  try { localStorage.setItem(FAIL_KEY, `${Date.now()}|reserve`); } catch { /* ignore */ }
  try { baseStyle = await styleFor('reserve'); } catch { baseId = 'lite'; baseStyle = lite(); }
}

const map = new maplibregl.Map({
  container: 'map', style: baseStyle, attributionControl: false,
  center: [A[S.origin][5], A[S.origin][4]], zoom: 2.4, minZoom: 1, maxZoom: 10,
});
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
const attribution = new maplibregl.AttributionControl({ compact: true, customAttribution: t('attr') });
map.addControl(attribution, 'bottom-right');
// OSMF attribution guidelines: visible at start, may fold into (i) after 5 s or at the first touch of the page
map.once('style.load', () => {
  const box = document.querySelector('.maplibregl-ctrl-attrib');
  if (!box) return;
  box.classList.add('maplibregl-compact-show');
  let folded = false;
  const fold = () => { if (folded) return; folded = true; box.classList.remove('maplibregl-compact-show'); };
  setTimeout(fold, 5000);
  window.addEventListener('pointerdown', fold, { once: true, capture: true });
});
// The map can start in a hidden tab or before the layout settles: keep the canvas matched to its box.
const fitCanvas = () => { const c = map.getCanvas(), box = map.getContainer(); if (Math.abs(c.clientWidth - box.clientWidth) > 1 || Math.abs(c.clientHeight - box.clientHeight) > 1) map.resize(); };
if (window.ResizeObserver) new ResizeObserver(fitCanvas).observe(map.getContainer());
document.addEventListener('visibilitychange', fitCanvas);

// ---------- derived data ----------
let dests = [], pool = [], shown = [];
let hubUse = new Map();
function compute() {
  const o = A[S.origin];
  dests = R[S.origin].map(([di, min, cl]) => ({ di, min: min || 0, km: gcKm(o, A[di]), cl, a: A[di], v: visaFor(S.pass, A[di][3]) }));
  pool = dests;
  if (S.mode === 'one') {
    const direct = new Set(dests.map((d) => d.di));
    // Change planes only where the passport gets in without a visa (or with one on arrival): you can leave the
    // airport and fly on with a separate ticket, no transit rules involved.
    const hubs = dests.filter((d) => d.v.code <= 2 && S.on.has(d.v.code) && d.min <= S.maxMin);
    const best = new Map();
    for (const h of hubs) {
      for (const [di, min, cl] of R[h.di]) {
        if (di === S.origin || direct.has(di)) continue;
        const a = A[di];
        const km2 = gcKm(h.a, a);
        if (h.km + km2 > 1.5 * gcKm(o, a) + 400) continue;     // no big detours (Belgrade–Dubai–Vienna)
        const opt = { hub: h, min2: min || 0, km2, cl2: cl, total: h.min + (min || 0) };
        const arr = best.get(di);
        if (arr) arr.push(opt); else best.set(di, [opt]);
      }
    }
    const one = [];
    for (const [di, opts] of best) {
      opts.sort((x, y) => x.total - y.total);
      one.push({ di, a: A[di], v: visaFor(S.pass, A[di][3]), opts: opts.slice(0, 5), nOpts: opts.length, min: opts[0].total, km: opts[0].hub.km + opts[0].km2 });
    }
    pool = dests.concat(one);
  }
  shown = pool.filter((d) => S.on.has(d.v.code) && d.min <= S.maxMin);
  hubUse = new Map();
  for (const d of shown) if (d.opts) hubUse.set(d.opts[0].hub.di, (hubUse.get(d.opts[0].hub.di) || 0) + 1);
}
const destLngLat = (a) => [unwrapNear(a[5], A[S.origin][5]), a[4]];
const findShown = (i) => shown.find((d) => d.di === i);
function arcFor(d) {
  if (!d.opts) return greatCircle(A[S.origin][5], A[S.origin][4], d.a[5], d.a[4], d.km || 1000);
  const h = d.opts[0].hub.a;
  return greatCircle(unwrapNear(h[5], A[S.origin][5]), h[4], d.a[5], d.a[4], d.opts[0].km2 || 1000);
}
const EMPTY = { type: 'FeatureCollection', features: [] };
const routeFC = () => ({ type: 'FeatureCollection', features: shown.map((d) => ({ type: 'Feature', id: d.di, properties: { i: d.di, s: d.v.code, t: d.opts ? 1 : 0 }, geometry: { type: 'LineString', coordinates: arcFor(d) } })) });
const destFC = () => ({
  type: 'FeatureCollection',
  features: shown.map((d) => ({ type: 'Feature', id: d.di, properties: { i: d.di, s: d.v.code, t: d.opts ? 1 : 0, hub: hubUse.has(d.di) ? 1 : 0, iata: d.a[0], city: d.a[1] || d.a[0] }, geometry: { type: 'Point', coordinates: destLngLat(d.a) } })),
});
const originFC = () => ({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { iata: A[S.origin][0] }, geometry: { type: 'Point', coordinates: [A[S.origin][5], A[S.origin][4]] } }] });
const allFC = { type: 'FeatureCollection', features: A.map((a, i) => ({ type: 'Feature', id: i, properties: { i, n: a[6] }, geometry: { type: 'Point', coordinates: [a[5], a[4]] } })) };

function paintCountries() {
  const reach = new Set(shown.map((d) => d.a[3]));
  for (const f of GEO.features) {
    const iso = f.properties.iso;
    map.setFeatureState({ source: 'vm-countries', id: iso }, { s: visaFor(S.pass, iso).code, reach: reach.has(iso) });
  }
}

// ---------- render ----------
let ready = false;
function render(fly) {
  compute();
  if (ready) {
    highlight(null);
    map.getSource('vm-routes').setData(routeFC());
    map.getSource('vm-dests').setData(destFC());
    map.getSource('vm-origin').setData(originFC());
    paintCountries();
  }
  renderPanel();
  writeHash();
  if (fly && ready) flyToOrigin();
}
function flyToOrigin() {
  const o = A[S.origin];
  const pts = (shown.length ? shown : dests).filter((d) => !d.opts);
  const duration = REDUCED ? 0 : 1200;
  if (!pts.length) { map.easeTo({ center: [o[5], o[4]], zoom: 5, duration }); return; }
  let minLon = o[5], maxLon = o[5], minLat = o[4], maxLat = o[4];
  for (const d of pts) {
    const [lon, lat] = destLngLat(d.a);
    minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon);
    minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
  }
  try { map.fitBounds([[minLon, Math.max(minLat, -70)], [maxLon, Math.min(maxLat, 75)]], { padding: 50, maxZoom: 5.5, duration }); } catch { map.easeTo({ center: [o[5], o[4]], zoom: 2, duration }); }
}
function setOrigin(i, how, { push = true } = {}) {
  if (i === S.origin) return;
  if (push) S.history.push(S.origin);
  S.origin = i;
  S.expanded.clear();
  popup.remove();
  render(true);
  track('fly_origin', { iata: A[i][0], country: A[i][3], how });
}
function setMode(m) {
  if (m === S.mode) return;
  S.mode = m;
  S.expanded.clear();
  popup.remove();
  document.querySelectorAll('#mode button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  $('mode-note').hidden = m !== 'one';
  render(false);
  track('fly_mode', { mode: m, iata: A[S.origin][0] });
}

// ---------- panel ----------
const GROUP_CAP = 120;
function renderPanel() {
  const o = A[S.origin];
  $('origin-iata').textContent = o[0];
  $('origin-city').textContent = o[1] || o[2];
  $('origin-meta').textContent = `${flag(o[3])} ${cname(o[3])}, ${o[2]}`;
  $('back').hidden = S.history.length === 0;

  const countries = new Set(pool.map((d) => d.a[3]));
  const easy = pool.filter((d) => d.v.code <= 2);
  const easyC = new Set(easy.map((d) => d.a[3]));
  const b = (s) => s.replace(/(\d[\d\s .,]*)/, '<b>$1</b>');
  if (!dests.length) $('origin-summary').textContent = t('sum.none');
  else if (S.mode === 'one') {
    $('origin-summary').innerHTML = esc(t('sum.one', { airports: '\u0001', countries_prep: '\u0002', direct: '\u0003', extra: '\u0004', easy_countries: '\u0005' }))
      .replace('\u0001', b(esc(tn('n.airports', pool.length)))).replace('\u0002', b(esc(tn('n.countries_prep', countries.size))))
      .replace('\u0003', dests.length.toLocaleString(lang)).replace('\u0004', `<b>${(pool.length - dests.length).toLocaleString(lang)}</b>`)
      .replace('\u0005', b(esc(tn('n.countries', easyC.size))));
  } else {
    $('origin-summary').innerHTML = esc(t('sum.direct', { flights: '\u0001', countries_acc: '\u0002', easy_countries: '\u0003', easy_dest: '\u0004' }))
      .replace('\u0001', b(esc(tn('n.direct_flights', dests.length)))).replace('\u0002', b(esc(tn('n.countries_acc', countries.size))))
      .replace('\u0003', b(esc(tn('n.countries', easyC.size)))).replace('\u0004', b(esc(tn('n.dest', easy.length))));
  }

  const cnt = {}, ccnt = {};
  ORDER.forEach((k) => { cnt[k] = 0; ccnt[k] = new Set(); });
  pool.forEach((d) => { cnt[d.v.code]++; ccnt[d.v.code].add(d.a[3]); });
  const bar = $('ease-bar'); bar.innerHTML = '';
  const chips = $('chips'); chips.innerHTML = '';
  const word = S.mode === 'one' ? 'n.dest' : 'n.flights';
  ORDER.forEach((k) => {
    if (!cnt[k] && !dests.some((d) => d.v.code === k)) return;
    const bt = document.createElement('button');
    bt.type = 'button';
    bt.style.flexGrow = Math.max(cnt[k], 1);
    bt.style.background = COLORS[k];
    if (!S.on.has(k)) bt.className = 'off';
    bt.title = `${stLabel(k)}: ${cnt[k]}`;
    bt.setAttribute('aria-label', `${stLabel(k)}, ${cnt[k]}`);
    bt.onclick = () => toggleStatus(k);
    bar.appendChild(bt);
    const c = document.createElement('button');
    c.type = 'button';
    c.className = 'chip';
    c.setAttribute('aria-pressed', String(S.on.has(k)));
    c.title = `${stLabel(k)}: ${tn(word, cnt[k])}, ${tn('n.countries', ccnt[k].size)}`;
    c.innerHTML = `<span class="dot" style="background:${COLORS[k]}"></span>${esc(stShort(k))} <span class="n">${cnt[k]}</span>`;
    c.onclick = () => toggleStatus(k);
    chips.appendChild(c);
  });

  const list = $('list'); list.innerHTML = '';
  if (!dests.length) { list.innerHTML = `<div class="empty">${esc(t('empty.none'))}</div>`; return; }
  if (!shown.length) { list.innerHTML = `<div class="empty">${esc(t('empty.filters'))}</div>`; return; }
  const groups = {};
  shown.forEach((d) => { (groups[d.v.code] = groups[d.v.code] || []).push(d); });
  const frag = document.createDocumentFragment();
  LIST_ORDER.forEach((k) => {
    const g = groups[k]; if (!g) return;
    g.sort((x, y) => (x.min || 9999) - (y.min || 9999));
    const gc = new Set(g.map((d) => d.a[3])).size;
    const h = document.createElement('div');
    h.className = 'group-h';
    const what = S.mode === 'one'
      ? t('grp.one', { dest: tn('n.dest', g.length), direct: g.filter((d) => !d.opts).length, countries: tn('n.countries', gc) })
      : t('grp.direct', { flights: tn('n.flights', g.length), countries: tn('n.countries', gc) });
    h.innerHTML = `<span class="bar" style="background:${COLORS[k]}"></span>${esc(stLabel(k))} <span class="n">${esc(what)}</span>`;
    frag.appendChild(h);
    const cap = S.expanded.has(k) ? g.length : GROUP_CAP;
    g.slice(0, cap).forEach((d) => frag.appendChild(rowEl(d)));
    if (g.length > cap) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'more';
      more.textContent = t('more', { n: g.length - cap });
      more.onclick = () => { S.expanded.add(k); renderPanel(); };
      frag.appendChild(more);
    }
  });
  list.appendChild(frag);
}

const carrierNames = (cl, n = 3) => { const c = cl.map((ci) => C[ci][1]).filter(Boolean); return c.slice(0, n).join(', ') + (c.length > n ? t('row.more_air', { n: c.length - n }) : ''); };
const legTxt = (o) => t('row.via', { iata: o.hub.a[0], city: o.hub.a[1] || '', t1: fmtTime(o.hub.min), t2: fmtTime(o.min2) });

function rowEl(d) {
  const el = document.createElement('div');
  el.className = d.opts ? 'row one' : 'row';
  el.tabIndex = 0;
  const regime = d.v.code === 0 ? '' : visaShort(d.v);
  const via = S.pass[1] && d.v.via ? ` (${t('row.pass', { country: cname(d.v.via) })})` : '';
  let line;
  if (d.opts) {
    const others = d.opts.slice(1, 4).map((o) => o.hub.a[0]);
    line = legTxt(d.opts[0]) + (others.length ? `. ${t('row.via_more', { list: others.join(', ') })}${d.nOpts > 4 ? t('row.etc') : ''}` : '');
  } else {
    line = (S.mode === 'one' ? `${t('row.direct')}. ` : '') + carrierNames(d.cl);
    if (S.mode === 'one' && hubUse.get(d.di)) line += `. ${t('row.hub', { dest: tn('n.dest', hubUse.get(d.di)) })}`;
  }
  el.innerHTML =
    `<span class="flag">${flag(d.a[3])}</span>` +
    `<span class="name"><code>${esc(d.a[0])}</code>${esc(d.a[1] || d.a[2])}</span>` +
    `<span class="time">${fmtTime(d.min)}</span>` +
    `<span class="sub">${esc(cname(d.a[3]))}${regime ? '. ' + esc(regime) + esc(via) : ''}${d.v.approx ? '. ' + esc(t('row.terr')) : ''}</span>` +
    `<span class="carriers">${esc(line)}</span>` +
    `<button class="go" type="button" title="${esc(t('row.go_title', { city: d.a[1] || d.a[0] }))}">${esc(t('row.go'))}</button>`;
  el.querySelector('.go').onclick = (e) => { e.stopPropagation(); setOrigin(d.di, 'list'); };
  el.onmouseenter = () => highlight(d.di);
  el.onmouseleave = () => highlight(null);
  el.onclick = () => focusDest(d);
  el.onkeydown = (e) => { if (e.key === 'Enter') setOrigin(d.di, 'list'); };
  return el;
}

// Hover: thicken the arc; for a one-stop destination draw the whole path origin → hub → destination.
let hlId = null;
function highlight(i) {
  if (!ready || hlId === i) return;
  if (hlId !== null) {
    map.setFeatureState({ source: 'vm-routes', id: hlId }, { hl: false });
    map.setFeatureState({ source: 'vm-dests', id: hlId }, { hl: false });
  }
  hlId = i;
  const d = i === null ? null : findShown(i);
  if (d) {
    map.setFeatureState({ source: 'vm-routes', id: i }, { hl: true });
    map.setFeatureState({ source: 'vm-dests', id: i }, { hl: true });
  }
  if (d && d.opts) {
    const h = d.opts[0].hub;
    map.getSource('vm-path').setData({ type: 'FeatureCollection', features: [
      { type: 'Feature', properties: { s: h.v.code }, geometry: { type: 'LineString', coordinates: arcFor(h) } },
      { type: 'Feature', properties: { s: d.v.code }, geometry: { type: 'LineString', coordinates: arcFor(d) } },
    ] });
  } else map.getSource('vm-path').setData(EMPTY);
}
function focusDest(d) {
  const ll = destLngLat(d.a);
  map.easeTo({ center: ll, zoom: Math.max(map.getZoom(), 4), duration: REDUCED ? 0 : 900 });
  popup.setLngLat(ll).setHTML(destPopup(d)).addTo(map);
  highlight(d.di);
}
function toggleStatus(k) {
  if (S.on.has(k)) S.on.delete(k); else S.on.add(k);
  render(false);
  track('fly_filter', { status: k, on: S.on.has(k) ? 1 : 0 });
}

// ---------- popups ----------
const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 12, maxWidth: '360px' });
function visaBlock(v, full) {
  let h = `<div class="pp-v"><span class="dot" style="background:${COLORS[v.code]}"></span><span>${esc(v.code === 0 ? stLabel(0) : visaShort(v))}</span></div>`;
  if (S.pass[1] && v.via) h += `<div class="pp-c">${esc(t('pp.best_pass', { country: cname(v.via) }))}</div>`;
  if (full && lang === 'ru' && v.notes) {
    const n = v.notes.length > 260 ? v.notes.slice(0, 257).replace(/\s+\S*$/, '') + '…' : v.notes;
    h += `<div class="pp-note">${esc(n)}</div>`;
  }
  if (full && v.hand && v.checked) h += `<div class="pp-c">${esc(t('pp.checked', { date: monthYear(v.checked) }))}</div>`;
  if (v.approx) h += `<div class="pp-warn">${esc(t('pp.terr', { country: cname(v.sov) }))}</div>`;
  return h;
}
function destPopup(d, hidden) {
  let why = '';
  if (hidden) why = S.on.has(d.v.code) ? t('pp.hidden_time') : t('pp.hidden_filter', { f: stShort(d.v.code) });
  let route;
  if (d.opts) {
    route = `<div class="pp-f">${esc(t('pp.one', { t: fmtTime(d.min) }))}</div><ol class="pp-opts">` +
      d.opts.slice(0, 4).map((o) => `<li><b>${esc(o.hub.a[0])}</b> ${esc(o.hub.a[1] || '')} <span class="pp-dot" style="background:${COLORS[o.hub.v.code]}"></span> ` +
        `${fmtTime(o.hub.min)} + ${fmtTime(o.min2)}<span class="pp-car">${esc(carrierNames(o.hub.cl, 2))} / ${esc(carrierNames(o.cl2, 2))}</span></li>`).join('') +
      `</ol>` + (d.nOpts > 4 ? `<div class="pp-c">${esc(t('pp.total_opts', { n: d.nOpts }))}</div>` : '');
  } else {
    route = `<div class="pp-f">${esc(t('pp.direct', { t: fmtTime(d.min), km: fmtKm(d.km) }))} ${esc(carrierNames(d.cl, 4))}</div>`;
    if (S.mode === 'one' && hubUse.get(d.di)) route += `<div class="pp-c">${esc(t('pp.hub', { dest: tn('n.dest', hubUse.get(d.di)) }))}</div>`;
  }
  return `<div class="pp-h">${flag(d.a[3])} <span>${esc(d.a[1] || d.a[2])}</span> <code>${esc(d.a[0])}</code></div>` +
    `<div class="pp-s">${esc(d.a[2])}, ${esc(cname(d.a[3]))}</div>` + route + visaBlock(d.v, true) +
    (why ? `<div class="pp-c">${esc(why)}</div>` : '') +
    `<div class="pp-hint">${esc(t('pp.click', { city: d.a[1] || d.a[0] }))}</div>`;
}
function airportPopup(i) {
  const a = A[i];
  const how = i === S.origin ? t('pp.origin') : t(S.mode === 'one' ? 'pp.unreach_one' : 'pp.unreach', { o: A[S.origin][0] });
  return `<div class="pp-h">${flag(a[3])} <span>${esc(a[1] || a[2])}</span> <code>${esc(a[0])}</code></div>` +
    `<div class="pp-s">${esc(a[2])}, ${esc(cname(a[3]))}</div>` +
    `<div class="pp-f">${esc(tn('n.direct_dest', a[6]))}</div>` + visaBlock(visaFor(S.pass, a[3]), false) +
    `<div class="pp-hint">${esc(how)}</div>`;
}

// ---------- layers (added again after a basemap switch) ----------
function firstSymbol() { return (map.getStyle().layers.find((l) => l.type === 'symbol') || {}).id; }
function addLayers() {
  map.addSource('vm-countries', { type: 'geojson', data: GEO, promoteId: 'iso' });
  if (baseId === 'lite') {
    map.addLayer({ id: 'vm-landbase', type: 'fill', source: 'vm-countries', paint: { 'fill-color': LAND } });
    map.addLayer({ id: 'vm-borders', type: 'line', source: 'vm-countries', paint: { 'line-color': '#C4D0CD', 'line-width': 0.6 } });
  }
  map.addLayer({
    id: 'vm-land', type: 'fill', source: 'vm-countries',
    paint: {
      'fill-color': ['match', ['to-number', ['feature-state', 's'], -1], ...ORDER.flatMap((k) => [k, COLORS[k]]), LAND],
      'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.42, ['boolean', ['feature-state', 'reach'], false], 0.26, 0.07],
    },
  }, baseId === 'lite' ? undefined : firstSymbol());
  map.addSource('vm-all', { type: 'geojson', data: allFC });
  map.addSource('vm-routes', { type: 'geojson', data: EMPTY, promoteId: 'i' });
  map.addSource('vm-dests', { type: 'geojson', data: EMPTY, promoteId: 'i' });
  map.addSource('vm-origin', { type: 'geojson', data: originFC() });
  map.addSource('vm-path', { type: 'geojson', data: EMPTY });
  const stColor = ['match', ['get', 's'], ...ORDER.flatMap((k) => [k, COLORS[k]]), COLORS[8]];
  const hl = ['boolean', ['feature-state', 'hl'], false];
  map.addLayer({ id: 'vm-all', type: 'circle', source: 'vm-all', paint: {
    'circle-color': '#5F747E', 'circle-opacity': ['interpolate', ['linear'], ['zoom'], 1, 0.3, 6, 0.6],
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, ['interpolate', ['linear'], ['get', 'n'], 1, 0.7, 50, 1.4, 300, 2.6], 7, ['interpolate', ['linear'], ['get', 'n'], 1, 2.5, 50, 4, 300, 6.5]] } });
  map.addLayer({ id: 'vm-routes2', type: 'line', source: 'vm-routes', filter: ['==', ['get', 't'], 1], layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': stColor, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.6, 6, 1.2], 'line-opacity': 0.4 } });
  map.addLayer({ id: 'vm-routes-casing', type: 'line', source: 'vm-routes', filter: ['==', ['get', 't'], 0], layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#FFFFFF', 'line-width': ['case', hl, 6, 2.8], 'line-opacity': ['case', hl, 0.95, 0.55] } });
  map.addLayer({ id: 'vm-routes', type: 'line', source: 'vm-routes', filter: ['==', ['get', 't'], 0], layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': stColor, 'line-width': ['case', hl, 3.2, 1.4], 'line-opacity': ['case', hl, 1, 0.8] } });
  map.addLayer({ id: 'vm-path-casing', type: 'line', source: 'vm-path', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 6.5, 'line-opacity': 0.95 } });
  map.addLayer({ id: 'vm-path', type: 'line', source: 'vm-path', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': stColor, 'line-width': 3.2 } });
  map.addLayer({ id: 'vm-dests', type: 'circle', source: 'vm-dests', paint: {
    'circle-color': stColor,
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, ['case', hl, 7, ['==', ['get', 't'], 1], 2, 3.2], 6, ['case', hl, 9.5, ['==', ['get', 't'], 1], 4.5, 6.5]],
    'circle-stroke-color': ['case', ['==', ['get', 'hub'], 1], '#12303F', '#FFFFFF'],
    'circle-stroke-width': ['case', ['==', ['get', 'hub'], 1], 2, ['==', ['get', 't'], 1], 1, 1.6] } });
  map.addLayer({ id: 'vm-dest-labels', type: 'symbol', source: 'vm-dests', minzoom: 3, layout: {
    'text-field': ['step', ['zoom'], ['get', 'iata'], 4.6, ['get', 'city']], 'symbol-sort-key': ['get', 't'],
    'text-font': LABEL_FONT, 'text-size': 11.5, 'text-offset': [0, 0.9], 'text-anchor': 'top', 'text-optional': true },
    paint: { 'text-color': '#12303F', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.6 } });
  map.addLayer({ id: 'vm-origin-halo', type: 'circle', source: 'vm-origin', paint: { 'circle-color': '#145D78', 'circle-opacity': 0.15, 'circle-radius': 16, 'circle-stroke-color': '#145D78', 'circle-stroke-opacity': 0.4, 'circle-stroke-width': 1 } });
  map.addLayer({ id: 'vm-origin', type: 'circle', source: 'vm-origin', paint: { 'circle-color': '#12303F', 'circle-radius': 6.5, 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 2.4 } });
  map.addLayer({ id: 'vm-origin-label', type: 'symbol', source: 'vm-origin', layout: { 'text-field': ['get', 'iata'], 'text-font': LABEL_FONT, 'text-size': 14, 'text-offset': [0, -1.4], 'text-anchor': 'bottom', 'text-allow-overlap': true },
    paint: { 'text-color': '#12303F', 'text-halo-color': '#FFFFFF', 'text-halo-width': 2 } });
}

// If the basemap's tiles don't arrive (OpenFreeMap over Russian mobile internet), switch down the chain.
function watchTiles() {
  if (baseId === 'lite') return;
  const own = new Set(Object.keys(map.getStyle().sources || {}).filter((id) => !id.startsWith('vm-')));
  if (!own.size) return;
  let ok = false;
  const onData = (e) => { if (e.dataType === 'source' && e.tile && own.has(e.sourceId)) ok = true; };
  map.on('data', onData);
  let left = WAIT_MS + 1000, started = 0, timer = null;
  const done = async () => {
    document.removeEventListener('visibilitychange', onVis);
    map.off('data', onData);
    if (ok) return;
    const to = baseId === 'reserve' ? 'lite' : 'reserve';
    try { localStorage.setItem(FAIL_KEY, `${Date.now()}|${to}`); } catch { /* ignore */ }
    let st;
    try { st = await styleFor(to); baseId = to; } catch { st = lite(); baseId = 'lite'; }
    ready = false;
    map.setStyle(st, { diff: false });
    map.once('style.load', onStyle);
  };
  const onVis = () => {      // a background tab renders nothing: count only visible time
    if (document.hidden) { if (timer) { clearTimeout(timer); timer = null; left -= performance.now() - started; } }
    else if (!timer) { started = performance.now(); timer = setTimeout(done, Math.max(0, left)); }
  };
  document.addEventListener('visibilitychange', onVis);
  onVis();
}
function onStyle() {
  addLayers();
  if (S.globe) { map.setProjection({ type: 'globe' }); map.setSky({ 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.8, 4, 0.8, 7, 0] }); }
  ready = true;
  map.resize();
  render(false);
  watchTiles();
}

let pulseStarted = false;
map.once('style.load', () => {
  onStyle();
  flyToOrigin();
  window.__vmLoaded = performance.now();
  if (!REDUCED && !pulseStarted) {
    pulseStarted = true;
    const t0 = performance.now();
    const pulse = (tm) => {
      const k = ((tm - t0) % 2600) / 2600;
      if (map.getLayer('vm-origin-halo')) {
        map.setPaintProperty('vm-origin-halo', 'circle-radius', 7 + 17 * k);
        map.setPaintProperty('vm-origin-halo', 'circle-stroke-opacity', 0.55 * (1 - k));
        map.setPaintProperty('vm-origin-halo', 'circle-opacity', 0.18 * (1 - k));
      }
      requestAnimationFrame(pulse);
    };
    requestAnimationFrame(pulse);
  }
});

// Nearest highlighted airport within a few pixels (destinations, origin), then the grey dots.
function pickPoint(pt) {
  if (!ready) return null;
  const c = map.getCenter();
  let best = null, bd = 11;
  const cand = [{ di: S.origin, a: A[S.origin], origin: true }, ...shown];
  for (const d of cand) {
    const ll = d.origin ? [d.a[5], d.a[4]] : destLngLat(d.a);
    if (S.globe && angDeg(c.lng, c.lat, ll[0], ll[1]) > 80) continue;
    const p = map.project(ll);
    const dist = Math.hypot(p.x - pt.x, p.y - pt.y);
    if (dist < bd) { bd = dist; best = d; }
  }
  if (best) return { kind: best.origin ? 'origin' : 'dest', d: best, ll: best.origin ? [best.a[5], best.a[4]] : destLngLat(best.a) };
  const f = map.queryRenderedFeatures(pt, { layers: ['vm-all'] });
  if (f.length) {
    const i = f[0].properties.i;
    const d = pool.find((x) => x.di === i);
    return d ? { kind: 'hidden', d, ll: f[0].geometry.coordinates } : { kind: 'airport', i, ll: f[0].geometry.coordinates };
  }
  return null;
}
let hoverCountry = null;
const clearCountry = () => { if (hoverCountry && ready) map.setFeatureState({ source: 'vm-countries', id: hoverCountry }, { hover: false }); hoverCountry = null; };
map.on('mousemove', (e) => {
  if (!ready) return;
  const hit = pickPoint(e.point);
  if (hit) {
    clearCountry();
    map.getCanvas().style.cursor = 'pointer';
    if (hit.kind === 'dest') { popup.setLngLat(hit.ll).setHTML(destPopup(hit.d)).addTo(map); highlight(hit.d.di); }
    else if (hit.kind === 'hidden') { popup.setLngLat(hit.ll).setHTML(destPopup(hit.d, true)).addTo(map); highlight(null); }
    else { popup.setLngLat(hit.ll).setHTML(airportPopup(hit.kind === 'origin' ? S.origin : hit.i)).addTo(map); highlight(null); }
    return;
  }
  map.getCanvas().style.cursor = '';
  highlight(null);
  const cf = map.queryRenderedFeatures(e.point, { layers: ['vm-land'] });
  if (!cf.length) { clearCountry(); popup.remove(); return; }
  const iso = cf[0].properties.iso;
  if (iso !== hoverCountry) { clearCountry(); hoverCountry = iso; map.setFeatureState({ source: 'vm-countries', id: iso }, { hover: true }); }
  const nDir = dests.filter((d) => d.a[3] === iso).length;
  const nOne = pool.filter((d) => d.opts && d.a[3] === iso).length;
  const shownHere = shown.filter((d) => d.a[3] === iso).length;
  const o = A[S.origin][0];
  let reach = nDir ? t('cp.direct', { flights: tn('n.direct_flights', nDir), o }) : t('cp.no_direct', { o });
  if (S.mode === 'one') reach += nOne ? t('cp.one', { airports: tn('n.airports', nOne) }) : t('cp.no_one');
  if (shownHere < nDir + (S.mode === 'one' ? nOne : 0)) reach += t('cp.shown', { n: shownHere });
  popup.setLngLat(e.lngLat).setHTML(`<div class="pp-h">${flag(iso)} <span>${esc(cname(iso))}</span></div><div class="pp-f">${esc(reach)}</div>` + visaBlock(visaFor(S.pass, iso), true)).addTo(map);
});
map.getCanvas().addEventListener('mouseleave', () => { clearCountry(); popup.remove(); highlight(null); });
map.on('click', (e) => {
  const hit = pickPoint(e.point);
  if (!hit || hit.kind === 'origin') return;
  setOrigin(hit.d ? hit.d.di : hit.i, 'map');
});

// ---------- controls ----------
const passOpts = D.countries.filter((c) => D.visa[c]).map((c) => [c, cname(c)]).sort((a, b) => a[1].localeCompare(b[1], lang));
function fillPass(sel, val, allowNone) {
  sel.innerHTML = (allowNone ? `<option value="">${esc(t('pass.none'))}</option>` : '') +
    passOpts.map(([c, n]) => `<option value="${c}"${c === val ? ' selected' : ''}>${flag(c)} ${esc(n)}</option>`).join('');
}
fillPass($('pass1'), S.pass[0], false);
fillPass($('pass2'), S.pass[1] || '', true);
const passNote = () => { $('pass-note').textContent = S.pass.includes('RU') ? t('pass.note_ru', { date: monthYear(D.meta.ruChecked) }) : t('pass.note'); };
passNote();
$('pass1').onchange = (e) => {
  S.pass[0] = e.target.value;
  try { localStorage.setItem('passport', S.pass[0]); } catch { /* ignore */ }   // the main site uses the same choice
  passNote(); render(false);
  track('fly_passport', { passport: S.pass[0], second: S.pass[1] || '' });
};
$('pass2').onchange = (e) => {
  S.pass[1] = e.target.value || null;
  passNote(); render(false);
  track('fly_passport', { passport: S.pass[0], second: S.pass[1] || '' });
};
$('maxtime').oninput = (e) => {
  const h = +e.target.value;
  S.maxMin = h >= 21 ? Infinity : h * 60;
  $('maxtime-out').textContent = h >= 21 ? t('time.any') : t('time.upto', { h });
  render(false);
};
$('maxtime').onchange = (e) => track('fly_maxtime', { hours: +e.target.value >= 21 ? 0 : +e.target.value });
document.querySelectorAll('#mode button').forEach((bt) => {
  bt.setAttribute('aria-pressed', String(bt.dataset.mode === S.mode));
  bt.onclick = () => setMode(bt.dataset.mode);
});
$('mode-note').hidden = S.mode !== 'one';
$('back').onclick = () => { if (S.history.length) setOrigin(S.history.pop(), 'back', { push: false }); };
$('proj').onclick = () => {
  S.globe = !S.globe;
  map.setProjection({ type: S.globe ? 'globe' : 'mercator' });
  if (S.globe) {
    map.setSky({ 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.8, 4, 0.8, 7, 0] });
    if (map.getZoom() > 3) map.easeTo({ zoom: 2, duration: REDUCED ? 0 : 800 });
  }
  document.documentElement.classList.toggle('is-globe', S.globe);
  $('proj').textContent = t(S.globe ? 'proj.flat' : 'proj.globe');
  track('fly_projection', { globe: S.globe ? 1 : 0 });
};
const langSel = $('lang');
langSel.innerHTML = LANGS.map(([c, n]) => `<option value="${c}"${c === lang ? ' selected' : ''}>${n}</option>`).join('');
langSel.onchange = () => {
  const c = langSel.value;
  try { localStorage.setItem('lang', c); } catch { /* ignore */ }
  track('fly_lang', { lang: c });
  location.assign(`${c === 'ru' ? '' : `/${c}`}/fly${location.hash}`);
};
const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${esc(text)}</a>`;
$('foot-data').innerHTML = esc(t('foot.routes', { link: '\u0001', date: fmtDay(D.meta.routesUpdated) })).replace('\u0001', link('https://github.com/Jonty/airline-route-data', 'airline-route-data')) + ' ' +
  esc(t('foot.visa_ru', { date: monthYear(D.meta.ruChecked), link: '\u0001', date2: fmtDay(D.meta.visaUpdated) })).replace('\u0001', link('https://www.passportindex.org/', 'Passport Index'));

// ---------- search ----------
const searchIdx = A.map((a, i) => ({ i, iata: a[0].toLowerCase(), city: (a[1] || '').toLowerCase(), name: (a[2] || '').toLowerCase(), country: cname(a[3]).toLowerCase(), n: a[6] }));
const input = $('search'), results = $('search-results');
let hits = [], sel = 0, searchTimer = null;
function doSearch(q) {
  q = q.trim().toLowerCase();
  if (!q) { results.hidden = true; hits = []; return; }
  const scored = [];
  for (const s of searchIdx) {
    let sc = -1;
    if (s.iata === q) sc = 0;
    else if (s.iata.startsWith(q)) sc = 1;
    else if (s.city.startsWith(q)) sc = 2;
    else if (s.country.startsWith(q)) sc = 3;
    else if (q.length > 2 && (s.city.includes(q) || s.name.includes(q))) sc = 4;
    if (sc >= 0) scored.push([sc, -s.n, s.i]);
  }
  scored.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  hits = scored.slice(0, 10).map((x) => x[2]);
  sel = 0;
  results.innerHTML = hits.length
    ? hits.map((i, k) => { const a = A[i]; return `<li role="option" data-i="${i}" aria-selected="${k === sel}"><span class="r-iata">${esc(a[0])}</span><span>${esc(a[1] || a[2])}<span class="r-sub">${flag(a[3])} ${esc(cname(a[3]))}</span></span><span class="r-n" title="${esc(t('search.n_title'))}">${a[6]}</span></li>`; }).join('')
    : `<li class="r-empty">${esc(t('search.empty'))}</li>`;
  results.hidden = false;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => track('fly_search', { q: q.slice(0, 40), hits: hits.length }), 1500);
}
function pick(i) { input.value = ''; results.hidden = true; input.blur(); setOrigin(i, 'search'); }
input.addEventListener('input', () => doSearch(input.value));
input.addEventListener('keydown', (e) => {
  if (results.hidden || !hits.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
    [...results.children].forEach((li, k) => li.setAttribute('aria-selected', String(k === sel)));
  } else if (e.key === 'Enter') { e.preventDefault(); pick(hits[sel]); } else if (e.key === 'Escape') results.hidden = true;
});
results.addEventListener('mousedown', (e) => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); pick(+li.dataset.i); } });
input.addEventListener('blur', () => setTimeout(() => { results.hidden = true; }, 120));

// Keep the map's centre clear of the panel.
const pad = () => {
  const wide = window.innerWidth > 760;
  map.setPadding(wide ? { left: 432, top: 20, right: 20, bottom: 20 } : { left: 0, top: 0, right: 0, bottom: Math.round(window.innerHeight * 0.5) });
};
pad();
window.addEventListener('resize', pad);
compute();
renderPanel();
writeHash();
track('fly_open', { iata: A[S.origin][0], passport: S.pass[0], mode: S.mode });
window.__vm = { map, S, setOrigin, render };

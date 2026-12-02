// Povos com língua e memória próprias: nomes de pessoas e rivalidades que a ideologia não apaga.
// Módulo-folha (sem imports) para poder ser usado por world.js sem ciclos.

// where: país-base → nomes de províncias (ou { rg: [regiões] }). level: força da rivalidade com quem governa essas terras.
const PEOPLES = [
  { id: 'kurdistan', names: 'ku', level: 0.85, by: { TUR: 1 }, where: { TUR: ['Hakkari', 'Sirnak', 'Van', 'Mardin', 'Diyarbakir', 'Batman', 'Siirt', 'Bitlis', 'Mus', 'Agri', 'Tunceli', 'Bingöl'], IRQ: ['Dihok', 'Arbil', 'As-Sulaymaniyah'], SYR: ['Hasaka (Al Haksa)'], IRN: ['Kordestan', 'Kermanshah'] } },
  { id: 'eturkestan', names: 'ug', level: 0.95, where: { CHN: ['Xinjiang'] } },
  { id: 'tibet', names: 'bo', level: 0.9, where: { CHN: ['Xizang'] } },
  { id: 'smongolia', names: 'mn', level: 0.6, where: { CHN: ['Inner Mongol'] } },
  { id: 'ichkeria', names: 'ce', level: 0.95, where: { RUS: ['Chechnya', 'Ingush'] } },
  { id: 'tatarstan', names: 'tt', level: 0.35, where: { RUS: ['Tatarstan', 'Bashkortostan'] } },
  { id: 'kashmir', names: 'ur', level: 1, where: { IND: ['Jammu and Kashmir'], PAK: ['Azad Kashmir'] } },
  { id: 'balochistan', level: 0.8, where: { PAK: ['Baluchistan'], IRN: ['Sistan and Baluchestan'] } },
  { id: 'wpapua', level: 0.8, where: { IDN: ['Papua', 'Papua Barat'] } },
  { id: 'azawad', level: 0.7, where: { MLI: ['Kidal', 'Gao', 'Timbuktu'] } },
  { id: 'darfur', level: 0.8, where: { SDN: { rg: ['Darfur'] } } },
  { id: 'tigray', level: 0.8, where: { ETH: ['Tigray'] } },
  { id: 'oromia', level: 0.55, where: { ETH: ['Oromiya'] } },
  { id: 'biafra', level: 0.75, where: { NGA: ['Anambra', 'Enugu', 'Imo', 'Abia', 'Ebonyi', 'Rivers'] } },
  { id: 'catalonia', level: 0.45, where: { ESP: { rg: ['Cataluña'] } } },
  { id: 'basque', level: 0.45, where: { ESP: { rg: ['País Vasco', 'Foral de Navarra'] } } },
  { id: 'abkhaz', level: 0.85, where: { GEO: ['Abkhazia'] } },
  { id: 'tamil', names: 'hi', level: 0.8, where: { LKA: { rg: ['Uturu paḷāta'] } } },
  { id: 'sahrawi', level: 0.9, where: { MAR: ['Laâyoune - Boujdour - Sakia El Hamra', 'Oued el Dahab'] } },
];

// Rivalidades históricas entre Estados (0 a 1).
const PAIRS = {
  'ARM|AZE': 1, 'ISR|PSX': 1, 'KOS|SRB': 1, 'MAR|SAH': 1, 'RUS|UKR': 0.9, 'IND|PAK': 0.9, 'ISR|IRN': 0.85, 'ARM|TUR': 0.8, 'CHN|TWN': 0.8,
  'IRN|SAU': 0.7, 'KOR|PRK': 0.7, 'GEO|RUS': 0.7, 'ALB|SRB': 0.55, 'GRC|TUR': 0.55, 'CHN|JPN': 0.5, 'DZA|MAR': 0.5, 'ERI|ETH': 0.5, 'CYP|TUR': 0.75,
};

const norm = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const baseOf = p => p.o3 || p.a3;
const CACHE = new WeakMap();
// pid → povo (calculado uma vez por conjunto de dados).
function provMap(data) {
  let m = CACHE.get(data.geo);
  if (m) return m;
  m = new Map();
  const want = new Map();
  for (const g of PEOPLES) for (const a3 in g.where) {
    const spec = g.where[a3], rg = !Array.isArray(spec);
    for (const n of rg ? spec.rg : spec) want.set(`${a3}|${rg ? 'rg' : 'n'}|${norm(n)}`, g);
  }
  for (const pid in data.geo.prov) {
    const p = data.geo.prov[pid], a3 = baseOf(p);
    const g = want.get(`${a3}|n|${norm(p.n)}`) || want.get(`${a3}|rg|${norm(p.rg)}`);
    if (g) m.set(pid, g);
  }
  CACHE.set(data.geo, m);
  return m;
}
// Povo majoritário (metade ou mais da população) de um conjunto de províncias.
export function peopleOfProvs(data, provs) {
  const m = provMap(data), acc = new Map(); let tot = 0;
  for (const pid of provs || []) {
    const p = data.geo.prov[pid]; if (!p) continue;
    const w = Math.max(1, p.pop || 1), g = m.get(pid); tot += w;
    if (g) acc.set(g, (acc.get(g) || 0) + w);
  }
  for (const [g, w] of acc) if (w >= tot * 0.5) return g;
  return null;
}
export const peopleCulture = (data, provs) => peopleOfProvs(data, provs)?.names || null;

// Povo, território e país-base de cada Estado, em cache até as fronteiras mudarem.
const INFO = new WeakMap();
function worldInfo(s, data) {
  const W = s.world, hit = INFO.get(W);
  if (hit && hit.ver === W.ver && hit.geo === data.geo) return hit;
  const provs = {};
  for (const pid in data.geo.prov) (provs[W.owner?.[pid] || data.geo.prov[pid].a3] ||= []).push(pid);
  const out = { ver: W.ver, geo: data.geo, provs, people: new Map(), holds: new Map(), pair: new Map() };
  INFO.set(W, out);
  return out;
}
const entity = (s, data, id) => s.world.ents?.[id] || data.reg?.[id];
function peopleOf(s, data, I, id) {
  if (I.people.has(id)) return I.people.get(id);
  const e = entity(s, data, id);
  const g = PEOPLES.find(x => x.id === e?.movement) || peopleOfProvs(data, I.provs[id]);
  I.people.set(id, g);
  return g;
}
// Países-base e povos cujas terras o Estado governa.
function holdsOf(s, data, I, id) {
  let h = I.holds.get(id);
  if (!h) { const m = provMap(data); h = new Set(); for (const pid of I.provs[id] || []) { const g = m.get(pid); if (g) h.add(g.id); } I.holds.set(id, h); }
  return h;
}
const baseId = id => String(id).replace(/^CW_([A-Z]{3})_core$/, '$1');
// Força da rivalidade étnica ou histórica entre dois Estados (0 = nenhuma).
export function rivalry(s, data, a, b) {
  if (a === b || !s.world) return 0;
  const I = worldInfo(s, data), key = a < b ? a + '|' + b : b + '|' + a;
  const hit = I.pair.get(key);
  if (hit != null) return hit;
  const x = baseId(a), y = baseId(b);
  let r = PAIRS[x < y ? x + '|' + y : y + '|' + x] || 0;
  for (const [me, other] of [[a, b], [b, a]]) {
    const g = peopleOf(s, data, I, me);
    if (!g || peopleOf(s, data, I, other) === g) continue;
    const eo = entity(s, data, other), ob = baseId(eo?.origin || other);
    if (holdsOf(s, data, I, other).has(g.id) || g.where[ob]) r = Math.max(r, g.by?.[ob] ?? g.level);
  }
  I.pair.set(key, r);
  return r;
}
// Melhor relação que a rivalidade permite.
export const rivalCeiling = r => r >= 0.9 ? -20 : r >= 0.75 ? 0 : r >= 0.5 ? 25 : r >= 0.3 ? 55 : 100;

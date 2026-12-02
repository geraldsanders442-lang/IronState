// Dados mundiais do Observatório: totais do planeta, recortes por continente e regime, e série histórica.
// Sem DOM. A série guarda o começo da observação para sempre: quando fica longa, afina os pontos antigos.
import { aiPower } from './world.js';
import { famOf, socialOf, FAMILIES } from './geopol.js';
import { thin } from './series.js';

export const CONTINENTS = { Africa: 'África', Asia: 'Ásia', Europe: 'Europa', 'North America': 'América do Norte', 'South America': 'América do Sul', Oceania: 'Oceania', Other: 'Ilhas oceânicas' };
const CK = Object.keys(CONTINENTS);
const MAX_POINTS = 360; // 30 anos de pontos mensais antes do primeiro afinamento

export function continentOf(s, data, id) {
  const e = s.world.ents?.[id];
  const c = (data.reg[id] || data.reg[e?.origin] || data.reg[e?.secededFrom])?.continent;
  return CONTINENTS[c] ? c : 'Other';
}

const blank = () => ({ n: 0, pop: 0, gdp: 0, troops: 0, war: 0 });
const add = (g, c, atWar, sovereign) => { if (sovereign) { g.n++; if (atWar) g.war++; } g.pop += c.pop; g.gdp += c.gdp; g.troops += c.troops; };

// Fotografia do mundo agora. População em milhões, PIB em bilhões de US$, tropas em milhares.
// Territórios dependentes entram na população e no PIB, mas não na contagem de países.
export function worldSnapshot(s, data) {
  const W = s.world, warSet = new Set(W.wars.filter(w => w.active).flatMap(w => [...w.a, ...w.b]));
  const total = blank(), conts = Object.fromEntries(CK.map(k => [k, blank()])), fams = Object.fromEntries(Object.keys(FAMILIES).map(k => [k, blank()]));
  const list = [];
  let warPop = 0, demPop = 0, poorPop = 0, hdiW = 0, stabW = 0, nuclear = 0, refugees = 0;
  for (const id in W.c) {
    const c = W.c[id], sovereign = !c.dep, atWar = warSet.has(id), fam = famOf(s, data, id), cont = continentOf(s, data, id), soc = socialOf(c, atWar);
    add(total, c, atWar, sovereign); add(conts[cont], c, atWar, sovereign); if (fams[fam]) add(fams[fam], c, atWar, sovereign);
    if (atWar) warPop += c.pop;
    if (fam === 'liberal' || fam === 'socdem') demPop += c.pop;
    poorPop += c.pop * soc.poverty / 100; hdiW += c.pop * soc.hdi; stabW += c.pop * c.stab;
    if (sovereign) { if (c.nuclear) nuclear++; list.push({ id, pop: c.pop, gdp: c.gdp, gdppc: soc.gdppc, hdi: soc.hdi, stab: c.stab, troops: c.troops, power: aiPower(c), cont, fam }); }
  }
  for (const k in W.dmg || {}) refugees += W.dmg[k][3] || 0;
  const p = total.pop || 1;
  return {
    ...total, countries: total.n, atWar: total.war, gdppc: total.gdp * 1e3 / p, warPop, demPop, poorPop,
    hdi: hdiW / p, stab: stabW / p, nuclear, refugees, conts, fams, list,
  };
}

export function recordWorldStats(s, data, day) {
  const W = s.world, S = worldSnapshot(s, data), r1 = v => Math.round(v * 10) / 10;
  const H = (W.stats ||= []);
  if (H.length && H[H.length - 1].d === day) H.pop();
  H.push({
    d: day, pop: r1(S.pop), gdp: Math.round(S.gdp), troops: Math.round(S.troops), war: r1(S.warPop), dem: r1(S.demPop), poor: r1(S.poorPop), nuc: S.nuclear, n: S.countries,
    births: r1(W.demoTot?.births ?? 0), deaths: r1(W.demoTot?.deaths ?? 0), urban: r1(W.demoTot?.urban ?? 0), young: r1(W.demoTot?.young ?? 0), old: r1(W.demoTot?.old ?? 0),
    temp: Math.round((W.climate?.temp ?? 1.45) * 1000) / 1000, emis: r1(W.climate?.emis ?? 39), renew: r1(W.climate?.renew ?? 22), trade: Math.round(W.tradeTot ?? 0),
    cp: CK.map(k => r1(S.conts[k].pop)), cg: CK.map(k => Math.round(S.conts[k].gdp)), fg: Object.keys(FAMILIES).map(k => Math.round(S.fams[k].gdp)),
  });
  if (H.length > MAX_POINTS) W.stats = thin(H);
}

export function statsCSV(s) {
  const head = ['dia', 'populacao_mi', 'pib_bi_usd', 'militares_mil', 'populacao_em_guerra_mi', 'populacao_em_democracias_mi', 'pobreza_extrema_mi', 'potencias_nucleares', 'paises',
    ...CK.map(k => 'pop_' + k.replace(/\s+/g, '_').toLowerCase()), ...CK.map(k => 'pib_' + k.replace(/\s+/g, '_').toLowerCase()), ...Object.keys(FAMILIES).map(k => 'pib_' + k)];
  const rows = (s.world.stats || []).map(r => [r.d, r.pop, r.gdp, r.troops, r.war, r.dem, r.poor, r.nuc, r.n, ...r.cp, ...r.cg, ...r.fg]);
  return [head, ...rows].map(r => r.join(';')).join('\n');
}

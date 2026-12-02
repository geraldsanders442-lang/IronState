// Planeta: demografia (idade, nascimentos, mortes, migração, urbanização), comércio entre países e clima/energia.
// Roda uma vez por mês. Estado: c.demo em cada país, s.world.climate, s.world.demoTot, s.demoPly (jogador).
import { clamp, chance, rand, pick } from './util.js';

const PLY = 'PLY';
const perCapita = (gdp, pop) => Math.max(200, gdp * 1e3 / Math.max(0.01, pop));
const birthTarget = pc => clamp(26.5 - 14 * Math.log10(pc / 800), 8.8, 38);
const urbanTarget = pc => clamp(35 + 28 * Math.log10(pc / 1000), 18, 92);

export function initDemo(pc) {
  const i = pc < 1500 ? 0 : pc < 4500 ? 1 : pc < 13000 ? 2 : 3;
  return { young: [42, 31, 21, 16][i], old: [3.2, 5.8, 11.5, 19.5][i], birth: birthTarget(pc), death: [8.5, 6.2, 6.8, 8.8][i], mig: 0, urban: [32, 44, 64, 81][i] };
}

// Um mês de transição demográfica. Taxas por mil habitantes ao ano.
function stepDemo(d, pc, atWar, stab) {
  d.birth += (birthTarget(pc) - d.birth) * 0.004;
  const target = 5.2 + d.old * 0.17 + (pc < 1500 ? 2.2 : pc < 4500 ? 0.5 : 0) + (atWar ? 2.5 : 0) + Math.max(0, 25 - stab) * 0.08;
  d.death += (target - d.death) * 0.15;
  const g = (d.birth - d.death + d.mig) / 1000, work = 100 - d.young - d.old;
  d.young = clamp(d.young + (d.birth / 10 - d.young / 15 - d.young * g) / 12, 8, 50);
  d.old = clamp(d.old + (work * 0.015 - d.old * (0.045 + g)) / 12, 2, 45);
  d.urban = clamp(d.urban + (urbanTarget(pc) - d.urban) * 0.002 + 0.02, 10, 95);
}

function demography(s) {
  const W = s.world, war = new Set(W.wars.filter(w => w.active).flatMap(w => [...w.a, ...w.b]));
  const ids = Object.keys(W.c), out = {}, pull = {};
  let leaving = 0, pullSum = 0;
  for (const id of ids) {
    const c = W.c[id], pc = perCapita(c.gdp, c.pop), d = (c.demo ||= initDemo(pc));
    const atWar = war.has(id);
    stepDemo(d, pc, atWar, c.stab);
    // Emigração: guerra, instabilidade e pobreza empurram; renda e ordem atraem.
    const push = (atWar ? 5 : 0) + Math.max(0, 38 - c.stab) * 0.12 + (pc < 8000 ? 0.7 : 0.1);
    out[id] = c.pop * push / 1000 / 12;
    leaving += out[id];
    pull[id] = pc > 12000 && c.stab > 45 && !atWar ? c.pop * Math.log10(pc / 8000) * (c.stab - 40) : 0;
    pullSum += pull[id];
  }
  const t = { births: 0, deaths: 0, migrants: 0, young: 0, old: 0, urban: 0, pop: 0 };
  for (const id of ids) {
    const c = W.c[id], d = c.demo;
    const net = pullSum ? leaving * pull[id] / pullSum - out[id] : 0; // milhões neste mês
    d.mig = c.pop ? clamp(net * 12 / c.pop * 1000, -30, 30) : 0;
    c.ng = (d.birth - d.death + d.mig) / 1000;
    t.births += c.pop * d.birth / 1000; t.deaths += c.pop * d.death / 1000; t.migrants += out[id] * 12;
    t.young += c.pop * d.young; t.old += c.pop * d.old; t.urban += c.pop * d.urban; t.pop += c.pop;
  }
  const p = t.pop || 1;
  W.demoTot = { births: t.births, deaths: t.deaths, migrants: t.migrants, young: t.young / p, old: t.old / p, urban: t.urban / p };
  // O país do jogador tem os mesmos indicadores, apenas informativos (a economia dele tem modelo próprio).
  if (!s.spectator) {
    const pc = perCapita(s.econ.gdp, s.econ.pop), d = (s.demoPly ||= initDemo(pc));
    const atWar = s.wars?.some(w => w.active);
    d.mig = clamp((s.st.qol - 50) * 0.12 + (s.st.stability - 50) * 0.06 - (atWar ? 6 : 0), -20, 15);
    stepDemo(d, pc, atWar, s.st.stability);
  }
}

// ---------- Comércio ----------
// Modelo gravitacional: cada país comercia com os parceiros de maior (PIB do parceiro / distância).
// Guerra corta o fluxo, sanções reduzem a um quinto. Não vai para o save: é recalculado.
const tradeCache = new WeakMap();
function position(s, data, id) {
  const pid = s.world.c[id]?.capitalProv || s.world.ents?.[id]?.capital?.prov || data.reg[id]?.capital?.prov;
  return data.geo.prov[pid]?.c || s.world.ents?.[id]?.capital?.xy || data.reg[id]?.capital?.xy || null;
}

export function computeTrade(s, data) {
  const W = s.world, ids = Object.keys(W.c).filter(id => !W.c[id].dep && W.c[id].gdp > 0.5);
  const pos = Object.fromEntries(ids.map(id => [id, position(s, data, id)]));
  const big = ids.filter(id => pos[id]).sort((a, b) => W.c[b].gdp - W.c[a].gdp);
  const warPair = new Set();
  for (const w of W.wars) if (w.active) for (const a of w.a) for (const b of w.b) { warPair.add(a + '|' + b); warPair.add(b + '|' + a); }
  const factor = (a, b) => {
    if (warPair.has(a + '|' + b)) return 0;
    let f = 1;
    if (W.sanc?.[a + '>' + b] || W.sanc?.[b + '>' + a]) f *= 0.2;
    if (b === PLY && s.partners[a]?.sanctionsOn) f *= 0.2;
    return f;
  };
  const flows = [], dep = {};
  for (const a of ids) {
    if (!pos[a]) continue;
    const c = W.c[a], open = clamp(0.5 - 0.09 * Math.log10(Math.max(1, c.gdp)), 0.12, 0.5), total = c.gdp * open;
    const partners = big.filter(b => b !== a).map(b => {
      const dist = Math.hypot(pos[a][0] - pos[b][0], pos[a][1] - pos[b][1]);
      return [b, W.c[b].gdp / Math.pow(30 + dist, 1.15)];
    }).sort((x, y) => y[1] - x[1]).slice(0, 8);
    const sum = partners.reduce((n, x) => n + x[1], 0) || 1;
    let lost = 0, done = 0;
    const list = [];
    for (const [b, w] of partners) {
      const base = total * w / sum, v = base * factor(a, b);
      lost += base - v; done += v;
      list.push([b, v, base]);
      flows.push([a, b, v, base]);
    }
    dep[a] = { total: done, lost: total ? lost / total : 0, open, partners: list.sort((x, y) => y[2] - x[2]) };
  }
  const T = { flows, dep, world: flows.reduce((n, f) => n + f[2], 0) };
  tradeCache.set(s.world, T);
  return T;
}
export const tradeOf = (s, data) => tradeCache.get(s.world) || computeTrade(s, data);

function tradeEffects(s, data) {
  const T = computeTrade(s, data), W = s.world;
  W.tradeTot = Math.round(T.world);
  for (const id in T.dep) {
    const d = T.dep[id], c = W.c[id];
    if (d.lost > 0.02 && c) c.gdp *= 1 - Math.min(0.5, d.lost) * d.open * 0.012; // por mês
  }
}

// ---------- Clima e energia ----------
export const initClimate = () => ({ ppm: 436, temp: 1.45, emis: 39, renew: 22, disasters: 0, dead: 0 });

function climate(s, data, ctx, day) {
  const W = s.world, K = (W.climate ||= initClimate());
  const gdp = Object.values(W.c).reduce((n, c) => n + c.gdp, 0);
  K.gdp0 ||= gdp;
  const oil = s.markets?.prices?.oil ?? 100;
  // Energia limpa avança sozinha e mais depressa quando o petróleo está caro.
  K.renew = clamp(K.renew + (1.1 + Math.max(0, oil - 100) * 0.012) / 12, 5, 95);
  K.emis = 39 * (gdp / K.gdp0) * Math.pow(0.988, day / 365) * (100 - K.renew) / 78;
  K.ppm += K.emis * 0.058 / 12;
  K.temp += K.emis * 0.00045 / 12;
  const heat = Math.max(0, K.temp - 1.2);
  if (chance(0.05 + heat * 0.18)) {
    const ids = Object.keys(W.c).filter(id => !W.c[id].dep && W.c[id].pop > 1);
    if (ids.length) {
      const id = pick(ids), c = W.c[id];
      const kind = pick(['Enchentes', 'Seca prolongada', 'Onda de calor', 'Ciclone', 'Incêndios florestais']);
      const sev = rand(0.4, 1) * (1 + heat);
      const dead = c.pop * 1e3 * 0.00002 * sev; // mil pessoas
      c.stab = clamp(c.stab - 4 * sev, 5, 95); c.gdp *= 1 - 0.006 * sev; c.pop = Math.max(0.01, c.pop - dead / 1000);
      K.disasters++; K.dead += dead;
      const name = W.ents?.[id]?.name || data.reg[id]?.name || id;
      ctx?.news?.(`${kind} em ${name}: ${Math.max(1, Math.round(dead * 1000)).toLocaleString('pt-BR')} mortos e prejuízos pesados.`, 'bad');
    }
  }
}

// Chamado toda semana; o trabalho acontece a cada 28 dias.
export function weeklyPlanet(s, data, ctx, day) {
  const W = s.world;
  if (W.planetDay != null && day - W.planetDay < 28) return;
  W.planetDay = day;
  demography(s);
  tradeEffects(s, data);
  climate(s, data, ctx, day);
}

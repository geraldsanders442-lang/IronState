// Governantes estrangeiros: idade, mandatos, eleições, mortes, quedas, linhas de sucessão,
// o balanço de cada governo (rankings do Observatório) e o efeito das trocas nas relações com o jogador.
import { clamp, chance, rand, pick, shuffle } from './util.js';
import { cultureOf, knownCulture, homeCulture, leaderName, genderize, personOf, titleOf, surnameOf, childName, isFemaleName, POOLS } from './names.js';
import { peopleCulture, rivalry, rivalCeiling } from './ethnos.js';
import { compat, famOfProfile, playerFam } from './ideofam.js';
import { PLY, entOf } from './world.js';

const day = s => Math.floor(s.time.min / 1440);
let DATA = null;
export function setLeaderData(d) { DATA = d; }

export const LTRAITS = { rancoroso: 'Nunca esquece uma ofensa.', oportunista: 'Muda de lado conforme o vento.', ideológico: 'Julga você pela ideologia.', pragmático: 'Negocia com qualquer um.', belicoso: 'Gosta de resolver na força.', pacifista: 'Evita conflitos a quase qualquer custo.', vaidoso: 'Adora honrarias e cúpulas.', paranoico: 'Vê conspirações em tudo.' };
export const SYSTEM_NAMES = { elected: 'Governo eleito', hybrid: 'Eleições controladas', monarchy: 'Monarquia', dictator: 'Ditadura', conclave: 'Eleito pelo conclave' };

// ---------- Sistema, título e nomes ----------
export function systemOf(p, id) {
  if (id === 'VAT') return 'conclave'; // o Papa não tem herdeiros nem mandato
  if (!p) return 'hybrid';
  const fam = famOfProfile(p), lib = p.liberty ?? 50, gov = p.gov || '';
  if (gov === 'amon' || fam === 'monarchist') return 'monarchy';
  if (['junta', 'socialist', 'theocratic'].includes(fam) && lib < 55) return 'dictator';
  if (lib < 40) return 'dictator';
  return lib < 55 ? 'hybrid' : 'elected';
}
const ROYAL = { QAT: 'Emir', KWT: 'Emir', ARE: 'Emir', OMN: 'Sultão', BRN: 'Sultão', MYS: 'Sultão', LUX: 'Grão-duque', MCO: 'Príncipe', LIE: 'Príncipe', JPN: 'Imperador' };
function titleFor(id, p, sys) {
  if (sys === 'conclave') return 'Papa';
  if (sys === 'monarchy') return ROYAL[id] || 'Rei';
  const fam = famOfProfile(p), gov = p?.gov || '';
  if (sys === 'dictator') return fam === 'junta' ? 'General' : fam === 'theocratic' ? 'Líder Supremo' : fam === 'socialist' ? 'Secretário-Geral' : 'Presidente';
  if (['DEU', 'AUT'].includes(id)) return 'Chanceler';
  return gov === 'parl' || gov === 'cmon' || gov === 'mon' ? 'Primeiro-ministro' : 'Presidente';
}
const provsOf = (s, data, id) => { const out = []; for (const pid in data.geo.prov) if ((s.world.owner[pid] || data.geo.prov[pid].a3) === id) out.push(pid); return out; };
// Cultura dos nomes: de quem de fato habita o país, nunca de quem o ocupou antes.
export function nameCulture(s, id) {
  const e = entOf(s, DATA, id);
  if (e?.namecul) return e.namecul;
  if (e?.custom || e?.secededFrom) { const c = peopleCulture(DATA, provsOf(s, DATA, id)); if (c) return c; }
  if (knownCulture(id)) return knownCulture(id);
  // Nações do editor e movimentos catalogados trazem a própria cultura; restaurações (lib_, abs_) não.
  if (e?.culture && (e.custom || (e.movement && !/^(lib|abs)_/.test(e.movement)))) return e.culture;
  return homeCulture(DATA, provsOf(s, DATA, id)) || cultureOf(DATA, e?.origin || e?.secededFrom || e?.successorOf || id);
}
// Saves antigos: nomes ingleses dados por engano a povos que não falam inglês.
const wrongEnglish = (name, cult) => {
  const [first, ...rest] = personOf(name).split(' '), last = rest.join(' ');
  return cult !== 'en' && POOLS.en.first.includes(first) && POOLS.en.last.includes(last) && !POOLS[cult]?.last.includes(last);
};
function fixNames(s, id, L) {
  L.nc = 1;
  const cult = nameCulture(s, id);
  if (personOf(entOf(s, DATA, id)?.leaderName) !== personOf(L.name) && wrongEnglish(L.name, cult)) {
    L.name = genderize(`${titleOf(L.name)} ${leaderName(cult)}`.trim());
    L.line = [];
  } else if (L.line?.some(h => wrongEnglish(h.name, cult))) L.line = [];
  fillLine(s, id, L);
}
const fitsCulture = (name, cult) => !['ug', 'bo', 'ku', 'ce'].includes(cult) || (POOLS[cult].last.includes(surnameOf(name)));

// ---------- Herdeiros ----------
const ageAt = (born, d) => Math.max(0, Math.floor((d - born) / 365));
export const leaderAge = (s, P) => P?.born != null ? ageAt(P.born, day(s)) : null;
// Monarquias têm uma linha de sucessão; ditaduras, no máximo um sucessor designado.
function makeHeir(s, id, L, avoid = []) {
  const d = day(s), cult = nameCulture(s, id), childBorn = L.born + Math.round(rand(22, 34)) * 365;
  const own = surnameOf(L.name), isChild = L.sys === 'monarchy' || chance(0.45);
  let name = '', born, rel;
  for (let i = 0; i < 8 && (!name || avoid.includes(name) || name === personOf(L.name)); i++) {
    if (isChild) name = childName(L.name, cult);
    else name = leaderName(cult);
  }
  if (isChild && childBorn < d) { born = childBorn; rel = 'filho(a)'; }
  else if (isChild) { born = L.born + Math.round(rand(-4, 12)) * 365; rel = 'irmão(ã)'; }
  else { born = d - Math.round(rand(38, 62)) * 365; rel = pick(['braço-direito', 'chefe da segurança', 'vice', 'general aliado']); }
  return { name, born, rel, blood: isChild || !!(own && surnameOf(name) === own) };
}
function fillLine(s, id, L) {
  const want = L.sys === 'monarchy' ? 3 : L.sys === 'dictator' ? 1 : 0;
  L.line ||= [];
  if (L.line.length > want) L.line.length = want;
  while (L.line.length < want) L.line.push(makeHeir(s, id, L, L.line.map(h => h.name)));
}

// ---------- Criação ----------
function snapshotStart(s, id) {
  const c = s.world.c[id];
  return { pc: c.gdp / Math.max(0.01, c.pop), gdp: c.gdp, provs: null, famine: c.famine || 0, persec: s.world.minor?.[id]?.dead || 0 };
}
function newLeader(s, id, over = {}) {
  const e = entOf(s, DATA, id), p = e?.profile, d = day(s), sys = id === 'VAT' ? 'conclave' : over.sys || systemOf(p, id);
  const cult = nameCulture(s, id);
  const given = e?.leaderName && !s.world.leaderUsed?.[id] && fitsCulture(e.leaderName, cult) ? e.leaderName : null;
  // Papas e líderes religiosos são homens.
  const male = sys === 'conclave' || famOfProfile(p) === 'theocratic';
  let person = over.person || (given ? personOf(given) : leaderName(cult));
  for (let i = 0; i < 8 && male && !over.person && !given && isFemaleName(person); i++) person = leaderName(cult);
  const title = over.title || (given && titleOf(given)) || titleFor(id, p, sys);
  (s.world.leaderUsed ||= {})[id] = true;
  const born = over.born ?? d - Math.round(sys === 'monarchy' ? rand(35, 75) : rand(44, 72)) * 365;
  const L = {
    nc: 1, name: genderize(`${title} ${person}`), traits: shuffle(Object.keys(LTRAITS)).slice(0, 2), since: d, born, age: ageAt(born, d), sys, terms: 1, how: over.how || null,
    st: snapshotStart(s, id), acc: { n: 0, stab: 0, lib: 0, hunger: 0, persec: 0, dead: 0, genocide: false, started: 0, won: 0, lost: 0, land: 0 },
  };
  if (sys === 'elected' || sys === 'hybrid') { L.term = hashTerm(id); L.next = d + Math.round(rand(0.15, 1) * L.term * 365); }
  if (over.line) L.line = over.line;
  fillLine(s, id, L);
  return L;
}
const hashTerm = id => [...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % 3 === 0 ? 5 : 4;
// Saves antigos: líderes sem idade, sistema ou balanço ganham os campos que faltam (e nomes do povo certo).
function upgrade(s, id, L) {
  const d = day(s), p = entOf(s, DATA, id)?.profile, cult = nameCulture(s, id);
  L.born ??= L.since - (L.age || 55) * 365;
  L.age = ageAt(L.born, d);
  L.sys = systemOf(p, id); L.terms ||= 1;
  if (!fitsCulture(L.name, cult)) L.name = genderize(`${titleFor(id, p, L.sys)} ${leaderName(cult)}`);
  L.st = snapshotStart(s, id);
  L.acc = { n: 0, stab: 0, lib: 0, hunger: 0, persec: 0, dead: 0, genocide: false, started: 0, won: 0, lost: 0, land: 0 };
  if (L.sys === 'elected' || L.sys === 'hybrid') { L.term = hashTerm(id); L.next = d + Math.round(rand(0.15, 1) * L.term * 365); }
  fillLine(s, id, L);
}
export function leaderOf(s, id) {
  const W = s.world; W.leaders ||= {};
  if (!W.leaders[id] && W.c[id]) W.leaders[id] = newLeader(s, id);
  else if (W.leaders[id] && !W.leaders[id].acc && W.c[id]) upgrade(s, id, W.leaders[id]);
  if (DATA && W.leaders[id] && !W.leaders[id].nc && W.c[id]) fixNames(s, id, W.leaders[id]);
  return W.leaders[id];
}

// ---------- Balanço de um governo ----------
export function judge(s, id, L, to = day(s)) {
  const c = s.world.c[id], A = L.acc, days = Math.max(1, to - L.since), years = days / 365, n = Math.max(1, A.n);
  const pc = c ? c.gdp / Math.max(0.01, c.pop) : L.st.pc;
  const yearly = r => days >= 180 ? Math.max(0.05, r) ** (365 / days) - 1 : 0;
  // A renda por habitante também cai quando chegam refugiados: só há queda se a economia encolheu.
  let growth = yearly(pc / Math.max(1e-9, L.st.pc));
  if (growth < 0 && c) growth = Math.min(0, Math.max(growth, yearly(c.gdp / Math.max(1e-9, L.st.gdp))));
  const stab = A.n ? A.stab / n : c?.stab ?? 50, lib = A.n ? A.lib / n : entOf(s, DATA, id)?.profile?.liberty ?? 50;
  const hunger = A.hunger / n, persec = A.persec / n;
  const good = clamp((growth - 0.012) * 600, -30, 45) + (stab - 55) * 0.5 + (lib - 50) * 0.25 + Math.min(10, years)
    - A.started * 8 - A.lost * 12 - Math.min(20, A.land * 4) - persec * 30 - (A.genocide ? 90 : 0) - hunger * 40;
  const auth = lib >= 48 ? 0 : (100 - lib) + ({ dictator: 14, monarchy: 8, hybrid: 0, elected: 0 }[L.sys] || 0) + Math.min(35, A.dead / 4000) + (A.genocide ? 35 : 0) + persec * 25 + Math.min(20, years * 0.7);
  const reasons = [];
  let bad = 0;
  const add = (v, text) => { if (v > 0) { bad += v; reasons.push(text); } };
  add(A.genocide ? 110 : 0, 'genocídio');
  add(persec > 0.05 || A.dead > 500 ? Math.min(60, A.dead / 2500) + persec * 25 : 0, 'perseguições');
  add(hunger > 0.05 || (c?.famine || 0) > L.st.famine ? hunger * 55 + ((c?.famine || 0) - L.st.famine) * 25 : 0, 'fome');
  add(growth < -0.004 ? Math.min(45, -growth * 700) : 0, 'economia em queda');
  add(A.lost * 22, A.started ? 'guerra perdida' : 'derrota militar');
  add(A.started * (A.lost ? 14 : 5), 'provocou guerra');
  add(Math.min(40, A.land * 6), 'perdeu território');
  add(stab < 35 ? (35 - stab) * 0.8 : 0, 'caos interno');
  return { years, growth: growth * 100, stab, lib, good: +good.toFixed(1), auth: +auth.toFixed(1), bad: +bad.toFixed(1), reasons, dead: Math.round(A.dead) };
}

// Linha compacta de um governo, atual ou encerrado.
function record(s, id, L, how) {
  const J = judge(s, id, L), e = entOf(s, DATA, id);
  return { id, country: e?.name || id, pop: +(s.world.c[id]?.pop || 0).toFixed(2), name: L.name, sys: L.sys, from: L.since, to: how === undefined ? null : day(s), how: how ?? null, years: +J.years.toFixed(1), good: J.good, auth: J.auth, bad: J.bad, growth: +J.growth.toFixed(1), lib: Math.round(J.lib), stab: Math.round(J.stab), reasons: J.reasons, dead: J.dead };
}
function archive(s, id, L, how) {
  const W = s.world; if (!L?.acc) return;
  const r = record(s, id, L, how ?? 'fim do governo');
  const H = ((W.leaderHist ||= {})[id] ||= []);
  H.unshift({ name: r.name, from: r.from, to: r.to, how: r.how });
  if (H.length > 10) H.length = 10;
  if (r.years < 0.5 && !L.acc.genocide) return;
  const P = (W.pastLeaders ||= []);
  P.push(r);
  // Guarda só quem ainda pode aparecer em algum ranking.
  if (P.length > 360) {
    const keep = new Set();
    for (const k of ['good', 'auth', 'bad']) for (const x of [...P].sort((a, b) => b[k] - a[k]).slice(0, 60)) keep.add(x);
    W.pastLeaders = P.filter(x => keep.has(x));
  }
}
export function retireLeader(s, id, how) {
  const W = s.world, L = W.leaders?.[id];
  if (!L) return;
  if (how !== null) archive(s, id, L, how);
  else archive(s, id, L, 'concentração de poder');
  W.leaders[id] = null;
}

// Os três rankings do Observatório: governos atuais e passados da simulação.
export function leaderRankings(s, { onlyCurrent = false, limit = 10 } = {}) {
  const W = s.world, all = onlyCurrent ? [] : [...(W.pastLeaders || [])];
  for (const id in W.c) { if (W.c[id].dep) continue; const L = leaderOf(s, id); if (L) all.push(record(s, id, L)); }
  const top = (key, filter) => all.filter(filter).sort((a, b) => b[key] - a[key] || b.years - a.years).slice(0, limit);
  return {
    best: top('good', x => x.years >= 1 && x.good > 0 && x.pop >= 1), // microestados distorcem o topo
    authoritarian: top('auth', x => x.years >= 0.5 && x.auth > 0),
    worst: top('bad', x => x.bad >= 15),
  };
}

// ---------- Trocas de governo ----------
function relevant(s, id) {
  if (s.spectator) return true;
  const p = s.partners[id], c = s.world.c[id];
  return !!(p && Math.abs(p.rel) > 40) || (c?.gdp || 0) > 1200 || !!s.world._nb?.has?.(id);
}
function replace(s, ctx, id, over, how, text, type = 'info') {
  const W = s.world, old = W.leaders[id];
  archive(s, id, old, how);
  W.leaders[id] = null;
  const L = (W.leaders[id] = newLeader(s, id, { ...over, how }));
  // Governo novo não carrega todas as mágoas do anterior.
  for (const m of W.memory?.[id] || []) m.v *= 0.5;
  if (text && relevant(s, id)) ctx.news(text(old, L, entOf(s, DATA, id)?.name || id), type);
  return L;
}
// A pessoa designada assume: mantém sobrenome, idade e título; o restante da linha sobe.
function inherit(s, ctx, id, how, cause) {
  const L = s.world.leaders[id], [heir, ...rest] = L.line;
  const base = genderize(`${titleFor(id, entOf(s, DATA, id)?.profile, L.sys)} ${heir.name}`);
  const title = titleOf(base) || undefined;
  return replace(s, ctx, id, { sys: L.sys, person: heir.name, born: heir.born, title, line: heir.blood && L.sys === 'monarchy' ? rest : undefined }, how,
    (o, n, nm) => `${nm}: ${cause} ${n.name} (${heir.rel}) herda o poder.`, 'info');
}
function succession(s, ctx, id, how, cause) {
  const L = s.world.leaders[id], c = s.world.c[id], heir = L.line?.[0];
  if (L.sys === 'monarchy' && heir) {
    if (chance(0.92 - (c.stab < 35 ? 0.2 : 0))) return inherit(s, ctx, id, how, cause);
    c.stab = clamp(c.stab - 10, 5, 95);
    const next = L.line[1];
    if (next && chance(0.7)) { L.line.shift(); inherit(s, ctx, id, how, `${cause} A corte afasta ${heir.name};`); return; }
    return replace(s, ctx, id, { sys: L.sys }, how, (o, n, nm) => `Crise sucessória em ${nm}: ${cause} ${heir.name} é afastado e uma nova casa, a de ${n.name}, sobe ao trono.`, 'warn');
  }
  if (L.sys === 'dictator') {
    // Ditaduras raramente passam o poder como planejado.
    if (heir && chance(0.4 + (c.stab - 50) / 200)) return inherit(s, ctx, id, how, cause);
    c.stab = clamp(c.stab - 8, 5, 95);
    return replace(s, ctx, id, {}, how, (o, n, nm) => `Disputa pelo poder em ${nm}: ${cause} ${heir ? `O sucessor designado, ${heir.name}, é deposto; ` : ''}${n.name} toma o comando.`, 'warn');
  }
  return replace(s, ctx, id, {}, how, (o, n, nm) => `${nm}: ${cause} ${n.name} assume o governo.`);
}
function election(s, ctx, id, L) {
  const W = s.world, c = W.c[id], d = day(s), e = entOf(s, DATA, id);
  const parl = ['parl', 'cmon', 'mon'].includes(e.profile?.gov);
  const years = Math.max(0.5, (d - L.since) / 365);
  const growth = ((c.gdp / Math.max(0.01, c.pop) / Math.max(1e-9, L.st.pc)) ** (1 / years) - 1) * 100;
  const runs = leaderAge(s, L) < 80 && (parl || L.sys === 'hybrid' || L.terms < 2) && chance(0.85);
  const win = L.sys === 'hybrid' ? 0.7 : clamp(0.4 + (growth - 1.5) * 0.07 + (c.stab - 55) / 130 - (c.exh || 0) / 150 - (L.terms - 1) * 0.1, 0.1, 0.85);
  L.next = d + L.term * 365;
  if (runs && chance(win)) { L.terms++; return; }
  const opposition = runs || chance(0.5);
  if (opposition && chance(0.5)) {
    const prof = { ...e.profile };
    prof.market = clamp((prof.market ?? 50) + rand(-18, 18), 5, 95);
    if (chance(0.2)) prof.align = pick(['W', 'WL', 'N', 'EL']);
    W.ents ||= {}; W.ents[id] = { ...e, profile: prof };
    regimeShift(s, DATA, id, e.profile, prof, ctx);
  }
  replace(s, ctx, id, {}, runs ? 'derrota eleitoral' : 'fim do mandato', (o, n, nm) => runs ? `Eleições em ${nm}: ${n.name} derrota ${o.name}.` : `Eleições em ${nm}: ${n.name} sucede ${o.name}.`);
}
function turnover(s, ctx, id) {
  const W = s.world, c = W.c[id], L = leaderOf(s, id), d = day(s);
  const e = entOf(s, DATA, id); if (!e?.profile || !L) return;
  L.age = leaderAge(s, L);
  // O regime mudou por outros meios: ajusta o sistema e a sucessão.
  const sys = systemOf(e.profile, id);
  if (sys !== L.sys) { L.sys = sys; if (sys === 'elected' || sys === 'hybrid') { L.term ||= hashTerm(id); L.next ||= d + L.term * 365; } fillLine(s, id, L); }
  // Mortalidade cresce com a idade (cerca de 1% ao ano aos 55, 4% aos 70, 10% aos 80).
  if (chance(Math.min(0.5, 0.0001 * Math.exp(0.085 * L.age)) / 52)) return void succession(s, ctx, id, 'morte', `morre ${L.name}, aos ${L.age} anos.`);
  if (L.sys === 'conclave') return;
  if (L.sys === 'monarchy') {
    if (L.age > 72 && chance(0.0006)) return void succession(s, ctx, id, 'abdicação', `${L.name} abdica.`);
    if (L.line.length && chance(0.00025)) { const gone = L.line.shift(); fillLine(s, id, L); if (relevant(s, id)) ctx.news(`${e.name}: ${gone.name} é retirado da linha de sucessão.`, 'info'); }
    return;
  }
  if (L.sys === 'dictator') {
    if (L.line.length && chance(c.stab < 40 ? 0.003 : 0.0012)) { const gone = L.line.shift(); fillLine(s, id, L); if (relevant(s, id)) ctx.news(`Expurgo em ${e.name}: o sucessor designado, ${gone.name}, é afastado.`, 'warn'); }
    if (chance(0.0005 + (c.stab < 35 ? 0.0025 : 0))) replace(s, ctx, id, {}, 'golpe palaciano', (o, n, nm) => `Golpe palaciano em ${nm}: ${o.name} é afastado; ${n.name} assume.`, 'war');
    return;
  }
  if (d >= L.next) return void election(s, ctx, id, L);
  if (['parl', 'cmon', 'mon'].includes(e.profile.gov) && chance(c.stab < 35 ? 0.006 : 0.0015)) replace(s, ctx, id, {}, 'queda do gabinete', (o, n, nm) => `Cai o governo de ${nm}: ${n.name} substitui ${o.name}.`, 'warn');
}

// ---------- Rodada semanal ----------
export function weeklyLeaders(s, data, ctx) {
  DATA = data;
  const W = s.world, lands = {};
  for (const pid in data.geo.prov) { const o = W.owner[pid] || data.geo.prov[pid].a3; lands[o] = (lands[o] || 0) + 1; }
  const inWar = new Set();
  for (const w of W.wars) if (w.active) for (const id of [...w.a, ...w.b]) inWar.add(id);
  // Países extintos: o último governo vai para a história.
  for (const id in W.leaders || {}) if (!W.c[id] && W.leaders[id]) { archive(s, id, W.leaders[id], 'fim do Estado'); delete W.leaders[id]; }
  for (const id in W.c) {
    const c = W.c[id]; if (c.dep) continue;
    const L = leaderOf(s, id), A = L.acc, p = entOf(s, data, id)?.profile;
    A.n++; A.stab += c.stab; A.lib += p?.liberty ?? 50;
    const pc = c.gdp * 1e3 / Math.max(0.01, c.pop);
    if (pc < 2500 && (inWar.has(id) || c.stab < 30)) A.hunger++;
    const P = W.minor?.[id];
    if (P && !P.over && P.level >= 2) { A.persec++; if (P.level >= 4) A.genocide = true; }
    const dead = P?.dead || 0; if (dead > L.st.persec) A.dead += dead - L.st.persec; L.st.persec = dead;
    if (L.st.provs != null && (lands[id] || 0) < L.st.provs) A.land += L.st.provs - (lands[id] || 0);
    L.st.provs = lands[id] || 0;
  }
  // Guerras: quem começou e quem perdeu.
  for (const w of W.wars) {
    if (!w.ai) continue;
    if (!w.ldr) { w.ldr = 1; if (w.since > 0 && w.active) { const A = W.leaders[w.a[0]]?.acc; if (A) A.started++; } }
    if (!w.active && w.ldr === 1) {
      w.ldr = 2;
      if (Math.abs(w.front || 0) > 25) {
        const [win, lose] = w.front > 0 ? [w.a, w.b] : [w.b, w.a];
        for (const id of lose) { const A = W.leaders[id]?.acc; if (A) A.lost++; }
        for (const id of win) { const A = W.leaders[id]?.acc; if (A) A.won++; }
      }
    }
  }
  for (const id of Object.keys(W.c)) if (!W.c[id].dep) turnover(s, ctx, id);
  playerRelations(s, data, ctx);
}

// ---------- Relações com o jogador ----------
const ALIGN = { W: 2, WL: 1, N: 0, EL: -1, E: -2 };
const playerAlign = s => { const a = s.nation.ideology?.axes?.align || 0; return a > 40 ? 2 : a > 15 ? 1 : a < -40 ? -2 : a < -15 ? -1 : 0; };
const affinityWith = (s, fam, p) => compat(fam, famOfProfile(p)) * 40 + 4 - Math.abs(playerAlign(s) - (ALIGN[p?.align] ?? 0)) * 3;
// O país trocou de governo ou de regime: a afinidade ideológica nova pesa, menos onde há rivalidade étnica ou histórica.
export function regimeShift(s, data, id, before, after, ctx) {
  const p = s.partners?.[id];
  if (s.spectator || !p || id === PLY) return 0;
  const fam = playerFam(s), riv = rivalry(s, data, PLY, id);
  let delta = (affinityWith(s, fam, after) - affinityWith(s, fam, before)) * (s.world.lab?.ideo ?? 1);
  if (delta > 0) delta *= 1 - riv * 0.85;
  const old = p.rel;
  p.rel = clamp(Math.min(p.rel + delta, rivalCeiling(riv)), -100, 100);
  if (p._riv != null) p._riv = p.rel;
  if (p.rel - old <= -20) p.pact = false;
  const d = Math.round(p.rel - old);
  if (Math.abs(d) >= 8) ctx?.news?.(`O novo governo de ${entOf(s, data, id)?.name || id} muda a relação conosco: ${d > 0 ? '+' : ''}${d}.`, d > 0 ? 'good' : 'warn');
  return d;
}
function playerRelations(s, data, ctx) {
  if (s.spectator) return;
  const fam = playerFam(s), before = s.world.playerFam;
  s.world.playerFam = fam;
  for (const id in s.partners) {
    const p = s.partners[id], e = entOf(s, data, id);
    // Mudou o NOSSO regime: cada país reavalia a relação.
    if (before && before !== fam && e?.profile) {
      let delta = (compat(fam, famOfProfile(e.profile)) - compat(before, famOfProfile(e.profile))) * 30 * (s.world.lab?.ideo ?? 1);
      if (delta > 0) delta *= 1 - rivalry(s, data, PLY, id) * 0.85;
      p.rel = clamp(p.rel + delta, -100, 100);
    }
    const riv = rivalry(s, data, PLY, id);
    if (!riv) { delete p._riv; continue; }
    // Entre rivais, cada avanço rende uma fração e há um teto.
    if (p._riv != null && p.rel > p._riv) p.rel = p._riv + (p.rel - p._riv) * (1 - riv * 0.75);
    p.rel = Math.min(p.rel, rivalCeiling(riv));
    p._riv = p.rel;
  }
}

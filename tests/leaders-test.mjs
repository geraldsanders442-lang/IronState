// Líderes: trocas ao longo dos anos, sucessão, rankings, nomes por povo e rivalidades.
// Uso: node tests/leaders-test.mjs [anos]
import { Game } from '../js/sim/game.js';
import { leaderOf, leaderRankings, regimeShift, retireLeader, nameCulture } from '../js/sim/leaders.js';
import { rivalry, rivalCeiling, peopleCulture } from '../js/sim/ethnos.js';
import { childName, surnameOf, POOLS } from '../js/sim/names.js';
import { succeed, successionKind } from '../js/sim/politics.js';
import { foundState, MOVEMENTS, movementProvinces } from '../js/sim/newstates.js';
import { PLY, entOf, relAI, setOwner, territoryChanged } from '../js/sim/world.js';
import { loadData } from './sim-data.mjs';

const data = loadData();
const mem = { store: {}, getItem(k) { return this.store[k] ?? null; }, setItem(k, v) { this.store[k] = v; }, removeItem() {} };
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok  ' : 'FAIL') + ' ' + m); if (!c) fails++; };
const NAT = { officialName: 'Teste', shortName: 'Teste', leader: 'Presidente Ana Souza', currency: '-', motto: '', regime: '' };
const YEARS = +process.argv[2] || 12;
const answers = data.identity.questions.map(() => 1);

// 1) Nomes
const kid = childName('Rei Salman Al-Hashimi', 'ar');
ok(surnameOf(kid) === 'Al-Hashimi', `filho carrega o sobrenome do pai: ${kid}`);
ok(surnameOf(childName('Rainha Emma van den Berg', 'nl')) === 'van den Berg', 'sobrenome composto preservado');
const xj = movementProvinces(data, MOVEMENTS.find(m => m.id === 'eturkestan'));
ok(peopleCulture(data, xj) === 'ug', 'Xinjiang usa nomes uigures (turcomanos)');

// 2) Trocas de governo no Observatório
const g = new Game(data, mem);
g.start({ seed: 5, spectator: true, scenario: 'existing', provinces: ['ATA+99?'], answers, difficulty: 'normal', flag: {}, nation: NAT });
let s = g.s;
const first = {};
for (const id in s.world.c) if (!s.world.c[id].dep) first[id] = leaderOf(s, id)?.name;
for (let i = 0; i < 4 * 52; i++) g.nextWeek();
const changed4 = Object.keys(first).filter(id => s.world.c[id] && leaderOf(s, id).name !== first[id]).length;
const total = Object.keys(first).length;
ok(changed4 > total * 0.37, `em 4 anos ${changed4} de ${total} países trocaram de líder`);
for (let i = 0; i < (YEARS - 4) * 52; i++) g.nextWeek();
const changed = Object.keys(first).filter(id => s.world.c[id] && leaderOf(s, id).name !== first[id]).length;
ok(changed > total * 0.6, `em ${YEARS} anos ${changed} de ${total} trocaram`);
const ages = Object.keys(s.world.c).filter(id => !s.world.c[id].dep).map(id => leaderOf(s, id).age);
ok(Math.max(...ages) < 105 && ages.every(a => a >= 0), `idades plausíveis (máx. ${Math.max(...ages)})`);
const mon = Object.keys(s.world.c).map(id => [id, leaderOf(s, id)]).filter(([, L]) => L?.sys === 'monarchy');
ok(mon.length > 5 && mon.every(([, L]) => L.line.length === 3), `${mon.length} monarquias com linha de sucessão de 3 nomes`);
const [mid, M] = mon.find(([, L]) => L.line.some(h => h.rel === 'filho(a)'));
ok(M.line.filter(h => h.rel === 'filho(a)').every(h => surnameOf(h.name) === surnameOf(M.name)), `herdeiros de ${M.name}: ${M.line.map(h => h.name).join(', ')}`);
const dic = Object.keys(s.world.c).map(id => leaderOf(s, id)).filter(L => L?.sys === 'dictator');
ok(dic.length > 5 && dic.every(L => L.line.length <= 1), `${dic.length} ditaduras com um sucessor designado`);

// 3) Rankings
const R = leaderRankings(s);
for (const k of ['best', 'authoritarian', 'worst']) {
  ok(R[k].length === 10, `ranking ${k} com 10 nomes`);
  console.log('    ' + R[k].slice(0, 5).map(r => `${r.name} (${r.country}, ${r.years}a${r.reasons.length && k === 'worst' ? ': ' + r.reasons.join('/') : ''})`).join(' | '));
}
ok((s.world.pastLeaders || []).length <= 360, `histórico limitado (${s.world.pastLeaders.length})`);
const size = JSON.stringify(s).length;
ok(size < 6e6, `save com ${(size / 1e6).toFixed(2)} MB`);

// 4) Turquestão Oriental independente
const id = foundState(s, g.data, g.ctx(), { pids: xj, from: 'CHN', movement: MOVEMENTS.find(m => m.id === 'eturkestan'), why: 'declara independência' });
if (id) {
  const L = leaderOf(s, id);
  ok(POOLS.ug.last.includes(surnameOf(L.name)), `Turquestão Oriental: ${L.name}`);
  ok(rivalry(s, g.data, id, 'CHN') >= 0.9 && relAI(s, g.data, id, 'CHN') <= -20, `rivalidade com a China (relação ${Math.round(relAI(s, g.data, id, 'CHN'))})`);
} else ok(false, 'Turquestão Oriental criado');

// 5) Curdistão × Turquia: nem com a mesma ideologia
const kd = foundState(s, g.data, g.ctx(), { pids: movementProvinces(data, MOVEMENTS.find(m => m.id === 'kurdistan')).filter(p => data.geo.prov[p].a3 === 'TUR'), from: 'TUR', movement: MOVEMENTS.find(m => m.id === 'kurdistan'), why: 'declara independência' });
if (kd) {
  s.world.rel[[kd, 'TUR'].sort().join('|')] = 150;
  ok(rivalry(s, g.data, kd, 'TUR') >= 0.9 && relAI(s, g.data, kd, 'TUR') <= -20, `Curdistão × Turquia não passa de ${rivalCeiling(rivalry(s, g.data, kd, 'TUR'))}`);
} else ok(false, 'Curdistão criado');

// 6) Jogo clássico: golpe socialista aproxima um jogador socialista; sucessão da monarquia
const T = { econ: -85, redist: 85, trad: -30, relig: -40, auth: 20, central: 50, align: -50 };
const socialist = data.identity.questions.map(q => q.a.map((a, j) => [j, Object.keys(T).reduce((x, k) => x - Math.abs((a.ax[k] || 0) - T[k]) * (a.ax[k] != null ? 1 : 0.2), 0)]).sort((x, y) => y[1] - x[1])[0][0]);
const g2 = new Game(data, mem);
g2.start({ seed: 8, scenario: 'existing', provinces: data.geo.byCountry.CUB, answers: socialist, difficulty: 'normal', flag: {}, nation: NAT });
s = g2.s;
const before = s.partners.COL.rel;
g2.labAct({ type: 'regime', id: 'COL', v: 'socialist', how: 'coup' });
ok(s.partners.COL.rel > before + 10, `golpe socialista na Colômbia: relação ${Math.round(before)} → ${Math.round(s.partners.COL.rel)}`);
const L0 = leaderOf(s, 'FRA').name;
for (let i = 0; i < 6 * 52 && !s.over; i++) { g2.nextWeek(); for (const p of [...s.issues.pending]) s.issues.pending.splice(s.issues.pending.indexOf(p), 1); s.over = null; }
ok(leaderOf(s, 'FRA').name !== L0, `no modo normal a França também troca: ${L0} → ${leaderOf(s, 'FRA').name}`);
s.pol.const.system = 'monarchy_abs';
s.pol.leader.heir = null;
const parent = s.nation.leader, r = succeed(s, 'natural');
ok(successionKind(s) === 'monarchy' && (r.deposed || surnameOf(r.name) === surnameOf(parent)), `sucessão do jogador: ${parent} → ${r.name}`);
ok(s.pol.leader.heir && surnameOf(s.pol.leader.heir.name) === surnameOf(r.name), `novo herdeiro: ${s.pol.leader.heir.name}`);

// 7) Países ocupados, restaurados ou partidos não ganham nomes ingleses
const g3 = new Game(data, mem);
g3.start({ seed: 9, spectator: true, scenario: 'existing', provinces: ['ATA+99?'], answers, difficulty: 'normal', flag: {}, nation: NAT });
s = g3.s;
const rus = data.geo.byCountry.RUS, russian = n => POOLS.ru.last.includes(surnameOf(n));
const east = rus.filter(p => !peopleCulture(data, [p])).slice(0, 12);
for (const p of east) setOwner(s, data, p, 'USA');
territoryChanged(s);
const quiet = { news() {}, log() {}, transfer() {} };
const back = foundState(s, data, quiet, { pids: east, from: 'USA', movement: { id: 'lib_RUS', name: 'Rússia Livre', short: 'Rússia', ideo: '-', flag: { layout: 'h3', colors: ['#fff', '#00f', '#f00'] }, profile: { liberty: 60, market: 50 } } });
ok(back && russian(leaderOf(s, back).name), `Rússia restaurada de ocupação americana: ${back && leaderOf(s, back).name}`);
for (let i = 0; i < 5; i++) { retireLeader(s, back, 'teste'); if (!russian(leaderOf(s, back).name)) { ok(false, 'nome após troca: ' + leaderOf(s, back).name); break; } }
s.world.ents.SUC9_RUS = { ...data.reg.RUS, id: 'SUC9_RUS', successorOf: 'RUS' };
s.world.c.SUC9_RUS = { ...s.world.c.RUS, id: 'SUC9_RUS' };
for (const p of rus.filter(p => !east.includes(p) && !peopleCulture(data, [p])).slice(0, 8)) setOwner(s, data, p, 'SUC9_RUS');
territoryChanged(s);
ok(nameCulture(s, 'SUC9_RUS') === 'ru', 'Estado sucessor da Rússia usa nomes russos');
// Save antigo com o erro: o nome é refeito uma vez; um nome escolhido pelo jogador fica.
const Lw = leaderOf(s, back);
Lw.name = 'Presidente John Williams'; delete Lw.nc;
ok(russian(leaderOf(s, back).name), `save antigo consertado: John Williams → ${leaderOf(s, back).name}`);
g3.labAct({ type: 'country', id: 'RUS', v: 'leader', name: 'John Williams' });
delete leaderOf(s, 'RUS').nc;
ok(surnameOf(leaderOf(s, 'RUS').name) === 'Williams', 'nome definido pelo jogador é mantido: ' + leaderOf(s, 'RUS').name);

console.log(fails ? fails + ' FALHAS' : 'OK'); process.exit(fails ? 1 : 0);

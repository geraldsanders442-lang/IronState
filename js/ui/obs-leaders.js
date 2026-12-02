// Observatório: rankings de governantes (atuais e passados) e o painel de governo e sucessão de cada país.
import { esc, num } from './dom.js';
import { fmtDate } from '../sim/util.js';
import { leaderOf, leaderRankings, leaderAge, judge, SYSTEM_NAMES } from '../sim/leaders.js';
import { fmtK } from '../sim/attrition.js';

const TABS = [
  ['best', '10 líderes com os melhores índices', 'Renda por habitante, estabilidade, liberdades e paz durante o governo. Exige um ano no poder e país com ao menos 1 milhão de habitantes.', 'good', 'Nota'],
  ['authoritarian', '10 líderes mais autoritários', 'Falta de liberdades, tipo de regime, perseguições e tempo no poder.', 'auth', 'Autoritarismo'],
  ['worst', '10 piores líderes', 'Genocídio, perseguições, fome, economia em queda, guerras provocadas ou perdidas e território perdido.', 'bad', 'Gravidade'],
];
const years = v => v < 1 ? `${Math.max(1, Math.round(v * 12))} meses` : `${num(v, 1)} anos`;
const pct = v => `${v > 0 ? '+' : ''}${num(v, 1)}%`;

function table(rows, key, label, X) {
  if (!rows.length) return '<p class="muted small">Ninguém se encaixa ainda: avance o tempo para os governos terem um histórico.</p>';
  return `<div style="overflow-x:auto"><table class="data small"><tr><th>#</th><th>Líder</th><th>Período</th><th class="num">Economia/ano</th><th class="num">Liberdade</th><th class="num">Estab.</th><th>${key === 'bad' ? 'Por quê' : 'Regime'}</th><th class="num">${label}</th></tr>${rows.map((r, i) => `<tr data-ogo="pais:${r.id}" style="cursor:pointer"><td>${i + 1}</td>
    <td><b>${esc(r.name)}</b><div class="muted">${X.fl(r.id, 13)} ${esc(r.country)}</div></td>
    <td>${years(r.years)}<div class="muted">${r.to == null ? 'no poder' : `até ${fmtDate(r.to)} · ${esc(r.how || '')}`}</div></td>
    <td class="num ${r.growth < 0 ? 'c-bad' : r.growth > 2 ? 'c-good' : ''}">${pct(r.growth)}</td><td class="num">${r.lib}</td><td class="num">${r.stab}</td>
    <td>${key === 'bad' ? r.reasons.map(x => `<span class="tag ${x === 'genocídio' || x === 'perseguições' ? 'red' : 'warn'}">${esc(x)}</span>`).join(' ') + (r.dead > 0 ? `<div class="muted">${fmtK(r.dead)} mortos em perseguições</div>` : '') : esc(SYSTEM_NAMES[r.sys] || '')}</td>
    <td class="num"><b>${num(r[key], 0)}</b></td></tr>`).join('')}</table></div>`;
}

export function pageLeaders(el, X, O) {
  const onlyCurrent = !!O.leadersNow, R = leaderRankings(X.S(), { onlyCurrent });
  el.innerHTML = `<h2>Líderes</h2>
    <div class="panel tight"><div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><button class="small ${onlyCurrent ? '' : 'primary'}" data-lnow="0">Toda a simulação</button><button class="small ${onlyCurrent ? 'primary' : ''}" data-lnow="1">Só quem está no poder</button><span class="small muted">Clique numa linha para abrir o país.</span></div></div>
    ${TABS.map(([k, title, desc, key, label]) => `<div class="panel"><h3>${title}</h3><p class="small muted">${desc}</p>${table(R[k], key, label, X)}</div>`).join('')}`;
  el.querySelectorAll('[data-lnow]').forEach(b => b.onclick = () => { O.leadersNow = b.dataset.lnow === '1'; pageLeaders(el, X, O); });
}

// Ficha do país: quem governa, quem vem depois e quem veio antes.
export function leaderPanel(s, id) {
  const L = leaderOf(s, id); if (!L) return '';
  const J = judge(s, id, L), hist = s.world.leaderHist?.[id] || [], d = Math.floor(s.time.min / 1440);
  const age = b => Math.max(0, Math.floor((d - b) / 365));
  const line = L.line?.length ? `<table class="data small">${L.line.map((h, i) => `<tr><td>${i + 1}º</td><td><b>${esc(h.name)}</b></td><td>${esc(h.rel)}</td><td class="num">${age(h.born)} anos</td></tr>`).join('')}</table>` : `<p class="muted small">${L.sys === 'conclave' ? 'O sucessor é escolhido pelo conclave.' : 'Sem herdeiros: o próximo governo sai das urnas.'}</p>`;
  return `<div class="grid g3">
    <div class="panel"><h3>Governo atual</h3><table class="data small"><tr><td>Líder</td><td><b>${esc(L.name)}</b></td></tr><tr><td>Idade</td><td>${leaderAge(s, L)} anos</td></tr><tr><td>Sistema</td><td>${esc(SYSTEM_NAMES[L.sys] || '')}</td></tr><tr><td>No poder desde</td><td>${fmtDate(L.since)} (${years(J.years)})</td></tr>
      ${L.sys === 'elected' || L.sys === 'hybrid' ? `<tr><td>Próxima eleição</td><td>${fmtDate(L.next)} · ${L.terms}º mandato</td></tr>` : ''}<tr><td>Economia por habitante</td><td class="${J.growth < 0 ? 'c-bad' : ''}">${pct(J.growth)} ao ano</td></tr>${J.reasons.length ? `<tr><td>Pesa contra</td><td class="c-bad">${J.reasons.map(esc).join(', ')}</td></tr>` : ''}</table></div>
    <div class="panel"><h3>${L.sys === 'monarchy' ? 'Linha de sucessão' : L.sys === 'dictator' ? 'Sucessor designado' : 'Sucessão'}</h3>${line}${L.sys === 'dictator' ? '<p class="small muted">Em ditaduras o sucessor é deposto com frequência.</p>' : L.sys === 'monarchy' ? '<p class="small muted">A coroa quase sempre passa ao primeiro da linha.</p>' : ''}</div>
    <div class="panel"><h3>Governos anteriores</h3>${hist.length ? `<table class="data small">${hist.map(h => `<tr><td>${esc(h.name)}</td><td class="muted">até ${fmtDate(h.to)} · ${esc(h.how || '')}</td></tr>`).join('')}</table>` : '<p class="muted small">Nenhuma troca desde o início da simulação.</p>'}</div></div>`;
}

// Observatório: relatório do experimento e exportação em HTML.
import { $, esc, num, money, toast } from './dom.js';
import { mountLine } from './charts.js';
import { fmtDate, fmtMonth } from '../sim/util.js';
import { ownerOf } from '../sim/world.js';
import { FAMILIES, ERAS } from '../sim/geopol.js';
import { fmtK, warSummary } from '../sim/attrition.js';

export function makeReport(X) {
  const { S, D, W, nm, fl, alive, O, game, go, worldName } = X;
  // ---------- Relatório do experimento ----------
  function reportPage(el) {
    const s = S(), data = D(), Wd = W(), M = Wd.meters || {}, st = Wd.obsStart || { day: 0, countries: [], gdp: [], owner: {}, names: {} };
    const al = alive(), gone = st.countries.filter(id => !Wd.c[id]), born = al.filter(id => !st.countries.includes(id));
    const name = id => Wd.c[id] ? nm(id) : st.names?.[id] || data.reg[id]?.name || id;
    const allWars = Wd.wars.filter(w => w.since != null);
    const months = Math.max(0, Math.round((game.day - st.day) / 30.4));
    const regimes = (Wd.regimeLog || []).filter(r => r.kind !== 'election');
    const MH = Wd.meterHist || [], first = MH.find(r => r[7] != null) || [];
    const cntB = {}, cntN = {};
    for (const pid in data.geo.prov) { const b = st.owner?.[pid] || data.geo.prov[pid].a3, n = ownerOf(s, data, pid); cntB[b] = (cntB[b] || 0) + 1; cntN[n] = (cntN[n] || 0) + 1; }
    const delta = al.map(id => [id, (cntN[id] || 0) - (cntB[id] || 0)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
    const nowTop = [...al].sort((a, b) => Wd.c[b].gdp - Wd.c[a].gdp).slice(0, 10);
    const dur = w => Math.max(1, Math.round(((w.active ? game.day : (w.ended ?? w.endDay ?? game.day)) - (w.since || 0)) / 7));
    const res = w => w.active ? '<span class="tag red">em curso</span>' : w.exhausted ? 'paz por exaustão' : (w.front || 0) > 30 ? 'vitória atacante' : (w.front || 0) < -30 ? 'vitória defensora' : 'cessar-fogo';
    const stat = (n, v, d) => `<div class="panel tight" style="text-align:center"><div style="font-size:24px;font-weight:bold">${v}</div><div class="small">${n}</div>${d ? `<div class="small muted">${d}</div>` : ''}</div>`;
    const ch = (a, b, dig = 0, suf = '') => b == null || a == null || !Number.isFinite(a) ? '' : `início ${num(a, dig)}${suf} → agora ${num(b, dig)}${suf}`;
    el.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h2 style="margin:0">Relatório do experimento</h2><div class="row" style="gap:6px">${Wd.obsEnded ? '<button class="primary" data-oresume>▶ Continuar observando</button>' : ''}<button data-oexport>⬇ Exportar relatório (HTML)</button><button data-omenu="exit">↩ Voltar ao menu</button></div></div>
      <div class="panel banner" style="border-left:8px solid ${M.era?.color || '#888'}"><div style="flex:1"><div class="small muted">${esc(worldName())} · de ${fmtDate(st.day, true)} a ${fmtDate(game.day, true)} (${months} meses)${Wd.obsEnded ? ' · <b>experimento encerrado</b>' : ''}</div>
        <div class="title">O mundo terminou como: <span style="color:${M.era?.color}">${esc(M.era?.name || '—')}</span></div><div class="motto">${esc(M.era?.desc || '')}</div>
        <div class="small" style="margin-top:4px">Fases do mundo: ${[...(Wd.eraLog || [])].reverse().map(e => `<span class="tag" style="background:${ERAS[e.id]?.color};color:#fff">${fmtMonth(e.day)}: ${esc(e.name)}</span>`).join(' ') || 'sem mudanças de fase'}</div></div></div>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr))">
        ${stat('guerras ao todo', allWars.length, `${allWars.filter(w => w.active).length} ainda em curso`)}${stat('países', `${st.countries.length} → ${al.length}`, `${gone.length} sumiram · ${born.length} surgiram`)}${stat('golpes e revoluções', regimes.length)}${stat('alianças', (Wd.alliances || []).length)}
        ${stat('IDH mundial', num(M.hdi, 3), ch(first[7] / 100, M.hdi, 3))}${stat('pobreza extrema', num(M.poverty, 1) + '%', ch(first[8], M.poverty, 1, '%'))}${stat('democracias', num(M.democracy, 0) + '%', ch(first[6], M.democracy, 0, '%'))}${stat('intervenções do laboratório', (Wd.labLog || []).length)}
        ${stat('mortos em guerras', fmtK(M.dead || 0), `${fmtK(M.milDead || 0)} soldados · ${fmtK(M.civDead || 0)} civis`)}${stat('refugiados', fmtK(M.refugees || 0))}${stat('riqueza destruída', money(M.gdpLost || 0, 'US$'))}${stat('levantes contra ocupantes', M.revolts || 0, `${M.insurg || 0} focos ativos`)}</div>
      <div class="grid g2"><div class="panel"><div data-och="r1"></div></div><div class="panel"><div data-och="r2"></div></div><div class="panel"><div data-och="r3"></div></div><div class="panel"><div data-och="r4"></div></div><div class="panel"><div data-och="r5"></div></div><div class="panel"><div data-och="r6"></div></div></div>
      <div class="panel"><h3>Todas as guerras (${allWars.length})</h3><table class="data small"><tr><th>Atacantes</th><th>Defensores</th><th>Início</th><th class="num">Semanas</th><th class="num">Ocupações</th><th class="num">Soldados mortos</th><th class="num">Civis mortos</th><th>Resultado</th><th>Motivo</th></tr>${[...allWars].reverse().map(w => `<tr><td>${w.a.map(x => fl(x, 14) + ' ' + esc(name(x))).join(', ')}</td><td>${w.b.map(x => fl(x, 14) + ' ' + esc(name(x))).join(', ')}</td><td>${fmtDate(w.since || 0)}</td><td class="num">${dur(w)}</td><td class="num">${(w.occA?.length || 0) + (w.occB?.length || 0)}</td><td class="num">${fmtK((w.casA || 0) + (w.casB || 0))}</td><td class="num">${fmtK(w.civ || 0)}</td><td>${res(w)}</td><td class="small">${esc(w.note || '')}</td></tr>`).join('') || '<tr><td class="muted">Nenhuma.</td></tr>'}</table></div>
      <div class="grid g2"><div class="panel"><h3>Países que deixaram de existir (${gone.length})</h3><table class="data small">${gone.map(id => `<tr><td>${esc(name(id))}</td><td class="small muted">anexado, dividido ou absorvido</td></tr>`).join('') || '<tr><td class="muted">Nenhum.</td></tr>'}</table></div>
        <div class="panel"><h3>Estados que surgiram (${born.length})</h3><table class="data small">${born.map(id => { const ns = (Wd.newStates || []).find(x => x.id === id); return `<tr><td>${fl(id, 14)} ${esc(name(id))}</td><td class="small">${ns ? 'separou-se de ' + esc(name(ns.from)) + ' em ' + fmtDate(ns.day) : ''}</td></tr>`; }).join('') || '<tr><td class="muted">Nenhum.</td></tr>'}</table></div></div>
      <div class="grid g3"><div class="panel"><h3>Quem ganhou território</h3><table class="data small">${delta.filter(x => x[1] > 0).slice(0, 10).map(([id, d]) => `<tr><td>${fl(id, 14)} ${esc(name(id))}</td><td class="num c-good">+${d}</td></tr>`).join('') || '<tr><td class="muted">Ninguém.</td></tr>'}</table></div>
        <div class="panel"><h3>Quem perdeu território</h3><table class="data small">${delta.filter(x => x[1] < 0).slice(-10).reverse().map(([id, d]) => `<tr><td>${fl(id, 14)} ${esc(name(id))}</td><td class="num c-bad">${d}</td></tr>`).join('') || '<tr><td class="muted">Ninguém.</td></tr>'}</table></div>
        <div class="panel"><h3>Maiores economias</h3><table class="data small"><tr><th>Início</th><th>Agora</th></tr>${(st.gdp || []).map(([id], i) => `<tr><td>${i + 1}. ${esc(name(id))}</td><td>${nowTop[i] ? fl(nowTop[i], 14) + ' ' + esc(name(nowTop[i])) : ''}</td></tr>`).join('')}</table></div></div>
      ${(() => { const WS = warSummary(s, data), dead = al.filter(id => (Wd.c[id].milDead || 0) + (Wd.c[id].civDead || 0) > 0.05).sort((a, b) => (Wd.c[b].milDead || 0) + (Wd.c[b].civDead || 0) - (Wd.c[a].milDead || 0) - (Wd.c[a].civDead || 0)).slice(0, 12);
        return `<div class="grid g3"><div class="panel"><h3>Regiões mais devastadas</h3><table class="data small"><tr><th>Região</th><th>Hoje de</th><th class="num">Destruição</th><th class="num">Semanas</th><th class="num">Civis</th></tr>${WS.worst.map(([p, Dm]) => `<tr><td>${esc(data.geo.prov[p].n)}</td><td>${fl(ownerOf(s, data, p), 14)} ${esc(name(ownerOf(s, data, p)))}</td><td class="num">${num(Dm[0], 0)}%</td><td class="num">${Dm[1]}</td><td class="num">${fmtK(Dm[2])}</td></tr>`).join('') || '<tr><td class="muted">Nenhuma.</td></tr>'}</table></div>
          <div class="panel"><h3>Focos de insurgência</h3><table class="data small"><tr><th>Região</th><th>Ocupante</th><th>Leal a</th><th class="num">Resistência</th></tr>${WS.hot.map(([p, R]) => `<tr><td>${esc(data.geo.prov[p].n)}</td><td>${esc(name(Wd.occ[p] || ownerOf(s, data, p)))}</td><td class="small">${esc(name(R[2]))}</td><td class="num">${num(R[0], 0)}</td></tr>`).join('') || '<tr><td class="muted">Nenhum.</td></tr>'}</table>
            ${(Wd.revoltLog || []).length ? `<h4>Levantes vitoriosos</h4>${Wd.revoltLog.slice(0, 10).map(r => `<div class="small">${fmtDate(r.day)} — ${esc(data.geo.prov[r.pid]?.n || '')} contra ${esc(name(r.holder))}</div>`).join('')}` : ''}</div>
          <div class="panel"><h3>Países que mais perderam vidas</h3><table class="data small"><tr><th>País</th><th class="num">Soldados</th><th class="num">Civis</th></tr>${dead.map(id => `<tr><td>${fl(id, 14)} ${esc(name(id))}</td><td class="num">${fmtK(Wd.c[id].milDead || 0)}</td><td class="num">${fmtK(Wd.c[id].civDead || 0)}</td></tr>`).join('') || '<tr><td class="muted">Nenhum.</td></tr>'}</table></div></div>`; })()}
      <div class="panel"><h3>Golpes, revoluções e mudanças de regime (${regimes.length})</h3><table class="data small">${regimes.map(r => `<tr><td style="white-space:nowrap">${fmtDate(r.day)}</td><td>${esc(r.text)}</td></tr>`).join('') || '<tr><td class="muted">Nenhuma.</td></tr>'}</table></div>
      <div class="panel"><h3>Intervenções do laboratório</h3><table class="data small">${(Wd.labLog || []).map(x => `<tr><td style="white-space:nowrap">${fmtDate(x.day)}</td><td>${esc(x.text)}</td></tr>`).join('') || '<tr><td class="muted">Nenhuma — o mundo andou sozinho.</td></tr>'}</table></div>`;
    const ser = (i, n, c) => ({ name: n, color: c, data: MH.filter(r => r[i] != null).map(r => [r[0], r[i]]) });
    mountLine(el.querySelector('[data-och="r1"]'), { title: 'Caos e tensão', series: [ser(1, 'Caos', '#c0392b'), ser(2, 'Tensão', '#e67e22')], yMin: 0, yMax: 100, yFmt: v => num(v, 0) });
    mountLine(el.querySelector('[data-och="r2"]'), { title: 'Guerras ativas', series: [ser(3, 'Guerras', '#7a1d12')], yMin: 0, yFmt: v => num(v, 0) });
    mountLine(el.querySelector('[data-och="r3"]'), { title: 'IDH (×100), pobreza (%) e democracias (%)', series: [ser(7, 'IDH ×100', '#1e8449'), ser(8, 'Pobreza', '#7e5109'), ser(6, 'Democracias', '#2f6db5')], yMin: 0, yMax: 100, yFmt: v => num(v, 0) });
    mountLine(el.querySelector('[data-och="r5"]'), { title: 'Custo humano acumulado (mil pessoas)', series: [ser(11, 'Mortos', '#2c2c2c'), ser(12, 'Refugiados', '#b9770e')], yMin: 0, yFmt: v => num(v, 0) });
    mountLine(el.querySelector('[data-och="r6"]'), { title: 'Destruição (% da população) e focos de insurgência', series: [ser(10, 'Destruição %', '#641e16'), ser(13, 'Insurgências', '#7d3c98')], yMin: 0, yFmt: v => num(v, 1) });
    const H = Wd.obsHist || { days: [], fams: [] };
    mountLine(el.querySelector('[data-och="r4"]'), { title: 'Países por família ideológica', series: Object.entries(FAMILIES).map(([k, fm]) => ({ name: fm.short, color: fm.color, data: H.days.map((d, i) => [d, H.fams[i]?.[k] || 0]) })), yMin: 0, yFmt: v => num(v, 0) });
  }
  // Exporta a página do relatório (com os gráficos) num arquivo HTML que abre em qualquer navegador.
  function exportReport() {
    if (O.page !== 'relatorio') go('relatorio');
    let css = '';
    for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) css += r.cssText + '\n'; } catch {} }
    const body = $('#main').cloneNode(true); body.querySelectorAll('button').forEach(b => b.remove());
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório — ${esc(worldName())}</title><style>${css} body{background:#e6e8ec;padding:16px;max-width:1300px;margin:auto}</style></head><body>${body.innerHTML}</body></html>`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    a.download = 'relatorio-' + worldName().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '_') + '-' + fmtDate(game.day).replace(/\W+/g, '_') + '.html';
    document.body.appendChild(a); a.click(); a.remove(); toast('Relatório exportado.', 'good');
  }
  return { reportPage, exportReport };
}

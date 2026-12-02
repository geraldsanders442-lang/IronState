// Observatório › Dados mundiais: população, economia, forças armadas e custo humano do planeta inteiro,
// por continente e regime, com série histórica e exportação em CSV.
import { esc, num, money } from './dom.js';
import { mountLine, barsHTML, PALETTE } from './charts.js';
import { fmtDate } from '../sim/util.js';
import { FAMILIES } from '../sim/geopol.js';
import { fmtK } from '../sim/attrition.js';
import { COMMODITIES } from '../sim/markets.js';
import { worldSnapshot, statsCSV, CONTINENTS } from '../sim/worldstats.js';

// Entrada em milhões de pessoas.
export const fmtPop = v => v >= 1000 ? num(v / 1000, 2) + ' bi' : v >= 1 ? num(v, 1) + ' mi' : num(v * 1000, 0) + ' mil';
const pct = (a, b, d = 1) => num(b ? a / b * 100 : 0, d) + '%';
const signed = (v, d = 1) => (v > 0 ? '+' : '') + num(v, d) + '%';

// Variação desde o começo da série e crescimento anual (sobre os últimos 12 meses registrados).
export function trend(H, key, now) {
  if (!H.length) return null;
  const first = H[0], last = H[H.length - 1];
  const ref = [...H].reverse().find(r => last.d - r.d >= 360) || first;
  const years = (last.d - ref.d) / 365;
  return {
    total: first[key] ? (now / first[key] - 1) * 100 : 0,
    yearly: years > 0.2 && ref[key] ? (Math.pow(last[key] / ref[key], 1 / years) - 1) * 100 : null,
  };
}

export function mountWorldData(el, X) {
  const { S, D, W, nm, fl, alive } = X;
  const s = S(), data = D(), Wd = W(), H = Wd.stats || [], N = worldSnapshot(s, data), M = Wd.meters || {};
  const since = H.length ? fmtDate(H[0].d, true) : '—';
  const note = (key, now) => {
    const t = trend(H, key, now); if (!t || H.length < 2) return 'avance o tempo para ver a variação';
    return `${signed(t.total)} desde o início${t.yearly != null ? ` · ${signed(t.yearly, 2)} ao ano` : ''}`;
  };
  const stat = (name, value, sub) => `<div class="panel tight" style="text-align:center"><div style="font-size:22px;font-weight:bold">${value}</div><div class="small">${name}</div>${sub ? `<div class="small muted">${sub}</div>` : ''}</div>`;

  const contRows = Object.entries(CONTINENTS).map(([k, name]) => [k, name, N.conts[k]]).filter(x => x[2].pop > 0.05).sort((a, b) => b[2].pop - a[2].pop);
  const famRows = Object.entries(FAMILIES).map(([k, f]) => [k, f, N.fams[k]]).filter(x => x[2].n).sort((a, b) => b[2].pop - a[2].pop);
  const nameCell = r => `<tr data-ogo="pais:${r.id}" style="cursor:pointer"><td>${fl(r.id, 16)} ${esc(nm(r.id))}</td>`;
  const topTable = (title, key, fmt, share) => `<div class="panel"><h3>${title}</h3><table class="data small">${[...N.list].sort((a, b) => b[key] - a[key]).slice(0, 10).map(r => `${nameCell(r)}<td class="num">${fmt(r[key])}</td>${share ? `<td class="num muted">${pct(r[key], N[share])}</td>` : ''}</tr>`).join('')}</table></div>`;

  // Extremos: só países com pelo menos 1 milhão de habitantes, para microestados não dominarem a lista.
  const big = N.list.filter(r => r.pop >= 1);
  const edge = (title, key, dir, fmt) => { const r = [...big].sort((a, b) => (b[key] - a[key]) * dir)[0]; return r ? `<tr data-ogo="pais:${r.id}" style="cursor:pointer"><td>${title}</td><td>${fl(r.id, 14)} ${esc(nm(r.id))}</td><td class="num">${fmt(r[key])}</td></tr>` : ''; };
  const hist = Wd.obsHist?.c || {};
  const growth = (i) => alive().map(id => { const a = hist[id]; if (!a || a.length < 2 || !a[0][i] || a[0][4] < 1) return null; return { id, v: (a[a.length - 1][i] / a[0][i] - 1) * 100 }; }).filter(Boolean).sort((a, b) => b.v - a.v);
  const movers = (title, i) => {
    const g = growth(i);
    const row = r => `${nameCell(r)}<td class="num ${r.v >= 0 ? 'c-good' : 'c-bad'}">${signed(r.v)}</td></tr>`;
    return `<div class="panel"><h3>${title}</h3>${g.length ? `<div class="small muted">Maiores altas</div><table class="data small">${g.slice(0, 5).map(row).join('')}</table><div class="small muted" style="margin-top:6px">Maiores quedas</div><table class="data small">${g.slice(-5).reverse().map(row).join('')}</table>` : '<p class="small muted">Avance alguns meses para comparar.</p>'}</div>`;
  };

  el.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h2 style="margin:0">Dados mundiais</h2><button class="small" data-wdcsv ${H.length ? '' : 'disabled'}>⬇ Exportar série (CSV)</button></div>
    <p class="small muted">Totais do planeta em ${fmtDate(X.game.day, true)}. Série registrada uma vez por mês desde ${since}. Territórios dependentes entram na população e no PIB, não na contagem de países.</p>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">
      ${stat('população mundial', fmtPop(N.pop), note('pop', N.pop))}
      ${stat('PIB mundial', money(N.gdp, 'US$'), note('gdp', N.gdp))}
      ${stat('PIB per capita', 'US$ ' + num(N.gdppc, 0), '')}
      ${stat('militares na ativa', fmtK(N.troops), pct(N.troops / 1000, N.pop, 2) + ' da população')}
      ${stat('países soberanos', N.countries, `${N.atWar} em guerra`)}
      ${stat('potências nucleares', N.nuclear, '')}
      ${stat('vivem em país em guerra', fmtPop(N.warPop), pct(N.warPop, N.pop) + ' da humanidade')}
      ${stat('vivem em democracias', fmtPop(N.demPop), pct(N.demPop, N.pop) + ' da humanidade')}
      ${stat('em pobreza extrema', fmtPop(N.poorPop), pct(N.poorPop, N.pop) + ' · estimativa')}
      ${stat('IDH médio', num(N.hdi, 3), 'ponderado pela população')}
      ${stat('estabilidade média', num(N.stab, 0), 'ponderada pela população')}
      ${stat('mortos em guerras', fmtK(M.dead || 0), `${fmtK(N.refugees)} refugiados`)}
    </div>
    <div class="grid g2"><div class="panel"><div data-wd="pop"></div></div><div class="panel"><div data-wd="gdp"></div></div><div class="panel"><div data-wd="people"></div></div><div class="panel"><div data-wd="troops"></div></div><div class="panel"><div data-wd="cpop"></div></div><div class="panel"><div data-wd="cgdp"></div></div></div>
    <div class="panel"><h3>Por continente</h3><div style="overflow-x:auto"><table class="data small"><tr><th>Continente</th><th class="num">Países</th><th class="num">População</th><th class="num">% do mundo</th><th class="num">PIB</th><th class="num">% do mundo</th><th class="num">Per capita</th><th class="num">Militares</th><th class="num">Em guerra</th></tr>
      ${contRows.map(([, name, g]) => `<tr><td>${name}</td><td class="num">${g.n}</td><td class="num">${fmtPop(g.pop)}</td><td class="num">${pct(g.pop, N.pop)}</td><td class="num">${money(g.gdp, 'US$')}</td><td class="num">${pct(g.gdp, N.gdp)}</td><td class="num">${num(g.gdp * 1e3 / Math.max(0.01, g.pop), 0)}</td><td class="num">${fmtK(g.troops)}</td><td class="num">${g.war}</td></tr>`).join('')}</table></div></div>
    <div class="panel"><h3>Por regime</h3><div style="overflow-x:auto"><table class="data small"><tr><th>Família</th><th class="num">Países</th><th class="num">População</th><th class="num">PIB</th><th class="num">Militares</th><th class="num">Em guerra</th></tr>
      ${famRows.map(([, f, g]) => `<tr><td><span style="color:${f.color}">■</span> ${esc(f.name)}</td><td class="num">${g.n}</td><td class="num">${fmtPop(g.pop)} <span class="muted">(${pct(g.pop, N.pop, 0)})</span></td><td class="num">${money(g.gdp, 'US$')} <span class="muted">(${pct(g.gdp, N.gdp, 0)})</span></td><td class="num">${fmtK(g.troops)} <span class="muted">(${pct(g.troops, N.troops, 0)})</span></td><td class="num">${g.war}</td></tr>`).join('')}</table></div>
      <div class="grid g2" style="margin-top:8px"><div><b class="small">Fatia do PIB mundial</b>${barsHTML(famRows.map(([, f, g]) => ({ label: f.short, value: g.gdp / N.gdp * 100, color: f.color })), { fmt: v => num(v, 1) + '%' })}</div><div><div data-wd="fgdp"></div></div></div></div>
    <div class="grid g3">${topTable('Mais populosos', 'pop', fmtPop, 'pop')}${topTable('Maiores economias', 'gdp', v => money(v, 'US$'), 'gdp')}${topTable('Maiores exércitos', 'troops', fmtK, 'troops')}</div>
    <div class="grid g3"><div class="panel"><h3>Extremos</h3><table class="data small">
        ${edge('Mais rico (per capita)', 'gdppc', 1, v => num(v, 0))}${edge('Mais pobre (per capita)', 'gdppc', -1, v => num(v, 0))}
        ${edge('Maior IDH', 'hdi', 1, v => num(v, 3))}${edge('Menor IDH', 'hdi', -1, v => num(v, 3))}
        ${edge('Mais estável', 'stab', 1, v => num(v, 0))}${edge('Mais instável', 'stab', -1, v => num(v, 0))}
        ${edge('Mais poderoso', 'power', 1, v => num(v, 1))}</table><p class="small muted">Só países com 1 milhão de habitantes ou mais.</p></div>
      ${movers('População desde o início', 4)}${movers('PIB desde o início', 1)}</div>
    <div class="panel"><h3>Preços mundiais (100 = referência)</h3><div data-wd="prices"></div></div>`;

  const q = k => el.querySelector(`[data-wd="${k}"]`);
  const line = (key, title, series, fmt = v => num(v, 0)) => mountLine(q(key), { title, series, height: 150, yFmt: fmt });
  const ser = (name, color, get) => ({ name, color, data: H.map(r => [r.d, get(r)]) });
  const contKeys = Object.keys(CONTINENTS);
  line('pop', 'População mundial (bilhões)', [ser('População', PALETTE[0], r => r.pop / 1000)], v => num(v, 2));
  line('gdp', 'PIB mundial (trilhões US$)', [ser('PIB', PALETTE[1], r => r.gdp / 1000)], v => num(v, 1));
  line('people', 'Condição da humanidade (milhões de pessoas)', [ser('Em democracias', '#2f6db5', r => r.dem), ser('Em países em guerra', '#c0392b', r => r.war), ser('Em pobreza extrema', '#7e5109', r => r.poor)]);
  line('troops', 'Militares na ativa (milhões)', [ser('Militares', '#7a1d12', r => r.troops / 1000)], v => num(v, 1));
  line('cpop', 'População por continente (milhões)', contKeys.map((k, i) => ser(CONTINENTS[k], PALETTE[i % PALETTE.length], r => r.cp[i])).filter(x => x.data.some(p => p[1] > 50)));
  line('cgdp', 'PIB por continente (bi US$)', contKeys.map((k, i) => ser(CONTINENTS[k], PALETTE[i % PALETTE.length], r => r.cg[i])).filter(x => x.data.some(p => p[1] > 50)));
  line('fgdp', 'PIB por regime (bi US$)', Object.values(FAMILIES).map((f, i) => ser(f.short, f.color, r => r.fg[i])).filter(x => x.data.some(p => p[1] > 0)));
  const prices = s.markets?.hist || [];
  line('prices', 'Commodities nos últimos três anos', Object.entries(COMMODITIES).map(([k, c], i) => ({ name: c.name || k, color: PALETTE[i % PALETTE.length], data: prices.map(r => [r.day, r[k]]) })));

  el.querySelector('[data-wdcsv]').onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + statsCSV(s)], { type: 'text/csv' }));
    a.download = 'dados-mundiais.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
}

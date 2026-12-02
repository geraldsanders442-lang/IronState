// Página "Planeta" (jogo clássico e Observatório): demografia, comércio, clima/energia, religiões e idiomas.
import { esc, num, money } from './dom.js';
import { mountLine, barsHTML, PALETTE } from './charts.js';
import { computeTrade, initClimate, initDemo } from '../sim/planet.js';
import { worldCulture } from '../sim/culture.js';

const TABS = [['demo', 'Demografia'], ['trade', 'Comércio'], ['clima', 'Clima e energia'], ['cultura', 'Religiões e idiomas']];
const pct = v => num(v, 1) + '%';
const people = v => v >= 1000 ? num(v / 1000, 2) + ' bi' : num(v, 1) + ' mi';

// ctx: { s, data, nm, fl, focus } — `focus` é o país destacado (o do jogador ou um escolhido no Observatório).
export function mountPlanet(el, ctx) {
  let tab = ctx.tab || 'demo', focus = ctx.focus;
  const draw = () => {
    const { s, data, nm, fl } = ctx, W = s.world;
    const ids = Object.keys(W.c).filter(id => !W.c[id].dep).sort((a, b) => nm(a).localeCompare(nm(b), 'pt'));
    if (focus !== 'PLY' && !W.c[focus]) focus = [...ids].sort((a, b) => W.c[b].gdp - W.c[a].gdp)[0];
    const hasPly = !s.spectator;
    const picker = `<label class="small">País em foco <select data-pfocus>${hasPly ? `<option value="PLY" ${focus === 'PLY' ? 'selected' : ''}>${esc(nm('PLY'))} (você)</option>` : ''}${ids.map(id => `<option value="${id}" ${id === focus ? 'selected' : ''}>${esc(nm(id))}</option>`).join('')}</select></label>`;
    el.innerHTML = `<h2>Planeta</h2><div class="panel tight"><div class="seg" style="flex-wrap:wrap">${TABS.map(([k, n]) => `<button data-ptab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div></div><div data-pbody></div>`;
    const body = el.querySelector('[data-pbody]'), H = W.stats || [];
    const line = (key, title, series, fmt = v => num(v, 1)) => mountLine(body.querySelector(`[data-pc="${key}"]`), { title, series, height: 140, yFmt: fmt });
    const ser = (name, color, get) => ({ name, color, data: H.filter(r => get(r) != null).map(r => [r.d, get(r)]) });
    const stat = (n, v, sub = '') => `<div class="panel tight" style="text-align:center"><div style="font-size:20px;font-weight:bold">${v}</div><div class="small">${n}</div><div class="small muted">${sub}</div></div>`;
    const tiles = t => `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">${t.join('')}</div>`;

    if (tab === 'demo') {
      const T = W.demoTot, c = focus === 'PLY' ? { pop: s.econ.pop, demo: s.demoPly || initDemo(s.econ.gdp * 1e3 / s.econ.pop) } : W.c[focus];
      const d = c.demo || initDemo(c.gdp * 1e3 / c.pop);
      const list = ids.map(id => [id, W.c[id].demo]).filter(x => x[1] && W.c[x[0]].pop >= 1);
      const top = (title, key, dir, fmt) => `<div class="panel"><h3>${title}</h3><table class="data small">${[...list].sort((a, b) => (b[1][key] - a[1][key]) * dir).slice(0, 8).map(([id, x]) => `<tr><td>${fl(id, 14)} ${esc(nm(id))}</td><td class="num">${fmt(x[key])}</td></tr>`).join('')}</table></div>`;
      body.innerHTML = (T ? tiles([stat('nascimentos por ano', people(T.births)), stat('mortes por ano', people(T.deaths)), stat('migrantes por ano', people(T.migrants)), stat('crianças (0–14)', pct(T.young)), stat('idosos (65+)', pct(T.old)), stat('população urbana', pct(T.urban))])
        : '<div class="panel"><p class="muted small">Avance um mês para os primeiros números mundiais.</p></div>')
        + `<div class="panel">${picker}<div class="grid g2" style="margin-top:6px"><table class="data small"><tr><td>População</td><td class="num">${people(c.pop)}</td></tr><tr><td>Natalidade (por mil)</td><td class="num">${num(d.birth, 1)}</td></tr><tr><td>Mortalidade (por mil)</td><td class="num">${num(d.death, 1)}</td></tr><tr><td>Saldo migratório (por mil)</td><td class="num">${num(d.mig, 1)}</td></tr><tr><td>Urbanização</td><td class="num">${pct(d.urban)}</td></tr></table>
          <div><b class="small">Faixas de idade</b>${barsHTML([{ label: '0–14 anos', value: d.young, color: PALETTE[0] }, { label: '15–64 anos', value: 100 - d.young - d.old, color: PALETTE[2] }, { label: '65 ou mais', value: d.old, color: PALETTE[3] }], { fmt: pct, max: 100 })}</div></div></div>`
        + (H.length ? '<div class="grid g2"><div class="panel"><div data-pc="bd"></div></div><div class="panel"><div data-pc="age"></div></div></div>' : '')
        + `<div class="grid g3">${top('Mais envelhecidos', 'old', 1, pct)}${top('Mais jovens', 'young', 1, pct)}${top('Maior chegada de migrantes', 'mig', 1, v => num(v, 1))}</div>`;
      if (H.length) {
        line('bd', 'Nascimentos e mortes por ano (milhões)', [ser('Nascimentos', PALETTE[2], r => r.births || null), ser('Mortes', PALETTE[1], r => r.deaths || null)]);
        line('age', 'Idade e urbanização (%)', [ser('0–14', PALETTE[0], r => r.young || null), ser('65+', PALETTE[3], r => r.old || null), ser('Urbana', PALETTE[4], r => r.urban || null)]);
      }
    } else if (tab === 'trade') {
      const T = computeTrade(s, data);
      const d = T.dep[focus === 'PLY' ? '' : focus];
      const hurt = Object.entries(T.dep).filter(x => x[1].lost > 0.01 && W.c[x[0]]?.gdp > 5).sort((a, b) => b[1].lost - a[1].lost).slice(0, 12);
      const pairs = [...T.flows].sort((a, b) => b[2] - a[2]).slice(0, 12);
      body.innerHTML = tiles([stat('comércio mundial por ano', money(T.world, 'US$')), stat('rotas ativas', T.flows.filter(f => f[2] > 0).length), stat('rotas cortadas pela guerra', T.flows.filter(f => !f[2]).length), stat('países perdendo comércio', hurt.length, 'guerra ou sanções')])
        + `<div class="panel">${picker.replace(/<option value="PLY"[\s\S]*?<\/option>/, '')}${d ? `<p class="small">Exporta cerca de <b>${money(d.total, 'US$')}</b> por ano (abertura de ${pct(d.open * 100)} do PIB). Perdido hoje com guerras e sanções: <b class="${d.lost > 0.05 ? 'c-bad' : ''}">${pct(d.lost * 100)}</b>.</p><table class="data small"><tr><th>Principais parceiros</th><th class="num">Fluxo atual</th><th class="num">Sem bloqueios</th></tr>${d.partners.map(([b, v, base]) => `<tr><td>${fl(b, 14)} ${esc(nm(b))}</td><td class="num ${v < base ? 'c-bad' : ''}">${money(v, 'US$')}</td><td class="num muted">${money(base, 'US$')}</td></tr>`).join('')}</table>` : '<p class="small muted">Escolha um país para ver os parceiros.</p>'}</div>`
        + `<div class="grid g2"><div class="panel"><h3>Maiores rotas</h3><table class="data small">${pairs.map(([a, b, v]) => `<tr><td>${fl(a, 14)} ${esc(nm(a))} → ${fl(b, 14)} ${esc(nm(b))}</td><td class="num">${money(v, 'US$')}</td></tr>`).join('')}</table></div>
          <div class="panel"><h3>Quem mais sofre com bloqueios</h3><table class="data small">${hurt.map(([id, x]) => `<tr><td>${fl(id, 14)} ${esc(nm(id))}</td><td class="num c-bad">−${pct(x.lost * 100)}</td></tr>`).join('') || '<tr><td class="muted">Ninguém no momento.</td></tr>'}</table><p class="small muted">Guerra corta a rota; sanções a reduzem a um quinto. O comércio perdido derruba o PIB mês a mês.</p></div></div>
        <div class="panel"><div data-pc="trade"></div></div>`;
      line('trade', 'Comércio mundial (trilhões US$)', [ser('Comércio', PALETTE[0], r => r.trade ? r.trade / 1000 : null)]);
    } else if (tab === 'clima') {
      const K = W.climate || initClimate();
      body.innerHTML = tiles([stat('aquecimento', '+' + num(K.temp, 2) + ' °C', 'sobre a era pré-industrial'), stat('CO₂ na atmosfera', num(K.ppm, 0) + ' ppm'), stat('emissões por ano', num(K.emis, 1) + ' Gt'), stat('energia limpa', pct(K.renew)), stat('desastres climáticos', K.disasters, num(K.dead, 1) + ' mil mortos'), stat('barril de petróleo', num(s.markets?.prices?.oil ?? 100, 0), '100 = referência')])
        + '<div class="grid g2"><div class="panel"><div data-pc="temp"></div></div><div class="panel"><div data-pc="emis"></div></div><div class="panel"><div data-pc="renew"></div></div></div><div class="panel small muted">Mais PIB gera mais emissões; energia limpa e eficiência as reduzem (mais depressa com petróleo caro). Quanto mais quente, mais enchentes, secas e ciclones, que derrubam PIB e estabilidade.</div>';
      line('temp', 'Aquecimento (°C)', [ser('Temperatura', PALETTE[1], r => r.temp ?? null)], v => num(v, 2));
      line('emis', 'Emissões (Gt CO₂ por ano)', [ser('Emissões', PALETTE[7], r => r.emis ?? null)]);
      line('renew', 'Energia limpa (%)', [ser('Renováveis', PALETTE[2], r => r.renew ?? null)]);
    } else {
      const C = worldCulture(s, data);
      const block = (title, rows) => `<div class="panel"><h3>${title}</h3>${barsHTML(rows.slice(0, 14).map((r, i) => ({ label: r.name, value: r.pop / C.total * 100, color: PALETTE[i % PALETTE.length] })), { fmt: pct })}<table class="data small" style="margin-top:6px">${rows.slice(0, 10).map(r => `<tr><td>${esc(r.name)}</td><td class="num">${people(r.pop)}</td></tr>`).join('')}</table></div>`;
      body.innerHTML = `<div class="grid g2">${block('Idiomas principais', C.languages)}${block('Religiões', C.religions)}</div><p class="small muted">Estimativa grosseira: conta apenas o idioma e a religião predominantes de cada país, com a parcela aproximada de quem os segue, e usa a população atual da partida.</p>`;
    }
  };
  el.onclick = e => { const b = e.target.closest('[data-ptab]'); if (b) { tab = b.dataset.ptab; ctx.onTab?.(tab); draw(); } };
  el.onchange = e => { if (e.target.matches('[data-pfocus]')) { focus = e.target.value; draw(); } };
  draw();
}

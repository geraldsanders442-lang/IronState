// Recursos extras do Observatório: mapas de calor, fluxos, feed de eventos clicável, câmera automática,
// marcos nos gráficos, livro de recordes, índice de superpotências e pontos de retorno ("e se?").
// Recebe o contexto X do Observatório.
import { esc, num, money, toast } from './dom.js';
import { mountLine, PALETTE } from './charts.js';
import { fmtDate } from '../sim/util.js';
import { feedOf, IMPORTANT } from '../sim/chronicle.js';
import { socialOf } from '../sim/geopol.js';
import { ownerOf, provincesOf } from '../sim/world.js';
import { computeTrade } from '../sim/planet.js';
import { powerIndex } from '../sim/annals.js';
import { fmtK } from '../sim/attrition.js';

// ---------- Mapas de calor ----------
export const HEAT = {
  h_pop: { name: 'População', fmt: v => v >= 1000 ? num(v / 1000, 2) + ' bi' : num(v, 1) + ' mi', get: c => c.pop, log: true },
  h_pc: { name: 'Renda per capita', fmt: v => 'US$ ' + num(v, 0), get: c => c.gdp * 1e3 / Math.max(0.01, c.pop), log: true },
  h_hdi: { name: 'IDH', fmt: v => num(v, 2), get: c => socialOf(c).hdi },
  h_mil: { name: 'Militares', fmt: v => fmtK(v), get: c => c.troops, log: true },
  h_nuke: { name: 'Armas nucleares' },
};
export const FLOWS = { f_trade: 'Rotas de comércio', f_refugee: 'Refugiados', f_alliance: 'Redes de aliança' };
const RAMP = ['#f7f4e9', '#d9e8c3', '#9fcfb0', '#58a7b4', '#2f6f9f', '#1d3b6e'];

export function makeFeatures(X) {
  const { S, D, W, nm, fl, alive, O, go, game } = X;
  let heatCache = null;

  function heatRange(key) {
    const stamp = key + '|' + game.day + '|' + S().savedAt;
    if (heatCache?.stamp === stamp) return heatCache;
    const H = HEAT[key], t = v => H.log ? Math.log10(Math.max(1e-3, v)) : v;
    const vals = alive().map(id => t(H.get(W().c[id]))).sort((a, b) => a - b);
    const lo = vals[Math.floor(vals.length * 0.03)] ?? 0, hi = vals[Math.floor(vals.length * 0.97)] ?? 1;
    return (heatCache = { stamp, t, lo, hi });
  }
  function heatColor(mode, own) {
    const c = W().c[own]; if (!c) return '#e6e1cf';
    if (mode === 'h_nuke') return c.nuclear ? '#8b1e1e' : c.nukeProg > 0 ? '#e0912f' : '#e9e6dc';
    const R = heatRange(mode), x = (R.t(HEAT[mode].get(c)) - R.lo) / Math.max(1e-9, R.hi - R.lo);
    return RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.floor(x * RAMP.length)))];
  }
  function legend(mode) {
    if (mode === 'h_nuke') return [['#8b1e1e', 'Potência nuclear'], ['#e0912f', 'Programa em andamento'], ['#e9e6dc', 'Sem armas nucleares']];
    if (HEAT[mode]) {
      const R = heatRange(mode), H = HEAT[mode], back = v => H.log ? 10 ** v : v;
      return RAMP.map((col, i) => [col, (i ? 'a partir de ' : 'até ') + H.fmt(back(R.lo + (R.hi - R.lo) * (i || 1) / RAMP.length))]);
    }
    if (mode === 'f_trade') return [['#1f6f8b', 'Maiores rotas (espessura = volume)'], ['#c0392b', 'Rota cortada ou reduzida']];
    if (mode === 'f_refugee') return [['#b9770e', 'Fuga das regiões de guerra para os vizinhos']];
    if (mode === 'f_alliance') return [['#5b4fa6', 'Líder da aliança → membros']];
    return null;
  }

  // ---------- Fluxos no mapa ----------
  function flowOverlay(mode, capXY, arc) {
    const s = S(), data = D(), Wd = W();
    let out = '';
    const draw = (a, b, color, width) => { out += arc(capXY(a), capXY(b), `stroke="${color}" stroke-width="${width.toFixed(1)}" opacity="0.75" vector-effect="non-scaling-stroke"`); };
    if (mode === 'f_trade') {
      const flows = [...computeTrade(s, data).flows].sort((a, b) => b[3] - a[3]).slice(0, 70);
      const max = flows[0]?.[3] || 1;
      for (const [a, b, v, base] of flows) draw(a, b, v < base * 0.9 ? '#c0392b' : '#1f6f8b', 0.6 + 4 * Math.sqrt(base / max));
    } else if (mode === 'f_refugee') {
      const by = {};
      for (const pid in Wd.dmg || {}) { const k = Wd.dmg[pid][3]; if (k > 1) { const o = ownerOf(s, data, pid); by[o] = (by[o] || 0) + k; } }
      for (const [from, k] of Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 15)) {
        if (!Wd.c[from]) continue;
        const nb = [...new Set(provincesOf(s, data, from).flatMap(p => data.geo.prov[p].nb).map(p => ownerOf(s, data, p)))].filter(o => o !== from && Wd.c[o]).slice(0, 5);
        for (const to of nb) draw(from, to, '#b9770e', 0.8 + Math.min(4, Math.sqrt(k / nb.length) / 8));
      }
    } else if (mode === 'f_alliance') {
      for (const a of Wd.alliances || []) for (const m of a.members) if (m !== a.leader && Wd.c[m] && Wd.c[a.leader]) draw(a.leader, m, '#5b4fa6', 1.4);
    }
    return out;
  }

  // ---------- Feed de eventos ----------
  const events = (limit = 60, important = false) => feedOf(S(), alive(), { limit, onlyImportant: important });
  const ICON = { war: '⚔', bad: '▼', good: '▲', warn: '!', info: '·' };
  const eventRow = x => `<div class="obs-ev small" data-ofocus="${x.id}"><span class="muted">${fmtDate(x.day)}</span> <span class="${x.kind === 'war' || x.kind === 'bad' ? 'c-bad' : x.kind === 'good' ? 'c-good' : ''}">${ICON[x.kind] || '·'}</span> ${x.w >= IMPORTANT ? '<b>' : ''}${esc(x.text)}${x.w >= IMPORTANT ? '</b>' : ''}</div>`;
  const feedHTML = (limit = 12) => events(limit).map(eventRow).join('') || '<p class="small muted">Nada ainda — avance o tempo.</p>';
  function pageEvents(el) {
    const only = !!O.evImportant;
    el.innerHTML = `<h2>Feed de eventos</h2><div class="panel tight"><label class="small"><input type="checkbox" data-oevimp ${only ? 'checked' : ''}> só os importantes</label> <span class="small muted">Clique num evento para ir ao país no mapa.</span></div><div class="panel">${events(150, only).map(eventRow).join('') || '<p class="small muted">Nada ainda.</p>'}</div>`;
    el.querySelector('[data-oevimp]').onchange = e => { O.evImportant = e.target.checked; go('eventos'); };
  }

  // ---------- Câmera automática: o que merece atenção agora ----------
  function spotlight() {
    const wars = W().wars.filter(w => w.active && w.since != null && W().c[w.a[0]]).sort((a, b) => b.since - a.since);
    if (wars[0] && game.day - wars[0].since <= 70) return { id: wars[0].b[0], why: `Guerra: ${wars[0].a.map(nm).join(', ')} × ${wars[0].b.map(nm).join(', ')}` };
    const hot = events(40).filter(x => game.day - x.day <= 40).sort((a, b) => b.w - a.w)[0];
    if (hot) return { id: hot.id, why: hot.text };
    if (wars[0]) return { id: wars[0].b[0], why: `Guerra em curso: ${wars[0].a.map(nm).join(', ')} × ${wars[0].b.map(nm).join(', ')}` };
    return null;
  }

  // ---------- Marcos nos gráficos ----------
  function markers() {
    const Wd = W(), out = [];
    for (const w of Wd.wars) if (w.since > 0 && Wd.c[w.a?.[0]]) out.push({ x: w.since, color: '#a93226', label: `Guerra: ${w.a.map(nm).join(', ')} × ${w.b.map(nm).join(', ')}`, w: (w.casA || 0) + (w.casB || 0) + (w.civ || 0) });
    if (Wd.crisis?.start) out.push({ x: Wd.crisis.start, color: '#b9770e', label: 'Crise global', w: 1e9 });
    for (const l of Wd.labLog || []) out.push({ x: l.day, color: '#5b4fa6', label: 'Laboratório: ' + l.text, w: 1e8 });
    return out.sort((a, b) => b.w - a.w).slice(0, 25);
  }

  // ---------- Livro de recordes ----------
  const RECORDS = [
    ['empire', 'Maior império', r => `${r.v} províncias`], ['gdp', 'Maior economia já vista', r => money(r.v, 'US$')], ['army', 'Maior exército', r => fmtK(r.v)],
    ['pop', 'País mais populoso', r => num(r.v, 1) + ' milhões'], ['deadliest', 'Guerra mais mortal', r => fmtK(r.v) + ' mortos'], ['longest', 'Guerra mais longa', r => num(r.v / 365, 1) + ' anos'],
    ['wars', 'Mais guerras ao mesmo tempo', r => r.v], ['tenure', 'Governo mais longo', r => `${num(r.v / 365, 1)} anos${r.extra ? ' · ' + r.extra : ''}`],
  ];
  function pageRecords(el) {
    const R = W().records || {};
    el.innerHTML = `<h2>Livro de recordes</h2><p class="small muted">O maior valor já registrado desde o início da observação (atualizado todo mês).</p><div class="grid g2">${RECORDS.map(([k, n, f]) => `<div class="panel"><div class="small muted">${n}</div>${R[k] ? `<div style="font-size:18px;font-weight:bold">${esc(R[k].who)}</div><div>${esc(String(f(R[k])))}</div><div class="small muted">${fmtDate(R[k].day, true)}</div>` : '<div class="muted small">Ainda sem registro.</div>'}</div>`).join('')}</div>`;
  }

  // ---------- Índice de superpotências ----------
  function pagePower(el) {
    const now = powerIndex(S(), 12), H = W().powerHist || [];
    const lead = [...new Set(H.flatMap(h => h.top.slice(0, 5).map(x => x[0])))].slice(0, 8);
    el.innerHTML = `<h2>Índice de superpotências</h2><p class="small muted">0 a 100: PIB (45), poder militar (35), população (10) e arsenal nuclear (10), em relação ao líder de cada quesito.</p>
      <div class="panel"><div data-opw></div></div>
      <div class="panel"><h3>Hoje</h3><table class="data small">${now.map((x, i) => `<tr data-ogo="pais:${x.id}" style="cursor:pointer"><td>${i + 1}º</td><td>${fl(x.id, 16)} ${esc(nm(x.id))}</td><td style="width:50%"><div class="bar" style="height:11px"><i style="width:${x.v}%;background:#2f6db5"></i></div></td><td class="num">${num(x.v, 1)}</td></tr>`).join('')}</table></div>`;
    const name = id => W().c[id] ? nm(id) : D().reg[id]?.name || id;
    mountLine(el.querySelector('[data-opw]'), { title: 'Evolução das maiores potências', height: 190, yMin: 0, yFmt: v => num(v, 0), series: lead.map((id, i) => ({ name: name(id), color: PALETTE[i % PALETTE.length], data: H.map(h => [h.d, h.top.find(x => x[0] === id)?.[1]]).filter(p => p[1] != null) })).filter(x => x.data.length) });
  }

  // ---------- Pontos de retorno ----------
  const KEY = 'ironstate.obs.snap';
  const MAX = 8;
  const index = () => { try { return JSON.parse(game.storage.getItem(KEY + '.index') || '[]'); } catch { return []; } };
  function snapshot(label, auto = false) {
    let list = index();
    const id = String(Date.now()) + (auto ? 'a' : 'm');
    try {
      game.storage.setItem(`${KEY}.${id}`, game.serialize());
      list.unshift({ id, label, day: game.day, auto });
      while (list.length > MAX) {
        const i = list.map(x => x.auto).lastIndexOf(true), old = list.splice(i >= 0 ? i : list.length - 1, 1)[0];
        game.storage.removeItem(`${KEY}.${old.id}`);
      }
      game.storage.setItem(KEY + '.index', JSON.stringify(list));
      return true;
    } catch (e) { console.warn(e); if (!auto) toast('Sem espaço para guardar este ponto.', 'bad'); return false; }
  }
  // Um ponto automático por ano de jogo.
  function autoSnapshot() {
    const last = index().find(x => x.auto);
    if (!last || game.day - last.day >= 365 || last.day > game.day) snapshot('Automático', true);
  }
  function restore(id) {
    const raw = game.storage.getItem(`${KEY}.${id}`);
    if (!raw) return toast('Este ponto não existe mais.', 'bad');
    const storage = game.storage;
    game.storage = { getItem: () => raw, setItem: () => {}, removeItem: () => {} };
    const ok = game.load('snap'); game.storage = storage;
    if (!ok) return toast('Não foi possível voltar a este ponto.', 'bad');
    game.save(); toast('Você voltou no tempo. Mude algo e veja o que acontece.', 'good'); X.reload();
  }
  function pageTime(el) {
    const list = index();
    el.innerHTML = `<h2>Voltar no tempo</h2><p class="small muted">Guarde o mundo agora, avance, e depois volte para testar outro caminho. O jogo também guarda um ponto por ano (até ${MAX} no total).</p>
      <div class="panel tight"><button class="primary small" data-osnap>◆ Guardar este momento</button></div>
      <div class="panel"><table class="data small">${list.map(x => `<tr><td>${fmtDate(x.day, true)}</td><td>${esc(x.label)}</td><td class="right"><button class="small primary" data-orestore="${x.id}">Voltar para cá</button> <button class="small" data-odelsnap="${x.id}">✕</button></td></tr>`).join('') || '<tr><td class="muted">Nenhum ponto guardado.</td></tr>'}</table></div>`;
    el.querySelector('[data-osnap]').onclick = () => { if (snapshot('Guardado por você')) go('tempo'); };
    el.querySelectorAll('[data-orestore]').forEach(b => b.onclick = () => { if (confirm('Voltar a este momento? O que aconteceu depois será descartado (guarde um ponto antes se quiser comparar).')) restore(b.dataset.orestore); });
    el.querySelectorAll('[data-odelsnap]').forEach(b => b.onclick = () => { game.storage.removeItem(`${KEY}.${b.dataset.odelsnap}`); game.storage.setItem(KEY + '.index', JSON.stringify(index().filter(x => x.id !== b.dataset.odelsnap))); go('tempo'); });
  }
  const clearSnapshots = () => { for (const x of index()) game.storage.removeItem(`${KEY}.${x.id}`); game.storage.removeItem(KEY + '.index'); };

  return { heatColor, legend, flowOverlay, feedHTML, pageEvents, spotlight, markers, pageRecords, pagePower, pageTime, autoSnapshot, snapshot, clearSnapshots };
}

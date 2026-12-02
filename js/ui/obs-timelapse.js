// Observatório: time lapse regional (página Antes × depois).
import { esc } from './dom.js';
import { WorldMap } from './worldmap.js';
import { tintOf } from './mapviews.js';
import { TL_REGIONS, regionOf, frames as tlFrames, milestones as tlMilestones, focusBox } from '../sim/timelapse.js';
import { fmtDate } from '../sim/util.js';
import { PLY } from '../sim/world.js';
import { FAMILIES } from '../sim/geopol.js';

export function makeTimelapse(X) {
  const { D, W, nm, O, game, stopClock } = X;
  // ---------- Time lapse regional ----------
  // Reconstrói o mapa a partir do registro de mudanças de dono; só a região escolhida fica em foco, e cada quadro só recolore.
  function mountTimelapse(box) {
    const data = D(), Wd = W(), st = Wd.obsStart; if (!box || !st) return;
    const T = (O.tl ||= { region: 'europe', k: 0, playing: false, speed: 1 });
    T.playing = false;
    const histName = id => Wd.c[id] ? nm(id) : st.names?.[id] || Wd.ents?.[id]?.name || data.reg[id]?.name || id;
    const before = pid => st.owner[pid] || data.geo.prov[pid].a3;
    const R = regionOf(data, T.region), F = tlFrames(Wd, game.day, 150), ev = tlMilestones(Wd, data, R, st.day), c = Wd.tl?.c || [];
    box.innerHTML = `<div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0">Time lapse</h3>
      <div class="row" style="gap:6px;flex-wrap:wrap"><select data-tlreg>${Object.entries(TL_REGIONS).map(([k, r]) => `<option value="${k}" ${k === T.region ? 'selected' : ''}>${esc(r.name)} — time lapse</option>`).join('')}</select>
        <select data-tlmode>${[['terr', 'Fronteiras'], ['fam', 'Ideologias'], ['war', 'Guerras'], ['stab', 'Estabilidade'], ['pc', 'Renda per capita']].map(([k, n]) => `<option value="${k}" ${k === (T.mode || 'terr') ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <button class="primary small" data-tlplay>▶ Reproduzir</button><button class="small" data-tlstop>⏮ Início</button>
        <select data-tlspeed>${[[0.5, 'Lento'], [1, 'Normal'], [2, 'Rápido'], [4, 'Muito rápido']].map(([v, n]) => `<option value="${v}" ${v === T.speed ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
      <div class="row" style="gap:8px;margin:6px 0;flex-wrap:nowrap"><b data-tlclock style="min-width:150px"></b><input type="range" data-tlslide min="0" max="${F.length - 1}" value="${Math.min(T.k, F.length - 1)}" style="flex:1"><span class="small muted" data-tlcount></span></div>
      <div class="grid" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)"><div data-tlmap class="obs-cmpmap" style="min-height:300px"></div>
        <div><div class="small"><b>Marcos em ${esc(R.name)}</b></div><div class="log-list" data-tlev style="max-height:300px">${ev.length ? ev.slice(0, 60).map(e => `<div data-tlgo="${e.day}" style="cursor:pointer"><span class="muted small">${fmtDate(e.day)}</span> ${e.kind === 'war' ? '⚔' : e.kind === 'state' ? '⚑' : '◆'} ${esc(e.text)}</div>`).join('') : '<span class="muted small">Nenhum marco registrado ainda.</span>'}</div></div></div>
      <div class="small muted" style="margin-top:4px">${(Wd.tl?.c.length || 0) / 3} mudanças de fronteira registradas desde o início da observação. Cada quadro só recolore o mapa — nada pesado é guardado.</div>`;
    const own = {}; let applied = 0;
    const ownerAt = pid => own[pid] ?? before(pid);
    const mapBox = box.querySelector('[data-tlmap]');
    const Hc = Wd.obsHist?.c || {}, FK = Object.keys(FAMILIES);
    const rowAt = (id, day) => { const a = Hc[id]; if (!a) return null; let r = null; for (const x of a) { if (x[0] <= day) r = x; else break; } return r || a[0]; };
    const heat = (v, lo, hi) => { const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo))); const c = [[192, 57, 43], [233, 196, 106], [46, 139, 62]]; const [p, q] = t < 0.5 ? [c[0], c[1]] : [c[1], c[2]], u = t < 0.5 ? t * 2 : (t - 0.5) * 2; return `rgb(${p.map((x, i) => Math.round(x + (q[i] - x) * u)).join(',')})`; };
    let curDay = st.day;
    const colorAt = (pid, o) => {
      if (o === PLY) return '#d8d8d0'; const mode = T.mode || 'terr'; if (mode === 'terr') return tintOf(o);
      const r = rowAt(o, curDay); if (!r) return '#e6e1cf';
      if (mode === 'fam') return FAMILIES[FK[r[8]]]?.color || '#e6e1cf';
      if (mode === 'war') return r[9] ? '#b8342a' : '#e6e1cf';
      if (mode === 'stab') return heat(r[2], 20, 80);
      return heat(Math.log10(Math.max(100, r[1] * 1000 / Math.max(0.01, r[4]))), 2.6, 4.7);
    };
    const wm = new WorldMap(mapBox, data.geo, { owner: ownerAt, color: colorAt, labels: true, search: false, labelOf: id => id === PLY ? '' : histName(id), tip: (pid, o) => `<b>${esc(histName(o))}</b><br>${esc(data.geo.prov[pid].n)}` });
    const slide = box.querySelector('[data-tlslide]'), clock = box.querySelector('[data-tlclock]'), count = box.querySelector('[data-tlcount]');
    function show(k, force) {
      k = Math.max(0, Math.min(F.length - 1, k));
      if (k < T.k || force) { for (const p in own) delete own[p]; applied = 0; }
      const upto = F[k].upto; let changed = false;
      for (; applied < upto; applied += 3) { own[Wd.tl.P[c[applied + 1]]] = Wd.tl.O[c[applied + 2]]; changed = true; }
      T.k = k; slide.value = k; clock.textContent = fmtDate(F[k].day, true); curDay = F[k].day;
      if (changed || force || (T.mode && T.mode !== 'terr')) { wm.recolor(); const set = new Set(R.pids.map(ownerAt)); count.textContent = `${set.size} Estados na região`; }
    }
    requestAnimationFrame(() => { const fb = R.ids && focusBox(data, R.pids); if (fb) wm.zoomToBox(fb, 0.15); show(T.k, true); });
    let timer = null;
    const stop = () => { T.playing = false; clearInterval(timer); timer = null; const pb = box.querySelector('[data-tlplay]'); if (pb) pb.textContent = '▶ Reproduzir'; };
    const play = () => {
      if (T.k >= F.length - 1) show(0, true);
      T.playing = true; stopClock(); box.querySelector('[data-tlplay]').textContent = '⏸ Pausar';
      timer = setInterval(() => { if (!box.isConnected) return stop(); if (T.k >= F.length - 1) return stop(); show(T.k + 1); }, 1000 / (6 * T.speed));
    };
    box.querySelector('[data-tlplay]').onclick = () => T.playing ? stop() : play();
    box.querySelector('[data-tlstop]').onclick = () => { stop(); show(0, true); };
    slide.oninput = () => { stop(); show(+slide.value); };
    box.querySelector('[data-tlmode]').onchange = e => { T.mode = e.target.value; show(T.k, true); };
    box.querySelector('[data-tlspeed]').onchange = e => { T.speed = +e.target.value; if (T.playing) { stop(); play(); } };
    box.querySelector('[data-tlreg]').onchange = e => { stop(); T.region = e.target.value; T.k = 0; mountTimelapse(box); };
    box.onclick = e => { const g = e.target.closest('[data-tlgo]'); if (!g) return; stop(); const d = +g.dataset.tlgo; show(Math.max(0, F.findIndex(f => f.day >= d)), true); };
  }
  return mountTimelapse;
}

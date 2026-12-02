// Observatório: editor de bandeira de qualquer país.
import { esc, modal, toast } from './dom.js';
import { flagHTML, mountFlagEditor, regionalFlags, historicalFlags, hasIsoFlag, defaultFlag } from './flag.js';
import { pagedGrid } from './paginate.js';

export function makeFlagEditor(X) {
  const { D, W, nm, ent, game, refresh } = X;
  // Editor de bandeira de qualquer país (só no Observatório).
  function openFlagEditor(id) {
    const data = D(), e = ent(id); if (!e) return;
    let spec = structuredClone(e.flag || (e.iso2 && hasIsoFlag(e.iso2) ? { iso: e.iso2 } : defaultFlag()));
    let tab = spec.reg ? 'reg' : spec.hist ? 'hist' : spec.iso ? 'current' : 'custom';
    const isoList = Object.values(data.reg).filter(x => x.iso2 && hasIsoFlag(x.iso2)).sort((a, b) => a.name.localeCompare(b.name, 'pt'));
    const m = modal(`<h2>🏳 Bandeira de ${esc(nm(id))}</h2><div class="row" style="gap:14px;align-items:flex-start;flex-wrap:nowrap"><div data-fprev>${flagHTML(spec, 140)}</div><div style="flex:1"><div class="tabs">${[['current', 'Atuais'], ['reg', 'Regionais'], ['hist', 'Históricas'], ['custom', 'Personalizada']].map(([k, n]) => `<button data-ftab="${k}">${n}</button>`).join('')}</div><div data-fbody style="margin-top:6px"></div></div></div>
      <div class="row" style="justify-content:space-between;margin-top:8px"><button data-freset>Voltar à original</button><span><button data-close>Cancelar</button> <button class="primary" data-fok>Aplicar bandeira</button></span></div>`, { wide: true });
    m.el.classList.add('huge');
    const pv = () => { m.el.querySelector('[data-fprev]').innerHTML = flagHTML(spec, 140); };
    const body = () => {
      m.el.querySelectorAll('[data-ftab]').forEach(b => b.classList.toggle('on', b.dataset.ftab === tab));
      const fb = m.el.querySelector('[data-fbody]'); fb._pg?.destroy?.();
      if (tab === 'current') { fb.innerHTML = '<input data-fsearch placeholder="Buscar bandeira…" style="width:100%;margin-bottom:6px"><div data-fpg></div>'; fb._pg = pagedGrid(fb.querySelector('[data-fpg]'), isoList, { size: 60, max: '50vh', item: x => `<button data-iso="${x.iso2}">${flagHTML({ iso: x.iso2 }, 48)}${esc(x.name)}</button>`, name: x => x.name }); }
      else if (tab === 'reg') { const list = regionalFlags().sort((a, b) => a.name.localeCompare(b.name)); fb.innerHTML = '<input data-fsearch placeholder="Buscar região…" style="width:100%;margin-bottom:6px"><div data-fpg></div>'; fb._pg = pagedGrid(fb.querySelector('[data-fpg]'), list, { size: 60, max: '50vh', item: x => `<button data-regf="${x.key}">${flagHTML({ reg: x.key }, 48)}${esc(x.name)}</button>`, name: x => x.name + ' ' + (x.a3 || '') }); }
      else if (tab === 'hist') fb.innerHTML = `<div class="flag-grid" style="max-height:50vh">${Object.entries(historicalFlags()).map(([k, h]) => `<button data-hist="${k}">${flagHTML({ hist: k }, 48)}${esc(h.name)}</button>`).join('')}</div>`;
      else { if (!spec.layout || !Array.isArray(spec.colors)) spec = spec.hist ? structuredClone(historicalFlags()[spec.hist].spec) : defaultFlag(); mountFlagEditor(fb, spec, () => pv()); pv(); }
    };
    m.el.addEventListener('click', ev => {
      const t = ev.target;
      const tb = t.closest('[data-ftab]'); if (tb) { tab = tb.dataset.ftab; return body(); }
      const i = t.closest('[data-iso]'); if (i) { spec = { iso: i.dataset.iso }; return pv(); }
      const r = t.closest('[data-regf]'); if (r) { spec = { reg: r.dataset.regf }; return pv(); }
      const h = t.closest('[data-hist]'); if (h) { spec = { hist: h.dataset.hist }; return pv(); }
      if (t.closest('[data-freset]')) { const W0 = W(); if (W0.ents?.[id]?.flagEdited) { const base = data.reg[id]; W0.ents[id] = { ...W0.ents[id], flag: W0.ents[id].flagOrig ?? base?.flag, flagEdited: false }; } m.close(); refresh(); return; }
      if (t.closest('[data-fok]')) { const W0 = W(); W0.ents ||= {}; const cur = ent(id); W0.ents[id] = { ...cur, flagOrig: cur.flagEdited ? cur.flagOrig : cur.flag, flag: structuredClone(spec), flagEdited: true }; game.save(); m.close(); toast('Bandeira aplicada.', 'good'); refresh(); }
    });
    m.el.addEventListener('input', ev => { if (ev.target.matches('[data-fsearch]')) m.el.querySelector('[data-fbody]')._pg?.reset(ev.target.value); });
    body();
  }
  return openFlagEditor;
}

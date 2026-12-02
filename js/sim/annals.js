// Anais do mundo (índice de superpotências e livro de recordes) e, no jogo clássico, conquistas e linha do tempo da nação.
import { thin } from './series.js';
import { aiPower, ownerOf } from './world.js';
import { entName } from './war.js';
import { leaderOf } from './worldlife.js';

// Índice 0–100: parcela de PIB (45%), poder militar (35%), população (10%) e arsenal nuclear (10%) frente ao líder.
export function powerIndex(s, limit = 12) {
  const list = Object.values(s.world.c).filter(c => !c.dep);
  const max = k => Math.max(1e-9, ...list.map(k));
  const g = max(c => c.gdp), m = max(aiPower), p = max(c => c.pop);
  return list.map(c => ({ id: c.id, v: 45 * c.gdp / g + 35 * aiPower(c) / m + 10 * c.pop / p + (c.nuclear ? 10 : 0) }))
    .sort((a, b) => b.v - a.v).slice(0, limit);
}

export function recordAnnals(s, data, day) {
  const W = s.world;
  // Índice de superpotências
  const P = (W.powerHist ||= []);
  P.push({ d: day, top: powerIndex(s, 8).map(x => [x.id, Math.round(x.v * 10) / 10]) });
  if (P.length > 240) W.powerHist = thin(P);

  // Recordes: guarda o maior valor já visto, com nome (o país pode deixar de existir depois).
  const R = (W.records ||= {}), nm = id => entName(s, data, id);
  const best = (key, value, who, extra = '') => { if (value > 0 && (!R[key] || value > R[key].v)) R[key] = { v: value, who, day, extra }; };
  const provs = {};
  for (const pid in data.geo.prov) { const o = ownerOf(s, data, pid); provs[o] = (provs[o] || 0) + 1; }
  for (const id in W.c) {
    const c = W.c[id]; if (c.dep) continue;
    best('empire', provs[id] || 0, nm(id));
    best('gdp', c.gdp, nm(id));
    best('army', c.troops, nm(id));
    best('pop', c.pop, nm(id));
    const L = leaderOf(s, id);
    if (L) {
      const key = id + '|' + L.name, T = (W.tenure ||= {});
      if (!T[id] || T[id][0] !== key) T[id] = [key, day];
      best('tenure', day - T[id][1], L.name, nm(id));
    }
  }
  const active = W.wars.filter(w => w.active);
  best('wars', active.length, 'o mundo');
  for (const w of W.wars) {
    const label = `${(w.a || []).map(nm).join(' e ')} × ${(w.b || []).map(nm).join(' e ')}`;
    best('deadliest', (w.casA || 0) + (w.casB || 0) + (w.civ || 0), label);
    if (w.since != null && w.active) best('longest', day - w.since, label);
  }
}

// ---------- Conquistas (jogo clássico) ----------
export const ACHIEVEMENTS = [
  ['year1', 'Um ano no poder', 'Governar por 52 semanas.', (s, d) => d >= 364],
  ['decade', 'Uma década no poder', 'Governar por dez anos.', (s, d) => d >= 3640],
  ['rich', 'Prosperidade', 'PIB 25% maior que o inicial.', (s, d, b) => s.econ.gdp >= b.gdp * 1.25],
  ['double', 'Milagre econômico', 'Dobrar o PIB.', (s, d, b) => s.econ.gdp >= b.gdp * 2],
  ['nodebt', 'Casa em ordem', 'Dívida abaixo de 20% do PIB.', s => s.econ.debt / s.econ.gdp < 0.2],
  ['stable', 'Rocha firme', 'Estabilidade acima de 80.', s => s.st.stability >= 80],
  ['loved', 'Amado pelo povo', 'Apoio acima de 70.', s => (s.d?.support ?? 0) >= 70],
  ['free', 'Sociedade aberta', 'Liberdades civis e políticas acima de 80.', s => s.st.civil >= 80 && s.st.political >= 80],
  ['iron', 'Punho de ferro', 'Liberdades civis e políticas abaixo de 15.', s => s.st.civil <= 15 && s.st.political <= 15],
  ['full', 'Pleno emprego', 'Desemprego abaixo de 4%.', s => s.st.unemployment < 4],
  ['nopoor', 'Fim da miséria', 'Pobreza abaixo de 5%.', s => s.st.poverty < 5],
  ['nuke', 'Clube atômico', 'Ter armas nucleares.', s => !!s.nation.nuclear],
  ['expand', 'Fronteiras maiores', 'Controlar mais províncias do que no início.', (s, d, b) => b.provs > 0 && countProvs(s) > b.provs],
  ['survivor', 'Sobrevivente', 'Continuar no poder depois de uma guerra.', s => (s.wars || []).some(w => !w.active)],
];
const countProvs = s => Object.values(s.world.owner).filter(o => o === 'PLY').length;
const NOTABLE = /guerra|eleiç|golpe|revolu|independ|anex|capital|crise|nuclear|tratado|acordo de paz|reforma|constitui/i;

export function weeklyAchievements(s, day, notify) {
  if (s.spectator) return;
  if (!s.achv) {
    const base = { gdp: s.econ.gdp, provs: countProvs(s), day };
    // O que já era verdade no primeiro dia não conta como conquista.
    const skip = ACHIEVEMENTS.filter(([, , , test]) => { try { return test(s, 0, base); } catch { return false; } }).map(a => a[0]);
    s.achv = { base, skip, got: {}, line: [], seen: day - 7 };
  }
  const A = s.achv;
  // Linha do tempo: o registro geral é apagado com o tempo, então os fatos marcantes são copiados aqui.
  for (const l of s.log) {
    if (l.day <= A.seen) continue;
    if ((l.type === 'war' || l.type === 'bad' || l.type === 'good') && NOTABLE.test(l.text) && !A.line.some(x => x.text === l.text)) A.line.push({ day: l.day, text: l.text, type: l.type });
  }
  A.seen = day;
  A.line.sort((a, b) => a.day - b.day);
  if (A.line.length > 200) A.line = A.line.slice(-200);
  for (const [id, name, , test] of ACHIEVEMENTS) {
    if (A.got[id] != null || A.skip?.includes(id)) continue;
    let ok = false;
    try { ok = test(s, day - A.base.day, A.base); } catch {}
    if (!ok) continue;
    A.got[id] = day;
    A.line.push({ day, text: `Conquista: ${name}.`, type: 'good' });
    notify?.(name);
  }
}

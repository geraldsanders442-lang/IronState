// Avanço do Observatório sem interface: usado pela tela, pelo Web Worker e pelos testes.
import { dateOf, fmtMonth } from './util.js';

const TYPE_W = { war: 4, bad: 3, good: 2, warn: 2, info: 1 };
const BIG = /Guerra!|GOLPE|REVOLUÇÃO|independência|anexa|Nasce a|esmaga/;

export function headlines(game, days = 31, n = 12) {
  const d = game.day;
  return game.s.log.filter(l => l.day > d - days && l.type !== 'decision' && !/^\[Laboratório\]/.test(l.text))
    .map((l, i) => ({ ...l, w: (TYPE_W[l.type] || 1) * 10 - i * 0.05 + (BIG.test(l.text) ? 15 : 0) }))
    .sort((a, b) => b.w - a.w).slice(0, n);
}

export function archiveMonth(game, fromDay) {
  const W = game.s.world, H = headlines(game, game.day - fromDay + 1, 10);
  (W.editions ||= []).unshift({ day: game.day, label: fmtMonth(fromDay), lines: H.map(l => ({ t: l.text, k: l.type })), meters: { ...W.meters, fams: undefined } });
  if (W.editions.length > 36) W.editions.length = 36;
}

export function advanceMonth(game) {
  const start = game.day, m0 = dateOf(game.day).m;
  for (let i = 0; i < 6 && dateOf(game.day).m === m0; i++) game.nextWeek();
  archiveMonth(game, start);
}

export const pauseSnapshot = game => {
  const W = game.s.world;
  return { wars: W.wars.length, states: (W.newStates || []).length, regimes: (W.regimeLog || []).filter(r => r.kind === 'coup' || r.kind === 'revolution').length };
};
export function pauseReasons(a, b, cfg = {}) {
  const why = [];
  if (cfg.pauseWar && b.wars > a.wars) why.push('uma nova guerra começou');
  if (cfg.pauseState && b.states > a.states) why.push('nasceu um novo Estado');
  if (cfg.pauseRegime && b.regimes > a.regimes) why.push('houve um golpe ou revolução');
  return why;
}

// kind: 'week' | 'month'; para 'month', `months` permite pular anos. Para cedo se `pause` pedir.
export function runObserver(game, { kind = 'month', months = 1, pause = null, onProgress, shouldStop } = {}) {
  let why = [];
  if (kind === 'week') {
    const a = pauseSnapshot(game); game.nextWeek();
    return { why: pause ? pauseReasons(a, pauseSnapshot(game), pause) : [], done: 1 };
  }
  let i = 0;
  while (i < months) {
    const a = pauseSnapshot(game);
    advanceMonth(game); i++;
    onProgress?.(i, months);
    if (pause) why = pauseReasons(a, pauseSnapshot(game), pause);
    if (why.length || shouldStop?.()) break;
  }
  return { why, done: i };
}

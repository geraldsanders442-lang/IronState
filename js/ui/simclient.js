// Ponte com o Web Worker da simulação. Sem worker (ou se ele falhar), roda na própria página.
import { runObserver } from '../sim/obsrun.js';

let worker = null, broken = false, seq = 0;
const waiting = new Map();

// Precisa ser chamado ANTES de prepareData: o worker recebe uma cópia dos dados crus.
export function initSimWorker(raw) {
  if (typeof Worker === 'undefined') return;
  try {
    if (globalThis.__IRON_WORKER_SRC__) worker = new Worker(URL.createObjectURL(new Blob([globalThis.__IRON_WORKER_SRC__], { type: 'text/javascript' })));
    else worker = new Worker(globalThis.__IRON_WORKER_URL__ || 'js/sim/worker.js', { type: 'module' });
    worker.onmessage = e => {
      const m = e.data, w = waiting.get(m.id); if (!w) return;
      if (m.type === 'progress') return w.onProgress?.(m.done, m.total);
      waiting.delete(m.id);
      if (m.type === 'done') w.resolve(m); else w.reject(new Error(m.message));
    };
    worker.onerror = e => { broken = true; console.warn('worker da simulação falhou', e.message); for (const w of waiting.values()) w.reject(new Error('worker indisponível')); waiting.clear(); };
    worker.postMessage({ type: 'init', raw });
  } catch (e) { console.warn('sem worker', e); worker = null; }
}

// Avança o jogo; devolve { why, done }. O estado de `game` é substituído pelo que voltar do worker.
export async function advanceGame(game, opts, { onProgress, onChron } = {}) {
  if (worker && !broken) {
    try {
      const state = game.serialize(), before = game.s;
      const m = await new Promise((resolve, reject) => {
        const id = ++seq; waiting.set(id, { resolve, reject, onProgress });
        worker.postMessage({ type: 'run', id, state, opts });
      });
      if (game.s !== before) return { why: [], done: 0, dropped: true }; // o jogador saiu ou carregou outro save
      const storage = game.storage;
      game.storage = { getItem: () => m.state, setItem: () => {}, removeItem: () => {} };
      const ok = game.load('worker'); game.storage = storage;
      if (!ok) throw new Error('estado inválido devolvido pelo worker');
      for (const [ids, text, type] of m.chron) onChron?.(ids, text, type);
      return { why: m.why, done: m.done };
    } catch (e) { console.warn(e); broken = true; }
  }
  // Reserva: na própria página, cedendo o controle entre os meses.
  if (opts.kind === 'week') return runObserver(game, opts);
  const months = opts.months || 1;
  let done = 0, why = [];
  while (done < months && !why.length) {
    why = runObserver(game, { ...opts, months: 1 }).why; done++;
    onProgress?.(done, months);
    await new Promise(r => setTimeout(r, 0));
  }
  return { why, done };
}

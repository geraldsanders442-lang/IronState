// Web Worker da simulação: recebe o estado serializado, avança o tempo e devolve o estado novo, sem travar a tela.
import { Game, prepareData } from './game.js';
import { runObserver } from './obsrun.js';

let data = null;

self.onmessage = e => {
  const m = e.data;
  try {
    if (m.type === 'init') { data = prepareData(m.raw); return; }
    if (m.type !== 'run') return;
    let state = m.state;
    const game = new Game(data, { getItem: () => state, setItem: () => {}, removeItem: () => {} });
    if (!game.load('worker')) throw new Error('não foi possível ler o estado');
    const chron = [];
    game.on('chron', (ids, text, type) => { if (chron.length < 400) chron.push([ids, text, type]); });
    const res = runObserver(game, { ...m.opts, onProgress: (done, total) => self.postMessage({ type: 'progress', id: m.id, done, total }) });
    state = null;
    self.postMessage({ type: 'done', id: m.id, state: game.serialize(), chron, ...res });
  } catch (err) {
    self.postMessage({ type: 'error', id: m.id, message: String(err?.message || err) });
  }
};

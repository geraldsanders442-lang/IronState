// Conquistas e linha do tempo da nação, com imagem para compartilhar (jogo clássico).
import { esc, num, money, toast } from './dom.js';
import { fmtDate } from '../sim/util.js';
import { ACHIEVEMENTS } from '../sim/annals.js';

export function pageLegacy(el, game) {
  const s = game.s, A = s.achv || { got: {}, line: [] };
  const got = Object.keys(A.got).length;
  el.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h2 style="margin:0">Conquistas e linha do tempo</h2><div class="row" style="gap:6px"><button class="primary small" data-lpng>⬇ Baixar imagem</button><button class="small" data-lcopy>Copiar texto</button></div></div>
    <div class="panel"><h3>Conquistas (${got} de ${ACHIEVEMENTS.length})</h3><div class="grid g3">${ACHIEVEMENTS.map(([id, n, d]) => `<div class="panel tight" style="opacity:${A.got[id] != null ? 1 : 0.5}"><b>${A.got[id] != null ? '★' : '☆'} ${esc(n)}</b><div class="small">${esc(d)}</div>${A.skip?.includes(id) ? '<div class="small muted">Já era assim no começo desta nação.</div>' : ''}${A.got[id] != null ? `<div class="small muted">${fmtDate(A.got[id])}</div>` : ''}</div>`).join('')}</div></div>
    <div class="panel"><h3>Linha do tempo de ${esc(s.nation.shortName)}</h3>${A.line.length ? [...A.line].reverse().map(x => `<div class="small" style="margin:3px 0"><span class="muted">${fmtDate(x.day)}</span> <span class="${x.type === 'good' ? 'c-good' : 'c-bad'}">●</span> ${esc(x.text)}</div>`).join('') : '<p class="small muted">Os fatos marcantes do seu governo aparecem aqui.</p>'}</div>`;

  const summary = () => [
    `${s.nation.officialName || s.nation.shortName} — ${s.nation.leader}`,
    `${fmtDate(game.day, true)} · semana ${game.week + 1}`,
    `PIB ${money(s.econ.gdp, 'US$')} · população ${num(s.econ.pop, 1)} mi · estabilidade ${num(s.st.stability, 0)}`,
    `Conquistas: ${ACHIEVEMENTS.filter(a => A.got[a[0]] != null).map(a => a[1]).join(', ') || 'nenhuma ainda'}`,
  ];
  el.querySelector('[data-lcopy]').onclick = () => {
    const text = [...summary(), '', ...A.line.map(x => `${fmtDate(x.day)} — ${x.text}`)].join('\n');
    navigator.clipboard?.writeText(text).then(() => toast('Linha do tempo copiada.', 'good'), () => toast('Não foi possível copiar.', 'bad'));
  };
  el.querySelector('[data-lpng]').onclick = () => {
    const W = 1000, items = A.line.slice(-18), H = 250 + Math.max(1, items.length) * 34;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const cut = (t, max) => { if (g.measureText(t).width <= max) return t; while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…'; };
    g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1d2b45'; g.fillRect(0, 0, W, 110);
    const [title, when, stats, ach] = summary();
    g.fillStyle = '#fff'; g.font = 'bold 34px Georgia, serif'; g.fillText(cut(title, W - 60), 30, 52);
    g.font = '18px Verdana, sans-serif'; g.fillText(cut(when, W - 60), 30, 86);
    g.fillStyle = '#222'; g.font = '18px Verdana, sans-serif'; g.fillText(cut(stats, W - 60), 30, 148);
    g.fillText(cut(ach, W - 60), 30, 182);
    g.font = '17px Verdana, sans-serif';
    items.forEach((x, i) => {
      const y = 232 + i * 34;
      g.fillStyle = x.type === 'good' ? '#2e8b3e' : '#a93226'; g.beginPath(); g.arc(38, y - 6, 6, 0, 7); g.fill();
      g.fillStyle = '#222'; g.fillText(cut(`${fmtDate(x.day)} — ${x.text}`, W - 90), 56, y);
    });
    cv.toBlob(blob => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'linha-do-tempo.png';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    });
  };
}

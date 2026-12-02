// Roda todos os testes e validadores: npm test (ou node tools/test-all.mjs [filtro]).
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { cpus } from 'node:os';
const filter = process.argv[2] || '';
const files = [...readdirSync('tests').filter(f => f.endsWith('-test.mjs')).map(f => 'tests/' + f), 'tools/validate-content.mjs', 'tools/validate-world.mjs'].filter(f => f.includes(filter));
const failed = [];
let next = 0;
const run = file => new Promise(res => {
  const t0 = Date.now();
  let out = '';
  const p = spawn(process.execPath, [file], { stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
  p.on('close', code => {
    console.log(`${code ? 'FALHOU' : 'ok    '} ${file} (${Math.round((Date.now() - t0) / 1000)} s)`);
    if (code) failed.push([file, out.split('\n').filter(l => /FAIL|Error|erro/i.test(l)).slice(0, 8).join('\n') || out.slice(-800)]);
    res();
  });
});
const jobs = Math.max(1, Math.min(4, cpus().length - 1));
await Promise.all(Array.from({ length: jobs }, async () => { while (next < files.length) await run(files[next++]); }));
for (const [f, o] of failed) console.log(`\n== ${f}\n${o}`);
console.log(failed.length ? `\n${failed.length} de ${files.length} falharam` : `\nTudo certo (${files.length} arquivos).`);
process.exit(failed.length ? 1 : 0);

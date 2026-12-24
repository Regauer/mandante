/** Auditoria do GER e dos atributos: escala, ligas, posições e coerência. Uso: npx tsx src/laboratorio/ger.ts */
import fs from 'node:fs';
import { lerPacote } from './pacote';
import { Jogo } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
const j = Jogo.novo(
  lerPacote(),
  3,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8')).find(
    (m: { id: string }) => m.id === 'equilibrado',
  ),
);
const l = Object.values(j.estado.jogadores)
  .filter((x) => x.clubeId)
  .map((x) => ({ x, o: overall(x), c: j.clube(x.clubeId!) }))
  .sort((a, b) => b.o - a.o);
console.log(
  'Top 45:',
  l
    .slice(0, 45)
    .map((k) => `${k.x.apelido} ${k.o.toFixed(0)}`)
    .join(', '),
);
for (const f of [90, 85, 80, 75, 70, 65, 60])
  process.stdout.write(`${f}+: ${l.filter((k) => k.o >= f).length}  `);
console.log();
for (const c of j.ligas().filter((c) => !c.grupo)) {
  const v = c.clubes
    .map((id) => ({ n: j.clube(id).nomeCurto, f: j.forcaElenco(id) }))
    .sort((a, b) => b.f - a.f);
  console.log(
    c.id.padEnd(6),
    'média',
    (v.reduce((a, b) => a + b.f, 0) / v.length).toFixed(1),
    '|',
    v
      .slice(0, 5)
      .map((x) => `${x.n} ${x.f.toFixed(0)}`)
      .join(', '),
    '…',
    v
      .slice(-2)
      .map((x) => `${x.n} ${x.f.toFixed(0)}`)
      .join(', '),
  );
}
const atr = Object.keys(l[0].x.atr);
for (const pos of ['GOL', 'ZAG', 'LD', 'VOL', 'MC', 'MEI', 'PE', 'ATA']) {
  const t = l.filter((k) => k.x.posicao === pos).slice(0, 60);
  console.log(
    pos,
    'GER',
    (t.reduce((a, k) => a + k.o, 0) / t.length).toFixed(0),
    atr
      .map(
        (a) =>
          `${a} ${(t.reduce((s, k) => s + (k.x.atr as Record<string, number>)[a], 0) / t.length).toFixed(0)}`,
      )
      .join(' '),
  );
}
for (const n of process.argv.slice(2)) // nomes para conferir de perto
{
  const k = l.find((q) => q.x.apelido === n || q.x.nome.includes(n));
  if (k)
    console.log(
      k.x.apelido,
      k.x.posicao,
      k.o.toFixed(0),
      'idade',
      j.idade(k.x),
      Object.entries(k.x.atr)
        .map(([a, v]) => `${a.slice(0, 6)} ${v}`)
        .join(' '),
    );
}

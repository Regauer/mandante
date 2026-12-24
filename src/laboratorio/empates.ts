/** Vitórias, empates e derrotas de um clube contra cada nível de rival, com as escalações do pacote. Uso: npx tsx src/laboratorio/empates.ts <clube> [jogos] [save copiado] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { derivarSemente } from '../nucleo/aleatoriedade/rng';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { lerPacote } from './pacote';

const modo = JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[2];
const j = process.argv[4]
  ? Jogo.carregar(fs.readFileSync(process.argv[4], 'utf8'), lerPacote(), modo)
  : Jogo.novo(lerPacote(), 5, 'Lab', modo);
const N = Number(process.argv[3] ?? 400);
const eu = Object.values(j.estado.clubes).find((c) => c.nomeCurto === process.argv[2])!;

if (process.argv[4]) {
  for (const c of Object.values(j.estado.competicoes)) {
    const p = j.partidasDoClube(eu.id).filter((x) => x.jogada && x.competicaoId === c.id);
    if (p.length) {
      console.log(
        c.nomeCurto,
        p
          .map(
            (x) =>
              `${j.clube(x.mandanteId).nomeCurto} ${x.placar!.join('-')} ${j.clube(x.visitanteId).nomeCurto}`,
          )
          .join(' | '),
      );
    }
  }
}

const rivais = [
  ...new Set(
    j.partidasDoClube(eu.id).map((p) => (p.mandanteId === eu.id ? p.visitanteId : p.mandanteId)),
  ),
]
  .map((id) => j.clube(id))
  .sort((a, b) => j.forcaElenco(b.id) - j.forcaElenco(a.id));

console.log(
  eu.nomeCurto,
  'força',
  j.forcaElenco(eu.id).toFixed(1),
  'tática',
  JSON.stringify(eu.tatica.estilo ?? 'equilibrado'),
  eu.tatica.mentalidade,
);
const tot = [0, 0, 0];
const faixa = new Map<string, number[]>();

for (const r of rivais) {
  const d = j.forcaElenco(eu.id) - j.forcaElenco(r.id);
  const k = d > 12 ? 'muito mais fraco' : d > 5 ? 'mais fraco' : d > -3 ? 'parelho' : 'mais forte';
  const f = faixa.get(k) ?? faixa.set(k, [0, 0, 0, 0, 0, 0]).get(k)!;

  for (let i = 0; i < Math.ceil(N / rivais.length); i++) {
    const casa = i % 2 === 0;
    const x = simularPartida({
      mandante: j.entradaTime(casa ? eu.id : r.id),
      visitante: j.entradaTime(casa ? r.id : eu.id),
      semente: derivarSemente(9, r.id, i),
      registrarEventos: false,
    });
    const [a, b] = casa ? x.placar : [x.placar[1], x.placar[0]];
    const q = a > b ? 0 : a === b ? 1 : 2;
    f[q]++;
    tot[q]++;
    f[3] += a;
    f[4] += b;
    f[5]++;
  }
}
const p = (v: number, n: number) => `${((v / n) * 100).toFixed(0)}%`.padStart(4);

for (const [k, f] of faixa) {
  console.log(
    k.padEnd(18),
    'vence',
    p(f[0], f[5]),
    'empata',
    p(f[1], f[5]),
    'perde',
    p(f[2], f[5]),
    ` gols ${(f[3] / f[5]).toFixed(2)} a ${(f[4] / f[5]).toFixed(2)}  (${f[5]})`,
  );
}
const T = tot[0] + tot[1] + tot[2];
console.log(
  'no total'.padEnd(18),
  'vence',
  p(tot[0], T),
  'empata',
  p(tot[1], T),
  'perde',
  p(tot[2], T),
);

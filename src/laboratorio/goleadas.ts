/**
 * Laboratório de goleadas: com que frequência saem, quem aplica e quanto a tática pesa.
 * Uso: npx tsx src/laboratorio/goleadas.ts [jogos] [semente]
 */
import fs from 'node:fs';
import { lerPacote } from './pacote';
import { Jogo } from '../aplicacao/jogo';
import { derivarSemente, criarRng } from '../nucleo/aleatoriedade/rng';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { simularRapido } from '../nucleo/motor-partidas/rapido';

const N = Number(process.argv[2] ?? 4000);
const S = Number(process.argv[3] ?? 5);

const j = Jogo.novo(
  lerPacote(),
  S,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8')).find(
    (m: { id: string }) => m.id === 'equilibrado',
  ),
);

const rng = criarRng(S);
const A = j.estado.competicoes['nac-a'].clubes;
const br = j
  .ligas()
  .filter((c) => (c.pais ?? 'BRA') === 'BRA')
  .flatMap((c) => c.clubes);
const pc = (n: number, t: number) => `${((n / Math.max(1, t)) * 100).toFixed(1)}%`;
const um = (l: string[]) => l[Math.floor(rng.next() * l.length)];
type Entrada = ReturnType<typeof j.entradaTime>;

function medir(
  nome: string,
  sortear: () => [string, string],
  rapido = false,
  mexer?: (m: Entrada, v: Entrada) => void,
) {
  let n = 0;
  let tres = 0;
  let quatro = 0;
  let cinco = 0;
  let azarao = 0;
  let cheios = 0;
  let maior = [0, 0];

  for (let i = 0; i < N; i++) {
    const [a, b] = sortear();
    if (a === b) continue;
    const m = structuredClone(j.entradaTime(a));
    const v = structuredClone(j.entradaTime(b));
    const semente = derivarSemente(S, nome, i);
    mexer?.(m, v);
    const [x, y] = (
      rapido
        ? simularRapido(m, v, semente)
        : simularPartida({ mandante: m, visitante: v, semente, registrarEventos: false })
    ).placar;
    const d = Math.abs(x - y);
    n++;
    if (d >= 3) {
      tres++;
      if ((x - y) * (j.forcaElenco(a) - j.forcaElenco(b)) < 0) azarao++;
    }
    if (d >= 4) quatro++;
    if (d >= 5) cinco++;
    if (x + y >= 6) cheios++;
    if (d > Math.abs(maior[0] - maior[1])) maior = [x, y];
  }

  console.log(
    `${nome.padEnd(38)} 3+ ${pc(tres, n)} (${pc(azarao, tres)} do mais fraco) | 4+ ${pc(quatro, n)} | 5+ ${pc(
      cinco,
      n,
    )} | 6 gols ou mais no jogo ${pc(cheios, n)} | maior ${maior.join(' x ')}`,
  );
}
medir('Série A', () => [um(A), um(A)]);
medir('Série A, simulação rápida', () => [um(A), um(A)], true);
medir('Série A x qualquer brasileiro', () => [um(A), um(br)]);
medir('Série A x qualquer, rápida', () => [um(A), um(br)], true);

/** Efeito de cada escolha tática do mandante, com os mesmos jogos e sementes. */
console.log('\nTática do mandante (mesmos jogos)');

const jogos = Array.from({ length: Math.min(N, 3000) }, () => [um(A), um(A)] as const).filter(
  ([a, b]) => a !== b,
);

const OPCOES: [string, Partial<Entrada['tatica']>][] = [
  ['tudo no meio', {}],
  ['ofensiva', { mentalidade: 'ofensiva' }],
  ['defensiva', { mentalidade: 'defensiva' }],
  ['pressão alta', { pressao: 'alta' }],
  ['pressão baixa', { pressao: 'baixa' }],
  ['linha alta', { linha: 'alta' }],
  ['linha baixa', { linha: 'baixa' }],
  ['ritmo rápido', { ritmo: 'rapido' }],
  ['ritmo lento', { ritmo: 'lento' }],
  [
    'tudo para a frente',
    { mentalidade: 'ofensiva', pressao: 'alta', linha: 'alta', ritmo: 'rapido' },
  ],
  ['retranca', { mentalidade: 'defensiva', pressao: 'baixa', linha: 'baixa', ritmo: 'lento' }],
];

for (const [nome, t] of OPCOES) {
  let v3 = 0,
    e = 0,
    gp = 0,
    gc = 0,
    gol = 0,
    sofre = 0,
    rb = 0,
    ct = 0;

  jogos.forEach(([a, b], i) => {
    const m = structuredClone(j.entradaTime(a));
    const v = structuredClone(j.entradaTime(b));
    Object.assign(m.tatica, t);
    m.reage = v.reage = undefined;
    const r = simularPartida({
      mandante: m,
      visitante: v,
      semente: derivarSemente(S, 'tatica', i),
      registrarEventos: false,
    });
    const [x, y] = r.placar;
    rb += r.estat[0].roubadasNoAtaque ?? 0;
    ct += r.estat[1].nasCostas ?? 0;
    if (x > y) v3++;
    if (x === y) e++;
    gp += x;
    gc += y;
    if (x - y >= 3) gol++;
    if (y - x >= 3) sofre++;
  });
  const n = jogos.length;

  console.log(
    `  ${nome.padEnd(20)} vence ${pc(v3, n)} empata ${pc(e, n)} perde ${pc(n - v3 - e, n)} | gols ${(
      gp / n
    ).toFixed(
      2,
    )} x ${(gc / n).toFixed(2)} | goleia ${pc(gol, n)} é goleado ${pc(sofre, n)} | roubadas ${(
      rb / n
    ).toFixed(1)} | cede nas costas ${(ct / n).toFixed(1)}`,
  );
}

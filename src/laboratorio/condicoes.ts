/** O que cada condição muda, contra o mesmo jogo em condições iguais. Uso: npx tsx src/laboratorio/condicoes.ts [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import type { Condicoes } from '../nucleo/motor-partidas/condicoes';
import { Motor } from '../nucleo/motor-partidas/motor';
import { lerPacote } from './pacote';

const N = Number(process.argv[2] ?? 500);
const j = Jogo.novo(
  lerPacote(),
  5,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
);
const ids = j.estado.competicoes['nac-a'].clubes;
const base: Condicoes = {
  chuva: 'nao',
  temperatura: 20,
  altitude: 100,
  gramado: 80,
  subiu: [0, 0],
  viagem: [0, 300],
};

const casos: [string, Partial<Condicoes> | null][] = [
  ['iguais para todos', null],
  ['chuva leve', { chuva: 'leve' }],
  ['chuva forte', { chuva: 'forte' }],
  ['chuva forte, gramado ruim', { chuva: 'forte', gramado: 25 }],
  ['gramado ruim', { gramado: 28 }],
  ['calor 34 °C', { temperatura: 34 }],
  ['altitude 2.600 m', { altitude: 2600, subiu: [0, 2500] }],
  ['altitude 3.640 m', { altitude: 3640, subiu: [0, 3540] }],
  ['viagem de 3.000 km', { viagem: [0, 3000] }],
];

console.log(
  ''.padEnd(28),
  'casa% emp% fora%  gols  chutes  longe%  passes acerto% longos  conduz driblar faltas fôlego C/V',
);

for (const [nome, m] of casos) {
  let c = 0;
  let e = 0;
  let g = 0;
  let ch = 0;
  let lo = 0;
  let pa = 0;
  let pc = 0;
  let lg = 0;
  let co = 0;
  let dr = 0;
  let fa = 0;
  const fo: [number, number] = [0, 0];

  for (let i = 0; i < N; i++) {
    const a = ids[i % ids.length];
    const b =
      ids[
        (i * 7 + 3) % ids.length === i % ids.length
          ? (i + 1) % ids.length
          : (i * 7 + 3) % ids.length
      ];
    const M = new Motor({
      mandante: j.entradaTime(a),
      visitante: j.entradaTime(b),
      semente: i + 1,
      registrarEventos: true,
      condicoes: m ? { ...base, ...m } : undefined,
    });
    const X = M as unknown as { passe(...a: unknown[]): void };
    const p = X.passe.bind(M);
    X.passe = (q, w, r, longo) => {
      if (longo) lg++;
      p(q, w, r, longo);
    };
    M.comecar();
    while (M.passo());
    const r = M.finalizar(),
      [x, y] = r.placar;
    if (x > y) {
      c++;
    } else if (x === y) e++;
    g += x + y;
    for (const t of r.estat) {
      ch += t.finalizacoes;
      pa += t.passes;
      pc += t.passesCertos;
      fa += t.faltas;
    }
    for (const v of r.eventos) {
      if (['gol', 'fora', 'defesa', 'bloqueio'].includes(v.tipo)) {
        const k = v.tipo === 'gol' || v.tipo === 'fora' ? v.lado : 1 - v.lado;
        if ((k === 0 ? v.x : 11 - v.x) <= 9 || (k === 0 ? v.x : 11 - v.x) < 9.5) lo++;
      }
      if (v.tipo === 'conducao') co++;
      if (v.tipo === 'drible') dr++;
    }
    for (const l of [0, 1] as const) {
      const q = r.participacoes.filter((z) => z.lado === l && z.minutos > 80);
      fo[l] += q.reduce((s, z) => s + z.condicaoFinal, 0) / (q.length || 1);
    }
  }
  const f = (v: number, d = 1) => v.toFixed(d).padStart(6);

  console.log(
    nome.padEnd(28),
    f((c / N) * 100),
    f((e / N) * 100),
    f((1 - (c + e) / N) * 100),
    f(g / N, 2),
    f(ch / N / 2),
    f((lo / ch) * 100),
    f(pa / N / 2, 0),
    f((pc / pa) * 100),
    f(lg / N / 2),
    f(co / N / 2),
    f(dr / N / 2),
    f(fa / N / 2),
    `${f(fo[0] / N)}/${f(fo[1] / N).trim()}`,
  );
}

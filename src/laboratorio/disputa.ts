/**
 * Laboratório de disputa: uma temporada do Brasil com os técnicos automáticos. Mede se os jogos são variados e apertados.
 * Uso: npx tsx src/laboratorio/disputa.ts [jogos] [semente] [antigo|novo] [parametro=valor ...]   ("antigo" = sem os técnicos, para comparar)
 */
import fs from 'node:fs';
import { lerPacote } from './pacote';
import { Jogo } from '../aplicacao/jogo';
import { derivarSemente } from '../nucleo/aleatoriedade/rng';
import { simularPartida, type TimeEntrada } from '../nucleo/motor-partidas/motor';
import { PARAMETROS_MOTOR } from '../nucleo/motor-partidas/parametros';
import type { Partida } from '../nucleo/entidades/tipos';

const N = Number(process.argv[2] ?? 1500);
const S = Number(process.argv[3] ?? 5);
const antigo = process.argv[4] === 'antigo';

for (const x of process.argv.slice(5)) {
  const [k, v] = x.split('=');
  (PARAMETROS_MOTOR as unknown as Record<string, number>)[k] = Number(v);
}

const j = Jogo.novo(
  lerPacote(),
  S,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8')).find(
    (m: { id: string }) => m.id === 'equilibrado',
  ),
);
const ids = j.estado.competicoes['nac-a'].clubes;

let gols = 0;
let emp = 0;
let mand = 0;
let um = 0;
let goleada = 0;
let viradas = 0;
let tarde = 0;
let zero = 0;
let fav = 0;
let nf = 0;

const forma = new Map<string, Set<string>>();
const xi = new Map<string, Set<string>>();

for (let i = 0; i < N; i++) {
  const a = ids[i % 20];
  const b = ids[((i % 20) + 1 + (Math.floor(i / 20) % 19)) % 20];

  const p = {
    id: `lab${i}`,
    competicaoId: 'nac-a',
    rodada: 10,
    dia: j.estado.dia,
    mandanteId: a,
    visitanteId: b,
    jogada: false,
  } as Partida;
  const [m, v] = [a, b].map((c) => (antigo ? j.entradaTime(c) : j.entradaTime(c, p))) as [
    TimeEntrada,
    TimeEntrada,
  ];

  for (const t of [m, v]) {
    (forma.get(t.clubeId) ?? forma.set(t.clubeId, new Set()).get(t.clubeId)!).add(
      t.tatica.formacao,
    );
    (xi.get(t.clubeId) ?? xi.set(t.clubeId, new Set()).get(t.clubeId)!).add(
      t.titulares
        .map((x) => x.jogador.id)
        .sort()
        .join(),
    );
  }

  const r = simularPartida({
    mandante: m,
    visitante: v,
    semente: derivarSemente(S, 'd', i),
    registrarEventos: false,
  });
  const [x, y] = r.placar;
  const d = Math.abs(x - y);
  gols += x + y;
  if (x === y) emp++;
  if (x > y) mand++;
  if (d === 1) um++;
  if (d >= 4) goleada++;
  if (x + y === 0) zero++;
  let s = 0,
    min = 0,
    max = 0;

  for (const g of r.gols) {
    s += g.clubeId === a ? 1 : -1;
    min = Math.min(min, s);
    max = Math.max(max, s);
    if (g.minuto >= 76) tarde++;
  }
  if ((x > y && min < 0) || (y > x && max > 0)) viradas++;
  const df = j.forcaElenco(a) - j.forcaElenco(b);

  if (Math.abs(df) >= 5) {
    nf++;
    if (Math.sign(x - y) === Math.sign(df)) fav++;
  }
}

const pc = (n: number, t = N) => `${((n / t) * 100).toFixed(1)}%`;
const med = (m: Map<string, Set<string>>) =>
  ([...m.values()].reduce((a, s) => a + s.size, 0) / m.size).toFixed(1);

console.log(
  `${antigo ? 'ANTES ' : `DEPOIS ${process.argv.slice(5).join(' ')}`} gols ${(gols / N).toFixed(2)} | mandante ${pc(
    mand,
  )} | empates ${pc(emp)} | 0x0 ${pc(zero)} | 1 gol de diferença ${pc(um)} | 4+ de diferença ${pc(goleada)} | viradas ${pc(
    viradas,
  )} | gols após 75' ${pc(tarde, gols)} | favorito vence ${pc(fav, nf)} | formações por clube ${med(forma)} | escalações por clube ${med(
    xi,
  )}`,
);

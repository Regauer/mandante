/**
 * Laboratório de domínio: quanto o mais forte vence conforme a diferença de nível, e quem faz os gols.
 * Uso: npx tsx src/laboratorio/dominio.ts [jogos] [semente] [parametro=valor ...]
 */
import fs from 'node:fs';
import { lerPacote } from './pacote';
import { Jogo } from '../aplicacao/jogo';
import { derivarSemente, criarRng } from '../nucleo/aleatoriedade/rng';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { simularRapido } from '../nucleo/motor-partidas/rapido';
import { PARAMETROS_MOTOR } from '../nucleo/motor-partidas/parametros';

const N = Number(process.argv[2] ?? 3000),
  S = Number(process.argv[3] ?? 5);
for (const x of process.argv.slice(4)) {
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
const rng = criarRng(S),
  A = j.estado.competicoes['nac-a'].clubes,
  ligas = j.ligas(),
  br = ligas.filter((c) => (c.pais ?? 'BRA') === 'BRA').flatMap((c) => c.clubes),
  fora = ['eng-1', 'esp-1', 'ita-1', 'ger-1', 'fra-1'].map((l) => j.estado.competicoes[l].clubes);
const forca = new Map([...br, ...fora.flat()].map((c) => [c, j.forcaElenco(c)]));
const pc = (n: number, t: number) => `${((n / Math.max(1, t)) * 100).toFixed(0)}%`;
function medir(
  nome: string,
  sortear: () => [string, string],
  simular: typeof simularPartida | 'rapido',
) {
  const f = new Map<number, number[]>(),
    pos: Record<string, number> = {},
    porClube = new Map<string, { jogos: number; gols: number; j: Map<string, number> }>();
  let total = 0;
  for (let i = 0; i < N; i++) {
    const [a, b] = sortear();
    if (a === b) continue;
    const m = j.entradaTime(a),
      v = j.entradaTime(b),
      s = derivarSemente(S, nome, i);
    const r =
      simular === 'rapido'
        ? simularRapido(m, v, s)
        : simular({ mandante: m, visitante: v, semente: s, registrarEventos: false });
    const d = forca.get(a)! - forca.get(b)!,
      k = Math.min(24, Math.floor(Math.abs(d) / 4) * 4),
      x = f.get(k) ?? f.set(k, [0, 0, 0, 0, 0]).get(k)!,
      saldo = (r.placar[0] - r.placar[1]) * (d >= 0 ? 1 : -1);
    x[saldo > 0 ? 0 : saldo === 0 ? 1 : 2]++;
    x[3]++;
    x[4] += saldo;
    for (const [c] of [[a], [b]])
      (porClube.get(c) ?? porClube.set(c, { jogos: 0, gols: 0, j: new Map() }).get(c)!).jogos++;
    for (const g of r.gols) {
      const c = porClube.get(g.clubeId)!;
      c.gols++;
      c.j.set(g.jogadorId, (c.j.get(g.jogadorId) ?? 0) + 1);
      total++;
      const p = j.estado.jogadores[g.jogadorId].posicao;
      pos[p] = (pos[p] ?? 0) + 1;
    }
  }
  console.log(`\n${nome}`);
  for (const [k, x] of [...f].sort((a, b) => a[0] - b[0]))
    console.log(
      `  diferença ${String(k).padStart(2)}+  mais forte vence ${pc(x[0], x[3])} empata ${pc(x[1], x[3])} perde ${pc(x[2], x[3])}  saldo ${(x[4] / x[3]).toFixed(2)}  (${x[3]} jogos)`,
    );
  const cs = [...porClube.values()].filter((c) => c.jogos >= 40),
    topo = cs.map((c) => {
      const g = Math.max(...c.j.values());
      return { p: g / c.gols, m: g / c.jogos };
    });
  console.log(
    `  gols por posição ${Object.entries(pos)
      .sort((a, b) => b[1] - a[1])
      .map(([p, n]) => `${p} ${pc(n, total)}`)
      .join(' ')} | artilheiro do time faz ${pc(
      topo.reduce((s, t) => s + t.p, 0),
      topo.length,
    )} dos gols (máx ${pc(Math.max(...topo.map((t) => t.p)), 1)}), melhor média ${Math.max(...topo.map((t) => t.m)).toFixed(2)} por jogo`,
  );
}
const um = (l: string[]) => l[Math.floor(rng.next() * l.length)];
medir('Série A contra Série A (motor completo)', () => [um(A), um(A)], simularPartida);
medir(
  'Série A contra qualquer brasileiro (motor completo)',
  () => (rng.chance(0.5) ? [um(A), um(br)] : [um(br), um(A)]),
  simularPartida,
);
medir(
  'Ligas da Europa (simulação rápida)',
  () => {
    const l = um(fora as unknown as string[]) as unknown as string[];
    return [um(l), um(l)];
  },
  'rapido',
);

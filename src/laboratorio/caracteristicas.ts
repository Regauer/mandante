/** Quanto cada característica muda um time: o mesmo elenco com e sem ela, contra ele mesmo. Uso: npx tsx src/laboratorio/caracteristicas.ts [jogos] */
import pacote from '../../dados/universos/inventado/universo.json';
import modos from '../../dados/modos.json';
import { Jogo } from '../aplicacao/jogo';
import { CARACTERISTICAS, type Caracteristica } from '../nucleo/entidades/caracteristicas';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { Posicao } from '../nucleo/entidades/tipos';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { escalar } from '../nucleo/tatica/escalacao';

const N = Number(process.argv[2] ?? 2000);
const jogo = Jogo.novo(pacote as unknown as PacoteUniverso, 5, 'Lab', modos[2] as ModoJogo);
const clubes = jogo
  .ligas()
  .find((c) => c.id === 'nac-a')!
  .clubes.slice(4, 14);

const medir = (c: Caracteristica | null) => {
  let v = 0,
    e = 0,
    gp = 0,
    gc = 0;

  for (let i = 0; i < N; i++) {
    const id = clubes[i % clubes.length];
    const tatica = { ...jogo.clube(id).tatica, capitao: null };
    const { titulares } = escalar(jogo.elenco(id), tatica);
    const time = (com: boolean, s: string) =>
      titulares.map((t) => ({
        ...t,
        jogador: {
          ...t.jogador,
          id: t.jogador.id + s,
          caracteristicas:
            com &&
            c &&
            (CARACTERISTICAS[c].posicoes as readonly Posicao[]).includes(t.jogador.posicao)
              ? [c]
              : [],
        },
      }));
    const casa = i % 2 === 0;
    const a = { clubeId: 'a', tatica, titulares: time(casa, 'a'), banco: [] };
    const b = { clubeId: 'b', tatica, titulares: time(!casa, 'b'), banco: [] };
    const r = simularPartida({
      mandante: a,
      visitante: b,
      semente: 1000 + (i >> 1),
      registrarEventos: false,
      neutro: true,
    } as Parameters<typeof simularPartida>[0]);
    const m = casa ? r.placar[0] : r.placar[1];
    const d = casa ? r.placar[1] : r.placar[0];
    gp += m;
    gc += d;
    if (m > d) {
      v++;
    } else if (m === d) e++;
  }
  return { v: v / N, e: e / N, gp: gp / N, gc: gc / N };
};

console.log(
  'característica (em todos os titulares da posição)'.padEnd(52),
  'vence  perde  gols+  gols-  saldo',
);

for (const c of [null, ...Object.keys(CARACTERISTICAS)] as (Caracteristica | null)[]) {
  const r = medir(c);

  console.log(
    (c ?? 'nenhuma').padEnd(52),
    (r.v * 100).toFixed(1).padStart(5),
    ((1 - r.v - r.e) * 100).toFixed(1).padStart(6),
    r.gp.toFixed(2).padStart(6),
    r.gc.toFixed(2).padStart(6),
    (r.gp - r.gc).toFixed(2).padStart(6),
  );
}

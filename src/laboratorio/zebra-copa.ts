/** Chance de o favorito cair em jogo único de copa, com pênaltis no empate. Uso: npx tsx src/laboratorio/zebra-copa.ts <favorito> <rival> [jogos] [save copiado] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import { disputaPenaltis } from '../nucleo/competicoes/copa';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { lerPacote } from './pacote';

const modo = JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[2];
const j = process.argv[5]
  ? Jogo.carregar(fs.readFileSync(process.argv[5], 'utf8'), lerPacote(), modo)
  : Jogo.novo(lerPacote(), 5, 'Lab', modo);
const N = Number(process.argv[4] ?? 1500);
const c = (n: string) => Object.values(j.estado.clubes).find((x) => x.nomeCurto === n)!;
const a = c(process.argv[2]);
const b = c(process.argv[3]);

const forca = (id: string) => {
  const l = j.elenco(id);
  const k = l
    .map((x) => (x.atr.finalizacao + x.atr.compostura + x.atr.bolasParadas) / 3)
    .sort((x, y) => y - x)
    .slice(0, 5);
  const g = l
    .filter((x) => x.posicao === 'GOL')
    .map((x) => (x.atr.defesaPenaltis + x.atr.reflexos) / 2)
    .sort((x, y) => y - x)[0];
  return [k.reduce((s, x) => s + x, 0) / 5, g] as const;
};
const [ca, ga] = forca(a.id);
const [cb, gb] = forca(b.id);

for (const casa of [false, true]) {
  let v = 0,
    e = 0,
    d = 0,
    pen = 0;

  for (let i = 0; i < N; i++) {
    const r = simularPartida({
      mandante: j.entradaTime(casa ? a.id : b.id),
      visitante: j.entradaTime(casa ? b.id : a.id),
      semente: derivarSemente(21, 'zc', i + (casa ? 1e6 : 0)),
      registrarEventos: false,
    });
    const [x, y] = casa ? r.placar : [r.placar[1], r.placar[0]];
    if (x > y) {
      v++;
    } else if (x < y) {
      d++;
    } else {
      e++;
      const p = disputaPenaltis(criarRng(derivarSemente(22, 'p', i)), ca, ga, cb, gb);
      if (p[0] < p[1]) pen++;
    }
  }
  const q = (n: number, m = N) => `${((n / m) * 100).toFixed(1)}%`;

  console.log(
    `${a.nomeCurto} ${j.forcaElenco(a.id).toFixed(0)} ${casa ? 'em casa' : 'fora'} x ${b.nomeCurto} ${j
      .forcaElenco(b.id)
      .toFixed(
        0,
      )}: vence ${q(v)}, empata ${q(e)}, perde ${q(d)} | cai nos pênaltis ${q(pen, Math.max(1, e))} dos empates | ELIMINADO ${q(
      d + pen,
    )}`,
  );
}

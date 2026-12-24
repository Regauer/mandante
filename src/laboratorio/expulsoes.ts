/** Em que minuto saem os cartões. Uso: npx tsx src/laboratorio/expulsoes.ts [jogos] [semente] */
import { Motor } from '../nucleo/motor-partidas/motor';
import { escalar } from '../nucleo/tatica/escalacao';
import { contextoLab, montarTimes } from './partidas';

const N = Number(process.argv[2] ?? 1500);
const S = Number(process.argv[3] ?? 0);
const T = montarTimes(contextoLab(7), 6, 55, 80);
const E = T.map((x) => escalar(x.elenco, x.clube.tatica, 9));
const v = [0, 0, 0, 0, 0];
const a = [0, 0, 0, 0, 0];
const k = (m: number) => (m <= 15 ? 0 : m <= 30 ? 1 : m <= 45 ? 2 : m <= 75 ? 3 : 4);

for (let n = 0; n < N; n++) {
  const c = n % 6;
  const f = (n * 5 + 1) % 6 === c ? (c + 1) % 6 : (n * 5 + 1) % 6;
  const m = new Motor({
    mandante: { clubeId: 'a', tatica: T[c].clube.tatica, titulares: E[c].titulares, banco: [] },
    visitante: { clubeId: 'b', tatica: T[f].clube.tatica, titulares: E[f].titulares, banco: [] },
    semente: S + n * 31 + 7,
    registrarEventos: true,
  } as never);
  m.comecar();
  while (m.passo());

  for (const e of m.listaEventos) {
    if (e.tipo === 'vermelho') {
      v[k(e.min)]++;
    } else if (e.tipo === 'amarelo') a[k(e.min)]++;
  }
}

const s = (l: number[]) => l.reduce((x, y) => x + y, 0);
const p = (l: number[]) => l.map((x) => `${((x / s(l)) * 100).toFixed(0)}%`.padStart(5)).join('');

console.log(
  JSON.stringify({ v, a, N }),
  '\n             0-15 15-30 30-45 45-75 75+\nvermelhos ',
  p(v),
  ` ${(s(v) / N).toFixed(2)} por jogo\namarelos  `,
  p(a),
  ` ${(s(a) / N).toFixed(2)} por jogo`,
);

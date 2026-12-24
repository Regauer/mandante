/** Amontoado e time parado: gente demais junta, todos dentro da área, bola presa, ninguém se mexendo; e perdas bobas. A mesma conta no jogo real. Uso: npx tsx src/laboratorio/amontoado.ts <pasta csv> [jogos] */
import { lerReal, rodarNossa, type P, type Quadro } from './partida-real';

const HZ = 5;
const CX = 105;
const d2 = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
const q = (l: number[], p: number) =>
  [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * p)] ?? NaN;
const pc = (l: boolean[]) => (l.filter(Boolean).length / (l.length || 1)) * 100;

function conta(partes: Quadro[][], pe: number): [string, number][] {
  const junta: number[] = [];
  const area: number[] = [];
  const linha: number[] = [];
  const meio: number[] = [];
  const parado: boolean[] = [];
  const frente: number[] = [];
  let presa = 0,
    maior = 0,
    n = 0;

  for (const l of partes) {
    let t = -1,
      desde = 0,
      preso = 0;
    for (let k = 5; k < l.length; k++) {
      const c = l[k];
      if (!c.b || c.corte || c.t[0].length < 10 || c.t[1].length < 10) {
        t = -1;
        preso = 0;
        continue;
      }
      n++;
      let m = pe,
        s = -1;
      c.t.forEach((w, i) =>
        w.forEach((p) => {
          const z = d2(p, c.b!);
          if (z < m) {
            m = z;
            s = i;
          }
        }),
      );
      if (c.d) s = c.d.l;
      if (s >= 0 && s !== t) {
        t = s;
        desde = k;
      }
      const todos = [...c.t[0].slice(1), ...c.t[1].slice(1)];
      junta.push(Math.max(...todos.map((p) => todos.filter((o) => d2(o, p) < 7).length)));
      const a = l[k - 5];
      if (a?.b && !a.corte && a.t[0].length === c.t[0].length && a.t[1].length === c.t[1].length) {
        const v = [0, 1].flatMap((i) => c.t[i].slice(1).map((p, z) => d2(p, a.t[i][z + 1])));
        parado.push(v.reduce((x, y) => x + y, 0) / v.length < 0.55);
        preso = d2(c.b, a.b) < 0.7 ? preso + 1 / HZ : 0;
        maior = Math.max(maior, preso);
        if (preso > 3) presa++;
      }
      if (t < 0 || k - desde < 5) continue;
      const X = (p: P) => (t ? p.x : CX - p.x),
        b = X(c.b);
      if (b > 28) continue;
      const df = c.t[1 - t].slice(1),
        xs = df.map(X).sort((x, y) => x - y);
      area.push(df.filter((p) => X(p) < 16.5 && Math.abs(p.y - 34) < 20).length);
      linha.push((xs[0] + xs[1] + xs[2] + xs[3]) / 4);
      meio.push((xs[4] + xs[5] + xs[6] + (xs[7] ?? xs[6])) / 4);
      frente.push(xs.at(-1)!);
    }
  }

  return [
    ['Maior grupo num círculo de 7 m, mediana', q(junta, 0.5)],
    ['Maior grupo num círculo de 7 m, p95', q(junta, 0.95)],
    ['7 ou mais no mesmo círculo (% do tempo)', pc(junta.map((x) => x >= 7))],
    ['Bola perto da área: defensores dentro dela, mediana', q(area, 0.5)],
    ['Idem, p90', q(area, 0.9)],
    ['Idem, 8 ou mais (% do tempo)', pc(area.map((x) => x >= 8))],
    ['Última linha a (m do gol)', q(linha, 0.5)],
    ['Meio a (m do gol)', q(meio, 0.5)],
    ['Mais adiantado a (m do gol)', q(frente, 0.5)],
    ['Todos quase parados (% do tempo)', pc(parado)],
    ['Bola presa há mais de 3 s (% do tempo)', (presa / (n || 1)) * 100],
    ['Maior tempo de bola presa (s)', maior],
  ];
}

const R = conta(lerReal(process.argv[2]), 1.6);
const N = conta(rodarNossa(Number(process.argv[3] ?? 4)), 2.3);
console.log(''.padEnd(54), '   real   nossa');
R.forEach(([k, v], i) =>
  console.log(k.padEnd(54), v.toFixed(1).padStart(7), N[i][1].toFixed(1).padStart(7)),
);

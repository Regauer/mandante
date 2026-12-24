/** Largura e deslize da última linha: os quatro de trás, do lado da bola ao lado oposto, e quem sobra livre longe dela. Real × nossa. Uso: npx tsx src/laboratorio/zaga.ts <pasta com os csv> [jogos] */
import { lerReal, rodarNossa, type P, type Quadro } from './partida-real';
const M = 34,
  d2 = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);

function conta(partes: Quadro[][], pe: number) {
  const r = new Map<
    string,
    { n: number; y: number[]; um: number; livre: number; area: number; na: number; prof: number }
  >();

  for (const l of partes) {
    let t = -1,
      desde = 0;
    l.forEach((c, k) => {
      if (!c.b || c.corte) {
        t = -1;
        return;
      }
      let m = pe,
        q = -1;
      c.t.forEach((w, s) =>
        w.forEach((p) => {
          const z = d2(p, c.b!);
          if (z < m) {
            m = z;
            q = s;
          }
        }),
      );
      if (q >= 0 && q !== t) {
        t = q;
        desde = k;
      }
      if (t < 0 || k - desde < 10 || c.t[0].length < 11 || c.t[1].length < 11) return;
      const gx = t === 0 ? 105 : 0;
      const X = (p: P) => Math.abs(p.x - gx);
      const s = c.b.y > M ? 1 : -1;
      const Y = (p: P) => (p.y - M) * s;
      const at = c.t[t].slice(1, 11);
      const df = c.t[1 - t].slice(1, 11);
      const b = X(c.b);
      const lado = Math.abs(c.b.y - M);
      const h = `${b < 20 ? '00-20' : b < 35 ? '20-35' : b < 55 ? '35-55' : '55+  '} ${
        lado < 10 ? 'meio ' : lado < 22 ? 'entre' : 'ponta'
      }`;
      const w =
        r.get(h) ??
        r.set(h, { n: 0, y: [0, 0, 0, 0], um: 0, livre: 0, area: 0, na: 0, prof: 0 }).get(h)!;
      w.n++;
      const z = [...df].sort((x, y) => X(x) - X(y)).slice(0, 4);
      const ys = z.map(Y).sort((x, y) => y - x);
      ys.forEach((v, i) => {
        w.y[i] += v;
      });
      if (ys[3] > -2) w.um++;
      w.prof += Math.max(...z.map(X)) - Math.min(...z.map(X));
      const longe = [...at].filter((p) => X(p) < b + 15).sort((x, y) => Y(x) - Y(y))[0];
      if (longe) w.livre += Math.min(...df.map((o) => d2(o, longe)));
      const na = at.filter((p) => X(p) < 18 && Math.abs(p.y - M) < 14 && d2(p, c.b!) > 2);
      for (const p of na) {
        w.na++;
        w.area += Math.min(...df.map((o) => d2(o, p)));
      }
    });
  }
  return r;
}

const R = conta(lerReal(process.argv[2]), 1.6);
const N = conta(rodarNossa(Number(process.argv[3] ?? 3)), 2.3);
const f = (v: number) => v.toFixed(0).padStart(4);

console.log(
  'bola (m do gol, faixa)   os 4 de trás em y: + lado da bola | toda de um lado | profundidade | mais aberto do lado oposto tem marcador a | atacante na área tem marcador a',
);

for (const k of [...R.keys()].sort()) {
  for (const [n, m] of [
    ['real ', R],
    ['nossa', N],
  ] as const) {
    const w = m.get(k);
    if (w) {
      console.log(
        k,
        n,
        w.y.map((v) => f(v / w.n)).join(''),
        `  ${f((w.um / w.n) * 100)}%  ${f(w.prof / w.n)} m  ${(w.livre / w.n).toFixed(1).padStart(5)} m ${
          w.na ? (w.area / w.na).toFixed(1).padStart(6) : '     -'
        } m   n ${w.n}`,
      );
    }
  }
}

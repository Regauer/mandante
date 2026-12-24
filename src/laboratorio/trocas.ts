/** Trocas de bola: a mesma conta no jogo real e no nosso. Passe por cima de adversário, para marcado, devolução, perda de presente, bola que troca de dono de longe. Uso: npx tsx src/laboratorio/trocas.ts <pasta csv> [jogos] */
import { lerReal, rodarNossa, type P, type Quadro } from './partida-real';

const HZ = 5;
const CX = 105;
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
const q = (l: number[], p: number) =>
  [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * p)] ?? NaN;
const pc = (l: boolean[]) => (l.filter(Boolean).length / (l.length || 1)) * 100;

interface D {
  l: number;
  i: number;
}

function trocas(partes: Quadro[][], pe: number): [string, number][] {
  const volta: boolean[] = [];
  const curto: boolean[] = [];
  const marcado: boolean[] = [];
  const porCima: boolean[] = [];
  const rapido: boolean[] = [];
  const tras: boolean[] = [];
  const trasDef: boolean[] = [];
  const perdaLonge: boolean[] = [];
  const perdaSozinho: boolean[] = [];
  const perdaMeta: number[] = [];
  const livreMais: boolean[] = [];
  const recebeP: number[] = [];
  const passes: number[] = [];
  const progresso: number[] = [];
  const giraLado: boolean[] = [];
  let perdas = 0,
    comp = 0,
    viva = 0;

  for (const l of partes) {
    let d: D | null = null;
    let desde = 0;
    let ult = 0;
    let ant: D | null = null;
    let seq = 0;
    for (let k = 1; k < l.length; k++) {
      const c = l[k];
      if (!c.b || c.corte || c.t[0].length < 11 || c.t[1].length < 11) {
        d = null;
        ant = null;
        seq = 0;
        continue;
      }
      viva++;
      let m = pe,
        n: D | null = null;
      c.t.forEach((w, s) =>
        w.forEach((p, i) => {
          const z = dist(p, c.b!);
          if (z < m) {
            m = z;
            n = { l: s, i };
          }
        }),
      );
      const N = c.d !== undefined ? c.d : (n as D | null);
      if (!N) continue;
      if (d && (d.l !== N.l || d.i !== N.i)) {
        const a = l[ult];
        const pa = a.t[d.l][d.i];
        const pb = c.t[N.l][N.i];
        const g = dist(pa, pb);
        const dir = d.l ? -1 : 1;
        const casa = d.l ? CX - pa.x : pa.x;
        if (N.l === d.l && g > 3) {
          comp++;
          seq++;
          passes.push(g);
          volta.push(!!ant && ant.l === N.l && ant.i === N.i);
          curto.push(g < 6);
          rapido.push((ult - desde) / HZ < 0.5);
          const riv = c.t[1 - N.l].slice(1);
          const mk = Math.min(...riv.map((o) => dist(o, pb)));
          recebeP.push(mk);
          marcado.push(mk < 2);
          (casa < 40 ? trasDef : tras).push((pb.x - pa.x) * dir < -2);
          progresso.push((pb.x - pa.x) * dir);
          giraLado.push(Math.abs(pb.y - pa.y) > 20);
          // adversário a menos de 1 m do caminho (fora das pontas) quando a bola passou por ele
          let perto = 99;
          for (let h = ult + 1; h < k; h++) {
            const b = l[h]?.b;
            if (!b || (l[h].z ?? 0) > 1.3 || dist(b, pa) < 2.5 || dist(b, pb) < 2.5) continue;
            for (const o of l[h].t[1 - d.l]) {
              perto = Math.min(perto, dist(o, b));
            }
          }
          if (g > 7) porCima.push(perto < 1);
          const outros = a.t[d.l].slice(1).filter((_, i) => i + 1 !== d!.i);
          const sol = (p: P) => Math.min(...a.t[1 - d!.l].slice(1).map((o) => dist(o, p)));
          if (N.i) livreMais.push(sol(a.t[N.l][N.i]) < q(outros.map(sol), 0.35));
          ant = { ...d };
        } else if (N.l !== d.l) {
          perdas++;
          const mk = Math.min(...a.t[1 - d.l].map((o) => dist(o, pa)));
          perdaLonge.push(g > 6);
          perdaSozinho.push(mk > 5);
          if (g > 6) {
            const alvo = Math.min(...c.t[d.l].map((o) => dist(o, pb)));
            perdaMeta.push(alvo);
          }
          ant = null;
          seq = 0;
        }
        desde = k;
      } else if (!d) desde = k;
      d = N;
      ult = k;
    }
  }
  const min = viva / HZ / 60;

  return [
    ['Passes certos por minuto rolando', comp / min],
    ['Perdas por minuto rolando', perdas / min],
    ['Passe: metros, mediana', q(passes, 0.5)],
    ['Passe curtíssimo, até 6 m (%)', pc(curto)],
    ['Solta em menos de meio segundo (%)', pc(rapido)],
    ['Devolve para quem passou (%)', pc(volta)],
    ['Recebe com marcador a menos de 2 m (%)', pc(marcado)],
    ['Passa para um dos mais marcados (%)', pc(livreMais)],
    ['Bola passa a menos de 1 m de rival, sem corte (%)', pc(porCima)],
    ['Para trás na própria defesa (%)', pc(trasDef)],
    ['Para trás no resto do campo (%)', pc(tras)],
    ['Metros ganhos por passe, mediana', q(progresso, 0.5)],
    ['Vira de lado, mais de 20 m (%)', pc(giraLado)],
    ['Perda por passe longe do rival, 6 m+ (%)', pc(perdaLonge)],
    ['Perda sem ninguém apertando, 5 m+ (%)', pc(perdaSozinho)],
    ['Passe perdido: companheiro mais perto a (m)', q(perdaMeta, 0.5)],
  ];
}

const R = trocas(lerReal(process.argv[2]), 1.6);
const N = trocas(rodarNossa(Number(process.argv[3] ?? 3)), 2.3);
console.log(''.padEnd(52), '   real   nossa');
R.forEach(([n, v], i) =>
  console.log(n.padEnd(52), v.toFixed(1).padStart(7), N[i][1].toFixed(1).padStart(7)),
);

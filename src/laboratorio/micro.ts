/**
 * Micromovimentos medidos na partida real e na nossa, com a mesma conta: como se recebe, como se marca, como se aborda e quem se mexe depois do passe.
 * Uso: npx tsx src/laboratorio/micro.ts <pasta com os csv da Metrica> [jogos nossos]
 */
import { lerReal, rodarNossa, type P, type Quadro } from './partida-real';
const HZ = 5,
  CX = 105,
  med = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1),
  q = (l: number[], p: number) =>
    [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * p)] ?? NaN,
  dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y),
  pc = (l: boolean[]) => (l.filter(Boolean).length / (l.length || 1)) * 100;

export function micro(partes: Quadro[][], pe: number): [string, number][] {
  const recV: number[] = [],
    recVem: boolean[] = [],
    dupla: boolean[] = [],
    ganho: number[] = [],
    freia: number[] = [],
    passador: number[] = [],
    passaFrente: boolean[] = [],
    aborda: Record<string, number[]> = { longe: [], medio: [], perto: [] },
    dentro: boolean[] = [],
    linha: number[] = [],
    apoio1: number[] = [],
    apoio2: number[] = [],
    angulo: number[] = [],
    conduz: number[] = [],
    giro: boolean[] = [],
    marca: number[] = [],
    golLado: boolean[] = [],
    pressa: number[] = [],
    solta: number[] = [];
  const longeD: boolean[] = [],
    buraco: number[] = [],
    seguido: boolean[] = [],
    colados: boolean[] = [],
    voltam: number[] = [],
    frenteAperta: boolean[] = [],
    travado: boolean[] = [],
    recuaDoDrible: number[] = [];
  let parado = 0;
  let corridas = 0,
    corridasDef = 0,
    posseS = 0;
  const compr: number[] = [],
    infiltra: number[] = [];
  for (const l of partes) {
    let d: { l: number; i: number } | null = null,
      desde = 0,
      ult = -99;
    const corre = new Map<number, number>();
    const vel = (k: number, s: number, i: number): P | null => {
        const a = l[k - 1]?.t[s]?.[i],
          b = l[k]?.t[s]?.[i];
        if (!a || !b || l[k].corte) return null;
        const v = { x: (b.x - a.x) * HZ, y: (b.y - a.y) * HZ };
        return Math.hypot(v.x, v.y) > 11 ? null : v;
      },
      m = (v: P | null) => (v ? Math.hypot(v.x, v.y) : NaN);
    for (let k = 12; k < l.length - 12; k++) {
      const c = l[k];
      if (!c.b || c.corte || c.t[0].length < 11 || c.t[1].length < 11) {
        d = null;
        continue;
      }
      let z = pe,
        n: { l: number; i: number } | null = null;
      c.t.forEach((w, s) =>
        w.forEach((p, i) => {
          const e = dist(p, c.b!);
          if (e < z) {
            z = e;
            n = { l: s, i };
          }
        }),
      );
      const N = n as { l: number; i: number } | null;
      if (N && (!d || d.l !== N.l || d.i !== N.i)) {
        if (d && d.l === N.l && k - ult >= 3 && N.i && d.i) {
          // passe recebido
          const s = N.l,
            i = N.i,
            dir = s ? -1 : 1,
            v1 = vel(k - 3, s, i),
            v0 = vel(k - 9, s, i),
            aqui = c.t[s][i],
            bola = l[k - 5]?.b;
          if (v1 && bola) {
            recV.push(m(v1));
            const g = dist(l[k - 5].t[s][i], bola) || 1,
              ux = (bola.x - l[k - 5].t[s][i].x) / g,
              uy = (bola.y - l[k - 5].t[s][i].y) / g,
              vem = v1.x * ux + v1.y * uy;
            recVem.push(vem > 0.6);
            const max = Math.max(...[2, 3, 4, 5, 6].map((h) => m(vel(k - h, s, i)) || 0)),
              at = m(vel(k + 1, s, i));
            if (max > 2.5 && Number.isFinite(at)) freia.push(at / max);
            if (v0 && m(v0) > 1.2 && m(v1) > 1.2)
              dupla.push((v0.x * v1.x + v0.y * v1.y) / (m(v0) * m(v1)) < 0.2);
            const mk = (h: number) =>
              Math.min(...l[h].t[1 - s].slice(1).map((o) => dist(o, l[h].t[s][i])));
            ganho.push(mk(k) - mk(k - 8));
            const f = l[k + 6]?.t[s][i];
            if (f) giro.push((f.x - aqui.x) * dir > 1.2);
          }
          const quem = d as { l: number; i: number },
            pv = [1, 3, 5, 7].map((h) => vel(ult + h, quem.l, quem.i)).filter((v): v is P => !!v);
          if (pv.length) {
            const dr = d.l ? -1 : 1;
            passador.push(med(pv.map((v) => m(v))));
            passaFrente.push(med(pv.map((v) => v.x * dr)) > 1.8);
          }
          solta.push((ult - desde) / HZ);
        }
        d = N;
        desde = k;
      }
      if (N) ult = k;
      if (!d || !N) continue;
      const s = d.l,
        dir = s ? -1 : 1,
        port = c.t[s][d.i],
        gol: P = { x: s ? 0 : CX, y: 34 };
      posseS += 1 / HZ;
      // quem aborda o portador
      const def = c.t[1 - s]
          .map((p, i) => ({ p, i, e: dist(p, port) }))
          .slice(1)
          .sort((a, b) => a.e - b.e),
        um = def[0],
        v = vel(k, 1 - s, um.i);
      if (v) {
        const g = um.e || 1,
          chega = (v.x * (port.x - um.p.x) + v.y * (port.y - um.p.y)) / g;
        if (um.e < 9) longeD.push(chega < -1.2);
        if (um.e < 16)
          (um.e > 7 ? aborda.longe : um.e > 3.5 ? aborda.medio : aborda.perto).push(chega);
        if (um.e < 6) {
          golLado.push(dist(um.p, gol) < dist(port, gol));
          const w = (port.y - 34) * (um.p.y - port.y);
          if (Math.abs(port.y - 34) > 10) dentro.push(w < 0);
        }
      }
      pressa.push(um.e);
      {
        const vp = vel(k, s, d.i);
        if (vp && m(vp) < 0.7) parado += 1 / HZ;
        else {
          if (parado) travado.push(parado > 3);
          parado = 0;
        }
        if (vp && vp.x * dir > 3 && um.e < 9 && um.e > 3) recuaDoDrible.push(v ? v.x * dir : 0);
      }
      if (k % 5) continue;
      {
        const X = (p: P) => (s ? CX - p.x : p.x),
          z4 = c.t[1 - s]
            .slice(1)
            .sort((x, y) => X(y) - X(x))
            .slice(0, 4)
            .sort((x, y) => x.y - y.y);
        buraco.push(Math.max(...z4.slice(1).map((p, i) => p.y - z4[i].y)));
        const b = X(c.b!);
        if (b > 75) voltam.push(c.t[1 - s].slice(1).filter((p) => X(p) > 60).length);
        if (b < 35) {
          const ordem = c.t[1 - s]
            .slice(1)
            .sort((x, y) => X(x) - X(y))
            .slice(0, 3);
          frenteAperta.push(ordem.includes(um.p));
        }
        for (const w of c.t)
          for (let i = 1; i < 11; i++)
            for (let h = i + 1; h < 11; h++) colados.push(dist(w[i], w[h]) < 2);
      }
      const amigos = c.t[s]
        .map((p, i) => ({ p, e: i === d!.i || !i ? 99 : dist(p, port) }))
        .sort((a, b) => a.e - b.e);
      apoio1.push(amigos[0].e);
      apoio2.push(amigos[1].e);
      const g = (p: P) => Math.atan2(p.y - port.y, p.x - port.x);
      let a = Math.abs(g(amigos[0].p) - g(amigos[1].p));
      if (a > Math.PI) a = 2 * Math.PI - a;
      angulo.push((a * 180) / Math.PI);
      const zs = c.t[1 - s]
        .slice(1)
        .map((p) => (s ? CX - p.x : p.x))
        .sort((x, y) => y - x)
        .slice(0, 4);
      linha.push(Math.max(...zs) - Math.min(...zs));
      for (const [i, p] of c.t[s].entries()) {
        if (!i || i === d.i || (s ? CX - p.x : p.x) < 60) continue;
        marca.push(Math.min(...c.t[1 - s].slice(1).map((o) => dist(o, p))));
      }
      const vp = vel(k, s, d.i);
      if (vp) conduz.push(m(vp));
      // corridas para o gol sem a bola
      for (let i = 1; i < 11; i++) {
        const w = vel(k, s, i),
          key = s * 11 + i;
        if (i !== d.i && w && w.x * dir > 4) {
          if (!corre.has(key)) {
            corre.set(key, k);
            corridas++;
            const dep = l[k + 8];
            if (dep?.t[s]?.[i] && (s ? CX - dep.t[s][i].x : dep.t[s][i].x) > 72)
              seguido.push(Math.min(...dep.t[1 - s].slice(1).map((o) => dist(o, dep.t[s][i]))) < 5);
            const alvo = c.t[1 - s]
                .slice(1)
                .map((p) => (s ? CX - p.x : p.x))
                .sort((x, y) => y - x)[1],
              eu = s ? CX - c.t[s][i].x : c.t[s][i].x;
            if (Math.abs(eu - alvo) < 7) corridasDef++;
          }
        } else if (corre.has(key)) {
          compr.push((k - corre.get(key)!) / HZ);
          corre.delete(key);
        }
      }
      void infiltra;
    }
  }
  const min = posseS / 60;
  return [
    ['Quem recebe: velocidade 0,6 s antes (m/s)', med(recV)],
    ['Quem recebe vem ao encontro da bola (%)', pc(recVem)],
    ['Muda de direção antes de receber (%)', pc(dupla)],
    ['Espaço ganho do marcador antes de receber (m)', med(ganho)],
    ['Freia ao dominar (velocidade final / máxima)', med(freia)],
    ['Sai para a frente depois de dominar (%)', pc(giro)],
    ['Depois do passe, quem passou: velocidade (m/s)', med(passador)],
    ['Depois do passe, avança (%)', pc(passaFrente)],
    ['Marcador chegando de longe, 7–16 m (m/s)', med(aborda.longe)],
    ['Marcador chegando, 3,5–7 m (m/s)', med(aborda.medio)],
    ['Marcador perto, até 3,5 m (m/s)', med(aborda.perto)],
    ['Marcador entre a bola e o gol (%)', pc(golLado)],
    ['Marcador fecha por dentro, bola aberta (%)', pc(dentro)],
    ['Marcador mais perto do portador, mediana (m)', q(pressa, 0.5)],
    ['Atacante no terço final: marcador a (m)', q(marca, 0.5)],
    ['Última linha: diferença entre os quatro (m)', q(linha, 0.5)],
    ['Primeiro apoio ao portador (m)', q(apoio1, 0.5)],
    ['Segundo apoio ao portador (m)', q(apoio2, 0.5)],
    ['Ângulo entre os dois apoios (graus)', q(angulo, 0.5)],
    ['Portador: velocidade, mediana (m/s)', q(conduz, 0.5)],
    ['Corridas para a frente por minuto de posse', corridas / min],
    ['Delas, na altura da última linha (%)', (corridasDef / (corridas || 1)) * 100],
    ['Duração da corrida (s)', q(compr, 0.5)],
    ['— o que irrita nos simuladores —', NaN],
    ['Marcador da bola foge dela (%)', pc(longeD)],
    ['Diante de quem conduz, recua a (m/s)', med(recuaDoDrible)],
    ['Maior buraco na última linha (m)', q(buraco, 0.5)],
    ['Corrida no terço final acompanhada (%)', pc(seguido)],
    ['Atacante aperta a saída de bola (%)', pc(frenteAperta)],
    ['Voltam para defender perto da área', med(voltam)],
    ['Paradas de mais de 3 s com a bola (%)', pc(travado)],
    ['Dois do mesmo time encavalados (%)', pc(colados)],
  ];
}
const pasta = process.argv[2],
  R = micro(lerReal(pasta), 1.6),
  N = micro(rodarNossa(Number(process.argv[3] ?? 3)), 2.3),
  f = (v: number) => (Number.isNaN(v) ? '' : Math.abs(v) < 10 ? v.toFixed(2) : v.toFixed(1));
console.log(''.padEnd(50), 'real'.padStart(8), 'nossa'.padStart(8));
R.forEach(([n, v], i) => console.log(n.padEnd(50), f(v).padStart(8), f(N[i][1]).padStart(8)));

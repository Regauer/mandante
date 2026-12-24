/**
 * Compara a nossa partida com uma real: a mesma conta, sobre as posições dos 22 e da bola, nos dois lados.
 * Dados reais: Sample Game 1 da Metrica Sports (github.com/metrica-sports/sample-data), que ficam fora do projeto.
 * Uso: npx tsx src/laboratorio/partida-real.ts <pasta com os csv> [jogos nossos]
 */
import fs from 'node:fs';
import path from 'node:path';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena, CX } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import { taticaPadrao, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';

export type P = { x: number; y: number };
const HZ = 5,
  CY = 68;
/** Um instante: times com o goleiro na posição 0, o lado 0 sempre ataca para x maior; bola nula quando o jogo está parado. */
export interface Quadro {
  t: [P[], P[]];
  b: P | null;
  corte?: boolean;
  /** dono verdadeiro da bola, só no nosso */ d?: { l: number; i: number } | null;
  z?: number;
}
const med = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1),
  q = (l: number[], p: number) => {
    const s = [...l].sort((a, b) => a - b);
    return s[Math.floor((s.length - 1) * p)] ?? NaN;
  };
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
const inclina = (xs: number[], ys: number[]) => {
  const a = med(xs),
    b = med(ys);
  let n = 0,
    d = 0;
  xs.forEach((x, i) => {
    n += (x - a) * (ys[i] - b);
    d += (x - a) ** 2;
  });
  return n / d;
};

/** `pe`: a que distância do jogador a bola ainda é dele. No nosso campo ela é desenhada à frente do botão, por isso o valor é maior. */
export function medir(partes: Quadro[][], pe = 1.6): [string, number, number][] {
  const vel: number[] = [],
    acel: number[] = [],
    giro: number[] = [],
    velB: number[] = [],
    compC: number[] = [],
    compS: number[] = [],
    largC: number[] = [],
    largS: number[] = [],
    linhaBola: number[] = [],
    marc: number[] = [],
    junto: number[] = [],
    perto15: number[] = [],
    gx: number[] = [],
    bx: number[] = [],
    cxs: number[] = [],
    bys: number[] = [],
    cys: number[] = [],
    entre: number[] = [],
    coro: number[] = [],
    toque: number[] = [],
    passe: number[] = [],
    frente: number[] = [],
    seqs: number[] = [],
    posse: number[] = [],
    ultima: number[] = [],
    pressa: number[] = [],
    livreR: number[] = [],
    conduz: number[] = [];
  let parado = 0,
    total = 0,
    andar = 0,
    trote = 0,
    corre = 0,
    pique = 0,
    nv = 0,
    comDono = 0,
    viva = 0;
  for (const l of partes) {
    let dono: { l: number; i: number } | null = null,
      desde = 0,
      onde: P | null = null,
      time = -1,
      tposse = 0,
      seq = 0;
    const vAnt: (P | null)[] = Array(22).fill(null);
    for (let k = 1; k < l.length; k++) {
      const a = l[k - 1],
        c = l[k];
      total++;
      if (!c.b) {
        parado++;
        if (time >= 0) {
          posse.push((k - tposse) / HZ);
          seqs.push(seq);
          time = -1;
        }
        dono = null;
        continue;
      }
      if (c.corte || a.corte) {
        dono = null;
        vAnt.fill(null);
        continue;
      }
      viva++;
      const vs: P[][] = [[], []];
      for (const s of [0, 1])
        for (let i = 1; i < 11; i++) {
          const p = c.t[s][i],
            o = a.t[s][i];
          if (!p || !o) continue;
          const v = { x: (p.x - o.x) * HZ, y: (p.y - o.y) * HZ },
            m = Math.hypot(v.x, v.y);
          if (m > 11) {
            vAnt[s * 11 + i] = null;
            continue;
          }
          vs[s].push(v);
          vel.push(m);
          nv++;
          if (m < 2) andar++;
          else if (m < 4) trote++;
          else if (m < 5.5) corre++;
          else pique++;
          const u = vAnt[s * 11 + i];
          if (u) {
            acel.push(Math.hypot(v.x - u.x, v.y - u.y) * HZ);
            const mu = Math.hypot(u.x, u.y);
            if (m > 1.5 && mu > 1.5) {
              let g = Math.abs(Math.atan2(v.y, v.x) - Math.atan2(u.y, u.x));
              if (g > Math.PI) g = 2 * Math.PI - g;
              giro.push((g * HZ * 180) / Math.PI);
            }
          }
          vAnt[s * 11 + i] = v;
        }
      if (a.b) velB.push(dist(a.b, c.b) * HZ);
      // dono da bola
      let melhor = 9,
        d: { l: number; i: number } | null = null;
      for (const s of [0, 1])
        c.t[s].forEach((p, i) => {
          const z = dist(p, c.b!);
          if (z < melhor) {
            melhor = z;
            d = { l: s, i };
          }
        });
      if (melhor > pe) d = null;
      const D = d as { l: number; i: number } | null;
      if (D) {
        comDono++;
        if (!dono || dono.l !== D.l || dono.i !== D.i) {
          if (dono && onde) {
            toque.push((k - desde) / HZ);
            conduz.push(dist(onde, c.b));
            if (dono.l === D.l) {
              const de = l[k - 1].t[D.l][dono.i],
                z = dist(saida!, c.t[D.l][D.i]);
              void de;
              if (z > 4) {
                passe.push(z);
                frente.push((c.t[D.l][D.i].x - saida!.x) * (D.l ? -1 : 1));
                seq++;
              }
            }
          }
          if (D.i) {
            livreR.push(Math.min(...c.t[1 - D.l].slice(1).map((p) => dist(p, c.b!))));
          }
          if (time !== D.l) {
            if (time >= 0) {
              posse.push((k - tposse) / HZ);
              seqs.push(seq);
            }
            time = D.l;
            tposse = k;
            seq = 0;
          }
          dono = D;
          desde = k;
          onde = c.b;
        }
        saida = c.t[D.l][D.i];
      }
      if (k % 5 || time < 0) continue;
      const at = c.t[time].slice(1),
        df = c.t[1 - time].slice(1),
        dir = time ? -1 : 1,
        X = (p: P) => (time ? CX - p.x : p.x),
        ax = at.map(X).sort((m, n) => m - n),
        dx = df.map(X).sort((m, n) => n - m),
        b = X(c.b);
      if (at.length < 9 || df.length < 9) continue;
      void dir;
      const amp = (v: number[]) => Math.max(...v) - Math.min(...v);
      compC.push(amp(ax));
      compS.push(amp(dx));
      largC.push(amp(at.map((p) => p.y)));
      largS.push(amp(df.map((p) => p.y)));
      if (b < 88) linhaBola.push(dx[1] - b);
      ultima.push(CX - dx[1]);
      marc.push(Math.min(...df.map((p) => dist(p, c.b!))));
      for (const p of at) junto.push(Math.min(...at.filter((o) => o !== p).map((o) => dist(o, p))));
      perto15.push([...at, ...df].filter((p) => dist(p, c.b!) < 15).length);
      if (b > 52) pressa.push(df.filter((p) => X(p) > b).length);
      bx.push(b);
      cxs.push(med(dx));
      bys.push(c.b.y);
      cys.push(med(df.map((p) => p.y)));
      gx.push(CX - X(c.t[1 - time][0]));
      entre.push(Math.abs(med(ax) - med(dx)));
      for (const s of [0, 1]) {
        const w = vs[s].filter((v) => Math.hypot(v.x, v.y) > 0.8);
        if (w.length > 5) {
          const n = w.map((v) => {
            const m = Math.hypot(v.x, v.y);
            return { x: v.x / m, y: v.y / m };
          });
          coro.push(Math.hypot(med(n.map((v) => v.x)), med(n.map((v) => v.y))));
        }
      }
    }
  }
  const pc = (n: number) => (n / nv) * 100;
  return [
    ['Metros por minuto, cada jogador', med(vel) * 60, 5],
    ['Andando ou parado (%)', pc(andar), 8],
    ['Trotando (%)', pc(trote), 6],
    ['Correndo (%)', pc(corre), 4],
    ['Em pique, acima de 5,5 m/s (%)', pc(pique), 3],
    ['Aceleração mediana (m/s²)', q(acel, 0.5), 0.5],
    ['Mudança de direção mediana (graus/s)', q(giro, 0.5), 12],
    ['Time indo para o mesmo lado (0 a 1)', med(coro), 0.1],
    ['Bola: velocidade mediana (m/s)', q(velB, 0.5), 2],
    ['Bola: velocidade p90 (m/s)', q(velB, 0.9), 3],
    ['Bola dominada (% do tempo)', (comDono / viva) * 100, 10],
    ['Tempo com a bola no pé, mediana (s)', q(toque, 0.5), 0.5],
    ['Tempo com a bola no pé, p90 (s)', q(toque, 0.9), 1.5],
    ['Passe: metros, mediana', q(passe, 0.5), 3],
    ['Passe: metros, p90', q(passe, 0.9), 6],
    ['Passes para trás (%)', (frente.filter((v) => v < -2).length / frente.length) * 100, 8],
    ['Passes por minuto de bola rolando', passe.length / (viva / HZ / 60), 3],
    ['Posse: segundos, mediana', q(posse, 0.5), 3],
    ['Passes por posse, média', med(seqs), 1],
    ['Espaço de quem recebe (m)', q(livreR, 0.5), 1],
    ['Marcador mais perto da bola, mediana (m)', q(marc, 0.5), 1],
    ['Marcador mais perto, p90 (m)', q(marc, 0.9), 2.5],
    ['Jogadores a até 15 m da bola', med(perto15), 1.2],
    ['Companheiro mais perto (m)', q(junto, 0.5), 1.5],
    ['Com bola: comprimento do time (m)', med(compC), 5],
    ['Com bola: largura (m)', med(largC), 5],
    ['Sem bola: comprimento (m)', med(compS), 5],
    ['Sem bola: largura (m)', med(largS), 5],
    ['Última linha: metros à frente do gol', med(ultima), 5],
    ['Última linha à frente da bola (m)', med(linhaBola), 5],
    ['Bloco segue a bola no comprimento (0 a 1)', inclina(bx, cxs), 0.1],
    ['Bloco segue a bola na largura (0 a 1)', inclina(bys, cys), 0.1],
    ['Goleiro: metros à frente do gol', med(gx), 3],
    ['Defensores atrás da linha da bola', med(pressa), 1],
    ['Distância entre os centros dos times (m)', med(entre), 2],
    ['Jogo parado (% do tempo)', (parado / total) * 100, 99],
  ];
}
let saida: P | null = null;

// ---------------------------------------------------------------- partida real
export function lerReal(pasta: string): Quadro[][] {
  const ler = (time: string) =>
      fs
        .readFileSync(path.join(pasta, `RawTrackingData_${time}_Team.csv`), 'utf8')
        .split('\n')
        .slice(3)
        .filter(Boolean),
    H = ler('Home'),
    A = ler('Away'),
    partes: Quadro[][] = [[], []];
  const linha = (s: string) => s.split(',').map(Number),
    pts = (v: number[]) => {
      const l: (P | null)[] = [];
      for (let i = 3; i < v.length - 2; i += 2)
        l.push(
          Number.isFinite(v[i]) && Number.isFinite(v[i + 1])
            ? { x: v[i] * CX, y: v[i + 1] * CY }
            : null,
        );
      return l;
    };
  const passo = 25 / HZ;
  for (let k = 0; k < H.length; k += passo) {
    const h = linha(H[k]),
      a = linha(A[k]),
      b = { x: h[h.length - 2] * CX, y: h[h.length - 1] * CY };
    partes[h[0] - 1].push({
      t: [pts(h) as P[], pts(a) as P[]],
      b: Number.isFinite(b.x) ? b : null,
    });
  }
  return partes.map((l) => {
    // goleiro primeiro, sem quem está fora, e o time 0 atacando para a direita
    const m = l[Math.floor(l.length / 2)],
      gol = [0, 1].map((s) => {
        const xs = m.t[s].map((p) => (p ? p.x : NaN)),
          meio = med(xs.filter(Number.isFinite)),
          ext = xs.reduce(
            (r, x, i) =>
              Number.isFinite(x) && Math.abs(x - CX / 2) > Math.abs(xs[r] - CX / 2) ? i : r,
            xs.findIndex(Number.isFinite),
          );
        void meio;
        return ext;
      }),
      vira = m.t[0][gol[0]].x > CX / 2;
    return l.map((c) => {
      const f = (p: P) => (vira ? { x: CX - p.x, y: CY - p.y } : p),
        t = [0, 1].map((s) =>
          [c.t[s][gol[s]], ...c.t[s].filter((p, i) => p && i !== gol[s])].filter(Boolean).map(f),
        ) as [P[], P[]];
      return { t, b: c.b ? f(c.b) : null };
    });
  });
}

// ---------------------------------------------------------------- a nossa
export function rodarNossa(jogos: number): Quadro[][] {
  const modo = JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
    j = Jogo.novo(lerPacote(), 5, 'Lab', modo),
    cs = Object.values(j.estado.clubes).filter((c) => c.reputacao > 75),
    partes: Quadro[][] = [];
  for (let n = 0; n < jogos; n++) {
    const v = criarAmistoso(j, cs[n * 3 + 1].id, cs[n * 5 + 2].id, null, n),
      ts = ([0, 1] as const).map((l) => ({
        ...taticaPadrao(),
        formacao: v.entradas[l].tatica.formacao,
      })),
      cena = new Cena(
        ([0, 1] as const).map((l) => {
          const vagas = vagasDaTatica(ts[l]); // tática neutra: linha alta ou retranca mudariam a comparação
          return {
            clube: v.clube(l),
            jogadores: v.inicial[l].map((t) => ({
              jogador: t.jogador,
              vaga: vagas[t.vaga],
              i: t.vaga,
            })),
            tatica: () => ts[l],
          };
        }),
      );
    let fim = false;
    const l: Quadro[] = [],
      c = new Condutor(v, cena, {
        corrido: () => true,
        pulo() {},
        penalti() {
          v.motor.baterPenalti({ canto: 'esq', batida: 'forte' });
        },
        momento: (e) =>
          ['gol', 'penalti', 'vermelho', 'lesao', 'intervalo', 'fim', 'inicio'].includes(e.tipo) ||
          (e.xg ?? 0) > 0.1,
        registrar(e) {
          if (e.tipo === 'fim') fim = true;
        },
      });
    cena.aoSom = (s) => {
      if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar();
    };
    const DT = 1 / 30;
    let k = 0;
    while (!fim && k < 30 * 900) {
      cena.passo(DT);
      c.passo(DT);
      if (k++ % (30 / HZ)) continue;
      const t = ([0, 1] as const).map((s) => {
          const a = cena.agentes.filter((p) => p.lado === s);
          return [
            ...a.filter((p) => p.vaga.pos === 'GOL'),
            ...a.filter((p) => p.vaga.pos !== 'GOL'),
          ].map((p) => ({ x: p.x, y: p.y }));
        }) as [P[], P[]],
        b = cena.bola,
        fora = b.x < 0 || b.x > CX || b.y < 0 || b.y > CY;
      const ordem = ([0, 1] as const).map((s) => {
          const a = cena.agentes.filter((p) => p.lado === s);
          return [
            ...a.filter((p) => p.vaga.pos === 'GOL'),
            ...a.filter((p) => p.vaga.pos !== 'GOL'),
          ];
        }),
        dn = cena.dono;
      l.push({
        z: b.z,
        d: dn ? { l: dn.lado, i: ordem[dn.lado].indexOf(dn) } : null,
        t,
        b: fora || (cena as unknown as { parada: number }).parada ? null : { x: b.x, y: b.y },
        corte: cena.corte > 0 && cena.corte < 0.9 ? false : cena.corte >= 0.9,
      });
    }
    partes.push(l);
  }
  return partes;
}

/** Onde fica cada um dos dez de linha, do mais recuado ao mais adiantado, conforme a altura da bola, com a posse firme há 3 s. Metros a partir do gol de quem tem a bola. */
function perfil(
  partes: Quadro[][],
  pe: number,
): Map<number, { a: number[]; d: number[]; la: number; ld: number; n: number }> {
  const S = new Map<number, { a: number[]; d: number[]; la: number; ld: number; n: number }>(),
    amp = (l: P[]) => Math.max(...l.map((p) => p.y)) - Math.min(...l.map((p) => p.y));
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
          const z = dist(p, c.b!);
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
      if (t < 0 || k - desde < 3 * HZ || c.t[0].length < 11 || c.t[1].length < 11) return;
      const X = (p: P) => (t ? CX - p.x : p.x),
        at = c.t[t].slice(1, 11),
        df = c.t[1 - t].slice(1, 11),
        g = Math.max(0, Math.min(6, Math.floor(X(c.b) / 15))),
        r =
          S.get(g) ??
          S.set(g, { a: Array(10).fill(0), d: Array(10).fill(0), la: 0, ld: 0, n: 0 }).get(g)!;
      r.n++;
      r.la += amp(at);
      r.ld += amp(df);
      at.map(X)
        .sort((x, y) => x - y)
        .forEach((v, i) => {
          r.a[i] += v;
        });
      df.map(X)
        .sort((x, y) => y - x)
        .forEach((v, i) => {
          r.d[i] += v;
        });
    });
  }
  return S;
}
if (/partida-real/.test(process.argv[1] ?? '')) principal();
function principal() {
  const pasta = process.argv[2],
    QR = lerReal(pasta),
    QN = rodarNossa(Number(process.argv[3] ?? 2)),
    R = medir(QR),
    N = medir(QN, 2.3),
    f = (v: number) => (Math.abs(v) < 10 ? v.toFixed(2) : v.toFixed(1));
  let longe = 0;
  console.log(''.padEnd(46), 'real'.padStart(8), 'nossa'.padStart(8));
  R.forEach(([n, v, tol], i) => {
    const d = Math.abs(N[i][1] - v) > tol;
    if (d) longe++;
    console.log(
      n.padEnd(46),
      f(v).padStart(8),
      f(N[i][1]).padStart(8),
      d ? `  ${N[i][1] > v ? 'acima' : 'abaixo'}` : '',
    );
  });
  console.log(`${longe} de ${R.length} medidas longe da partida real`);
  if (process.argv[4] === 'linhas') {
    const a = perfil(QR, 1.6),
      b = perfil(QN, 2.3),
      m = (l: number[], n: number) => l.map((v) => String(Math.round(v / n)).padStart(3)).join('');
    for (let g = 0; g < 7; g++)
      for (const [nome, s] of [
        ['real ', a],
        ['nossa', b],
      ] as const) {
        const r = s.get(g);
        if (r)
          console.log(
            `bola ${g * 15}-${g * 15 + 15} m`.padEnd(14),
            nome,
            m(r.a, r.n),
            ' larg',
            Math.round(r.la / r.n),
            ' | defesa',
            m(r.d, r.n),
            ' larg',
            Math.round(r.ld / r.n),
            ` n ${r.n}`,
          );
      }
  }
}

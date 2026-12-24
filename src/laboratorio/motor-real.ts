/** O motor contra os lances anotados de uma partida real: ritmo, passes por distância, sequência de posse e zonas. Uso: npx tsx src/laboratorio/motor-real.ts <RawEventsData.csv> [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import type { EventoPartida } from '../nucleo/entidades/tipos';
import { lerPacote } from './pacote';

const med = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
const q = (l: number[], p: number) =>
  [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * p)] ?? NaN;

interface R {
  [k: string]: number;
}

/** Sequências: quantos passes certos seguidos até perder a bola, e quanto duram. */
const linhas = fs
  .readFileSync(process.argv[2], 'utf8')
  .trim()
  .split('\n')
  .slice(1)
  .map((l) => l.split(','));

function real(): R {
  const r: R = {};
  const E = linhas.map((c) => ({
    time: c[0],
    tipo: c[1],
    sub: c[2],
    per: +c[3],
    t0: +c[5],
    t1: +c[7],
    x0: +c[10] * 105,
    y0: +c[11] * 68,
    x1: +c[12] * 105,
    y1: +c[13] * 68,
  }));
  const P = E.filter((e) => e.tipo === 'PASS');
  const perdidos = E.filter(
    (e) =>
      (e.tipo === 'BALL LOST' && !/TACKLE|THEFT|DRIBBLE|FORCED|OFFSIDE|WOODWORK/.test(e.sub)) ||
      (e.tipo === 'BALL LOST' && /INTERCEPTION|HEAD|CROSS|GOAL KICK|CLEARANCE/.test(e.sub)),
  );

  const d = (e: (typeof E)[0]) => Math.hypot(e.x1 - e.x0, e.y1 - e.y0);
  const n = P.length + perdidos.length;
  r['Passes tentados por time'] = n / 2;
  r['Acerto de passe (%)'] = (P.length / n) * 100;

  for (const [nome, a, b] of [
    ['até 15 m', 0, 15],
    ['15 a 30 m', 15, 30],
    ['mais de 30 m', 30, 200],
  ] as const) {
    const c = P.filter((e) => d(e) >= a && d(e) < b).length;
    const x = perdidos.filter((e) => d(e) >= a && d(e) < b).length;
    r[`Acerto ${nome} (%)`] = (c / (c + x || 1)) * 100;
    r[`Parte dos passes ${nome} (%)`] = ((c + x) / n) * 100;
  }
  const seq: number[] = [],
    dur: number[] = [];
  let time = '',
    s = 0,
    t0 = 0,
    tf = 0;

  for (const e of E) {
    if (e.tipo === 'CHALLENGE' || e.tipo === 'CARD' || e.tipo === 'FAULT RECEIVED') continue;
    if (e.time !== time) {
      if (time) {
        seq.push(s);
        dur.push(tf - t0);
      }
      time = e.time;
      s = 0;
      t0 = e.t0;
    }
    if (e.tipo === 'PASS') s++;
    tf = e.t1 || e.t0;
  }
  r['Passes seguidos, média'] = med(seq);
  r['Sequências de 6 ou mais passes (%)'] = (seq.filter((x) => x >= 6).length / seq.length) * 100;
  r['Duração da posse, mediana (s)'] = q(dur, 0.5);
  r['Trocas de posse por jogo'] = seq.length;
  r['Finalizações por time'] = E.filter((e) => e.tipo === 'SHOT').length / 2;
  return r;
}

function nosso(N: number): R {
  const j = Jogo.novo(
    lerPacote(),
    5,
    'L',
    JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
  );
  const ids = j.estado.competicoes['nac-a'].clubes;
  const a: R[] = [];
  const seq: number[] = [];
  const dur: number[] = [];
  const faixas = [
    [0, 0],
    [0, 0],
    [0, 0],
  ];
  let trocas = 0,
    tent = 0,
    certos = 0,
    fin = 0;
  void a;

  for (let n = 0; n < N; n++) {
    const r = simularPartida({
      mandante: j.entradaTime(ids[n % 20]),
      visitante: j.entradaTime(ids[(n * 7 + 3) % 20 === n % 20 ? (n + 1) % 20 : (n * 7 + 3) % 20]),
      semente: n + 1,
      registrarEventos: true,
    });
    fin += r.estat[0].finalizacoes + r.estat[1].finalizacoes;
    tent += r.estat[0].passes + r.estat[1].passes;
    certos += r.estat[0].passesCertos + r.estat[1].passesCertos;
    let ant: EventoPartida | null = null,
      lado = -1,
      s = 0,
      t0 = 0;
    const T = (e: EventoPartida) => e.min * 60 + e.seg;
    for (const e of r.eventos) {
      const de = ['desarme', 'defesa', 'bloqueio', 'falta'].includes(e.tipo) ? 1 - e.lado : e.lado;
      if (
        ['inicio', 'intervalo', 'fim', 'amarelo', 'vermelho', 'substituicao', 'lesao'].includes(
          e.tipo,
        )
      ) {
        ant = null;
        continue;
      }
      if (de !== lado) {
        if (lado >= 0) {
          seq.push(s);
          dur.push(T(e) - t0);
          trocas++;
        }
        lado = de;
        s = 0;
        t0 = T(e);
      }
      if (e.tipo === 'passe') {
        s++;
        if (ant) {
          const d = Math.hypot((e.x - ant.x) * 9.5, (e.y - ant.y) * 9.7);
          const k = d < 15 ? 0 : d < 30 ? 1 : 2;
          faixas[k][0]++;
          faixas[k][1]++;
        }
      }
      ant = e;
    }
  }

  return {
    'Passes tentados por time': tent / N / 2,
    'Acerto de passe (%)': (certos / tent) * 100,
    'Passes seguidos, média': med(seq),
    'Sequências de 6 ou mais passes (%)': (seq.filter((x) => x >= 6).length / seq.length) * 100,
    'Duração da posse, mediana (s)': q(dur, 0.5),
    'Trocas de posse por jogo': trocas / N,
    'Finalizações por time': fin / N / 2,
    'Parte dos passes até 15 m (%)': (faixas[0][0] / (certos || 1)) * 100,
    'Parte dos passes 15 a 30 m (%)': (faixas[1][0] / certos) * 100,
    'Parte dos passes mais de 30 m (%)': (faixas[2][0] / certos) * 100,
  };
}
const A = real(),
  B = nosso(Number(process.argv[3] ?? 300));
console.log(''.padEnd(40), 'real'.padStart(8), 'motor'.padStart(8));

for (const k of Object.keys(A)) {
  console.log(
    k.padEnd(40),
    A[k].toFixed(1).padStart(8),
    (B[k] === undefined ? '–' : B[k].toFixed(1)).padStart(8),
  );
}

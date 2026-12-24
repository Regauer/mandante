/** Assiste a partidas inteiras em 1x (30 quadros por segundo) e anota, com o minuto, tudo que parece errado; no fim, o que cada posição fez com e sem a bola. Uso: npx tsx src/laboratorio/assistir.ts [estilo] [jogos] [semente] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena, type Agente } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import type { Tatica } from '../nucleo/entidades/tipos';
import { taticaPadrao, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';

const TAT: Record<string, Partial<Tatica>> = {
  equilibrado: {},
  posse: { estilo: 'posse' },
  pontas: { estilo: 'pontas' },
  direto: { estilo: 'direto' },
  contra: { estilo: 'contra' },
};
const nome = process.argv[2] ?? 'equilibrado';
const N = Number(process.argv[3] ?? 2);
const S = Number(process.argv[4] ?? 0);

const j = Jogo.novo(
  lerPacote(),
  5,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
);
const cs = Object.values(j.estado.clubes).filter((c) => c.reputacao > 72);
const H = 1 / 30;
const d2 = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);
const med = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
type Interno = { parada: number; preso: boolean; fila: unknown[] };
const erros = new Map<string, string[]>();

let vivo = 0;
let total = 0;
let minutos = 0;
let passes = 0;
let posse0 = 0;
let tri = 0;
let comBola = 0;
let ciclos = 0;

const papel = new Map<
  string,
  { x: number[][]; y: number[][]; v: number[][]; pique: number[]; n: number; toques: number }
>();
const dur: number[] = [];

for (let n = S; n < S + N; n++) {
  const v = criarAmistoso(
    j,
    cs[(n * 3 + 1) % cs.length].id,
    cs[(n * 7 + 4) % cs.length].id,
    null,
    n,
  );
  const ts = [{ ...taticaPadrao(), formacao: '4-3-3', ...TAT[nome] }, taticaPadrao()] as Tatica[];
  let fim = false,
    lance = '';

  const cena = new Cena(
    ([0, 1] as const).map((l) => {
      const g = vagasDaTatica(ts[l]);
      return {
        clube: v.clube(l),
        jogadores: v.inicial[l].map((x) => ({ jogador: x.jogador, vaga: g[x.vaga], i: x.vaga })),
        tatica: () => ts[l],
      };
    }),
  );
  const c = new Condutor(v, cena, {
    corrido: () => true,
    pulo() {},
    penalti() {
      v.motor.baterPenalti({ canto: 'esq', batida: 'forte' });
    },
    momento: (e) =>
      ['gol', 'penalti', 'vermelho', 'intervalo', 'fim', 'inicio'].includes(e.tipo) ||
      (e.xg ?? 0) > 0.1,
    registrar(e) {
      lance = `${Math.floor((v.motor as unknown as { t: number }).t / 60)}' ${e.tipo}`;
      if (e.tipo === 'fim') fim = true;
    },
  });
  cena.aoSom = (s) => {
    if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar();
  };

  const anota = (k: string, t: number, x = '') => {
    const l = erros.get(k) ?? erros.set(k, []).get(k)!;
    l.push(
      `jogo ${n} ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')} (${lance}) ${x}`,
    );
  };

  const pos = new Map<string, { x: number; y: number; t: number; bx: number; by: number }>();
  const junto = new Map<string, number>();

  let bolaParada = 0;
  let b = { x: 0, y: 0 };
  let fora = 0;
  let dono = '';
  let par = '';
  let desde = 0;
  let monte = 0;
  let segura = 0;
  let dele = '';
  let noAr = 0;
  let naRede = 0;
  let jogaFora = 0;
  let ant = { x: 0, y: 0, z: 0 };
  let semDono = 0;
  let imovel = 0;

  for (let k = 0; !fim && k < 30 * 1200; k++) {
    cena.passo(H);
    c.passo(H);
    const t = k * H;
    const I = cena as unknown as Interno;
    const jogo = !I.parada && !I.preso && cena.corte <= 0;
    total += H;
    const linha = cena.agentes.filter((a) => a.vaga.pos !== 'GOL' && a.caido <= 0);
    if (
      ![cena.bola.x, cena.bola.y, ...cena.agentes.flatMap((a) => [a.x, a.y, a.olhar])].every(
        Number.isFinite,
      )
    ) {
      anota('posição inválida', t);
      break;
    }
    bolaParada = d2(cena.bola, b) < 0.02 ? bolaParada + H : 0;
    b = { x: cena.bola.x, y: cena.bola.y };
    if (Math.abs(bolaParada - 7) < H / 2) {
      anota('bola parada há 7 s', t, jogo ? 'com jogo rolando' : 'reposição');
    }
    if (!jogo) {
      pos.clear();
      junto.clear();
      fora = 0;
      monte = 0;
      semDono = 0;
      imovel = 0;
      par = '';
      continue;
    }
    vivo += H;
    const suspensa =
      !cena.dono &&
      cena.bola.z > 0.3 &&
      d2(cena.bola, ant) < 0.005 &&
      Math.abs(cena.bola.z - ant.z) < 0.002;
    ant = { ...cena.bola };
    noAr = suspensa ? noAr + H : 0;
    if (Math.abs(noAr - 0.3) < H / 2)
      anota('BOLA CONGELADA NO AR', t, `a ${cena.bola.z.toFixed(1)} m`);
    fora =
      (cena.rede <= 0 && !lance.endsWith('gol') && cena.bola.x < -1) ||
      (!lance.endsWith('gol') && cena.bola.x > 106) ||
      cena.bola.y < -1 ||
      cena.bola.y > 69
        ? fora + H
        : 0;
    if (Math.abs(fora - 2.5) < H / 2) anota('bola fora sem reposição', t);
    semDono = cena.dono || lance.endsWith('gol') ? 0 : semDono + H;
    if (Math.abs(semDono - 5) < H / 2) anota('bola sem ninguém por 5 s', t);
    const quietos = linha.filter((a) => Math.hypot(a.vx, a.vy) < 0.25).length;
    imovel = quietos >= 12 ? imovel + H : 0;
    if (Math.abs(imovel - 2) < H / 2) anota('time todo imóvel 2 s', t, `${quietos} parados`);
    const d = cena.dono;
    if (d && d.id !== dono) {
      const q = cena.agentes.find((a) => a.id === dono);
      if (q?.lado === d.lado) passes++;
      dono = d.id;
      const p = ficha(d);
      if (d.lado === 0) p.toques++;
    }
    if (d) {
      comBola += H;
      if (d.lado === 0) posse0 += H;
    }
    segura = d && d.id === dele ? segura + H : 0;
    dele = d?.id ?? '';
    if (Math.abs(segura - 5) < H / 2 && d) {
      anota(
        d.vaga.pos === 'GOL' ? 'goleiro segura 5 s' : 'o mesmo jogador segura 5 s',
        t,
        `${d.vaga.pos} em ${d.x.toFixed(0)},${d.y.toFixed(0)} a ${Math.hypot(d.vx, d.vy).toFixed(1)} m/s, rival a ${Math.min(
          ...cena.agentes.filter((o) => o.lado !== d.lado).map((o) => d2(o, d)),
        ).toFixed(1)} m, fila ${I.fila.length}`,
      );
    }
    const gd =
      d && d.vaga.pos === 'GOL' && (d.lado === 0 ? d.x < 0.2 : d.x > 104.8) ? naRede + H : 0;
    naRede = gd;
    if (Math.abs(naRede - 0.5) < H / 2) anota('GOLEIRO COM A BOLA DENTRO DO GOL', t);
    const ex = d && (d.x < -0.8 || d.x > 105.8 || d.y < -0.8 || d.y > 68.8) ? jogaFora + H : 0;
    jogaFora = ex;
    if (Math.abs(jogaFora - 0.5) < H / 2) anota('JOGANDO FORA DO CAMPO', t);
    if (k % 6) continue;
    for (const a of linha) {
      const p = pos.get(a.id);
      if (!p || d2(p, a) > 1.2) {
        pos.set(a.id, { x: a.x, y: a.y, t, bx: cena.bola.x, by: cena.bola.y });
      } else if (t - p.t > 7 && t - p.t < 7.2 && d2({ x: p.bx, y: p.by }, cena.bola) > 18) {
        anota('jogador preso ao chão 7 s com a bola andando', t, a.vaga.pos);
      }
    }
    for (let i = 0; i < linha.length; i++) {
      for (let q = i + 1; q < linha.length; q++) {
        const a = linha[i];
        const o = linha[q];
        const id = a.id + o.id;
        const g = d2(a, o) < (a.lado === o.lado ? 1.4 : 0.5) ? (junto.get(id) ?? 0) + 0.2 : 0;
        junto.set(id, g);
        if (Math.abs(g - 2) < 0.1) {
          anota(
            a.lado === o.lado
              ? 'dois do mesmo time colados 2 s'
              : 'dois rivais um dentro do outro 2 s',
            t,
            `${a.vaga.pos}+${o.vaga.pos}`,
          );
        }
      }
    }
    let maior = 0;
    for (const a of linha) {
      maior = Math.max(maior, linha.filter((o) => d2(a, o) < 6).length);
    }
    monte = maior >= 9 ? monte + 0.2 : 0;
    if (Math.abs(monte - 2) < 0.1) {
      anota(
        '9 ou mais amontoados 2 s',
        t,
        `bola em ${cena.bola.x.toFixed(0)},${cena.bola.y.toFixed(0)}`,
      );
    }
    if (d && d.vaga.pos !== 'GOL') {
      ciclos++;
      const ap = cena.apoios().filter((a) => d2(a, d) < 22);
      const boa =
        ap.length >= 2 &&
        ap.some((a, i) =>
          ap.slice(i + 1).some((o) => {
            let w = Math.abs(Math.atan2(a.y - d.y, a.x - d.x) - Math.atan2(o.y - d.y, o.x - d.x));
            if (w > Math.PI) w = 2 * Math.PI - w;
            return w > 0.6 && w < 2.4;
          }),
        );
      if (boa) tri++;
      const id = [d.id, ...ap.slice(0, 2).map((a) => a.id)].sort().join();
      if (id !== par) {
        if (par && t - desde < 30) {
          dur.push(t - desde);
          if (t - desde > 6) anota('triângulo parado mais de 6 s', t);
        }
        par = id;
        desde = t;
      }
    }
    for (const a of cena.agentes) {
      if (a.lado === 0) {
        const p = ficha(a),
          f = cena.posse === 0 ? 0 : 1;
        p.x[f].push(a.x);
        p.y[f].push(a.y);
        p.v[f].push(Math.hypot(a.vx, a.vy));
        if (a.corrida > 0) p.pique[f]++;
        p.n++;
      }
    }
  }
  if (!fim) anota('partida não terminou', 1200);
  minutos += 90;
}

function ficha(a: Agente) {
  const k = `${a.vaga.pos}${
    ['ZAG', 'MC', 'VOL', 'ATA'].includes(a.vaga.pos)
      ? a.vaga.y < 3.2
        ? ' a'
        : a.vaga.y > 3.8
          ? ' b'
          : ''
      : ''
  }`;

  return (
    papel.get(k) ??
    papel.set(k, { x: [[], []], y: [[], []], v: [[], []], pique: [0, 0], n: 0, toques: 0 }).get(k)!
  );
}

console.log(
  `\n== ${nome}: ${N} partidas, ${(total / 60 / N).toFixed(1)} min de tela cada, bola rolando ${(
    (vivo / total) *
    100
  ).toFixed(
    0,
  )}%, posse ${((posse0 / comBola) * 100).toFixed(0)}%, ${(passes / N).toFixed(0)} passes certos, triângulo aberto ${(
    (tri / ciclos) *
    100
  ).toFixed(0)}% do tempo, dura ${med(dur).toFixed(1)} s`,
);
if (!erros.size) console.log('nada estranho');

for (const [k, l] of erros) {
  console.log(
    `! ${k}: ${l.length} (${(l.length / N).toFixed(1)}/jogo)  ex.: ${l
      .slice(0, k.includes('segura') ? 7 : 3)
      .join(' | ')}`,
  );
}
console.log('posição     com a bola x,y     sem a bola x,y    vel com/sem  corridas%  toques');

for (const [k, p] of [...papel].sort((a, b) => med(a[1].x[1]) - med(b[1].x[1]))) {
  console.log(
    k.padEnd(10),
    `${med(p.x[0]).toFixed(0)},${med(p.y[0]).toFixed(0)}`.padStart(10),
    `${med(p.x[1]).toFixed(0)},${med(p.y[1]).toFixed(0)}`.padStart(18),
    `${med(p.v[0]).toFixed(1)}/${med(p.v[1]).toFixed(1)}`.padStart(16),
    ((p.pique[0] / Math.max(1, p.x[0].length)) * 100).toFixed(1).padStart(8),
    String((p.toques / N).toFixed(0)).padStart(8),
  );
}

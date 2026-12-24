/** Goleiro e pênalti: onde o goleiro está quando a bola é chutada e quando entra; e se cada pênalti teve falta dentro da área à vista. Uso: npx tsx src/laboratorio/goleiro.ts [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import { vagasDaTatica } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';

const j = Jogo.novo(
  lerPacote(),
  5,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
);
const cs = Object.values(j.estado.clubes).filter((c) => c.reputacao > 72);
const N = Number(process.argv[2] ?? 12);
const q = (l: number[], p: number) =>
  [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * p)] ?? NaN;

const chute: number[] = [];
const gol: number[] = [];
const ruins: string[] = [];
const pen: string[] = [];
let pens = 0,
  certos = 0;

for (let n = 0; n < N; n++) {
  const v = criarAmistoso(
    j,
    cs[(n * 7 + 1) % cs.length].id,
    cs[(n * 11 + 4) % cs.length].id,
    null,
    n + 20,
  );
  const cena = new Cena(
    ([0, 1] as const).map((l) => {
      const g = vagasDaTatica(v.entradas[l].tatica);
      return {
        clube: v.clube(l),
        jogadores: v.inicial[l].map((x) => ({ jogador: x.jogador, vaga: g[x.vaga], i: x.vaga })),
        tatica: () => v.entradas[l].tatica,
      };
    }),
  );

  let fim = false;
  let queda: { x: number; y: number; t: number } | null = null;
  let t = 0;

  const c = new Condutor(v, cena, {
    corrido: () => true,
    pulo() {},
    penalti() {
      v.motor.baterPenalti({ canto: 'esq', batida: 'forte' });
    },
    momento: (e) =>
      ['gol', 'penalti', 'vermelho', 'lesao', 'intervalo', 'fim', 'inicio'].includes(e.tipo) ||
      (e.xg ?? 0) > 0.1,
    registrar(e) {
      if (e.tipo === 'penalti') {
        pens++;
        const gx = e.lado === 0 ? 105 : 0;
        const ok =
          !!queda &&
          t - queda.t < 14 &&
          Math.abs(queda.x - gx) < 17 &&
          Math.abs(queda.y - 34) < 20.6;
        if (ok) {
          certos++;
        } else {
          pen.push(
            `jogo ${n} ${t.toFixed(0)}s: ${
              queda
                ? `queda a ${Math.abs(queda.x - gx).toFixed(0)} m do gol, ${(t - queda.t).toFixed(0)} s antes`
                : 'sem queda'
            }`,
          );
        }
      }
      if (e.tipo === 'fim') fim = true;
    },
  });
  const g = (gx: number) =>
    cena.agentes.find((a) => a.vaga.pos === 'GOL' && (a.lado ? 105 : 0) === gx);

  cena.aoSom = (s) => {
    const gx = cena.bola.x > 52.5 ? 105 : 0,
      k = g(gx);
    if (
      k &&
      s === 'chute' &&
      c.pendente &&
      !c.pendente.penalti &&
      Math.hypot(cena.bola.x - gx, cena.bola.y - 34) < 32
    ) {
      const f = Math.hypot(k.x - gx, k.y - 34);
      chute.push(f);
      if (f > 8) {
        ruins.push(
          `jogo ${n} ${t.toFixed(0)}s chute de ${Math.hypot(cena.bola.x - gx, cena.bola.y - 34).toFixed(0)} m, goleiro a ${f.toFixed(
            0,
          )} m do gol (${c.pendente.tipo})`,
        );
      }
    }
    if (k && s === 'gol') gol.push(Math.hypot(k.x - gx, k.y - 34));
    if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar();
  };
  const no = new Map<string, number>();

  for (let k = 0; !fim && k < 27000; k++) {
    cena.passo(1 / 30);
    c.passo(1 / 30);
    t += 1 / 30;
    for (const a of cena.agentes) {
      if (a.caido > 0.9 && !(no.get(a.id)! > 0)) queda = { x: a.x, y: a.y, t };
      no.set(a.id, a.caido);
    }
  }
}

console.log(
  `chutes até 32 m: ${chute.length}; goleiro a (m do gol) mediana ${q(chute, 0.5).toFixed(1)}, p90 ${q(
    chute,
    0.9,
  ).toFixed(1)}, pior ${q(chute, 1).toFixed(1)}; longe (>8 m) ${(
    (chute.filter((x) => x > 8).length / chute.length) *
    100
  ).toFixed(1)}%`,
);
ruins.slice(0, 8).forEach((x) => console.log('  ', x));
console.log(
  `gols: ${gol.length}; goleiro a mediana ${q(gol, 0.5).toFixed(1)}, pior ${q(gol, 1).toFixed(1)}`,
);
console.log(`pênaltis: ${pens}; com falta à vista dentro da área: ${certos}`);
pen.slice(0, 10).forEach((x) => console.log('  ', x));

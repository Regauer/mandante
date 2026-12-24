/** Cada tática se move de um jeito? Jogadas coletivas por jogo e desenho médio em cada fase. Uso: npx tsx src/laboratorio/taticas.ts formacoes|estilos|escolhas [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import type { FormacaoId, Tatica } from '../nucleo/entidades/tipos';
import { FORMACOES, taticaPadrao, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { JOGADAS } from '../nucleo/tatica/jogadas';
import { lerPacote } from './pacote';

const j = Jogo.novo(
  lerPacote(),
  5,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
);
const cs = Object.values(j.estado.clubes).filter((c) => c.reputacao > 75);
const med = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN);
const G = Number(process.argv[3] ?? 2);

const casos: [string, Partial<Tatica>][] =
  process.argv[2] === 'estilos'
    ? (['equilibrado', 'posse', 'pontas', 'direto', 'contra'] as const).map((e) => [
        e,
        { formacao: '4-3-3', estilo: e },
      ])
    : process.argv[2] === 'escolhas'
      ? [
          ['pressão alta', { pressao: 'alta' }],
          ['pressão baixa', { pressao: 'baixa' }],
          ['linha alta', { linha: 'alta' }],
          ['linha baixa', { linha: 'baixa' }],
          ['ofensiva', { mentalidade: 'ofensiva' }],
          ['defensiva', { mentalidade: 'defensiva' }],
        ].map(([n, t]) => [n as string, { formacao: '4-3-3', ...(t as object) }])
      : (Object.keys(FORMACOES) as FormacaoId[]).map((f) => [f, { formacao: f }]);

const K = [
  'lat.saída',
  'lat.ataque',
  'ponta.larg',
  'na linha',
  'à frente',
  'largura',
  'compr.',
  'sobra',
  'linha def',
  'bloco',
  'larg.def',
  'perto bola',
  'chegam área',
];
const linhas: string[] = [];
const cont: Record<string, Record<string, number>> = {};

for (const [nome, t] of casos) {
  const M: Record<string, number[]> = Object.fromEntries(K.map((k) => [k, []]));
  cont[nome] = {};

  for (let n = 0; n < G; n++) {
    const v = criarAmistoso(j, cs[n * 3 + 1].id, cs[n * 5 + 2].id, null, n);
    const ts = [{ ...taticaPadrao(), ...t }, taticaPadrao()] as Tatica[];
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
    let fim = false;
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
        if (e.tipo === 'fim') fim = true;
      },
    });
    cena.aoSom = (s) => {
      if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar();
    };
    const X = cena as unknown as { parada: number; desdePerda: number };
    for (let k = 0; !fim && k < 27000; k++) {
      cena.passo(1 / 30);
      c.passo(1 / 30);
      if (k % 10 || X.parada) continue;
      const eu = cena.agentes.filter((a) => a.lado === 0 && a.vaga.pos !== 'GOL');
      const el = cena.agentes.filter((a) => a.lado === 1 && a.vaga.pos !== 'GOL');
      const b = cena.bola.x;
      const xs = eu.map((a) => a.x);
      const ys = eu.map((a) => a.y);
      const amp = (l: number[]) => Math.max(...l) - Math.min(...l);
      const lat = eu.filter((a) => a.vaga.pos === 'LD' || a.vaga.pos === 'LE');
      if (cena.posse === 0 && X.desdePerda > 3) {
        const lr = el.map((a) => a.x).sort((p, q) => q - p)[1];
        if (b < 38) M['lat.saída'].push(med(lat.map((a) => a.x)) - b);
        if (b > 55) {
          M['lat.ataque'].push(med(lat.map((a) => a.x)) - b);
          M['na linha'].push(xs.filter((x) => x > lr - 7).length);
          M['à frente'].push(xs.filter((x) => x > b + 1).length);
          M['largura'].push(amp(ys));
          M['compr.'].push(amp(xs));
          M['sobra'].push(xs.filter((x) => x < b - 12).length);
          const po = eu.filter((a) => a.vaga.pos === 'PD' || a.vaga.pos === 'PE');
          if (po.length) M['ponta.larg'].push(med(po.map((a) => Math.abs(a.y - 34))));
        }
        if (b > 86)
          M['chegam área'].push(eu.filter((a) => a.x > 88 && Math.abs(a.y - 34) < 20).length);
        M['perto bola'].push(
          eu.filter((a) => Math.hypot(a.x - cena.bola.x, a.y - cena.bola.y) < 15).length - 1,
        );
      }
      if (cena.posse === 1 && X.desdePerda > 3) {
        M['linha def'].push([...xs].sort((p, q) => p - q)[1]);
        M['bloco'].push(amp(xs));
        M['larg.def'].push(amp(ys));
      }
    }
    for (const [k, q] of Object.entries(cena.contagem)) {
      if (k[0] === '0') cont[nome][k.slice(1)] = (cont[nome][k.slice(1)] ?? 0) + q / G;
    }
  }
  linhas.push(nome.padEnd(14) + K.map((k) => med(M[k]).toFixed(1).padStart(11)).join(''));
}
console.log(''.padEnd(14) + K.map((k) => k.padStart(11)).join(''));
linhas.forEach((l) => console.log(l));
console.log('\njogadas por jogo');
console.log(''.padEnd(18) + casos.map(([n]) => n.slice(0, 11).padStart(12)).join(''));

for (const x of JOGADAS) {
  console.log(
    x.id.padEnd(18) + casos.map(([n]) => (cont[n][x.id] ?? 0).toFixed(1).padStart(12)).join(''),
  );
}

console.log(
  'total'.padEnd(18) +
    casos
      .map(([n]) =>
        Object.values(cont[n])
          .reduce((a, b) => a + b, 0)
          .toFixed(0)
          .padStart(12),
      )
      .join(''),
);

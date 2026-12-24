/** Laboratório dos modos de jogo: o mesmo time enfrenta a si mesmo trocando só o estilo. Nenhum pode ser melhor em tudo. Uso: npx tsx src/laboratorio/estilos.ts [jogos] [estilo] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import type { EstiloDeJogo, Tatica } from '../nucleo/entidades/tipos';
import { derivarSemente } from '../nucleo/aleatoriedade/rng';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { taticaPadrao } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';

const N = Number(process.argv[2] ?? 2500);
const j = Jogo.novo(
  lerPacote(),
  5,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
);
const ids = j.estado.competicoes['nac-a'].clubes;
const E: EstiloDeJogo[] = ['equilibrado', 'posse', 'pontas', 'direto', 'contra'];
const times = ids.map((id) => j.entradaTime(id));

function duelo(a: Partial<Tatica>, b: Partial<Tatica>) {
  let pa = 0,
    ga = 0,
    gb = 0,
    passes = 0;

  for (let i = 0; i < N; i++) {
    const t = times[i % times.length];
    const casa = i % 2 === 0;
    const x = { ...t, tatica: { ...taticaPadrao(), ...a } };
    const y = { ...t, tatica: { ...taticaPadrao(), ...b } };
    const r = simularPartida({
      mandante: casa ? x : y,
      visitante: casa ? y : x,
      semente: derivarSemente(5, 'e', i),
      registrarEventos: false,
      neutro: true,
    });
    const [m, v] = r.placar;
    const g = casa ? m : v;
    const h = casa ? v : m;
    ga += g;
    gb += h;
    pa += g > h ? 3 : g === h ? 1 : 0;
    passes += r.estat[casa ? 0 : 1].passes;
  }
  return { pts: pa / N, ga: ga / N, gb: gb / N, passes: passes / N };
}
const quais = process.argv[3] ? [process.argv[3] as EstiloDeJogo] : E;

for (const a of quais) {
  const r = duelo({ estilo: a }, {});

  console.log(
    a.padEnd(12),
    `contra o equilibrado: ${r.pts.toFixed(2)} ponto(s) por jogo, gols ${r.ga.toFixed(2)} a ${r.gb.toFixed(2)}, ${r.passes.toFixed(
      0,
    )} passes`,
  );
}

if (process.argv[4] === 'encaixe') {
  for (const [a, b] of [
    [{ estilo: 'contra' }, { linha: 'alta' }],
    [{ estilo: 'contra' }, { linha: 'baixa' }],
    [{ estilo: 'posse' }, { pressao: 'alta' }],
    [{ estilo: 'posse' }, { pressao: 'baixa' }],
    [{ estilo: 'pontas' }, { linha: 'baixa' }],
    [{ estilo: 'direto' }, { pressao: 'alta' }],
  ] as [Partial<Tatica>, Partial<Tatica>][]) {
    const x = duelo(a, b),
      y = duelo({}, b);
    console.log(
      JSON.stringify(a),
      'x',
      JSON.stringify(b),
      `${x.pts.toFixed(2)} ponto(s); equilibrado faria ${y.pts.toFixed(2)}`,
    );
  }
}

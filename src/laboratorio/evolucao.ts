/** Laboratório de evolução: o nível do mundo, a curva de idade e a renovação de craques ao longo dos anos. Uso: npx tsx src/laboratorio/evolucao.ts [temporadas] [semente] */
import { lerPacote } from './pacote';
import { Jogo } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import modos from '../../dados/modos.json';

const [n, semente] = [Number(process.argv[2] ?? 5), Number(process.argv[3] ?? 7)];
const pacote = lerPacote();
const jogo = Jogo.novo(pacote, semente, 'Lab', modos.find((m) => m.id === 'equilibrado') as never);
const e = jogo.estado;
jogo.escolherClube(e.competicoes['nac-a'].clubes[5]);
const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length);

const inicio = new Map(
  Object.values(e.jogadores).map((j) => [j.id, { ovr: overall(j), idade: jogo.idade(j) }]),
);
let anterior = new Map(inicio);
const curva: Record<string, number[]> = {};

function foto(titulo: string) {
  const js = Object.values(e.jogadores).filter((j) => j.clubeId);
  const o = js.map((j) => overall(j)).sort((a, b) => b - a);

  const topo = js
    .sort((a, b) => overall(b) - overall(a))
    .slice(0, 5)
    .map((j) => `${j.nome} ${Math.round(overall(j))} (${jogo.idade(j)})`);

  console.log(
    `${titulo} | n ${o.length} | média ${media(o).toFixed(1)} | top100 ${media(o.slice(0, 100)).toFixed(1)} | 85+ ${
      o.filter((x) => x >= 85).length
    } | 80+ ${o.filter((x) => x >= 80).length} | idade ${media(
      js.map((j) => jogo.idade(j)),
    ).toFixed(1)} | ${topo.join(', ')}`,
  );
}
foto(`${e.temporada}`);

for (let i = 0; i < n; i++) {
  const t = performance.now();
  const alvo = e.temporada + 1;
  const aposentados = e.aposentados.length;

  for (let k = 0; e.temporada < alvo && k < 5000; k++) {
    const p = jogo.continuar();
    if (p.tipo === 'jogo') {
      jogo.jogarDia();
    } else if (p.tipo === 'desempregado' && e.gestor.ofertas.length) {
      jogo.escolherClube(e.gestor.ofertas[0]);
    } else if (p.tipo === 'falencia') break;
  }

  for (const j of Object.values(e.jogadores)) {
    const a = anterior.get(j.id);
    if (!a) continue;
    const id = a.idade <= 17 ? '≤17' : a.idade >= 37 ? '37+' : `${a.idade}`;
    (curva[id] ??= []).push(overall(j) - a.ovr);
  }
  anterior = new Map(
    Object.values(e.jogadores).map((j) => [j.id, { ovr: overall(j), idade: jogo.idade(j) }]),
  );

  foto(
    `${e.temporada} (${Math.round((performance.now() - t) / 1000)}s, ${e.aposentados.length - aposentados} pararam)`,
  );
}

console.log(
  'variação média por idade em um ano:',
  Object.entries(curva)
    .sort(([a], [b]) => parseInt(a.replace(/\D/g, '')) - parseInt(b.replace(/\D/g, '')))
    .map(([k, v]) => `${k}: ${media(v).toFixed(1)}`)
    .join(' | '),
);

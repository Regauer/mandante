/** Cada atributo muda o jogo? Para cada posição, sobe um atributo por vez em 25 pontos (só no time da casa, em quem joga ali) e refaz os mesmos jogos: quantos saem diferentes e quanto mudam os gols esperados. Com "time" e uma lista, sobe o atributo no time todo e mostra gols e gols esperados a mais por jogo. Uso: npx tsx src/laboratorio/atributos.ts [jogos] [posição | time] [atributos,separados] */
import { criarRng } from '../nucleo/aleatoriedade/rng';
import { PESOS_POSICAO } from '../nucleo/entidades/overall';
import { ATR_JOGO, type AtributoJogo, type Posicao } from '../nucleo/entidades/tipos';
import { Motor } from '../nucleo/motor-partidas/motor';
import { escalar } from '../nucleo/tatica/escalacao';
import { vagasDaTatica } from '../nucleo/tatica/formacoes';
import { contextoLab, montarTimes } from './partidas';
void criarRng;

const N = Number(process.argv[2] ?? 60);
const so = process.argv[3];
const times = montarTimes(contextoLab(7), 2, 70, 70);
const t = { ...times[0].clube.tatica, formacao: '4-2-3-1' as const };
const E = times.map((x) =>
  escalar(
    x.elenco.map((j) => ({ ...j, condicao: 100, moral: 70, lesaoDias: 0 })),
    t,
    9,
  ),
);
const V = vagasDaTatica(t);

const joga = (muda: AtributoJogo | null, pos: Posicao | 'todos') => {
  const r: { s: string; xg: number; g: number }[] = [];

  for (let n = 0; n < N; n++) {
    const casa = E[0].titulares.map((x) =>
      muda && (pos === 'todos' || V[x.vaga].pos === pos)
        ? {
            ...x,
            jogador: {
              ...x.jogador,
              atr: { ...x.jogador.atr, [muda]: Math.min(99, x.jogador.atr[muda] + 25) },
            },
          }
        : x,
    );
    const m = new Motor({
      mandante: { clubeId: 'a', tatica: t, titulares: casa, banco: [] },
      visitante: { clubeId: 'b', tatica: t, titulares: E[1].titulares, banco: [] },
      semente: n * 97 + 3,
    } as never);
    m.comecar();
    while (m.passo());
    const f = m.situacao(0).estat,
      g = m.situacao(1).estat;
    r.push({ s: JSON.stringify([f, g]), xg: f.xg - g.xg, g: m.placarAtual[0] - m.placarAtual[1] });
  }
  return r;
};

if (so === 'time') {
  const base = joga(null, 'todos');
  const n = (l: { g: number; xg: number }[], k: 'g' | 'xg') => l.reduce((s, x) => s + x[k], 0) / N;

  for (const a of process.argv[4].split(',') as AtributoJogo[]) {
    const r = joga(a, 'todos');
    console.log(
      a.padEnd(18),
      'gols',
      (n(r, 'g') - n(base, 'g')).toFixed(2).padStart(6),
      ' xG',
      (n(r, 'xg') - n(base, 'xg')).toFixed(2).padStart(6),
    );
  }
  process.exit(0);
}
let mudos = 0;

for (const pos of (so ? [so] : ['GOL', 'ZAG', 'LE', 'VOL', 'MEI', 'PE', 'ATA']) as Posicao[]) {
  const base = joga(null, pos);
  const l = ATR_JOGO.filter((a) => PESOS_POSICAO[pos][a]).map((a) => {
    const r = joga(a, pos);
    const d = r.filter((x, i) => x.s !== base[i].s).length / N;
    const xg = r.reduce((s, x, i) => s + x.xg - base[i].xg, 0) / N;
    return { a, d, xg, ger: (PESOS_POSICAO[pos][a] ?? 0) > 0 };
  });
  const m = l.filter((x) => x.ger && x.d === 0);
  mudos += m.length;

  console.log(
    `${pos}: ${
      m.length
        ? 'SEM EFEITO: ' + m.map((x) => x.a).join(', ')
        : 'todos os que contam no geral mudam o jogo'
    }\n   ` +
      l
        .filter((x) => x.ger)
        .sort((a, b) => b.xg - a.xg)
        .map((x) => `${x.a} ${(x.d * 100).toFixed(0)}% ${x.xg >= 0 ? '+' : ''}${x.xg.toFixed(2)}`)
        .join('  '),
  );
}
console.log(mudos ? `${mudos} atributos sem efeito` : 'nenhum atributo do geral está parado');

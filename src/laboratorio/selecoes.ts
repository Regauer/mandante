/** Ciclo das seleções em várias temporadas. Uso: npx tsx src/laboratorio/selecoes.ts [temporadas] [sigla da seleção treinada] */
import { readFileSync } from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { ehSelecao } from '../aplicacao/selecoes';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { formatarDataCurta, partes } from '../nucleo/tempo/datas';

const P = process.env.PACOTE ?? 'real';
const pacote = JSON.parse(readFileSync(`dados/universos/${P}/universo.json`, 'utf8'));
const modos = JSON.parse(readFileSync('dados/modos.json', 'utf8'));

const lista = (modos.modos ?? modos) as ModoJogo[];
const jogo = Jogo.novo(pacote, Number(process.env.SEMENTE ?? 7), 'Teste', {
  ...lista[0],
  limiteDemissaoJogo: 0,
  limiteDemissaoFim: 0,
});
const meu = jogo.ligas().find((c) => c.id === 'nac-a')!.clubes[3];
jogo.escolherClube(meu);

const S = jogo.selecoes;
const n = (id: string) => S.st.times[id].nome;
const alvo = Number(process.argv[2] ?? 4);
const sigla = process.argv[3];
const t0 = Date.now();
const vistos = new Set<string>();
let ano = 0,
  jogosSel = 0,
  lidas = 0;
console.log(
  'ranking',
  S.ranking()
    .slice(0, 20)
    .map((x, i) => `${i + 1}.${x.nome} ${x.elo}`)
    .join(', '),
);

while (ano < alvo) {
  if (sigla && !S.carreira.meuId && !S.carreira.st.proximo) {
    if (!S.carreira.st.convites.length) S.carreira.convidar(`sel:${sigla}`);
    const c = S.carreira.st.convites[0];
    S.carreira.propor(c.id, { ...c.termos, inicio: 'agora' });
  }
  const p = jogo.continuar();

  if (p.tipo === 'jogo') {
    if (ehSelecao(p.partida.mandanteId)) {
      jogosSel++;
      if (jogosSel % 5 === 0) {
        const v = S.vista()!.iniciarAoVivo()!;
        v.viva.concluir();
      } else {
        S.jogarHoje();
      }
      console.log(
        '  ',
        formatarDataCurta(p.partida.dia),
        S.nomeJogo(p.partida),
        n(p.partida.mandanteId),
        p.partida.placar?.join(' x '),
        n(p.partida.visitanteId),
        p.partida.penaltis ?? '',
        'conf',
        S.carreira.st.atual?.confianca.toFixed(0),
      );
    } else {
      jogo.jogarDia();
    }
  }
  if (p.tipo === 'desempregado') jogo.escolherClube(jogo.estado.gestor.ofertas[0] ?? meu);

  for (const c of S.carreira.st.convites) {
    if (!sigla && !vistos.has(c.id) && vistos.add(c.id)) {
      console.log(
        '  convite',
        formatarDataCurta(c.dia),
        n(c.selecaoId),
        JSON.stringify(c.termos),
        'prestígio',
        S.carreira.prestigio(),
        'exige',
        S.carreira.exigencia(c.selecaoId),
      );
    }
  }

  if (p.tipo === 'fimTemporada') {
    ano++;
    const st = S.st;
    const g = st.partidas.filter((x) => x.jogada && partes(x.dia).ano === jogo.estado.temporada);
    const des = Object.values(jogo.estado.jogadores).filter((j) => j.naSelecao).length;
    console.log(
      jogo.estado.temporada,
      `${((Date.now() - t0) / 1000).toFixed(0)}s`,
      'jogos',
      g.length,
      'gols/jogo',
      (g.reduce((s, x) => s + x.placar![0] + x.placar![1], 0) / g.length).toFixed(2),
      'guardados',
      st.partidas.length,
      'KB',
      (JSON.stringify(st).length / 1024).toFixed(0),
      'na seleção',
      des,
      'atrasados',
      st.partidas.filter((x) => !x.jogada && x.dia < jogo.estado.dia).length,
    );
    for (const c of st.campeoes.slice(lidas)) {
      console.log('  CAMPEÃ', S.nome(c.torneio), c.ano, n(c.id), 'vice', n(c.vice));
    }
    lidas = st.campeoes.length;
    for (const t of st.torneios.filter((x) => x.ano === jogo.estado.temporada)) {
      console.log(
        '  ',
        t.id,
        t.encerrado ? 'fim' : 'aberto',
        t.classificados?.map((x) => st.times[x].sigla).join(' ') ?? '',
        t.repescados ? `rep ${t.repescados.map((x) => st.times[x].sigla).join(' ')}` : '',
        t.fases.map((f) => `${f.nome} ${formatarDataCurta(f.dia)}`).join(', '),
      );
    }
    const c = jogo.estado.caixa
      .filter((m) => /convocad|seleç|classificad|Sorteio|campeã/i.test(m.titulo))
      .slice(-4)
      .map((m) => m.titulo);
    console.log('   caixa', c.join(' | '));
  }
}

console.log(
  'ranking',
  S.ranking()
    .slice(0, 12)
    .map((x, i) => `${i + 1}.${x.nome} ${x.elo}`)
    .join(', '),
  'prestígio',
  S.carreira.prestigio(),
  'histórico',
  JSON.stringify(
    S.carreira.st.historico.map((h) => [
      n(h.selecaoId),
      h.motivo,
      h.vitorias,
      h.empates,
      h.derrotas,
    ]),
  ),
);

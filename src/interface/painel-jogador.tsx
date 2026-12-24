/** Resumo de um jogador ao lado do campo: o que ajuda a decidir se ele joga, e onde. O resto está na ficha completa. */
import { BarraEnergia } from './barra-energia';
import type { ReactNode } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { faixaNota, notasCategorias } from '../nucleo/entidades/categorias';
import { familiaridade, overall } from '../nucleo/entidades/overall';
import { NOME_POSICAO, POSICOES, type AtributoJogo, type Jogador } from '../nucleo/entidades/tipos';
import { notaMedia } from './cartao-jogador';
import { GanhoGeral } from './componentes';
import { EmblemaEstilo } from './estilo-jogo';
import { FotoJogador } from './foto';

export const situacao = (j: Jogador): string | null =>
  j.naSelecao
    ? 'Com a seleção'
    : j.lesaoDias > 0
      ? `Lesionado, ${j.lesaoDias} ${j.lesaoDias === 1 ? 'dia' : 'dias'}`
      : j.suspensoJogos > 0
        ? j.suspensoJogos === 1
          ? 'Suspenso'
          : `Suspenso, ${j.suspensoJogos} jogos`
        : null;

export function Medida({ rotulo, v, texto }: { rotulo: string; v: number; texto?: string }) {
  return (
    <div className="medida">
      <span>{rotulo}</span>
      <i>
        <b
          className={v < 60 ? 'ruim' : v < 80 ? 'medio' : ''}
          style={{ width: `${Math.max(3, Math.min(100, v))}%` }}
        />
      </i>
      <strong>{texto ?? Math.round(v)}</strong>
    </div>
  );
}

export function PainelJogador({
  jogo,
  j,
  aoFechar,
  aoFicha,
  children,
}: {
  jogo: Jogo;
  j: Jogador;
  aoFechar: () => void;
  aoFicha: () => void;
  children?: ReactNode;
}) {
  const o = Math.round(overall(j));
  const cats = notasCategorias(j.posicao, (a: AtributoJogo) => j.atr[a]);
  const sit = situacao(j);
  const media = notaMedia(j);

  const onde = POSICOES.filter((p) => familiaridade(j, p) >= 60 || p === j.posicao)
    .map((p) => ({
      p,
      o: overall(j, p),
    }))
    .sort((a, b) => b.o - a.o)
    .slice(0, 5);

  return (
    <section className="pj" aria-label={`Resumo de ${j.nome}`}>
      <button className="pj-fechar" onClick={aoFechar} aria-label="Fechar resumo">
        ✕
      </button>
      <header>
        <FotoJogador jogo={jogo} j={j} tamanho={104} />
        <div>
          <h2>{j.apelido}</h2>
          <span>
            {NOME_POSICAO[j.posicao]}, {jogo.idade(j)} anos
          </span>
          <span>
            {j.nacionalidade}, pé{' '}
            {j.pe === 'D' ? 'direito' : j.pe === 'E' ? 'esquerdo' : 'ambidestro'}
          </span>
        </div>
        <div className="pj-geral">
          <b className={`nota ${faixaNota(o)}`}>{o}</b>
          <GanhoGeral jogo={jogo} j={j} />
        </div>
      </header>
      {sit && <p className="pj-fora">{sit}</p>}
      <div className="pj-cats">
        {cats.map(({ categoria, nota }) => (
          <span key={categoria.id} title={categoria.nome}>
            <b className={`nota ${faixaNota(nota)}`}>{nota}</b>
            <small>{categoria.sigla}</small>
          </span>
        ))}
      </div>
      <div className="pj-energia">
        <span>Energia</span>
        <BarraEnergia v={j.condicao} />
        {j.ritmo !== undefined && j.clubeId === jogo.estado.gestor.clubeId && (
          <>
            <span>Ritmo</span>
            <BarraEnergia tipo="ritmo" v={j.ritmo} />
          </>
        )}
      </div>
      <Medida rotulo="Moral" v={j.moral} />
      <div className="pj-onde">
        <span>Joga de</span>
        {onde.map((x) => (
          <span key={x.p} className="pos-geral">
            <b>{x.p}</b>
            <i className={`nota ${faixaNota(x.o)}`}>{x.o}</i>
          </span>
        ))}
      </div>
      {j.caracteristicas.length > 0 && (
        <div className="pj-estilos">
          {j.caracteristicas.map((c) => (
            <EmblemaEstilo key={c} c={c} tamanho={34} />
          ))}
        </div>
      )}
      <dl>
        <div>
          <dt>Na temporada</dt>
          <dd>
            {j.temporada.jogos
              ? `${j.temporada.jogos} jogos, ${j.temporada.gols} gols, ${j.temporada.assistencias} assist.`
              : 'Ainda não jogou'}
          </dd>
        </div>
        {media !== null && (
          <div>
            <dt>Nota média</dt>
            <dd>{media.toFixed(2).replace('.', ',')}</dd>
          </div>
        )}
        <div>
          <dt>Potencial</dt>
          <dd>
            {j.potEstimado[0]} a {j.potEstimado[1]}
          </dd>
        </div>
        {j.contrato && (
          <div>
            <dt>Contrato</dt>
            <dd>
              {dinheiro(j.contrato.salario)} por mês até {j.contrato.fim}
            </dd>
          </div>
        )}
      </dl>
      {children}
      <button className="btn" onClick={aoFicha}>
        Abrir ficha completa
      </button>
    </section>
  );
}

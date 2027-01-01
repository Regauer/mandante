import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { EmblemaEstilo } from './estilo-jogo';
import { faixaNota } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import { folhaSalarial } from '../nucleo/gerador/universo';
import type { Jogador, Posicao } from '../nucleo/entidades/tipos';
import { Bandeira } from './bandeira';
import { Escudo, GanhoGeral } from './componentes';
import { FotoJogador } from './foto';

/** Nota média na temporada (só quem jogou). */
export const notaMedia = (j: Jogador): number | null => (j.temporada.jogos > 0 ? j.temporada.notaSoma / j.temporada.jogos : null);

/** Cartão compacto de jogador para o mercado: o essencial à vista, o resto na ficha. */
export function CartaoJogador({ jogo, j, aoAbrir, aoObservar, interesse, funcao, pos }: { /** Posição procurada: quem é de outra mostra quanto rende nela. */ pos?: Posicao; jogo: Jogo; j: Jogador; interesse?: string; /** O que se está procurando: entra no lugar da média. */ funcao?: { nome: string; nota: number }; aoAbrir: () => void; aoObservar: () => void }) {
  const m = jogo.mercado;
  const geral = jogo.overallVisto(j);
  const clube = j.clubeId ? jogo.clube(j.clubeId) : null;
  const dif = m.dificuldade(j), meu = jogo.clubeDoGestor(), pede = m.salarioPedido(j), folga = meu ? meu.financas.limiteFolha - folhaSalarial(jogo.elenco(meu.id)) : Infinity, naPos = pos && pos !== j.posicao ? geral - Math.round(overall(j) - overall(j, pos)) : null;
  const faixa = geral >= 78 ? 'ouro' : geral >= 68 ? 'prata' : 'bronze';
  return (
    <div className={`cartao ${faixa}`} role="button" tabIndex={0} onClick={aoAbrir} onKeyDown={(e) => { if (e.key === 'Enter') aoAbrir(); }}>
      <div className="cartao-topo">
        <div className="cartao-geral"><span className="num">{geral}{jogo.conheceBem(j) ? '' : '*'}</span><GanhoGeral jogo={jogo} j={j} /><span className="pos-tag">{j.posicao}</span>{naPos !== null && <span className="cartao-outra" title={`Rende ${naPos} jogando de ${pos}`}>{pos} {naPos}</span>}</div>
        <FotoJogador jogo={jogo} j={j} tamanho={84} />
        <button className={`estrela ${m.observado(j.id) ? 'ativa' : ''}`} aria-label={m.observado(j.id) ? 'Deixar de observar' : 'Observar'} onClick={(e) => { e.stopPropagation(); aoObservar(); }}>{m.observado(j.id) ? '★' : '☆'}</button>
      </div>
      <div className="cartao-nome" title={j.nome}><Bandeira pais={j.nacionalidade} tamanho={24} /> {j.apelido}</div>
      <div className="cartao-clube-linha">{clube ? <><Escudo clube={clube} tamanho={26} /> {clube.nomeCurto}</> : <span className="pos">Sem clube</span>}{!clube && j.exClube && <span className="mudo"> ex-{j.exClube}</span>} · {jogo.idade(j)} anos</div>
      <div className="cartao-dados">
        <span><small>Potencial</small>{j.potEstimado[0]}–{j.potEstimado[1]}</span>
        <span><small>Valor</small>{clube ? dinheiro(m.valorVisto(j)) : 'Livre'}</span>
        <span className={pede > folga ? 'estoura' : ''} title={pede > folga ? `Não cabe na folha: você tem ${dinheiro(Math.max(0, folga))} livres por mês` : undefined}><small>Pede</small>{dinheiro(pede)}</span>
        {funcao ? <span className="cartao-funcao"><small>{funcao.nome}</small><b className={`nota ${faixaNota(funcao.nota)}`}>{funcao.nota}</b></span> : <span><small>Média</small>{notaMedia(j)?.toFixed(2).replace('.', ',') ?? '—'}</span>}
      </div>
      <div className="cartao-rodape">
        {j.caracteristicas.slice(0, 3).map((c) => <EmblemaEstilo key={c} c={c} tamanho={36} rotulo={j.caracteristicas.length === 1} />)}
        {interesse ? <span className="interesse sim">{interesse}</span> : <Dificuldade nivel={dif} />}
      </div>
    </div>
  );
}

/** Etiqueta de dificuldade: barrinhas de 1 a 6 e o nome do nível. */
export function Dificuldade({ nivel }: { nivel: { id: number; nome: string; texto: string } }) {
  return <span className={`dificuldade d${nivel.id}`} title={nivel.texto}><i aria-hidden="true">{[1, 2, 3, 4, 5, 6].map((k) => <b key={k} className={k <= nivel.id ? 'on' : ''} />)}</i>{nivel.nome}</span>;
}

export function LeituraNegociacao({ jogo, j }: { jogo: Jogo; j: Jogador }) {
  const l = jogo.mercado.leitura(j);
  const boatos = (jogo.estado.rumores ?? []).filter((r) => r.jogadorId === j.id);
  return (
    <div className="leitura-neg">
      <div><small>No elenco</small><strong>{l.importancia}</strong></div>
      <div><small>Momento</small><strong className={l.momento === 'Em alta' ? 'pos' : l.momento === 'Em baixa' ? 'neg' : ''}>{l.momento}</strong></div>
      {j.clubeId !== jogo.estado.gestor.clubeId && <div><small>Contratar</small><Dificuldade nivel={jogo.mercado.dificuldade(j)} /></div>}
      {j.clubeId !== jogo.estado.gestor.clubeId && jogo.mercado.raizes(j).length > 0 && <div className="raizes"><small>O que o prende</small><span>{jogo.mercado.raizes(j).join('. ')}.</span></div>}
      {l.postura && <div><small>Postura do clube</small><strong className={l.tom}>{l.postura}</strong></div>}
      {l.faixa && <div><small>Deve pedir entre</small><strong>{dinheiro(l.faixa[0])} e {dinheiro(l.faixa[1])}</strong></div>}
      {boatos.length > 0 && <div className="boatos"><small>Na imprensa</small><span>{boatos.map((b) => `Ligado ao ${jogo.clube(b.clubeId).nomeCurto}`).join(' · ')}</span></div>}
    </div>
  );
}

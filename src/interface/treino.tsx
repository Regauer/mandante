/** Treino individual: posição nova, característica nova e quem está treinando agora. */
import { useState } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import { NOME_POSICAO, type Jogador } from '../nucleo/entidades/tipos';
import { faixaNota } from '../nucleo/entidades/categorias';
import { CARACTERISTICAS } from '../nucleo/entidades/caracteristicas';
import { CabecalhoCena } from './ambiente';
import { TabelaOrdenavel } from './componentes';
import { EmblemaEstilo } from './estilo-jogo';
import { FotoJogador } from './foto';
import type { PropsTela } from './telas';

const tempo = (dias: number) => (dias >= 21 ? `${Math.round(dias / 7)} semanas` : `${dias} dias`);
const PERTO = { perto: 'Parecida com a dele', media: 'Diferente da dele', longe: 'Muito diferente' };

function EmTreino({ jogo, j, aoMudar, comFoto = false, abrir }: { jogo: Jogo; j: Jogador; aoMudar: () => void; comFoto?: boolean; abrir?: () => void }) {
  const T = jogo.treino, a = j.aprendizado!, pct = Math.round(a.feito * 100);
  return (
    <article className="treino-curso">
      {comFoto ? <button className="treino-quem" onClick={abrir}><FotoJogador jogo={jogo} j={j} tamanho={54} /><span><strong>{j.apelido}</strong><small>{j.posicao}, {jogo.idade(j)} anos</small></span></button> : null}
      <div className="treino-andamento"><div><strong>{T.nome(a)}</strong><span className="mudo">{j.lesaoDias > 0 ? 'Parado até a lesão passar' : `Faltam ${tempo(T.faltam(j))}`}</span></div>
        <div className="barra larga" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Treino de ${T.nome(a)}`}><span style={{ width: `${pct}%` }} /></div></div>
      <b className="num">{pct}%</b><button className="btn" onClick={() => { T.parar(j.id); aoMudar(); }}>Interromper</button>
    </article>
  );
}

/** Aba Treino da ficha. */
export function TreinoJogador({ jogo, j, aoMudar }: { jogo: Jogo; j: Jogador; aoMudar: () => void }) {
  const T = jogo.treino, [aviso, setAviso] = useState<{ ok: boolean; motivo: string } | null>(null), agir = (r: { ok: boolean; motivo: string }) => { setAviso(r); aoMudar(); };
  const posicoes = T.posicoes(j), caracteristicas = T.caracteristicas(j), domina = T.domina(j), ocupadas = T.emCurso().length, a = j.aprendizado;
  return (
    <div className="treino-ficha">
      {a && <EmTreino jogo={jogo} j={j} aoMudar={() => { setAviso(null); aoMudar(); }} />}
      {aviso && <p className={aviso.ok ? 'pos' : 'neg'} role="status">{aviso.motivo}</p>}
      <p className="mudo">{ocupadas} de {T.vagas()} vagas de treino em uso. O prazo cai para quem é jovem, já conhece a posição ou joga nela, e com um CT melhor. Lesão para o treino.</p>
      {domina.length > 0 && <><h3>Posições que ele já domina</h3><div className="treino-lista">{domina.map((p) => <div key={p} className="treino-opcao"><span className="sigla-pos">{p}</span><span><strong>{NOME_POSICAO[p]}</strong><small>Rende como {overall(j, p)} ali</small></span><button className="btn" onClick={() => agir(T.tornarPrincipal(j.id, p))}>Tornar principal</button></div>)}</div></>}
      {posicoes.length > 0 && <><h3>Aprender uma posição</h3><div className="treino-lista">{posicoes.map((o) => (
        <div key={o.posicao} className="treino-opcao"><span className="sigla-pos">{o.posicao}</span><span><strong>{NOME_POSICAO[o.posicao]}</strong><small>{o.sabe >= 60 ? `Já jogou ali: conhece ${o.sabe}%` : PERTO[o.distancia]}</small></span>
          <span className="treino-ger" title="Geral nessa posição hoje e depois do treino"><i className={`nota ${faixaNota(o.hoje)}`}>{o.hoje}</i> → <i className={`nota ${faixaNota(o.depois)}`}>{o.depois}</i></span><span className="treino-prazo">{tempo(o.dias)}</span>
          <button className="btn primario" disabled={a?.posicao === o.posicao} onClick={() => agir(T.comecar(j.id, { posicao: o.posicao }))}>{a?.posicao === o.posicao ? 'Treinando' : a ? 'Trocar' : 'Treinar'}</button></div>))}</div></>}
      {j.posicao === 'GOL' && <p className="mudo">Goleiro não aprende posição de linha.</p>}
      <h3>Aprender uma característica</h3>
      {caracteristicas.length ? <div className="treino-lista">{caracteristicas.map((o) => (
        <div key={o.caracteristica} className="treino-opcao"><EmblemaEstilo c={o.caracteristica} tamanho={44} /><span><strong>{CARACTERISTICAS[o.caracteristica].nome}</strong><small>{CARACTERISTICAS[o.caracteristica].descricao}</small></span><span className="treino-prazo">{tempo(o.dias)}</span>
          <button className="btn primario" disabled={a?.caracteristica === o.caracteristica} onClick={() => agir(T.comecar(j.id, { caracteristica: o.caracteristica }))}>{a?.caracteristica === o.caracteristica ? 'Treinando' : a ? 'Trocar' : 'Treinar'}</button></div>))}</div>
        : <p className="mudo">{j.caracteristicas.length >= 4 ? 'Ele já tem quatro características, o máximo.' : 'Não há outra característica para a posição dele.'}</p>}
      {a && <p className="mudo">Trocar recomeça o prazo. O que ele já aprendeu da posição continua valendo.</p>}
    </div>
  );
}

/** Meu time > Treino: as vagas do CT e o elenco para escolher. */
export function TreinoTela({ jogo, atualizar, abrirJogador }: PropsTela) {
  const T = jogo.treino, clube = jogo.clubeDoGestor()!, curso = T.emCurso(), livres = Math.max(0, T.vagas() - curso.length), [quem, setQuem] = useState<string | null>(null), j = quem ? jogo.estado.jogadores[quem] : null;
  return (
    <>
      <CabecalhoCena lugar="treino" cores={clube.cores}><div><h1>Treino individual</h1><p className="lead" style={{ margin: 0 }}>Ensine uma posição ou uma característica. O CT nível {Math.round(clube.nivelTreino)} comporta {T.vagas()} jogadores ao mesmo tempo.</p></div></CabecalhoCena>
      <div className="grade treino-grade">
        <div className="bloco"><h2>Treinando agora</h2>
          {curso.map((x) => <EmTreino key={x.id} jogo={jogo} j={x} comFoto aoMudar={atualizar} abrir={() => setQuem(x.id)} />)}
          {livres > 0 && <p className="mudo">{curso.length ? `${livres} vaga${livres > 1 ? 's' : ''} livre${livres > 1 ? 's' : ''}.` : 'Ninguém treinando ainda.'} Escolha um jogador na lista.</p>}
          <TabelaOrdenavel linhas={jogo.elenco(clube.id)} chave={(x) => x.id} aoClicar={(x) => setQuem(x.id)} classeLinha={(x) => (x.id === quem ? 'destaque' : '')}
            colunas={[{ id: 'nome', rotulo: 'Jogador', valor: (x) => x.apelido, render: (x) => <span className="treino-nome"><FotoJogador jogo={jogo} j={x} tamanho={34} />{x.apelido}</span> }, { id: 'pos', rotulo: 'Pos.', valor: (x) => x.posicao }, { id: 'idade', rotulo: 'Idade', valor: (x) => jogo.idade(x), num: true }, { id: 'ger', rotulo: 'GER', valor: (x) => overall(x), num: true }, { id: 'treino', rotulo: 'Treino', valor: (x) => (x.aprendizado ? T.nome(x.aprendizado) : '') }]} />
        </div>
        <div className="bloco treino-lado">{j ? <><div className="treino-cab"><FotoJogador jogo={jogo} j={j} tamanho={64} /><div><h2>{j.nome}</h2><span className="mudo">{NOME_POSICAO[j.posicao]}, GER {overall(j)}</span></div><button className="btn" onClick={() => abrirJogador(j)}>Ver ficha</button></div><TreinoJogador key={j.id} jogo={jogo} j={j} aoMudar={atualizar} /></> : <p className="vazio">Escolha um jogador para ver o que ele pode aprender e em quanto tempo.</p>}</div>
      </div>
    </>
  );
}

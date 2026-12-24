/** Empréstimos: quem está com você, quem você cedeu e quem vale pedir. */
import { useMemo, useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import type { Jogador } from '../nucleo/entidades/tipos';
import { CartaoJogador } from './cartao-jogador';
import { NomeClube } from './componentes';
import { FotoJogador } from './foto';

export function EmprestimosTela({
  jogo,
  abrirJogador,
  atualizar,
}: {
  jogo: Jogo;
  abrirJogador: (j: Jogador) => void;
  atualizar: () => void;
}) {
  const n = jogo.negocios;
  const comigo = n.emprestadosParaMim();
  const fora = n.emprestadosPorMim();
  const aberta = !!jogo.mercado.janelaAtual();
  const olheiros = jogo.olheiros.lista();

  const sugeridos = useMemo(
    () =>
      aberta && olheiros.length
        ? n.sugestoes(4 + 2 * olheiros.reduce((s, o) => s + o.nivel, 0))
        : [],
    [jogo, jogo.estado.dia, aberta, olheiros.length],
  );
  const [retorno, setRetorno] = useState<{ ok: boolean; motivo: string } | null>(null);

  return (
    <>
      {retorno && <p className={`retorno ${retorno.ok ? 'pos' : 'neg'}`}>{retorno.motivo}</p>}
      <div className="grade grade-2" style={{ marginBottom: 18 }}>
        <section className="bloco">
          <h2>Jogando com você</h2>
          {comigo.length === 0 ? (
            <p className="mudo">Ninguém ainda.</p>
          ) : (
            comigo.map((j) => (
              <div key={j.id} className="linha-emprestimo">
                <FotoJogador jogo={jogo} j={j} tamanho={46} />
                <button className="link" onClick={() => abrirJogador(j)}>
                  <strong>{j.apelido}</strong>
                </button>
                <span className="mudo">
                  do <NomeClube clube={jogo.clube(j.emprestimo!.donoId)} tamanho={18} curto />, você
                  paga {Math.round(j.emprestimo!.paga * 100)}%
                </span>
                {j.emprestimo!.opcao && (
                  <button
                    className="btn primario"
                    onClick={() => {
                      setRetorno(n.exercerOpcao(j.id));
                      atualizar();
                    }}
                  >
                    Comprar por {dinheiro(j.emprestimo!.opcao)}
                  </button>
                )}
              </div>
            ))
          )}
        </section>
        <section className="bloco">
          <h2>Cedidos por você</h2>
          {fora.length === 0 ? (
            <p className="mudo">Ninguém ainda.</p>
          ) : (
            fora.map((j) => (
              <div key={j.id} className="linha-emprestimo">
                <FotoJogador jogo={jogo} j={j} tamanho={46} />
                <button className="link" onClick={() => abrirJogador(j)}>
                  <strong>{j.apelido}</strong>
                </button>
                <span className="mudo">
                  no <NomeClube clube={jogo.clube(j.clubeId!)} tamanho={18} curto />
                </span>
                <b>
                  {j.temporada.jogos} {j.temporada.jogos === 1 ? 'jogo' : 'jogos'},{' '}
                  {j.temporada.gols} {j.temporada.gols === 1 ? 'gol' : 'gols'}
                </b>
              </div>
            ))
          )}
        </section>
      </div>
      <h2>Indicados pelos olheiros para empréstimo</h2>
      {!aberta ? (
        <p className="vazio">A janela está fechada. As sugestões voltam quando ela abrir.</p>
      ) : !olheiros.length ? (
        <p className="vazio">
          Sem olheiro, ninguém indica reforços. Contrate um em Procurar jogador, ou pesquise e peça
          o empréstimo pela ficha.
        </p>
      ) : sugeridos.length === 0 ? (
        <p className="vazio">Nenhum reserva do seu nível disponível agora.</p>
      ) : (
        <div className="cartoes">
          {sugeridos.map((j) => (
            <CartaoJogador
              key={j.id}
              jogo={jogo}
              j={j}
              interesse="Aceita vir"
              aoAbrir={() => abrirJogador(j)}
              aoObservar={() => {
                jogo.mercado.alternarObservado(j.id);
                atualizar();
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}

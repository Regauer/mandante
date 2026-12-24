/** Categorias de base: garotos que ainda não estão no profissional. O gestor promove, dispensa e define o foco do treino. */
import { Ajuda } from './dicas';
import { CabecalhoCena } from './ambiente';
import { useState } from 'react';
import { dinheiro } from '../aplicacao/jogo';
import { faixaNota, notasCategorias } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import { NOME_POSICAO, type AtributoJogo } from '../nucleo/entidades/tipos';
import { FotoJogador } from './foto';
import { SeletorPlano } from './plano';
import type { PropsTela } from './telas';

export function BaseTela({ jogo, atualizar }: PropsTela) {
  const clube = jogo.clubeDoGestor()!;
  const base = [...jogo.base()].sort((a, b) => b.potEstimado[1] - a.potEstimado[1]);
  const [aviso, setAviso] = useState('');

  const agir = (r: { ok: boolean; motivo: string }) => {
    setAviso(r.motivo);
    atualizar();
  };

  return (
    <>
      <CabecalhoCena lugar="treino" cores={jogo.clubeDoGestor()!.cores}>
        <div>
          <h1>
            Categorias de base{' '}
            <Ajuda>
              Garotos que treinam no clube. Uma nova geração chega no começo de cada temporada. Quem
              faz 19 anos sem ser promovido é liberado. Investir na base (Finanças) melhora quem
              chega.
            </Ajuda>
          </h1>
          <p className="lead" style={{ margin: 0 }}>
            Nível da base: {clube.nivelBase}/95 · CT: {clube.nivelTreino}/95.
          </p>
        </div>
      </CabecalhoCena>
      {aviso && <p className="retorno pos">{aviso}</p>}
      {base.length === 0 ? (
        <p className="vazio">
          A base está vazia no momento. A próxima geração chega no começo da temporada.
        </p>
      ) : (
        <div className="grade-base">
          {base.map((j) => {
            const o = Math.round(overall(j));
            const cats = notasCategorias(j.posicao, (a: AtributoJogo) => j.atr[a]);
            return (
              <article key={j.id} className="cartao-base">
                <header>
                  <FotoJogador jogo={jogo} j={j} tamanho={64} />
                  <div>
                    <strong>{j.nome}</strong>
                    <span className="mudo">
                      {NOME_POSICAO[j.posicao]} · {jogo.idade(j)} anos · {j.nacionalidade}
                    </span>
                  </div>
                  <div className="base-notas">
                    <span className={`nota ${faixaNota(o)}`} title="Geral hoje">
                      {o}
                    </span>
                    <span className="pot" title="Potencial estimado pela comissão">
                      {j.potEstimado[0]}–{j.potEstimado[1]}
                    </span>
                  </div>
                </header>
                <div className="cr-cats">
                  {cats.map(({ categoria, nota }) => (
                    <span key={categoria.id}>
                      <small>{categoria.sigla}</small>
                      <b className={`nota ${faixaNota(nota)}`}>{nota}</b>
                    </span>
                  ))}
                </div>
                <SeletorPlano jogo={jogo} j={j} aoMudar={atualizar} />
                <footer>
                  <button
                    className="btn primario"
                    title={`Salário ao subir: cerca de ${dinheiro(Math.max(j.contrato?.salario ?? 0, 1500))} por mês`}
                    onClick={() => agir(jogo.promoverDaBase(j.id))}
                  >
                    Promover ao profissional
                  </button>
                  <button className="btn" onClick={() => agir(jogo.dispensarDaBase(j.id))}>
                    Dispensar
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}

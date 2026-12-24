/** Comissão técnica: seis cargos com estrelas; clicar mostra três candidatos para o lugar. */
import { Ajuda } from './dicas';
import { useState } from 'react';
import { CARGOS, type CargoId } from '../aplicacao/comissao';
import { dinheiro } from '../aplicacao/jogo';
import { Janela } from './componentes';
import { Rosto } from './rosto';
import { toque } from './sons';
import type { PropsTela } from './telas';

export const Estrelas = ({ n }: { n: number }) => (
  <span className="estrelas" role="img" aria-label={`${n} de 5 estrelas`}>
    {[1, 2, 3, 4, 5].map((k) => (
      <svg key={k} viewBox="0 0 24 24" className={k <= n ? 'cheia' : ''} aria-hidden="true">
        <path d="M12 2.600l2.900 6.100 6.600.9-4.800 4.600 1.200 6.600-5.900-3.200-5.900 3.200 1.200-6.600L2.500 9.600l6.600-.9z" />
      </svg>
    ))}
  </span>
);

export function ComissaoTela({ jogo, atualizar }: PropsTela) {
  const C = jogo.comissao;
  const clube = jogo.clubeDoGestor()!;
  const [aberto, setAberto] = useState<CargoId | null>(null);
  const [aviso, setAviso] = useState<{ ok: boolean; motivo: string } | null>(null);
  const zoeira = clube.reputacao < 60 ? 45 : 18;

  const cargo = CARGOS.find((c) => c.id === aberto);
  const atual = aberto ? C.membro(aberto) : null;

  return (
    <>
      <div className="fin-topo">
        <div>
          <h1>
            Comissão técnica <Ajuda>Quem você contrata vai junto se mudar de clube.</Ajuda>
          </h1>
        </div>
        <div className="fin-numeros">
          <div>
            <span>Custo da equipe</span>
            <strong>{dinheiro(C.custoMensal())} por mês</strong>
          </div>
        </div>
      </div>
      {aviso && (
        <p className={`retorno ${aviso.ok ? 'pos' : 'neg'}`} role="status">
          {aviso.motivo}
        </p>
      )}
      <div className="ct-grade">
        {CARGOS.map((c) => {
          const m = C.membro(c.id);
          return (
            <button
              key={c.id}
              className="ct-cargo"
              onClick={() => {
                setAberto(c.id);
                setAviso(null);
              }}
            >
              <Rosto
                semente={m.semente}
                idade={m.idade}
                feminino={m.feminino}
                roupa={clube.cores[0]}
                tamanho={92}
                zoeira={zoeira}
              />
              <span>
                <small>{c.nome}</small>
                <strong>{m.nome}</strong>
                <Estrelas n={m.estrelas} />
                <span>
                  {c.faz}: {C.textoEfeito(c.id, m.estrelas).toLowerCase()}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {cargo && atual && (
        <Janela estreita aoFechar={() => setAberto(null)}>
          <h2>{cargo.nome}</h2>
          <p className="mudo" style={{ marginTop: 0 }}>
            {cargo.faz}. Hoje: {atual.nome}, {C.textoEfeito(cargo.id, atual.estrelas).toLowerCase()}
            {atual.daCasa ? ', da equipe do clube' : ''}. Os nomes mudam todo mês.
          </p>
          <div className="ct-candidatos">
            {C.candidatos(cargo.id).map((x) => (
              <div key={x.semente}>
                <Rosto
                  semente={x.semente}
                  idade={x.idade}
                  feminino={x.feminino}
                  roupa={clube.cores[0]}
                  tamanho={70}
                  zoeira={zoeira}
                />
                <span>
                  <strong>{x.nome}</strong>
                  <Estrelas n={x.estrelas} />
                  <span className={x.estrelas > atual.estrelas ? 'pos' : 'mudo'}>
                    {C.textoEfeito(cargo.id, x.estrelas)}
                  </span>
                </span>
                <span className="ct-preco">
                  <strong>{dinheiro(x.salario)}</strong>
                  <small>por mês, mais {dinheiro(x.luvas)} de luvas</small>
                </span>
                <button
                  className={`btn ${x.estrelas > atual.estrelas ? 'primario' : ''}`}
                  onClick={() => {
                    const r = C.contratar(cargo.id, x.semente);
                    setAviso(r);
                    if (r.ok) {
                      toque('aplicar');
                      setAberto(null);
                    }
                    atualizar();
                  }}
                >
                  Contratar
                </button>
              </div>
            ))}
          </div>
          {aviso && !aviso.ok && <p className="neg">{aviso.motivo}</p>}
        </Janela>
      )}
    </>
  );
}

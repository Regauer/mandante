/** Olheiros: quem está procurando, o que procura e o que já achou. É o que o mercado mostra antes de qualquer pesquisa. */
import { Ajuda } from './dicas';
import { useEffect, useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { REGRAS_OLHEIROS } from '../aplicacao/olheiros';
import { NOME_POSICAO, POSICOES, type Jogador, type Posicao } from '../nucleo/entidades/tipos';
import { CartaoJogador } from './cartao-jogador';
import { Icone } from './icones';
import { Rosto } from './rosto';

const quando = (d: number) => (d <= 0 ? 'hoje' : d === 1 ? 'amanhã' : `em ${d} dias`);

export function PainelOlheiros({
  jogo,
  abrirJogador,
  atualizar,
}: {
  jogo: Jogo;
  abrirJogador: (j: Jogador) => void;
  atualizar: () => void;
}) {
  const o = jogo.olheiros;
  const lista = o.lista();
  const achados = o.achados();
  const precisa = o.necessidades().slice(0, 3);
  const clube = jogo.clubeDoGestor()!;
  const [contratando, setContratando] = useState(false);
  const [retorno, setRetorno] = useState<{ ok: boolean; motivo: string } | null>(null);

  const agir = (f: () => void) => {
    f();
    atualizar();
  };

  // abrir a tela apaga o aviso de novidades do menu
  useEffect(() => {
    o.marcarVisto();
  }, [o, jogo.estado.dia]);
  const grupos = new Map<string, typeof achados>();

  for (const x of achados) {
    if (!grupos.has(x.a.motivo)) grupos.set(x.a.motivo, []);
    grupos.get(x.a.motivo)!.push(x);
  }

  return (
    <div className="olheiros">
      <div className="olheiros-equipe">
        {lista.map((x) => {
          const n = o.nivel(x);
          return (
            <section key={x.id} className="olheiro">
              <Rosto
                semente={x.pessoa.semente}
                idade={x.pessoa.idade}
                feminino={x.pessoa.feminino}
                roupa={clube.cores[0]}
                tamanho={64}
              />
              <div className="olheiro-quem">
                <strong>{x.pessoa.nome}</strong>
                <span className="mudo">
                  Olheiro {n.nome.toLowerCase()} · {dinheiro(n.salario)}/mês
                </span>
                <span className="olheiro-nivel" role="img" aria-label={`Nível ${n.nivel} de 5`}>
                  {[1, 2, 3, 4, 5].map((k) => (
                    <i key={k} className={k <= n.nivel ? 'on' : ''} />
                  ))}
                </span>
              </div>
              <div className="olheiro-missao">
                <label>
                  Procurar{' '}
                  <select
                    value={x.posicao}
                    onChange={(e) =>
                      agir(() =>
                        o.definirMissao(x.id, e.target.value as Posicao | 'auto', x.perfil),
                      )
                    }
                  >
                    <option value="auto">O que o clube precisa</option>
                    {POSICOES.map((p) => (
                      <option key={p} value={p}>
                        {NOME_POSICAO[p]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Tipo{' '}
                  <select
                    value={x.perfil}
                    onChange={(e) => agir(() => o.definirMissao(x.id, x.posicao, e.target.value))}
                  >
                    {REGRAS_OLHEIROS.perfis.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="olheiro-fim">
                <span>Próximo relatório {quando(x.proximo - jogo.estado.dia)}</span>
                <button
                  className="link"
                  onClick={() => {
                    if (confirm(`Dispensar ${x.pessoa.nome}?`)) agir(() => o.dispensar(x.id));
                  }}
                >
                  Dispensar
                </button>
              </div>
            </section>
          );
        })}
        {lista.length < REGRAS_OLHEIROS.maximo && !contratando && (
          <button className="olheiro-novo" onClick={() => setContratando(true)}>
            <Icone nome="buscar" /> Contratar {lista.length ? 'outro ' : 'um '}olheiro
          </button>
        )}
      </div>
      {contratando && (
        <section className="bloco">
          <h2>Quem aceita trabalhar com você</h2>
          <div className="linha-acoes">
            {o.candidatos().map((c) => (
              <button
                key={c.nivel}
                className="btn"
                onClick={() => {
                  setRetorno(o.contratar(c.nivel));
                  setContratando(false);
                  atualizar();
                }}
              >
                {c.nome} · {dinheiro(c.salario)}/mês
              </button>
            ))}
            <button className="link" onClick={() => setContratando(false)}>
              Agora não
            </button>
          </div>
          <Ajuda>Olheiro melhor acha mais nomes por semana e erra menos na indicação.</Ajuda>
        </section>
      )}
      {retorno && <p className={`retorno ${retorno.ok ? 'pos' : 'neg'}`}>{retorno.motivo}</p>}
      {precisa.length > 0 && lista.length > 0 && (
        <p className="olheiros-precisa">
          <strong>O que o time precisa:</strong>{' '}
          {precisa.map((n) => o.textoNecessidade(n)).join('. ')}.
        </p>
      )}
      {lista.length === 0 ? (
        <p className="vazio">Sem olheiro. Contrate um ou pesquise acima.</p>
      ) : achados.length === 0 ? (
        <p className="vazio">
          Nenhum achado ainda. O próximo relatório sai{' '}
          {quando(Math.min(...lista.map((x) => x.proximo)) - jogo.estado.dia)}. Se preferir,
          pesquise pelo nome ou pelos filtros acima.
        </p>
      ) : (
        [...grupos].map(([motivo, l]) => (
          <section key={motivo} className="achados">
            <h2>{motivo}</h2>
            <div className="cartoes">
              {l.map(({ j, a }) => (
                <div key={j.id} className="achado">
                  <CartaoJogador
                    jogo={jogo}
                    j={j}
                    aoAbrir={() => abrirJogador(j)}
                    aoObservar={() => agir(() => jogo.mercado.alternarObservado(j.id))}
                  />
                  <div className="achado-pe">
                    <span className="mudo">
                      {jogo.estado.dia - a.dia < 7
                        ? 'Achado esta semana'
                        : `Achado há ${jogo.estado.dia - a.dia} dias`}
                    </span>
                    <button className="link" onClick={() => agir(() => o.descartar(j.id))}>
                      Não interessa
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

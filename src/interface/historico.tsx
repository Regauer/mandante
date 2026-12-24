import { CabecalhoCena } from './ambiente';
import { useState } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import type { Conquista } from '../aplicacao/conquistas';
import type { PremioJogador, ResumoTemporada } from '../nucleo/entidades/tipos';
import { Escudo, NomeClube, Segmentado } from './componentes';
import type { PropsTela } from './telas';
import { Trofeu } from './trofeu';

const ICONE_NIVEL: Record<Conquista['nivel'], string> = {
  bronze: '🥉',
  prata: '🥈',
  ouro: '🥇',
  lenda: '🏆',
};

export function HistoricoTela({ jogo }: PropsTela) {
  const g = jogo.estado.gestor;
  const [aba, setAba] = useState<'carreira' | 'conquistas' | 'premios' | 'campeoes'>('carreira');
  const feitas = new Set((g.conquistas ?? []).map((c) => c.id));
  const meuEstadual = g.clubeId ? jogo.estadualDo(g.clubeId) : null;

  const comps = [
    ...jogo
      .ligas()
      .filter((c) => !c.grupo && (c.pais ?? 'BRA') === 'BRA')
      .sort((a, b) => a.nivel - b.nivel)
      .map((c) => ({ id: c.id, nome: c.nomeCurto })),
    ...(jogo.copas.regra('lib')
      ? [
          { id: 'lib', nome: jogo.nomeCopa('lib', true) },
          { id: 'sul', nome: jogo.nomeCopa('sul', true) },
        ]
      : []),
    ...(jogo.estado.historico.some((h) => h.campeoes['mundial'])
      ? [{ id: 'mundial', nome: 'Mundial' }]
      : []),
    ...(jogo.estado.historico.some((h) => h.campeoes['intercontinental'])
      ? [{ id: 'intercontinental', nome: jogo.nomeCopa('intercontinental', true) }]
      : []),
    ...(Object.values(jogo.estado.competicoes).some((c) => c.grupo)
      ? [{ id: 'serie-d', nome: 'Série D' }]
      : []),
    ...['ucl', 'uel', 'uecl', 'cafcl', 'cafcc', 'afccl', 'afc2', 'ccc']
      .filter((id) => jogo.estado.historico.some((h) => h.campeoes[id]))
      .map((id) => ({ id, nome: jogo.copas.nome(id) })),
    { id: 'copa-br', nome: jogo.nomeCopa('copa-br', true) },
    ...(meuEstadual?.estadual
      ? [{ id: meuEstadual.estadual.copa, nome: meuEstadual.nomeCurto }]
      : []),
  ];
  const r = g.recordes ?? {};

  return (
    <>
      <CabecalhoCena lugar="trofeus" cores={jogo.clubeDoGestor()?.cores ?? ['#ffc23d', '#ffffff']}>
        <div>
          <h1>Histórico</h1>
          <p className="lead" style={{ margin: 0 }}>
            {g.nome} · reputação {g.reputacao} · {g.titulos.length} título(s) · {g.jogosTotal ?? 0}{' '}
            jogos · {feitas.size} de {jogo.conquistas.todas().length} conquistas
          </p>
        </div>
        <Segmentado
          opcoes={[
            { v: 'carreira', rotulo: 'Carreira' },
            { v: 'conquistas', rotulo: 'Conquistas' },
            { v: 'premios', rotulo: 'Prêmios' },
            { v: 'campeoes', rotulo: 'Campeões' },
          ]}
          valor={aba}
          aoMudar={setAba}
        />
      </CabecalhoCena>
      {aba === 'carreira' && (
        <div className="grade grade-2">
          <div className="bloco">
            <h2>Temporadas</h2>
            {g.historico.length === 0 ? (
              <p className="mudo">A primeira temporada ainda está em andamento.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Temp.</th>
                    <th>Clube</th>
                    <th className="n">Pos.</th>
                    <th className="n">Meta</th>
                    <th className="n">V-E-D</th>
                  </tr>
                </thead>
                <tbody>
                  {g.historico.map((h) => (
                    <tr key={h.temporada + h.clubeId}>
                      <td>{h.temporada}</td>
                      <td>
                        <NomeClube clube={jogo.clube(h.clubeId)} tamanho={16} curto />
                      </td>
                      <td className={`n ${h.posicao <= h.objetivo ? 'pos' : 'neg'}`}>
                        {h.posicao}º
                      </td>
                      <td className="n mudo">{h.objetivo}º</td>
                      <td className="n">
                        {h.vitorias}-{h.empates}-{h.derrotas}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <h2 style={{ marginTop: 18 }}>Sala de troféus</h2>
            {g.titulos.length === 0 ? (
              <p className="mudo">Nenhum troféu ainda.</p>
            ) : (
              <div className="estante">
                {[...new Set(g.titulos.map((t) => t.competicaoId))].map((id) => {
                  const l = g.titulos.filter((t) => t.competicaoId === id);
                  return (
                    <div
                      key={id}
                      className="estante-taca"
                      title={l
                        .map((t) => `${t.temporada}: ${jogo.clube(t.clubeId).nomeCurto}`)
                        .join('\n')}
                    >
                      <Trofeu jogo={jogo} id={id} tamanho={132} classe="brilha" />
                      {l.length > 1 && <b>{l.length}x</b>}
                      <strong>{jogo.copas.nome(id)}</strong>
                      <span className="mudo">{l.map((t) => t.temporada).join(', ')}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="bloco">
            <h2>Recordes do seu trabalho</h2>
            <table>
              <tbody>
                <tr>
                  <td className="mudo">Clássicos</td>
                  <td>
                    {g.classicos
                      ? `${g.classicos.v} vitórias, ${g.classicos.e} empates e ${g.classicos.d} derrotas`
                      : '—'}
                  </td>
                </tr>
                {(
                  [
                    ['maiorVitoria', 'Maior vitória'],
                    ['maiorSequencia', 'Mais vitórias seguidas'],
                    ['maiorInvencibilidade', 'Maior invencibilidade'],
                    ['maiorPublico', 'Maior público'],
                    ['maiorVenda', 'Maior venda'],
                    ['maiorCompra', 'Maior contratação'],
                  ] as const
                ).map(([k, rot]) => (
                  <tr key={k}>
                    <td className="mudo">{rot}</td>
                    <td>
                      {r[k] ? (
                        <>
                          {r[k]!.texto} <span className="mudo">({r[k]!.temporada})</span>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {aba === 'conquistas' && (
        <div className="conquistas">
          {jogo.conquistas.todas().map((c) => {
            const feita = (g.conquistas ?? []).find((x) => x.id === c.id);
            return (
              <div key={c.id} className={`conquista ${c.nivel} ${feita ? 'feita' : ''}`}>
                <span className="medalha">{feita ? ICONE_NIVEL[c.nivel] : '🔒'}</span>
                <div>
                  <strong>{c.nome}</strong>
                  <p>{c.descricao}</p>
                  {feita && (
                    <span className="mudo">
                      {feita.temporada}
                      {feita.clubeId ? ` · ${jogo.estado.clubes[feita.clubeId]?.nomeCurto}` : ''}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {aba === 'premios' &&
        (jogo.estado.historico.length === 0 ? (
          <p className="vazio">Os prêmios saem no fim da temporada.</p>
        ) : (
          <div className="grade grade-2">
            {[...jogo.estado.historico]
              .reverse()
              .slice(0, 6)
              .flatMap((h) =>
                Object.entries(h.premios ?? {}).map(([cid, pr]) => (
                  <div key={h.temporada + cid} className="bloco">
                    <h2>
                      {jogo.copas.nome(cid)} {h.temporada}
                    </h2>
                    <ListaPremios
                      jogo={jogo}
                      itens={[
                        ['Craque', pr.craque],
                        ['Artilheiro', pr.artilheiro],
                        ['Garçom', pr.garcom],
                        ['Revelação', pr.revelacao],
                        ['Melhor goleiro', pr.goleiro],
                      ]}
                    />
                    <h3 style={{ marginTop: 10 }}>Seleção</h3>
                    <p style={{ margin: 0 }}>{pr.selecao.map((s) => s.nome).join(' · ')}</p>
                  </div>
                )),
              )}
          </div>
        ))}
      {aba === 'campeoes' &&
        (jogo.estado.historico.length === 0 ? (
          <p className="vazio">Nenhuma temporada concluída ainda.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Temp.</th>
                {comps.map((c) => (
                  <th key={c.id}>
                    <Trofeu jogo={jogo} id={c.id} tamanho={46} />
                    {c.nome}
                  </th>
                ))}
                <th>Artilheiro da Série A</th>
              </tr>
            </thead>
            <tbody>
              {[...jogo.estado.historico].reverse().map((h: ResumoTemporada) => {
                const art = h.artilheiros[comps[0].id];
                return (
                  <tr key={h.temporada}>
                    <td>{h.temporada}</td>
                    {comps.map((c) => (
                      <td key={c.id}>
                        {h.campeoes[c.id] && (
                          <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                            <Escudo clube={jogo.clube(h.campeoes[c.id])} tamanho={16} />
                            {jogo.clube(h.campeoes[c.id]).nomeCurto}
                          </span>
                        )}
                      </td>
                    ))}
                    <td className="mudo">{art ? `${art.nome} (${art.gols})` : ''}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ))}
    </>
  );
}

function ListaPremios({
  jogo,
  itens,
}: {
  jogo: Jogo;
  itens: [string, PremioJogador | undefined][];
}) {
  const meu = jogo.estado.gestor.clubeId;

  return (
    <table>
      <tbody>
        {itens
          .filter(([, p]) => p)
          .map(([rot, p]) => (
            <tr key={rot} className={p!.clubeId === meu ? 'destaque' : ''}>
              <td className="mudo">{rot}</td>
              <td>{p!.nome}</td>
              <td>
                {p!.clubeId ? <NomeClube clube={jogo.clube(p!.clubeId)} tamanho={14} curto /> : '—'}
              </td>
              <td className="n mudo">{p!.valor}</td>
            </tr>
          ))}
      </tbody>
    </table>
  );
}

/** Avisos flutuantes de conquista. */
export function Brindes({
  itens,
  aoFechar,
}: {
  itens: Conquista[];
  aoFechar: (id: string) => void;
}) {
  return (
    <div className="brindes" aria-live="polite">
      {itens.map((c) => (
        <div
          key={c.id}
          className={`brinde ${c.nivel}`}
          onClick={() => aoFechar(c.id)}
          role="status"
        >
          <span className="medalha">{ICONE_NIVEL[c.nivel]}</span>
          <div>
            <small>Conquista desbloqueada</small>
            <strong>{c.nome}</strong>
            <span>{c.descricao}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

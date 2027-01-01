import { useState } from 'react';
import type { Conquista } from '../aplicacao/conquistas';
import type { ResumoTemporada } from '../nucleo/entidades/tipos';
import { Escudo, NomeClube, Segmentado, Vazio } from './componentes';
import type { PropsTela } from './telas';
import { MelhoresDoMes, PremiosDaTemporada } from './premios';
import { Album } from './album';
import { FotoJogador } from './foto';
import { Trofeu } from './trofeu';
import { TrofeuIndividual } from './trofeu-individual';

const ICONE_NIVEL: Record<Conquista['nivel'], string> = { bronze: '🥉', prata: '🥈', ouro: '🥇', lenda: '🏆' };

export function HistoricoTela({ jogo, abrirJogador }: PropsTela) {
  const g = jogo.estado.gestor;
  const [aba, setAba] = useState<'carreira' | 'album' | 'conquistas' | 'premios' | 'campeoes'>('carreira');
  const feitas = new Set((g.conquistas ?? []).map((c) => c.id));
  const meuEstadual = g.clubeId ? jogo.estadualDo(g.clubeId) : null;
  const comps = [...jogo.ligas().filter((c) => !c.grupo && (c.pais ?? 'BRA') === 'BRA').sort((a, b) => a.nivel - b.nivel).map((c) => ({ id: c.id, nome: c.nomeCurto })), ...(jogo.copas.regra('lib') ? [{ id: 'lib', nome: jogo.nomeCopa('lib', true) }, { id: 'sul', nome: jogo.nomeCopa('sul', true) }] : []), ...(jogo.estado.historico.some((h) => h.campeoes['mundial']) ? [{ id: 'mundial', nome: 'Mundial' }] : []), ...(jogo.estado.historico.some((h) => h.campeoes['intercontinental']) ? [{ id: 'intercontinental', nome: jogo.nomeCopa('intercontinental', true) }] : []), ...(Object.values(jogo.estado.competicoes).some((c) => c.grupo) ? [{ id: 'serie-d', nome: 'Série D' }] : []), ...['ucl', 'uel', 'uecl', 'cafcl', 'cafcc', 'afccl', 'afc2', 'ccc'].filter((id) => jogo.estado.historico.some((h) => h.campeoes[id])).map((id) => ({ id, nome: jogo.copas.nome(id) })), { id: 'copa-br', nome: jogo.nomeCopa('copa-br', true) }, ...(meuEstadual?.estadual ? [{ id: meuEstadual.estadual.copa, nome: meuEstadual.nomeCurto }] : [])];
  const r = g.recordes ?? {};
  return (
    <>
      <div className="cabecalho">
        <div><h1>Histórico</h1><p className="lead" style={{ margin: 0 }}>{g.nome} · reputação {g.reputacao} · {g.titulos.length} {g.titulos.length === 1 ? 'título' : 'títulos'} · {g.jogosTotal ?? 0} jogos · {feitas.size} de {jogo.conquistas.todas().length} conquistas</p></div>
        <Segmentado opcoes={[{ v: 'carreira', rotulo: 'Carreira' }, { v: 'album', rotulo: 'Álbum' }, { v: 'conquistas', rotulo: 'Conquistas' }, { v: 'premios', rotulo: 'Prêmios' }, { v: 'campeoes', rotulo: 'Campeões' }]} valor={aba} aoMudar={setAba} />
      </div>

      {aba === 'carreira' && (
        <div className="grade grade-2">
          <div className="bloco">
            <h2>Temporadas</h2>
            {g.historico.length === 0 ? <p className="mudo">A primeira temporada ainda está em andamento.</p> : (
              <table><thead><tr><th>Temp.</th><th>Clube</th><th className="n">Pos.</th><th className="n">Meta</th><th className="n">V-E-D</th></tr></thead>
                <tbody>{g.historico.map((h) => (
                  <tr key={h.temporada + h.clubeId}><td>{h.temporada}</td><td><NomeClube clube={jogo.clube(h.clubeId)} tamanho={16} curto /></td>
                    <td className={`n ${h.posicao <= h.objetivo ? 'pos' : 'neg'}`}>{h.posicao}º</td><td className="n mudo">{h.objetivo}º</td><td className="n">{h.vitorias}-{h.empates}-{h.derrotas}</td></tr>
                ))}</tbody></table>
            )}
            <h2 style={{ marginTop: 18 }}>Sala de troféus</h2>
            {g.titulos.length === 0 ? <p className="mudo">Nenhum troféu ainda.</p> : (
              <div className="estante">{[...new Set(g.titulos.map((t) => t.competicaoId))].map((id) => { const l = g.titulos.filter((t) => t.competicaoId === id); return (
                <div key={id} className="estante-taca" title={l.map((t) => `${t.temporada}: ${jogo.clube(t.clubeId).nomeCurto}`).join('\n')}><Trofeu jogo={jogo} id={id} tamanho={132} classe="brilha" />{l.length > 1 && <b>{l.length}x</b>}<strong>{jogo.copas.nome(id)}</strong><span className="mudo">{l.map((t) => t.temporada).join(', ')}</span></div>
              ); })}</div>
            )}
          </div>
          <div className="bloco">
            {(['gols', 'jogos'] as const).map((c) => { const l = jogo.memoria.feitos.maiores(c), max = l[0]?.valor ?? 1; return l.length > 1 && <section key={c} className="maiores"><h2>{c === 'gols' ? 'Quem mais marcou com você' : 'Quem mais jogou com você'}</h2><ol>{l.map((x) => { const j = jogo.estado.jogadores[x.id]; return <li key={x.id}><button disabled={!j} onClick={() => j && abrirJogador(j)}>{j ? <FotoJogador jogo={jogo} j={j} tamanho={40} /> : <span />}<span><strong>{x.nome}</strong>{x.saiu && <small> não está mais no clube</small>}<i><b style={{ width: `${(x.valor / max) * 100}%` }} /></i></span><b className="num">{x.valor}</b></button></li>; })}</ol></section>; })}
            {!!g.premiados?.length && <><h2>Prêmios dos seus jogadores</h2><div className="estante">{[...g.premiados].reverse().slice(0, 12).map((p, i) => <div key={i} className="estante-taca"><TrofeuIndividual jogo={jogo} id={p.id} compId={p.compId} tamanho={96} classe="brilha" /><strong>{jogo.estado.jogadores[p.jogadorId]?.apelido ?? 'Jogador'}</strong><span className="mudo">{jogo.premios.titulo(p)}, {p.ano}</span></div>)}</div></>}
            <h2>Recordes do seu trabalho</h2>
            <table><tbody>
              <tr><td className="mudo">Clássicos</td><td>{g.classicos ? `${g.classicos.v} V, ${g.classicos.e} E, ${g.classicos.d} D` : '—'}</td></tr>
              {([['maiorVitoria', 'Maior vitória'], ['maiorSequencia', 'Mais vitórias seguidas'], ['maiorInvencibilidade', 'Maior invencibilidade'], ['maiorPublico', 'Maior público'], ['maiorVenda', 'Maior venda'], ['maiorCompra', 'Maior contratação']] as const).map(([k, rot]) => (
                <tr key={k}><td className="mudo">{rot}</td><td>{r[k] ? <>{r[k]!.texto} <span className="mudo">({r[k]!.temporada})</span></> : '—'}</td></tr>
              ))}
            </tbody></table>
          </div>
        </div>
      )}

      {aba === 'album' && <Album jogo={jogo} abrirJogador={abrirJogador} />}

      {aba === 'conquistas' && (
        <div className="conquistas">
          {[...jogo.conquistas.todas()].sort((a, b) => Number(feitas.has(b.id)) - Number(feitas.has(a.id)) || (b.marca ? jogo.memoria.valor(b.marca) / (b.alvo ?? 1) : 0) - (a.marca ? jogo.memoria.valor(a.marca) / (a.alvo ?? 1) : 0)).map((c) => {
            const falta = c.marca && !feitas.has(c.id) ? jogo.memoria.valor(c.marca) : 0;
            const feita = (g.conquistas ?? []).find((x) => x.id === c.id);
            return (
              <div key={c.id} className={`conquista ${c.nivel} ${feita ? 'feita' : ''}`}>
                <span className="medalha">{feita ? ICONE_NIVEL[c.nivel] : '🔒'}</span>
                <div><strong>{c.nome}</strong><p>{c.descricao}</p>{falta > 0 && <div className="barra gorda" title={`${falta} de ${c.alvo}`}><span style={{ width: `${Math.min(100, (falta / (c.alvo ?? 1)) * 100)}%` }} /></div>}{feita && <span className="mudo">{feita.temporada}{feita.clubeId ? ` · ${jogo.estado.clubes[feita.clubeId]?.nomeCurto}` : ''}</span>}</div>
              </div>
            );
          })}
        </div>
      )}

      {aba === 'premios' && <MelhoresDoMes jogo={jogo} abrirJogador={abrirJogador} />}
      {aba === 'premios' && <PremiosDaTemporada jogo={jogo} abrirJogador={abrirJogador} />}

      {aba === 'campeoes' && (
        jogo.estado.historico.length === 0 ? <Vazio icone="historico" titulo="Sua história começa aqui">Cada temporada terminada vira uma linha: posição, meta e campanha.</Vazio> : (
          <table><thead><tr><th>Temp.</th>{comps.map((c) => <th key={c.id}><Trofeu jogo={jogo} id={c.id} tamanho={46} />{c.nome}</th>)}<th>Artilheiro da Série A</th></tr></thead>
            <tbody>{[...jogo.estado.historico].reverse().map((h: ResumoTemporada) => {
              const art = h.artilheiros[comps[0].id];
              return (
                <tr key={h.temporada}><td>{h.temporada}</td>{comps.map((c) => <td key={c.id}>{h.campeoes[c.id] && <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Escudo clube={jogo.clube(h.campeoes[c.id])} tamanho={16} />{jogo.clube(h.campeoes[c.id]).nomeCurto}</span>}</td>)}
                  <td className="mudo">{art ? `${art.nome} (${art.gols})` : ''}</td></tr>
              );
            })}</tbody></table>
        )
      )}
    </>
  );
}

/** Avisos flutuantes de conquista. */
export function Brindes({ itens, aoFechar }: { itens: Conquista[]; aoFechar: (id: string) => void }) {
  return (
    <div className="brindes" aria-live="polite">
      {itens.map((c) => (
        <div key={c.id} className={`brinde ${c.nivel}`} onClick={() => aoFechar(c.id)} role="status">
          <span className="medalha">{ICONE_NIVEL[c.nivel]}</span>
          <div><small>{c.id.startsWith('desafio-') ? 'Desafio cumprido' : c.id.startsWith('meta-') ? 'Meta da temporada' : c.id.startsWith('gestao-') ? 'Boa gestão' : 'Conquista desbloqueada'}</small><strong>{c.nome}</strong><span>{c.descricao}</span></div>
        </div>
      ))}
    </div>
  );
}

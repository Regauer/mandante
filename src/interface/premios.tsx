/** Prêmios individuais de cada temporada: os do mundo, com pódio, e os de uma liga por vez. */
import { useState } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import { nomeDoMes } from '../aplicacao/idolos';
import type { PremioLiga } from '../aplicacao/premios';
import type { Jogador, PremioJogador } from '../nucleo/entidades/tipos';
import { Escudo } from './componentes';
import { FotoJogador } from './foto';
import { LogoCompeticao } from './logo-competicao';
import { TrofeuIndividual } from './trofeu-individual';

const DA_LIGA: PremioLiga[] = ['craque', 'artilheiro', 'garcom', 'goleiro', 'revelacao'];
function Vencedor({ jogo, id, compId, p, abrir, outros }: { jogo: Jogo; id: string; compId?: string; p: PremioJogador; abrir: (j: Jogador) => void; outros?: PremioJogador[] }) {
  const j = jogo.estado.jogadores[p.jogadorId], c = p.clubeId ? jogo.clube(p.clubeId) : null;
  return (
    <article className={`premio-cartao${p.clubeId && p.clubeId === jogo.estado.gestor.clubeId ? ' meu' : ''}`}>
      <TrofeuIndividual jogo={jogo} id={id} compId={compId} tamanho={118} />
      <h3>{jogo.premios.nome(id)}</h3>
      <button className="premio-quem" disabled={!j} onClick={() => j && abrir(j)}>{j && <FotoJogador jogo={jogo} j={j} tamanho={72} />}<span><strong>{j?.apelido ?? p.nome}</strong>{c && <small><Escudo clube={c} tamanho={20} /> {c.nomeCurto}</small>}</span></button>
      <p className="mudo">{p.valor}</p>
      {!!outros?.length && <ol start={2}>{outros.map((x) => <li key={x.jogadorId}>{jogo.estado.jogadores[x.jogadorId]?.apelido ?? x.nome}<small className="mudo"> {x.clubeId ? jogo.clube(x.clubeId).nomeCurto : ''}</small></li>)}</ol>}
    </article>
  );
}

export function PremiosDaTemporada({ jogo, abrirJogador }: { jogo: Jogo; abrirJogador: (j: Jogador) => void }) {
  const h = [...jogo.estado.historico].reverse().filter((x) => x.premios), meu = jogo.clubeDoGestor(), minha = meu ? jogo.competicaoDoClube(meu.id).id : 'nac-a', [ano, setAno] = useState(h[0]?.temporada ?? 0), [liga, setLiga] = useState('');
  const r = h.find((x) => x.temporada === ano) ?? h[0]; if (!r) return <p className="vazio">Os prêmios saem no fim da temporada.</p>;
  const ids = Object.keys(r.premios!).filter((id) => r.premios![id].craque && jogo.estado.competicoes[id]), atual = ids.includes(liga) ? liga : ids.includes(minha) ? minha : ids[0], pr = r.premios![atual];
  const paises = [...new Set(ids.map((id) => jogo.estado.competicoes[id].nomePais ?? 'Brasil'))].sort((a, b) => (a === 'Brasil' ? -1 : b === 'Brasil' ? 1 : a.localeCompare(b, 'pt-BR')));
  return (
    <div className="premios-tela">
      <div className="premios-topo"><h2>Os melhores do mundo</h2>{h.length > 1 && <select aria-label="Temporada" value={r.temporada} onChange={(e) => setAno(Number(e.target.value))}>{h.map((x) => <option key={x.temporada} value={x.temporada}>{x.temporada}</option>)}</select>}</div>
      {r.mundo?.length ? <div className="premios-grade">{r.mundo.map((m) => <Vencedor key={m.id} jogo={jogo} id={m.id} p={m.podio[0]} outros={m.podio.slice(1)} abrir={abrirJogador} />)}</div> : <p className="mudo">Nesta temporada ainda não havia prêmios do mundo.</p>}
      {pr && <><div className="premios-topo"><h2><LogoCompeticao jogo={jogo} id={atual} tamanho={34} /> {jogo.copas.nome(atual)}</h2><select aria-label="Liga" value={atual} onChange={(e) => setLiga(e.target.value)}>{paises.map((p) => <optgroup key={p} label={p}>{ids.filter((id) => (jogo.estado.competicoes[id].nomePais ?? 'Brasil') === p).map((id) => <option key={id} value={id}>{jogo.estado.competicoes[id].nomeCurto}</option>)}</optgroup>)}</select></div>
        <div className="premios-grade">{DA_LIGA.map((id) => pr[id] && <Vencedor key={id} jogo={jogo} id={id} compId={atual} p={pr[id]!} abrir={abrirJogador} />)}</div>
        <p className="premios-selecao"><strong>Seleção do campeonato</strong> {pr.selecao.map((s) => jogo.estado.jogadores[s.jogadorId]?.apelido ?? s.nome).join(', ')}</p></>}
    </div>
  );
}

/** Craque e técnico de cada mês na liga do gestor, do mais novo ao mais antigo. */
export function MelhoresDoMes({ jogo, abrirJogador }: { jogo: Jogo; abrirJogador: (j: Jogador) => void }) {
  const l = jogo.estado.doMes ?? [], meu = jogo.estado.gestor.clubeId; if (!l.length) return null;
  return (
    <section className="do-mes"><h2>Melhores do mês</h2>
      <table><thead><tr><th>Mês</th><th>Craque</th><th className="n">Gols</th><th className="n">Assist.</th><th className="n">Nota</th><th>Técnico do mês</th></tr></thead>
        <tbody>{l.slice(0, 12).map((x) => { const j = jogo.estado.jogadores[x.craqueId]; return (
          <tr key={`${x.ano}${x.mes}`}><td>{nomeDoMes(x.mes)} de {x.ano}</td>
            <td><button className="link dm-quem" disabled={!j} onClick={() => j && abrirJogador(j)}>{j && <FotoJogador jogo={jogo} j={j} tamanho={34} />}<strong className={x.clubeId === meu ? 'pos' : ''}>{x.craque}</strong> <Escudo clube={jogo.clube(x.clubeId)} tamanho={20} /></button></td>
            <td className="n">{x.gols}</td><td className="n">{x.assistencias}</td><td className="n">{x.nota.toFixed(1).replace('.', ',')}</td>
            <td>{x.tecnicoDe ? <span className={`dm-quem${x.tecnicoDe === meu ? ' pos' : ''}`}><Escudo clube={jogo.clube(x.tecnicoDe)} tamanho={20} /> {x.tecnicoDe === meu ? 'Você' : `O do ${jogo.clube(x.tecnicoDe).nomeCurto}`}<small className="mudo"> {x.pontos} pontos em {x.deJogos} jogos</small></span> : '—'}</td></tr>); })}</tbody></table>
    </section>
  );
}

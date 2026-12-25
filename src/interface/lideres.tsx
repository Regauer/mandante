/** Quem lidera cada campeonato: gols, assistências, participações, nota média e jogos sem sofrer gol. */
import { useMemo, useState } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import type { TipoLider } from '../aplicacao/premios';
import type { Jogador } from '../nucleo/entidades/tipos';
import { Escudo } from './componentes';
import { FotoJogador } from './foto';

const TIPOS: { id: TipoLider; nome: string; um: string; varios: string; dica?: string }[] = [
  { id: 'gols', nome: 'Gols', um: 'gol', varios: 'gols' }, { id: 'assistencias', nome: 'Assistências', um: 'assistência', varios: 'assistências' },
  { id: 'participacoes', nome: 'Gols + assistências', um: 'participação', varios: 'participações' }, { id: 'media', nome: 'Nota média', um: 'de média', varios: 'de média', dica: 'Só quem jogou quase metade dos jogos' },
  { id: 'semSofrer', nome: 'Sem sofrer gol', um: 'jogo sem sofrer gol', varios: 'jogos sem sofrer gol', dica: 'Goleiros' },
];

export function Lideres({ jogo, compId, abrirJogador }: { jogo: Jogo; compId: string; abrirJogador: (j: Jogador) => void }) {
  const [tipo, setTipo] = useState<TipoLider>('gols'), t = TIPOS.find((x) => x.id === tipo)!, l = useMemo(() => jogo.premios.lideres(compId, tipo), [jogo, compId, tipo, jogo.estado.dia]), meu = jogo.estado.gestor.clubeId;
  const valor = (v: number) => (tipo === 'media' ? v.toFixed(2).replace('.', ',') : String(v)), clube = (j: Jogador) => (j.clubeId ? jogo.clube(j.clubeId) : null);
  return (
    <div className="lideres">
      <div className="chips" role="group" aria-label="Líderes em">{TIPOS.map((x) => <button key={x.id} className={`chip${tipo === x.id ? ' ativo' : ''}`} aria-pressed={tipo === x.id} title={x.dica} onClick={() => setTipo(x.id)}>{x.nome}</button>)}</div>
      {l.length === 0 ? <p className="vazio">A lista aparece depois dos primeiros jogos.</p> : <>
        <ol className="lideres-podio">{l.slice(0, 3).map(({ j, valor: v }, i) => { const c = clube(j); return (
          <li key={j.id} className={`lugar${i + 1}${j.clubeId === meu ? ' meu' : ''}`}><button onClick={() => abrirJogador(j)}>
            <span className="lideres-foto"><FotoJogador jogo={jogo} j={j} tamanho={i ? 92 : 116} />{c && <Escudo clube={c} tamanho={34} />}</span>
            <span className="lideres-quem"><small>{i + 1}º</small><strong>{j.apelido}</strong><span className="mudo">{c?.nomeCurto}</span></span><b className="num">{valor(v)}<small>{v === 1 ? t.um : t.varios}</small></b></button></li>); })}</ol>
        <table className="lideres-lista"><thead><tr><th className="n">#</th><th>Jogador</th><th className="n">Jogos</th><th className="n">Gols</th><th className="n">Assist.</th><th className="n">Média</th>{tipo === 'semSofrer' && <th className="n">Sem sofrer</th>}</tr></thead>
          <tbody>{l.slice(3).map(({ j, n }, i) => { const c = clube(j); return (
            <tr key={j.id} className={`clicavel${j.clubeId === meu ? ' destaque' : ''}`} onClick={() => abrirJogador(j)}><td className="n">{i + 4}</td><td><span className="fin-jog"><FotoJogador jogo={jogo} j={j} tamanho={36} /><strong>{j.apelido}</strong>{c && <small className="mudo"><Escudo clube={c} tamanho={18} /> {c.nomeCurto}</small>}</span></td>
              <td className="n">{n[0]}</td><td className={`n${tipo === 'gols' ? ' forte' : ''}`}>{n[1]}</td><td className={`n${tipo === 'assistencias' ? ' forte' : ''}`}>{n[2]}</td><td className={`n${tipo === 'media' ? ' forte' : ''}`}>{(n[3] / n[0]).toFixed(2).replace('.', ',')}</td>{tipo === 'semSofrer' && <td className="n forte">{n[4]}</td>}</tr>); })}</tbody></table>
      </>}
    </div>
  );
}

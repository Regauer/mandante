/** Álbum da carreira: os momentos mais fortes de cada temporada, com quem estava lá. */
import type { Jogo } from '../aplicacao/jogo';
import type { Jogador, Momento } from '../nucleo/entidades/tipos';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { Escudo } from './componentes';
import { FotoJogador } from './foto';
import { Trofeu } from './trofeu';

export function Album({ jogo, abrirJogador }: { jogo: Jogo; abrirJogador: (j: Jogador) => void }) {
  const anos = jogo.memoria.album();
  if (!anos.length) return <p className="vazio">O álbum começa no próximo grande dia: um título, uma goleada, a estreia de um garoto.</p>;
  const imagem = (m: Momento) => { const j = m.jogadorId ? jogo.estado.jogadores[m.jogadorId] : undefined, c = m.clubeId ? jogo.estado.clubes[m.clubeId] : undefined; return m.competicaoId ? <Trofeu jogo={jogo} id={m.competicaoId} tamanho={104} classe="brilha" /> : j ? <FotoJogador jogo={jogo} j={j} tamanho={96} /> : c ? <Escudo clube={c} tamanho={84} /> : null; };
  return (
    <div className="album">{anos.map(([ano, l]) => (
      <section key={ano}><h2>{ano}</h2><div className="album-fotos">{l.map((m) => { const j = m.jogadorId ? jogo.estado.jogadores[m.jogadorId] : undefined; return (
        <article key={`${m.dia}${m.tipo}${m.texto}`} className={`album-foto ${m.tipo}${j ? ' clicavel' : ''}`} onClick={() => j && abrirJogador(j)}><div>{imagem(m)}</div><strong>{m.titulo}</strong><span>{m.texto}</span><small className="mudo">{m.semDia ? m.temporada : formatarDataCurta(m.dia)}</small></article>); })}</div></section>
    ))}</div>
  );
}

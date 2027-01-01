/** Supercopas do ano: um cartão por taça, com os dois campeões e quem levou. */
import type { Jogo } from '../aplicacao/jogo';
import type { Partida } from '../nucleo/entidades/tipos';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { Escudo } from './componentes';
import { Trofeu } from './trofeu';

export function Supercopas({ jogo, abrirPartida }: { jogo: Jogo; abrirPartida: (p: Partida) => void }) {
  const meu = jogo.estado.gestor.clubeId, l = jogo.copas.supercopas();
  if (!l.length) return <p className="vazio">As supercopas abrem a próxima temporada, com os campeões deste ano.</p>;
  return (
    <div className="supercopas">{l.map(({ copa, jogos }) => (
      <section key={copa.id} className={`supercopa${jogos.some((p) => p.mandanteId === meu || p.visitanteId === meu) ? ' minha' : ''}`}>
        <Trofeu jogo={jogo} id={copa.id} tamanho={96} classe="brilha" />
        <div><h3>{copa.nome}</h3>
          {jogos.map((p) => (
            <button key={p.id} disabled={!p.jogada} onClick={() => abrirPartida(p)} title={`${p.fase}, ${jogo.copas.estadio(p)}`}>
              <small className="mudo">{p.fase === 'Final' ? formatarDataCurta(p.dia) : `${p.fase!.replace('Final (ida)', 'Ida')}, ${formatarDataCurta(p.dia)}`}</small>
              <span className={p.vencedorId === p.mandanteId ? 'venceu' : ''}><Escudo clube={jogo.clube(p.mandanteId)} tamanho={22} />{jogo.clube(p.mandanteId).nomeCurto}</span>
              <b className="num">{p.placar ? `${p.placar[0]} a ${p.placar[1]}${p.penaltis ? ` (${p.penaltis[0]}-${p.penaltis[1]})` : ''}` : 'x'}</b>
              <span className={p.vencedorId === p.visitanteId ? 'venceu' : ''}><Escudo clube={jogo.clube(p.visitanteId)} tamanho={22} />{jogo.clube(p.visitanteId).nomeCurto}</span>
            </button>
          ))}
        </div>
      </section>
    ))}</div>
  );
}

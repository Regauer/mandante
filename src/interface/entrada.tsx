/** Abertura do dia de jogo: refletores acendem, os escudos entram em campo e o confronto aparece. Clique ou Esc pula. */
import { useEffect } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import type { Partida } from '../nucleo/entidades/tipos';
import { formatarData } from '../nucleo/tempo/datas';
import { FundoEstadio } from './ambiente';
import { Escudo } from './componentes';
import { LogoCompeticao } from './logo-competicao';
import { tocar } from './sons';
import { Trofeu, valeTaca } from './trofeu';

export function EntradaDiaDeJogo({
  jogo,
  partida: p,
  aoFim,
}: {
  jogo: Jogo;
  partida: Partida;
  aoFim: () => void;
}) {
  const mand = jogo.clube(p.mandanteId);
  const vis = jogo.clube(p.visitanteId),
    final = valeTaca(p);

  useEffect(() => {
    const s = tocar('antes', { partida: true, volume: 0.8 });
    return () => s.parar(1.5);
  }, []);

  useEffect(() => {
    const curto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(aoFim, curto ? 900 : final ? 4600 : 2900);
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') aoFim();
    };
    window.addEventListener('keydown', tecla);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', tecla);
    };
  }, [aoFim, final]);

  return (
    <div
      className={`entrada${final ? ' de-final' : ''}`}
      role="dialog"
      aria-label={`Dia de jogo: ${mand.nome} x ${vis.nome}`}
      onClick={aoFim}
    >
      <FundoEstadio jogo={jogo} clube={mand} />
      <div className="entrada-luz esq" />
      <div className="entrada-luz dir" />
      <div className="entrada-gramado" />
      <div className="entrada-logo">
        <LogoCompeticao jogo={jogo} id={p.competicaoId} tamanho={64} />
      </div>
      <p className="entrada-rotulo">{final ? 'Vale a taça' : 'Dia de jogo'}</p>
      <p className="entrada-comp">
        {jogo.copas.nome(p.competicaoId)} · {p.fase ?? `rodada ${p.rodada}`}
      </p>
      <div className="entrada-confronto">
        <div className="entrada-time mand" style={{ ['--cor' as string]: mand.cores[0] }}>
          <Escudo clube={mand} tamanho={132} />
          <span>{mand.nomeCurto}</span>
        </div>
        {final ? (
          <div className="entrada-taca">
            <Trofeu jogo={jogo} id={p.competicaoId} tamanho={250} />
          </div>
        ) : (
          <div className="entrada-x">x</div>
        )}
        <div className="entrada-time vis" style={{ ['--cor' as string]: vis.cores[0] }}>
          <Escudo clube={vis} tamanho={132} />
          <span>{vis.nomeCurto}</span>
        </div>
      </div>
      <p className="entrada-local">
        {mand.estadio.nome} · {formatarData(p.dia)}
        {p.arbitro ? ` · árbitro ${p.arbitro}` : ''}
      </p>
      <p className="entrada-pular">clique para continuar</p>
    </div>
  );
}

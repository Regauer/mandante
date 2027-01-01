/** Os próximos dias, com os jogos, a janela e o que tem data marcada. Anda junto quando os dias passam. */
import { useEffect, useRef, useState } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import type { Partida } from '../nucleo/entidades/tipos';
import { formatarDataCurta, partes } from '../nucleo/tempo/datas';
import { nomeCompeticao } from './calendario';
import { Escudo } from './componentes';

const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], N = 14;
export function FaixaCalendario({ jogo, abrirPartida, avancarAte, verJogo }: { jogo: Jogo; abrirPartida: (p: Partida) => void; avancarAte?: (dia: number) => void; verJogo: (p: Partida) => void }) {
  const hoje = jogo.estado.dia, clube = jogo.clubeDoGestor()!, [desloca, setDesloca] = useState(0), antes = useRef(hoje), [andou, setAndou] = useState(0);
  useEffect(() => { if (antes.current !== hoje) { antes.current = hoje; setDesloca(0); setAndou((n) => n + 1); } }, [hoje]);
  const inicio = hoje - 1 + desloca, ano = partes(hoje).ano, janelas = [...jogo.mercado.janelas(ano), ...jogo.mercado.janelas(ano + 1)], jogos = new Map(jogo.partidasDoClube(clube.id).map((p) => [p.dia, p])), jan = jogo.mercado.janelaAtual(), prox = janelas.filter((j) => j.inicio > hoje).sort((a, b) => a.inicio - b.inicio)[0];
  return (
    <section className="faixa" aria-label="Próximos dias">
      <button onClick={() => setDesloca(desloca - 7)} aria-label="Dias anteriores">‹</button>
      <div key={andou} className={`faixa-dias${andou ? ' andou' : ''}`}>{Array.from({ length: N }, (_, i) => {
        const d = inicio + i, q = partes(d), p = jogos.get(d), aberta = janelas.some((j) => d >= j.inicio && d <= j.fim), abre = janelas.some((j) => j.inicio === d), fecha = janelas.some((j) => j.fim === d), fifa = jogo.dataFifa(d) && !jogo.dataFifa(d - 1), classe = `fd${d === hoje ? ' hoje' : ''}${d < hoje ? ' passado' : ''}${aberta ? ' na-janela' : ''}`;
        const topo = <small>{SEM[q.semana]} <b>{q.dia}</b></small>;
        if (p) { const casa = p.mandanteId === clube.id, adv = jogo.clube(casa ? p.visitanteId : p.mandanteId), [a, b] = p.placar ? (casa ? p.placar : [p.placar[1], p.placar[0]]) : [0, 0]; return <button key={d} className={classe} title={`${nomeCompeticao(jogo, p)}, ${p.fase ?? `rodada ${p.rodada}`}, ${jogo.copas.neutro(p) ? 'campo neutro' : casa ? 'em casa' : 'fora'} contra ${adv.nome}`} onClick={() => (p.jogada ? abrirPartida(p) : verJogo(p))}>{topo}<span className="fd-jogo"><Escudo clube={adv} tamanho={32} />{p.jogada && p.placar ? <b className={`res ${a > b ? 'V' : a < b ? 'D' : 'E'}`}>{a} a {b}</b> : <span className="fd-pe">{jogo.copas.neutro(p) ? 'neutro' : casa ? 'casa' : 'fora'}</span>}</span></button>; }
        const texto = d === hoje ? 'Hoje' : abre ? 'Janela abre' : fecha ? 'Janela fecha' : fifa ? 'Seleções' : '';
        return d > hoje && avancarAte ? <button key={d} className={classe} title={`Avançar até ${formatarDataCurta(d)}`} onClick={() => avancarAte(d)}>{topo}<span className="fd-evento">{texto}</span></button> : <span key={d} className={classe}>{topo}<span className={d === hoje ? 'fd-pe' : 'fd-evento'}>{texto}</span></span>;
      })}</div>
      <button onClick={() => setDesloca(desloca + 7)} aria-label="Próximos dias">›</button>
      <p className="faixa-pe" style={{ margin: 0 }}>{jan ? <span className={jan.fim - hoje <= 5 ? 'urgente' : ''}>Janela de transferências <b>aberta até {formatarDataCurta(jan.fim)}</b>, {jan.fim - hoje <= 0 ? 'último dia' : jan.fim - hoje === 1 ? 'falta 1 dia' : `faltam ${jan.fim - hoje} dias`}</span> : prox ? <span>Janela fechada. Abre em <b>{formatarDataCurta(prox.inicio)}</b>, daqui a {prox.inicio - hoje} {prox.inicio - hoje === 1 ? 'dia' : 'dias'}</span> : null}</p>
    </section>
  );
}

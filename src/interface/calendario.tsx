/** Calendário do clube em grade mensal: um quadrado por dia, com jogo, resultado, janela e dia livre. */
import { useMemo, useState } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import type { Partida } from '../nucleo/entidades/tipos';
import { diaDe, nomeMes, partes } from '../nucleo/tempo/datas';
import { Escudo } from './componentes';
import { LogoCompeticao } from './logo-competicao';

const SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

/** Nome curto da competição de uma partida (liga, estadual ou copa). */
export function nomeCompeticao(jogo: Jogo, p: Partida): string {
  const liga = jogo.estado.competicoes[p.competicaoId];
  if (liga) return liga.nomeCurto;
  const r = jogo.copas.regra(p.competicaoId);
  return r?.nomeCurto ?? jogo.estado.copas?.[p.competicaoId]?.nome ?? 'Copa';
}

export function CalendarioMes({
  jogo,
  partidas,
  abrirPartida,
}: {
  jogo: Jogo;
  partidas: Partida[];
  abrirPartida: (p: Partida) => void;
}) {
  const hoje = jogo.estado.dia;
  const clubeId = jogo.estado.gestor.clubeId!;

  const [ref, setRef] = useState(() => {
    const p = partes(hoje);
    return { ano: p.ano, mes: p.mes };
  });
  const porDia = useMemo(() => new Map(partidas.map((p) => [p.dia, p])), [partidas]);
  const janelas = useMemo(() => [...jogo.mercado.janelas(ref.ano)], [jogo, ref.ano]);

  const primeiro = diaDe(ref.ano, ref.mes, 1);
  const ultimo =
    diaDe(ref.mes === 12 ? ref.ano + 1 : ref.ano, ref.mes === 12 ? 1 : ref.mes + 1, 1) - 1;

  // segunda = 0
  const recuo = (partes(primeiro).semana + 6) % 7;
  const dias: (number | null)[] = [...Array(recuo).fill(null)];

  for (let d = primeiro; d <= ultimo; d++) {
    dias.push(d);
  }

  while (dias.length % 7) {
    dias.push(null);
  }
  const jogosNoMes = partidas.filter((p) => p.dia >= primeiro && p.dia <= ultimo);

  const mudar = (delta: number) =>
    setRef((r) => {
      const m = r.mes + delta;
      return m < 1
        ? { ano: r.ano - 1, mes: 12 }
        : m > 12
          ? { ano: r.ano + 1, mes: 1 }
          : { ano: r.ano, mes: m };
    });

  return (
    <div className="calendario">
      <div className="cal-topo">
        <button className="btn" onClick={() => mudar(-1)} aria-label="Mês anterior">
          ‹
        </button>
        <h2>
          {nomeMes(ref.mes).replace(/^./, (c) => c.toUpperCase())} de {ref.ano}
        </h2>
        <button className="btn" onClick={() => mudar(1)} aria-label="Próximo mês">
          ›
        </button>
        <button
          className="btn"
          onClick={() => {
            const p = partes(hoje);
            setRef({ ano: p.ano, mes: p.mes });
          }}
        >
          Hoje
        </button>
        <span className="mudo">
          {jogosNoMes.length} jogo{jogosNoMes.length === 1 ? '' : 's'} no mês
        </span>
      </div>
      <div className="cal-grade" role="grid">
        {SEMANA.map((s) => (
          <div key={s} className="cal-semana" role="columnheader">
            {s}
          </div>
        ))}
        {dias.map((d, i) => {
          if (d === null) return <div key={`v${i}`} className="cal-dia vazio" />;
          const p = porDia.get(d);
          const janela = janelas.some((j) => d >= j.inicio && d <= j.fim);
          const passado = d < hoje;
          const fifa = partes(d).ano === jogo.estado.temporada && jogo.dataFifa(d);
          const abreFifa = fifa && !jogo.dataFifa(d - 1);
          const classe = [
            'cal-dia',
            d === hoje ? 'hoje' : '',
            passado ? 'passado' : '',
            p ? 'com-jogo' : 'livre',
            janela ? 'janela' : '',
            fifa ? 'fifa' : '',
          ].join(' ');
          if (!p) {
            return (
              <div key={d} className={classe} role="gridcell">
                <span className="cal-num">{partes(d).dia}</span>
                <span className="cal-livre">
                  {d === hoje
                    ? 'Hoje'
                    : abreFifa
                      ? 'Pausa para seleções'
                      : fifa
                        ? 'Treino'
                        : 'Livre'}
                </span>
              </div>
            );
          }
          const emCasa = p.mandanteId === clubeId;
          const adv = jogo.clube(emCasa ? p.visitanteId : p.mandanteId);
          let res = '';
          if (p.jogada && p.placar) {
            const [a, b] = emCasa ? p.placar : [p.placar[1], p.placar[0]];
            res = a > b ? 'V' : a < b ? 'D' : 'E';
          }
          return (
            <button
              key={d}
              className={`${classe} ${res ? `res-${res}` : ''}`}
              role="gridcell"
              onClick={() => p.jogada && abrirPartida(p)}
              title={`${nomeCompeticao(jogo, p)}${p.fase ? ` · ${p.fase}` : ` · rodada ${p.rodada}`} · ${
                emCasa ? 'em casa' : 'fora'
              } contra ${adv.nome}`}
            >
              <span className="cal-num">{partes(d).dia}</span>
              <span className="cal-comp">
                <LogoCompeticao jogo={jogo} id={p.competicaoId} tamanho={14} />{' '}
                {nomeCompeticao(jogo, p)}
              </span>
              <Escudo clube={adv} tamanho={30} />
              <span className="cal-adv">{adv.nomeCurto}</span>
              <span className="cal-rodape">
                <span className={`cal-local ${emCasa ? 'casa' : 'fora'}`}>
                  {emCasa ? 'C' : 'F'}
                </span>
                {p.jogada && p.placar ? (
                  <b className={`cal-placar ${res}`}>
                    {p.placar[0]}–{p.placar[1]}
                  </b>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      <div className="cal-legenda mudo">
        <span>
          <i className="leg casa" /> C em casa · F fora
        </span>
        <span>
          <i className="leg V" /> vitória
        </span>
        <span>
          <i className="leg E" /> empate
        </span>
        <span>
          <i className="leg D" /> derrota
        </span>
        <span>
          <i className="leg janela" /> janela de transferências aberta
        </span>
      </div>
    </div>
  );
}

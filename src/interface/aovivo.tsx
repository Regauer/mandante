import { useMemo, useState } from 'react';
import { leituraDoJogo } from '../aplicacao/conselhos';
import type { Jogo, Prelecao } from '../aplicacao/jogo';
import { AMISTOSO } from '../aplicacao/selecoes';
import type { Rodizio } from '../aplicacao/tecnico-ia';
import { disponivel } from '../nucleo/tatica/escalacao';
import { overall } from '../nucleo/entidades/overall';
import type { Partida } from '../nucleo/entidades/tipos';
import { NOMES_TATICA } from '../nucleo/tatica/formacoes';
import { formatarData } from '../nucleo/tempo/datas';
import { Escudo, GanhoGeral, Forma, Janela, Segmentado } from './componentes';
import { FotoJogador } from './foto';

// ====================================================================== pré-jogo
function formaRecente(jogo: Jogo, clubeId: string): ('V' | 'E' | 'D')[] {
  return jogo
    .partidasDoClube(clubeId)
    .filter((p) => p.jogada)
    .slice(-5)
    .map((p) => {
      const [a, b] = p.placar!;
      const meu = p.mandanteId === clubeId ? a : b;
      const deles = p.mandanteId === clubeId ? b : a;
      return meu > deles ? 'V' : meu === deles ? 'E' : 'D';
    });
}

export function PreJogo({
  jogo,
  partida: p,
  aoJogar,
  aoTatica,
  aoFechar,
}: {
  jogo: Jogo;
  partida: Partida;
  aoJogar: (aoVivo: boolean) => void;
  aoTatica: () => void;
  aoFechar: () => void;
}) {
  const gid = jogo.estado.gestor.clubeId!;
  const adv = jogo.clube(p.mandanteId === gid ? p.visitanteId : p.mandanteId);
  const meu = jogo.clube(gid);
  const [fala, setFala] = useState(p.prelecao ?? null);
  const opcoes = useMemo(() => jogo.prelecoes(p), [jogo, p]);
  const falar = (tom: Prelecao) => setFala(jogo.falar(p, tom));
  const [rodizio, setRodizio] = useState<Rodizio>(jogo.rodizioHoje);
  const plano = useMemo(() => jogo.tecnico.plano(adv.id, p), [jogo, adv.id, p]);

  const proxAdv = jogo.tecnico.proxima(adv.id);
  const meuProx = jogo.tecnico.proxima(gid);

  const poupados = useMemo(
    () => (rodizio === 'completo' ? [] : jogo.tecnico.poupar(gid, rodizio).poupados),
    [jogo, gid, rodizio],
  );

  const mudarRodizio = (r: Rodizio) => {
    jogo.rodizioHoje = r;
    setRodizio(r);
  };
  const leitura = useMemo(() => leituraDoJogo(jogo, p), [jogo, p]);

  const quando = (x: NonNullable<typeof meuProx>, id: string) =>
    `${jogo.copas.nome(x.partida.competicaoId)}${x.partida.fase ? ` (${x.partida.fase})` : ''} contra ${
      jogo.clube(x.partida.mandanteId === id ? x.partida.visitanteId : x.partida.mandanteId)
        .nomeCurto
    }, em ${x.dias} ${x.dias === 1 ? 'dia' : 'dias'}`;
  const jogam = new Set(plano.titulares.map((t) => t.jogador.id));

  const destaques = jogo
    .elenco(adv.id)
    .filter((j) => j.lesaoDias <= 0 && jogam.has(j.id))
    .sort((a, b) => overall(b) - overall(a))
    .slice(0, 3);
  const ehLiga = !!jogo.estado.competicoes[p.competicaoId] && p.competicaoId !== AMISTOSO;

  const posDe = (id: string) =>
    ehLiga ? jogo.tabela(p.competicaoId).findIndex((l) => l.clubeId === id) + 1 || null : null;
  const posAdv = posDe(adv.id);
  const posMeu = posDe(gid);
  const comecou = ehLiga && jogo.tabela(p.competicaoId).some((l) => l.jogos > 0);
  const indisponiveis = jogo.elenco(gid).filter((j) => !disponivel(j));

  return (
    <Janela aoFechar={aoFechar}>
      <p className="mudo" style={{ margin: 0 }}>
        {jogo.copas.nome(p.competicaoId)} · {p.fase ?? `rodada ${p.rodada}`} · {formatarData(p.dia)}{' '}
        · {jogo.clube(p.mandanteId).estadio.nome}
      </p>
      <ArbitroLinha jogo={jogo} p={p} />
      <div className="prejogo-placar">
        <div className="time dir">
          <span>{jogo.clube(p.mandanteId).nome}</span>
          <Escudo clube={jogo.clube(p.mandanteId)} tamanho={56} />
        </div>
        <div className="versus">x</div>
        <div className="time">
          <Escudo clube={jogo.clube(p.visitanteId)} tamanho={56} />
          <span>{jogo.clube(p.visitanteId).nome}</span>
        </div>
      </div>
      {leitura && (
        <p className="leitura-jogo">
          <strong>{leitura.titulo}.</strong>
          {leitura.ajuda.length > 0 && <> Ajuda a zebra: {leitura.ajuda.join(' e ')}.</>}
          {leitura.atrapalha.length > 0 && <> Pesa contra: {leitura.atrapalha[0]}.</>}
        </p>
      )}
      <div className="grade grade-2">
        <div className="bloco plano">
          <h3>Adversário</h3>
          <p style={{ margin: '0 0 6px' }}>
            {posAdv && comecou ? `${posAdv}º colocado · ` : ''}
            {formaRecente(jogo, adv.id).length ? (
              <>
                forma <Forma ultimos={formaRecente(jogo, adv.id)} />
              </>
            ) : (
              'ainda não jogou na temporada'
            )}
          </p>
          <p className="mudo" style={{ margin: '0 0 8px' }}>
            Deve vir no <strong>{plano.tatica.formacao}</strong>
            {plano.mudouFormacao ? ` (mudou, costuma usar o ${adv.tatica.formacao})` : ''},{' '}
            {NOMES_TATICA.mentalidade[plano.tatica.mentalidade].toLowerCase()}. O técnico{' '}
            {jogo.tecnico.perfil(adv.id).nome}.
          </p>
          {plano.rodizio !== 'completo' && (
            <p className="aviso-rodizio">
              Vem com time {plano.rodizio === 'misto' ? 'misto' : 'reserva'}: poupa{' '}
              {plano.poupados
                .slice(0, 3)
                .map((j) => j.apelido)
                .join(', ')}
              {plano.poupados.length > 3 ? ` e mais ${plano.poupados.length - 3}` : ''}.
              {proxAdv ? ` Tem ${quando(proxAdv, adv.id)}.` : ''}
            </p>
          )}
          <div className="destaques">
            {destaques.map((j) => (
              <div key={j.id} className="destaque-jog">
                <FotoJogador jogo={jogo} j={j} tamanho={40} />
                <span>
                  <strong>{j.apelido}</strong>
                  <br />
                  <span className="mudo">
                    {j.posicao} · geral {jogo.overallVisto(j)}
                    <GanhoGeral jogo={jogo} j={j} />
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="bloco plano">
          <h3>Seu time</h3>
          <p style={{ margin: '0 0 6px' }}>
            {posMeu && comecou ? `${posMeu}º colocado · ` : ''}
            {formaRecente(jogo, gid).length ? (
              <>
                forma <Forma ultimos={formaRecente(jogo, gid)} />
              </>
            ) : (
              'primeiro jogo da temporada'
            )}
          </p>
          <p className="mudo" style={{ margin: '0 0 6px' }}>
            {meu.tatica.formacao} · {NOMES_TATICA.mentalidade[meu.tatica.mentalidade]} · pressão{' '}
            {NOMES_TATICA.pressao[meu.tatica.pressao].toLowerCase()} ·{' '}
            {meu.tatica.escalacao ? 'escalação manual' : 'escalação automática'}
          </p>
          {indisponiveis.length > 0 && (
            <p className="neg" style={{ margin: '0 0 6px' }}>
              Fora: {indisponiveis.map((j) => j.apelido).join(', ')}
            </p>
          )}
          <div className="rodizio-hoje">
            <Segmentado
              opcoes={[
                { v: 'completo' as Rodizio, rotulo: 'Completo' },
                { v: 'misto' as Rodizio, rotulo: 'Misto' },
                { v: 'reservas' as Rodizio, rotulo: 'Reservas' },
              ]}
              valor={rodizio}
              aoMudar={mudarRodizio}
            />
            <p className="mudo">
              {rodizio === 'completo'
                ? meuProx
                  ? `Próximo: ${quando(meuProx, gid)}.`
                  : 'Sem jogo nos próximos dias: dá para ir com tudo.'
                : poupados.length
                  ? `Descansam: ${poupados.map((j) => j.apelido).join(', ')}.`
                  : 'Seu elenco não tem reservas à altura para poupar agora.'}
            </p>
          </div>
          <button className="btn" onClick={aoTatica}>
            Ajustar tática e escalação
          </button>
        </div>
      </div>
      <h3 style={{ marginTop: 16 }}>Preleção no vestiário</h3>
      {fala ? (
        <p
          className={`fala-resultado ${fala.tom === 'nenhuma' ? '' : fala.deu ? 'boa' : 'ruim'}`}
          role="status"
        >
          <strong>
            {fala.tom === 'nenhuma' ? 'Sem preleção' : fala.deu ? 'Deu certo!' : 'Não deu certo'}
          </strong>{' '}
          {fala.texto}
          {fala.moral
            ? ' ' +
              (fala.moral > 0 ? `Moral +${fala.moral}` : `Moral ${fala.moral}`) +
              (fala.animo > 0 ? ' e um pequeno impulso no jogo.' : ' e uma pequena queda no jogo.')
            : ''}
        </p>
      ) : (
        <div className="prelecoes">
          {opcoes.map((x) => (
            <button
              key={x.tom}
              className={`prelecao ${x.recomendada ? 'recomendada' : ''}`}
              onClick={() => falar(x.tom)}
            >
              <strong>
                {x.nome}
                {x.recomendada && <em>Recomendada</em>}
              </strong>
              <ChanceFala chance={x.chance} />
              <span>{x.motivo}</span>
            </button>
          ))}
          <button className="prelecao" onClick={() => falar('nenhuma')}>
            <strong>Deixar quieto</strong>
            <span>Sem risco e sem ganho.</span>
          </button>
        </div>
      )}
      <div className="linha-acoes" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
        <button className="btn" onClick={() => aoJogar(false)}>
          Simular direto o resultado
        </button>
        <button className="btn primario grande-btn" onClick={() => aoJogar(true)}>
          Jogar ao vivo
        </button>
      </div>
    </Janela>
  );
}

/** Barra com a chance de a fala dar certo e, no resto, a de dar errado. */
export function ChanceFala({ chance }: { chance: number }) {
  const n = Math.round(chance * 100);

  return (
    <span className="chance-fala">
      <i>
        <b style={{ width: `${n}%` }} />
      </i>
      <span className="pos">{n}% certo</span>
      <span className="neg">{100 - n}% errado</span>
    </span>
  );
}

export function ArbitroLinha({ jogo, p }: { jogo: Jogo; p: Partida }) {
  const a = jogo.arbitroDe(p);

  const estilo =
    a.rigor >= 1.12
      ? 'rigoroso com cartões'
      : a.rigor <= 0.9
        ? 'costuma deixar o jogo correr'
        : 'critério médio';
  return (
    <p className="mudo arbitro" style={{ margin: '2px 0 0' }}>
      Árbitro: <strong>{a.nome}</strong>
      {a.uf ? ` (${a.uf})` : ''} · {estilo}
    </p>
  );
}

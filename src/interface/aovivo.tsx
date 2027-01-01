import { useMemo, useState } from 'react';
import { leituraDoJogo } from '../aplicacao/conselhos';
import type { Jogo, Prelecao } from '../aplicacao/jogo';
import type { Rodizio } from '../aplicacao/tecnico-ia';
import { disponivel } from '../nucleo/tatica/escalacao';
import type { Partida } from '../nucleo/entidades/tipos';
import { relatorioDoRival } from '../aplicacao/relatorio-rival';
import { resumoCondicoes } from '../aplicacao/condicoes';
import { lerCondicoes } from '../nucleo/motor-partidas/condicoes';
import { nomeDoDesenho, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { Estrelas, RelatorioDoRival } from './relatorio';
import { CampoTime } from './campo-time';
import { verClube } from './time';
import { formatarData } from '../nucleo/tempo/datas';
import { Escudo, Janela, Segmentado } from './componentes';

// ====================================================================== pré-jogo

export function PreJogo({ jogo, partida: p, aoJogar, aoTatica, aoFechar }: { jogo: Jogo; partida: Partida; aoJogar: (aoVivo: boolean) => void; aoTatica: () => void; aoFechar: () => void }) {
  const gid = jogo.estado.gestor.clubeId!;
  const adv = jogo.clube(p.mandanteId === gid ? p.visitanteId : p.mandanteId);
  const meu = jogo.clube(gid);
  const [fala, setFala] = useState<Prelecao>((p.prelecao?.tom as Prelecao) ?? 'nenhuma');
  const opcoes = useMemo(() => jogo.prelecoes(p), [jogo, p]);
  /** A conversa só acontece quando o jogo começa: até lá dá para mudar de ideia. */
  const jogar = (aoVivo: boolean) => { if (fala !== 'nenhuma') jogo.falar(p, fala); aoJogar(aoVivo); };
  const [rodizio, setRodizio] = useState<Rodizio>(jogo.rodizioHoje);
  const plano = useMemo(() => jogo.tecnico.plano(adv.id, p), [jogo, adv.id, p]);
  const proxAdv = jogo.tecnico.proxima(adv.id), meuProx = jogo.tecnico.proxima(gid);
  const poupados = useMemo(() => (rodizio === 'completo' ? [] : jogo.tecnico.poupar(gid, rodizio).poupados), [jogo, gid, rodizio]);
  const mudarRodizio = (r: Rodizio) => { jogo.rodizioHoje = r; setRodizio(r); };
  const leitura = useMemo(() => leituraDoJogo(jogo, p), [jogo, p]);
  const quando = (x: NonNullable<typeof meuProx>, id: string) => `${jogo.copas.nome(x.partida.competicaoId)}${x.partida.fase ? ` (${x.partida.fase})` : ''} contra ${jogo.clube(x.partida.mandanteId === id ? x.partida.visitanteId : x.partida.mandanteId).nomeCurto}, em ${x.dias} ${x.dias === 1 ? 'dia' : 'dias'}`;
  const rel = useMemo(() => relatorioDoRival(jogo, p), [jogo, p]), tempo = jogo.condicoesDe(p), minhasVagas = vagasDaTatica(meu.tatica), meuTime = useMemo(() => (rodizio === 'completo' ? jogo.entradaPrevista(gid).titulares : jogo.tecnico.poupar(gid, rodizio).titulares), [jogo, gid, rodizio]);
  const escolha = fala === 'nenhuma' ? null : opcoes.find((o) => o.tom === fala) ?? null;
  const indisponiveis = jogo.elenco(gid).filter((j) => !disponivel(j));
  return (
    <Janela aoFechar={aoFechar}>
      <header className="pg-topo">
        <div className="time dir"><span>{jogo.clube(p.mandanteId).nomeCurto}</span><Escudo clube={jogo.clube(p.mandanteId)} tamanho={56} /></div>
        <div className="pg-meio"><strong>{jogo.copas.nome(p.competicaoId)}, {p.fase ?? `rodada ${p.rodada}`}</strong><span>{formatarData(p.dia)}, {jogo.copas.estadio(p)}{jogo.copas.neutro(p) ? ', campo neutro' : ''}</span>{jogo.copas.contexto(p) && <span>{jogo.copas.contexto(p)}</span>}<ArbitroLinha jogo={jogo} p={p} /></div>
        <div className="time"><Escudo clube={jogo.clube(p.visitanteId)} tamanho={56} /><span>{jogo.clube(p.visitanteId).nomeCurto}</span></div>
      </header>
      {jogo.memoria.reencontro(p) && <p className="leitura-jogo reencontro">{jogo.memoria.reencontro(p)}</p>}
      {leitura && <p className="leitura-jogo"><strong>{leitura.titulo}.</strong>{leitura.ajuda.length > 0 && <> {leitura.titulo.includes('azarão') ? 'A seu favor' : 'A favor deles'}: {leitura.ajuda.join(' e ')}.</>}{leitura.atrapalha.length > 0 && <> {leitura.titulo.includes('azarão') ? 'Contra você' : 'A seu favor'}: {leitura.atrapalha[0]}.</>}</p>}
      <div className={`pg-times${p.mandanteId === gid ? ' em-casa' : ''}`}>
        <section className="pg-lado">
          <h3><Escudo clube={adv} tamanho={26} /><span>{adv.nomeCurto} no {rel.formacao}</span><button className="btn" onClick={() => verClube(adv.id)} title={`Elenco, jogos e tática do ${adv.nomeCurto}`}>Ver time</button></h3>
          <CampoTime jogo={jogo} cor={adv.cores[0]} rotulo={`Time provável do ${adv.nomeCurto}`} time={rel.titulares.map((t) => ({ jogador: t.jogador, vaga: rel.vagas[t.vaga] }))} />
          {plano.rodizio !== 'completo' && <p className="aviso-rodizio">Vem com time {plano.rodizio === 'misto' ? 'misto' : 'reserva'}.{proxAdv ? ` Tem ${quando(proxAdv, adv.id)}.` : ''}</p>}
        </section>
        <section className="pg-relatorio">
          <h3><span>Relatório do auxiliar</span><Estrelas n={rel.nivel} /></h3>
          <RelatorioDoRival rel={rel} />
          {tempo && <p className="dia-tempo"><strong>{resumoCondicoes(tempo)}.</strong> {lerCondicoes(tempo, p.mandanteId === gid ? 0 : 1).join(' ')}</p>}
        </section>
        <section className="pg-lado">
          <h3><Escudo clube={meu} tamanho={26} /><span>Seu time no {nomeDoDesenho(meu.tatica)}</span><button className="btn" onClick={aoTatica}>Ajustar</button></h3>
          <CampoTime jogo={jogo} cor={meu.cores[0]} rotulo="Seu time" time={meuTime.map((t) => ({ jogador: t.jogador, vaga: minhasVagas[t.vaga] }))} />
          {!jogo.elenco(gid).some((j) => j.posicao === 'GOL' && !indisponiveis.includes(j)) && <p className="neg"><strong>Você não tem goleiro para hoje.</strong> Suba um da base ou busque um sem clube.</p>}
        </section>
      </div>
      <footer className="pg-rodape">
        <div className="pg-quem"><h4>Quem joga</h4><Segmentado opcoes={[{ v: 'completo' as Rodizio, rotulo: 'Completo' }, { v: 'misto' as Rodizio, rotulo: 'Misto' }, { v: 'reservas' as Rodizio, rotulo: 'Reservas' }]} valor={rodizio} aoMudar={mudarRodizio} /></div>
        <div className="pg-fala"><h4>O que dizer no vestiário <small>opcional</small></h4><div className="prelecoes">{opcoes.map((x) => <button key={x.tom} aria-pressed={fala === x.tom} disabled={!!p.prelecao} className={`prelecao${fala === x.tom ? ' escolhida' : ''}`} title={`${x.motivo}${x.combina ? ' Boa hora para isso.' : ''}`} onClick={() => setFala(fala === x.tom ? 'nenhuma' : x.tom)}><strong>{x.nome}{x.combina && <em aria-label="Boa hora">★</em>}</strong></button>)}</div></div>
        <p className="pg-nota">{escolha ? <><span className="pos">+ {escolha.mais}</span> <span className={escolha.menos === 'Nada' ? 'mudo' : 'neg'}>− {escolha.menos}</span></> : <>{rodizio === 'completo' ? (meuProx ? `Depois: ${quando(meuProx, gid)}.` : 'Sem jogo nos próximos dias.') : poupados.length ? `Descansam: ${poupados.map((j) => j.apelido).join(', ')}.` : 'Não há reservas à altura para poupar agora.'}{indisponiveis.length > 0 && <span className="neg" title={indisponiveis.map((j) => j.apelido).join(', ')}> Fora: {indisponiveis.slice(0, 4).map((j) => j.apelido).join(', ')}{indisponiveis.length > 4 ? ` e mais ${indisponiveis.length - 4}` : ''}.</span>}</>}</p>
        <div className="linha-acoes prejogo-acoes">
          <button className="btn" onClick={() => jogar(false)}>Simular direto o resultado</button>
          <button className="btn primario grande-btn" onClick={() => jogar(true)}>Jogar ao vivo</button>
        </div>
      </footer>
    </Janela>
  );
}


export function ArbitroLinha({ jogo, p }: { jogo: Jogo; p: Partida }) {
  const a = jogo.arbitroDe(p);
  const estilo = a.rigor >= 1.12 ? 'rigoroso com cartões' : a.rigor <= 0.9 ? 'costuma deixar o jogo correr' : 'critério médio';
  return <p className="mudo arbitro" style={{ margin: '2px 0 0' }}>Árbitro: <strong>{a.nome}</strong>{a.uf ? ` (${a.uf})` : ''} · {estilo}</p>;
}

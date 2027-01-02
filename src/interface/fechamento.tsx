/** Último dia da janela: o relógio, quem quer seus jogadores, seus alvos e o que o resto do mercado está fazendo. */
import { useState } from 'react';
import { FIM_DO_DIA } from '../aplicacao/fechamento';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { Realce } from './recado';
import type { Jogador } from '../nucleo/entidades/tipos';
import { CampoDinheiro } from './campo-dinheiro';
import { Escudo } from './componentes';
import { Ajuda } from './dicas';
import { FotoJogador } from './foto';
import { MesaEmprestimo } from './mesa-emprestimo';
import { ConversaNegociacao, type TipoConversa } from './negociacao';
import { tocar } from './sons';
import type { PropsTela } from './telas';

export const horaCheia = (h: number) => (h >= 24 ? '0h' : `${h}h`);

/** Relógio redondo: o arco mostra quanto do dia já foi. */
function Relogio({ hora, progresso }: { hora: number; progresso: number }) {
  const volta = 2 * Math.PI * 52;
  return (
    <div className="fj-relogio" role="timer" aria-label={`São ${horaCheia(hora)}`}>
      <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" /><circle className={progresso > 0.8 ? 'fim' : ''} cx="60" cy="60" r="52" strokeDasharray={`${volta * progresso} ${volta}`} transform="rotate(-90 60 60)" /></svg>
      <strong key={hora}>{horaCheia(hora)}</strong>
    </div>
  );
}

export function FechamentoTela({ jogo, atualizar, abrirJogador, irPara }: PropsTela) {
  const F = jogo.fechamento, f = F.ultimo, vivo = !!F.atual, e = jogo.estado, m = jogo.mercado;
  const [aviso, setAviso] = useState<{ ok: boolean; motivo: string } | null>(null), [abrindo, setAbrindo] = useState<string | null>(null), [valor, setValor] = useState(0), [conversa, setConversa] = useState<{ j: Jogador; tipo: TipoConversa; propostaId?: string } | null>(null);
  if (!f) return <p className="vazio">O último dia da janela aparece aqui quando chegar.</p>;
  const agir = (r: { ok: boolean; motivo: string }) => { setAviso(r); atualizar(); };
  const passar = (h: number, direto = false) => { setAviso(null); const n = F.avancar(h, direto); if (n && n < h) tocar('aviso'); atualizar(); };
  const propostas = (e.propostas ?? []).filter((p) => e.jogadores[p.jogadorId]?.clubeId === e.gestor.clubeId), falta = FIM_DO_DIA - f.hora;
  const ids = [...new Set([...f.mesas.map((x) => x.jogadorId), ...(e.acordos ?? []).filter((a) => a.expira >= e.dia).map((a) => a.jogadorId), ...(e.observados ?? [])])], alvos = ids.map((id) => e.jogadores[id]).filter((j): j is Jogador => !!j?.clubeId && j.clubeId !== e.gestor.clubeId);
  const Pessoa = ({ j, children }: { j: Jogador; children?: React.ReactNode }) => <button className="fj-pessoa" onClick={() => abrirJogador(j)} title="Abrir a ficha"><FotoJogador jogo={jogo} j={j} tamanho={52} /><span><strong>{j.apelido}</strong><small>{j.posicao}, {jogo.idade(j)} anos, geral {jogo.overallVisto(j)}</small>{children}</span></button>;
  return (
    <div className="fj">
      <header className="fj-topo">
        <Relogio hora={f.hora} progresso={vivo ? F.progresso : 1} />
        <div className="fj-titulo"><h1 className="fica">{vivo ? 'Último dia da janela' : 'Janela fechada'} {vivo && <Ajuda>O relógio só anda quando você passa as horas. Quanto mais perto da meia-noite, mais o vendedor baixa o preço, mas outro clube pode chegar antes.</Ajuda>}</h1>
          <p>{vivo ? `${falta === 1 ? 'Falta 1 hora' : `Faltam ${falta} horas`} para a meia-noite` : `Você contratou ${f.comprei} e vendeu ${f.vendi} hoje`}</p>
          <p className="mudo">Verba {dinheiro(Math.max(0, jogo.verbaRestante()))} · caixa {dinheiro(jogo.clubeDoGestor()!.financas.saldo)}</p></div>
        {vivo && <div className="fj-passar" role="group" aria-label="Passar o tempo">{[1, 2, 3].map((h) => <button key={h} className={`btn${h === 1 ? ' primario' : ''}`} onClick={() => passar(h)}>+{h} h</button>)}<button className="btn" title="Passa todas as horas que faltam, sem parar" onClick={() => { if (!propostas.length || confirm('Encerrar o dia? As propostas abertas se perdem.')) passar(24, true); }}>Encerrar o dia</button></div>}
      </header>
      {aviso && <p className={`retorno ${aviso.ok ? 'pos' : 'neg'}`} role="status">{aviso.motivo}</p>}
      <div className="fj-colunas">
        <section>
          <h2>Querem seus jogadores</h2>
          {propostas.length === 0 && <p className="mudo">Nenhuma oferta agora. <button className="link" onClick={() => irPara?.('elenco')}>Colocar alguém à venda</button> chama compradores.</p>}
          {propostas.map((p) => { const j = e.jogadores[p.jogadorId], c = jogo.clube(p.clubeId); return (
            <article key={p.id} className="fj-cartao"><Pessoa j={j} />
              {p.emprestimo ? <MesaEmprestimo jogo={jogo} p={p} aoMudar={(r) => (r.motivo ? agir(r) : atualizar())} /> : <>
                <p className="fj-oferta"><Escudo clube={c} tamanho={26} />{c.nomeCurto}<strong>{dinheiro(p.valor)}</strong></p>
                <div className="fj-acoes"><button className="btn primario" onClick={() => agir(m.aceitarProposta(p.id))}>Vender</button><button className="btn" onClick={() => setConversa({ j, tipo: 'venda', propostaId: p.id })}>Negociar</button><button className="btn" onClick={() => agir(m.recusarProposta(p.id))}>Recusar</button></div></>}
            </article>); })}
        </section>
        <section>
          <h2>Seus alvos</h2>
          {alvos.length === 0 && <p className="mudo">Marque jogadores com a estrela em <button className="link" onClick={() => irPara?.('mercado')}>Procurar jogador</button> e eles aparecem aqui.</p>}
          {alvos.map((j) => { const x = F.mesa(j.id), ac = m.acordo(j.id), c = jogo.clube(j.clubeId!); return (
            <article key={j.id} className={`fj-cartao${ac ? ' fechado' : ''}`}><Pessoa j={j}><small className="fj-clube"><Escudo clube={c} tamanho={16} />{c.nomeCurto}, vale {dinheiro(m.valorVisto(j))}</small></Pessoa>
              {ac ? <><p className="pos">Valor fechado: {dinheiro(ac.valor)}</p><div className="fj-acoes"><button className="btn primario" disabled={!vivo} onClick={() => setConversa({ j, tipo: 'compra' })}>Acertar o contrato</button></div></>
                : x?.estado === 'esperando' ? <><p>Sua oferta de <strong>{dinheiro(x.valor)}</strong>. Resposta até {horaCheia(x.resposta)}.</p>{vivo && <div className="fj-acoes"><button className="btn" onClick={() => { F.retirar(j.id); atualizar(); }}>Retirar</button></div>}</>
                : <>{x?.texto && <p className="neg">{x.texto}</p>}
                  {vivo && (abrindo === j.id ? <div className="fj-proposta"><CampoDinheiro rotulo="Sua proposta" valor={valor} aoMudar={setValor} aoEnviar={() => { const r = F.propor(j.id, valor); if (r.ok) setAbrindo(null); agir(r); }} /><div className="fj-acoes"><button className="btn primario" onClick={() => { const r = F.propor(j.id, valor); if (r.ok) setAbrindo(null); agir(r); }}>Enviar</button><button className="btn" onClick={() => setAbrindo(null)}>Cancelar</button></div></div>
                    : <div className="fj-acoes"><button className="btn primario" onClick={() => { setAbrindo(j.id); setValor(x?.pede ?? m.valorVisto(j)); }}>{x?.pede ? `Oferecer ${dinheiro(x.pede)}` : 'Deixar proposta'}</button><button className="btn" title="Conversa agora, com troca, parcelas e bônus" onClick={() => setConversa({ j, tipo: 'compra' })}>Negociar agora</button></div>)}</>}
            </article>); })}
        </section>
        <section className="fj-feed" aria-label="O que está acontecendo">
          <h2>Hora a hora</h2>
          <ol>{f.feed.map((x, i) => <li key={`${x.hora}-${f.feed.length - i}`} className={x.tipo}><time>{horaCheia(x.hora)}</time>{x.jogadorId && e.jogadores[x.jogadorId] ? <button onClick={() => abrirJogador(e.jogadores[x.jogadorId!])}><Realce texto={x.texto} nomes={[e.jogadores[x.jogadorId].apelido]} /></button> : <span><Realce texto={x.texto} /></span>}</li>)}</ol>
        </section>
      </div>
      {conversa && <ConversaNegociacao jogo={jogo} j={conversa.j} tipo={conversa.tipo} propostaId={conversa.propostaId} aoFechar={() => { setConversa(null); atualizar(); }} aoMudar={atualizar} />}
    </div>
  );
}
/** O relógio que aparece no topo enquanto o último dia corre. */
export const horaDoPrazo = (jogo: Jogo): string | null => { const f = jogo.fechamento.atual; return f ? horaCheia(f.hora) : null; };

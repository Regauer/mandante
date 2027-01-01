/** Clube > Patrocínios: o uniforme, cada espaço à venda e as propostas lado a lado para comparar, pedir mais e assinar. */
import { useState } from 'react';
import { dinheiro } from '../aplicacao/jogo';
import { ESPACOS, marca, nivelDaMarca, tipoDoAcordo } from '../aplicacao/patrocinios';
import type { EspacoPatrocinio, OfertaPatrocinio } from '../nucleo/entidades/tipos';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { Camisa } from './camisa';
import { confirmar } from './confirmar';
import type { PropsTela } from './telas';
import { toque } from './sons';

export const Marca = ({ id }: { id: string }) => { const m = marca(id); return <span className={`pt-marca f-${m.forma ?? 'placa'} l-${m.letra ?? 'larga'}`} title={m.lema} style={{ background: m.cor, color: m.tinta }}>{m.logo && <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" fillRule="evenodd" aria-hidden="true">{m.logo.map(([d, cor], i) => <path key={i} d={d} fill={cor} />)}</svg>}{m.simbolo && <svg viewBox="0 0 20 12" width="22" height="14" aria-hidden="true"><path d={m.simbolo} fill="currentColor" /></svg>}{m.curto}</span>; };
export function PatrociniosTela({ jogo, atualizar }: PropsTela) {
  const P = jogo.patrocinios, clube = jogo.clubeDoGestor()!, t = jogo.estado.temporada, contratos = P.contratos(), [aberto, setAberto] = useState<EspacoPatrocinio>(() => ESPACOS.find((x) => P.ofertas(x.id).length)?.id ?? 'principal'), [msg, setMsg] = useState<{ ok: boolean; motivo: string } | null>(null), [segundo, setSegundo] = useState(false);
  const ofertas = [...P.ofertas(aberto)].sort((a, b) => P.valorTotal(b) - P.valorTotal(a)), estudam = P.sondagens(aberto), atual = P.contrato(aberto), mes = P.mensal(), max = P.possivel(), agir = (r: { ok: boolean; motivo: string }) => { setMsg(r); toque(r.ok ? 'aplicar' : 'soltar'); atualizar(); };
  const Oferta = ({ o, melhor }: { o: OfertaPatrocinio; melhor: boolean }) => { const m = marca(o.marca), n = nivelDaMarca(o.marca), fecha = P.fecha(o), tipo = tipoDoAcordo(o.tipo), falta = o.expira - jogo.estado.dia; return (
    <article className={`pt-oferta${melhor ? ' melhor' : ''}`}>
      <header><Marca id={o.marca} /><small>{m.ramo}. {n.nome}</small></header>{m.lema && <p className="pt-lema">“{m.lema}.”</p>}
      <p className="pt-valor"><b className="num">{dinheiro(o.mensal)}</b> por mês</p>
      <ul><li><span>Tempo</span><b>{o.anos} {o.anos === 1 ? 'ano' : 'anos'}</b></li>{o.luvas ? <li><span>Entra hoje</span><b className="pos">{dinheiro(o.luvas)}</b></li> : null}{o.vitoria ? <li><span>Por vitória</span><b className="pos">{dinheiro(o.vitoria)}</b></li> : null}{o.titulo ? <li><span>Por título</span><b className="pos">{dinheiro(o.titulo)}</b></li> : null}{(o.luvas || o.vitoria) && <li title="Contando um ano comum"><span>Rende perto de</span><b>{dinheiro(Math.round(P.valorTotal(o) / 1000) * 1000)} por mês</b></li>}</ul>
      {(n.exige || tipo.id !== 'fixo') && <p className="pt-troca" title={`${tipo.mais}. ${tipo.menos}`}><span className="neg">− {n.exige ?? tipo.menos}</span></p>}
      {fecha.length > 0 && <p className="pt-fecha" title="Quem assina com uma marca perde as concorrentes do mesmo ramo e quem ainda estudava este espaço">Fecha a porta para {fecha.map((x) => marca(x).curto).join(' e ')}</p>}
      <div className="pt-pe"><button className="btn primario" onClick={() => agir(P.assinar(o.id))}>Assinar</button><button className="btn" title="Sobe a proposta. Passou do limite deles, perdem a paciência" onClick={() => agir(P.pedirMais(o.id))}>Pedir mais</button><span className="pt-paciencia" title="Paciência deles">{Array.from({ length: 3 }, (_, i) => <i key={i} className={i < o.paciencia ? 'cheio' : ''} />)}</span><button className="link" onClick={() => { P.recusar(o.id); atualizar(); }}>Recusar</button></div>
      <small className={falta <= 5 ? 'neg' : 'mudo'}>{o.renova ? 'Quer renovar. ' : ''}{falta <= 1 ? 'Último dia' : `Vale por ${falta} dias`}</small>
    </article>); };
  return (
    <div className="patro">
      <section className="pt-camisas"><div><Camisa clube={clube} contratos={contratos} segundo={segundo} tamanho={210} destaque={aberto} /><Camisa clube={clube} contratos={contratos} lado="costas" segundo={segundo} tamanho={210} destaque={aberto} /></div>
        <div className="chips">{[false, true].map((s) => <button key={`${s}`} className={`chip${segundo === s ? ' ativo' : ''}`} aria-pressed={segundo === s} onClick={() => setSegundo(s)}>{s ? 'Uniforme 2' : 'Uniforme 1'}</button>)}</div>
        <div className="pt-total"><span>Entra por mês</span><b className="num">{dinheiro(mes)}</b><i><b style={{ width: `${Math.min(100, (mes / Math.max(1, max)) * 100)}%` }} /></i><small>de {dinheiro(max)} possíveis</small></div>
        <label className="pt-auto"><input type="checkbox" checked={P.auto} onChange={async (x) => { const sim = x.target.checked, n = P.vagos().length; if (sim && n && !(await confirmar(`O diretor assina agora ${n === 1 ? 'o espaço vago' : `os ${n} espaços vagos`}.`, 'Deixar com ele'))) return; P.deixarComDiretor(sim); atualizar(); }} /> <span>Deixar com o diretor<small>Ele fecha sozinho, por uns 6% a menos</small></span></label></section>
      <section className="patro-lado">
        <div className="pt-espacos" role="tablist" aria-label="Espaços">{ESPACOS.map((x) => { const c = P.contrato(x.id), n = P.ofertas(x.id).length; return <button key={x.id} role="tab" aria-selected={x.id === aberto} onClick={() => { setAberto(x.id); setMsg(null); }}><strong>{x.nome}</strong>{c ? <><Marca id={c.marca} /><small>{dinheiro(P.paga(c))}/mês até {c.fim}</small></> : <><em>{n ? `${n} ${n === 1 ? 'proposta' : 'propostas'}` : 'Vazio'}</em><small>vale {dinheiro(Math.round(P.justo(x) / 1000) * 1000)}/mês</small></>}{c && n > 0 && <em>{n} {n === 1 ? 'proposta' : 'propostas'}</em>}</button>; })}</div>
        {msg && <p className={`pt-msg ${msg.ok ? 'pos' : 'neg'}`} role="status">{msg.motivo}</p>}
        {atual && <div className="pt-atual"><Marca id={atual.marca} /><div><strong>{marca(atual.marca).nome}</strong><span>{dinheiro(P.paga(atual))} por mês até o fim de {atual.fim}{atual.vitoria ? `, mais ${dinheiro(atual.vitoria)} por vitória` : ''}{atual.titulo ? ` e ${dinheiro(atual.titulo)} por título` : ''}.</span>{atual.depois && <span className="pos">Em {t + 1} entra a {marca(atual.depois.marca).nome}, {dinheiro(atual.depois.mensal)} por mês.</span>}</div></div>}
        {atual && !atual.depois && <button className="link pt-sair" onClick={async () => { if (await confirmar(`Encerrar com a ${marca(atual.marca).nome}? A multa é de ${dinheiro(P.multa(aberto))}.`, 'Pagar e encerrar', true)) agir(P.rescindir(aberto)); }}>Encerrar antes ({dinheiro(P.multa(aberto))} de multa)</button>}
        {estudam.length > 0 && <div className="pt-estudam"><strong>Estudando o clube</strong>{estudam.map((x) => <span key={x.id} title="Costuma pagar mais do que quem já fez proposta. Vitórias ajudam a convencer"><Marca id={x.marca} /><small>decide até {formatarDataCurta(x.chega)}</small><b className={x.chance >= 0.6 ? 'pos' : ''}>{x.chance >= 0.6 ? 'Quase certo' : x.chance >= 0.48 ? 'Boa chance' : 'Pode ser'}</b></span>)}</div>}
        {ofertas.length > 0 ? <div className="pt-ofertas">{ofertas.map((o, i) => <Oferta key={o.id} o={o} melhor={i === 0 && ofertas.length > 1} />)}</div> : !atual && <p className="vazio">Sem propostas agora. Chegam novas em algumas semanas.</p>}
        {aberto === 'estadio' && !atual && <p className="mudo">O estádio muda de nome. No primeiro ano, o público cai 2%.</p>}
      </section>
    </div>
  );
}

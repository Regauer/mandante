import { useEffect, useState } from 'react';
import { conselhos, destinoMensagem } from '../aplicacao/conselhos';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import type { Mensagem, TipoMensagem } from '../nucleo/entidades/tipos';
import { formatarData, formatarDataCurta } from '../nucleo/tempo/datas';
import { Segmentado } from './componentes';
import { FotoJogador } from './foto';
import { Rosto } from './rosto';
import type { PropsTela } from './telas';

const NOME_TIPO: Record<TipoMensagem, string> = { diretoria: 'Diretoria', comissao: 'Comissão técnica', jogador: 'Jogadores', imprensa: 'Imprensa', sistema: 'Clube' };
const pendente = (m: Mensagem) => !!m.acao && !m.resolvida;

export function RostoRemetente({ jogo, m, tamanho = 40 }: { jogo: Jogo; m: Mensagem; tamanho?: number }) {
  const r = m.remetente;
  if (r?.jogadorId && jogo.estado.jogadores[r.jogadorId]) return <FotoJogador jogo={jogo} j={jogo.estado.jogadores[r.jogadorId]} tamanho={tamanho} />;
  const clube = r?.clubeId ? jogo.estado.clubes[r.clubeId] : null;
  return <Rosto semente={r?.semente ?? m.tipo} idade={r?.idade ?? 45} feminino={r?.feminino} roupa={clube?.cores[0] ?? '#3a4a6b'} formal={m.tipo === 'diretoria'} tamanho={tamanho} />;
}

/** Botões de escolha de um acontecimento. Mostra o que aconteceu depois da resposta. */
export function EscolhasEvento({ jogo, m, aoResponder }: { jogo: Jogo; m: Mensagem; aoResponder: () => void }) {
  if (m.acao?.tipo !== 'evento' || m.resolvida) return null;
  return <div className="escolhas">{jogo.vivencia.opcoes(m.acao.eventoId, m.acao.jogadorId).map((o, i) => <button key={o.rotulo} onClick={() => { jogo.vivencia.responder(m.id, i); aoResponder(); }}><strong>{o.rotulo}</strong>{o.arriscado && <small>Pode dar muito certo ou não</small>}</button>)}</div>;
}

/** Lista de mensagens com a carta aberta ao lado. */
export function Correio({ jogo, atualizar, abrirJogador, irPara, msgs, vazio }: PropsTela & { msgs: Mensagem[]; vazio: string }) {
  const [abertaId, setAberta] = useState<string | null>(msgs[0]?.id ?? null);
  const aberta = msgs.find((m) => m.id === abertaId) ?? msgs[0] ?? null;
  const [retorno, setRetorno] = useState<{ ok: boolean; motivo: string } | null>(null);
  const [contra, setContra] = useState(0);
  useEffect(() => { if (aberta && !aberta.lida) { aberta.lida = true; atualizar(); } }, [aberta, atualizar]);
  const agir = (r: { ok: boolean; motivo: string }) => { setRetorno(r); atualizar(); };
  const proposta = aberta?.acao?.tipo === 'propostaRecebida' && !aberta.resolvida ? jogo.mercado.propostaPorId(aberta.acao.propostaId) : null;
  const jogadorProposta = proposta ? jogo.estado.jogadores[proposta.jogadorId] : null;
  if (!msgs.length) return <p className="vazio">{vazio}</p>;
  return (
    <div className="caixa">
      <div className="caixa-lista" role="list">
        {msgs.map((m) => (
          <button key={m.id} role="listitem" className={`caixa-item ${pendente(m) ? 'pendente' : ''} ${m.id === aberta?.id ? 'ativa' : ''} ${m.lida ? '' : 'nova'}`} onClick={() => { setAberta(m.id); setRetorno(null); setContra(0); }}>
            <RostoRemetente jogo={jogo} m={m} tamanho={36} />
            <span className="caixa-texto">
              <span className="caixa-titulo">{m.titulo}</span>
              <span className="mudo">{m.remetente?.nome ?? NOME_TIPO[m.tipo]} · {formatarDataCurta(m.dia)}{m.acao && !m.resolvida ? ' · aguarda resposta' : ''}</span>
            </span>
          </button>
        ))}
      </div>
      {aberta ? (
        <article className="bloco caixa-aberta" key={aberta.id}>
          <header className="carta-cab">
            <RostoRemetente jogo={jogo} m={aberta} tamanho={64} />
            <div>
              <div className="carta-de">{aberta.remetente?.nome ?? NOME_TIPO[aberta.tipo]}</div>
              <div className="mudo">{aberta.remetente?.cargo ?? NOME_TIPO[aberta.tipo]}</div>
              <div className="mudo" style={{ fontSize: 14 }}>{formatarData(aberta.dia)}</div>
            </div>
          </header>
          <h2>{aberta.titulo}</h2>
          <p className="texto-msg">{aberta.texto}</p>
          {aberta.remetente?.jogadorId && jogo.estado.jogadores[aberta.remetente.jogadorId] && (
            <button className="btn" onClick={() => abrirJogador(jogo.estado.jogadores[aberta.remetente!.jogadorId!])}>Ver ficha do jogador</button>
          )}
          {proposta && jogadorProposta && (
            <div className="acoes-carta">
              <button className="btn primario" onClick={() => agir(jogo.mercado.aceitarProposta(proposta.id))}>Aceitar {dinheiro(proposta.valor)}</button>
              <button className="btn" onClick={() => agir(jogo.mercado.recusarProposta(proposta.id))}>Recusar</button>
              <span className="contra">
                <input type="number" step={100000} value={contra || Math.round(proposta.valor * 1.25 / 100000) * 100000} onChange={(e) => setContra(Number(e.target.value))} aria-label="Valor a pedir" />
                <button className="btn" onClick={() => agir(jogo.mercado.contrapropor(proposta.id, contra || proposta.valor * 1.25))}>Pedir mais</button>
              </span>
              <button className="btn" onClick={() => abrirJogador(jogadorProposta)}>Ver {jogadorProposta.apelido}</button>
            </div>
          )}
          {aberta.acao?.tipo === 'conviteSelecao' && !aberta.resolvida && <button className="btn primario" onClick={() => irPara?.('selecao')}>Ver convite</button>}
          <EscolhasEvento jogo={jogo} m={aberta} aoResponder={atualizar} />
          {aberta.resolvida && <p className="selo-resolvida">{aberta.resolvida}</p>}
          {retorno && <p className={retorno.ok ? 'pos' : 'neg'}>{retorno.motivo}</p>}
        </article>
      ) : <p className="vazio">Escolha uma notificação.</p>}
    </div>
  );
}

/** O que os auxiliares e olheiros sugerem hoje e os relatórios que já mandaram. */
function Conselhos({ jogo, irPara, abrirJogador }: PropsTela) {
  const hoje = conselhos(jogo), relatorios = [...jogo.estado.caixa].reverse().filter((m) => destinoMensagem(m) === 'conselho').slice(0, 24);
  return (
    <>
      {hoje.length === 0 ? <p className="vazio">Tudo em ordem. Os auxiliares avisam quando tiverem uma sugestão.</p> : (
        <div className="conselhos">{hoje.map((c) => (
          <article key={c.id} className="conselho">
            <header><RostoRemetente jogo={jogo} m={{ id: c.id, dia: 0, tipo: 'comissao', titulo: '', texto: '', lida: true, importante: false, remetente: c.de }} tamanho={52} /><span><strong>{c.de.nome}</strong><small>{c.de.cargo}</small></span></header>
            <h3>{c.titulo}</h3><p>{c.texto}</p>
            <footer><button className="btn primario" onClick={() => irPara?.(c.irPara)}>{c.botao}</button>{c.jogadorId && <button className="btn" onClick={() => abrirJogador(jogo.estado.jogadores[c.jogadorId!])}>Ver jogador</button>}</footer>
          </article>
        ))}</div>
      )}
      {relatorios.length > 0 && <><h2>Relatórios da comissão</h2><div className="relatorios">{relatorios.map((m) => (
        <details key={m.id}><summary><RostoRemetente jogo={jogo} m={m} tamanho={34} /><span><strong>{m.titulo}</strong><small>{m.remetente?.nome}, {formatarData(m.dia)}</small></span></summary><p className="texto-msg">{m.texto}</p></details>
      ))}</div></>}
    </>
  );
}

/** Dois lados de uma mesma tela, com o que há de novo em cada um. */
export function Lados<T extends string>({ valor, aoMudar, opcoes }: { valor: T; aoMudar: (v: T) => void; opcoes: { v: T; rotulo: string; resumo: string; novos: number }[] }) {
  return (
    <div className="lados" role="tablist">
      {opcoes.map((o) => <button key={o.v} role="tab" aria-selected={valor === o.v} onClick={() => aoMudar(o.v)}><strong>{o.rotulo}{o.novos > 0 && <b className="contador neutro">{o.novos}</b>}</strong><small>{o.resumo}</small></button>)}
    </div>
  );
}

/** Notificações: o que é importante ou pede decisão e, na outra aba, os conselhos. Negócios e notícias ficam em Notícias. */
export function CaixaTela(props: PropsTela) {
  const { jogo, atualizar } = props, todas = [...jogo.estado.caixa].reverse();
  const importantes = todas.filter((m) => destinoMensagem(m) === 'importante'), aResponder = importantes.filter(pendente);
  const conselhosNovos = todas.filter((m) => !m.lida && destinoMensagem(m) === 'conselho').length, novas = importantes.filter((m) => !m.lida || pendente(m)).length;
  const [lado, setLado] = useState<'importantes' | 'conselhos'>(novas === 0 && conselhosNovos > 0 ? 'conselhos' : 'importantes');
  const [filtro, setFiltro] = useState<'todas' | 'responder' | TipoMensagem>('todas');
  const msgs = filtro === 'responder' ? aResponder : filtro === 'todas' ? [...aResponder, ...importantes.filter((m) => !pendente(m))] : importantes.filter((m) => m.tipo === filtro);
  const pedidos = jogo.diretoria.abertos();
  useEffect(() => {
    if (lado !== 'conselhos') return;
    const l = jogo.estado.caixa.filter((m) => !m.lida && destinoMensagem(m) === 'conselho');
    if (l.length) { l.forEach((m) => { m.lida = true; }); atualizar(); }
  }, [lado, jogo, atualizar]);
  return (
    <>
      <div className="cabecalho"><div><h1>Notificações</h1></div></div>
      <Lados valor={lado} aoMudar={setLado} opcoes={[{ v: 'importantes', rotulo: 'Importantes', resumo: 'O que pede atenção ou decisão', novos: novas }, { v: 'conselhos', rotulo: 'Conselhos', resumo: 'Sugestões de auxiliares e olheiros', novos: conselhosNovos }]} />
      {lado === 'conselhos' ? <Conselhos {...props} /> : <>
      <div className="filtros-linha"><Segmentado opcoes={[{ v: 'todas', rotulo: 'Todas' }, { v: 'responder', rotulo: `Responder${aResponder.length ? ` (${aResponder.length})` : ''}` }, { v: 'diretoria', rotulo: 'Diretoria' }, { v: 'comissao', rotulo: 'Comissão' }, { v: 'jogador', rotulo: 'Jogadores' }]} valor={filtro} aoMudar={setFiltro} /></div>
      {pedidos.length > 0 && (
        <div className="pedidos">
          {pedidos.map((p) => {
            const pr = jogo.diretoria.progresso(p);
            return (
              <div key={p.id} className={`pedido ${p.obrigatorio ? 'exige' : ''}`}>
                <span className="pedido-tag">{p.obrigatorio ? 'Exigência' : 'Pedido'}</span>
                <strong>{p.titulo}</strong>
                <span className="mudo">{pr.texto} · até {formatarDataCurta(p.prazo)}</span>
              </div>
            );
          })}
        </div>
      )}
      <Correio key={filtro} {...props} msgs={msgs} vazio="Nada pendente por aqui." />
      </>}
    </>
  );
}

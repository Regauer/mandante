/** Central de notificações: ocupa a tela toda, com as seções do lado, a lista no meio e o recado aberto à direita. */
import { ConversaNegociacao } from './negociacao';
import { createPortal } from 'react-dom';
import { useMemo, useEffect, useRef, useState, type ReactNode } from 'react';
import { relatorioDoRival } from '../aplicacao/relatorio-rival';
import { Estrelas, RelatorioDoRival } from './relatorio';
import { conselhos, pedeResposta, secaoDaMensagem, chamaAtencao, type Conselho, type SecaoCaixa } from '../aplicacao/conselhos';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import type { Consequencia } from '../aplicacao/vivencia';
import type { Mensagem, TipoMensagem } from '../nucleo/entidades/tipos';
import { formatarData, formatarDataCurta, partes } from '../nucleo/tempo/datas';
import { ilustrar } from '../aplicacao/ilustracao';
import { FotoJogador } from './foto';
import { ETIQUETA, Etiqueta, Imagem, TextoRecado } from './recado';
import { Icone } from './icones';
import { MesaEmprestimo } from './mesa-emprestimo';
import { Jornal } from './noticias';
import { Rosto } from './rosto';
import { toque } from './sons';
import type { PropsTela } from './telas';

const NOME_TIPO: Record<TipoMensagem, string> = { diretoria: 'Diretoria', comissao: 'Comissão técnica', jogador: 'Jogadores', imprensa: 'Imprensa', sistema: 'Clube' };
type Aba = 'entrada' | 'arquivo' | 'conselhos' | 'jornal';
type Filtro = 'tudo' | SecaoCaixa;
/** Cada cor quer dizer uma coisa só: amarelo pede ação, vermelho é problema, verde é boa notícia, azul é informação, cinza acabou. */
export function sentido(m: Mensagem, assunto: string): 'acao' | 'problema' | 'bom' | 'info' | 'fim' { return pedeResposta(m) ? 'acao' : m.resolvida ? 'fim' : assunto === 'lesao' || /demit|vermelho|atras|n[ãa]o cumprid|perdeu|recusou/i.test(m.titulo) ? 'problema' : ['conquista', 'premio', 'dinheiro'].includes(assunto) ? 'bom' : 'info'; }
const ABAS: { id: Aba; rotulo: string; icone: string; vazio: string }[] = [
  { id: 'entrada', rotulo: 'Entrada', icone: 'caixa', vazio: 'Nada novo por aqui. Avance os dias e os recados chegam.' },
  { id: 'conselhos', rotulo: 'Conselhos', icone: 'treino', vazio: 'Tudo em ordem. Os auxiliares avisam quando tiverem uma sugestão.' },
  { id: 'jornal', rotulo: 'Jornal', icone: 'noticias', vazio: '' },
  { id: 'arquivo', rotulo: 'Arquivo', icone: 'historico', vazio: 'O que você resolver e o que expirar fica guardado aqui.' },
];
/** Recado lido e resolvido há mais tempo que isto só aparece quando se pede. */
const DIAS_NA_LISTA = 30;

export function RostoRemetente({ jogo, m, tamanho = 40 }: { jogo: Jogo; m: Mensagem; tamanho?: number }) {
  const r = m.remetente;
  if (r?.jogadorId && jogo.estado.jogadores[r.jogadorId]) return <FotoJogador jogo={jogo} j={jogo.estado.jogadores[r.jogadorId]} tamanho={tamanho} />;
  const clube = r?.clubeId ? jogo.estado.clubes[r.clubeId] : null;
  return <Rosto semente={r?.semente ?? m.tipo} idade={r?.idade ?? 45} feminino={r?.feminino} roupa={clube?.cores[0] ?? '#3a4a6b'} zoeira={clube ? (clube.reputacao < 60 ? 45 : 18) : 26} formal={m.tipo === 'diretoria'} tamanho={tamanho} />;
}

/** O que a escolha gera, em etiquetas verdes e vermelhas. */
const Gera = ({ l, rotulo }: { l: Consequencia[]; rotulo?: string }) => <span className="gera">{rotulo && <small>{rotulo}</small>}{l.map((x) => <i key={x.texto} className={x.tom}>{x.texto}</i>)}</span>;
/** Botões de escolha de um acontecimento. Mostra o que aconteceu depois da resposta. */
export function EscolhasEvento({ jogo, m, aoResponder }: { jogo: Jogo; m: Mensagem; aoResponder: () => void }) {
  if (m.acao?.tipo !== 'evento' || m.resolvida) return null;
  return <div className="escolhas">{jogo.vivencia.opcoes(m.acao.eventoId, m.acao.jogadorId).map((o, i) => <button key={o.rotulo} disabled={!!o.trava} onClick={() => { jogo.vivencia.responder(m.id, i); aoResponder(); }}><strong>{o.rotulo}{o.puxa && <em title="Esta escolha volta a aparecer daqui a uns dias">Tem continuação</em>}</strong>{o.certo ? <><Gera rotulo={`Se der certo (${o.certo.chance}%)`} l={o.certo.gera} /><Gera rotulo="Se não der" l={o.certo.senao} /></> : <Gera l={o.gera} />}{o.trava && <span className="trava">{o.trava}</span>}</button>)}</div>;
}

interface Item { id: string; titulo: string; de: string; quando: string; m: Mensagem; nova: boolean; grupo: string; conselho?: Conselho }

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export function grupoDoDia(dia: number, hoje: number): string {
  const d = hoje - dia; if (d <= 0) return 'Hoje'; if (d <= 7) return 'Últimos sete dias'; if (d <= DIAS_NA_LISTA) return 'Este mês';
  const p = partes(dia); return `${MESES[p.mes - 1]} de ${p.ano}`;
}

export function CentralTela({ jornal, recado, aoSair, ...props }: PropsTela & { jornal: boolean; recado: string | null; aoSair: () => void }) {
  const { jogo, atualizar } = props, hoje = jogo.estado.dia, todas = [...jogo.estado.caixa].reverse(), alvo = recado ? todas.find((m) => m.id === recado) : undefined;
  const [aba, setAba] = useState<Aba>(jornal ? 'jornal' : alvo && secaoDaMensagem(alvo) === 'conselhos' ? 'conselhos' : 'entrada');
  const [escolhido, setEscolhido] = useState<string | null>(recado), [antigas, setAntigas] = useState(false), [soNovas, setSoNovas] = useState(false), lista = useRef<HTMLDivElement>(null);
  const [filtro, setFiltro] = useState<Filtro>('tudo'), acabou = (m: Mensagem) => !pedeResposta(m) && (!!m.resolvida || hoje - m.dia > DIAS_NA_LISTA);
  const mudar = (a: Aba) => { setAba(a); setEscolhido(null); setAntigas(false); };
  const daAba = (m: Mensagem, a: Aba) => { const s = secaoDaMensagem(m); return a === 'conselhos' || a === 'jornal' ? s === a : s !== 'conselhos' && s !== 'jornal' && (a === 'arquivo') === (acabou(m) && m.id !== recado) && (filtro === 'tudo' || s === filtro); };
  const novos = (a: Aba) => todas.filter((m) => daAba(m, a) && (a === 'arquivo' ? false : a === 'conselhos' ? !m.lida && hoje - m.dia <= DIAS_NA_LISTA : chamaAtencao(m, hoje))).length;

  const item = (m: Mensagem): Item => ({ id: m.id, titulo: m.titulo, de: m.remetente?.nome ?? NOME_TIPO[m.tipo], quando: formatarDataCurta(m.dia), m, nova: !m.lida, grupo: pedeResposta(m) ? 'Para resolver' : grupoDoDia(m.dia, hoje) });
  const msgs = todas.filter((m) => daAba(m, aba) && (!soNovas || !m.lida || pedeResposta(m) || m.id === escolhido)), recentes = msgs.filter((m) => pedeResposta(m) || !m.lida || m.id === escolhido || aba === 'arquivo' || hoje - m.dia <= DIAS_NA_LISTA), escondidas = antigas ? 0 : msgs.length - recentes.length;
  const sugestoes: Item[] = aba === 'conselhos' ? conselhos(jogo).map((c) => ({ id: `c-${c.id}`, titulo: c.titulo, de: c.de.nome, quando: '', nova: false, grupo: 'Sugestões de hoje', conselho: c, m: { id: c.id, dia: hoje, tipo: 'comissao', titulo: c.titulo, texto: c.texto, lida: true, importante: false, remetente: c.de } })) : [];
  const itens = [...sugestoes, ...(antigas ? msgs : recentes).map(item).sort((a, b) => Number(b.grupo === 'Para resolver') - Number(a.grupo === 'Para resolver'))];
  const aberto = itens.find((i) => i.id === escolhido) ?? itens[0] ?? null, pedidos = aba === 'entrada' && (filtro === 'tudo' || filtro === 'clube') ? jogo.diretoria.abertos() : [];
  const porLer = msgs.filter((m) => !m.lida), info = ABAS.find((a) => a.id === aba)!, proxima = todas.find((m) => pedeResposta(m) && m.id !== aberto?.id);

  useEffect(() => { if (aberto && !aberto.m.lida && !aberto.conselho) { aberto.m.lida = true; atualizar(); } }, [aberto, atualizar]);
  useEffect(() => { if (aba !== 'jornal') return; const l = jogo.estado.caixa.filter((m) => !m.lida && secaoDaMensagem(m) === 'jornal'); if (l.length) { l.forEach((m) => { m.lida = true; }); atualizar(); } }, [aba, jogo, atualizar]);
  /** Setas para cima e para baixo andam pela lista. */
  const setas = (e: React.KeyboardEvent) => {
    const passo = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0, b = [...(lista.current?.querySelectorAll<HTMLButtonElement>('.cx-item') ?? [])], k = b.indexOf(document.activeElement as HTMLButtonElement);
    if (!passo || !b.length) return; e.preventDefault(); const alvo = b[Math.min(b.length - 1, Math.max(0, k + passo))]; alvo.focus(); alvo.click();
  };

  let grupo = '';
  return (
    <div className="central">
      <aside className="cx-lado">
        <button className="cx-sair" onClick={aoSair} title="Fechar (Esc)">‹ Voltar ao jogo</button>
        <h1>Notificações</h1>
        <nav aria-label="Seções das notificações">
          {ABAS.map((a) => { const n = a.id === 'jornal' ? 0 : novos(a.id); return <button key={a.id} aria-current={aba === a.id ? 'page' : undefined} onClick={() => mudar(a.id)}><Icone nome={a.icone} /><span>{a.rotulo}</span>{n > 0 && <b className={`contador${a.id === 'entrada' ? '' : ' neutro'}`}>{n}</b>}</button>; })}
        </nav>
        <div className="cx-legenda" aria-hidden="true"><span><i style={{ background: 'var(--placar)' }} />Pede uma ação</span><span><i style={{ background: 'var(--cartao)' }} />Problema</span><span><i style={{ background: 'var(--positivo)' }} />Boa notícia</span><span><i style={{ background: 'var(--refletor)' }} />Informação</span></div>
      </aside>
      {aba === 'jornal' ? <div className="cx-jornal"><Jornal {...props} /></div> : <>
        <section className="cx-lista" aria-label={info.rotulo} ref={lista} onKeyDown={setas}>
          <header><h2>{info.rotulo}</h2><div className="cx-acoes"><button className="chip" aria-pressed={soNovas} onClick={() => setSoNovas(!soNovas)}>Não lidas{porLer.length > 0 ? ` (${porLer.length})` : ''}</button><button className="chip" disabled={!porLer.length} onClick={() => { porLer.forEach((m) => { m.lida = true; }); setSoNovas(false); atualizar(); }}>✓ Marcar todas como lidas</button></div></header>
          {(aba === 'entrada' || aba === 'arquivo') && <div className="cx-filtros" role="group" aria-label="Assunto">{([['tudo', 'Tudo'], ['clube', 'Clube'], ['elenco', 'Elenco'], ['negocios', 'Negócios']] as [Filtro, string][]).map(([id, r]) => <button key={id} className={`chip${filtro === id ? ' ativo' : ''}`} aria-pressed={filtro === id} onClick={() => { setFiltro(id); setEscolhido(null); }}>{r}</button>)}</div>}
          {pedidos.length > 0 && <div className="cx-pedidos"><h3>Pedidos da diretoria</h3>{pedidos.map((p) => <div key={p.id} className={p.obrigatorio ? 'exige' : ''} title={p.obrigatorio ? `Se cumprir, a confiança da diretoria sobe ${p.recompensa}. Se não cumprir, cai ${p.penalidade}. Com a confiança muito baixa, você pode ser demitido.` : `Se cumprir, a confiança sobe ${p.recompensa}. Se não cumprir, nada acontece.`}><strong>{p.titulo}</strong><span>{jogo.diretoria.progresso(p).texto}</span><small>Até {formatarDataCurta(p.prazo)}{p.obrigatorio ? `. Se falhar, −${p.penalidade} de confiança` : ''}</small></div>)}</div>}
          {itens.map((i) => { const cab = i.grupo !== grupo ? (grupo = i.grupo) : null; return (
            <div key={i.id} className={`cx-caso${i.id === aberto?.id ? ' ativa' : ''}${ofertaDe(jogo, i.m) ? ' com-rapido' : ''}`}>
              {cab && <h3 className={cab === 'Para resolver' ? 'resolver' : ''}>{cab}</h3>}
              <Linha jogo={jogo} i={i} ativa={i.id === aberto?.id} aoAbrir={() => { if (i.id !== aberto?.id) toque('abrir'); setEscolhido(i.id); }} />
              {ofertaDe(jogo, i.m) && <div className="cx-rapido"><button className="btn" onClick={() => { jogo.mercado.aceitarProposta(ofertaDe(jogo, i.m)!.id); atualizar(); }}>Aceitar</button><button className="btn" onClick={() => window.dispatchEvent(new CustomEvent('conversar', { detail: { id: ofertaDe(jogo, i.m)!.jogadorId, tipo: 'venda', propostaId: ofertaDe(jogo, i.m)!.id } }))}>Pedir mais</button><button className="btn" onClick={() => { jogo.mercado.recusarProposta(ofertaDe(jogo, i.m)!.id); atualizar(); }}>Recusar</button></div>}
            </div>); })}
          {!itens.length && <p className="cx-vazio">{info.vazio}</p>}
          {escondidas > 0 && <button className="btn cx-antigas" onClick={() => setAntigas(true)}>Ver {escondidas === 1 ? 'uma mais antiga' : `${escondidas} mais antigas`}</button>}
        </section>
        {aberto ? <Carta key={aberto.id} {...props} item={aberto} seguinte={proxima ? <button className="btn" onClick={() => { setAba('entrada'); setFiltro('tudo'); setEscolhido(proxima.id); }}>Próxima para resolver</button> : null} /> : <section className="cx-carta" />}
      </>}
    </div>
  );
}

/** Proposta de compra aberta que este recado trouxe. */
const ofertaDe = (jogo: Jogo, m: Mensagem) => { const p = m.acao?.tipo === 'propostaRecebida' && !m.resolvida ? jogo.mercado.propostaPorId(m.acao.propostaId) : null; return p && !p.emprestimo ? p : null; };
/** Uma linha da lista. O que pede resposta vem como cartão; o já lido fica mais apagado. */
function Linha({ jogo, i, ativa, aoAbrir }: { jogo: Jogo; i: Item; ativa: boolean; aoAbrir: () => void }) {
  const il = ilustrar(jogo, i.m), resolver = i.grupo === 'Para resolver';
  return (
    <button className={`cx-item${ativa ? ' ativa' : ''}${i.nova ? ' nova' : ''}${resolver ? ' cartao' : ''} s-${i.conselho ? 'info' : sentido(i.m, il.assunto)}`} aria-current={ativa ? 'true' : undefined} onClick={aoAbrir}>
      <Imagem jogo={jogo} i={il} tamanho={resolver ? 58 : 48} senao={<RostoRemetente jogo={jogo} m={i.m} tamanho={48} />} />
      <span><strong>{i.titulo}</strong><small><Icone nome={ETIQUETA[il.assunto].icone} tamanho={15} />{i.m.resolvida ? <em>{i.m.resolvida.split('. ')[0]}</em> : i.de}</small></span>
      <span className="cx-canto">{i.quando && <time>{i.quando}</time>}{il.valor && ['oferta', 'emprestimo', 'dinheiro', 'mercado'].includes(il.assunto) && <b className="num">{il.valor}</b>}</span>
    </button>
  );
}

/** O recado aberto, com o que dá para fazer a respeito. */
function Carta({ jogo, atualizar, abrirJogador, irPara, item: { m, conselho }, seguinte }: PropsTela & { item: Item; seguinte: ReactNode }) {
  const [retorno, setRetorno] = useState<{ ok: boolean; motivo: string } | null>(null), [negociando, setNegociando] = useState<string | null>(null);
  const agir = (r: { ok: boolean; motivo: string }) => { setRetorno(r); atualizar(); }, jogadorDe = (id?: string) => (id ? jogo.estado.jogadores[id] : undefined);
  const proposta = m.acao?.tipo === 'propostaRecebida' && !m.resolvida ? jogo.mercado.propostaPorId(m.acao.propostaId) : null, alvo = jogadorDe(proposta?.jogadorId), pedidoId = m.acao?.tipo === 'pedidoDiretoria' ? m.acao.pedidoId : null, pedido = pedidoId ? jogo.diretoria.abertos().find((p) => p.id === pedidoId) : null;
  const doRival = conselho?.partidaId ? jogo.estado.partidas.find((p) => p.id === conselho.partidaId) : undefined, relRival = useMemo(() => (doRival ? relatorioDoRival(jogo, doRival) : null), [jogo, doRival]);
  // a proposta some da lista quando o negócio acaba, mas a conversa continua aberta até você fechar
  const jogadorNegociado = useRef<string>(undefined); if (proposta) jogadorNegociado.current = proposta.jogadorId;
  const autor = jogadorDe(m.remetente?.jogadorId), citado = jogadorDe(conselho?.jogadorId), il0 = ilustrar(jogo, m), il = citado ? { ...il0, jogador: citado } : il0, foco = alvo ?? il.jogador;
  const vale = foco ? jogo.mercado.valorVisto(foco) : 0, dif = proposta && !proposta.emprestimo && vale ? Math.round((proposta.valor / vale - 1) * 100) : 0, fatos: [string, string, string?][] = !foco || !['oferta', 'emprestimo', 'mercado', 'lesao', 'conversa', 'selecao'].includes(il.assunto) ? [] : [
    ...(proposta && !proposta.emprestimo ? [['Oferta', dinheiro(proposta.valor)], ['Contra o valor', `${dif > 0 ? '+' : ''}${dif}%`, dif >= 0 ? 'pos' : 'neg']] as [string, string, string?][] : []),
    ...(il.assunto === 'lesao' ? [['Fora por', foco.lesaoDias > 0 ? `${foco.lesaoDias} ${foco.lesaoDias === 1 ? 'dia' : 'dias'}` : 'já voltou', foco.lesaoDias > 0 ? 'neg' : 'pos']] as [string, string, string][] : []),
    ['Vale', dinheiro(vale)], ['Geral', `${jogo.overallVisto(foco)}`], ['Posição', foco.posicao], ['Idade', `${jogo.idade(foco)} anos`], ...(foco.contrato && foco.clubeId === jogo.estado.gestor.clubeId ? [['Salário', dinheiro(foco.contrato.salario)], ['Contrato', `até ${foco.contrato.fim}`]] as [string, string][] : [])];
  return (
    <article className="cx-carta">
      <header><RostoRemetente jogo={jogo} m={m} tamanho={46} /><div><strong>{m.remetente?.nome ?? NOME_TIPO[m.tipo]}</strong><span>{m.remetente?.cargo ?? NOME_TIPO[m.tipo]}</span></div><time>{conselho ? 'Hoje' : formatarData(m.dia)}</time></header>
      <div className="cx-capa"><Imagem jogo={jogo} i={il} tamanho={112} senao={<RostoRemetente jogo={jogo} m={m} tamanho={112} />} /><div><Etiqueta assunto={il.assunto} /><h2>{m.titulo}</h2></div></div>
      {fatos.length > 0 && <dl className="cx-fatos">{fatos.map(([n, v, t]) => <div key={n}><dt>{n}</dt><dd className={t}>{v}</dd></div>)}</dl>}
      <TextoRecado m={m} i={il} />
      {doRival && <section className="cx-rival"><h3>{jogo.copas.nome(doRival.competicaoId)}, {formatarData(doRival.dia)} <Estrelas n={relRival!.nivel} /></h3><RelatorioDoRival rel={relRival!} /></section>}
      {pedido && <p className="cx-andamento"><strong>Andamento</strong>{jogo.diretoria.progresso(pedido).texto}</p>}
      {proposta?.emprestimo && alvo && <MesaEmprestimo key={proposta.id} jogo={jogo} p={proposta} aoMudar={(r) => { if (r.motivo) agir(r); else atualizar(); }} />}
      {proposta && !proposta.emprestimo && alvo && (
        <div className="cx-proposta">
          <div className="linha-acoes"><button className="btn primario" onClick={() => agir(jogo.mercado.aceitarProposta(proposta.id))}>{proposta.emprestimo ? 'Emprestar' : `Aceitar ${dinheiro(proposta.valor)}`}</button><button className="btn" onClick={() => agir(jogo.mercado.recusarProposta(proposta.id))}>Recusar</button></div>
          {!proposta.emprestimo && <button className="btn cx-negociar" onClick={() => setNegociando(proposta.id)}>Negociar com o {jogo.clube(proposta.clubeId).nomeCurto}</button>}
        </div>
      )}
      {negociando && m.acao?.tipo === 'propostaRecebida' && jogadorDe(jogadorNegociado.current) && createPortal(<ConversaNegociacao jogo={jogo} j={jogadorDe(jogadorNegociado.current)!} tipo="venda" propostaId={negociando} aoFechar={() => { setNegociando(null); atualizar(); }} aoMudar={atualizar} />, document.body)}
      <EscolhasEvento jogo={jogo} m={m} aoResponder={atualizar} />
      {m.resolvida && <p className={`desfecho${/^Cumprido/.test(m.resolvida) ? ' feito' : /^Não cumprido/.test(m.resolvida) ? ' falhou' : ''}`}>{/^Cumprido/.test(m.resolvida) && <b aria-hidden="true">✓</b>}{m.resolvida}</p>}
      {retorno && <p className={retorno.ok ? 'pos' : 'neg'} role="status">{retorno.motivo}</p>}
      <footer>
        {conselho && <button className="btn primario" onClick={() => irPara?.(conselho.irPara)}>{conselho.botao}</button>}
        {m.acao?.tipo === 'conviteSelecao' && !m.resolvida && <button className="btn primario" onClick={() => irPara?.('selecao')}>Ver convite</button>}
        {(foco ?? autor) && jogo.estado.jogadores[(foco ?? autor)!.id] && <button className="btn" onClick={() => abrirJogador((foco ?? autor)!)}>Ver ficha de {(foco ?? autor)!.apelido}</button>}
        {(m.resolvida || retorno?.ok) && seguinte}
      </footer>
    </article>
  );
}

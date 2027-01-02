/** A janela que abre quando o Continuar para: quem fala, de quem se trata e os botões que resolvem ali mesmo. */
import { useState } from 'react';
import { ilustrar } from '../aplicacao/ilustracao';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { NOME_POSICAO, type Jogador, type Mensagem } from '../nucleo/entidades/tipos';
import { EscolhasEvento, RostoRemetente } from './caixa';
import { Janela } from './componentes';
import { FotoJogador } from './foto';
import type { TipoConversa } from './negociacao';
import { Etiqueta, Imagem, TextoRecado } from './recado';

/** Recado que pede uma ida a outra tela: o botão leva direto. */
const ATALHOS: [RegExp, string, string][] = [[/patrocinar|^Propostas para/, 'patrocinios', 'Ver propostas'], [/^Hora de convocar/, 'selecao', 'Convocar'], [/^Olheiro voltou/, 'base', 'Virar as fichas'], [/^Base:|chegou à base/, 'base', 'Ver a base'], [/playoffs|mata-mata|Sorteio/, 'tabela', 'Ver a chave']];
export function RecadosAbertos({ jogo, mensagens, aoFechar, aoSeguir, abrirJogador, conversar, irPara, atualizar }: { jogo: Jogo; mensagens: Mensagem[]; aoFechar: () => void; /** fecha e já anda os dias */ aoSeguir?: () => void; abrirJogador: (j: Jogador) => void; conversar: (j: Jogador, tipo: TipoConversa, propostaId?: string) => void; irPara: (m: Mensagem) => void; atualizar: () => void }) {
  const [retornos, setRetornos] = useState<Record<string, { ok: boolean; motivo: string }>>({}), pendente = mensagens.some((m) => m.acao && !m.resolvida), /** havia algo para responder: depois disso, quem manda no tempo é o gestor */ decisao = mensagens.some((m) => m.acao) || Object.keys(retornos).length > 0;
  return (
    <Janela aoFechar={aoFechar}>
      <div className="ra-lista">{mensagens.map((m) => {
        m.lida = true; const il = ilustrar(jogo, m), p = m.acao?.tipo === 'propostaRecebida' && !m.resolvida ? jogo.mercado.propostaPorId(m.acao.propostaId) : null, j = (p && jogo.estado.jogadores[p.jogadorId]) ?? il.jogador, r = retornos[m.id], agir = (x: { ok: boolean; motivo: string }) => { setRetornos((v) => ({ ...v, [m.id]: x })); atualizar(); };
        const vale = p && !p.emprestimo && j ? jogo.mercado.valor(j) : 0, dif = vale ? Math.round((p!.valor / vale - 1) * 100) : 0, multa = jogo.estado.ameacaMulta?.jogadorId === j?.id && /multa/i.test(m.titulo) && !m.resolvida;
        return (
          <article key={m.id} className="ra">
            <div className="ra-topo">{j ? <button className="ra-foto" title={`Ver ficha de ${j.apelido}`} onClick={() => abrirJogador(j)}><FotoJogador jogo={jogo} j={j} tamanho={96} /></button> : <Imagem jogo={jogo} i={il} tamanho={96} senao={<RostoRemetente jogo={jogo} m={m} tamanho={96} />} />}
              <div><Etiqueta assunto={il.assunto} /><h2>{m.titulo}</h2>{j && <p className="ra-ficha"><b>{NOME_POSICAO[j.posicao]}</b><span>Geral <b>{jogo.overallVisto(j)}</b></span><span>{jogo.idade(j)} anos</span></p>}<span className="ra-de"><RostoRemetente jogo={jogo} m={m} tamanho={28} /> {m.remetente?.nome}{m.remetente?.cargo ? `, ${m.remetente.cargo.toLowerCase()}` : ''}</span></div>
              {il.clubes[0] && j && <span className="ra-escudo"><Imagem jogo={jogo} i={{ ...il, jogador: undefined }} tamanho={64} /></span>}</div>
            {p && !p.emprestimo && j && <dl className="ra-conta"><div><dt>Oferta</dt><dd>{dinheiro(p.valor)}</dd></div><div><dt>Ele vale</dt><dd>{dinheiro(vale)}</dd></div><div><dt>Diferença</dt><dd className={dif >= 0 ? 'pos' : 'neg'}>{dif > 0 ? '+' : ''}{dif}%</dd></div></dl>}
            {!r && <TextoRecado m={m} i={il} />}
            {p && j && !r && <div className="linha-acoes">{p.emprestimo
              ? <button className="btn primario" onClick={() => irPara(m)}>Ver e responder</button>
              : <><button className="btn primario" onClick={() => agir(jogo.mercado.aceitarProposta(p.id))}>Aceitar {dinheiro(p.valor)}</button><button className="btn" onClick={() => conversar(j, 'venda', p.id)}>Pedir mais</button></>}
              <button className="btn" onClick={() => agir(jogo.mercado.recusarProposta(p.id))}>Recusar</button>
              <button className="link" title="Recusa esta e as próximas" onClick={() => { const x = jogo.mercado.recusarProposta(p.id); if (!jogo.mercado.bloqueado(j.id)) jogo.mercado.alternarBloqueio(j.id); agir({ ok: x.ok, motivo: `Recusada. Ninguém mais oferece por ${j.apelido}.` }); }}>Não vendo por nada</button></div>}
            {multa && j && <div className="linha-acoes"><button className="btn primario" onClick={() => conversar(j, 'renovacao')}>Renovar e segurar {j.apelido}</button><span className="mudo">Se não fizer nada, ele sai e o dinheiro entra.</span></div>}
            <EscolhasEvento jogo={jogo} m={m} aoResponder={atualizar} />
            {m.resolvida && !r && <p className="desfecho">{m.resolvida}</p>}{r && <p className={`desfecho${r.ok ? '' : ' falhou'}`} role="status">{r.motivo}</p>}
            {!m.acao && ATALHOS.filter(([re]) => re.test(m.titulo)).slice(0, 1).map(([, secao, rotulo]) => <div key={secao} className="linha-acoes"><button className="btn primario" onClick={() => { aoFechar(); window.dispatchEvent(new CustomEvent('ir-secao', { detail: secao })); }}>{rotulo}</button></div>)}
            {m.acao && m.acao.tipo !== 'evento' && m.acao.tipo !== 'propostaRecebida' && !m.resolvida && <div className="linha-acoes"><button className="btn primario" onClick={() => irPara(m)}>Responder</button></div>}
          </article>); })}</div>
      <div className="linha-acoes ra-pe">{pendente ? <button className="btn" onClick={aoFechar}>Decidir depois</button> : decisao || !aoSeguir ? <button className="btn primario grande-btn" autoFocus onClick={aoFechar}>Fechar</button> : <><button className="btn" title="Vai para o próximo dia com novidade" onClick={aoSeguir}>Avançar os dias</button><button className="btn primario grande-btn" autoFocus onClick={aoFechar}>Fechar</button></>}</div>
    </Janela>
  );
}

/** Ações de negociação na ficha: poucas opções grandes e claras; o que é raro ou perigoso fica em "Outras ações". */
import { confirmar } from './confirmar';
import { useMemo, useState, type ReactNode } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import type { Jogador } from '../nucleo/entidades/tipos';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { LeituraNegociacao } from './cartao-jogador';
import { Escudo } from './componentes';
import { Icone } from './icones';
import { MesaEmprestimo } from './mesa-emprestimo';
import { ConversaNegociacao, type TipoConversa } from './negociacao';

function Acao({ icone, escudo, titulo, texto, destaque, bloqueio, aoClicar }: { icone: string; escudo?: ReactNode; titulo: string; texto: string; destaque?: boolean; bloqueio?: string | null; aoClicar: () => void }) {
  return <button className={`acao-neg ${destaque ? 'destaque' : ''}`} disabled={!!bloqueio} onClick={aoClicar}><span className="acao-icone">{escudo ?? <Icone nome={icone} tamanho={24} />}</span><span><strong>{titulo}</strong><small>{bloqueio ?? texto}</small></span></button>;
}

export function NegociacaoJogador({ jogo, j, aoMudar }: { jogo: Jogo; j: Jogador; aoMudar: () => void }) {
  const meu = jogo.clubeDoGestor(), m = jogo.mercado, n = jogo.negocios;
  const [conversa, setConversa] = useState<TipoConversa | null>(null);
  const [cedendo, setCedendo] = useState(false);
  const [retorno, setRetorno] = useState<{ ok: boolean; motivo: string } | null>(null);
  const interessados = useMemo(() => (cedendo ? n.interessados(j) : []), [cedendo, j.id, jogo.estado.dia]);
  if (!meu) return null;
  const ehMeu = j.clubeId === meu.id, livre = j.clubeId === null, acordo = m.acordo(j.id), emp = j.emprestimo;
  const propostas = (jogo.estado.propostas ?? []).filter((p) => p.jogadorId === j.id), emprestimo = propostas.find((p) => p.emprestimo), ofertas = propostas.filter((p) => !p.emprestimo).sort((a, b) => b.valor - a.valor);
  const [qual, setQual] = useState<string>();
  const agir = (r: { ok: boolean; motivo: string }) => { setRetorno(r); aoMudar(); };
  const fechada = m.janelaAtual() ? null : `Janela fechada: abre em ${formatarDataCurta(m.proximaJanela().inicio)}`;

  return (
    <div className="negociacao">
      {!livre && !acordo && <LeituraNegociacao jogo={jogo} j={j} />}
      {emp && <p className="aviso">{ehMeu ? `Emprestado pelo ${jogo.clube(emp.donoId).nomeCurto} até o fim da temporada. Você paga ${Math.round(emp.paga * 100)}% do salário.` : `Está emprestado ao ${jogo.clube(j.clubeId!).nomeCurto} e volta ao ${jogo.clube(emp.donoId).nomeCurto} no fim da temporada.`}</p>}
      {ehMeu && emp && <div className="acoes-neg">
        {emp.opcao && <Acao icone="comprar" destaque titulo={`Comprar em definitivo por ${dinheiro(emp.opcao)}`} texto="Preço combinado no empréstimo" aoClicar={() => agir(n.exercerOpcao(j.id))} />}
        <Acao icone="devolver" titulo="Devolver agora" texto={`Volta já para o ${jogo.clube(emp.donoId).nomeCurto}`} aoClicar={() => agir(jogo.dispensar(j.id))} />
      </div>}
      {ehMeu && !emp && <>
        {emprestimo && <MesaEmprestimo key={emprestimo.id} jogo={jogo} p={emprestimo} aoMudar={(r) => { setCedendo(false); if (r.motivo) agir(r); else { setRetorno(null); aoMudar(); } }} />}
        <div className="acoes-neg">
          {ofertas.map((p, i) => <Acao key={p.id} icone="caixa" escudo={<Escudo clube={jogo.clube(p.clubeId)} tamanho={34} />} destaque={i === 0} titulo={`${jogo.clube(p.clubeId).nomeCurto} oferece ${dinheiro(p.valor)}`} texto={`Vale até ${formatarDataCurta(p.expira)}`} aoClicar={() => { setQual(p.id); setConversa('venda'); }} />)}
          <Acao icone="contrato" destaque={!ofertas.length} titulo="Renovar contrato" texto={`Combine papel, tempo e salário com o empresário. ${j.semMulta ? 'Contrato sem multa' : `Multa atual: ${dinheiro(n.multa(j))}`}`} aoClicar={() => setConversa('renovacao')} />
          <Acao icone="vender" bloqueio={m.recemChegado(j) && !m.aVenda(j.id) ? 'Chegou nesta janela: só pode sair na próxima' : null} titulo={m.aVenda(j.id) ? 'Tirar da lista de venda' : 'Colocar à venda'} texto={m.aVenda(j.id) ? 'Os clubes param de receber a oferta' : `Vale ${dinheiro(m.valor(j))}. Clubes interessados mandam proposta`} aoClicar={() => { m.alternarAVenda(j.id); agir({ ok: true, motivo: m.aVenda(j.id) ? fechada ? 'À venda. As propostas chegam assim que a janela abrir.' : 'À venda. As primeiras propostas chegam amanhã.' : 'Retirado da lista de venda.' }); }} />
          <Acao icone="multa" titulo={m.bloqueado(j.id) ? 'Voltar a ouvir propostas' : 'Não ouvir propostas'} texto={m.bloqueado(j.id) ? 'Hoje ninguém manda oferta por ele. Só a multa tira ele daqui' : 'Vira inegociável: os clubes param de procurar'} aoClicar={() => { m.alternarBloqueio(j.id); aoMudar(); }} />
          <Acao icone="emprestimos" titulo="Emprestar" texto="Escolha o clube e combine salário, taxa e opção de compra" bloqueio={fechada} aoClicar={() => setCedendo((x) => !x)} />
        </div>
        {cedendo && <div className="bloco ofertas-emp" ref={(el) => { if (el && !el.dataset.visto) { el.dataset.visto = '1'; el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }}><h3>Quem quer {j.apelido} emprestado</h3>
          {interessados.length === 0 ? <p className="mudo">Nenhum clube se interessou agora.</p> : interessados.map((o) => <div key={o.clubeId} className="linha-emprestimo"><Escudo clube={jogo.clube(o.clubeId)} tamanho={38} /><strong>{jogo.clube(o.clubeId).nomeCurto}</strong><span className="mudo">paga {Math.round(o.paga * 100)}% do salário, {o.papel === 'titular' ? 'promete vaga de titular' : 'entra no rodízio'}</span><button className="btn primario" onClick={() => { n.abrirConversa(j.id, o); setCedendo(false); setRetorno(null); aoMudar(); }}>Negociar</button></div>)}</div>}
        <details className="outras-acoes"><summary>Outras ações</summary><button className="btn perigo" onClick={async () => { if (await confirmar(`Rescindir o contrato de ${j.apelido}? Custa ${dinheiro(jogo.custoRescisao(j))} e não tem volta.`, 'Rescindir', true)) agir(jogo.dispensar(j.id)); }}>Rescindir o contrato (custa {dinheiro(jogo.custoRescisao(j))})</button></details>
      </>}
      {(() => { const p = jogo.pre.de(j.id); return p ? <p className="aviso">{p.paraId === meu.id ? 'Já assinou pré-contrato com você e chega na virada da temporada.' : `Assinou pré-contrato com o ${jogo.clube(p.paraId).nomeCurto} e sai no fim da temporada.`}</p> : null; })()}
      {!ehMeu && !emp && <div className="acoes-neg">
        {jogo.pre.livreParaAssinar(j) && <Acao icone="contrato" destaque titulo="Assinar pré-contrato" texto="Chega de graça na virada da temporada. Só salário e luvas" aoClicar={() => setConversa('pre')} />}
        {(livre || acordo) ? <Acao icone="contrato" destaque titulo="Acertar o contrato" texto={livre ? 'Sem clube: não há transferência a pagar' : `Valor fechado: ${dinheiro(acordo!.valor)}, vale até ${formatarDataCurta(acordo!.expira)}`} aoClicar={() => setConversa(livre ? 'livre' : 'compra')} />
          : <>
            <Acao icone="comprar" destaque titulo="Fazer proposta de compra" texto={`Vale cerca de ${dinheiro(m.valorVisto(j))}. Dá para parcelar, oferecer troca, bônus e venda futura`} bloqueio={fechada} aoClicar={() => setConversa('compra')} />
            <Acao icone="emprestimos" titulo="Pedir emprestado" texto="Até o fim da temporada, pagando parte do salário" bloqueio={fechada} aoClicar={() => setConversa('emprestimo')} />
            <Acao icone="multa" titulo={`Pagar a multa: ${dinheiro(n.multa(j))}`} texto="À vista. O clube não pode recusar, só falta o jogador" bloqueio={fechada} aoClicar={() => { const r = n.pagarMulta(j.id); agir(r); if (r.ok) setConversa('compra'); }} />
          </>}
        <Acao icone="observados" titulo={m.observado(j.id) ? 'Parar de observar' : 'Colocar em observação'} texto={`Contratação: ${m.dificuldade(j).nome.toLowerCase()}`} aoClicar={() => { m.alternarObservado(j.id); aoMudar(); }} />
      </div>}
      {retorno && <p className={`retorno ${retorno.ok ? 'pos' : 'neg'}`}>{retorno.motivo}</p>}
      {conversa && <ConversaNegociacao jogo={jogo} j={j} tipo={conversa} propostaId={qual} aoFechar={() => { setConversa(null); aoMudar(); }} aoMudar={aoMudar} />}
    </div>
  );
}

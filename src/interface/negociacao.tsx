/**
 * Negociação em forma de conversa: o gestor troca mensagens com a diretoria do outro clube (valor)
 * e depois com o empresário do jogador (salário e duração). Serve para compra, jogador livre,
 * renovação e para responder propostas recebidas. As regras continuam no núcleo/aplicação;
 * aqui só se apresenta cada passo como mensagem.
 */
import { useEffect, useRef, useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import type { Jogador } from '../nucleo/entidades/tipos';
import { Escudo } from './componentes';
import { FotoJogador } from './foto';
import { LeituraNegociacao } from './mercado';
import { custoNaTemporada } from '../nucleo/mercado/valor';

export type TipoConversa = 'compra' | 'livre' | 'renovacao' | 'venda';
type Lado = 'eu' | 'eles' | 'aviso';
interface Msg { de: Lado; texto: string; destaque?: boolean }
type Etapa = 'valor' | 'contrato' | 'venda' | 'fim';

const passo = (v: number) => (v >= 10e6 ? 500000 : v >= 1e6 ? 100000 : 10000);
const arred = (v: number, p = passo(v)) => Math.max(p, Math.round(v / p) * p);

export function ConversaNegociacao({ jogo, j, tipo, aoFechar, aoMudar }: { jogo: Jogo; j: Jogador; tipo: TipoConversa; aoFechar: () => void; aoMudar: () => void }) {
  const m = jogo.mercado;
  const meu = jogo.clubeDoGestor()!;
  const outro = j.clubeId && j.clubeId !== meu.id ? jogo.clube(j.clubeId) : null;
  const proposta = tipo === 'venda' ? (jogo.estado.propostas ?? []).find((p) => p.jogadorId === j.id) ?? null : null;
  const comprador = proposta ? jogo.clube(proposta.clubeId) : null;
  const acordoInicial = tipo === 'compra' ? m.acordo(j.id) : null;
  const etapaInicial: Etapa = tipo === 'venda' ? 'venda' : tipo === 'compra' && !acordoInicial ? 'valor' : 'contrato';
  const [etapa, setEtapa] = useState<Etapa>(etapaInicial);
  const pedeSalario = tipo === 'renovacao' ? jogo.demandaRenovacao(j) : m.salarioPedido(j);
  const valorVisto = outro ? m.valorVisto(j) : 0;
  const [oferta, setOferta] = useState(arred(valorVisto || 100000));
  const [entradaPct, setEntradaPct] = useState(100);
  const [parcelas, setParcelas] = useState(12);
  const [adiar, setAdiar] = useState(false);
  const plano = { entrada: entradaPct / 100, parcelas: entradaPct >= 100 ? 0 : parcelas, adiar: entradaPct < 100 && adiar };
  const [salario, setSalario] = useState(Math.round(pedeSalario / 500) * 500);
  const [anos, setAnos] = useState(3);
  const [pedir, setPedir] = useState(proposta ? arred(proposta.valor * 1.2) : 0);
  const [digitando, setDigitando] = useState(false);
  const [contra, setContra] = useState<number | null>(null);
  const fim = useRef<HTMLDivElement>(null);

  const abertura = (): Msg[] => {
    if (tipo === 'venda' && proposta && comprador) return [
      { de: 'eles', texto: `Boa tarde! Aqui é a diretoria do ${comprador.nomeCurto}. Queremos o ${j.apelido} e oferecemos ${dinheiro(proposta.valor)}.`, destaque: true },
    ];
    if (etapaInicial === 'valor' && outro) return [
      { de: 'eles', texto: `Olá. Diretoria do ${outro.nomeCurto} falando. Soubemos do seu interesse no ${j.apelido}. Qual é a proposta?` },
    ];
    if (tipo === 'renovacao') return [
      { de: 'eles', texto: `Oi, sou o empresário do ${j.apelido}. Ele gosta do clube e topa conversar sobre a renovação. Hoje ele pede em torno de ${dinheiro(pedeSalario)} por mês.` },
    ];
    const topa = m.jogadorTopa(j);
    return [
      acordoInicial ? { de: 'aviso', texto: `Valor acertado com o ${jogo.clube(acordoInicial.clubeId).nomeCurto}: ${dinheiro(acordoInicial.valor)}${acordoInicial.parcelado ? ' (parcelado)' : ''}. Agora é com o jogador.` } : null,
      { de: 'eles', texto: topa
        ? `Oi, sou o empresário do ${j.apelido}. Ele vê com bons olhos o ${meu.nomeCurto}. Para assinar, pede cerca de ${dinheiro(pedeSalario)} por mês.${tipo === 'livre' ? ' Como está livre, as luvas são duas vezes o salário.' : ''}`
        : `Oi, sou o empresário do ${j.apelido}. Sinceramente, ele não pensa em ir para o ${meu.nomeCurto} agora. Mas pode ouvir uma proposta.` },
    ].filter(Boolean) as Msg[];
  };
  const [msgs, setMsgs] = useState<Msg[]>(abertura);
  useEffect(() => { fim.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, digitando]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [aoFechar]);

  /** Mostra a minha mensagem, espera um pouco ("digitando…") e mostra a resposta. */
  const conversar = (minha: string, responder: () => Msg[]) => {
    if (digitando) return;
    setMsgs((x) => [...x, { de: 'eu', texto: minha }]);
    setDigitando(true);
    setTimeout(() => { const r = responder(); setMsgs((x) => [...x, ...r]); setDigitando(false); aoMudar(); }, 650);
  };

  const enviarValor = (valor: number) => conversar(`Oferecemos ${dinheiro(valor)}${descreverPlano(valor)}.`, () => {
    const r = m.proporCompra(j.id, valor, plano);
    setContra(r.resposta?.tipo === 'contraproposta' ? r.resposta.valor : null);
    if (r.ok) {
      setEtapa('contrato');
      return [{ de: 'eles', texto: `Fechado: ${dinheiro(valor)}. Pode conversar com o jogador.`, destaque: true },
        { de: 'aviso', texto: `Acordo com o ${outro!.nomeCurto}. O empresário do ${j.apelido} entrou na conversa.` },
        { de: 'eles', texto: `Oi, sou o empresário do ${j.apelido}. Para assinar, ele pede cerca de ${dinheiro(pedeSalario)} por mês.` }];
    }
    return [{ de: 'eles', texto: r.motivo }];
  });

  const enviarContrato = () => conversar(`Proponho ${dinheiro(salario)} por mês, contrato de ${anos} ano${anos > 1 ? 's' : ''}.`, () => {
    const r = tipo === 'renovacao' ? jogo.renovar(j.id, salario, anos) : tipo === 'livre' ? jogo.contratar(j.id, salario, anos) : m.fecharCompra(j.id, salario, anos);
    if (r.ok) { setEtapa('fim'); return [{ de: 'eles', texto: 'Temos um acordo. Ele assina!', destaque: true }, { de: 'aviso', texto: r.motivo }]; }
    return [{ de: 'eles', texto: r.motivo }];
  });

  const responderVenda = (acao: 'aceitar' | 'pedir' | 'recusar') => {
    if (!proposta) return;
    const texto = acao === 'aceitar' ? `Aceitamos ${dinheiro(proposta.valor)}.` : acao === 'recusar' ? 'Não vamos vender. Obrigado.' : `Só liberamos por ${dinheiro(pedir)}.`;
    conversar(texto, () => {
      const r = acao === 'aceitar' ? m.aceitarProposta(proposta.id) : acao === 'recusar' ? m.recusarProposta(proposta.id) : m.contrapropor(proposta.id, pedir);
      if (acao !== 'pedir' || !(jogo.estado.propostas ?? []).some((p) => p.id === proposta.id)) setEtapa('fim');
      return [{ de: acao === 'aceitar' || acao === 'recusar' ? 'aviso' : 'eles', texto: r.motivo, destaque: acao === 'pedir' && r.ok }];
    });
  };

  function descreverPlano(valor: number) {
    if (plano.entrada >= 1) return ' à vista';
    return `: ${dinheiro(valor * plano.entrada)} agora e ${plano.parcelas}x de ${dinheiro((valor * (1 - plano.entrada)) / plano.parcelas)}${plano.adiar ? ' a partir da próxima temporada' : ''}`;
  }
  const naTemporada = custoNaTemporada(oferta, plano, jogo.mesesRestantesTemporada());
  const verba = jogo.verbaRestante();

  const comQuem = etapa === 'valor' || etapa === 'venda' ? 'clube' : 'jogador';
  const clubeConversa = etapa === 'venda' ? comprador : outro;
  const janela = m.janelaAtual();
  const propostaViva = proposta ? (jogo.estado.propostas ?? []).find((p) => p.id === proposta.id) : null;

  return (
    <div className="conversa-fundo" role="dialog" aria-modal="true" aria-label={`Negociação: ${j.nome}`} onClick={aoFechar}>
      <div className="conversa" onClick={(e) => e.stopPropagation()}>
        <header className="conversa-topo">
          {comQuem === 'clube' && clubeConversa ? <Escudo clube={clubeConversa} tamanho={44} /> : <FotoJogador jogo={jogo} j={j} tamanho={44} />}
          <div>
            <strong>{comQuem === 'clube' && clubeConversa ? `Diretoria do ${clubeConversa.nomeCurto}` : `Empresário de ${j.apelido}`}</strong>
            <span className="mudo">{digitando ? 'digitando…' : `${j.apelido} · ${j.posicao} · ${jogo.idade(j)} anos · geral ${jogo.overallVisto(j)}`}</span>
          </div>
          <button className="btn fechar-conversa" onClick={aoFechar} aria-label="Fechar conversa">✕</button>
        </header>
        {(tipo === 'compra' && etapa === 'valor') && <div className="conversa-leitura"><LeituraNegociacao jogo={jogo} j={j} /></div>}
        <div className="conversa-msgs" aria-live="polite">
          {msgs.map((x, i) => <div key={i} className={`bolha ${x.de}${x.destaque ? ' destaque' : ''}`}>{x.texto}</div>)}
          {digitando && <div className="bolha eles digitando"><i /><i /><i /></div>}
          <div ref={fim} />
        </div>

        <footer className="conversa-acoes">
          {etapa === 'valor' && (!janela
            ? <p className="mudo">A janela está fechada. Abre em {m.proximaJanela().nome.toLowerCase()}.</p>
            : <>
              {contra && <button className="resposta-rapida" disabled={digitando} onClick={() => { setOferta(contra); enviarValor(contra); }}>Aceitar os {dinheiro(contra)} pedidos</button>}
              <div className="chips">
                {[0.8, 0.9, 1, 1.15].map((x) => <button key={x} className="chip" onClick={() => setOferta(arred(valorVisto * x))}>{x === 1 ? 'Valor estimado' : `${Math.round(x * 100)}%`}</button>)}
              </div>
              <div className="compositor">
                <button className="btn" onClick={() => setOferta((v) => Math.max(passo(v), v - passo(v)))} aria-label="Diminuir">−</button>
                <label className="valor-oferta"><span className="mudo">Oferta</span><input type="number" step={passo(oferta)} value={oferta} onChange={(e) => setOferta(Number(e.target.value))} /><b>{dinheiro(oferta)}</b></label>
                <button className="btn" onClick={() => setOferta((v) => v + passo(v))} aria-label="Aumentar">+</button>
                <button className="btn primario" disabled={digitando} onClick={() => enviarValor(oferta)}>Enviar proposta</button>
              </div>
              <details className="plano-pagamento" open={entradaPct < 100}>
                <summary>Forma de pagamento: <b>{entradaPct >= 100 ? 'à vista' : `${entradaPct}% agora + ${parcelas}x${adiar ? ' (na próxima temporada)' : ''}`}</b></summary>
                <div className="plano-linha">
                  <label>Entrada agora <input type="range" min={0} max={100} step={5} value={entradaPct} onChange={(e) => setEntradaPct(Number(e.target.value))} /></label>
                  <input type="number" min={0} max={100} step={5} value={entradaPct} onChange={(e) => setEntradaPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} aria-label="Entrada em porcentagem" /><span>%</span>
                </div>
                {entradaPct < 100 && <>
                  <div className="plano-linha">
                    <label>Parcelas mensais <input type="range" min={1} max={36} value={parcelas} onChange={(e) => setParcelas(Number(e.target.value))} /></label>
                    <input type="number" min={1} max={36} value={parcelas} onChange={(e) => setParcelas(Math.max(1, Math.min(36, Number(e.target.value) || 1)))} aria-label="Número de parcelas" /><span>x</span>
                  </div>
                  <div className="chips">
                    <button className="chip" onClick={() => { setEntradaPct(50); setParcelas(12); setAdiar(true); }}>50% agora, 50% na próxima temporada</button>
                    <button className="chip" onClick={() => { setEntradaPct(40); setParcelas(12); setAdiar(false); }}>40% + 12x</button>
                    <button className="chip" onClick={() => { setEntradaPct(25); setParcelas(24); setAdiar(false); }}>25% + 24x</button>
                  </div>
                  <label className="marcar"><input type="checkbox" checked={adiar} onChange={(e) => setAdiar(e.target.checked)} /> Começar a pagar as parcelas só na próxima temporada</label>
                </>}
                <p className="mudo plano-resumo">
                  Agora: <b>{dinheiro(oferta * plano.entrada)}</b>
                  {plano.entrada < 1 && <> · depois {plano.parcelas}x de <b>{dinheiro((oferta * (1 - plano.entrada)) / plano.parcelas)}</b></>}
                  {' · '}pesa <b className={naTemporada > verba ? 'neg' : ''}>{dinheiro(naTemporada)}</b> na verba desta temporada (restam {dinheiro(Math.max(0, verba))}).
                  {plano.entrada < 1 && ' Parcelar vale um pouco menos para o vendedor.'}
                </p>
              </details>
            </>)}

          {etapa === 'contrato' && <>
            <div className="chips">
              {[0.9, 1, 1.1].map((x) => <button key={x} className="chip" onClick={() => setSalario(Math.round(pedeSalario * x / 500) * 500)}>{x === 1 ? 'O que ele pede' : `${Math.round(x * 100)}%`}</button>)}
            </div>
            <div className="compositor">
              <label className="valor-oferta"><span className="mudo">Salário/mês</span><input type="number" step={500} value={salario} onChange={(e) => setSalario(Number(e.target.value))} /><b>{dinheiro(salario)}</b></label>
              <label className="valor-oferta curto"><span className="mudo">Anos</span><select value={anos} onChange={(e) => setAnos(Number(e.target.value))}>{[1, 2, 3, 4, 5].map((a) => <option key={a}>{a}</option>)}</select></label>
              <button className="btn primario" disabled={digitando} onClick={enviarContrato}>Oferecer contrato</button>
            </div>
          </>}

          {etapa === 'venda' && propostaViva && <>
            <div className="compositor">
              <button className="btn primario" disabled={digitando} onClick={() => responderVenda('aceitar')}>Aceitar {dinheiro(propostaViva.valor)}</button>
              <label className="valor-oferta"><span className="mudo">Pedir</span><input type="number" step={passo(pedir)} value={pedir} onChange={(e) => setPedir(Number(e.target.value))} /><b>{dinheiro(pedir)}</b></label>
              <button className="btn" disabled={digitando} onClick={() => responderVenda('pedir')}>Pedir mais</button>
              <button className="btn perigo" disabled={digitando} onClick={() => responderVenda('recusar')}>Recusar</button>
            </div>
          </>}

          {etapa === 'fim' && <button className="btn primario" onClick={aoFechar}>Encerrar conversa</button>}
        </footer>
      </div>
    </div>
  );
}

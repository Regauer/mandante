/**
 * Negociação em forma de conversa: o gestor troca mensagens com a diretoria do outro clube (valor)
 * e depois com o empresário do jogador (salário e duração). Serve para compra, jogador livre,
 * renovação e para responder propostas recebidas. As regras continuam no núcleo/aplicação;
 * aqui só se apresenta cada passo como mensagem.
 */
import { CampoDinheiro } from './campo-dinheiro';
import { useEffect, useRef, useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import type { Extras, Jogador, PapelId } from '../nucleo/entidades/tipos';
import { NEGOCIOS, PAPEIS, papel } from '../aplicacao/negocios';
import { Escudo } from './componentes';
import { FotoJogador } from './foto';
import {
  ConversaContrato,
  conversaGuardada,
  guardarConversa,
  type Resposta,
} from '../aplicacao/conversa-contrato';
import { LeituraNegociacao } from './cartao-jogador';
import { custoNaTemporada } from '../nucleo/mercado/valor';

export type TipoConversa = 'compra' | 'livre' | 'renovacao' | 'venda' | 'emprestimo' | 'pre';
type Lado = 'eu' | 'eles' | 'aviso';

interface Msg {
  de: Lado;
  texto: string;
  destaque?: boolean;
}
type Etapa = 'papel' | 'anos' | 'emprestimo' | 'valor' | 'contrato' | 'venda' | 'fim';

const passo = (v: number) => (v >= 10e6 ? 500000 : v >= 1e6 ? 100000 : 10000);
const arred = (v: number, p = passo(v)) => Math.max(p, Math.round(v / p) * p);

export function ConversaNegociacao({
  jogo,
  j,
  tipo,
  aoFechar,
  aoMudar,
}: {
  jogo: Jogo;
  j: Jogador;
  tipo: TipoConversa;
  aoFechar: () => void;
  aoMudar: () => void;
}) {
  const m = jogo.mercado;
  const meu = jogo.clubeDoGestor()!;
  const outro = j.clubeId && j.clubeId !== meu.id ? jogo.clube(j.clubeId) : null;

  const proposta =
    tipo === 'venda'
      ? ((jogo.estado.propostas ?? []).find((p) => p.jogadorId === j.id) ?? null)
      : null;
  const comprador = proposta ? jogo.clube(proposta.clubeId) : null;
  const acordoInicial = tipo === 'compra' ? m.acordo(j.id) : null;

  const etapaInicial: Etapa =
    tipo === 'venda'
      ? 'venda'
      : tipo === 'emprestimo'
        ? 'emprestimo'
        : tipo === 'compra' && !acordoInicial
          ? 'valor'
          : 'papel';

  // conversa deixada pela metade: volta com as mensagens, a paciência dele e os valores que estavam na mesa
  const chave = `${tipo}:${j.id}`;
  const volta = useRef(conversaGuardada(jogo, chave, proposta?.id)).current;
  const campo = ((k: string, v: unknown) => (volta && k in volta.campos ? volta.campos[k] : v)) as {
    (k: string, v: number): number;
    (k: string, v: string): string;
    (k: string, v: boolean): boolean;
    (k: string, v: null): number | null;
  };
  const acabou = useRef(false);
  const [multaOp, setMultaOp] = useState(campo('multaOp', 2));
  const [trocaId, setTrocaId] = useState(campo('trocaId', ''));
  const [revenda, setRevenda] = useState(campo('revenda', 0));
  const [bonus, setBonus] = useState(campo('bonus', 0));
  const [meta, setMeta] = useState<'jogos' | 'gols'>(campo('meta', 'jogos') as 'jogos' | 'gols');
  const [parte, setParte] = useState(campo('parte', 60));
  const [taxa, setTaxa] = useState(campo('taxa', 0));
  const [opcao, setOpcao] = useState(campo('opcao', true));

  const extras: Extras = {
    trocaId: trocaId || undefined,
    revenda: revenda || undefined,
    bonus: bonus > 0 ? { valor: bonus, meta, alvo: NEGOCIOS.bonus[meta] } : undefined,
  };
  const multa = NEGOCIOS.multa.opcoes[multaOp];
  const contrata = tipo === 'compra' || tipo === 'livre' || tipo === 'pre';
  const multaAtual = useRef(multa);
  multaAtual.current = multa;

  const retomou = useRef(false);
  const mesa = useRef<ConversaContrato | null>(null);

  if (!mesa.current && tipo !== 'venda' && tipo !== 'emprestimo') {
    mesa.current = new ConversaContrato(jogo, j, tipo, () =>
      tipo === 'renovacao' ? multaAtual.current : undefined,
    );
  }
  if (mesa.current && volta?.mesa && !retomou.current) mesa.current.continuar(volta.mesa);
  retomou.current = true;
  const M = mesa.current;

  const daMesa = (): Etapa =>
    M!.etapa === 'fechado' || M!.etapa === 'rompido'
      ? 'fim'
      : M!.etapa === 'salario'
        ? 'contrato'
        : M!.etapa;
  const [etapa, setEtapa] = useState<Etapa>(
    volta && etapaInicial === 'papel' ? daMesa() : etapaInicial,
  );
  const valorVisto = outro ? m.valorVisto(j) : 0;
  const [oferta, setOferta] = useState(campo('oferta', arred(valorVisto || 100000)));
  const [entradaPct, setEntradaPct] = useState(campo('entradaPct', 100));
  const [parcelas, setParcelas] = useState(campo('parcelas', 12));
  const [adiar, setAdiar] = useState(campo('adiar', false));

  const plano = {
    entrada: entradaPct / 100,
    parcelas: entradaPct >= 100 ? 0 : parcelas,
    adiar: entradaPct < 100 && adiar,
  };

  // o campo começa no que ele ganha hoje: a oferta é com você
  const [salario, setSalario] = useState(
    campo('salario', Math.round((j.contrato?.salario ?? 5000) / 500) * 500),
  );
  const [luvas, setLuvas] = useState(campo('luvas', 0));
  const [pedir, setPedir] = useState(campo('pedir', proposta ? arred(proposta.valor * 1.2) : 0));
  const [digitando, setDigitando] = useState(false);
  const [contra, setContra] = useState<number | null>(campo('contra', null));
  const fim = useRef<HTMLDivElement>(null);

  const abertura = (): Msg[] => {
    if (tipo === 'emprestimo' && outro) {
      return [
        {
          de: 'eles',
          texto: `Olá, diretoria do ${outro.nomeCurto}. ${j.apelido} emprestado até o fim da temporada? Diga quanto do salário vocês assumem.`,
        },
      ];
    }
    if (tipo === 'venda' && proposta && comprador) {
      return [
        {
          de: 'eles',
          texto: `Boa tarde! Aqui é a diretoria do ${comprador.nomeCurto}. Queremos o ${j.apelido} e oferecemos ${dinheiro(
            proposta.valor,
          )}.`,
          destaque: true,
        },
      ];
    }
    if (etapaInicial === 'valor' && outro) {
      return [
        {
          de: 'eles',
          texto: `Olá. Diretoria do ${outro.nomeCurto} falando. Soubemos do seu interesse no ${j.apelido}. Qual é a proposta?`,
        },
      ];
    }
    if (tipo === 'renovacao') {
      return [
        {
          de: 'eles',
          texto: `Oi, sou o empresário do ${j.apelido}. Ele gosta do clube e topa conversar sobre a renovação. ${M!.abrir()}`,
        },
      ];
    }
    return [
      acordoInicial
        ? {
            de: 'aviso',
            texto: `Valor acertado com o ${jogo.clube(acordoInicial.clubeId).nomeCurto}: ${dinheiro(
              acordoInicial.valor,
            )}${acordoInicial.parcelado ? ' (parcelado)' : ''}. Agora é com o jogador.`,
          }
        : null,
      { de: 'eles', texto: `Oi, sou o empresário do ${j.apelido}. ${M!.abrir()}` },
    ].filter(Boolean) as Msg[];
  };
  const [msgs, setMsgs] = useState<Msg[]>(() => volta?.msgs ?? abertura());

  // guarda ao fechar; se ele ainda estava respondendo, a resposta entra na conversa
  const pendente = useRef<(() => Msg[]) | null>(null);
  const aoSair = useRef(() => {});
  if (etapa === 'fim') acabou.current = true;

  aoSair.current = () => {
    const r = pendente.current ? pendente.current() : [];
    pendente.current = null;
    const falou = [...msgs, ...r].some((x) => x.de === 'eu');
    const terminou = acabou.current || M?.etapa === 'fechado' || M?.etapa === 'rompido';
    guardarConversa(
      jogo,
      chave,
      !falou || terminou
        ? null
        : {
            ref: proposta?.id,
            msgs: [...msgs, ...r],
            mesa: M?.foto(),
            campos: {
              multaOp,
              trocaId,
              revenda,
              bonus,
              meta,
              parte,
              taxa,
              opcao,
              oferta,
              entradaPct,
              parcelas,
              adiar,
              salario,
              luvas,
              pedir,
              contra,
            },
          },
    );
  };
  useEffect(() => () => aoSair.current(), []);

  useEffect(() => {
    fim.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs, digitando]);

  useEffect(() => {
    // só o ✕ fecha: nem Esc nem clique fora interrompem a conversa
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, []);

  /** Mostra a minha mensagem, espera um pouco ("digitando…") e mostra a resposta. */
  const conversar = (minha: string, responder: () => Msg[]) => {
    if (digitando) return;
    setMsgs((x) => [...x, { de: 'eu', texto: minha }]);
    setDigitando(true);
    pendente.current = responder;
    setTimeout(() => {
      if (pendente.current !== responder) return;
      pendente.current = null;
      const r = responder();
      setMsgs((x) => [...x, ...r]);
      setDigitando(false);
      aoMudar();
    }, 650);
  };

  const enviarValor = (valor: number) =>
    conversar(
      `Oferecemos ${valor > 0 ? `${dinheiro(valor)}${descreverPlano(valor)}` : 'uma troca'}${descreverExtras()}.`,
      () => {
        const r = m.proporCompra(j.id, valor, plano, extras);
        setContra(r.resposta?.tipo === 'contraproposta' ? r.resposta.valor : null);
        if (r.ok) {
          setEtapa(M!.etapa === 'rompido' ? 'fim' : 'papel');
          return [
            {
              de: 'eles',
              texto: `Fechado: ${dinheiro(valor)}. Pode conversar com o jogador.`,
              destaque: true,
            },
            {
              de: 'aviso',
              texto: `Acordo com o ${outro!.nomeCurto}. O empresário do ${j.apelido} entrou na conversa.`,
            },
            { de: 'eles', texto: `Oi, sou o empresário do ${j.apelido}. ${M!.abrir()}` },
          ];
        }
        return [{ de: 'eles', texto: r.motivo }];
      },
    );

  /** Uma etapa por vez: ele responde, e só o sim abre a próxima. */
  const depois = (r: Resposta): Msg[] => {
    setEtapa(daMesa());
    return [
      { de: 'eles', texto: r.texto, destaque: M!.etapa === 'fechado' },
      ...(r.aviso ? [{ de: 'aviso' as const, texto: r.aviso }] : []),
    ];
  };

  const dizerPapel = (p: PapelId) =>
    conversar(
      {
        estrela: 'Ele vai ser a estrela do time.',
        titular: 'Queremos ele como titular.',
        rodizio: 'Ele começa no rodízio e disputa a vaga.',
        aposta: 'É uma aposta para o futuro, sem promessa de jogo.',
      }[p],
      () => depois(M!.oferecerPapel(p)),
    );

  const dizerAnos = (n: number) =>
    conversar(
      tipo === 'renovacao'
        ? `Queremos mais ${n} ano${n > 1 ? 's' : ''}, até o fim de ${jogo.fimDaRenovacao(j, n)}.`
        : `Pensamos em ${n} ano${n > 1 ? 's' : ''} de contrato.`,
      () => depois(M!.oferecerAnos(n)),
    );

  const dizerSalario = (valor = salario) =>
    conversar(
      `Oferecemos ${dinheiro(valor)} por mês${luvas > 0 && contrata ? ` e ${dinheiro(luvas)} de luvas` : ''}${
        tipo === 'renovacao'
          ? `, ${multa.mult ? `com multa ${multa.nome.toLowerCase()}` : 'sem multa'}`
          : ''
      }.`,
      () => depois(M!.oferecerSalario(valor, contrata ? luvas : 0)),
    );

  const [contraEmp, setContraEmp] = useState<{ parte: number; taxa: number } | null>(null);

  const pedirEmprestado = () =>
    conversar(
      `Pagamos ${parte}% do salário${taxa > 0 ? ` e uma taxa de ${dinheiro(taxa)}` : ''}${
        opcao ? ', com opção de compra no fim' : ''
      }.`,
      () => {
        const r = jogo.negocios.pedirEmprestado(j.id, parte / 100, taxa, opcao);
        setContraEmp(r.contra ?? null);
        if (r.ok) setEtapa('fim');
        return [{ de: 'eles', texto: r.motivo, destaque: r.ok }];
      },
    );

  const pagarMulta = () =>
    conversar(`Vamos pagar a multa de ${dinheiro(jogo.negocios.multa(j))}.`, () => {
      const r = jogo.negocios.pagarMulta(j.id);
      if (r.ok) {
        setEtapa(M!.etapa === 'rompido' ? 'fim' : 'papel');
        return [
          { de: 'aviso', texto: r.motivo },
          { de: 'eles', texto: `Oi, sou o empresário do ${j.apelido}. ${M!.abrir()}` },
        ];
      }
      return [{ de: 'aviso', texto: r.motivo }];
    });

  const querRevenda = (pct: number) =>
    proposta &&
    conversar(`Fechamos se ficarmos com ${Math.round(pct * 100)}% da próxima venda dele.`, () => {
      const r = m.pedirRevenda(proposta.id, pct);
      return [{ de: 'eles', texto: r.motivo, destaque: r.ok }];
    });

  const responderVenda = (acao: 'aceitar' | 'pedir' | 'recusar') => {
    if (!proposta) return;
    const texto =
      acao === 'aceitar'
        ? `Aceitamos ${dinheiro(proposta.valor)}.`
        : acao === 'recusar'
          ? 'Não vamos vender. Obrigado.'
          : `Só liberamos por ${dinheiro(pedir)}.`;
    conversar(texto, () => {
      const r =
        acao === 'aceitar'
          ? m.aceitarProposta(proposta.id)
          : acao === 'recusar'
            ? m.recusarProposta(proposta.id)
            : m.contrapropor(proposta.id, pedir);
      if (acao !== 'pedir' || !(jogo.estado.propostas ?? []).some((p) => p.id === proposta.id)) {
        setEtapa('fim');
      }
      return [
        {
          de: acao === 'aceitar' || acao === 'recusar' ? 'aviso' : 'eles',
          texto: r.motivo,
          destaque: acao === 'pedir' && r.ok,
        },
      ];
    });
  };

  function descreverExtras() {
    const p = [
      trocaId && `mais ${jogo.estado.jogadores[trocaId].apelido}`,
      revenda && `${Math.round(revenda * 100)}% de uma venda futura`,
      bonus > 0 && `bônus de ${dinheiro(bonus)} aos ${NEGOCIOS.bonus[meta]} ${meta}`,
    ].filter(Boolean);
    return p.length ? `, ${p.join(', ')}` : '';
  }
  const nExtras = [trocaId, revenda, bonus].filter(Boolean).length;
  const valeExtras =
    tipo === 'compra' && etapa === 'valor' ? jogo.negocios.valorExtras(j, extras) : 0;

  const meus =
    tipo === 'compra' && etapa === 'valor'
      ? jogo
          .elenco(meu.id)
          .filter((x) => !x.emprestimo)
          .sort((a, b) => m.valor(b) - m.valor(a))
      : [];

  function descreverPlano(valor: number) {
    if (plano.entrada >= 1) return ' à vista';
    return `: ${dinheiro(valor * plano.entrada)} agora e ${plano.parcelas}x de ${dinheiro(
      (valor * (1 - plano.entrada)) / plano.parcelas,
    )}${plano.adiar ? ' a partir da próxima temporada' : ''}`;
  }
  const naTemporada = custoNaTemporada(oferta, plano, jogo.mesesRestantesTemporada());
  const verba = jogo.verbaRestante();

  const comQuem =
    etapa === 'valor' || etapa === 'emprestimo' || etapa === 'venda' ? 'clube' : 'jogador';
  const clubeConversa = etapa === 'venda' ? comprador : outro;
  const janela = m.janelaAtual();
  const propostaViva = proposta
    ? (jogo.estado.propostas ?? []).find((p) => p.id === proposta.id)
    : null;

  return (
    <div
      className="conversa-fundo"
      role="dialog"
      aria-modal="true"
      aria-label={`Negociação: ${j.nome}`}
    >
      <div className="conversa">
        <header className="conversa-topo">
          {comQuem === 'clube' && clubeConversa ? (
            <Escudo clube={clubeConversa} tamanho={44} />
          ) : (
            <FotoJogador jogo={jogo} j={j} tamanho={44} />
          )}
          <div>
            <strong>
              {comQuem === 'clube' && clubeConversa
                ? `Diretoria do ${clubeConversa.nomeCurto}`
                : `Empresário de ${j.apelido}`}
            </strong>
            <span className="mudo">
              {digitando
                ? 'digitando…'
                : `${j.apelido} · ${j.posicao} · ${jogo.idade(j)} anos · geral ${jogo.overallVisto(j)}`}
            </span>
          </div>
          <button className="btn fechar-conversa" onClick={aoFechar} aria-label="Fechar conversa">
            ✕
          </button>
        </header>
        {tipo === 'compra' && etapa === 'valor' && (
          <div className="conversa-leitura">
            <LeituraNegociacao jogo={jogo} j={j} />
          </div>
        )}
        <div className="conversa-msgs" aria-live="polite">
          {msgs.map((x, i) => (
            <div key={i} className={`bolha ${x.de}${x.destaque ? ' destaque' : ''}`}>
              {x.texto}
            </div>
          ))}
          {digitando && (
            <div className="bolha eles digitando">
              <i />
              <i />
              <i />
            </div>
          )}
          <div ref={fim} />
        </div>
        <footer className="conversa-acoes">
          {etapa === 'valor' &&
            (!janela ? (
              <p className="mudo">
                A janela está fechada. Abre em {m.proximaJanela().nome.toLowerCase()}.
              </p>
            ) : (
              <>
                {contra && (
                  <button
                    className="resposta-rapida"
                    disabled={digitando}
                    onClick={() => {
                      setOferta(contra);
                      enviarValor(contra);
                    }}
                  >
                    Aceitar os {dinheiro(contra)} pedidos
                  </button>
                )}
                <div className="chips">
                  {[0.8, 0.9, 1, 1.15].map((x) => (
                    <button
                      key={x}
                      className="chip"
                      onClick={() => setOferta(arred(valorVisto * x))}
                    >
                      {x === 1 ? 'Valor estimado' : `${Math.round(x * 100)}%`}
                    </button>
                  ))}
                </div>
                <div className="compositor">
                  <CampoDinheiro
                    teclas
                    rotulo="Oferta"
                    valor={oferta}
                    aoMudar={setOferta}
                    aoEnviar={() => {
                      if (!digitando) enviarValor(oferta);
                    }}
                  />
                  <button
                    className="btn primario"
                    disabled={digitando}
                    onClick={() => enviarValor(oferta)}
                  >
                    Enviar proposta
                  </button>
                </div>
                <details className="plano-pagamento" open={nExtras > 0}>
                  <summary>
                    Melhorar a proposta sem pagar mais:{' '}
                    <b>
                      {nExtras
                        ? `extras valem ${dinheiro(valeExtras)} para eles`
                        : 'troca, venda futura ou bônus'}
                    </b>
                  </summary>
                  <label className="linha-extra">
                    <span>Incluir um jogador seu</span>
                    <select value={trocaId} onChange={(e) => setTrocaId(e.target.value)}>
                      <option value="">Ninguém</option>
                      {meus.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.apelido} ({x.posicao}, {dinheiro(m.valor(x))})
                        </option>
                      ))}
                    </select>
                  </label>
                  {trocaId &&
                    (() => {
                      const l = jogo.negocios.leituraTroca(trocaId, j);
                      return <p className={`plano-resumo ${l.ok ? 'mudo' : 'neg'}`}>{l.texto}</p>;
                    })()}
                  <div className="linha-extra">
                    <span>Parte deles na próxima venda</span>
                    <div className="chips">
                      {NEGOCIOS.revenda.opcoes.map((x) => (
                        <button
                          key={x}
                          className={`chip ${revenda === x ? 'ativo' : ''}`}
                          onClick={() => setRevenda(x)}
                        >
                          {x ? `${Math.round(x * 100)}%` : 'Nada'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="linha-extra">
                    <span>Bônus se ele render</span>
                    <div className="chips">
                      <CampoDinheiro
                        compacto
                        rotulo="Valor do bônus"
                        valor={bonus}
                        aoMudar={setBonus}
                      />
                      {(['jogos', 'gols'] as const).map((k) => (
                        <button
                          key={k}
                          className={`chip ${meta === k ? 'ativo' : ''}`}
                          onClick={() => setMeta(k)}
                        >
                          aos {NEGOCIOS.bonus[k]} {k}
                        </button>
                      ))}
                    </div>
                  </div>
                </details>
                <details className="plano-pagamento" open={entradaPct < 100}>
                  <summary>
                    Forma de pagamento:{' '}
                    <b>
                      {entradaPct >= 100
                        ? 'à vista'
                        : `${entradaPct}% agora + ${parcelas}x${adiar ? ' (na próxima temporada)' : ''}`}
                    </b>
                  </summary>
                  <div className="plano-linha">
                    <label>
                      Entrada agora{' '}
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={entradaPct}
                        onChange={(e) => setEntradaPct(Number(e.target.value))}
                      />
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={5}
                      value={entradaPct}
                      onChange={(e) =>
                        setEntradaPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                      }
                      aria-label="Entrada em porcentagem"
                    />
                    <span>%</span>
                  </div>
                  {entradaPct < 100 && (
                    <>
                      <div className="plano-linha">
                        <label>
                          Parcelas mensais{' '}
                          <input
                            type="range"
                            min={1}
                            max={36}
                            value={parcelas}
                            onChange={(e) => setParcelas(Number(e.target.value))}
                          />
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={36}
                          value={parcelas}
                          onChange={(e) =>
                            setParcelas(Math.max(1, Math.min(36, Number(e.target.value) || 1)))
                          }
                          aria-label="Número de parcelas"
                        />
                        <span>x</span>
                      </div>
                      <div className="chips">
                        <button
                          className="chip"
                          onClick={() => {
                            setEntradaPct(50);
                            setParcelas(12);
                            setAdiar(true);
                          }}
                        >
                          50% agora, 50% na próxima temporada
                        </button>
                        <button
                          className="chip"
                          onClick={() => {
                            setEntradaPct(40);
                            setParcelas(12);
                            setAdiar(false);
                          }}
                        >
                          40% + 12x
                        </button>
                        <button
                          className="chip"
                          onClick={() => {
                            setEntradaPct(25);
                            setParcelas(24);
                            setAdiar(false);
                          }}
                        >
                          25% + 24x
                        </button>
                      </div>
                      <label className="marcar">
                        <input
                          type="checkbox"
                          checked={adiar}
                          onChange={(e) => setAdiar(e.target.checked)}
                        />{' '}
                        Começar a pagar as parcelas só na próxima temporada
                      </label>
                    </>
                  )}
                  <p className="mudo plano-resumo">
                    Agora: <b>{dinheiro(oferta * plano.entrada)}</b>
                    {plano.entrada < 1 && (
                      <>
                        {' '}
                        · depois {plano.parcelas}x de{' '}
                        <b>{dinheiro((oferta * (1 - plano.entrada)) / plano.parcelas)}</b>
                      </>
                    )}
                    {' · '}pesa{' '}
                    <b className={naTemporada > verba ? 'neg' : ''}>{dinheiro(naTemporada)}</b> na
                    verba desta temporada (restam {dinheiro(Math.max(0, verba))}).
                  </p>
                </details>
                <button className="link" disabled={digitando} onClick={pagarMulta}>
                  Pagar a multa de {dinheiro(jogo.negocios.multa(j))} e pular esta conversa
                </button>
              </>
            ))}
          {etapa === 'emprestimo' &&
            (!janela ? (
              <p className="mudo">
                A janela está fechada. Abre em {m.proximaJanela().nome.toLowerCase()}.
              </p>
            ) : (
              <>
                <div className="plano-linha">
                  <label>
                    Você paga do salário: {dinheiro(((j.contrato?.salario ?? 0) * parte) / 100)}/mês{' '}
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={parte}
                      onChange={(e) => setParte(Number(e.target.value))}
                    />
                  </label>
                  <b>{parte}%</b>
                  <span />
                </div>
                {contraEmp &&
                  (parte !== Math.round(contraEmp.parte * 100) || taxa !== contraEmp.taxa) && (
                    <button
                      className="chip"
                      disabled={digitando}
                      onClick={() => {
                        setParte(Math.round(contraEmp.parte * 100));
                        setTaxa(contraEmp.taxa);
                      }}
                    >
                      Usar o que eles pediram: {Math.round(contraEmp.parte * 100)}% do salário
                      {contraEmp.taxa > 0 ? ` e ${dinheiro(contraEmp.taxa)}` : ''}
                    </button>
                  )}
                <div className="compositor">
                  <CampoDinheiro
                    teclas
                    rotulo="Taxa (opcional)"
                    valor={taxa}
                    passo={50000}
                    aoMudar={setTaxa}
                  />
                  <button className="btn primario" disabled={digitando} onClick={pedirEmprestado}>
                    Pedir emprestado
                  </button>
                </div>
                <label className="marcar">
                  <input
                    type="checkbox"
                    checked={opcao}
                    onChange={(e) => setOpcao(e.target.checked)}
                  />{' '}
                  Com opção de compra no fim
                </label>
              </>
            ))}
          {(etapa === 'papel' || etapa === 'anos' || etapa === 'contrato') && M && (
            <>
              <div className="nego-passos">
                <ol>
                  {(
                    [
                      ['papel', 'Papel'],
                      ['anos', 'Tempo'],
                      ['contrato', 'Salário'],
                    ] as const
                  ).map(([e, n], i) => {
                    const k = ['papel', 'anos', 'contrato'].indexOf(etapa);
                    return (
                      <li
                        key={e}
                        className={i < k ? 'feito' : i === k ? 'agora' : ''}
                        aria-current={i === k ? 'step' : undefined}
                      >
                        {n}
                        {e === 'papel' && i < k && <small>{papel(M.funcao).nome}</small>}
                        {e === 'anos' && i < k && (
                          <small>
                            {M.anos} ano{M.anos > 1 ? 's' : ''}
                          </small>
                        )}
                      </li>
                    );
                  })}
                </ol>
                <span className="nego-humor" title="Paciência do empresário">
                  <i
                    className={M.humor > 0.6 ? '' : M.humor > 0.3 ? 'medio' : 'ruim'}
                    style={{ width: `${M.humor * 100}%` }}
                  />
                </span>
              </div>
              {etapa === 'papel' && (
                <div className="nego-respostas">
                  {PAPEIS.map((p) => (
                    <button
                      key={p.id}
                      disabled={digitando}
                      title={p.texto}
                      onClick={() => dizerPapel(p.id)}
                    >
                      <strong>{p.nome}</strong>
                    </button>
                  ))}
                </div>
              )}
              {etapa === 'anos' && (
                <div className="nego-anos">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} disabled={digitando} onClick={() => dizerAnos(n)}>
                      <strong>{tipo === 'renovacao' ? `+${n}` : n}</strong>
                      <small>
                        {tipo === 'renovacao'
                          ? `até ${jogo.fimDaRenovacao(j, n)}`
                          : n > 1
                            ? 'anos'
                            : 'ano'}
                      </small>
                    </button>
                  ))}
                </div>
              )}
              {etapa === 'contrato' && (
                <>
                  {tipo === 'renovacao' && (
                    <div className="linha-extra">
                      <span>Multa rescisória</span>
                      <div className="chips">
                        {NEGOCIOS.multa.opcoes.map((o, i) => (
                          <button
                            key={o.nome}
                            className={`chip ${multaOp === i ? 'ativo' : ''}`}
                            onClick={() => setMultaOp(i)}
                          >
                            {o.mult ? `${o.nome}: ${dinheiro(m.valor(j) * o.mult)}` : o.nome}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <button
                    className="resposta-rapida"
                    disabled={digitando}
                    onClick={() => {
                      const v = M.pedido(contrata ? luvas : 0);
                      setSalario(v);
                      setTimeout(() => dizerSalario(v), 0);
                    }}
                  >
                    Aceitar os {dinheiro(M.pedido(contrata ? luvas : 0))} por mês que ele pede
                  </button>
                  <div className="compositor">
                    <CampoDinheiro
                      teclas
                      rotulo="Salário por mês"
                      valor={salario}
                      aoMudar={setSalario}
                      aoEnviar={() => {
                        if (!digitando && salario > 0) dizerSalario();
                      }}
                    />
                    {contrata && (
                      <CampoDinheiro
                        rotulo="Luvas na assinatura"
                        valor={luvas}
                        passo={luvas < 200000 ? 10000 : undefined}
                        aoMudar={setLuvas}
                      />
                    )}
                    <button
                      className="btn primario"
                      disabled={digitando || salario <= 0}
                      onClick={() => dizerSalario()}
                    >
                      Fazer oferta
                    </button>
                  </div>
                  <p className="mudo plano-resumo">
                    {j.contrato ? `Hoje: ${dinheiro(j.contrato.salario)}. ` : ''}Folga na folha:{' '}
                    {dinheiro(
                      Math.max(0, jogo.gestao.divisao().limite - jogo.gestao.divisao().folha),
                    )}
                    .
                  </p>
                </>
              )}
            </>
          )}
          {etapa === 'venda' && propostaViva && (
            <>
              <div className="compositor">
                <button
                  className="btn primario"
                  disabled={digitando}
                  onClick={() => responderVenda('aceitar')}
                >
                  Aceitar {dinheiro(propostaViva.valor)}
                </button>
                <CampoDinheiro
                  rotulo="Pedir"
                  valor={pedir}
                  aoMudar={setPedir}
                  aoEnviar={() => {
                    if (!digitando) responderVenda('pedir');
                  }}
                />
                <button
                  className="btn"
                  disabled={digitando}
                  onClick={() => responderVenda('pedir')}
                >
                  Pedir mais
                </button>
                <button
                  className="btn perigo"
                  disabled={digitando}
                  onClick={() => responderVenda('recusar')}
                >
                  Recusar
                </button>
              </div>
              {!propostaViva.revenda && (
                <div className="linha-extra">
                  <span>Ganhar menos agora e ficar com parte da próxima venda</span>
                  <div className="chips">
                    {[0.1, 0.2, 0.3].map((x) => (
                      <button
                        key={x}
                        className="chip"
                        disabled={digitando}
                        onClick={() => querRevenda(x)}
                      >
                        {Math.round(x * 100)}%
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
          {etapa === 'fim' && (
            <button className="btn primario" onClick={aoFechar}>
              Encerrar conversa
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}

/** Central de notificações: ocupa a tela toda, com as seções do lado, a lista no meio e o recado aberto à direita. */
import { CampoDinheiro } from './campo-dinheiro';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  conselhos,
  pedeResposta,
  secaoDaMensagem,
  chamaAtencao,
  type Conselho,
  type SecaoCaixa,
} from '../aplicacao/conselhos';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import type { Mensagem, TipoMensagem } from '../nucleo/entidades/tipos';
import { formatarData, formatarDataCurta, partes } from '../nucleo/tempo/datas';
import { FotoJogador } from './foto';
import { Icone } from './icones';
import { MesaEmprestimo } from './mesa-emprestimo';
import { Jornal } from './noticias';
import { Rosto } from './rosto';
import { toque } from './sons';
import type { PropsTela } from './telas';

const NOME_TIPO: Record<TipoMensagem, string> = {
  diretoria: 'Diretoria',
  comissao: 'Comissão técnica',
  jogador: 'Jogadores',
  imprensa: 'Imprensa',
  sistema: 'Clube',
};
type Aba = 'entrada' | SecaoCaixa;

const ABAS: { id: Aba; rotulo: string; icone: string; vazio: string }[] = [
  {
    id: 'entrada',
    rotulo: 'Entrada',
    icone: 'caixa',
    vazio: 'Nenhum recado por enquanto. Avance os dias e eles chegam aqui.',
  },
  {
    id: 'clube',
    rotulo: 'Clube',
    icone: 'diretoria',
    vazio: 'A diretoria não mandou nada neste mês.',
  },
  {
    id: 'elenco',
    rotulo: 'Elenco',
    icone: 'elenco',
    vazio: 'Nenhum recado de jogador ou da comissão neste mês.',
  },
  {
    id: 'negocios',
    rotulo: 'Negócios',
    icone: 'negociacoes',
    vazio:
      'Nenhuma oferta por enquanto. Quando um clube quiser alguém do seu time, a proposta chega aqui.',
  },
  {
    id: 'conselhos',
    rotulo: 'Conselhos',
    icone: 'treino',
    vazio: 'Tudo em ordem. Os auxiliares avisam quando tiverem uma sugestão.',
  },
  { id: 'jornal', rotulo: 'Jornal', icone: 'noticias', vazio: '' },
];

/** Recado lido e resolvido há mais tempo que isto só aparece quando se pede. */
const DIAS_NA_LISTA = 30;

export function RostoRemetente({
  jogo,
  m,
  tamanho = 40,
}: {
  jogo: Jogo;
  m: Mensagem;
  tamanho?: number;
}) {
  const r = m.remetente;

  if (r?.jogadorId && jogo.estado.jogadores[r.jogadorId]) {
    return <FotoJogador jogo={jogo} j={jogo.estado.jogadores[r.jogadorId]} tamanho={tamanho} />;
  }
  const clube = r?.clubeId ? jogo.estado.clubes[r.clubeId] : null;

  return (
    <Rosto
      semente={r?.semente ?? m.tipo}
      idade={r?.idade ?? 45}
      feminino={r?.feminino}
      roupa={clube?.cores[0] ?? '#3a4a6b'}
      zoeira={clube ? (clube.reputacao < 60 ? 45 : 18) : 26}
      formal={m.tipo === 'diretoria'}
      tamanho={tamanho}
    />
  );
}

/** Botões de escolha de um acontecimento. Mostra o que aconteceu depois da resposta. */
export function EscolhasEvento({
  jogo,
  m,
  aoResponder,
}: {
  jogo: Jogo;
  m: Mensagem;
  aoResponder: () => void;
}) {
  if (m.acao?.tipo !== 'evento' || m.resolvida) return null;

  return (
    <div className="escolhas">
      {jogo.vivencia.opcoes(m.acao.eventoId, m.acao.jogadorId).map((o, i) => (
        <button
          key={o.rotulo}
          onClick={() => {
            jogo.vivencia.responder(m.id, i);
            aoResponder();
          }}
        >
          <strong>{o.rotulo}</strong>
          {o.arriscado && <small>Pode dar muito certo ou não</small>}
        </button>
      ))}
    </div>
  );
}

interface Item {
  id: string;
  titulo: string;
  de: string;
  quando: string;
  m: Mensagem;
  nova: boolean;
  grupo: string;
  conselho?: Conselho;
}

const MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function grupoDoDia(dia: number, hoje: number): string {
  const d = hoje - dia;
  if (d <= 0) return 'Hoje';
  if (d <= 7) return 'Últimos sete dias';
  if (d <= DIAS_NA_LISTA) return 'Este mês';
  const p = partes(dia);
  return `${MESES[p.mes - 1]} de ${p.ano}`;
}

export function CentralTela({
  jornal,
  recado,
  aoSair,
  ...props
}: PropsTela & {
  jornal: boolean;
  recado: string | null;
  aoSair: () => void;
}) {
  const { jogo, atualizar } = props;
  const hoje = jogo.estado.dia;
  const todas = [...jogo.estado.caixa].reverse();
  const alvo = recado ? todas.find((m) => m.id === recado) : undefined;

  const [aba, setAba] = useState<Aba>(
    jornal ? 'jornal' : alvo && secaoDaMensagem(alvo) === 'conselhos' ? 'conselhos' : 'entrada',
  );

  const [escolhido, setEscolhido] = useState<string | null>(recado);
  const [antigas, setAntigas] = useState(false);
  const lista = useRef<HTMLDivElement>(null);

  const mudar = (a: Aba) => {
    setAba(a);
    setEscolhido(null);
    setAntigas(false);
  };

  const daAba = (m: Mensagem, a: Aba) => {
    const s = secaoDaMensagem(m);
    return a === 'entrada' ? s !== 'conselhos' && s !== 'jornal' : s === a;
  };

  const novos = (a: Aba) =>
    todas.filter(
      (m) =>
        daAba(m, a) &&
        (a === 'conselhos' ? !m.lida && hoje - m.dia <= DIAS_NA_LISTA : chamaAtencao(m, hoje)),
    ).length;

  const item = (m: Mensagem): Item => ({
    id: m.id,
    titulo: m.titulo,
    de: m.remetente?.nome ?? NOME_TIPO[m.tipo],
    quando: formatarDataCurta(m.dia),
    m,
    nova: !m.lida,
    grupo: pedeResposta(m) ? 'Para resolver' : grupoDoDia(m.dia, hoje),
  });

  const msgs = todas.filter((m) => daAba(m, aba));
  const recentes = msgs.filter(
    (m) => pedeResposta(m) || !m.lida || m.id === escolhido || hoje - m.dia <= DIAS_NA_LISTA,
  );
  const escondidas = antigas ? 0 : msgs.length - recentes.length;

  const sugestoes: Item[] =
    aba === 'conselhos'
      ? conselhos(jogo).map((c) => ({
          id: `c-${c.id}`,
          titulo: c.titulo,
          de: c.de.nome,
          quando: '',
          nova: false,
          grupo: 'Sugestões de hoje',
          conselho: c,
          m: {
            id: c.id,
            dia: hoje,
            tipo: 'comissao',
            titulo: c.titulo,
            texto: c.texto,
            lida: true,
            importante: false,
            remetente: c.de,
          },
        }))
      : [];

  const itens = [
    ...sugestoes,
    ...(antigas ? msgs : recentes)
      .map(item)
      .sort((a, b) => Number(b.grupo === 'Para resolver') - Number(a.grupo === 'Para resolver')),
  ];

  const aberto = itens.find((i) => i.id === escolhido) ?? itens[0] ?? null;
  const pedidos = aba === 'clube' ? jogo.diretoria.abertos() : [];

  const porLer = msgs.filter((m) => !m.lida);
  const info = ABAS.find((a) => a.id === aba)!;
  const proxima = todas.find((m) => pedeResposta(m) && m.id !== aberto?.id);

  useEffect(() => {
    if (aberto && !aberto.m.lida && !aberto.conselho) {
      aberto.m.lida = true;
      atualizar();
    }
  }, [aberto, atualizar]);

  useEffect(() => {
    if (aba !== 'jornal') return;
    const l = jogo.estado.caixa.filter((m) => !m.lida && secaoDaMensagem(m) === 'jornal');
    if (l.length) {
      l.forEach((m) => {
        m.lida = true;
      });
      atualizar();
    }
  }, [aba, jogo, atualizar]);

  /** Setas para cima e para baixo andam pela lista. */
  const setas = (e: React.KeyboardEvent) => {
    const passo = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    const b = [...(lista.current?.querySelectorAll<HTMLButtonElement>('.cx-item') ?? [])];
    const k = b.indexOf(document.activeElement as HTMLButtonElement);
    if (!passo || !b.length) return;
    e.preventDefault();
    const alvo = b[Math.min(b.length - 1, Math.max(0, k + passo))];
    alvo.focus();
    alvo.click();
  };

  let grupo = '';

  return (
    <div className="central">
      <aside className="cx-lado">
        <button className="cx-sair" onClick={aoSair} title="Fechar (Esc)">
          ‹ Voltar ao jogo
        </button>
        <h1>Notificações</h1>
        <nav aria-label="Seções das notificações">
          {ABAS.map((a) => {
            const n = a.id === 'jornal' ? 0 : novos(a.id);
            return (
              <button
                key={a.id}
                aria-current={aba === a.id ? 'page' : undefined}
                onClick={() => mudar(a.id)}
              >
                <Icone nome={a.icone} />
                <span>{a.rotulo}</span>
                {n > 0 && <b className={`contador${a.id === 'entrada' ? '' : ' neutro'}`}>{n}</b>}
              </button>
            );
          })}
        </nav>
      </aside>
      {aba === 'jornal' ? (
        <div className="cx-jornal">
          <Jornal {...props} />
        </div>
      ) : (
        <>
          <section className="cx-lista" aria-label={info.rotulo} ref={lista} onKeyDown={setas}>
            <header>
              <h2>{info.rotulo}</h2>
              {porLer.length > 1 && (
                <button
                  className="link"
                  onClick={() => {
                    porLer.forEach((m) => {
                      m.lida = true;
                    });
                    atualizar();
                  }}
                >
                  Marcar tudo como lido
                </button>
              )}
            </header>
            {pedidos.length > 0 && (
              <div className="cx-pedidos">
                <h3>Pedidos da diretoria</h3>
                {pedidos.map((p) => (
                  <div
                    key={p.id}
                    className={p.obrigatorio ? 'exige' : ''}
                    title={
                      p.obrigatorio
                        ? `Se cumprir, a confiança da diretoria sobe ${p.recompensa}. Se não cumprir, cai ${p.penalidade}. Com a confiança muito baixa, você pode ser demitido.`
                        : `Se cumprir, a confiança sobe ${p.recompensa}. Se não cumprir, nada acontece.`
                    }
                  >
                    <strong>{p.titulo}</strong>
                    <span>{jogo.diretoria.progresso(p).texto}</span>
                    <small>
                      Até {formatarDataCurta(p.prazo)}
                      {p.obrigatorio ? `. Se falhar, −${p.penalidade} de confiança` : ''}
                    </small>
                  </div>
                ))}
              </div>
            )}
            {itens.map((i) => {
              const cab = i.grupo !== grupo ? (grupo = i.grupo) : null;
              return (
                <div key={i.id}>
                  {cab && <h3 className={cab === 'Para resolver' ? 'resolver' : ''}>{cab}</h3>}
                  <button
                    className={`cx-item${i.id === aberto?.id ? ' ativa' : ''}${i.nova ? ' nova' : ''}`}
                    aria-current={i.id === aberto?.id ? 'true' : undefined}
                    onClick={() => {
                      if (i.id !== aberto?.id) toque('abrir');
                      setEscolhido(i.id);
                    }}
                  >
                    <RostoRemetente jogo={jogo} m={i.m} tamanho={42} />
                    <span>
                      <strong>{i.titulo}</strong>
                      <small>{i.de}</small>
                    </span>
                    {i.quando && <time>{i.quando}</time>}
                  </button>
                </div>
              );
            })}
            {!itens.length && <p className="cx-vazio">{info.vazio}</p>}
            {escondidas > 0 && (
              <button className="btn cx-antigas" onClick={() => setAntigas(true)}>
                Ver {escondidas === 1 ? 'uma mais antiga' : `${escondidas} mais antigas`}
              </button>
            )}
          </section>
          {aberto ? (
            <Carta
              key={aberto.id}
              {...props}
              item={aberto}
              seguinte={
                proxima ? (
                  <button
                    className="btn"
                    onClick={() => {
                      if (!daAba(proxima, aba)) setAba('entrada');
                      setEscolhido(proxima.id);
                    }}
                  >
                    Próxima para resolver
                  </button>
                ) : null
              }
            />
          ) : (
            <section className="cx-carta" />
          )}
        </>
      )}
    </div>
  );
}

/** O recado aberto, com o que dá para fazer a respeito. */
function Carta({
  jogo,
  atualizar,
  abrirJogador,
  irPara,
  item: { m, conselho },
  seguinte,
}: PropsTela & {
  item: Item;
  seguinte: ReactNode;
}) {
  const [retorno, setRetorno] = useState<{ ok: boolean; motivo: string } | null>(null);
  const [contra, setContra] = useState(0);

  const agir = (r: { ok: boolean; motivo: string }) => {
    setRetorno(r);
    atualizar();
  };
  const jogadorDe = (id?: string) => (id ? jogo.estado.jogadores[id] : undefined);

  const proposta =
    m.acao?.tipo === 'propostaRecebida' && !m.resolvida
      ? jogo.mercado.propostaPorId(m.acao.propostaId)
      : null;
  const alvo = jogadorDe(proposta?.jogadorId);
  const pedidoId = m.acao?.tipo === 'pedidoDiretoria' ? m.acao.pedidoId : null;
  const pedido = pedidoId ? jogo.diretoria.abertos().find((p) => p.id === pedidoId) : null;

  const autor = jogadorDe(m.remetente?.jogadorId);
  const citado = jogadorDe(conselho?.jogadorId);

  return (
    <article className="cx-carta">
      <header>
        <RostoRemetente jogo={jogo} m={m} tamanho={64} />
        <div>
          <strong>{m.remetente?.nome ?? NOME_TIPO[m.tipo]}</strong>
          <span>{m.remetente?.cargo ?? NOME_TIPO[m.tipo]}</span>
        </div>
        <time>{conselho ? 'Hoje' : formatarData(m.dia)}</time>
      </header>
      <h2>{m.titulo}</h2>
      <p className="texto-msg">{m.texto}</p>
      {pedido && (
        <p className="cx-andamento">
          <strong>Andamento</strong>
          {jogo.diretoria.progresso(pedido).texto}
        </p>
      )}
      {proposta?.emprestimo && alvo && (
        <MesaEmprestimo
          key={proposta.id}
          jogo={jogo}
          p={proposta}
          aoMudar={(r) => {
            if (r.motivo) agir(r);
            else atualizar();
          }}
        />
      )}
      {proposta && !proposta.emprestimo && alvo && (
        <div className="cx-proposta">
          <div className="linha-acoes">
            <button
              className="btn primario"
              onClick={() => agir(jogo.mercado.aceitarProposta(proposta.id))}
            >
              {proposta.emprestimo ? 'Emprestar' : `Aceitar ${dinheiro(proposta.valor)}`}
            </button>
            <button className="btn" onClick={() => agir(jogo.mercado.recusarProposta(proposta.id))}>
              Recusar
            </button>
          </div>
          {!proposta.emprestimo && (
            <div className="cx-pedir">
              <CampoDinheiro
                rotulo="Pedir outro valor"
                valor={contra || Math.round((proposta.valor * 1.25) / 100000) * 100000}
                aoMudar={setContra}
              />
              <button
                className="btn"
                onClick={() =>
                  agir(jogo.mercado.contrapropor(proposta.id, contra || proposta.valor * 1.25))
                }
              >
                Pedir
              </button>
            </div>
          )}
        </div>
      )}
      <EscolhasEvento jogo={jogo} m={m} aoResponder={atualizar} />
      {m.resolvida && (
        <p
          className={`desfecho${
            /^Cumprido/.test(m.resolvida)
              ? ' feito'
              : /^Não cumprido/.test(m.resolvida)
                ? ' falhou'
                : ''
          }`}
        >
          {/^Cumprido/.test(m.resolvida) && <b aria-hidden="true">✓</b>}
          {m.resolvida}
        </p>
      )}
      {retorno && (
        <p className={retorno.ok ? 'pos' : 'neg'} role="status">
          {retorno.motivo}
        </p>
      )}
      <footer>
        {conselho && (
          <button className="btn primario" onClick={() => irPara?.(conselho.irPara)}>
            {conselho.botao}
          </button>
        )}
        {m.acao?.tipo === 'conviteSelecao' && !m.resolvida && (
          <button className="btn primario" onClick={() => irPara?.('selecao')}>
            Ver convite
          </button>
        )}
        {(alvo ?? citado ?? autor) && (
          <button className="btn" onClick={() => abrirJogador((alvo ?? citado ?? autor)!)}>
            Ver ficha de {(alvo ?? citado ?? autor)!.apelido}
          </button>
        )}
        {(m.resolvida || retorno?.ok) && seguinte}
      </footer>
    </article>
  );
}

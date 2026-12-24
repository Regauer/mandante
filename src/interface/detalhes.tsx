import { BarraEnergia } from './barra-energia';
import { useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { FichaEstilo } from './estilo-jogo';
import { familiaridade } from '../nucleo/entidades/overall';
import {
  categoriasDa,
  faixaNota,
  MENTALIDADE,
  notaCategoria,
} from '../nucleo/entidades/categorias';
import type { AtributoJogo } from '../nucleo/entidades/tipos';
import {
  NOME_POSICAO,
  POSICOES,
  type EventoPartida,
  type Jogador,
  type Partida,
} from '../nucleo/entidades/tipos';
import { taticaNoJogo } from '../nucleo/tatica/efeitos';
import { formatarData } from '../nucleo/tempo/datas';
import { Escudo, EtiquetasJogador, GanhoGeral, Janela, NomeClube } from './componentes';
import { NegociacaoJogador } from './propostas';
import { Icone } from './icones';
import { FotoJogador } from './foto';
import { SeletorPlano } from './plano';
import { TreinoJogador } from './treino';

const N: Record<string, string> = {
  passe: 'Passe',
  finalizacao: 'Finalização',
  drible: 'Drible',
  primeiroToque: 'Primeiro toque',
  cruzamento: 'Cruzamento',
  cabeceio: 'Cabeceio',
  desarme: 'Desarme',
  marcacao: 'Marcação',
  visao: 'Visão',
  tecnica: 'Técnica',
  bolasParadas: 'Bolas paradas',
  chuteLonge: 'Chute de longe',
  velocidade: 'Velocidade',
  aceleracao: 'Aceleração',
  forca: 'Força',
  resistencia: 'Resistência',
  agilidade: 'Agilidade',
  equilibrio: 'Equilíbrio',
  impulsao: 'Impulsão',
  coordenacao: 'Coordenação',
  decisoes: 'Decisões',
  concentracao: 'Concentração',
  posicionamento: 'Posicionamento',
  antecipacao: 'Antecipação',
  lideranca: 'Liderança',
  criatividade: 'Criatividade',
  trabalhoEquipe: 'Trabalho em equipe',
  determinacao: 'Determinação',
  agressividade: 'Agressividade',
  compostura: 'Compostura',
  reflexos: 'Reflexos',
  posicionamentoGol: 'Posicionamento',
  saidaGol: 'Saída do gol',
  umContraUm: 'Um contra um',
  jogoAereo: 'Jogo aéreo',
  alcance: 'Alcance',
  comunicacao: 'Comunicação',
  distribuicao: 'Distribuição',
  defesaPenaltis: 'Defesa de pênaltis',
  tempoReacao: 'Tempo de reação',
};

const NOMES_ATR: Record<string, string> = {
  passe: 'passe',
  finalizacao: 'finalização',
  drible: 'drible',
  primeiroToque: 'primeiro toque',
  cruzamento: 'cruzamento',
  cabeceio: 'cabeceio',
  desarme: 'desarme',
  marcacao: 'marcação',
  visao: 'visão',
  tecnica: 'técnica',
  bolasParadas: 'bolas paradas',
  chuteLonge: 'chute de longe',
  velocidade: 'velocidade',
  aceleracao: 'aceleração',
  forca: 'força',
  resistencia: 'resistência',
  agilidade: 'agilidade',
  equilibrio: 'equilíbrio',
  impulsao: 'impulsão',
  decisoes: 'decisões',
  concentracao: 'concentração',
  posicionamento: 'posicionamento',
  antecipacao: 'antecipação',
  lideranca: 'liderança',
  criatividade: 'criatividade',
  trabalhoEquipe: 'trabalho em equipe',
  determinacao: 'determinação',
  agressividade: 'agressividade',
  compostura: 'compostura',
  reflexos: 'reflexos',
  saidaGol: 'saída do gol',
  umContraUm: 'um contra um',
  jogoAereo: 'jogo aéreo',
  distribuicao: 'reposição',
  comunicacao: 'comunicação',
};
const nomeAtr = (a: string) => NOMES_ATR[a] ?? a;

/** Lesão do jogador e as formas de encurtar a recuperação. */
function DepartamentoMedico({ jogo, j, aoMudar }: { jogo: Jogo; j: Jogador; aoMudar: () => void }) {
  const [aviso, setAviso] = useState('');
  const meuJogador = j.clubeId === jogo.estado.gestor.clubeId;
  const t = jogo.avaliarTratamento(j);

  const agir = (r: { ok: boolean; motivo: string }) => {
    setAviso(r.motivo);
    if (r.ok) aoMudar();
  };

  return (
    <div className="bloco medico" style={{ marginBottom: 16 }}>
      <h3 style={{ marginTop: 0 }}>
        ✚ {j.lesaoNome} · volta em {j.lesaoDias} dia(s)
      </h3>
      {meuJogador && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            className="btn"
            disabled={!t.pode}
            title={t.pode ? '' : t.motivo}
            onClick={() => agir(jogo.tratarLesao(j.id))}
          >
            Tratamento intensivo ({dinheiro(t.custo)}, −{t.dias} dia{t.dias > 1 ? 's' : ''})
          </button>
          {jogo.podeVoltarAntes(j) && (
            <button className="btn" onClick={() => agir(jogo.voltarAntes(j.id))}>
              Liberar antes da alta (risco de recaída)
            </button>
          )}
          {!t.pode && !aviso && <span className="mudo">{t.motivo}</span>}
        </div>
      )}
      {aviso && <p style={{ margin: '8px 0 0' }}>{aviso}</p>}
    </div>
  );
}

/** Número de 1 a 99 com a cor da faixa (mesma escala da nota geral). */
function Nota({ v, grande = false }: { v: number; grande?: boolean }) {
  return <span className={`nota ${faixaNota(v)}${grande ? ' grande-nota' : ''}`}>{v}</span>;
}

function LinhaAtributo({ nome, v }: { nome: string; v: number }) {
  return (
    <div className="linha-atr">
      <span>{nome}</span>
      <span className="barra-atr">
        <i className={faixaNota(v)} style={{ width: `${v}%` }} />
      </span>
      <Nota v={v} />
    </div>
  );
}

export type AbaFicha = 'treino' | 'atributos' | 'mentalidade' | 'perfil' | 'contrato' | 'carreira';

/** A ficha completa: numa gaveta por cima da tela ou, com `fixa`, ao lado da lista do elenco. */
export function GavetaJogador({
  jogo,
  jogador: j,
  aoFechar,
  aoMudar,
  fixa = false,
  abaInicial = 'atributos',
}: {
  jogo: Jogo;
  jogador: Jogador;
  aoFechar: () => void;
  aoMudar: () => void;
  fixa?: boolean;
  abaInicial?: AbaFicha;
}) {
  const [aba, setAba] = useState<AbaFicha>(abaInicial);
  const meu = jogo.clubeDoGestor();
  const clube = j.clubeId ? jogo.clube(j.clubeId) : null;
  const ler = (a: AtributoJogo) => Math.round(jogo.atributoVisto(j, a));
  const geral = jogo.overallVisto(j);
  const categorias = categoriasDa(j.posicao).map((c) => ({ c, nota: notaCategoria(c, ler) }));

  const melhoresPos = POSICOES.filter((p) => familiaridade(j, p) >= 50)
    .map((p) => ({
      p,
      o: jogo.overallVisto(j, p),
    }))
    .sort((a, b) => b.o - a.o);
  const aproximado = !jogo.conheceBem(j);

  const ABAS: [AbaFicha, string][] = [
    ['atributos', 'Atributos'],
    ['mentalidade', 'Mentalidade'],
    ['perfil', 'Estilo'],
    ...(meu && j.clubeId === meu.id && jogo.estado.jogadores[j.id]
      ? [['treino', 'Treino'] as [AbaFicha, string]]
      : []),
    ['contrato', meu ? 'Contrato e negociação' : 'Contrato'],
    ['carreira', 'Carreira'],
  ];

  return (
    <aside className={fixa ? 'ficha fixa' : 'gaveta ficha'} aria-label={`Ficha de ${j.nome}`}>
      {!fixa && (
        <div className="barra-fechar">
          <button className="btn" onClick={aoFechar} title="Fechar (Esc)">
            ‹ Voltar
          </button>
          <span className="mudo">Esc fecha</span>
          <button className="btn" onClick={aoFechar} aria-label="Fechar ficha">
            ✕
          </button>
        </div>
      )}
      <header className="ficha-topo">
        <div className="ficha-foto">
          <FotoJogador jogo={jogo} j={j} tamanho={132} />
        </div>
        <div className="ficha-id">
          <h1>{j.nome}</h1>
          <p className="mudo">
            {NOME_POSICAO[j.posicao]} · {jogo.idade(j)} anos · {j.nacionalidade}
          </p>
          <p className="mudo">
            {j.altura} cm · {j.peso} kg · pé{' '}
            {j.pe === 'D' ? 'direito' : j.pe === 'E' ? 'esquerdo' : 'ambidestro'}
          </p>
          <div className="ficha-clube">
            {clube ? (
              <NomeClube clube={clube} tamanho={22} />
            ) : (
              <span className="mudo">Sem clube</span>
            )}
          </div>
        </div>
        <div className="ficha-geral">
          <span className="rotulo">Geral</span>
          <Nota v={geral} grande />
          <span className="sigla-pos">{j.posicao}</span>
          <GanhoGeral jogo={jogo} j={j} detalhe />
          {aproximado && <span className="mudo pequeno">aprox.</span>}
        </div>
      </header>
      <div className="ficha-resumo">
        <div>
          <span className="rotulo">Potencial</span>
          <strong>
            {j.potEstimado[0]}–{j.potEstimado[1]}
          </strong>
        </div>
        <div>
          <span className="rotulo">Valor</span>
          <strong>
            {j.clubeId
              ? dinheiro(jogo.conheceBem(j) ? jogo.mercado.valor(j) : jogo.mercado.valorVisto(j))
              : '—'}
          </strong>
        </div>
        <div>
          <span className="rotulo">Salário mensal</span>
          <strong>{j.contrato ? dinheiro(j.contrato.salario) : '—'}</strong>
        </div>
        <div>
          <span className="rotulo">Energia</span>
          <BarraEnergia v={j.condicao} />
        </div>
        {j.ritmo !== undefined && meu && j.clubeId === meu.id && (
          <div>
            <span className="rotulo">Ritmo de jogo</span>
            <BarraEnergia tipo="ritmo" v={j.ritmo} />
          </div>
        )}
        <div>
          <span className="rotulo">Moral</span>
          <strong>{Math.round(j.moral)}</strong>
        </div>
      </div>
      <div className="ficha-categorias">
        {categorias.map(({ c, nota }) => (
          <div key={c.id} className="categoria">
            <span className="rotulo">{c.nome}</span>
            <Nota v={nota} />
          </div>
        ))}
      </div>
      {j.lesaoDias > 0 && <DepartamentoMedico jogo={jogo} j={j} aoMudar={aoMudar} />}
      {meu && aba !== 'contrato' && (
        <div className="ficha-atalhos">
          <button className="btn primario" onClick={() => setAba('contrato')}>
            <Icone nome="contrato" />{' '}
            {j.clubeId === meu.id ? 'Renovar, vender ou emprestar' : 'Negociar'}
          </button>
          {j.clubeId !== meu.id && (
            <button
              className="btn"
              onClick={() => {
                jogo.mercado.alternarObservado(j.id);
                aoMudar();
              }}
            >
              <Icone nome="observados" />{' '}
              {jogo.mercado.observado(j.id) ? 'Em observação' : 'Observar'}
            </button>
          )}
        </div>
      )}
      <nav className="ficha-abas" role="tablist">
        {ABAS.map(([id, rotulo]) => (
          <button key={id} role="tab" aria-selected={aba === id} onClick={() => setAba(id)}>
            {rotulo}
          </button>
        ))}
      </nav>
      {aba === 'atributos' && (
        <>
          <SeletorPlano jogo={jogo} j={j} aoMudar={aoMudar} />
          <div className="grade-categorias">
            {categorias.map(({ c, nota }) => (
              <section key={c.id} className="cartao-categoria">
                <header>
                  <span>{c.nome}</span>
                  <Nota v={nota} />
                </header>
                {Object.keys(c.pesos)
                  .sort(
                    (a, b) => (c.pesos[b as AtributoJogo] ?? 0) - (c.pesos[a as AtributoJogo] ?? 0),
                  )
                  .map((a) => (
                    <LinhaAtributo key={a} nome={N[a]} v={ler(a as AtributoJogo)} />
                  ))}
              </section>
            ))}
          </div>
          {aproximado && (
            <p className="aviso">
              Avaliação do olheiro: números de jogadores de outros clubes podem ter erro de até{' '}
              {Math.round((9 * jogo.estado.modo.neblina) / 5)} ponto(s) no modo{' '}
              {jogo.estado.modo.nome}.
            </p>
          )}
          <h3>Rende melhor como</h3>
          <div className="posicoes-geral">
            {melhoresPos.map((x) => (
              <span key={x.p} className="pos-geral">
                <b>{x.p}</b>
                <Nota v={x.o} />
              </span>
            ))}
          </div>
        </>
      )}
      {aba === 'treino' && <TreinoJogador jogo={jogo} j={j} aoMudar={aoMudar} />}
      {aba === 'mentalidade' && (
        <section className="cartao-categoria largo">
          {MENTALIDADE.map((a) => (
            <LinhaAtributo key={a} nome={N[a]} v={ler(a)} />
          ))}
          <LinhaAtributo nome="Agilidade" v={ler('agilidade')} />
          <LinhaAtributo nome="Coordenação" v={ler('coordenacao')} />
        </section>
      )}
      {aba === 'perfil' && (
        <>
          {j.comoJoga && (
            <>
              <h3>Como joga</h3>
              <p className="como-joga">
                {j.comoJoga}
                {j.estiloDeduzido && (
                  <span className="mudo"> (dedução pelo físico, sem descrição pública)</span>
                )}
              </p>
            </>
          )}
          {j.fortes?.length || j.fracos?.length ? (
            <p>
              {j.fortes?.length ? (
                <span className="pos">Forte em {j.fortes.map(nomeAtr).join(', ')}. </span>
              ) : null}
              {j.fracos?.length ? (
                <span className="neg">Fraco em {j.fracos.map(nomeAtr).join(', ')}.</span>
              ) : null}
            </p>
          ) : null}
          <h3>Estilo de jogo</h3>
          <p className="mudo" style={{ margin: '0 0 6px', fontSize: 14 }}>
            {j.estiloReal
              ? 'Baseado em descrições públicas de como ele joga.'
              : 'Estimado pelo olheiro a partir dos atributos.'}{' '}
            Cada estilo dá um bônus pequeno no gesto dele. O geral continua pesando mais.
          </p>
          {j.caracteristicas.length === 0 && <p className="mudo">Sem característica marcante.</p>}
          {j.caracteristicas.map((c) => (
            <FichaEstilo key={c} c={c} />
          ))}
          <EtiquetasJogador j={{ ...j, caracteristicas: [] }} />
        </>
      )}
      {aba === 'contrato' && (
        <>
          <p>
            {j.contrato
              ? `${dinheiro(j.contrato.salario)}/mês até o fim de ${j.contrato.fim}`
              : 'Sem contrato'}
          </p>
          {meu && (
            <NegociacaoJogador key={j.id + (j.clubeId ?? '')} jogo={jogo} j={j} aoMudar={aoMudar} />
          )}
        </>
      )}
      {aba === 'carreira' && (
        <table>
          <thead>
            <tr>
              <th>Temporada</th>
              <th>Clube</th>
              <th className="n">Geral</th>
              <th className="n">J</th>
              <th className="n">Gols</th>
              <th className="n">Assist.</th>
              <th className="n">Nota</th>
            </tr>
          </thead>
          <tbody>
            {[
              ...j.historico,
              { temporada: jogo.estado.temporada, clubeId: j.clubeId, ...j.temporada, geral },
            ]
              .filter((h) => h.jogos > 0)
              .reverse()
              .map((h, i, l) => (
                <tr key={h.temporada}>
                  <td>{h.temporada}</td>
                  <td>{h.clubeId ? jogo.estado.clubes[h.clubeId]?.nomeCurto : '—'}</td>
                  <td className="n">
                    {h.geral ?? '—'}
                    {h.geral && l[i + 1]?.geral && h.geral !== l[i + 1].geral ? (
                      <span className={`ganho ${h.geral > l[i + 1].geral! ? 'pos' : 'neg'}`}>
                        {h.geral > l[i + 1].geral! ? '▲' : '▼'}
                        {Math.abs(h.geral - l[i + 1].geral!)}
                      </span>
                    ) : null}
                  </td>
                  <td className="n">{h.jogos}</td>
                  <td className="n">{h.gols}</td>
                  <td className="n">{h.assistencias}</td>
                  <td className="n">{(h.notaSoma / h.jogos).toFixed(2)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      )}
    </aside>
  );
}

const ICONE: Partial<Record<EventoPartida['tipo'], string>> = {
  gol: '⚽',
  amarelo: '🟨',
  vermelho: '🟥',
  lesao: '✚',
  substituicao: '⇄',
  penalti: '◎',
  defesa: '🧤',
  intervalo: '⏸',
  fim: '⏹',
};

function textoEvento(jogo: Jogo, e: EventoPartida): string | null {
  const nome = (id?: string) => (id ? (jogo.estado.jogadores[id]?.apelido ?? 'jogador') : '');

  if (e.penalti && e.tipo !== 'gol') {
    return e.tipo === 'defesa'
      ? `${nome(e.jogadorId)} defende o pênalti de ${nome(e.outroId)}`
      : `${nome(e.jogadorId)} perde o pênalti`;
  }

  switch (e.tipo) {
    case 'gol':
      return `GOL!${e.penalti ? ' De pênalti,' : ''} ${nome(e.jogadorId)}${
        e.outroId ? ` (assistência de ${nome(e.outroId)})` : ''
      }`;
    case 'amarelo':
      return `Cartão amarelo para ${nome(e.jogadorId)}`;
    case 'vermelho':
      return `Expulso: ${nome(e.jogadorId)}`;
    case 'lesao':
      return `${nome(e.jogadorId)} se machuca`;
    case 'substituicao':
      return `Entra ${nome(e.jogadorId)}, sai ${nome(e.outroId)}`;
    case 'penalti':
      return `Pênalti! ${nome(e.jogadorId)} vai para a cobrança`;
    case 'defesa':
      return (e.xg ?? 0) >= 0.12
        ? `Grande defesa de ${nome(e.jogadorId)} em chute de ${nome(e.outroId)}`
        : null;
    case 'fora':
      return (e.xg ?? 0) >= 0.16 ? `${nome(e.jogadorId)} perde chance clara` : null;
    case 'intervalo':
      return 'Fim do primeiro tempo';
    case 'fim':
      return 'Fim de jogo';
    default:
      return null;
  }
}

export function JanelaPartida({
  jogo,
  partida: p,
  aoFechar,
}: {
  jogo: Jogo;
  partida: Partida;
  aoFechar: () => void;
}) {
  const m = jogo.clube(p.mandanteId);
  const v = jogo.clube(p.visitanteId);
  const [gm, gv] = p.placar ?? [0, 0];
  const [em, ev] = p.estat ?? [];

  const gestor = jogo.estado.gestor.clubeId;
  const jogou = p.mandanteId === gestor || p.visitanteId === gestor;

  const analise =
    jogou && em && ev && p.taticaGestor
      ? taticaNoJogo(
          p.taticaGestor,
          p.mandanteId === gestor ? em : ev,
          p.mandanteId === gestor ? ev : em,
        )
      : [];
  const lances = (p.eventos ?? []).map((e) => ({ e, t: textoEvento(jogo, e) })).filter((x) => x.t);
  const notas = p.notas ? Object.entries(p.notas) : [];
  const meuLado = p.mandanteId === jogo.estado.gestor.clubeId ? 0 : 1;

  const ladoDe = (id: string) =>
    p.escalacoes?.[0].includes(id)
      ? 0
      : p.escalacoes?.[1].includes(id)
        ? 1
        : jogo.estado.jogadores[id]?.clubeId === p.mandanteId
          ? 0
          : 1;

  const linhasStat: [string, number, number, (n: number) => string][] =
    em && ev
      ? [
          ['Posse de bola', em.posse, ev.posse, (n) => `${n}%`],
          ['Finalizações', em.finalizacoes, ev.finalizacoes, String],
          ['No alvo', em.noAlvo, ev.noAlvo, String],
          ['Gols esperados (xG)', em.xg, ev.xg, (n) => n.toFixed(2)],
          ['Escanteios', em.escanteios, ev.escanteios, String],
          ['Faltas', em.faltas, ev.faltas, String],
          ['Cartões amarelos', em.amarelos, ev.amarelos, String],
          ...(em.roubadasNoAtaque !== undefined && ev.roubadasNoAtaque !== undefined
            ? ([
                ['Roubadas perto do gol', em.roubadasNoAtaque, ev.roubadasNoAtaque, String],
                ['Saídas na cara do gol', em.nasCostas ?? 0, ev.nasCostas ?? 0, String],
              ] as [string, number, number, (n: number) => string][])
            : []),
          ['Passes certos', em.passesCertos, ev.passesCertos, String],
        ]
      : [];

  return (
    <Janela aoFechar={aoFechar}>
      <p className="mudo" style={{ margin: 0 }}>
        {jogo.copas.nome(p.competicaoId)} · {p.fase ?? `rodada ${p.rodada}`} · {formatarData(p.dia)}
        {p.publico ? ` · público ${p.publico.toLocaleString('pt-BR')}` : ''}
        {p.arbitro ? ` · árbitro ${p.arbitro}` : ''}
      </p>
      <div className="marcador">
        <div className="time dir">
          <span>{m.nome}</span>
          <Escudo48 jogo={jogo} id={m.id} />
        </div>
        <div className="gols lampadas num">
          {gm} : {gv}
          {p.penaltis && (
            <small className="penaltis">
              pên. {p.penaltis[0]} : {p.penaltis[1]}
            </small>
          )}
        </div>
        <div className="time">
          <Escudo48 jogo={jogo} id={v.id} />
          <span>{v.nome}</span>
        </div>
      </div>
      {p.melhorId && jogo.estado.jogadores[p.melhorId] && (
        <div className="melhor-campo">
          <FotoJogador jogo={jogo} j={jogo.estado.jogadores[p.melhorId]} tamanho={44} />
          <div>
            <small>Melhor em campo</small>
            <strong>{jogo.estado.jogadores[p.melhorId].nome}</strong>
            <span className="mudo"> · nota {p.notas?.[p.melhorId]?.toFixed(1)}</span>
          </div>
        </div>
      )}
      {analise.length > 0 && (
        <div className="tatica-no-jogo">
          <strong>Sua tática no jogo</strong>
          {analise.map((x) => (
            <p key={x}>{x}</p>
          ))}
        </div>
      )}
      <div className="grade grade-2">
        <div>
          <h2>Gols</h2>
          {(p.gols ?? []).length === 0 && <p className="mudo">Sem gols.</p>}
          {(p.gols ?? []).map((g, i) => (
            <div key={i} className="lance">
              <span className="min">{g.minuto}'</span>
              <span>
                {jogo.estado.jogadores[g.jogadorId]?.nome ?? '—'}{' '}
                <span className="mudo">
                  ({jogo.clube(g.clubeId).nomeCurto}
                  {g.tipo === 'penalti'
                    ? ', pênalti'
                    : g.tipo === 'cabeca'
                      ? ', de cabeça'
                      : g.tipo === 'falta'
                        ? ', de falta'
                        : ''}
                  )
                </span>
              </span>
            </div>
          ))}
          {linhasStat.length > 0 && <h2 style={{ marginTop: 18 }}>Estatísticas</h2>}
          <div className="comparativo">
            {linhasStat.map(([rot, a, b, f]) => (
              <Comparacao key={rot} rotulo={rot} a={a} b={b} formato={f} />
            ))}
          </div>
        </div>
        <div>
          {lances.length > 0 && (
            <>
              <h2>Lances</h2>
              <div className="lances">
                {lances.map(({ e, t }, i) => (
                  <div key={i} className="lance">
                    <span className="min">
                      {e.tipo === 'intervalo' || e.tipo === 'fim' ? '' : `${e.min}'`}
                    </span>
                    <span className={e.tipo === 'gol' ? (e.lado === meuLado ? 'pos' : 'neg') : ''}>
                      {ICONE[e.tipo] ?? ''} {t}{' '}
                      <span className="mudo">
                        {e.tipo !== 'intervalo' && e.tipo !== 'fim'
                          ? `· ${e.lado === 0 ? m.nomeCurto : v.nomeCurto}`
                          : ''}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
          {notas.length > 0 && (
            <>
              <h2 style={{ marginTop: 18 }}>Notas do seu time</h2>
              <table>
                <tbody>
                  {notas
                    .filter(([id]) => ladoDe(id) === meuLado)
                    .sort((a, b) => b[1] - a[1])
                    .map(([id, n]) => (
                      <tr key={id}>
                        <td>{jogo.estado.jogadores[id]?.nome ?? '—'}</td>
                        <td className={`n ${n >= 7.5 ? 'pos' : n < 6 ? 'neg' : ''}`}>
                          {n.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>
    </Janela>
  );
}

function Escudo48({ jogo, id }: { jogo: Jogo; id: string }) {
  return <Escudo clube={jogo.clube(id)} tamanho={44} />;
}

function Comparacao({
  rotulo,
  a,
  b,
  formato,
}: {
  rotulo: string;
  a: number;
  b: number;
  formato: (n: number) => string;
}) {
  const total = a + b || 1;

  return (
    <>
      <span className="rot">{rotulo}</span>
      <span className="num">{formato(a)}</span>
      <span className="dupla" style={{ gridColumn: 'auto' }}>
        <span style={{ width: `${(a / total) * 100}%` }} />
        <span style={{ width: `${(b / total) * 100}%` }} />
      </span>
      <span className="num" style={{ textAlign: 'right' }}>
        {formato(b)}
      </span>
    </>
  );
}

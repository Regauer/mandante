/** Onde fica cada coisa: seis áreas no menu, abas visíveis no topo da área e busca geral (Ctrl+K). */
import { useEffect, useMemo, useRef, useState } from 'react';
import { chamaAtencao } from '../aplicacao/conselhos';
import type { Jogo } from '../aplicacao/jogo';
import type { Jogador } from '../nucleo/entidades/tipos';
import { Escudo } from './componentes';
import { FotoJogador } from './foto';
import { Icone } from './icones';

export type Secao =
  | 'painel'
  | 'caixa'
  | 'noticias'
  | 'tatica'
  | 'elenco'
  | 'treino'
  | 'base'
  | 'partidas'
  | 'tabela'
  | 'mercado'
  | 'observados'
  | 'negociacoes'
  | 'emprestimos'
  | 'transferencias'
  | 'diretoria'
  | 'comissao'
  | 'financas'
  | 'gestor'
  | 'historico'
  | 'rapido'
  | 'selecao'
  | 'convocacao'
  | 'selecao-tatica'
  | 'selecao-torneios';

export interface Area {
  id: string;
  rotulo: string;
  resumo: string;
  itens: { id: Secao; rotulo: string; dica: string }[];
}

export const AREAS: Area[] = [
  {
    id: 'inicio',
    rotulo: 'Início',
    resumo: 'Painel e notificações',
    itens: [
      { id: 'painel', rotulo: 'Painel', dica: 'Próximo jogo, desafios e alertas' },
      { id: 'caixa', rotulo: 'Notificações', dica: 'Recados, ofertas, conselhos e o jornal' },
    ],
  },
  {
    id: 'time',
    rotulo: 'Meu time',
    resumo: 'Escalação e contratos',
    itens: [
      { id: 'tatica', rotulo: 'Escalação e tática', dica: 'Formação, titulares e estilo de jogo' },
      { id: 'elenco', rotulo: 'Jogadores e contratos', dica: 'Salários, renovação e venda' },
      { id: 'treino', rotulo: 'Treino', dica: 'Ensinar posição ou característica' },
      { id: 'base', rotulo: 'Categorias de base', dica: 'Garotos para promover' },
    ],
  },
  {
    id: 'mercado',
    rotulo: 'Mercado',
    resumo: 'Contratar, vender e emprestar',
    itens: [
      { id: 'mercado', rotulo: 'Procurar jogador', dica: 'Achados dos olheiros e pesquisa' },
      { id: 'observados', rotulo: 'Observação', dica: 'Quem você marcou com estrela' },
      { id: 'negociacoes', rotulo: 'Negociações', dica: 'Acordos e propostas abertas' },
      { id: 'emprestimos', rotulo: 'Empréstimos', dica: 'Pedir e ceder jogadores' },
      { id: 'transferencias', rotulo: 'Transferências', dica: 'Quem foi para onde' },
    ],
  },
  {
    id: 'jogos',
    rotulo: 'Competições',
    resumo: 'Calendário e tabelas',
    itens: [
      { id: 'partidas', rotulo: 'Calendário', dica: 'Jogos passados e futuros' },
      { id: 'tabela', rotulo: 'Classificação', dica: 'Tabelas, chaves e artilharia' },
    ],
  },
  {
    id: 'selecao',
    rotulo: 'Seleção',
    resumo: 'Convites e convocação',
    itens: [
      { id: 'selecao', rotulo: 'Visão geral', dica: 'Convites, contrato e próximos jogos' },
      { id: 'convocacao', rotulo: 'Convocação', dica: 'Quem você chama' },
      { id: 'selecao-tatica', rotulo: 'Escalação e tática', dica: 'Como a seleção joga' },
      {
        id: 'selecao-torneios',
        rotulo: 'Torneios e ranking',
        dica: 'Copa, continentais, eliminatórias e ranking',
      },
    ],
  },
  {
    id: 'clube',
    rotulo: 'Clube',
    resumo: 'Diretoria e dinheiro',
    itens: [
      { id: 'diretoria', rotulo: 'Diretoria', dica: 'Metas, verba e estrutura' },
      { id: 'comissao', rotulo: 'Comissão técnica', dica: 'Quem trabalha com você' },
      { id: 'financas', rotulo: 'Finanças', dica: 'Receitas, gastos e dívidas' },
    ],
  },
  {
    id: 'voce',
    rotulo: 'Você',
    resumo: 'Metas, desafios e troféus',
    itens: [
      {
        id: 'gestor',
        rotulo: 'Metas e desafios',
        dica: 'Metas da temporada, desafios do mês e talentos',
      },
      { id: 'historico', rotulo: 'Troféus e recordes', dica: 'Sua história e as conquistas' },
    ],
  },
  {
    id: 'rapido',
    rotulo: 'Jogo rápido',
    resumo: 'Amistoso e copa',
    itens: [{ id: 'rapido', rotulo: 'Jogo rápido', dica: 'Amistoso e copa relâmpago' }],
  },
];

/** A área da seleção só aparece depois de um convite. */
export const areaAberta = (jogo: Jogo, id: string) =>
  id !== 'selecao' || jogo.selecoes.carreira.aberta;
export const areaDe = (s: Secao) => AREAS.find((a) => a.itens.some((i) => i.id === s)) ?? AREAS[0];

/** Quantas coisas pedem atenção em cada tela. */
export function pendencias(jogo: Jogo): Partial<Record<Secao, number>> {
  const e = jogo.estado,
    gid = e.gestor.clubeId;
  if (!gid) return {};

  return {
    selecao: jogo.selecoes.carreira.st.convites.length,
    mercado: jogo.olheiros.novos(),
    caixa: e.caixa.filter((m) => chamaAtencao(m, e.dia)).length,
    base: jogo.base().length,
    negociacoes:
      (e.propostas?.length ?? 0) + (e.acordos ?? []).filter((a) => a.expira >= e.dia).length,
    gestor: Math.max(0, jogo.vivencia.nivel().pontos),
    observados: 0,
  };
}

export function AbasDaArea({
  secao,
  aoIr,
  conta,
}: {
  secao: Secao;
  aoIr: (s: Secao) => void;
  conta: Partial<Record<Secao, number>>;
}) {
  const a = areaDe(secao);
  if (a.itens.length < 2) return null;

  return (
    <div className="abas-area" role="tablist" aria-label={a.rotulo}>
      {a.itens.map((i) => (
        <button
          key={i.id}
          role="tab"
          aria-selected={i.id === secao}
          title={i.dica}
          onClick={() => aoIr(i.id)}
        >
          <Icone nome={i.id} />
          <span>{i.rotulo}</span>
          {!!conta[i.id] && <b className="contador">{conta[i.id]}</b>}
        </button>
      ))}
    </div>
  );
}

const simples = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Palavras que o usuário pode digitar para achar uma função. */
const FUNCOES: { secao: Secao; nome: string; termos: string }[] = [
  {
    secao: 'tatica',
    nome: 'Mudar a formação',
    termos: 'formacao esquema 442 433 titular escalar banco',
  },
  {
    secao: 'elenco',
    nome: 'Renovar contrato',
    termos: 'renovar contrato salario multa rescisoria',
  },
  {
    secao: 'elenco',
    nome: 'Colocar jogador à venda',
    termos: 'vender venda lista dispensar rescindir',
  },
  {
    secao: 'caixa',
    nome: 'Ver ofertas e recados',
    termos: 'notificacao mensagem recado oferta proposta conselho caixa',
  },
  { secao: 'noticias', nome: 'Ler o jornal', termos: 'noticia jornal rumor imprensa rodada lesao' },
  {
    secao: 'treino',
    nome: 'Treinar nova posição',
    termos: 'treino treinar aprender posicao funcao caracteristica estilo ct',
  },
  {
    secao: 'emprestimos',
    nome: 'Pedir ou ceder emprestado',
    termos: 'emprestimo emprestar emprestado',
  },
  { secao: 'mercado', nome: 'Olheiros', termos: 'olheiro observador indicacao achados' },
  {
    secao: 'mercado',
    nome: 'Contratar jogador',
    termos: 'comprar contratar reforco proposta livre',
  },
  {
    secao: 'diretoria',
    nome: 'Pedir mais verba',
    termos: 'verba orcamento dinheiro pedir estrutura ct estadio',
  },
  {
    secao: 'comissao',
    nome: 'Contratar comissão técnica',
    termos: 'comissao auxiliar preparador medico treinador estrelas dirigente staff',
  },
  {
    secao: 'financas',
    nome: 'Ver dívidas e pagar',
    termos: 'divida pagar juros folha receita injetar',
  },
  {
    secao: 'gestor',
    nome: 'Usar pontos de talento',
    termos: 'talento nivel xp pontos habilidade desafio meta objetivo temporada',
  },
  {
    secao: 'tabela',
    nome: 'Ver artilheiros',
    termos: 'artilheiro gols assistencia chave copa libertadores',
  },
  {
    secao: 'selecao',
    nome: 'Treinar uma seleção',
    termos: 'selecao nacional convite copa do mundo treinar federacao',
  },
  {
    secao: 'convocacao',
    nome: 'Convocar jogadores',
    termos: 'convocar convocacao lista selecao chamar',
  },
  {
    secao: 'selecao-torneios',
    nome: 'Copa, eliminatórias e ranking',
    termos: 'copa mundo america eurocopa eliminatorias ranking selecoes',
  },
  {
    secao: 'rapido',
    nome: 'Jogar um amistoso',
    termos: 'amistoso copa relampago jogar rapido diversao',
  },
  {
    secao: 'historico',
    nome: 'Ver conquistas e troféus',
    termos: 'conquista trofeu recorde titulo premio campeoes',
  },
];

export function Busca({
  jogo,
  aoIr,
  aoJogador,
  aoFechar,
}: {
  jogo: Jogo;
  aoIr: (s: Secao) => void;
  aoJogador: (j: Jogador) => void;
  aoFechar: () => void;
}) {
  const [t, setT] = useState('');
  const [pos, setPos] = useState(0);
  const lista = useRef<HTMLDivElement>(null);

  const achados = useMemo(() => {
    const q = simples(t.trim());
    const telas = AREAS.filter((a) => areaAberta(jogo, a.id)).flatMap((a) =>
      a.itens.map((i) => ({
        chave: `t${i.id}`,
        tipo: a.rotulo,
        nome: i.rotulo,
        info: i.dica,
        icone: <Icone nome={i.id} tamanho={24} />,
        agir: () => aoIr(i.id),
        texto: simples(`${i.rotulo} ${i.dica}`),
      })),
    );
    const funcoes = FUNCOES.filter((f) => areaAberta(jogo, areaDe(f.secao).id)).map((f) => ({
      chave: `f${f.nome}`,
      tipo: 'Função',
      nome: f.nome,
      info: `Em ${areaDe(f.secao).rotulo}`,
      icone: <Icone nome={f.secao} tamanho={24} />,
      agir: () => aoIr(f.secao),
      texto: `${simples(f.nome)} ${f.termos}`,
    }));
    if (!q) return [...funcoes.slice(0, 5), ...telas].slice(0, 12);
    const palavras = q.split(/\s+/);
    const bate = (s: string) => palavras.every((p) => s.includes(p));
    const jogadores =
      q.length < 2
        ? []
        : Object.values(jogo.estado.jogadores)
            .filter((j) => bate(simples(`${j.nome} ${j.apelido}`)))
            .map((j) => ({
              j,
              o: jogo.overallVisto(j) + (j.clubeId === jogo.estado.gestor.clubeId ? 100 : 0),
            }))
            .sort((a, b) => b.o - a.o)
            .slice(0, 8)
            .map(({ j }) => ({
              chave: j.id,
              tipo: 'Jogador',
              nome: j.apelido,
              info: `${j.posicao}, ${jogo.idade(j)} anos, ${
                j.clubeId ? jogo.clube(j.clubeId).nomeCurto : 'sem clube'
              }`,
              icone: j.clubeId ? (
                <FotoJogador jogo={jogo} j={j} tamanho={34} />
              ) : (
                <Escudo clube={jogo.clubeDoGestor()!} tamanho={26} />
              ),
              agir: () => aoJogador(j),
              texto: '',
            }));
    return [
      ...funcoes.filter((x) => bate(x.texto)).slice(0, 4),
      ...telas.filter((x) => bate(x.texto)).slice(0, 5),
      ...jogadores,
    ];
  }, [t, jogo]);
  useEffect(() => setPos(0), [t]);

  useEffect(() => {
    lista.current?.children[pos]?.scrollIntoView({ block: 'nearest' });
  }, [pos]);

  const ir = (i: number) => {
    const x = achados[i];
    if (x) {
      x.agir();
      aoFechar();
    }
  };

  return (
    <div
      className="veu busca-veu"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) aoFechar();
      }}
    >
      <div className="busca" role="dialog" aria-modal="true" aria-label="Buscar no jogo">
        <label className="busca-campo">
          <Icone nome="buscar" tamanho={22} />
          <input
            autoFocus
            value={t}
            onChange={(e) => setT(e.target.value)}
            placeholder="Jogador, tela ou o que você quer fazer"
            aria-label="Buscar"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setPos((p) => Math.min(achados.length - 1, p + 1));
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setPos((p) => Math.max(0, p - 1));
              }
              if (e.key === 'Enter') ir(pos);
              if (e.key === 'Escape') {
                e.stopPropagation();
                aoFechar();
              }
            }}
          />
          <kbd>Esc</kbd>
        </label>
        <div className="busca-lista" ref={lista}>
          {achados.map((x, i) => (
            <button
              key={x.chave}
              className={i === pos ? 'ativo' : ''}
              onMouseMove={() => setPos(i)}
              onClick={() => ir(i)}
            >
              <span className="busca-icone">{x.icone}</span>
              <span>
                <strong>{x.nome}</strong>
                <small>{x.info}</small>
              </span>
              <em>{x.tipo}</em>
            </button>
          ))}
          {achados.length === 0 && (
            <p className="mudo" style={{ padding: 16 }}>
              Nada encontrado para “{t}”. Tente o sobrenome ou uma palavra como “renovar”.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

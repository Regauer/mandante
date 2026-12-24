import { CampoDinheiro } from './campo-dinheiro';
import { useMemo, useState } from 'react';
import { dinheiro } from '../aplicacao/jogo';
import { CARACTERISTICAS, type Caracteristica } from '../nucleo/entidades/caracteristicas';
import { POSICOES, type Jogador, type Posicao } from '../nucleo/entidades/tipos';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { colunasJogador, Escudo, NomeClube, Segmentado, TabelaOrdenavel } from './componentes';
import { CartaoJogador, Dificuldade, notaMedia } from './cartao-jogador';
import { REGRAS_MERCADO } from '../aplicacao/transferencias';
import { EmprestimosTela } from './emprestimos';
import { Icone } from './icones';
import { PainelOlheiros } from './olheiros';
import type { PropsTela } from './telas';

export type AbaMercado = 'procurar' | 'observados' | 'negociacoes' | 'emprestimos' | 'noticias';
type Situacao = 'todos' | 'livres' | 'comClube' | 'acabando';

interface Filtros {
  nome: string;
  pos: Posicao | 'todas';
  situacao: Situacao;
  idadeMin: number;
  idadeMax: number;
  geralMin: number;
  geralMax: number;
  potMin: number;
  clube: string;
  valorMin: number;
  valorMax: number;
  salarioMax: number;
  estilo: Caracteristica | 'todos';
  pe: 'todos' | 'D' | 'E';
  alturaMin: number;
  divisao: string;
  difMax: number;
}

const FILTROS_PADRAO: Filtros = {
  nome: '',
  pos: 'todas',
  situacao: 'todos',
  idadeMin: 15,
  idadeMax: 40,
  geralMin: 0,
  geralMax: 0,
  potMin: 0,
  clube: '',
  valorMin: 0,
  valorMax: 0,
  salarioMax: 0,
  estilo: 'todos',
  pe: 'todos',
  alturaMin: 0,
  divisao: 'todas',
  difMax: 0,
};

type Ordem = 'geral' | 'potencial' | 'media' | 'valor' | 'salario' | 'idade' | 'nome';

const TITULOS: Record<AbaMercado, string> = {
  procurar: 'Procurar jogador',
  observados: 'Em observação',
  negociacoes: 'Negociações abertas',
  emprestimos: 'Empréstimos',
  noticias: 'Quem foi para onde',
};

const ORDENS: [Ordem, string][] = [
  ['geral', 'Geral'],
  ['potencial', 'Potencial'],
  ['media', 'Nota média'],
  ['valor', 'Valor'],
  ['salario', 'Salário'],
  ['idade', 'Idade'],
  ['nome', 'Nome'],
];
const SALARIOS = [0, 20e3, 50e3, 100e3, 200e3, 400e3, 800e3];

export function MercadoTela({
  jogo,
  abrirJogador,
  atualizar,
  aba,
}: PropsTela & { aba: AbaMercado }) {
  const clube = jogo.clubeDoGestor()!;
  const m = jogo.mercado;
  const [f, setF] = useState<Filtros>(FILTROS_PADRAO);

  /** Sem pesquisa nem filtro, o mercado mostra só o que os olheiros acharam. */
  const pesquisando =
    f.nome.trim().length >= 2 ||
    (Object.keys(FILTROS_PADRAO) as (keyof Filtros)[]).some(
      (k) => k !== 'nome' && f[k] !== FILTROS_PADRAO[k],
    );
  const [maisFiltros, setMaisFiltros] = useState(false);
  const [vista, setVista] = useState<'cartoes' | 'lista'>('cartoes');
  const [limite, setLimite] = useState(48);
  const [ordem, setOrdem] = useState<Ordem>('geral');
  const [desc, setDesc] = useState(true);
  const muda = <K extends keyof Filtros>(k: K, v: Filtros[K]) => setF((x) => ({ ...x, [k]: v }));
  const janela = m.janelaAtual();
  const faltam = janela ? janela.fim - jogo.estado.dia : 99;

  const ativos = (Object.keys(FILTROS_PADRAO) as (keyof Filtros)[]).filter(
    (k) => !['nome', 'pos', 'situacao', 'difMax'].includes(k) && f[k] !== FILTROS_PADRAO[k],
  ).length;
  const proxima = m.proximaJanela();
  const folga = clube.financas.limiteFolha - folhaSalarial(jogo.elenco(clube.id));
  const observados = (jogo.estado.observados ?? [])
    .map((id) => jogo.estado.jogadores[id])
    .filter(Boolean);
  const acordos = (jogo.estado.acordos ?? []).filter((a) => a.expira >= jogo.estado.dia);
  const propostas = jogo.estado.propostas ?? [];

  // time digitado → id (nome curto ou completo, sem diferença de maiúsculas)
  const nomesClubes = useMemo(
    () =>
      Object.values(jogo.estado.clubes)
        .map((c) => c.nomeCurto)
        .sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [jogo],
  );

  const clubeFiltro = useMemo(() => {
    const t = f.clube.trim().toLowerCase();
    if (!t) return null;
    const c = Object.values(jogo.estado.clubes).find(
      (x) => x.nomeCurto.toLowerCase() === t || x.nome.toLowerCase() === t,
    );
    return c?.id ?? null;
  }, [jogo, f.clube]);

  const resultado = useMemo(() => {
    if (aba !== 'procurar' || !pesquisando) return [];
    const busca = f.nome.trim().toLowerCase();
    return Object.values(jogo.estado.jogadores)
      .filter((j) => {
        if (j.clubeId === clube.id) return false;
        if (
          busca &&
          !j.nome.toLowerCase().includes(busca) &&
          !j.apelido.toLowerCase().includes(busca)
        ) {
          return false;
        }
        if (
          f.pos !== 'todas' &&
          j.posicao !== f.pos &&
          !(j.secundarias[f.pos] && j.secundarias[f.pos]! >= 70)
        ) {
          return false;
        }
        if (f.situacao === 'livres' && j.clubeId) return false;
        if (f.situacao === 'comClube' && !j.clubeId) return false;
        if (f.situacao === 'acabando' && (!j.contrato || j.contrato.fim > jogo.estado.temporada)) {
          return false;
        }
        const idade = jogo.idade(j);
        if (idade < f.idadeMin || idade > f.idadeMax) return false;
        if (f.geralMin && jogo.overallVisto(j) < f.geralMin) return false;
        if (f.geralMax && jogo.overallVisto(j) > f.geralMax) return false;
        if (clubeFiltro && j.clubeId !== clubeFiltro) return false;
        if (f.potMin && j.potEstimado[1] < f.potMin) return false;
        if (f.estilo !== 'todos' && !j.caracteristicas.includes(f.estilo)) return false;
        if (f.pe !== 'todos' && j.pe !== f.pe && j.pe !== 'A') return false;
        if (f.alturaMin && j.altura < f.alturaMin) return false;
        if (f.divisao !== 'todas') {
          if (
            f.divisao === 'livre'
              ? j.clubeId !== null
              : !j.clubeId ||
                (f.divisao === 'serie-d' || f.divisao === 'seletiva'
                  ? jogo.estado.competicoes[jogo.clube(j.clubeId).divisaoId]?.grupo?.de !==
                    f.divisao
                  : jogo.clube(j.clubeId).divisaoId !== f.divisao)
          ) {
            return false;
          }
        }
        if (f.valorMax && j.clubeId && m.valorVisto(j) > f.valorMax) return false;
        if (f.valorMin && (!j.clubeId || m.valorVisto(j) < f.valorMin)) return false;
        if (f.salarioMax && m.salarioPedido(j) > f.salarioMax) return false;
        if (f.difMax && m.dificuldade(j).id > f.difMax) return false;
        return true;
      })
      .map((j) => ({ j, k: chaveOrdem(j) }))
      .sort((a, b) => {
        const x = a.k,
          y = b.k;
        const c =
          typeof x === 'string'
            ? (x as string).localeCompare(y as string, 'pt-BR')
            : (x as number) - (y as number);
        return desc ? -c : c;
      })
      .map((x) => x.j)
      .slice(0, 150);

    function chaveOrdem(j: Jogador): number | string {
      switch (ordem) {
        case 'potencial':
          return j.potEstimado[1];
        case 'media':
          return notaMedia(j) ?? (desc ? -1 : 99);
        case 'valor':
          return j.clubeId ? m.valorVisto(j) : 0;
        case 'salario':
          return m.salarioPedido(j);
        case 'idade':
          return jogo.idade(j);
        case 'nome':
          return j.apelido;
        default:
          return jogo.overallVisto(j);
      }
    }
  }, [jogo, f, aba, clube.id, m, ordem, desc, clubeFiltro, pesquisando]);

  const colunasMercado = (linhas: 'busca' | 'obs') =>
    colunasJogador(jogo, [
      {
        id: 'clube',
        rotulo: 'Clube',
        valor: (j: Jogador) => (j.clubeId ? jogo.clube(j.clubeId).nomeCurto : 'Livre'),
        render: (j: Jogador) =>
          j.clubeId ? (
            <NomeClube clube={jogo.clube(j.clubeId)} tamanho={24} curto />
          ) : (
            <span className="pos">Livre</span>
          ),
      },
      {
        id: 'valor',
        rotulo: 'Valor',
        valor: (j: Jogador) => (j.clubeId ? m.valorVisto(j) : 0),
        render: (j: Jogador) => (j.clubeId ? dinheiro(m.valorVisto(j)) : '—'),
        num: true,
        titulo: 'Valor de mercado estimado pelo seu olheiro',
      },
      {
        id: 'media',
        rotulo: 'Média',
        valor: (j: Jogador) => notaMedia(j) ?? 0,
        render: (j: Jogador) => {
          const n = notaMedia(j);
          return n === null ? '—' : n.toFixed(2);
        },
        num: true,
        titulo: 'Nota média nas partidas da temporada',
      },
      {
        id: 'pede',
        rotulo: 'Salário',
        valor: (j: Jogador) => m.salarioPedido(j),
        render: (j: Jogador) => dinheiro(m.salarioPedido(j)),
        num: true,
        titulo: 'Salário que ele pediria para vir',
      },
      {
        id: 'dificuldade',
        rotulo: 'Contratar',
        valor: (j: Jogador) => m.dificuldade(j).id,
        render: (j: Jogador) => <Dificuldade nivel={m.dificuldade(j)} />,
        titulo: 'Dificuldade de contratar para o tamanho do seu time',
      },
      {
        id: 'obs',
        rotulo: '',
        valor: (j: Jogador) => (m.observado(j.id) ? 1 : 0),
        render: (j: Jogador) => (
          <button
            className={`estrela ${m.observado(j.id) ? 'ativa' : ''}`}
            aria-label={m.observado(j.id) ? 'Deixar de observar' : 'Observar'}
            title={m.observado(j.id) ? 'Deixar de observar' : 'Observar'}
            onClick={(e) => {
              e.stopPropagation();
              m.alternarObservado(j.id);
              atualizar();
            }}
          >
            {m.observado(j.id) ? '★' : '☆'}
          </button>
        ),
      },
    ]).filter((c) => linhas === 'obs' || c.id !== 'cond');

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>{TITULOS[aba]}</h1>
          <p className="lead" style={{ margin: 0 }}>
            <span className={`selo ${janela ? 'aberta' : ''}`}>
              {janela
                ? faltam <= 1
                  ? 'Último dia da janela: os clubes estão aceitando menos'
                  : faltam <= 5
                    ? `Faltam ${faltam} dias para a janela fechar`
                    : `Janela aberta até ${formatarDataCurta(janela.fim)}`
                : `Janela fechada · abre em ${formatarDataCurta(proxima.inicio)}`}
            </span>{' '}
            Verba para contratar{' '}
            <strong className={jogo.verbaRestante() < 0 ? 'neg' : 'pos'}>
              {dinheiro(jogo.verbaRestante())}
            </strong>{' '}
            ·{' '}
            <span className="sem-quebra">
              espaço na folha{' '}
              <strong className={folga < 0 ? 'neg' : 'pos'}>{dinheiro(folga)}</strong>/mês
            </span>{' '}
            · <span className="sem-quebra">caixa {dinheiro(clube.financas.saldo)}</span>
          </p>
        </div>
      </div>
      {aba === 'procurar' && (
        <>
          <div className="filtros">
            <input
              type="text"
              placeholder="Nome do jogador"
              value={f.nome}
              onChange={(e) => muda('nome', e.target.value)}
              aria-label="Nome do jogador"
            />
            <select
              value={f.pos}
              onChange={(e) => muda('pos', e.target.value as Posicao | 'todas')}
              aria-label="Posição"
            >
              <option value="todas">Todas as posições</option>
              {POSICOES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              value={f.situacao}
              onChange={(e) => muda('situacao', e.target.value as Situacao)}
              aria-label="Situação"
            >
              <option value="todos">Todos</option>
              <option value="livres">Sem contrato</option>
              <option value="comClube">Com clube</option>
              <option value="acabando">Contrato terminando</option>
            </select>
            <label className="marcar">
              Dificuldade{' '}
              <select value={f.difMax} onChange={(e) => muda('difMax', Number(e.target.value))}>
                <option value={0}>Qualquer uma</option>
                {REGRAS_MERCADO.contratacao.niveis.slice(0, 5).map((n) => (
                  <option key={n.id} value={n.id}>
                    Até {n.nome.toLowerCase()}
                  </option>
                ))}
              </select>
            </label>
            <button
              className={`btn ${maisFiltros || ativos ? 'ativo' : ''}`}
              onClick={() => setMaisFiltros((v) => !v)}
              aria-expanded={maisFiltros}
            >
              <Icone nome="filtros" />{' '}
              {maisFiltros ? 'Fechar filtros' : 'Filtros: preço, geral, idade, estilo'}
              {ativos > 0 && <b className="contador">{ativos}</b>}
            </button>
            {pesquisando && (
              <button
                className="btn"
                onClick={() => {
                  setF(FILTROS_PADRAO);
                  setMaisFiltros(false);
                }}
              >
                Voltar aos olheiros
              </button>
            )}
          </div>
          {maisFiltros && (
            <div className="filtros extra">
              <label className="campo-valor" title="Digite em reais. Deixe vazio para não filtrar.">
                Valor de
                <CampoDinheiro
                  compacto
                  rotulo="Valor mínimo"
                  vazio="mín."
                  valor={f.valorMin || 0}
                  aoMudar={(v) => muda('valorMin', v)}
                />
                até{' '}
                <CampoDinheiro
                  compacto
                  rotulo="Valor máximo"
                  vazio="máx."
                  valor={f.valorMax || 0}
                  aoMudar={(v) => muda('valorMax', v)}
                />
                {f.valorMin || f.valorMax ? (
                  <span className="mudo">
                    {f.valorMin ? dinheiro(f.valorMin) : 'R$ 0'} –{' '}
                    {f.valorMax ? dinheiro(f.valorMax) : 'sem limite'}
                  </span>
                ) : null}
              </label>
              <label className="campo-valor">
                GER de{' '}
                <input
                  type="number"
                  min={0}
                  max={99}
                  placeholder="mín."
                  value={f.geralMin || ''}
                  onChange={(e) => muda('geralMin', Number(e.target.value) || 0)}
                  aria-label="GER mínimo"
                  style={{ width: 64 }}
                />{' '}
                a{' '}
                <input
                  type="number"
                  min={0}
                  max={99}
                  placeholder="máx."
                  value={f.geralMax || ''}
                  onChange={(e) => muda('geralMax', Number(e.target.value) || 0)}
                  aria-label="GER máximo"
                  style={{ width: 64 }}
                />
              </label>
              <label className="campo-valor">
                Time{' '}
                <input
                  list="lista-clubes"
                  placeholder="qualquer time"
                  value={f.clube}
                  onChange={(e) => muda('clube', e.target.value)}
                  aria-label="Time"
                  style={{ width: 180 }}
                />
                <datalist id="lista-clubes">
                  {nomesClubes.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
                {clubeFiltro && <Escudo clube={jogo.clube(clubeFiltro)} tamanho={26} />}
              </label>
              <label>
                Idade{' '}
                <input
                  type="number"
                  min={15}
                  max={45}
                  value={f.idadeMin}
                  onChange={(e) => muda('idadeMin', Number(e.target.value))}
                />{' '}
                a{' '}
                <input
                  type="number"
                  min={15}
                  max={45}
                  value={f.idadeMax}
                  onChange={(e) => muda('idadeMax', Number(e.target.value))}
                />
              </label>
              <label>
                Potencial mín.{' '}
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={f.potMin}
                  onChange={(e) => muda('potMin', Number(e.target.value))}
                />
              </label>
              <label>
                Altura mín. (cm){' '}
                <input
                  type="number"
                  min={0}
                  max={210}
                  value={f.alturaMin}
                  onChange={(e) => muda('alturaMin', Number(e.target.value))}
                />
              </label>
              <select
                value={f.salarioMax}
                onChange={(e) => muda('salarioMax', Number(e.target.value))}
                aria-label="Salário máximo"
              >
                {SALARIOS.map((v) => (
                  <option key={v} value={v}>
                    {v ? `Salário até ${dinheiro(v)}` : 'Qualquer salário'}
                  </option>
                ))}
              </select>
              <select
                value={f.estilo}
                onChange={(e) => muda('estilo', e.target.value as Caracteristica | 'todos')}
                aria-label="Estilo de jogo"
              >
                <option value="todos">Qualquer estilo</option>
                {(Object.keys(CARACTERISTICAS) as Caracteristica[]).map((c) => (
                  <option key={c} value={c}>
                    {CARACTERISTICAS[c].nome}
                  </option>
                ))}
              </select>
              <select
                value={f.pe}
                onChange={(e) => muda('pe', e.target.value as Filtros['pe'])}
                aria-label="Pé"
              >
                <option value="todos">Qualquer pé</option>
                <option value="D">Destro</option>
                <option value="E">Canhoto</option>
              </select>
              <select
                value={f.divisao}
                onChange={(e) => muda('divisao', e.target.value)}
                aria-label="Divisão"
              >
                <option value="todas">Todas as divisões</option>
                {jogo
                  .ligas()
                  .filter((c) => !c.grupo && (c.pais ?? 'BRA') === 'BRA')
                  .sort((a, b) => a.nivel - b.nivel)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nomeCurto}
                    </option>
                  ))}
                {[
                  ...new Set(
                    jogo
                      .ligas()
                      .filter((c) => (c.pais ?? 'BRA') !== 'BRA')
                      .map((c) => c.nomePais ?? c.pais ?? ''),
                  ),
                ]
                  .sort()
                  .map((pais) => (
                    <optgroup key={pais} label={pais}>
                      {jogo
                        .ligas()
                        .filter((c) => (c.nomePais ?? c.pais) === pais)
                        .sort((a, b) => a.nivel - b.nivel)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nomeCurto}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                {Object.values(jogo.estado.competicoes).some((c) => c.grupo) && (
                  <option value="serie-d">Série D</option>
                )}
                {jogo.seletiva.grupos().length > 0 && (
                  <option value="seletiva">Sem divisão nacional</option>
                )}
                <option value="livre">Sem clube</option>
              </select>
            </div>
          )}
          {!pesquisando ? (
            <PainelOlheiros jogo={jogo} abrirJogador={abrirJogador} atualizar={atualizar} />
          ) : (
            <>
              <div className="linha-resultado">
                <Segmentado
                  opcoes={[
                    { v: 'cartoes', rotulo: 'Cartões' },
                    { v: 'lista', rotulo: 'Lista' },
                  ]}
                  valor={vista}
                  aoMudar={setVista}
                />
                <label className="ordenar">
                  Ordenar por{' '}
                  <select value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
                    {ORDENS.map(([v, t]) => (
                      <option key={v} value={v}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <button
                    className="btn"
                    onClick={() => setDesc((d) => !d)}
                    title="Inverter a ordem"
                  >
                    {desc ? '↓ Maior primeiro' : '↑ Menor primeiro'}
                  </button>
                </label>
                <p className="mudo" style={{ margin: 0 }}>
                  {resultado.length === 150
                    ? 'Mostrando os 150 melhores. Refine os filtros para achar mais.'
                    : `${resultado.length} jogador(es) encontrado(s).`}{' '}
                  Clique para ver a ficha e negociar.
                </p>
              </div>
              {resultado.length === 0 ? (
                <p className="vazio">Ninguém com esse perfil. Afrouxe um filtro.</p>
              ) : vista === 'lista' ? (
                <TabelaOrdenavel
                  key={ordem + desc}
                  linhas={resultado}
                  chave={(j) => j.id}
                  aoClicar={abrirJogador}
                  colunas={colunasMercado('busca')}
                />
              ) : (
                <>
                  <div className="cartoes">
                    {resultado.slice(0, limite).map((j) => (
                      <CartaoJogador
                        key={j.id}
                        jogo={jogo}
                        j={j}
                        aoAbrir={() => abrirJogador(j)}
                        aoObservar={() => {
                          m.alternarObservado(j.id);
                          atualizar();
                        }}
                      />
                    ))}
                  </div>
                  {resultado.length > limite && (
                    <button className="btn mais" onClick={() => setLimite((l) => l + 48)}>
                      Mostrar mais
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
      {aba === 'observados' &&
        (observados.length === 0 ? (
          <p className="vazio">Marque a estrela (☆) de um jogador para acompanhar.</p>
        ) : (
          <div className="cartoes">
            {observados.map((j) => (
              <CartaoJogador
                key={j.id}
                jogo={jogo}
                j={j}
                aoAbrir={() => abrirJogador(j)}
                aoObservar={() => {
                  m.alternarObservado(j.id);
                  atualizar();
                }}
              />
            ))}
          </div>
        ))}
      {aba === 'emprestimos' && (
        <EmprestimosTela jogo={jogo} abrirJogador={abrirJogador} atualizar={atualizar} />
      )}
      {aba === 'negociacoes' && (
        <div className="grade grade-2">
          <div className="bloco">
            <h2>Valores acertados</h2>
            {acordos.length === 0 ? (
              <p className="mudo">Nenhum acordo em andamento.</p>
            ) : (
              <table>
                <tbody>
                  {acordos.map((a) => {
                    const j = jogo.estado.jogadores[a.jogadorId];
                    return j ? (
                      <tr key={a.jogadorId} className="clicavel" onClick={() => abrirJogador(j)}>
                        <td>
                          <span className="pos-tag">{j.posicao}</span> {j.nome}
                        </td>
                        <td>
                          <NomeClube clube={jogo.clube(a.clubeId)} tamanho={16} curto />
                        </td>
                        <td className="n">{dinheiro(a.valor)}</td>
                        <td className="n mudo">até {formatarDataCurta(a.expira)}</td>
                      </tr>
                    ) : null;
                  })}
                </tbody>
              </table>
            )}
          </div>
          <div className="bloco">
            <h2>Propostas pelos seus jogadores</h2>
            {propostas.length === 0 ? (
              <p className="mudo">Nenhuma proposta aberta.</p>
            ) : (
              <table>
                <tbody>
                  {propostas.map((p) => {
                    const j = jogo.estado.jogadores[p.jogadorId];
                    return j ? (
                      <tr key={p.id} className="clicavel" onClick={() => abrirJogador(j)}>
                        <td>
                          <span className="pos-tag">{j.posicao}</span> {j.nome}
                        </td>
                        <td>
                          <NomeClube clube={jogo.clube(p.clubeId)} tamanho={16} curto />
                        </td>
                        <td className="n">{p.emprestimo ? 'Empréstimo' : dinheiro(p.valor)}</td>
                        <td className="n mudo">até {formatarDataCurta(p.expira)}</td>
                      </tr>
                    ) : null;
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
      {aba === 'noticias' &&
        ((jogo.estado.transferencias ?? []).length === 0 ? (
          <p className="vazio">Nenhuma transferência ainda.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Jogador</th>
                <th>De</th>
                <th>Para</th>
                <th className="n">Valor</th>
              </tr>
            </thead>
            <tbody>
              {(jogo.estado.transferencias ?? []).slice(0, 120).map((t, i) => {
                const j = jogo.estado.jogadores[t.jogadorId];
                return (
                  <tr
                    key={i}
                    className={`${j ? 'clicavel' : ''} ${
                      t.paraId === clube.id || t.deId === clube.id ? 'destaque' : ''
                    }`}
                    onClick={() => j && abrirJogador(j)}
                  >
                    <td className="mudo">{formatarDataCurta(t.dia)}</td>
                    <td>
                      <span className="pos-tag">{t.posicao}</span> {t.nome}{' '}
                      <span className="mudo">{t.geral}</span>
                    </td>
                    <td>
                      {t.deId ? (
                        <NomeClube clube={jogo.clube(t.deId)} tamanho={16} curto />
                      ) : (
                        <span className="mudo">Livre</span>
                      )}
                    </td>
                    <td>
                      <NomeClube clube={jogo.clube(t.paraId)} tamanho={16} curto />
                    </td>
                    <td className="n">{t.valor ? dinheiro(t.valor) : 'Grátis'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ))}
    </>
  );
}

/** Escolha do clube: país à esquerda, clubes no meio e o clube marcado à direita, com o botão sempre à vista. */
import { useMemo, useState, type ReactNode } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { faixaNota } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import { Escudo, Estrelas } from './componentes';
import { FotoJogador } from './foto';
import { Icone } from './icones';
import { LogoCompeticao } from './logo-competicao';

const CONTINENTES: [string, string[]][] = [
  ['América do Sul', ['CSUL']],
  ['Europa', ['CEUR']],
  ['África', ['CAF']],
  ['Ásia e Oceania', ['AFC', 'OFC']],
  ['América do Norte', ['CNOR']],
];
const PRIMEIROS = [
  'Brasil',
  'Argentina',
  'Inglaterra',
  'Espanha',
  'Itália',
  'Alemanha',
  'França',
  'Portugal',
];
const semAcento = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
type Ordem = 'prestigio' | 'forca' | 'desafio';

interface Liga {
  id: string;
  nome: string;
  clubes: string[];
}

function mapaDeLigas(jogo: Jogo) {
  const paises = new Map<string, { continente: string; ligas: Liga[] }>();

  for (const c of jogo.ligas().sort((a, b) => a.nivel - b.nivel)) {
    const br = (c.pais ?? 'BRA') === 'BRA';
    const pais = c.nomePais ?? (br ? 'Brasil' : (c.pais ?? ''));
    const confed = jogo.confedDa(c) ?? 'CSUL';
    const p = paises.get(pais) ?? {
      continente: CONTINENTES.find(([, l]) => l.includes(confed))?.[0] ?? 'Outros',
      ligas: [],
    };
    const d = c.grupo ? p.ligas.find((l) => l.id === c.grupo!.de) : undefined;
    if (d) {
      d.clubes.push(...c.clubes);
    } else {
      p.ligas.push(
        c.grupo
          ? {
              id: c.grupo.de,
              nome: c.grupo.de === 'seletiva' ? 'Só estadual' : 'Série D',
              clubes: [...c.clubes],
            }
          : { id: c.id, nome: c.nomeCurto, clubes: c.clubes },
      );
    }
    paises.set(pais, p);
  }
  return paises;
}

export function EscolhaClube({
  jogo,
  aoEscolher,
  aporte = 0,
  cabeca,
  aoTrocarPropostas,
}: {
  jogo: Jogo;
  aoEscolher: (id: string) => void;
  aporte?: number;
  cabeca?: ReactNode;
  aoTrocarPropostas?: () => void;
}) {
  const ofertas = jogo.estado.gestor.ofertas;
  const soPropostas = ofertas.length > 0 || jogo.estado.gestor.historico.length > 0;
  const paises = useMemo(() => mapaDeLigas(jogo), [jogo]);
  const [pais, setPais] = useState('Brasil');
  const paisAtual = paises.get(pais) ?? [...paises.values()][0];
  const [continente, setContinente] = useState<string | null>(paisAtual.continente);
  const [ligaId, setLigaId] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [ordem, setOrdem] = useState<Ordem>('prestigio');
  const [marcado, setMarcado] = useState<string | null>(null);
  const [sorteios, setSorteios] = useState(0);
  const liga = paisAtual.ligas.find((l) => l.id === ligaId) ?? paisAtual.ligas[0];
  const texto = semAcento(busca.trim());

  const ids = useMemo(() => {
    if (soPropostas) return ofertas;
    if (texto.length < 2) return liga.clubes;
    return [...paises.values()]
      .flatMap((p) => p.ligas.flatMap((l) => l.clubes))
      .filter((id) => {
        const c = jogo.clube(id);
        return semAcento(`${c.nome} ${c.nomeCurto} ${c.cidade}`).includes(texto);
      })
      .slice(0, 60);
  }, [jogo, paises, liga, texto, soPropostas, ofertas]);

  const cartoes = useMemo(() => {
    const l = ids.map((id) => ({
      id,
      c: jogo.clube(id),
      forca: Math.round(jogo.forcaElenco(id)),
      dif: jogo.dificuldade(id),
    }));
    const nota = (x: (typeof l)[number]) =>
      ordem === 'forca'
        ? x.forca
        : ordem === 'desafio'
          ? x.dif.indice * 100 - x.c.reputacao / 10
          : x.c.reputacao;
    return l.sort((a, b) => nota(b) - nota(a));
  }, [jogo, ids, ordem]);
  const sel = cartoes.find((x) => x.id === marcado) ?? cartoes[0];

  const irPara = (id: string) => {
    for (const [nome, p] of paises) {
      const l = p.ligas.find((x) => x.clubes.includes(id));
      if (l) {
        setPais(nome);
        setContinente(p.continente);
        setLigaId(l.id);
      }
    }
    setBusca('');
    setMarcado(id);
  };

  const sortear = () => {
    const todos = [...paises.values()].flatMap((p) => p.ligas.flatMap((l) => l.clubes));
    const n = sorteios + 1;
    setSorteios(n);
    irPara(todos[(jogo.estado.semente * 31 + n * 7919) % todos.length]);
  };

  return (
    <main className="ec">
      {cabeca}
      <div className={`ec-corpo ${soPropostas ? 'propostas' : ''}`}>
        {!soPropostas && (
          <aside className="ec-paises">
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar clube ou cidade"
              aria-label="Buscar clube ou cidade"
            />
            <div className="ec-lista-paises">
              {CONTINENTES.map(([nome]) => {
                const l = [...paises]
                  .filter(([, p]) => p.continente === nome)
                  .map(([n]) => n)
                  .sort(
                    (a, b) =>
                      ((PRIMEIROS.indexOf(a) + 99) % 99) - ((PRIMEIROS.indexOf(b) + 99) % 99) ||
                      a.localeCompare(b),
                  );
                if (!l.length) return null;
                const aberto = continente === nome;
                return (
                  <div key={nome}>
                    <button
                      className="ec-continente"
                      aria-expanded={aberto}
                      onClick={() => setContinente(aberto ? null : nome)}
                    >
                      {nome}
                    </button>
                    {aberto &&
                      l.map((p) => (
                        <button
                          key={p}
                          className="ec-pais"
                          aria-pressed={p === pais && !texto}
                          onClick={() => {
                            setPais(p);
                            setLigaId(null);
                            setBusca('');
                            setMarcado(null);
                          }}
                        >
                          {p}
                        </button>
                      ))}
                  </div>
                );
              })}
            </div>
            <button className="btn" onClick={sortear}>
              <Icone nome="dado" /> Sortear um clube
            </button>
          </aside>
        )}
        <section className="ec-clubes">
          <div className="ec-barra">
            {soPropostas ? (
              <h2>
                {jogo.estado.gestor.historico.length
                  ? 'Propostas de emprego'
                  : 'Clubes interessados em você'}
              </h2>
            ) : texto.length >= 2 ? (
              <h2>
                {cartoes.length
                  ? `Resultados para “${busca.trim()}”`
                  : `Nenhum clube com “${busca.trim()}”`}
              </h2>
            ) : (
              <div className="ec-ligas" role="tablist" aria-label="Liga">
                {paisAtual.ligas.map((l) => (
                  <button
                    key={l.id}
                    role="tab"
                    aria-selected={l.id === liga.id}
                    onClick={() => {
                      setLigaId(l.id);
                      setMarcado(null);
                    }}
                  >
                    <LogoCompeticao jogo={jogo} id={l.id} tamanho={36} rotulo={l.nome} />
                    {l.nome}
                  </button>
                ))}
              </div>
            )}
            {soPropostas ? (
              aoTrocarPropostas && (
                <button
                  className="btn"
                  onClick={() => {
                    aoTrocarPropostas();
                    setMarcado(null);
                  }}
                >
                  Ver outras propostas
                </button>
              )
            ) : (
              <label className="ec-ordem">
                <select
                  aria-label="Ordenar clubes"
                  value={ordem}
                  onChange={(e) => setOrdem(e.target.value as Ordem)}
                >
                  <option value="prestigio">Por prestígio</option>
                  <option value="forca">Por força do elenco</option>
                  <option value="desafio">Maior desafio antes</option>
                </select>
              </label>
            )}
          </div>
          <div className="ec-grade">
            {cartoes.map(({ id, c, forca }) => (
              <button
                key={id}
                className="cartao-clube"
                aria-pressed={id === sel?.id}
                onClick={() => setMarcado(id)}
                onDoubleClick={() => aoEscolher(id)}
              >
                <Escudo clube={c} tamanho={64} />
                <strong>{c.nomeCurto}</strong>
                <Estrelas valor={c.reputacao} />
                <small className="mudo">Força {forca}</small>
              </button>
            ))}
          </div>
        </section>
        {sel && (
          <Detalhe
            key={sel.id}
            jogo={jogo}
            id={sel.id}
            forca={sel.forca}
            dif={sel.dif}
            aporte={aporte}
            aoEscolher={aoEscolher}
          />
        )}
      </div>
    </main>
  );
}

function Detalhe({
  jogo,
  id,
  forca,
  dif,
  aporte,
  aoEscolher,
}: {
  jogo: Jogo;
  id: string;
  forca: number;
  dif: ReturnType<Jogo['dificuldade']>;
  aporte: number;
  aoEscolher: (id: string) => void;
}) {
  const c = jogo.clube(id);
  const divida = jogo.dividaTotal(c);
  const saldo = c.financas.saldo;

  const craques = useMemo(
    () =>
      jogo
        .elenco(id)
        .map((j) => ({ j, o: Math.round(overall(j)) }))
        .sort((a, b) => b.o - a.o)
        .slice(0, 3),
    [jogo, id],
  );

  return (
    <aside className="ec-detalhe" style={{ ['--cor-clube' as string]: c.cores[0] }}>
      <div className="ec-rolagem">
        <header>
          <Escudo clube={c} tamanho={112} />
          <h1>{c.nome}</h1>
          <p>
            {c.cidade}, {jogo.competicaoDoClube(id).nome}
          </p>
        </header>
        <div className="ec-desafio" data-nivel={dif.indice}>
          <span>Desafio</span>
          <i aria-hidden="true">
            {[0, 1, 2, 3, 4].map((n) => (
              <b key={n} className={n <= dif.indice ? 'cheio' : ''} />
            ))}
          </i>
          <strong>{dif.rotulo}</strong>
        </div>
        <dl className="ec-numeros">
          <div>
            <dt>Força</dt>
            <dd>{forca}</dd>
          </div>
          <div>
            <dt>Caixa</dt>
            <dd className={saldo < 0 ? 'neg' : ''}>{dinheiro(saldo)}</dd>
          </div>
        </dl>
        <p className="ec-meta">
          <span>A diretoria espera</span>
          {jogo.objetivoPara(id).texto}
        </p>
        <div className="ec-craques">
          {craques.map(({ j, o }) => (
            <div key={j.id}>
              <FotoJogador jogo={jogo} j={j} tamanho={60} />
              <span>{j.nome}</span>
              <b className={`nota ${faixaNota(o)}`}>{o}</b>
            </div>
          ))}
        </div>
        <details>
          <summary>Mais sobre o clube</summary>
          <p>{dif.resumo}</p>
          <dl>
            <div>
              <dt>Estádio</dt>
              <dd>
                {c.estadio.nome}, {c.estadio.capacidade.toLocaleString('pt-BR')} lugares
              </dd>
            </div>
            <div>
              <dt>Torcida</dt>
              <dd>
                {c.torcida >= 1000
                  ? `${(c.torcida / 1000).toFixed(1).replace('.', ',')} ${
                      c.torcida >= 2000 ? 'milhões' : 'milhão'
                    }`
                  : `${c.torcida} mil`}
              </dd>
            </div>
            <div>
              <dt>Quem manda</dt>
              <dd>{c.natureza === 'saf' ? 'Dono investidor (SAF)' : 'Presidente eleito'}</dd>
            </div>
            <div>
              <dt>Dívida antiga</dt>
              <dd className={divida > 0 ? 'neg' : ''}>
                {divida > 0 ? dinheiro(divida) : 'Nenhuma'}
              </dd>
            </div>
          </dl>
        </details>
      </div>
      <button className="btn primario grande-btn" onClick={() => aoEscolher(id)}>
        Assumir o {c.nomeCurto}
        {aporte > 0 ? ` com ${dinheiro(aporte)}` : ''}
      </button>
    </aside>
  );
}

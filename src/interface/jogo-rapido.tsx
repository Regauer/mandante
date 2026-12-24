/** Jogo rápido: amistoso entre quaisquer clubes e copa relâmpago. Diversão sem mexer na carreira. */
import { Ajuda } from './dicas';
import { useMemo, useState } from 'react';
import {
  CopaRelampago,
  clubesParecidos,
  sortear,
  type ConfrontoRapido,
} from '../aplicacao/copa-relampago';
import type { Jogo } from '../aplicacao/jogo';
import { condicaoRapida, CONDICOES_RAPIDAS, type CondicaoRapida } from '../aplicacao/condicoes';
import { criarAmistoso, type PartidaViva } from '../aplicacao/partida-viva';
import { Escudo, Estrelas, Janela, Segmentado } from './componentes';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { Icone } from './icones';
import { AoVivo } from './partida/aovivo';

interface Placar {
  jogos: number;
  vitorias: number;
  copas: number;
  numero: number;
}
const CHAVE = 'mandante-rapido';

const ler = (): Placar => {
  const z = { jogos: 0, vitorias: 0, copas: 0, numero: 1 };

  try {
    return { ...z, ...JSON.parse(localStorage.getItem(CHAVE) ?? '{}') };
  } catch {
    return z;
  }
};
type Comando = 'casa' | 'fora' | 'assistir';

interface Resultado {
  casa: string;
  fora: string;
  placar: [number, number];
  gols: { min: number; nome: string; lado: 0 | 1 }[];
}

export function JogoRapido({ jogo, sugestoes = true }: { jogo: Jogo; sugestoes?: boolean }) {
  const meu = jogo.estado.gestor.clubeId;

  const populares = useMemo(
    () =>
      Object.values(jogo.estado.clubes)
        .filter((c) => jogo.elenco(c.id).length >= 16)
        .sort((a, b) => b.reputacao - a.reputacao),
    [jogo],
  );
  const [conta, setConta] = useState(ler);

  const somar = (p: Partial<Placar>) =>
    setConta((c) => {
      const n = { ...c, ...p };
      try {
        localStorage.setItem(CHAVE, JSON.stringify(n));
      } catch {
        /* sem armazenamento */
      }
      return n;
    });
  const [aba, setAba] = useState<'amistoso' | 'copa'>('amistoso');
  const [tempo, setTempo] = useState<CondicaoRapida>('iguais');
  const [casa, setCasa] = useState(meu ?? populares[0].id);
  const [fora, setFora] = useState(
    () => populares.find((c) => c.id !== (meu ?? populares[0].id))!.id,
  );
  const [comando, setComando] = useState<Comando>('casa');
  const [escolhendo, setEscolhendo] = useState<'casa' | 'fora' | 'copa' | null>(null);
  const [viva, setViva] = useState<{ v: PartidaViva; fim: () => void } | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [tamanho, setTamanho] = useState<4 | 8>(8);
  const [timeCopa, setTimeCopa] = useState(meu ?? populares[0].id);
  const [copa, setCopa] = useState<CopaRelampago | null>(null);
  const [, repintar] = useState(0);

  const guardar = (v: PartidaViva, lado: 0 | 1 | null) => {
    const r = v.concluir();
    if (lado !== null) {
      somar({
        jogos: conta.jogos + 1,
        vitorias: conta.vitorias + (r.placar[lado] > r.placar[1 - lado] ? 1 : 0),
        numero: conta.numero + 1,
      });
    } else {
      somar({ numero: conta.numero + 1 });
    }
    return r;
  };

  const amistoso = (aoVivo: boolean) => {
    const lado = comando === 'casa' ? 0 : comando === 'fora' ? 1 : null;
    const v = criarAmistoso(
      jogo,
      casa,
      fora,
      lado,
      conta.numero,
      undefined,
      undefined,
      undefined,
      condicaoRapida(jogo, tempo, jogo.clube(casa), jogo.clube(fora), conta.numero),
    );
    const fim = () => {
      const r = guardar(v, lado);
      setViva(null);
      setResultado({
        casa,
        fora,
        placar: r.placar,
        gols: r.gols.map((g) => ({
          min: g.minuto,
          nome: v.jogador(g.jogadorId)?.apelido ?? '',
          lado: g.clubeId === casa ? 0 : 1,
        })),
      });
    };
    if (aoVivo) {
      setResultado(null);
      setViva({ v, fim });
    } else {
      fim();
    }
  };

  const adversario = () => {
    setFora(sortear(jogo, clubesParecidos(jogo, casa), 1, conta.numero)[0]);
    somar({ numero: conta.numero + 1 });
    setResultado(null);
  };

  const comecarCopa = () => {
    const outros = sortear(
      jogo,
      clubesParecidos(jogo, timeCopa, 20),
      tamanho - 1,
      conta.numero + 7,
    );
    const c = new CopaRelampago(jogo, [timeCopa, ...outros], timeCopa, conta.numero);
    c.avancar();
    somar({ numero: conta.numero + 1 });
    setCopa(c);
  };

  const depoisDaCopa = (c: CopaRelampago, meuJogo: ConfrontoRapido) => {
    c.avancar();
    const venci = meuJogo.vencedor === c.meuId;
    const campeao = c.campeao === c.meuId;
    somar({
      jogos: conta.jogos + 1,
      vitorias: conta.vitorias + (venci ? 1 : 0),
      copas: conta.copas + (campeao ? 1 : 0),
      numero: conta.numero + 1,
    });
    if (c.eliminado) {
      while (!c.campeao) {
        c.avancar(true);
      }
    } else {
      c.avancar();
    }
    setViva(null);
    repintar((x) => x + 1);
  };

  const jogarCopa = (aoVivo: boolean) => {
    const m = copa?.meuJogo();
    if (!copa || !m) return;
    const v = copa.criarPartida(m);
    const fim = () => {
      v.concluir();
      depoisDaCopa(copa, m);
    };
    if (aoVivo) {
      setViva({ v, fim });
    } else {
      fim();
    }
  };

  const grandes = useMemo(
    () =>
      sugestoes
        ? jogo.estado.partidas
            .filter((p) => !p.jogada && p.dia >= jogo.estado.dia && p.dia <= jogo.estado.dia + 14)
            .map((p) => ({
              p,
              f: jogo.clube(p.mandanteId).reputacao + jogo.clube(p.visitanteId).reputacao,
            }))
            .sort((a, b) => b.f - a.f)
            .slice(0, 6)
            .map((x) => x.p)
        : [],
    [jogo, jogo.estado.dia, sugestoes],
  );

  const Vaga = ({ id, lado }: { id: string; lado: 'casa' | 'fora' }) => {
    const c = jogo.clube(id);
    return (
      <button
        className={`rapido-vaga ${comando === lado ? 'minha' : ''}`}
        onClick={() => setEscolhendo(lado)}
      >
        <Escudo clube={c} tamanho={104} />
        <strong>{c.nomeCurto}</strong>
        <span>
          <Estrelas valor={c.reputacao} />{' '}
          <span className="mudo">força {jogo.forcaElenco(id).toFixed(0)}</span>
        </span>
        <span className="rapido-trocar">Trocar time</span>
      </button>
    );
  };
  const m = copa?.meuJogo();

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>
            Jogo rápido{' '}
            <Ajuda>Qualquer time contra qualquer time. Nada aqui muda a sua carreira.</Ajuda>
          </h1>
        </div>
        <div className="rapido-conta">
          <span>
            <b>{conta.jogos}</b> jogos
          </span>
          <span>
            <b>{conta.vitorias}</b> vitórias
          </span>
          <span>
            <b>{conta.copas}</b> copas
          </span>
        </div>
      </div>
      <Segmentado
        opcoes={[
          { v: 'amistoso', rotulo: 'Amistoso' },
          { v: 'copa', rotulo: 'Copa relâmpago' },
        ]}
        valor={aba}
        aoMudar={setAba}
      />
      {aba === 'amistoso' && (
        <>
          <section className="rapido-palco">
            <Vaga id={casa} lado="casa" />
            <div className="rapido-meio">
              {resultado && resultado.casa === casa && resultado.fora === fora ? (
                <div className="rapido-placar">
                  {resultado.placar[0]} <small>x</small> {resultado.placar[1]}
                </div>
              ) : (
                <div className="rapido-x">x</div>
              )}
              <button
                className="btn"
                onClick={() => {
                  setCasa(fora);
                  setFora(casa);
                  setResultado(null);
                }}
              >
                <Icone nome="trocar" /> Inverter mando
              </button>
              <button className="btn" onClick={adversario}>
                <Icone nome="dado" /> Sortear adversário parelho
              </button>
            </div>
            <Vaga id={fora} lado="fora" />
          </section>
          {resultado &&
            resultado.casa === casa &&
            resultado.fora === fora &&
            resultado.gols.length > 0 && (
              <div className="rapido-gols">
                <div>
                  {resultado.gols
                    .filter((g) => g.lado === 0)
                    .map((g, i) => (
                      <span key={i}>
                        {g.nome} {g.min}'
                      </span>
                    ))}
                </div>
                <div>
                  {resultado.gols
                    .filter((g) => g.lado === 1)
                    .map((g, i) => (
                      <span key={i}>
                        {g.nome} {g.min}'
                      </span>
                    ))}
                </div>
              </div>
            )}
          <div className="rapido-acoes">
            <Segmentado
              opcoes={[
                { v: 'casa', rotulo: `Comandar o ${jogo.clube(casa).nomeCurto}` },
                { v: 'fora', rotulo: `Comandar o ${jogo.clube(fora).nomeCurto}` },
                { v: 'assistir', rotulo: 'Só assistir' },
              ]}
              valor={comando}
              aoMudar={setComando}
            />
            <label className="rapido-tempo">
              Condições de jogo
              <select value={tempo} onChange={(e) => setTempo(e.target.value as CondicaoRapida)}>
                {CONDICOES_RAPIDAS.map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn primario grande-btn" onClick={() => amistoso(true)}>
              <Icone nome="rapido" />{' '}
              {comando === 'assistir' ? 'Assistir ao vivo' : 'Jogar ao vivo'}
            </button>
            <button className="btn grande-btn" onClick={() => amistoso(false)}>
              Só o resultado
            </button>
          </div>
          {grandes.length > 0 && (
            <section className="bloco">
              <h2>Grandes jogos dos próximos dias</h2>
              <div className="rapido-grandes">
                {grandes.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setCasa(p.mandanteId);
                      setFora(p.visitanteId);
                      setResultado(null);
                    }}
                  >
                    <span>
                      <Escudo clube={jogo.clube(p.mandanteId)} tamanho={34} />{' '}
                      {jogo.clube(p.mandanteId).nomeCurto}
                    </span>
                    <span>
                      <Escudo clube={jogo.clube(p.visitanteId)} tamanho={34} />{' '}
                      {jogo.clube(p.visitanteId).nomeCurto}
                    </span>
                    <small className="mudo">
                      {jogo.copas.nome(p.competicaoId)}, {formatarDataCurta(p.dia)}
                    </small>
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}
      {aba === 'copa' && !copa && (
        <section className="bloco rapido-montar">
          <button className="rapido-vaga minha" onClick={() => setEscolhendo('copa')}>
            <Escudo clube={jogo.clube(timeCopa)} tamanho={104} />
            <strong>{jogo.clube(timeCopa).nomeCurto}</strong>
            <span className="rapido-trocar">Trocar time</span>
          </button>
          <div>
            <h2>Mata-mata em campo neutro</h2>
            <p>
              Os adversários são sorteados entre clubes do mesmo nível. Empate vai para os pênaltis
              e quem perde está fora.
            </p>
            <Segmentado
              opcoes={[
                { v: '4', rotulo: '4 clubes' },
                { v: '8', rotulo: '8 clubes' },
              ]}
              valor={String(tamanho) as '4' | '8'}
              aoMudar={(v) => setTamanho(Number(v) as 4 | 8)}
            />
            <div className="linha-acoes">
              <button className="btn primario grande-btn" onClick={comecarCopa}>
                Sortear e começar
              </button>
            </div>
          </div>
        </section>
      )}
      {aba === 'copa' && copa && (
        <>
          <div className="rapido-chave">
            {copa.rodadas.map((r, i) => (
              <div key={i}>
                <h3>{copa.nomeFase(i)}</h3>
                {r.map((c) => (
                  <div
                    key={c.casa}
                    className={`rapido-confronto ${
                      c.casa === copa.meuId || c.fora === copa.meuId ? 'meu' : ''
                    }`}
                  >
                    {([c.casa, c.fora] as const).map((id, l) => (
                      <div key={id} className={c.vencedor && c.vencedor !== id ? 'fora' : ''}>
                        <Escudo clube={jogo.clube(id)} tamanho={26} />
                        <span>{jogo.clube(id).nomeCurto}</span>
                        <b>
                          {c.placar?.[l] ?? ''}
                          {c.penaltis && <small> ({c.penaltis[l]})</small>}
                        </b>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
          {copa.campeao ? (
            <section className={`rapido-fim ${copa.campeao === copa.meuId ? 'campeao' : ''}`}>
              <Escudo clube={jogo.clube(copa.campeao)} tamanho={90} />
              <div>
                <h2>
                  {copa.campeao === copa.meuId
                    ? 'A taça é sua!'
                    : `${jogo.clube(copa.campeao).nomeCurto} campeão`}
                </h2>
                <p>
                  {copa.campeao === copa.meuId
                    ? `${jogo.clube(copa.campeao).nomeCurto} campeão da Copa relâmpago.`
                    : 'Desta vez não deu. A próxima começa em um clique.'}
                </p>
                <button className="btn primario grande-btn" onClick={() => setCopa(null)}>
                  Jogar outra copa
                </button>
              </div>
            </section>
          ) : m ? (
            <div className="rapido-acoes">
              <button className="btn primario grande-btn" onClick={() => jogarCopa(true)}>
                <Icone nome="rapido" /> Jogar{' '}
                {copa
                  .nomeFase(copa.rodadas.length - 1)
                  .replace('Quartas', 'as quartas')
                  .replace('Semi', 'a semi')
                  .replace('Final', 'a final')}{' '}
                ao vivo
              </button>
              <button className="btn grande-btn" onClick={() => jogarCopa(false)}>
                Só o resultado
              </button>
              <button className="btn" onClick={() => setCopa(null)}>
                Desistir da copa
              </button>
            </div>
          ) : null}
        </>
      )}
      {escolhendo && (
        <EscolherClube
          jogo={jogo}
          aoFechar={() => setEscolhendo(null)}
          aoEscolher={(id) => {
            if (escolhendo === 'copa') {
              setTimeCopa(id);
            } else if (escolhendo === 'casa') {
              if (id === fora) setFora(casa);
              setCasa(id);
            } else {
              if (id === casa) setCasa(fora);
              setFora(id);
            }
            setResultado(null);
            setEscolhendo(null);
          }}
        />
      )}
      {viva && <AoVivo jogo={jogo} viva={viva.v} aoFim={viva.fim} />}
    </>
  );
}

const simples = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Vitrine de clubes com busca por nome e filtro de liga. */
export function EscolherClube({
  jogo,
  aoEscolher,
  aoFechar,
}: {
  jogo: Jogo;
  aoEscolher: (id: string) => void;
  aoFechar: () => void;
}) {
  const [busca, setBusca] = useState('');
  const [liga, setLiga] = useState('');

  const ligas = useMemo(
    () =>
      jogo
        .ligas()
        .filter((c) => !c.grupo)
        .sort(
          (a, b) =>
            Number((a.pais ?? 'BRA') !== 'BRA') - Number((b.pais ?? 'BRA') !== 'BRA') ||
            (a.nomePais ?? '').localeCompare(b.nomePais ?? '') ||
            a.nivel - b.nivel,
        ),
    [jogo],
  );

  const lista = useMemo(() => {
    const t = simples(busca.trim());
    return Object.values(jogo.estado.clubes)
      .filter(
        (c) =>
          (!liga || c.divisaoId === liga) &&
          (!t || simples(`${c.nome} ${c.nomeCurto} ${c.cidade}`).includes(t)) &&
          jogo.elenco(c.id).length >= 16,
      )
      .sort((a, b) => b.reputacao - a.reputacao)
      .slice(0, 80);
  }, [jogo, busca, liga]);

  return (
    <Janela aoFechar={aoFechar}>
      <h2>Escolha o time</h2>
      <div className="filtros">
        <input
          type="text"
          autoFocus
          placeholder="Nome do clube ou cidade"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          aria-label="Nome do clube"
          style={{ flex: 1 }}
        />
        <select value={liga} onChange={(e) => setLiga(e.target.value)} aria-label="Liga">
          <option value="">Todas as ligas</option>
          {ligas.map((c) => (
            <option key={c.id} value={c.id}>
              {(c.pais ?? 'BRA') === 'BRA'
                ? c.nomeCurto
                : `${c.nomePais ?? c.pais}: ${c.nomeCurto}`}
            </option>
          ))}
        </select>
      </div>
      <div className="grade-clubes">
        {lista.map((c) => (
          <button key={c.id} className="cartao-clube" onClick={() => aoEscolher(c.id)}>
            <Escudo clube={c} tamanho={60} />
            <strong>{c.nomeCurto}</strong>
            <Estrelas valor={c.reputacao} />
          </button>
        ))}
      </div>
      {lista.length === 0 && (
        <p className="vazio">Nenhum clube com esse nome. Tente só uma parte dele.</p>
      )}
    </Janela>
  );
}

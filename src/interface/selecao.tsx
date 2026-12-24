/** Área da seleção: convites e contrato, convocação, torneios e ranking. */
import { Ajuda } from './dicas';
import { CabecalhoCena } from './ambiente';
import { useMemo, useState } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import { NOMES_TERMOS } from '../aplicacao/selecao-carreira';
import { AMISTOSO, TOTAL_CONVOCADOS } from '../aplicacao/selecoes';
import { overall } from '../nucleo/entidades/overall';
import type {
  ConviteSelecao,
  Jogador,
  Partida,
  TermosSelecao,
  TorneioSelecoes,
} from '../nucleo/entidades/tipos';
import { formatarData, formatarDataCurta, partes } from '../nucleo/tempo/datas';
import { Escudo, NomeClube, Segmentado, TabelaOrdenavel } from './componentes';
import { FotoJogador } from './foto';
import { LogoCompeticao } from './logo-competicao';
import type { PropsTela } from './telas';
import { Trofeu } from './trofeu';

const pct = (n: number) => `${Math.round(n * 100)}%`;

const opcoes = <T extends string>(o: Record<T, string>) =>
  (Object.entries(o) as [T, string][]).map(([v, rotulo]) => ({ v, rotulo }));
const ORDEM = ['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA'];

function JogoSelecao({ jogo, p, abrir }: { jogo: Jogo; p: Partida; abrir?: (p: Partida) => void }) {
  const t = jogo.selecoes.st.times;
  const eu = jogo.selecoes.carreira.meuId;
  const miolo = (
    <>
      <span className="sel-data">{formatarDataCurta(p.dia)}</span>
      <span className="sel-lado dir">
        {t[p.mandanteId].nome}
        <Escudo clube={t[p.mandanteId]} tamanho={22} />
      </span>
      <strong className="num sel-placar">
        {p.placar ? `${p.placar[0]} : ${p.placar[1]}` : 'x'}
        {p.penaltis && (
          <small>
            pên. {p.penaltis[0]}:{p.penaltis[1]}
          </small>
        )}
      </strong>
      <span className="sel-lado">
        <Escudo clube={t[p.visitanteId]} tamanho={22} />
        {t[p.visitanteId].nome}
      </span>
    </>
  );
  const c = `sel-jogo${p.mandanteId === eu || p.visitanteId === eu ? ' meu' : ''}`;

  return p.jogada && abrir ? (
    <button className={c} title={jogo.selecoes.nomeJogo(p)} onClick={() => abrir(p)}>
      {miolo}
    </button>
  ) : (
    <div className={c} title={jogo.selecoes.nomeJogo(p)}>
      {miolo}
    </div>
  );
}

function TabelaGrupo({
  jogo,
  id,
  passam = 0,
  curta,
}: {
  jogo: Jogo;
  id: string;
  passam?: number;
  curta?: boolean;
}) {
  const S = jogo.selecoes,
    eu = S.carreira.meuId;

  return (
    <table className="sel-tabela">
      <thead>
        <tr>
          <th className="n">#</th>
          <th>Seleção</th>
          <th className="n">P</th>
          <th className="n">J</th>
          {!curta && (
            <>
              <th className="n">V</th>
              <th className="n">E</th>
              <th className="n">D</th>
            </>
          )}
          <th className="n">SG</th>
        </tr>
      </thead>
      <tbody>
        {S.tabela(id).map((l, i) => (
          <tr
            key={l.clubeId}
            className={`${l.clubeId === eu ? 'destaque' : ''} ${i < passam ? 'zona-acesso' : ''}`}
          >
            <td className="n">{i + 1}</td>
            <td>
              <NomeClube clube={S.st.times[l.clubeId]} tamanho={20} />
            </td>
            <td className="n">
              <strong>{l.pontos}</strong>
            </td>
            <td className="n">{l.jogos}</td>
            {!curta && (
              <>
                <td className="n">{l.vitorias}</td>
                <td className="n">{l.empates}</td>
                <td className="n">{l.derrotas}</td>
              </>
            )}
            <td className="n">{l.saldo}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Convite({
  jogo,
  c,
  aoMudar,
}: {
  jogo: Jogo;
  c: ConviteSelecao;
  aoMudar: (texto: string) => void;
}) {
  const S = jogo.selecoes;
  const C = S.carreira;
  const s = S.st.times[c.selecaoId];
  const [t, setT] = useState<TermosSelecao>(c.termos);
  const chance = C.chance(c, t);
  const mudou = chance < 1;
  const prox = S.proxima(s.id);

  const contrato = {
    selecaoId: s.id,
    inicio: 0,
    fim: 0,
    termos: t,
    confianca: 60,
    jogos: 0,
    vitorias: 0,
    empates: 0,
    derrotas: 0,
  };
  const inicio = C.diaInicio(t.inicio);
  const fim = C.diaFim(t.duracao, inicio, s.id);
  const estrelas = [...S.pool(s.id)].sort((a, b) => overall(b) - overall(a)).slice(0, 4);

  return (
    <article className="sel-convite" style={{ ['--cor' as string]: s.cores[0] }}>
      <header>
        <Escudo clube={s} tamanho={76} />
        <div>
          <h2>{s.nome}</h2>
          <p className="mudo">
            {S.posicao(s.id)}ª no ranking mundial, força {Math.round(S.forca(s.id))}
            {prox ? `, próximo jogo em ${formatarDataCurta(prox.dia)}` : ''}. O convite vale até{' '}
            {formatarDataCurta(c.expira)}.
          </p>
        </div>
      </header>
      <p className="sel-fala">“{c.fala}”</p>
      <div className="sel-estrelas">
        {estrelas.map((j) => (
          <span key={j.id}>
            <FotoJogador jogo={jogo} j={j} tamanho={44} />
            <b>{j.apelido}</b>
            <small>
              {j.posicao} {overall(j)}
            </small>
          </span>
        ))}
      </div>
      <div className="sel-termos">
        <div className="campo">
          <label>Início</label>
          <Segmentado
            opcoes={opcoes(NOMES_TERMOS.inicio)}
            valor={t.inicio}
            aoMudar={(inicio) => setT({ ...t, inicio })}
          />
        </div>
        <div className="campo">
          <label>Contrato</label>
          <Segmentado
            opcoes={opcoes(NOMES_TERMOS.duracao)}
            valor={t.duracao}
            aoMudar={(duracao) => setT({ ...t, duracao })}
          />
        </div>
        <div className="campo">
          <label>Cobrança</label>
          <Segmentado
            opcoes={opcoes(NOMES_TERMOS.meta)}
            valor={t.meta}
            aoMudar={(meta) => setT({ ...t, meta })}
          />
        </div>
      </div>
      <p className="sel-resumo">
        De {formatarData(inicio)} a {formatarData(fim)}. {C.textoMeta(contrato)} Cumprir uma meta
        ousada rende mais reputação.
      </p>
      <footer>
        <button className="btn primario" onClick={() => aoMudar(C.propor(c.id, t).motivo)}>
          {mudou ? `Propor estes termos (${pct(chance)})` : 'Aceitar o convite'}
        </button>
        {mudou && (
          <button className="btn" onClick={() => setT(c.termos)}>
            Voltar ao pedido da federação
          </button>
        )}
        <button
          className="btn"
          onClick={() => {
            C.recusar(c.id);
            aoMudar(`Você recusou ${s.nome}. Outras seleções ainda podem chamar.`);
          }}
        >
          Recusar
        </button>
      </footer>
    </article>
  );
}

const NOME_CONTINENTE: Record<string, string> = {
  CEUR: 'Europa',
  CSUL: 'América do Sul',
  CNOR: 'América do Norte',
  CAF: 'África',
  AFC: 'Ásia',
  OFC: 'Oceania',
};

export function SelecaoTela({ jogo, atualizar, abrirPartida, irPara }: PropsTela) {
  const S = jogo.selecoes;
  const C = S.carreira;
  const st = S.st;
  const a = st.carreira.atual;
  const prox = st.carreira.proximo;
  const eu = C.meuId;
  const [recado, setRecado] = useState('');
  const [saindo, setSaindo] = useState(false);

  const meus = eu ? st.partidas.filter((p) => p.mandanteId === eu || p.visitanteId === eu) : [];
  const vem = meus.filter((p) => !p.jogada).slice(0, 5);
  const foi = meus
    .filter((p) => p.jogada)
    .slice(-6)
    .reverse();

  const torneio = eu
    ? [...st.torneios]
        .reverse()
        .find((t) => !t.encerrado && t.grupos.some((g) => st.competicoes[g].clubes.includes(eu)))
    : undefined;
  const grupo = torneio?.grupos.find((g) => st.competicoes[g].clubes.includes(eu!));

  const mudou = (t: string) => {
    setRecado(t);
    atualizar();
  };

  return (
    <>
      <CabecalhoCena lugar="estadio" cores={eu ? st.times[eu].cores : ['#2f6fb5', '#ffffff']}>
        <div>
          <h1>
            Seleção{' '}
            <Ajuda>
              Você treina uma seleção sem deixar o clube. Os jogos caem nas datas de seleções e nos
              torneios do meio do ano.
            </Ajuda>
          </h1>
        </div>
      </CabecalhoCena>
      {recado && <p className="aviso">{recado}</p>}
      {prox && (
        <div className="aviso">
          Acertado: você assume {st.times[prox.selecaoId].nome} em {formatarData(prox.inicio)}.
        </div>
      )}
      {a && eu && (
        <section
          className="sel-capa"
          style={{
            ['--cor' as string]: st.times[eu].cores[0],
            ['--cor2' as string]: st.times[eu].cores[1] ?? '#fff',
          }}
        >
          <Escudo clube={st.times[eu]} tamanho={104} />
          <div className="sel-capa-txt">
            <h2>{st.times[eu].nome}</h2>
            <p>
              {S.posicao(eu)}ª no ranking mundial, força {Math.round(S.forca(eu))}. Contrato até{' '}
              {formatarData(a.fim)}.
            </p>
            <p>{C.textoMeta(a)}</p>
            <div className="sel-confianca">
              <span>Confiança da federação</span>
              <div className="barra larga">
                <span style={{ width: `${a.confianca}%` }} />
              </div>
              <b>{Math.round(a.confianca)}%</b>
            </div>
          </div>
          <dl>
            <div>
              <dt>Vitórias</dt>
              <dd>{a.vitorias}</dd>
            </div>
            <div>
              <dt>Empates</dt>
              <dd>{a.empates}</dd>
            </div>
            <div>
              <dt>Derrotas</dt>
              <dd>{a.derrotas}</dd>
            </div>
          </dl>
        </section>
      )}
      {st.carreira.convites.map((c) => (
        <Convite key={`${c.id}-${c.paciencia}`} jogo={jogo} c={c} aoMudar={mudou} />
      ))}
      {a && eu ? (
        <div className="grade grade-2">
          <div className="bloco">
            <h2>Próximos jogos</h2>
            {vem.length ? (
              vem.map((p) => <JogoSelecao key={p.id} jogo={jogo} p={p} />)
            ) : (
              <p className="mudo">O calendário do ano sai em janeiro.</p>
            )}
            <h2 style={{ marginTop: 18 }}>Últimos resultados</h2>
            {foi.length ? (
              foi.map((p) => <JogoSelecao key={p.id} jogo={jogo} p={p} abrir={abrirPartida} />)
            ) : (
              <p className="mudo">A estreia ainda vem.</p>
            )}
          </div>
          <div className="bloco">
            {grupo ? (
              <>
                <h2>{S.nome(torneio!.chave)}</h2>
                <TabelaGrupo
                  jogo={jogo}
                  id={grupo}
                  passam={S.regra(torneio!.chave)?.diretos ?? 2}
                />
              </>
            ) : (
              <>
                <h2>Entre torneios</h2>
                <Ajuda>
                  Os amistosos contam para o ranking e para a confiança, com metade do peso.
                </Ajuda>
              </>
            )}
            <div className="linha-acoes" style={{ marginTop: 16 }}>
              <button className="btn primario" onClick={() => irPara?.('convocacao')}>
                Convocação
              </button>
              <button className="btn" onClick={() => irPara?.('selecao-tatica')}>
                Escalação e tática
              </button>
              {saindo ? (
                <>
                  <button
                    className="btn perigo"
                    onClick={() => {
                      C.sair();
                      setSaindo(false);
                      mudou('Você deixou a seleção.');
                    }}
                  >
                    Confirmar saída
                  </button>
                  <button className="btn" onClick={() => setSaindo(false)}>
                    Continuar no cargo
                  </button>
                </>
              ) : (
                <button className="btn" onClick={() => setSaindo(true)}>
                  Pedir para sair
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        !st.carreira.convites.length &&
        !prox && (
          <div className="bloco">
            <h2>Nenhum convite aberto</h2>
            <p>Esta área fecha quando você sair dela. O próximo convite chega em Notificações.</p>
          </div>
        )
      )}
      {st.carreira.historico.length > 0 && (
        <div className="bloco" style={{ marginTop: 16 }}>
          <h2>Seleções que você treinou</h2>
          <table>
            <tbody>
              {[...st.carreira.historico].reverse().map((h, i) => (
                <tr key={i}>
                  <td>
                    <NomeClube clube={st.times[h.selecaoId]} tamanho={22} />
                  </td>
                  <td>
                    {partes(h.inicio).ano} a {partes(h.fimReal).ano}
                  </td>
                  <td>
                    {h.vitorias} vitórias, {h.empates} empates, {h.derrotas} derrotas
                  </td>
                  <td className="mudo">{h.motivo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function SemSelecao({ irPara }: { irPara?: (s: string) => void }) {
  return (
    <div className="vazio">
      <p>Esta parte abre quando você assumir a seleção.</p>
      <button className="btn" onClick={() => irPara?.('selecao')}>
        Ver convite e contrato
      </button>
    </div>
  );
}

export function ConvocacaoTela({ jogo, atualizar, abrirJogador, irPara }: PropsTela) {
  const S = jogo.selecoes;
  const eu = S.carreira.meuId;
  const [pos, setPos] = useState('todas');
  const [soChamados, setSo] = useState(false);
  const candidatos = useMemo(() => (eu ? S.candidatos(eu) : []), [S, eu, jogo.estado.dia]);
  if (!eu) return <SemSelecao irPara={irPara} />;

  const ids = S.elenco(eu).map((j) => j.id);
  const dentro = new Set(ids);
  const nota = new Map(candidatos.map((j) => [j.id, S.nota(j)]));
  const aberta = S.listaAberta(eu);
  const prox = S.proxima(eu);
  const gols = candidatos.filter((j) => dentro.has(j.id) && j.posicao === 'GOL').length;

  const linhas = candidatos
    .filter((j) => (pos === 'todas' || j.posicao === pos) && (!soChamados || dentro.has(j.id)))
    .sort(
      (a, b) =>
        Number(dentro.has(b.id)) - Number(dentro.has(a.id)) || nota.get(b.id)! - nota.get(a.id)!,
    )
    .slice(0, 140);

  const trocar = (j: Jogador) => {
    if (!aberta) return;
    const nova = dentro.has(j.id)
      ? ids.filter((x) => x !== j.id)
      : ids.length < TOTAL_CONVOCADOS
        ? [...ids, j.id]
        : ids;
    if (nova !== ids) {
      S.definirConvocados(eu, nova);
      atualizar();
    }
  };

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>Convocação: {S.st.times[eu].nome}</h1>
          <p className="lead" style={{ margin: 0 }}>
            A nota de convocação junta o GER de hoje, o GER do começo da temporada e a fase no
            clube.{prox ? ` Próximo jogo: ${formatarData(prox.dia)}.` : ''}
          </p>
        </div>
        <button
          className="btn primario"
          disabled={!aberta}
          onClick={() => {
            S.definirConvocados(
              eu,
              S.sugerir(eu).map((j) => j.id),
            );
            atualizar();
          }}
        >
          Chamar os melhores
        </button>
      </div>
      <div className="sel-contagem">
        <strong className={ids.length >= 23 && gols >= 2 ? 'pos' : 'neg'}>
          {ids.length} de {TOTAL_CONVOCADOS} chamados
        </strong>
        {ORDEM.map((p) => (
          <span key={p}>
            {p} <b>{candidatos.filter((j) => j.posicao === p && dentro.has(j.id)).length}</b>
          </span>
        ))}
        {!aberta && (
          <em>
            A lista está fechada enquanto a seleção está reunida. Só dá para trocar quem se
            machucou.
          </em>
        )}
        {gols < 2 && <em className="neg">Leve pelo menos dois goleiros.</em>}
      </div>
      <div className="linha-acoes" style={{ margin: '10px 0 14px' }}>
        <Segmentado
          opcoes={['todas', ...ORDEM].map((v) => ({ v, rotulo: v === 'todas' ? 'Todas' : v }))}
          valor={pos}
          aoMudar={setPos}
        />
        <label className="sel-so">
          <input type="checkbox" checked={soChamados} onChange={(e) => setSo(e.target.checked)} />{' '}
          Só os chamados
        </label>
      </div>
      <div className="bloco">
        <TabelaOrdenavel
          linhas={linhas}
          chave={(j) => j.id}
          classeLinha={(j) => (dentro.has(j.id) ? 'destaque' : '')}
          colunas={[
            {
              id: 'in',
              rotulo: 'Lista',
              valor: (j) => (dentro.has(j.id) ? 1 : 0),
              render: (j) => (
                <button
                  className={`btn mini${dentro.has(j.id) ? '' : ' primario'}`}
                  disabled={!aberta || (!dentro.has(j.id) && ids.length >= TOTAL_CONVOCADOS)}
                  onClick={() => trocar(j)}
                >
                  {dentro.has(j.id) ? 'Tirar' : 'Chamar'}
                </button>
              ),
            },
            {
              id: 'pos',
              rotulo: 'Pos.',
              valor: (j) => ORDEM.indexOf(j.posicao),
              render: (j) => j.posicao,
            },
            {
              id: 'nome',
              rotulo: 'Jogador',
              valor: (j) => j.nome,
              render: (j) => (
                <button
                  className="sel-nome"
                  onClick={() =>
                    jogo.estado.jogadores[j.id]
                      ? abrirJogador(jogo.estado.jogadores[j.id])
                      : undefined
                  }
                >
                  <FotoJogador jogo={jogo} j={j} tamanho={36} />
                  <span>
                    {j.nome}
                    {j.lesaoDias > 0 && (
                      <small className="neg">Lesionado, {j.lesaoDias} dias</small>
                    )}
                  </span>
                </button>
              ),
            },
            {
              id: 'clube',
              rotulo: 'Clube',
              valor: (j) => (j.clubeId ? (jogo.clube(j.clubeId)?.nomeCurto ?? '') : ''),
              render: (j) =>
                j.clubeId && jogo.clube(j.clubeId) ? (
                  <NomeClube clube={jogo.clube(j.clubeId)} tamanho={20} curto />
                ) : (
                  <span className="mudo">
                    {jogo.estado.jogadores[j.id] ? 'Sem clube' : 'Liga local'}
                  </span>
                ),
            },
            { id: 'id', rotulo: 'Idade', valor: (j) => jogo.idade(j), num: true },
            { id: 'ger', rotulo: 'GER', valor: (j) => overall(j), num: true },
            {
              id: 'base',
              rotulo: 'Início',
              titulo: 'GER no começo da temporada',
              valor: (j) => j.ovrTemporada ?? overall(j),
              num: true,
            },
            {
              id: 'fase',
              rotulo: 'Fase',
              titulo: 'Nota média no clube na temporada',
              valor: (j) => (j.temporada.jogos ? j.temporada.notaSoma / j.temporada.jogos : 0),
              render: (j) =>
                j.temporada.jogos ? (j.temporada.notaSoma / j.temporada.jogos).toFixed(1) : '–',
              num: true,
            },
            {
              id: 'sel',
              rotulo: 'Na seleção',
              titulo: 'Jogos e gols pela seleção nesta carreira',
              valor: (j) => j.selecao?.jogos ?? 0,
              render: (j) => `${j.selecao?.jogos ?? 0} J, ${j.selecao?.gols ?? 0} G`,
              num: true,
            },
            {
              id: 'nota',
              rotulo: 'Nota',
              valor: (j) => nota.get(j.id) ?? 0,
              render: (j) => (nota.get(j.id) ?? 0).toFixed(1),
              num: true,
            },
          ]}
        />
      </div>
    </>
  );
}

export function TorneiosSelecoes({ jogo, abrirPartida }: PropsTela) {
  const S = jogo.selecoes;
  const st = S.st;
  const eu = S.carreira.meuId;
  const meu = (t: TorneioSelecoes) =>
    Number(!!eu && t.grupos.some((g) => st.competicoes[g].clubes.includes(eu)));

  const lista = [...st.torneios].sort(
    (a, b) =>
      Number(!!a.encerrado) - Number(!!b.encerrado) ||
      meu(b) - meu(a) ||
      (S.regra(b.chave)?.peso ?? 1) - (S.regra(a.chave)?.peso ?? 1) ||
      b.ano - a.ano,
  );
  const [aba, setAba] = useState(lista[0]?.id ?? 'ranking');
  const [todos, setTodos] = useState(false);

  const t = lista.find((x) => x.id === aba);
  const r = t && S.regra(t.chave);
  const rank = S.ranking();

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>
            Torneios e ranking{' '}
            <Ajuda>
              Copa do mundo a cada quatro anos, torneios continentais entre uma e outra, e
              eliminatórias que valem vaga de verdade.
            </Ajuda>
          </h1>
        </div>
      </div>
      <div className="sel-abas">
        <button aria-pressed={aba === 'ranking'} onClick={() => setAba('ranking')}>
          Ranking mundial
        </button>
        {lista.map((x) => (
          <button key={x.id} aria-pressed={x.id === aba} onClick={() => setAba(x.id)}>
            <LogoCompeticao jogo={jogo} id={x.id} tamanho={24} rotulo={S.nome(x.chave)} />
            {S.nome(x.chave)} {x.ano}
          </button>
        ))}
      </div>
      {t && r ? (
        <>
          {t.campeao && (
            <p className="sel-campeao">
              <Trofeu jogo={jogo} id={t.chave} tamanho={90} />
              <Escudo clube={st.times[t.campeao]} tamanho={48} />
              <span>
                <strong>{st.times[t.campeao].nome}</strong> é campeã. Vice: {st.times[t.vice!].nome}
                .
              </span>
            </p>
          )}
          {!t.campeao && !r.para && (
            <div className="sel-taca">
              <Trofeu jogo={jogo} id={t.chave} tamanho={150} classe="brilha" />
            </div>
          )}
          {t.classificados && r.para && (
            <p className="mudo">
              Vagas para {S.nome(r.para)}:{' '}
              {t.classificados.map((id) => st.times[id].nome).join(', ')}.
              {t.repescados?.length
                ? ` Repescagem: ${t.repescados.map((id) => st.times[id].nome).join(', ')}.`
                : ''}
            </p>
          )}
          {t.fases.length > 0 && (
            <div className="sel-fases">
              {t.fases.map((f) => (
                <div key={f.nome} className="bloco">
                  <h2>{f.nome}</h2>
                  {f.partidas
                    .map((id) => st.partidas.find((p) => p.id === id))
                    .map(
                      (p) => p && <JogoSelecao key={p.id} jogo={jogo} p={p} abrir={abrirPartida} />,
                    )}
                </div>
              ))}
            </div>
          )}
          <div className="sel-grupos">
            {t.grupos.map((g) => (
              <div key={g} className="bloco">
                <h2>{st.competicoes[g].nomeCurto}</h2>
                <TabelaGrupo
                  jogo={jogo}
                  id={g}
                  curta
                  passam={r.diretos ?? (r.tipo === 'fase-final' ? 2 : 0)}
                />
                {st.partidas
                  .filter((p) => p.competicaoId === g && !p.jogada)
                  .slice(0, 3)
                  .map((p) => (
                    <JogoSelecao key={p.id} jogo={jogo} p={p} />
                  ))}
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="grade sel-rank">
          <div className="bloco">
            <table>
              <thead>
                <tr>
                  <th className="n">#</th>
                  <th>Seleção</th>
                  <th>Continente</th>
                  <th className="n">Pontos</th>
                  <th className="n">Força</th>
                </tr>
              </thead>
              <tbody>
                {rank.slice(0, todos ? 999 : 50).map((s, i) => (
                  <tr key={s.id} className={s.id === eu ? 'destaque' : ''}>
                    <td className="n">{i + 1}</td>
                    <td>
                      <NomeClube clube={s} tamanho={24} />
                    </td>
                    <td className="mudo">{NOME_CONTINENTE[s.confed] ?? 'Outros'}</td>
                    <td className="n">
                      <strong>{s.elo}</strong>
                    </td>
                    <td className="n">{Math.round(S.forca(s.id))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!todos && (
              <button className="btn" style={{ marginTop: 10 }} onClick={() => setTodos(true)}>
                Mostrar as {rank.length} seleções
              </button>
            )}
          </div>
          <div className="bloco">
            <h2>Campeões desta carreira</h2>
            {st.campeoes.length ? (
              <table>
                <tbody>
                  {[...st.campeoes].reverse().map((c, i) => (
                    <tr key={i}>
                      <td>{c.ano}</td>
                      <td>{S.nome(c.torneio)}</td>
                      <td>
                        <NomeClube clube={st.times[c.id]} tamanho={22} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="mudo">Os torneios do meio do ano ainda vão começar.</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
export { AMISTOSO, SemSelecao };

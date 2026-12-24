import { CampoDinheiro } from './campo-dinheiro';
import { Ajuda } from './dicas';
import { useMemo, useState } from 'react';
import { ObrasEstadio } from './obras';
import { chaveLogo, LogoCompeticao } from './logo-competicao';
import { Trofeu, valeTaca } from './trofeu';
import { CalendarioMes } from './calendario';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { type Jogador, type Partida } from '../nucleo/entidades/tipos';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { formatarData, formatarDataCurta } from '../nucleo/tempo/datas';
import {
  colunasJogador,
  Escudo,
  Forma,
  NomeClube,
  Segmentado,
  TabelaOrdenavel,
} from './componentes';

export interface PropsTela {
  jogo: Jogo;
  versao: number;
  atualizar: () => void;
  abrirJogador: (j: Jogador) => void;
  abrirPartida: (p: Partida) => void;

  /** Leva a outra seção (atalhos do painel). */
  irPara?: (secao: string) => void;
}

function resultadoPara(jogo: Jogo, p: Partida, clubeId: string): 'V' | 'E' | 'D' | null {
  if (!p.placar) return null;
  const [a, b] = p.placar;
  const meu = p.mandanteId === clubeId ? a : b;
  const deles = p.mandanteId === clubeId ? b : a;
  void jogo;
  return meu > deles ? 'V' : meu === deles ? 'E' : 'D';
}

// Painel
// Elenco
export function Elenco({ jogo, abrirJogador }: PropsTela) {
  const clube = jogo.clubeDoGestor()!;
  const [aba, setAba] = useState<'geral' | 'temporada' | 'contratos'>('geral');
  const elenco = jogo.elenco(clube.id);

  const evolucao = {
    id: 'evo',
    rotulo: 'Evol.',
    titulo: 'Variação do geral desde o início da temporada',
    num: true,
    valor: (j: Jogador) => jogo.ganhoGeral(j).temporada,
    render: (j: Jogador) => {
      const d = jogo.ganhoGeral(j).temporada;
      return d > 0 ? (
        <span className="pos">▲ {d}</span>
      ) : d < 0 ? (
        <span className="neg">▼ {-d}</span>
      ) : (
        <span className="mudo">–</span>
      );
    },
  };

  const extra =
    aba === 'temporada'
      ? [
          { id: 'j', rotulo: 'J', valor: (j: Jogador) => j.temporada.jogos, num: true },
          { id: 'g', rotulo: 'Gols', valor: (j: Jogador) => j.temporada.gols, num: true },
          {
            id: 'a',
            rotulo: 'Assist.',
            valor: (j: Jogador) => j.temporada.assistencias,
            num: true,
          },
          {
            id: 'nota',
            rotulo: 'Nota',
            valor: (j: Jogador) =>
              j.temporada.jogos ? j.temporada.notaSoma / j.temporada.jogos : 0,
            render: (j: Jogador) =>
              j.temporada.jogos ? (j.temporada.notaSoma / j.temporada.jogos).toFixed(2) : '—',
            num: true,
          },
        ]
      : aba === 'contratos'
        ? [
            {
              id: 'sal',
              rotulo: 'Salário',
              valor: (j: Jogador) => j.contrato?.salario ?? 0,
              render: (j: Jogador) => dinheiro(j.contrato?.salario ?? 0),
              num: true,
            },
            {
              id: 'fim',
              rotulo: 'Até',
              valor: (j: Jogador) => j.contrato?.fim ?? 0,
              render: (j: Jogador) => (
                <span
                  className={j.contrato && j.contrato.fim <= jogo.estado.temporada ? 'neg' : ''}
                >
                  {j.contrato?.fim}
                </span>
              ),
              num: true,
            },
          ]
        : [evolucao];

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>Elenco</h1>
          <p className="lead" style={{ margin: 0 }}>
            {elenco.length} jogadores · folha de {dinheiro(folhaSalarial(elenco))} por mês. Clique
            num jogador para ver a ficha.
          </p>
        </div>
        <Segmentado
          opcoes={[
            { v: 'geral', rotulo: 'Visão geral' },
            { v: 'temporada', rotulo: 'Temporada' },
            { v: 'contratos', rotulo: 'Contratos' },
          ]}
          valor={aba}
          aoMudar={setAba}
        />
      </div>
      <TabelaOrdenavel
        linhas={elenco}
        colunas={colunasJogador(jogo, extra)}
        chave={(j) => j.id}
        aoClicar={abrirJogador}
        ordemInicial="pos"
      />
    </>
  );
}

// Tática
// Partidas
export function Partidas({ jogo, abrirPartida }: PropsTela) {
  const clube = jogo.clubeDoGestor()!;
  const lista = jogo.partidasDoClube(clube.id);
  const [vista, setVista] = useState<'grade' | 'lista'>('grade');

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>Calendário</h1>
          <p className="lead" style={{ margin: 0 }}>
            Temporada {jogo.estado.temporada} do {clube.nomeCurto}. Clique num jogo disputado para
            ver o relatório.
          </p>
        </div>
        <Segmentado
          opcoes={[
            { v: 'grade', rotulo: 'Calendário' },
            { v: 'lista', rotulo: 'Lista' },
          ]}
          valor={vista}
          aoMudar={setVista}
        />
      </div>
      {vista === 'grade' ? (
        <CalendarioMes jogo={jogo} partidas={lista} abrirPartida={abrirPartida} />
      ) : (
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th className="n">Rod.</th>
              <th>Mandante</th>
              <th className="n">Placar</th>
              <th>Visitante</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {lista.map((p) => {
              const r = resultadoPara(jogo, p, clube.id);
              return (
                <tr
                  key={p.id}
                  className={p.jogada ? 'clicavel' : ''}
                  onClick={() => p.jogada && abrirPartida(p)}
                >
                  <td className="mudo">{formatarData(p.dia)}</td>
                  <td className="n">{p.rodada}</td>
                  <td>
                    <NomeClube clube={jogo.clube(p.mandanteId)} tamanho={16} />
                  </td>
                  <td className="n">{p.placar ? `${p.placar[0]} : ${p.placar[1]}` : '—'}</td>
                  <td>
                    <NomeClube clube={jogo.clube(p.visitanteId)} tamanho={16} />
                  </td>
                  <td>{r && <Forma ultimos={[r]} />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}

// Tabela
export function TabelaTela({ jogo, abrirPartida }: PropsTela) {
  const meu = jogo.estado.gestor.clubeId;
  const comps = jogo.ligas().sort((a, b) => a.nivel - b.nivel);

  const grupos = comps.filter((c) => c.grupo?.de === 'serie-d');
  const seletivas = jogo.seletiva.grupos();
  const brasileiras = comps.filter((c) => (c.pais ?? 'BRA') === 'BRA' && !c.grupo);

  const exterior = comps
    .filter((c) => (c.pais ?? 'BRA') !== 'BRA')
    .sort((a, b) => (a.nomePais ?? '').localeCompare(b.nomePais ?? '') || a.nivel - b.nivel);
  const paisesExterior = [...new Set(exterior.map((c) => c.nomePais ?? c.pais ?? ''))];

  const gruposCont = (chave: string) =>
    Object.values(jogo.estado.competicoes)
      .filter((c) => c.continental?.copa === chave)
      .sort((a, b) => a.id.localeCompare(b.id, 'pt-BR', { numeric: true }));
  const temCont = (chave: string) => gruposCont(chave).length > 0;

  const ORDEM_CONT = [
    'lib',
    'sul',
    'ucl',
    'uel',
    'uecl',
    'cafcl',
    'cafcc',
    'afccl',
    'afc2',
    'ccc',
    'mundial',
    'intercontinental',
  ];
  const contChaves = ORDEM_CONT.filter((k) => temCont(k) || !!jogo.estado.copas?.[k]);

  const estaduais = Object.values(jogo.estado.competicoes)
    .filter((c) => c.estadual)
    .sort((a, b) => a.nomeCurto.localeCompare(b.nomeCurto));
  const [compId, setCompId] = useState(meu ? jogo.competicaoDoClube(meu).id : comps[0].id);
  const [copaAberta, setCopaAberta] = useState<string | null>(null);
  const comp = jogo.estado.competicoes[compId];

  const copasDe = (pais?: string) =>
    jogo.copas.regras().filter((r) => r.preliminar && r.pais === pais && jogo.estado.copas?.[r.id]);

  const copaNacional = copaAberta
    ? (jogo.copas.regras().find((r) => r.id === copaAberta && r.preliminar) ?? null)
    : null;

  const contAberta =
    copaAberta && contChaves.includes(copaAberta) ? copaAberta : (comp.continental?.copa ?? null);

  const minhaDeForaId =
    meu && (jogo.competicaoDoClube(meu).pais ?? 'BRA') !== 'BRA'
      ? jogo.competicaoDoClube(meu).id
      : null;

  const topo =
    copaAberta === 'copa-br'
      ? 'copa-br'
      : contAberta
        ? contAberta
        : comp.estadual
          ? 'estaduais'
          : comp.grupo?.de === 'seletiva'
            ? 'seletiva'
            : comp.grupo || copaAberta === 'serie-d'
              ? 'serie-d'
              : minhaDeForaId === compId
                ? compId
                : (comp.pais ?? 'BRA') !== 'BRA'
                  ? 'exterior'
                  : compId;

  const minhaLiga = meu ? jogo.competicaoDoClube(meu) : null;
  const minhaDeFora = minhaLiga && (minhaLiga.pais ?? 'BRA') !== 'BRA' ? minhaLiga : null;

  const opcoesTopo = [
    ...(minhaDeFora ? [{ v: minhaDeFora.id, rotulo: minhaDeFora.nomeCurto }] : []),
    ...brasileiras.map((c) => ({ v: c.id, rotulo: c.nomeCurto })),
    ...(grupos.length ? [{ v: 'serie-d', rotulo: 'Série D' }] : []),
    ...(seletivas.length ? [{ v: 'seletiva', rotulo: 'Seletiva' }] : []),
    ...(jogo.estado.copas?.['copa-br']
      ? [{ v: 'copa-br', rotulo: jogo.nomeCopa('copa-br', true) }]
      : []),
    ...(estaduais.length ? [{ v: 'estaduais', rotulo: 'Estaduais' }] : []),
    ...contChaves.map((k) => ({ v: k, rotulo: jogo.copas.regra(k)?.nomeCurto ?? k })),
    ...(exterior.length ? [{ v: 'exterior', rotulo: 'Exterior' }] : []),
  ];

  const grupoDe = (v: string) =>
    contChaves.includes(v)
      ? 'cont'
      : v === minhaDeFora?.id
        ? 'meu'
        : v === 'exterior'
          ? 'ext'
          : 'br';

  const irTopo = (v: string) => {
    if (v === 'copa-br') {
      setCopaAberta('copa-br');
      return;
    }
    setCopaAberta(null);
    if (contChaves.includes(v)) {
      const gs = gruposCont(v);
      if (!gs.length) {
        setCopaAberta(v);
        return;
      }
      setCompId((meu && gs.find((g) => g.clubes.includes(meu))?.id) || gs[0].id);
      return;
    }
    if (v === 'exterior') {
      setCompId(exterior[0].id);
      return;
    }
    if (v === 'estaduais') {
      setCompId((meu && jogo.estadualDo(meu)?.id) || estaduais[0].id);
      return;
    }
    if (v === 'seletiva') {
      setCompId((meu && seletivas.find((g) => g.clubes.includes(meu))?.id) || seletivas[0].id);
      return;
    }
    if (v === 'serie-d') {
      const meuGrupo =
        meu && jogo.competicaoDoClube(meu).grupo?.de === 'serie-d'
          ? jogo.competicaoDoClube(meu).id
          : grupos[0].id;
      setCompId(meuGrupo);
    } else {
      setCompId(v);
    }
  };
  const tab = jogo.tabela(compId);
  const [vista, setVista] = useState<'tab' | 'rod' | 'art'>('tab');
  const verArt = vista === 'art';
  const partidasComp = jogo.estado.partidas.filter((p) => p.competicaoId === compId);
  const ultimaJogada = Math.max(1, ...partidasComp.filter((p) => p.jogada).map((p) => p.rodada));
  const [rodada, setRodada] = useState(ultimaJogada);
  const totalRodadas = Math.max(1, ...partidasComp.map((p) => p.rodada));

  const artilharia = useMemo(
    () =>
      Object.values(jogo.estado.jogadores)
        .filter((j) => j.clubeId && comp.clubes.includes(j.clubeId) && j.temporada.gols > 0)
        .sort((a, b) => b.temporada.gols - a.temporada.gols)
        .slice(0, 20),
    [jogo, comp, tab],
  );

  return (
    <>
      <div className="faixa-competicoes" role="tablist" aria-label="Competição">
        {opcoesTopo.map((o, i) => (
          <button
            key={o.v}
            role="tab"
            aria-selected={topo === o.v}
            className={i > 0 && grupoDe(o.v) !== grupoDe(opcoesTopo[i - 1].v) ? 'novo-grupo' : ''}
            onClick={() => irTopo(o.v)}
          >
            {o.v !== 'exterior' && o.v !== 'estaduais' ? (
              <LogoCompeticao jogo={jogo} id={o.v} tamanho={26} rotulo={o.rotulo} />
            ) : (
              <span className="logo-comp sigla" style={{ width: 26, height: 26, fontSize: 14 }}>
                {o.v === 'exterior' ? 'EXT' : 'UF'}
              </span>
            )}
            <span>{o.rotulo}</span>
          </button>
        ))}
      </div>
      <div className="cabecalho">
        <TacaDaVez jogo={jogo} id={copaAberta ?? (comp.estadual ? comp.estadual.copa : compId)} />
        <h1 className="titulo-comp">
          {copaAberta
            ? jogo.copas.nome(copaAberta) + (comp.estadual || contAberta ? ' · mata-mata' : '')
            : comp.continental
              ? comp.nome
              : (comp.pais ?? 'BRA') !== 'BRA'
                ? comp.nome.includes(comp.nomePais ?? '')
                  ? comp.nome
                  : `${comp.nome} · ${comp.nomePais ?? ''}`
                : comp.grupo
                  ? `${comp.grupo.de === 'seletiva' ? 'Seletiva da Série D' : 'Série D'} · ${comp.grupo.rotulo}`
                  : comp.estadual
                    ? `${comp.nome} · primeira fase`
                    : comp.nome}
        </h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {comp.estadual && (
            <>
              <select
                aria-label="Estadual"
                value={compId}
                onChange={(e) => {
                  setCopaAberta(null);
                  setCompId(e.target.value);
                }}
              >
                {estaduais.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nomeCurto} ({c.estadual!.uf})
                  </option>
                ))}
              </select>
              <Segmentado
                opcoes={[
                  { v: 'fase', rotulo: 'Primeira fase' },
                  { v: 'mata', rotulo: 'Mata-mata' },
                ]}
                valor={copaAberta ? 'mata' : 'fase'}
                aoMudar={(v) => setCopaAberta(v === 'mata' ? comp.estadual!.copa : null)}
              />
            </>
          )}
          {contAberta && (
            <select
              aria-label="Grupo"
              value={copaAberta === contAberta ? 'mata' : compId}
              onChange={(e) => {
                if (e.target.value === 'mata') {
                  setCopaAberta(contAberta);
                } else {
                  setCopaAberta(null);
                  setCompId(e.target.value);
                }
              }}
            >
              {gruposCont(contAberta).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.continental!.rotulo}
                </option>
              ))}
              <option value="mata">Mata-mata</option>
            </select>
          )}
          {(topo === 'exterior' || topo === minhaDeForaId) && (
            <select
              aria-label="Liga do exterior"
              value={copaNacional?.id ?? compId}
              onChange={(e) => {
                const v = e.target.value;
                if (jogo.estado.competicoes[v]) {
                  setCopaAberta(null);
                  setCompId(v);
                } else {
                  setCompId(exterior.find((c) => c.pais === jogo.copas.regra(v)?.pais)!.id);
                  setCopaAberta(v);
                }
              }}
            >
              {paisesExterior.map((pais) => (
                <optgroup key={pais} label={pais}>
                  {exterior
                    .filter((c) => (c.nomePais ?? c.pais) === pais)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nomeCurto}
                      </option>
                    ))}
                  {copasDe(exterior.find((c) => (c.nomePais ?? c.pais) === pais)?.pais).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nomeCurto}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          )}
          {topo === 'seletiva' && (
            <select
              aria-label="Grupo da seletiva"
              value={compId}
              onChange={(e) => setCompId(e.target.value)}
            >
              {seletivas.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.grupo!.rotulo}
                </option>
              ))}
            </select>
          )}
          {topo === 'serie-d' && (
            <select
              aria-label="Grupo da Série D"
              value={copaAberta === 'serie-d' ? 'mata' : compId}
              onChange={(e) => {
                if (e.target.value === 'mata') {
                  setCopaAberta('serie-d');
                } else {
                  setCopaAberta(null);
                  setCompId(e.target.value);
                }
              }}
            >
              {grupos.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.grupo!.rotulo}
                </option>
              ))}
              <option value="mata">Mata-mata</option>
            </select>
          )}
          {!copaAberta && (
            <Segmentado
              opcoes={[
                { v: 'tab', rotulo: 'Classificação' },
                { v: 'rod', rotulo: 'Rodadas' },
                { v: 'art', rotulo: 'Artilharia' },
              ]}
              valor={vista}
              aoMudar={setVista}
            />
          )}
        </div>
      </div>
      {meu && ((compId === jogo.competicaoDoClube(meu).id && !copaAberta) || contAberta) && (
        <CaminhoMundial jogo={jogo} clubeId={meu} />
      )}
      {copaAberta ? (
        <ChaveCopa jogo={jogo} copaId={copaAberta} abrirPartida={abrirPartida} />
      ) : vista === 'rod' ? (
        <div className="bloco">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <button
              className="btn"
              onClick={() => setRodada((r) => Math.max(1, r - 1))}
              disabled={rodada <= 1}
              aria-label="Rodada anterior"
            >
              ‹
            </button>
            <h2 style={{ margin: 0 }}>
              Rodada {rodada} de {totalRodadas}
            </h2>
            <button
              className="btn"
              onClick={() => setRodada((r) => Math.min(totalRodadas, r + 1))}
              disabled={rodada >= totalRodadas}
              aria-label="Próxima rodada"
            >
              ›
            </button>
          </div>
          <table>
            <tbody>
              {partidasComp
                .filter((p) => p.rodada === rodada)
                .sort((a, b) => a.dia - b.dia)
                .map((p) => (
                  <tr
                    key={p.id}
                    className={`${p.jogada ? 'clicavel' : ''} ${
                      p.mandanteId === meu || p.visitanteId === meu ? 'destaque' : ''
                    }`}
                    onClick={() => p.jogada && abrirPartida(p)}
                  >
                    <td className="mudo">{formatarDataCurta(p.dia)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <NomeClube clube={jogo.clube(p.mandanteId)} tamanho={16} curto />
                    </td>
                    <td className="n" style={{ fontWeight: 700, width: 70, textAlign: 'center' }}>
                      {p.placar ? `${p.placar[0]} : ${p.placar[1]}` : 'x'}
                    </td>
                    <td>
                      <NomeClube clube={jogo.clube(p.visitanteId)} tamanho={16} curto />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ) : verArt ? (
        <table>
          <thead>
            <tr>
              <th className="n">#</th>
              <th>Jogador</th>
              <th>Clube</th>
              <th className="n">Gols</th>
              <th className="n">Assist.</th>
              <th className="n">J</th>
            </tr>
          </thead>
          <tbody>
            {artilharia.map((j, i) => (
              <tr key={j.id}>
                <td className="n">{i + 1}</td>
                <td>{j.nome}</td>
                <td>
                  <NomeClube clube={jogo.clube(j.clubeId!)} tamanho={16} curto />
                </td>
                <td className="n">{j.temporada.gols}</td>
                <td className="n">{j.temporada.assistencias}</td>
                <td className="n">{j.temporada.jogos}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <table>
          <thead>
            <tr>
              <th className="n">#</th>
              <th>Clube</th>
              <th className="n">P</th>
              <th className="n">J</th>
              <th className="n">V</th>
              <th className="n">E</th>
              <th className="n">D</th>
              <th className="n">GP</th>
              <th className="n">GC</th>
              <th className="n">SG</th>
              <th>Últimos</th>
            </tr>
          </thead>
          <tbody>
            {tab.map((l, i) => {
              const acesso =
                (comp.acesso && i < comp.acesso.vagas) ||
                (comp.grupo && i < (comp.grupo.de === 'seletiva' ? 1 : 4)) ||
                (comp.continental && i < (comp.rodadasDaFase ? 8 : 2)) ||
                (comp.estadual &&
                  i < (jogo.copas.regra(comp.estadual.copa)?.grupos?.classificados ?? 0));
              const queda =
                (comp.rebaixamento && i >= tab.length - comp.rebaixamento.vagas) ||
                (comp.grupo?.de === 'serie-d' && seletivas.length > 0 && i === tab.length - 1);
              const zonas = jogo.zonasContinentais(comp);
              const zi = zonas.findIndex((z) => i < z.ate);
              const vagasLib = zonas[0]?.ate ?? 0;
              const zonaCont =
                zi === 0 ? 'zona-lib' : zi === 1 ? 'zona-sul' : zi === 2 ? 'zona-conf' : '';
              return (
                <tr
                  key={l.clubeId}
                  className={`${l.clubeId === meu ? 'destaque' : ''} ${
                    comp.rodadasDaFase && i >= 8 && i < 24 ? 'zona-sul' : ''
                  } ${acesso || (comp.nivel === 1 && i === 0 && !vagasLib) ? 'zona-acesso' : ''} ${zonaCont} ${
                    queda ? 'zona-queda' : ''
                  }`}
                  title={zi >= 0 ? `Vaga na ${zonas[zi].curto}` : undefined}
                >
                  <td className="n">{i + 1}</td>
                  <td>
                    <NomeClube clube={jogo.clube(l.clubeId)} tamanho={18} />
                    {comp.estadual && i < jogo.vagasCopaPeloEstadual(comp) && (
                      <span
                        className="selo-vaga"
                        title={`Os primeiros da primeira fase e o campeão do estadual jogam a ${jogo.nomeCopa(
                          'copa-br',
                        )} do ano seguinte`}
                      >
                        vaga na {jogo.nomeCopa('copa-br')}
                      </span>
                    )}
                  </td>
                  <td className="n" style={{ fontWeight: 700 }}>
                    {l.pontos}
                  </td>
                  <td className="n">{l.jogos}</td>
                  <td className="n">{l.vitorias}</td>
                  <td className="n">{l.empates}</td>
                  <td className="n">{l.derrotas}</td>
                  <td className="n">{l.golsPro}</td>
                  <td className="n">{l.golsContra}</td>
                  <td className="n">{l.saldo}</td>
                  <td>
                    <Forma ultimos={l.ultimos} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {!copaAberta && vista === 'tab' && (
        <p className="legenda-tabela mudo">
          {comp.estadual
            ? `Os ${jogo.copas.regra(comp.estadual.copa)?.grupos?.classificados ?? 0} primeiros vão ao mata-mata. Os ${jogo.vagasCopaPeloEstadual(
                comp,
              )} primeiros e o campeão jogam a ${jogo.nomeCopa('copa-br')} do ano seguinte.`
            : comp.grupo
              ? comp.grupo.de === 'seletiva'
                ? 'O primeiro de cada grupo sobe para a Série D. As 8 melhores campanhas de clubes sem divisão nos estaduais também sobem.'
                : `Os 4 primeiros vão ao mata-mata, e os semifinalistas sobem para a Série C.${
                    seletivas.length ? ' O último do grupo perde a vaga na Série D.' : ''
                  }`
              : comp.rodadasDaFase
                ? 'Os 8 primeiros vão direto às oitavas. Do 9º ao 24º, repescagem. Do 25º em diante, eliminados.'
                : comp.continental
                  ? 'Os dois primeiros do grupo vão às oitavas de final.'
                  : jogo.zonasContinentais(comp).length
                    ? `${jogo
                        .zonasContinentais(comp)
                        .map(
                          (z, k, l) =>
                            `${['Verde', 'Azul', 'Roxo'][k]}: ${z.curto} (${(k ? l[k - 1].ate : 0) + 1}º a ${z.ate}º)`,
                        )
                        .join('. ')}.${jogo
                        .vagasPorCopa(comp.pais ?? 'BRA')
                        .map((v) => ` O título da ${v.copa} também vale vaga: ${v.destino}.`)
                        .join(
                          '',
                        )}${comp.rebaixamento ? ` Os ${comp.rebaixamento.vagas} últimos caem.` : ''}`
                    : comp.acesso || comp.rebaixamento
                      ? `${comp.acesso ? `Os ${comp.acesso.vagas} primeiros sobem.` : ''} ${
                          comp.rebaixamento ? `Os ${comp.rebaixamento.vagas} últimos caem.` : ''
                        }`
                      : ''}
        </p>
      )}
    </>
  );
}

// Finanças
export function Financas({ jogo, atualizar }: PropsTela) {
  const clube = jogo.clubeDoGestor()!;
  const f = clube.financas;
  const rec = Object.entries(f.receitasTemporada).sort((a, b) => b[1] - a[1]);
  const desp = Object.entries(f.despesasTemporada).sort((a, b) => b[1] - a[1]);
  const totR = rec.reduce((s, [, v]) => s + v, 0);
  const totD = desp.reduce((s, [, v]) => s + v, 0);
  const folha = folhaSalarial(jogo.elenco(clube.id));
  const dividas = f.dividas ?? [];
  const limite = jogo.limiteEmprestimo(clube);
  const [valor, setValor] = useState(0);
  const [meses, setMeses] = useState(24);
  const [msg, setMsg] = useState<string | null>(null);
  const credito = jogo.limiteCredito(clube);

  const G = jogo.gestao;
  const d = G.divisao();
  const [novo, setNovo] = useState<number | null>(null);
  const alvo = Math.min(Math.max(novo ?? d.limite, d.minimo), d.maximo);
  const checagem = G.checagem();
  const [amortizar, setAmortizar] = useState<Record<string, number>>({});

  return (
    <>
      <div className="fin-topo">
        <h1>Finanças</h1>
        <div className="fin-numeros">
          <div>
            <span>Em caixa</span>
            <strong className={f.saldo < 0 ? 'neg' : ''}>{dinheiro(f.saldo)}</strong>
          </div>
          <div>
            <span>Para contratar</span>
            <strong>{dinheiro(d.verba)}</strong>
          </div>
          <div>
            <span>Folga nos salários</span>
            <strong className={d.limite < folha ? 'neg' : ''}>
              {dinheiro(d.limite - folha)} por mês
            </strong>
          </div>
          <div>
            <span>Resultado do ano</span>
            <strong className={totR - totD < 0 ? 'neg' : 'pos'}>{dinheiro(totR - totD)}</strong>
          </div>
        </div>
      </div>
      {msg && (
        <p className="aviso" role="status">
          {msg}
        </p>
      )}
      <div className="fin-meio">
        <section className="bloco fin-dividir">
          <h2>Dividir o dinheiro</h2>
          <div className="fin-lados">
            <div>
              <span>Contratações</span>
              <strong>{dinheiro(G.verbaCom(alvo, d))}</strong>
            </div>
            <div>
              <span>Salários por mês</span>
              <strong>{dinheiro(alvo)}</strong>
            </div>
          </div>
          <input
            type="range"
            min={d.minimo}
            max={d.maximo}
            step={1000}
            value={alvo}
            disabled={d.maximo <= d.minimo}
            onChange={(e) => setNovo(Number(e.target.value))}
            aria-label="Limite de salários por mês"
          />
          <div className="linha-acoes">
            <button
              className="btn primario"
              disabled={alvo === d.limite}
              onClick={() => {
                setMsg(G.dividir(alvo).motivo);
                setNovo(null);
                atualizar();
              }}
            >
              Aplicar divisão
            </button>
            {alvo !== d.limite && (
              <button className="btn" onClick={() => setNovo(null)}>
                Desfazer
              </button>
            )}
          </div>
        </section>
        <section className="bloco fin-ordem">
          <h2>Contas em ordem</h2>
          <ul>
            {checagem.map((x) => (
              <li key={x.id} className={x.ok ? 'ok' : ''}>
                <i aria-hidden="true">{x.ok ? '✓' : ''}</i>
                {x.texto}
              </li>
            ))}
          </ul>
          <div className="fin-bonus">
            <span className="pinos" aria-label={`${G.meses()} de ${G.alvo} meses`}>
              {Array.from({ length: G.alvo }, (_, k) => (
                <i key={k} className={k < G.meses() ? 'cheio' : ''} />
              ))}
            </span>
            <span>Três itens por três meses rendem {dinheiro(G.bonus())}</span>
          </div>
        </section>
      </div>
      <details className="fin-mais">
        <summary>Receitas e despesas</summary>
        <div className="grade grade-2">
          <div className="bloco">
            <h2>Receitas</h2>
            <table>
              <tbody>
                {rec.map(([k, v]) => (
                  <tr key={k}>
                    <td>{k}</td>
                    <td className="n">{dinheiro(v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bloco">
            <h2>Despesas</h2>
            <table>
              <tbody>
                {desp.map(([k, v]) => (
                  <tr key={k}>
                    <td>{k}</td>
                    <td className="n">{dinheiro(v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>
      <details className="fin-mais">
        <summary>Estrutura e estádio</summary>
        <div className="bloco investir">
          <h2>Investir na estrutura</h2>
          <Ajuda>
            O CT acelera a evolução de todo o elenco. A base melhora os garotos que sobem. Cada
            nível custa mais que o anterior, e a manutenção mensal sobe junto.
          </Ajuda>
          <div className="grade grade-2">
            {(['treino', 'base'] as const).map((tipo) => {
              const nivel = tipo === 'treino' ? clube.nivelTreino : clube.nivelBase;
              const custo = jogo.custoPontoEstrutura(nivel);
              return (
                <div key={tipo} className="nivel-estrutura">
                  <div className="nivel-topo">
                    <strong>
                      {tipo === 'treino' ? 'Centro de treinamento' : 'Categorias de base'}
                    </strong>
                    <span className="num">{nivel}/95</span>
                  </div>
                  <div className="barra">
                    <div style={{ width: `${(nivel / 95) * 100}%` }} />
                  </div>
                  <div className="linha-acoes">
                    <button
                      className="btn"
                      disabled={nivel >= 95 || f.saldo < custo}
                      onClick={() => {
                        setMsg(jogo.investir(tipo, custo).motivo);
                        atualizar();
                      }}
                    >
                      +1 nível ({dinheiro(custo)})
                    </button>
                    <button
                      className="btn"
                      disabled={nivel >= 95 || f.saldo < custo * 5}
                      onClick={() => {
                        let total = 0,
                          n = nivel;
                        for (let i = 0; i < 5 && n < 95; i++) {
                          total += jogo.custoPontoEstrutura(n++);
                        }
                        setMsg(jogo.investir(tipo, total).motivo);
                        atualizar();
                      }}
                    >
                      +5 níveis
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <ObrasEstadio
          jogo={jogo}
          avisar={(m) => {
            setMsg(m);
            atualizar();
          }}
        />
      </details>
      {f.saldo < 0 && (
        <p className={f.saldo < credito ? 'aviso' : 'mudo'} style={{ marginTop: 16 }}>
          Cheque especial em uso. Limite antes da insolvência: {dinheiro(credito)}
          {(f.mesesNoVermelho ?? 0) > 0 ? ` · ${f.mesesNoVermelho} mês(es) acima do limite` : ''}.
        </p>
      )}
      {!jogo.estado.modo.simplificado && (
        <details className="fin-mais">
          <summary>
            Dívidas e empréstimos
            {dividas.length > 0 && <small>{dinheiro(jogo.dividaTotal(clube))} a pagar</small>}
          </summary>
          <div className="grade-dividas">
            <div className="bloco">
              <h2>Dívidas</h2>
              {dividas.length === 0 ? (
                <p className="mudo">O clube não tem dívidas de longo prazo.</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Descrição</th>
                      <th className="n">Falta pagar</th>
                      <th className="n">Parcela/mês</th>
                      <th>Ritmo</th>
                      <th>Pagar agora</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {dividas.map((d) => (
                      <tr key={d.id}>
                        <td>
                          {d.descricao}
                          {(d.atrasos ?? 0) > 0 && (
                            <span className="neg"> · {d.atrasos} parcela(s) atrasada(s)</span>
                          )}
                        </td>
                        <td className="n">{dinheiro(d.saldoDevedor)}</td>
                        <td className="n">{dinheiro(d.parcela)}</td>
                        <td>
                          {d.emprestimo ? (
                            <span className="mudo">fixo</span>
                          ) : (
                            <select
                              value={d.ritmo ?? 'normal'}
                              onChange={(e) => {
                                setMsg(
                                  jogo.definirRitmoDivida(
                                    d.id,
                                    e.target.value as 'minimo' | 'normal' | 'acelerado',
                                  ).motivo,
                                );
                                atualizar();
                              }}
                              aria-label="Ritmo de pagamento"
                            >
                              <option value="minimo">Mínimo (½ parcela)</option>
                              <option value="normal">Normal</option>
                              <option value="acelerado">Acelerado (2×)</option>
                            </select>
                          )}
                        </td>
                        <td>
                          <span className="amortizar">
                            <CampoDinheiro
                              compacto
                              rotulo="Valor para amortizar"
                              vazio="valor"
                              valor={amortizar[d.id] || 0}
                              aoMudar={(v) => setAmortizar((a) => ({ ...a, [d.id]: v }))}
                            />
                            <button
                              className="btn mini"
                              disabled={!amortizar[d.id]}
                              onClick={() => {
                                setMsg(jogo.amortizarDivida(d.id, amortizar[d.id]).motivo);
                                setAmortizar((a) => ({ ...a, [d.id]: 0 }));
                                atualizar();
                              }}
                            >
                              Pagar
                            </button>
                          </span>
                        </td>
                        <td className="n">
                          <button
                            className="btn mini"
                            disabled={f.saldo < d.saldoDevedor}
                            onClick={() => {
                              setMsg(jogo.quitarDivida(d.id).motivo);
                              atualizar();
                            }}
                          >
                            Quitar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div className="bloco">
              <h2>Pedir empréstimo</h2>
              <p className="mudo" style={{ marginTop: 0 }}>
                O banco aprova até {dinheiro(limite)} · juros de{' '}
                {(jogo.estado.modo.jurosEmprestimo * 100).toFixed(1).replace('.', ',')}% ao mês.
              </p>
              {limite > 0 ? (
                <>
                  <label className="campo">
                    Valor: <strong>{dinheiro(valor)}</strong>
                    <input
                      type="range"
                      min={0}
                      max={limite}
                      step={Math.max(100000, Math.round(limite / 50 / 100000) * 100000)}
                      value={Math.min(valor, limite)}
                      onChange={(e) => setValor(Number(e.target.value))}
                    />
                  </label>
                  <CampoDinheiro
                    rotulo="Valor do empréstimo"
                    valor={valor}
                    max={limite}
                    aoMudar={setValor}
                  />
                  <label className="campo">
                    Prazo:{' '}
                    <strong>
                      {meses} meses (
                      {(meses / 12).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}{' '}
                      {meses === 12 ? 'ano' : 'anos'})
                    </strong>
                    <input
                      type="range"
                      min={6}
                      max={72}
                      step={6}
                      value={meses}
                      onChange={(e) => setMeses(Number(e.target.value))}
                    />
                  </label>
                  {valor > 0 && (
                    <p>
                      Parcela: <strong>{dinheiro(jogo.parcelaEmprestimo(valor, meses))}</strong> por
                      mês · total {dinheiro(jogo.parcelaEmprestimo(valor, meses) * meses)}
                    </p>
                  )}
                  <button
                    className="btn primario"
                    disabled={valor <= 0}
                    onClick={() => {
                      const r = jogo.pedirEmprestimo(valor, meses);
                      setMsg(r.motivo);
                      if (r.ok) setValor(0);
                      atualizar();
                    }}
                  >
                    Pedir empréstimo
                  </button>
                </>
              ) : (
                <p>
                  O banco não aprova novos empréstimos agora: o clube já deve demais para a receita
                  que tem.
                </p>
              )}
            </div>
          </div>
        </details>
      )}
    </>
  );
}

/** A taça da competição aberta e quem a levantou por último. */
function TacaDaVez({ jogo, id }: { jogo: Jogo; id: string }) {
  const chave = chaveLogo(jogo, id);
  const ultimo = [...jogo.estado.historico].reverse().find((h) => h.campeoes[chave]);
  const dono = ultimo && jogo.estado.clubes[ultimo.campeoes[chave]];

  return (
    <div className="taca-da-vez">
      <Trofeu jogo={jogo} id={id} tamanho={92} classe="brilha" />
      {dono && (
        <span className="mudo" title={`Campeão de ${ultimo!.temporada}`}>
          <Escudo clube={dono} tamanho={20} /> {ultimo!.temporada}
        </span>
      )}
    </div>
  );
}

/** Chaveamento de uma copa em mata-mata, fase por fase. */
function ChaveCopa({
  jogo,
  copaId,
  abrirPartida,
}: {
  jogo: Jogo;
  copaId: string;
  abrirPartida: (p: Partida) => void;
}) {
  const copa = jogo.estado.copas?.[copaId];
  const meu = jogo.estado.gestor.clubeId;
  const regra = jogo.copas.regra(copaId);

  if (!copa && regra?.estadual) {
    return (
      <p className="vazio">
        O mata-mata começa quando terminar a primeira fase: os {regra.grupos?.classificados}{' '}
        primeiros avançam e decidem o título em jogo único.
      </p>
    );
  }

  if (!copa) {
    return (
      <p className="vazio">
        {copaId === 'serie-d'
          ? 'O mata-mata começa quando terminar a fase de grupos: os 4 primeiros de cada grupo avançam e os 4 semifinalistas sobem para a Série C.'
          : 'A copa ainda não começou.'}
      </p>
    );
  }
  const fases = copa.fases.map((f, i) => ({ f, i })).filter(({ f }) => f);

  const linha = (p: Partida, lado: 0 | 1) => {
    const id = lado === 0 ? p.mandanteId : p.visitanteId;
    const c = jogo.clube(id);
    const venceu = p.vencedorId === id,
      caiu = !!p.vencedorId && !venceu;
    return (
      <div
        className={`chave-time${venceu ? ' venceu' : ''}${caiu ? ' caiu' : ''}${id === meu ? ' meu' : ''}`}
      >
        <Escudo clube={c} tamanho={20} />
        <span className="chave-nome">{c.nomeCurto}</span>
        <b className="num">
          {p.placar ? p.placar[lado] : ''}
          {p.penaltis ? <small> ({p.penaltis[lado]})</small> : null}
        </b>
      </div>
    );
  };

  return (
    <div className="chave">
      {copa.campeao && (
        <div className="campeao-copa">
          <Trofeu jogo={jogo} id={copaId} tamanho={84} />
          <div>
            <small className="mudo">Campeão {copa.temporada}</small>
            <NomeClube clube={jogo.clube(copa.campeao)} tamanho={28} />
          </div>
        </div>
      )}
      <div className="chave-arvore">
        {fases.map(({ f, i }, k) => {
          const partidas = f.partidas
            .map((id) => jogo.estado.partidas.find((p) => p.id === id))
            .filter((p): p is Partida => !!p);
          return (
            <div key={i} className={`chave-coluna${k === fases.length - 1 ? ' final' : ''}`}>
              {k === fases.length - 1 && !copa.campeao && valeTaca({ fase: f.nome } as Partida) && (
                <Trofeu jogo={jogo} id={copaId} tamanho={110} classe="brilha" />
              )}
              <h3>
                {f.nome}
                <span className="mudo"> · {formatarDataCurta(f.dia)}</span>
              </h3>
              <div className="chave-jogos">
                {partidas.length === 0 && (
                  <div className="chave-jogo vazio">
                    <span className="mudo">a definir</span>
                  </div>
                )}
                {partidas.map((p) => (
                  <div
                    key={p.id}
                    className={`chave-jogo${p.jogada ? ' clicavel' : ''}${
                      p.mandanteId === meu || p.visitanteId === meu ? ' destaque' : ''
                    }`}
                    onClick={() => p.jogada && abrirPartida(p)}
                    title={p.jogada ? 'Ver relatório da partida' : formatarDataCurta(p.dia)}
                  >
                    {linha(p, 0)}
                    {linha(p, 1)}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Guia curto: da liga do clube até o Mundial de Clubes, com o que já foi cumprido. */
function CaminhoMundial({ jogo, clubeId }: { jogo: Jogo; clubeId: string }) {
  const c = jogo.caminhoMundial(clubeId);
  if (!c) return null;

  const passos = [
    {
      id: jogo.competicaoDoClube(clubeId).id,
      feito: c.naCopa,
      titulo: c.naCopa
        ? 'Vaga conquistada'
        : c.liga.principal
          ? `Fique entre os ${c.liga.vagas} primeiros`
          : 'Suba até a primeira divisão',
      texto: c.liga.nome,
    },
    {
      id: c.copa.id,
      feito: c.classificado,
      titulo: c.classificado ? 'Campeão do continente' : 'Seja campeão',
      texto: `${c.copa.nome}, até ${c.ano}`,
    },
    {
      id: 'mundial',
      feito: false,
      titulo: c.classificado ? 'Classificado!' : `${c.vagas} vagas do continente`,
      texto: `Mundial de Clubes ${c.ano}`,
    },
  ];

  return (
    <div className="caminho-mundial" aria-label="Caminho até o Mundial de Clubes">
      <LogoCompeticao
        jogo={jogo}
        id={jogo.pacote.logosCompeticoes?.fifa ? 'fifa' : 'mundial'}
        tamanho={54}
      />
      {passos.map((p) => (
        <div key={p.id} className={p.feito ? 'feito' : ''}>
          <LogoCompeticao jogo={jogo} id={p.id} tamanho={34} />
          <span>
            <strong>{p.titulo}</strong>
            <small>{p.texto}</small>
          </span>
        </div>
      ))}
      {c.campeoes.length > 0 && (
        <p className="mudo">
          Já garantidos:{' '}
          {[...new Set(c.campeoes.map((x) => jogo.clube(x.id).nomeCurto))].join(', ')}
        </p>
      )}
    </div>
  );
}

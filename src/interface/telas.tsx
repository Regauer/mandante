import { verClube } from './time';
import { useState } from 'react';
import { chaveLogo, LogoCompeticao } from './logo-competicao';
import { Lideres } from './lideres';
import { Supercopas } from './supercopas';
import { Trofeu, valeTaca } from './trofeu';
import { CalendarioMes } from './calendario';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { type Jogador, type Mensagem, type Partida } from '../nucleo/entidades/tipos';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { formatarData, formatarDataCurta } from '../nucleo/tempo/datas';
import { colunasJogador, Escudo, Forma, NomeClube, Segmentado, TabelaOrdenavel } from './componentes';

export interface PropsTela {
  jogo: Jogo;
  versao: number;
  atualizar: () => void;
  abrirJogador: (j: Jogador) => void; /** quem está com a ficha completa aberta */ jogadorAberto?: string | null;
  abrirPartida: (p: Partida) => void;
  /** Leva a outra seção (atalhos do painel). */
  irPara?: (secao: string) => void;
  /** Passa os dias até esta data, parando no que precisa de você. */
  avancarAte?: (dia: number) => void;
  /** Abre um recado com os botões de resposta. */
  abrirRecado?: (m: Mensagem) => void;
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
  const evolucao = { id: 'evo', rotulo: 'Evol.', titulo: 'Variação do geral desde o início da temporada', num: true,
    valor: (j: Jogador) => jogo.ganhoGeral(j).temporada,
    render: (j: Jogador) => { const d = jogo.ganhoGeral(j).temporada; return d > 0 ? <span className="pos">▲ {d}</span> : d < 0 ? <span className="neg">▼ {-d}</span> : <span className="mudo">–</span>; } };
  const extra = aba === 'temporada'
    ? [
        { id: 'j', rotulo: 'J', valor: (j: Jogador) => j.temporada.jogos, num: true },
        { id: 'g', rotulo: 'Gols', valor: (j: Jogador) => j.temporada.gols, num: true },
        { id: 'a', rotulo: 'Assist.', valor: (j: Jogador) => j.temporada.assistencias, num: true },
        { id: 'nota', rotulo: 'Nota', valor: (j: Jogador) => (j.temporada.jogos ? j.temporada.notaSoma / j.temporada.jogos : 0), render: (j: Jogador) => (j.temporada.jogos ? (j.temporada.notaSoma / j.temporada.jogos).toFixed(2) : '—'), num: true },
      ]
    : aba === 'contratos'
      ? [
          { id: 'sal', rotulo: 'Salário', valor: (j: Jogador) => j.contrato?.salario ?? 0, render: (j: Jogador) => dinheiro(j.contrato?.salario ?? 0), num: true },
          { id: 'fim', rotulo: 'Até', valor: (j: Jogador) => j.contrato?.fim ?? 0, render: (j: Jogador) => <span className={j.contrato && j.contrato.fim <= jogo.estado.temporada ? 'neg' : ''}>{j.contrato?.fim}</span>, num: true },
        ]
      : [evolucao];
  return (
    <>
      <div className="cabecalho">
        <div><h1>Elenco</h1><p className="lead" style={{ margin: 0 }}>{elenco.length} jogadores · folha de {dinheiro(folhaSalarial(elenco))} por mês. Clique num jogador para ver a ficha.</p></div>
        <Segmentado opcoes={[{ v: 'geral', rotulo: 'Visão geral' }, { v: 'temporada', rotulo: 'Temporada' }, { v: 'contratos', rotulo: 'Contratos' }]} valor={aba} aoMudar={setAba} />
      </div>
      <TabelaOrdenavel linhas={elenco} colunas={colunasJogador(jogo, extra)} chave={(j) => j.id} aoClicar={abrirJogador} ordemInicial="pos" />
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
        <div><h1>Calendário</h1><p className="lead" style={{ margin: 0 }}>Temporada {jogo.estado.temporada}</p></div>
        <Segmentado opcoes={[{ v: 'grade', rotulo: 'Calendário' }, { v: 'lista', rotulo: 'Lista' }]} valor={vista} aoMudar={setVista} />
      </div>
      {vista === 'grade' ? <CalendarioMes jogo={jogo} partidas={lista} abrirPartida={abrirPartida} /> : <table>
        <thead><tr><th>Data</th><th className="n">Rod.</th><th>Mandante</th><th className="n">Placar</th><th>Visitante</th><th></th></tr></thead>
        <tbody>
          {lista.map((p) => {
            const r = resultadoPara(jogo, p, clube.id);
            return (
              <tr key={p.id} className={p.jogada ? 'clicavel' : ''} onClick={() => p.jogada && abrirPartida(p)}>
                <td className="mudo">{formatarData(p.dia)}</td><td className="n">{p.rodada}</td>
                <td><NomeClube clube={jogo.clube(p.mandanteId)} tamanho={16} /></td>
                <td className="n">{p.placar ? `${p.placar[0]} : ${p.placar[1]}` : '—'}</td>
                <td><NomeClube clube={jogo.clube(p.visitanteId)} tamanho={16} /></td>
                <td>{r && <Forma ultimos={[r]} />}</td>
              </tr>
            );
          })}
        </tbody>
      </table>}
    </>
  );
}

// Tabela
export function TabelaTela({ jogo, abrirPartida, abrirJogador }: PropsTela) {
  const meu = jogo.estado.gestor.clubeId;
  const comps = jogo.ligas().sort((a, b) => a.nivel - b.nivel);
  const grupos = comps.filter((c) => c.grupo?.de === 'serie-d'), seletivas = jogo.seletiva.grupos();
  const brasileiras = comps.filter((c) => (c.pais ?? 'BRA') === 'BRA' && !c.grupo);
  const exterior = comps.filter((c) => (c.pais ?? 'BRA') !== 'BRA').sort((a, b) => (a.nomePais ?? '').localeCompare(b.nomePais ?? '') || a.nivel - b.nivel);
  const paisesExterior = [...new Set(exterior.map((c) => c.nomePais ?? c.pais ?? ''))];
  const gruposCont = (chave: string) => Object.values(jogo.estado.competicoes).filter((c) => c.continental?.copa === chave).sort((a, b) => a.id.localeCompare(b.id, 'pt-BR', { numeric: true }));
  const temCont = (chave: string) => gruposCont(chave).length > 0;
  const ORDEM_CONT = ['lib', 'sul', 'reg-ne', 'reg-sulse', 'reg-verde', 'ucl', 'uel', 'uecl', 'cafcl', 'cafcc', 'afccl', 'afc2', 'ccc', 'mundial', 'intercontinental'];
  const contChaves = ORDEM_CONT.filter((k) => temCont(k) || !!jogo.estado.copas?.[k]);
  const estaduais = Object.values(jogo.estado.competicoes).filter((c) => c.estadual).sort((a, b) => a.nomeCurto.localeCompare(b.nomeCurto));
  const [compId, setCompId] = useState(meu ? jogo.competicaoDoClube(meu).id : comps[0].id);
  const [copaAberta, setCopaAberta] = useState<string | null>(null);
  const comp = jogo.estado.competicoes[compId];
  const copasDe = (pais?: string) => jogo.copas.regras().filter((r) => r.preliminar && r.pais === pais && jogo.estado.copas?.[r.id]);
  const copaNacional = copaAberta ? jogo.copas.regras().find((r) => r.id === copaAberta && r.preliminar) ?? null : null;
  const contAberta = copaAberta && contChaves.includes(copaAberta) ? copaAberta : comp.continental?.copa ?? null;
  const minhaDeForaId = meu && (jogo.competicaoDoClube(meu).pais ?? 'BRA') !== 'BRA' ? jogo.competicaoDoClube(meu).id : null;
  const topo = copaAberta === 'supercopas' ? 'supercopas' : copaAberta === 'copa-br' || copaAberta === 'acesso-b' ? copaAberta : contAberta ? contAberta : comp.estadual ? 'estaduais' : comp.grupo?.de === 'seletiva' ? 'seletiva' : comp.grupo || copaAberta === 'serie-d' ? 'serie-d' : minhaDeForaId === compId ? compId : (comp.pais ?? 'BRA') !== 'BRA' ? 'exterior' : compId;
  const minhaLiga = meu ? jogo.competicaoDoClube(meu) : null, minhaDeFora = minhaLiga && (minhaLiga.pais ?? 'BRA') !== 'BRA' ? minhaLiga : null;
  const opcoesTopo = [...(minhaDeFora ? [{ v: minhaDeFora.id, rotulo: minhaDeFora.nomeCurto }] : []), ...brasileiras.map((c) => ({ v: c.id, rotulo: c.nomeCurto })), ...(grupos.length ? [{ v: 'serie-d', rotulo: 'Série D' }] : []), ...(seletivas.length ? [{ v: 'seletiva', rotulo: 'Seletiva' }] : []), ...(jogo.estado.copas?.['copa-br'] ? [{ v: 'copa-br', rotulo: jogo.nomeCopa('copa-br', true) }] : []), ...(jogo.estado.copas?.['acesso-b'] ? [{ v: 'acesso-b', rotulo: jogo.nomeCopa('acesso-b', true) }] : []), ...(estaduais.length ? [{ v: 'estaduais', rotulo: 'Estaduais' }] : []), ...(jogo.copas.supercopas().length ? [{ v: 'supercopas', rotulo: 'Supercopas' }] : []), ...contChaves.map((k) => ({ v: k, rotulo: jogo.copas.regra(k)?.nomeCurto ?? k })), ...(exterior.length ? [{ v: 'exterior', rotulo: 'Exterior' }] : [])];
  // primeiro o que o seu clube disputa; o resto fica guardado em "Outras"
  const disputo = (v: string): boolean => !!meu && (v === minhaDeFora?.id || !!jogo.estado.competicoes[v]?.clubes.includes(meu) || (v === 'serie-d' && grupos.some((g) => g.clubes.includes(meu))) || (v === 'seletiva' && seletivas.some((g) => g.clubes.includes(meu))) || (v === 'estaduais' && estaduais.some((c) => c.clubes.includes(meu))) || (v === 'supercopas' && jogo.estado.partidas.some((p) => p.competicaoId.startsWith('super-') && (p.mandanteId === meu || p.visitanteId === meu))) || (contChaves.includes(v) && gruposCont(v).some((g) => g.clubes.includes(meu))) || jogo.estado.partidas.some((p) => p.competicaoId === v && (p.mandanteId === meu || p.visitanteId === meu)));
  const [todas, setTodas] = useState(false), minhas = opcoesTopo.filter((o) => disputo(o.v)), guardadas = minhas.length ? opcoesTopo.length - opcoesTopo.filter((o) => disputo(o.v) || o.v === topo).length : 0, mostradas = todas || !minhas.length ? opcoesTopo : opcoesTopo.filter((o) => disputo(o.v) || o.v === topo);
  const grupoDe = (v: string) => (contChaves.includes(v) ? 'cont' : v === minhaDeFora?.id ? 'meu' : v === 'exterior' ? 'ext' : 'br');
  const irTopo = (v: string) => {
    if (v === 'copa-br' || v === 'acesso-b' || v === 'supercopas') { setCopaAberta(v); return; }
    setCopaAberta(null);
    if (contChaves.includes(v)) { const gs = gruposCont(v); if (!gs.length) { setCopaAberta(v); return; } if (jogo.estado.copas?.[v]?.fases.length && (!meu || !gs.some((g) => g.clubes.includes(meu)) || jogo.estado.partidas.some((p) => p.competicaoId === v && (p.mandanteId === meu || p.visitanteId === meu)))) { setCompId(gs[0].id); setCopaAberta(v); return; } setCompId((meu && gs.find((g) => g.clubes.includes(meu))?.id) || gs[0].id); return; }
    if (v === 'exterior') { setCompId(exterior[0].id); return; }
    if (v === 'estaduais') { setCompId((meu && jogo.estadualDo(meu)?.id) || estaduais[0].id); return; }
    if (v === 'seletiva') { setCompId((meu && seletivas.find((g) => g.clubes.includes(meu))?.id) || seletivas[0].id); return; }
    if (v === 'serie-d') { const meuGrupo = meu && jogo.competicaoDoClube(meu).grupo?.de === 'serie-d' ? jogo.competicaoDoClube(meu).id : grupos[0].id; setCompId(meuGrupo); } else setCompId(v);
  };
  const tab = jogo.tabela(compId), playoff = jogo.copas.playoffDe(comp);
  const [vista, setVista] = useState<'tab' | 'rod' | 'art'>('tab');
  const verArt = vista === 'art';
  const partidasComp = jogo.estado.partidas.filter((p) => p.competicaoId === compId);
  const ultimaJogada = Math.max(1, ...partidasComp.filter((p) => p.jogada).map((p) => p.rodada));
  const [rodada, setRodada] = useState(ultimaJogada);
  const totalRodadas = Math.max(1, ...partidasComp.map((p) => p.rodada));
  return (
    <>
      <div className="faixa-competicoes" role="tablist" aria-label="Competição">
        {mostradas.map((o, i) => (
          <button key={o.v} role="tab" aria-selected={topo === o.v} className={i > 0 && grupoDe(o.v) !== grupoDe(mostradas[i - 1].v) ? 'novo-grupo' : ''} onClick={() => irTopo(o.v)}>
            {o.v !== 'exterior' && o.v !== 'estaduais' && o.v !== 'supercopas' ? <LogoCompeticao jogo={jogo} id={o.v} tamanho={26} rotulo={o.rotulo} /> : <span className="logo-comp sigla" style={{ width: 26, height: 26, fontSize: 14 }}>{o.v === 'exterior' ? 'EXT' : o.v === 'supercopas' ? 'SC' : 'UF'}</span>}
            <span>{o.rotulo}</span>
          </button>
        ))}
        {(guardadas > 0 || todas) && minhas.length > 0 && <button className="mais-comps" aria-expanded={todas} onClick={() => setTodas(!todas)}>{todas ? 'Só as do seu clube' : `Outras ${guardadas}`}</button>}
      </div>
      {topo === 'supercopas' ? <Supercopas jogo={jogo} abrirPartida={abrirPartida} /> : <>
      <div className="cabecalho">
        <TacaDaVez jogo={jogo} id={copaAberta ?? (comp.estadual ? comp.estadual.copa : compId)} />
        <h1 className="titulo-comp">{copaAberta ? jogo.copas.nome(copaAberta) + ((comp.estadual && topo === 'estaduais') || topo === contAberta ? ' · mata-mata' : '') : comp.continental ? comp.nome : (comp.pais ?? 'BRA') !== 'BRA' ? (comp.nome.includes(comp.nomePais ?? '') ? comp.nome : `${comp.nome} · ${comp.nomePais ?? ''}`) : comp.grupo ? `${comp.grupo.de === 'seletiva' ? 'Seletiva da Série D' : 'Série D'} · ${comp.grupo.rotulo}` : comp.estadual ? `${comp.nome} · primeira fase` : comp.nome}</h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>

          {comp.estadual && topo === 'estaduais' && (
            <>
              <select aria-label="Estadual" value={compId} onChange={(e) => { setCopaAberta(null); setCompId(e.target.value); }}>
                {estaduais.map((c) => <option key={c.id} value={c.id}>{c.nomeCurto} ({c.estadual!.uf})</option>)}
              </select>
              <Segmentado opcoes={[{ v: 'fase', rotulo: 'Primeira fase' }, { v: 'mata', rotulo: 'Mata-mata' }]} valor={copaAberta ? 'mata' : 'fase'} aoMudar={(v) => setCopaAberta(v === 'mata' ? comp.estadual!.copa : null)} />
            </>
          )}
          {contAberta && topo === contAberta && (
            <select aria-label="Grupo" value={copaAberta === contAberta ? 'mata' : compId} onChange={(e) => { if (e.target.value === 'mata') setCopaAberta(contAberta); else { setCopaAberta(null); setCompId(e.target.value); } }}>
              {gruposCont(contAberta).map((g) => <option key={g.id} value={g.id}>{g.continental!.rotulo}</option>)}
              <option value="mata">Mata-mata</option>
            </select>
          )}
          {(topo === 'exterior' || topo === minhaDeForaId) && (
            <select aria-label="Liga do exterior" value={copaNacional?.id ?? compId} onChange={(e) => { const v = e.target.value; if (jogo.estado.competicoes[v]) { setCopaAberta(null); setCompId(v); } else { setCompId(exterior.find((c) => c.pais === jogo.copas.regra(v)?.pais)!.id); setCopaAberta(v); } }}>
              {paisesExterior.map((pais) => (
                <optgroup key={pais} label={pais}>{exterior.filter((c) => (c.nomePais ?? c.pais) === pais).map((c) => <option key={c.id} value={c.id}>{c.nomeCurto}</option>)}{copasDe(exterior.find((c) => (c.nomePais ?? c.pais) === pais)?.pais).map((c) => <option key={c.id} value={c.id}>{c.nomeCurto}</option>)}</optgroup>
              ))}
            </select>
          )}
          {topo === 'seletiva' && (
            <select aria-label="Grupo da seletiva" value={compId} onChange={(e) => setCompId(e.target.value)}>
              {seletivas.map((g) => <option key={g.id} value={g.id}>{g.grupo!.rotulo}</option>)}
            </select>
          )}
          {topo === 'serie-d' && (
            <select aria-label="Grupo da Série D" value={copaAberta === 'serie-d' ? 'mata' : compId} onChange={(e) => { if (e.target.value === 'mata') setCopaAberta('serie-d'); else { setCopaAberta(null); setCompId(e.target.value); } }}>
              {grupos.map((g) => <option key={g.id} value={g.id}>{g.grupo!.rotulo}</option>)}
              <option value="mata">Mata-mata</option>
            </select>
          )}
          {copaAberta ? <Segmentado opcoes={[{ v: 'tab', rotulo: 'Chave' }, { v: 'art', rotulo: 'Líderes' }]} valor={verArt ? 'art' : 'tab'} aoMudar={setVista} /> : <Segmentado opcoes={[{ v: 'tab', rotulo: 'Classificação' }, { v: 'rod', rotulo: 'Rodadas' }, { v: 'art', rotulo: 'Líderes' }]} valor={vista} aoMudar={setVista} />}
        </div>
      </div>
      {meu && (compId === jogo.competicaoDoClube(meu).id && !copaAberta || contAberta) && <CaminhoMundial jogo={jogo} clubeId={meu} />}
      {verArt ? <Lideres jogo={jogo} compId={copaAberta ?? compId} abrirJogador={abrirJogador} /> : copaAberta ? <ChaveCopa jogo={jogo} copaId={copaAberta} abrirPartida={abrirPartida} /> : vista === 'rod' ? (
        <div className="bloco">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <button className="btn" onClick={() => setRodada((r) => Math.max(1, r - 1))} disabled={rodada <= 1} aria-label="Rodada anterior">‹</button>
            <h2 style={{ margin: 0 }}>Rodada {rodada} de {totalRodadas}</h2>
            <button className="btn" onClick={() => setRodada((r) => Math.min(totalRodadas, r + 1))} disabled={rodada >= totalRodadas} aria-label="Próxima rodada">›</button>
          </div>
          <table><tbody>
            {partidasComp.filter((p) => p.rodada === rodada).sort((a, b) => a.dia - b.dia).map((p) => (
              <tr key={p.id} className={`${p.jogada ? 'clicavel' : ''} ${p.mandanteId === meu || p.visitanteId === meu ? 'destaque' : ''}`} onClick={() => p.jogada && abrirPartida(p)}>
                <td className="mudo">{formatarDataCurta(p.dia)}</td>
                <td style={{ textAlign: 'right' }}><NomeClube clube={jogo.clube(p.mandanteId)} tamanho={16} curto /></td>
                <td className="n" style={{ fontWeight: 700, width: 70, textAlign: 'center' }}>{p.placar ? `${p.placar[0]} : ${p.placar[1]}` : 'x'}</td>
                <td><NomeClube clube={jogo.clube(p.visitanteId)} tamanho={16} curto /></td>
              </tr>
            ))}
          </tbody></table>
        </div>
      ) : (
        <table>
          <thead><tr><th className="n">#</th><th>Clube</th><th className="n">P</th><th className="n">J</th><th className="n">V</th><th className="n">E</th><th className="n">D</th><th className="n">GP</th><th className="n">GC</th><th className="n">SG</th><th>Últimos</th></tr></thead>
          <tbody>
            {tab.map((l, i) => {
              const acesso = (comp.acesso && i < jogo.copas.vagasDiretas(comp)) || (comp.grupo && i < (comp.grupo.de === 'seletiva' ? 1 : 4)) || (comp.continental && i < (comp.rodadasDaFase ? 8 : 2)) || (comp.estadual && i < (jogo.copas.regra(comp.estadual.copa)?.grupos?.classificados ?? 0));
              const queda = (comp.rebaixamento && i >= tab.length - comp.rebaixamento.vagas) || (comp.grupo?.de === 'serie-d' && seletivas.length > 0 && i === tab.length - 1);
              const zonas = jogo.zonasContinentais(comp);
              const zi = zonas.findIndex((z) => i < z.ate);
              const vagasLib = zonas[0]?.ate ?? 0;
              const zonaCont = zi === 0 ? 'zona-lib' : zi === 1 ? 'zona-sul' : zi === 2 ? 'zona-conf' : '';
              return (
                <tr key={l.clubeId} className={`${l.clubeId === meu ? 'destaque' : ''} ${(comp.rodadasDaFase && comp.continental && i >= 8 && i < 24) || (playoff && i + 1 >= playoff.de && i + 1 <= playoff.ate) ? 'zona-sul' : ''} ${acesso || (comp.nivel === 1 && i === 0 && !vagasLib) ? 'zona-acesso' : ''} ${zonaCont} ${queda ? 'zona-queda' : ''}`} data-clube={l.clubeId} onClick={() => verClube(l.clubeId)} title={zi >= 0 ? `Vaga na ${zonas[zi].curto}. Clique para ver o time.` : 'Clique para ver o time'}>
                  <td className="n">{i + 1}</td><td><NomeClube clube={jogo.clube(l.clubeId)} tamanho={18} />{comp.estadual && i < jogo.vagasCopaPeloEstadual(comp) && <span className="selo-vaga" title={`Os primeiros da primeira fase e o campeão do estadual jogam a ${jogo.nomeCopa('copa-br')} do ano seguinte`}>vaga na {jogo.nomeCopa('copa-br')}</span>}</td>
                  <td className="n" style={{ fontWeight: 700 }}>{l.pontos}</td><td className="n">{l.jogos}</td><td className="n">{l.vitorias}</td><td className="n">{l.empates}</td><td className="n">{l.derrotas}</td>
                  <td className="n">{l.golsPro}</td><td className="n">{l.golsContra}</td><td className="n">{l.saldo}</td><td><Forma ultimos={l.ultimos} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {!copaAberta && vista === 'tab' && (
        <p className="legenda-tabela mudo">
          {comp.estadual ? `Os ${jogo.copas.regra(comp.estadual.copa)?.grupos?.classificados ?? 0} primeiros vão ao mata-mata. Os ${jogo.vagasCopaPeloEstadual(comp)} primeiros e o campeão jogam a ${jogo.nomeCopa('copa-br')} do ano seguinte.`
            : comp.grupo ? (comp.grupo.de === 'seletiva' ? 'O primeiro de cada grupo sobe para a Série D. As 8 melhores campanhas de clubes sem divisão nos estaduais também sobem.' : `Os 4 primeiros vão ao mata-mata, e os semifinalistas sobem para a Série C.${seletivas.length ? ' O último do grupo perde a vaga na Série D.' : ''}`)
            : comp.rodadasDaFase ? 'Os 8 primeiros vão direto às oitavas. Do 9º ao 24º, repescagem. Do 25º em diante, eliminados.' : comp.continental ? 'Os dois primeiros do grupo passam ao mata-mata.'
            : jogo.zonasContinentais(comp).length ? `${jogo.zonasContinentais(comp).map((z, k, l) => `${['Verde', 'Azul', 'Roxo'][k]}: ${z.curto} (${(k ? l[k - 1].ate : 0) + 1}º a ${z.ate}º)`).join('. ')}.${jogo.vagasPorCopa(comp.pais ?? 'BRA').map((v) => ` O título da ${v.copa} também vale vaga: ${v.destino}.`).join('')}${comp.rebaixamento ? ` Os ${comp.rebaixamento.vagas} últimos caem.` : ''}`
            : comp.acesso || comp.rebaixamento ? `${comp.acesso ? playoff ? `Os ${jogo.copas.vagasDiretas(comp)} primeiros sobem. Do ${playoff.de}º ao ${playoff.ate}º, playoffs por mais duas vagas.` : `Os ${comp.acesso.vagas} primeiros sobem.` : ''} ${comp.rebaixamento ? `Os ${comp.rebaixamento.vagas} últimos caem.` : ''}` : ''}
        </p>
      )}
      </>}
    </>
  );
}

// Finanças
/** A taça da competição aberta e quem a levantou por último. */
function TacaDaVez({ jogo, id }: { jogo: Jogo; id: string }) {
  const chave = chaveLogo(jogo, id), ultimo = [...jogo.estado.historico].reverse().find((h) => h.campeoes[chave]), dono = ultimo && jogo.estado.clubes[ultimo.campeoes[chave]];
  return <div className="taca-da-vez"><Trofeu jogo={jogo} id={id} tamanho={92} classe="brilha" />{dono && <span className="mudo" title={`Campeão de ${ultimo!.temporada}`}><Escudo clube={dono} tamanho={20} /> {ultimo!.temporada}</span>}</div>;
}

/** Chaveamento de uma copa em mata-mata, fase por fase. */
function ChaveCopa({ jogo, copaId, abrirPartida }: { jogo: Jogo; copaId: string; abrirPartida: (p: Partida) => void }) {
  const copa = jogo.estado.copas?.[copaId];
  const meu = jogo.estado.gestor.clubeId;
  const regra = jogo.copas.regra(copaId);
  if (!copa && regra?.estadual) return <p className="vazio">O mata-mata começa quando terminar a primeira fase: os {regra.grupos?.classificados} primeiros avançam.</p>;
  if (!copa) return <p className="vazio">{copaId === 'serie-d' ? 'O mata-mata começa quando terminar a fase de grupos: os 4 primeiros de cada grupo avançam e os 4 semifinalistas sobem para a Série C.' : 'A copa ainda não começou.'}</p>;
  const fases = copa.fases.map((f, i) => ({ f, i })).filter(({ f }) => f);
  const ida = (p: Partida) => (p.ida ? jogo.copas.daIda(p) : null);
  const achar = (id: string) => jogo.estado.partidas.find((p) => p.id === id);
  const linha = (p: Partida, lado: 0 | 1) => {
    const id = lado === 0 ? p.mandanteId : p.visitanteId;
    const c = jogo.clube(id);
    const venceu = p.vencedorId === id, caiu = !!p.vencedorId && !venceu;
    return (
      <div className={`chave-time${venceu ? ' venceu' : ''}${caiu ? ' caiu' : ''}${id === meu ? ' meu' : ''}`}>
        <Escudo clube={c} tamanho={20} /><span className="chave-nome">{c.nomeCurto}</span>
        {ida(p) && <span className="num mudo" title="Gols no jogo de ida">{ida(p)![lado]}</span>}<b className="num">{p.placar ? p.placar[lado] : ''}{p.penaltis ? <small> ({p.penaltis[lado]})</small> : null}</b>
      </div>
    );
  };
  return (
    <div className="chave">
      {copa.campeao && <div className="campeao-copa"><Trofeu jogo={jogo} id={copaId} tamanho={84} /><div><small className="mudo">Campeão {copa.temporada}</small><NomeClube clube={jogo.clube(copa.campeao)} tamanho={28} /></div></div>}
      {!copa.campeao && jogo.copas.formato(copaId).neutro.includes('Final') && jogo.copas.sedeDoAno(copaId) && <p className="mudo">Final em {jogo.copas.sedeDoAno(copaId)!.nome}</p>}
      <div className="chave-arvore">
        {fases.map(({ f, i }, k) => {
          const partidas = f.partidas.map(achar).filter((p): p is Partida => !!p);
          return (
            <div key={i} className={`chave-coluna${k === fases.length - 1 ? ' final' : ''}`}>
              {k === fases.length - 1 && !copa.campeao && valeTaca({ fase: f.nome } as Partida) && <Trofeu jogo={jogo} id={copaId} tamanho={110} classe="brilha" />}
              <h3>{f.nome}<span className="mudo"> · {formatarDataCurta(f.dia)}{partidas[0]?.ida ? ' · ida e volta' : partidas[0] && jogo.copas.neutro(partidas[0]) ? ` · ${jogo.copas.sede(partidas[0]).nome}` : ''}</span></h3>
              <div className="chave-jogos">
                {partidas.length === 0 && <div className="chave-jogo vazio"><span className="mudo">a definir</span></div>}
                {partidas.map((p) => (
                  <div key={p.id} className={`chave-jogo${p.jogada ? ' clicavel' : ''}${p.mandanteId === meu || p.visitanteId === meu ? ' destaque' : ''}`} onClick={() => p.jogada && abrirPartida(p)} title={p.jogada ? 'Ver relatório da partida' : formatarDataCurta(p.dia)}>
                    {linha(p, 0)}{linha(p, 1)}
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
  const c = jogo.caminhoMundial(clubeId), [ver, setVer] = useState(false);
  if (!c) return null;
  const confed = jogo.confedDa(jogo.competicaoDoClube(clubeId))!, todos = jogo.ranking.tabela(confed, 400), lugar = todos.findIndex((x) => x.clubeId === clubeId) + 1, corte = Math.max(0, c.vagas - new Set(c.campeoes.map((x) => x.id)).size), anos = jogo.ranking.anos();
  const passos = [
    { id: jogo.competicaoDoClube(clubeId).id, feito: c.naCopa, titulo: c.naCopa ? 'Vaga conquistada' : c.liga.principal ? `Fique entre os ${c.liga.vagas} primeiros` : 'Suba até a primeira divisão', texto: c.liga.nome },
    { id: c.copa.id, feito: c.classificado, titulo: c.classificado ? 'Campeão do continente' : 'Seja campeão', texto: `${c.copa.nome}, até ${c.ano}` },
    { id: 'mundial', feito: false, titulo: c.classificado ? 'Classificado!' : `${c.vagas} vagas do continente`, texto: `Mundial de Clubes ${c.ano}` },
  ];
  return (
    <div className="caminho-mundial" aria-label="Caminho até o Mundial de Clubes">
      <LogoCompeticao jogo={jogo} id={jogo.pacote.logosCompeticoes?.fifa ? 'fifa' : 'mundial'} tamanho={54} />
      {passos.map((p) => <div key={p.id} className={p.feito ? 'feito' : ''}><LogoCompeticao jogo={jogo} id={p.id} tamanho={34} /><span><strong>{p.titulo}</strong><small>{p.texto}</small></span></div>)}
      {c.campeoes.length > 0 && <p className="mudo">Já garantidos: {[...new Set(c.campeoes.map((x) => jogo.clube(x.id).nomeCurto))].join(', ')}</p>}
      <button className="btn" aria-expanded={ver} onClick={() => setVer(!ver)}>Ranking de clubes{lugar ? `: você é o ${lugar}º` : ''} {ver ? '▴' : '▾'}</button>
      {ver && <div className="ranking-clubes"><p title="3 pontos por vitória, 1 por empate e 3 por fase alcançada nas copas do continente, nos últimos quatro anos. A copa principal vale inteiro.">Os campeões do continente têm vaga. As que sobram vão para os primeiros do ranking, no máximo dois por país.</p><table><thead><tr><th>#</th><th>Clube</th>{anos.map((a) => <th key={a} className="n">{a}</th>)}<th className="n">Total</th></tr></thead><tbody>{todos.slice(0, 12).concat(lugar > 12 ? [todos[lugar - 1]] : []).map((x) => { const i = todos.indexOf(x); return <tr key={x.clubeId} data-clube={x.clubeId} className={`${x.clubeId === clubeId ? 'destaque' : ''}${i < corte ? ' vaga' : ''}`}><td className="n">{i + 1}</td><td><Escudo clube={jogo.clube(x.clubeId)} tamanho={22} /> {jogo.clube(x.clubeId).nomeCurto}</td>{x.porAno.map((v, k) => <td key={k} className="n mudo">{String(v).replace('.', ',')}</td>)}<td className="n"><b>{String(x.total).replace('.', ',')}</b></td></tr>; })}</tbody></table></div>}
    </div>
  );
}

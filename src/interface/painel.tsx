/** Início: o calendário, o próximo jogo, o que pede decisão (cada um com o botão que resolve) e o clube hoje. */
import { resumoCondicoes } from '../aplicacao/condicoes';
import { dinheiro } from '../aplicacao/jogo';
import { rotuloConfianca } from '../nucleo/administracao/diretoria';
import { faixaNota } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador, Partida } from '../nucleo/entidades/tipos';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { useState, type ReactNode } from 'react';
import { pedeResposta } from '../aplicacao/conselhos';
import { ilustrar } from '../aplicacao/ilustracao';
import { ContratosNoFim } from './contratos';
import { FaixaCalendario } from './faixa-calendario';
import { marcarGuia } from './guia';
import { Icone } from './icones';
import { Imagem } from './recado';
import { verClube } from './time';
import { Escudo, Forma, Segmentado } from './componentes';
import { FundoEstadio } from './ambiente';
import { LogoCompeticao } from './logo-competicao';
import { SonhoDaCarreira } from './sonho';
import { Trofeu, valeTaca } from './trofeu';
import { Valor } from './movimento';
import { FotoJogador } from './foto';
import { notaMedia } from './cartao-jogador';
import type { PropsTela } from './telas';
import { ListaDesafios, ListaMetas } from './gestor';
import { LIVRES, PREPAROS } from '../aplicacao/decisao';

function resultado(p: Partida, clubeId: string): 'V' | 'E' | 'D' {
  const [a, b] = p.mandanteId === clubeId ? p.placar! : [p.placar![1], p.placar![0]];
  return a > b ? 'V' : a < b ? 'D' : 'E';
}

/** Nos dias antes de um jogo que vale muito: quanto falta e como preparar o grupo. */
function SemanaDaDecisao({ jogo, atualizar }: { jogo: PropsTela['jogo']; atualizar: () => void }) {
  const [disse, setDisse] = useState(''), s = jogo.decisao.semana(), livre = s ? null : jogo.decisao.livre();
  if (disse) return <section className="ini-semana"><div><h3>Semana livre</h3></div><p className="ini-semana-feito">{disse}</p></section>;
  if (livre !== null) return <section className="ini-semana livre"><div><h3>Semana livre</h3><p>{livre >= 30 ? 'Sem jogo marcado por enquanto.' : `São ${livre} dias até o próximo jogo.`} O que fazer?</p></div>{LIVRES.map((x) => <button key={x.id} onClick={() => { setDisse(jogo.decisao.usarTempo(x.id).motivo); atualizar(); }}><strong>{x.nome}</strong><span className="tt-bom">{x.bom}</span><span className="tt-ruim">{x.ruim}</span></button>)}</section>;
  if (!s) return null;
  return (
    <section className="ini-semana">
      <div><h3>Semana da decisão</h3><p>{jogo.copas.nome(s.partida.competicaoId)}{s.partida.fase ? `, ${s.partida.fase.toLowerCase()}` : ''}. {s.dias === 1 ? 'É amanhã.' : `Faltam ${s.dias} dias.`}</p></div>
      {s.feito ? <p className="ini-semana-feito"><strong>{s.feito.nome}</strong> {s.feito.bom}.</p> : PREPAROS.map((x) => <button key={x.id} onClick={() => { jogo.decisao.preparar(x.id); atualizar(); }}><strong>{x.nome}</strong><span className="tt-bom">{x.bom}</span><span className="tt-ruim">{x.ruim}</span></button>)}
    </section>
  );
}

export function PainelCarreira({ jogo, atualizar, abrirPartida, abrirJogador, irPara, avancarAte, abrirRecado }: PropsTela) {
  const [contratos, setContratos] = useState(false);
  const [objetivos, setObjetivos] = useState<'mes' | 'temporada'>('mes');
  const e = jogo.estado;
  const clube = jogo.clubeDoGestor()!;
  const g = e.gestor;
  const comp = jogo.competicaoDoClube(clube.id);
  const prox = jogo.proximaPartida(clube.id);
  const elenco = jogo.elenco(clube.id);
  const folha = folhaSalarial(elenco);

  // destaques do elenco
  const comJogos = elenco.filter((j) => j.temporada.jogos > 0);
  const destaques: { rotulo: string; j: Jogador; valor: string }[] = [];
  const art = [...comJogos].sort((a, b) => b.temporada.gols - a.temporada.gols)[0];
  if (art?.temporada.gols) destaques.push({ rotulo: 'Artilheiro', j: art, valor: `${art.temporada.gols} ${art.temporada.gols === 1 ? 'gol' : 'gols'}` });
  const gar = [...comJogos].sort((a, b) => b.temporada.assistencias - a.temporada.assistencias)[0];
  if (gar?.temporada.assistencias && gar.id !== art?.id) destaques.push({ rotulo: 'Garçom', j: gar, valor: `${gar.temporada.assistencias} assist.` });
  const melhor = comJogos.filter((j) => j.temporada.jogos >= 3).sort((a, b) => (notaMedia(b) ?? 0) - (notaMedia(a) ?? 0))[0];
  if (melhor && !destaques.some((d) => d.j.id === melhor.id)) destaques.push({ rotulo: 'Melhor nota', j: melhor, valor: (notaMedia(melhor) ?? 0).toFixed(2).replace('.', ',') });
  const emAlta = [...elenco].map((j) => ({ j, d: jogo.ganhoGeral(j).temporada })).sort((a, b) => b.d - a.d)[0];
  if (emAlta && emAlta.d > 0 && !destaques.some((d) => d.j.id === emAlta.j.id)) destaques.push({ rotulo: 'Em evolução', j: emAlta.j, valor: `+${emAlta.d} de geral` });
  if (destaques.length === 0) for (const j of [...elenco].sort((a, b) => overall(b) - overall(a)).slice(0, 3)) destaques.push({ rotulo: '', j, valor: '' });

  // o que pede uma decisão, cada um com o botão que resolve
  const jan = jogo.mercado.janelaAtual(), vencendo = jogo.contratos.pendentes(), cansados = jogo.emRiscoDeDesgaste(clube.id), pontos = jogo.vivencia.nivel().pontos, ofertas = [...e.caixa].reverse().filter(pedeResposta).slice(0, 3);
  const decidir: { id: string; ic: ReactNode; titulo: string; sub?: string; tom?: 'neg' | 'info'; botao: string; acao: () => void }[] = ofertas.map((m) => { const il = ilustrar(jogo, m); return { id: m.id, ic: <Imagem jogo={jogo} i={il} tamanho={40} />, titulo: m.titulo, sub: il.valor, botao: 'Ver', acao: () => abrirRecado?.(m) }; });
  if (jogo.preTemporada.aberta) decidir.push({ id: 'pre', ic: <Icone nome="partidas" tamanho={22} />, titulo: 'Planeje a pré-temporada', sub: `${jogo.preTemporada.volta().nome}, ${jogo.preTemporada.cabem()} amistosos livres`, botao: 'Abrir', acao: () => window.dispatchEvent(new CustomEvent('fim-temporada', { detail: 4 })) });
  if (vencendo.length) decidir.push({ id: 'contratos', ic: <Icone nome="contrato" tamanho={22} />, titulo: vencendo.length === 1 ? `Contrato de ${vencendo[0].apelido} no fim` : `${vencendo.length} contratos no fim`, sub: 'Dá para renovar todos juntos', botao: 'Decidir', acao: () => { marcarGuia('contratos'); setContratos(true); } });
  if (cansados.length && jogo.rodizioHoje === 'completo') decidir.push({ id: 'cansados', ic: <FotoJogador jogo={jogo} j={cansados[0]} tamanho={40} />, titulo: cansados.length === 1 ? `${cansados[0].apelido} está no limite` : `${cansados.length} jogadores no limite`, sub: 'Risco de lesão se jogarem', botao: 'Poupar', acao: () => { jogo.rodizioHoje = 'misto'; atualizar(); } });
  if (jan && jan.fim - e.dia <= 5) decidir.push({ id: 'janela', ic: <Icone nome="mercado" tamanho={22} />, titulo: jan.fim - e.dia <= 0 ? 'Último dia da janela' : `A janela fecha em ${jan.fim - e.dia} dias`, botao: 'Mercado', acao: () => irPara?.('mercado') });
  if (clube.financas.saldo < 0) decidir.push({ id: 'caixa', tom: 'neg', ic: <Icone nome="financas" tamanho={22} />, titulo: 'Caixa no vermelho', sub: dinheiro(clube.financas.saldo), botao: 'Resolver', acao: () => irPara?.('financas') });
  if (folha > clube.financas.limiteFolha) decidir.push({ id: 'folha', tom: 'neg', ic: <Icone nome="financas" tamanho={22} />, titulo: 'Folha acima do limite', sub: `${dinheiro(folha - clube.financas.limiteFolha)} a mais`, botao: 'Ver folha', acao: () => irPara?.('financas') });
  if (elenco.length < 20) decidir.push({ id: 'curto', tom: 'neg', ic: <Icone nome="elenco" tamanho={22} />, titulo: `Elenco curto: ${elenco.length} jogadores`, botao: 'Buscar', acao: () => irPara?.('mercado') });
  if (!g.tecnico) decidir.push({ id: 'tecnico', tom: 'info', ic: <Icone nome="gestor" tamanho={22} />, titulo: 'Crie a cara do seu técnico', sub: 'Rosto, roupa e mania', botao: 'Criar', acao: () => { irPara?.('gestor'); setTimeout(() => document.querySelector<HTMLElement>('.voce-quem button')?.click(), 80); } });
  if (!g.sonho && jogo.memoria.opcoesDeSonho().length) decidir.push({ id: 'sonho', tom: 'info', ic: <Icone nome="alvo" tamanho={22} />, titulo: 'Escolha o sonho da carreira', botao: 'Escolher', acao: () => { irPara?.('gestor'); setTimeout(() => document.querySelector('.sonho')?.scrollIntoView({ block: 'center' }), 80); } });
  if (pontos > 0) decidir.push({ id: 'talento', tom: 'info', ic: <Icone nome="gestor" tamanho={22} />, titulo: `${pontos} ${pontos === 1 ? 'ponto' : 'pontos'} de talento`, botao: 'Usar', acao: () => irPara?.('gestor') });
  const espacos = jogo.patrocinios.vagos().filter((x) => jogo.patrocinios.ofertas(x.id).length).length; if (espacos) decidir.push({ id: 'patrocinio', ic: <Icone nome="patrocinios" tamanho={22} />, titulo: espacos === 1 ? 'Propostas de patrocínio' : `Patrocínio: ${espacos} espaços à venda`, sub: 'Compare as marcas e assine', botao: 'Ver', acao: () => irPara?.('patrocinios') });
  const vagas = jogo.treino.vagasUteis(); if (vagas > 0) decidir.push({ id: 'treino', tom: 'info', ic: <Icone nome="treino" tamanho={22} />, titulo: `${vagas} ${vagas === 1 ? 'vaga livre' : 'vagas livres'} no treino`, botao: 'Preencher', acao: () => { jogo.treino.preencher(); atualizar(); } });
  const dias_ = (n: number) => (n === 1 ? '1 dia' : `${n} dias`), fora = [...elenco.filter((j) => j.lesaoDias > 0).map((j) => `${j.apelido} volta em ${dias_(j.lesaoDias)}`), ...elenco.filter((j) => j.suspensoJogos > 0).map((j) => `${j.apelido} suspenso`)], pendurados = elenco.filter((j) => j.suspensoJogos <= 0 && jogo.suspensoes.pendurado(j));

  const adv = prox ? jogo.clube(prox.mandanteId === clube.id ? prox.visitanteId : prox.mandanteId) : null;
  const formaDe = (id: string) => jogo.partidasDoClube(id).filter((p) => p.jogada).slice(-5).map((p) => resultado(p, id));
  const dias = prox ? prox.dia - e.dia : 0;
  const posDe = (id: string) => { const aqui = prox && jogo.estado.competicoes[prox.competicaoId], c = aqui && aqui.clubes.includes(id) && jogo.tabela(aqui.id).some((l) => l.jogos) ? aqui : jogo.competicaoDoClube(id); return `${jogo.tabela(c.id).findIndex((l) => l.clubeId === id) + 1}º ${c.nomeCurto}`; };

  const doJogo = prox && e.competicoes[prox.competicaoId], daTabela = doJogo && doJogo.clubes.includes(clube.id) && !e.copas?.[doJogo.id] ? doJogo : comp, linhas = jogo.tabela(daTabela.id), meuLugar = linhas.findIndex((l) => l.clubeId === clube.id), de = Math.max(0, Math.min(linhas.length - 5, meuLugar - 2)), seguidos = (g.clubesSeguidos ?? []).filter((id) => e.clubes[id]);
  return (
    <div className="ini">
      <FaixaCalendario jogo={jogo} abrirPartida={abrirPartida} avancarAte={avancarAte} verJogo={(p) => verClube(p.mandanteId === clube.id ? p.visitanteId : p.mandanteId)} />
      <section className="ini-jogo">{prox && <FundoEstadio jogo={jogo} clube={jogo.clube(prox.mandanteId)} />}
        {prox && adv ? <>
          <header><strong><LogoCompeticao jogo={jogo} id={prox.competicaoId} tamanho={26} /> {jogo.copas.nome(prox.competicaoId)}, {prox.fase ?? `rodada ${prox.rodada}`}</strong>{jogo.vidaDoClube.classico(prox) && <span className="selo-classico" title="Estádio mais cheio e mais peso na moral e na diretoria">Clássico</span>}<b>{dias === 0 ? 'Hoje' : dias === 1 ? 'Amanhã' : `Em ${dias} dias`}</b></header>
          <div className="ini-duelo">
            {[jogo.clube(prox.mandanteId), jogo.clube(prox.visitanteId)].map((c, i) => <button key={c.id} className="ini-time" style={{ order: i * 2 }} onClick={() => verClube(c.id)} title={`Ver o ${c.nomeCurto}`}><Escudo clube={c} tamanho={96} /><strong>{c.nomeCurto}</strong><small>{posDe(c.id)}</small><Forma ultimos={formaDe(c.id)} /></button>)}
            <div className="ini-x" style={{ order: 1 }}>{valeTaca(prox) ? <Trofeu jogo={jogo} id={prox.competicaoId} tamanho={120} classe="brilha" /> : 'x'}</div>
          </div>
          <footer><span>{jogo.copas.contexto(prox) ? `${jogo.copas.contexto(prox)}. ` : ''}{jogo.copas.estadio(prox)}, {jogo.copas.neutro(prox) ? 'campo neutro' : prox.mandanteId === clube.id ? 'em casa' : 'fora'}{(() => { const c = dias <= 5 ? jogo.condicoesDe(prox) : undefined; return c ? `. ${resumoCondicoes(c)}` : ''; })()}</span>
            <button className="btn" onClick={() => verClube(adv.id)}>Ver o {adv.nomeCurto}</button><button className="btn" onClick={() => irPara?.('tatica')}>Ajustar tática</button></footer>
        </> : <div className="ini-ferias"><h2>Temporada encerrada</h2><p>Os dias agora passam de semana em semana. Aproveite para renovar, contratar e planejar a volta.</p><div className="linha-acoes"><button className="btn primario" onClick={() => window.dispatchEvent(new CustomEvent('fim-temporada', { detail: 4 }))}>Pré-temporada</button><button className="btn" onClick={() => window.dispatchEvent(new CustomEvent('fim-temporada', { detail: 0 }))}>Rever o ano</button><button className="btn" onClick={() => irPara?.('mercado')}>Mercado</button></div></div>}
      </section>
      <SemanaDaDecisao jogo={jogo} atualizar={atualizar} />
      <section className="ini-q">
        <h3>Para decidir {decidir.length > 0 && <b className="contador">{decidir.length}</b>}</h3>
        {decidir.length ? <div className="ini-dec">{decidir.slice(0, 5).map((d) => <div key={d.id} className={d.tom ?? ''}><span className="ic">{d.ic}</span><span><strong>{d.titulo}</strong>{d.sub && <small>{d.sub}</small>}</span><button className="btn" onClick={d.acao}>{d.botao}</button></div>)}{decidir.length > 5 && <button className="link" onClick={() => irPara?.('caixa')}>Mais {decidir.length - 5}</button>}</div> : <p className="mudo" style={{ margin: 0 }}>Nada espera por você. Pode continuar.</p>}
        {fora.length > 0 && <p className="ini-fora">Fora: {fora.slice(0, 4).join(', ')}{fora.length > 4 ? ` e mais ${fora.length - 4}` : ''}.</p>}
        {pendurados.length > 0 && <p className="ini-fora" title="Mais um cartão amarelo e não joga a partida seguinte">Pendurados: {pendurados.slice(0, 5).map((j) => j.apelido).join(', ')}{pendurados.length > 5 ? ' e outros' : ''}.</p>}
      </section>
      <section className="ini-q ini-tab"><h3>{daTabela.nomeCurto}<button className="link" onClick={() => irPara?.('tabela')}>Ver tabela</button></h3>
        <table><tbody>{linhas.slice(de, de + 5).map((l) => <tr key={l.clubeId} className={l.clubeId === clube.id ? 'destaque clicavel' : 'clicavel'} data-clube={l.clubeId} onClick={() => verClube(l.clubeId)}><td className="n">{linhas.indexOf(l) + 1}</td><td><Escudo clube={jogo.clube(l.clubeId)} tamanho={22} />{jogo.clube(l.clubeId).nomeCurto}</td><td className="n mudo">{l.jogos} j</td><td className="n"><b>{l.pontos}</b></td></tr>)}</tbody></table>
      </section>
      <section className="ini-q ini-clube"><h3>O clube hoje<button className="link" onClick={() => irPara?.('diretoria')}>Diretoria</button></h3>
        <dl>
          <div title={g.objetivo?.texto}><dt>Diretoria</dt><dd className={g.confianca < 30 ? 'neg' : g.confianca >= 60 ? 'pos' : ''}>{rotuloConfianca(g.confianca)}</dd><div className="barra"><span style={{ width: `${g.confianca}%`, background: g.confianca < 30 ? 'var(--cartao)' : undefined }} /></div></div>
          <div className="clicavel" onClick={() => irPara?.('financas')}><dt>Em caixa</dt><dd className={clube.financas.saldo < 0 ? 'neg' : ''}><Valor n={clube.financas.saldo} formato={dinheiro} /></dd></div>
          <div className="clicavel" onClick={() => irPara?.('financas')}><dt>Para contratar</dt><dd><Valor n={jogo.verbaRestante()} formato={dinheiro} /></dd></div>
          <div className="clicavel" onClick={() => irPara?.('financas')} title={`${dinheiro(folha)} de ${dinheiro(clube.financas.limiteFolha)} por mês`}><dt>Folha</dt><dd className={folha > clube.financas.limiteFolha ? 'neg' : ''}>{Math.round((folha / Math.max(1, clube.financas.limiteFolha)) * 100)}%</dd><div className="barra"><span style={{ width: `${Math.min(100, (folha / Math.max(1, clube.financas.limiteFolha)) * 100)}%`, background: folha > clube.financas.limiteFolha ? 'var(--cartao)' : undefined }} /></div></div>
        </dl>
      </section>
      <section className="ini-q"><h3>Objetivos <Segmentado opcoes={[{ v: 'mes', rotulo: 'Mês' }, { v: 'temporada', rotulo: 'Ano' }]} valor={objetivos} aoMudar={setObjetivos} /></h3><div key={objetivos} className="pc-objetivos">{objetivos === 'mes' ? <ListaDesafios jogo={jogo} /> : <ListaMetas jogo={jogo} compacta />}</div><SonhoDaCarreira jogo={jogo} atualizar={() => {}} compacto /></section>
      <div className="ini-mais">
        <section><h3>Destaques do elenco</h3><div className="pc-destaques-lista">{destaques.slice(0, 4).map((d) => <button key={d.rotulo + d.j.id} className="pc-destaque" data-jogador={d.j.id} onClick={() => abrirJogador(d.j)}><FotoJogador jogo={jogo} j={d.j} tamanho={52} /><span><small className="mudo">{d.rotulo}</small><strong>{d.j.apelido}</strong><span>{d.valor}</span></span><span className={`nota ${faixaNota(Math.round(overall(d.j)))}`}>{Math.round(overall(d.j))}</span></button>)}</div></section>
        <section><h3>Times que você acompanha</h3>{seguidos.length ? <div className="ini-seguidos">{seguidos.map((id) => { const c = jogo.clube(id), u = jogo.partidasDoClube(id).filter((p) => p.jogada && p.placar).at(-1); return <button key={id} data-clube={id} onClick={() => verClube(id)}><Escudo clube={c} tamanho={38} /><strong>{c.nomeCurto}</strong><small>{posDe(id)}{u ? `, último ${u.placar![0]} a ${u.placar![1]}` : ''}</small></button>; })}</div> : <p className="mudo" style={{ margin: 0 }}>Clique num escudo e depois em "Acompanhar" para ver o time aqui.</p>}</section>
      </div>
      {contratos && <ContratosNoFim jogo={jogo} aoRenovar={(j) => window.dispatchEvent(new CustomEvent('conversar', { detail: { id: j.id, tipo: 'renovacao' } }))} aoVer={abrirJogador} aoMudar={() => atualizar()} aoFechar={() => { setContratos(false); atualizar(); }} />}
    </div>
  );
}

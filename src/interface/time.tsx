/** Página de um time: quem joga, como joga e como está indo. Abre clicando em qualquer escudo da classificação, do jogo ou do menu do botão direito. */
import { useMemo, useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { faixaNota } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador, Partida } from '../nucleo/entidades/tipos';
import { nomeDoDesenho, NOMES_TATICA, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { CampoTime } from './campo-time';
import { Escudo, Forma, Janela, Segmentado } from './componentes';
import { FotoJogador } from './foto';

const ORDEM = ['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA'];
export function verClube(id: string) { window.dispatchEvent(new CustomEvent('ver-clube', { detail: id })); }

export function PaginaTime({ jogo, clubeId, aoFechar, abrirJogador, abrirPartida, atualizar, aoMercado }: { jogo: Jogo; clubeId: string; aoFechar: () => void; abrirJogador: (j: Jogador) => void; abrirPartida: (p: Partida) => void; atualizar: () => void; aoMercado?: (nome: string) => void }) {
  const c = jogo.clube(clubeId), meu = clubeId === jogo.estado.gestor.clubeId, comp = jogo.competicaoDoClube(clubeId), [aba, setAba] = useState<'time' | 'elenco' | 'jogos'>('time');
  const elenco = useMemo(() => [...jogo.elenco(clubeId)].sort((a, b) => ORDEM.indexOf(a.posicao) - ORDEM.indexOf(b.posicao) || overall(b) - overall(a)), [jogo, clubeId, jogo.estado.dia]), previsto = useMemo(() => jogo.entradaPrevista(clubeId), [jogo, clubeId, jogo.estado.dia]), vagas = vagasDaTatica(previsto.tatica), t = previsto.tatica;
  const tabela = jogo.tabela(comp.id), pos = tabela.findIndex((l) => l.clubeId === clubeId), linha = tabela[pos], jogos = jogo.partidasDoClube(clubeId), feitos = jogos.filter((p) => p.jogada).slice(-6).reverse(), proximos = jogos.filter((p) => !p.jogada && p.dia >= jogo.estado.dia).slice(0, 6), segue = (jogo.estado.gestor.clubesSeguidos ?? []).includes(clubeId);
  const media = Math.round(previsto.titulares.reduce((s, x) => s + jogo.overallVisto(x.jogador, vagas[x.vaga].pos), 0) / Math.max(1, previsto.titulares.length)), artilheiro = [...elenco].sort((a, b) => b.temporada.gols - a.temporada.gols)[0], taças = jogo.estado.historico.flatMap((h) => Object.entries(h.campeoes).filter(([, id]) => id === clubeId).map(([k]) => `${jogo.copas.nome(k)} ${h.temporada}`));
  const Linha = ({ p }: { p: Partida }) => { const casa = p.mandanteId === clubeId, adv = jogo.clube(casa ? p.visitanteId : p.mandanteId), s = p.placar ? (p.placar[0] - p.placar[1]) * (casa ? 1 : -1) : 0; return (
    <li><button disabled={!p.jogada} data-clube={adv.id} onClick={() => abrirPartida(p)}><small>{formatarDataCurta(p.dia)}</small><Escudo clube={adv} tamanho={26} /><span>{casa ? '' : 'na casa do '}{adv.nomeCurto}<small>{jogo.copas.nome(p.competicaoId)}</small></span>{p.placar && <b className={s > 0 ? 'pos' : s < 0 ? 'neg' : ''}>{p.placar[0]} a {p.placar[1]}</b>}</button></li>); };
  return (
    <Janela aoFechar={aoFechar}>
      <div className="pt">
        <header className="pt-topo">
          <Escudo clube={c} tamanho={84} />
          <div><h1>{c.nomeCurto}</h1><p className="mudo">{c.nome}{c.cidade ? `, ${c.cidade}` : ''}</p><p><strong>{comp.nomeCurto}</strong>{linha && linha.jogos > 0 && <> · {pos + 1}º com {linha.pontos} pontos <Forma ultimos={linha.ultimos} /></>}</p></div>
          <dl><div><dt>Time</dt><dd><b className={`nota ${faixaNota(media)}`}>{media}</b></dd></div><div><dt>Fama</dt><dd>{c.reputacao}</dd></div><div><dt>Elenco vale</dt><dd>{dinheiro(elenco.reduce((s, j) => s + jogo.mercado.valorVisto(j), 0))}</dd></div></dl>
        </header>
        <div className="linha-acoes pt-acoes">
          <Segmentado opcoes={[{ v: 'time', rotulo: 'Time' }, { v: 'elenco', rotulo: `Elenco (${elenco.length})` }, { v: 'jogos', rotulo: 'Jogos' }]} valor={aba} aoMudar={setAba} />
          {!meu && <button className={`btn${segue ? ' ativo' : ''}`} aria-pressed={segue} onClick={() => { const g = jogo.estado.gestor, l = g.clubesSeguidos ?? []; g.clubesSeguidos = segue ? l.filter((x) => x !== clubeId) : [...l, clubeId].slice(-8); atualizar(); }}>{segue ? 'Acompanhando' : 'Acompanhar'}</button>}
          {!meu && aoMercado && <button className="btn" onClick={() => aoMercado(c.nomeCurto)}>Contratar deste time</button>}
        </div>
        {aba === 'time' && <div className="pt-time">
          <CampoTime jogo={jogo} cor={c.cores[0]} rotulo={`Time do ${c.nomeCurto}`} time={previsto.titulares.map((x) => ({ jogador: x.jogador, vaga: vagas[x.vaga] }))} aoClicar={abrirJogador} />
          <div className="pt-lado">
            <h2>{nomeDoDesenho(t)}</h2>
            <dl className="pt-jeito">{([['Modo de jogo', NOMES_TATICA.estilo[t.estilo ?? 'equilibrado']], ['Postura', NOMES_TATICA.mentalidade[t.mentalidade]], ['Pressão', NOMES_TATICA.pressao[t.pressao]], ['Defesa', NOMES_TATICA.linha[t.linha]], ['Ritmo', NOMES_TATICA.ritmo[t.ritmo]]] as const).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
            {artilheiro && artilheiro.temporada.gols > 0 && <button className="pt-art" data-jogador={artilheiro.id} onClick={() => abrirJogador(artilheiro)}><FotoJogador jogo={jogo} j={artilheiro} tamanho={52} /><span><small>Artilheiro do time</small><strong>{artilheiro.apelido}</strong>{artilheiro.temporada.gols} gols em {artilheiro.temporada.jogos} jogos</span></button>}
            {taças.length > 0 && <p><strong>Títulos nesta carreira:</strong> {taças.slice(-6).join(', ')}.</p>}
            <p className="mudo">{c.estadio.nome}, {c.estadio.capacidade.toLocaleString('pt-BR')} lugares.</p>
          </div>
        </div>}
        {aba === 'elenco' && <div className="pt-elenco">{elenco.map((j) => <button key={j.id} data-jogador={j.id} onClick={() => abrirJogador(j)}><FotoJogador jogo={jogo} j={j} tamanho={44} /><span><strong>{j.apelido}</strong><small>{j.posicao}, {jogo.idade(j)} anos{j.lesaoDias > 0 ? ', machucado' : ''}</small></span><small>{dinheiro(jogo.mercado.valorVisto(j))}</small><b className={`nota ${faixaNota(jogo.overallVisto(j))}`}>{jogo.overallVisto(j)}</b></button>)}</div>}
        {aba === 'jogos' && <div className="grade grade-2 pt-jogos"><section><h2>Últimos</h2>{feitos.length ? <ul>{feitos.map((p) => <Linha key={p.id} p={p} />)}</ul> : <p className="mudo">Ainda não jogou.</p>}</section><section><h2>Próximos</h2>{proximos.length ? <ul>{proximos.map((p) => <Linha key={p.id} p={p} />)}</ul> : <p className="mudo">Nenhum jogo marcado.</p>}</section></div>}
      </div>
    </Janela>
  );
}

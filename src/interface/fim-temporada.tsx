/** Fim de temporada em cinco passos: campanha e taças, os melhores, as contratações, o que falta no elenco e a pré-temporada. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { balancoDaTemporada } from '../aplicacao/balanco';
import { indicacoes } from '../aplicacao/indicacoes';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { reforcosDoAno, type Reforco } from '../aplicacao/pre-temporada';
import { faixaNota } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import { NOME_POSICAO, type Jogador } from '../nucleo/entidades/tipos';
import { Escudo } from './componentes';
import { FotoJogador } from './foto';
import { LogoCompeticao } from './logo-competicao';
import { PreTemporadaTela } from './pre-temporada';
import { tocar } from './sons';

import { Trofeu } from './trofeu';

const n1 = (v: number) => v.toFixed(1).replace('.', ',');
/** Quem ajuda a preencher uma vaga, com o porquê. Também aparece no Mercado. */
export function Indicados({ jogo, abrirJogador, posicoes = 3 }: { jogo: Jogo; abrirJogador: (j: Jogador) => void; posicoes?: number }) {
  const l = useMemo(() => indicacoes(jogo, posicoes), [jogo, jogo.estado.dia, posicoes]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!l.length) return <p className="mudo">Nada urgente: o elenco está bem servido, ou falta dinheiro para quem melhoraria o time.</p>;
  return <div className="indicados">{l.map((x) => <section key={x.posicao}><h3>{NOME_POSICAO[x.posicao]}<small>{x.carencia}</small></h3>{x.lista.map(({ j, porque, custo, salario }) => { const o = Math.round(overall(j)); return <button key={j.id} data-jogador={j.id} onClick={() => abrirJogador(j)}><FotoJogador jogo={jogo} j={j} tamanho={54} /><b className={`nota ${faixaNota(o)}`}>{jogo.overallVisto(j)}</b><span><strong>{j.apelido}</strong><small>{jogo.idade(j)} anos{j.clubeId ? `, ${jogo.clube(j.clubeId).nomeCurto}` : ''}</small><em>{porque.join('. ')}</em></span><span className="ind-preco"><b>{custo ? dinheiro(custo) : 'De graça'}</b><small>{dinheiro(salario)}/mês</small></span></button>; })}</section>)}</div>;
}

const PASSOS = ['Campanha', 'Os melhores', 'Contratações', 'Ano que vem', 'Pré-temporada'];
export function FimDeTemporada({ jogo, passoInicial = 0, abrirJogador, aoFechar }: { jogo: Jogo; passoInicial?: number; abrirJogador: (j: Jogador) => void; aoFechar: () => void }) {
  const [passo, setPasso] = useState(passoInicial), [, pintar] = useState(0), b = useMemo(() => balancoDaTemporada(jogo), [jogo]), c = jogo.clubeDoGestor()!, ref = useMemo(() => reforcosDoAno(jogo), [jogo]);
  /** Com um amistoso na tela, as setas e o Esc são da partida. */
  const jogando = useRef(false);
  const elenco = jogo.elenco(c.id), onze = useMemo(() => [...elenco].filter((j) => j.temporada.jogos >= 10).sort((p, q) => q.temporada.notaSoma / q.temporada.jogos - p.temporada.notaSoma / p.temporada.jogos).slice(0, 6), [jogo]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (passoInicial) return; const s = tocar(b?.titulos.length ? 'titulo' : 'aplausoCurto', { atraso: 0.5 }); return () => s.parar(1.2); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = (e: KeyboardEvent) => { if (jogando.current) return; if (e.key === 'ArrowRight') setPasso((x) => Math.min(4, x + 1)); if (e.key === 'ArrowLeft') setPasso((x) => Math.max(0, x - 1)); if (e.key === 'Escape') { e.stopPropagation(); aoFechar(); } }; window.addEventListener('keydown', t, true); return () => window.removeEventListener('keydown', t, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const bons = ref.filter((r) => r.saldo >= 0.3).slice(0, 4), ruins = ref.filter((r) => r.saldo < -0.1).reverse().slice(0, 4), vence = elenco.filter((j) => j.contrato && j.contrato.fim <= jogo.estado.temporada && !j.emprestimo).length;
  const Compra = ({ r }: { r: Reforco }) => <button data-jogador={r.j.id} onClick={() => abrirJogador(r.j)}><FotoJogador jogo={jogo} j={r.j} tamanho={62} /><span><strong>{r.j.apelido}</strong><small>{r.frase}</small></span><span className="ind-preco"><b>{r.valor ? dinheiro(r.valor) : 'De graça'}</b><small>hoje vale {dinheiro(r.agora)}</small></span></button>;
  return (
    <div className="ft" role="dialog" aria-modal="true" aria-label="Fim de temporada">
      {b && b.titulos.length > 0 && passo === 0 && <div className="mo-papeis" aria-hidden="true">{Array.from({ length: 44 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: [...c.cores, '#f6d678'][i % 3], animationDelay: `${0.3 + ((i * 53) % 34) / 10}s`, animationDuration: `${4.6 + ((i * 29) % 26) / 10}s`, ['--giro' as string]: `${200 + ((i * 71) % 400)}deg`, ['--desvio' as string]: `${((i * 47) % 160) - 80}px` }} />)}</div>}
      <header><Escudo clube={c} tamanho={56} /><div><h1>Temporada {jogo.estado.temporada}</h1><span>{c.nomeCurto}</span></div><ol>{PASSOS.map((p, i) => <li key={p}><button aria-current={i === passo ? 'step' : undefined} className={i < passo ? 'feito' : ''} onClick={() => setPasso(i)}><i>{i + 1}</i>{p}</button></li>)}</ol></header>
      <main key={passo}>
        {passo === 0 && b && <div className="ft-campanha">
          {b.titulos.length > 0 && <div className="ft-tacas">{b.titulos.map((id) => <figure key={id}><Trofeu jogo={jogo} id={id} tamanho={b.titulos.length > 2 ? 170 : 230} classe="brilha" /><figcaption>{jogo.copas.nome(id)}</figcaption></figure>)}</div>}
          <div className="ft-placa"><span className="ft-pos"><LogoCompeticao jogo={jogo} id={b.competicaoId} tamanho={54} /><strong>{b.posicao}º</strong><small>{jogo.copas.nome(b.competicaoId)}</small></span><dl><div><dt>Vitórias</dt><dd className="pos">{b.vitorias}</dd></div><div><dt>Empates</dt><dd>{b.empates}</dd></div><div><dt>Derrotas</dt><dd className="neg">{b.derrotas}</dd></div></dl></div>
          <p className={`ft-frase ${b.cumpriu || b.subiu ? 'pos' : b.caiu ? 'neg' : ''}`}>{b.subiu ? 'Acesso conquistado!' : b.caiu ? 'O clube foi rebaixado.' : b.cumpriu ? 'Objetivo cumprido.' : 'O objetivo ficou para a próxima.'} <small>A diretoria esperava: {b.objetivo.charAt(0).toLowerCase() + b.objetivo.slice(1)}.</small></p>
          {b.metas.length > 0 && <ul className="ft-metas">{b.metas.map((x) => <li key={x.id} className={x.estado}><i>{x.estado === 'cumprida' ? '✓' : '✕'}</i>{x.titulo}{x.estado === 'cumprida' && <b>{dinheiro(x.premio)}</b>}</li>)}</ul>}
        </div>}
        {passo === 1 && b && <div className="ft-melhores">
          <div className="ft-destaques">{([['Craque do time', b.melhor, (v: number) => `nota ${n1(v)}`], ['Artilheiro', b.artilheiro, (v: number) => `${v} gols`], ['Garçom', b.garcom, (v: number) => `${v} assistências`], ['Mais evoluiu', b.evoluiu, (v: number) => `+${v} de geral`]] as [string, { j: Jogador; valor: number } | undefined, (v: number) => string][]).map(([r, x, t]) => x && <button key={r} data-jogador={x.j.id} onClick={() => abrirJogador(x.j)}><span>{r}</span><FotoJogador jogo={jogo} j={x.j} tamanho={128} /><strong>{x.j.apelido}</strong><b>{t(x.valor)}</b></button>)}</div>
          <h2>Melhores notas</h2><ol className="ft-notas">{onze.map((j) => <li key={j.id}><FotoJogador jogo={jogo} j={j} tamanho={46} /><strong>{j.apelido}</strong><small>{j.temporada.jogos} jogos</small><b className="num">{n1(j.temporada.notaSoma / j.temporada.jogos)}</b></li>)}</ol>
        </div>}
        {passo === 2 && <div className="ft-compras"><section><h2 className="pos">Deram certo</h2>{bons.length ? bons.map((r) => <Compra key={r.j.id} r={r} />) : <p className="mudo">Ninguém que chegou neste ano se destacou.</p>}</section><section><h2 className="neg">Não vingaram</h2>{ruins.length ? ruins.map((r) => <Compra key={r.j.id} r={r} />) : <p className="mudo">Nenhuma contratação decepcionou.</p>}</section></div>}
        {passo === 3 && <div className="ft-proximo"><h2>Quem buscar, na opinião dos olheiros</h2><Indicados jogo={jogo} abrirJogador={abrirJogador} />{vence > 0 && <p className="ft-aviso">{vence} {vence === 1 ? 'contrato acaba' : 'contratos acabam'} agora. Renove antes da virada, no Início ou em Jogadores e contratos.</p>}</div>}
        {passo === 4 && <PreTemporadaTela jogo={jogo} atualizar={() => pintar((x) => x + 1)} aoVivo={(v) => { jogando.current = v; }} aoTatica={() => { aoFechar(); window.dispatchEvent(new CustomEvent('ir-secao', { detail: 'tatica' })); }} />}
      </main>
      <footer>{passo > 0 && <button className="btn" onClick={() => setPasso(passo - 1)}>Voltar</button>}<span className="espaco" />{passo < 4 && <button className="btn" onClick={aoFechar}>Fechar</button>}<button className="btn primario grande-btn" autoFocus onClick={() => (passo < 4 ? setPasso(passo + 1) : aoFechar())}>{passo < 4 ? PASSOS[passo + 1] : 'Pronto'}</button></footer>
    </div>
  );
}

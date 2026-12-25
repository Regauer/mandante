/** Os grandes momentos da carreira: título, contratação e fim de temporada. Uma cena só, curta, que se fecha com um clique. */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { balancoDaTemporada, type Balanco } from '../aplicacao/balanco';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { faixaNota } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import { NOME_POSICAO, type Jogador, type PremioGanho, type PremioMundial, type RegistroTransferencia } from '../nucleo/entidades/tipos';
import { Escudo } from './componentes';
import { FotoJogador } from './foto';
import { Trofeu } from './trofeu';
import { TrofeuIndividual } from './trofeu-individual';
import { LogoCompeticao } from './logo-competicao';
import { prefs } from './preferencias';
import { tocar } from './sons';

export type Momento =
  | { tipo: 'titulo'; competicaoId: string; temporada: number; clubeId: string }
  | { tipo: 'contratacao'; jogador: Jogador; deId: string | null; valor: number; emprestimo: boolean }
  | { tipo: 'temporada'; b: Balanco }
  | { tipo: 'premio'; jogador: Jogador; premios: PremioGanho[]; podio?: PremioMundial['podio'] };

/** Compara a carreira com o que já foi visto e devolve o que aconteceu de novo. Nada do passado aparece ao abrir um save. */
export function useMomentos(jogo: Jogo) {
  const [fila, setFila] = useState<Momento[]>([]);
  const vistos = useRef<{ clube: string | null; titulos: number; regs: WeakSet<object>; emprestados: Set<string>; balanco: number; premiados: number } | null>(null);
  const colher = () => {
    const e = jogo.estado, g = e.gestor, eu = g.clubeId, regs = e.transferencias ?? [];
    const emprestados = eu ? jogo.elenco(eu).filter((j) => j.emprestimo && j.emprestimo.donoId !== eu) : [];
    const v = vistos.current, novos: Momento[] = [], quer = prefs().momentos;
    if (v && quer !== 'nenhum') {
      for (const t of g.titulos.slice(v.titulos)) novos.push({ tipo: 'titulo', ...t });
      novos.push(...premiacoes(jogo, (g.premiados ?? []).slice(v.premiados), quer === 'todos'));
      if (quer === 'todos') {
        if (eu && v.clube === eu) {
          for (const r of regs as RegistroTransferencia[]) { const j = e.jogadores[r.jogadorId]; if (!v.regs.has(r) && r.paraId === eu && j?.clubeId === eu) novos.push({ tipo: 'contratacao', jogador: j, deId: r.deId, valor: r.valor, emprestimo: false }); }
          for (const j of emprestados) if (!v.emprestados.has(j.id)) novos.push({ tipo: 'contratacao', jogador: j, deId: j.emprestimo!.donoId, valor: 0, emprestimo: true });
        }
        if (e.calendario.temporadaEncerrada && v.balanco !== e.temporada) { const b = balancoDaTemporada(jogo); if (b) novos.push({ tipo: 'temporada', b }); }
      }
    }
    vistos.current = { clube: eu, titulos: g.titulos.length, premiados: g.premiados?.length ?? 0, regs: new WeakSet(regs), emprestados: new Set(emprestados.map((j) => j.id)), balanco: e.calendario.temporadaEncerrada ? e.temporada : v?.balanco ?? 0 };
    if (novos.length) setFila((f) => [...f, ...novos.slice(0, 7)]);
  };
  return { atual: fila[0] as Momento | undefined, colher, fechar: () => setFila((f) => f.slice(1)) };
}

/** Uma cena por prêmio do mundo; os prêmios de liga do mesmo jogador vêm numa cena só. O mais importante fica por último. */
function premiacoes(jogo: Jogo, l: PremioGanho[], todos: boolean): Momento[] {
  const saida: Extract<Momento, { tipo: 'premio' }>[] = [], mundo = jogo.estado.historico.at(-1)?.mundo;
  if (todos) for (const id of new Set(l.filter((p) => p.compId).map((p) => p.jogadorId))) { const j = jogo.estado.jogadores[id]; if (j) saida.push({ tipo: 'premio', jogador: j, premios: l.filter((p) => p.compId && p.jogadorId === id) }); }
  saida.sort((a, b) => a.premios.length - b.premios.length); while (saida.length > 3) saida.shift();
  for (const p of l.filter((x) => !x.compId).reverse()) { const j = jogo.estado.jogadores[p.jogadorId]; if (j) saida.push({ tipo: 'premio', jogador: j, premios: [p], podio: mundo?.find((m) => m.id === p.id)?.podio }); }
  return saida.slice(-5); // ano histórico não vira fila sem fim: ficam os maiores
}

/** Papéis nas cores do clube caindo uma vez só, em posições fixas. */
function Papeis({ cores }: { cores: string[] }) {
  return <div className="mo-papeis" aria-hidden="true">{Array.from({ length: 44 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: cores[i % cores.length], animationDelay: `${0.5 + ((i * 53) % 34) / 10}s`, animationDuration: `${4.6 + ((i * 29) % 26) / 10}s`, ['--giro' as string]: `${200 + ((i * 71) % 400)}deg`, ['--desvio' as string]: `${((i * 47) % 160) - 80}px` } as CSSProperties} />)}</div>;
}


function Titulo({ jogo, m }: { jogo: Jogo; m: Extract<Momento, { tipo: 'titulo' }> }) {
  const c = jogo.clube(m.clubeId), n = jogo.estado.gestor.titulos.length;
  return <>
    <Papeis cores={[...c.cores, '#f6d678']} />
    <div className="mo-titulo">
      <div className="mo-taca"><Trofeu jogo={jogo} id={m.competicaoId} tamanho={280} /></div>
      <h1>Campeão</h1>
      <p className="mo-comp"><LogoCompeticao jogo={jogo} id={m.competicaoId} tamanho={48} />{jogo.copas.nome(m.competicaoId)} {m.temporada}</p>
      <p className="mo-clube"><Escudo clube={c} tamanho={44} />{c.nome}</p>
      <p className="mudo">{n === 1 ? 'O primeiro título da sua carreira.' : `${n}º título da sua carreira.`}</p>
    </div>
  </>;
}

function Contratacao({ jogo, m }: { jogo: Jogo; m: Extract<Momento, { tipo: 'contratacao' }> }) {
  const c = jogo.clubeDoGestor()!, j = m.jogador, o = Math.round(overall(j)), de = m.deId ? jogo.clube(m.deId) : null;
  return (
    <div className="mo-reforco" style={{ ['--cor-clube' as string]: c.cores[0] }}>
      <div className="mo-foto"><FotoJogador jogo={jogo} j={j} tamanho={300} /><span className="mo-escudo"><Escudo clube={c} tamanho={64} /></span><i className="mo-flash" /></div>
      <div className="mo-dados">
        <p>{m.emprestimo ? 'Chega por empréstimo' : 'Novo reforço'}</p>
        <h1>{j.nome}</h1>
        <p className="mo-linha"><b className={`nota ${faixaNota(o)}`}>{o}</b>{NOME_POSICAO[j.posicao]}, {jogo.idade(j)} anos</p>
        <p className="mo-linha">{de ? <><Escudo clube={de} tamanho={34} />Vem do {de.nomeCurto}{m.valor > 0 && <> por <strong>{dinheiro(m.valor)}</strong></>}</> : 'Estava sem clube'}</p>
        {j.contrato && <p className="mudo">Contrato até o fim de {m.emprestimo ? j.emprestimo?.fim : j.contrato.fim}</p>}
      </div>
    </div>
  );
}

function Temporada({ jogo, b }: { jogo: Jogo; b: Balanco }) {
  const c = jogo.clube(b.clubeId);
  const destaque = (rotulo: string, x: { j: Jogador; valor: number } | undefined, texto: (v: number) => string) => x && <div className="mo-destaque"><FotoJogador jogo={jogo} j={x.j} tamanho={76} /><span>{rotulo}</span><strong>{x.j.nome}</strong><b>{texto(x.valor)}</b></div>;
  return (
    <div className="mo-temporada">
      <header><Escudo clube={c} tamanho={92} /><div><h1>Temporada {b.temporada}</h1><p>{jogo.copas.nome(b.competicaoId)}</p></div></header>
      <div className="mo-campanha"><strong>{b.posicao}º<small>lugar</small></strong><span><b>{b.vitorias}</b>vitórias</span><span><b>{b.empates}</b>empates</span><span><b>{b.derrotas}</b>derrotas</span></div>
      <p className={`mo-meta ${b.cumpriu ? 'pos' : ''}`}>{b.subiu ? 'Acesso conquistado.' : b.caiu ? 'O clube foi rebaixado.' : b.cumpriu ? 'Objetivo cumprido.' : 'O objetivo ficou para a próxima.'} <span className="mudo">A diretoria esperava: {b.objetivo.charAt(0).toLowerCase() + b.objetivo.slice(1)}.</span></p>
      {b.metas.length > 0 && <ul className="mo-metas">{b.metas.map((x) => <li key={x.id} className={x.estado}><i>{x.estado === 'cumprida' ? '✓' : '✕'}</i>{x.titulo}: {x.texto.charAt(0).toLowerCase() + x.texto.slice(1)}{x.estado === 'cumprida' && <b>{dinheiro(x.premio)}</b>}</li>)}</ul>}
      {b.titulos.length > 0 && <p className="mo-tacas">{b.titulos.map((id) => <span key={id}><Trofeu jogo={jogo} id={id} tamanho={64} />{jogo.copas.nome(id)}</span>)}</p>}
      <div className="mo-destaques">{destaque('Artilheiro', b.artilheiro, (v) => `${v} ${v === 1 ? 'gol' : 'gols'}`)}{destaque('Garçom', b.garcom, (v) => `${v} ${v === 1 ? 'assistência' : 'assistências'}`)}{destaque('Melhor média', b.melhor, (v) => v.toFixed(2).replace('.', ','))}{destaque('Mais evoluiu', b.evoluiu, (v) => `▲${v} de geral${b.evoluiu ? `, agora ${Math.round(overall(b.evoluiu.j))}` : ''}`)}</div>
    </div>
  );
}

/** Noite de gala: os holofotes varrem o palco, o troféu sobe girando no brilho, o flash revela o jogador e a poeira dourada cai. */
function Premio({ jogo, m }: { jogo: Jogo; m: Extract<Momento, { tipo: 'premio' }> }) {
  const { jogador: j, premios } = m, p = premios[0], c = p.clubeId ? jogo.clube(p.clubeId) : null, resto = premios.slice(1);
  return <>
    <div className="gala-luz" aria-hidden="true"><i /><i /><i /></div>
    <div className="gala-poeira" aria-hidden="true">{Array.from({ length: 36 }, (_, i) => <i key={i} style={{ left: `${(i * 41) % 100}%`, width: 3 + (i % 4), height: 3 + (i % 4), animationDelay: `${1.4 + ((i * 37) % 40) / 10}s`, animationDuration: `${5 + ((i * 23) % 40) / 10}s` }} />)}</div>
    <div className="gala">
      <div className="gala-taca"><span className="gala-raios" /><TrofeuIndividual jogo={jogo} id={p.id} compId={p.compId} tamanho={330} /><span className="gala-palco" /></div>
      <div className="gala-foto" style={{ ['--cor-clube' as string]: c?.cores[0] ?? '#1a2438' }}><FotoJogador jogo={jogo} j={j} tamanho={300} />{c && <span className="mo-escudo"><Escudo clube={c} tamanho={64} /></span>}<i className="gala-flash" /></div>
      <div className="gala-dados">
        <p>{jogo.premios.nome(p.id)} {p.ano}</p>
        <h1>{j.apelido}</h1>
        {p.compId && <p className="mo-linha"><LogoCompeticao jogo={jogo} id={p.compId} tamanho={38} />{jogo.copas.nome(p.compId)}</p>}
        <p className="gala-valor">{p.valor}</p>
        {resto.length > 0 && <ul className="gala-resto">{resto.map((x) => <li key={x.id}><TrofeuIndividual jogo={jogo} id={x.id} compId={x.compId} tamanho={48} /><span><b>{jogo.premios.nome(x.id)}</b>{x.valor}</span></li>)}</ul>}
        {m.podio && m.podio.length > 1 && <ol className="gala-podio" start={2}>{m.podio.slice(1).map((x) => <li key={x.jogadorId}>{jogo.estado.jogadores[x.jogadorId]?.apelido ?? x.nome}{x.clubeId && <Escudo clube={jogo.clube(x.clubeId)} tamanho={24} />}</li>)}</ol>}
      </div>
    </div>
  </>;
}

export function CenaMomento({ jogo, m, aoFechar }: { jogo: Jogo; m: Momento; aoFechar: () => void }) {
  useEffect(() => {
    const sons = m.tipo === 'titulo' ? [tocar('titulo', { atraso: 0.4 })] : m.tipo === 'premio' ? [tocar('fotografos', { atraso: 1.5 }), tocar(m.podio ? 'titulo' : 'aplausoCurto', { atraso: 1.7 })] : m.tipo === 'contratacao' ? [tocar('fotografos', { atraso: 0.7 }), tocar('aplausoCurto', { atraso: 1 })] : m.b.cumpriu ? [tocar('aplausoCurto', { atraso: 0.6 })] : [];
    const tecla = (e: KeyboardEvent) => { if (['Enter', 'Escape', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); aoFechar(); } };
    window.addEventListener('keydown', tecla, true);
    return () => { window.removeEventListener('keydown', tecla, true); sons.forEach((s) => s.parar(1.2)); };
  }, [m]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`momento ${m.tipo}`} role="dialog" aria-modal="true">
      {m.tipo === 'titulo' ? <Titulo jogo={jogo} m={m} /> : m.tipo === 'premio' ? <Premio jogo={jogo} m={m} /> : m.tipo === 'contratacao' ? <Contratacao jogo={jogo} m={m} /> : <Temporada jogo={jogo} b={m.b} />}
      <button className="btn primario grande-btn" onClick={aoFechar} autoFocus>Continuar</button>
    </div>
  );
}


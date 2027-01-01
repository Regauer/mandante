/** Os grandes momentos da carreira: título, contratação e fim de temporada. Uma cena só, curta, que se fecha com um clique. */
import { useEffect, useRef, useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { faixaNota } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import { NOME_POSICAO, type Jogador, type PremioGanho, type PremioMundial, type RegistroTransferencia } from '../nucleo/entidades/tipos';
import { Escudo } from './componentes';
import { Fogos } from './fogos';
import { FotoJogador } from './foto';
import { RetratoTecnico, tecnicoDe } from './tecnico';
import { Trofeu } from './trofeu';
import { TrofeuIndividual } from './trofeu-individual';
import { LogoCompeticao } from './logo-competicao';
import { prefs } from './preferencias';
import { tocar } from './sons';

export type Momento =
  | { tipo: 'titulo'; competicaoId: string; temporada: number; clubeId: string }
  | { tipo: 'contratacao'; jogador: Jogador; deId: string | null; valor: number; emprestimo: boolean }
  | { tipo: 'premio'; jogador: Jogador; premios: PremioGanho[]; podio?: PremioMundial['podio'] };

/** Compara a carreira com o que já foi visto e devolve o que aconteceu de novo. Nada do passado aparece ao abrir um save. */
export function useMomentos(jogo: Jogo) {
  const [fila, setFila] = useState<Momento[]>([]);
  const vistos = useRef<{ clube: string | null; titulos: number; regs: WeakSet<object>; emprestados: Set<string>; premiados: number } | null>(null);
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
      }
    }
    vistos.current = { clube: eu, titulos: g.titulos.length, premiados: g.premiados?.length ?? 0, regs: new WeakSet(regs), emprestados: new Set(emprestados.map((j) => j.id)) };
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

/** Tamanho da festa: estadual é uma noite boa; mundial para o país. */
const porte = (jogo: Jogo, id: string): 1 | 2 | 3 => (['mundial', 'intercontinental', 'lib', 'ucl', 'sel-mundo'].includes(id) || id === 'afccl' || id === 'cafcl' || id === 'ccc' ? 3 : jogo.copas.regra(id)?.estadual || id.startsWith('super-') || id.endsWith('-liga') ? 1 : 2);
/** O caminho até a taça, só com o que aconteceu nesta competição. */
function campanha(jogo: Jogo, m: Extract<Momento, { tipo: 'titulo' }>) {
  const base = m.competicaoId.replace(/-mm$/, ''), l = jogo.estado.partidas.filter((p) => p.jogada && p.placar && (p.mandanteId === m.clubeId || p.visitanteId === m.clubeId) && (p.competicaoId === m.competicaoId || p.competicaoId === base || p.competicaoId.startsWith(`${base}-g`))), n = { v: 0, e: 0, d: 0, gols: 0 }, autores = new Map<string, number>();
  for (const p of l) { const c = p.mandanteId === m.clubeId ? 0 : 1, s = p.placar![c] - p.placar![1 - c]; n.gols += p.placar![c]; if (s > 0) n.v++; else if (s < 0) n.d++; else n.e++; for (const g of p.gols ?? []) if (g.clubeId === m.clubeId && g.tipo !== 'contra') autores.set(g.jogadorId, (autores.get(g.jogadorId) ?? 0) + 1); }
  const [id, gols] = [...autores].sort((a, b) => b[1] - a[1])[0] ?? [], final = l.at(-1);
  const golDoTitulo = final && /final/i.test(final.fase ?? '') ? (final.gols ?? []).filter((g) => g.clubeId === m.clubeId && g.tipo !== 'contra').at(-1) : undefined, lado = final?.mandanteId === m.clubeId ? 0 : 1;
  return { ...n, final: final && /final/i.test(final.fase ?? '') ? `${final.placar![lado]} a ${final.placar![1 - lado]}${final.penaltis ? `, ${final.penaltis[lado]} a ${final.penaltis[1 - lado]} nos pênaltis,` : ''} contra o ${jogo.clube(lado ? final.mandanteId : final.visitanteId).nomeCurto}${golDoTitulo ? `. ${jogo.estado.jogadores[golDoTitulo.jogadorId]?.apelido ?? 'O time'}, aos ${golDoTitulo.minuto}'` : ''}` : null, jogos: l.length, artilheiro: id && jogo.estado.jogadores[id] ? { j: jogo.estado.jogadores[id], gols: gols! } : null, onze: (final?.escalacoes?.[final.mandanteId === m.clubeId ? 0 : 1] ?? []).map((x) => jogo.estado.jogadores[x]).filter((x): x is Jogador => !!x) };
}

/** A festa em três tempos: o rufo no escuro, a taça subindo com o time e, no fim, o caminho até ela. */
function Titulo({ jogo, m }: { jogo: Jogo; m: Extract<Momento, { tipo: 'titulo' }> }) {
  const c = jogo.estado.clubes[m.clubeId] ?? jogo.selecoes.time(m.clubeId) ?? jogo.clube(m.clubeId), n = jogo.estado.gestor.titulos.length, tam = porte(jogo, m.competicaoId), [ato, setAto] = useState(0), k = useRef(campanha(jogo, m)).current, cores = [...c.cores, '#f6d678'], repetido = jogo.estado.gestor.titulos.filter((t) => t.competicaoId === m.competicaoId).length;
  useEffect(() => { const t = [setTimeout(() => setAto(1), 2300), setTimeout(() => setAto(2), tam === 3 ? 6800 : 5600)]; return () => t.forEach(clearTimeout); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = () => setAto((a) => Math.min(2, a + 1)); window.addEventListener('festa-avanca', f); return () => window.removeEventListener('festa-avanca', f); }, []);
  const frase = n === 1 ? 'O primeiro título da sua carreira. Ninguém esquece.' : repetido > 1 ? `${repetido}ª vez com esta taça. ${n}º título da carreira.` : `${n}º título da sua carreira.`;
  if (ato === 0) return <div className="ti-espera" onClick={() => setAto(1)}><Escudo clube={c} tamanho={150} /><p>{jogo.copas.nome(m.competicaoId)}</p></div>;
  return <>
    <div className="ti-feixes" aria-hidden="true"><i /><i /><i /><i /></div><Fogos cores={cores} forca={tam === 3 ? 1.5 : tam === 2 ? 1 : 0.7} segundos={tam === 3 ? 14 : tam === 2 ? 10 : 6} /><i className="ti-clarao" aria-hidden="true" />
    <div className={`mo-titulo ti porte${tam}${ato === 2 ? ' resumo' : ''}`}>
      <h1 aria-label="Campeão">{[...'CAMPEÃO'].map((l, i) => <span key={i} style={{ animationDelay: `${0.25 + i * 0.07}s` }}>{l}</span>)}</h1>
      <div className="ti-palco">
        <div className="ti-time" aria-hidden="true">{k.onze.slice(0, 11).map((j, i) => <span key={j.id} style={{ animationDelay: `${0.9 + i * 0.06}s` }}><FotoJogador jogo={jogo} j={j} tamanho={66} /></span>)}</div>
        <div className="mo-taca"><Trofeu jogo={jogo} id={m.competicaoId} tamanho={tam === 3 ? 310 : 260} /></div>
        <div className="ti-tecnico"><RetratoTecnico a={tecnicoDe(jogo.estado.gestor)} cores={c.cores} tamanho={104} rosto expressao="sorriso" /><small>{jogo.estado.gestor.nome}</small></div>
      </div>
      <p className="mo-comp"><LogoCompeticao jogo={jogo} id={m.competicaoId} tamanho={48} />{jogo.copas.nome(m.competicaoId)} {m.temporada}</p>
      {k.final && <p className="ti-final">{k.final}</p>}
      {ato === 2 && k.jogos > 0 && <div className="ti-caminho"><span><b className="num"><Conta ate={k.v} /></b>{k.v === 1 ? 'vitória' : 'vitórias'}</span><span><b className="num"><Conta ate={k.e} /></b>{k.e === 1 ? 'empate' : 'empates'}</span><span><b className="num"><Conta ate={k.d} /></b>{k.d === 1 ? 'derrota' : 'derrotas'}</span><span><b className="num"><Conta ate={k.gols} /></b>gols</span>{k.artilheiro && <span className="ti-artilheiro"><FotoJogador jogo={jogo} j={k.artilheiro.j} tamanho={54} /><em>{k.artilheiro.j.apelido}<small>{k.artilheiro.gols} {k.artilheiro.gols === 1 ? 'gol' : 'gols'}</small></em></span>}</div>}
      <p className="mudo">{frase}</p>
    </div>
  </>;
}
/** Número que sobe até o valor. */
function Conta({ ate }: { ate: number }) {
  const [n, setN] = useState(0); useEffect(() => { let q = 0; const t0 = performance.now(), f = (t: number) => { const k = Math.min(1, (t - t0) / 900); setN(Math.round(ate * (1 - (1 - k) ** 3))); if (k < 1) q = requestAnimationFrame(f); }; q = requestAnimationFrame(f); return () => cancelAnimationFrame(q); }, [ate]); return <>{n}</>;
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
    const sons = m.tipo === 'titulo' ? [tocar('rufo'), tocar('coracao', { volume: 0.7 }), tocar('impacto', { atraso: 2.3 }), tocar('titulo', { atraso: 2.4 }), tocar('fanfarra', { atraso: 2.5 }), tocar('fogos', { atraso: 3.2 }), tocar('bateria', { atraso: 5.2, volume: 0.8 })] : m.tipo === 'premio' ? [tocar('fotografos', { atraso: 1.5 }), tocar(m.podio ? 'titulo' : 'aplausoCurto', { atraso: 1.7 })] : m.tipo === 'contratacao' ? [tocar('fotografos', { atraso: 0.7 }), tocar('aplausoCurto', { atraso: 1 })] : [];
    const tecla = (e: KeyboardEvent) => { if (['Enter', 'Escape', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); if (m.tipo === 'titulo' && e.key !== 'Escape' && !document.querySelector('.ti.resumo')) { window.dispatchEvent(new Event('festa-avanca')); return; } aoFechar(); } };
    window.addEventListener('keydown', tecla, true);
    return () => { window.removeEventListener('keydown', tecla, true); sons.forEach((s) => s.parar(1.2)); };
  }, [m]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`momento ${m.tipo}`} role="dialog" aria-modal="true">
      {m.tipo === 'titulo' ? <Titulo jogo={jogo} m={m} /> : m.tipo === 'premio' ? <Premio jogo={jogo} m={m} /> : <Contratacao jogo={jogo} m={m} />}
      <button className="btn primario grande-btn" onClick={aoFechar} autoFocus>Continuar</button>
    </div>
  );
}


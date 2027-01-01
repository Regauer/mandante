/** Comparar até quatro jogadores lado a lado. Entra pelo botão direito em qualquer jogador ou pelos marcados no Elenco. */
import { useEffect, useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import { faixaNota, notasCategorias } from '../nucleo/entidades/categorias';
import type { Jogador } from '../nucleo/entidades/tipos';
import { Escudo, Janela } from './componentes';
import { EmblemaEstilo } from './estilo-jogo';
import { FotoJogador } from './foto';

const MAXIMO = 4; let escolhidos: string[] = [];
const avisa = () => window.dispatchEvent(new Event('comparar'));
export const comparando = (id: string) => escolhidos.includes(id);
export function porParaComparar(id: string) { escolhidos = escolhidos.includes(id) ? escolhidos.filter((x) => x !== id) : [...escolhidos, id].slice(-MAXIMO); avisa(); }
export function compararEstes(ids: string[]) { escolhidos = ids.slice(0, MAXIMO); avisa(); window.dispatchEvent(new Event('comparar-abrir')); }

interface Linha { nome: string; valor: (j: Jogador) => number | null; texto?: (v: number) => string; menor?: boolean }
export function Comparador({ jogo }: { jogo: Jogo }) {
  const [, redesenha] = useState(0), [aberto, setAberto] = useState(false);
  useEffect(() => { const f = () => redesenha((n) => n + 1), g = () => setAberto(true); window.addEventListener('comparar', f); window.addEventListener('comparar-abrir', g); return () => { window.removeEventListener('comparar', f); window.removeEventListener('comparar-abrir', g); }; }, []);
  const js = escolhidos.map((id) => jogo.estado.jogadores[id]).filter((j): j is Jogador => !!j); if (!js.length) return null;
  const fecha = () => { setAberto(false); escolhidos = []; redesenha((n) => n + 1); };
  if (!aberto) return <div className="cp-bandeja" role="status">{js.map((j) => <button key={j.id} title={`Tirar ${j.apelido}`} onClick={() => porParaComparar(j.id)}><FotoJogador jogo={jogo} j={j} tamanho={40} /></button>)}<button className="btn primario" disabled={js.length < 2} onClick={() => setAberto(true)}>{js.length < 2 ? 'Escolha mais um' : `Comparar ${js.length}`}</button><button className="link" onClick={fecha}>Limpar</button></div>;
  const minhas = new Set(jogo.elenco(jogo.estado.gestor.clubeId ?? '').map((j) => j.id)), nota = (j: Jogador, sig: string) => notasCategorias(j.posicao, (a) => jogo.atributoVisto(j, a)).find((x) => x.categoria.sigla === sig)?.nota ?? null, goleiros = js.every((j) => j.posicao === 'GOL'), linha = js.every((j) => j.posicao !== 'GOL');
  const L: Linha[] = [{ nome: 'Geral', valor: (j) => Number(jogo.overallVisto(j)) }, { nome: 'Idade', valor: (j) => jogo.idade(j), menor: true }, ...((goleiros || linha) ? notasCategorias(js[0].posicao, () => 50).map((x) => ({ nome: x.categoria.nome, valor: (j: Jogador) => nota(j, x.categoria.sigla) })) : []),
    { nome: 'Jogos no ano', valor: (j) => j.temporada.jogos }, { nome: 'Gols', valor: (j) => j.temporada.gols }, { nome: 'Assistências', valor: (j) => j.temporada.assistencias }, { nome: 'Nota média', valor: (j) => (j.temporada.jogos ? Math.round((j.temporada.notaSoma / j.temporada.jogos) * 100) / 100 : null), texto: (v) => v.toFixed(2).replace('.', ',') },
    { nome: 'Altura', valor: (j) => j.altura, texto: (v) => `${(v / 100).toFixed(2).replace('.', ',')} m` }, { nome: 'Valor', valor: (j) => jogo.mercado.valorVisto(j), texto: dinheiro, menor: true }, { nome: 'Salário por mês', valor: (j) => (minhas.has(j.id) ? j.contrato?.salario ?? null : null), texto: dinheiro, menor: true }, { nome: 'Contrato até', valor: (j) => j.contrato?.fim ?? null }];
  return (
    <Janela aoFechar={fecha}>
      <div className="cp">
        <h1>Lado a lado</h1>
        <table><thead><tr><th />{js.map((j) => <th key={j.id}><FotoJogador jogo={jogo} j={j} tamanho={84} /><strong>{j.apelido}</strong><small>{j.clubeId && <Escudo clube={jogo.clube(j.clubeId)} tamanho={18} />} {j.posicao}</small></th>)}</tr></thead>
          <tbody>{L.map((l) => { const v = js.map(l.valor), bons = v.filter((x): x is number => x !== null); if (!bons.length) return null; const m = l.menor ? Math.min(...bons) : Math.max(...bons), iguais = bons.every((x) => x === bons[0]); return <tr key={l.nome}><td>{l.nome}</td>{v.map((x, i) => <td key={js[i].id} className={`num${x === m && !iguais ? ' melhor' : ''}`}>{x === null ? '–' : l.nome === 'Geral' ? <b className={`nota ${faixaNota(x)}`}>{x}</b> : l.texto ? l.texto(x) : x}</td>)}</tr>; })}
            <tr><td>Estilo</td>{js.map((j) => <td key={j.id}><span className="cp-estilos">{j.caracteristicas.map((c) => <EmblemaEstilo key={c} c={c} tamanho={34} />)}</span></td>)}</tr></tbody></table>
      </div>
    </Janela>
  );
}

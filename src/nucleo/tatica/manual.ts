/**
 * Manual tático: onde cada um se coloca em cada fase do jogo e como o time se comporta, conforme a formação, as escolhas do
 * treinador e as características do jogador. Orienta os movimentos na tela; quem decide o resultado é o motor de partidas.
 */
import manual from '../../../dados/manual-tatico.json';
import type { Caracteristica } from '../entidades/caracteristicas';
import type { Tatica } from '../entidades/tipos';
import { FORMACOES } from './formacoes';
import { cenaDoPlano } from './plano-de-jogo';

export type Fase = 'saida' | 'criacao' | 'ataque' | 'defesa';
/** `altura`: metros que a última linha sobe; `comeca`: distância do próprio gol em que o time passa a pressionar; `recupera`: segundos de pressão logo após perder a bola. */
export type Conduta = typeof manual.base;
export interface Lugar { f: number; y: number }

const formas = manual.formas as unknown as Record<string, Record<Fase, [number, number][]>>;
const ajustes = manual.caracteristicas as unknown as Partial<Record<Caracteristica, Partial<Record<Fase, [number, number]>>>>;
const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const FASES: Fase[] = ['saida', 'criacao', 'ataque', 'defesa'];

export function conduta(t: Tatica): Conduta {
  const r: Record<string, number> = { ...manual.base }, escolhas = manual.escolhas as unknown as Record<string, Record<string, Record<string, number>>>;
  for (const k of ['estilo', 'linha', 'pressao', 'mentalidade', 'ritmo'] as const) for (const [c, v] of Object.entries(escolhas[k][t[k] ?? 'equilibrado'] ?? {})) r[c] = manual.somam.includes(c) ? r[c] + v : ['naArea', 'comeca', 'pressionam', 'recupera', 'longa', 'flanco', 'paciencia', 'sobra'].includes(c) ? v : r[c] * v;
  for (const c of cenaDoPlano(t.plano)) for (const [k, v] of Object.entries(c)) r[k] = ['subida', 'arrancadas'].includes(k) ? r[k] * v : v;
  return r as unknown as Conduta;
}

/** Lugar do jogador `i` (1 a 10, na ordem da formação) em cada fase. Quem foi arrastado no quadro tático leva a diferença junto. */
/** Junta em linhas quem defende na mesma altura (f: 0 = última linha, 1 = a mais adiantada). Um vão maior que o de uma linha abre outra: 4-3-3 defende em 4-1-4-1, 3-5-2 em 5-3-2. */
const VAO_ENTRE_LINHAS = 0.14;
export function linhasDaDefesa<T>(jogadores: T[], altura: (j: T) => number): T[][] {
  const l = [...jogadores].sort((a, b) => altura(a) - altura(b)), r: T[][] = []; let antes = -1;
  for (const j of l) { const f = altura(j); if (!r.length || f - antes >= VAO_ENTRE_LINHAS) r.push([]); r.at(-1)!.push(j); antes = f; }
  return r;
}

export function lugares(t: Tatica, i: number, caracteristicas: readonly Caracteristica[] = [], c: Conduta = conduta(t)): Record<Fase, Lugar> {
  const base = FORMACOES[t.formacao][i], feito = t.posicoes?.[i] ?? base, mx = (feito.x - base.x) * 1.4, my = feito.y - base.y;
  return Object.fromEntries(FASES.map((fase) => {
    let [x, y] = formas[t.formacao][fase][i - 1]; x += mx; y += my;
    for (const k of caracteristicas) { const a = ajustes[k]?.[fase]; if (a) { x += a[0]; y += a[1] * (Math.sign(y - 3.5) || (i % 2 ? 1 : -1)); } }
    let f = limitar(x / 10, 0, 1); if (fase === 'criacao' || fase === 'ataque') f **= 1 / c.subida;
    return [fase, { f, y: limitar(y, 0.1, 6.9) }];
  })) as Record<Fase, Lugar>;
}

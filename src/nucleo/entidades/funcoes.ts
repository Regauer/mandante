/** O que se procura em cada posição (dados/funcoes.json): serve para ordenar pesquisas. O motor de partidas não usa. */
import dados from '../../../dados/funcoes.json';
import type { AtributoJogo, Posicao } from './tipos';

export interface Funcao { id: string; nome: string; pesos: Partial<Record<AtributoJogo, number>> }
const F = dados.funcoes as Record<string, Omit<Funcao, 'id'>>;
export const funcoesDa = (p: Posicao): Funcao[] => (dados.posicoes as Record<Posicao, string[]>)[p].map((id) => ({ id, ...F[id] }));
export function notaFuncao(id: string, ler: (a: AtributoJogo) => number): number { let s = 0, t = 0; for (const [a, w] of Object.entries(F[id].pesos) as [AtributoJogo, number][]) { s += ler(a) * w; t += w; } return s / t; }

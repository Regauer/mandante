/** Características do técnico (dados/tracos-tecnico.json): cada uma dá um pouco de uma coisa e tira um pouco de outra. Nenhuma abre função nova. */
import dados from '../../dados/tracos-tecnico.json';

export type EfeitoTraco = 'treino' | 'cansaco' | 'lesao' | 'cartoes' | 'patrocinio' | 'compra' | 'ganha' | 'perde' | 'jovens' | 'cria' | 'cede' | 'moral' | 'fala' | 'bolaParada';
export interface TracoTecnico { id: string; nome: string; frase: string; bom: string; ruim: string; muda: Partial<Record<EfeitoTraco, number>> }
export const TRACOS = dados.lista as TracoTecnico[], MAXIMO_DE_TRACOS = dados.maximo;
const SOMA = new Set<EfeitoTraco>(['moral', 'fala', 'bolaParada']);
/** Junta o efeito das características escolhidas: multiplica o que é proporção, soma o que é ponto. */
export function efeitoDosTracos(ids: readonly string[] | undefined, qual: EfeitoTraco): number {
  const l = (ids ?? []).slice(0, MAXIMO_DE_TRACOS).map((id) => TRACOS.find((t) => t.id === id)?.muda[qual]).filter((v): v is number => v !== undefined);
  return SOMA.has(qual) ? l.reduce((a, b) => a + b, 0) : l.reduce((a, b) => a * b, 1);
}

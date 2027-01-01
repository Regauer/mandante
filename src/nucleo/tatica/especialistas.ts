/** Capitão e cobradores: o que conta para cada função. O motor e a tela usam a mesma conta. */
import type { AtributoJogo, Jogador } from '../entidades/tipos';

export type BolaParada = 'penalti' | 'falta' | 'escanteio';
export const PESOS_BOLA_PARADA: Record<BolaParada, Partial<Record<AtributoJogo, number>>> = {
  penalti: { finalizacao: 0.4, compostura: 0.4, bolasParadas: 0.2 },
  falta: { bolasParadas: 0.6, chuteLonge: 0.2, tecnica: 0.2 },
  escanteio: { cruzamento: 0.5, bolasParadas: 0.5 },
};
export const notaBolaParada = (j: Jogador, f: BolaParada) => Object.entries(PESOS_BOLA_PARADA[f]).reduce((s, [a, p]) => s + j.atr[a as AtributoJogo] * p!, 0) + (j.caracteristicas?.includes('bolaParada') ? 4 : 0);
/** Quanto o capitão empurra o time: de 0 a 1 ponto em cada atributo. */
export const forcaDoCapitao = (j: Jogador) => (j.caracteristicas?.includes('lider') ? 1 : Math.max(0, Math.min(1, (j.atr.lideranca - 65) / 25)));
/** Quem veste a braçadeira se você não escolher: líder primeiro; entre iguais, mais liderança, mais tempo de casa e mais idade. */
const pesoNaBracadeira = (j: Jogador) => forcaDoCapitao(j) * 40 + j.atr.lideranca + (j.desdeClube ? Math.max(0, 8 - (j.desdeClube - 2019)) : 0) + (2005 - j.anoNascimento) * 0.4;
export const capitaoNatural = <T extends { jogador: Jogador }>(l: T[]) => [...l].sort((a, b) => pesoNaBracadeira(b.jogador) - pesoNaBracadeira(a.jogador))[0];

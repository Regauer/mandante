/** Quanto tempo leva para aprender uma posição ou uma característica. */
import regras from '../../../dados/aprendizado.json';
import { CARACTERISTICAS, type Caracteristica } from '../entidades/caracteristicas';
import { familiaridade, overallAtributos } from '../entidades/overall';
import type { Jogador, Posicao } from '../entidades/tipos';
import { ATRIBUTOS_DA_CARACTERISTICA } from '../gerador/jogador';

export type Distancia = 'perto' | 'media' | 'longe';
export const DOMINIO = regras.dominio;
const tem = (l: string[], a: string, b: string) => l.includes(`${a}-${b}`) || l.includes(`${b}-${a}`);

/** Goleiro não vira jogador de linha, nem o contrário. */
export function distancia(de: Posicao, para: Posicao): Distancia | null {
  if (de === para || de === 'GOL' || para === 'GOL') return null;
  return tem(regras.perto, de, para) ? 'perto' : tem(regras.media, de, para) ? 'media' : 'longe';
}
const fatorIdade = (idade: number) => regras.idade.find(([ate]) => idade <= ate)![1];
const ritmo = (j: Jogador, idade: number, nivelCT: number) => fatorIdade(idade) * (1.2 - nivelCT / 250) * (1.2 - j.pers.profissionalismo / 250);

/** Dias de treino para dominar a posição. Quem já jogou ali parte na frente. */
export function diasParaPosicao(j: Jogador, para: Posicao, idade: number, nivelCT: number): number | null {
  const d = distancia(j.posicao, para), sabe = familiaridade(j, para); if (!d || sabe >= DOMINIO) return null;
  return Math.max(regras.minimoDias, Math.round(regras.semanas[d] * 7 * (1 - sabe / 100) * ritmo(j, idade, nivelCT)));
}

/** Características que combinam com as posições que ele domina e que ainda não tem. */
export function caracteristicasPossiveis(j: Jogador): Caracteristica[] {
  if (j.caracteristicas.length >= regras.caracteristica.maximo) return [];
  const pos = [j.posicao, ...(Object.keys(j.secundarias) as Posicao[]).filter((p) => (j.secundarias[p] ?? 0) >= 80)];
  return (Object.keys(CARACTERISTICAS) as Caracteristica[]).filter((c) => !j.caracteristicas.includes(c) && (CARACTERISTICAS[c].posicoes as readonly Posicao[]).some((p) => pos.includes(p)));
}

/** Tempo maior quando os atributos que ela pede estão abaixo do nível do jogador. */
export function diasParaCaracteristica(j: Jogador, c: Caracteristica, idade: number, nivelCT: number): number {
  const a = ATRIBUTOS_DA_CARACTERISTICA[c], media = a.reduce((s, x) => s + j.atr[x], 0) / a.length, folga = media - overallAtributos(j.atr, j.posicao), R = regras.caracteristica;
  return Math.round(R.semanas * 7 * (folga >= R.folga ? R.facil : folga <= -R.folga ? R.dificil : 1) * ritmo(j, idade, nivelCT));
}
export const vagasDeTreino = (nivelCT: number) => regras.vagas.base + Math.floor(nivelCT / regras.vagas.porNivelCT);
/** Na pausa para seleções, quem ficou no clube treina mais. */
export const RITMO_DATA_FIFA = regras.ritmoDataFifa;
/** Quantos dias de treino vale um jogo como titular na posição. */
export const DIAS_POR_JOGO = regras.diasPorJogo;

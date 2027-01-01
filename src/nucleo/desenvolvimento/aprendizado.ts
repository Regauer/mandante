/** Quanto tempo leva para aprender uma posição ou uma característica. */
import regras from '../../../dados/aprendizado.json';
import { CARACTERISTICAS, type Caracteristica } from '../entidades/caracteristicas';
import { categoriasDa } from '../entidades/categorias';
import { familiaridade, overallAtributos, PESOS_POSICAO } from '../entidades/overall';
import type { AtributoJogo, Jogador, Posicao } from '../entidades/tipos';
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
  return Math.max(regras.minimoDias, Math.round(regras.semanas[d] * 7 * (1 - sabe / 100) * ritmo(j, idade, nivelCT) * (1 + (55 - j.pers.adaptabilidade) / 250))); // quem se adapta rápido aprende antes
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
export const SEMANA = regras.semana;
export type PlanoSemana = keyof typeof regras.semana.planos;
export const REFORCO = regras.reforco;
/** Focos que a posição usa de verdade, com a parte do geral que cada um pesa. */
/** Atributos da posição nova sobem uma parte do caminho até ela render perto da original. Primeiro os que só ela usa; o geral antigo quase não mexe. `parte` = 1 fecha a diferença. */
export function adaptar(j: Jogador, nova: Posicao, parte = 1) {
  const d = distancia(j.posicao, nova); if (!d) return; const alvo = overallAtributos(j.atr, j.posicao) - regras.adaptacao[d], P = PESOS_POSICAO[nova], total = Object.values(P).reduce((s, v) => s + v, 0), antiga = PESOS_POSICAO[j.posicao];
  let falta = (alvo - overallAtributos(j.atr, nova)) * parte; if (falta <= 0.05) return;
  const poe = (l: AtributoJogo[], teto: number) => { for (let i = 0; i < 4 && falta > 0.02; i++) { const vao = l.filter((a) => j.atr[a] < teto), w = vao.reduce((s, a) => s + P[a]!, 0); if (!w) return; const antes = overallAtributos(j.atr, nova); for (const a of vao) j.atr[a] = Math.min(teto, j.atr[a] + (falta * total) / w); falta -= overallAtributos(j.atr, nova) - antes; } };
  const todos = Object.keys(P) as AtributoJogo[], so = todos.filter((a) => !antiga[a]); poe(so, Math.min(96, alvo + 12)); // o que as duas posições dividem não mexe, senão o geral antigo subiria junto
  for (const a of todos) j.atr[a] = Math.round(j.atr[a] * 1000) / 1000;
}

/** Posições em que ele já joga na vida real: os atributos acompanham, e o geral ali fica perto do principal. */
export function posicoesDeVerdade(j: Jogador) {
  for (const [p, sabe] of Object.entries(j.secundarias) as [Posicao, number][]) { const parte = regras.deVerdade.partes.find(([min]) => sabe >= min)?.[1]; if (parte) adaptar(j, p, parte); }
}

export function focosDeReforco(pos: Posicao): { id: string; nome: string; atributos: AtributoJogo[]; peso: number }[] {
  const P = PESOS_POSICAO[pos], total = Object.values(P).reduce((s, v) => s + v, 0), faz = (id: string, nome: string, l: AtributoJogo[]) => { const atributos = l.filter((a) => P[a]); return { id, nome, atributos, peso: atributos.reduce((s, a) => s + P[a]!, 0) / total }; };
  return [faz('posicao', 'Completo', Object.keys(P) as AtributoJogo[]), ...categoriasDa(pos).map((c) => faz(c.id, c.nome, Object.keys(c.pesos) as AtributoJogo[])), faz('cabeca', 'Leitura de jogo', ['decisoes', 'concentracao', 'antecipacao', 'compostura', 'trabalhoEquipe', 'posicionamento', 'comunicacao'])].filter((f) => f.peso >= REFORCO.pesoMinimo);
}
/** Dias para subir 1 ponto no geral: mais longo para quem já é muito bom e a cada treino repetido na temporada, e com a idade. Não há limite: dá para treinar o ano inteiro. */
export const diasParaReforco = (j: Jogador, idade: number, nivelCT: number, feitos: number) => Math.round(REFORCO.semanas * 7 * (1 + Math.max(0, overallAtributos(j.atr, j.posicao) - 65) * REFORCO.porGeral) * (1 + Math.max(0, overallAtributos(j.atr, j.posicao) - REFORCO.alto[0]) * REFORCO.alto[1]) * (1 + feitos * (idade >= 26 ? REFORCO.repeteAdulto : REFORCO.repete)) * REFORCO.porIdade.find(([ate]) => idade <= ate)![1] * ritmo(j, idade, nivelCT));
/** Até onde o treino leva este jogador. Dali em diante ele só mantém. */
export function limiteDoTreino(j: Jogador, idade: number): number { const base = j.potBase ?? j.ocultos.potencial; return Math.min(base + REFORCO.acimaDoTeto.find(([ate]) => idade <= ate)![1], Math.max(base, REFORCO.maximo)); }
/** Soma `pontos` ao geral: a maior parte entra nos atributos do foco e o resto no que a posição pede. */
export function reforcar(j: Jogador, foco: string, pontos: number) {
  // foco numa posição que ele já domina: sobe o que ela pede
  const pos = foco.startsWith('pos:') ? foco.slice(4) as Posicao : j.posicao, P = PESOS_POSICAO[pos], total = Object.values(P).reduce((s, v) => s + v, 0), f = pos !== j.posicao ? undefined : focosDeReforco(j.posicao).find((x) => x.id === foco), alvo = overallAtributos(j.atr, pos) + pontos;
  const poe = (l: AtributoJogo[], q: number) => { const w = l.reduce((s, a) => s + P[a]!, 0); if (w) for (const a of l) j.atr[a] = Math.min(98, j.atr[a] + (q * total) / w); };
  if (f && foco !== 'posicao') poe(f.atributos, pontos * REFORCO.noFoco); for (let i = 0; i < 3; i++) poe((Object.keys(P) as AtributoJogo[]).filter((a) => j.atr[a] < 98), alvo - overallAtributos(j.atr, pos));
  for (const a in P) j.atr[a as AtributoJogo] = Math.round(j.atr[a as AtributoJogo] * 1000) / 1000;
}
export const VAGAS = regras.vagas;
export const vagasDeTreino = (nivelCT: number) => regras.vagas.base + Math.floor(nivelCT / regras.vagas.porNivelCT);
/** Na pausa para seleções, quem ficou no clube treina mais. */
export const RITMO_DATA_FIFA = regras.ritmoDataFifa;
/** Quantos dias de treino vale um jogo como titular na posição. */
export const DIAS_POR_JOGO = regras.diasPorJogo;

export const ADAPTACAO: Record<Distancia, number> = regras.adaptacao;

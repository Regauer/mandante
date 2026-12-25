/** Categorias de base: quem chega, de onde vem e quando vale a pena subir cada garoto. */
import regras from '../../dados/base.json';
import selecoes from '../../dados/selecoes.json';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador } from '../nucleo/entidades/tipos';
import type { Jogo } from './jogo';

export const BASE = regras;
const CONFED = new Map(selecoes.times.map((t) => [t.nacao, t.confed]));
export type Conselho = { id: 'suba' | 'empreste' | 'espere' | 'longe'; titulo: string; texto: string };

/** Quanto a base acelera a evolução neste geral. */
export const ritmoDaBase = (geral: number): number => (geral < regras.ritmo.ate ? regras.ritmo.antes : regras.ritmo.depois);

/** País de quem chega: metade é da casa, e o resto pode vir do continente ou de qualquer parte do mundo. */
export function paisDoGaroto(jogo: Jogo, clubeId: string, sorte: { chance(p: number): boolean; pick<T>(l: readonly T[]): T }): string {
  const casa = jogo.nacaoDoClube(clubeId) ?? jogo.pacote.nacionalidade; if (sorte.chance(regras.origem.casa)) return casa;
  const conta = new Map<string, number>(); for (const j of Object.values(jogo.estado.jogadores)) conta.set(j.nacionalidade, (conta.get(j.nacionalidade) ?? 0) + 1);
  // só países com gente bastante no mundo do jogo: o nome do garoto sai de lá
  const paises = [...conta].filter(([p, n]) => n >= 25 && p !== casa).map(([p]) => p).sort(); if (!paises.length) return casa;
  const vizinhos = sorte.chance(regras.origem.continente / (1 - regras.origem.casa)) ? paises.filter((p) => CONFED.has(p) && CONFED.get(p) === CONFED.get(casa)) : [];
  return sorte.pick(vizinhos.length ? vizinhos : paises);
}

/** Vale a pena subir? Compara com o elenco de hoje e com o que ele ainda pode crescer na base. */
export function conselhoDaBase(jogo: Jogo, j: Jogador): Conselho {
  const R = regras.conselho, l = jogo.elenco(j.clubeId!).map((x) => overall(x)).sort((a, b) => b - a), lugar = (n: number) => l[Math.min(n, l.length) - 1] ?? 40, banco = lugar(R.banco), titular = lugar(R.titular);
  const o = Math.round(overall(j)), [de, ate] = j.potEstimado, teto = (de + ate) / 2, posto = l.filter((x) => x > o).length + 1;
  if (o >= banco - R.folgaBanco) return { id: 'suba', titulo: 'Pode subir', texto: `Hoje ele seria o ${posto}º melhor de um elenco de ${l.length + 1}. Já briga por um lugar no banco.` };
  if (ate < banco - R.semFuturo) return { id: 'longe', titulo: 'Longe do elenco', texto: `Mesmo no melhor caso chega a ${ate}, e o banco do time tem ${banco}.` };
  if (o >= regras.ritmo.ate || teto - o < 3) return teto >= titular - R.folgaTitular
    ? { id: 'empreste', titulo: 'Suba e empreste', texto: `Na base ele já cresce devagar. Emprestado para jogar toda semana, pode chegar a titular (hoje ${titular}).` }
    : { id: 'empreste', titulo: 'Suba e empreste', texto: `Na base ele já cresce devagar. Precisa de jogos para render mais, e o banco do time tem ${banco}.` };
  const meses = Math.max(1, Math.ceil((regras.ritmo.ate - o) / Math.max(0.3, j.ganhoMes ?? 1)));
  return { id: 'espere', titulo: 'Deixe crescer', texto: `Está evoluindo rápido na base. Nesse ritmo chega a ${regras.ritmo.ate} em uns ${meses} ${meses === 1 ? 'mês' : 'meses'}.` };
}

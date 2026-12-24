/** Futebol de seleções: convocação, placar por força, ranking, grupos e chave. Núcleo puro. */
import { clamp, type Rng } from '../aleatoriedade/rng';
import { overall } from '../entidades/overall';
import type { Jogador, Posicao } from '../entidades/tipos';
import { diaDe, partes } from '../tempo/datas';
import type { LinhaTabela } from './liga';

export interface RegraEscolha {
  pesoAtual: number;
  pesoBase: number;
  pesoForma: number;
  minJogosForma: number;
}

export interface RegraForca {
  golsBase: number;
  porPonto: number;
  mando: number;
  elo: number;
}

/** Nota de convocação: o GER de hoje pesa mais, o do começo da temporada segura quem é bom de verdade, e a fase desempata. */
export function notaConvocacao(j: Jogador, r: RegraEscolha): number {
  const atual = overall(j);
  const base = j.ovrTemporada ?? atual;
  const t = j.temporada;
  const forma = t.jogos >= r.minJogosForma ? clamp(t.notaSoma / t.jogos - 6.7, -1, 1.5) : 0;
  return (
    atual * r.pesoAtual + base * r.pesoBase + forma * r.pesoForma - (j.lesaoDias > 10 ? 40 : 0)
  );
}

/** Lista equilibrada por posição: primeiro as cotas, depois os melhores que sobraram. */
export function convocar(
  pool: Jogador[],
  cotas: Record<string, number>,
  r: RegraEscolha,
): Jogador[] {
  const ordem = [...pool].sort(
    (a, b) => notaConvocacao(b, r) - notaConvocacao(a, r) || a.id.localeCompare(b.id),
  );
  const lista: Jogador[] = [];
  const total = Object.values(cotas).reduce((a, b) => a + b, 0);

  for (const [pos, n] of Object.entries(cotas)) {
    lista.push(...ordem.filter((j) => j.posicao === pos).slice(0, n));
  }
  const dentro = new Set(lista);

  for (const j of ordem) {
    if (lista.length >= total) break;
    if (!dentro.has(j) && j.posicao !== 'GOL') {
      lista.push(j);
      dentro.add(j);
    }
  }
  return lista;
}

const SETORES: [Posicao[], number][] = [
  [['GOL'], 1],
  [['LD', 'ZAG', 'LE'], 4],
  [['VOL', 'MC', 'MEI'], 3],
  [['PD', 'PE', 'ATA'], 3],
];

/** Média dos onze melhores por setor. Vaga sem jogador conta como `nivel`. */
export function forcaDosOnze(pool: Jogador[], nivel: number): number {
  let soma = 0;

  for (const [pos, n] of SETORES) {
    const l = pool
      .filter((j) => pos.includes(j.posicao))
      .map((j) => overall(j))
      .sort((a, b) => b - a)
      .slice(0, n);
    while (l.length < n) {
      l.push(nivel);
    }
    soma += l.reduce((a, b) => a + Math.max(b, nivel - 6), 0);
  }
  return soma / 11;
}

function poisson(rng: Rng, media: number): number {
  const alvo = Math.exp(-media);
  let k = 0,
    p = rng.next();

  while (p > alvo && k < 12) {
    k++;
    p *= rng.next();
  }
  return k;
}

/** Placar de um jogo que ninguém está vendo. */
export function placarPorForca(
  rng: Rng,
  a: number,
  b: number,
  neutro: boolean,
  r: RegraForca,
): [number, number] {
  const d = (a - b) * r.porPonto,
    m = neutro ? 0 : r.mando;

  return [
    poisson(rng, clamp(r.golsBase * Math.exp(d) + m, 0.12, 5.5)),
    poisson(rng, clamp(r.golsBase * Math.exp(-d) - m / 2, 0.12, 5.5)),
  ];
}

/** Quanto cada lado ganha ou perde no ranking. */
export function variacaoElo(a: number, b: number, placar: [number, number], k: number): number {
  const esperado = 1 / (1 + 10 ** ((b - a) / 400));
  const s = Math.sign(placar[0] - placar[1]);
  return k * ((s + 1) / 2 - esperado) * (Math.abs(placar[0] - placar[1]) >= 3 ? 1.35 : 1);
}

/** Sorteio em potes: cada grupo recebe um time de cada faixa do ranking. `faixas`: grupos seguidos com times do mesmo nível. */
export function montarGrupos(ordenados: string[], n: number, rng: Rng, faixas = false): string[][] {
  const g: string[][] = Array.from({ length: n }, () => []);

  if (faixas) {
    const por = Math.floor(ordenados.length / n),
      porDivisao = 4 * por;
    for (let d = 0; d * porDivisao < n * por; d++) {
      montarGrupos(ordenados.slice(d * porDivisao, (d + 1) * porDivisao), 4, rng).forEach(
        (x, i) => {
          if (g[d * 4 + i]) g[d * 4 + i] = x;
        },
      );
    }
    return g;
  }

  for (let i = 0; i < ordenados.length; i += n) {
    rng.shuffle(ordenados.slice(i, i + n)).forEach((id, k) => g[k].push(id));
  }
  return g;
}

/** Compara campanhas de grupos diferentes (os grupos podem ter tamanhos diferentes). */
export const melhorCampanha = (a: LinhaTabela, b: LinhaTabela) =>
  b.pontos / Math.max(1, b.jogos) - a.pontos / Math.max(1, a.jogos) ||
  b.saldo / Math.max(1, b.jogos) - a.saldo / Math.max(1, a.jogos) ||
  b.golsPro - a.golsPro ||
  a.clubeId.localeCompare(b.clubeId);

/** Chave por mérito: o melhor contra o pior, sem repetir confronto de grupo na primeira rodada quando dá para evitar. */
export function montarChave(
  ordenados: string[],
  grupoDe: (id: string) => string,
): [string, string][] {
  let ordem = [0];

  while (ordem.length < ordenados.length) {
    const n = ordem.length * 2;
    ordem = ordem.flatMap((x) => [x, n - 1 - x]);
  }
  const pares: [string, string][] = [];

  for (let i = 0; i < ordem.length; i += 2) {
    pares.push([ordenados[ordem[i]], ordenados[ordem[i + 1]]]);
  }

  for (const p of pares) {
    if (grupoDe(p[0]) === grupoDe(p[1])) {
      const q = pares.find(
        (x) => x !== p && grupoDe(x[0]) !== grupoDe(p[1]) && grupoDe(p[0]) !== grupoDe(x[1]),
      );
      if (q) [p[1], q[1]] = [q[1], p[1]];
    }
  }
  return pares;
}

/** As duas datas de uma janela: a primeira quinta-feira e a terça seguinte. */
export function diasDaJanela(ano: number, j: { mes: number; dia: number }): [number, number] {
  let d = diaDe(ano, j.mes, j.dia);

  while (partes(d).semana !== 4) {
    d++;
  }
  return [d, d + 5];
}

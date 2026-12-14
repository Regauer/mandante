/**
 * Gerador pseudoaleatório com semente (mulberry32).
 * Regra do projeto: TODA aleatoriedade do jogo passa por aqui.
 * O estado é um único inteiro de 32 bits, salvo junto com o save.
 */
export interface Rng {
  /** Número em [0, 1). */
  next(): number;
  /** Inteiro em [min, max] (inclusivo). */
  int(min: number, max: number): number;
  /** Número real em [min, max). */
  range(min: number, max: number): number;
  /** Distribuição normal (Box-Muller). */
  normal(media: number, desvio: number): number;
  chance(p: number): boolean;
  pick<T>(arr: readonly T[]): T;
  weighted<T>(itens: readonly T[], peso: (t: T) => number): T;
  shuffle<T>(arr: T[]): T[];
  /** Estado atual, para salvar. */
  estado(): number;
}

export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deriva uma semente nova e estável a partir de outra e de chaves (ex.: id da partida). */
export function derivarSemente(semente: number, ...chaves: (string | number)[]): number {
  let h = semente >>> 0;
  for (const c of chaves) {
    h = Math.imul(h ^ hashString(String(c)), 0x9e3779b1) >>> 0;
    h ^= h >>> 16;
  }
  return h >>> 0;
}

export function criarRng(semente: number): Rng {
  let s = semente >>> 0;
  const next = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng: Rng = {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    range: (min, max) => min + next() * (max - min),
    // Sem cache do segundo valor: assim o estado salvo (um inteiro) basta para reproduzir tudo.
    normal(media, desvio) {
      let u = 0;
      while (u === 0) u = next();
      const v = next();
      return media + Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * desvio;
    },
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    weighted(itens, peso) {
      let total = 0;
      const pesos = itens.map((i) => {
        const w = Math.max(0, peso(i));
        total += w;
        return w;
      });
      if (total <= 0) return itens[Math.floor(next() * itens.length)];
      let r = next() * total;
      for (let i = 0; i < itens.length; i++) {
        r -= pesos[i];
        if (r <= 0) return itens[i];
      }
      return itens[itens.length - 1];
    },
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
    estado: () => s,
  };
  return rng;
}

export const clamp = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v);

import { describe, expect, it } from 'vitest';
import { criarRng } from './aleatoriedade/rng';
import { datasRodadas, gerarConfrontos } from './competicoes/liga';
import type { Competicao } from './entidades/tipos';

const comp = (inicio: [number, number], fim: [number, number]) =>
  ({
    inicio: { mes: inicio[0], dia: inicio[1] },
    fim: { mes: fim[0], dia: fim[1] },
  }) as unknown as Competicao;

describe('datas das rodadas', () => {
  it('nunca deixa rodada sem data nem repete data, mesmo com calendário apertado', () => {
    for (const temporada of [2027, 2028, 2029, 2030, 2031, 2032]) {
      for (const rodadas of [3, 6, 11, 15, 22, 30]) {
        const datas = datasRodadas(temporada, comp([1, 17], [3, 8]), rodadas);
        expect(datas).toHaveLength(rodadas);
        expect(datas.every(Number.isFinite)).toBe(true);
        expect(new Set(datas).size).toBe(rodadas);
        expect([...datas].sort((a, b) => a - b)).toEqual(datas);
      }
    }
  });
});

describe('mando de campo', () => {
  it('ninguém passa meio campeonato em casa: no máximo 3 seguidos, e todos se enfrentam em casa e fora', () => {
    for (const n of [4, 6, 9, 10, 12, 18, 20, 24]) {
      const clubes = Array.from({ length: n }, (_, i) => `c${i}`);
      const rodadas = gerarConfrontos(clubes, 2, criarRng(n));
      expect(new Set(rodadas.flat().map(([a, b]) => `${a}-${b}`)).size).toBe(n * (n - 1));
      for (const c of clubes) {
        const mandos = rodadas
          .map((r) => r.find((x) => x.includes(c)))
          .filter(Boolean)
          .map((x) => (x![0] === c ? 'C' : 'F'))
          .join('');
        expect(mandos).not.toMatch(/C{4}|F{4}/);
      }
    }
  });
});

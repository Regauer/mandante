import { describe, expect, it } from 'vitest';
import { datasRodadas } from './competicoes/liga';
import type { Competicao } from './entidades/tipos';

const comp = (inicio: [number, number], fim: [number, number]) => ({ inicio: { mes: inicio[0], dia: inicio[1] }, fim: { mes: fim[0], dia: fim[1] } }) as unknown as Competicao;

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

import { describe, expect, it } from 'vitest';
import { lerDinheiro, passoDe } from './campo-dinheiro';

describe('campo de dinheiro', () => {
  it('entende o que se digita', () => {
    const c: [string, number][] = [
      ['1.500.000', 1500000],
      ['1500000', 1500000],
      ['R$ 2,5 mi', 2500000],
      ['800 mil', 800000],
      ['3m', 3000000],
      ['90k', 90000],
      ['1.200 mil', 1200000],
      ['2.5 mi', 2500000],
      ['12 milhões', 12000000],
      ['', 0],
      ['abc', 0],
      ['350.000,00', 350000],
    ];
    for (const [t, v] of c) {
      expect(lerDinheiro(t), t).toBe(v);
    }
  });

  it('o passo cresce com o valor', () => {
    expect(passoDe(3000)).toBeLessThan(passoDe(60000));
    expect(passoDe(300000)).toBeLessThan(passoDe(2e6));
    expect(passoDe(2e6)).toBeLessThan(passoDe(6e7));
  });
});

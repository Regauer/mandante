import { describe, expect, it } from 'vitest';
import { FORMACOES, LISTA_FORMACOES } from '../nucleo/tatica/formacoes';
import { semBater } from './sem-bater';

describe('peças no campo', () => {
  it('em nenhuma formação uma peça cobre a outra, e ninguém sai do campo', () => {
    for (const f of LISTA_FORMACOES) { const v = FORMACOES[f], l = semBater(v.map((x) => ({ left: ((7 - x.y) / 7) * 84 + 8, top: x.pos === 'GOL' ? 91 : 76.5 - ((Math.min(Math.max(x.x, 1.9), 9) - 1.9) / 7.1) ** 0.95 * 68.5 })), 21, 19.5, (i) => v[i].pos === 'GOL');
      for (let i = 0; i < l.length; i++) { expect(l[i].left).toBeGreaterThan(8); expect(l[i].left).toBeLessThan(92); expect(l[i].top).toBeGreaterThan(5); expect(l[i].top).toBeLessThan(93); for (let k = i + 1; k < l.length; k++) expect(Math.abs(l[i].left - l[k].left) > 19.5 || Math.abs(l[i].top - l[k].top) > 18, `${f}: ${v[i].pos} e ${v[k].pos}`).toBe(true); } }
  });
});
describe('simetria', () => {
  it('o 4-3-3 continua igual dos dois lados', () => { const v = FORMACOES['4-3-3'], l = semBater(v.map((x) => ({ left: ((7 - x.y) / 7) * 84 + 8, top: x.pos === 'GOL' ? 91 : 76.5 - ((x.x - 1.9) / 7.1) ** 0.95 * 68.5 })), 21, 19.5, (i) => v[i].pos === 'GOL'), mc = l.filter((_, i) => v[i].pos === 'MC'); expect(Math.abs(mc[0].top - mc[1].top)).toBeLessThan(1); });
});

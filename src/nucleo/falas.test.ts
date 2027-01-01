import { describe, expect, it } from 'vitest';
import { juntarFalas, opcoesGrito, opcoesPrelecao, type MomentoGrito, type MomentoPrelecao } from './motor-partidas/falas';

const antes: MomentoPrelecao = { forca: 0, moral: 65, jovens: 0.2, temperamento: 50, derrotas: 1, vitorias: 1, talento: 0 };
const durante: MomentoGrito = { saldo: 0, minuto: 30, forca: 0, temperamento: 50, pressao: 60, talento: 0 };
const da = (m: Partial<MomentoPrelecao>, tom: string) => opcoesPrelecao({ ...antes, ...m }).find((x) => x.tom === tom)!;

describe('falas do técnico', () => {
  it('toda fala diz o que dá e o que cobra, e só a mais fraca sai de graça', () => {
    for (const l of [opcoesPrelecao(antes), opcoesGrito(durante)]) for (const x of l) { expect(x.mais).not.toBe(''); expect(x.menos).not.toBe(''); }
    expect(opcoesPrelecao(antes).filter((x) => x.menos === 'Nada').map((x) => x.tom)).toEqual(['confiar']);
  });
  it('o momento aumenta o que a fala dá, nunca o preço', () => {
    const comum = da({}, 'motivar').fases, classico = da({ grande: 'classico' }, 'motivar');
    expect(classico.combina).toBe(true); expect(classico.fases[0].pontos!).toBeGreaterThan(comum[0].pontos!); expect(classico.fases[0].cansa).toBe(comum[0].cansa); expect(classico.fases[1].pontos).toBe(comum[1].pontos);
    expect(da({ forca: 20 }, 'cobrar').combina).toBe(true); expect(da({ forca: -20 }, 'cautela').fases[0].cede!).toBeLessThan(0.9);
  });
  it('repetir a mesma fala rende menos', () => {
    const v = (n: number) => da({ usadas: Array(n).fill('motivar') }, 'motivar').fases[0].pontos!;
    expect(v(1)).toBeLessThan(v(0)); expect(v(3)).toBeLessThan(v(1)); expect(v(3)).toBeGreaterThan(0);
  });
  it('o efeito acaba na hora certa', () => {
    const fases = opcoesGrito({ ...durante, saldo: -1 }).find((x) => x.tom === 'acorda')!.fases, f = [{ fases, desde: 60 }];
    expect(juntarFalas(f, 62)!.pontos).toBeGreaterThan(2); expect(juntarFalas(f, 75)!.pontos).toBe(-1); expect(juntarFalas(f, 81)).toBeUndefined();
    expect(opcoesGrito({ ...durante, saldo: 1 }).some((x) => x.tom === 'acorda')).toBe(false);
  });
});

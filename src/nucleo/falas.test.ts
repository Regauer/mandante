import { describe, expect, it } from 'vitest';
import {
  efeitoGrito,
  efeitoPrelecao,
  opcoesGrito,
  opcoesPrelecao,
  type MomentoGrito,
  type MomentoPrelecao,
} from './motor-partidas/falas';

const antes: MomentoPrelecao = {
  forca: 0,
  moral: 65,
  jovens: 0.2,
  temperamento: 50,
  derrotas: 1,
  vitorias: 1,
  decisao: false,
  talento: 0,
};

const durante: MomentoGrito = {
  saldo: 0,
  minuto: 30,
  forca: 0,
  moral: 65,
  temperamento: 50,
  pressao: 60,
  repetido: false,
  talento: 0,
};

const melhor = <T extends string>(l: { tom: T; recomendada: boolean }[]) =>
  l.filter((x) => x.recomendada).map((x) => x.tom);

describe('falas do técnico', () => {
  it('sempre há uma recomendada, a de maior chance, e nenhuma é garantida', () => {
    for (const forca of [-20, 0, 20]) {
      for (const derrotas of [0, 2, 3]) {
        for (const saldo of [-2, 0, 2]) {
          for (const l of [
            opcoesPrelecao({ ...antes, forca, derrotas, vitorias: 3 - derrotas }),
            opcoesGrito({ ...durante, forca, saldo, minuto: 80 }),
          ]) {
            expect(melhor<string>(l)).toHaveLength(1);
            const maior = Math.max(...l.map((x) => x.chance));
            expect(l.find((x) => x.recomendada)!.chance).toBe(maior);
            for (const x of l) {
              expect(x.chance).toBeGreaterThanOrEqual(0.2);
              expect(x.chance).toBeLessThanOrEqual(0.88);
            }
          }
        }
      }
    }
  });

  it('a recomendada muda com o momento', () => {
    expect(melhor(opcoesPrelecao({ ...antes, forca: -20 }))).toEqual(['motivar']);
    expect(melhor(opcoesPrelecao({ ...antes, derrotas: 3, vitorias: 0, forca: 12 }))).toEqual([
      'cobrar',
    ]);
    expect(melhor(opcoesGrito({ ...durante, saldo: 1 }))).toEqual(['acalmar']);
    expect(melhor(opcoesGrito({ ...durante, saldo: -1, forca: 10 }))).toEqual(['cobrar']);
  });

  it('repetir a mesma fala perde força', () => {
    const cl = opcoesPrelecao({ ...antes, grande: 'mataMata' }).find((x) => x.tom === 'motivar')!;
    expect(cl.chance).toBeGreaterThanOrEqual(0.9);
    expect(cl.recomendada).toBe(true);
    expect(efeitoPrelecao('motivar', true, 'classico').animo).toBeGreaterThan(
      efeitoPrelecao('motivar', true).animo,
    );
    const c = (usadas: string[]) =>
      opcoesPrelecao({ ...antes, usadas }).find((x) => x.tom === 'motivar')!.chance;
    expect(c(['motivar'])).toBeLessThan(c([]));
    expect(c(['motivar', 'motivar', 'motivar'])).toBeLessThan(c(['motivar']));
  });

  it('acertar ajuda, errar atrapalha, e o efeito é pequeno', () => {
    for (const t of ['motivar', 'tranquilizar', 'cobrar'] as const) {
      expect(efeitoPrelecao(t, true).animo).toBeGreaterThan(0);
      expect(efeitoPrelecao(t, false).animo).toBeLessThan(0);
      expect(Math.abs(efeitoPrelecao(t, true).animo)).toBeLessThanOrEqual(1.5);
    }
    for (const t of ['incentivar', 'cobrar', 'acalmar'] as const) {
      expect(efeitoGrito(t, true).bonus).toBeGreaterThan(0);
      expect(efeitoGrito(t, false).bonus).toBeLessThan(0);
    }
  });
});

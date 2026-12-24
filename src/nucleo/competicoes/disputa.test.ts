import { describe, expect, it } from 'vitest';
import modos from '../../../dados/modos.json';
import universo from '../../../dados/universos/inventado/universo.json';
import { Jogo } from '../../aplicacao/jogo';
import { criarRng } from '../aleatoriedade/rng';
import type { ModoJogo } from '../entidades/modo';
import type { PacoteUniverso } from '../gerador/pacote';
import { chancesDoPenalti, DisputaPenaltis, notaDeCobrador } from './disputa';

const g = Jogo.novo(universo as unknown as PacoteUniverso, 3, 'T', modos[1] as unknown as ModoJogo);
const ids = g.ligas()[0].clubes;
const time = (n: number) => {
  const l = g.elenco(ids[n]);

  return {
    c: l
      .filter((j) => j.posicao !== 'GOL')
      .sort((a, b) => notaDeCobrador(b) - notaDeCobrador(a))
      .slice(0, 10),
    g: l.find((j) => j.posicao === 'GOL')!,
  };
};
const a = time(0);
const b = time(1);
const nova = (s: number) =>
  new DisputaPenaltis(criarRng(s), [a.c, b.c], [a.g, b.g], (s % 2) as 0 | 1);

describe('disputa de pênaltis', () => {
  it('sempre tem um vencedor, para na hora certa, alterna os lados e cerca de 3 em 4 entram', () => {
    let gols = 0,
      n = 0;
    for (let s = 0; s < 400; s++) {
      const d = nova(s),
        p = d.simular();
      expect(d.vencedor, `${s}`).not.toBeNull();
      expect(p[0]).not.toBe(p[1]);
      expect(Math.abs(d.bateu(0) - d.bateu(1))).toBeLessThanOrEqual(1);
      d.cobrancas.forEach((c, i) => {
        if (i) expect(c.lado).not.toBe(d.cobrancas[i - 1].lado);
      });
      expect(
        new Set(
          d.cobrancas
            .filter((c) => c.lado === 0)
            .slice(0, 10)
            .map((c) => c.jogador.id),
        ).size,
      ).toBe(Math.min(10, d.bateu(0)));
      gols += p[0] + p[1];
      n += d.cobrancas.length;
    }
    expect(gols / n).toBeGreaterThan(0.68);
    expect(gols / n).toBeLessThan(0.82);
    expect(nova(5).simular()).toEqual(nova(5).simular());
  });

  it('a escolha importa: goleiro no canto certo pega mais, no alto é mais difícil de pegar e mais fácil de errar, cavadinha é tudo ou nada', () => {
    const j = a.c[0];
    const x = (c: Parameters<typeof chancesDoPenalti>[2], p: 'esq' | 'meio' | 'dir') =>
      chancesDoPenalti(j, b.g, c, p);
    const bx = { canto: 'esq', altura: 'baixo', batida: 'colocada' } as const;
    const al = { ...bx, altura: 'alto' } as const;
    const cv = { canto: 'meio', altura: 'baixo', batida: 'cavadinha' } as const;
    expect(x(bx, 'esq').gol).toBeLessThan(x(bx, 'dir').gol - 0.3);
    expect(x(al, 'esq').defesa).toBeLessThan(x(bx, 'esq').defesa);
    expect(x(al, 'dir').fora).toBeGreaterThan(x(bx, 'dir').fora);
    expect(x(cv, 'dir').gol).toBeGreaterThan(0.9);
    expect(x(cv, 'meio').gol).toBeLessThan(0.3);
    const d = nova(1),
      l = d.lado,
      quem = d.disponiveis(l)[3].id;
    d.escolherCobrador(quem);
    expect(d.cobrar().jogador.id).toBe(quem);
  });
});

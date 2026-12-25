import { describe, expect, it } from 'vitest';
import modosJson from '../../dados/modos.json';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import { posicoesDeVerdade } from '../nucleo/desenvolvimento/aprendizado';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { Posicao } from '../nucleo/entidades/tipos';
import { overall } from '../nucleo/entidades/overall';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { salarioPorOverall } from '../nucleo/gerador/jogador';
import { Jogo } from './jogo';

const base = pacoteJson as unknown as PacoteUniverso, modo = (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!;
describe('posições e valores', () => {
  it('quem já joga em outra posição perde pouco nela, e o geral principal não muda', () => {
    const j = Object.values(Jogo.novo(base, 4, 'Teste', modo).estado.jogadores); let casos = 0;
    for (const [de, para, max] of [['MC', 'VOL', 4], ['PD', 'PE', 3], ['LD', 'LE', 3], ['ZAG', 'LD', 9]] as [Posicao, Posicao, number][]) for (const x of j.filter((k) => k.posicao === de).slice(0, 8)) {
      const c = structuredClone(x); c.secundarias = { [para]: 96 }; const antes = overall(c); posicoesDeVerdade(c); casos++;
      expect(Math.abs(overall(c) - antes)).toBeLessThanOrEqual(1); expect(overall(c) - overall(c, para)).toBeLessThanOrEqual(max); expect(overall(c, para)).toBeGreaterThanOrEqual(overall(x, para));
    }
    expect(casos).toBeGreaterThan(20);
  });
  it('no elenco, o melhor ganha bem mais que o jogador médio, e craque jovem ganha como craque', () => {
    const g = Jogo.novo(base, 4, 'Teste', modo), razoes = Object.values(g.estado.clubes).map((c) => { const l = g.elenco(c.id).map((x) => x.contrato?.salario ?? 0).sort((a, b) => b - a); return l[0] / l[Math.floor(l.length / 2)]; }).sort((a, b) => a - b);
    expect(razoes[Math.floor(razoes.length / 2)]).toBeGreaterThan(1.2); expect(salarioPorOverall(88, 19)).toBe(salarioPorOverall(88, 25)); expect(salarioPorOverall(60, 19)).toBeLessThan(salarioPorOverall(60, 25) * 0.7);
  });
});

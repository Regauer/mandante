import { describe, expect, it } from 'vitest';
import type { Tatica } from '../entidades/tipos';
import { medidoresDaTatica, qualidadeDaChance, taticaNoJogo, TROCA_TATICA } from './efeitos';

const base: Tatica = {
  formacao: '4-4-2',
  mentalidade: 'equilibrada',
  pressao: 'media',
  linha: 'media',
  ritmo: 'normal',
  escalacao: null,
};

describe('efeito da tática', () => {
  it('não muda nada no equilíbrio', () => {
    expect(qualidadeDaChance(base, base)).toBe(1);
    expect(medidoresDaTatica(base).every((m) => m.valor === 0)).toBe(true);
  });

  it('ofensiva cria mais e também cede mais', () => {
    const o: Tatica = { ...base, mentalidade: 'ofensiva' };
    expect(qualidadeDaChance(o, base)).toBeGreaterThan(1);
    expect(qualidadeDaChance(base, o)).toBeGreaterThan(1);
  });

  it('tem teto: nem a tática mais aberta contra outra aberta dobra a qualidade da chance', () => {
    const tudo: Tatica = {
      ...base,
      mentalidade: 'ofensiva',
      pressao: 'alta',
      linha: 'alta',
      ritmo: 'rapido',
    };
    expect(qualidadeDaChance(tudo, tudo)).toBeLessThan(1.6);
  });

  it('toda escolha fora do meio tem ganho e preço', () => {
    for (const grupo of Object.values(TROCA_TATICA)) {
      for (const t of Object.values(grupo)) {
        expect(t?.ganha && t.paga).toBeTruthy();
      }
    }
  });

  it('jogos antigos, sem os números novos, não mostram análise', () => {
    const e = {
      posse: 50,
      finalizacoes: 9,
      noAlvo: 3,
      xg: 1,
      escanteios: 3,
      faltas: 9,
      amarelos: 1,
      vermelhos: 0,
      passes: 300,
      passesCertos: 240,
      impedimentos: 1,
    };
    expect(taticaNoJogo(base, e, e)).toEqual([]);
    expect(
      taticaNoJogo(
        { ...base, pressao: 'alta' },
        { ...e, roubadasNoAtaque: 4, nasCostas: 1 },
        { ...e, roubadasNoAtaque: 2, nasCostas: 0 },
      )[0],
    ).toContain('4 bolas');
  });
});

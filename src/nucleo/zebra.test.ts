import { describe, expect, it } from 'vitest';
import { PARAMETROS_MOTOR as P } from './motor-partidas/parametros';
import { forcaDaZebra, type LadoZebra } from './motor-partidas/zebra';
import type { Jogador, Tatica } from './entidades/tipos';

const time = (tatica: Partial<Tatica>, moral = 60, condicao = 95): LadoZebra => ({
  tatica: {
    formacao: '4-4-2',
    mentalidade: 'equilibrada',
    pressao: 'media',
    linha: 'media',
    ritmo: 'normal',
    escalacao: null,
    ...tatica,
  } as Tatica,
  titulares: Array.from({ length: 10 }, () => ({
    jogador: { posicao: 'MC', moral, condicao, atr: {} } as unknown as Jogador,
  })),
});

describe('zebra', () => {
  it('fica entre o piso e o teto em qualquer situação', () => {
    const melhor = forcaDaZebra(
      time({ mentalidade: 'defensiva', ritmo: 'rapido' } as Partial<Tatica>, 100, 100),
      time({ linha: 'alta', ritmo: 'lento' } as Partial<Tatica>, 10, 40),
      true,
      1,
    );
    const pior = forcaDaZebra(
      time({ mentalidade: 'ofensiva' } as Partial<Tatica>, 10, 40),
      time({}, 100, 100),
      false,
      -1,
    );
    expect(melhor).toBe(P.zebra.teto);
    expect(pior).toBe(P.zebra.piso);
    expect(P.zebra.teto).toBeLessThan(1);
  });

  it('a tática certa aproxima e a errada afasta', () => {
    const neutro = forcaDaZebra(time({}), time({}), false, 0);
    expect(
      forcaDaZebra(time({ mentalidade: 'defensiva' } as Partial<Tatica>), time({}), false, 0),
    ).toBeGreaterThan(neutro);
    expect(
      forcaDaZebra(time({ mentalidade: 'ofensiva' } as Partial<Tatica>), time({}), false, 0),
    ).toBeLessThan(neutro);
  });
});

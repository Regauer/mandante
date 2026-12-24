import { describe, expect, it } from 'vitest';
import { criarRng } from '../aleatoriedade/rng';
import type { Competicao } from '../entidades/tipos';
import { gerarPartidasLiga } from './liga';
import { ordenarFaseDeLiga } from './suico';

describe('fase de liga com 36 clubes', () => {
  const ids = Array.from({ length: 36 }, (_, i) => `c${i}`);
  const pais = (id: string) => `P${Number(id.slice(1)) % 13}`;
  const clubes = ordenarFaseDeLiga(ids, 8, pais, criarRng(7));
  let n = 0;

  const ps = gerarPartidasLiga(
    2027,
    {
      id: 'x',
      clubes,
      turnos: 1,
      rodadasDaFase: 8,
      inicio: { mes: 3, dia: 9 },
      fim: { mes: 6, dia: 2 },
      diaSemana: 2,
    } as unknown as Competicao,
    criarRng(1),
    () => `p${n++}`,
  );

  it('cada clube joga 8 vezes, contra 8 adversários diferentes, 4 em casa', () => {
    expect(ps).toHaveLength(144);
    for (const id of ids) {
      const meus = ps.filter((p) => p.mandanteId === id || p.visitanteId === id);
      expect(
        new Set(meus.map((p) => (p.mandanteId === id ? p.visitanteId : p.mandanteId))).size,
      ).toBe(8);
      const casa = meus.filter((p) => p.mandanteId === id).length;
      expect(casa).toBeGreaterThanOrEqual(3);
      expect(casa).toBeLessThanOrEqual(5);
    }
  });

  it('quase não há jogos entre clubes do mesmo país', () =>
    expect(ps.filter((p) => pais(p.mandanteId) === pais(p.visitanteId)).length).toBeLessThanOrEqual(
      2,
    ));
});

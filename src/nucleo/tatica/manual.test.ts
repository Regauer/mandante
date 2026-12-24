import { describe, expect, it } from 'vitest';
import { FORMACOES, LISTA_FORMACOES, taticaPadrao } from './formacoes';
import { conduta, FASES, lugares } from './manual';

describe('manual tático', () => {
  it('toda formação tem as quatro fases, com dez lugares que não se atropelam', () => {
    for (const f of LISTA_FORMACOES) {
      const t = taticaPadrao(f);
      for (const fase of FASES) {
        const l = FORMACOES[f].slice(1).map((_, i) => lugares(t, i + 1)[fase]);
        expect(l).toHaveLength(10);
        for (let a = 0; a < 10; a++) {
          for (let b = a + 1; b < 10; b++) {
            expect(
              Math.hypot((l[a].f - l[b].f) * 40, (l[a].y - l[b].y) * 9),
              `${f} ${fase} ${a} ${b}`,
            ).toBeGreaterThan(5);
          }
        }
      }
    }
  });

  it('o 3-5-2 defende com cinco atrás e o 4-3-3 sai com três', () => {
    const atras = (f: '3-5-2' | '4-3-3', fase: 'defesa' | 'saida') =>
      FORMACOES[f].slice(1).filter((_, i) => lugares(taticaPadrao(f), i + 1)[fase].f < 0.1).length;
    expect(atras('3-5-2', 'defesa')).toBe(5);
    expect(atras('4-3-3', 'saida')).toBe(3);
  });

  it('as escolhas do treinador mudam o comportamento', () => {
    const b = taticaPadrao(),
      de = (m: object) => conduta({ ...b, ...m });
    expect(de({ linha: 'alta' }).altura).toBeGreaterThan(de({ linha: 'baixa' }).altura + 10);
    expect(de({ pressao: 'alta' }).comeca).toBeGreaterThan(de({ pressao: 'baixa' }).comeca);
    expect(de({ ritmo: 'lento' }).toque).toBeGreaterThan(de({ ritmo: 'rapido' }).toque);
    expect(de({ mentalidade: 'ofensiva' }).naArea).toBeGreaterThan(
      de({ mentalidade: 'defensiva' }).naArea,
    );
    expect(lugares({ ...b, mentalidade: 'ofensiva' }, 1).ataque.f).toBeGreaterThan(
      lugares({ ...b, mentalidade: 'defensiva' }, 1).ataque.f,
    );
  });

  it('lateral apoiador sobe mais e quem foi arrastado no quadro muda de lugar', () => {
    const t = taticaPadrao();
    expect(lugares(t, 1, ['lateralApoiador']).ataque.f).toBeGreaterThan(lugares(t, 1).ataque.f);
    const posicoes = FORMACOES['4-4-2'].map((v, i) => (i === 9 ? { ...v, x: v.x - 2 } : { ...v }));
    expect(lugares({ ...t, posicoes }, 9).ataque.f).toBeLessThan(lugares(t, 9).ataque.f);
  });
});

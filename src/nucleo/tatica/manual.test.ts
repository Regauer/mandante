import { describe, expect, it } from 'vitest';
import { FORMACOES, LISTA_FORMACOES, taticaPadrao } from './formacoes';
import { conduta, FASES, linhasDaDefesa, lugares } from './manual';
import { usarPronta } from './montagem';
import prontas from '../../../dados/taticas-prontas.json';

describe('manual tático', () => {
  it('toda formação tem as quatro fases, com dez lugares que não se atropelam', () => {
    for (const f of LISTA_FORMACOES) { const t = taticaPadrao(f); for (const fase of FASES) { const l = FORMACOES[f].slice(1).map((_, i) => lugares(t, i + 1)[fase]); expect(l).toHaveLength(10); for (let a = 0; a < 10; a++) for (let b = a + 1; b < 10; b++) expect(Math.hypot((l[a].f - l[b].f) * 40, (l[a].y - l[b].y) * 9), `${f} ${fase} ${a} ${b}`).toBeGreaterThan(5); } }
  });
  it('o 3-5-2 defende com cinco atrás e o 4-3-3 sai com três', () => {
    const atras = (f: '3-5-2' | '4-3-3', fase: 'defesa' | 'saida') => FORMACOES[f].slice(1).filter((_, i) => lugares(taticaPadrao(f), i + 1)[fase].f < 0.1).length;
    expect(atras('3-5-2', 'defesa')).toBe(5); expect(atras('4-3-3', 'saida')).toBe(3);
  });
  it('as escolhas do treinador mudam o comportamento', () => {
    const b = taticaPadrao(), de = (m: object) => conduta({ ...b, ...m });
    expect(de({ linha: 'alta' }).altura).toBeGreaterThan(de({ linha: 'baixa' }).altura + 10); expect(de({ pressao: 'alta' }).comeca).toBeGreaterThan(de({ pressao: 'baixa' }).comeca);
    expect(de({ ritmo: 'lento' }).toque).toBeGreaterThan(de({ ritmo: 'rapido' }).toque); expect(de({ mentalidade: 'ofensiva' }).naArea).toBeGreaterThan(de({ mentalidade: 'defensiva' }).naArea);
    expect(lugares({ ...b, mentalidade: 'ofensiva' }, 1).ataque.f).toBeGreaterThan(lugares({ ...b, mentalidade: 'defensiva' }, 1).ataque.f);
  });
  it('lateral apoiador sobe mais e quem foi arrastado no quadro muda de lugar', () => {
    const t = taticaPadrao(); expect(lugares(t, 1, ['lateralApoiador']).ataque.f).toBeGreaterThan(lugares(t, 1).ataque.f);
    const posicoes = FORMACOES['4-4-2'].map((v, i) => (i === 9 ? { ...v, x: v.x - 2 } : { ...v })); expect(lugares({ ...t, posicoes }, 9).ataque.f).toBeLessThan(lugares(t, 9).ataque.f);
  });
  it('as linhas do campo são as que a tática defende', () => {
    const forma = (t: ReturnType<typeof taticaPadrao>) => { const c = conduta(t); return linhasDaDefesa([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], (i) => lugares(t, i, [], c).defesa.f).map((l) => l.length).join('-'); };
    expect(Object.fromEntries(LISTA_FORMACOES.map((f) => [f, forma({ ...taticaPadrao(), formacao: f })]))).toEqual({ '4-4-2': '4-4-2', '4-3-3': '4-1-4-1', '4-2-3-1': '4-4-2', '3-5-2': '5-3-2', '4-1-4-1': '4-1-4-1', '3-4-2-1': '5-4-1', '3-4-3': '5-4-1', '5-4-1': '5-4-1', '4-3-1-2': '4-3-1-2' });
    const lista = (Array.isArray(prontas) ? prontas : (prontas as { taticas: unknown[] }).taticas) as (Parameters<typeof usarPronta>[1] & { id: string })[], por = Object.fromEntries(lista.map((p) => [p.id, forma(usarPronta(taticaPadrao(), p))])); console.log(JSON.stringify(por));
    for (const l of Object.values(por)) { const n = l.split('-').map(Number); expect(n[0]).toBeGreaterThanOrEqual(3); expect(n.reduce((a, b) => a + b, 0)).toBe(10); expect(n.length).toBeLessThanOrEqual(5); }
  });
});

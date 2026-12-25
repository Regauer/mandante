import { describe, expect, it } from 'vitest';
import continentais from '../../dados/continentais.json';
import copas from '../../dados/copas.json';
import eventos from '../../dados/eventos.json';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import vozes from '../../dados/vozes.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { Jogo } from './jogo';
import { pausasDeSelecoes } from './selecoes';
import { falaDoClube, oiDoAgente, vozDoAgente, vozDoClube, type SituacaoClube } from './vozes';

const pacote = universo as unknown as PacoteUniverso, so = (p: (pais: string) => boolean) => ({ ...pacote, competicoes: pacote.competicoes.filter((c) => p(c.pais ?? 'BRA')) }) as PacoteUniverso;
const novo = (p: PacoteUniverso) => { const j = Jogo.novo(p, 5, 'Teste', modos[2] as unknown as ModoJogo); j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[3]); return j; };

describe('ligas novas e copas nacionais', () => {
  const jogo = novo(so((p) => ['BRA', 'RUS', 'ENG', 'ESP', 'UKR'].includes(p)));
  it('a Rússia tem liga e copa, mas não entra nas copas do continente', () => {
    const liga = jogo.estado.competicoes['rus-1']; expect(liga.clubes).toHaveLength(16); expect(liga.semContinental).toBe(true); expect(jogo.zonasContinentais(liga)).toEqual([]); expect(jogo.zonasContinentais(jogo.estado.competicoes['ukr-1']).length).toBeGreaterThan(0);
    expect(jogo.estado.copas?.['copa-rus']?.vivos.every((id) => liga.clubes.includes(id))).toBe(true);
    const continentaisNoAno = Object.values(jogo.estado.competicoes).filter((c) => c.continental).flatMap((c) => c.clubes); expect(continentaisNoAno.length).toBeGreaterThan(0); expect(continentaisNoAno.some((id) => liga.clubes.includes(id))).toBe(false);
  });
  it('dá para começar a carreira num clube russo', () => { const j = Jogo.novo(so((p) => ['BRA', 'RUS'].includes(p)), 6, 'Fora', modos[2] as unknown as ModoJogo), id = j.estado.competicoes['rus-1'].clubes[0]; j.escolherClube(id); expect(j.clubeDoGestor()!.id).toBe(id); expect(j.estado.partidas.some((p) => p.competicaoId === 'copa-rus' && [p.mandanteId, p.visitanteId].some((x) => x === id)) || j.estado.copas!['copa-rus'].diretos.includes(id)).toBe(true); });
  it('carreira que já tem o mundo recebe a liga nova sem mexer no resto', () => {
    const j = novo(so((p) => ['BRA', 'UKR'].includes(p))), partidas = j.estado.partidas.length, meu = j.elenco(j.estado.gestor.clubeId!).length; j.pacote.competicoes = pacote.competicoes.filter((c) => ['BRA', 'UKR', 'RUS'].includes(c.pais ?? 'BRA'));
    expect(j.completarMundo()).toBe(true); expect(j.estado.competicoes['rus-1'].clubes).toHaveLength(16); expect(j.estado.partidas.length).toBe(partidas + 240); expect(j.elenco(j.estado.gestor.clubeId!)).toHaveLength(meu); expect(j.completarMundo()).toBe(false);
  });
  it('todo país com liga tem copa (menos México e Indonésia, que não têm uma disputada todo ano), e toda vaga por copa aponta para uma copa que existe', () => {
    const ids = new Set(copas.copas.map((c) => c.id)), paises = new Set(copas.copas.map((c) => (c as { pais?: string }).pais ?? 'BRA')); expect([...new Set(pacote.competicoes.filter((c) => c.nivel === 1).map((c) => c.pais ?? 'BRA'))].filter((p) => !paises.has(p))).toEqual(['MEX', 'IDN']);
    for (const c of continentais.copas as unknown as { vagas: Record<string, number>; vagasPorCopa?: Record<string, string> }[]) for (const [pais, id] of Object.entries(c.vagasPorCopa ?? {})) { expect(ids.has(id)).toBe(true); expect(c.vagas[pais]).toBeGreaterThan(0); }
  });
});

describe('jeito de falar', () => {
  it('cada clube e cada empresário tem sempre a mesma voz, e há variedade', () => {
    const l = Array.from({ length: 60 }, (_, i) => `c${i}`); expect(new Set(l.map(vozDoClube)).size).toBe(Object.keys(vozes.clube).length); expect(new Set(l.map(vozDoAgente)).size).toBe(Object.keys(vozes.empresario).length); expect(vozDoClube('c7')).toBe(vozDoClube('c7'));
  });
  it('nenhuma fala sai com campo sem preencher, e o valor pedido sempre aparece', () => {
    const x = { clube: 'Time', j: 'Fulano', valor: 'R$ 3 mi', pedido: 'R$ 4 mi', oferta: 'R$ 2 mi' };
    for (let i = 0; i < 60; i++) { for (const s of Object.keys(vozes.clube.formal) as SituacaoClube[]) for (const n of [0, 1]) { const t = falaDoClube(`c${i}`, s, x, n); expect(t).not.toMatch(/[{}]/); if (['vendaAbre', 'vendaTopa', 'vendaMelhora', 'compraPede', 'compraMeio', 'compraFecha'].includes(s)) expect(t).toContain('R$ 3 mi'); } expect(oiDoAgente(`j${i}`, 'Fulano')).toContain('Fulano'); }
    for (const v of Object.values(vozes.empresario) as Record<string, string[]>[]) for (const [k, l] of Object.entries(v)) if (k.startsWith('salario')) for (const t of l) expect(t).toContain('{valor}');
  });
});

describe('acontecimentos', () => {
  it('todos têm texto, saída e escolhas de peso parecido', () => {
    expect(eventos.eventos.length).toBeGreaterThanOrEqual(36); expect(new Set(eventos.eventos.map((e) => e.id)).size).toBe(eventos.eventos.length);
    for (const e of eventos.eventos) { expect(e.opcoes.length).toBeGreaterThanOrEqual(2); if (e.quem === 'nenhum') expect(JSON.stringify(e)).not.toContain('{j}'); for (const o of e.opcoes as { saida: string; rotulo: string; caixa?: number; elenco?: number; moral?: number }[]) { expect(o.saida && o.rotulo).toBeTruthy(); expect(Math.abs(o.caixa ?? 0)).toBeLessThanOrEqual(0.06); expect(Math.abs(o.elenco ?? 0)).toBeLessThanOrEqual(12); expect(Math.abs(o.moral ?? 0)).toBeLessThanOrEqual(25); } }
  });
});

describe('datas de seleções', () => {
  it('nem liga nem mata-mata do Brasil cai na data de seleções, e a Copa do Mundo para tudo', () => {
    const j = novo(so((p) => p === 'BRA')), pausas = pausasDeSelecoes(2027, 'CSUL'), dentro = (d: number) => pausas.some(([a, b]) => d >= a && d <= b);
    const data = (j.copas as unknown as { dataDoJogo(b: number, x: string, y: string): number }).dataDoJogo.bind(j.copas), [x, y] = j.estado.competicoes['nac-a'].clubes; for (const [a, b] of pausas) for (const d of [a, Math.round((a + b) / 2), b]) expect(dentro(data(d, x, y))).toBe(false);
    for (const p of j.estado.partidas.filter((q) => q.competicaoId === 'nac-a')) expect(dentro(p.dia)).toBe(false);
    expect(pausasDeSelecoes(2030, 'CSUL').some(([a, b]) => b - a > 25)).toBe(true); expect(pausasDeSelecoes(2028, 'CSUL').some(([a, b]) => b - a > 25)).toBe(true); expect(pausasDeSelecoes(2027, 'CSUL').some(([a, b]) => b - a > 25)).toBe(false); expect(pausasDeSelecoes(2027, 'CAF').some(([a, b]) => b - a > 25)).toBe(true);
  });
});

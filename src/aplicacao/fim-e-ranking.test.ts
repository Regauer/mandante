import { describe, expect, it } from 'vitest';
import modosJson from '../../dados/modos.json';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { overall } from '../nucleo/entidades/overall';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { indicacoes } from './indicacoes';
import { Jogo } from './jogo';
import { folgaNaFolha, renovarVarios, sugeridos, termosDe } from './lote';
import { comecarGuia, passoAgora } from './tutorial';

const novo = (i = 2, s = 5) => { const j = Jogo.novo(pacoteJson as unknown as PacoteUniverso, s, 'T', (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!); j.escolherClube(j.ligas()[0].clubes[i]); return j; };
describe('contratos em grupo', () => {
  it('renova todos os marcados pelo que pedem, sem gastar paciência, e não passa da folha', () => {
    const j = novo(3, 8), l = j.elenco(j.estado.gestor.clubeId!); for (const x of l.slice(0, 9)) if (x.contrato) x.contrato.fim = j.estado.temporada; const t = l.slice(0, 9).map((x) => termosDe(j, x)); expect(t.some((x) => x.pode)).toBe(true); for (const x of t) if (x.pode) { expect(x.salario).toBeGreaterThan(0); expect(x.anos).toBeGreaterThan(0); }
    const ids = [...sugeridos(j, t)], r = renovarVarios(j, ids); expect(r.feitos.length).toBe(ids.length); for (const x of r.feitos) { expect(x.contrato!.fim).toBeGreaterThan(j.estado.temporada); expect(x.renovou).toBe(j.estado.dia); } expect(folgaNaFolha(j)).toBeGreaterThanOrEqual(0);
  });
});
describe('indicações', () => {
  it('só indica quem cabe no dinheiro, na posição que falta e que melhora o time', () => {
    const j = novo(6, 12), l = indicacoes(j, 3, 3); expect(l.length).toBeGreaterThan(0); for (const x of l) for (const q of x.lista) { expect(q.j.posicao).toBe(x.posicao); expect(q.custo).toBeLessThanOrEqual(j.verbaRestante()); expect(q.porque.length).toBeGreaterThan(0); expect(q.j.clubeId).not.toBe(j.estado.gestor.clubeId); }
  });
});
describe('fim do ano e ranking', () => {
  it('encerra, planeja a volta, e o elenco começa o ano como foi combinado; o ranking guarda o ano', () => {
    const j = novo(0, 4); let g = 0; while (g++ < 900) { j.estado.gestor.confianca = 80; const p = j.continuar(); if (p.tipo === 'jogo') { if (j.selecoes.jogoDeHoje()) j.selecoes.jogarHoje(); else j.jogarDia(); } if (p.tipo === 'fimTemporada' || p.tipo === 'desempregado') break; }
    expect(j.preTemporada.aberta).toBe(true); const P = j.preTemporada, ano = j.estado.temporada; P.escolher('cedo'); expect(P.cabem()).toBe(4); const a = P.jogar('igual')!; expect(a.renda).toBeGreaterThan(0); P.escolher('tarde'); expect(P.plano.volta).toBe('cedo'); // com amistoso jogado, não dá mais para mudar a data
    const prev = P.previsao(), dia = j.estado.dia; j.continuar(); expect(j.estado.dia - dia).toBeLessThanOrEqual(7);
    expect(j.estado.rankingClubes![ano]).toBeDefined(); const tab = j.ranking.tabela('CSUL', 50); expect(tab[0].total).toBeGreaterThan(tab.at(-1)!.total);
    while (j.estado.temporada === ano) j.continuar(); const el = j.elenco(j.estado.gestor.clubeId!); expect(el.filter((x) => Math.abs((x.ritmo ?? 0) - prev.ritmo) < 0.2).length).toBeGreaterThan(el.length * 0.8); expect(j.estado.preTemporada).toBeUndefined(); expect(overall(el[0])).toBeGreaterThan(0);
  }, 90000);
});
describe('conta do ranking', () => {
  it('vitória vale 3, empate 1, fase 3, e a segunda copa vale metade', () => {
    const j = novo(0, 9), [a, b] = j.ligas()[0].clubes, p = (competicaoId: string, fase: string | undefined, placar: [number, number], k: number) => ({ id: `x${k}`, competicaoId, fase, rodada: 1, dia: j.estado.dia + k, mandanteId: a, visitanteId: b, jogada: true, placar }) as never; j.estado.partidas.push(p('lib', 'Oitavas de final', [2, 0], 1), p('lib', 'Oitavas de final', [1, 1], 2), p('sul', 'Quartas de final', [0, 1], 3));
    const m = j.ranking.doAno(); expect(m.get(a)).toBeCloseTo(3 + 1 + 3 + 1.5); expect(m.get(b)).toBeCloseTo(1 + 3 + 1.5 + 1.5);
  });
});
describe('tutorial', () => {
  it('avança quando a pessoa faz, espera a hora dos passos de depois e pula o que já foi feito', () => {
    const j = novo(1, 6), marcas = new Set<string>(), v = () => passoAgora(j, { secao: 'painel', marcas }); comecarGuia(j, 'tudo'); expect(v().passo!.id).toBe('calendario'); marcas.add('time'); expect(v().passo!.id).toBe('rival'); marcas.add('time-fechou'); expect(v().passo!.id).toBe('escalar');
    j.clubeDoGestor()!.tatica.escalacao = []; j.clubeDoGestor()!.tatica.plano = { lado: 'meio' }; j.treino.preencher(); j.patrocinios.diario(); j.patrocinios.assinar(j.patrocinios.ofertas()[0].id); expect(v().passo!.id).toBe('jogo');
    let g = 0; while (g++ < 60) { const p = j.continuar(); if (p.tipo === 'jogo') { j.jogarDia(); break; } } expect(['direito', 'contratos', 'oferta']).toContain(v().passo!.id);
    comecarGuia(j, 'basico'); expect(v().total).toBe(5);
  });
});

import { describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import regras from '../../dados/mercado.json';
import universo from '../../dados/universos/inventado/universo.json';
import { cru, escalar, PISO_GERAL } from '../nucleo/entidades/escala';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { overall } from '../nucleo/entidades/overall';
import { crescerNoJogo } from '../nucleo/desenvolvimento/evolucao';
import { recentrar } from '../nucleo/gerador/jogador';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { valorMercado, type ParametrosMercado } from '../nucleo/mercado/valor';
import { Jogo } from './jogo';

const novo = (modo = 2, extra: Partial<ModoJogo> = {}) => { const j = Jogo.novo(universo as unknown as PacoteUniverso, 4, 'T', { ...(modos[modo] as unknown as ModoJogo), ...extra }); j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[15]); return j; };
describe('piso do geral', () => {
  it('ninguém fica abaixo de 45, e de 55 para cima nada muda', () => {
    expect(escalar(15)).toBe(PISO_GERAL); expect(PISO_GERAL).toBe(45); expect(escalar(55)).toBe(55); expect(escalar(88)).toBe(88); for (const v of [25, 38, 47, 60, 65]) { expect(cru(escalar(v))).toBeCloseTo(v, 5); expect(escalar(v + 1)).toBeGreaterThan(escalar(v)); }
    const l = Object.values(novo().estado.jogadores).map((x) => overall(x)); expect(Math.min(...l)).toBeGreaterThanOrEqual(PISO_GERAL - 1);
  });
  it('os gerais ficam espalhados: no mundo e dentro de cada elenco', () => {
    const e = novo().estado, n: Record<number, number> = {}, por: Record<string, number[]> = {}; for (const x of Object.values(e.jogadores)) { const g = overall(x); n[g] = (n[g] ?? 0) + 1; if (x.clubeId) (por[x.clubeId] ??= []).push(g); }
    expect(Math.max(...Object.values(n)) / Object.keys(e.jogadores).length).toBeLessThan(0.075);
    const maiores = Object.values(por).map((l) => { const k: Record<number, number> = {}; for (const g of l) k[g] = (k[g] ?? 0) + 1; return Math.max(...Object.values(k)); }); expect(maiores.reduce((a, b) => a + b, 0) / maiores.length).toBeLessThan(6);
  });
  it('carreira da 1.0.0-beta.1 (piso 50) passa para a de hoje: a ordem continua, o craque e o seu elenco de nível alto não mudam', () => {
    const j = novo(), x = j.elenco(j.estado.gestor.clubeId!).filter((q) => q.posicao !== 'GOL'), [a, b, c] = x; recentrar(a.atr, a.posicao, 51); recentrar(b.atr, b.posicao, 63); recentrar(c.atr, c.posicao, 82); j.estado.escala = 1;
    const k = Jogo.carregar(j.serializar(), universo as unknown as PacoteUniverso, modos[2] as unknown as ModoJogo), g = (q: typeof a) => overall(k.estado.jogadores[q.id]); expect(g(a)).toBeGreaterThanOrEqual(45); expect(g(a)).toBeLessThan(49); expect(g(b)).toBeGreaterThan(g(a) + 8); expect(g(b)).toBeLessThan(63); expect(g(c)).toBe(overall(c)); expect(k.estado.escala).toBe(2);
  });
  it('carreira antiga sobe para a escala nova uma vez só, e craque não muda', () => {
    const j = novo(), x = j.elenco(j.estado.gestor.clubeId!).filter((q) => q.posicao !== 'GOL'), a = x[0], b = x[1]; recentrar(a.atr, a.posicao, 35); a.ocultos.potencial = 50; recentrar(b.atr, b.posicao, 82); delete j.estado.escala;
    const s = j.serializar(), k = Jogo.carregar(s, universo as unknown as PacoteUniverso, modos[2] as unknown as ModoJogo), a2 = k.estado.jogadores[a.id]; expect(overall(a2)).toBeGreaterThan(46); expect(a2.ocultos.potencial).toBeGreaterThanOrEqual(overall(a2)); expect(overall(k.estado.jogadores[b.id])).toBe(overall(b));
    const d = Jogo.carregar(k.serializar(), universo as unknown as PacoteUniverso, modos[2] as unknown as ModoJogo); expect(overall(d.estado.jogadores[a.id])).toBe(overall(a2));
  });
  it('promessa de geral baixo dispara jogando, até perto de 70; no banco ou sem teto, não', () => {
    const j = novo(), x = j.elenco(j.estado.gestor.clubeId!).find((q) => q.posicao === 'MC')!; recentrar(x.atr, x.posicao, 55); x.ocultos.potencial = 85; for (let n = 0; n < 40; n++) crescerNoJogo(x, 18, 90, 7); expect(overall(x)).toBeGreaterThanOrEqual(67); expect(overall(x)).toBeLessThanOrEqual(71);
    recentrar(x.atr, x.posicao, 55); expect(crescerNoJogo(x, 18, 0, 0)).toBe(0); x.ocultos.potencial = 56; expect(crescerNoJogo(x, 18, 90, 8)).toBe(0);
  });
  it('garoto de 17 com geral baixo é barato mesmo com teto alto, e o preço sobe conforme ele mostra futebol', () => {
    const v = (o: number) => valorMercado(o, 17, 88, 2, regras as unknown as ParametrosMercado); expect(v(50)).toBeLessThan(6e5); expect(v(60)).toBeLessThan(2.5e6); expect(v(65)).toBeGreaterThan(3e6); expect(v(72)).toBeGreaterThan(2e7); for (const o of [50, 55, 60, 65, 70]) expect(v(o + 2)).toBeGreaterThanOrEqual(v(o));
  });
});
describe('dinheiro e pré-temporada', () => {
  it('"A diretoria cobre" nunca cria dívida nem tira confiança', () => {
    const j = novo(2, { falencia: 'cobre' }), c = j.clubeDoGestor()!, antes = j.estado.gestor.confianca; for (let m = 0; m < 6; m++) { c.financas.saldo = -50e6; (j as unknown as { verificarInsolvencia(x: typeof c): void }).verificarInsolvencia(c); expect(c.financas.saldo).toBeGreaterThan(0); }
    expect(j.dividaTotal(c)).toBe(0); expect(j.estado.gestor.confianca).toBe(antes); expect(j.estado.gestor.carreiraEncerrada).toBeUndefined();
  });
  it('torneio: três convites, dois jogos, prêmio no caixa e a mesma lista ao reabrir', () => {
    const j = novo(), P = j.preTemporada, c = j.clubeDoGestor()!; j.estado.calendario.temporadaEncerrada = true; const l = P.convites(); expect(l.length).toBe(3); expect(P.convites()).toEqual(l); expect(l[2].titulo).toBeGreaterThan(l[0].titulo);
    const caixa = c.financas.saldo; expect(P.aceitar('regional')).toBe(true); expect(c.financas.saldo).toBe(caixa + l[0].cota); expect(P.cabem()).toBe(1); expect(P.daVez()!.torneio).toBe(true); P.simular(); P.simular(); const t = P.plano.torneio!; expect(t.fase).toBe('fim'); expect(t.posicao).toBeGreaterThan(0); expect(t.placares.length).toBe(4); expect(c.financas.saldo).toBe(caixa + t.ganhou); expect(P.daVez()).toBeNull(); expect(P.jogar('igual')!.renda).toBeGreaterThan(0); expect(P.cabem()).toBe(0);
  });
  it('CT: escolhe quantos níveis e vagas e paga uma vez', () => { const j = novo(), T = j.treino, c = j.clubeDoGestor()!; c.financas.saldo = 9e8; const n = c.nivelTreino, v = T.vagas(), custo = T.custoDeVagas(2) + T.custoDeNiveis(3); expect(T.melhorar(3, 2).ok).toBe(true); expect(c.nivelTreino).toBe(n + 3); expect(T.vagas()).toBeGreaterThanOrEqual(v + 2); expect(9e8 - c.financas.saldo).toBe(custo); });
});

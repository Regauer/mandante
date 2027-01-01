import { describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { overall, overallAtributos } from '../nucleo/entidades/overall';
import { recentrar } from '../nucleo/gerador/jogador';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { limiteDoTreino } from '../nucleo/desenvolvimento/aprendizado';
import { Jogo } from './jogo';

const novo = (modo = 'equilibrado') => { const j = Jogo.novo(universo as unknown as PacoteUniverso, 7, 'Teste', (modos as unknown as ModoJogo[]).find((m) => m.id === modo)!); j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[3]); return j; };
const dominar = (j: Jogo) => { for (const x of j.elenco(j.estado.gestor.clubeId!)) recentrar(x.atr, x.posicao, 96); };

describe('limite da evolução', () => {
  it('o treino leva até o limite de cada um e depois só mantém', () => {
    const j = novo(), x = j.elenco(j.estado.gestor.clubeId!).find((q) => q.posicao === 'MC' && j.idade(q) >= 22 && j.idade(q) <= 24) ?? j.elenco(j.estado.gestor.clubeId!).find((q) => q.posicao !== 'GOL' && j.idade(q) <= 25)!;
    recentrar(x.atr, x.posicao, 74); x.ocultos.potencial = 76; delete x.potBase; const lim = limiteDoTreino(x, j.idade(x)); expect(lim).toBeLessThanOrEqual(82); expect(j.treino.limite(x)).toBe(Math.round(lim));
    for (let v = 0; v < 12; v++) { if (!x.aprendizado && !j.treino.comecar(x.id, { foco: 'posicao' }).ok) break; for (let d = 0; d < 400 && x.aprendizado; d++) j.treino.diario(); }
    expect(overallAtributos(x.atr, x.posicao)).toBeLessThanOrEqual(lim + 0.1); expect(overallAtributos(x.atr, x.posicao)).toBeGreaterThan(lim - 1); expect(j.treino.reforco(x).motivo).toContain('limite'); expect(x.aprendizado).toBeUndefined();
  });
  it('ninguém passa de 94 só treinando, e quem já passou não perde o que tem', () => {
    const j = novo(), x = j.elenco(j.estado.gestor.clubeId!).find((q) => q.posicao !== 'GOL')!; x.potBase = 93; expect(limiteDoTreino(x, 20)).toBe(94); x.potBase = 96; expect(limiteDoTreino(x, 28)).toBe(96);
    recentrar(x.atr, x.posicao, 97); x.potBase = 88; const antes = overall(x); x.aprendizado = { foco: 'posicao', dias: 30, feito: 0.4, de: 97 }; j.treino.diario(); expect(x.aprendizado).toBeUndefined(); expect(overall(x)).toBe(antes); expect(j.estado.caixa.at(-1)!.titulo).toContain('topo');
  });
  it('perto do topo cada ponto demora mais', () => { const j = novo(), x = j.elenco(j.estado.gestor.clubeId!).find((q) => q.posicao !== 'GOL')!; x.potBase = x.ocultos.potencial = 97; recentrar(x.atr, x.posicao, 75); const a = j.treino.reforco(x).dias; recentrar(x.atr, x.posicao, 92); expect(j.treino.reforco(x).dias).toBeGreaterThan(a * 2); });
});
describe('carreira de antes do limite', () => {
  const inchada = () => { const j = novo(), l = j.elenco(j.estado.gestor.clubeId!).filter((q) => q.posicao !== 'GOL').slice(0, 5); for (const x of l) { x.potBase = 80; x.ocultos.potencial = 95; recentrar(x.atr, x.posicao, 95); } delete j.estado.reavaliou; j.treino.diario(); return { j, l, m: j.estado.caixa.find((q) => q.titulo.startsWith('A comissão reavaliou'))! }; };
  it('a comissão pergunta uma vez; aceitar traz de volta aos poucos e para no limite', () => {
    const { j, l, m } = inchada(), x = l[0], alvo = limiteDoTreino(x, Math.min(29, j.idade(x))); expect(m).toBeDefined(); expect(j.vivencia.responder(m.id, 0)).toContain('aos poucos'); const antes = overallAtributos(x.atr, x.posicao);
    for (let d = 0; d < 365; d++) j.treino.diario(); const ano = antes - overallAtributos(x.atr, x.posicao); expect(ano).toBeGreaterThan(1.6); expect(ano).toBeLessThan(2.4);
    for (let d = 0; d < 365 * 9; d++) j.treino.diario(); expect(Math.abs(overallAtributos(x.atr, x.posicao) - alvo)).toBeLessThan(0.3); expect(x.ajuste).toBeUndefined(); expect(j.estado.caixa.filter((q) => q.titulo.startsWith('A comissão reavaliou'))).toHaveLength(1);
  });
  it('deixar como estão não tira nada de ninguém', () => { const { j, l, m } = inchada(), antes = overall(l[0]); j.vivencia.responder(m.id, 1); for (let d = 0; d < 400; d++) j.treino.diario(); expect(overall(l[0])).toBe(antes); });
  it('carreira nova não recebe a pergunta', () => { const j = novo(); j.treino.diario(); expect(j.estado.reavaliou).toBe(true); expect(j.estado.caixa.some((q) => q.titulo.startsWith('A comissão reavaliou'))).toBe(false); });
});
describe('o preço do sucesso', () => {
  it('time comum não paga nada; quem sobra na liga paga, menos no modo casual', () => {
    const j = novo(); expect(j.sucesso.dominio()).toBeLessThan(0.5); const k = novo(); dominar(k); expect(k.sucesso.dominio()).toBeGreaterThan(0.5); const c = novo('casual'); dominar(c); expect(c.sucesso.dominio()).toBe(0);
    const g = k.estado.gestor.clubeId!, p = k.proximaPartida(g)!, adv = p.mandanteId === g ? p.visitanteId : p.mandanteId; expect(k.sucesso.empenho(p, adv)).toBeGreaterThan(1); expect(k.sucesso.empenho(p, g)).toBe(0); expect(k.sucesso.avisoDoJogo()).toContain('jogo do ano');
  });
  it('os rivais se reforçam na virada do ano, sem levar ninguém seu', () => {
    const j = novo(); dominar(j); const g = j.estado.gestor.clubeId!, meus = j.elenco(g).length, onze = () => j.estado.competicoes['nac-a'].clubes.filter((c) => c !== g).map((c) => j.elenco(c).map((x) => overall(x)).sort((a, b) => b - a).slice(0, 11).reduce((a, b) => a + b, 0) / 11).sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0) / 3, antes = onze();
    j.sucesso.virarAno(); j.invalidarElencos(); expect(onze()).toBeGreaterThan(antes + 0.5); expect(j.elenco(g)).toHaveLength(meus); expect(j.estado.caixa.some((m) => m.titulo.endsWith('montou o time para parar você'))).toBe(true);
  });
  it('craque com convite: cobrir custa caro, e liberar o põe à venda', () => {
    const j = novo(); dominar(j); j.clubeDoGestor()!.financas.limiteFolha = 1e10; const x = j.elenco(j.estado.gestor.clubeId!)[0], antes = x.contrato!.salario; j.vivencia.conversar('convite', x, 'teste'); const m = j.estado.caixa.at(-1)!; expect(j.vivencia.responder(m.id, 0)).toContain('fica'); expect(x.contrato!.salario).toBeGreaterThan(antes * 1.5);
    j.vivencia.conversar('convite', x, 'teste'); j.vivencia.responder(j.estado.caixa.at(-1)!.id, 1); expect(j.mercado.aVenda(x.id)).toBe(true);
  });
});

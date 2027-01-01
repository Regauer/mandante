import { describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { overall, overallAtributos } from '../nucleo/entidades/overall';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { BASE, conselhoDaBase } from './base';
import { CARGOS } from './comissao';
import { Jogo } from './jogo';

const novo = (semente = 7) => { const j = Jogo.novo(universo as unknown as PacoteUniverso, semente, 'Teste', modos[2] as unknown as ModoJogo); j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[5]); return j; };
const meu = (j: Jogo) => j.clubeDoGestor()!;

describe('último dia da janela', () => {
  const noPrazo = () => { const j = novo(); j.estado.dia = j.mercado.janelaAtual()!.fim; for (const p of j.estado.partidas) if (p.dia <= j.estado.dia) p.jogada = true; j.orcamento().verba = 5e8; meu(j).financas.saldo = 5e8; return j; };
  it('o jogo para, o relógio anda por horas e a janela fecha à meia-noite', () => {
    const j = noPrazo(), dia = j.estado.dia; expect(j.continuar().tipo).toBe('fechamento'); const f = j.fechamento.atual!; expect(f.hora).toBeLessThan(24); const h = f.hora;
    j.continuar(); expect(j.fechamento.atual!.hora).toBe(h + 1); expect(j.estado.dia).toBe(dia);
    j.fechamento.avancar(24, true); expect(j.fechamento.atual).toBeNull(); expect(j.fechamento.ultimo!.acabou).toBe(true); j.continuar(); expect(j.estado.dia).toBeGreaterThan(dia); expect(j.mercado.janelaAtual()).toBeNull();
  });
  it('proposta na mesa é respondida nas horas seguintes; boa vira acordo, ruim diz quanto falta', () => {
    const j = noPrazo(); j.continuar(); const alvos = Object.values(j.estado.jogadores).filter((x) => x.clubeId && x.clubeId !== meu(j).id && !x.emprestimo && overall(x) > 55 && overall(x) < 66), bom = alvos[0], ruim = alvos.find((x) => x.clubeId !== bom.clubeId)!;
    expect(j.fechamento.propor(bom.id, j.mercado.valor(bom) * 6).ok).toBe(true); expect(j.fechamento.propor(ruim.id, j.mercado.valor(ruim) * 0.75).ok).toBe(true); expect(j.fechamento.mesa(bom.id)!.estado).toBe('esperando');
    j.fechamento.avancar(4, true); expect(j.fechamento.mesa(bom.id)!.estado).toBe('aceita'); expect(j.mercado.acordo(bom.id)).not.toBeNull(); expect(j.fechamento.mesa(ruim.id)!.pede).toBeGreaterThan(0); expect(j.fechamento.ultimo!.feed.length).toBeGreaterThan(4);
  });
});

describe('base', () => {
  it('chegam garotos de 15 a 18, muitos de fora, e a base acelera até 65', () => {
    const paises = new Set<string>(), j = novo(), idades: number[] = []; for (let s = 1; s < 7; s++) for (const g of novo(s).base()) { paises.add(g.nacionalidade); idades.push(2027 - g.anoNascimento); expect(g.inventado).toBe(true); }
    expect(Math.min(...idades)).toBeGreaterThanOrEqual(15); expect(Math.max(...idades)).toBeLessThanOrEqual(18); expect(paises.size).toBeGreaterThan(5);
    const g = j.base().sort((a, b) => b.ocultos.potencial - a.ocultos.potencial)[0], antes = overall(g); g.ocultos.potencial = 82; for (let i = 0; i < 12; i++) (j as unknown as { mesDaBase(): void }).mesDaBase(); expect(overall(g) - antes).toBeGreaterThan(8); expect(overall(g)).toBeLessThan(BASE.ritmo.ate + 8);
  });
  it('o conselho muda conforme o garoto fica pronto', () => {
    const j = novo(), g = j.base()[0], por = (alvo: number, teto: number) => { for (const a in g.atr) g.atr[a as keyof typeof g.atr] = alvo; g.ocultos.potencial = teto; g.potEstimado = [teto - 2, teto + 2]; return conselhoDaBase(j, g).id; };
    expect(por(80, 85)).toBe('suba'); expect(por(45, 85)).toBe('espere'); expect(por(40, 48)).toBe('longe');
  });
});

describe('posição aprendida e treino', () => {
  it('posição parecida rende igual, e dá para treinar nela', () => {
    const j = novo(), T = j.treino; let n = 0; for (const x of j.elenco(meu(j).id).filter((y) => y.posicao === 'VOL' || y.posicao === 'MC').slice(0, 4)) {
      const outra = x.posicao === 'VOL' ? 'MC' as const : 'VOL' as const, antes = overall(x); if (x.aprendizado) T.parar(x.id); delete x.secundarias[outra]; x.potBase = x.ocultos.potencial = 97; meu(j).vagasTreino = 5; expect(T.comecar(x.id, { posicao: outra }).ok).toBe(true); const dias = x.aprendizado!.dias; for (let d = 0; d < dias + 2 && x.aprendizado; d++) T.diario();
      expect(overall(x, outra)).toBeGreaterThanOrEqual(overall(x) - 1); expect(overall(x)).toBeLessThanOrEqual(antes + 1); n++; expect(T.reforco(x).focos.some((f) => f.id === `pos:${outra}`)).toBe(true);
    } expect(n).toBeGreaterThan(1);
  });
  it('jogar adianta o treino, e o banco evolui mais devagar', () => {
    const j = novo(), T = j.treino, l = j.elenco(meu(j).id).filter((x) => x.posicao !== 'GOL' && !T.reforco(x).motivo).slice(0, 2); for (const x of l) T.comecar(x.id, { foco: 'posicao' });
    T.aposJogo(new Map([[l[0].id, l[0].posicao]]), new Map([[l[0].id, 6.8]])); expect(l[0].aprendizado!.feito).toBeGreaterThan(0); expect(l[1].aprendizado!.feito).toBe(0); T.diario(); expect(l[1].aprendizado!.feito).toBeGreaterThan(0);
  });
  it('dá para abrir vaga de treino pagando', () => { const j = novo(), T = j.treino, v = T.vagas(); meu(j).financas.saldo = 1e9; const s = meu(j).financas.saldo, custo = T.custoDaVaga()!; expect(T.abrirVaga().ok).toBe(true); expect(T.vagas()).toBe(v + 1); expect(s - meu(j).financas.saldo).toBe(custo); for (let i = 0; i < 9; i++) T.abrirVaga(); expect(T.custoDaVaga()).toBeNull(); expect(T.vagas()).toBe(v + 5); });
});

describe('dividir o dinheiro', () => {
  it('leva o caixa para a verba e paga CT e base na mesma conta', () => {
    const j = novo(), G = j.gestao, c = meu(j); c.financas.saldo = 44e6; const a = G.areas(), ct = c.nivelTreino, custo = G.custoNiveis(a.ct, 2);
    const p = { verba: 30e6, limite: a.limite, ct: 2, base: 1 }, v = G.prever(p); expect(v.livre).toBe(44e6 - v.obras - 30e6); expect(v.custoCt).toBe(custo); expect(G.distribuir(p).ok).toBe(true);
    expect(c.nivelTreino).toBe(ct + 2); expect(Math.abs(j.verbaRestante() - 30e6)).toBeLessThan(2000); expect(c.financas.saldo).toBe(44e6 - v.obras); expect(G.distribuir({ verba: 0, limite: a.limite, ct: 40, base: 40 }).ok).toBe(false);
  });
});

describe('comissão técnica', () => {
  const por = (j: Jogo, id: string, estrelas: number) => { j.estado.gestor.comissao = { ...j.estado.gestor.comissao, [id]: { nome: 'X', semente: 'x', idade: 40, estrelas, escola: 'posse', desde: -9999 } }; meu(j).tatica.estilo = 'equilibrado'; };
  it('cada porcentagem tem efeito de verdade', () => {
    const mede = (id: string, f: (j: Jogo) => number) => [1, 5].map((n) => { const j = novo(); por(j, id, n); return f(j); }), l = (j: Jogo) => j.elenco(meu(j).id);
    const [t1, t5] = mede('auxiliar', (j) => { const x = l(j).find((y) => y.posicao !== 'GOL' && !j.treino.reforco(y).motivo)!; j.treino.comecar(x.id, { foco: 'posicao' }); j.treino.diario(); return x.aprendizado!.feito; }); expect(t5 / t1).toBeCloseTo(1.28, 2);
    const [p1, p5] = mede('diretor', (j) => j.mercado.precoParaMim(Object.values(j.estado.jogadores).find((x) => x.clubeId && x.clubeId !== meu(j).id)!)); expect(p5 / p1).toBeCloseTo(0.92, 2);
    const [f1, f5] = mede('preparador', (j) => { const x = l(j)[3]; x.condicao = 40; (j as unknown as { avancarDia(): void }).avancarDia(); return x.condicao - 40; }); expect(f5 / f1).toBeCloseTo(1.32, 1);
    const cresce = (jovem: boolean) => (j: Jogo) => { let s = 0; for (const x of l(j)) if ((j.idade(x) <= 21) === jovem && j.idade(x) <= 28) x.ocultos.potencial = 92; const antes = new Map(l(j).map((x) => [x, overallAtributos(x.atr, x.posicao)])); for (const _ of (j as unknown as { processarMes(m: number): Iterable<void> }).processarMes(3)) void _; for (const [x, v] of antes) if ((j.idade(x) <= 21) === jovem && j.idade(x) <= 28) s += overallAtributos(x.atr, x.posicao) - v; return s; };
    const [c1, c5] = mede('fundamentos', cresce(false)); expect(c5 / c1).toBeGreaterThan(1.15); const [y1, y5] = mede('jovens', cresce(true)); expect(y5 / y1).toBeGreaterThan(1.15);
  });
  it('não dá para encher de cinco estrelas no começo: fama, espera e adaptação', () => {
    const j = novo(), C = j.comissao; meu(j).financas.saldo = 1e9; j.estado.gestor.reputacao = 40; meu(j).reputacao = 70; expect(C.teto()).toBeLessThan(5);
    for (const c of CARGOS) for (const x of C.candidatos(c.id)) expect(x.estrelas).toBeLessThanOrEqual(C.teto() + 1);
    const a = C.candidatos('medico')[0]; expect(C.contratar('medico', a.semente).ok).toBe(true); expect(C.contratar('auxiliar', C.candidatos('auxiliar')[0].semente).ok).toBe(false); expect(C.adaptacao(C.membro('medico'))).toBe(0.5); j.estado.dia += 200; expect(C.adaptacao(C.membro('medico'))).toBe(1); expect(C.espera()).toBe(0);
    const m = C.membro('medico'); m.escola = 'contra'; meu(j).tatica.estilo = 'equilibrado'; const seco = C.ganho('medico'); meu(j).tatica.estilo = 'contra'; if (seco) expect(C.ganho('medico') / seco).toBeCloseTo(1.25, 5);
  });
});


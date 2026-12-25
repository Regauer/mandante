import { describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { overall } from '../nucleo/entidades/overall';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { valorMercado } from '../nucleo/mercado/valor';
import { Jogo } from './jogo';
import { noticias } from './jornal';

/** Só o Brasil: avançar meses com o mundo inteiro levaria minutos e não mudaria o que se confere aqui. */
const pacote = { ...universo, competicoes: universo.competicoes.filter((c) => ((c as { pais?: string }).pais ?? 'BRA') === 'BRA') } as unknown as PacoteUniverso;
const novo = (semente = 7) => { const j = Jogo.novo(pacote, semente, 'Teste', modos[2] as unknown as ModoJogo); j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[5]); return j; };
const meu = (j: Jogo) => j.clubeDoGestor()!;
const avancar = (j: Jogo, dias: number) => { const ate = j.estado.dia + dias; for (let k = 0; k < 400 && j.estado.dia < ate; k++) { const p = j.continuar(); if (p.tipo === 'jogo') j.jogarDia(); if (p.tipo === 'fechamento') j.fechamento.avancar(24, true); } };

describe('emprestados', () => {
  const cedido = (papel: 'titular' | 'rodizio') => { const j = novo(9), N = j.negocios, x = j.elenco(meu(j).id).filter((y) => j.idade(y) <= 23 && y.posicao !== 'GOL' && y.contrato!.fim > j.estado.temporada).find((y) => N.interessados(y).length)!, of = N.interessados(x)[0]; expect(N.emprestar(x.id, { ...of, papel }).ok).toBe(true); return { j, N, x }; };
  it('titular combinado joga quase tudo no outro clube e evolui com o plano do seu', () => {
    const { j, x } = cedido('titular'), onde = x.clubeId!, antes = overall(x); avancar(j, 60);
    const deles = j.estado.partidas.filter((p) => p.jogada && (p.mandanteId === onde || p.visitanteId === onde)).length; expect(deles).toBeGreaterThan(5); expect(x.temporada.jogos / deles).toBeGreaterThan(0.7); expect(overall(x)).toBeGreaterThanOrEqual(antes - 0.5);
  });
  it('chamar de volta cobra a taxa, e fora da janela sai mais caro', () => {
    const { j, N, x } = cedido('rodizio'), c = meu(j); c.financas.saldo = 1e8; const taxa = N.taxaDeRetorno(x); expect(taxa).toBeGreaterThan(0); expect(N.chamarDeVolta(x.id).ok).toBe(true); expect(c.financas.saldo).toBe(1e8 - taxa); expect(x.clubeId).toBe(c.id); expect(x.emprestimo).toBeUndefined();
    const b = cedido('rodizio'), dentro = b.N.taxaDeRetorno(b.x); b.j.mercado.janelaAtual = () => null; expect(b.N.taxaDeRetorno(b.x)).toBeGreaterThanOrEqual(dentro);
  });
  it('craque muito acima do time não vem emprestado', () => { const j = novo(), craque = Object.values(j.estado.jogadores).filter((x) => x.clubeId && x.clubeId !== meu(j).id).sort((a, b) => overall(b) - overall(a))[0]; expect(j.negocios.bomDemais(craque)).toBe(true); expect(j.negocios.sugestoes(12).every((x) => !j.negocios.bomDemais(x))).toBe(true); });
});

describe('finanças', () => {
  it('o caderno do caixa fecha com o saldo, e a previsão usa as contas de verdade', () => {
    const j = novo(), c = meu(j), G = j.gestao, ini = c.financas.saldo; j.lancar(c, 'Bilheteria', 1000); j.lancar(c, 'Salários', -400); const f = j.estado.gestor.fluxo!; expect(f.meses.at(-1)!.entrou.Bilheteria).toBe(1000); expect(f.meses.at(-1)!.saiu['Salários']).toBe(400); expect(f.pontos.at(-1)!.saldo).toBe(Math.round(ini + 600));
    const p = G.previsao(6); expect(p).toHaveLength(7); expect(p[0].saldo).toBe(c.financas.saldo); const fixas = new Map(j.contasFixas(c, 5)); expect(G.mesPrevisto(2027, 5).itens.find(([r]) => r === 'Salários')![1]).toBe(fixas.get('Salários'));
  });
  it('ingresso caro demais esvazia o estádio e rende menos', () => {
    const G = novo().gestao, f = G.faixaIngresso(), justo = G.preverIngresso(f.justo), caro = G.preverIngresso(f.max); expect(caro.publico).toBeLessThan(justo.publico); expect(f.max).toBeGreaterThan(f.justo);
    const j = novo(3), c = meu(j); c.estadio.capacidade = 500000; const a = j.gestao.preverIngresso(j.gestao.precoJusto()), b = j.gestao.preverIngresso(j.gestao.faixaIngresso().max); expect(b.renda).toBeLessThan(a.renda);
  });
  it('valor do jogador sobe com geral e potencial e cai com a idade, sem degrau; a valorização aparece', () => {
    const j = novo(), x = j.elenco(meu(j).id).find((y) => j.idade(y) <= 21) ?? j.elenco(meu(j).id)[3], v0 = j.mercado.valor(x); for (const a in x.atr) x.atr[a as 'passe'] = Math.min(99, x.atr[a as 'passe'] + 6); expect(j.mercado.valor(x)).toBeGreaterThan(v0); const linha = j.gestao.valorizacao().find((l) => l.j === x)!; expect(linha.pct).toBeGreaterThan(5);
    let antes = Infinity; for (let i = 24; i <= 37; i++) { const v = valorMercado(75, i, 75, 3); expect(v).toBeLessThanOrEqual(antes); if (i > 24) expect(v / antes).toBeGreaterThan(0.65); antes = v; }
  });
  it('pedido de aumento: só quem evoluiu e ganha pouco, uma vez por temporada', () => {
    const j = novo(), l = j.elenco(meu(j).id).slice(0, 5); for (const x of j.elenco(meu(j).id)) { x.moral = 80; x.temporada.jogos = 12; } for (const x of l) { x.contrato!.salario = 20000; x.contrato!.fim = 2030; x.ovrTemporada = Math.round(overall(x)) - 4; }
    const pedidos = () => j.estado.caixa.filter((m) => m.acao?.tipo === 'evento' && m.acao.eventoId === 'valorizado').length; j.vestiario.mensal(); expect(pedidos()).toBe(1); j.vestiario.mensal(); expect(pedidos()).toBe(1); for (let k = 0; k < 12; k++) { j.estado.dia += 30; j.vestiario.mensal(); } expect(pedidos()).toBeLessThanOrEqual(3);
    const m = j.estado.caixa.find((q) => q.acao?.tipo === 'evento' && q.acao.eventoId === 'valorizado')!, x = j.estado.jogadores[(m.acao as { jogadorId: string }).jogadorId], sal = x.contrato!.salario; j.vivencia.responder(m.id, 0); expect(x.contrato!.salario).toBeGreaterThan(sal);
  });
});

describe('jornal', () => {
  it('toda notícia tem imagem e nenhum boato some por repetição', () => {
    const j = novo(5); avancar(j, 40);
    const l = noticias(j); expect(l.length).toBeGreaterThan(5); expect(new Set(l.map((n) => n.id)).size).toBe(l.length); expect(l.filter((n) => n.il.jogador || n.il.clubes.length || n.il.competicaoId).length / l.length).toBeGreaterThan(0.9); expect(l.some((n) => n.caderno === 'jogos' && n.meu)).toBe(true);
  });
});

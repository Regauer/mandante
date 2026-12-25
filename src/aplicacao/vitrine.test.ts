import { describe, expect, it } from 'vitest';
import regras from '../../dados/mercado.json';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { overall } from '../nucleo/entidades/overall';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { Jogo } from './jogo';

const pacote = { ...universo, competicoes: universo.competicoes.filter((c) => ((c as { pais?: string }).pais ?? 'BRA') === 'BRA') } as unknown as PacoteUniverso;
const novo = (semente = 7) => { const j = Jogo.novo(pacote, semente, 'Teste', modos[2] as unknown as ModoJogo); j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[9]); return j; };
const meus = (j: Jogo) => [...j.elenco(j.estado.gestor.clubeId!)].filter((x) => !x.emprestimo).sort((a, b) => overall(b) - overall(a));
const dia = (j: Jogo) => { j.estado.dia++; j.mercado.diario(); }, por = (j: Jogo, id: string) => (j.estado.propostas ?? []).filter((p) => p.jogadorId === id && !p.emprestimo);

describe('jogador à venda', () => {
  it('recebe proposta já no dia seguinte, de clubes diferentes e do nível dele, perto do valor', () => {
    let com = 0, total = 0; for (const s of [7, 8, 9]) { const j = novo(s); for (const x of [meus(j)[3], meus(j)[10], meus(j)[16]]) {
      j.mercado.alternarAVenda(x.id); expect(por(j, x.id)).toHaveLength(0); dia(j); const l = por(j, x.id); total++; if (l.length) com++;
      expect(l.length).toBeLessThanOrEqual(3); expect(new Set(l.map((p) => p.clubeId)).size).toBe(l.length); for (const p of l) { expect(p.valor / j.mercado.valor(x)).toBeGreaterThan(0.55); expect(p.valor / j.mercado.valor(x)).toBeLessThan(1.1); expect(overall(x)).toBeLessThanOrEqual(j.mercado.tetoDoClube(p.clubeId)); }
      j.mercado.alternarAVenda(x.id);
    } } expect(com / total).toBeGreaterThan(0.85);
  });
  it('tirar e pôr de novo não chama outra leva, e o mesmo clube não oferece duas vezes na janela', () => {
    const j = novo(), x = meus(j)[8]; j.mercado.alternarAVenda(x.id); dia(j); const clubes = por(j, x.id).map((p) => p.clubeId); expect(clubes.length).toBeGreaterThan(0); j.estado.propostas = []; j.mercado.alternarAVenda(x.id); j.mercado.alternarAVenda(x.id);
    let dias = 0; const outros: string[] = []; for (let i = 0; i < 12; i++) { dia(j); if (por(j, x.id).length) dias++; outros.push(...por(j, x.id).map((p) => p.clubeId)); j.estado.propostas = []; } expect(dias).toBeLessThan(8); expect(outros.some((c) => clubes.includes(c))).toBe(false);
  });
  it('com a janela fechada, as propostas esperam ela abrir', () => {
    const j = novo(), x = meus(j)[8], abre = j.mercado.janelaAtual.bind(j.mercado); j.mercado.janelaAtual = () => null; j.mercado.alternarAVenda(x.id); dia(j); dia(j); expect(por(j, x.id)).toHaveLength(0); j.mercado.janelaAtual = abre; dia(j); expect(por(j, x.id).length).toBeGreaterThan(0);
  });
  it('vender para um encerra a conversa com os outros, e quem está à venda não ocupa a vez dos demais', () => {
    const j = novo(), l = meus(j).slice(4, 7); for (const x of l) j.mercado.alternarAVenda(x.id); dia(j); const x = l.find((y) => por(j, y.id).length > 1) ?? l.find((y) => por(j, y.id).length)!, ps = por(j, x.id); j.mercado.transferir(x, j.clubeDoGestor()!, j.clube(ps[0].clubeId), ps[0].valor, { salario: 1e5, fim: 2029 });
    for (const p of ps) expect(j.estado.caixa.find((m) => m.acao?.tipo === 'propostaRecebida' && m.acao.propostaId === p.id)!.resolvida).toBeTruthy(); expect(por(j, x.id)).toHaveLength(0); expect(j.mercado.aVenda(x.id)).toBe(false); expect(regras.vitrine.maximo).toBeGreaterThan(0);
  });
  it('empréstimo recusado volta como empréstimo melhor, nunca como compra de R$ 0', () => {
    const jogo = novo(), e = jogo.estado, meu = e.gestor.clubeId!, j = jogo.elenco(meu)[14], outro = Object.values(e.clubes).find((c) => c.id !== meu)!; e.propostas = []; e.retornos = []; let voltas = 0;
    for (let i = 0; i < 40; i++) {
      e.propostas = [{ id: `t${i}`, jogadorId: j.id, clubeId: outro.id, valor: 0, teto: 1e5, dia: e.dia, expira: e.dia + 7, contrapropostas: 0, interesse: 'alto', emprestimo: { paga: i % 2 ? 0.65 : 1, papel: 'titular' } }];
      jogo.mercado.recusarProposta(`t${i}`); const r = e.retornos?.at(-1); if (!r) continue; voltas++; expect(r.emprestimo).toBeDefined(); expect(i % 2 ? r.emprestimo!.paga : r.emprestimo!.taxa).toBeGreaterThan(i % 2 ? 0.65 : 0); r.dia = e.dia;
      (jogo.mercado as unknown as { processarRetornos(): void }).processarRetornos(); const p = e.propostas.at(-1)!; expect(p.emprestimo).toEqual(r.emprestimo); expect(e.caixa.at(-1)!.texto).not.toMatch(/oferece R\$ 0/); expect(e.caixa.at(-1)!.titulo).toContain('empréstimo'); e.retornos = [];
    }
    expect(voltas).toBeGreaterThan(10);
    // carreira salva antes: a volta que ficou guardada com zero não vira proposta
    e.propostas = []; e.retornos = [{ jogadorId: j.id, clubeId: outro.id, valor: 0, dia: e.dia }]; (jogo.mercado as unknown as { processarRetornos(): void }).processarRetornos(); expect(e.propostas).toHaveLength(0);
  });
});

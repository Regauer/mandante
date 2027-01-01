import { describe, expect, it } from 'vitest';
import eventos from '../../dados/eventos.json';
import modosJson from '../../dados/modos.json';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { Jogo } from './jogo';

const novo = (s = 5) => { const j = Jogo.novo(pacoteJson as unknown as PacoteUniverso, s, 'T', (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!); j.escolherClube(j.ligas()[0].clubes[3]); return j; };
const abrir = (j: Jogo, id: string, jogadorId?: string) => { j.mensagem('comissao', 'x', 'x', true); const m = j.estado.caixa.at(-1)!; m.acao = { tipo: 'evento', eventoId: id, jogadorId }; return m; };
describe('acontecimentos', () => {
  it('toda escolha diz o que gera, os nomes não se repetem e as continuações existem', () => {
    const j = novo(), ids = eventos.eventos.map((x) => x.id), pessoa = j.elenco(j.estado.gestor.clubeId!)[4]; expect(new Set(ids).size).toBe(ids.length); expect(ids.length).toBeGreaterThan(80);
    for (const e of eventos.eventos as { id: string; quem: string; texto: string; opcoes: { depois?: { id: string } }[] }[]) { const l = j.vivencia.opcoes(e.id, e.quem === 'nenhum' ? undefined : pessoa.id); expect(l.length).toBeGreaterThanOrEqual(2); for (const o of l) { expect(o.gera.length).toBeGreaterThan(0); expect(o.rotulo).not.toContain('{'); } for (const o of e.opcoes) if (o.depois) expect(ids).toContain(o.depois.id); if (e.quem === 'nenhum') expect(e.texto).not.toContain('{j}'); }
  });
  it('o que a etiqueta promete é o que acontece', () => {
    const j = novo(8), c = j.clubeDoGestor()!, el = j.elenco(c.id); for (const x of el) { x.moral = 50; x.condicao = 80; } const antes = c.financas.saldo, m = abrir(j, 'viagem_onibus'), g = j.vivencia.opcoes('viagem_onibus')[0].gera; j.vivencia.responder(m.id, 0);
    expect(el.every((x) => x.condicao === 83)).toBe(true); expect(g.map((x) => x.texto)).toContain('Energia do elenco +3'); const custo = antes - c.financas.saldo; expect(custo).toBeGreaterThan(0); expect(g.some((x) => x.tom === 'neg' && x.texto.startsWith('−R$'))).toBe(true);
    const p = el[2]; const d = abrir(j, 'dor_escondida', p.id); j.vivencia.responder(d.id, 1); expect(p.condicao).toBe(91); expect(el[5].condicao).toBe(83);
  });
  it('uma escolha pode voltar dias depois', () => {
    const j = novo(3), p = j.elenco(j.estado.gestor.clubeId!)[6], m = abrir(j, 'dor_escondida', p.id); j.vivencia.responder(m.id, 2); expect(j.estado.eventosPuxados).toHaveLength(1); j.estado.dia += 9; j.vivencia.diario(); expect(j.estado.caixa.some((x) => x.acao?.tipo === 'evento' && x.acao.eventoId === 'dor_voltou')).toBe(true); expect(j.estado.eventosPuxados).toHaveLength(0);
  });
});

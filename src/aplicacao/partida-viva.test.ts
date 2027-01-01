import { describe, expect, it } from 'vitest';
import modosJson from '../../dados/modos.json';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { Jogo } from './jogo';
import { criarAmistoso } from './partida-viva';

const jogo = Jogo.novo(pacoteJson as unknown as PacoteUniverso, 9, 'Teste', (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!), ids = jogo.ligas()[0].clubes;
describe('partida ao vivo', () => {
  it('o painel do time não conta o futuro: gols, expulsos e notas são os do lance na tela', () => {
    for (let n = 1; n < 7; n++) {
      const v = criarAmistoso(jogo, ids[n], ids[n + 1], 0, n); let i = 0; const gols = [0, 0], fora = [0, 0];
      while (true) { v.preparar(i); const e = v.eventos[i]; if (!e) { if (v.motor.esperandoPenalti) { v.bater({ canto: 0, altura: 0.2, forca: 0.5 } as never); continue; } break; } i++; if (e.tipo === 'gol' && e.jogadorId) gols[e.lado]++; if (e.tipo === 'vermelho') fora[e.lado]++;
        for (const l of [0, 1] as const) { const s = v.vista(l, i); expect(s.emCampo.length).toBeGreaterThanOrEqual(11 - fora[l] - 1); expect(s.emCampo.reduce((t, p) => t + p.gols, 0)).toBeLessThanOrEqual(gols[l]); } if (i > 4000) break; }
    }
  });
  it('o segundo tempo só começa depois da conversa no vestiário', () => {
    const v = criarAmistoso(jogo, ids[2], ids[5], 0, 3); v.esperarNoIntervalo = true; let i = 0; for (; i < 6000; i++) { v.preparar(i); if (v.motor.esperandoPenalti) v.motor.baterPenalti({ canto: 0, altura: 0.2, forca: 0.5 } as never); if (!v.eventos[i]) break; }
    expect(v.eventos.at(-1)!.min).toBeLessThanOrEqual(52); expect(v.eventos.some((e) => e.tipo === 'intervalo')).toBe(true); expect(v.motor.acabou).toBe(false); v.voltarDoIntervalo(); v.preparar(i); expect(v.eventos.length).toBeGreaterThan(i);
  });
  it('o técnico adversário usa o banco', () => {
    let trocas = 0; for (let n = 1; n < 9; n++) { const v = criarAmistoso(jogo, ids[n], ids[n + 1], null, n); v.terminar(); trocas += v.motor.situacao(0).subsFeitas + v.motor.situacao(1).subsFeitas; } expect(trocas / 16).toBeGreaterThan(2.5);
  });
});
describe('decisões e falas', () => {
  it('mata-mata da Copa relâmpago empatado abre a disputa de pênaltis e vale o placar jogado', async () => {
    const { CopaRelampago } = await import('./copa-relampago'); let abriu = 0;
    for (let n = 1; n < 40 && !abriu; n++) { const c = new CopaRelampago(jogo, ids.slice(0, 4), ids[0], n), m = c.meuJogo()!, v = c.criarPartida(m); v.terminar(); const d = v.abrirDisputa(); if (!d) continue; abriu++; const p = d.simular(); v.concluir(); expect(m.penaltis).toEqual(p); expect(m.vencedor).toBe(p[0] > p[1] ? m.casa : m.fora); }
    expect(abriu).toBe(1);
  });
  it('o time escuta uma fala por vez, e no vestiário sempre cabe uma', () => {
    const v = criarAmistoso(jogo, ids[3], ids[4], 0, 5); v.preparar(10); expect(v.gritar('continua')).not.toBeNull(); expect(v.gritar('continua')).toBeNull(); expect(v.esperaDoGrito()).toBeGreaterThan(0);
    v.esperarNoIntervalo = true; for (let i = 0; i < 6000 && v.eventos.length > i; i++) { v.preparar(i); if (v.motor.esperandoPenalti) v.motor.baterPenalti({ canto: 'esq', batida: 'forte' }); }
    expect(v.gritar('calma')).not.toBeNull(); expect(v.gritar('calma')).toBeNull();
  });
});
describe('comando durante a partida', () => {
  const quadro = (v: ReturnType<typeof criarAmistoso>) => { v.terminar(); return JSON.stringify([v.motor.placarAtual, v.eventos.map((e) => [e.tipo, e.lado, e.jogadorId, e.min, e.seg])]); };
  const ate = (v: ReturnType<typeof criarAmistoso>, i: number) => { for (let k = 0; k <= i; k++) { v.preparar(k); if (v.motor.esperandoPenalti) v.bater({ canto: 'esq', batida: 'forte' }); } };
  it('o que já apareceu não muda, e o mesmo diário dá a mesma partida', () => {
    for (let n = 1; n < 7; n++) {
      const joga = () => { const v = criarAmistoso(jogo, ids[n], ids[n + 2], 0, n); ate(v, 300); const antes = v.eventos.slice(0, 300), s = v.motor.situacao(0); v.comandar([{ tipo: 'troca', sai: s.emCampo[8].jogador.id, entra: s.banco[3].id }, { tipo: 'desenho', formacao: '4-3-3' }], 300, 'parada'); antes.forEach((e, i) => expect(v.eventos[i]).toBe(e)); v.comandar([{ tipo: 'tatica', muda: { mentalidade: 'ofensiva' } }], 300); return v; };
      const a = joga(), b = joga(); expect(a.motor.situacao(0).tatica.mentalidade).toBe('ofensiva'); expect(a.motor.situacao(0).tatica.formacao).toBe('4-3-3'); expect(a.motor.situacao(0).subsFeitas).toBe(1); expect(quadro(a)).toBe(quadro(b));
    }
  });
  it('a troca pedida aparece logo, e a tática vale no lance seguinte', () => {
    const v = criarAmistoso(jogo, ids[1], ids[4], 0, 9); ate(v, 200); const s = v.motor.situacao(0), entra = s.banco[2].id; v.comandar([{ tipo: 'troca', sai: s.emCampo[6].jogador.id, entra }], 200, 'parada');
    const i = v.eventos.findIndex((e) => e.tipo === 'substituicao' && e.jogadorId === entra); expect(i).toBeGreaterThanOrEqual(200); expect(v.eventos[i].min * 60 + v.eventos[i].seg - v.eventos[199].min * 60 - v.eventos[199].seg).toBeLessThan(90);
    expect(v.mandado(200)!.emCampo.some((p) => p.jogador.id === entra)).toBe(true); expect(v.vista(0, 200).emCampo.some((p) => p.jogador.id === entra)).toBe(false);
  });
  it('mudar o desenho guarda fôlego, nota e cartões, e funciona com dez', () => {
    for (let n = 1; n < 6; n++) { const v = criarAmistoso(jogo, ids[n], ids[n + 3], 0, n); ate(v, 500); const m = v.motor, a = m.situacao(0); expect(m.remontar(0, { formacao: '4-2-3-1' })).toBe(true); const b = m.situacao(0);
      for (const p of a.emCampo) { const q = b.emCampo.find((x) => x.jogador.id === p.jogador.id)!; expect([q.cond, q.nota]).toEqual([p.cond, p.nota]); } expect(new Set(b.emCampo.map((p) => p.vaga)).size).toBe(a.emCampo.length); expect(b.emCampo.filter((p) => p.vaga.pos === 'GOL')).toHaveLength(1); }
  });
});

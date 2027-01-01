import { describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import { temProrrogacao } from '../nucleo/competicoes/prorrogacao';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { simularRapido } from '../nucleo/motor-partidas/rapido';
import { Jogo } from './jogo';
import { criarAmistoso, PartidaViva } from './partida-viva';

const j = Jogo.novo(universo as unknown as PacoteUniverso, 9, 'T', modos[1] as unknown as ModoJogo), ids = j.ligas().find((c) => c.id === 'nac-a')!.clubes, entradas = criarAmistoso(j, ids[2], ids[3], 0, 1).entradas;
const joga = (s: number, prorroga: boolean) => simularPartida({ mandante: entradas[0], visitante: entradas[1], semente: s, registrarEventos: true, prorroga });
describe('prorrogação', () => {
  it('existe só onde o regulamento manda', () => {
    expect(temProrrogacao('ucl', 'Quartas de final')).toBe(true); expect(temProrrogacao('sel-mundo:2030', 'Oitavas de final')).toBe(true); expect(temProrrogacao('lib', 'Final')).toBe(true); expect(temProrrogacao('lib', 'Semifinal')).toBe(false); expect(temProrrogacao('copa-br', 'Final')).toBe(false); expect(temProrrogacao('copa-ita', 'Semifinal')).toBe(true); expect(temProrrogacao('copa-ita', 'Quartas de final')).toBe(false); expect(temProrrogacao('cafcl', 'Final')).toBe(false); expect(temProrrogacao('sel-america:2028', 'Quartas de final')).toBe(false); expect(temProrrogacao('sel-america:2028', 'Final')).toBe(true); expect(temProrrogacao('super-uefa', 'Final')).toBe(false); expect(temProrrogacao('ucl', 'Grupo A')).toBe(false); expect(temProrrogacao('nac-a')).toBe(false);
  });
  it('no empate joga mais 30 minutos; sem empate nada muda', () => {
    let com = 0, gols = 0, seguiu = 0;
    for (let s = 1; s <= 60; s++) {
      const a = joga(s, false), b = joga(s, true); if (a.placar[0] !== a.placar[1]) { expect(b).toEqual(a); continue; } com++; expect(b.prorroga).toBe(true); expect(b.eventos.slice(0, a.eventos.length - 1)).toEqual(a.eventos.slice(0, -1));
      const t = b.eventos.map((e) => e.tipo); expect(t.filter((x) => x === 'prorroga')).toHaveLength(1); expect(t.filter((x) => x === 'meioProrroga')).toHaveLength(1); expect(Math.max(...b.eventos.map((e) => e.min))).toBeGreaterThan(115); expect(Math.max(...b.eventos.map((e) => e.min))).toBeLessThanOrEqual(124);
      gols += b.gols.length - a.gols.length; if (b.placar[0] === b.placar[1]) seguiu++; expect(b.gols.slice(a.gols.length).every((g) => g.minuto > 90)).toBe(true); expect(Math.max(...b.participacoes.map((p) => p.minutos))).toBeGreaterThanOrEqual(119);
    }
    expect(com).toBeGreaterThan(8); expect(gols / com).toBeGreaterThan(0.3); expect(gols / com).toBeLessThan(1.8); expect(seguiu).toBeGreaterThan(0); expect(seguiu).toBeLessThan(com);
  });
  it('na partida simulada de fora também, contando a ida', () => {
    let com = 0; for (let s = 1; s <= 200; s++) { const a = simularRapido(entradas[0], entradas[1], s, true, undefined, 1, null), b = simularRapido(entradas[0], entradas[1], s, true, undefined, 1, [1, 0]); if (a.placar[0] + 1 === a.placar[1]) { com++; expect(b.prorroga).toBe(true); expect(b.gols).toHaveLength(b.placar[0] + b.placar[1]); } else expect(b).toEqual(a); } expect(com).toBeGreaterThan(10);
  });
  it('ao vivo o time espera por você no intervalo e antes da prorrogação, e empatado vai aos pênaltis', () => {
    let vistos = 0; for (let s = 1; s < 40 && !vistos; s++) {
      if (joga(s, true).prorroga !== true) continue; const v = new PartidaViva(j.clube(ids[2]), j.clube(ids[3]), 'T', entradas, s, 0, { prorroga: true, decisivo: true }); v.esperarNoIntervalo = true; v.mataMata = true; v.motor.trocasAuto = true;
      for (let k = 0; k < 4000 && !v.motor.acabou; k++) { const n = v.eventos.length; v.preparar(n); if (v.motor.esperandoPenalti) v.motor.baterPenalti({ canto: 'esq', batida: 'forte' }); if (v.eventos.length === n && !v.motor.acabou) { const u = v.eventos.at(-1)!.tipo; if (u === 'prorroga') vistos++; v.voltarDoIntervalo(); } }
      expect(v.motor.acabou).toBe(true); const [a, b] = v.motor.placarAtual; expect(!!v.abrirDisputa()).toBe(a === b);
    } expect(vistos).toBeGreaterThan(0);
  });
});

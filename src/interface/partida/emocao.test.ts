import { expect, it } from 'vitest';
import type { EventoPartida } from '../../nucleo/entidades/tipos';
import { manchete, puxaTorcida, tensao, valeOque } from './emocao';

const s = (minuto: number, a: number, b: number, mais = {}) => ({ minuto, placar: [a, b] as [number, number], meu: 0 as const, decisivo: false, perigo: 0, ...mais });
it('a tensão cresce no fim, com placar apertado, e some na goleada', () => {
  expect(tensao(s(20, 0, 0))).toBeLessThan(0.3); expect(tensao(s(90, 1, 1))).toBeGreaterThan(0.8); expect(tensao(s(90, 4, 0))).toBe(0); expect(tensao(s(90, 1, 1))).toBeGreaterThan(tensao(s(70, 1, 1)));
  expect(tensao(s(80, 1, 0, { vantagem: [0, 1], decisivo: true }))).toBeGreaterThan(tensao(s(80, 1, 0, { vantagem: [3, 0], decisivo: true })));
});
it('a manchete do gol conta a história certa', () => {
  const e = { tipo: 'gol', lado: 0, x: 10, y: 3, min: 90, seg: 0 } as EventoPartida; expect(manchete(e, [1, 1], 91, 0, false).titulo).toContain('ÚLTIMO'); expect(manchete(e, [0, 1], 30, 0, false).titulo).toBe('EMPATOU!'); expect(manchete(e, [1, 1], 30, 0, false, { atras: true }).titulo).toBe('VIROU!'); expect(manchete(e, [1, 1], 30, 0, false).titulo).toBe('NA FRENTE DE NOVO!'); expect(manchete(e, [0, 0], 30, 0, false, { entrou: 62 }).titulo).toBe('ENTROU E RESOLVEU!'); expect(manchete(e, [0, 0], 30, 1, false).forte).toBe(false); expect(manchete({ ...e, final: 'tabela' }, [0, 0], 30, 0, false).titulo).toContain('TABELA');
});
it('olé só com o jogo ganho', () => { expect(puxaTorcida(s(80, 3, 0), true, 0.1)).toBe('ole'); expect(puxaTorcida(s(30, 0, 0), true, 0.1)).not.toBe('ole'); });
it('a linha embaixo da manchete faz a conta certa da vaga', () => {
  const x = { lado: 0 as const, mataMata: true, golsNoAno: 3 }; expect(valeOque({ ...x, depois: [1, 0], vantagem: [0, 1] })).toBe('Assim vai para os pênaltis'); expect(valeOque({ ...x, depois: [2, 0], vantagem: [0, 1] })).toBe('Classificando!'); expect(valeOque({ ...x, depois: [1, 0], vantagem: [0, 3] })).toBe('Faltam 2 para levar aos pênaltis');
  expect(valeOque({ ...x, mataMata: false, depois: [1, 0], autor: 'Zé', golsNoAno: 20 })).toBe('20º gol no ano'); expect(valeOque({ ...x, mataMata: false, depois: [1, 0], posicao: [3, 1] })).toBe('Subindo para 1º'); expect(valeOque({ ...x, mataMata: false, depois: [1, 0] })).toBeNull();
});

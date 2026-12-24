import { describe, expect, it } from 'vitest';
import { Jogo } from '../aplicacao/jogo';
import type { PacoteUniverso } from './gerador/pacote';
import ficticio from '../../dados/universos/ficticio/universo.json';
import modosJson from '../../dados/modos.json';
import type { ModoJogo } from './entidades/modo';
import { escalar } from './tatica/escalacao';
import { simularRapido } from './motor-partidas/rapido';
import type { TimeEntrada } from './motor-partidas/motor';

const modo = (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!;
const jogo = Jogo.novo(ficticio as unknown as PacoteUniverso, 3, 'Teste', modo);

const entrada = (id: string): TimeEntrada => {
  const c = jogo.clube(id);
  const e = escalar(jogo.elenco(id), c.tatica);
  return { clubeId: id, tatica: c.tatica, titulares: e.titulares, banco: e.banco };
};
const clubes = Object.values(jogo.estado.clubes).sort((a, b) => b.reputacao - a.reputacao);

describe('simulação rápida', () => {
  it('é determinística pela semente', () => {
    const a = simularRapido(entrada(clubes[0].id), entrada(clubes[1].id), 42);
    const b = simularRapido(entrada(clubes[0].id), entrada(clubes[1].id), 42);
    expect(a.placar).toEqual(b.placar);
  });

  it('tem média de gols realista e favorece o time melhor', () => {
    let gols = 0,
      vitoriasForte = 0,
      vitoriasFraco = 0;
    const forte = entrada(clubes[0].id);
    const fraco = entrada(clubes[clubes.length - 1].id);
    for (let s = 0; s < 400; s++) {
      const r = simularRapido(forte, fraco, s);
      gols += r.placar[0] + r.placar[1];
      if (r.placar[0] > r.placar[1]) {
        vitoriasForte++;
      } else if (r.placar[1] > r.placar[0]) vitoriasFraco++;
      expect(r.gols.length).toBe(r.placar[0] + r.placar[1]);
      expect(r.participacoes.filter((p) => p.lado === 0)).toHaveLength(forte.titulares.length);
    }
    expect(gols / 400).toBeGreaterThan(1.8);
    expect(gols / 400).toBeLessThan(4.5);
    expect(vitoriasForte).toBeGreaterThan(vitoriasFraco * 2);
  });
});

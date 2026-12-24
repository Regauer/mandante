import { describe, expect, it } from 'vitest';
import modos from '../../../dados/modos.json';
import universo from '../../../dados/universos/inventado/universo.json';
import { Jogo } from '../../aplicacao/jogo';
import { criarAmistoso } from '../../aplicacao/partida-viva';
import type { ModoJogo } from '../../nucleo/entidades/modo';
import type { PacoteUniverso } from '../../nucleo/gerador/pacote';
import { vagasDaTatica } from '../../nucleo/tatica/formacoes';
import { Cena } from './cena';
import { Condutor } from './condutor';

describe('fluidez', () => {
  it('ninguém salta, gira seco ou entra na rede, e a bola só muda de lugar com a troca suave', () => {
    const j = Jogo.novo(
      universo as unknown as PacoteUniverso,
      8,
      'T',
      modos[1] as unknown as ModoJogo,
    );
    const ids = j.ligas().find((c) => c.id === 'nac-a')!.clubes;
    const H = 1 / 60;
    let salto = 0,
      giro = 0,
      bola = 0,
      tranco = 0,
      rede = 0,
      quadros = 0;
    for (const n of [0, 1]) {
      const v = criarAmistoso(j, ids[n], ids[n + 5], null, n);
      const cena = new Cena(
        ([0, 1] as const).map((l) => {
          const g = vagasDaTatica(v.entradas[l].tatica);
          return {
            clube: v.clube(l),
            jogadores: v.inicial[l].map((t) => ({
              jogador: t.jogador,
              vaga: g[t.vaga],
              i: t.vaga,
            })),
            tatica: () => v.entradas[l].tatica,
          };
        }),
      );
      let fim = false;
      const c = new Condutor(v, cena, {
        corrido: () => true,
        pulo() {},
        penalti() {
          v.motor.baterPenalti({ canto: 'esq', batida: 'forte' });
        },
        momento: (e) =>
          ['gol', 'penalti', 'intervalo', 'fim', 'inicio'].includes(e.tipo) || (e.xg ?? 0) > 0.1,
        registrar(e) {
          if (e.tipo === 'fim') fim = true;
        },
      });
      cena.aoSom = (s) => {
        if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar();
      };
      const m = new Map<string, number[]>();
      let b = { ...cena.bola };
      for (let k = 0; !fim && k < 60 * 240; k++) {
        cena.passo(H);
        c.passo(H);
        const livre = cena.corte <= 0;
        quadros++;
        if (livre && !cena.reposta && Math.hypot(cena.bola.x - b.x, cena.bola.y - b.y) / H > 45)
          bola++;
        b = { ...cena.bola };
        for (const a of cena.agentes) {
          const p = m.get(a.id);
          if (p && livre) {
            const vx = (a.x - p[0]) / H,
              vy = (a.y - p[1]) / H;
            if (Math.hypot(vx, vy) > 12) {
              salto++;
            } else if (Math.hypot(vx - p[2], vy - p[3]) / H > 30) tranco++;
            let g = Math.abs(a.olhar - p[4]) % (2 * Math.PI);
            if (g > Math.PI) g = 2 * Math.PI - g;
            if (g / H > 14) giro++;
            if (a.x < -2.45 || a.x > 107.45) rede++;
            m.set(a.id, [a.x, a.y, vx, vy, a.olhar]);
          } else {
            m.set(a.id, [a.x, a.y, 0, 0, a.olhar]);
          }
        }
      }
    }
    expect(quadros).toBeGreaterThan(20000);
    expect({ salto, giro, bola, rede }).toEqual({ salto: 0, giro: 0, bola: 0, rede: 0 });
    expect(tranco).toBeLessThan(40);
  });

  it('depois do gol, corte e os 22 já postos: cada um no seu campo, rival fora do círculo, bola no meio', () => {
    const j = Jogo.novo(
      universo as unknown as PacoteUniverso,
      8,
      'T',
      modos[1] as unknown as ModoJogo,
    );
    const ids = j.ligas().find((c) => c.id === 'nac-a')!.clubes;
    let saidas = 0;
    for (const n of [0, 1, 2]) {
      const v = criarAmistoso(j, ids[n], ids[n + 5], null, n);
      const cena = new Cena(
        ([0, 1] as const).map((l) => {
          const g = vagasDaTatica(v.entradas[l].tatica);
          return {
            clube: v.clube(l),
            jogadores: v.inicial[l].map((t) => ({
              jogador: t.jogador,
              vaga: g[t.vaga],
              i: t.vaga,
            })),
            tatica: () => v.entradas[l].tatica,
          };
        }),
      );
      let fim = false;
      const c = new Condutor(v, cena, {
        corrido: () => true,
        pulo() {},
        penalti() {
          v.motor.baterPenalti({ canto: 'esq', batida: 'forte' });
        },
        momento: (e) =>
          ['gol', 'penalti', 'intervalo', 'fim', 'inicio'].includes(e.tipo) || (e.xg ?? 0) > 0.1,
        registrar(e) {
          if (e.tipo === 'fim') fim = true;
        },
      });
      cena.aoSom = (s) => {
        if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar();
      };
      const saida = cena.saida.bind(cena);
      let conferir = -1,
        lado: 0 | 1 = 0;
      cena.saida = (l, r) => {
        saida(l, r);
        if (r) {
          conferir = 24;
          lado = l;
        }
      };
      for (let k = 0; !fim && k < 30 * 900; k++) {
        // 0,8 s depois do corte
        cena.passo(1 / 30);
        c.passo(1 / 30);
        if (conferir < 0 || conferir-- !== 0) continue;
        saidas++;
        expect(Math.hypot(cena.bola.x - 52.5, cena.bola.y - 34)).toBeLessThan(1.5);
        for (const a of cena.agentes) {
          expect(a.lado === 0 ? a.x : 105 - a.x, a.vaga.pos).toBeLessThan(54);
          if (a.lado !== lado)
            expect(Math.hypot(a.x - 52.5, a.y - 34), a.vaga.pos).toBeGreaterThan(8.8);
          expect(Math.hypot(a.vx, a.vy)).toBeLessThan(1);
        }
      }
    }
    expect(saidas).toBeGreaterThan(3);
  });
});

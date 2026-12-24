import { describe, expect, it } from 'vitest';
import modos from '../../../dados/modos.json';
import universo from '../../../dados/universos/inventado/universo.json';
import { Jogo } from '../../aplicacao/jogo';
import { criarAmistoso } from '../../aplicacao/partida-viva';
import type { ModoJogo } from '../../nucleo/entidades/modo';
import type { PacoteUniverso } from '../../nucleo/gerador/pacote';
import { vagasDaTatica } from '../../nucleo/tatica/formacoes';
import { Cena, CX } from './cena';
import { Condutor } from './condutor';

describe('movimento em campo', () => {
  it('goleiro está no gol quando o chute sai de perto e ninguém passa o jogo correndo', () => {
    const j = Jogo.novo(
      universo as unknown as PacoteUniverso,
      5,
      'T',
      modos[2] as unknown as ModoJogo,
    );
    const cs = j.ligas().find((c) => c.id === 'nac-a')!.clubes;
    let perto = 0,
      longe = 0;
    const vel: number[] = [];
    for (const n of [0, 1, 2]) {
      const v = criarAmistoso(j, cs[n * 2], cs[n * 2 + 1], null, n);
      const c = new Cena(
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
      const k = new Condutor(v, c, {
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
      c.aoSom = (s) => {
        if (['gol', 'defesa', 'quase', 'trave'].includes(s)) k.confirmar();
        if (s !== 'chute' || !k.pendente) return;
        const gx = c.bola.x > CX / 2 ? CX : 0;
        const g = c.agentes.find((a) => a.vaga.pos === 'GOL' && (a.lado ? CX : 0) === gx);
        if (!g || Math.hypot(c.bola.x - gx, c.bola.y - 34) > 25) return;
        perto++;
        if (Math.hypot(g.x - gx, g.y - 34) > 10) longe++;
      };
      for (let q = 0; !fim && q < 27000; q++) {
        c.passo(1 / 30);
        k.passo(1 / 30);
        if (q % 30 === 0) {
          for (const a of c.agentes) {
            if (a.vaga.pos !== 'GOL') vel.push(Math.hypot(a.vx, a.vy));
          }
        }
      }
      expect(fim).toBe(true);
    }
    expect(perto).toBeGreaterThan(8);
    expect(longe / perto).toBeLessThan(0.06);
    expect(vel.filter((x) => x > 5.5).length / vel.length).toBeLessThan(0.07);
    expect(vel.filter((x) => x < 2).length / vel.length).toBeGreaterThan(0.3);
  }, 60000);
});

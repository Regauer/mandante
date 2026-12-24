/** Uma partida inteira assistida em 1x: o que nunca pode aparecer na tela. */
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

describe('partida assistida do início ao fim', () => {
  it('bola nunca congela no ar, goleiro está na meta no chute e não entra no gol com ela, ninguém joga fora do campo e bola que sai é reposta', () => {
    const j = Jogo.novo(
      universo as unknown as PacoteUniverso,
      8,
      'T',
      modos[1] as unknown as ModoJogo,
    );
    const ids = j.ligas().find((c) => c.id === 'nac-a')!.clubes;
    const H = 1 / 30;
    const erros: string[] = [];
    let fins = 0;
    for (const n of [3, 4]) {
      const v = criarAmistoso(j, ids[n], ids[n + 6], null, n);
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
      let noAr = 0;
      let noGol = 0;
      let fora = 0;
      let perdida = 0;
      let gol = false;
      let a = { x: 0, y: 0, z: 0 };
      const c = new Condutor(v, cena, {
        corrido: () => true,
        pulo() {},
        penalti() {
          v.motor.baterPenalti({ canto: 'esq', batida: 'forte' });
        },
        momento: (e) =>
          ['gol', 'penalti', 'vermelho', 'intervalo', 'fim', 'inicio'].includes(e.tipo) ||
          (e.xg ?? 0) > 0.1,
        registrar(e) {
          gol = e.tipo === 'gol';
          if (e.tipo === 'fim') fim = true;
        },
      });
      cena.aoSom = (s) => {
        const gx = cena.bola.x > 52.5 ? 105 : 0;
        const gk = cena.agentes.find((o) => o.vaga.pos === 'GOL' && (o.lado ? 105 : 0) === gx);
        if (
          s === 'chute' &&
          gk &&
          c.pendente &&
          Math.hypot(cena.bola.x - gx, cena.bola.y - 34) < 32 &&
          Math.abs(gk.x - gx) > 9
        ) {
          erros.push(`goleiro a ${Math.abs(gk.x - gx).toFixed(0)} m do gol no chute, jogo ${n}`);
        }
        if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar();
      };
      for (let k = 0; !fim && k < 30 * 900; k++) {
        cena.passo(H);
        c.passo(H);
        const b = cena.bola;
        const d = cena.dono;
        const vivo = !(cena as unknown as { parada: number }).parada && cena.corte <= 0;
        const conta = (sim: boolean, t: number) => (sim ? t + H : 0);
        const marca = (t: number, lim: number, o: string) => {
          if (Math.abs(t - lim) < H / 2)
            erros.push(`${o} aos ${(k * H).toFixed(0)} s do jogo ${n}`);
        };
        noAr = conta(
          vivo &&
            !d &&
            b.z > 0.3 &&
            Math.hypot(b.x - a.x, b.y - a.y) < 0.005 &&
            Math.abs(b.z - a.z) < 0.002,
          noAr,
        );
        a = { ...b };
        noGol = conta(
          vivo && !!d && d.vaga.pos === 'GOL' && (d.lado === 0 ? d.x < 0 : d.x > 105),
          noGol,
        );
        fora = conta(vivo && !!d && (b.x < -0.5 || b.x > 105.5 || b.y < -0.5 || b.y > 68.5), fora);
        perdida = conta(
          vivo && !gol && !d && (b.x < -1 || b.x > 106 || b.y < -1 || b.y > 69),
          perdida,
        );
        marca(noAr, 0.3, 'bola congelada no ar');
        marca(noGol, 0.6, 'goleiro dentro do gol com a bola');
        marca(fora, 0.6, 'jogada fora do campo');
        marca(perdida, 3.5, 'bola fora sem reposição');
      }
      if (fim) fins++;
    }
    expect(erros).toEqual([]);
    expect(fins).toBe(2);
  });
});

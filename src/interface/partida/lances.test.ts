import { describe, expect, it } from 'vitest';
import modos from '../../../dados/modos.json';
import universo from '../../../dados/universos/inventado/universo.json';
import { Jogo } from '../../aplicacao/jogo';
import { criarAmistoso } from '../../aplicacao/partida-viva';
import type { ModoJogo } from '../../nucleo/entidades/modo';
import type { EventoPartida, Jogador } from '../../nucleo/entidades/tipos';
import type { PacoteUniverso } from '../../nucleo/gerador/pacote';
import { vagasDaTatica } from '../../nucleo/tatica/formacoes';
import { chanceDePrimeira, valorDaIdeia } from './cabeca';
import { Cena } from './cena';
import { corpoDe } from './corpo';
import { recentrar } from '../../nucleo/gerador/jogador';

const j = Jogo.novo(universo as unknown as PacoteUniverso, 8, 'T', modos[1] as unknown as ModoJogo);
const ids = j.ligas().find((c) => c.id === 'nac-a')!.clubes;

const nova = (n: number) => {
  const v = criarAmistoso(j, ids[n % 10], ids[10 + (n % 10)], null, n);

  return new Cena(
    ([0, 1] as const).map((l) => {
      const g = vagasDaTatica(v.entradas[l].tatica);
      return {
        clube: v.clube(l),
        jogadores: v.inicial[l].map((t) => ({ jogador: t.jogador, vaga: g[t.vaga], i: t.vaga })),
        tatica: () => v.entradas[l].tatica,
      };
    }),
  );
};

describe('lances que precisam ser vistos', () => {
  it('todo pênalti nasce de uma queda dentro da área', () => {
    for (let n = 0; n < 24; n++) {
      const c = nova(n);
      const ataca = (n % 2) as 0 | 1;
      const gx = ataca === 0 ? 105 : 0;
      for (let k = 0; k < 30 * (4 + (n % 9)); k++) {
        if (!c.ocupada) c.seguir(ataca);
        c.passo(1 / 30);
      }
      const at = c.agentes.filter((a) => a.lado === ataca && a.vaga.pos !== 'GOL');
      const df = c.agentes.filter((a) => a.lado !== ataca && a.vaga.pos !== 'GOL');
      const quem = at[(n * 3) % at.length];
      const faz = df[(n * 5) % df.length];
      const ev = (tipo: string, lado: number, a: string, b?: string) =>
        ({
          min: 10,
          seg: 0,
          tipo,
          lado,
          jogadorId: a,
          outroId: b,
          x: 10,
          y: 3,
        }) as unknown as EventoPartida;
      const depois =
        n % 3 === 0
          ? [ev('amarelo', 1 - ataca, faz.id), ev('penalti', ataca, quem.id)]
          : [ev('penalti', ataca, quem.id)];
      c.executar(
        ev('falta', 1 - ataca, faz.id, quem.id),
        depois,
        () => undefined as unknown as Jogador,
      );
      let queda: { x: number; y: number; bola: number } | null = null;
      for (let k = 0; k < 30 * 34 && !queda; k++) {
        c.passo(1 / 30);
        const a = c.agente(quem.id)!;
        if (a.caido > 1.5)
          queda = { x: a.x, y: a.y, bola: Math.hypot(c.bola.x - a.x, c.bola.y - a.y) };
      }
      expect(queda, `caso ${n}`).toBeTruthy();
      expect(Math.abs(queda!.x - gx), `caso ${n}`).toBeLessThan(16.5);
      expect(Math.abs(queda!.y - 34), `caso ${n}`).toBeLessThan(20.2);
      expect(queda!.bola, `caso ${n}`).toBeLessThan(4);
    }
  });

  it('na saída a bola é sempre tocada, com qualquer lance vindo depois', () => {
    for (let n = 0; n < 16; n++) {
      const c = nova(n),
        l = (n % 2) as 0 | 1;
      for (let k = 0; k < 60; k++) {
        c.passo(1 / 30);
      }
      c.saida(l, true);
      const quem = c.agentes.filter((a) => a.lado === l && a.vaga.pos !== 'GOL')[(n * 3) % 10];
      c.executar(
        {
          min: 11,
          seg: 0,
          tipo: n % 3 ? 'fora' : 'passe',
          lado: l,
          jogadorId: quem.id,
          x: 9,
          y: 3,
          xg: 0.2,
        } as unknown as EventoPartida,
        [],
        () => undefined as unknown as Jogador,
      );
      const saiu = c.dono!.id;
      let tocou = -1;
      for (let k = 0; k < 30 * 4 && tocou < 0; k++) {
        c.passo(1 / 30);
        if (c.recebe && c.recebe.id !== saiu) tocou = k / 30;
      }
      expect(tocou, `caso ${n}`).toBeGreaterThan(0);
      expect(tocou, `caso ${n}`).toBeLessThan(2);
      expect(c.recebe!.lado).toBe(l);
    }
  });

  it('o mesmo passe vale mais para quem enxerga: craque quebra linha, comum prefere o seguro', () => {
    const base = Object.values(j.estado.jogadores).find((x) => x.posicao === 'MC')!;
    const de = (g: number) => {
      const x = structuredClone(base);
      recentrar(x.atr, 'MC', g);
      return corpoDe(x);
    };
    const a = de(56);
    const b = de(88);
    const i = {
      quebra: 4,
      metros: 16,
      frente: 14,
      tabela: false,
      terceiro: false,
      corrida: false,
      virada: false,
      pivo: false,
      cego: false,
    };
    expect(valorDaIdeia(b, [], i)).toBeGreaterThan(0.1);
    expect(valorDaIdeia(a, [], i)).toBeLessThan(0.05);
    expect(valorDaIdeia(b, ['garcom'], i)).toBeGreaterThan(valorDaIdeia(b, ['cadenciador'], i));
    expect(chanceDePrimeira(b)).toBeGreaterThan(chanceDePrimeira(a) + 0.15);
    expect(valorDaIdeia(a, [], { ...i, cego: true })).toBeLessThan(
      valorDaIdeia(b, [], { ...i, cego: true }),
    );
  });
});

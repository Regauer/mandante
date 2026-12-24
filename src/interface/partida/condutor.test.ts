import { describe, expect, it } from 'vitest';
import modos from '../../../dados/modos.json';
import universo from '../../../dados/universos/inventado/universo.json';
import { Jogo } from '../../aplicacao/jogo';
import { criarAmistoso } from '../../aplicacao/partida-viva';
import type { EventoPartida } from '../../nucleo/entidades/tipos';
import type { ModoJogo } from '../../nucleo/entidades/modo';
import type { PacoteUniverso } from '../../nucleo/gerador/pacote';
import { vagasDaTatica } from '../../nucleo/tatica/formacoes';
import { Cena } from './cena';
import { Condutor, RITMO } from './condutor';

const jogo = Jogo.novo(
  universo as unknown as PacoteUniverso,
  9,
  'T',
  modos[1] as unknown as ModoJogo,
);
const clubes = Object.values(jogo.estado.clubes).sort((a, b) => b.reputacao - a.reputacao);

/** Passa uma partida inteira sem tela, em quadros de 1/30 s, na velocidade pedida. */
function partida(vel: number, corrido = true) {
  const v = criarAmistoso(jogo, clubes[0].id, clubes[4].id, null, 1);
  const registrados: EventoPartida[] = [];
  const vistos: EventoPartida[] = [];
  let fim = false,
    tela = 0,
    constante = 0,
    quadros = 0;

  const cena = new Cena(
    ([0, 1] as const).map((l) => {
      const vagas = vagasDaTatica(v.entradas[l].tatica);
      return {
        clube: v.clube(l),
        jogadores: v.inicial[l].map((t) => ({
          jogador: t.jogador,
          vaga: vagas[t.vaga],
          i: t.vaga,
        })),
        tatica: () => v.motor.situacao(l).tatica,
      };
    }),
  );

  const c = new Condutor(v, cena, {
    corrido: () => corrido,
    pulo() {},
    penalti() {},
    momento: (e) =>
      ['gol', 'penalti', 'vermelho', 'lesao', 'intervalo', 'fim', 'inicio'].includes(e.tipo) ||
      (e.xg ?? 0) > 0.05,
    registrar: (e, mudo) => {
      registrados.push(e);
      if (!mudo) vistos.push(e);
      if (e.tipo === 'fim') fim = true;
    },
  });
  cena.aoSom = (s) => {
    if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar();
  };

  while (!fim && tela < 1500) {
    const r = c.relogio,
      d = 1 / 30;
    for (let resta = d * vel; resta > 0; resta -= 1 / 45) {
      cena.passo(Math.min(1 / 45, resta));
    }
    c.passo(d * vel);
    tela += d;
    quadros++;
    if (Math.abs((c.relogio - r) / (d * vel) - RITMO) < 0.5) constante++;
  }
  return { tela, constante: constante / quadros, registrados, vistos, eventos: v.eventos };
}

describe('condutor da partida', () => {
  const um = partida(1),
    quatro = partida(4);

  it('o relógio anda num ritmo fixo e a velocidade encurta a partida na mesma proporção', () => {
    expect(um.constante).toBeGreaterThan(0.85);
    expect(um.tela).toBeGreaterThan(500);
    expect(um.tela / quatro.tela).toBeGreaterThan(3.4);
    expect(um.tela / quatro.tela).toBeLessThan(4.6);
  });

  it('nenhum lance se perde nem muda de ordem, e todo gol aparece na tela', () => {
    for (const p of [um, quatro, partida(1, false)]) {
      expect(p.registrados).toEqual(p.eventos.slice(0, p.registrados.length));
      expect(p.registrados).toHaveLength(p.eventos.length);
      expect(p.vistos.filter((e) => e.tipo === 'gol')).toHaveLength(
        p.eventos.filter((e) => e.tipo === 'gol').length,
      );
    }
  });
});

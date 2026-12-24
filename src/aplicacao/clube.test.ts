import { describe, expect, it } from 'vitest';
import universo from '../../dados/universos/inventado/universo.json';
import modos from '../../dados/modos.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { forcaDoCapitao } from '../nucleo/tatica/especialistas';
import { escalar } from '../nucleo/tatica/escalacao';
import { Jogo } from './jogo';

const novo = () => {
  const j = Jogo.novo(universo as unknown as PacoteUniverso, 11, 'Teste', modos[2] as ModoJogo);
  j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[0]);
  return j;
};

describe('vida do clube', () => {
  it('obra custa, fecha parte do estádio e entrega os lugares no prazo', () => {
    const j = novo(),
      c = j.clubeDoGestor()!,
      antes = c.estadio.capacidade;
    c.financas.saldo = 1e10;
    const o = j.vidaDoClube.opcoesDeObra(c)[0];
    expect(j.vidaDoClube.construir(o.id).ok).toBe(true);
    expect(c.financas.saldo).toBe(1e10 - o.custo);
    expect(j.vidaDoClube.construir(o.id).ok).toBe(false);
    expect(j.vidaDoClube.lugares(c)).toBeLessThan(antes);
    j.estado.dia = c.obra!.fim;
    j.vidaDoClube.diario();
    expect(c.estadio.capacidade).toBe(antes + o.novos);
    expect(c.obra).toBeUndefined();
  });

  it('sem dinheiro não há obra', () => {
    const j = novo(),
      c = j.clubeDoGestor()!;
    c.financas.saldo = 0;
    expect(j.vidaDoClube.construir('reforma').ok).toBe(false);
    expect(c.obra).toBeUndefined();
  });

  it('rivalidade vale nos dois sentidos e nunca contra si mesmo', () => {
    const j = novo(),
      cs = Object.values(j.estado.clubes).slice(0, 300);
    let n = 0;
    for (const a of cs) {
      for (const b of cs) {
        const r = j.vidaDoClube.rivais(a, b);
        expect(r).toBe(j.vidaDoClube.rivais(b, a));
        if (a === b) {
          expect(r).toBe(false);
        } else if (r) n++;
      }
    }
    expect(n).toBeGreaterThan(0);
  });

  it('o cobrador escolhido bate os pênaltis', () => {
    const j = novo();
    const c = j.clubeDoGestor()!;
    const adv = j.clube(j.competicaoDoClube(c.id).clubes[1]);
    const e = escalar(j.elenco(c.id), c.tatica);
    const f = escalar(j.elenco(adv.id), adv.tatica);
    const pior = [...e.titulares]
      .filter((t) => t.jogador.posicao !== 'GOL')
      .sort((a, b) => a.jogador.atr.finalizacao - b.jogador.atr.finalizacao)[0].jogador;
    let vistos = 0;
    for (let s = 1; s < 120; s++) {
      const r = simularPartida({
        mandante: {
          clubeId: c.id,
          tatica: { ...c.tatica, cobradores: { penalti: pior.id } },
          titulares: e.titulares,
          banco: [],
        },
        visitante: { clubeId: adv.id, tatica: adv.tatica, titulares: f.titulares, banco: [] },
        semente: s,
        registrarEventos: true,
      });
      for (const ev of r.eventos) {
        if (
          ev.tipo === 'penalti' &&
          ev.lado === 0 &&
          ev.jogadorId &&
          !r.eventos.some(
            (x) =>
              x.jogadorId === pior.id &&
              (x.tipo === 'vermelho' || x.tipo === 'lesao') &&
              x.min <= ev.min,
          )
        ) {
          vistos++;
          expect(ev.jogadorId).toBe(pior.id);
        }
      }
    }
    expect(vistos).toBeGreaterThan(3);
    expect(forcaDoCapitao(pior)).toBeLessThanOrEqual(1);
  });
});

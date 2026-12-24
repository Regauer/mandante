import { describe, expect, it } from 'vitest';
import pacote from '../../dados/universos/ficticio/universo.json';
import modos from '../../dados/modos.json';
import { escadaDeMetas, objetivoDaTemporada } from '../nucleo/administracao/metas';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { Jogo } from './jogo';

const liga = { total: 20, rebaixados: 4, sobem: 0 };

const novo = () => {
  const j = Jogo.novo(pacote as unknown as PacoteUniverso, 11, 'Teste', modos[2] as ModoJogo);
  j.escolherClube(j.estado.competicoes['nac-b'].clubes[8]);
  return j;
};

describe('meta da liga conforme a temporada anterior', () => {
  const pos = (rank: number, posicao?: number, mudou: 'subiu' | 'caiu' | null = null) =>
    objetivoDaTemporada({ ...liga, rank, anterior: posicao ? { posicao, total: 20, mudou } : null })
      .posicaoMaxima;

  it('a escada vai do título até não cair', () => {
    const e = escadaDeMetas(20, 4, 0).map((m) => m.posicaoMaxima);
    expect(e).toEqual([...e].sort((a, b) => a - b));
    expect(e.at(-1)).toBe(16);
  });

  it('time pequeno que foi bem ganha meta maior, e a escada sobe aos poucos', () => {
    expect(pos(18)).toBe(16);
    expect(pos(18, 9)).toBeLessThan(16);
    expect(pos(18, 4)).toBeLessThan(pos(18, 11));
  });
  it('quem acabou de subir luta para se firmar', () => {
    expect(pos(19, 2, 'subiu')).toBe(16);
  });

  it('campeão defende o título e gigante em crise recebe meta mais leve', () => {
    expect(pos(2, 1)).toBe(2);
    expect(pos(2, 15)).toBeGreaterThan(pos(2));
  });

  it('quem caiu é cobrado pelo acesso', () => {
    expect(
      objetivoDaTemporada({
        rank: 5,
        total: 20,
        rebaixados: 4,
        sobem: 4,
        anterior: { posicao: 18, total: 20, mudou: 'caiu' },
      }).posicaoMaxima,
    ).toBe(4);
  });
});

describe('metas da temporada', () => {
  it('traz a da liga, a de cada copa e duas variadas, com prêmio', () => {
    const j = novo(),
      m = j.metas.lista();
    expect(m[0].tipo).toBe('liga');
    expect(m.filter((x) => x.tipo === 'extra')).toHaveLength(2);
    expect(m.some((x) => x.tipo === 'copa')).toBe(true);
    for (const x of m) {
      expect(x.premio).toBeGreaterThan(0);
      expect(x.verba).toBeGreaterThan(0);
      expect(x.texto).not.toContain('{n}');
      expect(j.metas.progresso(x).texto).not.toMatch(/undefined|NaN/);
    }
  });

  it('cumprir paga na hora e aumenta a verba só da temporada seguinte', () => {
    const j = novo();
    const m = j.metas.lista().find((x) => x.tipo === 'extra')!;
    const antes = j.clubeDoGestor()!.financas.saldo;
    Object.assign(m, { id: 'artilheiro', alvo: 1 });
    j.elenco(j.estado.gestor.clubeId!)[0].temporada.gols = 1;
    j.metas.verificar();
    expect(m.estado).toBe('cumprida');
    expect(j.clubeDoGestor()!.financas.saldo).toBe(antes + m.premio);
    expect(j.estado.gestor.bonusVerba).toEqual({
      temporada: j.estado.temporada + 1,
      valor: m.verba,
    });
    j.metas.verificar();
    expect(j.clubeDoGestor()!.financas.saldo).toBe(antes + m.premio);
  });

  it('uma temporada inteira fecha todas as metas e cria as novas', () => {
    const j = novo(),
      ano = j.estado.temporada;
    let fechadas = false;
    for (let i = 0; i < 3000 && j.estado.temporada === ano; i++) {
      const p = j.continuar();
      if (p.tipo === 'jogo') j.jogarDia();
      if (p.tipo === 'desempregado') j.escolherClube(j.estado.gestor.ofertas[0]);
      if (
        j.estado.calendario.temporadaEncerrada &&
        j.estado.temporada === ano &&
        j.estado.gestor.clubeId
      ) {
        fechadas ||= j.metas.lista().every((m) => m.estado !== 'aberta');
      }
    }
    expect(fechadas).toBe(true);
    expect(j.metas.lista()[0].temporada).toBe(ano + 1);
    expect(j.estado.gestor.objetivo?.motivo).toBeTruthy();
  }, 60000);

  it('quem assume um clube depois do fim da temporada só recebe metas na virada', () => {
    const j = novo();
    j.estado.calendario.temporadaEncerrada = true;
    j.escolherClube(j.estado.competicoes['nac-b'].clubes[3]);
    expect(j.metas.lista()).toEqual([]);
  });
});

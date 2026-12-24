import { describe, expect, it } from 'vitest';
import modos from '../../../dados/modos.json';
import universo from '../../../dados/universos/inventado/universo.json';
import { Jogo } from '../../aplicacao/jogo';
import { criarAmistoso } from '../../aplicacao/partida-viva';
import { Cena } from '../../interface/partida/cena';
import { Condutor } from '../../interface/partida/condutor';
import type { ModoJogo } from '../entidades/modo';
import type { FormacaoId, Tatica } from '../entidades/tipos';
import type { PacoteUniverso } from '../gerador/pacote';
import { Motor } from '../motor-partidas/motor';
import { taticaPadrao, vagasDaTatica } from './formacoes';
import { escolherJogada, JOGADAS, type Situacao, vontadeDaJogada } from './jogadas';

const jogo = Jogo.novo(
  universo as unknown as PacoteUniverso,
  8,
  'T',
  modos[1] as unknown as ModoJogo,
);
const ids = jogo.ligas().find((c) => c.id === 'nac-a')!.clubes;
const tat = (t: Partial<Tatica>): Tatica => ({ ...taticaPadrao(), ...t });

const s = (o: Partial<Situacao>): Situacao => ({
  b: 60,
  lado: 22,
  dono: 'ponta',
  roubou: false,
  apertado: false,
  cheio: false,
  aberta: false,
  ...o,
});
const jog = (id: string) => JOGADAS.find((j) => j.id === id)!;

describe('jogadas coletivas', () => {
  it('toda jogada tem ganho, cobertura e papéis sem repetição', () => {
    for (const j of JOGADAS) {
      expect(j.ganha, j.id).toBeTruthy();
      expect(j.papeis.length, j.id).toBeGreaterThan(1);
      expect(new Set(j.papeis.map((p) => p.papel)).size, j.id).toBe(j.papeis.length);
      if (j.recebe)
        expect(
          j.papeis.some((p) => p.papel === j.recebe),
          j.id,
        ).toBe(true);
    }
  });

  it('cada tática puxa para o seu jeito', () => {
    expect(
      vontadeDaJogada(jog('ultrapassagem'), tat({ estilo: 'pontas' }), s({}), 1),
    ).toBeGreaterThan(vontadeDaJogada(jog('ultrapassagem'), tat({ estilo: 'direto' }), s({}), 1));
    expect(
      vontadeDaJogada(
        jog('lateralPorDentro'),
        tat({ estilo: 'posse' }),
        s({ b: 45, dono: 'volante' }),
        1,
      ),
    ).toBeGreaterThan(
      3 *
        vontadeDaJogada(
          jog('lateralPorDentro'),
          tat({ estilo: 'direto' }),
          s({ b: 45, dono: 'volante' }),
          1,
        ),
    );
    expect(
      vontadeDaJogada(jog('alas'), tat({ formacao: '3-5-2' }), s({ b: 50, dono: 'volante' }), 1),
    ).toBeGreaterThan(0);
    expect(
      vontadeDaJogada(jog('alas'), tat({ formacao: '4-3-3' }), s({ b: 50, dono: 'volante' }), 1),
    ).toBe(0);
    expect(vontadeDaJogada(jog('ultrapassagem'), tat({}), s({}), 1.35)).toBeGreaterThan(
      vontadeDaJogada(jog('ultrapassagem'), tat({}), s({}), 0.62),
    );
  });

  it('roubou a bola: só dispara o contra-ataque se a defesa estiver aberta', () => {
    const r = s({ b: 40, lado: 10, dono: 'volante', roubou: true });
    expect(escolherJogada(tat({ estilo: 'contra' }), { ...r, aberta: true }, 1, 0.5)?.id).toBe(
      'contraAtaque',
    );
    expect(escolherJogada(tat({ estilo: 'contra' }), r, 1, 0.5)?.id).not.toBe('contraAtaque');
  });

  it('em campo as jogadas acontecem e a formação muda quais: alas só no 3-5-2, duplas só com dois atacantes', () => {
    const conta = (f: FormacaoId) => {
      const v = criarAmistoso(jogo, ids[0], ids[1], null, 1);
      const ts = [tat({ formacao: f }), tat({})];
      const cena = new Cena(
        ([0, 1] as const).map((l) => {
          const g = vagasDaTatica(ts[l]);
          return {
            clube: v.clube(l),
            jogadores: v.inicial[l].map((x) => ({
              jogador: x.jogador,
              vaga: g[x.vaga],
              i: x.vaga,
            })),
            tatica: () => ts[l],
          };
        }),
      );
      const c = new Condutor(v, cena, {
        corrido: () => true,
        pulo() {},
        penalti() {
          v.motor.baterPenalti();
        },
        momento: (e) => ['gol', 'inicio'].includes(e.tipo),
        registrar() {},
      });
      cena.aoSom = () => c.confirmar();
      for (let k = 0; k < 30 * 360; k++) {
        cena.passo(1 / 30);
        c.passo(1 / 30);
      }
      return (id: string) => cena.contagem[`0${id}`] ?? 0;
    };
    const a = conta('3-5-2'),
      b = conta('4-3-3');
    expect(a('alas') + a('dupla')).toBeGreaterThan(1);
    expect(b('alas') + b('dupla')).toBe(0);
    expect(JOGADAS.reduce((x, j) => x + b(j.id), 0)).toBeGreaterThan(5);
  });
});

describe('o que a situação muda no jogo', () => {
  const ent = (n: number) => ({
    mandante: jogo.entradaTime(ids[n % 10]),
    visitante: jogo.entradaTime(ids[10 + (n % 10)]),
    semente: n + 1,
    registrarEventos: true,
  });

  type Dentro = {
    times: { emCampo: { j: { id: string }; vaga: { pos: string } }[] }[];
    expulsar(p: unknown, t: unknown): void;
  };

  it('com um a menos o time sofre mais e marca menos, e alguém recua para o lugar do zagueiro', () => {
    let saldo = 0;
    for (let n = 0; n < 160; n++) {
      for (const exp of [false, true]) {
        const m = new Motor({ ...ent(n), registrarEventos: n < 5 });
        m.comecar();
        while (m.segundos < 2400 && m.passo());
        const a = m.placarAtual,
          X = m as unknown as Dentro;
        if (exp) {
          const conta = () => X.times[0].emCampo.filter((p) => p.vaga.pos === 'ZAG').length;
          const antes = conta();
          const z = X.times[0].emCampo.find((p) => p.vaga.pos === 'ZAG')!;
          X.expulsar(z, X.times[0]);
          expect(conta()).toBe(antes);
          if (n < 5) expect(m.listaEventos.at(-1)?.remaneja?.id).toBeTruthy();
        }
        while (m.passo());
        const b = m.placarAtual,
          d = b[0] - a[0] - (b[1] - a[1]);
        saldo += exp ? d : -d;
      }
    }
    expect(saldo / 160).toBeLessThan(-0.2);
  });

  it('acréscimos variam e cabem no real', () => {
    const f: number[] = [];
    for (let n = 0; n < 40; n++) {
      const m = new Motor(ent(n));
      m.comecar();
      while (m.passo());
      f.push(m.segundos / 60 - 90);
    }
    const med = f.reduce((a, b) => a + b, 0) / f.length;
    expect(med).toBeGreaterThan(3);
    expect(med).toBeLessThan(7);
    expect(Math.max(...f) - Math.min(...f)).toBeGreaterThan(1.5);
  });
});

import { describe, expect, it } from 'vitest';
import modos from '../../../dados/modos.json';
import universo from '../../../dados/universos/inventado/universo.json';
import { Jogo } from '../../aplicacao/jogo';
import { criarAmistoso } from '../../aplicacao/partida-viva';
import { lerPartida } from '../../aplicacao/leitura-partida';
import { Cena } from '../../interface/partida/cena';
import { corpoDe } from '../../interface/partida/corpo';
import type { ModoJogo } from '../entidades/modo';
import type { PacoteUniverso } from '../gerador/pacote';
import { recentrar } from '../gerador/jogador';
import { Motor } from '../motor-partidas/motor';
import { vagasDaTatica } from './formacoes';
import { efeitoDaOrdem, opcoesPara, ORDENS, temOrdem } from './ordens';

const jogo = Jogo.novo(
  universo as unknown as PacoteUniverso,
  8,
  'T',
  modos[2] as unknown as ModoJogo,
);
const ids = jogo.ligas().find((c) => c.id === 'nac-a')!.clubes;
const entrada = (n: number) => ({
  mandante: jogo.entradaTime(ids[n % 10]),
  visitante: jogo.entradaTime(ids[10 + (n % 10)]),
  semente: n + 1,
  registrarEventos: false,
});

describe('ordens individuais', () => {
  it('sem ordem o jogo é idêntico; toda ordem com ganho tem preço', () => {
    expect(efeitoDaOrdem(undefined)).toBeUndefined();
    expect(
      efeitoDaOrdem({ movimento: 'livre', decisao: 'normal', defesa: 'normal' }),
    ).toBeUndefined();
    for (const l of Object.values(ORDENS)) {
      for (const o of l.slice(1)) {
        expect(o.ganha, o.id).toBeTruthy();
        expect(o.paga, o.id).toBeTruthy();
        expect(o.motor, o.id).toBeTruthy();
      }
    }
    const a = new Motor(entrada(1)).rodar();
    const e = entrada(1);
    const id = e.mandante.titulares[5].jogador.id;
    const b = new Motor({
      ...e,
      mandante: {
        ...e.mandante,
        tatica: { ...e.mandante.tatica, ordens: { [id]: { movimento: 'livre' } } },
      },
    }).rodar();
    expect(b.placar).toEqual(a.placar);
    expect(opcoesPara('movimento', 'GOL')).toHaveLength(0);
  });

  it('mandar com a bola rolando muda o jogo e quem entra não herda a ordem', () => {
    const m = new Motor(entrada(2));
    m.comecar();
    for (let i = 0; i < 40; i++) {
      m.passo();
    }
    const s = m.situacao(0);
    const p = s.emCampo.find((x) => x.vaga.pos === 'LD')!;
    m.ordenar(0, p.jogador.id, { movimento: 'subir' });
    expect(temOrdem(m.situacao(0).emCampo.find((x) => x.jogador.id === p.jogador.id)!.ordem)).toBe(
      true,
    );
    const entra = s.banco.find((j) => j.posicao !== 'GOL')!;
    expect(m.trocar(0, p.jogador.id, entra.id)).toBe(true);
    expect(temOrdem(m.situacao(0).emCampo.find((x) => x.jogador.id === entra.id)!.ordem)).toBe(
      false,
    );
  });

  it('colar no craque derruba os toques dele', () => {
    let livre = 0,
      colado = 0;
    for (let n = 0; n < 60; n++) {
      for (const cola of [false, true]) {
        const m = new Motor(entrada(n));
        m.comecar();
        const alvo = m.situacao(1).emCampo.find((x) => ['ATA', 'PD', 'PE'].includes(x.vaga.pos))!;
        const vol = m.situacao(0).emCampo.find((x) => ['VOL', 'MC', 'ZAG'].includes(x.vaga.pos))!;
        if (cola) m.ordenar(0, vol.jogador.id, { defesa: 'marcar', marca: alvo.jogador.id });
        while (m.passo());
        const t = m.situacao(1).emCampo.find((x) => x.jogador.id === alvo.jogador.id)?.toques ?? 0;
        if (cola) {
          colado += t;
        } else {
          livre += t;
        }
      }
    }
    expect(colado).toBeLessThan(livre * 0.85);
  });

  it('a leitura do auxiliar só fala do que aconteceu e aponta alguém em campo', () => {
    let total = 0;
    for (let n = 0; n < 12; n++) {
      const m = new Motor(entrada(n));
      m.comecar();
      while (m.segundos < 70 * 60 && m.passo());
      const l = lerPartida(m, 0, m.segundos);
      const campo = [...m.situacao(0).emCampo, ...m.situacao(1).emCampo].map((x) => x.jogador.id);
      total += l.length;
      for (const x of l) {
        if (x.jogadorId) expect(campo).toContain(x.jogadorId);
      }
      expect([...l].sort((a, b) => b.peso - a.peso)).toEqual(l);
    }
    expect(total).toBeGreaterThan(6);
    const m = new Motor(entrada(3));
    m.comecar();
    expect(lerPartida(m, 0, 60)).toEqual([]);
  });

  it('o corpo em campo segue os atributos: craque arranca, domina e enxerga mais', () => {
    const base = Object.values(jogo.estado.jogadores).find((j) => j.posicao === 'PD')!;
    const de = (g: number) => {
      const j = structuredClone(base);
      recentrar(j.atr, 'PD', g);
      return corpoDe(j);
    };
    const a = de(58);
    const b = de(86);
    for (const k of ['pico', 'arranque', 'dominio', 'drible', 'conducao'] as const) {
      expect(b[k], k).toBeGreaterThan(a[k]);
    }
  });

  it('em campo, a ordem de abrir leva o ponta para a linha', () => {
    const media = (mov: string) => [1, 2, 3, 4].reduce((s, n) => s + fazer(mov, n), 0) / 4;
    const fazer = (mov: string, n: number) => {
      const v = criarAmistoso(jogo, ids[n - 1], ids[n], null, n);
      const t = { ...v.entradas[0].tatica, formacao: '4-3-3' as const, posicoes: null };
      const vagas = vagasDaTatica(t);
      const i = v.inicial[0].findIndex((x) => vagas[x.vaga].pos === 'PD');
      const id = v.inicial[0][i].jogador.id;
      const c = new Cena(
        ([0, 1] as const).map((l) => {
          const g = l ? vagasDaTatica(v.entradas[1].tatica) : vagas;
          return {
            clube: v.clube(l),
            jogadores: v.inicial[l].map((x) => ({
              jogador: x.jogador,
              vaga: g[x.vaga],
              i: x.vaga,
            })),
            tatica: () =>
              l ? v.entradas[1].tatica : { ...t, ordens: { [id]: { movimento: mov } } },
          };
        }),
      );
      const y: number[] = [];
      for (let q = 0; q < 30 * 40; q++) {
        c.seguir(0);
        c.passo(1 / 30);
        const a = c.agente(id)!;
        if (q > 300 && c.posse === 0) y.push(Math.abs(a.y - 34));
      }
      return y.reduce((s, x) => s + x, 0) / y.length;
    };
    expect(media('abrir')).toBeGreaterThan(media('dentro') + 3.5);
  });
});

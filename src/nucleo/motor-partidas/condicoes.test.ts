import { describe, expect, it } from 'vitest';
import modos from '../../../dados/modos.json';
import universo from '../../../dados/universos/inventado/universo.json';
import { condicaoRapida, condicoesDoJogo, resumoCondicoes } from '../../aplicacao/condicoes';
import { Jogo } from '../../aplicacao/jogo';
import type { ModoJogo } from '../entidades/modo';
import type { PacoteUniverso } from '../gerador/pacote';
import {
  type Condicoes,
  distanciaKm,
  efeitoDasCondicoes,
  lerCondicoes,
  tempoDoLugar,
} from './condicoes';
import { Motor } from './motor';

const jogo = Jogo.novo(
  universo as unknown as PacoteUniverso,
  8,
  'T',
  modos[1] as unknown as ModoJogo,
);
const ids = jogo.ligas().find((c) => c.id === 'nac-a')!.clubes;
const bom: Condicoes = {
  chuva: 'nao',
  temperatura: 20,
  altitude: 100,
  gramado: 80,
  subiu: [0, 0],
  viagem: [0, 0],
};

const roda = (n: number, c?: Condicoes) => {
  const m = new Motor({
    mandante: jogo.entradaTime(ids[n % 10]),
    visitante: jogo.entradaTime(ids[10 + (n % 10)]),
    semente: n + 1,
    registrarEventos: true,
    condicoes: c,
  });
  m.comecar();
  while (m.passo());
  return m.finalizar();
};

describe('condições realistas', () => {
  it('desligadas não mudam nada: carreira comum joga sem elas, e tempo bom é igual a não ter', () => {
    const p = jogo.estado.partidas[0];
    expect(jogo.condicoesDe(p)).toBeUndefined();
    for (let n = 0; n < 4; n++) {
      expect(roda(n, bom).placar).toEqual(roda(n).placar);
    }
  });

  it('ligadas, o tempo de cada jogo é sempre o mesmo e cabe no mundo real', () => {
    jogo.estado.condicoesReais = true;
    for (const p of jogo.estado.partidas.slice(0, 60)) {
      const a = jogo.condicoesDe(p)!;
      expect(a).toEqual(jogo.condicoesDe(p));
      expect(a.temperatura).toBeGreaterThan(-20);
      expect(a.temperatura).toBeLessThan(48);
      expect(a.gramado).toBeGreaterThanOrEqual(15);
    }
    delete jogo.estado.condicoesReais;
  });

  it('chuva forte trunca o jogo: menos condução, mais falta e mais chute de fora', () => {
    let cs = 0,
      cc = 0,
      fs = 0,
      fc = 0,
      as = 0,
      ac = 0;
    for (let n = 0; n < 60; n++) {
      const a = roda(n, bom);
      const b = roda(n, { ...bom, chuva: 'forte' });
      const k = (r: typeof a, t: string) => r.eventos.filter((e) => e.tipo === t).length;
      cs += k(a, 'conducao');
      cc += k(b, 'conducao');
      fs += k(a, 'falta') / (k(a, 'conducao') + k(a, 'drible'));
      fc += k(b, 'falta') / (k(b, 'conducao') + k(b, 'drible'));
      as += a.estat[0].passesCertos / a.estat[0].passes;
      ac += b.estat[0].passesCertos / b.estat[0].passes;
    }
    expect(cc).toBeLessThan(cs * 0.75);
    expect(fc).toBeGreaterThan(fs * 1.3);
    expect(ac).toBeLessThan(as - 1.5);
  });

  it('altitude pesa para quem sobe, não para quem mora lá; viagem só cansa', () => {
    const e = efeitoDasCondicoes({ ...bom, altitude: 3600, subiu: [0, 3500] });
    expect(e.time[1].bonus).toBeLessThan(-3);
    expect(e.time[0].bonus).toBeCloseTo(0);
    expect(e.time[1].cansa).toBeGreaterThan(e.time[0].cansa);
    const v = efeitoDasCondicoes({ ...bom, viagem: [0, 6000] });
    expect(v.time[1].bonus).toBeCloseTo(0);
    expect(v.time[1].folego).toBeGreaterThan(0);
    expect(efeitoDasCondicoes({ ...bom, chuva: 'leve' }).atrito).toBeLessThan(1);
    expect(efeitoDasCondicoes({ ...bom, chuva: 'forte' }).atrito).toBeGreaterThan(1.3);
  });

  it('o clima segue o lugar e o mês: verão chove em Goiás, deserto quase nunca, montanha é fria', () => {
    let s = 0;
    const u = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const conta = (g: [number, number, number], p: string, m: number) => {
      let c = 0,
        t = 0;
      for (let i = 0; i < 400; i++) {
        const x = tempoDoLugar(g, p, m, 60, u);
        if (x.chuva !== 'nao') c++;
        t += x.temperatura;
      }
      return [c / 400, t / 400];
    };
    expect(conta([-16.7, -49.3, 750], 'BRA', 0)[0]).toBeGreaterThan(
      conta([-16.7, -49.3, 750], 'BRA', 6)[0] * 2,
    );
    expect(conta([24.7, 46.7, 600], 'KSA', 6)[0]).toBeLessThan(0.08);
    expect(conta([-16.5, -68.1, 3640], 'BOL', 6)[1]).toBeLessThan(8);
    expect(distanciaKm([-3.7, -38.5, 20], [-30, -51.2, 10])).toBeGreaterThan(3000);
  });

  it('o gestor é avisado do que pesa', () => {
    const a = jogo.clube(ids[0]);
    const b = jogo.clube(ids[1]);
    const t = condicaoRapida(jogo, 'temporal', a, b, 1)!;
    expect(resumoCondicoes(t)).toContain('Chuva forte');
    expect(lerCondicoes(t, 0).join()).toContain('prende');
    expect(lerCondicoes(condicaoRapida(jogo, 'altitude', a, b, 1)!, 1).join()).toContain(
      'cansa antes',
    );
    expect(lerCondicoes(condicaoRapida(jogo, 'altitude', a, b, 1)!, 0).join()).toContain(
      'sente mais',
    );
    expect(condicoesDoJogo(jogo, a, b, 200, 'x').viagem[0]).toBe(0);
  });
});

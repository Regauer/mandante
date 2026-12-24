import { describe, expect, it } from 'vitest';
import modos from '../../../dados/modos.json';
import universo from '../../../dados/universos/inventado/universo.json';
import { Jogo } from '../../aplicacao/jogo';
import type { ModoJogo } from '../entidades/modo';
import type { PacoteUniverso } from '../gerador/pacote';
import { escalar } from './escalacao';
import { FORMACOES, posicaoPorLugar, taticaPadrao, vagasDaTatica } from './formacoes';
import { FASES, lugares } from './manual';

import {
  colocarNaVaga,
  encaixe,
  escalarPara,
  mesmaTatica,
  setores,
  sugestaoContra,
  TATICAS_PRONTAS,
  trocarNoBanco,
  usarPronta,
} from './montagem';

const jogo = Jogo.novo(
  universo as unknown as PacoteUniverso,
  4,
  'T',
  modos[1] as unknown as ModoJogo,
);
const clube = Object.values(jogo.estado.clubes).sort((a, b) => b.reputacao - a.reputacao)[2];
const elenco = jogo.elenco(clube.id);

describe('montagem do time', () => {
  it('toda tática pronta é jogável: onze lugares, função certa para o lugar e ninguém em cima de ninguém', () => {
    for (const p of TATICAS_PRONTAS) {
      const t = usarPronta(taticaPadrao(), p),
        v = vagasDaTatica(t);
      expect(v, p.id).toHaveLength(11);
      expect(v[0].pos).toBe('GOL');
      expect(escalar(elenco, t).titulares, p.id).toHaveLength(11);
      expect(mesmaTatica(t, p)).toBe(true);
      v.forEach((a, i) => {
        if (i && p.posicoes) {
          expect(a.pos, `${p.id} ${i}`).toBe(
            FORMACOES[p.formacao][i].x === a.x && FORMACOES[p.formacao][i].y === a.y
              ? FORMACOES[p.formacao][i].pos
              : posicaoPorLugar(a.x, a.y),
          );
        }
        v.slice(i + 1).forEach((b) =>
          expect(Math.hypot((a.x - b.x) * 8, (a.y - b.y) * 9), `${p.id}`).toBeGreaterThan(9),
        );
      });
      for (const f of FASES) {
        for (let i = 1; i < 11; i++) {
          const l = lugares(t, i)[f];
          expect(l.f).toBeGreaterThanOrEqual(0);
          expect(l.y).toBeLessThanOrEqual(7);
        }
      }
      expect(encaixe(elenco, t)).toBeGreaterThan(40);
    }
    expect(new Set(TATICAS_PRONTAS.map((p) => p.id)).size).toBe(TATICAS_PRONTAS.length);
  });

  it('poupar tira os cansados e a chance aos jovens baixa a idade', () => {
    const t = taticaPadrao();
    const melhor = escalarPara(elenco, t, 'melhor', (j) => jogo.idade(j));
    const alvo = elenco.find((j) => j.id === melhor[6])!;
    alvo.condicao = 55;
    expect(escalarPara(elenco, t, 'descansar', (j) => jogo.idade(j))).not.toContain(alvo.id);
    alvo.condicao = 100;
    const idade = (l: (string | null)[]) =>
      l.reduce((s, id) => s + jogo.idade(jogo.estado.jogadores[id!]), 0);
    expect(idade(escalarPara(elenco, t, 'jovens', (j) => jogo.idade(j)))).toBeLessThanOrEqual(
      idade(melhor),
    );
  });

  it('trocas no campo e no banco não duplicam nem perdem ninguém', () => {
    expect(colocarNaVaga(['a', 'b', 'c'], 0, 'c')).toEqual(['c', 'b', 'a']);
    expect(colocarNaVaga(['a', 'b'], 1, 'z')).toEqual(['a', 'z']);
    expect(trocarNoBanco(['x', 'y'], 'fora', 'x')).toEqual(['fora', 'y']);
    expect(trocarNoBanco(['x', 'y'], 'x', 'y')).toEqual(['y', 'x']);
  });

  it('a sugestão só é a melhor no modo fácil', () => {
    const deles = { ...taticaPadrao(), linha: 'baixa' as const };
    const t = taticaPadrao();
    const melhor = sugestaoContra(deles, 0, elenco, t, 'melhor');
    expect(
      [0, 0.4, 0.99].map((x) => sugestaoContra(deles, 0, elenco, t, 'boa', x).id),
    ).not.toContain(melhor.id);
  });

  it('o banco escolhido é respeitado e completa com goleiro', () => {
    const t = taticaPadrao();
    const e = escalar(elenco, t);
    const fora = elenco
      .filter(
        (j) =>
          !e.titulares.some((x) => x.jogador === j) && !e.banco.includes(j) && j.posicao !== 'GOL',
      )
      .slice(0, 2);
    const n = escalar(elenco, { ...t, banco: fora.map((j) => j.id) });
    expect(n.banco.slice(0, 2)).toEqual(fora);
    expect(n.banco.some((j) => j.posicao === 'GOL')).toBe(e.banco.some((j) => j.posicao === 'GOL'));
    expect(new Set(n.banco).size).toBe(n.banco.length);
    expect(setores(n.titulares, vagasDaTatica(t)).geral).toBeGreaterThan(40);
  });
});

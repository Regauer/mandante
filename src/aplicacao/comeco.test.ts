import { describe, expect, it } from 'vitest';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import modosJson from '../../dados/modos.json';
import talentosJson from '../../dados/talentos.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { LISTA_FORMACOES } from '../nucleo/tatica/formacoes';
import { AJUSTES, ESTILOS, opcaoAtual, PERFIS, prepararGestor } from './comeco';
import { Jogo } from './jogo';

const MODOS = modosJson as ModoJogo[];
const modo = MODOS.find((m) => m.id === 'equilibrado')!;
const novo = () => Jogo.novo(pacoteJson as unknown as PacoteUniverso, 9, 'Teste', modo);

describe('começo da carreira', () => {
  it('os dados apontam para talentos e formações que existem', () => {
    for (const p of PERFIS) {
      for (const t of Object.keys(p.talentos)) {
        expect(talentosJson.talentos.map((x) => x.id)).toContain(t);
      }
    }
    for (const e of ESTILOS) {
      if (e.tatica) expect(LISTA_FORMACOES).toContain(e.tatica.formacao);
    }
  });

  it('todo modo pronto corresponde a uma opção em cada ajuste', () => {
    for (const m of MODOS) {
      for (const a of AJUSTES) {
        expect(opcaoAtual(a, m), `${m.id}/${a.id}`).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('o talento do perfil não gasta pontos e o estilo vai para o clube', () => {
    const j = novo();
    prepararGestor(j, { perfil: 'base', estilo: 'posse', comeco: 'escolher' });
    j.escolherClube(Object.keys(j.estado.clubes)[0]);
    expect(j.vivencia.talento('formador')).toBe(1);
    expect(j.vivencia.nivel().pontos).toBe(0);
    expect(j.clubeDoGestor()!.tatica).toMatchObject({
      formacao: '4-3-3',
      ritmo: 'lento',
      linha: 'alta',
    });
  });

  it('começar por propostas traz três clubes e quem começa do zero aprende mais rápido', () => {
    const j = novo();
    prepararGestor(j, { perfil: 'zero', estilo: 'clube', comeco: 'propostas' });
    expect(new Set(j.estado.gestor.ofertas).size).toBe(3);
    j.vivencia.ganhar(100);
    expect(j.estado.gestor.xp).toBe(130);
  });
});

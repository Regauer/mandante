import { describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { Jogo } from './jogo';

const pacote = universo as unknown as PacoteUniverso, modo = modos[2] as unknown as ModoJogo;
const soBrasil = { ...pacote, competicoes: pacote.competicoes.filter((c) => (c.pais ?? 'BRA') === 'BRA') } as PacoteUniverso;

describe('carreira de quando só havia clubes brasileiros', () => {
  it('ganha as ligas de fora e as copas da América do Sul sem mudar o que já existe', () => {
    const j = Jogo.novo(soBrasil, 11, 'Teste', modo), eu = j.ligas().find((c) => c.id === 'nac-a')!.clubes.map((id) => j.clube(id)).sort((a, b) => b.reputacao - a.reputacao)[0]; j.escolherClube(eu.id);
    j.estado.dia += 138; for (const p of j.estado.partidas) if (p.dia <= j.estado.dia) { p.jogada = true; p.placar = [1, 0]; }
    const antes = JSON.stringify(j.elenco(eu.id).map((x) => x.id)), feitos = j.estado.partidas.filter((p) => p.jogada).length, salvo = JSON.stringify(j.estado), k = Jogo.carregar(salvo, pacote, modo), e = k.estado;
    expect(Object.keys(e.clubes).length).toBeGreaterThan(400); expect(JSON.stringify(k.elenco(eu.id).map((x) => x.id))).toBe(antes);
    const minha = Object.values(e.competicoes).find((c) => c.continental?.copa === 'lib' && c.clubes.includes(eu.id))!; expect(minha).toBeDefined();
    const jogos = e.partidas.filter((p) => p.competicaoId === minha.id); expect(jogos).toHaveLength(12); expect(jogos.every((p) => p.dia > e.dia && !p.jogada)).toBe(true);
    const daLiga = e.partidas.filter((p) => p.competicaoId === 'arg-1'); expect(daLiga.some((p) => p.jogada && p.placar)).toBe(true); expect(daLiga.filter((p) => p.dia <= e.dia).every((p) => p.jogada)).toBe(true);
    expect(e.partidas.filter((p) => p.jogada && (e.competicoes[p.competicaoId]?.pais ?? 'BRA') === 'BRA').length).toBe(feitos); expect(new Set(e.partidas.map((p) => p.id)).size).toBe(e.partidas.length);
    // abrir de novo não repete nada, e o mesmo arquivo dá o mesmo mundo
    const n = Object.keys(e.clubes).length; expect(k.completarMundo()).toBe(false); expect(Object.keys(e.clubes).length).toBe(n); expect(JSON.stringify(Jogo.carregar(salvo, pacote, modo).estado.partidas)).toBe(JSON.stringify(e.partidas));
  });
  it('carreira nova já nasce completa', () => { const j = Jogo.novo(pacote, 3, 'Teste', modo); expect(j.completarMundo()).toBe(false); });
});

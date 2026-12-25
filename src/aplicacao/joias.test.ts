import { describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { Jogo } from './jogo';

const pacote = { ...universo, competicoes: universo.competicoes.filter((c) => ((c as { pais?: string }).pais ?? 'BRA') === 'BRA') } as unknown as PacoteUniverso;
const novo = () => { const j = Jogo.novo(pacote, 7, 'Teste', modos[2] as unknown as ModoJogo); j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[9]); return j; };
/** Dá uma temporada a todos: os escolhidos com nota ótima, o resto comum. */
const temporada = (g: Jogo, ids: string[]) => { for (const j of Object.values(g.estado.jogadores)) { j.temporada.jogos = 20; j.temporada.notaSoma = 20 * (ids.includes(j.id) ? 7.8 : 6.4); } };

describe('revelações', () => {
  const g = novo(), serie = (id: string) => g.estado.competicoes[g.clube(id).divisaoId], jovens = Object.values(g.estado.jogadores).filter((j) => j.clubeId && serie(j.clubeId).id === 'nac-c' && g.idade(j) <= 22 && j.ocultos.potencial < 72).slice(0, 4), velho = Object.values(g.estado.jogadores).find((j) => j.clubeId && serie(j.clubeId).nivel === 3 && g.idade(j) >= 29)!;
  const antes = new Map([...jovens, velho].map((j) => [j.id, j.ocultos.potencial])); temporada(g, [...antes.keys()]); g.joias.revelar();
  it('quem é jovem e brilha na Série C ganha teto; quem tem 29 não, e quem jogou no normal também não', () => {
    for (const j of jovens) { expect(j.ocultos.potencial).toBeGreaterThan(antes.get(j.id)! + 1); expect(j.ocultos.potencial).toBeLessThan(antes.get(j.id)! + 10); }
    expect(velho.ocultos.potencial).toBe(antes.get(velho.id)); expect(g.estado.revelacoes!.sort()).toEqual(jovens.map((j) => j.id).sort()); expect(g.estado.caixa.some((m) => m.titulo.startsWith('As revelações da'))).toBe(true);
  });
  it('na janela, clube de divisão maior compra, com dinheiro e espaço; do seu clube ninguém sai sozinho', () => {
    const meu = g.estado.gestor.clubeId!, antesClube = new Map(jovens.map((j) => [j.id, j.clubeId!])), meus = g.elenco(meu).map((j) => j.id).sort(); for (const j of jovens) j.ocultos.potencial = 80; for (let i = 0; i < 20; i++) g.joias.garimpar();
    const foram = jovens.filter((j) => j.clubeId !== antesClube.get(j.id)); expect(foram.length).toBeGreaterThan(0); for (const j of foram) { expect(serie(j.clubeId!).nivel).toBeLessThan(3); expect(g.elenco(j.clubeId!).length).toBeLessThanOrEqual(35); expect(g.clube(j.clubeId!).financas.saldo).toBeGreaterThan(0); }
    expect(g.elenco(meu).map((j) => j.id).sort()).toEqual(meus);
  });
});

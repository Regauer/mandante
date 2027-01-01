import { describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { Partida } from '../nucleo/entidades/tipos';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { recentrar } from '../nucleo/gerador/jogador';
import { limiteDoTreino } from '../nucleo/desenvolvimento/aprendizado';
import { Jogo } from './jogo';

const novo = () => { const j = Jogo.novo(universo as unknown as PacoteUniverso, 7, 'Teste', (modos as unknown as ModoJogo[]).find((m) => m.id === 'equilibrado')!); j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[3]); return j; };
/** Uma partida da liga já jogada contra o mesmo rival. */
const jogada = (j: Jogo, id: string, dia: number, placar: [number, number], quem: string[], gols: string[] = []): Partida => { const gid = j.estado.gestor.clubeId!, adv = j.ligas().find((c) => c.id === 'nac-a')!.clubes.find((x) => x !== gid)!; return { ...j.partidasDoClube(gid)[0], id, dia, mandanteId: gid, visitanteId: adv, jogada: true, placar, notas: Object.fromEntries(quem.map((x) => [x, 7])), gols: gols.map((jogadorId, i) => ({ minuto: 10 + i, clubeId: gid, jogadorId, tipo: 'normal' })), fase: undefined, vencedorId: undefined } as unknown as Partida; };

describe('feitos', () => {
  it('marca redonda aparece no resultado e vai para o álbum, uma vez', () => {
    const j = novo(), x = j.elenco(j.estado.gestor.clubeId!).find((q) => q.posicao === 'ATA')!; j.estado.gestor.historico = [{ temporada: j.estado.temporada - 1, clubeId: x.clubeId!, competicaoId: 'nac-a', posicao: 1, objetivo: 1, jogos: 38, vitorias: 20, empates: 9, derrotas: 9 }];
    x.historico = [{ ...x.temporada, temporada: j.estado.temporada - 1, clubeId: x.clubeId, geral: 60, jogos: 70, gols: 99 }]; x.temporada.jogos = 1; x.temporada.gols = 1;
    const p = jogada(j, 'm1', j.estado.dia, [1, 0], [x.id], [x.id]); j.memoria.feitos.aposJogo(p); expect(j.memoria.depoisDoJogo(p)[0].texto).toContain('100 gols'); expect(j.estado.gestor.album!.some((m) => m.tipo === 'marca')).toBe(true);
    x.temporada.jogos = 2; const q = jogada(j, 'm2', j.estado.dia, [1, 0], [x.id]); j.memoria.feitos.aposJogo(q); expect(j.memoria.feitos.dojogo(q).some((l) => l.texto.includes('100 gols'))).toBe(false);
    expect(j.memoria.feitos.maiores('gols')[0]).toMatchObject({ id: x.id, valor: 100 });
  });
  it('o tropeço que encerra a série é contado, e a derrota feia pede troco', () => {
    const j = novo(), g = j.estado.gestor, x = j.elenco(g.clubeId!)[0]; g.vitoriasSeguidas = 9; g.invicto = 9;
    const p = jogada(j, 'd1', j.estado.dia, [0, 3], [x.id]); j.estado.partidas.push(p); j.conquistas.aposJogo(p); expect(g.vitoriasSeguidas).toBe(0); expect(j.memoria.depoisDoJogo(p)[0].texto).toMatch(/parou você: eram 9 vitórias seguidas/);
    const q = jogada(j, 'd2', j.estado.dia + 20, [2, 1], [x.id]); expect(j.memoria.reencontro(q)).toContain('3 a 0'); j.memoria.feitos.aposJogo(q); expect(j.memoria.feitos.dojogo(q).some((l) => l.texto.startsWith('Troco dado: 2 a 1, depois do 3 a 0'))).toBe(true);
  });
  it('carreira antiga: títulos entram no álbum e as contagens alcançam a história', () => {
    const j = novo(), g = j.estado.gestor, t = j.estado.temporada, x = j.elenco(g.clubeId!)[0]; g.historico = [{ temporada: t - 1, clubeId: g.clubeId!, competicaoId: 'nac-a', posicao: 1, objetivo: 1, jogos: 38, vitorias: 25, empates: 5, derrotas: 8 }]; g.titulos = [{ temporada: t - 1, competicaoId: 'nac-a', clubeId: g.clubeId! }]; g.titulosVistos = 1; g.classicos = { v: 6, e: 0, d: 0 }; delete g.feitosContados;
    x.historico = [{ ...x.temporada, temporada: t - 1, clubeId: x.clubeId, jogos: 30, gols: 40 }]; j.memoria.feitos.refazer(); expect(g.album!.filter((m) => m.tipo === 'titulo')).toHaveLength(1); expect(j.memoria.valor('gols')).toBeGreaterThanOrEqual(40); expect(j.memoria.valor('classicos')).toBe(6); j.memoria.feitos.refazer(); expect(g.album!.filter((m) => m.tipo === 'titulo')).toHaveLength(1);
  });
  it('degrau novo é comemorado uma vez', () => {
    const j = novo(), x = j.elenco(j.estado.gestor.clubeId!)[2]; recentrar(x.atr, x.posicao, 63); j.memoria.feitos.degraus(); recentrar(x.atr, x.posicao, 71); const d = j.memoria.feitos.degraus().filter((q) => q.j.id === x.id); expect(d[0].degrau).toBe(70); expect(j.memoria.feitos.degraus()).toHaveLength(0);
  });
  it('preencher usa as vagas com quem ainda cresce, mesmo com muita gente no limite', () => {
    const j = novo(), l = j.elenco(j.estado.gestor.clubeId!).filter((x) => !x.emprestimo && x.lesaoDias === 0); for (const [i, x] of l.entries()) { x.ocultos.potencial = 70; x.potBase = 70; delete x.aprendizado; recentrar(x.atr, x.posicao, i < l.length / 2 ? limiteDoTreino(x, j.idade(x)) + 1 : 60); }
    const espera = j.treino.vagasUteis(); expect(espera).toBeGreaterThan(0); expect(j.treino.preencher().nomes).toHaveLength(espera); expect(j.treino.vagasUteis()).toBe(0);
  });
  it('cobrir a oferta é vetado quando não cabe na folha', () => {
    const j = novo(), c = j.clubeDoGestor()!, x = j.elenco(c.id)[0]; c.financas.limiteFolha = 1; const antes = x.contrato!.salario; j.vivencia.conversar('convite', x, 'teste'); const m = j.estado.caixa.at(-1)!, o = j.vivencia.opcoes('convite', x.id); expect(o[0].trava).toContain('folha'); j.vivencia.responder(m.id, 0); expect(x.contrato!.salario).toBe(antes); expect(m.resolvida).toBeUndefined();
  });
  it('chegou ao topo: aprender algo novo começa o treino', () => {
    const j = novo(), x = j.elenco(j.estado.gestor.clubeId!).find((q) => j.treino.caracteristicas(q).length)!; j.vivencia.conversar('topo', x, 'teste'); j.vivencia.responder(j.estado.caixa.at(-1)!.id, 0); expect(x.aprendizado?.caracteristica).toBeDefined();
  });
});

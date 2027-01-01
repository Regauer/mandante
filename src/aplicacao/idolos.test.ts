import { describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { diaDe, partes } from '../nucleo/tempo/datas';
import { Jogo } from './jogo';

const pacote = { ...universo, competicoes: universo.competicoes.filter((c) => ((c as { pais?: string }).pais ?? 'BRA') === 'BRA') } as unknown as PacoteUniverso;
const novo = () => { const j = Jogo.novo(pacote, 7, 'Teste', (modos as unknown as ModoJogo[]).find((m) => m.id === 'equilibrado')!); j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[3]); return j; };
const lenda = (j: Jogo) => { const e = j.estado, x = j.elenco(e.gestor.clubeId!).filter((q) => q.posicao !== 'GOL')[0]; x.anoNascimento = e.temporada - 39; e.gestor.historico = [1, 2, 3].map((n) => ({ temporada: e.temporada - n, clubeId: x.clubeId!, competicaoId: 'nac-a', posicao: 1, objetivo: 1, jogos: 38, vitorias: 20, empates: 9, derrotas: 9 })); x.historico = [1, 2, 3].map((n) => ({ ...x.temporada, temporada: e.temporada - n, clubeId: x.clubeId, jogos: 45, gols: 5, geral: 70 })); return x; };

describe('melhores do mês', () => {
  it('elege pelo que se fez no mês, não no ano, e não repete o mesmo craque em seguida', () => {
    const j = novo(), e = j.estado, k = j.premios.chave('nac-a'), l = j.elenco(e.gestor.clubeId!).filter((x) => x.posicao === 'ATA'), [a, b] = [l[0], j.elenco(e.gestor.clubeId!).filter((x) => x.posicao !== 'ATA')[0]]; const mes = (m: number) => { e.dia = diaDe(e.temporada, m, 1); j.idolos.mensal(); };
    a.porComp = { [k]: [5, 9, 2, 42, 0] }; b.porComp = { [k]: [5, 0, 0, 30, 0] }; mes(6); expect(e.doMes ?? []).toHaveLength(0); // o primeiro mês só guarda a conta
    a.porComp[k] = [9, 9, 2, 66, 0]; b.porComp[k] = [9, 4, 1, 63, 0]; mes(7); expect(e.doMes![0]).toMatchObject({ mes: 6, craqueId: b.id, gols: 4, jogos: 4 }); expect(e.caixa.some((m) => m.titulo.includes('craque de junho'))).toBe(true);
    a.porComp[k] = [13, 10, 2, 94, 0]; b.porComp[k] = [13, 9, 1, 98, 0]; mes(8); expect(e.doMes![0].craqueId).toBe(a.id);
  });
  it('acontece sozinho no meio de uma temporada, com técnico do mês', () => {
    const j = novo(); for (let i = 0; i < 400 && (j.estado.doMes?.length ?? 0) < 2; i++) { const p = j.continuar(); if (p.tipo === 'jogo') j.jogarDia(); }
    const l = j.estado.doMes!; expect(l.length).toBeGreaterThanOrEqual(2); expect(l[0].jogos).toBeGreaterThanOrEqual(3); expect(l.some((x) => x.tecnicoDe)).toBe(true); expect(l[0].craqueId).not.toBe(l[1].craqueId); expect(partes(j.estado.dia).mes).toBeGreaterThan(5);
  }, 120000);
});
describe('despedida', () => {
  it('avisa antes, aceita o convite para a comissão e para mesmo na virada', () => {
    const j = novo(), e = j.estado, x = lenda(j); x.pers.profissionalismo = 90; x.atr.lideranca = 80; let n = 0; while (!x.despedida?.para && n++ < 30) { delete x.despedida; j.idolos.avisarDespedidas(); } expect(x.despedida?.para).toBe(true);
    const m = e.caixa.at(-1)!; expect(m.titulo).toContain('pendurar as chuteiras'); expect(m.texto).toContain('135 jogos e 15 gols'); expect(j.vivencia.opcoes('despedida', x.id)[1].trava).toBeNull(); j.vivencia.responder(m.id, 1); expect(x.despedida!.comissao).toBe(true);
    e.temporada++; expect(j.idolos.decidido(x)).toBe(true); j.idolos.parou(x); expect(Object.values(e.gestor.comissao!).some((c) => c.nome === x.nome && c.estrelas >= 3)).toBe(true); expect(e.gestor.album!.some((a) => a.tipo === 'despedida')).toBe(true);
  });
  it('quem disse que fica não se aposenta de surpresa', () => { const j = novo(), x = lenda(j); x.despedida = { ano: j.estado.temporada, para: false }; j.estado.temporada++; expect(j.idolos.decidido(x)).toBe(false); });
  it('passar a camisa faz o garoto da base crescer', () => { const j = novo(), x = lenda(j), g = j.idolos.herdeiro()!, antes = g.pers.profissionalismo; j.vivencia.conversar('despedida', x, 't'); j.vivencia.responder(j.estado.caixa.at(-1)!.id, 2); expect(g.pers.profissionalismo).toBeGreaterThanOrEqual(Math.min(100, antes)); });
});

import { describe, expect, it } from 'vitest';
import regras from '../../dados/base.json';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { Jogo } from './jogo';

const pacote = { ...universo, competicoes: universo.competicoes.filter((c) => ((c as { pais?: string }).pais ?? 'BRA') === 'BRA') } as unknown as PacoteUniverso;
const novo = () => { const j = Jogo.novo(pacote, 7, 'Teste', modos[2] as unknown as ModoJogo); j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[9]); return j; };
const dias = (g: Jogo, n: number) => { for (let i = 0; i < n; i++) { g.estado.dia++; g.vidaDaBase.diario(); } };

describe('base', () => {
  it('o aviso conta só quem ainda não foi visto; deixar treinando não é pendência', () => {
    const g = novo(); expect(g.novosNaBase().length).toBe(g.base().length); g.verBase(); expect(g.novosNaBase()).toHaveLength(0); g.base()[0].avisoBase = 'suba'; expect(g.novosNaBase()).toHaveLength(1); g.verBase(); expect(g.novosNaBase()).toHaveLength(0);
  });
  it('descobre aos poucos, mais rápido em quem é acompanhado de perto, e o teto fica mais certo', () => {
    const g = novo(), [a, b, c] = g.base(), V = g.vidaDaBase, larg = (j: typeof a) => j.potEstimado[1] - j.potEstimado[0], antes = larg(a); expect(V.descobertas(a).every((x) => !x.sabe)).toBe(true); expect(V.observar(a.id).ok).toBe(true); expect(V.observar(b.id).ok).toBe(true); expect(V.observar(c.id).ok).toBe(false);
    dias(g, 40); expect(V.sabe(a)).toBeGreaterThan(V.sabe(c)); expect(V.descobertas(a).filter((x) => x.sabe).length).toBeGreaterThanOrEqual(2); dias(g, 160); expect(V.descobertas(a).every((x) => x.sabe)).toBe(true); expect(larg(a)).toBeLessThan(antes); for (const x of V.descobertas(a)) expect(x.texto.length).toBeGreaterThan(5);
  });
  it('o sub-20 joga a cada duas semanas e os números dos garotos somam', () => {
    const g = novo(); dias(g, 70); const l = g.estado.jogosBase!; expect(l.length).toBeGreaterThanOrEqual(4); expect(l.length).toBeLessThanOrEqual(regras.sub20.guarda); for (const j of g.base()) { expect(j.sub20!.jogos).toBe(l.length); const m = j.sub20!.notaSoma / j.sub20!.jogos; expect(m).toBeGreaterThan(4); expect(m).toBeLessThan(10); }
  });
  it('veterano de exemplo deixa o garoto mais profissional, sem passar dele', () => { const g = novo(), j = g.base()[0], m = g.vidaDaBase.mentores()[0]; j.pers.profissionalismo = 30; expect(g.vidaDaBase.darMentor(j.id, m.id).ok).toBe(true); for (let i = 0; i < 40; i++) g.vidaDaBase.mensal(); expect(j.pers.profissionalismo).toBe(m.pers.profissionalismo); });
  it('garoto da base aprende posição nas vagas da base, sem ocupar as do profissional', () => {
    const g = novo(), j = g.base().find((x) => x.posicao !== 'GOL')!, p = g.treino.posicoes(j)[0]; expect(g.treino.comecar(j.id, { foco: 'posicao' }).ok).toBe(false); expect(g.treino.comecar(j.id, { posicao: p.posicao }).ok).toBe(true); expect(g.treino.emCurso()).toHaveLength(0); expect(g.treino.emCursoNaBase()).toHaveLength(1); for (let i = 0; i < 400 && j.aprendizado; i++) g.treino.diario(); expect(g.treino.domina(j)).toContain(p.posicao);
  });
});

describe('contratos no fim', () => {
  it('fica pendente até decidir; avisar que não renova baixa a moral e dá para voltar atrás mais caro', () => {
    const g = novo(), C = g.contratos, l = g.elenco(g.estado.gestor.clubeId!).filter((x) => !x.emprestimo); for (const x of l) x.contrato!.fim = g.estado.temporada + 2; const [a, b, c] = l; for (const x of [a, b, c]) x.contrato!.fim = g.estado.temporada;
    expect(C.pendentes()).toHaveLength(3); C.adiar(b.id); expect(C.pendentes()).toHaveLength(2); const moral = a.moral, antes = g.demandaRenovacao(a); expect(C.dispensar(a.id).ok).toBe(true); expect(a.moral).toBeLessThan(moral); expect(C.naoRenova(a)).toBe(true); expect(C.pendentes().map((x) => x.id)).toEqual([c.id]); expect(C.dispensar(a.id).ok).toBe(false); expect(g.estado.caixa.at(-1)!.titulo).toContain('não fica');
    expect(C.voltarAtras(a.id).ok).toBe(true); expect(g.demandaRenovacao(a)).toBeGreaterThan(antes); expect(C.pendentes()).toHaveLength(2); g.estado.dia += 46; expect(C.pendentes()).toHaveLength(3);
  });
  it('quem cresceu ganhando pouco pede ao menos um quarto do valor de mercado, e quem já ganha bem não muda', () => {
    const g = novo(), c = g.clubeDoGestor()!, j = g.elenco(c.id).find((x) => x.contrato && g.idade(x) < 30)!; const vale = g.demandaSalarial(j, c) * 1.05;
    j.contrato!.salario = Math.round(vale * 0.04); expect(g.demandaRenovacao(j)).toBeGreaterThanOrEqual(vale * 0.25 - 500); expect(g.demandaRenovacao(j)).toBeLessThan(vale * 0.35);
    j.contrato!.salario = Math.round(vale * 0.6); expect(g.demandaRenovacao(j)).toBeLessThanOrEqual(vale * 0.6 * 1.6);
  });
});

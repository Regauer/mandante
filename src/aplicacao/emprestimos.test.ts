import { beforeAll, describe, expect, it } from 'vitest';
import modosJson from '../../dados/modos.json';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { Jogo } from './jogo';

let jogo: Jogo;

beforeAll(() => {
  jogo = Jogo.novo(
    pacoteJson as unknown as PacoteUniverso,
    77,
    'Teste',
    (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!,
  );
  const c = Object.values(jogo.estado.clubes).sort((a, b) => b.reputacao - a.reputacao)[0];
  jogo.escolherClube(c.id);
  jogo.injetarDinheiro(c.id, 500e6);
  c.financas.limiteFolha *= 3;

  for (let i = 0; i < 400 && !jogo.mercado.janelaAtual(); i++) {
    jogo.continuar();
  }
  jogo.verbaRestante = () => 300e6;
});

const alvo = (pula = 0) => {
  const l = jogo
    .elenco(jogo.estado.gestor.clubeId!)
    .filter(
      (j) =>
        !j.emprestimo &&
        (j.contrato?.fim ?? 0) > jogo.estado.temporada &&
        jogo.negocios.interessados(j).length,
    );
  return l[pula % l.length];
};

describe('negociar empréstimos', () => {
  it('pedir mais salário dentro do teto fecha; pedir absurdo faz desistir', () => {
    const j = alvo();
    const of = jogo.negocios.interessados(j)[0];
    const p = jogo.negocios.abrirConversa(j.id, of)!;
    expect(p.teto).toBeGreaterThan(0);
    const S = jogo.negocios.salarioRestante(j);
    const cabe = Math.min(1, Math.floor((p.teto / S) * 20) / 20);
    const r = jogo.negocios.contraproporEmprestimo(p.id, { paga: cabe, papel: of.papel });
    expect(r.ok, r.motivo).toBe(true);
    expect(p.emprestimo!.paga).toBeCloseTo(cabe);
    expect(cabe).toBeGreaterThanOrEqual(of.paga);
    const x = jogo.negocios.contraproporEmprestimo(p.id, {
      paga: 1,
      papel: 'titular',
      taxa: p.teto * 6,
    });
    expect(x.ok).toBe(false);
    expect(jogo.mercado.propostaPorId(p.id)).toBeNull();
    expect(j.clubeId).toBe(jogo.estado.gestor.clubeId);
  });

  it('acima do teto eles sobem um pouco, sem nunca passar dele nem piorar, até a última palavra', () => {
    const j = alvo(1);
    const of = jogo.negocios.interessados(j)[0];
    const p = jogo.negocios.abrirConversa(j.id, of)!;
    const S = jogo.negocios.salarioRestante(j);
    let antes = p.emprestimo!.paga * S + (p.emprestimo!.taxa ?? 0);
    let voltas = 0;
    while (jogo.mercado.propostaPorId(p.id) && voltas++ < 8) {
      const r = jogo.negocios.contraproporEmprestimo(p.id, {
        paga: 1,
        papel: of.papel,
        taxa: Math.max(10000, p.teto * 1.3 - S),
      });
      if (!jogo.mercado.propostaPorId(p.id)) {
        expect(r.ok).toBe(false);
        break;
      }
      const agora = p.emprestimo!.paga * S + (p.emprestimo!.taxa ?? 0);
      expect(agora).toBeGreaterThanOrEqual(antes - 1);
      expect(agora).toBeLessThanOrEqual(p.teto * 1.1 + 20000);
      antes = agora;
    }
    expect(voltas).toBeLessThan(6);
  });

  it('aceitar leva taxa, porcentagem e opção; a conta do mês respeita o combinado', () => {
    const j = alvo(2);
    const of = jogo.negocios.interessados(j)[0];
    const p = jogo.negocios.abrirConversa(j.id, of)!;
    const meu = jogo.clubeDoGestor()!;
    p.emprestimo = { paga: 0.8, papel: 'titular', taxa: 200000, opcao: 3e6 };
    const caixa = meu.financas.saldo;
    expect(jogo.mercado.aceitarProposta(p.id).ok).toBe(true);
    expect(j.clubeId).toBe(of.clubeId);
    expect(j.emprestimo).toMatchObject({ donoId: meu.id, paga: 0.8, opcao: 3e6 });
    expect(meu.financas.saldo - caixa).toBe(200000);
  });

  it('se o jogador rendeu, o clube usa a opção de compra no fim; se não, ele volta', () => {
    const fora = jogo.negocios.emprestadosPorMim()[0];
    const c = jogo.clube(fora.clubeId!);
    const meu = jogo.clubeDoGestor()!;
    jogo.injetarDinheiro(c.id, 80e6);
    fora.temporada.jogos = 20;
    fora.emprestimo!.opcao = Math.round(jogo.mercado.valor(fora) * 0.8);
    const v = fora.emprestimo!.opcao!,
      caixa = meu.financas.saldo;
    const outro = alvo(3),
      of = jogo.negocios.interessados(outro)[0];
    jogo.negocios.emprestar(outro.id, of);
    jogo.negocios.devolverTodos();
    expect(fora.clubeId).toBe(c.id);
    expect(fora.emprestimo).toBeUndefined();
    expect(meu.financas.saldo - caixa).toBe(v);
    expect(outro.clubeId).toBe(meu.id);
  });

  it('ao pedir alguém, o dono diz o que serviria, e aquilo serve', () => {
    const j = jogo.negocios
      .sugestoes(40)
      .find(
        (x) =>
          !jogo.negocios.pedirEmprestado(x.id, 0, 0, false).ok &&
          jogo.negocios.pedirEmprestado(x.id, 0.05, 0, false).contra,
      )!;
    const r = jogo.negocios.pedirEmprestado(j.id, 0.1, 0, false);
    expect(r.contra).toBeTruthy();
    const f = jogo.negocios.pedirEmprestado(j.id, r.contra!.parte, r.contra!.taxa, false);
    expect(f.ok, f.motivo).toBe(true);
    const k = jogo.negocios
      .sugestoes(40)
      .find((x) => jogo.negocios.pedirEmprestado(x.id, 0, 0, false).contra)!;
    let m = '';
    for (let i = 0; i < 6; i++) {
      m = jogo.negocios.pedirEmprestado(k.id, 0, 0, false).motivo;
    }
    expect(m).toContain('cansou');
  });
});

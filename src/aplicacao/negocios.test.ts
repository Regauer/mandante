import { beforeAll, describe, expect, it } from 'vitest';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import modosJson from '../../dados/modos.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { Jogador } from '../nucleo/entidades/tipos';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { clubesParecidos, CopaRelampago, sortear } from './copa-relampago';
import { Jogo } from './jogo';

const modo = (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!;
let jogo: Jogo;

/** Clube da primeira divisão com dinheiro de sobra, com a janela aberta. */
beforeAll(() => {
  jogo = Jogo.novo(pacoteJson as unknown as PacoteUniverso, 77, 'Teste', modo);
  const rico = Object.values(jogo.estado.clubes).sort((a, b) => b.reputacao - a.reputacao)[0];
  jogo.escolherClube(rico.id);
  jogo.injetarDinheiro(rico.id, 900e6);
  rico.financas.limiteFolha *= 3;

  for (let i = 0; i < 400 && !jogo.mercado.janelaAtual(); i++) {
    jogo.continuar();
  }
  jogo.verbaRestante = () => 500e6;
});

const deFora = (f: (j: Jogador) => boolean) =>
  Object.values(jogo.estado.jogadores).find(
    (j) => j.clubeId && j.clubeId !== jogo.estado.gestor.clubeId && !j.emprestimo && f(j),
  )!;

describe('negociações', () => {
  it('extras valem dinheiro para o vendedor e troca entrega o jogador', () => {
    const alvo = deFora(
      (j) =>
        jogo.mercado.dificuldade(j).id <= 3 &&
        jogo.mercado.importancia(j) < 1 &&
        jogo.mercado.valor(j) > 200000 &&
        !!j.contrato &&
        j.contrato.fim > jogo.estado.temporada,
    );
    const meu = jogo.clubeDoGestor()!,
      vendedor = alvo.clubeId!;
    const moeda = [...jogo.elenco(meu.id)]
      .sort((a, b) => jogo.mercado.valor(a) - jogo.mercado.valor(b))
      .find((j) => jogo.negocios.leituraTroca(j.id, alvo).ok);
    expect(jogo.negocios.valorExtras(alvo, { revenda: 0.2 })).toBeGreaterThan(0);
    const extras = { revenda: 0.2, trocaId: moeda?.id };
    const r = jogo.mercado.proporCompra(alvo.id, jogo.mercado.valor(alvo) * 3, false, extras);
    expect(r.ok, r.motivo).toBe(true);
    const f = jogo.mercado.fecharCompra(alvo.id, jogo.mercado.salarioPedido(alvo), 3, 'titular');
    expect(f.ok, f.motivo).toBe(true);
    expect(alvo.clubeId).toBe(meu.id);
    expect(alvo.revenda).toEqual({ clubeId: vendedor, pct: 0.2 });
    expect(alvo.promessa?.papel).toBe('titular');
    if (moeda) expect(moeda.clubeId).toBe(vendedor);
    const outro = Object.values(jogo.estado.clubes).find(
      (c) => c.id !== meu.id && c.id !== vendedor,
    )!;
    const antes = jogo.clube(vendedor).financas.saldo;
    jogo.mercado.transferir(alvo, meu, outro, 1e6, {
      salario: 10000,
      fim: jogo.estado.temporada + 2,
    });
    expect(jogo.clube(vendedor).financas.saldo - antes).toBe(200000);
    expect(alvo.revenda).toBeUndefined();
  });

  it('time fraco com muito dinheiro contrata a estrela, pagando caro', () => {
    const g = jogo.estado.gestor;
    const antes = g.clubeId;
    const fraco = Object.values(jogo.estado.clubes)
      .filter((c) => c.id !== antes)
      .sort((a, b) => a.reputacao - b.reputacao)[0];
    g.clubeId = fraco.id;
    const estrela = deFora((j) => j.clubeId !== antes && jogo.mercado.dificuldade(j).id === 6);
    const p = jogo.mercado.pedida(estrela);
    const comum = jogo.mercado.pedida(jogo.elenco(fraco.id)[0]);
    expect(p.luvas).toBeGreaterThan(p.salario * 5);
    expect(p.salario).toBeGreaterThan(comum.salario * 3);
    jogo.estado.acordos = [
      {
        jogadorId: estrela.id,
        clubeId: estrela.clubeId!,
        valor: 1e6,
        parcelado: false,
        expira: jogo.estado.dia + 5,
      } as never,
    ];
    // sem caixa nem folha
    expect(jogo.mercado.fecharCompra(estrela.id, p.salario, 3).ok).toBe(false);
    jogo.injetarDinheiro(fraco.id, 2e9);
    // salário de menos
    expect(jogo.mercado.fecharCompra(estrela.id, p.salario * 0.5, 3).ok).toBe(false);
    const r = jogo.mercado.fecharCompra(estrela.id, p.salario, 3);
    expect(r.ok, r.motivo).toBe(true);
    expect(estrela.clubeId).toBe(fraco.id);
    g.clubeId = antes;
  });

  it('a multa tira até um titular, sem conversa com o clube', () => {
    const alvo = deFora((j) => jogo.mercado.importancia(j) === 2 && jogo.negocios.multa(j) < 80e6);
    expect(jogo.negocios.pagarMulta(alvo.id).ok).toBe(true);
    expect(jogo.mercado.acordo(alvo.id)?.valor).toBe(jogo.negocios.multa(alvo));
  });

  it('empréstimo muda o clube, divide o salário e devolve no fim', () => {
    const alvo = jogo.negocios.sugestoes(40)[0],
      dono = alvo.clubeId!;
    const r = jogo.negocios.pedirEmprestado(alvo.id, 1, jogo.mercado.valor(alvo) * 0.1, true);
    expect(r.ok, r.motivo).toBe(true);
    expect(alvo.clubeId).toBe(jogo.estado.gestor.clubeId);
    expect(alvo.emprestimo?.opcao).toBeGreaterThan(0);
    expect(jogo.elenco(dono).includes(alvo)).toBe(false);
    jogo.negocios.devolverTodos();
    expect(alvo.clubeId).toBe(dono);
    expect(alvo.emprestimo).toBeUndefined();
  });

  it('mais multa custa mais salário na renovação', () => {
    const j = jogo.elenco(jogo.estado.gestor.clubeId!)[0];
    const d = jogo.demandaRenovacao(j);
    expect(jogo.renovar(j.id, d * 0.96, 3, { mult: 8, salario: 1.18 }).ok).toBe(false);
    expect(jogo.renovar(j.id, d * 1.2, 3, { mult: 8, salario: 1.18 }).ok).toBe(true);
    expect(jogo.negocios.multa(j)).toBeGreaterThan(jogo.mercado.valor(j) * 7);
  });
});

describe('vivência do gestor', () => {
  it('experiência vira nível e o ponto compra talento', () => {
    expect(jogo.vivencia.melhorar('negociador').ok).toBe(jogo.vivencia.nivel().pontos > 0);
    jogo.vivencia.ganhar(5000);
    const p = jogo.vivencia.nivel().pontos;
    expect(p).toBeGreaterThan(0);
    expect(jogo.vivencia.melhorar('motivador').ok).toBe(true);
    expect(jogo.vivencia.nivel().pontos).toBe(p - 1);
  });

  it('acontecimento pede escolha uma única vez e tem consequência', () => {
    jogo.mensagem('imprensa', 'x', 'x', true);
    const m = jogo.estado.caixa[jogo.estado.caixa.length - 1];
    m.acao = { tipo: 'evento', eventoId: 'patrocinio' };
    const antes = jogo.clubeDoGestor()!.financas.saldo;
    expect(jogo.vivencia.responder(m.id, 0)).not.toBe('');
    expect(jogo.clubeDoGestor()!.financas.saldo).toBeGreaterThan(antes);
    expect(jogo.vivencia.responder(m.id, 1)).toBe('');
  });

  it('desafios contam só os jogos do período', () => {
    for (const d of jogo.estado.desafios ?? []) {
      expect(jogo.vivencia.progresso(d)).toBeLessThanOrEqual(d.alvo);
      expect(jogo.vivencia.textoDesafio(d)).not.toContain('{n}');
    }
  });
});

describe('copa relâmpago', () => {
  it('sempre tem campeão, repete com o mesmo número e não mexe na carreira', () => {
    const base = Object.keys(jogo.estado.clubes)[0];
    const times = [base, ...sortear(jogo, clubesParecidos(jogo, base), 7, 3)];
    const foto = JSON.stringify([jogo.estado.clubes[base], jogo.elenco(base)]);
    const rodar = () => {
      const c = new CopaRelampago(jogo, times, null, 3);
      while (!c.campeao) {
        c.avancar(true);
      }
      return c;
    };
    const a = rodar(),
      b = rodar();
    expect(a.rodadas.map((r) => r.length)).toEqual([4, 2, 1]);
    expect(a.campeao).toBe(b.campeao);
    expect(JSON.stringify([jogo.estado.clubes[base], jogo.elenco(base)])).toBe(foto);
  });
});

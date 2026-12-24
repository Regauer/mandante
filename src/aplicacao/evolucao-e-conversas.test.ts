import { describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { overall } from '../nucleo/entidades/overall';
import type { PedidoDiretoria } from '../nucleo/entidades/tipos';
import { efeitoDoRitmo } from '../nucleo/desenvolvimento/ritmo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { ConversaContrato, conversaGuardada, guardarConversa } from './conversa-contrato';
import { Jogo } from './jogo';

const novo = () => {
  const j = Jogo.novo(
    universo as unknown as PacoteUniverso,
    7,
    'Teste',
    modos[2] as unknown as ModoJogo,
  );
  j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[5]);
  return j;
};

describe('treino que sobe o geral', () => {
  it('sobe um ponto aos poucos, puxa mais o foco, tem limite por temporada e nota alta adianta', () => {
    const jogo = novo();
    const T = jogo.treino;
    const j = jogo
      .elenco(jogo.estado.gestor.clubeId!)
      .filter((x) => x.posicao !== 'GOL' && jogo.idade(x) <= 24)
      .sort((a, b) => b.ocultos.potencial - overall(b) - a.ocultos.potencial + overall(a))[0];
    const foco = T.reforco(j).focos[1].id;
    const antes = overall(j);
    const fisico = { ...j.atr };
    expect(T.comecar(j.id, { foco }).ok).toBe(true);
    const dias = j.aprendizado!.dias;
    T.diario();
    const meio = overall(j);
    expect(meio).toBeGreaterThanOrEqual(antes);
    T.aposJogo(new Map(), new Map([[j.id, 8]]));
    const f1 = j.aprendizado!.feito;
    expect(f1).toBeGreaterThan(3 / dias);
    for (let i = 0; i < dias && j.aprendizado; i++) {
      T.diario();
    }
    expect(j.aprendizado).toBeUndefined();
    expect(overall(j) - antes).toBeGreaterThanOrEqual(1);
    expect(overall(j) - antes).toBeLessThanOrEqual(2);
    expect(
      Object.keys(fisico).some(
        (a) => (j.atr as Record<string, number>)[a] > (fisico as Record<string, number>)[a] + 1.2,
      ),
    ).toBe(true);
    expect(T.reforco(j).dias).toBeGreaterThanOrEqual(dias);
    j.reforcos!.n = 9;
    expect(T.comecar(j.id, { foco }).ok).toBe(false);
    expect(T.curva(j).at(-1)![1]).toBeGreaterThan(T.curva(j)[0][1]);
  });
});

describe('plano da semana', () => {
  it('descansar devolve energia e tira ritmo; treino forte faz o contrário; jogar dá ritmo', () => {
    const roda = (p: 'energia' | 'ritmo') => {
      const jogo = novo(),
        l = jogo.elenco(jogo.estado.gestor.clubeId!);
      for (const j of l) {
        j.condicao = 50;
        j.lesaoDias = 0;
      }
      jogo.treino.mudarPlano(p);
      for (let i = 0; i < 3; i++) {
        jogo.treino.diario();
      }
      return { d: jogo.treino.descanso, r: jogo.treino.ritmo(l[0]), jogo, j: l[0] };
    };
    const a = roda('energia');
    const b = roda('ritmo');
    expect(a.d).toBeGreaterThan(b.d);
    expect(a.r).toBeLessThan(70);
    expect(b.r).toBeGreaterThan(70);
    a.jogo.treino.jogou(a.j, 90);
    expect(a.jogo.treino.ritmo(a.j)).toBeGreaterThan(a.r + 6);
    expect(efeitoDoRitmo(undefined)).toBe(0);
    expect(efeitoDoRitmo(100)).toBeGreaterThan(efeitoDoRitmo(40));
  });
});

describe('conversa de contrato', () => {
  it('fecha pela metade, volta com a mesma paciência e some depois de alguns dias', () => {
    const jogo = novo();
    const j = jogo.elenco(jogo.estado.gestor.clubeId!)[3];
    const c = new ConversaContrato(jogo, j, 'renovacao');
    c.oferecerPapel(c.esperado());
    c.oferecerAnos(5);
    const f = c.foto();
    guardarConversa(jogo, 'renovacao:' + j.id, {
      msgs: [{ de: 'eu', texto: 'oi' }],
      mesa: f,
      campos: { salario: 1000 },
    });
    const g = conversaGuardada(jogo, 'renovacao:' + j.id)!;
    const d = new ConversaContrato(jogo, j, 'renovacao');
    d.continuar(g.mesa!);
    expect(d.foto()).toEqual(f);
    expect(g.msgs).toHaveLength(1);
    expect(conversaGuardada(jogo, 'renovacao:' + j.id, 'outra')).toBeNull();
    guardarConversa(jogo, 'x', { msgs: [], campos: {} });
    jogo.estado.dia += 60;
    expect(conversaGuardada(jogo, 'x')).toBeNull();
  });
});

describe('renovação com pé no chão', () => {
  it('pede um aumento sobre o que ganha, soma os anos e pode ficar sem multa', () => {
    const jogo = novo(),
      l = jogo.elenco(jogo.estado.gestor.clubeId!);
    for (const j of l) {
      expect(jogo.demandaRenovacao(j) / j.contrato!.salario, j.nome).toBeLessThanOrEqual(1.5);
    }
    const j = l[2],
      fim = j.contrato!.fim;
    jogo.clubeDoGestor()!.financas.limiteFolha *= 4;
    expect(jogo.fimDaRenovacao(j, 1)).toBe(fim + 1);
    jogo.estado.ameacaMulta = {
      jogadorId: j.id,
      clubeId: jogo.ligas()[0].clubes[0],
      valor: 1e6,
      dia: jogo.estado.dia + 4,
    };
    const r = jogo.renovar(
      j.id,
      jogo.demandaRenovacao(j) * 1.2,
      1,
      { mult: 0, salario: 1.08 },
      'rodizio',
    );
    expect(r.ok, r.motivo).toBe(true);
    expect(j.contrato!.fim).toBe(fim + 1);
    expect(j.semMulta).toBe(true);
    expect(jogo.estado.ameacaMulta).toBeUndefined();
  });

  it('ele diz quanto pede, cede a cada oferta melhor e só se irrita com oferta repetida', () => {
    const jogo = novo();
    const j = jogo.elenco(jogo.estado.gestor.clubeId!)[4];
    const c = new ConversaContrato(jogo, j, 'renovacao');
    jogo.clubeDoGestor()!.financas.limiteFolha *= 4;
    c.oferecerPapel(c.esperado());
    for (const n of [2, 3, 1, 4, 5]) {
      if (c.etapa === 'anos') c.oferecerAnos(n);
    }
    const pede = c.pedido();
    const humor = c.humor;
    const o = j.contrato!.salario * 0.75;
    expect(c.oferecerSalario(o, 0).ok).toBe(false);
    expect(c.humor).toBe(humor);
    expect(c.pedido()).toBeLessThanOrEqual(pede);
    c.oferecerSalario(o, 0);
    expect(c.humor).toBeLessThan(humor);
    expect(c.oferecerSalario(c.pedido(), 0).ok).toBe(true);
  });
});

describe('pedidos da diretoria', () => {
  const pedido = (jogo: Jogo): PedidoDiretoria => {
    const p = {
      id: 'p1',
      modeloId: 'x',
      tipo: 'contratar',
      titulo: 'T',
      texto: 't',
      alvo: 1,
      base: 0,
      pos: 'MEI',
      obrigatorio: true,
      recompensa: 5,
      penalidade: 8,
      criado: jogo.estado.dia,
      prazo: jogo.estado.dia + 9,
      status: 'aberto',
    } as unknown as PedidoDiretoria;
    jogo.estado.pedidos = [p];
    return p;
  };

  it('contratar quem ele pediu conclui na hora', () => {
    const jogo = novo();
    const p = pedido(jogo);
    const meu = jogo.clubeDoGestor()!;
    const x = Object.values(jogo.estado.jogadores).find(
      (j) => j.clubeId && j.clubeId !== meu.id && j.posicao === 'MEI',
    )!;
    const conf = jogo.estado.gestor.confianca;
    jogo.mercado.transferir(x, jogo.clube(x.clubeId!), meu, 0, {
      salario: 1000,
      fim: jogo.estado.temporada + 1,
    });
    expect(p.status).toBe('cumprido');
    expect(jogo.estado.gestor.confianca).toBeGreaterThanOrEqual(conf);
    expect(jogo.estado.caixa.at(-1)!.titulo).toContain('Pedido cumprido');
  });

  it('sem cobrança, falhar não custa nada', () => {
    const jogo = novo(),
      p = pedido(jogo);
    jogo.diretoria.mudarCobranca('bonus');
    const conf = jogo.estado.gestor.confianca;
    jogo.estado.dia = p.prazo;
    jogo.diretoria.diario();
    expect(p.status).toBe('falhou');
    expect(jogo.estado.gestor.confianca).toBe(conf);
    pedido(jogo);
    jogo.diretoria.mudarCobranca('desligado');
    expect(jogo.diretoria.abertos()).toHaveLength(0);
  });
});

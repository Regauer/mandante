import { describe, expect, it } from 'vitest';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { overall } from '../nucleo/entidades/overall';
import { folhaSalarial } from '../nucleo/gerador/universo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { diaDe } from '../nucleo/tempo/datas';
import { chamaAtencao, pedeResposta, secaoDaMensagem } from './conselhos';
import { CARGOS } from './comissao';
import { Jogo } from './jogo';

const novo = (modo = 2, semente = 11) => {
  const j = Jogo.novo(
    universo as unknown as PacoteUniverso,
    semente,
    'T',
    modos[modo] as unknown as ModoJogo,
  );
  j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[6]);
  return j;
};

const jogo = novo();
const meu = () => jogo.clubeDoGestor()!;
const elenco = () => jogo.elenco(meu().id);

describe('dirigente', () => {
  it('ninguém joga com menos de três dias de descanso no próprio país', () => {
    const dias = new Map<string, number[]>();
    const br = jogo.estado.partidas.filter((p) => jogo.paisDo(p.mandanteId) === 'BRA');
    for (const p of br) {
      for (const c of [p.mandanteId, p.visitanteId]) {
        (dias.get(c) ?? dias.set(c, []).get(c)!).push(p.dia);
      }
    }
    let curtos = 0,
      total = 0;
    for (const l of dias.values()) {
      l.sort((a, b) => a - b);
      for (let i = 1; i < l.length; i++) {
        total++;
        if (l[i] - l[i - 1] < 3) curtos++;
      }
    }
    expect(curtos / total).toBeLessThan(0.005);
  });

  it('fora do modo realista ninguém começa devendo, e o caixa segue o tamanho do clube', () => {
    const cs = Object.values(jogo.estado.clubes);
    expect(cs.every((c) => !(c.financas.dividas ?? []).length)).toBe(true);
    const l = jogo
      .ligas()
      .find((c) => c.id === 'nac-a')!
      .clubes.map((id) => jogo.clube(id))
      .sort((a, b) => b.reputacao - a.reputacao);
    const media = (x: typeof l) => x.reduce((s, c) => s + jogo.mercado.podeGastar(c), 0) / x.length;
    expect(media(l.slice(0, 6))).toBeGreaterThan(media(l.slice(-6)) * 1.3);
    expect(
      Object.values(novo(3).estado.clubes).some((c) => (c.financas.dividas ?? []).length),
    ).toBe(true);
  });

  it('dividir o dinheiro conserva o bolo e o aporte vira verba inteira', () => {
    const d = jogo.gestao.divisao();
    const alvo = Math.round((d.limite + d.maximo) / 2000) * 1000;
    expect(jogo.gestao.dividir(alvo).ok).toBe(true);
    const n = jogo.gestao.divisao();
    expect(n.limite).toBe(alvo);
    expect(Math.abs(n.verba + (n.limite - d.limite) * d.meses - d.verba)).toBeLessThan(2000);
    const antes = jogo.verbaRestante();
    const limite = meu().financas.limiteFolha;
    jogo.injetarDinheiro(meu().id, 10e6);
    expect(jogo.verbaRestante() - antes).toBe(10e6);
    expect(meu().financas.limiteFolha).toBeGreaterThan(limite);
  });

  it('comissão contratada melhora o time e acompanha o gestor', () => {
    const c = CARGOS[0].id,
      l = jogo.comissao.candidatos(c);
    expect(l.length).toBeGreaterThan(0);
    meu().financas.saldo += 5e6;
    expect(jogo.comissao.contratar(c, l[0].semente).ok).toBe(true);
    expect(jogo.comissao.membro(c).nome).toBe(l[0].nome);
    expect(jogo.comissao.custoMensal()).toBeGreaterThan(0);
    const outro = jogo.ligas().find((x) => x.id === 'nac-a')!.clubes[2];
    jogo.escolherClube(outro);
    expect(jogo.comissao.membro(c).nome).toBe(l[0].nome);
  });

  it('jogador bloqueado sai da lista de venda e não recebe oferta', () => {
    const j = elenco()[0],
      m = jogo.mercado;
    m.alternarAVenda(j.id);
    m.alternarBloqueio(j.id);
    expect(m.aVenda(j.id)).toBe(false);
    expect(m.bloqueado(j.id)).toBe(true);
    m.alternarAVenda(j.id);
    expect(m.bloqueado(j.id)).toBe(false);
    m.alternarAVenda(j.id);
  });

  it('cada clube compra na sua realidade', () => {
    const l = Object.values(jogo.estado.clubes).sort((a, b) => a.reputacao - b.reputacao);
    expect(jogo.mercado.tetoDoClube(l[0].id)).toBeLessThan(
      jogo.mercado.tetoDoClube(l.at(-1)!.id) - 15,
    );
  });

  it('pré-contrato só no último semestre, chega de graça na virada', () => {
    const e = jogo.estado;
    const hoje = e.dia;
    const j = Object.values(e.jogadores).find(
      (x) =>
        x.clubeId &&
        x.clubeId !== meu().id &&
        jogo.paisDo(x.clubeId) === 'BRA' &&
        x.contrato &&
        !x.emprestimo &&
        overall(x) < 66,
    )!;
    j.contrato!.fim = e.temporada;
    expect(jogo.pre.livreParaAssinar(j)).toBe(false);
    e.dia = diaDe(e.temporada, 8, 1);
    expect(jogo.pre.livreParaAssinar(j)).toBe(true);
    const p = jogo.mercado.pedida(j);
    meu().financas.limiteFolha = folhaSalarial(elenco()) + p.salario * 4;
    const r = jogo.pre.assinar(j.id, p.salario * 1.2, 3, 'rodizio', p.luvas);
    expect(r.ok, r.motivo).toBe(true);
    expect(jogo.pre.livreParaAssinar(j)).toBe(false);
    const antigo = j.clubeId;
    expect(antigo).not.toBe(meu().id);
    e.temporada++;
    jogo.pre.virada();
    expect(j.clubeId).toBe(meu().id);
    e.temporada--;
    e.dia = hoje;
  });

  it('insatisfeito conversa, pede para sair e só então vai para a lista: nunca some sozinho', () => {
    const e = jogo.estado;
    const j = [...elenco()].filter((x) => !x.emprestimo).sort((a, b) => overall(b) - overall(a))[1];
    const passos: (number | undefined)[] = [];
    delete e.vestiario;
    for (let i = 0; i < 9; i++) {
      for (const x of elenco()) {
        x.moral = x === j ? 10 : 80;
      }
      ((e.vestiario as { n: number } | undefined) ?? { n: 0 }).n = 0;
      e.dia += 31;
      jogo.vestiario.mensal();
      passos.push(j.insatisfeito?.passo);
    }
    expect([...new Set(passos)]).toEqual([1, 2, 3]);
    expect(jogo.mercado.aVenda(j.id)).toBe(true);
    expect(j.clubeId).toBe(meu().id);
    const m = e.caixa.find(
      (x) => x.acao?.tipo === 'evento' && x.acao.eventoId === 'insatisfeito-1',
    )!;
    expect(jogo.vivencia.opcoes('insatisfeito-1', j.id)).toHaveLength(3);
    jogo.vivencia.responder(m.id, 0);
    expect(j.promessa?.papel).toBe('titular');
  });

  it('central de notificações: pedido da diretoria não fica cobrando resposta', () => {
    const m = {
      id: 'x',
      dia: 5,
      tipo: 'diretoria' as const,
      titulo: 'Pedido: vender',
      texto: '',
      lida: true,
      importante: true,
      acao: { tipo: 'pedidoDiretoria' as const, pedidoId: 'p' },
    };
    expect(pedeResposta(m)).toBe(false);
    expect(chamaAtencao(m, 6)).toBe(false);
    expect(secaoDaMensagem(m)).toBe('clube');
    expect(secaoDaMensagem({ ...m, acao: { tipo: 'propostaRecebida', propostaId: 'q' } })).toBe(
      'negocios',
    );
  });

  it('declarar interesse por seleção tem limite e muda o alcance do convite', () => {
    const C = jogo.selecoes.carreira;
    const l = jogo.selecoes.ranking().map((x) => x.id);
    for (const id of l.slice(0, 5)) {
      C.alternarInteresse(id);
    }
    expect(C.interesse).toHaveLength(C.maxInteresse);
    C.alternarInteresse(l[0]);
    expect(C.interesse).not.toContain(l[0]);
    expect(C.alcance(l[0])).toBe('acima');
    expect(C.alcance(l.at(-1)!)).toBe('possivel');
  });
});

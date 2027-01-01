/** Vestiário: quem está infeliz conversa, depois pede para sair e, em último caso, passa a ouvir propostas. Sempre com tempo para você reagir. */
import regras from '../../dados/vestiario.json';
import { clamp } from '../nucleo/aleatoriedade/rng';
import type { Jogador } from '../nucleo/entidades/tipos';
import { overall } from '../nucleo/entidades/overall';
import { dinheiro, type Jogo } from './jogo';
import { papel } from './negocios';

/** Assinou para ser reserva, ou como aposta: não reclama do banco. */
export const aceitaBanco = (j: Jogador) => !!j.promessa && papel(j.promessa.papel).jogos < 0.2;

export class Vestiario {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }

  mensal() {
    const meu = this.jogo.clubeDoGestor(), hoje = this.e.dia; if (!meu || this.e.modo.simplificado) return;
    const elenco = this.jogo.elenco(meu.id).filter((j) => !j.emprestimo), jogos = Math.max(0, ...elenco.map((j) => j.temporada.jogos));
    for (const j of elenco) {
      if (j.insatisfeito && j.moral >= regras.moralCurada) delete j.insatisfeito;
      // só quem é importante estranha o banco, e lesão não conta
      if (!aceitaBanco(j) && jogos >= regras.minimoJogos && j.lesaoDias <= 0 && this.jogo.mercado.importancia(j) >= 1 && this.jogo.idade(j) >= 21 && j.temporada.jogos < jogos * regras.poucosMinutos) j.moral = clamp(j.moral - regras.quedaPorBanco, 0, 100);
    }
    const st = (this.e.vestiario ??= { ultima: -999, temporada: this.e.temporada, n: 0 }); if (st.temporada !== this.e.temporada) { st.temporada = this.e.temporada; st.n = 0; }
    if (hoje - st.ultima < regras.respiro || st.n >= regras.maxPorTemporada) return;
    const j = elenco.filter((x) => x.moral < regras.moralBaixa && this.jogo.mercado.importancia(x) >= 0 && hoje - (x.insatisfeito?.dia ?? -999) >= regras.entrePassos && (x.insatisfeito?.passo ?? 0) < 3 && !this.jogo.pre.de(x.id)).sort((a, b) => (b.insatisfeito?.passo ?? 0) - (a.insatisfeito?.passo ?? 0) || a.moral - b.moral)[0];
    if (!j) { this.pedirAumento(elenco, st); return; } st.ultima = hoje; st.n++; const passo = (j.insatisfeito?.passo ?? 0) + 1; j.insatisfeito = { passo, dia: hoje };
    if (passo === 3) { this.ouvirPropostas(j); this.jogo.mensagem('jogador', `${j.apelido} não vê mais volta`, `${j.nome} esperou, conversou e decidiu: quer jogar em outro clube. O nome dele foi para a lista de saída, mas quem escolhe a proposta e o preço é você.`, true, j.id); return; }
    const cobra = !aceitaBanco(j);
    const motivo = (j.promessa && cobra && j.temporada.jogos < jogos * 0.5 && passo > 1 ? regras.motivos.promessa : cobra && jogos >= regras.minimoJogos && j.temporada.jogos < jogos * 0.5 ? regras.motivos.banco : regras.motivos.geral).replace('{n}', `${j.temporada.jogos}`).replace('{t}', `${jogos}`);
    this.jogo.vivencia.conversar(`insatisfeito-${passo}`, j, motivo);
  }
  /** Quem cresceu e ficou barato pede aumento. Um por vez, o mais defasado, e cada um só depois de mais de um ano do último pedido ou da última renovação. */
  private pedirAumento(elenco: Jogador[], st: { ultima: number; n: number }) {
    const V = regras.valorizado, meu = this.jogo.clubeDoGestor()!, geral = (j: Jogador) => Math.round(overall(j)), base = (j: Jogador) => j.pediuAumento?.geral ?? j.ovrTemporada ?? geral(j);
    const l = elenco.filter((j) => j.contrato && j.contrato.fim > this.e.temporada && (!j.pediuAumento || this.e.dia - (j.pediuAumento.dia ?? -9999) >= V.diasEntre && j.pediuAumento.temporada !== this.e.temporada) && this.e.dia - (j.renovou ?? -9999) >= V.diasDeContrato && j.temporada.jogos >= V.minimoJogos && geral(j) - base(j) >= V.evoluiu).map((j) => ({ j, r: j.contrato!.salario / Math.max(1, this.jogo.demandaSalarial(j, meu)) })).filter((x) => x.r < V.defasado).sort((a, b) => a.r - b.r)[0]; if (!l) return;
    const j = l.j, antes = base(j); st.ultima = this.e.dia; st.n++; j.pediuAumento = { temporada: this.e.temporada, geral: geral(j), dia: this.e.dia };
    this.jogo.vivencia.conversar('valorizado', j, `Evoluí de ${antes} para ${geral(j)} e meu salário ficou para trás. Hoje ganho ${dinheiro(j.contrato!.salario)} por mês. Acho justo ${dinheiro(this.jogo.demandaRenovacao(j))}.`);
  }
  aumentarParaJusto(j: Jogador) { if (j.contrato) j.contrato.salario = Math.max(j.contrato.salario, this.jogo.demandaRenovacao(j)); }
  ouvirPropostas(j: Jogador) { if (!this.jogo.mercado.aVenda(j.id)) this.jogo.mercado.alternarAVenda(j.id); }
  aumentar(j: Jogador) { if (j.contrato) j.contrato.salario = Math.round((j.contrato.salario * (1 + regras.aumento)) / 500) * 500; }
}
export const CONVERSAS = regras.conversas;

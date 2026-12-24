/** Gestão do dinheiro pelo diretor: um só bolo, dividido entre contratações e salários, e o bônus de quem mantém as contas em ordem. */
import regras from '../../dados/gestao.json';
import { clamp } from '../nucleo/aleatoriedade/rng';
import { folhaSalarial, receitaMensalBase } from '../nucleo/gerador/universo';
import { dinheiro, type Jogo } from './jogo';

export interface Divisao {
  folha: number;
  limite: number;
  verba: number;
  minimo: number;
  maximo: number;
  meses: number;
}

export class Gestao {
  constructor(private jogo: Jogo) {}

  private get receita() {
    const c = this.jogo.clubeDoGestor()!;
    return receitaMensalBase(c, this.jogo.estado.competicoes[c.divisaoId]);
  }

  /** Situação do bolo: o limite de salários vai da folha de hoje até onde a verba deixar. */
  divisao(): Divisao {
    const c = this.jogo.clubeDoGestor()!;
    const folha = folhaSalarial(this.jogo.elenco(c.id));
    const limite = c.financas.limiteFolha;
    const verba = Math.max(0, this.jogo.verbaRestante());
    const meses = Math.max(regras.mesesMinimos, Math.round(this.jogo.mesesRestantesTemporada()));
    const cem = (v: number) => Math.round(v / 1000) * 1000;
    return {
      folha,
      limite,
      verba,
      meses,
      minimo: Math.min(limite, cem(folha)),
      maximo: cem(
        limite + Math.min((verba * regras.parteDaVerba) / meses, limite * regras.aumentoMaximo),
      ),
    };
  }

  /** Verba que sobra se o limite de salários for `limite`: cada real por mês custa os meses que faltam. */
  verbaCom(limite: number, d = this.divisao()): number {
    return Math.max(0, Math.round((d.verba - (limite - d.limite) * d.meses) / 1000) * 1000);
  }

  dividir(limite: number): { ok: boolean; motivo: string } {
    const c = this.jogo.clubeDoGestor();
    if (!c) return { ok: false, motivo: 'Você não está em nenhum clube.' };
    const d = this.divisao();
    const novo = clamp(Math.round(limite / 1000) * 1000, d.minimo, d.maximo);
    const verba = this.verbaCom(novo, d);
    this.jogo.orcamento().verba += verba - d.verba;
    c.financas.limiteFolha = novo;
    return {
      ok: true,
      motivo: `Pronto: ${dinheiro(verba)} para contratar e até ${dinheiro(novo)} por mês em salários.`,
    };
  }

  // contas em ordem
  checagem(): { id: string; texto: string; ok: boolean }[] {
    const c = this.jogo.clubeDoGestor()!;
    const d = this.divisao();
    const f = c.financas;
    const soma = (x: Record<string, number>) => Object.values(x).reduce((s, v) => s + v, 0);
    return [
      { id: 'caixa', texto: 'Caixa no azul', ok: f.saldo >= 0 },
      {
        id: 'folha',
        texto: 'Folha com folga no limite',
        ok: d.folha <= d.limite * regras.folhaFolgada,
      },
      {
        id: 'parcelas',
        texto: 'Nenhuma parcela atrasada',
        ok: !(f.dividas ?? []).some((x) => (x.atrasos ?? 0) > 0),
      },
      {
        id: 'resultado',
        texto: 'Mais dinheiro entrando do que saindo',
        ok: soma(f.receitasTemporada) >= soma(f.despesasTemporada),
      },
    ];
  }

  meses() {
    return this.jogo.estado.gestor.contasEmDia ?? 0;
  }

  readonly alvo = regras.mesesParaBonus;

  bonus() {
    return Math.round((this.receita * regras.bonusEmReceitas) / 10000) * 10000;
  }

  mensal() {
    const c = this.jogo.clubeDoGestor(),
      g = this.jogo.estado.gestor;
    if (!c) return;
    if (this.checagem().filter((x) => x.ok).length < 3) {
      g.contasEmDia = 0;
      return;
    }
    g.contasEmDia = (g.contasEmDia ?? 0) + 1;
    if (g.contasEmDia < regras.mesesParaBonus) return;
    g.contasEmDia = 0;
    const v = this.bonus();
    this.jogo.lancar(c, 'Bônus de boa gestão', v);
    this.jogo.orcamento().verba += v;
    this.jogo.mudarConfianca(regras.confianca);
    this.jogo.conquistas.recentes.push({
      id: `gestao-${this.jogo.estado.dia}`,
      nome: 'Contas em ordem',
      descricao: `Três meses de boa gestão renderam ${dinheiro(v)} a mais para contratar.`,
      nivel: 'prata',
    });
  }
}

/** Comissão técnica por estrelas: seis cargos que o gestor monta aos poucos e leva junto quando muda de clube. */
import regras from '../../dados/comissao.json';
import pessoas from '../../dados/pessoas.json';
import { clamp, hashString } from '../nucleo/aleatoriedade/rng';
import type { Membro } from '../nucleo/entidades/tipos';
import { dinheiro, type Jogo } from './jogo';

export type CargoId = 'auxiliar' | 'fundamentos' | 'jovens' | 'preparador' | 'medico' | 'diretor';

export const CARGOS = regras.cargos as {
  id: CargoId;
  nome: string;
  faz: string;
  efeito: string;
  porEstrela: number;
}[];

export interface Candidato extends Membro {
  salario: number;
  luvas: number;
}

export class Comissao {
  constructor(private jogo: Jogo) {}
  private get g() {
    return this.jogo.estado.gestor;
  }

  salario(estrelas: number) {
    return regras.salarios[estrelas - 1];
  }

  private criar(chave: string, estrelas: number): Membro {
    const p = this.jogo.pacote;
    const h = hashString(chave);
    const feminino = h % 5 === 0;
    const primeiros = feminino ? pessoas.nomesFemininos : p.nomes;
    return {
      nome: `${primeiros[h % primeiros.length]} ${p.sobrenomes[(h >>> 8) % p.sobrenomes.length]}`,
      semente: chave,
      idade: 29 + ((h >>> 5) % 34),
      feminino,
      estrelas,
    };
  }

  /** Quem ocupa o cargo. Sem contratação sua, é alguém da casa, no nível do clube. */
  membro(id: CargoId): Membro {
    const c = this.g.comissao?.[id];
    if (c) return c;
    const clube = this.jogo.clubeDoGestor();
    const casa = clube ? 1 + (clube.reputacao >= 62 ? 1 : 0) + (clube.reputacao >= 80 ? 1 : 0) : 1;
    return { ...this.criar(`casa:${clube?.id}:${id}`, casa), daCasa: true };
  }

  /** Ganho do cargo em relação a uma estrela só (0 = nenhum). */
  ganho(id: CargoId): number {
    return this.g.clubeId
      ? (this.membro(id).estrelas - 1) * CARGOS.find((c) => c.id === id)!.porEstrela
      : 0;
  }

  textoEfeito(id: CargoId, estrelas: number): string {
    const c = CARGOS.find((x) => x.id === id)!;
    const n = Math.round((estrelas - 1) * c.porEstrela * 100);
    return n ? c.efeito.replace('{n}', `${n}`) : 'Sem bônus';
  }

  private get mes() {
    return Math.floor(this.jogo.estado.dia / regras.diasParaTrocar);
  }

  /** Três nomes por cargo; a lista muda todo mês. */
  candidatos(id: CargoId): Candidato[] {
    const clube = this.jogo.clubeDoGestor();
    if (!clube) return [];
    const fama = Math.max(clube.reputacao, this.g.reputacao);
    const teto = Math.min(
      5,
      regras.teto.base + regras.teto.reputacao.filter((r) => fama >= r).length,
    );
    return Array.from({ length: regras.candidatos }, (_, i) => {
      const chave = `cand:${id}:${this.mes}:${i}:${this.jogo.estado.semente}`;
      const h = hashString(chave);
      const surpresa = i === 0 && (h % 100) / 100 < regras.chanceSurpresa;
      const estrelas = clamp(surpresa ? 5 : teto - i - ((h >>> 7) % 3 === 0 ? 1 : 0), 1, 5);
      return {
        ...this.criar(chave, estrelas),
        salario: this.salario(estrelas),
        luvas: this.salario(estrelas) * regras.luvas,
      };
    })
      .filter((c) => c.nome !== this.g.comissao?.[id]?.nome)
      .sort((a, b) => b.estrelas - a.estrelas);
  }

  contratar(id: CargoId, semente: string): { ok: boolean; motivo: string } {
    const clube = this.jogo.clubeDoGestor();
    const c = this.candidatos(id).find((x) => x.semente === semente);
    if (!clube || !c) return { ok: false, motivo: 'Esse nome não está mais disponível.' };
    if (clube.financas.saldo < c.luvas) {
      return {
        ok: false,
        motivo: `Faltam ${dinheiro(c.luvas - clube.financas.saldo)} em caixa para as luvas.`,
      };
    }
    this.jogo.lancar(clube, 'Comissão técnica', -c.luvas);
    const { salario, luvas, ...m } = c;
    void luvas;
    this.g.comissao = { ...this.g.comissao, [id]: m };
    return {
      ok: true,
      motivo: `${c.nome} assume como ${CARGOS.find((x) => x.id === id)!.nome.toLowerCase()} por ${dinheiro(
        salario,
      )} por mês.`,
    };
  }

  custoMensal(): number {
    return Object.values(this.g.comissao ?? {}).reduce((s, m) => s + this.salario(m.estrelas), 0);
  }

  mensal() {
    const c = this.jogo.clubeDoGestor(),
      v = this.custoMensal();
    if (c && v) this.jogo.lancar(c, 'Comissão técnica', -v);
  }
}

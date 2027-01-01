/** Comissão técnica por estrelas: seis cargos que o gestor monta aos poucos e leva junto quando muda de clube. */
import regras from '../../dados/comissao.json';
import pessoas from '../../dados/pessoas.json';
import { clamp, hashString } from '../nucleo/aleatoriedade/rng';
import type { EstiloDeJogo, Membro } from '../nucleo/entidades/tipos';
import { dinheiro, type Jogo } from './jogo';

export type CargoId = 'auxiliar' | 'fundamentos' | 'jovens' | 'preparador' | 'medico' | 'diretor';
export const CARGOS = regras.cargos as { id: CargoId; nome: string; faz: string; efeito: string; porEstrela: number }[];
export interface Candidato extends Membro { salario: number; luvas: number }
export const ESCOLAS = regras.escolas as Record<EstiloDeJogo, string>;
const LISTA_ESCOLAS = Object.keys(regras.escolas) as EstiloDeJogo[];
const cargoDe = (id: CargoId) => CARGOS.find((c) => c.id === id)!;

export class Comissao {
  constructor(private jogo: Jogo) {}
  private get g() { return this.jogo.estado.gestor; }
  salario(estrelas: number) { return regras.salarios[estrelas - 1]; }

  private criar(chave: string, estrelas: number): Membro {
    const p = this.jogo.pacote, h = hashString(chave), feminino = h % 5 === 0, primeiros = feminino ? pessoas.nomesFemininos : p.nomes, idade = 29 + ((h >>> 5) % 34);
    // gente mais nova pode crescer uma ou duas estrelas trabalhando com você
    const cresce = idade <= regras.evolucao.idade - 4 && (hashString(`${chave}:ate`) % 100) / 100 < regras.evolucao.margem ? 1 + (hashString(`${chave}:dois`) % 4 === 0 ? 1 : 0) : 0;
    return { nome: `${primeiros[h % primeiros.length]} ${p.sobrenomes[(h >>> 8) % p.sobrenomes.length]}`, semente: chave, idade, feminino, estrelas, escola: LISTA_ESCOLAS[hashString(`${chave}:escola`) % LISTA_ESCOLAS.length], ate: Math.min(5, estrelas + cresce) };
  }
  /** Quem ocupa o cargo. Sem contratação sua, é alguém da casa, no nível do clube. */
  membro(id: CargoId): Membro {
    const c = this.g.comissao?.[id]; if (c) return c; const clube = this.jogo.clubeDoGestor(), casa = clube ? 1 + (clube.reputacao >= 68 ? 1 : 0) : 1;
    return { ...this.criar(`casa:${clube?.id}:${id}`, casa), daCasa: true };
  }
  /** De 0,5 (acabou de chegar) a 1 (já conhece o grupo). A equipe da casa já está adaptada. */
  adaptacao(m: Membro): number { const A = regras.adaptacao; return m.daCasa || m.desde === undefined ? 1 : Math.min(1, A.comeco + (1 - A.comeco) * ((this.jogo.estado.dia - m.desde) / (A.meses * 30))); }
  /** A escola da pessoa é o modo de jogo que o time usa hoje. */
  combina(m: Membro): boolean { return !m.daCasa && !!m.escola && m.escola === (this.jogo.clubeDoGestor()?.tatica.estilo ?? 'equilibrado'); }
  /** Efeito desta pessoa no cargo, hoje: estrelas, adaptação e escola. 0 = nenhum. */
  efeito(id: CargoId, m: Membro, completo = false): number { return (m.estrelas - 1) * cargoDe(id).porEstrela * (completo ? 1 : this.adaptacao(m)) * (this.combina(m) ? 1 + regras.combina : 1); }
  /** Ganho do cargo em relação a uma estrela só (0 = nenhum). */
  ganho(id: CargoId): number { return this.g.clubeId ? this.efeito(id, this.membro(id)) : 0; }
  textoEfeito(id: CargoId, m: Membro, completo = false): string { const n = Math.round(this.efeito(id, m, completo) * 100); return n ? cargoDe(id).efeito.replace('{n}', `${n}`) : 'Sem bônus'; }

  private get mes() { return Math.floor(this.jogo.estado.dia / regras.diasParaTrocar); }
  /** Fama que atrai gente: o clube pesa mais, e a sua carreira também conta. */
  fama(): number { const c = this.jogo.clubeDoGestor(); return Math.round((c?.reputacao ?? 0) * regras.fama.clube + this.g.reputacao * regras.fama.gestor); }
  /** Melhor nível que se interessa por trabalhar com você hoje. */
  teto(): number { const f = this.fama(); return Math.min(5, regras.teto.base + regras.teto.reputacao.filter((r) => f >= r).length); }
  /** Fama que falta para atrair uma estrela a mais, ou null se já vêm todas. */
  proximoTeto(): { estrelas: number; fama: number } | null { const f = this.fama(), r = regras.teto.reputacao.find((x) => x > f); return r ? { estrelas: this.teto() + 1, fama: r } : null; }
  /** Quantos dias faltam para poder contratar outra pessoa. */
  espera(): number { return this.g.comissaoDia === undefined ? 0 : Math.max(0, this.g.comissaoDia + regras.diasEntreContratacoes - this.jogo.estado.dia); }
  /** Quatro nomes por cargo; a lista muda todo mês. */
  candidatos(id: CargoId): Candidato[] {
    if (!this.jogo.clubeDoGestor()) return []; const teto = this.teto();
    return Array.from({ length: regras.candidatos }, (_, i) => { const chave = `cand:${id}:${this.mes}:${i}:${this.jogo.estado.semente}`, h = hashString(chave), surpresa = i === 0 && (h % 100) / 100 < regras.chanceSurpresa, estrelas = clamp(surpresa ? teto + ((h % 100) / 100 < regras.chanceCraque ? 2 : 1) : teto - ((i + 1) >> 1) - ((h >>> 7) % 3 === 0 ? 1 : 0), 1, 5); return { ...this.criar(chave, estrelas), salario: this.salario(estrelas), luvas: this.salario(estrelas) * regras.luvas }; }).filter((c) => c.nome !== this.g.comissao?.[id]?.nome).sort((a, b) => b.estrelas - a.estrelas);
  }
  contratar(id: CargoId, semente: string): { ok: boolean; motivo: string } {
    const clube = this.jogo.clubeDoGestor(), c = this.candidatos(id).find((x) => x.semente === semente); if (!clube || !c) return { ok: false, motivo: 'Esse nome não está mais disponível.' };
    const espera = this.espera(); if (espera) return { ok: false, motivo: `A equipe ainda recebe quem chegou por último. Dá para contratar de novo em ${espera} dia${espera > 1 ? 's' : ''}.` };
    if (clube.financas.saldo < c.luvas) return { ok: false, motivo: `Faltam ${dinheiro(c.luvas - clube.financas.saldo)} em caixa para as luvas.` };
    this.jogo.lancar(clube, 'Comissão técnica', -c.luvas); const { salario, luvas, ...m } = c; void luvas; this.g.comissao = { ...this.g.comissao, [id]: { ...m, desde: this.jogo.estado.dia } }; this.g.comissaoDia = this.jogo.estado.dia;
    return { ok: true, motivo: `${c.nome} assume como ${cargoDe(id).nome.toLowerCase()} por ${dinheiro(salario)} por mês. Em ${regras.adaptacao.meses} meses estará rendendo tudo.` };
  }
  custoMensal(): number { return Object.values(this.g.comissao ?? {}).reduce((s, m) => s + this.salario(m.estrelas), 0); }
  mensal() {
    const c = this.jogo.clubeDoGestor(), v = this.custoMensal(), hoje = this.jogo.estado.dia; if (c && v) this.jogo.lancar(c, 'Comissão técnica', -v);
    // de vez em quando alguém acima do que o clube costuma atrair quer vir: a comissão avisa
    if (c && !this.jogo.estado.modo.simplificado) for (const { id, nome } of CARGOS) { const x = this.candidatos(id)[0]; if (x && x.estrelas > this.teto() && x.estrelas > this.membro(id).estrelas) { this.jogo.mensagem('comissao', `${x.nome}, ${x.estrelas} estrelas, topa vir`, `${x.nome} aceita ser ${nome.toLowerCase()} no seu clube: ${dinheiro(x.salario)} por mês e ${dinheiro(x.luvas)} de luvas. Gente desse nível raramente aparece, e a oferta vale só neste mês.\nVeja em Clube, Comissão técnica.`, true); break; } }
    // com o tempo de casa, quem tem margem ganha estrela
    for (const [id, m] of Object.entries(this.g.comissao ?? {})) if (m.desde !== undefined && m.estrelas < (m.ate ?? m.estrelas) && hoje - (m.subiu ?? m.desde) >= regras.evolucao.meses * 30) {
      m.estrelas++; m.subiu = hoje; this.jogo.mensagem('comissao', `${m.nome} evoluiu: ${m.estrelas} estrelas`, `O trabalho como ${cargoDe(id as CargoId).nome.toLowerCase()} deu resultado. Agora o cargo rende ${this.textoEfeito(id as CargoId, m).toLowerCase()}, e o salário sobe para ${dinheiro(this.salario(m.estrelas))} por mês.`, false);
    }
  }
  /** Carreira de antes destas regras: as estrelas ficam no nível que a fama atrai, e todos já estão adaptados. */
  conferir() {
    for (const m of Object.values(this.g.comissao ?? {})) if (m.escola === undefined) { const teto = this.teto(); m.escola = LISTA_ESCOLAS[hashString(`${m.semente}:escola`) % LISTA_ESCOLAS.length]; m.ate = Math.max(teto, Math.min(5, m.estrelas)); m.estrelas = Math.min(m.estrelas, teto); m.desde = this.jogo.estado.dia - regras.adaptacao.meses * 30; }
  }
}

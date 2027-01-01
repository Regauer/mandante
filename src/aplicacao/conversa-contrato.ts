/** Conversa de contrato em etapas com o empresário: papel no time, anos e salário. Ele reage a cada resposta e perde a paciência. */
import regras from '../../dados/contrato.json';
import { hashString } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { ConversaGuardada, Jogador, MesaContrato, PapelId } from '../nucleo/entidades/tipos';
import { pacoteMensal } from '../nucleo/mercado/dificuldade';
import { dinheiro, type Jogo } from './jogo';
import { papel, PAPEIS } from './negocios';
import { falasDoAgente } from './vozes';

export type TipoContrato = 'compra' | 'livre' | 'renovacao' | 'pre';
export type EtapaContrato = 'papel' | 'anos' | 'salario' | 'fechado' | 'rompido';
export interface Resposta { ok: boolean; texto: string; aviso?: string }
/** Peso de cada papel: reserva fica entre a aposta e o rodízio. */
const PESO: Record<PapelId, number> = { aposta: 0, reserva: 0.5, rodizio: 1, titular: 2, estrela: 3 };
type Fala = keyof typeof regras.falas;

export class ConversaContrato {
  etapa: EtapaContrato = 'papel'; paciencia = regras.paciencia; anos = 0; funcao: PapelId = 'rodizio';
  private errosAnos = 0; private rodada = 0; private falas = 0;
  /** Quanto ele pede agora por mês, já com as luvas na conta, e a melhor oferta que ouviu. */
  private pede = 0; private melhor = 0;
  constructor(private jogo: Jogo, readonly j: Jogador, readonly tipo: TipoContrato, private multa: () => { mult: number; salario: number } | undefined = () => undefined) { if (this.frio > 0 || this.recente > 0) this.etapa = 'rompido'; }
  /** Renovou há pouco: dias que faltam para voltar à mesa. */
  private get recente(): number { return this.tipo === 'renovacao' ? this.jogo.esperaParaRenovar(this.j) : 0; }
  /** Onde a conversa está, para continuar depois. */
  foto(): MesaContrato { return { etapa: this.etapa, paciencia: this.paciencia, anos: this.anos, funcao: this.funcao, errosAnos: this.errosAnos, rodada: this.rodada, falas: this.falas, pede: this.pede, melhor: this.melhor }; }
  continuar(m: MesaContrato) { if (this.frio > 0) return; this.etapa = m.etapa as EtapaContrato; this.paciencia = m.paciencia; this.anos = m.anos; this.funcao = m.funcao; this.errosAnos = m.errosAnos; this.rodada = m.rodada; this.falas = m.falas; this.pede = m.pede ?? 0; this.melhor = m.melhor ?? 0; }

  /** Dias até ele voltar a conversar. Se um clube está para pagar a multa dele, a conversa reabre na hora. */
  private get frio(): number { return this.jogo.estado.ameacaMulta?.jogadorId === this.j.id ? 0 : Math.min(regras.esfria, (this.jogo.estado.conversasFrias?.[this.j.id] ?? 0) - this.jogo.estado.dia); }
  private diz(f: Fala, x: Record<string, string> = {}): string { const l = falasDoAgente(this.j.id, f) ?? regras.falas[f], t = l[(hashString(`${this.j.id}${f}`) + this.falas++) % l.length]; return Object.entries(x).reduce((s, [k, v]) => s.replace(`{${k}}`, v), t); }
  abrir(): string { return this.recente > 0 ? this.diz('assinouAgora', { n: `${this.recente}` }) : this.etapa === 'rompido' ? this.diz('frio', { n: `${this.frio}` }) : this.diz('papelAbre'); }

  /** Papel que ele acha que merece neste elenco. */
  esperado(): PapelId {
    const clube = this.jogo.clubeDoGestor()!, o = overall(this.j), l = this.jogo.elenco(clube.id).filter((x) => x.id !== this.j.id).map((x) => overall(x)).sort((a, b) => b - a);
    return o >= (l[1] ?? 0) ? 'estrela' : o >= (l[10] ?? 0) - 1 || this.querJogar(o, l) ? 'titular' : o >= (l[17] ?? 0) - 1 ? 'rodizio' : this.jogo.idade(this.j) >= 26 ? 'reserva' : 'aposta';
  }
  /** Quem já joga no clube dele, ou é novo e quer crescer, não troca de time para ficar no banco. */
  private querJogar(o: number, l: number[]): boolean { return (this.tipo === 'compra' || this.tipo === 'pre') && this.jogo.idade(this.j) <= 29 && o >= (l[15] ?? 0) - 1 && (this.jogo.mercado.importancia(this.j) >= 1 || this.j.pers.ambicao >= regras.ambicaoExige); }
  private perder(n = 1): boolean { this.paciencia -= n; if (this.paciencia > 0) return false; this.etapa = 'rompido'; (this.jogo.estado.conversasFrias ??= {})[this.j.id] = this.jogo.estado.dia + regras.esfria; return true; }

  oferecerPapel(p: PapelId): Resposta {
    const quer = this.esperado(), falta = PESO[quer] - PESO[p], exige = this.j.pers.ambicao >= regras.ambicaoExige;
    if (falta > 1 || (falta > 0 && exige)) { if (this.perder()) return { ok: false, texto: this.diz('fim') }; return { ok: false, texto: this.diz('papelNao', { papel: papel(quer).nome.toLowerCase() }) }; }
    this.funcao = p; this.etapa = 'anos'; return { ok: true, texto: `${this.diz(falta > 0 ? 'papelMenos' : falta < 0 ? 'papelDemais' : 'papelSim')} ${this.diz('anosAbre')}` };
  }
  private faixaAnos(): number[] { const i = this.jogo.idade(this.j), f = regras.anos.find((x) => i <= x.ate)!; return this.j.pers.ambicao >= regras.ambicaoExige ? f.ambicioso : f.comum; }
  /** Anos e salário que ele aceita com este papel, sem conversar: serve para renovar em grupo e para "fechar no que ele pede". */
  semDesgaste(p: PapelId): { anos: number; salario: number } | null {
    if (this.etapa === 'rompido') return null; const [a, b] = this.faixaAnos(), t = this.jogo.estado.temporada, falta = Math.max(0, (this.j.contrato?.fim ?? t) - t), max = this.tipo === 'renovacao' && falta > 0 ? Math.max(b, 3) + 1 - falta : b, anos = Math.min(b, Math.max(a, max)); if (anos > max && falta > 0) return null;
    const guarda = [this.funcao, this.anos] as const; this.funcao = p; this.anos = anos; const salario = this.pedido(); [this.funcao, this.anos] = guarda; return { anos, salario };
  }
  oferecerAnos(n: number): Resposta {
    const [a, b] = this.faixaAnos(), txt = (x: number) => `${x} ano${x > 1 ? 's' : ''}`;
    if (n < a || n > b) { this.errosAnos++; if (this.perder()) return { ok: false, texto: this.diz('fim') }; return { ok: false, texto: `${this.diz(n > b ? 'anosMuito' : 'anosPouco')}${this.errosAnos > 1 ? ` ${this.diz('anosDica', { faixa: a === b ? txt(a) : `de ${a} a ${txt(b)}` })}` : ''}` }; }
    // na renovação os anos somam ao que falta: o total também tem limite
    if (this.tipo === 'renovacao') { const j = this.j, t = this.jogo.estado.temporada, total = (j.contrato?.fim ?? t) + n - t; if (total > Math.max(b, 3) + 1 && (j.contrato?.fim ?? t) > t) { this.errosAnos++; if (this.perder()) return { ok: false, texto: this.diz('fim') }; return { ok: false, texto: this.diz('anosTotal') }; } }
    this.anos = n; this.etapa = 'salario'; return { ok: true, texto: `${this.diz('anosSim', { n: this.tipo === 'renovacao' ? `${txt(n)} a mais` : txt(n) })} ${this.diz('salarioAbre', { valor: dinheiro(this.pedido()) })}` };
  }

  /** Pacote que ele aceita: salário e luvas se compensam. */
  private quer(): { salario: number; luvas: number } {
    if (this.tipo !== 'renovacao') { const p = this.jogo.mercado.pedida(this.j, this.funcao); return { salario: p.salario, luvas: p.luvas }; }
    return { salario: Math.round((this.jogo.demandaRenovacao(this.j) * (this.multa()?.salario ?? 1) * papel(this.funcao).salario) / 500) * 500, luvas: 0 };
  }
  private get alvo(): number { const q = this.quer(); return pacoteMensal(q.salario, q.luvas, this.anos || 1); }
  private arredonda(v: number): number { const p = v >= 200000 ? 5000 : v >= 40000 ? 1000 : 500; return Math.ceil(v / p) * p; }
  /** Salário que ele pede agora, com estas luvas. Muda com o tipo de multa e baixa a cada oferta melhor. */
  pedido(luvas = 0): number { const alvo = this.alvo, pede = this.pede ? this.pede * alvo : alvo * regras.pedeMais; return Math.max(500, this.arredonda(pede - luvas / ((this.anos || 1) * 12))); }
  oferecerSalario(salario: number, luvas: number): Resposta {
    const alvo = this.alvo, tem = pacoteMensal(salario, luvas, this.anos), f = tem / Math.max(1, alvo), pede = this.pede || regras.pedeMais;
    if (f >= Math.min(pede * 0.99, this.rodada ? regras.aceita : 0.965)) return this.fechar(salario, luvas);
    const melhorou = tem >= this.melhor * regras.melhora; this.rodada++;
    // oferta melhor nunca irrita, até ele cansar do vai e vem
    if ((!melhorou || this.rodada > regras.rodadas || (f < regras.ofensa && this.rodada > 1)) && this.perder()) return { ok: false, texto: this.diz('fim') };
    if (!melhorou) return { ok: false, texto: this.diz('salarioIgual', { valor: dinheiro(this.pedido(luvas)) }) };
    this.melhor = tem; if (f < regras.ofensa) return { ok: false, texto: this.diz('salarioLonge', { valor: dinheiro(this.pedido(luvas)) }) };
    this.pede = Math.max(regras.aceita, pede - (pede - Math.max(f, regras.aceita * 0.92)) * regras.cede); return { ok: false, texto: this.diz(f >= 0.88 ? 'salarioPerto' : 'salarioMeio', { valor: dinheiro(this.pedido(luvas)) }) };
  }
  private fechar(salario: number, luvas: number): Resposta {
    const { jogo: g, j } = this, r = this.tipo === 'renovacao' ? g.renovar(j.id, salario, this.anos, this.multa(), this.funcao, true) : this.tipo === 'livre' ? g.contratar(j.id, salario, this.anos, luvas, this.funcao, true) : this.tipo === 'pre' ? g.pre.assinar(j.id, salario, this.anos, this.funcao, luvas) : g.mercado.fecharCompra(j.id, salario, this.anos, this.funcao, luvas, true);
    if (!r.ok) return { ok: false, texto: 'Por ele está certo, mas parece que falta resolver aí do seu lado.', aviso: r.motivo };
    this.etapa = 'fechado'; return { ok: true, texto: 'Temos um acordo. Ele assina!', aviso: r.motivo };
  }
  /** Humor do empresário para a tela, de 0 a 1. */
  get humor() { return Math.max(0, this.paciencia / regras.paciencia); }
}
/** Conversa deixada pela metade há poucos dias, se ainda vale. `ref` amarra à proposta que a abriu. */
export function conversaGuardada(jogo: Jogo, chave: string, ref?: string): ConversaGuardada | null { const c = jogo.estado.conversas?.[chave]; if (!c) return null; if (jogo.estado.dia - c.dia > regras.guarda || c.ref !== ref) { delete jogo.estado.conversas![chave]; return null; } return c; }
export function guardarConversa(jogo: Jogo, chave: string, c: Omit<ConversaGuardada, 'dia'> | null) { const l = (jogo.estado.conversas ??= {}); if (c) l[chave] = { ...c, msgs: c.msgs.slice(-40), dia: jogo.estado.dia }; else delete l[chave]; }
export const PAPEIS_CONTRATO = [...PAPEIS];

/** Conversa de contrato em etapas com o empresário: papel no time, anos e salário. Ele reage a cada resposta e perde a paciência. */
import regras from '../../dados/contrato.json';
import { hashString } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador, PapelId } from '../nucleo/entidades/tipos';
import { pacoteMensal } from '../nucleo/mercado/dificuldade';
import { dinheiro, type Jogo } from './jogo';
import { papel, PAPEIS } from './negocios';

export type TipoContrato = 'compra' | 'livre' | 'renovacao' | 'pre';
export type EtapaContrato = 'papel' | 'anos' | 'salario' | 'fechado' | 'rompido';
export interface Resposta { ok: boolean; texto: string; aviso?: string }
const ORDEM: PapelId[] = ['aposta', 'rodizio', 'titular', 'estrela'];
type Fala = keyof typeof regras.falas;

export class ConversaContrato {
  etapa: EtapaContrato = 'papel'; paciencia = regras.paciencia; anos = 0; funcao: PapelId = 'rodizio';
  private errosAnos = 0; private rodada = 0; private falas = 0;
  constructor(private jogo: Jogo, readonly j: Jogador, readonly tipo: TipoContrato, private multa: () => { mult: number; salario: number } | undefined = () => undefined) { if (this.frio > 0) this.etapa = 'rompido'; }

  private get frio(): number { return (this.jogo.estado.conversasFrias?.[this.j.id] ?? 0) - this.jogo.estado.dia; }
  private diz(f: Fala, x: Record<string, string> = {}): string { const l = regras.falas[f], t = l[(hashString(`${this.j.id}${f}`) + this.falas++) % l.length]; return Object.entries(x).reduce((s, [k, v]) => s.replace(`{${k}}`, v), t); }
  abrir(): string { return this.etapa === 'rompido' ? this.diz('frio', { n: `${this.frio}` }) : this.diz('papelAbre'); }

  /** Papel que ele acha que merece neste elenco. */
  esperado(): PapelId {
    const clube = this.jogo.clubeDoGestor()!, o = overall(this.j), l = this.jogo.elenco(clube.id).filter((x) => x.id !== this.j.id).map((x) => overall(x)).sort((a, b) => b - a);
    return o >= (l[1] ?? 0) ? 'estrela' : o >= (l[10] ?? 0) - 1 ? 'titular' : o >= (l[17] ?? 0) - 1 || this.jogo.idade(this.j) >= 26 ? 'rodizio' : 'aposta';
  }
  private perder(n = 1): boolean { this.paciencia -= n; if (this.paciencia > 0) return false; this.etapa = 'rompido'; (this.jogo.estado.conversasFrias ??= {})[this.j.id] = this.jogo.estado.dia + regras.esfria; return true; }

  oferecerPapel(p: PapelId): Resposta {
    const quer = this.esperado(), falta = ORDEM.indexOf(quer) - ORDEM.indexOf(p), exige = this.j.pers.ambicao >= regras.ambicaoExige;
    if (falta >= 2 || (falta === 1 && exige)) { if (this.perder()) return { ok: false, texto: this.diz('fim') }; return { ok: false, texto: this.diz('papelNao', { papel: papel(quer).nome.toLowerCase() }) }; }
    this.funcao = p; this.etapa = 'anos'; return { ok: true, texto: `${this.diz(falta === 1 ? 'papelMenos' : falta < 0 ? 'papelDemais' : 'papelSim')} ${this.diz('anosAbre')}` };
  }
  private faixaAnos(): number[] { const i = this.jogo.idade(this.j), f = regras.anos.find((x) => i <= x.ate)!; return this.j.pers.ambicao >= regras.ambicaoExige ? f.ambicioso : f.comum; }
  oferecerAnos(n: number): Resposta {
    const [a, b] = this.faixaAnos(), txt = (x: number) => `${x} ano${x > 1 ? 's' : ''}`;
    if (n < a || n > b) { this.errosAnos++; if (this.perder()) return { ok: false, texto: this.diz('fim') }; return { ok: false, texto: `${this.diz(n > b ? 'anosMuito' : 'anosPouco')}${this.errosAnos > 1 ? ` ${this.diz('anosDica', { faixa: a === b ? txt(a) : `de ${a} a ${txt(b)}` })}` : ''}` }; }
    this.anos = n; this.etapa = 'salario'; return { ok: true, texto: `${this.diz('anosSim', { n: txt(n) })} ${this.diz('salarioAbre')}` };
  }

  /** Pacote que ele aceita: salário e luvas se compensam. */
  private quer(): { salario: number; luvas: number } {
    if (this.tipo !== 'renovacao') { const p = this.jogo.mercado.pedida(this.j, this.funcao); return { salario: p.salario, luvas: p.luvas }; }
    return { salario: Math.round((this.jogo.demandaRenovacao(this.j) * (this.multa()?.salario ?? 1) * papel(this.funcao).salario) / 500) * 500, luvas: 0 };
  }
  oferecerSalario(salario: number, luvas: number): Resposta {
    const q = this.quer(), alvo = pacoteMensal(q.salario, q.luvas, this.anos), tem = pacoteMensal(salario, luvas, this.anos), f = tem / Math.max(1, alvo);
    if (f >= 0.955) return this.fechar(salario, luvas);
    if (f < regras.ofensa) { if (this.perder(f < 0.4 ? 2 : 1)) return { ok: false, texto: `${this.diz('ofensa')} ${this.diz('fim')}` }; return { ok: false, texto: this.diz('salarioLonge', { valor: dinheiro(Math.round((alvo * 0.7) / 5000) * 5000 || 1000) }) }; }
    const pede = regras.pedida[Math.min(this.rodada++, regras.pedida.length - 1)], passo = q.salario >= 200000 ? 5000 : q.salario >= 40000 ? 1000 : 500; if (this.perder()) return { ok: false, texto: this.diz('fim') };
    const valor = Math.max(salario + passo, Math.ceil((alvo * pede - luvas / (this.anos * 12)) / passo) * passo); return { ok: false, texto: this.diz(f >= 0.86 ? 'salarioPerto' : 'salarioMeio', { valor: dinheiro(valor) }) };
  }
  private fechar(salario: number, luvas: number): Resposta {
    const { jogo: g, j } = this, r = this.tipo === 'renovacao' ? g.renovar(j.id, salario, this.anos, this.multa(), this.funcao) : this.tipo === 'livre' ? g.contratar(j.id, salario, this.anos, luvas, this.funcao) : this.tipo === 'pre' ? g.pre.assinar(j.id, salario, this.anos, this.funcao, luvas) : g.mercado.fecharCompra(j.id, salario, this.anos, this.funcao, luvas);
    if (!r.ok) return { ok: false, texto: 'Por ele está certo, mas parece que falta resolver aí do seu lado.', aviso: r.motivo };
    this.etapa = 'fechado'; return { ok: true, texto: 'Temos um acordo. Ele assina!', aviso: r.motivo };
  }
  /** Humor do empresário para a tela, de 0 a 1. */
  get humor() { return Math.max(0, this.paciencia / regras.paciencia); }
}
export const PAPEIS_CONTRATO = [...PAPEIS];

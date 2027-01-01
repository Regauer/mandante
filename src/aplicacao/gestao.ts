/** Gestão do dinheiro pelo diretor: um só bolo, dividido entre contratações e salários, e o bônus de quem mantém as contas em ordem. */
import regras from '../../dados/gestao.json';
import { clamp } from '../nucleo/aleatoriedade/rng';
import { folhaSalarial, receitaMensalBase } from '../nucleo/gerador/universo';
import type { Clube, Jogador } from '../nucleo/entidades/tipos';
import { diaDe, partes } from '../nucleo/tempo/datas';
import { dinheiro, type Jogo } from './jogo';

export interface Divisao { folha: number; limite: number; verba: number; minimo: number; maximo: number; meses: number }
export interface PlanoDeGastos { verba: number; limite: number; /** níveis a subir */ ct: number; base: number }
export class Gestao {
  constructor(private jogo: Jogo) {}
  private get receita() { const c = this.jogo.clubeDoGestor()!; return receitaMensalBase(c, this.jogo.estado.competicoes[c.divisaoId]); }

  /** Situação do bolo: o limite de salários vai da folha de hoje até onde a verba deixar. */
  divisao(): Divisao {
    const c = this.jogo.clubeDoGestor()!, folha = folhaSalarial(this.jogo.elenco(c.id)), limite = c.financas.limiteFolha, verba = Math.max(0, this.jogo.verbaRestante() - this.jogo.mercado.separado()), meses = Math.max(regras.mesesMinimos, Math.round(this.jogo.mesesRestantesTemporada()));
    const cem = (v: number) => Math.round(v / 1000) * 1000;
    return { folha, limite, verba, meses, minimo: Math.min(limite, cem(folha)), maximo: cem(limite + Math.min((verba * regras.parteDaVerba) / meses, limite * regras.aumentoMaximo)) };
  }
  /** Verba que sobra se o limite de salários for `limite`: cada real por mês custa os meses que faltam. */
  verbaCom(limite: number, d = this.divisao()): number { return Math.max(0, Math.round((d.verba - (limite - d.limite) * d.meses) / 1000) * 1000); }
  dividir(limite: number): { ok: boolean; motivo: string } {
    const c = this.jogo.clubeDoGestor(); if (!c) return { ok: false, motivo: 'Você não está em nenhum clube.' };
    const d = this.divisao(), novo = clamp(Math.round(limite / 1000) * 1000, d.minimo, d.maximo), verba = this.verbaCom(novo, d);
    this.jogo.orcamento().verba += verba - d.verba; c.financas.limiteFolha = novo;
    return { ok: true, motivo: `Pronto: ${dinheiro(verba)} para contratar e até ${dinheiro(novo)} por mês em salários.` };
  }

  // ---------- para onde vai o dinheiro
  /** Tudo o que o gestor pode mexer de uma vez: caixa, verba de contratações, limite de salários, CT e base. */
  areas() {
    const c = this.jogo.clubeDoGestor()!, lim = this.jogo.limitesOrcamento(), folha = folhaSalarial(this.jogo.elenco(c.id)), verba = Math.max(0, this.jogo.verbaRestante());
    return { caixa: c.financas.saldo, verba, verbaMax: Math.max(verba, lim.verbaMax), folha, limite: c.financas.limiteFolha, folhaMin: Math.min(c.financas.limiteFolha, Math.max(lim.folhaMin, Math.round(folha / 1000) * 1000)), folhaMax: Math.max(c.financas.limiteFolha, lim.folhaMax), ct: c.nivelTreino, base: c.nivelBase, reserva: Math.round((folha * regras.mesesDeReserva) / 100000) * 100000 };
  }
  /** Preço de subir `n` níveis a partir de `nivel`. */
  custoNiveis(nivel: number, n: number): number { let t = 0; for (let i = 0; i < n && nivel + i < 95; i++) t += this.jogo.custoPontoEstrutura(nivel + i); return t; }
  /** Como fica a conta com este plano, antes de aplicar. `livre` = caixa que sobra se a verba inteira for gasta. */
  prever(p: PlanoDeGastos) {
    const a = this.areas(), custoCt = this.custoNiveis(a.ct, p.ct), custoBase = this.custoNiveis(a.base, p.base), obras = custoCt + custoBase, verbaMax = Math.max(0, a.verbaMax - obras), verba = clamp(p.verba, 0, verbaMax), livre = a.caixa - obras - verba;
    const alertas: string[] = []; if (livre < 0) alertas.push(`A verba conta com ${dinheiro(-livre)} que ainda vão entrar. Se gastar tudo agora, o caixa fica no vermelho.`); else if (livre < a.reserva) alertas.push(`Sobra menos de ${regras.mesesDeReserva} meses de salário no caixa.`);
    if (p.limite > this.receita * 1.1) alertas.push('A folha pode passar do que o clube arrecada por mês.');
    return { custoCt, custoBase, obras, verba, verbaMax, livre, alertas, cabe: obras <= Math.max(0, a.caixa) };
  }
  /** Aplica o plano: paga as obras do CT e da base na hora e muda a verba e o limite de salários. */
  distribuir(p: PlanoDeGastos): { ok: boolean; motivo: string } {
    const c = this.jogo.clubeDoGestor(); if (!c) return { ok: false, motivo: 'Você não está em nenhum clube.' };
    const a = this.areas(), v = this.prever(p), feito: string[] = []; if (!v.cabe) return { ok: false, motivo: `As obras custam ${dinheiro(v.obras)} e o caixa tem ${dinheiro(a.caixa)}.` };
    if (v.custoCt) { this.jogo.investir('treino', v.custoCt); feito.push(`CT no nível ${c.nivelTreino}`); } if (v.custoBase) { this.jogo.investir('base', v.custoBase); feito.push(`base no nível ${c.nivelBase}`); }
    const verba = Math.round(v.verba / 1000) * 1000; if (Math.abs(verba - a.verba) >= 1000) { this.jogo.orcamento().verba += verba - this.jogo.verbaRestante(); feito.push(`${dinheiro(verba)} para contratar`); }
    const limite = clamp(Math.round(p.limite / 1000) * 1000, a.folhaMin, a.folhaMax); if (limite !== c.financas.limiteFolha) { c.financas.limiteFolha = limite; feito.push(`até ${dinheiro(limite)} por mês em salários`); }
    return feito.length ? { ok: true, motivo: `Pronto: ${feito.join(', ')}.` } : { ok: false, motivo: 'Nada mudou.' };
  }

  // ---------- ingresso
  /** Preço que a torcida acha justo, pelo tamanho do clube. */
  precoJusto(c = this.jogo.clubeDoGestor()!): number { return Math.round((10 + c.reputacao * 0.25) / 5) * 5; }
  /** Acima do preço justo a procura cai mais depressa do que o preço sobe: só vale a pena com o estádio cheio. */
  fugaPorPreco(c: Clube, preco: number): number { const j = this.precoJusto(c); return preco > j ? (j / preco) ** regras.ingresso.acima : 1; }
  faixaIngresso() { const j = this.precoJusto(), P = regras.ingresso.passo, cem = (v: number) => Math.max(P, Math.round(v / P) * P); return { justo: j, min: cem(j * regras.ingresso.min), max: cem(j * regras.ingresso.max), passo: P }; }
  /** Público e renda de um jogo comum em casa com este preço. */
  preverIngresso(preco: number): { publico: number; renda: number; lugares: number } {
    const c = this.jogo.clubeDoGestor()!, liga = this.jogo.estado.competicoes[c.divisaoId].clubes.filter((x) => x !== c.id), media = liga.reduce((s, x) => s + this.jogo.clube(x).reputacao, 0) / Math.max(1, liga.length), lugares = this.jogo.vidaDoClube.lugares(c);
    const publico = Math.round(Math.min(lugares, this.jogo.procuraPorIngresso(c, media, preco))); return { publico, renda: Math.round(publico * preco * this.jogo.multDoGestor()), lugares };
  }
  definirIngresso(preco: number): { ok: boolean; motivo: string } { const c = this.jogo.clubeDoGestor()!, f = this.faixaIngresso(); c.precoIngresso = clamp(Math.round(preco / f.passo) * f.passo, f.min, f.max); return { ok: true, motivo: `Ingresso a ${dinheiro(c.precoIngresso)} a partir do próximo jogo em casa.` }; }

  // ---------- caderno do caixa
  /** Guarda cada lançamento do clube do gestor por mês, e o saldo de cada semana. */
  anotar(rubrica: string, valor: number) {
    const g = this.jogo.estado.gestor, c = this.jogo.estado.clubes[g.clubeId!], dia = this.jogo.estado.dia, { ano, mes } = partes(dia); if (!c || !valor) return;
    const f = g.fluxo?.clubeId === c.id ? g.fluxo : (g.fluxo = { clubeId: c.id, meses: [], pontos: [] }); let m = f.meses.at(-1);
    if (!m || m.ano !== ano || m.mes !== mes) { f.meses.push((m = { ano, mes, entrou: {}, saiu: {} })); if (f.meses.length > 36) f.meses.shift(); }
    const l = valor > 0 ? m.entrou : m.saiu; l[rubrica] = (l[rubrica] ?? 0) + Math.abs(valor); const u = f.pontos.at(-1), saldo = Math.round(c.financas.saldo);
    if (u && Math.floor(u.dia / 7) === Math.floor(dia / 7)) { u.dia = dia; u.saldo = saldo; } else { f.pontos.push({ dia, saldo }); if (f.pontos.length > 160) f.pontos.shift(); }
  }
  /** O que entra e sai num mês, com o que já está combinado: contas fixas, dívidas, comissão, olheiros e jogos em casa. */
  mesPrevisto(ano: number, mes: number): { itens: [string, number][]; jogos: number } {
    const j = this.jogo, c = j.clubeDoGestor()!, ini = diaDe(ano, mes, 1), fim = diaDe(mes === 12 ? ano + 1 : ano, mes === 12 ? 1 : mes + 1, 1), jogos = j.estado.partidas.filter((p) => p.mandanteId === c.id && !p.jogada && p.dia > ini && p.dia < fim).length;
    const parcelas = (c.financas.dividas ?? []).reduce((s, d) => s + Math.min(d.saldoDevedor, d.parcela * (d.emprestimo ? 1 : d.ritmo === 'minimo' ? 0.5 : d.ritmo === 'acelerado' ? 2 : 1)), 0), fora = j.negocios.emprestadosPorMim().reduce((s, x) => s + (x.contrato?.salario ?? 0) * (1 - x.emprestimo!.paga), 0);
    const itens: [string, number][] = [...j.contasFixas(c, mes), ['Bilheteria', jogos * this.preverIngresso(c.precoIngresso).renda], ['Parcelas de dívidas', -parcelas], ['Comissão técnica', -j.comissao.custoMensal()], ['Olheiros', -j.olheiros.custoMensal()], ['Salários de emprestados', -fora]];
    return { itens: itens.filter(([, v]) => Math.round(v) !== 0).map(([r, v]) => [r, Math.round(v)]), jogos };
  }
  /** Saldo no começo de cada um dos próximos meses se nada mudar: sem compras, vendas nem prêmios. */
  previsao(n = 6): { dia: number; saldo: number }[] {
    const c = this.jogo.clubeDoGestor()!, hoje = partes(this.jogo.estado.dia), l = [{ dia: this.jogo.estado.dia, saldo: c.financas.saldo }]; let { ano, mes } = hoje, saldo = c.financas.saldo; const renda = this.preverIngresso(c.precoIngresso).renda;
    for (let i = 0; i < n; i++) {
      const ini = i ? diaDe(ano, mes, 1) : this.jogo.estado.dia; if (mes === 12) { ano++; mes = 1; } else mes++; const dia = diaDe(ano, mes, 1);
      saldo += this.jogo.estado.partidas.filter((p) => p.mandanteId === c.id && !p.jogada && p.dia >= ini && p.dia < dia).length * renda + this.mesPrevisto(ano, mes).itens.filter(([r]) => r !== 'Bilheteria').reduce((s, [, v]) => s + v, 0); l.push({ dia, saldo: Math.round(saldo) });
    }
    return l;
  }

  // ---------- valor do elenco
  private meus() { const c = this.jogo.clubeDoGestor(); return c ? [...this.jogo.elenco(c.id).filter((j) => !j.emprestimo), ...this.jogo.negocios.emprestadosPorMim()] : []; }
  /** Guarda o valor de cada jogador uma vez por mês. Com `sóNovos`, só quem ainda não tem anotação. */
  anotarValores(soNovos = false) { const dia = this.jogo.estado.dia; for (const j of this.meus()) { const l = (j.valores ??= []); if (l.length && (soNovos || dia - l.at(-1)!.dia < 20)) continue; l.push({ dia, v: this.jogo.mercado.valor(j) }); if (l.length > 25) l.shift(); } }
  /** Quanto cada jogador se valorizou desde a primeira anotação (até dois anos), do que mais subiu para o que mais caiu. */
  valorizacao(): { j: Jogador; antes: number; hoje: number; muda: number; pct: number; serie: number[]; desde: number }[] {
    return this.meus().map((j) => { const hoje = this.jogo.mercado.valor(j), l = j.valores ?? [], antes = l[0]?.v ?? hoje; return { j, antes, hoje, muda: hoje - antes, pct: antes ? (hoje / antes - 1) * 100 : 0, serie: [...l.map((x) => x.v), hoje], desde: l[0]?.dia ?? this.jogo.estado.dia }; }).sort((a, b) => b.muda - a.muda || b.hoje - a.hoje);
  }

  // contas em ordem
  checagem(): { id: string; texto: string; ok: boolean }[] {
    const c = this.jogo.clubeDoGestor()!, d = this.divisao(), f = c.financas, soma = (x: Record<string, number>) => Object.values(x).reduce((s, v) => s + v, 0);
    return [{ id: 'caixa', texto: 'Caixa no azul', ok: f.saldo >= 0 }, { id: 'folha', texto: 'Folha com folga no limite', ok: d.folha <= d.limite * regras.folhaFolgada }, { id: 'parcelas', texto: 'Nenhuma parcela atrasada', ok: !(f.dividas ?? []).some((x) => (x.atrasos ?? 0) > 0) }, { id: 'resultado', texto: 'Mais dinheiro entrando do que saindo', ok: soma(f.receitasTemporada) >= soma(f.despesasTemporada) }];
  }
  meses() { return this.jogo.estado.gestor.contasEmDia ?? 0; }
  readonly alvo = regras.mesesParaBonus;
  bonus() { return Math.round((this.receita * regras.bonusEmReceitas) / 10000) * 10000; }
  mensal() {
    const c = this.jogo.clubeDoGestor(), g = this.jogo.estado.gestor; if (!c) return; this.anotarValores();
    if (this.checagem().filter((x) => x.ok).length < 3) { g.contasEmDia = 0; return; }
    g.contasEmDia = (g.contasEmDia ?? 0) + 1; if (g.contasEmDia < regras.mesesParaBonus) return;
    g.contasEmDia = 0; const v = this.bonus(); this.jogo.lancar(c, 'Bônus de boa gestão', v); this.jogo.orcamento().verba += v; this.jogo.mudarConfianca(regras.confianca);
    this.jogo.conquistas.recentes.push({ id: `gestao-${this.jogo.estado.dia}`, nome: 'Contas em ordem', descricao: `Três meses de boa gestão renderam ${dinheiro(v)} a mais para contratar.`, nivel: 'prata' });
  }
}

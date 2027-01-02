/**
 * Mercado de transferências: valor de mercado, propostas do gestor, ofertas da IA pelos jogadores
 * do gestor e negócios entre clubes da IA. Coordena regras do núcleo (nucleo/mercado).
 */
import regrasContrato from '../../dados/contrato.json';
import regras from '../../dados/mercado.json';
import { clamp, hashString } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import { NOME_POSICAO } from '../nucleo/entidades/tipos';
import type { Clube, Extras, Jogador, PapelId, PlanoPagamento, PropostaRecebida, RegistroTransferencia } from '../nucleo/entidades/tipos';
import { folhaSalarial, receitaMensalBase } from '../nucleo/gerador/universo';
import {
  arredondarValor, bonusSalarioTransferencia, importanciaNoElenco, verbaTransferencias,
  barganhar, custoNaTemporada, iniciarBarganha, momentoJogador, valorPresentePlano, precoMinimoVenda, valorMercado, type RegrasBarganha, type Importancia, type RespostaVenda,
} from '../nucleo/mercado/valor';
import { distanciaContratacao, nivelContratacao, pacoteMensal, pesoDoVinculo, type NivelContratacao, type QuadroContratacao } from '../nucleo/mercado/dificuldade';
import { diaDe, partes, formatarDataCurta } from '../nucleo/tempo/datas';
import { dinheiro, type Jogo, type ResultadoContratacao } from './jogo';
import { NEGOCIOS, papel } from './negocios';

export const REGRAS_MERCADO = regras;

export interface Janela { nome: string; inicio: number; fim: number }

export class Mercado {
  constructor(private jogo: Jogo) {}

  private get e() { return this.jogo.estado; }

  // ---------------------------------------------------------------- janelas
  janelas(ano = partes(this.e.dia).ano): Janela[] {
    return regras.janelas.map((j) => ({ nome: j.nome, inicio: diaDe(ano, j.inicio.mes, j.inicio.dia), fim: diaDe(ano, j.fim.mes, j.fim.dia) }));
  }

  janelaAtual(): Janela | null {
    const jan = this.janelas().find((j) => this.e.dia >= j.inicio && this.e.dia <= j.fim) ?? null, f = this.e.fechamento;
    return jan && f?.acabou && f.dia === this.e.dia ? null : jan; // passou da meia-noite do último dia
  }

  proximaJanela(): Janela {
    const ano = partes(this.e.dia).ano;
    return [...this.janelas(ano), ...this.janelas(ano + 1)].find((j) => j.fim >= this.e.dia)!;
  }

  // ---------------------------------------------------------------- valor
  anosContrato(j: Jogador): number {
    return j.contrato ? Math.max(0, j.contrato.fim - this.e.temporada) : 0;
  }

  /** Valor de mercado real (usado pela IA). */
  valor(j: Jogador): number {
    const pot = (j.potEstimado[0] + j.potEstimado[1]) / 2;
    return valorMercado(overall(j), this.jogo.idade(j), pot, this.anosContrato(j), regras);
  }

  /** Valor como o gestor enxerga (com o erro do olheiro). */
  valorVisto(j: Jogador): number {
    const pot = (j.potEstimado[0] + j.potEstimado[1]) / 2;
    return valorMercado(this.jogo.overallVisto(j), this.jogo.idade(j), pot, this.anosContrato(j), regras);
  }

  private ruido(j: Jogador): number {
    const janela = this.janelaAtual()?.inicio ?? 0;
    return (hashString(`${j.id}:venda:${janela}`) / 0xffffffff) * 2 - 1;
  }

  private emDificuldade(c: Clube): boolean {
    return c.financas.saldo < 0;
  }

  precoMinimo(j: Jogador): number {
    const vendedor = this.jogo.clube(j.clubeId!);
    const ovrs = this.jogo.elenco(vendedor.id).map((x) => overall(x));
    return this.descontoDeLesao(j) * precoMinimoVenda(this.valor(j), importanciaNoElenco(overall(j), ovrs), vendedor.perfilIA, this.jogo.idade(j), this.emDificuldade(vendedor), this.anosContrato(j), this.momento(j));
  }

  momento(j: Jogador): number {
    const t = j.temporada;
    return momentoJogador(t.jogos ? t.notaSoma / t.jogos : 0, t.jogos, j.moral);
  }

  importancia(j: Jogador): Importancia {
    if (!j.clubeId) return 0;
    return importanciaNoElenco(overall(j), this.jogo.elenco(j.clubeId).map((x) => overall(x)));
  }

  /** O que a área de negociação mostra: importância, postura do clube e faixa provável de preço. */
  /** Quantos dias faltam para o clube irritado com as suas propostas voltar a conversar (0 = conversa normal). */
  diasIrritado(clubeId: string): number { return Math.max(0, (this.e.irritados?.[clubeId] ?? 0) - this.e.dia); }
  leitura(j: Jogador): { importancia: string; postura: string; tom: 'pos' | 'neg' | 'mudo'; faixa: [number, number] | null; momento: string } {
    const imp = this.importancia(j);
    const importancia = imp === 2 ? 'Peça-chave do time' : imp === 1 ? 'Titular' : imp === 0 ? 'Reserva' : 'Fora dos planos';
    const mo = this.momento(j);
    const momento = mo > 0.35 ? 'Em alta' : mo < -0.35 ? 'Em baixa' : 'Estável';
    if (!j.clubeId || j.clubeId === this.e.gestor.clubeId) return { importancia, postura: '', tom: 'mudo', faixa: null, momento };
    const visto = this.valorVisto(j);
    const fator = this.precoParaMim(j) / Math.max(1, this.valor(j));
    const irrita = this.diasIrritado(j.clubeId);
    const postura = irrita ? `Irritado com suas propostas: volta a conversar em ${irrita} dia${irrita > 1 ? 's' : ''}` : this.intocavel(j) ? 'É o craque do time: só sai por uma fortuna' : fator >= 1.4 ? 'Só vende com proposta alta' : fator >= 1.1 ? 'Vende, mas sem desconto' : fator >= 0.92 ? 'Aceita vender pelo valor' : 'Quer se desfazer: aceita menos';
    const tom = fator >= 1.4 || irrita ? 'neg' : fator < 0.92 ? 'pos' : 'mudo';
    const centro = visto * fator;
    const larg = 0.08 + this.e.modo.neblina * 0.07;
    return { importancia, postura, tom, faixa: [arredondarValor(centro * (1 - larg)), arredondarValor(centro * (1 + larg))], momento };
  }

  private intocavel(j: Jogador): boolean {
    const vendedor = this.jogo.clube(j.clubeId!);
    const ovrs = this.jogo.elenco(vendedor.id).map((x) => overall(x)).sort((a, b) => b - a);
    return overall(j) >= ovrs[0] && this.jogo.idade(j) <= 27 && vendedor.reputacao >= 70 && !this.emDificuldade(vendedor);
  }

  // ---------------------------------------------------------------- listas
  observado(id: string) { return (this.e.observados ?? []).includes(id); }

  alternarObservado(id: string) {
    const l = (this.e.observados ??= []);
    const i = l.indexOf(id);
    if (i >= 0) l.splice(i, 1); else l.push(id);
  }

  aVenda(id: string) { return (this.e.aVenda ?? []).includes(id); }

  alternarAVenda(id: string) {
    const l = (this.e.aVenda ??= []), novo = this.e.jogadores[id];
    const i = l.indexOf(id); if (i < 0 && novo && this.recemChegado(novo)) return;
    // tirar e pôr de novo logo em seguida não chama a primeira leva outra vez
    if (i < 0) { const v = (this.e.vitrine ??= {})[id]; if (!v || this.e.dia - v.dia >= regras.vitrine.relista) this.e.vitrine[id] = { dia: this.e.dia, clubes: [] }; }
    if (i >= 0) l.splice(i, 1); else { l.push(id); this.e.bloqueados = (this.e.bloqueados ?? []).filter((x) => x !== id); }
  }
  /** Inegociável: ninguém manda proposta. A multa rescisória continua valendo. */
  bloqueado(id: string) { return (this.e.bloqueados ?? []).includes(id); }
  alternarBloqueio(id: string) { const era = this.bloqueado(id); this.e.bloqueados = era ? this.e.bloqueados!.filter((x) => x !== id) : [...(this.e.bloqueados ?? []), id]; if (!era) this.e.aVenda = (this.e.aVenda ?? []).filter((x) => x !== id); }

  /** O clube fica no país do jogador? */
  private emCasa(j: Jogador, clubeId: string): boolean { const c = this.e.competicoes[this.e.clubes[clubeId].divisaoId]; return this.jogo.paisDo(clubeId) === 'BRA' ? /^bras/i.test(j.nacionalidade) : !!c?.nomePais && j.nacionalidade === c.nomePais; }

  /**
   * Quanto o clube ainda pode gastar na temporada, com a mesma régua do gestor: verba definida no começo do ano pelo caixa, pela receita e pelo
   * tamanho do clube, mais 60% do que vendeu, menos o que comprou. Quem economiza ou faz boa campanha começa o ano seguinte com mais.
   */
  podeGastar(c: Clube): number {
    if (c.id === this.e.gestor.clubeId) return Math.max(0, this.jogo.verbaRestante());
    const rec = receitaMensalBase(c, this.e.competicoes[c.divisaoId]), v = this.verbaDoAno(c.id); return Math.max(0, Math.min(v.verba, c.financas.saldo - rec * 0.6)); // sempre sobra caixa para os salários
  }
  private verbaDoAno(id: string) { const l = (this.e.verbas ??= {}), c = this.e.clubes[id]; if (l[id]?.temporada !== this.e.temporada) l[id] = { temporada: this.e.temporada, verba: verbaTransferencias(c.financas.saldo, receitaMensalBase(c, this.e.competicoes[c.divisaoId]), c.reputacao) }; return l[id]; }

  /** Geral mais alto que o clube consegue atrair: um pouco acima dos três melhores que ele já tem. */
  tetoDoClube(clubeId: string): number { return this.nivelDoClube(clubeId).teto; }
  private niveis = { dia: -1, de: new Map<string, { teto: number; media: number }>() };
  /** Teto do que o clube atrai e média dos seus 14 melhores. Vale pelo dia: a conta passa por todos os clubes do mundo. */
  nivelDoClube(clubeId: string) {
    if (this.niveis.dia !== this.e.dia) this.niveis = { dia: this.e.dia, de: new Map() };
    let n = this.niveis.de.get(clubeId); if (n) return n; const l = this.jogo.elenco(clubeId).map((x) => overall(x)).sort((a, b) => b - a), med = (k: number) => l.slice(0, k).reduce((s, v) => s + v, 0) / Math.max(1, Math.min(k, l.length));
    n = { teto: l.length ? med(3) + regras.ofertas.acimaDoElenco : 99, media: med(14) }; this.niveis.de.set(clubeId, n); return n;
  }

  melhorNaPosicao(clubeId: string, pos: string): number { return Math.max(0, ...this.jogo.elenco(clubeId).filter((x) => x.posicao === pos).map((x) => overall(x))); }
  /** Primeiro de onde vem a oferta, depois qual clube: assim o tamanho do mundo não afoga os clubes do país. */
  private sortearComprador(l: Clube[], de: Clube, j: Jogador): Clube {
    const O = regras.ofertas, europeu = (c: Clube) => this.jogo.confedDa(this.e.competicoes[c.divisaoId]) === 'CEUR', regiao = (c: Clube): keyof typeof O.regioes => (this.jogo.paisDo(c.id) === this.jogo.paisDo(de.id) || this.emCasa(j, c.id) ? 'casa' : europeu(c) ? 'europa' : this.jogo.confedDa(this.e.competicoes[c.divisaoId]) === this.jogo.confedDa(this.e.competicoes[de.divisaoId]) ? 'vizinho' : 'longe');
    const idade = this.jogo.idade(j), grupos = new Map<keyof typeof O.regioes, Clube[]>(); for (const c of l) { const r = regiao(c); (grupos.get(r) ?? grupos.set(r, []).get(r)!).push(c); }
    const europa = europeu(de) ? O.regioes.casa : idade > O.europaIdade ? O.regioes.europa * O.europaDepois : overall(j) >= O.europaGeral ? O.regioes.europa : O.regioes.europa * clamp((j.potEstimado[1] - 66) / 16, 0.1, 1.6);
    const r = this.jogo.rng.weighted([...grupos.keys()], (k) => (k === 'europa' ? europa : O.regioes[k])); return this.jogo.rng.weighted(grupos.get(r)!, (c) => this.pesoComprador(c, de, j));
  }
  /** Chance relativa de um clube procurar o jogador: perto de casa quase sempre; Europa para jovens e destaques; quem está muito abaixo não tenta. */
  pesoComprador(c: Clube, de: Clube, j: Jogador): number {
    const O = regras.ofertas, pais = this.jogo.paisDo(c.id), casa = this.jogo.paisDo(de.id), confed = (x: Clube) => this.jogo.confedDa(this.e.competicoes[x.divisaoId]);
    const distancia = pais === casa ? O.mesmoPais : confed(c) === 'CEUR' && confed(de) !== 'CEUR' ? (this.jogo.idade(j) > O.europaIdade ? O.europaDepois : overall(j) >= O.europaGeral || this.jogo.idade(j) <= 21 ? O.europa : O.longe) : confed(c) === confed(de) ? O.vizinho : this.emCasa(j, c.id) ? O.vizinho : O.longe;
    // a Europa paga por futuro: quanto maior o teto do garoto, mais clubes de lá aparecem
    const futuro = distancia === O.europa && this.jogo.idade(j) <= 23 ? clamp(1 + (j.potEstimado[1] - 74) / 9, 0.35, 3) : 1;
    return distancia * futuro * clamp(1 + (c.reputacao - de.reputacao) / 24, 0.15, 2.2);
  }

  acordo(jogadorId: string) {
    return (this.e.acordos ?? []).find((a) => a.jogadorId === jogadorId && a.expira >= this.e.dia) ?? null;
  }

  // ---------------------------------------------------------------- compra pelo gestor
  /** Verba e caixa: por que a diretoria não deixaria pagar isso, ou null. */
  private semDinheiro(meu: Clube, valor: number, plano: PlanoPagamento, jogadorId?: string): string | null {
    const meses = this.jogo.mesesRestantesTemporada(), outros = this.acordosAbertos(jogadorId), reservado = this.separado(jogadorId);
    const entrada = valor * plano.entrada, parcelado = plano.entrada < 1, naTemporada = custoNaTemporada(valor, plano, meses), restante = this.jogo.verbaRestante() - reservado, P = NEGOCIOS.pagamento;
    if (parcelado && plano.entrada < P.entradaMinima - 0.001) return `Nenhum clube vende sem entrada: o mínimo é ${Math.round(P.entradaMinima * 100)}%.`;
    if (parcelado) { const teto = receitaMensalBase(meu, this.e.competicoes[meu.divisaoId]) * P.dividaEmMeses, deve = this.parcelasDeCompras(meu) + outros.reduce((s, a) => s + a.valor * (1 - (a.plano?.entrada ?? 1)), 0); if (deve + valor - entrada > teto) return `A diretoria vetou: o clube ficaria devendo ${dinheiro(deve + valor - entrada)} em parcelas de compras, e o limite é ${dinheiro(teto)}.`; }
    if (naTemporada > restante) return `A diretoria vetou: essa compra pesa ${dinheiro(naTemporada)} na verba desta temporada e restam ${dinheiro(Math.max(0, restante))}${reservado > 0 ? `, fora ${dinheiro(reservado)} separados para compras já acertadas` : ''}. Parcele, adie parte para a próxima temporada, venda alguém ou peça mais verba.`;
    if (meu.financas.saldo - entrada < this.jogo.limiteCredito(meu) * 0.5) return `O caixa não comporta ${parcelado ? 'a entrada de ' + dinheiro(entrada) : 'esse valor'}. Saldo atual: ${dinheiro(meu.financas.saldo)}.${parcelado ? '' : ' Tente parcelar.'}`;
    return null;
  }
  /** Quanto o clube ainda deve em parcelas de jogadores comprados. */
  parcelasDeCompras(c: Clube): number { return (c.financas.dividas ?? []).filter((d) => d.descricao.startsWith('Parcelas da compra')).reduce((s, d) => s + d.saldoDevedor, 0); }
  /** Quem já assinou com outro clube para o ano que vem não pode mais ser comprado. */
  private comprometido(j: Jogador): string | null { const p = this.jogo.pre.de(j.id); return p ? `${j.apelido} já assinou com o ${this.jogo.clube(p.paraId).nomeCurto} para a próxima temporada.` : null; }
  /** Último dia da janela: o que impede deixar esta proposta na mesa. */
  vetoDaCompra(j: Jogador, valor: number): string | null {
    const meu = this.jogo.clubeDoGestor(); if (!meu || !j.clubeId || j.clubeId === meu.id) return 'Operação inválida.';
    if (valor <= 0) return 'Informe um valor.'; if (j.emprestimo) return `${j.apelido} está emprestado e só pode ser negociado na próxima temporada.`; const pre = this.comprometido(j); if (pre) return pre;
    const irrita = this.diasIrritado(j.clubeId); if (irrita) return `O ${this.jogo.clube(j.clubeId).nomeCurto} se irritou com as propostas baixas e não quer conversa hoje.`;
    return this.semDinheiro(meu, valor, { entrada: 1, parcelas: 0, adiar: false });
  }
  /** Resposta do vendedor a uma proposta deixada na mesa. `pressa` baixa o piso dele conforme a janela vai fechando. */
  responderNoPrazo(j: Jogador, valor: number, pressa: number): { ok: boolean; motivo: string; pede?: number } {
    const vendedor = this.jogo.clube(j.clubeId!), regrasB = (regras as unknown as { barganha: RegrasBarganha }).barganha, janela = this.janelaAtual()!.inicio, b = this.e.barganhas?.[j.id];
    const base = b && b.janela === janela ? b.piso : iniciarBarganha(this.precoParaMim(j) * (1 + this.ruido(j) * 0.08), this.emDificuldade(vendedor), regrasB).piso, piso = base * (1 - (this.intocavel(j) ? 0 : pressa));
    if (valor < piso) { const pede = arredondarValor(Math.max(piso * 1.03, valor * 1.04)); return { ok: false, pede, motivo: valor < piso * 0.6 ? `O ${vendedor.nomeCurto} nem quis conversar por ${j.apelido}: ${dinheiro(valor)} é muito pouco.` : `O ${vendedor.nomeCurto} recusou ${dinheiro(valor)} por ${j.apelido}. Fecha por ${dinheiro(pede)}.` }; }
    this.e.acordos = [...(this.e.acordos ?? []).filter((a) => a.jogadorId !== j.id), { jogadorId: j.id, clubeId: vendedor.id, valor, plano: { entrada: 1, parcelas: 0, adiar: false }, expira: this.e.dia }]; if (this.e.barganhas) delete this.e.barganhas[j.id];
    return { ok: true, motivo: `O ${vendedor.nomeCurto} aceitou ${dinheiro(valor)} por ${j.apelido}. Falta acertar o contrato com ele.` };
  }
  ofertasDoPrazo(forca: number, emprestimo: number, maximo: number) { this.ofertasAVenda(true); this.ofertasDaIA(forca, maximo); this.pedidosDeEmprestimo(emprestimo, maximo); }
  comprasDoPrazo(porHora: number, extras: number) { this.comprasEntreIA(porHora, extras); }

  /** Proposta do gestor por um jogador de outro clube. */
  proporCompra(jogadorId: string, valor: number, formaPagamento: boolean | PlanoPagamento = false, extras: Extras = {}): ResultadoContratacao & { resposta?: RespostaVenda } {
    const plano: PlanoPagamento = typeof formaPagamento === 'object' ? formaPagamento : formaPagamento ? { entrada: 0.4, parcelas: 12, adiar: false } : { entrada: 1, parcelas: 0, adiar: false };
    const parcelado = plano.entrada < 1;
    const meu = this.jogo.clubeDoGestor();
    const j = this.e.jogadores[jogadorId];
    if (!meu || !j || !j.clubeId || j.clubeId === meu.id) return { ok: false, motivo: 'Operação inválida.' };
    if (!this.janelaAtual()) return { ok: false, motivo: `A janela de transferências está fechada. Próxima: ${this.proximaJanela().nome.toLowerCase()}.` };
    if (j.emprestimo) return { ok: false, motivo: `${j.apelido} está emprestado e só pode ser negociado na próxima temporada.` };
    const pre = this.comprometido(j); if (pre) return { ok: false, motivo: pre };
    const troca = extras.trocaId ? this.e.jogadores[extras.trocaId] : null;
    if (extras.trocaId && (!troca || troca.clubeId !== meu.id || troca.emprestimo)) return { ok: false, motivo: 'O jogador da troca não está disponível.' };
    if ((extras.bonus?.valor ?? 0) > Math.max(0, this.jogo.verbaRestante())) return { ok: false, motivo: 'A diretoria vetou: o clube não teria como pagar esse bônus.' };
    if (troca) { const l = this.jogo.negocios.leituraTroca(troca.id, j); if (!l.ok) return { ok: false, motivo: l.texto }; }
    const doExtra = this.jogo.negocios.valorExtras(j, extras);
    const vendedor = this.jogo.clube(j.clubeId);
    const irrita = this.diasIrritado(vendedor.id);
    if (irrita) return { ok: false, motivo: `O ${vendedor.nomeCurto} se irritou com as propostas baixas. Volta a conversar com você em ${irrita} dia${irrita > 1 ? 's' : ''}.` };
    valor = Math.min(valor, arredondarValor(valor)); // nunca arredonda para mais do que você ofereceu
    if (valor <= 0 && doExtra <= 0) return { ok: false, motivo: 'Informe um valor.' };
    const semDinheiro = this.semDinheiro(meu, valor, plano, j.id); if (semDinheiro) return { ok: false, motivo: semDinheiro };
    const regrasB = (regras as unknown as { barganha: RegrasBarganha }).barganha;
    const janelaId = this.janelaAtual()!.inicio;
    const barg = (this.e.barganhas ??= {});
    let b = barg[j.id];
    if (!b || b.janela !== janelaId) b = { ...iniciarBarganha(this.precoParaMim(j) * (1 + this.ruido(j) * 0.08), this.emDificuldade(vendedor), regrasB), janela: janelaId };
    const resultado = barganhar(b, valorPresentePlano(valor, plano) + doExtra, regrasB);
    barg[j.id] = { ...resultado.barganha, janela: janelaId };
    const fatorPlano = valorPresentePlano(1, plano);
    const r = resultado.resposta.tipo === 'contraproposta' ? { ...resultado.resposta, valor: arredondarValor(Math.max(0, resultado.resposta.valor - doExtra) / fatorPlano) } : resultado.resposta;
    if (resultado.esgotou && r.tipo !== 'aceita') {
      (this.e.irritados ??= {})[vendedor.id] = this.e.dia + regras.diasIrritado;
      delete barg[j.id];
      return { ok: false, motivo: `O ${vendedor.nomeCurto} cansou da negociação e encerrou a conversa. Tente de novo daqui a ${regras.diasIrritado} dias.`, resposta: { tipo: 'recusa', motivo: 'Encerrou.' } };
    }
    if (r.tipo === 'aceita') {
      this.e.acordos = [...(this.e.acordos ?? []).filter((a) => a.jogadorId !== j.id), { jogadorId: j.id, clubeId: vendedor.id, valor, parcelado, plano, extras, expira: Math.min(this.e.dia + regras.diasValidadeAcordo, this.janelaAtual()!.fim) }];
      delete barg[j.id];
      return { ok: true, motivo: `O ${vendedor.nomeCurto} aceitou ${dinheiro(valor)}. Agora acerte o contrato com ${j.apelido} ${this.janelaAtual()!.fim - this.e.dia < regras.diasValidadeAcordo ? 'antes de a janela fechar' : `em até ${regras.diasValidadeAcordo} dias`}.`, resposta: r };
    }
    const pac = barg[j.id].paciencia;
    const aviso = pac <= 1 ? ' A diretoria dá sinais de impaciência.' : '';
    const texto = r.tipo === 'contraproposta'
      ? (resultado.barganha.rodadas > 1 && valor + doExtra >= resultado.barganha.piso
        ? `Podemos nos encontrar no meio: ${dinheiro(r.valor)} e fechamos.${aviso}`
        : `${doExtra > 0 ? 'Os extras ajudam, mas ainda falta' : `${dinheiro(valor)} é pouco`}. Baixamos para ${dinheiro(r.valor)}, mas não muito além disso.${aviso}`)
      : `${r.motivo}${aviso}`;
    return { ok: false, motivo: texto, resposta: r };
  }

  private media = { chave: '', valor: 60 };
  private mediaDoMeuTime(meu: Clube): number {
    const el = this.jogo.elenco(meu.id), chave = `${meu.id}:${this.e.dia}:${el.length}:${(this.e.transferencias ?? []).length}`;
    if (this.media.chave !== chave) { const o = el.map((x) => overall(x)).sort((a, b) => b - a).slice(0, 11); this.media = { chave, valor: o.length ? o.reduce((a, b) => a + b, 0) / o.length : 60 }; }
    return this.media.valor;
  }

  /** Um dos seis níveis de dificuldade para trazer o jogador. A função prometida ajuda ou atrapalha. */
  dificuldade(j: Jogador, funcao: PapelId = 'rodizio'): NivelContratacao {
    const meu = this.jogo.clubeDoGestor()!;
    return nivelContratacao(distanciaContratacao(this.quadro(j, meu, funcao), regras.contratacao), regras.contratacao);
  }

  private quadro(j: Jogador, meu: Clube, funcao: PapelId = 'rodizio'): QuadroContratacao {
    const origem = j.clubeId ? this.jogo.clube(j.clubeId) : null, idade = this.jogo.idade(j);
    return {
      auge: j.auge, anosDeCasa: j.desdeClube ? this.e.temporada - j.desdeClube : undefined, clubes: j.clubesNaCarreira, anosDeCarreira: Math.max(0, idade - 18), rival: !!origem && this.jogo.vidaDoClube.rivais(origem, meu),
      geral: overall(j), mediaTime: this.mediaDoMeuTime(meu), repAtual: origem?.reputacao ?? null, repMeu: meu.reputacao, ambicao: j.pers.ambicao,
      apego: origem ? this.apegoEuropa(j, origem, meu) : 0, folga: this.e.modo.folgaAceitacao + papel(funcao).folga,
    };
  }

  private nomeAcima(j: Jogador): number { return (j.auge ?? 0) >= 86 ? Math.max(0, j.auge! - overall(j)) : 0; }

  /** Por que é difícil tirá-lo de lá, em frases curtas (vazio quando nada o prende). */
  raizes(j: Jogador): string[] {
    const meu = this.jogo.clubeDoGestor(); if (!meu || !j.clubeId || j.clubeId === meu.id) return [];
    const v = pesoDoVinculo(this.quadro(j, meu), regras.contratacao.vinculo), s: string[] = [];
    if (this.jogo.vidaDoClube.rivais(this.jogo.clube(j.clubeId), meu)) s.push('Joga no seu maior rival');
    if (v.fama >= 6) s.push(j.auge && j.auge >= 90 ? 'Já foi um dos melhores do mundo' : 'Tem mais nome do que o momento atual mostra');
    if (v.casa >= 6) s.push(`Está no clube desde ${j.desdeClube}`);
    if (v.fiel >= 5) s.push(`Defendeu só ${j.clubesNaCarreira === 1 ? 'um clube' : `${j.clubesNaCarreira} clubes`} na carreira`);
    return s;
  }

  /** O que ele pede para assinar: salário por mês e luvas (pagas na assinatura). */
  pedida(j: Jogador, funcao: PapelId = 'rodizio'): { nivel: NivelContratacao; salario: number; luvas: number } {
    const nivel = this.dificuldade(j, funcao), cheio = this.salarioBase(j) * nivel.salario * papel(funcao).salario, hoje = j.clubeId ? j.contrato?.salario ?? 0 : 0, C = regrasContrato.compra;
    // quem já tem clube pede em cima do que ganha: um pouco mais para mudar, não o triplo
    const teto = hoje ? hoje * (C.teto + C.porNivel * nivel.id) * (cheio > hoje * 2.5 ? C.defasado : 1) : Infinity, salario = Math.round(Math.min(cheio, teto) / 500) * 500;
    return { nivel, salario, luvas: Math.round(Math.max(salario * (j.clubeId ? nivel.luvas : clamp(nivel.luvas, regras.luvasSemClube[0], regras.luvasSemClube[1])), j.clubeId ? 0 : this.valor(j) * 0.18) / 1000) * 1000 }; // sem clube, pede alguma luva, mas não pode exigir muito
  }

  /** O pacote convence? Mais salário compensa menos luvas, e o contrário também. */
  avaliarContrato(j: Jogador, salario: number, luvas: number, anos: number, funcao: PapelId = 'rodizio'): ResultadoContratacao {
    const p = this.pedida(j, funcao), quer = pacoteMensal(p.salario, p.luvas, anos), tem = pacoteMensal(salario, luvas, anos), f = tem / Math.max(1, quer);
    if (f >= 0.95) return { ok: true, motivo: '' };
    const alvo = Math.ceil((quer * 0.96 - luvas / (anos * 12)) / 500) * 500;
    return { ok: false, motivo: `${f >= 0.8 ? 'Estamos perto.' : f >= 0.5 ? 'Ainda está longe do que ele espera.' : `${p.nivel.texto} Isso não chega nem perto.`} ${luvas > 0 ? 'Com essas luvas, ele' : 'Sem luvas, ele'} assina por ${dinheiro(alvo)} por mês.` };
  }

  /** Salário que o jogador pede para vir (já considera a dificuldade). */
  salarioPedido(j: Jogador): number { return this.pedida(j).salario; }

  private salarioBase(j: Jogador): number {
    const meu = this.jogo.clubeDoGestor()!;
    const base = this.jogo.demandaSalarial(j, meu) * (1 + this.nomeAcima(j) * regras.contratacao.vinculo.salarioPorPontoDeFama);
    if (!j.clubeId) return base;
    const origem = this.jogo.clube(j.clubeId);
    const atual = j.contrato?.salario ?? 0;
    return Math.round(Math.max(base, atual * bonusSalarioTransferencia(origem.reputacao, meu.reputacao)) / 500) * 500;
  }

  /** Preço mínimo quando quem compra é o gestor: talento de negociador e pressa do último dia contam. */
  precoParaMim(j: Jogador): number {
    const jan = this.janelaAtual();
    return this.precoMinimo(j) * (this.intocavel(j) ? regras.contratacao.inegociavel : 1) * (1 + this.nomeAcima(j) * regras.contratacao.vinculo.precoPorPontoDeFama) * (1 - this.jogo.vivencia.talento('negociador') * 0.03) * this.jogo.vivencia.traco('compra') * (1 - this.jogo.comissao.ganho('diretor')) * (jan && jan.fim - this.e.dia <= 1 ? NEGOCIOS.ultimoDia : 1);
  }

  /** Quem joga na Europa só atravessa o oceano por um clube bem maior, a não ser no fim da carreira ou para voltar para casa. */
  private apegoEuropa(j: Jogador, de: Clube, para: Clube): number {
    const cDe = this.e.competicoes[de.divisaoId], cPara = this.e.competicoes[para.divisaoId], r = regras.sairDaEuropa;
    if (!cDe || !cPara || this.jogo.confedDa(cDe) !== 'CEUR' || this.jogo.confedDa(cPara) === 'CEUR') return 0;
    const volta = j.nacionalidade === (cPara.nomePais ?? 'Brasil') || (this.jogo.paisDo(para.id) === 'BRA' && /^bras/i.test(j.nacionalidade)), velho = this.jogo.idade(j) >= r.idadeVeterano;
    return volta ? (velho ? r.compatriotaVeterano : r.compatriota) : velho ? r.veterano : r.geral;
  }

  /** Fecha a contratação de um jogador com valor já acertado com o clube. */
  fecharCompra(jogadorId: string, salario: number, anos: number, funcao: PapelId = 'rodizio', luvas = this.pedida(this.e.jogadores[jogadorId], funcao).luvas, combinado = false): ResultadoContratacao {
    const meu = this.jogo.clubeDoGestor();
    const j = this.e.jogadores[jogadorId];
    const ac = this.acordo(jogadorId);
    if (!meu || !j || !ac || j.clubeId !== ac.clubeId) return { ok: false, motivo: 'Não há acordo válido com o clube.' };
    if (!this.janelaAtual()) return { ok: false, motivo: 'A janela fechou antes da assinatura. O acordo caiu.' };
    const elenco = this.jogo.elenco(meu.id);
    if (elenco.length - (ac.extras?.trocaId ? 1 : 0) >= regras.maxElenco) return { ok: false, motivo: `Elenco cheio (máximo ${regras.maxElenco}).` };
    const av = combinado ? null : this.avaliarContrato(j, salario, luvas, anos, funcao); // na conversa o empresário já aceitou
    if (av && !av.ok) return av;
    if (folhaSalarial(elenco) + salario > meu.financas.limiteFolha) return { ok: false, motivo: `A diretoria vetou: a folha passaria do limite de ${dinheiro(meu.financas.limiteFolha)}. Você pode aumentar esse limite em Clube, Finanças, ou injetar dinheiro.` };
    const plano: PlanoPagamento = ac.plano ?? (ac.parcelado ? { entrada: 0.4, parcelas: 12, adiar: false } : { entrada: 1, parcelas: 0, adiar: false });
    const entrada = Math.round(ac.valor * plano.entrada);
    if (meu.financas.saldo - entrada - luvas < this.jogo.limiteCredito(meu) * 0.5) return { ok: false, motivo: `O caixa não comporta ${luvas > 0 ? 'a compra somada às luvas' : 'mais o valor acertado'}.` };
    const semVerba = this.semDinheiro(meu, ac.valor, plano, j.id); if (semVerba) return { ok: false, motivo: semVerba };
    const vendedor = this.jogo.clube(j.clubeId);
    const x = ac.extras ?? {}, troca = x.trocaId ? this.e.jogadores[x.trocaId] : null;
    if (x.trocaId && (!troca || troca.clubeId !== meu.id || troca.emprestimo)) return { ok: false, motivo: 'O jogador da troca não está mais disponível. Refaça a proposta.' };
    const daTroca = troca ? this.jogo.negocios.valorDaTroca(troca, j) : 0;
    this.transferir(j, vendedor, meu, ac.valor, { salario, fim: this.jogo.fimDeContratoNovo(anos) }); if (!this.jogo.negocios.pedeMulta(j)) j.semMulta = true; j.chegou = { dia: this.e.dia, valor: ac.valor + daTroca + luvas };
    if (luvas > 0) this.jogo.lancar(meu, 'Luvas', -luvas);
    if (troca) this.transferir(troca, meu, vendedor, 0, { salario: troca.contrato?.salario ?? this.jogo.demandaSalarial(troca, vendedor), fim: Math.max(troca.contrato?.fim ?? 0, this.e.temporada + 2) });
    if (x.revenda) j.revenda = { clubeId: vendedor.id, pct: x.revenda };
    if (x.bonus?.valor) j.bonusPendente = { paraId: vendedor.id, ...x.bonus, temporada: this.e.temporada, desde: x.bonus.meta === 'jogos' ? j.temporada.jogos : j.temporada.gols };
    j.promessa = { papel: funcao, desde: this.e.dia };
    this.jogo.registrarGastoTransferencia(custoNaTemporada(ac.valor, plano, this.jogo.mesesRestantesTemporada()));
    if (plano.entrada < 1 && plano.parcelas > 0) {
      const resto = ac.valor - entrada;
      this.jogo.lancar(meu, 'Compra de jogadores', resto);
      meu.financas.dividas = [...(meu.financas.dividas ?? []), {
        id: this.jogo.novoId('d'), descricao: `Parcelas da compra de ${j.apelido}${plano.adiar ? ' (a partir da próxima temporada)' : ''}`, saldoDevedor: resto,
        parcela: Math.round(resto / plano.parcelas), juros: 0, emprestimo: true, ...(plano.adiar ? { inicio: diaDe(this.e.temporada + 1, 1, 15) } : {}),
      }];
    }
    this.e.acordos = (this.e.acordos ?? []).filter((a) => a.jogadorId !== j.id);
    this.e.observados = (this.e.observados ?? []).filter((id) => id !== j.id);
    this.jogo.mensagem('sistema', `Reforço: ${j.apelido}`, `${j.nome} é o novo reforço do ${meu.nomeCurto}. Custou ${dinheiro(ac.valor)}${troca ? ` mais ${troca.apelido}` : ''} ao ${vendedor.nomeCurto} e assinou até ${j.contrato!.fim} por ${dinheiro(salario)}/mês${luvas > 0 ? `, com luvas de ${dinheiro(luvas)}` : ''}.`, false);
    return { ok: true, motivo: `${j.apelido} contratado por ${dinheiro(ac.valor)}!` };
  }

  /** Move o jogador entre clubes e registra a transferência. */
  transferir(j: Jogador, de: Clube | null, para: Clube, valor: number, contrato: { salario: number; fim: number }) {
    if (valor > 0) { const g = this.e.gestor.clubeId; if (de && de.id !== g) this.verbaDoAno(de.id).verba += Math.round(valor * 0.6); if (para.id !== g) this.verbaDoAno(para.id).verba -= valor; }
    if (de) this.jogo.lancar(de, 'Venda de jogadores', valor);
    this.jogo.lancar(para, 'Compra de jogadores', -valor);
    const reg: RegistroTransferencia = { dia: this.e.dia, jogadorId: j.id, nome: j.nome, deId: de?.id ?? null, paraId: para.id, valor, posicao: j.posicao, geral: Math.round(overall(j)) };
    // os negócios do seu clube ficam todos; dos outros, os 250 mais novos
    { const g = this.e.gestor.clubeId; let n = 0; this.e.transferencias = [reg, ...(this.e.transferencias ?? [])].filter((t) => (!!g && (t.deId === g || t.paraId === g)) || ++n <= 250); }
    this.jogo.conquistas.aposTransferencia(reg);
    if (de) this.jogo.negocios.aplicarRevenda(j, de, valor);
    delete j.multa; delete j.semMulta; delete j.promessa; delete j.bonusPendente; delete j.aprendizado; delete j.numero; this.e.preContratos = (this.e.preContratos ?? []).filter((p) => p.jogadorId !== j.id); this.e.bloqueados = (this.e.bloqueados ?? []).filter((x) => x !== j.id);
    j.clubeId = para.id; delete j.exClube; this.jogo.trocouDeClube(j, de?.id ?? null);
    j.desdeClube = this.e.temporada; if (j.clubesNaCarreira) j.clubesNaCarreira++;
    j.contrato = contrato; if (para.id === this.e.gestor.clubeId) j.chegou = { dia: this.e.dia, valor }; else delete j.chegou;
    j.moral = clamp(j.moral + 8, 0, 100); if ([de?.id, para.id].includes(this.e.gestor.clubeId ?? '')) this.jogo.diretoria.conferir();
    this.e.aVenda = (this.e.aVenda ?? []).filter((id) => id !== j.id);
    for (const p of this.e.propostas ?? []) if (p.jogadorId === j.id) this.resolverMensagem(p.id, para.id === p.clubeId ? `Vendido por ${dinheiro(valor)}` : `Ele foi para o ${para.nomeCurto}`);
    this.e.propostas = (this.e.propostas ?? []).filter((p) => p.jogadorId !== j.id); if (this.e.vitrine) delete this.e.vitrine[j.id];
  }

  // ---------------------------------------------------------------- propostas recebidas
  propostaPorId(id: string) { return (this.e.propostas ?? []).find((p) => p.id === id) ?? null; }

  aceitarProposta(id: string): ResultadoContratacao {
    const p = this.propostaPorId(id);
    const meu = this.jogo.clubeDoGestor();
    if (!p || !meu || p.expira < this.e.dia) return { ok: false, motivo: 'A proposta não está mais válida.' };
    const j = this.e.jogadores[p.jogadorId];
    if (!j || j.clubeId !== meu.id || j.emprestimo) return { ok: false, motivo: 'O jogador não está mais no seu elenco.' };
    if (!this.janelaAtual() && !p.emprestimo) return { ok: false, motivo: 'A janela está fechada. A venda fica para a próxima.' };
    if (p.emprestimo) { const r = this.jogo.negocios.emprestar(j.id, { clubeId: p.clubeId, ...p.emprestimo }); if (r.ok) this.resolverMensagem(id, `Emprestado ao ${this.jogo.clube(p.clubeId).nomeCurto}`); return r; }
    if (this.jogo.elenco(meu.id).length <= regras.minElenco) return { ok: false, motivo: `O elenco ficaria pequeno demais (mínimo ${regras.minElenco}).` };
    const comprador = this.jogo.clube(p.clubeId);
    if (p.vontade === 'ficar' && this.jogo.rng.chance(regras.ofertas.recusaSeQuerFicar)) { this.e.propostas = (this.e.propostas ?? []).filter((x) => x.id !== id); this.resolverMensagem(id, `${j.apelido} não quis ir`); return { ok: false, motivo: `Os clubes se acertaram, mas ${j.apelido} disse não ao ${comprador.nomeCurto} e fica.` }; }
    const salario = Math.round(Math.max(j.contrato?.salario ?? 0, this.jogo.demandaSalarial(j, comprador)) / 500) * 500;
    this.transferir(j, meu, comprador, p.valor, { salario, fim: this.e.temporada + 3 });
    if (p.revenda) j.revenda = { clubeId: meu.id, pct: p.revenda };
    this.jogo.registrarVendaTransferencia(p.valor);
    this.resolverMensagem(id, `Vendido por ${dinheiro(p.valor)}`);
    this.jogo.mensagem('sistema', `${j.apelido} vendido`, `${j.nome} foi vendido ao ${comprador.nome} por ${dinheiro(p.valor)}.`, false);
    return { ok: true, motivo: `${j.apelido} vendido ao ${comprador.nomeCurto} por ${dinheiro(p.valor)}.` };
  }

  recusarProposta(id: string): ResultadoContratacao {
    const p = this.propostaPorId(id);
    if (!p) return { ok: false, motivo: 'A proposta não está mais válida.' };
    this.e.propostas = (this.e.propostas ?? []).filter((x) => x.id !== id);
    this.resolverMensagem(id, 'Recusada');
    const j = this.e.jogadores[p.jogadorId];
    const volta = p.interesse === 'alto' ? 0.7 : p.interesse === 'medio' ? 0.3 : 0;
    if (j && (p.voltas ?? 0) < regras.ofertas.voltas && this.jogo.rng.chance(volta)) {
      this.e.retornos = [...(this.e.retornos ?? []), { jogadorId: j.id, clubeId: p.clubeId, valor: arredondarValor(Math.min(p.teto, p.valor * this.jogo.rng.range(1.1, 1.25))), teto: p.teto, voltas: (p.voltas ?? 0) + 1, dia: this.e.dia + this.jogo.rng.int(3, 7), ...(p.emprestimo ? { emprestimo: this.emprestimoMelhor(j, p) } : {}) }];
    }
    if (j && p.vontade === 'ficar') { j.moral = clamp(j.moral + 4, 0, 100); return { ok: true, motivo: `Proposta recusada. ${j.apelido} gostou de ficar.` }; }
    if (j && p.vontade === 'ir') { j.moral = clamp(j.moral - 9, 0, 100); return { ok: true, motivo: `Proposta recusada. ${j.apelido} queria a Europa e ficou chateado.` }; }
    if (j && !p.emprestimo && j.pers.ambicao > 70 && this.jogo.clube(p.clubeId).reputacao > this.jogo.clube(j.clubeId!).reputacao + 8) {
      j.moral = clamp(j.moral - 12, 0, 100);
      return { ok: true, motivo: `Proposta recusada. ${j.apelido} queria ir e ficou chateado.` };
    }
    return { ok: true, motivo: 'Proposta recusada.' };
  }

  /** Troca parte do dinheiro de agora por uma porcentagem da próxima venda. */
  pedirRevenda(id: string, pct: number): ResultadoContratacao {
    const p = this.propostaPorId(id), j = p && this.e.jogadores[p.jogadorId];
    if (!p || !j || p.revenda) return { ok: false, motivo: 'A porcentagem já foi combinada nesta proposta.' };
    if (pct > 0.3 || (p.interesse === 'baixo' && pct > 0.1)) return { ok: false, motivo: 'Essa porcentagem é alta demais para nós.' };
    const desc = 1 - pct * (this.jogo.idade(j) <= 22 ? 0.6 : 0.3);
    p.valor = arredondarValor(p.valor * desc); p.teto = arredondarValor(p.teto * desc); p.revenda = pct;
    return { ok: true, motivo: `Topamos: ${dinheiro(p.valor)} agora e ${Math.round(pct * 100)}% de uma venda futura para vocês.` };
  }

  /** Pede mais dinheiro: o comprador sobe até o teto ou desiste. */
  contrapropor(id: string, valor: number): ResultadoContratacao {
    const p = this.propostaPorId(id);
    if (!p || p.expira < this.e.dia) return { ok: false, motivo: 'A proposta não está mais válida.' };
    const comprador = this.jogo.clube(p.clubeId);
    valor = arredondarValor(valor);
    p.contrapropostas++;
    if (valor <= p.teto) {
      p.valor = valor;
      return { ok: true, motivo: `O ${comprador.nomeCurto} aceitou pagar ${dinheiro(valor)}. Aceite a proposta para concluir.` };
    }
    const rodadas = p.interesse === 'alto' ? 3 : p.interesse === 'baixo' ? 1 : 2;
    if (p.contrapropostas >= rodadas || valor > p.teto * (p.interesse === 'alto' ? 1.4 : 1.25)) {
      this.e.propostas = (this.e.propostas ?? []).filter((x) => x.id !== id);
      this.resolverMensagem(id, 'O comprador desistiu');
      return { ok: false, motivo: `O ${comprador.nomeCurto} achou caro demais e desistiu do negócio.` };
    }
    p.valor = arredondarValor((p.valor + p.teto) / 2);
    return { ok: false, motivo: `O ${comprador.nomeCurto} não chega a ${dinheiro(valor)}, mas melhora a oferta para ${dinheiro(p.valor)}.` };
  }

  encerrarMensagem(propostaId: string, texto: string) { this.resolverMensagem(propostaId, texto); }
  private resolverMensagem(propostaId: string, texto: string) {
    for (const m of this.e.caixa) if (m.acao?.tipo === 'propostaRecebida' && m.acao.propostaId === propostaId) m.resolvida = texto;
  }

  // ---------------------------------------------------------------- rotina diária
  /** Quem está sem clube não espera o ano inteiro: toda semana alguns acertam com um time do nível deles, os melhores primeiro. */
  private livresAssinam() {
    const R = regras.livresPorSemana, rng = this.jogo.rng, livres = Object.values(this.e.jogadores).filter((j) => !j.clubeId && overall(j) >= R.geral && !this.jogo.pre.de(j.id)).sort((a, b) => overall(b) - overall(a)); let n = 0;
    for (const j of livres) {
      if (n >= R.quantos) break; if (!rng.chance(0.35)) continue; const o = overall(j), salario = (c: Clube) => Math.round(this.jogo.demandaSalarial(j, c) / 500) * 500;
      const quer = Object.values(this.e.clubes).filter((c) => c.id !== this.e.gestor.clubeId && this.jogo.elenco(c.id).length < 30 && o >= this.nivelDoClube(c.id).media - 5 && o <= this.nivelDoClube(c.id).media + 5 && o >= this.melhorNaPosicao(c.id, j.posicao) - 4); if (!quer.length) continue;
      const c = rng.weighted(quer, (x) => (this.emCasa(j, x.id) ? 6 : 1)); if (folhaSalarial(this.jogo.elenco(c.id)) + salario(c) > c.financas.limiteFolha * 1.05) continue;
      this.transferir(j, null, c, 0, { salario: salario(c), fim: this.jogo.fimDeContratoNovo(this.jogo.idade(j) >= 32 ? 1 : 2) }); n++;
      if (this.observado(j.id)) this.jogo.mensagem('comissao', `${j.apelido} acertou com o ${c.nomeCurto}`, `${j.nome} estava sem clube e na sua lista de observados. Assinou com o ${c.nome}.`, true, j.id);
    }
  }

  diario() {
    if (partes(this.e.dia).semana === 2 && !this.e.calendario.temporadaEncerrada && this.jogo.rng.chance(0.75)) this.livresAssinam();
    const janela = this.janelaAtual();
    const expiradas = (this.e.propostas ?? []).filter((p) => p.expira < this.e.dia);
    for (const p of expiradas) this.resolverMensagem(p.id, 'Expirou');
    this.e.propostas = (this.e.propostas ?? []).filter((p) => p.expira >= this.e.dia);
    this.e.acordos = (this.e.acordos ?? []).filter((a) => a.expira >= this.e.dia);
    this.e.rumores = (this.e.rumores ?? []).filter((r) => this.e.dia - r.dia <= 25 && this.e.jogadores[r.jogadorId]?.clubeId !== r.clubeId);
    if (!janela) {
      this.e.retornos = [];
      if (this.e.comprasJanela || Object.keys(this.e.irritados ?? {}).length) { this.e.comprasJanela = 0; this.e.irritados = {}; }
      return;
    }
    if (this.e.dia === janela.inicio) {
      this.e.comprasJanela = 0;
      this.e.irritados = {};
      if (this.jogo.clubeDoGestor()) this.jogo.mensagem('sistema', `Abriu a ${janela.nome.toLowerCase()}`, `Até ${partes(janela.fim).dia}/${partes(janela.fim).mes} você pode comprar jogadores de outros clubes. Use os filtros do Mercado e a lista de observados.`, false);
      this.jogo.diretoria.talvezCriar('janela');
    }
    if (this.e.dia === janela.fim - 3 && this.jogo.clubeDoGestor()) {
      this.jogo.mensagem('sistema', 'Janela fechando', 'Faltam 3 dias para o fim da janela de transferências. Depois disso só jogadores livres.', true);
    }
    this.processarRetornos();
    this.ofertasAVenda();
    this.ofertasDaIA();
    this.pedidosDeEmprestimo();
    this.boatosFalsos();
    if (partes(this.e.dia).semana === 3) { this.comprasEntreIA(); this.jogo.joias.garimpar(); }
  }

  /** Propostas abertas por quem não está à venda: só elas contam no limite de ofertas espontâneas. */
  private espontaneas() { return (this.e.propostas ?? []).filter((p) => !this.aVenda(p.jogadorId)).length; }
  /** Clubes do nível do jogador, com dinheiro e com espaço para ele na posição. */
  private compradores(j: Jogador, meu: Clube, aVenda: boolean, passo = regras.vitrine.passos[0], fora: string[] = []): Clube[] {
    // garoto conta metade pelo que pode virar
    const valor = this.valor(j), geral = overall(j), nivel = this.jogo.idade(j) <= 23 ? Math.max(geral, (geral + (j.potEstimado[0] + j.potEstimado[1]) / 2) / 2) : geral;
    return Object.values(this.e.clubes).filter((c) => {
      if (c.id === meu.id || fora.includes(c.id) || this.jogo.vidaDoClube.rivais(c, meu) || (!aVenda && c.reputacao < meu.reputacao - regras.ofertas.queda)) return false;
      const casa = this.jogo.paisDo(c.id) === this.jogo.paisDo(meu.id);
      if (this.podeGastar(c) < valor * (aVenda ? passo.caixa : 0.9) * (casa ? regras.ofertas.precoEmCasa : 1)) return false;
      if (geral > this.tetoDoClube(c.id)) return false;
      if (nivel < this.nivelDoClube(c.id).media - regras.ofertas.abaixoDoElenco) return false;
      const ovrs = this.jogo.elenco(c.id).filter((x) => x.posicao === j.posicao).map((x) => overall(x));
      return ovrs.length < 2 || geral > Math.max(...ovrs) - (aVenda && passo.folga > regras.vitrine.passos[0].folga ? passo.folga : casa ? regras.ofertas.folgaEmCasa : 3);
    });
  }
  private ofertasDaIA(forca = 1, maximo = 3) {
    const meu = this.jogo.clubeDoGestor();
    if (!meu) return;
    if (this.e.dia - (this.e.gestor.desde ?? -999) < 14) return;
    if (this.espontaneas() >= maximo) return;
    const rng = this.jogo.rng;
    for (const j of this.jogo.elenco(meu.id)) {
      if (j.emprestimo || this.aVenda(j.id) || this.bloqueado(j.id) || this.jogo.pre.de(j.id) || this.recemChegado(j)) continue;
      if (!rng.chance(regras.chanceDiariaPropostaPorJogador * clamp((overall(j) - 50) / 20, 0.2, 2) * forca)) continue;
      if ((this.e.propostas ?? []).some((p) => p.jogadorId === j.id)) continue;
      const valor = this.valor(j), candidatos = this.compradores(j, meu, false); if (!candidatos.length) continue;
      const boato = (this.e.rumores ?? []).find((r) => r.jogadorId === j.id && r.verdadeiro && candidatos.some((c) => c.id === r.clubeId));
      const c = boato ? this.jogo.clube(boato.clubeId) : this.sortearComprador(candidatos, meu, j);
      if (!boato && maximo === 3 && overall(j) >= 68 && rng.chance(0.5)) {
        this.criarRumor(j, c, valor, true);
        return;
      }
      this.criarProposta(j, c, valor * rng.range(0.9, 1.2) * [1, regras.ofertas.titular, regras.ofertas.chave][Math.max(0, this.importancia(j))] * (1 + this.jogo.vivencia.talento('vendedor') * 0.03), false);
      return;
    }
  }
  /** Quem está à venda: no dia seguinte já aparecem interessados, cada um de um clube diferente; depois o interesse vai esfriando. `prazo` = último dia, contado por hora. */
  private ofertasAVenda(prazo = false) {
    const meu = this.jogo.clubeDoGestor(), janela = this.janelaAtual(), V = regras.vitrine, rng = this.jogo.rng; if (!meu || !janela) return;
    const l = this.jogo.elenco(meu.id).filter((j) => this.aVenda(j.id) && !j.emprestimo && !this.jogo.pre.de(j.id) && !this.recemChegado(j));
    for (const j of l) {
      const v = ((this.e.vitrine ??= {})[j.id] ??= { dia: this.e.dia - 1, clubes: [] }), primeira = v.janela !== janela.inicio; if (primeira && this.e.dia <= v.dia && !prazo) continue;
      const abertas = (this.e.propostas ?? []).filter((p) => p.jogadorId === j.id && !p.emprestimo).length; if (abertas >= V.maximo) continue;
      if (!primeira && !rng.chance(prazo ? V.porHora : V.porDia * 0.5 ** ((this.e.dia - v.dia) / V.meiaVida))) continue;
      if (primeira) { v.janela = janela.inicio; v.clubes = []; }
      const quantas = Math.min(V.maximo - abertas, primeira && l.length <= V.muitos ? rng.int(V.primeiras[0], V.primeiras[1]) : 1); let feitas = 0;
      for (const passo of V.passos) {
        const cand = this.compradores(j, meu, true, passo, [...v.clubes, ...(this.e.propostas ?? []).filter((p) => p.jogadorId === j.id).map((p) => p.clubeId)]);
        while (feitas < quantas && cand.length) { const c = this.sortearComprador(cand, meu, j); cand.splice(cand.indexOf(c), 1); v.clubes.push(c.id); this.criarProposta(j, c, Math.min(this.valor(j) * rng.range(V.preco[0], V.preco[1]), this.podeGastar(c)), true); feitas++; }
        if (feitas) break;
      }
      if (primeira && !feitas && !v.avisado) { v.avisado = true; this.jogo.mensagem('diretoria', `Ninguém apareceu por ${j.apelido}`, `Procuramos clubes do nível de ${j.nome}, mas nenhum tem espaço e dinheiro agora. Ele continua à venda. Emprestar pode ser uma saída.`, false); }
    }
  }

  /** Clubes menores pedem emprestado quem é jovem ou joga pouco. */
  private pedidosDeEmprestimo(forca = 1, maximo = 3) {
    const meu = this.jogo.clubeDoGestor(), O = regras.ofertas, rng = this.jogo.rng; if (!meu || this.espontaneas() >= maximo || !rng.chance(O.emprestimoPorDia * forca)) return;
    const elenco = this.jogo.elenco(meu.id), jogos = Math.max(1, ...elenco.map((j) => j.temporada.jogos)), ordem = [...elenco].sort((a, b) => overall(b) - overall(a)), corte = overall(ordem[Math.min(13, ordem.length - 1)]) - 3;
    const l = elenco.filter((j) => !j.emprestimo && !this.bloqueado(j.id) && overall(j) < corte && (j.contrato?.fim ?? 0) > this.e.temporada && (this.jogo.idade(j) <= O.emprestimoIdade || j.temporada.jogos < jogos * O.emprestimoMinutos) && !(this.e.propostas ?? []).some((p) => p.jogadorId === j.id) && !this.e.caixa.some((m) => this.e.dia - m.dia < 120 && m.titulo.startsWith('Proposta de empréstimo') && m.titulo.endsWith(` por ${j.apelido}`))); if (!l.length) return;
    const j = rng.pick(l), of = this.jogo.negocios.interessados(j)[0]; if (!of) return; const c = this.jogo.clube(of.clubeId);
    this.proporEmprestimo(j, c, { paga: of.paga, papel: of.papel });
  }
  private proporEmprestimo(j: Jogador, c: Clube, termos: NonNullable<PropostaRecebida['emprestimo']>, retorno = false) {
    const of = { clubeId: c.id, ...termos }, interesse = this.jogo.negocios.interesseNoEmprestimo(j, of), p: PropostaRecebida = { id: this.jogo.novoId('p'), jogadorId: j.id, clubeId: c.id, valor: 0, teto: this.jogo.negocios.tetoEmprestimo(j, of, interesse), interesse, dia: this.e.dia, expira: this.e.dia + regras.diasValidadePropostaRecebida, contrapropostas: 0, emprestimo: termos };
    this.e.propostas = [...(this.e.propostas ?? []), p];
    this.jogo.mensagem('diretoria', `Proposta de empréstimo do ${c.nomeCurto} por ${j.apelido}`, `O ${c.nomeCurto} ${retorno ? 'melhorou a proposta e ainda quer' : 'quer'} ${j.nome}, ${NOME_POSICAO[j.posicao].toLowerCase()} de geral ${overall(j)} e ${this.jogo.idade(j)} anos, emprestado até o fim da temporada.\nEles pagam ${Math.round(termos.paga * 100)}% do salário${termos.taxa ? `, mais ${dinheiro(termos.taxa)} de taxa,` : ''} e pretendem usá-lo como ${termos.papel === 'titular' ? 'titular' : 'opção de rodízio'}.`, true);
    this.e.caixa[this.e.caixa.length - 1].acao = { tipo: 'propostaRecebida', propostaId: p.id };
  }
  /** O que o clube põe a mais depois do não: primeiro o salário; com o salário todo pago, uma taxa. */
  private emprestimoMelhor(j: Jogador, p: PropostaRecebida): NonNullable<PropostaRecebida['emprestimo']> {
    const t = p.emprestimo!, paga = Math.min(1, Math.round((t.paga + 0.2) * 20) / 20); return paga > t.paga ? { ...t, paga } : { ...t, taxa: arredondarValor(Math.max(50000, (t.taxa ?? 0) * 1.2, this.valor(j) * 0.02)) };
  }

  private interesseDe(c: Clube, j: Jogador, valor: number): 'baixo' | 'medio' | 'alto' {
    const ovrs = this.jogo.elenco(c.id).filter((x) => x.posicao === j.posicao).map((x) => overall(x));
    const melhor = ovrs.length ? Math.max(...ovrs) : 0;
    const folgaDinheiro = this.podeGastar(c) / Math.max(1, valor);
    const pontos = (overall(j) - melhor) / 4 + (folgaDinheiro - 1.2) + (c.perfilIA === 'comprador' ? 1 : 0);
    return pontos >= 2 ? 'alto' : pontos >= 0.5 ? 'medio' : 'baixo';
  }

  /** Lesão longa derruba o preço, na venda e na compra. */
  private descontoDeLesao(j: Jogador): number { return NEGOCIOS.machucado.find(([dias]) => j.lesaoDias > dias)?.[1] ?? 1; }
  /** Quem acabou de chegar não rende lucro fácil: por um tempo ninguém paga muito mais do que ele custou. */
  /** Chegou nesta mesma janela: só pode ser negociado na próxima. */
  recemChegado(j: Jogador): boolean { const jan = this.janelaAtual(); return !!jan && !!j.chegou && j.chegou.dia >= jan.inicio; }
  /** Quanto o mercado paga por um jogador seu hoje, com os descontos de lesão e de quem acabou de chegar. */
  valorDeSaida(j: Jogador): number { return Math.min(this.tetoDeRecemChegado(j), this.valor(j) * this.descontoDeLesao(j)); }
  /** Verba já prometida em compras acertadas com o outro clube, à espera do contrato do jogador. */
  separado(menos?: string): number { const meses = this.jogo.mesesRestantesTemporada(); return this.acordosAbertos(menos).reduce((s, a) => s + custoNaTemporada(a.valor, a.plano ?? { entrada: 1, parcelas: 0, adiar: false }, meses), 0); }
  private acordosAbertos(menos?: string) { return (this.e.acordos ?? []).filter((a) => a.jogadorId !== menos && a.expira >= this.e.dia && this.e.jogadores[a.jogadorId]?.clubeId === a.clubeId); }
  /** Desiste de uma compra acertada: a verba volta e o clube segue com o jogador. */
  desistirDoAcordo(jogadorId: string) { this.e.acordos = (this.e.acordos ?? []).filter((a) => a.jogadorId !== jogadorId); }
  private tetoDeRecemChegado(j: Jogador): number { const c = j.chegou, R = NEGOCIOS.recemChegado; if (!c || this.e.dia - c.dia >= R.dias) return Infinity; return c.valor > 0 ? c.valor * R.teto : this.valor(j) * R.deGraca; }
  private criarProposta(j: Jogador, c: Clube, bruto: number, aVenda: boolean, retorno?: { teto?: number; voltas?: number }) {
    const rng = this.jogo.rng;
    const valor = this.valor(j), O = regras.ofertas, idade = this.jogo.idade(j), casa = this.jogo.paisDo(j.clubeId!), ehEuropa = (id: string) => this.jogo.confedDa(this.e.competicoes[this.e.clubes[id].divisaoId]) === 'CEUR', sobe = ehEuropa(c.id) && !ehEuropa(j.clubeId!);
    const vontade: PropostaRecebida['vontade'] = idade >= O.idadeQuerFicar && this.jogo.paisDo(c.id) !== casa && !this.emCasa(j, c.id) ? (rng.chance(O.chanceQuerFicar) ? 'ficar' : undefined) : sobe && idade <= O.europaIdade && j.pers.ambicao > 45 ? 'ir' : undefined;
    const interesse = this.interesseDe(c, j, valor);
    const machucado = this.descontoDeLesao(j), novo = this.tetoDeRecemChegado(j);
    const oferta = arredondarValor(Math.min(novo, bruto * machucado * (retorno || aVenda ? 1 : this.jogo.paisDo(c.id) === casa ? O.precoEmCasa : sobe ? O.precoEuropa : 1)));
    const fatorTeto = interesse === 'alto' ? rng.range(1.25, 1.5) : interesse === 'medio' ? rng.range(1.1, 1.3) : rng.range(1.02, 1.12);
    const prop: PropostaRecebida = { id: this.jogo.novoId('p'), jogadorId: j.id, clubeId: c.id, valor: oferta, teto: retorno?.teto ? Math.max(oferta, retorno.teto) : arredondarValor(Math.min(novo, oferta * fatorTeto)), ...(retorno ? { voltas: retorno.voltas ?? 1 } : {}), dia: this.e.dia, expira: Math.min(this.e.dia + regras.diasValidadePropostaRecebida, this.janelaAtual()?.fim ?? Infinity), contrapropostas: 0, interesse, vontade };
    this.e.propostas = [...(this.e.propostas ?? []), prop];
    const leitura = interesse === 'alto' ? 'É prioridade para eles: dá para pedir bem mais.'
      : interesse === 'medio' ? 'O interesse é real, mas com limite: dá para pedir um pouco mais.'
      : 'Estão só sondando: se pedir muito, desistem.';
    this.jogo.mensagem('diretoria', retorno ? `${c.nomeCurto} volta à carga por ${j.apelido}` : `Proposta do ${c.nomeCurto} por ${j.apelido}`,
      `O ${c.nomeCurto} ${retorno ? 'melhorou a oferta' : 'fez uma oferta'} por ${j.apelido}, ${NOME_POSICAO[j.posicao].toLowerCase()} de geral ${overall(j)}: ${dinheiro(oferta)}.${aVenda ? '' : `\n${leitura}`}${vontade === 'ficar' ? `\n${j.apelido} tem família e vida feitas aqui e prefere ficar.` : vontade === 'ir' ? `\n${j.apelido} sonha em jogar na Europa e gostou da ideia.` : ''}\n${prop.expira === this.e.dia ? 'A proposta vale só hoje, porque a janela fecha.' : `A proposta vale até ${formatarDataCurta(prop.expira)}.`}`,
      true);
    this.e.caixa[this.e.caixa.length - 1].acao = { tipo: 'propostaRecebida', propostaId: prop.id };
  }

  private processarRetornos() {
    const meu = this.jogo.clubeDoGestor();
    const hoje = (this.e.retornos ?? []).filter((r) => r.dia <= this.e.dia);
    if (!hoje.length) return;
    this.e.retornos = (this.e.retornos ?? []).filter((r) => r.dia > this.e.dia);
    for (const r of hoje) {
      const j = this.e.jogadores[r.jogadorId];
      if (!meu || !j || j.clubeId !== meu.id || (this.e.propostas ?? []).some((p) => p.jogadorId === j.id)) continue;
      if (r.emprestimo) { this.proporEmprestimo(j, this.jogo.clube(r.clubeId), r.emprestimo, true); continue; }
      if (r.valor > 0) this.criarProposta(j, this.jogo.clube(r.clubeId), r.valor, false, r); // zero era pedido de empréstimo recusado, em carreiras salvas antes da 0.9.1
    }
  }

  private criarRumor(j: Jogador, c: Clube, preco: number, verdadeiro: boolean) {
    this.e.rumores = [...(this.e.rumores ?? []), { id: this.jogo.novoId('r'), jogadorId: j.id, clubeId: c.id, dia: this.e.dia, preco, verdadeiro }];
    const de = j.clubeId ? this.jogo.clube(j.clubeId) : null;
    const meu = j.clubeId === this.e.gestor.clubeId;
    const g = this.e.gestor.clubeId; // o resto do mercado fica no jornal: na caixa, só quem é seu ou você observa, e um boato por jogador de cada vez
    const repete = (this.e.rumores ?? []).some((r) => r.jogadorId === j.id && r.dia < this.e.dia), interessa = !repete && (meu || c.id === g || this.observado(j.id));
    const fonte = this.jogo.rng.pick(['segundo apuração da imprensa', 'segundo jornalistas próximos ao clube', 'de acordo com o noticiário', 'segundo um empresário ouvido pela reportagem']);
    const titulo = this.jogo.rng.pick([`${c.nomeCurto} de olho em ${j.apelido}`, `${j.apelido} na mira do ${c.nomeCurto}`, `Bastidores: ${c.nomeCurto} sonda ${j.apelido}`]);
    if (interessa) this.jogo.mensagem('imprensa', titulo,
      `O ${c.nomeCurto} estuda uma proposta por ${j.nome}${de ? ` (${de.nomeCurto})` : ''}, ${fonte}. Os valores giram em torno de ${dinheiro(arredondarValor(preco))}.${meu ? '\nSe a proposta chegar, ela aparece aqui na caixa de entrada.' : ''}`, false);
  }

  private boatosFalsos() {
    const rng = this.jogo.rng;
    if (!rng.chance(0.05)) return;
    const famosos = Object.values(this.e.jogadores).filter((x) => x.clubeId && overall(x) >= 72);
    if (!famosos.length) return;
    const j = rng.pick(famosos);
    const clubes = Object.values(this.e.clubes).filter((c) => c.id !== j.clubeId && c.reputacao >= this.jogo.clube(j.clubeId!).reputacao - 5 && !this.jogo.vidaDoClube.rivais(c, this.jogo.clube(j.clubeId!)));
    if (!clubes.length) return;
    this.criarRumor(j, rng.pick(clubes), this.valor(j) * rng.range(1, 1.4), false);
  }

  /** Com `noPrazo`, os negócios saem na hora, sem semanas de boato antes. */
  private comprasEntreIA(porVez = regras.comprasIAporSemana, noPrazo = 0) {
    const limite = regras.comprasIAporJanela + noPrazo; if ((this.e.comprasJanela ?? 0) >= limite) return;
    const rng = this.jogo.rng;
    const meuId = this.e.gestor.clubeId;
    const recentes = new Set((this.e.transferencias ?? []).filter((t) => this.e.dia - t.dia < 180).map((t) => t.jogadorId));
    const comPre = new Set((this.e.preContratos ?? []).map((p) => p.jogadorId)); // quem já assinou com outro clube não é vendido no caminho
    const compradores = rng.shuffle(Object.values(this.e.clubes).filter((c) => c.id !== meuId));
    const listas = new Map<string, { x: Jogador; ger: number }[]>();
    const melhores = (pos: string) => {
      let l = listas.get(pos);
      if (!l) {
        l = [];
        for (const id in this.e.jogadores) {
          const x = this.e.jogadores[id];
          if (x.posicao === pos && x.clubeId && x.clubeId !== meuId && !x.emprestimo && !recentes.has(id) && !comPre.has(id) && this.jogo.idade(x) <= 31) l.push({ x, ger: overall(x) });
        }
        listas.set(pos, l.sort((a, b) => b.ger - a.ger));
      }
      return l;
    };
    let feitas = 0; const resto: string[] = [];
    for (const c of compradores) {
      if (feitas >= porVez || (this.e.comprasJanela ?? 0) >= limite) break;
      const orc = this.podeGastar(c);
      if (orc < 300000 || !rng.chance(c.perfilIA === 'comprador' ? 0.6 : c.perfilIA === 'conservador' ? 0.15 : 0.35)) continue;
      const elenco = this.jogo.elenco(c.id);
      if (elenco.length >= 32) continue;
      const porPos = new Map<string, number>();
      for (const x of elenco) porPos.set(x.posicao, Math.max(porPos.get(x.posicao) ?? 0, overall(x)));
      const mediaTop = elenco.map((x) => overall(x)).sort((a, b) => b - a).slice(0, 11).reduce((s, v) => s + v, 0) / 11;
      const fracas = [...porPos.entries()].filter(([, o]) => o < mediaTop - 3).map(([p]) => p);
      if (!fracas.length) continue;
      const pos = rng.pick(fracas);
      const minimo = (porPos.get(pos) ?? 0) + 2, teto = this.tetoDoClube(c.id);
      const meuPais = this.jogo.paisDo(c.id), compraEuropa = this.jogo.confedDa(this.e.competicoes[c.divisaoId]) === 'CEUR';
      let alvo: { x: Jogador; preco: number } | null = null;
      for (const { x, ger } of melhores(pos)) {
        if (ger <= minimo) break;
        if (ger > teto) continue;
        // depois dos 28 a Europa para de buscar fora; do lado de cá, os clubes repatriam quem passou dos 29
        const vend = this.jogo.clube(x.clubeId!), idade = this.jogo.idade(x), volta = idade >= regras.ofertas.voltaIdade && this.emCasa(x, c.id) && this.jogo.paisDo(vend.id) !== meuPais && vend.reputacao < c.reputacao + 22;
        if (x.clubeId === c.id || (!volta && vend.reputacao >= c.reputacao + 3) || (compraEuropa && idade > regras.ofertas.europaIdade && this.jogo.confedDa(this.e.competicoes[vend.divisaoId]) !== 'CEUR')) continue;
        const preco = arredondarValor(this.precoMinimo(x) * (volta ? regras.ofertas.voltaDesconto : 1));
        if (preco <= orc && !this.intocavel(x)) { alvo = { x, preco }; break; }
      }
      if (!alvo) continue;
      const salario = Math.round(Math.max(alvo.x.contrato?.salario ?? 0, this.jogo.demandaSalarial(alvo.x, c)) / 500) * 500;
      if (folhaSalarial(elenco) + salario > c.financas.limiteFolha * 1.05) continue;
      const vendedor = this.jogo.clube(alvo.x.clubeId!);
      const grande = alvo.preco >= 2e6 || c.reputacao >= 65;
      const boato = (this.e.rumores ?? []).find((r) => r.jogadorId === alvo.x.id && r.clubeId === c.id);
      if (grande && !boato && !noPrazo) { this.criarRumor(alvo.x, c, alvo.preco, true); continue; }
      if (boato && !noPrazo && this.e.dia - boato.dia < 3) continue;
      if (boato && !rng.chance(0.8)) {
        this.e.rumores = (this.e.rumores ?? []).filter((r) => r !== boato);
        if (this.meInteressa(alvo.x, c, vendedor)) this.jogo.mensagem('imprensa', `Esfriou: ${alvo.x.apelido} fica no ${vendedor.nomeCurto}`, `As conversas entre ${c.nomeCurto} e ${vendedor.nomeCurto} por ${alvo.x.nome} não avançaram.`, false);
        continue;
      }
      this.transferir(alvo.x, vendedor, c, alvo.preco, { salario, fim: this.e.temporada + rng.int(2, 4) });
      this.e.comprasJanela = (this.e.comprasJanela ?? 0) + 1;
      feitas++;
      if (alvo.preco >= regras.noticiaValor || (alvo.preco >= regras.noticiaNoPais && !!meuId && this.jogo.paisDo(c.id) === this.jogo.paisDo(meuId))) {
        if (this.meInteressa(alvo.x, c, vendedor)) this.jogo.mensagem('imprensa', `${c.nomeCurto} contrata ${alvo.x.apelido}`, `O ${c.nomeCurto} acertou a compra de ${alvo.x.nome} (${pos}), que estava no ${vendedor.nomeCurto}. Valor: ${dinheiro(alvo.preco)}.`, false);
        else resto.push(`${alvo.x.nome} (${pos}): ${vendedor.nomeCurto} para ${c.nomeCurto}, ${dinheiro(alvo.preco)}`);
      }
    }
    // o que é longe de você vira um recado só
    if (resto.length) this.jogo.mensagem('imprensa', resto.length === 1 ? 'Mercado: 1 negócio pelo mundo' : `Mercado: ${resto.length} negócios pelo mundo`, resto.join('\n'), false);
  }
  /** Notícia que merece recado próprio: seu time, sua liga, quem você observa ou quem já foi seu. */
  private meInteressa(x: Jogador, c: Clube, v: Clube): boolean { const g = this.e.gestor.clubeId, liga = g ? this.jogo.clube(g).divisaoId : null; return !!g && (c.id === g || v.id === g || c.divisaoId === liga || v.divisaoId === liga || this.observado(x.id)); }
}

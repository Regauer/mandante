/**
 * Valor de mercado e decisões de venda (núcleo puro, sem estado global).
 * Escala do jogo: um titular de Série A vale alguns milhões; um craque, dezenas.
 */
import { cru } from '../entidades/escala';
import { clamp } from '../aleatoriedade/rng';
import type { PerfilIA } from '../entidades/tipos';

export interface ParametrosMercado {
  /** Multiplicador sobre o salário-base anual para chegar no valor. */
  multValor: number;
  /** Peso do teto (potencial) no valor de jovens. */
  pesoPotencial: number;
  /** Peso da idade no valor, dos 21 (ou menos) aos 37 (ou mais). */
  idades?: number[];
  /** Craques custam desproporcionalmente mais (opcional). */
  contrato?: { ultimo: number; umAno: number };
  /** Quanto o mercado acredita no teto conforme o geral de hoje. sonho = o que se paga só pela promessa, mesmo sem ela ter mostrado nada. */
  certeza?: { de: number; cheia: number; minima: number; curva: number; sonho: { de: number; porPonto: number; curva: number } };
  comum?: { abaixoDe: number; porPonto: number; piso: number };
  premioCraque?: { apartir: number; teto: number; mult: number; expoente: number };
}

/** Quanto a idade pesa no valor, dos 21 (ou menos) aos 37 (ou mais): cai um pouco a cada ano, sem degraus. */
const IDADE = [1.15, 1.1, 1.06, 1.03, 1, 0.98, 0.95, 0.9, 0.82, 0.71, 0.59, 0.47, 0.36, 0.26, 0.19, 0.14, 0.1];
export const PARAMETROS_PADRAO: ParametrosMercado = { multValor: 2.4, pesoPotencial: 0.55 };

/** Salário-base mensal de referência pelo geral (o mesmo usado nos contratos). */
export function salarioReferencia(geral: number): number {
  const ovr = cru(geral);
  // abaixo de 58 a curva cai mais rápido: Séries C e D pagam pouco (R$ 3–25 mil)
  const f = ovr >= 58 ? 1 : Math.max(0.22, 1 - (58 - ovr) * 0.05);
  return 430 * Math.exp(0.09 * ovr) * f;
}

/**
 * Valor de mercado em R$.
 * @param ovr geral atual na posição principal
 * @param potencial teto estimado (o que o mercado acredita, não o oculto)
 * @param anosContrato temporadas restantes de contrato (0 = termina nesta)
 */
export function valorMercado(ovr: number, idade: number, potencial: number, anosContrato: number, p: ParametrosMercado = PARAMETROS_PADRAO): number {
  // promessa é aposta: com 50 de geral quase ninguém paga pelo teto; a partir dos 60 começa a pesar e perto dos 72 conta inteiro
  const C = p.certeza, certeza = C ? clamp(C.minima + (1 - C.minima) * Math.pow(clamp((ovr - C.de) / (C.cheia - C.de), 0, 1), C.curva), 0, 1) : 1;
  const efetivo = idade <= 23 ? ovr + Math.max(0, potencial - ovr) * p.pesoPotencial * ((24 - idade) / 7) * certeza : ovr;
  let v = salarioReferencia(efetivo) * 12 * p.multValor; if (C && idade <= 21 && ovr < C.cheia && potencial > C.sonho.de) v += C.sonho.porPonto * Math.pow(potencial - C.sonho.de, C.sonho.curva) * ((24 - idade) / 7) * (1 - certeza * 0.5);
  const idades = p.idades ?? IDADE, fatorIdade = idades[Math.max(0, Math.min(idades.length - 1, idade - 21))];
  const fatorContrato = anosContrato <= 0 ? p.contrato?.ultimo ?? 0.62 : anosContrato === 1 ? p.contrato?.umAno ?? 0.87 : 1;
  const c = p.premioCraque;
  if (c && efetivo > c.apartir) v *= 1 + (c.mult - 1) * Math.pow(Math.min(1.2, (efetivo - c.apartir) / (c.teto - c.apartir)), c.expoente);
  // jogador comum: no mercado de verdade, cada dois pontos e meio dobram o preço
  const K = p.comum; if (K && efetivo < K.abaixoDe) v *= Math.max(K.piso, 1 - (K.abaixoDe - efetivo) * K.porPonto);
  v *= fatorIdade * fatorContrato;
  return arredondarValor(v);
}

export function arredondarValor(v: number): number {
  if (v >= 10e6) return Math.round(v / 500000) * 500000;
  if (v >= 1e6) return Math.round(v / 100000) * 100000;
  if (v >= 100000) return Math.round(v / 10000) * 10000;
  return Math.max(0, Math.round(v / 5000) * 5000);
}

/** Importância do jogador no elenco do vendedor: -1 dispensável, 0 reserva, 1 titular, 2 principal do time. */
export type Importancia = -1 | 0 | 1 | 2;
export function importanciaNoElenco(ovr: number, ovrsElenco: number[]): Importancia {
  const ord = [...ovrsElenco].sort((a, b) => b - a);
  const rank = ord.findIndex((o) => ovr >= o);
  if (rank >= 0 && rank < 3) return 2;
  if (rank >= 0 && rank < 13) return 1;
  if (rank < 0 || rank >= Math.max(20, ord.length - 6)) return -1;
  return 0;
}

/**
 * Momento do jogador (de -1 a 1): forma recente e moral.
 * Quem está voando fica mais caro; quem está mal ou encostado, mais barato.
 */
export function momentoJogador(mediaNota: number, jogos: number, moral: number): number {
  const forma = jogos >= 4 ? clampM((mediaNota - 6.6) / 0.8, -1, 1) : 0;
  return clampM(forma * 0.75 + (moral - 65) / 140, -1, 1);
}
const clampM = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const AJUSTE_PERFIL: Record<PerfilIA, number> = { formador: 1.1, comprador: 1.15, vendedor: 0.9, conservador: 1.05, apostador: 1 };

/**
 * Menor valor que o clube aceita para vender.
 * @param emDificuldade clube com caixa negativo vende mais barato
 */
export function precoMinimoVenda(valor: number, importancia: Importancia, perfil: PerfilIA, idade: number, emDificuldade: boolean, anosContrato: number, momento = 0): number {
  let m = valor * (importancia === 2 ? 1.55 : importancia === 1 ? 1.25 : importancia === 0 ? 1.0 : 0.78);
  // em alta, o clube segura; em baixa, aceita menos
  m *= 1 + momento * 0.15;
  if (importancia <= 0 && idade >= 30) m *= 0.85;
  m *= AJUSTE_PERFIL[perfil];
  if (perfil === 'formador' && idade <= 21) m *= 1.15;
  if (emDificuldade) m *= 0.82;
  return arredondarValor(m);
}

export type RespostaVenda = { tipo: 'aceita' } | { tipo: 'contraproposta'; valor: number } | { tipo: 'recusa'; motivo: string };

/**
 * Barganha do clube vendedor (uma por jogador e janela). O clube começa pedindo acima do alvo e tem um piso
 * que nunca mostra. Ofertas acima do piso fazem o clube ceder até o meio do caminho; ofertas razoáveis abaixo do
 * piso o fazem baixar um pouco o pedido; ofertas muito baixas gastam a paciência mais rápido.
 */
export interface Barganha { pedido: number; piso: number; paciencia: number; rodadas: number }

export interface RegrasBarganha {
  pedidoInicial: number; // fator sobre o alvo
  piso: number; // fator sobre o alvo
  pisoEmDificuldade: number;
  paciencia: number;
  fechaSeDiferencaAte: number; // fração do pedido: diferença pequena o clube aceita
  concessaoAbaixoDoPiso: number; // quanto do caminho até o piso o clube cede quando a oferta é razoável
  razoavel: number; // oferta >= piso * razoavel ainda é conversa
}

export function iniciarBarganha(alvo: number, emDificuldade: boolean, r: RegrasBarganha): Barganha {
  return { pedido: arredondarValor(alvo * r.pedidoInicial), piso: alvo * (emDificuldade ? r.pisoEmDificuldade : r.piso), paciencia: r.paciencia, rodadas: 0 };
}

export function barganhar(b: Barganha, oferta: number, r: RegrasBarganha): { resposta: RespostaVenda; barganha: Barganha; esgotou: boolean } {
  const nova = { ...b, rodadas: b.rodadas + 1 };
  if (oferta >= b.pedido || (oferta >= b.piso && b.pedido - oferta <= b.pedido * r.fechaSeDiferencaAte)) {
    return { resposta: { tipo: 'aceita' }, barganha: nova, esgotou: false };
  }
  if (oferta >= b.piso) {
    nova.pedido = Math.max(arredondarValor(b.piso), arredondarValor((oferta + b.pedido) / 2));
    if (nova.pedido <= oferta) return { resposta: { tipo: 'aceita' }, barganha: nova, esgotou: false };
    nova.paciencia -= 0.5;
    return { resposta: { tipo: 'contraproposta', valor: nova.pedido }, barganha: nova, esgotou: nova.paciencia <= 0 };
  }
  if (oferta >= b.piso * r.razoavel) {
    nova.pedido = Math.max(arredondarValor(b.piso), arredondarValor(b.pedido - (b.pedido - b.piso) * r.concessaoAbaixoDoPiso));
    nova.paciencia -= 1;
    return { resposta: { tipo: 'contraproposta', valor: nova.pedido }, barganha: nova, esgotou: nova.paciencia <= 0 };
  }
  nova.paciencia -= 2;
  return { resposta: { tipo: 'recusa', motivo: 'A proposta ficou muito abaixo do que o clube espera.' }, barganha: nova, esgotou: nova.paciencia <= 0 };
}

/**
 * Quanto vale para o vendedor receber parcelado: cada mês de espera desconta um pouco e adiar para a próxima temporada mais ainda.
 * Ex.: 50% agora + 50% em 12x começando na próxima temporada ≈ 96% do valor à vista.
 */
export function valorPresentePlano(valor: number, plano: { entrada: number; parcelas: number; adiar: boolean }): number {
  const entrada = Math.min(1, Math.max(0, plano.entrada));
  const desconto = 1 - 0.004 * Math.max(0, plano.parcelas) - (plano.adiar ? 0.03 : 0);
  return valor * (entrada + (1 - entrada) * desconto);
}

/** Verba de transferências para a temporada: parte do caixa + alguns meses de receita, menos se o clube está no vermelho. */
export function verbaTransferencias(saldo: number, receitaMensal: number, reputacao: number): number {
  const meses = 3 * (1 + (reputacao - 60) / 100);
  const v = saldo >= 0 ? saldo * 0.4 + receitaMensal * meses : receitaMensal * 0.8 + saldo * 0.4;
  return Math.max(0, Math.round(v / 100000) * 100000);
}

/** Quanto do valor de uma compra pesa na verba desta temporada (entrada + parcelas que vencem até o fim dela). */
export function custoNaTemporada(valor: number, plano: { entrada: number; parcelas: number; adiar: boolean }, mesesRestantes: number): number {
  const entrada = valor * plano.entrada;
  if (plano.adiar || plano.parcelas <= 0) return Math.round(plano.parcelas <= 0 ? valor : entrada);
  const resto = valor - entrada;
  return Math.round(entrada + resto * Math.min(1, mesesRestantes / plano.parcelas));
}

/** Fator que pede a mais de salário para trocar de clube. */
export function bonusSalarioTransferencia(repAtual: number, repNovo: number): number {
  return clamp(1.1 + (repAtual - repNovo) / 80, 1.0, 1.5);
}

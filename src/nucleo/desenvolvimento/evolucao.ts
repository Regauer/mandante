import { cru, PISO_GERAL, somarNaEscala } from '../entidades/escala';
import { clamp, type Rng } from '../aleatoriedade/rng';
import { overallAtributos, PESOS_POSICAO } from '../entidades/overall';
import { ATR_FISICOS, ATR_GOLEIRO, ATR_JOGO, ATR_MENTAIS, type AtributoJogo, type Jogador, type Posicao } from '../entidades/tipos';
import { CATEGORIAS_GOLEIRO, CATEGORIAS_LINHA } from '../entidades/categorias';
import regrasJson from '../../../dados/evolucao.json';

/** Limite de 1 a 99 com três casas: mais que isso não muda o futebol e só engorda o arquivo salvo. */
const atributo = (v: number, min: number, max: number) => Math.round(clamp(v, min, max) * 1000) / 1000;

const R = regrasJson as Omit<typeof regrasJson, 'inicioDeclinio'> & { inicioDeclinio: Record<Posicao, number> };
const V = regrasJson.veterano;
const MENTAIS_AMADURECEM: AtributoJogo[] = ['decisoes', 'compostura'];

const pertence = (l: readonly string[], a: string) => l.includes(a);
const PESO_QUEDA = Object.fromEntries(ATR_JOGO.map((a) => [a, pertence(ATR_FISICOS, a) ? R.pesoQueda.fisico : pertence(ATR_MENTAIS, a) ? R.pesoQueda.mental : pertence(ATR_GOLEIRO, a) ? R.pesoQueda.goleiro : R.pesoQueda.tecnico])) as Record<AtributoJogo, number>;
/** Corrige os pesos para o GER da posição cair exatamente o previsto na tabela. */
const ESCALA_QUEDA = Object.fromEntries(Object.entries(PESOS_POSICAO).map(([p, w]) => {
  const l = Object.entries(w) as [AtributoJogo, number][];
  return [p, l.reduce((s, [, v]) => s + v, 0) / l.reduce((s, [a, v]) => s + v * PESO_QUEDA[a], 0)];
})) as Record<Posicao, number>;

/** Quanto o GER cai num ano nesta idade, antes de contar a fase. */
export function quedaAnual(pos: Posicao, idade: number): number {
  const anos = idade - R.inicioDeclinio[pos];
  return anos < 0 ? 0 : R.quedaPorAno[Math.min(anos, R.quedaPorAno.length - 1)];
}

/** Nota do momento: o mês pesa metade e a temporada a outra, para um jogo ruim não derrubar ninguém. */
function notaDoMomento(j: Jogador, mediaMes: number): number {
  const t = j.temporada, media = t && t.jogos >= 5 ? t.notaSoma / t.jogos : 0;
  return !mediaMes ? 0 : media ? (mediaMes + media) / 2 : mediaMes;
}

/** Quanto da queda da idade um veterano sente: quase nada para quem joga sempre e bem, tudo para quem fica parado ou vai mal. */
export function pesoDaIdade(j: Jogador, idade: number, minutosMes: number, mediaMes: number): number {
  const boa = V.notaBoa[j.posicao], nota = notaDoMomento(j, mediaMes);
  if (!nota) return V.peso.comum;
  if (nota <= boa - V.fundo) return V.peso.mal;
  if (minutosMes < V.minutosRegular || nota < boa - V.margem) return V.peso.comum;
  if (nota < boa) return V.peso.perto;
  return idade >= V.idadeDura ? V.pesoIdadeDura : V.peso.bem;
}

/**
 * A fase muda o GER em qualquer idade: quem joga muito bem sobe, quem vai mal cai.
 * O saldo da fase tem limite, para ninguém virar craque só por um bom semestre.
 */
/** Atributo com 3 casas: a diferença não se vê e a carreira guardada fica bem menor. */
export function arredondar(j: Jogador) { for (const a in j.atr) j.atr[a as AtributoJogo] = Math.round(j.atr[a as AtributoJogo] * 1000) / 1000; }

export function aplicarFase(rng: Rng, j: Jogador, idade: number, jogosMes: number, media: number) {
  const f = R.forma;
  const saldo = j.saldoFase ?? 0;
  // sem jogar, ou depois que a fase passa, o GER volta aos poucos para o normal do jogador
  const alvo = jogosMes < f.jogosMinimos ? 0 : media >= f.otima ? f.ganho[1] : media >= f.boa ? f.ganho[0] : media <= f.ruim ? -f.perda : 0;
  if (!alvo && !saldo) return;
  const atual = overallAtributos(j.atr, j.posicao);
  // perto do topo da escala fica mais difícil subir
  const d = clamp(saldo * (1 - f.esfria) + alvo * rng.range(0.7, 1.3) * (alvo > 0 ? clamp((f.tetoDificil - atual) / 25, 0.05, 1) * (idade >= 24 ? 1 : 0.5) : 1), f.limite[0], f.limite[1]) - saldo;
  if (!d) return;
  j.saldoFase = saldo + d;
  for (const a in PESOS_POSICAO[j.posicao]) j.atr[a as AtributoJogo] = atributo(j.atr[a as AtributoJogo] + d, 1, 99);
}

/**
 * Evolução mensal (cap. 14.2): depende de idade, potencial oculto, profissionalismo, minutos jogados
 * e qualidade do treino. Jovens que não jogam evoluem menos — empréstimo vira decisão estratégica.
 * @param minutosMes minutos jogados no último mês
 * @param comissao ganho da comissão técnica (1 = nenhum)
 * @param mediaMes nota média do mês (0 = não jogou)
 * @param depois ritmo de quem já passou do arranque e segue jogando (1 = o normal)
 */
export function evoluirMensal(rng: Rng, j: Jogador, idade: number, nivelTreino: number, minutosMes: number, mediaMes = 0, comissao = 1, depois = R.arranque.depois) {
  const pesos = PESOS_POSICAO[j.posicao];
  const atual = overallAtributos(j.atr, j.posicao);
  // nem toda promessa chega lá: quanto mais alto o teto, mais a dedicação pesa
  const desconto = Math.max(0, j.ocultos.potencial - R.promessa.apartirDe) * (1 - (j.pers.profissionalismo + j.ocultos.consistencia) / 200) * R.promessa.peso;
  const margem = cru(j.ocultos.potencial - desconto) - cru(atual);
  const prof = 0.6 + (j.pers.profissionalismo / 100) * 0.8;
  const piso = (idade <= R.minutos.jovemAte ? R.minutos.pisoJovem : R.minutos.piso), minutos = piso + Math.min(1, minutosMes / 270) * (R.minutos.maximo - piso);
  const treino = 0.75 + (nivelTreino / 100) * 0.5;

  // Plano de desenvolvimento: a categoria em foco ganha mais, o resto menos (o total fica parecido)
  const plano = j.plano;
  const categoria = plano && plano.foco !== 'equilibrado' && plano.foco !== 'posicao' ? [...CATEGORIAS_LINHA, ...CATEGORIAS_GOLEIRO].find((c) => c.id === plano.foco) : undefined;
  const emFoco = new Set(categoria ? Object.keys(categoria.pesos) : []);
  if (margem > 0 && idade <= 29) {
    const taxaIdade = R.crescimento.find(([ate]) => idade <= ate)![1];
    const pontos = margem * clamp((R.tetoCrescimento - atual) / 16, 0.12, 1) * taxaIdade * prof * minutos * treino * comissao * rng.range(0.5, 1.5) * (plano?.foco === 'posicao' ? 0.85 : 1) * (atual >= R.arranque.ate && minutosMes >= 180 && idade <= 25 ? depois : 1), ganho = somarNaEscala(atual, pontos) - atual;
    for (const a of new Set([...Object.keys(pesos), ...emFoco]) as Set<AtributoJogo>) {
      const fator = !categoria ? 1 : emFoco.has(a) ? 1.8 : 0.7;
      j.atr[a] = atributo(j.atr[a] + ganho * fator * rng.range(0.5, 1.5), 1, 99);
    }
    if (idade <= 22) j.atr.forca = atributo(j.atr.forca + rng.range(0, 0.4), 1, 99);
  }
  const queda = quedaAnual(j.posicao, idade);
  if (queda) {
    // no piso da escala ninguém cai mais
    const perda = atual <= PISO_GERAL + 0.5 ? 0 : (queda / 12) * ESCALA_QUEDA[j.posicao] * (1.45 - prof * 0.45) * pesoDaIdade(j, idade, minutosMes, mediaMes);
    for (const a of new Set([...Object.keys(pesos), ...ATR_FISICOS]) as Set<AtributoJogo>) j.atr[a] = atributo(j.atr[a] - perda * PESO_QUEDA[a] * rng.range(0.4, 1.6), 1, 99);
  }
  // Aprender uma posição nova: a familiaridade sobe todo mês (mais rápido para jovens e profissionais)
  if (plano?.foco === 'posicao' && plano.posicao && plano.posicao !== j.posicao) {
    const atualFam = j.secundarias[plano.posicao] ?? 30;
    const passo = (idade <= 23 ? 7 : idade <= 28 ? 5 : 3) * (0.7 + j.pers.profissionalismo / 200) * rng.range(0.7, 1.3);
    j.secundarias[plano.posicao] = Math.round(clamp(atualFam + passo, 0, 95));
  }
  if (idade >= 24 && idade <= 32) {
    for (const a of MENTAIS_AMADURECEM) j.atr[a] = atributo(j.atr[a] + rng.range(0, 0.06), 1, 99);
  }
  // Os atributos ficam guardados com decimais internamente; a interface arredonda.
}

/** Partida a partida: quem tem teto alto e geral baixo sobe rápido jogando, até perto de 70. Jogar bem acelera; no banco não há arranque. Devolve quantos pontos subiu. */
export function crescerNoJogo(j: Jogador, idade: number, minutos: number, nota: number, vezes = 1): number {
  const A = R.arranque, peso = A.idades.find(([ate]) => idade <= ate)?.[1]; if (!peso) return 0;
  const atual = overallAtributos(j.atr, j.posicao), falta = j.ocultos.potencial - atual; if (atual >= A.ate || falta < A.minima) return 0;
  const ganho = A.porJogo * vezes * peso * Math.min(1, minutos / 90) * clamp(0.35 + (0.65 * (nota - A.nota[0])) / (A.nota[1] - A.nota[0]), 0.35, 1.6) * Math.min(1, falta / A.falta) * clamp((A.ate + 1 - atual) / A.chega, 0.3, 1);
  for (const a in PESOS_POSICAO[j.posicao]) j.atr[a as AtributoJogo] = atributo(j.atr[a as AtributoJogo] + ganho, 1, 99);
  return ganho;
}

/** Probabilidade de aposentadoria no fim da temporada. Quem ainda é titular e joga bem costuma seguir por mais um ano. */
export function chanceAposentadoria(j: Jogador, idade: number, semClube: boolean): number {
  // na virada do ano as notas já foram para o histórico
  const t = j.temporada.jogos ? j.temporada : j.historico.at(-1), a = V.aposentadoria, emForma = !semClube && !!t && t.jogos >= a.jogos && t.notaSoma / t.jogos >= V.notaBoa[j.posicao] && overallAtributos(j.atr, j.posicao) >= a.nivel;
  return chanceBase(j, idade, semClube) * (emForma ? a.peso : 1);
}
function chanceBase(j: Jogador, idade: number, semClube: boolean): number {
  const ovr = overallAtributos(j.atr, j.posicao);
  if (idade >= 38) return 0.9;
  if (idade >= 35) return 0.35 + (idade - 35) * 0.18;
  if (idade >= 33) return ovr < 61 ? 0.25 : 0.08;
  if (semClube && idade >= 32) return 0.5;
  if (semClube && idade >= 29) return 0.2;
  if (semClube && ovr < 57 && idade >= 21) return 0.45;
  if (idade >= 31 && ovr < 57) return 0.3;
  return 0;
}

/** Recuperação diária de condição física. */
export function recuperarDia(j: Jogador, preparador = 1) {
  if (j.condicao < 100) { const F = regrasJson.folego; j.condicao = Math.min(100, j.condicao + (F.fixo + F.doQueFalta * (100 - j.condicao)) * (F.resistencia[0] + j.atr.resistencia / F.resistencia[1]) * preparador); }
  if (j.naSelecao) j.naSelecao--;
  if (j.lesaoDias > 0) {
    j.lesaoDias--;
    if (j.lesaoDias === 0) { j.lesaoNome = null; j.condicao = Math.min(j.condicao, 70); }
  }
}

export const FISICOS = ATR_FISICOS;

/**
 * Potencial dinâmico: o teto se move conforme o desempenho do mês (só até 27 anos).
 * Jovens que jogam e se destacam podem passar muito do teto original (até +22 aos 19 anos);
 * quem não joga ou joga mal perde um pouco. Sem minutos, nada muda: a estrela só nasce em campo.
 * @returns variação aplicada
 */
export function ajustarPotencial(rng: Rng, j: Jogador, idade: number, jogosMes: number, mediaNota: number, golsMes: number, ovrAtual: number): number {
  const P = R.potencialDinamico, faixa = P.idades.find(([ate]) => idade <= ate); if (!faixa || jogosMes < 2) return 0;
  const base = j.potBase ?? j.ocultos.potencial;
  j.potBase = base;
  const [, fatorIdade, teto] = faixa;
  let d = 0;
  // só desempenho acima do normal mexe no teto; quem joga mal ou pouco cai devagar
  const otima = P.notas.find(([nota], i) => mediaNota >= nota && (i > 0 || jogosMes >= 3));
  if (otima) d = rng.range(otima[1], otima[2]);
  else if (mediaNota <= P.notaRuim && jogosMes >= 3 && idade <= 24) d = -rng.range(0.3, 0.8);
  if (d > 0 && ['ATA', 'PD', 'PE', 'MEI'].includes(j.posicao) && golsMes / jogosMes >= 0.6) d += 0.4;
  // titular regular bem jovem ganha um empurrão a mais
  if (idade <= 20 && jogosMes >= 4 && mediaNota >= 7.2) d += 0.3;
  // quanto mais alto o teto, mais difícil subir (evita uma geração inteira de craques)
  const raridade = clamp((84 - j.ocultos.potencial) / 20, 0.03, 1);
  d *= d > 0 ? fatorIdade * raridade : 1;
  if (d === 0) return 0;
  const novo = clamp(somarNaEscala(j.ocultos.potencial, d), Math.max(ovrAtual, base - 6), Math.min(97, base + teto));
  const real = novo - j.ocultos.potencial;
  j.ocultos.potencial = novo;
  return real;
}

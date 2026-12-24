import type { AtributoJogo, Atributos, Jogador, Posicao } from './tipos';

/**
 * Peso de cada atributo por posição. Usado para:
 * - calcular o overall por posição (resumo para a interface; o motor NÃO usa);
 * - dar o perfil de atributos ao gerador e ao desenvolvimento.
 */
export const PESOS_POSICAO: Record<Posicao, Partial<Record<AtributoJogo, number>>> = {
  GOL: {
    reflexos: 3,
    posicionamentoGol: 2.5,
    umContraUm: 2,
    alcance: 2,
    tempoReacao: 2,
    saidaGol: 1.5,
    jogoAereo: 1.5,
    comunicacao: 1,
    distribuicao: 1,
    defesaPenaltis: 0.5,
    decisoes: 1,
    concentracao: 1,
    compostura: 0.5,
  },
  ZAG: {
    marcacao: 3,
    desarme: 3,
    posicionamento: 3,
    cabeceio: 2.5,
    antecipacao: 2,
    forca: 2,
    impulsao: 1.5,
    concentracao: 1.5,
    velocidade: 1,
    passe: 1,
    decisoes: 1,
    compostura: 1,
  },
  LD: {
    velocidade: 2,
    resistencia: 2,
    cruzamento: 2,
    desarme: 2,
    marcacao: 2,
    posicionamento: 1.5,
    passe: 1.5,
    aceleracao: 1.5,
    drible: 1,
    trabalhoEquipe: 1,
    antecipacao: 1,
  },
  LE: {
    velocidade: 2,
    resistencia: 2,
    cruzamento: 2,
    desarme: 2,
    marcacao: 2,
    posicionamento: 1.5,
    passe: 1.5,
    aceleracao: 1.5,
    drible: 1,
    trabalhoEquipe: 1,
    antecipacao: 1,
  },
  VOL: {
    desarme: 2.5,
    posicionamento: 2.5,
    marcacao: 2,
    antecipacao: 2,
    passe: 2,
    resistencia: 1.5,
    trabalhoEquipe: 1.5,
    decisoes: 1.5,
    forca: 1,
    concentracao: 1,
  },
  MC: {
    passe: 3,
    visao: 2,
    decisoes: 2,
    primeiroToque: 1.5,
    tecnica: 1.5,
    resistencia: 1.5,
    trabalhoEquipe: 1.5,
    desarme: 1,
    posicionamento: 1,
    criatividade: 1,
    chuteLonge: 0.8,
  },
  MEI: {
    passe: 2.5,
    visao: 2.5,
    criatividade: 2,
    tecnica: 2,
    drible: 2,
    primeiroToque: 2,
    decisoes: 1.5,
    finalizacao: 1,
    chuteLonge: 1,
    agilidade: 1,
    compostura: 1,
  },
  PD: {
    velocidade: 2.5,
    aceleracao: 2.5,
    drible: 2.5,
    cruzamento: 2,
    tecnica: 1.5,
    agilidade: 1.5,
    primeiroToque: 1,
    finalizacao: 1,
    criatividade: 1,
    passe: 1,
  },
  PE: {
    velocidade: 2.5,
    aceleracao: 2.5,
    drible: 2.5,
    cruzamento: 2,
    tecnica: 1.5,
    agilidade: 1.5,
    primeiroToque: 1,
    finalizacao: 1,
    criatividade: 1,
    passe: 1,
  },
  ATA: {
    finalizacao: 3,
    compostura: 2,
    primeiroToque: 1.5,
    cabeceio: 1.5,
    antecipacao: 1.5,
    velocidade: 1.5,
    aceleracao: 1.5,
    forca: 1,
    tecnica: 1,
    decisoes: 1,
    drible: 1,
  },
};

const TABELA_PESOS = Object.fromEntries(
  Object.entries(PESOS_POSICAO).map(([p, w]) => {
    const pesos = Object.values(w) as number[];
    return [
      p,
      {
        atributos: Object.keys(w) as AtributoJogo[],
        pesos,
        soma: pesos.reduce((a, b) => a + b, 0),
      },
    ];
  }),
) as Record<Posicao, { atributos: AtributoJogo[]; pesos: number[]; soma: number }>;

/** Overall "cru" dos atributos para uma posição (sem familiaridade). */
export function overallAtributos(atr: Atributos, pos: Posicao): number {
  const t = TABELA_PESOS[pos];
  let soma = 0;

  for (let i = 0; i < t.pesos.length; i++) {
    soma += atr[t.atributos[i]] * t.pesos[i];
  }
  return soma / t.soma;
}

/** Familiaridade do jogador com a posição (0–100). */
export function familiaridade(j: Jogador, pos: Posicao): number {
  if (j.posicao === pos) return 100;
  return j.secundarias[pos] ?? (PROXIMAS.has(j.posicao + pos) ? 45 : 15);
}

const PROXIMAS = new Set([
  'LDLE',
  'PDPE',
  'VOLMC',
  'MCMEI',
  'MEIATA',
  'ZAGVOL',
  'LDPD',
  'LEPE',
  'LELD',
  'PEPD',
  'MCVOL',
  'MEIMC',
  'ATAMEI',
  'VOLZAG',
  'PDLD',
  'PELE',
]);

/** Fator de rendimento fora da posição: 1.0 na posição principal, até ~0.7 em posição estranha. */
export function fatorFamiliaridade(fam: number): number {
  return 0.7 + 0.3 * (fam / 100);
}

export function overall(j: Jogador, pos: Posicao = j.posicao): number {
  return Math.round(overallAtributos(j.atr, pos) * fatorFamiliaridade(familiaridade(j, pos)));
}

/** Converte escala interna 1–100 para exibição 1–20. */
export function para20(v: number): number {
  return Math.max(1, Math.min(20, Math.ceil(v / 5)));
}

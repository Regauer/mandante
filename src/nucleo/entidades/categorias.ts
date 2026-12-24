/**
 * Categorias de exibição da ficha (estilo "modo carreira"): cada categoria resume alguns atributos com pesos próprios.
 * Só para a interface; o motor de partidas usa os atributos individuais. Pesos e nomes são do Mandante.
 */
import type { AtributoJogo, Atributos, Posicao } from './tipos';

export interface Categoria {
  id: string;
  nome: string;
  sigla: string;
  pesos: Partial<Record<AtributoJogo, number>>;
}

export const CATEGORIAS_LINHA: Categoria[] = [
  { id: 'ritmo', nome: 'Ritmo', sigla: 'RIT', pesos: { aceleracao: 0.45, velocidade: 0.55 } },
  {
    id: 'finalizacao',
    nome: 'Finalização',
    sigla: 'FIN',
    pesos: {
      finalizacao: 0.5,
      chuteLonge: 0.2,
      compostura: 0.15,
      bolasParadas: 0.05,
      cabeceio: 0.1,
    },
  },
  {
    id: 'passe',
    nome: 'Passe',
    sigla: 'PAS',
    pesos: { passe: 0.35, visao: 0.25, cruzamento: 0.2, criatividade: 0.1, bolasParadas: 0.1 },
  },
  {
    id: 'drible',
    nome: 'Drible',
    sigla: 'DRI',
    pesos: { drible: 0.35, primeiroToque: 0.2, tecnica: 0.2, agilidade: 0.15, equilibrio: 0.1 },
  },
  {
    id: 'defesa',
    nome: 'Defesa',
    sigla: 'DEF',
    pesos: { desarme: 0.3, marcacao: 0.3, posicionamento: 0.2, antecipacao: 0.1, cabeceio: 0.1 },
  },
  {
    id: 'fisico',
    nome: 'Físico',
    sigla: 'FIS',
    pesos: { forca: 0.3, resistencia: 0.3, impulsao: 0.15, agressividade: 0.1, equilibrio: 0.15 },
  },
];

export const CATEGORIAS_GOLEIRO: Categoria[] = [
  { id: 'reflexos', nome: 'Reflexos', sigla: 'REF', pesos: { reflexos: 0.7, tempoReacao: 0.3 } },
  {
    id: 'posGol',
    nome: 'Posicionamento',
    sigla: 'POS',
    pesos: { posicionamentoGol: 0.7, concentracao: 0.15, comunicacao: 0.15 },
  },
  { id: 'saidas', nome: 'Saídas', sigla: 'SAI', pesos: { saidaGol: 0.5, umContraUm: 0.5 } },
  { id: 'aereo', nome: 'Jogo aéreo', sigla: 'AER', pesos: { jogoAereo: 0.6, alcance: 0.4 } },
  { id: 'pes', nome: 'Jogo com os pés', sigla: 'PES', pesos: { distribuicao: 0.7, passe: 0.3 } },
  {
    id: 'penaltis',
    nome: 'Pênaltis',
    sigla: 'PEN',
    pesos: { defesaPenaltis: 0.7, compostura: 0.3 },
  },
];

/** Atributos que não entram em nenhuma categoria principal: aparecem na aba "Mentalidade". */
export const MENTALIDADE: AtributoJogo[] = [
  'decisoes',
  'concentracao',
  'lideranca',
  'determinacao',
  'trabalhoEquipe',
  'compostura',
  'agressividade',
  'criatividade',
  'antecipacao',
  'posicionamento',
];

export function categoriasDa(pos: Posicao): Categoria[] {
  return pos === 'GOL' ? CATEGORIAS_GOLEIRO : CATEGORIAS_LINHA;
}

export function notaCategoria(c: Categoria, atr: (a: AtributoJogo) => number): number {
  let s = 0,
    p = 0;

  for (const k in c.pesos) {
    const a = k as AtributoJogo;
    s += atr(a) * (c.pesos[a] ?? 0);
    p += c.pesos[a] ?? 0;
  }
  return Math.max(1, Math.min(99, Math.round(s / p)));
}

export function notasCategorias(
  pos: Posicao,
  atr: Atributos | ((a: AtributoJogo) => number),
): { categoria: Categoria; nota: number }[] {
  const ler = typeof atr === 'function' ? atr : (a: AtributoJogo) => atr[a];
  return categoriasDa(pos).map((c) => ({ categoria: c, nota: notaCategoria(c, ler) }));
}

/** Faixa de cor da nota (1–99), igual para nota geral, categorias e atributos. */
export function faixaNota(v: number): 'n1' | 'n2' | 'n3' | 'n4' | 'n5' {
  return v < 50 ? 'n1' : v < 65 ? 'n2' : v < 75 ? 'n3' : v < 85 ? 'n4' : 'n5';
}

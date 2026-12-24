import type { Posicao } from './tipos';

/**
 * Características (estilo de jogo) de cada jogador.
 * Elas mudam ONDE o jogador se posiciona e O QUE ele tenta fazer no motor de partidas,
 * para que um jogador de geral mais baixo possa ser a peça certa para uma função.
 */
export const CARACTERISTICAS = {
  caiPelasPontas: {
    nome: 'Cai pelas pontas',
    descricao: 'Meia que abre pelos lados do campo para criar e cruzar.',
    posicoes: ['MC', 'MEI', 'ATA'],
  },
  chegaNaArea: {
    nome: 'Chega na área',
    descricao: 'Infiltra na área adversária para finalizar.',
    posicoes: ['MC', 'MEI', 'PD', 'PE', 'VOL'],
  },
  armadorRecuado: {
    nome: 'Armador recuado',
    descricao: 'Recua para buscar a bola e lança de trás.',
    posicoes: ['VOL', 'MC', 'MEI'],
  },
  pivo: {
    nome: 'Pivô',
    descricao: 'Centroavante de referência: segura a bola e ganha pelo alto.',
    posicoes: ['ATA'],
  },
  atacaEspaco: {
    nome: 'Ataca o espaço',
    descricao: 'Corre nas costas da defesa atrás de lançamentos.',
    posicoes: ['ATA', 'PD', 'PE', 'MEI'],
  },
  driblador: {
    nome: 'Driblador',
    descricao: 'Parte para cima do marcador sempre que pode.',
    posicoes: ['PD', 'PE', 'MEI', 'ATA', 'LD', 'LE'],
  },
  chuteDeLonge: {
    nome: 'Chute de longe',
    descricao: 'Arrisca finalizações de fora da área.',
    posicoes: ['MC', 'MEI', 'VOL', 'PD', 'PE', 'ATA'],
  },
  cabeceador: {
    nome: 'Cabeceador',
    descricao: 'Procura o cruzamento e é forte no jogo aéreo.',
    posicoes: ['ATA', 'ZAG'],
  },
  lateralApoiador: {
    nome: 'Lateral apoiador',
    descricao: 'Sobe para o ataque e cruza, mas deixa espaço atrás.',
    posicoes: ['LD', 'LE'],
  },
  marcadorImplacavel: {
    nome: 'Marcador implacável',
    descricao: 'Persegue o adversário e se envolve em mais disputas.',
    posicoes: ['ZAG', 'VOL', 'LD', 'LE', 'MC'],
  },
  garcom: {
    nome: 'Garçom',
    descricao: 'Procura o passe decisivo para frente.',
    posicoes: ['MC', 'MEI', 'PD', 'PE'],
  },
  oportunista: {
    nome: 'Oportunista',
    descricao: 'Aparece no lugar certo para rebotes e sobras.',
    posicoes: ['ATA'],
  },
  cadenciador: {
    nome: 'Cadenciador',
    descricao: 'Segura a bola, toca curto e acalma o jogo.',
    posicoes: ['VOL', 'MC', 'MEI'],
  },
  lider: {
    nome: 'Líder',
    descricao: 'Organiza e motiva o time em campo.',
    posicoes: ['GOL', 'ZAG', 'VOL', 'MC', 'ATA'],
  },
} as const satisfies Record<
  string,
  { nome: string; descricao: string; posicoes: readonly Posicao[] }
>;

export type Caracteristica = keyof typeof CARACTERISTICAS;

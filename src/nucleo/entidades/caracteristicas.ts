import type { Posicao } from './tipos';

/**
 * Características (estilo de jogo) de cada jogador.
 * Elas mudam ONDE o jogador se posiciona e O QUE ele tenta fazer no motor de partidas,
 * para que um jogador de geral mais baixo possa ser a peça certa para uma função.
 */
export const CARACTERISTICAS = {
  caiPelasPontas: { nome: 'Cai pelas pontas', descricao: 'Meia que abre pelos lados do campo para criar e cruzar.', posicoes: ['MC', 'MEI', 'ATA'] },
  chegaNaArea: { nome: 'Chega na área', descricao: 'Infiltra na área adversária para finalizar.', posicoes: ['MC', 'MEI', 'PD', 'PE', 'VOL'] },
  armadorRecuado: { nome: 'Armador recuado', descricao: 'Recua para buscar a bola e lança de trás.', posicoes: ['VOL', 'MC', 'MEI'] },
  pivo: { nome: 'Pivô', descricao: 'Centroavante de referência: segura a bola e ganha pelo alto.', posicoes: ['ATA'] },
  atacaEspaco: { nome: 'Ataca o espaço', descricao: 'Corre nas costas da defesa atrás de lançamentos.', posicoes: ['ATA', 'PD', 'PE', 'MEI'] },
  driblador: { nome: 'Driblador', descricao: 'Parte para cima do marcador sempre que pode.', posicoes: ['PD', 'PE', 'MEI', 'ATA', 'LD', 'LE'] },
  chuteDeLonge: { nome: 'Chute de longe', descricao: 'Arrisca finalizações de fora da área.', posicoes: ['MC', 'MEI', 'VOL', 'PD', 'PE', 'ATA'] },
  cabeceador: { nome: 'Cabeceador', descricao: 'Procura o cruzamento e é forte no jogo aéreo.', posicoes: ['ATA', 'ZAG'] },
  lateralApoiador: { nome: 'Lateral apoiador', descricao: 'Sobe para o ataque e cruza, mas deixa espaço atrás.', posicoes: ['LD', 'LE'] },
  marcadorImplacavel: { nome: 'Marcador implacável', descricao: 'Persegue o adversário e se envolve em mais disputas.', posicoes: ['ZAG', 'VOL', 'LD', 'LE', 'MC'] },
  garcom: { nome: 'Garçom', descricao: 'Procura o passe decisivo para frente.', posicoes: ['MC', 'MEI', 'PD', 'PE'] },
  oportunista: { nome: 'Oportunista', descricao: 'Aparece no lugar certo para rebotes e sobras.', posicoes: ['ATA'] },
  cadenciador: { nome: 'Cadenciador', descricao: 'Segura a bola, toca curto e acalma o jogo.', posicoes: ['VOL', 'MC', 'MEI'] },
  saiJogando: { nome: 'Sai jogando', descricao: 'Goleiro com pé de jogador de linha: começa a jogada sem rifar a bola.', posicoes: ['GOL'] },
  pegadorPenalti: { nome: 'Pegador de pênalti', descricao: 'Lê o batedor e cresce na hora da cobrança.', posicoes: ['GOL'] },
  donoDaArea: { nome: 'Dono da área', descricao: 'Sai do gol e corta os cruzamentos.', posicoes: ['GOL'] },
  reflexoDeGato: { nome: 'Reflexo de gato', descricao: 'Defende à queima-roupa.', posicoes: ['GOL'] },
  zagueiroConstrutor: { nome: 'Zagueiro construtor', descricao: 'Começa o ataque lá de trás, com passe limpo.', posicoes: ['ZAG'] },
  antecipa: { nome: 'Antecipa o lance', descricao: 'Lê o passe e chega antes do atacante.', posicoes: ['ZAG', 'VOL', 'LD', 'LE', 'MC'] },
  xerife: { nome: 'Xerife', descricao: 'Ganha no corpo e pelo alto; manda na área.', posicoes: ['ZAG', 'VOL'] },
  lateralPorDentro: { nome: 'Lateral por dentro', descricao: 'Entra pelo meio para armar, em vez de correr pela linha.', posicoes: ['LD', 'LE'] },
  lateralMarcador: { nome: 'Lateral marcador', descricao: 'Sobe pouco e fecha o lado dele.', posicoes: ['LD', 'LE'] },
  incansavel: { nome: 'Incansável', descricao: 'Vai e volta o jogo inteiro sem cair de ritmo.', posicoes: ['LD', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE'] },
  marcaNaFrente: { nome: 'Marca na frente', descricao: 'Primeiro defensor do time: aperta a saída de bola do rival.', posicoes: ['ATA', 'PD', 'PE', 'MEI'] },
  bolaParada: { nome: 'Mestre da bola parada', descricao: 'Perigoso em falta, escanteio e pênalti.', posicoes: ['ZAG', 'LD', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA'] },
  cortaParaDentro: { nome: 'Corta para dentro', descricao: 'Ponta de pé trocado: puxa para o meio e chuta.', posicoes: ['PD', 'PE'] },
  vaiAoFundo: { nome: 'Vai ao fundo', descricao: 'Passa pelo marcador por fora e cruza.', posicoes: ['PD', 'PE', 'LD', 'LE'] },
  carregaABola: { nome: 'Carrega a bola', descricao: 'Arranca com ela no pé e quebra a marcação.', posicoes: ['ZAG', 'LD', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE'] },
  falsoNove: { nome: 'Falso nove', descricao: 'Centroavante que recua para tabelar e armar.', posicoes: ['ATA'] },
  dePrimeira: { nome: 'Finaliza de primeira', descricao: 'Chuta sem dominar quando a bola chega na área.', posicoes: ['ATA', 'MEI', 'PD', 'PE'] },
  viraOJogo: { nome: 'Vira o jogo', descricao: 'Muda a bola de lado com passe longo certeiro.', posicoes: ['ZAG', 'LD', 'LE', 'VOL', 'MC', 'MEI'] },
  lider: { nome: 'Líder', descricao: 'Organiza e motiva o time em campo.', posicoes: ['GOL', 'ZAG', 'VOL', 'MC', 'ATA'] },
} as const satisfies Record<string, { nome: string; descricao: string; posicoes: readonly Posicao[] }>;

export type Caracteristica = keyof typeof CARACTERISTICAS;

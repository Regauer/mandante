/**
 * Modo de jogo (dificuldade). Os valores ficam em dados/modos.json; aqui só o formato.
 * O modo escolhido é copiado para o save, então mudar o arquivo não altera carreiras em andamento.
 */
export interface ModoJogo {
  id: string;
  nome: string;
  resumo: string;
  paraQuem: string;
  detalhes: string[];

  /** Confiança da diretoria ao assumir um clube (0–100). */
  confiancaInicial: number;

  /** Multiplica as quedas de confiança. */
  multPerdaConfianca: number;

  /** Multiplica as altas de confiança. */
  multGanhoConfianca: number;

  /** Demissão durante a temporada quando a confiança chega a este valor. */
  limiteDemissaoJogo: number;

  /** Demissão no fim da temporada abaixo deste valor. */
  limiteDemissaoFim: number;

  /** Multiplica TV, patrocínio, sócios e bilheteria do clube do gestor. */
  multReceitaGestor: number;

  /** Caixa ao assumir: o real do clube, garantido positivo, ou reforçado. */
  saldoInicialGestor: 'sorteado' | 'positivo' | 'reforcado';

  /** Juros mensais sobre saldo negativo (todos os clubes). */
  jurosDivida: number;

  /** Multiplica o salário que os jogadores pedem ao gestor. */
  multSalarioPedido: number;

  /** Pontos de reputação a mais que o jogador tolera para aceitar o clube. */
  folgaAceitacao: number;

  /** Multiplica a duração das lesões dos jogadores do gestor. */
  multLesoes: number;

  /** 0 = informação exata; 1 = olheiro erra até ~2 pontos (escala 1–20) em jogadores de outros clubes. */
  neblina: number;

  /** Multiplica a largura da faixa de potencial estimada. */
  larguraOlheiro: number;

  /** O que acontece quando o clube do gestor quebra: fim de carreira, resgate da diretoria (1 por temporada) ou renegociação automática. */
  falencia: 'fimDeCarreira' | 'resgate' | 'renegociar';

  /** Juros mensais de empréstimo bancário. */
  jurosEmprestimo: number;

  /** A diretoria e a comissão dão conselhos quando o gestor se complica (finanças, folha, resultados). */
  ajudaDiretoria: boolean;

  /** A diretoria faz pedidos, sugestões e cobranças ao longo da temporada. */
  pedidosDiretoria: boolean;

  /** Falhar num pedido não tira confiança: só há bônus para quem cumpre. */
  pedidosSemCobranca?: boolean;

  /** Potencial muda com o desempenho em campo. */
  potencialDinamico: boolean;

  /** Multiplica o prêmio das metas da temporada (1 quando ausente). */
  multMetas?: number;

  /** O clube do gestor começa com as dívidas históricas dele. Desligado, começa limpo. */
  dividasReais?: boolean;

  /** Tática sugerida contra o próximo adversário: a melhor de todas ou só uma das boas. Ausente = boa. */
  sugestaoTatica?: 'melhor' | 'boa';

  /** Interface enxuta: esconde dívidas, empréstimos e detalhes de gestão. */
  simplificado: boolean;
}

/** Valores que faltam em saves e modos antigos. */
export const MODO_EXTRAS_PADRAO: Pick<
  ModoJogo,
  | 'falencia'
  | 'jurosEmprestimo'
  | 'ajudaDiretoria'
  | 'pedidosDiretoria'
  | 'potencialDinamico'
  | 'simplificado'
> = {
  falencia: 'resgate',
  jurosEmprestimo: 0.015,
  ajudaDiretoria: true,
  pedidosDiretoria: true,
  potencialDinamico: true,
  simplificado: false,
};

// na escala interna 1–100
export const ERRO_MAXIMO_NEBLINA = 9;

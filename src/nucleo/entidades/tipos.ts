import type { ModoJogo } from './modo';
/** Entidades do núcleo. Escala de atributos: 1 a 100. */
import type { Caracteristica } from './caracteristicas';
export type { Caracteristica } from './caracteristicas';

export const POSICOES = ['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA'] as const;
export type Posicao = (typeof POSICOES)[number];

export const NOME_POSICAO: Record<Posicao, string> = {
  GOL: 'Goleiro', LD: 'Lateral direito', ZAG: 'Zagueiro', LE: 'Lateral esquerdo', VOL: 'Volante',
  MC: 'Meio-campista', MEI: 'Meia ofensivo', PD: 'Ponta direita', PE: 'Ponta esquerda', ATA: 'Atacante',
};

export const ATR_TECNICOS = ['passe', 'finalizacao', 'drible', 'primeiroToque', 'cruzamento', 'cabeceio', 'desarme', 'marcacao', 'visao', 'tecnica', 'bolasParadas', 'chuteLonge'] as const;
export const ATR_FISICOS = ['velocidade', 'aceleracao', 'forca', 'resistencia', 'agilidade', 'equilibrio', 'impulsao', 'coordenacao'] as const;
export const ATR_MENTAIS = ['decisoes', 'concentracao', 'posicionamento', 'antecipacao', 'lideranca', 'criatividade', 'trabalhoEquipe', 'determinacao', 'agressividade', 'compostura'] as const;
export const ATR_GOLEIRO = ['reflexos', 'posicionamentoGol', 'saidaGol', 'umContraUm', 'jogoAereo', 'alcance', 'comunicacao', 'distribuicao', 'defesaPenaltis', 'tempoReacao'] as const;
export const ATR_PERSONALIDADE = ['profissionalismo', 'ambicao', 'lealdade', 'temperamento', 'adaptabilidade', 'pressao'] as const;
export const ATR_OCULTOS = ['consistencia', 'jogosGrandes', 'propensaoLesao', 'versatilidade'] as const;

export const ATR_JOGO = [...ATR_TECNICOS, ...ATR_FISICOS, ...ATR_MENTAIS, ...ATR_GOLEIRO] as const;
export type AtributoJogo = (typeof ATR_JOGO)[number];
export type AtributoFisico = (typeof ATR_FISICOS)[number];
export type Atributos = Record<AtributoJogo, number>;
export type Personalidade = Record<(typeof ATR_PERSONALIDADE)[number], number>;
export type Ocultos = Record<(typeof ATR_OCULTOS)[number], number> & {
  /** Teto do "overall" na posição principal. Nunca exibido diretamente. */
  potencial: number;
};

export interface EstatTemporada {
  jogos: number;
  minutos: number;
  gols: number;
  assistencias: number;
  notaSoma: number;
  amarelos: number;
  vermelhos: number;
}

export interface HistoricoJogador extends EstatTemporada {
  temporada: number;
  clubeId: string | null;
}

export interface Contrato {
  salario: number; // R$ por mês
  /** Último ano de contrato (vence no fim desta temporada). */
  fim: number;
}

export interface Jogador {
  id: string;
  nome: string;
  apelido: string; // nome curto exibido
  nacionalidade: string;
  anoNascimento: number;
  altura: number; // cm
  peso: number; // kg
  pe: 'D' | 'E' | 'A';
  posicao: Posicao;
  /** Familiaridade 0–100 com posições secundárias. */
  secundarias: Partial<Record<Posicao, number>>;
  /** Plano de desenvolvimento escolhido pelo gestor: categoria em foco ou nova posição a aprender. */
  plano?: PlanoDesenvolvimento;
  atr: Atributos;
  /** Estilo de jogo: muda posicionamento e decisões no motor. */
  caracteristicas: Caracteristica[];
  /** true quando o estilo veio de descrições públicas do jogador real; senão foi estimado pelos atributos. */
  estiloReal?: boolean;
  /** Descrição de como ele joga (pacote real). */
  comoJoga?: string;
  /** Pontos fortes e fracos conhecidos (pacote real). */
  fortes?: string[];
  fracos?: string[];
  /** Confiança da pesquisa sobre esse jogador. */
  confiancaDados?: 'alta' | 'média' | 'baixa';
  /** Foto no pacote de universo (ex.: real/fotos/gre-fulano.jpg). */
  foto?: string;
  pers: Personalidade;
  ocultos: Ocultos;
  clubeId: string | null;
  contrato: Contrato | null;
  /** Condição física 0–100. */
  condicao: number;
  moral: number; // 0–100
  lesaoDias: number;
  lesaoNome: string | null;
  /** Já recebeu tratamento intensivo nesta lesão. */
  lesaoTratada?: boolean;
  /** "Como joga" deduzido do físico, sem descrição pública. */
  estiloDeduzido?: boolean;
  /** Voltou antes da alta: risco de recaída no próximo jogo. */
  riscoRecaida?: boolean;
  /** Dias das últimas partidas disputadas (para lesões por desgaste). */
  ultimosJogos?: number[];
  suspensoJogos: number;
  temporada: EstatTemporada;
  /** Minutos acumulados na última evolução mensal (para medir minutos do mês). */
  minutosRef: number;
  /** Referências para o potencial dinâmico e para mostrar evolução. */
  jogosRef?: number;
  notaRef?: number;
  golsRef?: number;
  potBase?: number;
  ovrMes?: number;
  ovrTemporada?: number;
  historico: HistoricoJogador[];
  /** Estimativa do potencial vista pelo clube (faixa), recalculada pelo olheiro. */
  potEstimado: [number, number];
}

export type Mentalidade = 'defensiva' | 'equilibrada' | 'ofensiva';
export type Nivel3 = 'baixa' | 'media' | 'alta';
export type Ritmo = 'lento' | 'normal' | 'rapido';
export type FormacaoId = '4-4-2' | '4-3-3' | '4-2-3-1' | '3-5-2' | '4-1-4-1';

export interface Tatica {
  formacao: FormacaoId;
  mentalidade: Mentalidade;
  pressao: Nivel3;
  linha: Nivel3;
  ritmo: Ritmo;
  /** Escalação manual: id do jogador por vaga da formação (11). null = automática. */
  escalacao: (string | null)[] | null;
  /** Posições desenhadas pelo gestor (arrastando no campo). null = posições da formação. */
  posicoes?: { pos: Posicao; x: number; y: number }[] | null;
}

export type PerfilIA = 'formador' | 'comprador' | 'vendedor' | 'conservador' | 'apostador';

/** Dívida de longo prazo paga em parcelas (dívida histórica do clube ou empréstimo bancário). */
export interface Divida {
  id: string;
  descricao: string;
  /** Quanto ainda falta pagar. */
  saldoDevedor: number;
  /** Parcela mensal (juros já embutidos). */
  parcela: number;
  /** Juros ao mês sobre o saldo devedor. */
  juros: number;
  /** Ritmo de pagamento escolhido pelo gestor (mínimo, normal ou acelerado) e a parcela de referência. */
  ritmo?: 'minimo' | 'normal' | 'acelerado';
  parcelaBase?: number;
  /** Parcelas não pagas por falta de caixa (acumulam com juros e multa). */
  atrasos?: number;
  /** Primeiro dia em que a parcela é cobrada (parcelas adiadas para a próxima temporada). */
  inicio?: number;
  /** true para empréstimo pedido pelo gestor. */
  emprestimo: boolean;
}

export interface Financas {
  saldo: number;
  /** Dívidas de longo prazo, pagas mês a mês. */
  dividas?: Divida[];
  /** Meses seguidos com caixa abaixo do limite de crédito (risco de falência). */
  mesesNoVermelho?: number;
  /** Limite de folha salarial mensal definido pela diretoria. */
  limiteFolha: number;
  /** Acumulados da temporada, para relatórios. */
  receitasTemporada: Record<string, number>;
  despesasTemporada: Record<string, number>;
}

export interface Clube {
  id: string;
  nome: string;
  nomeCurto: string;
  sigla: string;
  cidade: string;
  cores: [string, string];
  /** Caminho da imagem do escudo no pacote de universo (opcional; sem ela o jogo desenha um escudo genérico). */
  escudo?: string;
  reputacao: number; // 1–100
  torcida: number; // em milhares
  estadio: { nome: string; capacidade: number };
  natureza: 'associativo' | 'saf';
  nivelBase: number; // 1–100: estrutura das categorias de base
  nivelTreino: number; // 1–100: estrutura do CT
  perfilIA: PerfilIA;
  divisaoId: string;
  tatica: Tatica;
  financas: Financas;
  precoIngresso: number;
}

export interface RegraCompeticao {
  id: string;
  nome: string;
  nomeCurto: string;
  nivel: number;
  turnos: number;
  pontos: { vitoria: number; empate: number; derrota: number };
  acesso?: { para: string; vagas: number };
  rebaixamento?: { para: string; vagas: number };
  premioPorPosicao: number[]; // R$ por posição final (índice 0 = campeão)
  cotaTvMensalBase: number;
  cotaTvPorReputacao: number;
  /** Rodada inicial: mês (1–12) e dia aproximado. */
  inicio: { mes: number; dia: number };
  fim: { mes: number; dia: number };
  /** Liga que é grupo de uma competição maior (ex.: Série D). Não conta título nem prêmios próprios. */
  grupo?: { de: string; rotulo: string };
  /** Campeonato estadual (primeira fase em pontos corridos; o mata-mata é a copa `copa`). Não mexe em divisão nem reputação. */
  estadual?: { uf: string; copa: string };
  /** País da competição (código de 3 letras; ausente = Brasil). */
  pais?: string;
  nomePais?: string;
  /** Grupo de copa continental (Libertadores/Sul-Americana): fora do acesso, da tabela de títulos e do objetivo. */
  continental?: { copa: string; rotulo: string };
  /** Confederação (CONMEBOL, UEFA, AFC, CAF, CONCACAF, OFC). */
  confed?: string;
  /** Datas fixas das rodadas (ex.: grupos do Mundial). */
  datas?: { mes: number; dia: number }[];
  /** Dia da semana fixo das rodadas (0 = domingo … 6 = sábado). Ausente: domingos e, se faltar data, quartas. */
  diaSemana?: number;
}

export interface Competicao extends RegraCompeticao {
  clubes: string[];
}

export interface GolPartida {
  minuto: number;
  clubeId: string;
  jogadorId: string;
  assistenciaId: string | null;
  tipo: 'normal' | 'cabeca' | 'penalti' | 'falta' | 'contra';
}

export interface EstatTime {
  posse: number; // %
  finalizacoes: number;
  noAlvo: number;
  xg: number;
  escanteios: number;
  faltas: number;
  amarelos: number;
  vermelhos: number;
  passes: number;
  passesCertos: number;
  impedimentos: number;
}

export interface Partida {
  id: string;
  competicaoId: string;
  rodada: number;
  dia: number;
  mandanteId: string;
  visitanteId: string;
  jogada: boolean;
  placar?: [number, number];
  gols?: GolPartida[];
  estat?: [EstatTime, EstatTime];
  /** Notas e participação dos jogadores (só guardado para partidas detalhadas). */
  notas?: Record<string, number>;
  escalacoes?: [string[], string[]];
  eventos?: EventoPartida[];
  publico?: number;
  /** Mata-mata: nome da fase, pênaltis e quem avançou. */
  fase?: string;
  penaltis?: [number, number];
  arbitro?: string;
  /** Melhor em campo (partidas detalhadas). */
  melhorId?: string;
  vencedorId?: string;
}

export type TipoEvento =
  | 'inicio' | 'intervalo' | 'fim'
  | 'passe' | 'passeErrado' | 'drible' | 'desarme' | 'conducao' | 'cruzamento'
  | 'finalizacao' | 'defesa' | 'fora' | 'bloqueio' | 'gol'
  | 'falta' | 'amarelo' | 'vermelho' | 'escanteio' | 'penalti' | 'substituicao' | 'lesao';

export interface EventoPartida {
  min: number;
  seg: number;
  tipo: TipoEvento;
  /** 0 = mandante, 1 = visitante */
  lado: 0 | 1;
  jogadorId?: string;
  outroId?: string;
  /** Zona da bola no referencial do mandante (x 0–11, y 0–7). */
  x: number;
  y: number;
  xg?: number;
  texto?: string;
}

export interface Objetivo {
  posicaoMaxima: number;
  texto: string;
}

export interface Gestor {
  nome: string;
  clubeId: string | null;
  reputacao: number; // 1–100
  confianca: number; // 0–100 (confiança da diretoria no clube atual)
  objetivo: Objetivo | null;
  historico: { temporada: number; clubeId: string; competicaoId: string; posicao: number; objetivo: number; jogos: number; vitorias: number; empates: number; derrotas: number }[];
  titulos: { temporada: number; competicaoId: string; clubeId: string }[];
  demissoes: number;
  ofertas: string[]; // ids de clubes que ofereceram emprego
  /** Motivo do fim da carreira (ex.: falência no modo Realista). */
  carreiraEncerrada?: string;
  /** Verba de transferências da temporada (definida pela diretoria). */
  orcamento?: OrcamentoTemporada;
  /** Dinheiro que o gestor injetou nos clubes. */
  aportes?: number;
  /** Último dia em que cada tipo de aviso foi dado (evita repetir conselhos). */
  avisos?: Record<string, number>;
  /** Dia em que assumiu o clube atual. */
  desde?: number;
  taticasSalvas?: { nome: string; tatica: Tatica }[];
  /** Passo atual do guia para iniciantes (ausente = guia desligado). */
  tutorial?: number;
  conquistas?: { id: string; dia: number; temporada: number; clubeId: string | null }[];
  /** Contadores de carreira para conquistas e recordes. */
  jogosTotal?: number;
  vitoriasSeguidas?: number;
  invicto?: number;
  recordes?: Partial<Record<'maiorVitoria' | 'maiorSequencia' | 'maiorInvencibilidade' | 'maiorPublico' | 'maiorVenda' | 'maiorCompra', { valor: number; texto: string; temporada: number }>>;
  /** Temporada em que a diretoria já fez o resgate financeiro. */
  resgateTemporada?: number;
}

export type TipoMensagem = 'diretoria' | 'comissao' | 'jogador' | 'imprensa' | 'sistema';

export interface Mensagem {
  id: string;
  dia: number;
  tipo: TipoMensagem;
  titulo: string;
  texto: string;
  lida: boolean;
  importante: boolean;
  /** Ação que a mensagem pede ao gestor (ex.: responder a uma proposta). */
  acao?: AcaoMensagem;
  /** Resolvida: o gestor já respondeu. */
  resolvida?: string;
  /** Quem escreveu (para mostrar nome, cargo e rosto). */
  remetente?: Remetente;
}

export interface Remetente {
  nome: string;
  cargo: string;
  /** Semente do retrato. */
  semente: string;
  idade: number;
  feminino?: boolean;
  jogadorId?: string;
  clubeId?: string;
}

export type TipoPedido = 'contratar' | 'contratarJovem' | 'minutosJovens' | 'reduzirFolha' | 'vender' | 'posicao' | 'invicto' | 'gols' | 'naoVender';

/** Pedido, sugestão ou exigência da diretoria. */
export type FocoTreino = 'equilibrado' | 'ritmo' | 'finalizacao' | 'passe' | 'drible' | 'defesa' | 'fisico' | 'reflexos' | 'posGol' | 'saidas' | 'aereo' | 'pes' | 'penaltis' | 'posicao';
export interface PlanoDesenvolvimento { foco: FocoTreino; posicao?: Posicao }

export interface PedidoDiretoria {
  id: string;
  modeloId: string;
  tipo: TipoPedido;
  titulo: string;
  texto: string;
  obrigatorio: boolean;
  recompensa: number;
  penalidade: number;
  criado: number;
  prazo: number;
  /** Parâmetros: posição, número-alvo, valor, jogador e linha de base para medir progresso. */
  pos?: Posicao;
  alvo: number;
  jogadorId?: string;
  base: number;
  status: 'aberto' | 'cumprido' | 'falhou';
}

export type AcaoMensagem =
  | { tipo: 'propostaRecebida'; propostaId: string }
  | { tipo: 'pedidoDiretoria'; pedidoId: string }
  | { tipo: 'pedidoJogador'; jogadorId: string; pedido: 'aumento' | 'minutos' | 'sair' };

/** Proposta de um clube da IA por um jogador do gestor. */
export interface PropostaRecebida {
  id: string;
  jogadorId: string;
  clubeId: string;
  valor: number;
  /** Até quanto o comprador iria (oculto do gestor). */
  teto: number;
  dia: number;
  expira: number;
  contrapropostas: number;
  /** Quanto o comprador quer o jogador. */
  interesse?: 'baixo' | 'medio' | 'alto';
}

/** Boato da imprensa: pode virar negócio ou esfriar. */
export interface Rumor { id: string; jogadorId: string; clubeId: string; dia: number; preco: number; verdadeiro: boolean }

/** Valor já acertado com o clube vendedor; falta o contrato com o jogador. */
export interface AcordoTransferencia {
  jogadorId: string;
  clubeId: string;
  valor: number;
  expira: number;
  /** Pagamento antigo: 40% à vista e o resto em 12 parcelas. */
  parcelado?: boolean;
  /** Plano de pagamento escolhido pelo gestor. */
  plano?: PlanoPagamento;
}

/** Como o comprador paga uma transferência: entrada agora e o resto em parcelas mensais, podendo começar na próxima temporada. */
export interface PlanoPagamento { entrada: number; parcelas: number; adiar: boolean }

/** Verba de transferências que a diretoria libera para a temporada. */
export interface OrcamentoTemporada { temporada: number; verba: number; gasto: number; vendas: number; pedidoNaJanela?: number }

export interface RegistroTransferencia {
  dia: number;
  jogadorId: string;
  nome: string;
  deId: string | null;
  paraId: string;
  valor: number;
  posicao: Posicao;
  geral: number;
}

export interface ResumoTemporada {
  temporada: number;
  campeoes: Record<string, string>; // competicaoId -> clubeId
  tabelasFinais: Record<string, string[]>; // ordem dos clubes
  acessos: string[];
  rebaixados: string[];
  artilheiros: Record<string, { jogadorId: string; nome: string; clubeId: string | null; gols: number }>;
  premios?: Record<string, PremiosTemporada>;
}

export interface PremioJogador { jogadorId: string; nome: string; clubeId: string | null; valor: string }
export interface PremiosTemporada {
  craque?: PremioJogador;
  artilheiro?: PremioJogador;
  garcom?: PremioJogador;
  revelacao?: PremioJogador;
  goleiro?: PremioJogador;
  selecao: PremioJogador[];
}

export interface EstadoJogo {
  versao: 1;
  /** Modo de jogo escolhido (copiado para o save). */
  modo: ModoJogo;
  semente: number;
  rng: number;
  dia: number; // dias desde 1970-01-01 (UTC)
  temporada: number;
  pais: string;
  clubes: Record<string, Clube>;
  jogadores: Record<string, Jogador>;
  competicoes: Record<string, Competicao>;
  partidas: Partida[];
  gestor: Gestor;
  caixa: Mensagem[];
  historico: ResumoTemporada[];
  proximoId: number;
  /** Datas-chave da temporada atual. */
  calendario: { fimTemporada: number; viradaAno: number; temporadaEncerrada: boolean };
  aposentados: { id: string; nome: string; temporada: number; idade: number; jogos: number; gols: number }[];
  /** Mercado de transferências (opcionais para saves antigos). */
  propostas?: PropostaRecebida[];
  acordos?: AcordoTransferencia[];
  observados?: string[];
  aVenda?: string[];
  transferencias?: RegistroTransferencia[];
  rumores?: Rumor[];
  /** Compradores que vão voltar com proposta melhor. */
  retornos?: { jogadorId: string; clubeId: string; valor: number; dia: number }[];
  /** Recusas seguidas por clube na janela atual (clubeId -> quantidade). */
  recusas?: Record<string, number>;
  /** Categorias de base do clube do gestor: garotos que ainda não estão no elenco profissional. */
  base?: Jogador[];
  /** Clubes classificados para as copas continentais da próxima temporada. */
  vagasContinentais?: { temporada: number; por?: Record<string, string[]>; lib?: string[]; sul?: string[] };
  /** Clubes classificados para a Copa do Brasil pelos estaduais (clubeId → estadual). */
  vagasCopaBrasil?: { temporada: number; clubes: Record<string, string> };
  /** Barganhas abertas pelo gestor: jogadorId → estado (vale só para a janela em que começou). */
  barganhas?: Record<string, { pedido: number; piso: number; paciencia: number; rodadas: number; janela: number }>;
  /** Compras feitas pela IA na janela atual. */
  comprasJanela?: number;
  pedidos?: PedidoDiretoria[];
  copas?: Record<string, EstadoCopa>;
  /** Regras de copa que vêm do pacote (mata-mata dos estaduais). */
  regrasCopas?: RegraCopaEstado[];
}

/** Mesma forma de RegraCopa (núcleo/competicoes/copa), repetida aqui para o estado salvo não depender daquele módulo. */
export interface RegraCopaEstado {
  id: string;
  nome: string;
  nomeCurto: string;
  entramDireto: number;
  gatilho?: 'grupos';
  grupos?: { prefixo: string; classificados: number };
  fases: { nome: string; data: { mes: number; dia: number }; premio: number }[];
  premioCampeao: number;
  estadual?: boolean;
}

export interface EstadoCopa {
  id: string;
  nome: string;
  temporada: number;
  faseAtual: number;
  /** Fase em que a copa começou (quando há menos clubes que o chaveamento completo). */
  faseInicial?: number;
  diretos: string[];
  vivos: string[];
  fases: { nome: string; dia: number; partidas: string[] }[];
  campeao?: string;
  vice?: string;
}

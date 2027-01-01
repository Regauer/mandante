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
  /** GER no fim daquela temporada. */
  geral?: number;
  temporada: number;
  clubeId: string | null;
}

export interface Contrato {
  salario: number; // R$ por mês
  /** Último ano de contrato (vence no fim desta temporada). */
  fim: number;
}

export interface Jogador {
  /** Clube em cuja base cresceu (na carreira) e jogos feitos por ele. */
  daBaseDe?: string; jogosPeloClube?: number;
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
  /** Criado pelo jogo, não existe de verdade: ganha um rosto desenhado. */
  inventado?: boolean;
  /** Na base: quanto o geral sobe por mês e se a comissão já avisou que ele pode subir. */
  ganhoMes?: number; avisoBase?: string; /** O que o gestor já viu dele na tela da base. */ vistoBase?: string; avisosBase?: string[];
  /** Base: quanto a comissão já conhece dele (0 a 100), se é acompanhado de perto, a última descoberta, os números no sub-20 e o veterano que cuida dele. */
  conhecido?: number; dePerto?: boolean; descobriu?: { dia: number; id: string }; sub20?: { jogos: number; gols: number; assist: number; notaSoma: number }; mentorId?: string;
  /** Temporada em que o clube avisou que não renova; até que dia a decisão foi adiada; temporada em que o clube voltou atrás. */
  /** Quando e por quanto chegou ao clube do gestor. */
  chegou?: { dia: number; valor: number };
  naoRenova?: number; adiaContrato?: number; magoado?: number;
  /** Pessoa real sem foto confirmada: a tela mostra uma silhueta, nunca um rosto inventado. */
  semFoto?: boolean;
  /** Número da camisa no clube atual, quando se sabe. */
  numero?: number;
  /** Maior nível da carreira (quando já foi melhor do que é), temporada em que chegou ao clube e quantos clubes já defendeu. */
  auge?: number; desdeClube?: number; clubesNaCarreira?: number;
  pers: Personalidade;
  ocultos: Ocultos;
  clubeId: string | null;
  contrato: Contrato | null;
  /** Emprestado: joga em `clubeId`, mas pertence a `donoId`. `paga` = fração do salário bancada por quem recebe. */
  /** Sem clube: o último em que jogou. */
  exClube?: string;
  /** Valor de mercado mês a mês, enquanto é do clube do gestor. */
  valores?: { dia: number; v: number }[];
  /** Último pedido de aumento: temporada, e geral que ele tinha. */
  /** Geral até onde ele volta aos poucos, depois da reavaliação do elenco. */
  ajuste?: number;
  /** Dia do último convite de um grande de fora. */
  convidado?: number;
  pediuAumento?: { temporada: number; geral: number; dia?: number };
  /** Dia da última renovação: logo depois de assinar, ele não volta à mesa. */
  renovou?: number; /** Quer multa no contrato: só aparece quando ele pede. */ querMulta?: boolean;
  emprestimo?: { donoId: string; fim: number; paga: number; opcao?: number; /** Quantas vezes já se tentou acertar o preço da compra. */ conversasOpcao?: number; /** Avisos do fim do prazo já dados. */ avisos?: number; /** Papel combinado: titular entra jogando sempre que estiver inteiro. */ papel?: 'titular' | 'rodizio' };
  /** Multa rescisória combinada (ausente = calculada pelo valor). */
  multa?: number;
  /** Contrato sem multa: ninguém pode tirá-lo do clube só pagando. */
  semMulta?: boolean;
  /** Porcentagem da próxima venda que vai para outro clube. */
  revenda?: { clubeId: string; pct: number };
  bonusPendente?: { paraId: string; valor: number; meta: 'jogos' | 'gols'; alvo: number; /** O que ele já tinha quando chegou não conta. */ temporada?: number; desde?: number };
  /** Função prometida no contrato e desde quando conta. */
  /** Maior degrau de geral já comemorado; se já foi avisado de que chegou ao topo; se já foi chamado pela seleção. */
  despedida?: { ano: number; para: boolean; comissao?: boolean }; degrau?: number; topo?: boolean; convocado?: boolean;
  promessa?: { papel: PapelId; desde: number; /** Último dia em que cobrou: só volta a escrever depois de um tempo. */ cobrou?: number };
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
  /** Amarelos e jogos a cumprir em cada competição. */
  amarelosPor?: Record<string, number>; suspensoes?: Record<string, number>;
  /** Dias que ainda fica com a seleção (o clube não pode usá-lo). */
  naSelecao?: number;
  /** Jogos e gols pela seleção. */
  selecao?: { jogos: number; gols: number };
  temporada: EstatTemporada;
  /** Na temporada, por competição: jogos, gols, assistências, soma das notas e jogos sem sofrer gol. */
  porComp?: Record<string, [number, number, number, number, number]>;
  /** Prêmios individuais da carreira. */
  premios?: { ano: number; id: string; compId?: string }[];
  /** Minutos acumulados na última evolução mensal (para medir minutos do mês). */
  minutosRef: number;
  /** Referências para o potencial dinâmico e para mostrar evolução. */
  jogosRef?: number;
  notaRef?: number;
  golsRef?: number;
  potBase?: number;
  /** Fim de contrato pesquisado e confirmado: a renovação antecipada do começo não mexe. */
  contratoCerto?: boolean;
  /** Quanto a fase já somou ou tirou do GER. */
  saldoFase?: number;
  ovrMes?: number;
  ovrTemporada?: number;
  /** GER antes da última virada de mês. */
  ovrMesAntes?: number;
  historico: HistoricoJogador[];
  /** Estimativa do potencial vista pelo clube (faixa), recalculada pelo olheiro. */
  potEstimado: [number, number];
  aprendizado?: Aprendizado;
  /** Quantos treinos de geral ele já terminou nesta temporada. */
  reforcos?: { temporada: number; n: number };
  /** Ritmo de jogo, de 0 a 100: sobe jogando e treinando forte, cai parado. Só no clube do gestor. */
  ritmo?: number;
  /** Geral no começo de cada mês, só de quem é do seu clube: [dia, geral]. */
  curvaGeral?: [number, number][];
  /** Passo da insatisfação (1 conversa, 2 pediu para sair, 3 ouve propostas) e o dia em que aconteceu. */
  insatisfeito?: { passo: number; dia: number };
}

/** Treino em curso: uma posição ou uma característica. `feito` vai de 0 a 1; `de` é a familiaridade de partida. */
/** `foco`: treino para subir o geral (categoria treinada, ou o que a posição pede); `de` é o geral de quando começou. */
export interface Aprendizado {
  /** Falso: para ao terminar. Sem isso, emenda o próximo com o mesmo foco. */
  repete?: boolean; posicao?: Posicao; caracteristica?: Caracteristica; foco?: string; dias: number; feito: number; de?: number }

export interface MesaContrato { etapa: string; paciencia: number; anos: number; funcao: PapelId; errosAnos: number; rodada: number; falas: number; pede?: number; melhor?: number }
export interface ConversaGuardada { dia: number; ref?: string; msgs: { de: 'eu' | 'eles' | 'aviso'; texto: string; destaque?: boolean }[]; mesa?: MesaContrato; campos: Record<string, number | string | boolean | null> }
export type PapelId = 'estrela' | 'titular' | 'rodizio' | 'reserva' | 'aposta';
/** O que vai além do dinheiro numa proposta de compra. */
export interface Extras { trocaId?: string; revenda?: number; bonus?: { valor: number; meta: 'jogos' | 'gols'; alvo: number } }
/** Olheiro do clube do gestor e o que ele já encontrou. */
export interface AchadoOlheiro { jogadorId: string; dia: number; nota: number; posicao: Posicao; motivo: string }
export interface Olheiro { /** Quando saiu o último relatório e quantos nomes novos trouxe. */ ultimo?: { dia: number; n: number }; id: string; pessoa: Remetente; nivel: number; /** posição pedida, ou o que o elenco precisa */ posicao: Posicao | 'auto'; perfil: string; proximo: number; /** Mudou de missão desde o último relatório. */ trocou?: boolean; achados: AchadoOlheiro[]; descartados?: string[] }

export type NivelDesafio = 'comum' | 'medio' | 'dificil';
/** Meta da temporada: cumprir paga na hora e aumenta a verba do ano seguinte. */
export interface Meta { id: string; tipo: 'liga' | 'copa' | 'extra'; titulo: string; texto: string; motivo?: string; alvo: number; ref?: string; desde?: number; premio: number; verba: number; estado: 'aberta' | 'cumprida' | 'falhou'; temporada: number }
/** Desafio do mês. Quanto mais difícil, maior o prêmio. */
export interface Desafio { /** Já usou a troca do mês. */ trocado?: boolean; nivel?: NivelDesafio; id: string; titulo: string; alvo: number; desde: number; ate: number; premio: number; feito: boolean; /** Dia em que se cumpriu. */ feitoEm?: number }

export type Mentalidade = 'defensiva' | 'equilibrada' | 'ofensiva';
export type Nivel3 = 'baixa' | 'media' | 'alta';
export type Ritmo = 'lento' | 'normal' | 'rapido';
export type FormacaoId = '4-4-2' | '4-3-3' | '4-2-3-1' | '3-5-2' | '4-1-4-1' | '3-4-2-1' | '3-4-3' | '5-4-1' | '4-3-1-2';

/** Modo de jogo com a bola. Ausente = equilibrado. */
export type EstiloDeJogo = 'equilibrado' | 'posse' | 'pontas' | 'direto' | 'contra';
/** Ordem individual (dados/ordens.json). `marca`: id do adversário em quem ele cola. */
export interface Ordem { movimento?: string; decisao?: string; defesa?: string; marca?: string }

export interface Tatica {
  formacao: FormacaoId;
  mentalidade: Mentalidade;
  pressao: Nivel3;
  linha: Nivel3;
  ritmo: Ritmo;
  estilo?: EstiloDeJogo;
  /** Escalação manual: id do jogador por vaga da formação (11). null = automática. */
  escalacao: (string | null)[] | null;
  /** Posições desenhadas pelo gestor (arrastando no campo). null = posições da formação. */
  posicoes?: { pos: Posicao; x: number; y: number }[] | null;
  /** Quem o treinador quer no banco (ids). Sem escolha, ou se alguém não pode jogar, completa sozinho. */
  banco?: string[] | null;
  /** Capitão e cobradores escolhidos (id do jogador). Sem escolha, ou fora de campo: o melhor em campo. */
  capitao?: string | null;
  cobradores?: { penalti?: string; falta?: string; escanteio?: string };
  /** Ordens individuais por id do jogador. */
  ordens?: Record<string, Ordem>;
  /** Organização do time em cada momento do jogo. */
  plano?: PlanoDeJogo;
}
/** Id da opção escolhida em cada item (ver dados/plano-de-jogo.json). Sem o item: normal. */
export interface PlanoDeJogo { saida?: string; lado?: string; chegada?: string; perdeu?: string; ganhou?: string; escanteio?: string; ganhando?: string; perdendo?: string; cera?: string }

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
  /** Acordo com os credores do clube do gestor: o próximo acordo junta com este. */
  acordo?: boolean;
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

export interface AmistosoFeito { clubeId: string; tipo: string; placar: [number, number]; renda: number; /** Torneio de que o jogo fez parte, e quem levou nos pênaltis. */ torneio?: string; penaltis?: 'nos' | 'eles' }
/** Torneio da pré-temporada: semifinais [0,1] e [2,3]; depois a final e a disputa de terceiro. O clube do gestor é sempre o primeiro. */
export interface TorneioDeVerao { nivel: string; nome: string; sede: string; cota: number; vitoria: number; titulo: number; times: string[]; fase: 'semi' | 'final' | 'terceiro' | 'fim'; rival: string; posicao?: number; ganhou: number; placares: { a: string; b: string; placar: [number, number]; passou: string }[] }
/** Escolhas do fim do ano, aplicadas na virada. */
export interface PreTemporada { ano: number; volta: string; amistosos: AmistosoFeito[]; torneio?: TorneioDeVerao; /** Amistoso marcado, à espera de ser jogado. */ marcado?: { clubeId: string; tipo: string }; ritmo?: number; energia?: number; moral?: number }
export type EspacoPatrocinio = 'principal' | 'material' | 'costas' | 'manga' | 'calcao' | 'estadio';
export interface OfertaPatrocinio { id: string; espaco: EspacoPatrocinio; marca: string; tipo: string; mensal: number; anos: number; luvas?: number; vitoria?: number; titulo?: number; teto: number; paciencia: number; expira: number; renova?: boolean }
export interface ContratoPatrocinio { espaco: EspacoPatrocinio; marca: string; tipo: string; mensal: number; vitoria?: number; titulo?: number; desde: number; fim: number; /** Divisão em que assinou. */ nivel: number; /** Quem entra quando este acabar. */ depois?: ContratoPatrocinio }
/** Marca que ainda estuda o clube: pode virar proposta melhor, ou não. Assinar com outra neste espaço (ou com uma concorrente) fecha a porta. */
export interface SondagemPatrocinio { id: string; espaco: EspacoPatrocinio; marca: string; chega: number; /** 0 a 1. */ chance: number; vezes: number; perdida?: { valor: number; para: string } }
export interface EstadoPatrocinios { clubeId: string; sondagens?: SondagemPatrocinio[]; contratos: ContratoPatrocinio[]; ofertas: OfertaPatrocinio[]; desde: number; visto: Partial<Record<EspacoPatrocinio, number>>; auto?: boolean }
export type EstiloCamisa = 'liso' | 'listras' | 'finas' | 'faixas' | 'metades' | 'diagonal' | 'faixaPeito' | 'mangas' | 'quadros';
export interface Uniforme { estilo: EstiloCamisa; cores: string[]; calcao?: string }

export interface Clube {
  /** Reputação e força do elenco quando a carreira começou: a fama gira em torno disso. */
  famaBase?: [number, number];
  id: string;
  nome: string;
  nomeCurto: string;
  sigla: string;
  cidade: string;
  /** Latitude, longitude e altitude (m) da cidade; só para as condições realistas. */
  lugar?: [number, number, number];
  cores: [string, string];
  /** Caminho da imagem do escudo no pacote de universo (opcional; sem ela o jogo desenha um escudo genérico). */
  escudo?: string;
  /** Escudo desenhado pelo jogo: "forma|padrão|símbolo". */
  desenho?: string;
  reputacao: number; // 1–100
  torcida: number; // em milhares
  estadio: { nome: string; capacidade: number; /** Nome antes de um patrocinador batizar. */ original?: string };
  /** Camisa: desenho e cores (padrão "liso" com as cores do clube). */
  uniforme?: Uniforme;
  natureza: 'associativo' | 'saf';
  /** Rumo do clube por alguns anos: dinheiro novo, boa gestão ou crise. */
  projeto?: Projeto;
  nivelBase: number; // 1–100: estrutura das categorias de base
  nivelTreino: number; // 1–100: estrutura do CT
  /** Vagas de treino que o gestor abriu além das que o CT já dá. */
  vagasTreino?: number;
  perfilIA: PerfilIA;
  divisaoId: string;
  tatica: Tatica;
  financas: Financas;
  precoIngresso: number;
  /** Ampliação do estádio em andamento. */
  obra?: { nome: string; lugares: number; inicio: number; fim: number };
}

export interface MissaoDaBase { id: string; pais: string; perfil: string; duracao: number; inicio: number; fim: number }
export interface CartaDaBase { id: string; jogador: Jogador; ate: number; pais: string; vista?: boolean }
export interface JogoDaCopinha { a: string; b: string; placar: [number, number]; penaltis?: [number, number]; gols?: string[] }
export interface Copinha { temporada: number; vivos: string[]; fases: JogoDaCopinha[][]; campeao?: string }
export interface Projeto { tipo: 'saf' | 'gestao' | 'crise'; desde: number; ate: number; motivo: string }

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
  /** Liga suspensa das copas do continente (Rússia na CEUR desde 2022). */
  semContinental?: boolean;
  /** Grupo de copa continental : fora do acesso, da tabela de títulos e do objetivo. */
  continental?: { copa: string; rotulo: string };
  /** Confederação (CSUL, CEUR, AFC, CAF, CNOR, OFC). */
  confed?: string;
  /** Datas fixas das rodadas (ex.: grupos do Mundial). */
  datas?: { mes: number; dia: number }[];
  /** Dia da semana fixo das rodadas (0 = domingo … 6 = sábado). Ausente: domingos e, se faltar data, quartas. */
  diaSemana?: number;
}

export interface Competicao extends RegraCompeticao {
  clubes: string[];
  /** Fase de liga continental: número de rodadas (cada clube não enfrenta todos). */
  rodadasDaFase?: number;
}

export interface GolPartida {
  minuto: number;
  clubeId: string;
  jogadorId: string;
  assistenciaId: string | null;
  tipo: 'normal' | 'cabeca' | 'penalti' | 'falta' | 'contra';
  /** Saiu de escanteio ou de falta cobrada na área. */
  bolaParada?: boolean;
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
  /** Bolas roubadas no campo de ataque e saídas na cara do gol, nas costas da defesa. Só no motor completo. */
  roubadasNoAtaque?: number;
  nasCostas?: number;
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
  /** Primeiro jogo de um confronto em ida e volta: não decide nada sozinho. */
  jogoDeIda?: boolean;
  /** Jogo de volta: qual foi o de ida. A soma dos dois decide. */
  ida?: string;
  /** Mata-mata: nome da fase, pênaltis e quem avançou. */
  fase?: string;
  penaltis?: [number, number];
  /** Foi decidida (ou seguiu empatada) depois da prorrogação. */
  prorroga?: boolean;
  arbitro?: string;
  /** Preleção do gestor e como o grupo reagiu. */
  prelecao?: { tom: string; texto: string; moral: number; /** Efeito por minutos de jogo. */ fases?: { dura: number; pontos?: number; passe?: number; pressao?: number; cansa?: number; cria?: number; cede?: number; cartao?: number }[]; /** Só em carreiras antigas, quando a fala era sorteada. */ deu?: boolean; animo?: number };
  /** Por que o time do gestor não ganhou: o que mais pesou e, depois, o que dava para controlar. */
  porQue?: string[];
  /** Tática com que o time do gestor começou o jogo. */
  taticaGestor?: Pick<Tatica, 'mentalidade' | 'pressao' | 'linha' | 'ritmo' | 'estilo'>;
  /** Melhor em campo (partidas detalhadas). */
  melhorId?: string;
  vencedorId?: string;
}

export type TipoEvento =
  | 'inicio' | 'intervalo' | 'fim'
  /** Fim do tempo normal com prorrogação pela frente, e a virada de campo dela. */
  | 'prorroga' | 'meioProrroga'
  | 'passe' | 'passeErrado' | 'drible' | 'desarme' | 'conducao' | 'cruzamento'
  | 'finalizacao' | 'defesa' | 'fora' | 'bloqueio' | 'gol'
  | 'falta' | 'amarelo' | 'vermelho' | 'escanteio' | 'penalti' | 'substituicao' | 'lesao'
  /** O técnico mudou o desenho com a bola rolando. */
  | 'remonta';

export type FinalDeJogada = 'sozinho' | 'rolada' | 'tabela' | '2x1' | 'drible' | 'cavadinha' | 'fominha';
export interface EventoPartida {
  /** Expulsão: quem recuou para cobrir o lugar do expulso, e qual vaga. */
  remaneja?: { id: string; vaga: number };
  remonta?: { formacao: FormacaoId; posicoes: { pos: Posicao; x: number; y: number }[] | null; lugares: Record<string, number> };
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
  /** Lance de uma cobrança de pênalti. */
  penalti?: boolean;
  /** Como nasceu o chute na frente do gol. */
  final?: FinalDeJogada;
  /** Cruzamento pelo alto (falso = rasteiro). */
  alto?: boolean;
  texto?: string;
}

export interface Objetivo {
  posicaoMaxima: number;
  texto: string;
  /** Por que a diretoria escolheu esta meta (olhando o ano anterior). */
  motivo?: string;
  /** Prêmio e aumento de verba, em meses de receita. */
  premio?: number;
  verba?: number;
}

/** Página do álbum da carreira. `peso` decide quem fica quando a temporada enche. */
export interface Momento { dia: number; temporada: number; tipo: string; titulo: string; texto: string; jogadorId?: string; clubeId?: string; competicaoId?: string; partidaId?: string; peso: number; /** Refeito depois, sem o dia certo: a tela mostra só o ano. */ semDia?: boolean }
export type Expressao = 'serio' | 'sorriso' | 'bravo' | 'calmo' | 'debochado' | 'piscada' | 'surpreso' | 'apaixonado' | 'cansado' | 'lingua';
/** Como o técnico aparece no jogo. Só imagem e jeito, sem efeito nas contas. */
export interface AparenciaTecnico { pele: number; cabelo: string; corCabelo: number; barba: string; oculos: string; roupa: string; acessorio: string; expressao: Expressao; idade: number; pais: string; mania: string;
  /** Opções novas: ausentes nos técnicos criados antes delas. */
  chapeu?: string; marca?: string; sobrancelha?: string; formato?: string; nariz?: string; olhos?: number; fundo?: string; bordao?: string;
  /** Foto do técnico real escolhido (só no pacote real). Mudar a aparência volta ao desenho. */
  foto?: string; }
export interface Gestor {
  tecnico?: AparenciaTecnico;
  /** Preparação escolhida para o próximo jogo grande, e o retrospecto contra cada rival. */
  preparo?: { partidaId: string; id: string }; /** Dia em que usou uma semana sem jogo (excursão, peneira...). */ folgaUsada?: number; rivais?: Record<string, { v: number; e: number; d: number; ultimo: 'v' | 'e' | 'd' }>;
  /** Características do técnico (dados/tracos-tecnico.json). */
  tracos?: string[];
  /** Formação com que ele começa em cada clube novo (técnico real escolhido). */
  formacao?: FormacaoId;
  /** Contagens da carreira (vitórias, gols, zebras...). */
  marcas?: Record<string, number>;
  /** Quem saiu do clube enquanto o gestor mandava. */
  ex?: Record<string, { dia: number; clubeId: string; valor: number; como: 'venda' | 'dispensa' | 'fim' }>;
  album?: Momento[]; titulosVistos?: number;
  /** Quem parou de jogar depois de fazer história com o gestor, e o que o último jogo deixou. */
  lendas?: { id: string; nome: string; clubeId: string; jogos: number; gols: number }[]; doJogo?: { partidaId: string; linhas: { texto: string; tom: 'pos' | 'neutro' | 'neg' }[] }; feitosContados?: boolean;
  /** A série que acabou no último jogo: vitórias (v) ou jogos sem perder (i). */
  fimDaSequencia?: { dia: number; tipo: 'v' | 'i'; n: number };
  /** Sonho da carreira em andamento e os já realizados. */
  sonho?: { id: string; desde: number }; sonhosFeitos?: string[]; sonhoVolta?: number;
  nome: string;
  clubeId: string | null;
  reputacao: number; // 1–100
  confianca: number; // 0–100 (confiança da diretoria no clube atual)
  objetivo: Objetivo | null;
  metas?: Meta[];
  /** Verba extra conquistada com as metas, válida só na temporada indicada. */
  bonusVerba?: { temporada: number; valor: number };
  /** Prêmios individuais de quem jogava no clube do gestor. */
  premiados?: PremioGanho[];
  /** Plano de treino da semana do elenco. */
  planoSemana?: 'energia' | 'equilibrado' | 'ritmo';
  /** Fase alcançada em cada copa na temporada passada. */
  copasAnteriores?: Record<string, number>;
  historico: { temporada: number; clubeId: string; competicaoId: string; posicao: number; objetivo: number; jogos: number; vitorias: number; empates: number; derrotas: number }[];
  titulos: { temporada: number; competicaoId: string; clubeId: string }[];
  /** Times que você acompanha: os jogos deles aparecem no Início. */
  clubesSeguidos?: string[];
  /** Assuntos em que o Continuar não para mais. */
  naoPara?: string[];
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
  /** Tutorial em andamento: passos já feitos e o dia em que começou. */
  guia?: { modo: 'tudo' | 'basico'; feitos: string[]; inicio: number };
  conquistas?: { id: string; dia: number; temporada: number; clubeId: string | null }[];
  /** Contadores de carreira para conquistas e recordes. */
  jogosTotal?: number;
  vitoriasSeguidas?: number;
  /** Retrospecto do gestor em clássicos. */
  classicos?: { v: number; e: number; d: number };
  invicto?: number;
  recordes?: Partial<Record<'maiorVitoria' | 'maiorSequencia' | 'maiorInvencibilidade' | 'maiorPublico' | 'maiorVenda' | 'maiorCompra', { valor: number; texto: string; temporada: number }>>;
  /** Comissão contratada, por cargo: acompanha o gestor de um clube para outro. */
  comissao?: Record<string, Membro>;
  /** Último dia em que contratou alguém para a comissão. */
  comissaoDia?: number;
  /** Meses seguidos com as contas em ordem (vale bônus). */
  contasEmDia?: number;
  /** Caderno do caixa do clube atual: o que entrou e saiu em cada mês, e o saldo no fim de cada semana. */
  fluxo?: { clubeId: string; meses: { ano: number; mes: number; entrou: Record<string, number>; saiu: Record<string, number> }[]; pontos: { dia: number; saldo: number }[] };
  /** Experiência e talentos do gestor. */
  xp?: number;
  talentos?: Record<string, number>;
  /** Perfil escolhido ao criar a carreira (dados/inicio-carreira.json). */
  perfil?: string;
  /** Jeito de jogar que o gestor leva para cada clube que assume. */
  estilo?: string;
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
  /** De quem o recado fala, quando não é quem escreveu. */
  sobreId?: string;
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
  | { tipo: 'evento'; eventoId: string; jogadorId?: string }
  | { tipo: 'pedidoDiretoria'; pedidoId: string }
  | { tipo: 'conviteSelecao'; conviteId: string }
  | { tipo: 'pedidoJogador'; jogadorId: string; pedido: 'aumento' | 'minutos' | 'sair' };

/** Proposta de um clube da IA por um jogador do gestor. */
/** O que se combina num empréstimo: parte do salário que o outro clube paga (0 a 1), função, taxa à vista e preço de compra no fim. */
export interface TermosEmprestimo { paga: number; papel: 'titular' | 'rodizio'; taxa?: number; opcao?: number }

export interface PropostaRecebida {
  /** Quantas vezes já voltou depois de um não. */
  voltas?: number;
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
  /** Porcentagem de venda futura que fica com o clube do gestor. */
  revenda?: number;
  /** Pedido de empréstimo até o fim da temporada: parte do salário que o outro clube paga. */
  emprestimo?: TermosEmprestimo;
  /** O que o jogador acha da mudança. Quem prefere ficar pode travar o negócio; quem quer ir fica chateado com a recusa. */
  vontade?: 'ir' | 'ficar';
}

/** Pessoa da comissão técnica do gestor. */
export interface Membro {
  nome: string; semente: string; idade: number; feminino?: boolean; estrelas: number; daCasa?: boolean;
  /** Jeito de jogar que a pessoa ensina, dia em que chegou, até onde pode crescer e último dia em que ganhou estrela. */
  escola?: EstiloDeJogo; desde?: number; ate?: number; subiu?: number;
}
export interface PreContrato { jogadorId: string; paraId: string; salario: number; anos: number; dia: number; papel?: PapelId }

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
  extras?: Extras;
}

/** Como o comprador paga uma transferência: entrada agora e o resto em parcelas mensais, podendo começar na próxima temporada. */
export interface PlanoPagamento { entrada: number; parcelas: number; adiar: boolean }

/** Verba de transferências que a diretoria libera para a temporada. */
export interface OrcamentoTemporada { temporada: number; verba: number; gasto: number; vendas: number; pedidoNaJanela?: number }

/** Proposta do gestor esperando resposta no último dia da janela. */
export interface MesaDeNegocio { jogadorId: string; clubeId: string; valor: number; /** hora em que o clube responde */ resposta: number; estado: 'esperando' | 'aceita' | 'recusada'; rodada: number; texto?: string; /** quanto o clube quer para fechar */ pede?: number }
export interface FechamentoDaJanela {
  dia: number; hora: number; acabou?: boolean; comprei: number; vendi: number; mesas: MesaDeNegocio[];
  feed: { hora: number; tipo: 'sistema' | 'sua' | 'boa' | 'ruim' | 'oferta' | 'mercado'; texto: string; jogadorId?: string }[];
}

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
  /** Vice de cada copa (as supercopas usam). */
  vices?: Record<string, string>;
  acessos: string[];
  rebaixados: string[];
  artilheiros: Record<string, { jogadorId: string; nome: string; clubeId: string | null; gols: number }>;
  premios?: Record<string, PremiosTemporada>;
  /** Prêmios do mundo: pódio de cada um. */
  mundo?: PremioMundial[];
}
export interface PremioMundial { id: string; podio: (PremioJogador & { pontos?: number })[] }
/** Prêmio ganho por um jogador; `compId` nos prêmios de uma liga. */
export interface PremioGanho { ano: number; id: string; compId?: string; jogadorId: string; clubeId: string | null; valor: string }

export interface PremioJogador { jogadorId: string; nome: string; clubeId: string | null; valor: string }
export interface PremiosTemporada {
  craque?: PremioJogador;
  artilheiro?: PremioJogador;
  garcom?: PremioJogador;
  revelacao?: PremioJogador;
  goleiro?: PremioJogador;
  selecao: PremioJogador[];
}

/** Craque e técnico do mês na liga do gestor. */
export interface DoMes { ano: number; mes: number; liga: string; craqueId: string; craque: string; clubeId: string; jogos: number; gols: number; assistencias: number; nota: number; tecnicoDe?: string; pontos?: number; deJogos?: number }
export interface EstadoJogo {
  doMes?: DoMes[]; /** Números de cada um na liga no começo do mês. */ contaDoMes?: { liga: string; ano: number; n: Record<string, number[]> };
  patrocinios?: EstadoPatrocinios;
  preTemporada?: PreTemporada;
  /** Acontecimentos que uma escolha puxou e ainda vão aparecer. */
  eventosPuxados?: { dia: number; id: string; jogadorId?: string; clubeId: string }[];
  /** Pontos do ranking de clubes por ano. */
  rankingClubes?: Record<number, Record<string, number>>;
  versao: 1;
  /** Revisão do pacote de dados que os jogadores já receberam. */
  revisaoPacote?: number;
  /** 1 = gerais já na escala com piso de 50 (carreiras antigas passam para ela ao abrir). */
  escala?: number;
  /** A comissão já reavaliou quem tinha passado do limite de evolução. */
  reavaliou?: boolean;
  /** Ano em que as renovações antecipadas dos outros clubes já rodaram. */
  renovouCedo?: number;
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
  calendario: { fimTemporada: number; viradaAno: number; temporadaEncerrada: boolean; /** Dias mínimos entre jogos já aplicados a este calendário. */ descanso?: number };
  aposentados: { id: string; nome: string; temporada: number; idade: number; jogos: number; gols: number }[];
  /** Mercado de transferências (opcionais para saves antigos). */
  propostas?: PropostaRecebida[];
  /** Último dia da janela, hora a hora. */
  fechamento?: FechamentoDaJanela;
  acordos?: AcordoTransferencia[];
  observados?: string[];
  /** Jogadores do gestor que não recebem propostas. */
  bloqueados?: string[];
  /** Empresários irritados: dia em que cada um volta a conversar. */
  conversasFrias?: Record<string, number>;
  /** Conversas deixadas pela metade: ao voltar, continuam de onde pararam. Chave: tipo e jogador. */
  conversas?: Record<string, ConversaGuardada>;
  /** Pacote de dados desta carreira. */
  pacoteId?: string;
  preContratos?: PreContrato[];
  /** Verba de contratação que resta a cada clube da IA no ano. */
  verbas?: Record<string, { temporada: number; verba: number }>;
  vestiario?: { ultima: number; temporada: number; n: number };
  /** Nome do arquivo desta carreira (carreiras antigas usam o nome do gestor). */
  arquivo?: string;
  olheiros?: { clubeId: string; lista: Olheiro[]; contratados?: number; visto?: number };
  aVenda?: string[];
  /** Quem está ou esteve à venda há pouco: desde quando, janela em que as primeiras propostas já vieram e clubes que já ofereceram. */
  vitrine?: Record<string, { dia: number; janela?: number; clubes: string[]; avisado?: boolean }>;
  transferencias?: RegistroTransferencia[];
  rumores?: Rumor[];
  /** Compradores que vão voltar com proposta melhor. */
  /** Chuva, calor, altitude, gramado e viagem mudam as partidas. Desligado = condições iguais para todos. */
  condicoesReais?: boolean;
  /** Jovens que se destacaram na última temporada: os clubes de cima procuram por eles na janela. */
  revelacoes?: string[];
  /** Últimos jogos do sub-20 do clube do gestor. */
  jogosBase?: { dia: number; advId: string; placar: [number, number]; melhorId: string; nota: number; gols: [string, number][] }[];
  /** Os números por competição já foram montados nesta carreira. */
  contaPorComp?: boolean;
  retornos?: { jogadorId: string; clubeId: string; valor: number; dia: number; /** Limite da primeira oferta: a volta nunca passa dele. */ teto?: number; voltas?: number; /** Quem pediu emprestado volta com um empréstimo melhor, não com uma compra. */ emprestimo?: NonNullable<PropostaRecebida['emprestimo']> }[];
  /** Conversas para pegar alguém emprestado: quantas tentativas e quando foi a última. */
  conversasEmprestimo?: Record<string, { dia: number; n: number }>;
  /** Recusas seguidas por clube na janela atual (clubeId -> quantidade). */
  recusas?: Record<string, number>;
  /** Clube que se irritou com as suas propostas → dia em que volta a conversar. */
  irritados?: Record<string, number>;
  /** Categorias de base do clube do gestor: garotos que ainda não estão no elenco profissional. */
  base?: Jogador[];
  /** Clubes classificados para as copas continentais da próxima temporada. */
  vagasContinentais?: { temporada: number; por?: Record<string, string[]>; lib?: string[]; sul?: string[] };
  /** Clubes classificados para a copa nacional pelos estaduais (clubeId → estadual). */
  /** Trocas entre a Série D e os clubes sem divisão, definidas no fim da temporada. */
  seletiva?: { temporada: number; sobem: string[]; caem: string[] };
  /** Olheiros da base viajando e as fichas que trouxeram. */
  caca?: { missoes: MissaoDaBase[]; cartas: CartaDaBase[] };
  /** O que a base procura (dados/base.json, filosofias). */
  filosofiaBase?: string;
  copinha?: Copinha;
  noticiasDeProjeto?: { temporada: number; n: number };
  /** Classificação de cada estadual no ano que passou: define as vagas das copas regionais. */
  vagasRegionais?: { temporada: number; porUf: Record<string, string[]> };
  vagasCopaBrasil?: { temporada: number; clubes: Record<string, string>; campeoes?: string[] };
  /** Barganhas abertas pelo gestor: jogadorId → estado (vale só para a janela em que começou). */
  barganhas?: Record<string, { pedido: number; piso: number; paciencia: number; rodadas: number; janela: number }>;
  /** Compras feitas pela IA na janela atual. */
  comprasJanela?: number;
  pedidos?: PedidoDiretoria[];
  desafios?: Desafio[];
  /** Último dia em que cada acontecimento apareceu. */
  eventosVistos?: Record<string, number>;
  ameacaMulta?: { jogadorId: string; clubeId: string; valor: number; dia: number };
  copas?: Record<string, EstadoCopa>;
  selecoes?: EstadoSelecoes;
  /** Regras de copa que vêm do pacote (mata-mata dos estaduais). */
  regrasCopas?: RegraCopaEstado[];
}

export interface Selecao extends Clube { nacao: string; confed: string; nivel: number; elo: number }
export interface TorneioSelecoes { id: string; chave: string; ano: number; inicio?: number; grupos: string[]; fases: { nome: string; dia: number; partidas: string[] }[]; vivos?: string[]; campeao?: string; vice?: string; classificados?: string[]; repescados?: string[]; encerrado?: boolean }
export type InicioSelecao = 'agora' | 'janela' | 'ano';
export type DuracaoSelecao = 'torneio' | 'copa' | 'dois';
export type MetaSelecao = 'leve' | 'normal' | 'ousada';
export interface TermosSelecao { inicio: InicioSelecao; duracao: DuracaoSelecao; meta: MetaSelecao }
export interface ConviteSelecao { id: string; selecaoId: string; dia: number; expira: number; termos: TermosSelecao; paciencia: number; fala: string; renovacao?: boolean }
export interface ContratoSelecao { selecaoId: string; inicio: number; fim: number; termos: TermosSelecao; confianca: number; jogos: number; vitorias: number; empates: number; derrotas: number }
export interface EstadoSelecoes {
  times: Record<string, Selecao>; competicoes: Record<string, Competicao>; partidas: Partida[]; torneios: TorneioSelecoes[]; classificados: Record<string, string[]>;
  convocados: Record<string, string[]>; extras: Record<string, Jogador[]>; campeoes: { torneio: string; ano: number; id: string; vice: string }[]; ano: number;
  /** Último dia em que cada seleção esteve reunida; se o gestor já fez a lista; suspensos por jogo de seleção. */
  reunidas?: Record<string, number>; escolhidos?: boolean; suspensos?: Record<string, number>;
  carreira: { atual?: ContratoSelecao; proximo?: ContratoSelecao; convites: ConviteSelecao[]; recusadas?: Record<string, number>; /** Seleções que o gestor disse que gostaria de treinar. */ interesse?: string[]; checado?: number; historico: (ContratoSelecao & { fimReal: number; motivo: string })[] };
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
  /** Fase em que entram os clubes que pularam o começo (padrão: a segunda disputada). */
  entradaDosDiretos?: number;
  /** Fase em que a copa começou (quando há menos clubes que o chaveamento completo). */
  faseInicial?: number;
  diretos: string[];
  vivos: string[];
  fases: { nome: string; dia: number; partidas: string[] }[];
  campeao?: string;
  vice?: string;
}

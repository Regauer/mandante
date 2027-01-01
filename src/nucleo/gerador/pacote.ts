import type { Posicao, RegraCompeticao, Uniforme, Tatica } from '../entidades/tipos';
import type { DadosReais } from './jogador';

/** Jogador de um pacote de dados reais. `nivel` é o geral estimado (1–100) que orienta os atributos. */
export interface JogadorReal extends DadosReais {
  posicao: Posicao;
  anoNascimento: number;
  nivel: number;
  numero?: number;
  /** Nome usado em versões anteriores do pacote. */
  nomeAntigo?: string;
  /** Entrou depois da primeira versão do elenco: carreiras no começo também recebem. */
  completado?: boolean;
  /** Nível corrigido nesta revisão do pacote, e qual era antes: a carreira recebe só a diferença. */
  revisto?: number;
  nivelSemConferir?: number;
  /** Sem clube: onde jogou por último. */
  exClube?: string;
}

/** Clube de um pacote de dados reais. */
export interface ClubeReal {
  nome: string;
  nomeCurto: string;
  /** Nome curto que o pacote usava antes; serve para achar o clube nas carreiras salvas. */
  nomeCurtoAntigo?: string;
  sigla: string;
  cidade: string;
  cores: [string, string];
  reputacao: number;
  torcida: number; // milhares de torcedores
  estadio: { nome: string; capacidade: number; foto?: string };
  natureza?: 'saf' | 'associativo';
  escudo?: string;
  /** Desenho da camisa, sem patrocínio. */
  uniforme?: Uniforme;
  desenho?: string;
  competicao: string;
  /** Dívida total em milhões de reais e receita anual em milhões (pesquisa; 0 = desconhecido). */
  dividaMilhoes?: number;
  receitaMilhoes?: number;
  tecnico?: string;
  jeito?: JeitoReal;
  resumo?: string;
  /** Nacionalidade dos jogadores gerados para completar o elenco (clubes estrangeiros). */
  nacionalidade?: string;
  jogadores: JogadorReal[];
}

/** Como um time joga na vida real, medido nos últimos jogos: formações mais usadas (com o número de jogos), o jeito principal e o segundo. */
export interface JeitoReal { formacoes: [string, number][]; tatica: Partial<Tatica>; nome: string; planoB?: { tatica: Partial<Tatica>; nome: string } }

/** Técnico de verdade que dá para ser na versão real. `foto` só com a ligação provada; `tracos` e `formacao` vêm do jeito público dele. */
export interface TecnicoReal { id: string; nome: string; nasceu: number; pais: string; foto?: string; clube?: string; escudo?: string; formacao: string; estilo?: string; tracos: string[]; frase: string; /** já não trabalha em campo */ lenda?: boolean; /** comanda um clube brasileiro hoje */ noBrasil?: boolean }

export interface RegraEstadual {
  id: string;
  nome: string;
  nomeCurto: string;
  uf: string;
  clubes: string[];
  turnos: number;
  /** Quantos da primeira fase vão ao mata-mata (2, 4 ou 8). */
  classificados: number;
  /** Rodadas da primeira fase, quando não é turno completo (calendário curto). */
  rodadas?: number;
  inicio: { mes: number; dia: number };
  fim: { mes: number; dia: number };
  fases: { nome: string; data: { mes: number; dia: number }; premio: number }[];
  premioCampeao: number;
}

/** Formato do pacote de universo (dados/universos/<id>/universo.json). */
export interface PacoteUniverso {
  /** Resumo numérico (hashString do nome sem acento) de nomes que o jogo não pode criar. */
  evitar?: number[];
  /** Sobe quando GER, potencial ou idade são revistos: carreiras na primeira temporada recebem os números novos. */
  revisao?: number;
  esquema: number;
  id: string;
  nome: string;
  pais: string;
  nacionalidade: string;
  competicoes: (RegraCompeticao & { clubes: number; reputacao: [number, number] })[];
  cidades: string[];
  prefixosClube: string[];
  cores: [string, string][];
  nomes: string[];
  sobrenomes: string[];
  nomesEstadio: string[];
  lesoes: { nome: string; min: number; max: number; peso: number }[];
  /** Árbitros do pacote (elite apita a primeira divisão e as fases finais). */
  arbitros?: { nome: string; uf: string; elite?: boolean }[];
  /** Campeonatos estaduais (clubes pelo nome curto). Jogados de janeiro a março. */
  estaduais?: RegraEstadual[];
  /** Pares de rivais, pelo nome curto. */
  classicos?: [string, string][];
  /** Logos das competições (id da competição ou da copa → caminho da imagem no pacote). */
  logosCompeticoes?: Record<string, string>;
  /** Nomes próprios das copas neste pacote: id → [nome, nome curto]. Sem isso valem os nomes de dados/. */
  nomesCompeticoes?: Record<string, [string, string]>;
  /** Mundo inventado: ninguém conhece os jogadores, e os olheiros mostram mais. */
  desconhecido?: boolean;
  /** Foto da taça de cada competição (id → caminho no pacote). */
  trofeus?: Record<string, string>;
  /** Onde cada final em campo neutro é jogada: nome e lugares. */
  sedes?: Record<string, [string, number]>;
  /** Final já marcada para um estádio naquele ano, e os estádios que se revezam nos outros anos. */
  sedesPorAno?: Record<string, Record<string, [string, number]>>;
  sedesPossiveis?: Record<string, [string, number][]>;
  /** Quem levantou cada taça no ano anterior ao começo da carreira (nome curto do clube). */
  campeoesAnteriores?: Record<string, string>;
  /** Fotos discretas de ambiente (lugar → caminho no pacote). */
  ambientes?: Record<string, string>;
  /** Imagem de cada seleção, pelo nome do país. */
  /** `jeito`: como a seleção joga de verdade. `formacoes`: só o desenho, quando faltam números para o resto. */
  selecoes?: Record<string, { escudo?: string; desenho?: string; jeito?: JeitoReal; formacoes?: [string, number][] }>;
  /** Se presente, os clubes e elencos vêm daqui em vez de serem gerados. */
  clubesReais?: ClubeReal[];
  /** Jogadores reais que começam sem clube. */
  livres?: JogadorReal[];
  /** Latitude, longitude e altitude de cada cidade. */
  geo?: Record<string, [number, number, number]>;
}

export function validarPacote(p: PacoteUniverso): string[] {
  const erros: string[] = [];
  if (p.esquema !== 1) erros.push(`Esquema ${p.esquema} não suportado`);
  const ids = new Set(p.competicoes.map((c) => c.id));
  for (const c of p.competicoes) {
    if (c.acesso && !ids.has(c.acesso.para)) erros.push(`${c.id}: acesso aponta para ${c.acesso.para}, que não existe`);
    if (c.rebaixamento && !ids.has(c.rebaixamento.para) && !p.competicoes.some((x) => (x as { grupo?: { de: string } }).grupo?.de === c.rebaixamento!.para)) erros.push(`${c.id}: rebaixamento aponta para ${c.rebaixamento.para}, que não existe`);
    if (c.premioPorPosicao.length < c.clubes) erros.push(`${c.id}: faltam prêmios por posição`);
  }
  for (const c of p.competicoes) {
    const reais = p.clubesReais?.filter((r) => r.competicao === c.id).length ?? 0;
    if (p.clubesReais && reais !== c.clubes) erros.push(`${c.id}: ${reais} clubes reais para ${c.clubes} vagas`);
  }
  const totalClubes = p.competicoes.reduce((a, c) => a + c.clubes, 0);
  if (!p.clubesReais && p.cidades.length < totalClubes) erros.push(`Cidades insuficientes: ${p.cidades.length} para ${totalClubes} clubes`);
  if (p.nomes.length < 20 || p.sobrenomes.length < 20) erros.push('Listas de nomes muito curtas');
  return erros;
}

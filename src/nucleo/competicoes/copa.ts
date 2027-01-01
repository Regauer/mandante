/** Copa em mata-mata (jogo único, pênaltis no empate). Núcleo puro. */
import { clamp, type Rng } from '../aleatoriedade/rng';

export interface Supercopa { id: string; nome: string; nomeCurto: string; pais?: string; liga?: string; copa?: string | null; /** Entre campeões de copas continentais. */ de?: [string, string]; times: number; duas: boolean; neutro: boolean; data: { mes: number; dia: number }; premio: number }
/** Fases em ida e volta e fases em campo neutro. */
export interface FormatoCopa { duas: string[]; neutro: string[] }

export interface RegraCopa {
  id: string;
  nome: string;
  nomeCurto: string;
  entramDireto: number;
  /** Quantos clubes a copa tem e em que fase (0 = primeira) entram os que não jogam o começo. */
  participantes?: number; diretosNaFase?: number;
  /** A chave se ajusta ao número de clubes: os mais fortes entram na segunda fase disputada. */
  preliminar?: boolean;
  /** Só clubes de ligas com nível até este entram (ausente = todos). */
  nivelMaximo?: number;
  /** 'grupos': a copa nasce quando terminam as ligas de grupo indicadas em `grupos` (mata-mata da Série D). */
  gatilho?: 'grupos';
  /** Prefixo das competições de grupo e quantos avançam de cada uma. */
  grupos?: { prefixo: string; classificados: number; /** Os primeiros que não jogam: já têm a vaga. */ pula?: number };
  /** Quantos dos últimos vivos sobem de divisão (semifinalistas = 4) e para onde. */
  acesso?: { para: string; vagas: number; /** Sobe quem vence a última fase. */ playoff?: boolean };
  fases: { nome: string; data: { mes: number; dia: number }; /** Dia do jogo de ida (padrão: uma semana antes). */ ida?: { mes: number; dia: number }; premio: number }[];
  premioCampeao: number;
  /** Só clubes de ligas deste país (código de 3 letras; ausente = todos). */
  pais?: string;
  /** Participantes: primeira divisão + classificados pelos estaduais da temporada anterior + o resto por divisão. */
  vagasEstaduais?: boolean;
  /** Confrontos na ordem dada (1º x último, 2º x penúltimo...), sem sorteio. */
  semSorteio?: boolean;
  /** Mata-mata de copa continental. */
  continental?: boolean;
  /** Campeões do ano anterior frente a frente. */
  supercopa?: Supercopa;
  /** Mata-mata de estadual: título que vale menos para a diretoria. */
  estadual?: boolean;
}

/** Divide os clubes (já ordenados por reputação, do maior para o menor) entre quem entra direto e quem joga a 1ª fase. */
export function separarPrimeiraFase(ordenados: string[], entramDireto: number): { diretos: string[]; jogam: string[] } {
  const diretos = ordenados.slice(0, Math.min(entramDireto, ordenados.length));
  let jogam = ordenados.slice(diretos.length);
  // garante número par na 1ª fase
  if (jogam.length % 2 === 1) { jogam = [diretos.pop()!, ...jogam]; }
  return { diretos, jogam };
}

/** Sorteio dos confrontos. O mando fica com quem tem menor reputação (premia o pequeno, como na copa real). */
export function sortearConfrontos(clubes: string[], reputacao: (id: string) => number, rng: Rng): [string, string][] {
  const lista = rng.shuffle([...clubes]);
  const pares: [string, string][] = [];
  for (let i = 0; i + 1 < lista.length; i += 2) {
    const [a, b] = [lista[i], lista[i + 1]];
    pares.push(reputacao(a) <= reputacao(b) ? [a, b] : [b, a]);
  }
  return pares;
}

/**
 * Disputa de pênaltis: 5 cobranças alternadas e depois morte súbita.
 * @param cobradoresA qualidade média de cobrança (finalização + compostura, 1–100)
 * @param goleiroA qualidade do goleiro (1–100)
 */
export function disputaPenaltis(rng: Rng, cobradoresA: number, goleiroA: number, cobradoresB: number, goleiroB: number): [number, number] {
  const p = (cob: number, gol: number) => clamp(0.74 + (cob - gol) / 250, 0.6, 0.9);
  const pa = p(cobradoresA, goleiroB);
  const pb = p(cobradoresB, goleiroA);
  let a = 0, b = 0;
  for (let i = 0; i < 5; i++) { if (rng.chance(pa)) a++; if (rng.chance(pb)) b++; }
  let guarda = 0;
  while (a === b && guarda++ < 30) { a += rng.chance(pa) ? 1 : 0; b += rng.chance(pb) ? 1 : 0; }
  if (a === b) a++;
  return [a, b];
}

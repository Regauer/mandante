/** Movimentos coletivos: jogadas em que vários se mexem juntos, com alguém cobrindo. A tática, o lugar da bola e quem está com ela decidem qual aparece. Só orienta a tela. */
import dados from '../../../dados/jogadas.json';
import type { Caracteristica } from '../entidades/caracteristicas';
import type { FormacaoId, Posicao, Tatica } from '../entidades/tipos';

export type Papel = 'goleiro' | 'zagueiro' | 'zagueiroOposto' | 'zagueiroDeFora' | 'lateral' | 'lateralOposto' | 'volante' | 'meia' | 'meiaOposto' | 'armador' | 'ponta' | 'pontaOposto' | 'atacante' | 'atacante2';
export interface PassoDoPapel { papel: Papel; x: ['bola' | 'linha' | 'campo', number | null]; y: number; pique?: number; espera?: number }
export interface Jogada {
  id: string; nome: string; dono: string[]; faixa: [number, number]; lado: [number, number]; dura: number; peso: number; risco: number; recebe?: Papel;
  papeis: PassoDoPapel[]; mais: { estilo: Partial<Record<string, number>>; formacao: Partial<Record<FormacaoId, number>> }; so?: FormacaoId[]; ganha: string; cobre: string;
  /** só com linha de quatro; só com o rival apertando a saída; só com muita gente em volta da bola; só logo depois de roubar; entra sempre que couber */
  linha4?: number; apertado?: number; cheio?: number; roubou?: number; certo?: number;
}
export const JOGADAS = dados.comBola as unknown as Jogada[];
export const RITMO_JOGADA = dados.ritmo as { tenta: number; descansa: [number, number]; folegoMinimo: number };
export const SEM_BOLA = dados.semBola;
/** A corrida depende de quem corre: lateral que apoia ultrapassa, lateral marcador quase nunca. */
const QUEM_VAI = dados.quemVai as unknown as Record<string, ({ papel: Papel; base: number } & Partial<Record<Caracteristica, number>>) | undefined>;
export function vontadeDeIr(jogada: string, papel: Papel, car: readonly Caracteristica[]): number { const q = QUEM_VAI[jogada]; if (!q || q.papel !== papel) return 1; const l = car.map((c) => q[c]).filter((v): v is number => v !== undefined); return l.length ? (Math.min(...l) < q.base && Math.max(...l) <= q.base ? Math.min(...l) : Math.max(...l)) : q.base; }
const GOSTA = dados.gosta as Partial<Record<Caracteristica, Partial<Record<string, number>>>>;

/** Situação em metros: `b` distância da bola ao próprio gol, `lado` distância dela ao meio do campo. */
export interface Situacao { b: number; lado: number; dono: string; roubou: boolean; apertado: boolean; cheio: boolean; aberta: boolean; car?: readonly Caracteristica[] }

/** Quanto cada jogada combina com o momento; 0 = não cabe. */
export function vontadeDaJogada(j: Jogada, t: Tatica, s: Situacao, subida: number): number {
  if (j.so && !j.so.includes(t.formacao)) return 0;
  if (j.linha4 && t.formacao.startsWith('3')) return 0;
  if (s.b < j.faixa[0] || s.b > j.faixa[1] || s.lado < j.lado[0] || s.lado > j.lado[1]) return 0;
  if (!j.dono.includes('qualquer') && !j.dono.includes(s.dono)) return 0;
  if (j.apertado && !s.apertado || j.cheio && !s.cheio || !!j.roubou !== s.roubou && (j.roubou || !j.certo)) return 0;
  if (j.roubou && !s.aberta) return 0; // defesa arrumada: não adianta correr, melhor ficar com a bola
  let gosto = 1; for (const k of s.car ?? []) gosto *= GOSTA[k]?.[j.id] ?? 1;
  return gosto * j.peso * (j.mais.estilo[t.estilo ?? 'equilibrado'] ?? 1) * (j.mais.formacao[t.formacao] ?? 1) * (1 + (subida - 1) * j.risco);
}

export function escolherJogada(t: Tatica, s: Situacao, subida: number, sorte: number): Jogada | null {
  const l = JOGADAS.map((j) => ({ j, v: vontadeDaJogada(j, t, s, subida) })).filter((x) => x.v > 0), certa = l.find((x) => x.j.certo || x.j.roubou); if (certa) return certa.j;
  let r = sorte * l.reduce((a, x) => a + x.v, 0); for (const x of l) if ((r -= x.v) <= 0) return x.j; return l.at(-1)?.j ?? null;
}

/** Papel de cada posição na jogada, sem contar o lado. */
export const papelDaPosicao = (p: Posicao): 'goleiro' | 'zagueiro' | 'lateral' | 'volante' | 'meia' | 'ponta' | 'atacante' =>
  p === 'GOL' ? 'goleiro' : p === 'ZAG' ? 'zagueiro' : p === 'LD' || p === 'LE' ? 'lateral' : p === 'VOL' ? 'volante' : p === 'PD' || p === 'PE' ? 'ponta' : p === 'ATA' ? 'atacante' : 'meia';

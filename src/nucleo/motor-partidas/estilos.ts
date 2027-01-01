/**
 * Efeito dos estilos de jogo no motor, lido de dados/estilos.json. Um jogador soma os estilos que tem.
 * Os 14 primeiros estilos ainda têm o efeito descrito no próprio motor e em `parametros.ts`.
 */
import dados from '../../../dados/estilos.json';
import type { Caracteristica } from '../entidades/caracteristicas';

export type Acao = 'curto' | 'longo' | 'conduzir' | 'driblar' | 'cruzar' | 'finalizar';
interface Bruto { x?: number; xDefesa?: number; abre?: number; passe?: number; lanca?: number; calma?: number; corta?: number; drible?: number; conduz?: number; bote?: number; alto?: number; disputa?: number; recebe?: number; cruza?: number; escanteio?: number; folego?: number; vontade?: Record<string, number>; chute?: Record<string, number>; gol?: Record<string, number> }
export interface EfeitoEstilo {
  x: number; xDefesa: number; abre: number; passe: number; lanca: number; corta: number; drible: number; conduz: number; bote: number; alto: number; cruza: number; escanteio: number;
  calma: number; disputa: number; recebe: number; folego: number;
  vontade: Partial<Record<Acao, number>>; chute: { longe: number; perto: number; primeira: number; cabeca: number; falta: number; penalti: number }; gol: { perto: number; penalti: number; cruzamento: number };
}
const SOMA = ['x', 'xDefesa', 'abre', 'passe', 'lanca', 'corta', 'drible', 'conduz', 'bote', 'alto', 'cruza', 'escanteio'] as const, VEZES = ['calma', 'disputa', 'recebe', 'folego'] as const;
const tabela = dados as unknown as Partial<Record<Caracteristica, Bruto>>;
const nulo = (): EfeitoEstilo => ({ x: 0, xDefesa: 0, abre: 0, passe: 0, lanca: 0, corta: 0, drible: 0, conduz: 0, bote: 0, alto: 0, cruza: 0, escanteio: 0, calma: 1, disputa: 1, recebe: 1, folego: 1, vontade: {}, chute: { longe: 0, perto: 0, primeira: 0, cabeca: 0, falta: 0, penalti: 0 }, gol: { perto: 0, penalti: 0, cruzamento: 0 } });
/** Quem não tem nenhum dos estilos da tabela divide este mesmo objeto. */
const NENHUM: EfeitoEstilo = nulo();

export function efeitoDosEstilos(car: readonly Caracteristica[] | undefined): EfeitoEstilo {
  const l = (car ?? []).map((c) => tabela[c]).filter((b): b is Bruto => !!b); if (!l.length) return NENHUM;
  const r = nulo();
  for (const b of l) {
    for (const k of SOMA) r[k] += b[k] ?? 0;
    for (const k of VEZES) r[k] *= b[k] ?? 1;
    for (const [k, v] of Object.entries(b.vontade ?? {})) { const a = (k === 'chutar' ? 'finalizar' : k) as Acao; r.vontade[a] = (r.vontade[a] ?? 1) * v; }
    for (const [k, v] of Object.entries(b.chute ?? {})) r.chute[k as keyof EfeitoEstilo['chute']] += v;
    for (const [k, v] of Object.entries(b.gol ?? {})) r.gol[k as keyof EfeitoEstilo['gol']] += v;
  }
  return r;
}

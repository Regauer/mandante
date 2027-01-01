/** Organização do time em cada momento: saída, lado, chegada, virada da bola, escanteio e o que fazer conforme o placar. Os números ficam em dados/plano-de-jogo.json. */
import dados from '../../../dados/plano-de-jogo.json';
import type { FormacaoId, PlanoDeJogo, Tatica } from '../entidades/tipos';
import { TATICAS_PRONTAS } from './montagem';

export type ItemDoPlano = keyof typeof dados.itens;
type NumerosDoItem = Partial<Record<'curtoAtras' | 'longoAtras' | 'passeAtras' | 'longoErra' | 'pulaPressao' | 'rumo' | 'chance' | 'cria' | 'cede' | 'cansa' | 'pressao' | 'transicaoDeles' | 'transicaoMinha' | 'longo' | 'conduzir' | 'passe' | 'acerto' | 'contra', number>>;
export interface OpcaoDoPlano { id: string; nome: string; ganha?: string; paga?: string; motor?: NumerosDoItem; cena?: Record<string, number>; muda?: Partial<Tatica>; plano?: PlanoDeJogo; desenho?: string }
export const ITENS = dados.itens as unknown as Record<ItemDoPlano, { nome: string; dica?: string; minuto?: number; opcoes: OpcaoDoPlano[] }>;
export const MOMENTOS = dados.momentos as { id: string; nome: string; itens: string[] }[];
export const LANCES_DA_VIRADA = dados.lances, CERA = dados.cera;
export const opcaoDoPlano = (k: ItemDoPlano, p?: PlanoDeJogo): OpcaoDoPlano => { const l = ITENS[k].opcoes; return l.find((o) => o.id === (p?.[k] ?? 'normal')) ?? l.find((o) => o.id === 'normal')!; };

export interface EfeitoPlano { saida?: NumerosDoItem; lado?: NumerosDoItem; chegada?: NumerosDoItem; perdeu?: NumerosDoItem; ganhou?: NumerosDoItem; escanteio?: NumerosDoItem; cera?: boolean; cansa: number; cria: number; cede: number }
/** Sem nada escolhido: undefined, e o jogo fica igual ao de sempre. */
export function lerPlano(p?: PlanoDeJogo): EfeitoPlano | undefined {
  if (!p) return undefined; const r: EfeitoPlano = { cansa: 1, cria: 1, cede: 1 }; let algum = false;
  for (const k of ['saida', 'lado', 'chegada', 'perdeu', 'ganhou', 'escanteio'] as const) { const m = opcaoDoPlano(k, p).motor; if (!m) continue; algum = true; r[k] = m; r.cansa *= m.cansa ?? 1; if (k === 'chegada') { r.cria *= m.cria ?? 1; r.cede *= m.cede ?? 1; } }
  if (p.cera === 'sim') { algum = true; r.cera = true; r.cria *= dados.cera.cria; } return algum ? r : undefined;
}
/** Como a tela mexe o time com este plano. */
export const cenaDoPlano = (p?: PlanoDeJogo): Record<string, number>[] => (p ? (['saida', 'chegada', 'perdeu', 'ganhou'] as const).map((k) => opcaoDoPlano(k, p).cena).filter((c): c is Record<string, number> => !!c) : []);
/** Plano que entra sozinho pelo placar: o que muda na tática e, se for o caso, no desenho. */
export function planoPeloPlacar(t: Tatica, saldo: number, minuto: number): { nome: string; muda: Partial<Tatica>; formacao?: FormacaoId; posicoes?: Tatica['posicoes'] } | null {
  const k = saldo > 0 ? 'ganhando' : saldo < 0 ? 'perdendo' : null; if (!k || minuto < ITENS[k].minuto!) return null;
  const o = opcaoDoPlano(k, t.plano); if (o.id === 'normal') return null; const d = o.desenho ? TATICAS_PRONTAS.find((x) => x.desenho === o.desenho) : undefined;
  return { nome: o.nome, muda: { ...o.muda, plano: { ...t.plano, ...o.plano } }, formacao: d?.formacao, posicoes: d?.posicoes };
}

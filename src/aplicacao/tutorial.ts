/** Tutorial que avança quando a pessoa faz: qual passo mostrar agora e como saber que foi feito. */
import guia from '../../dados/guia.json';
import { pedeResposta } from './conselhos';
import type { Jogo } from './jogo';

export interface PassoGuia { id: string; secao: string; titulo: string; texto: string; tarefa: string; alvo?: string; basico?: boolean; quando?: string }
export const PASSOS = guia.passos as PassoGuia[];
/** `marcas`: o que a tela viu a pessoa fazer (abrir um time, fechar, usar o botão direito...). */
export interface VistoNaTela { secao: string; marcas: ReadonlySet<string> }

const jogou = (j: Jogo) => j.partidasDoClube(j.estado.gestor.clubeId!).some((p) => p.jogada);
const oferta = (j: Jogo) => j.estado.caixa.some((m) => m.acao?.tipo === 'propostaRecebida' && pedeResposta(m));
const QUANDO: Record<string, (j: Jogo) => boolean> = { jogou, oferta, contratos: (j) => jogou(j) && j.contratos.pendentes().length > 0, mes: (j) => j.estado.dia - (j.estado.gestor.guia?.inicio ?? j.estado.dia) >= 28 };
const FEITO: Record<string, (j: Jogo, v: VistoNaTela) => boolean> = {
  calendario: (_, v) => v.marcas.has('time'), rival: (_, v) => v.marcas.has('time-fechou'),
  escalar: (j) => !!j.clubeDoGestor()?.tatica.escalacao || !!j.clubeDoGestor()?.tatica.posicoes, plano: (j) => { const t = j.clubeDoGestor()?.tatica; return !!t && (Object.keys(t.plano ?? {}).length > 0 || (t.estilo ?? 'equilibrado') !== 'equilibrado' || t.pressao !== 'media' || t.linha !== 'media' || t.mentalidade !== 'equilibrada' || t.ritmo !== 'normal'); },
  treino: (j) => j.treino.emCurso().length > 0, patrocinio: (j) => j.patrocinios.contratos().length > 0, jogo: jogou, direito: (_, v) => v.marcas.has('direito'), contratos: (_, v) => v.marcas.has('contratos'), oferta: (j) => !oferta(j), mercado: (j) => (j.estado.observados ?? []).length > 0, financas: (_, v) => v.secao === 'financas',
};
export function comecarGuia(j: Jogo, modo: 'tudo' | 'basico') { j.estado.gestor.guia = { modo, feitos: [], inicio: j.estado.dia }; delete j.estado.gestor.tutorial; }
export function sairDoGuia(j: Jogo) { delete j.estado.gestor.guia; delete j.estado.gestor.tutorial; }
export const pularPasso = (j: Jogo, id: string) => { j.estado.gestor.guia?.feitos.push(id); };
/** Marca o que foi feito e devolve o passo de agora: null quando está esperando a hora do próximo ou quando acabou. */
export function passoAgora(j: Jogo, v: VistoNaTela): { passo: PassoGuia | null; n: number; total: number; acabou: boolean } {
  const g = j.estado.gestor.guia, lista = PASSOS.filter((p) => g?.modo === 'tudo' || p.basico); if (!g || !j.estado.gestor.clubeId) return { passo: null, n: 0, total: 0, acabou: false };
  let passo: PassoGuia | null = null;
  for (const p of lista) { if (g.feitos.includes(p.id)) continue; if (p.quando && !QUANDO[p.quando](j)) continue; if (FEITO[p.id](j, v)) { g.feitos.push(p.id); continue; } passo = p; break; }
  const n = lista.filter((p) => g.feitos.includes(p.id)).length; return { passo, n, total: lista.length, acabou: n >= lista.length };
}

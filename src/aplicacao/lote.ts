/** Resolver vários de uma vez: renovar em grupo pelo que cada um pede. Quem conversa um por um pode pagar menos; o atalho custa dinheiro. */
import type { Jogador, PapelId } from '../nucleo/entidades/tipos';
import { overall } from '../nucleo/entidades/overall';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { ConversaContrato } from './conversa-contrato';
import type { Jogo } from './jogo';
import { papel } from './negocios';

export interface Termos { j: Jogador; papel: PapelId; nomePapel: string; anos: number; salario: number; mais: number; pode: boolean; porque?: string }
/** O que ele aceita hoje, sem gastar a paciência dele: papel esperado, os anos de que gosta e o salário pedido. */
export function termosDe(jogo: Jogo, j: Jogador): Termos {
  const c = new ConversaContrato(jogo, j, 'renovacao'), p = c.esperado(), r = c.semDesgaste(p), atual = j.contrato?.salario ?? 0, base = { j, papel: p, nomePapel: papel(p).nome, anos: r?.anos ?? 0, salario: r?.salario ?? 0, mais: (r?.salario ?? 0) - atual };
  const porque = c.etapa === 'rompido' ? 'Não quer conversar agora' : !r ? 'Precisa conversar' : jogo.negocios.pedeMulta(j) ? 'Pede multa: precisa conversar' : jogo.contratos.naoRenova(j) ? 'Você já avisou que não renova' : jogo.pre.de(j.id) ? 'Já assinou com outro clube' : undefined;
  return { ...base, pode: !porque, porque };
}
export const folgaNaFolha = (jogo: Jogo) => { const c = jogo.clubeDoGestor()!; return c.financas.limiteFolha - folhaSalarial(jogo.elenco(c.id)); };
/** Começa marcado quem cabe na folha, do mais importante para o menos. */
export function sugeridos(jogo: Jogo, l: Termos[]): Set<string> { const c = jogo.clubeDoGestor()!; let folga = folgaNaFolha(jogo) - c.financas.limiteFolha * 0.08; /* sobra para contratar */ const r = new Set<string>(); for (const t of [...l].filter((x) => x.pode && !(jogo.idade(x.j) >= 34 && x.papel !== 'titular' && x.papel !== 'estrela')).sort((a, b) => overall(b.j) - overall(a.j))) if (t.mais <= folga) { r.add(t.j.id); folga -= t.mais; } return r; }
export function renovarVarios(jogo: Jogo, ids: string[]): { feitos: Jogador[]; falhas: { j: Jogador; motivo: string }[] } {
  const feitos: Jogador[] = [], falhas: { j: Jogador; motivo: string }[] = [];
  for (const j of ids.map((id) => jogo.estado.jogadores[id]).filter(Boolean).sort((a, b) => overall(b) - overall(a))) { const t = termosDe(jogo, j), r = t.pode ? jogo.renovar(j.id, t.salario, t.anos, undefined, t.papel, true) : { ok: false, motivo: t.porque! }; if (r.ok) feitos.push(j); else falhas.push({ j, motivo: r.motivo }); }
  return { feitos, falhas };
}

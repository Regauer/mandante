/** Que mata-mata tem prorrogação. Dados em dados/prorrogacao.json. */
import R from '../../../dados/prorrogacao.json';
export const PRORROGACAO = R;
/** `fase` é o nome da fase no jogo; competição de seleções traz o id com sufixo depois de dois pontos. */
export function temProrrogacao(competicaoId: string, fase?: string): boolean { if (!fase || /grupo|rodada/i.test(fase)) return false; const id = competicaoId.split(':')[0]; const f = fase.trim(), decisao = /^final$/i.test(f); return R.sempre.includes(id) || (R.final.includes(id) && decisao) || (R.semi.includes(id) && (decisao || /^semi/i.test(f))); }

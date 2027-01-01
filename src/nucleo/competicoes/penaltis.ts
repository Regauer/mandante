/** Quanto cada campeonato marca pênaltis. Dados em dados/penaltis.json. */
import dados from '../../../dados/penaltis.json';

const L = dados.competicoes as Record<string, number>;
/** Vale para a competição, para os grupos dela (lib-g3, nac-d13) e, sem regra própria, para o padrão. */
export function fatorDePenaltis(competicaoId: string): number { return L[competicaoId] ?? L[competicaoId.replace(/(-g)?\d+$/, '')] ?? dados.padrao; }

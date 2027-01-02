/** Escala do geral: o pior profissional tem 45, e de 55 para cima nada muda (dados/escala.json). */
import E from '../../../dados/escala.json';

export const PISO_GERAL = E.piso;
/** Qual escala a carreira usa: 1 era o piso 50 da 1.0.0-beta.1. */
export const ESCALA_ATUAL = 2;
interface Escala { piso: number; de: number; junta: number; curva: number }
/** Da escala crua (pacote e geradores) para a que aparece no jogo. */
export function escalar(cru: number): number {
  if (cru >= E.junta) return cru;
  return E.piso + (E.junta - E.piso) * Math.pow(Math.max(0, cru - E.de) / (E.junta - E.de), E.curva);
}
/** O caminho de volta: preço, salário e outras contas de dinheiro foram calibradas na escala crua. */
export const cru = (geral: number): number => voltar(geral, E);
function voltar(geral: number, e: Escala): number {
  if (geral >= e.junta) return geral;
  return e.de + (e.junta - e.de) * Math.pow(Math.max(0, geral - e.piso) / (e.junta - e.piso), 1 / e.curva);
}
/** Da escala da 1.0.0-beta.1 (piso 50) para a de hoje. */
export const daEscalaAnterior = (geral: number): number => escalar(voltar(geral, E.anterior));
/** Peso de cada ponto de atributo numa partida, conforme o nível de quem está em campo. */
export function contraste(media: number): number {
  const p = E.contraste.pontos; if (media <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (media <= p[i][0]) { const [a, x] = p[i - 1], [b, y] = p[i]; return x + ((y - x) * (media - a)) / (b - a); }
  return p[p.length - 1][1];
}
/** Soma pontos do ritmo antigo a um geral da escala nova: de 55 para cima é soma comum; abaixo, cada ponto vale menos, e ninguém chega a 70 mais cedo só porque o piso subiu. */
export const somarNaEscala = (v: number, pontos: number) => escalar(cru(v) + pontos);

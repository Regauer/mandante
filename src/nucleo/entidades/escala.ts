/** Escala do geral: o pior profissional tem 50, e de 66 para cima nada muda (dados/escala.json). */
import E from '../../../dados/escala.json';

export const PISO_GERAL = E.piso;
/** Da escala crua (pacote e geradores) para a que aparece no jogo. */
export function escalar(cru: number): number {
  if (cru >= E.junta) return cru;
  return E.piso + (E.junta - E.piso) * Math.pow(Math.max(0, cru - E.de) / (E.junta - E.de), E.curva);
}
/** O caminho de volta: preço, salário e outras contas de dinheiro foram calibradas na escala crua. */
export function cru(geral: number): number {
  if (geral >= E.junta) return geral;
  return E.de + (E.junta - E.de) * Math.pow(Math.max(0, geral - E.piso) / (E.junta - E.piso), 1 / E.curva);
}
/** Peso de cada ponto de atributo numa partida, conforme o nível de quem está em campo. */
export function contraste(media: number): number {
  const p = E.contraste.pontos; if (media <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (media <= p[i][0]) { const [a, x] = p[i - 1], [b, y] = p[i]; return x + ((y - x) * (media - a)) / (b - a); }
  return p[p.length - 1][1];
}
/** Soma pontos do ritmo antigo a um geral da escala nova: de 66 para cima é soma comum; abaixo, cada ponto vale menos, e ninguém chega a 70 mais cedo só porque o piso subiu. */
export const somarNaEscala = (v: number, pontos: number) => escalar(cru(v) + pontos);

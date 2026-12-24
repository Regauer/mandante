/** O que o ritmo de jogo muda em campo, em pontos de atributo. Sem ritmo registrado, nada muda. */
import regras from '../../../dados/aprendizado.json';
const S = regras.semana;

export const efeitoDoRitmo = (ritmo?: number) =>
  ritmo === undefined
    ? 0
    : Math.max(S.limite[0], Math.min(S.limite[1], (ritmo - S.normal) * S.peso));

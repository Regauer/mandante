/**
 * O corpo de cada jogador na tela: como ele arranca, gira, domina, enxerga e marca, tirado dos atributos dele. É o que faz um craque
 * parecer um craque sem olhar para o geral. Só orienta a movimentação; o resultado é do motor.
 */
import type { Jogador } from '../../nucleo/entidades/tipos';

export interface Corpo {
  /** pico de velocidade (m/s) */
  pico: number;
  /** de 0 a 1 */
  arranque: number; giro: number; dominio: number; passe: number; visao: number; decisao: number; drible: number; conducao: number; marcacao: number; posicao: number; leitura: number; entrega: number; frieza: number;
}
const n = (v: number | undefined, de = 42, ate = 88) => Math.min(1, Math.max(0, ((v ?? 50) - de) / (ate - de)));
const m = (...l: (number | undefined)[]) => n(l.reduce<number>((s, v) => s + (v ?? 50), 0) / l.length);

export function corpoDe(j: Jogador): Corpo {
  const a = j.atr;
  return {
    pico: 6.6 + n(a.velocidade, 30, 92) * 2.7, arranque: m(a.aceleracao, a.aceleracao, a.agilidade), giro: m(a.agilidade, a.equilibrio), dominio: m(a.primeiroToque, a.primeiroToque, a.tecnica), passe: m(a.passe, a.passe, a.tecnica), visao: m(a.visao, a.visao, a.criatividade), decisao: m(a.decisoes, a.compostura),
    drible: m(a.drible, a.drible, a.agilidade), conducao: m(a.drible, a.velocidade, a.equilibrio), marcacao: m(a.marcacao, a.marcacao, a.desarme), posicao: m(a.posicionamento, a.concentracao), leitura: m(a.antecipacao, a.decisoes), entrega: m(a.resistencia, a.trabalhoEquipe, a.determinacao), frieza: m(a.compostura, a.decisoes),
  };
}
/** Quanto do pico sobra com o fôlego que ele tem (0 a 100). */
export const sobraDeFolego = (cond: number) => 0.8 + 0.2 * Math.min(1, Math.max(0, cond) / 85);

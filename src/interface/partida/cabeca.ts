/**
 * A cabeça de quem está com a bola: quanto cada ideia de passe vale para ele. O mesmo passe que o craque enxerga, o jogador comum nem cogita.
 * Sai dos atributos e das características, nunca do geral. Só orienta a tela; o resultado é do motor.
 */
import MOV from '../../../dados/movimento.json';
import type { Caracteristica } from '../../nucleo/entidades/caracteristicas';
import type { Corpo } from './corpo';

export interface Ideia {
  /** rivais que o passe deixa para trás */
  quebra: number;
  /** metros do passe e quanto ele ganha para a frente */
  metros: number; frente: number;
  /** devolve para quem tocou e passou; acha o terceiro homem; acha quem corre nas costas; vira para o lado vazio */
  tabela: boolean; terceiro: boolean; corrida: boolean; virada: boolean;
  /** o lado está cheio de rivais e este passe tira a bola dali: vira o jogo ou recomeça por trás */
  saida?: boolean;
  /** quem recebe é pivô com alguém nas costas */
  pivo: boolean;
  /** está fora do que o corpo dele enxerga agora */
  cego: boolean;
}
/** `jogo` é o gosto do time por triângulos (0,25 no jogo direto, 1,5 no toque de bola). */
export function valorDaIdeia(c: Corpo, car: readonly Caracteristica[], i: Ideia, jogo = 0.7): number {
  const cria = 0.1 + 0.9 * c.visao, tem = (k: Caracteristica) => car.includes(k); let v = 0;
  // quebrar linhas é o que separa quem cria: sem visão, o passe no meio de três rivais parece só risco
  if (i.frente > 3 && i.quebra > 0) v += Math.min(5, i.quebra) * (0.11 * cria - 0.05) * (tem('garcom') ? 1.35 : tem('cadenciador') ? 0.55 : 1);
  if (i.corrida) v += 0.24 * cria * (tem('garcom') ? 1.3 : 1);
  if (i.tabela) v += 0.34 * (0.3 + 0.7 * (c.visao + c.dominio) / 2);
  if (i.terceiro) v += 0.36 * jogo * (0.45 + 0.85 * c.visao);
  if (i.virada) v += 0.1 * c.visao * (tem('armadorRecuado') ? 1.6 : 1);
  if (i.saida) v += 0.2 + 0.12 * c.decisao; // todo profissional sabe: parede na frente, gira a jogada
  if (i.pivo) v += 0.08;
  if (tem('cadenciador') && i.metros < 14) v += 0.1;
  if ((tem('armadorRecuado') || tem('viraOJogo')) && i.metros > 22) v += 0.12 * c.passe;
  if (tem('viraOJogo') && i.virada) v += 0.12;
  if (tem('zagueiroConstrutor') && i.quebra > 0) v += 0.08;
  if (tem('carregaABola')) v -= 0.08; // avança com ela enquanto houver campo
  if (tem('falsoNove') && i.corrida) v += 0.12;
  if (tem('driblador')) v -= 0.1; // prefere resolver sozinho
  if (i.cego) v -= 0.4 * (1 - 0.8 * c.visao); // de costas só joga com quem já tinha visto
  return v;
}
/** Chance de já saber o que fazer antes de a bola chegar e tocar de primeira. */
export const chanceDePrimeira = (c: Corpo) => MOV.dePrimeira + 0.62 * ((c.visao + c.dominio + c.leitura) / 3) ** 1.4;
/** Quanto ele puxa jogadas combinadas. */
export const puxaJogada = (c: Corpo) => 0.5 + 0.95 * c.visao;

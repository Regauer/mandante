/** O que cada escolha tática dá e o que ela custa. Os pesos ficam em parametros.ts; a força do elenco continua mandando. */
import type { EstatTime, Tatica } from '../entidades/tipos';
import { PARAMETROS_MOTOR } from '../motor-partidas/parametros';

export type EscolhaTatica = 'mentalidade' | 'pressao' | 'linha' | 'ritmo' | 'estilo';
const ESCOLHAS: EscolhaTatica[] = ['mentalidade', 'pressao', 'linha', 'ritmo', 'estilo'];
type Peso = 'cria' | 'cede' | 'cansa';

function fator(t: Tatica, peso: Peso): number {
  const tabela = PARAMETROS_MOTOR.tatica as Record<EscolhaTatica, Record<string, Partial<Record<Peso, number>>>>;
  return ESCOLHAS.reduce((f, k) => f * (tabela[k][t[k] ?? '']?.[peso] ?? 1), 1);
}

/** Quanto a tática dos dois times muda a qualidade das chances de quem ataca. */
export const qualidadeDaChance = (ataca: Tatica, defende: Tatica) => fator(ataca, 'cria') * fator(defende, 'cede');

export const TROCA_TATICA: Record<EscolhaTatica, Record<string, { ganha: string; paga: string } | undefined>> = {
  mentalidade: {
    ofensiva: { ganha: 'mais gente no ataque', paga: 'sobra espaço para o contra-ataque' },
    defensiva: { ganha: 'defesa mais protegida', paga: 'você chega menos ao gol' },
  },
  pressao: {
    alta: { ganha: 'rouba a bola perto do gol deles', paga: 'cansa mais e faz mais faltas' },
    baixa: { ganha: 'time inteiro no fim do jogo', paga: 'o adversário troca passes à vontade' },
  },
  linha: {
    alta: { ganha: 'time compacto e mais perto do ataque', paga: 'bola nas costas da defesa' },
    baixa: { ganha: 'sem espaço nas costas', paga: 'o time joga longe do gol deles' },
  },
  estilo: {
    posse: { ganha: 'triângulos e troca de passes até achar o espaço', paga: 'demora mais a chegar e sofre se perder a bola na saída' },
    pontas: { ganha: 'ultrapassagens dos laterais e mais cruzamentos', paga: 'o meio fica menos protegido' },
    direto: { ganha: 'bola longa que pula a marcação e briga pela sobra', paga: 'erra mais passes e fica menos com a bola' },
    contra: { ganha: 'arrancadas em velocidade quando rouba a bola', paga: 'entrega a posse e ataca com menos gente' },
  },
  ritmo: {
    rapido: { ganha: 'mais chances de gol', paga: 'jogo aberto para os dois e mais cansaço' },
    lento: { ganha: 'segura o jogo e descansa com a bola', paga: 'menos chances de gol' },
  },
};

/** Medidores de -1 a 1 para a tela: o que a tática muda em relação ao time todo no equilíbrio. */
export function medidoresDaTatica(t: Tatica): { nome: string; valor: number; bom: boolean }[] {
  const m = PARAMETROS_MOTOR.tatica.medidores, soma = (k: 'ataque' | 'risco' | 'cansaco') => ESCOLHAS.reduce((s, e) => s + ((m[k] as Record<string, Record<string, number>>)[e]?.[t[e] ?? ''] ?? 0), 0);
  return [{ nome: 'Chances criadas', valor: soma('ataque'), bom: true }, { nome: 'Chances cedidas', valor: soma('risco'), bom: false }, { nome: 'Cansaço', valor: soma('cansaco'), bom: false }]
    .map((x) => ({ ...x, valor: Math.max(-1, Math.min(1, x.valor)) }));
}

/** Frases com o que a tática rendeu e custou na partida, a partir do que aconteceu em campo. */
export function taticaNoJogo(t: Pick<Tatica, EscolhaTatica>, meu: EstatTime, deles: EstatTime): string[] {
  const r = meu.roubadasNoAtaque, rd = deles.roubadasNoAtaque ?? 0, c = deles.nasCostas; if (r === undefined || c === undefined) return [];
  const bolas = r === 1 ? '1 bola' : `${r} bolas`, vezes = c === 1 ? '1 vez' : `${c} vezes`, l: string[] = [];
  if (t.pressao === 'alta') l.push(r > rd ? `A pressão alta funcionou: ${bolas} roubadas perto do gol deles, contra ${rd} do adversário.` : `A pressão alta não encaixou: ${bolas} roubadas perto do gol deles, contra ${rd} do adversário.`);
  if (t.pressao === 'baixa') l.push(`Com a pressão baixa, o adversário trocou ${deles.passesCertos} passes certos, contra ${meu.passesCertos} do seu time.`);
  if (t.linha === 'alta') l.push(c === 0 ? 'A linha alta não deixou ninguém sair nas costas da defesa.' : `A linha alta deixou o adversário sair na cara do gol ${vezes}.`);
  else if (c >= 2) l.push(`Sua defesa deixou o adversário sair na cara do gol ${vezes}.`);
  if (t.mentalidade === 'ofensiva') l.push(`A postura ofensiva rendeu ${meu.finalizacoes} finalizações e abriu espaço para ${deles.finalizacoes}.`);
  if (t.mentalidade === 'defensiva') l.push(`A postura defensiva segurou o adversário em ${deles.finalizacoes} finalizações, e seu time teve ${meu.finalizacoes}.`);
  if (t.ritmo === 'rapido') l.push(`O ritmo acelerado abriu o jogo: ${meu.finalizacoes + deles.finalizacoes} finalizações somando os dois times.`);
  if (t.ritmo === 'lento') l.push(`O ritmo cadenciado esfriou o jogo: ${meu.finalizacoes + deles.finalizacoes} finalizações somando os dois times.`);
  if (t.estilo === 'posse') l.push(`O toque de bola rendeu ${meu.passesCertos} passes certos, contra ${deles.passesCertos} do adversário.`);
  if (t.estilo === 'contra') l.push(meu.nasCostas ? `O contra-ataque deixou seu time na cara do gol ${meu.nasCostas === 1 ? '1 vez' : `${meu.nasCostas} vezes`}.` : 'O contra-ataque não achou espaço nas costas da defesa.');
  if (!l.length) l.push(`Time no equilíbrio: ${meu.finalizacoes} finalizações contra ${deles.finalizacoes}, e ${bolas} roubadas perto do gol deles.`);
  return l.slice(0, 3);
}

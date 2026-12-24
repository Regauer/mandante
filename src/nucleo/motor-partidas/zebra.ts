/**
 * Zebra: quanto da vantagem do favorito deixa de valer num jogo. Depende da tática dos dois, do mando, da moral, do cansaço e do dia,
 * sempre entre um piso e um teto: o favorito nunca é barrado por sorte, nem ganha sozinho. Usa só atributos e estado, nunca o nível geral.
 */
import { clamp } from '../aleatoriedade/rng';
import type { Jogador, Tatica } from '../entidades/tipos';
import { PARAMETROS_MOTOR as P } from './parametros';

export interface LadoZebra {
  tatica: Tatica;
  titulares: { jogador: Jogador }[];
}

const ATRIBUTOS = [
  'passe',
  'tecnica',
  'decisoes',
  'posicionamento',
  'antecipacao',
  'marcacao',
  'drible',
  'velocidade',
] as const;

const media = (t: LadoZebra, f: (j: Jogador) => number) => {
  const l = t.titulares.map((x) => x.jogador).filter((j) => j.posicao !== 'GOL');
  return l.reduce((s, j) => s + f(j), 0) / Math.max(1, l.length);
};

/** Diferença média de atributos de linha entre dois times (positiva: o primeiro é melhor). */
export const diferencaDeAtributos = (a: LadoZebra, b: LadoZebra) => {
  const n = (j: Jogador) => ATRIBUTOS.reduce((s, k) => s + j.atr[k], 0) / ATRIBUTOS.length;
  return media(a, n) - media(b, n);
};

/** Motivos que ajudam (+) ou atrapalham (−) o azarão, com o peso de cada um. */
export function motivosZebra(
  azarao: LadoZebra,
  favorito: LadoZebra,
  azaraoEmCasa: boolean,
): { peso: number; texto: string }[] {
  const a = azarao.tatica;
  const f = favorito.tatica;
  const l: { peso: number; texto: string }[] = [];
  const Z = P.zebra;
  const fechado = a.mentalidade === 'defensiva' || a.linha === 'baixa';
  if (fechado) l.push({ peso: Z.fechado, texto: 'o time menor vem fechado' });

  if (fechado && a.ritmo === 'rapido' && (f.linha === 'alta' || f.mentalidade === 'ofensiva')) {
    l.push({ peso: Z.contraAtaque, texto: 'há espaço para o contra-ataque' });
  } else if (f.linha === 'alta' && a.ritmo === 'rapido') {
    l.push({ peso: Z.contraAtaque / 2, texto: 'a linha alta deixa espaço nas costas' });
  }
  if (a.mentalidade === 'ofensiva') l.push({ peso: -Z.aberto, texto: 'o time menor vai se expor' });

  if (f.ritmo === 'lento' && fechado) {
    l.push({ peso: Z.ritmoLento, texto: 'o ritmo lento facilita a marcação' });
  }
  if (azaraoEmCasa) l.push({ peso: Z.mando, texto: 'a torcida empurra o time menor' });
  const moral = (media(azarao, (j) => j.moral) - media(favorito, (j) => j.moral)) / 40;

  if (Math.abs(moral) > 0.15) {
    l.push({
      peso: clamp(moral, -1, 1) * Z.moral,
      texto: moral > 0 ? 'o time menor chega mais confiante' : 'o favorito chega mais confiante',
    });
  }
  const folego = (media(azarao, (j) => j.condicao) - media(favorito, (j) => j.condicao)) / 25;

  if (Math.abs(folego) > 0.15) {
    l.push({
      peso: clamp(folego, -1, 1) * Z.folego,
      texto: folego > 0 ? 'o favorito está mais cansado' : 'o time menor está mais cansado',
    });
  }
  return l;
}

/** Fatia da vantagem excedente que é descontada (entre piso e teto). `dia` vai de −1 a 1: o acaso daquele jogo. */
export function forcaDaZebra(
  azarao: LadoZebra,
  favorito: LadoZebra,
  azaraoEmCasa: boolean,
  dia: number,
): number {
  return clamp(
    P.zebra.base +
      motivosZebra(azarao, favorito, azaraoEmCasa).reduce((s, m) => s + m.peso, 0) +
      dia * P.zebra.dia,
    P.zebra.piso,
    P.zebra.teto,
  );
}

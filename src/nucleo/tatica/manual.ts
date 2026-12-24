/**
 * Manual tático: onde cada um se coloca em cada fase do jogo e como o time se comporta, conforme a formação, as escolhas do
 * treinador e as características do jogador. Orienta os movimentos na tela; quem decide o resultado é o motor de partidas.
 */
import manual from '../../../dados/manual-tatico.json';
import type { Caracteristica } from '../entidades/caracteristicas';
import type { Tatica } from '../entidades/tipos';
import { FORMACOES } from './formacoes';

export type Fase = 'saida' | 'criacao' | 'ataque' | 'defesa';

/** `altura`: metros que a última linha sobe; `comeca`: distância do próprio gol em que o time passa a pressionar; `recupera`: segundos de pressão logo após perder a bola. */
export type Conduta = typeof manual.base;

export interface Lugar {
  f: number;
  y: number;
}

const formas = manual.formas as unknown as Record<string, Record<Fase, [number, number][]>>;
const ajustes = manual.caracteristicas as unknown as Partial<
  Record<Caracteristica, Partial<Record<Fase, [number, number]>>>
>;
const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const FASES: Fase[] = ['saida', 'criacao', 'ataque', 'defesa'];

export function conduta(t: Tatica): Conduta {
  const r: Record<string, number> = { ...manual.base };
  const escolhas = manual.escolhas as unknown as Record<
    string,
    Record<string, Record<string, number>>
  >;

  for (const k of ['estilo', 'linha', 'pressao', 'mentalidade', 'ritmo'] as const) {
    for (const [c, v] of Object.entries(escolhas[k][t[k] ?? 'equilibrado'] ?? {})) {
      r[c] = manual.somam.includes(c)
        ? r[c] + v
        : [
              'naArea',
              'comeca',
              'pressionam',
              'recupera',
              'longa',
              'flanco',
              'paciencia',
              'sobra',
            ].includes(c)
          ? v
          : r[c] * v;
    }
  }
  return r as unknown as Conduta;
}

/** Lugar do jogador `i` (1 a 10, na ordem da formação) em cada fase. Quem foi arrastado no quadro tático leva a diferença junto. */
export function lugares(
  t: Tatica,
  i: number,
  caracteristicas: readonly Caracteristica[] = [],
  c: Conduta = conduta(t),
): Record<Fase, Lugar> {
  const base = FORMACOES[t.formacao][i];
  const feito = t.posicoes?.[i] ?? base;
  const mx = (feito.x - base.x) * 1.4;
  const my = feito.y - base.y;

  return Object.fromEntries(
    FASES.map((fase) => {
      let [x, y] = formas[t.formacao][fase][i - 1];
      x += mx;
      y += my;
      for (const k of caracteristicas) {
        const a = ajustes[k]?.[fase];
        if (a) {
          x += a[0];
          y += a[1] * (Math.sign(y - 3.5) || (i % 2 ? 1 : -1));
        }
      }
      let f = limitar(x / 10, 0, 1);
      if (fase === 'criacao' || fase === 'ataque') f **= 1 / c.subida;
      return [fase, { f, y: limitar(y, 0.1, 6.9) }];
    }),
  ) as Record<Fase, Lugar>;
}

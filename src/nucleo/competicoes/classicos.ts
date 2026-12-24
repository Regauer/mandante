/** Quem é rival de quem: a lista do pacote manda; fora dela, clubes da mesma cidade com força parecida. */
import type { Clube } from '../entidades/tipos';

export const parRival = (a: string, b: string) => [a, b].sort().join('|');

export function saoRivais(
  a: Clube,
  b: Clube,
  lista: ReadonlySet<string>,
  diferencaMaxima: number,
): boolean {
  if (a.id === b.id) return false;

  return (
    lista.has(parRival(a.nomeCurto, b.nomeCurto)) ||
    (a.cidade?.length > 2 &&
      a.cidade === b.cidade &&
      Math.abs(a.reputacao - b.reputacao) <= diferencaMaxima)
  );
}

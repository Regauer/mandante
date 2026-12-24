/** Fase de liga (formato suíço): todos numa tabela só, cada clube com poucos jogos e adversários diferentes. */
import type { Rng } from '../aleatoriedade/rng';

/** Pares das primeiras `rodadas` do método do círculo, por posição na lista. */
function paresPorPosicao(n: number, rodadas: number): [number, number][] {
  const arr = Array.from({ length: n }, (_, i) => i);
  const pares: [number, number][] = [];

  for (let r = 0; r < rodadas; r++) {
    for (let i = 0; i < n / 2; i++) {
      pares.push([arr[i], arr[n - 1 - i]]);
    }
    arr.splice(1, 0, arr.pop()!);
  }
  return pares;
}

/** Ordena os clubes para que a tabela evite jogos entre clubes do mesmo país e dê a cada um adversários de todos os potes. `ids` vem do mais forte ao mais fraco. */
export function ordenarFaseDeLiga(
  ids: string[],
  rodadas: number,
  paisDe: (id: string) => string,
  rng: Rng,
  tentativas = 2500,
): string[] {
  const n = ids.length;
  const pares = paresPorPosicao(n, rodadas);
  const tam = Math.ceil(n / 4);
  const pote = new Map(ids.map((id, i) => [id, Math.floor(i / tam)]));
  const l = rng.shuffle([...ids]);
  const adversarios = Array.from({ length: n }, () => [] as number[]);

  for (const [a, b] of pares) {
    adversarios[a].push(b);
    adversarios[b].push(a);
  }

  const custoDe = (i: number) => {
    const q = [0, 0, 0, 0];
    let c = 0;
    for (const a of adversarios[i]) {
      q[pote.get(l[a])!]++;
      if (paisDe(l[a]) === paisDe(l[i])) c += 6;
    }
    for (const x of q) {
      c += (x - rodadas / 4) ** 2;
    }
    return c;
  };
  const total = () => l.reduce((s, _, i) => s + custoDe(i), 0);
  let atual = total();

  for (let t = 0; t < tentativas && atual > 0; t++) {
    const a = rng.int(0, n - 1),
      b = rng.int(0, n - 1);
    if (a === b) continue;
    [l[a], l[b]] = [l[b], l[a]];
    const novo = total();
    if (novo <= atual) {
      atual = novo;
    } else {
      [l[a], l[b]] = [l[b], l[a]];
    }
  }
  return l;
}

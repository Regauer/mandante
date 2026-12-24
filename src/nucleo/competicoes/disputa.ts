/** Disputa de pênaltis cobrança a cobrança: quem bate escolhe canto, altura e jeito; o goleiro escolhe para onde pula. Sem escolha, cada um decide sozinho. */
import { clamp, hashString, type Rng } from '../aleatoriedade/rng';
import type { Jogador } from '../entidades/tipos';

export type Canto = 'esq' | 'meio' | 'dir';
export type Batida = 'colocada' | 'forte' | 'cavadinha';

export interface Chute {
  canto: Canto;
  altura: 'baixo' | 'alto';
  batida: Batida;
}

export interface Cobranca {
  lado: 0 | 1;
  jogador: Jogador;
  chute: Chute;
  pulo: Canto;
  saida: 'gol' | 'defesa' | 'fora';
}

/** Chance de errar o gol e de o goleiro pegar quando acerta o canto. Com escolhas ao acaso, cerca de 3 em cada 4 entram. */
const R = {
  fora: {
    colocada: { baixo: 0.05, alto: 0.12 },
    forte: { baixo: 0.07, alto: 0.17 },
    cavadinha: { baixo: 0.03, alto: 0.03 },
  },
  pega: {
    colocada: { baixo: 0.62, alto: 0.38 },
    forte: { baixo: 0.42, alto: 0.18 },
    cavadinha: { baixo: 0.92, alto: 0.92 },
  },
  resto: 0.03,
};
export const notaDeCobrador = (j: Jogador) =>
  (j.atr.finalizacao + j.atr.compostura + j.atr.bolasParadas) / 3;

export const notaDeGoleiro = (j: Jogador) =>
  (j.atr.defesaPenaltis * 2 + j.atr.reflexos + j.atr.compostura) / 4;

/** Canto de que ele mais gosta, visto de quem bate. */
export const cantoPreferido = (j: Jogador): Canto =>
  hashString(`${j.id}penalti`) % 10 < 6
    ? j.pe === 'E'
      ? 'dir'
      : 'esq'
    : j.pe === 'E'
      ? 'esq'
      : 'dir';

export function chancesDoPenalti(
  cobrador: Jogador,
  goleiro: Jogador | null,
  c: Chute,
  pulo: Canto,
): { fora: number; defesa: number; gol: number } {
  const q = (notaDeCobrador(cobrador) - 60) / 100;
  const g = goleiro ? (notaDeGoleiro(goleiro) - 60) / 100 : -0.3;
  const canto = c.batida === 'cavadinha' ? 'meio' : c.canto;

  const fora = clamp(R.fora[c.batida][c.altura] - q * 0.14, 0.01, 0.35);
  const pega =
    pulo === canto ? clamp(R.pega[c.batida][c.altura] + g * 0.4 - q * 0.35, 0.05, 0.96) : R.resto;
  const defesa = (1 - fora) * pega;
  return { fora, defesa, gol: 1 - fora - defesa };
}

export class DisputaPenaltis {
  readonly cobrancas: Cobranca[] = [];
  private fila: [Jogador[], Jogador[]];

  constructor(
    private rng: Rng,
    private times: [Jogador[], Jogador[]],
    readonly goleiros: [Jogador | null, Jogador | null],
    readonly comeca: 0 | 1 = 0,
  ) {
    this.fila = [[...times[0]], [...times[1]]];
  }

  gols(lado: 0 | 1): number {
    return this.cobrancas.filter((c) => c.lado === lado && c.saida === 'gol').length;
  }

  bateu(lado: 0 | 1): number {
    return this.cobrancas.filter((c) => c.lado === lado).length;
  }

  get placar(): [number, number] {
    return [this.gols(0), this.gols(1)];
  }

  get lado(): 0 | 1 {
    return (this.cobrancas.length % 2 === 0 ? this.comeca : 1 - this.comeca) as 0 | 1;
  }

  /** Quem ainda pode bater nesta volta: ninguém repete antes de todos baterem. */
  disponiveis(lado: 0 | 1): Jogador[] {
    if (!this.fila[lado].length) this.fila[lado] = [...this.times[lado]];
    return this.fila[lado];
  }

  get cobrador(): Jogador {
    return this.disponiveis(this.lado)[0];
  }

  escolherCobrador(id: string) {
    const l = this.disponiveis(this.lado);
    const i = l.findIndex((j) => j.id === id);
    if (i > 0) l.unshift(...l.splice(i, 1));
  }

  /** Acaba antes das cinco quando não dá mais para alcançar; depois, na morte súbita, quando a rodada termina diferente. */
  get vencedor(): 0 | 1 | null {
    const [a, b] = this.placar;
    const na = this.bateu(0);
    const nb = this.bateu(1);
    const faltaA = Math.max(0, 5 - na);
    const faltaB = Math.max(0, 5 - nb);
    if (na <= 5 && nb <= 5 && (faltaA || faltaB))
      return a > b + faltaB ? 0 : b > a + faltaA ? 1 : null;
    return na === nb && a !== b ? (a > b ? 0 : 1) : null;
  }

  sortearChute(j: Jogador): Chute {
    const r = this.rng.range(0, 1);
    const p = cantoPreferido(j);
    const canto: Canto = r < 0.52 ? p : r < 0.84 ? (p === 'esq' ? 'dir' : 'esq') : 'meio';
    const batida: Batida = this.rng.chance(0.03)
      ? 'cavadinha'
      : this.rng.chance(0.5)
        ? 'forte'
        : 'colocada';
    return {
      canto: batida === 'cavadinha' ? 'meio' : canto,
      altura: this.rng.chance(0.33) ? 'alto' : 'baixo',
      batida,
    };
  }

  sortearPulo(): Canto {
    const r = this.rng.range(0, 1);
    return r < 0.46 ? 'esq' : r < 0.92 ? 'dir' : 'meio';
  }

  cobrar(chute?: Chute, pulo?: Canto): Cobranca {
    const lado = this.lado;
    const jogador = this.disponiveis(lado).shift()!;
    const c = chute ?? this.sortearChute(jogador);
    const p = pulo ?? this.sortearPulo();
    const x = chancesDoPenalti(jogador, this.goleiros[1 - lado], c, p);
    const r = this.rng.range(0, 1);
    const feita: Cobranca = {
      lado,
      jogador,
      chute: c,
      pulo: p,
      saida: r < x.fora ? 'fora' : r < x.fora + x.defesa ? 'defesa' : 'gol',
    };
    this.cobrancas.push(feita);
    return feita;
  }

  /** Resolve o que falta sem ninguém escolher. */
  simular(): [number, number] {
    while (this.vencedor === null && this.cobrancas.length < 80) {
      this.cobrar();
    }
    return this.placar;
  }
}

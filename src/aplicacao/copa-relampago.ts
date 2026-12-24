/** Copa relâmpago: mata-mata de 4 ou 8 clubes em jogo único, fora da carreira. Os jogos do usuário são ao vivo; os outros, simulados. */
import { criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import { disputaPenaltis } from '../nucleo/competicoes/copa';
import type { Jogo } from './jogo';
import { criarAmistoso, type PartidaViva } from './partida-viva';

export interface ConfrontoRapido {
  casa: string;
  fora: string;
  placar?: [number, number];
  penaltis?: [number, number];
  vencedor?: string;
}

export class CopaRelampago {
  rodadas: ConfrontoRapido[][] = [];

  constructor(
    private jogo: Jogo,
    readonly clubes: string[],
    readonly meuId: string | null,
    readonly numero: number,
  ) {
    const ordem = criarRng(derivarSemente(jogo.estado.semente, 'copa-relampago', numero)).shuffle([
      ...clubes,
    ]);
    this.rodadas.push(this.parear(ordem));
  }

  private parear(ids: string[]) {
    const r: ConfrontoRapido[] = [];
    for (let i = 0; i + 1 < ids.length; i += 2) {
      r.push({ casa: ids[i], fora: ids[i + 1] });
    }
    return r;
  }

  get atual() {
    return this.rodadas[this.rodadas.length - 1];
  }

  get campeao(): string | null {
    return this.atual.length === 1 ? (this.atual[0].vencedor ?? null) : null;
  }

  nomeFase(i: number) {
    const n = this.clubes.length / 2 ** (i + 1);
    return n === 1 ? 'Final' : n === 2 ? 'Semifinal' : 'Quartas de final';
  }

  /** O próximo jogo do usuário, se ele ainda estiver vivo. */
  meuJogo() {
    return this.meuId
      ? (this.atual.find((c) => !c.vencedor && (c.casa === this.meuId || c.fora === this.meuId)) ??
          null)
      : null;
  }

  get eliminado() {
    return (
      !!this.meuId &&
      this.rodadas.some((r) =>
        r.some(
          (c) =>
            c.vencedor &&
            c.vencedor !== this.meuId &&
            (c.casa === this.meuId || c.fora === this.meuId),
        ),
      )
    );
  }

  criarPartida(c: ConfrontoRapido): PartidaViva {
    const fase = this.rodadas.length - 1;
    const lado = c.casa === this.meuId ? 0 : c.fora === this.meuId ? 1 : null;
    return criarAmistoso(
      this.jogo,
      c.casa,
      c.fora,
      lado,
      this.numero * 10 + fase,
      `Copa relâmpago, ${this.nomeFase(fase).toLowerCase()}`,
      true,
      (r) => this.registrar(c, r.placar),
    );
  }

  private registrar(c: ConfrontoRapido, placar: [number, number]) {
    if (c.vencedor) return;
    c.placar = placar;
    let [a, b] = placar;
    if (a === b) {
      const rng = criarRng(
        derivarSemente(
          this.jogo.estado.semente,
          `relampago:${this.numero}:${c.casa}:${c.fora}`,
          'penaltis',
        ),
      );
      const [ca, ga] = this.jogo.copas.forcaPenaltis(c.casa);
      const [cb, gb] = this.jogo.copas.forcaPenaltis(c.fora);
      c.penaltis = disputaPenaltis(rng, ca, ga, cb, gb);
      [a, b] = c.penaltis;
    }
    c.vencedor = a > b ? c.casa : c.fora;
  }

  /** Simula os jogos em que o usuário não está; com a fase completa, monta a seguinte. */
  avancar(tudo = false) {
    for (const c of this.atual) {
      if (!c.vencedor && (tudo || c !== this.meuJogo())) this.criarPartida(c).concluir();
    }
    if (this.atual.every((c) => c.vencedor) && this.atual.length > 1) {
      this.rodadas.push(this.parear(this.atual.map((c) => c.vencedor!)));
    }
  }
}

/** Clubes com força parecida, para adversário sorteado. `fator` entre 0 e 1 escolhe um deles. */
export function clubesParecidos(jogo: Jogo, clubeId: string, quantos = 24): string[] {
  const f = jogo.forcaElenco(clubeId);

  return Object.values(jogo.estado.clubes)
    .filter((c) => c.id !== clubeId && jogo.elenco(c.id).length >= 16)
    .map((c) => ({ id: c.id, d: Math.abs(jogo.forcaElenco(c.id) - f) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, quantos)
    .map((x) => x.id);
}

/** Sorteio com semente (nada de aleatoriedade fora do gerador). */
export function sortear(jogo: Jogo, ids: string[], quantos: number, numero: number): string[] {
  return criarRng(derivarSemente(jogo.estado.semente, 'jogo-rapido', numero))
    .shuffle([...ids])
    .slice(0, quantos);
}

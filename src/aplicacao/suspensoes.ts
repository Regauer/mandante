/** Cartões por competição: três amarelos no mesmo campeonato tiram do próximo jogo dele, e a suspensão é cumprida ali, não em outra copa. */
import type { Jogador } from '../nucleo/entidades/tipos';
import type { Jogo } from './jogo';

const AMARELOS = 3;
export class Suspensoes {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }
  private chave(compId: string) { return this.jogo.premios.chave(compId); }

  /** Depois do jogo: quem ficou fora cumpre, e os cartões novos contam. */
  aposJogo(compId: string, clubes: string[], cartoes: { j: Jogador; amarelos: number; vermelho: boolean }[], jogaram: Set<string>) {
    const k = this.chave(compId);
    for (const c of clubes) for (const j of this.jogo.elenco(c)) {
      if (jogaram.has(j.id)) continue;
      if (j.suspensoes?.[k]) { if (--j.suspensoes[k] <= 0) delete j.suspensoes[k]; } else if (!j.suspensoes && j.suspensoJogos > 0) j.suspensoJogos--; // carreira de antes das contas separadas
    }
    for (const { j, amarelos, vermelho } of cartoes) {
      if (amarelos > 0 && !vermelho) { const a = (j.amarelosPor ??= {}); a[k] = (a[k] ?? 0) + 1; if (a[k] % AMARELOS === 0) this.suspender(j, k); }
      if (vermelho) this.suspender(j, k);
    }
  }
  private suspender(j: Jogador, k: string) { const s = (j.suspensoes ??= {}); s[k] = (s[k] ?? 0) + 1; this.fora?.add(j.id); }
  /** Quem tem suspensão a cumprir. Montado uma vez ao abrir a carreira: olhar os 30 mil jogadores duas vezes por dia pesava. */
  private fora: Set<string> | null = null;

  /** Competição do próximo jogo de cada clube, numa passada só pelas partidas: procurar clube por clube deixava o Continuar lento no fim do ano. */
  private proximas(clubes: Set<string>): Map<string, string> {
    const dia = new Map<string, number>(), comp = new Map<string, string>(), hoje = this.e.dia;
    for (const p of this.e.partidas) { if (p.jogada || p.dia < hoje) continue; for (const c of [p.mandanteId, p.visitanteId]) if (clubes.has(c) && p.dia < (dia.get(c) ?? Infinity)) { dia.set(c, p.dia); comp.set(c, p.competicaoId); } }
    return comp;
  }
  /** `suspensoJogos` diz se ele está fora do próximo jogo do clube, qualquer que seja a competição. */
  atualizar() {
    const l: Jogador[] = [], clubes = new Set<string>();
    this.fora ??= new Set(Object.values(this.e.jogadores).filter((j) => j.suspensoes).map((j) => j.id));
    for (const id of this.fora) {
      const j = this.e.jogadores[id]; if (!j?.suspensoes) { this.fora.delete(id); continue; } let tem = false; for (const k in j.suspensoes) if (j.suspensoes[k] > 0) tem = true;
      if (!tem) { j.suspensoes = undefined; j.suspensoJogos = 0; this.fora.delete(id); continue; } // já cumpriu tudo
      if (!j.clubeId) { j.suspensoJogos = 0; continue; } l.push(j); clubes.add(j.clubeId);
    }
    if (!l.length) return; const prox = this.proximas(clubes);
    for (const j of l) { const c = prox.get(j.clubeId!); j.suspensoJogos = c ? j.suspensoes![this.chave(c)] ?? 0 : 0; }
  }
  /** Mais um amarelo no próximo jogo e ele fica fora do seguinte. */
  pendurado(j: Jogador): boolean {
    if (!j.clubeId || !j.amarelosPor) return false; const c = this.proximas(new Set([j.clubeId])).get(j.clubeId);
    return !!c && (j.amarelosPor[this.chave(c)] ?? 0) % AMARELOS === AMARELOS - 1;
  }
}

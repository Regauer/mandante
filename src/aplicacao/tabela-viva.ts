/** A tabela enquanto a bola rola: soma o seu placar de agora e os gols dos outros campos até este minuto. */
import { classificacao, type LinhaTabela } from '../nucleo/competicoes/liga';
import type { Partida } from '../nucleo/entidades/tipos';
import type { Jogo } from './jogo';

export interface GolAlheio { partidaId: string; minuto: number; clubeId: string; adversarioId: string; mandanteId: string; jogadorId: string; placar: [number, number]; autor?: string }

export class TabelaViva {
  private base: Partida[];
  constructor(private jogo: Jogo, private minha: Partida, private outros: Partida[]) { const fora = new Set([minha.id, ...outros.map((p) => p.id)]); this.base = jogo.estado.partidas.filter((p) => p.competicaoId === minha.competicaoId && p.jogada && !fora.has(p.id)); }
  /** Só faz sentido em liga nacional de pontos corridos, com jogos no mesmo dia. */
  static serve(jogo: Jogo, p: Partida): boolean { const c = jogo.estado.competicoes[p.competicaoId]; return !!c && !p.fase && !c.continental && !c.estadual; }
  private ate(p: Partida, minuto: number): [number, number] { const g = (p.gols ?? []).filter((x) => x.minuto <= minuto); return [g.filter((x) => x.clubeId === p.mandanteId).length, g.filter((x) => x.clubeId === p.visitanteId).length]; }
  em(minuto: number, meu: [number, number]): LinhaTabela[] {
    return classificacao(this.jogo.estado.competicoes[this.minha.competicaoId], [...this.base, { ...this.minha, jogada: true, placar: meu }, ...this.outros.map((p) => ({ ...p, jogada: true, placar: this.ate(p, minuto) }))]);
  }
  golsEntre(de: number, ate: number): GolAlheio[] {
    return this.outros.flatMap((p) => (p.gols ?? []).filter((g) => g.minuto > de && g.minuto <= ate).map((g) => ({ partidaId: p.id, minuto: g.minuto, clubeId: g.clubeId, adversarioId: g.clubeId === p.mandanteId ? p.visitanteId : p.mandanteId, mandanteId: p.mandanteId, jogadorId: g.jogadorId, placar: this.ate(p, g.minuto), autor: this.jogo.estado.jogadores[g.jogadorId]?.apelido }))).sort((a, b) => a.minuto - b.minuto);
  }
  /** Últimas rodadas: qualquer gol pode mudar o destino do time. */
  get reta(): boolean { const c = this.jogo.estado.competicoes[this.minha.competicaoId], total = (c.clubes.length - 1) * c.turnos; return this.minha.rodada > total * 0.72; }
}

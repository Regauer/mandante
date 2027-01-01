/** Ranking de clubes de cada continente. Conta da FIFA para o Mundial de Clubes: 3 pontos por vitória, 1 por empate e 3 por fase alcançada nas copas do continente, somando os últimos quatro anos. */
import continentais from '../../dados/continentais.json';
import mundiais from '../../dados/mundiais.json';
import type { Jogo } from './jogo';

const R = mundiais.ranking, COPAS = new Map((continentais.copas as unknown as { chave: string; confed: string; prioridade: number }[]).map((c) => [c.chave, c]));
export interface LinhaRanking { clubeId: string; porAno: number[]; total: number }
export class RankingClubes {
  constructor(private jogo: Jogo) {}
  private memo: { chave: string; m: Map<string, number> } | null = null;
  /** Pontos deste ano, contados dos jogos já disputados. A copa principal vale inteiro; as outras, menos. */
  doAno(): Map<string, number> {
    const e = this.jogo.estado, chave = `${e.temporada}:${e.dia}:${e.partidas.length}`; if (this.memo?.chave === chave) return this.memo.m;
    const m = new Map<string, number>(), fases = new Set<string>(), soma = (id: string, v: number) => m.set(id, (m.get(id) ?? 0) + v);
    for (const p of e.partidas) {
      const id = e.competicoes[p.competicaoId]?.continental?.copa ?? p.competicaoId, c = COPAS.get(id); if (!c || !p.jogada || !p.placar) continue; const peso = R.peso[Math.min(R.peso.length, c.prioridade) - 1], [a, b] = p.placar;
      soma(p.mandanteId, (a > b ? R.vitoria : a === b ? R.empate : 0) * peso); soma(p.visitanteId, (b > a ? R.vitoria : a === b ? R.empate : 0) * peso);
      if (p.fase && !e.competicoes[p.competicaoId]) for (const x of [p.mandanteId, p.visitanteId]) { const k = `${id}|${p.fase.replace(' (ida)', '')}|${x}`; if (!fases.has(k)) { fases.add(k); soma(x, R.fase * peso); } }
    }
    for (const [id, c] of COPAS) { const camp = e.copas?.[id]?.campeao; if (camp) soma(camp, R.titulo * R.peso[Math.min(R.peso.length, c.prioridade) - 1]); }
    this.memo = { chave, m }; return m;
  }
  /** Anos que contam: os quatro até o próximo Mundial, ou os últimos quatro. */
  anos(): number[] { const t = this.jogo.estado.temporada; return [t - 3, t - 2, t - 1, t]; }
  private pontos(id: string, ano: number, agora: Map<string, number>): number {
    const e = this.jogo.estado; if (ano === e.temporada) return Math.round((agora.get(id) ?? 0) * 10) / 10; const g = e.rankingClubes?.[ano]; if (g) return g[id] ?? 0;
    // antes de a carreira começar: um ponto de partida pelo tamanho do clube
    return Math.round(Math.max(0, (this.jogo.clube(id).famaBase?.[0] ?? this.jogo.clube(id).reputacao) - R.partida) * R.porFama * 10) / 10;
  }
  tabela(confed: string, n = 20): LinhaRanking[] {
    const j = this.jogo, agora = this.doAno(), anos = this.anos(), ids = [...new Set(Object.values(j.estado.competicoes).filter((c) => j.confedDa(c) === confed && c.nivel === 1 && !c.grupo && !c.continental).flatMap((c) => c.clubes))];
    return ids.filter((id) => j.estado.clubes[id]).map((clubeId) => { const porAno = anos.map((a) => this.pontos(clubeId, a, agora)); return { clubeId, porAno, total: Math.round(porAno.reduce((s, v) => s + v, 0) * 10) / 10 }; }).sort((a, b) => b.total - a.total || j.clube(b.clubeId).reputacao - j.clube(a.clubeId).reputacao).slice(0, n);
  }
  /** Guarda o ano no fim da temporada e esquece o que já não conta. */
  encerrarAno() { const e = this.jogo.estado, g = (e.rankingClubes ??= {}); g[e.temporada] = Object.fromEntries([...this.doAno()].map(([k, v]) => [k, Math.round(v * 10) / 10])); for (const a of Object.keys(g)) if (Number(a) < e.temporada - 4) delete g[Number(a)]; }
}

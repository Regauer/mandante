/** Números de cada jogador por campeonato, líderes de cada competição e prêmios individuais do ano: o craque de cada liga e os do mundo. */
import regras from '../../dados/premios.json';
import continentais from '../../dados/continentais.json';
import { clamp, criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador, Partida, PremioGanho, PremioMundial, ResumoTemporada } from '../nucleo/entidades/tipos';
import type { Jogo } from './jogo';

/** Jogos, gols, assistências, soma das notas e jogos sem sofrer gol (goleiro). */
export type Numeros = [jogos: number, gols: number, assistencias: number, notaSoma: number, semSofrer: number];
export type TipoLider = 'gols' | 'assistencias' | 'participacoes' | 'media' | 'semSofrer';
export interface Lider { j: Jogador; n: Numeros; valor: number }
type Molde = (typeof regras.mundo)[number] & { posicao?: string; idade?: number; confed?: string; soGols?: boolean; peso: { nota?: number; gols?: number; nivel?: number; titulos?: number; semSofrer?: number } };
const MUNDO = regras.mundo as Molde[], ZERO: Numeros = [0, 0, 0, 0, 0], NOMES_LIGA = { craque: 'Craque', artilheiro: 'Artilheiro', garcom: 'Líder em assistências', goleiro: 'Melhor goleiro', revelacao: 'Revelação' } as const;
export type PremioLiga = keyof typeof NOMES_LIGA;

export class Premios {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }

  /** Uma competição só para a fase de grupos e o mata-mata dela: copas continentais, estaduais e Série D têm várias tabelas e uma artilharia. */
  chave(compId: string): string {
    const c = this.e.competicoes[compId]; if (c) return c.continental?.copa ?? c.grupo?.de ?? c.id;
    const r = this.jogo.copas.regra(compId); return r?.estadual && r.grupos ? r.grupos.prefixo : compId;
  }
  anotar(p: Partida, lista: { jogadorId: string; lado: 0 | 1; minutos: number; gols: number; assistencias: number; nota: number }[]) {
    const k = this.chave(p.competicaoId); this.e.contaPorComp ??= true;
    for (const x of lista) {
      const j = this.e.jogadores[x.jogadorId]; if (!j || x.minutos <= 0) continue; const n = ((j.porComp ??= {})[k] ??= [...ZERO]);
      n[0]++; n[1] += x.gols; n[2] += x.assistencias; n[3] = Math.round((n[3] + x.nota) * 10) / 10; if (j.posicao === 'GOL' && x.minutos >= 60 && p.placar && !p.placar[1 - x.lado]) n[4]++;
    }
  }
  /** Carreira salva antes desta conta existir: gols e assistências saem dos jogos guardados; jogos e notas, na proporção do que o clube jogou em cada campeonato. */
  reconstruir() {
    if (this.e.contaPorComp) return; this.e.contaPorComp = true; if (Object.values(this.e.jogadores).some((j) => j.porComp)) return; // já conta desde o começo
    const doClube = new Map<string, Map<string, number>>(), feitos = this.e.partidas.filter((p) => p.jogada); if (!feitos.length) return;
    const de = (id: string, k: string) => { const j = this.e.jogadores[id]; return j && j.temporada.jogos ? ((j.porComp ??= {})[k] ??= [...ZERO]) : null; };
    for (const p of feitos) {
      const k = this.chave(p.competicaoId); for (const c of [p.mandanteId, p.visitanteId]) { const m = doClube.get(c) ?? doClube.set(c, new Map()).get(c)!; m.set(k, (m.get(k) ?? 0) + 1); }
      for (const g of p.gols ?? []) { if (g.tipo !== 'contra') { const n = de(g.jogadorId, k); if (n) n[1]++; } if (g.assistenciaId) { const n = de(g.assistenciaId, k); if (n) n[2]++; } }
    }
    for (const j of Object.values(this.e.jogadores)) {
      const m = j.clubeId ? doClube.get(j.clubeId) : null; if (!m || !j.temporada.jogos) continue; const total = [...m.values()].reduce((a, b) => a + b, 0), media = j.temporada.notaSoma / j.temporada.jogos;
      for (const [k, q] of m) { const jogos = Math.min(q, Math.round((j.temporada.jogos * q) / total)); if (!jogos) continue; const n = de(j.id, k)!; n[0] = jogos; n[3] = Math.round(jogos * media * 10) / 10; }
    }
  }
  numeros(j: Jogador, compId: string): Numeros { return j.porComp?.[this.chave(compId)] ?? ZERO; }

  /** Os primeiros da competição. Média e jogos sem sofrer gol pedem uma parte mínima dos jogos. */
  lideres(compId: string, tipo: TipoLider, quantos = 20): Lider[] {
    const k = this.chave(compId), l: Lider[] = []; let mais = 0; for (const id in this.e.jogadores) { const j = this.e.jogadores[id], n = j.porComp?.[k]; if (n?.[0]) { l.push({ j, n, valor: 0 }); mais = Math.max(mais, n[0]); } }
    const minimo = Math.max(1, Math.ceil(mais * regras.minimoMedia)), valor = { gols: (n: Numeros) => n[1], assistencias: (n: Numeros) => n[2], participacoes: (n: Numeros) => n[1] + n[2], media: (n: Numeros) => (n[0] >= minimo ? n[3] / n[0] : 0), semSofrer: (n: Numeros) => n[4] }[tipo];
    for (const x of l) x.valor = valor(x.n);
    // empate: quem precisou de menos jogos vem antes
    return l.filter((x) => x.valor > 0).sort((a, b) => b.valor - a.valor || a.n[0] - b.n[0] || (a.j.id < b.j.id ? -1 : 1)).slice(0, quantos);
  }

  nome(id: string): string { return this.jogo.pacote.nomesCompeticoes?.[id]?.[0] ?? MUNDO.find((m) => m.id === id)?.nome ?? NOMES_LIGA[id as PremioLiga] ?? id; }
  taca(id: string): string { return MUNDO.find((m) => m.id === id)?.taca ?? id; }
  /** "Craque da Série A", "Bola de Ouro". */
  titulo(p: PremioGanho): string { if (!p.compId) return this.nome(p.id); const n = this.jogo.copas.nome(p.compId); return `${this.nome(p.id)}: ${n}`; }

  /** Força de cada liga principal, de 0,4 a 1: a média dos quatro clubes mais fortes. */
  private forcaDasLigas(): Map<string, number> {
    const L = regras.liga; return new Map(this.jogo.ligas().map((c) => { const t = c.clubes.map((id) => this.jogo.clube(id).reputacao).sort((a, b) => b - a).slice(0, 4), m = t.reduce((a, b) => a + b, 0) / Math.max(1, t.length); return [c.id, clamp((m - L.piso) / (L.topo - L.piso), 0, 1) * (1 - L.minimo) + L.minimo]; }));
  }
  /** Prêmios do mundo, no fim da temporada, com os campeões já conhecidos. */
  private mundo(resumo: ResumoTemporada): PremioMundial[] {
    const forca = this.forcaDasLigas(), T = regras.titulos, conts = continentais.copas as unknown as { chave: string; prioridade: number }[], menor = Math.min(...conts.map((c) => c.prioridade)), doClube = new Map<string, number>(), V = regras.votos;
    for (const [comp, clube] of Object.entries(resumo.campeoes)) { const f = forca.get(this.e.clubes[clube]?.divisaoId ?? '') ?? 0.4, c = conts.find((x) => x.chave === comp), liga = this.e.competicoes[comp]; doClube.set(clube, (doClube.get(clube) ?? 0) + (comp === 'mundial' ? T.mundial : c ? (c.prioridade === menor ? T.continental : T.segundo) * f : liga ? (liga.nivel === 1 ? T.liga : 0) * f : this.jogo.copas.regra(comp)?.estadual ? 0.1 : T.copa * f)); }
    // cada liga tem a sua régua de notas: vale o quanto ele passou do jogador comum da liga dele
    const notas = new Map<string, number[]>(); for (const j of Object.values(this.e.jogadores)) if (j.clubeId && j.temporada.jogos >= 10) { const k = this.jogo.clube(j.clubeId).divisaoId; (notas.get(k) ?? notas.set(k, []).get(k)!).push(j.temporada.notaSoma / j.temporada.jogos); }
    const comum = new Map([...notas].map(([k, l]) => [k, l.sort((a, b) => a - b)[l.length >> 1]]));
    const W = regras.vitrine, continente = new Set(conts.filter((c) => c.prioridade === menor || c.chave === 'lib').map((c) => resumo.campeoes[c.chave]).filter(Boolean));
    /** Fora da Europa quase ninguém vê: para ganhar o mundo é preciso levar o continente e números de outro planeta. */
    const vitrine = (j: Jogador, goleiro: boolean) => { if (this.jogo.confedDa(this.e.competicoes[this.jogo.clube(j.clubeId!).divisaoId]) === 'CEUR') return 1; const t = j.temporada, p = (t.gols + t.assistencias * 0.6) / Math.max(1, t.jogos); return goleiro ? W.goleiroBase + (continente.has(j.clubeId!) ? W.continente : 0) : W.base + (continente.has(j.clubeId!) ? W.continente : 0) + W.numeros * clamp((p - W.de) / (W.ate - W.de), 0, 1); };
    const saida: PremioMundial[] = [], todos = Object.values(this.e.jogadores).filter((j) => j.clubeId && j.temporada.jogos >= 10);
    for (const m of MUNDO) {
      const rng = criarRng(derivarSemente(this.e.semente, m.id, this.e.temporada)), l = todos.filter((j) => j.temporada.jogos >= m.jogos && (!m.posicao || j.posicao === m.posicao) && (!m.idade || this.jogo.idade(j) <= m.idade) && (!m.confed || this.jogo.confedDa(this.e.competicoes[this.jogo.clube(j.clubeId!).divisaoId]) === m.confed)).map((j) => {
        const t = j.temporada, liga = this.jogo.clube(j.clubeId!).divisaoId, f = forca.get(liga) ?? 0.4, w = m.peso;
        if (m.soGols) { const g = this.numeros(j, liga)[1], c = regras.gols.find(([de]) => f >= de)![1]; return { j, nota: this.e.competicoes[liga].nivel === 1 ? g * c + t.assistencias * 0.001 : 0, valor: `${g} gols na ${this.e.competicoes[liga].nomeCurto}` }; }
        const semSofrer = Object.values(j.porComp ?? {}).reduce((s, n) => s + n[4], 0), s = (t.notaSoma / t.jogos - (comum.get(liga) ?? 6.6)) * (w.nota ?? 0) + Math.min(1.3, (t.gols + t.assistencias * 0.6) / t.jogos) * (w.gols ?? 0) + (overall(j) - 72) * (w.nivel ?? 0) + (doClube.get(j.clubeId!) ?? 0) * (w.titulos ?? 0) + (semSofrer / t.jogos) * (w.semSofrer ?? 0);
        // na América a liga pesa menos: a disputa já é entre vizinhos
        return { j, nota: s * (m.confed ? 0.75 + 0.25 * f : f * vitrine(j, m.posicao === 'GOL')), valor: m.posicao === 'GOL' ? `${semSofrer} jogos sem sofrer gol` : `${t.gols} gols, ${t.assistencias} assistências` };
      }).sort((a, b) => b.nota - a.nota || (a.j.id < b.j.id ? -1 : 1)).slice(0, V.indicados * 2);
      // dois craques do mesmo time dividem os votos
      if (!m.soGols && !m.confed) { const ja = new Map<string, number>(); for (const x of l) { const n = ja.get(x.j.clubeId!) ?? 0; x.nota *= (1 - W.companheiro) ** n; ja.set(x.j.clubeId!, n + 1); } l.sort((a, b) => b.nota - a.nota); } l.length = Math.min(l.length, V.indicados);
      if (!l.length || l[0].nota <= 0) continue; const votos = l.map((x) => ({ ...x, v: m.soGols ? x.nota : Math.exp((x.nota + rng.normal(0, V.acaso)) * V.clareza) })).sort((a, b) => b.v - a.v), soma = votos.reduce((s, x) => s + x.v, 0);
      saida.push({ id: m.id, podio: votos.slice(0, 3).map((x) => ({ jogadorId: x.j.id, nome: x.j.nome, clubeId: x.j.clubeId, valor: x.valor, ...(m.soGols ? {} : { pontos: Math.round((x.v / soma) * V.pontos) }) })) });
    }
    return saida;
  }

  /** Fecha o ano: grava no histórico, no currículo de cada jogador e conta nas notícias. */
  entregar(resumo: ResumoTemporada) {
    const gid = this.e.gestor.clubeId, meus: PremioGanho[] = [], ano = this.e.temporada; resumo.mundo = this.mundo(resumo);
    const dar = (p: PremioGanho) => { const j = this.e.jogadores[p.jogadorId]; if (!j) return; (j.premios ??= []).push({ ano, id: p.id, ...(p.compId ? { compId: p.compId } : {}) }); if (gid && p.clubeId === gid) { meus.push(p); j.moral = clamp(j.moral + 8, 0, 100); } };
    for (const [compId, pr] of Object.entries(resumo.premios ?? {})) for (const id of Object.keys(NOMES_LIGA) as PremioLiga[]) { const x = pr[id]; if (x) dar({ ano, id, compId, jogadorId: x.jogadorId, clubeId: x.clubeId, valor: x.valor }); }
    for (const m of resumo.mundo) { const x = m.podio[0]; dar({ ano, id: m.id, jogadorId: x.jogadorId, clubeId: x.clubeId, valor: x.valor }); }
    if (meus.length) this.e.gestor.premiados = [...(this.e.gestor.premiados ?? []), ...meus];
    this.noticiar(resumo, gid);
  }
  private noticiar(resumo: ResumoTemporada, gid: string | null) {
    const nome = (id: string | null) => (id ? this.jogo.clube(id).nomeCurto : 'sem clube'), ap = (x: { jogadorId: string; nome: string }) => this.e.jogadores[x.jogadorId]?.apelido ?? x.nome, contar = (titulo: string, texto: string, x: { jogadorId: string; clubeId: string | null }) => { this.jogo.mensagem('imprensa', titulo, texto, !!gid && x.clubeId === gid); this.e.caixa.at(-1)!.sobreId = x.jogadorId; };
    // as ligas mais fortes do mundo, e a sua: quem foi o craque de cada uma
    const forca = this.forcaDasLigas(), ligas = Object.entries(resumo.premios ?? {}).filter(([id, p]) => p.craque && this.e.competicoes[id]?.nivel === 1).sort((a, b) => (forca.get(b[0]) ?? 0) - (forca.get(a[0]) ?? 0)).slice(0, 10);
    if (ligas.length > 1) contar(`Os craques das ligas de ${resumo.temporada}`, ligas.map(([id, p]) => `${this.jogo.copas.nome(id)}: ${ap(p.craque!)} (${nome(p.craque!.clubeId)})`).join('\n'), ligas[0][1].craque!);
    for (const m of [...(resumo.mundo ?? [])].reverse()) { const [x, ...resto] = m.podio, molde = MUNDO.find((k) => k.id === m.id)!; contar(`${this.nome(m.id)}: ${ap(x)}`, `${ap(x)}, do ${nome(x.clubeId)}, ${molde.frase}: ${x.valor}.${resto.length ? `\n${resto.map((y, i) => `${i + 2}º ${ap(y)} (${nome(y.clubeId)}), ${y.valor}`).join('\n')}` : ''}`, x); }
  }
}

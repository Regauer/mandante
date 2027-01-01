/** Técnicos adversários: leem o calendário e a tabela para decidir quem joga, em que formação e com que postura. */
import { criarRng, derivarSemente, hashString } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { LinhaTabela } from '../nucleo/competicoes/liga';
import type { ClubeReal } from '../nucleo/gerador/pacote';
import type { FormacaoId, Partida, Tatica } from '../nucleo/entidades/tipos';
import type { TimeEntrada } from '../nucleo/motor-partidas/motor';
import { escalarPoupando, planejarJogo, type PlanoJogo, type RegrasTecnico, type Rodizio } from '../nucleo/tatica/tecnico';
import regrasJson from '../../dados/tecnico-ia.json';
import { ehSelecao } from './selecoes';
import type { Jogo } from './jogo';

const R = regrasJson as unknown as RegrasTecnico & typeof regrasJson;
export type { Rodizio };
export interface JeitoDoClube { nome: string; tatica: Partial<Tatica>; planoB: { nome: string; tatica: Partial<Tatica> }; formacoes: [FormacaoId, number][]; real: boolean }

export class TecnicoIA {
  private chave = '';
  private proximas = new Map<string, Partida[]>();
  private tabelas = new Map<string, LinhaTabela[]>();
  private forcas = new Map<string, number>();
  constructor(private jogo: Jogo) {}

  private preparar() {
    const e = this.jogo.estado, k = `${e.dia}:${e.partidas.length}`;
    if (k === this.chave) return;
    this.chave = k; this.proximas.clear(); this.tabelas.clear(); this.forcas.clear();
    for (const p of e.partidas) {
      if (p.dia <= e.dia || p.dia > e.dia + R.rodizio.diasAteDecisao) continue;
      for (const c of [p.mandanteId, p.visitanteId]) { const l = this.proximas.get(c); if (l) l.push(p); else this.proximas.set(c, [p]); }
    }
  }
  private tabela(id: string) { let t = this.tabelas.get(id); if (!t) this.tabelas.set(id, (t = this.jogo.tabela(id))); return t; }
  private forca(id: string) {
    let f = this.forcas.get(id);
    if (f === undefined) { const l = this.jogo.elenco(id).filter((j) => j.lesaoDias <= 0).map((j) => overall(j)).sort((a, b) => b - a).slice(0, 14); f = l.reduce((a, b) => a + b, 0) / Math.max(1, l.length); this.forcas.set(id, f); }
    return f;
  }

  /** Quanto o jogo vale para o clube, de 0 a 1: final vale 1; reta final brigando por título ou contra a queda vale quase isso. */
  importancia(p: Partida, clubeId: string): number {
    const i = R.importancia, comp = this.jogo.estado.competicoes[p.competicaoId];
    if (!comp || p.fase) { for (const [re, v] of i.fases as [string, number][]) if (new RegExp(re, 'i').test(p.fase ?? '')) return v; return i.copaInicio; }
    if (comp.estadual) return i.estadual;
    if (comp.continental) return i.grupoContinental;
    const total = comp.turnos * (comp.clubes.length - 1);
    if (p.rodada < total * (1 - i.retaFinal)) return i.liga;
    const tab = this.tabela(comp.id), pos = tab.findIndex((l) => l.clubeId === clubeId);
    if (pos < 0) return i.liga;
    const eu = tab[pos], resta = Math.max(0, total - eu.jogos), alcance = resta * 3;
    const perto = (k: number, max: number) => k >= 0 && k < tab.length && Math.abs(tab[k].pontos - eu.pontos) <= Math.min(max, alcance);
    const n = tab.length, cai = comp.rebaixamento?.vagas ?? 0, sobe = comp.acesso?.vagas ?? 0;
    const titulo = pos === 0 ? perto(1, i.distanciaTitulo) : perto(0, i.distanciaTitulo);
    const queda = cai > 0 && (pos >= n - cai ? perto(n - cai - 1, i.distanciaQueda) : perto(n - cai, i.distanciaQueda));
    const acesso = sobe > 0 && (pos < sobe ? perto(sobe, i.distanciaQueda) : perto(sobe - 1, i.distanciaQueda));
    if (titulo || queda || acesso) return i.decisaoMin + (i.decisaoMax - i.decisaoMin) * (1 - Math.min(1, resta / Math.max(1, total * i.retaFinal)));
    return resta <= i.rodadasSemObjetivo ? i.semObjetivo : i.liga;
  }

  /** Próximo jogo do clube nos dias seguintes, se houver. */
  proxima(clubeId: string): { partida: Partida; importancia: number; dias: number } | null {
    this.preparar();
    const p = (this.proximas.get(clubeId) ?? []).sort((a, b) => a.dia - b.dia)[0];
    return p ? { partida: p, importancia: this.importancia(p, clubeId), dias: p.dia - this.jogo.estado.dia } : null;
  }

  /** Quanto os rivais variam nesta carreira. */
  private get varia() { return R.rivais[this.jogo.estado.modo.rivais ?? 'normal']; }
  private jeitos = new Map<string, NonNullable<ClubeReal['jeito']>>();
  private selecao(id: string) { const t = this.jogo.estado.selecoes?.times[id]; return t && this.jogo.pacote.selecoes?.[t.nacao]; }
  /** O jeito real do clube, quando o pacote traz; vale também para carreiras antigas. */
  private real(clubeId: string) { if (ehSelecao(clubeId)) return this.selecao(clubeId)?.jeito; if (!this.jeitos.size) for (const c of this.jogo.pacote.clubesReais ?? []) if (c.jeito) this.jeitos.set(c.nomeCurto, c.jeito); return this.jeitos.get(this.jogo.estado.clubes[clubeId]?.nomeCurto ?? ''); }
  /** Jeito principal e segundo jeito do clube nesta temporada. De tempos em tempos o clube troca de técnico, e a ideia de jogo muda. */
  perfil(clubeId: string): JeitoDoClube {
    const e = this.jogo.estado, troca = this.varia.trocaTecnico * (ehSelecao(clubeId) ? R.rivais.trocaNaSelecao : 1), sorte = (k: string) => hashString(`tecnico:${e.semente}:${clubeId}${k}`), P = R.perfis as { id: string; nome: string; tatica: Partial<Tatica> }[]; let era = '';
    for (let t = R.rivais.anoBase + 1; t <= e.temporada; t++) if ((sorte(`:troca:${t}`) % 1000) / 1000 < troca) era = `:${t}`;
    const r = era ? undefined : this.real(clubeId), i = sorte(era) % P.length, b = P[(i + 1 + (sorte(`${era}:b`) % (P.length - 1))) % P.length];
    return r ? { nome: r.nome, tatica: r.tatica, planoB: r.planoB ?? b, formacoes: r.formacoes as [FormacaoId, number][], real: true } : { nome: P[i].nome, tatica: P[i].tatica, planoB: b, formacoes: (era ? [] : (ehSelecao(clubeId) && this.selecao(clubeId)?.formacoes) || []) as [FormacaoId, number][], real: false };
  }
  /** A tática de sempre do clube, sem pensar em adversário: é a que aparece na página dele. */
  base(clubeId: string): Tatica { const t = this.jogo.clube(clubeId).tatica, J = this.perfil(clubeId); return { ...t, ...J.tatica, formacao: J.formacoes[0]?.[0] ?? t.formacao, posicoes: null, escalacao: null }; }
  /** O modo de jogo que o gestor mais usou nos últimos jogos, e em que parte deles. */
  private habitoDoGestor(): { estilo: string; parte: number } {
    const g = this.jogo.estado.gestor.clubeId!, atual = this.jogo.clube(g).tatica.estilo ?? 'equilibrado', l = this.jogo.partidasDoClube(g).filter((p) => p.jogada && p.taticaGestor).slice(-6).map((p) => p.taticaGestor!.estilo ?? atual); if (l.length < 3) return { estilo: atual, parte: 0 };
    const n: Record<string, number> = {}; for (const x of l) n[x] = (n[x] ?? 0) + 1; const [estilo, vezes] = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; return { estilo, parte: vezes / l.length };
  }

  private derrotasSeguidas(clubeId: string, compId: string): number {
    const u = this.jogo.estado.competicoes[compId] ? this.tabela(compId).find((l) => l.clubeId === clubeId)?.ultimos ?? [] : [];
    let n = 0; for (let i = u.length - 1; i >= 0 && u[i] === 'D'; i--) n++;
    return n;
  }

  /** Plano do clube para a partida. Sempre o mesmo para a mesma partida no mesmo dia. */
  plano(clubeId: string, p: Partida): PlanoJogo & { preparou: boolean; reage: NonNullable<TimeEntrada['reage']> } {
    this.preparar();
    const adv = p.mandanteId === clubeId ? p.visitanteId : p.mandanteId, prox = this.proxima(clubeId);
    return this.montar(clubeId, adv, p.id, this.jogo.copas.neutro(p) ? 0 : p.mandanteId === clubeId ? R.postura.mando : -R.postura.mando, this.importancia(p, clubeId), prox, this.derrotasSeguidas(clubeId, p.competicaoId));
  }

  /** Amistoso ou jogo rápido: só varia formação, postura e escalação. */
  avulso(clubeId: string, advId: string, chave: string) { this.preparar(); return this.montar(clubeId, advId, chave, 0, 0.6, null, 0); }

  private montar(clubeId: string, advId: string, chave: string, mando: number, importancia: number, proxima: { importancia: number; dias: number } | null, derrotasSeguidas: number) {
    const e = this.jogo.estado, diferenca = this.forca(clubeId) - this.forca(advId) + mando;
    const J = this.perfil(clubeId), V = this.varia, rng = criarRng(derivarSemente(e.semente, 'jeito', chave, clubeId)), base = this.jogo.clube(clubeId).tatica, casa = J.formacoes[0]?.[0] ?? base.formacao;
    let muda = J.tatica, preparou = false; if (rng.chance(V.planoB / Math.max(0.01, V.planoB + V.perfil))) muda = J.planoB.tatica;
    // quem enfrenta um time que joga sempre igual se prepara para aquilo
    if (advId === e.gestor.clubeId && V.estuda) { const h = this.habitoDoGestor(); if (h.parte >= 0.5 && rng.chance(V.estuda * h.parte)) { const l = (R.antidotos as unknown as Record<string, Partial<Tatica>[]>)[h.estilo]; if (l) { muda = { ...J.tatica, ...rng.pick(l) }; preparou = true; } } }
    const plano = planejarJogo(this.jogo.elenco(clubeId), { ...base, formacao: casa }, { importancia, proxima, diferenca, derrotasSeguidas, perfil: muda, chancePerfil: preparou ? 1 : V.perfil + V.planoB, usa: { formacoes: J.formacoes, chance: V.formacao }, temporada: e.temporada }, R,
      criarRng(derivarSemente(e.semente, 'tecnico', chave, clubeId)));
    return { ...plano, preparou, reage: { favorito: diferenca >= R.postura.diferenca / 2, azarao: diferenca <= -R.postura.diferenca / 2, virada: V.virada ? (muda === J.planoB.tatica ? J.tatica : J.planoB.tatica).estilo : undefined } };
  }

  /** Time do gestor com titulares poupados só para o jogo de hoje. */
  poupar(clubeId: string, rodizio: Rodizio) {
    const c = this.jogo.clube(clubeId), r = R.rodizio, q = rodizio === 'reservas' ? r.reservas : r.misto;
    return escalarPoupando(this.jogo.elenco(clubeId), c.tatica, rodizio, r, Math.round((q[0] + q[1]) / 2));
  }
}

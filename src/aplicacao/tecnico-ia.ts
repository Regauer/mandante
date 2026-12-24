/** Técnicos adversários: leem o calendário e a tabela para decidir quem joga, em que formação e com que postura. */
import { criarRng, derivarSemente, hashString } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { LinhaTabela } from '../nucleo/competicoes/liga';
import type { Partida, Tatica } from '../nucleo/entidades/tipos';
import type { TimeEntrada } from '../nucleo/motor-partidas/motor';
import {
  escalarPoupando,
  planejarJogo,
  type PlanoJogo,
  type RegrasTecnico,
  type Rodizio,
} from '../nucleo/tatica/tecnico';
import regrasJson from '../../dados/tecnico-ia.json';
import type { Jogo } from './jogo';

const R = regrasJson as unknown as RegrasTecnico & typeof regrasJson;
export type { Rodizio };

export class TecnicoIA {
  private chave = '';
  private proximas = new Map<string, Partida[]>();
  private tabelas = new Map<string, LinhaTabela[]>();
  private forcas = new Map<string, number>();

  constructor(private jogo: Jogo) {}

  private preparar() {
    const e = this.jogo.estado,
      k = `${e.dia}:${e.partidas.length}`;
    if (k === this.chave) return;
    this.chave = k;
    this.proximas.clear();
    this.tabelas.clear();
    this.forcas.clear();
    for (const p of e.partidas) {
      if (p.dia <= e.dia || p.dia > e.dia + R.rodizio.diasAteDecisao) continue;
      for (const c of [p.mandanteId, p.visitanteId]) {
        const l = this.proximas.get(c);
        if (l) {
          l.push(p);
        } else {
          this.proximas.set(c, [p]);
        }
      }
    }
  }

  private tabela(id: string) {
    let t = this.tabelas.get(id);
    if (!t) this.tabelas.set(id, (t = this.jogo.tabela(id)));
    return t;
  }

  private forca(id: string) {
    let f = this.forcas.get(id);
    if (f === undefined) {
      const l = this.jogo
        .elenco(id)
        .filter((j) => j.lesaoDias <= 0)
        .map((j) => overall(j))
        .sort((a, b) => b - a)
        .slice(0, 14);
      f = l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
      this.forcas.set(id, f);
    }
    return f;
  }

  /** Quanto o jogo vale para o clube, de 0 a 1: final vale 1; reta final brigando por título ou contra a queda vale quase isso. */
  importancia(p: Partida, clubeId: string): number {
    const i = R.importancia;
    const comp = this.jogo.estado.competicoes[p.competicaoId];
    if (!comp || p.fase) {
      for (const [re, v] of i.fases as [string, number][]) {
        if (new RegExp(re, 'i').test(p.fase ?? '')) return v;
      }
      return i.copaInicio;
    }
    if (comp.estadual) return i.estadual;
    if (comp.continental) return i.grupoContinental;
    const total = comp.turnos * (comp.clubes.length - 1);
    if (p.rodada < total * (1 - i.retaFinal)) return i.liga;
    const tab = this.tabela(comp.id);
    const pos = tab.findIndex((l) => l.clubeId === clubeId);
    if (pos < 0) return i.liga;
    const eu = tab[pos];
    const resta = Math.max(0, total - eu.jogos);
    const alcance = resta * 3;
    const perto = (k: number, max: number) =>
      k >= 0 && k < tab.length && Math.abs(tab[k].pontos - eu.pontos) <= Math.min(max, alcance);
    const n = tab.length;
    const cai = comp.rebaixamento?.vagas ?? 0;
    const sobe = comp.acesso?.vagas ?? 0;
    const titulo = pos === 0 ? perto(1, i.distanciaTitulo) : perto(0, i.distanciaTitulo);
    const queda =
      cai > 0 &&
      (pos >= n - cai ? perto(n - cai - 1, i.distanciaQueda) : perto(n - cai, i.distanciaQueda));
    const acesso =
      sobe > 0 && (pos < sobe ? perto(sobe, i.distanciaQueda) : perto(sobe - 1, i.distanciaQueda));
    if (titulo || queda || acesso) {
      return (
        i.decisaoMin +
        (i.decisaoMax - i.decisaoMin) * (1 - Math.min(1, resta / Math.max(1, total * i.retaFinal)))
      );
    }
    return resta <= i.rodadasSemObjetivo ? i.semObjetivo : i.liga;
  }

  /** Próximo jogo do clube nos dias seguintes, se houver. */
  proxima(clubeId: string): { partida: Partida; importancia: number; dias: number } | null {
    this.preparar();
    const p = (this.proximas.get(clubeId) ?? []).sort((a, b) => a.dia - b.dia)[0];
    return p
      ? {
          partida: p,
          importancia: this.importancia(p, clubeId),
          dias: p.dia - this.jogo.estado.dia,
        }
      : null;
  }

  perfil(clubeId: string) {
    return R.perfis[hashString(`tecnico:${this.jogo.estado.semente}:${clubeId}`) % R.perfis.length];
  }

  private derrotasSeguidas(clubeId: string, compId: string): number {
    const u = this.jogo.estado.competicoes[compId]
      ? (this.tabela(compId).find((l) => l.clubeId === clubeId)?.ultimos ?? [])
      : [];
    let n = 0;
    for (let i = u.length - 1; i >= 0 && u[i] === 'D'; i--) {
      n++;
    }
    return n;
  }

  /** Plano do clube para a partida. Sempre o mesmo para a mesma partida no mesmo dia. */
  plano(clubeId: string, p: Partida): PlanoJogo & { reage: NonNullable<TimeEntrada['reage']> } {
    this.preparar();
    const adv = p.mandanteId === clubeId ? p.visitanteId : p.mandanteId;
    const prox = this.proxima(clubeId);
    return this.montar(
      clubeId,
      adv,
      p.id,
      p.mandanteId === clubeId ? R.postura.mando : -R.postura.mando,
      this.importancia(p, clubeId),
      prox,
      this.derrotasSeguidas(clubeId, p.competicaoId),
    );
  }

  /** Amistoso ou jogo rápido: só varia formação, postura e escalação. */
  avulso(clubeId: string, advId: string, chave: string) {
    this.preparar();
    return this.montar(clubeId, advId, chave, 0, 0.6, null, 0);
  }

  private montar(
    clubeId: string,
    advId: string,
    chave: string,
    mando: number,
    importancia: number,
    proxima: { importancia: number; dias: number } | null,
    derrotasSeguidas: number,
  ) {
    const e = this.jogo.estado;
    const diferenca = this.forca(clubeId) - this.forca(advId) + mando;
    const plano = planejarJogo(
      this.jogo.elenco(clubeId),
      this.jogo.clube(clubeId).tatica,
      {
        importancia,
        proxima,
        diferenca,
        derrotasSeguidas,
        perfil: this.perfil(clubeId).tatica as Partial<Tatica>,
        temporada: e.temporada,
      },
      R,
      criarRng(derivarSemente(e.semente, 'tecnico', chave, clubeId)),
    );
    return {
      ...plano,
      reage: {
        favorito: diferenca >= R.postura.diferenca / 2,
        azarao: diferenca <= -R.postura.diferenca / 2,
      },
    };
  }

  /** Time do gestor com titulares poupados só para o jogo de hoje. */
  poupar(clubeId: string, rodizio: Rodizio) {
    const c = this.jogo.clube(clubeId);
    const r = R.rodizio;
    const q = rodizio === 'reservas' ? r.reservas : r.misto;
    return escalarPoupando(
      this.jogo.elenco(clubeId),
      c.tatica,
      rodizio,
      r,
      Math.round((q[0] + q[1]) / 2),
    );
  }
}

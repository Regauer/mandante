/** Semana da decisão (uma preparação para o jogo grande) e o rival com nome, que provoca antes do clássico e responde depois. Textos e números em dados/decisao.json. */
import dados from '../../dados/decisao.json';
import { hashString } from '../nucleo/aleatoriedade/rng';
import type { Partida } from '../nucleo/entidades/tipos';
import { receitaMensalBase } from '../nucleo/gerador/universo';
import { dinheiro, type Jogo } from './jogo';

export interface Preparo { id: string; nome: string; bom: string; ruim: string; animo?: number; folego?: number; moral?: number; treino?: number }
export const PREPAROS = dados.escolhas as Preparo[];
export interface UsoDoTempo { id: string; nome: string; bom: string; ruim: string; renda?: number; folego?: number; moral?: number; geralTreino?: number; peneira?: boolean }
export const LIVRES = dados.livre.escolhas as UsoDoTempo[];
const R = dados.rival;

export class Decisao {
  constructor(private jogo: Jogo) {}
  private get g() { return this.jogo.estado.gestor; }

  /** O jogo grande dos próximos dias, se houver, e o que já foi escolhido para ele. */
  semana(): { partida: Partida; dias: number; feito: Preparo | null } | null {
    const gid = this.g.clubeId, p = gid ? this.jogo.proximaPartida(gid) : null; if (!p) return null;
    const dias = p.dia - this.jogo.estado.dia; if (dias > dados.dias || dias < 1 || this.jogo.tecnico.importancia(p, gid!) < dados.importancia) return null;
    return { partida: p, dias, feito: this.g.preparo?.partidaId === p.id ? PREPAROS.find((x) => x.id === this.g.preparo!.id) ?? null : null };
  }
  /** Escolhe a preparação: vale uma por jogo. */
  preparar(id: string): boolean {
    const s = this.semana(), x = PREPAROS.find((q) => q.id === id); if (!s || s.feito || !x) return false; this.g.preparo = { partidaId: s.partida.id, id };
    for (const j of this.jogo.elenco(this.g.clubeId!)) { if (x.folego) j.condicao = Math.max(40, Math.min(100, j.condicao + x.folego)); if (x.moral) j.moral = Math.max(0, Math.min(100, j.moral + x.moral)); if (x.treino && j.aprendizado) j.aprendizado.feito = Math.max(0, j.aprendizado.feito - x.treino / Math.max(1, j.aprendizado.dias)); }
    return true;
  }
  /** Pontos de atributo que a preparação dá (ou tira) neste jogo. */
  animo(p: Partida | undefined): number { return p && this.g.preparo?.partidaId === p.id ? PREPAROS.find((x) => x.id === this.g.preparo!.id)?.animo ?? 0 : 0; }

  // ------------------------------------------------------------ semanas sem jogo
  /** Dias seguidos sem partida no meio da temporada, se forem muitos e ainda sem nada marcado. */
  livre(): number | null {
    const gid = this.g.clubeId, e = this.jogo.estado; if (!gid || e.calendario.temporadaEncerrada) return null; const feitos = this.jogo.partidasDoClube(gid).filter((p) => p.jogada).length; if (!feitos) return null; // antes da estreia é pré-temporada
    const p = this.jogo.proximaPartida(gid), dias = p ? p.dia - e.dia : 30; return dias >= dados.livre.dias && (this.g.folgaUsada ?? -999) < e.dia - 25 ? dias : null;
  }
  usarTempo(id: string): { ok: boolean; motivo: string } {
    const x = LIVRES.find((q) => q.id === id), gid = this.g.clubeId; if (!x || !gid || this.livre() === null) return { ok: false, motivo: 'Agora não dá.' }; const c = this.jogo.clube(gid), mes = Math.max(40000, receitaMensalBase(c, this.jogo.competicaoDoClube(gid))), v = Math.round((mes * (x.renda ?? 0)) / 1000) * 1000;
    if (v < 0 && c.financas.saldo < -v) return { ok: false, motivo: 'Não há dinheiro em caixa para isso.' }; this.g.folgaUsada = this.jogo.estado.dia; if (v) this.jogo.lancar(c, x.nome, v);
    for (const j of this.jogo.elenco(gid)) { if (x.folego) j.condicao = Math.max(45, j.condicao + x.folego); if (x.moral) j.moral = Math.max(0, Math.min(100, j.moral + x.moral)); if (x.geralTreino && j.aprendizado) j.aprendizado.feito = Math.min(0.999, j.aprendizado.feito + x.geralTreino / Math.max(1, j.aprendizado.dias)); }
    const garoto = x.peneira ? this.jogo.garotoDaPeneira() : null; return { ok: true, motivo: garoto ? `${garoto.apelido}, ${this.jogo.idade(garoto)} anos, passou na peneira e já está na base.` : v > 0 ? `A excursão rendeu ${dinheiro(v)}.` : 'O elenco viajou para a intertemporada. Os treinos adiantaram.' };
  }

  // ------------------------------------------------------------ o rival
  /** O dirigente do outro lado: sempre o mesmo para cada clube, com nome inventado. */
  rival(clubeId: string): string { const h = hashString(`rival:${this.jogo.estado.semente}:${clubeId}`); return `${R.nomes[h % R.nomes.length]} ${R.sobrenomes[(h >>> 5) % R.sobrenomes.length]}`; }
  private frase(l: string[], chave: string, eu: string, ele: string, placar = '') { return l[hashString(chave) % l.length].replace('{eu}', eu).replace('{ele}', ele).replace('{placar}', placar); }
  /** Uma vez por clássico, alguns dias antes. */
  diario() {
    const gid = this.g.clubeId, p = gid ? this.jogo.proximaPartida(gid) : null; if (!p || p.dia - this.jogo.estado.dia !== R.diasAntes || !this.jogo.vidaDoClube.classico(p)) return;
    const adv = this.jogo.clube(p.mandanteId === gid ? p.visitanteId : p.mandanteId), eu = this.jogo.clube(gid!), dif = adv.reputacao - eu.reputacao, ult = this.g.rivais?.[adv.id], l = ult && ult.ultimo === 'v' ? R.antes.deuTroco : dif >= 4 ? R.antes.melhor : dif <= -4 ? R.antes.pior : R.antes.igual;
    this.jogo.mensagem('imprensa', `${this.rival(adv.id)}, do ${adv.nomeCurto}, falou do clássico`, `${this.frase(l, `${p.id}:antes`, eu.nomeCurto, adv.nomeCurto)}${ult ? `\nContra ele você tem ${ult.v} ${ult.v === 1 ? 'vitória' : 'vitórias'}, ${ult.e} ${ult.e === 1 ? 'empate' : 'empates'} e ${ult.d} ${ult.d === 1 ? 'derrota' : 'derrotas'}.` : ''}`, false);
  }
  aposJogo(p: Partida) {
    const gid = this.g.clubeId; if (!gid || !p.placar || (p.mandanteId !== gid && p.visitanteId !== gid)) return; if (this.g.preparo?.partidaId === p.id) delete this.g.preparo; if (!this.jogo.vidaDoClube.classico(p)) return;
    const l = p.mandanteId === gid ? 0 : 1, a = p.placar[l], b = p.placar[1 - l], adv = this.jogo.clube(l ? p.mandanteId : p.visitanteId), eu = this.jogo.clube(gid), c = ((this.g.rivais ??= {})[adv.id] ??= { v: 0, e: 0, d: 0, ultimo: 'e' }), r = a > b ? 'v' : a < b ? 'd' : 'e'; c[r]++; c.ultimo = r;
    this.jogo.mensagem('imprensa', `${this.rival(adv.id)} comentou o clássico`, this.frase(r === 'v' ? R.depois.ganhei : r === 'd' ? R.depois.perdi : R.depois.empatei, `${p.id}:depois`, eu.nomeCurto, adv.nomeCurto, `${b} a ${a}`), false);
  }
}

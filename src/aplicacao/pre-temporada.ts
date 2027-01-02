/** Fim do ano e pré-temporada: quem veio e deu certo, quando o grupo volta e os amistosos. Tudo entra em vigor na virada. */
import dados from '../../dados/pre-temporada.json';
import { clamp, criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import type { AmistosoFeito, Jogador, PreTemporada, RegistroTransferencia } from '../nucleo/entidades/tipos';
import { simularRapido } from '../nucleo/motor-partidas/rapido';
import { receitaMensalBase } from '../nucleo/gerador/universo';
import { criarAmistoso, type PartidaViva } from './partida-viva';
import { dinheiro, type Jogo } from './jogo';

export const VOLTAS = dados.voltas, RIVAIS = dados.rivais;
export interface ConviteDeTorneio { nivel: string; rotulo: string; dica: string; nome: string; sede: string; rivais: string[]; cota: number; vitoria: number; titulo: number }
export interface Reforco { j: Jogador; valor: number; jogos: number; nota: number | null; gols: number; agora: number; /** positivo: deu certo */ saldo: number; frase: string }

/** As contratações do ano, da melhor para a pior: pesa quanto jogou, como jogou e quanto vale hoje perto do que custou. */
export function reforcosDoAno(jogo: Jogo): Reforco[] {
  const e = jogo.estado, eu = e.gestor.clubeId, inicio = e.calendario.viradaAno - 372, l = (e.transferencias ?? []).filter((r: RegistroTransferencia) => r.paraId === eu && r.dia >= inicio), vistos = new Set<string>();
  return l.flatMap((r) => { const j = e.jogadores[r.jogadorId]; if (!j || vistos.has(j.id)) return []; vistos.add(j.id);
    const t = j.temporada, nota = t.jogos ? t.notaSoma / t.jogos : null, agora = jogo.mercado.valor(j), lucro = r.valor ? agora / r.valor - 1 : agora > 0 ? 0.6 : 0, saldo = (nota === null ? -1.2 : (nota - 6.6) * 2.2) + Math.min(1, t.jogos / 22) * 1.2 - 0.6 + clamp(lucro, -0.8, 1.2) * 0.8;
    const n1 = (v: number) => v.toFixed(1).replace('.', ','), frase = t.jogos < 6 ? `Jogou só ${t.jogos} ${t.jogos === 1 ? 'vez' : 'vezes'}.` : `${t.jogos} jogos, nota ${n1(nota!)}${t.gols ? `, ${t.gols} ${t.gols === 1 ? 'gol' : 'gols'}` : ''}.`;
    return [{ j, valor: r.valor, jogos: t.jogos, nota, gols: t.gols, agora, saldo, frase }]; }).sort((a, b) => b.saldo - a.saldo);
}

export class PreTemporadaGestor {
  constructor(private jogo: Jogo) {}
  get plano(): PreTemporada { const e = this.jogo.estado; if (e.preTemporada?.ano !== e.temporada + 1) e.preTemporada = { ano: e.temporada + 1, volta: dados.padrao, amistosos: [] }; return e.preTemporada!; }
  get aberta(): boolean { return this.jogo.estado.calendario.temporadaEncerrada && !!this.jogo.estado.gestor.clubeId; }
  volta() { return VOLTAS.find((v) => v.id === this.plano.volta)!; }
  escolher(volta: string) { const p = this.plano; if (!this.comecou()) p.volta = volta; }
  /** Com jogo marcado ou jogado, a data da volta não muda mais. */
  comecou(): boolean { const p = this.plano; return p.amistosos.length > 0 || !!p.torneio || !!p.marcado; }
  /** Quantos jogos ainda cabem na agenda: o torneio ocupa dois. */
  cabem(): number { const p = this.plano; return this.volta().amistosos - p.amistosos.length - (p.marcado ? 1 : 0) - (p.torneio && p.torneio.fase !== 'fim' ? (p.torneio.fase === 'semi' ? 2 : 1) : 0); }
  private get receita() { const c = this.jogo.clubeDoGestor()!; return receitaMensalBase(c, this.jogo.competicaoDoClube(c.id)) * this.jogo.multDoGestor(); }
  private premio(parte: number, minimo: number) { return Math.round(Math.max(minimo, this.receita * parte) / 10000) * 10000; }

  // ---------------------------------------------------------------- torneios
  /** Os três convites do ano. São sempre os mesmos ao reabrir a tela. */
  convites(): ConviteDeTorneio[] {
    const g = this.jogo, c = g.clubeDoGestor(); if (!c) return []; const p = this.plano, T = dados.torneios, minha = g.forcaElenco(c.id), pais = g.paisDo(c.id), usados = new Set<string>([c.id]);
    return T.niveis.map((n) => {
      const rng = criarRng(derivarSemente(g.estado.semente, 'torneio', String(p.ano), n.id, c.id)), [nome, sede] = rng.pick(T.nomes[n.id as keyof typeof T.nomes]), rivais: string[] = [];
      for (let k = 0; k < 3; k++) { const quer = minha + rng.range(n.forca[0], n.forca[1]), cand = Object.values(g.estado.clubes).filter((x) => !usados.has(x.id) && (n.fora ? g.paisDo(x.id) !== pais : g.paisDo(x.id) === pais)).map((x) => ({ x, d: Math.abs(g.forcaElenco(x.id) - quer) })).sort((q, r) => q.d - r.d).slice(0, 6); if (!cand.length) break; const r = rng.pick(cand).x; usados.add(r.id); rivais.push(r.id); }
      return { nivel: n.id, rotulo: n.nome, dica: n.dica, nome, sede, rivais, cota: this.premio(n.cota, T.minimo.cota), vitoria: this.premio(n.vitoria, T.minimo.vitoria), titulo: this.premio(n.titulo, T.minimo.titulo) };
    }).filter((x) => x.rivais.length === 3);
  }
  aceitar(nivel: string): boolean {
    const p = this.plano, c = this.jogo.clubeDoGestor(), v = this.convites().find((x) => x.nivel === nivel); if (!c || !v || p.torneio || this.cabem() < 2) return false;
    p.torneio = { nivel, nome: v.nome, sede: v.sede, cota: v.cota, vitoria: v.vitoria, titulo: v.titulo, times: [c.id, ...v.rivais], fase: 'semi', rival: v.rivais[0], ganhou: v.cota, placares: [] }; this.jogo.lancar(c, 'Torneios de pré-temporada', v.cota); return true;
  }
  desistir() { const p = this.plano, c = this.jogo.clubeDoGestor(), t = p.torneio; if (!t || !c || t.placares.length) return; this.jogo.lancar(c, 'Torneios de pré-temporada', -t.cota); delete p.torneio; }

  // ---------------------------------------------------------------- jogos
  /** Marca um amistoso avulso com um rival do tipo pedido. Jogar fica para depois. */
  marcar(tipo: string): boolean {
    const g = this.jogo, c = g.clubeDoGestor(), p = this.plano; if (!c || p.marcado || this.cabem() <= 0 || !RIVAIS.some((x) => x.id === tipo)) return false;
    const n = p.amistosos.length, rng = criarRng(derivarSemente(g.estado.semente, 'pre', `${p.ano}`, `${n}`, tipo)), quer = g.forcaElenco(c.id) + (tipo === 'forte' ? 5 : tipo === 'fraco' ? -6 : 0), usados = new Set([...p.amistosos.map((a) => a.clubeId), ...(p.torneio?.times ?? [])]), pais = g.paisDo(c.id);
    const cand = Object.values(g.estado.clubes).filter((x) => x.id !== c.id && !usados.has(x.id) && g.paisDo(x.id) === pais).map((x) => ({ x, d: Math.abs(g.forcaElenco(x.id) - quer) })).sort((a, b) => a.d - b.d).slice(0, 8); if (!cand.length) return false;
    p.marcado = { clubeId: rng.pick(cand).x.id, tipo }; return true;
  }
  desmarcar() { delete this.plano.marcado; }
  /** O próximo jogo na agenda: o do torneio vem antes. */
  daVez(): { rivalId: string; titulo: string; torneio: boolean; paga: string } | null {
    const p = this.plano, t = p.torneio, d = (v: number) => dinheiro(v);
    if (t && t.fase !== 'fim') return { rivalId: t.rival, titulo: `${t.nome}, ${t.fase === 'semi' ? 'semifinal' : t.fase === 'final' ? 'final' : 'disputa de terceiro lugar'}`, torneio: true, paga: t.fase === 'final' ? `${d(t.titulo)} para o campeão` : `${d(t.vitoria)} por vitória` };
    if (p.marcado) { const x = this.contas(p.marcado.tipo); return { rivalId: p.marcado.clubeId, titulo: 'Amistoso', torneio: false, paga: `${d(x.fixo)}, e mais ${d(x.vitoria)} se ganhar` }; } return null;
  }
  /** Bilheteria e cachê de um amistoso avulso. */
  contas(tipo: string) { const g = this.jogo, c = g.clubeDoGestor()!, A = dados.amistoso, T = RIVAIS.find((x) => x.id === tipo)!; return { fixo: Math.round((g.gestao.preverIngresso(c.precoIngresso).renda * A.bilheteria * T.bilheteria + Math.max(A.minimo, this.receita * A.cache * T.bilheteria)) / 1000) * 1000, vitoria: this.premio(A.vitoria * T.bilheteria, A.minimo) }; }
  /** Monta a partida para jogar na tela ou simular. Empate em torneio vai para os pênaltis. */
  partida(): PartidaViva | null {
    const g = this.jogo, c = g.clubeDoGestor(), v = this.daVez(), p = this.plano; if (!c || !v) return null;
    const viva: PartidaViva = criarAmistoso(g, c.id, v.rivalId, 0, p.ano * 100 + p.amistosos.length, v.titulo, v.torneio, (r) => { const d = viva.disputa; d?.simular(); this.registrar(r.placar, d ? d.vencedor === 0 : undefined); }); viva.mataMata = v.torneio; return viva;
  }
  simular(): AmistosoFeito | null { const v = this.partida(); if (!v) return null; v.concluir(); return this.plano.amistosos.at(-1) ?? null; }
  /** Marca e simula de uma vez. */
  jogar(tipo: string): AmistosoFeito | null { return this.marcar(tipo) ? this.simular() : null; }

  private registrar(placar: [number, number], ganhouNosPenaltis?: boolean) {
    const g = this.jogo, c = g.clubeDoGestor()!, p = this.plano, A = dados.amistoso, t = p.torneio && p.torneio.fase !== 'fim' ? p.torneio : null, n = p.amistosos.length, v = Math.sign(placar[0] - placar[1]);
    if (!t) {
      const m = p.marcado!, T = RIVAIS.find((x) => x.id === m.tipo)!, x = this.contas(m.tipo), renda = x.fixo + (v > 0 ? x.vitoria : 0); delete p.marcado; g.lancar(c, 'Amistosos', renda); p.amistosos.push({ clubeId: m.clubeId, tipo: m.tipo, placar, renda });
      p.ritmo = (p.ritmo ?? 0) + A.ritmo * T.ritmo; p.energia = (p.energia ?? 0) + A.energia; p.moral = (p.moral ?? 0) + (v > 0 ? A.moralVitoria : v < 0 && m.tipo !== 'forte' ? A.moralDerrota : 0); return;
    }
    const N = dados.torneios.niveis.find((x) => x.id === t.nivel)!, rng = criarRng(derivarSemente(g.estado.semente, 'pre-torneio', String(p.ano), String(n))), passou = v > 0 || (v === 0 && (ganhouNosPenaltis ?? rng.chance(0.5))), rival = t.rival;
    let renda = passou ? t.vitoria : 0; t.placares.push({ a: c.id, b: rival, placar, passou: passou ? c.id : rival });
    const outro = (a: string, b: string) => { const r = simularRapido(g.entradaTime(a), g.entradaTime(b), derivarSemente(g.estado.semente, 'pre-outro', String(p.ano), a, b), true), q = r.placar[0] === r.placar[1] ? (rng.chance(0.5) ? a : b) : r.placar[0] > r.placar[1] ? a : b; t.placares.push({ a, b, placar: r.placar, passou: q }); return q; };
    if (t.fase === 'semi') { const fin = outro(t.times[2], t.times[3]), perdeu = fin === t.times[2] ? t.times[3] : t.times[2]; t.fase = passou ? 'final' : 'terceiro'; t.rival = passou ? fin : perdeu; }
    else { if (t.fase === 'final') { renda = Math.round((t.titulo * (passou ? 1 : dados.torneios.vice)) / 1000) * 1000; t.posicao = passou ? 1 : 2; } else { t.posicao = passou ? 3 : 4; } outro(...(t.times.slice(1).filter((x) => x !== rival) as [string, string])); /* o outro jogo do dia: final ou terceiro lugar */ t.fase = 'fim'; p.moral = (p.moral ?? 0) + (t.posicao === 1 ? 5 : t.posicao === 2 ? 1 : t.posicao === 4 ? -1 : 0); }
    if (renda) g.lancar(c, 'Torneios de pré-temporada', renda); t.ganhou += renda; p.ritmo = (p.ritmo ?? 0) + N.ritmo / 2; p.energia = (p.energia ?? 0) + N.energia / 2;
    p.amistosos.push({ clubeId: rival, tipo: t.nivel, placar, renda, torneio: t.nome, ...(v === 0 ? { penaltis: passou ? 'nos' as const : 'eles' as const } : {}) });
  }
  /** Como o elenco começa o ano com o que foi escolhido. */
  previsao() { const v = this.volta(), p = this.plano; return { energia: clamp(v.energia + (p.energia ?? 0), 60, 100), ritmo: clamp(v.ritmo + (p.ritmo ?? 0), 20, 100), moral: v.moral + (p.moral ?? 0) }; }
  /** Chamada na virada, com a temporada nova já valendo. */
  aplicar() { const e = this.jogo.estado, p = e.preTemporada; if (!p || p.ano !== e.temporada || !e.gestor.clubeId) return; const x = VOLTAS.find((v) => v.id === p.volta)!, energia = clamp(x.energia + (p.energia ?? 0), 60, 100), ritmo = clamp(x.ritmo + (p.ritmo ?? 0), 20, 100), moral = x.moral + (p.moral ?? 0); for (const j of this.jogo.elenco(e.gestor.clubeId)) { j.condicao = Math.min(100, energia); j.ritmo = ritmo; j.moral = clamp(j.moral + moral, 0, 100); } delete e.preTemporada; }
}

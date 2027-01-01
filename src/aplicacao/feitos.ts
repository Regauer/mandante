/** O que o gestor construiu e o jogo reconhece: marcas no clube, degraus de quem cresce, fim de sequência e revanche (dados/feitos.json). */
import R from '../../dados/feitos.json';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador, Partida } from '../nucleo/entidades/tipos';
import { diaDe } from '../nucleo/tempo/datas';
import type { Jogo } from './jogo';

export interface NoClube { jogos: number; gols: number; assistencias: number; desde: number; geral?: number }
export interface Maior { id: string; nome: string; valor: number; saiu: boolean }
type Linha = { texto: string; tom: 'pos' | 'neutro' | 'neg' };

export class Feitos {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }
  private get g() { return this.jogo.estado.gestor; }
  /** Temporada em que o gestor chegou ao clube atual, contando só a passagem de agora. */
  private get desde(): number { let t = this.e.temporada; for (const h of [...this.g.historico].reverse()) { if (h.clubeId !== this.g.clubeId) break; t = Math.min(t, h.temporada); } return t; }

  /** Jogos e gols pelo clube desde que o gestor chegou. */
  noClube(j: Jogador): NoClube {
    const gid = this.g.clubeId, de = this.desde, l = j.historico.filter((h) => h.clubeId === gid && h.temporada >= de), r: NoClube = { jogos: 0, gols: 0, assistencias: 0, desde: l[0]?.temporada ?? this.e.temporada, geral: l[0]?.geral };
    for (const h of [...l, ...(j.clubeId === gid ? [j.temporada] : [])]) { r.jogos += h.jogos; r.gols += h.gols; r.assistencias += h.assistencias; } return r;
  }
  /** Quem mais jogou ou marcou com o gestor neste clube, até quem já saiu ou parou. */
  maiores(conta: 'gols' | 'jogos', quantos = 5): Maior[] {
    const gid = this.g.clubeId; if (!gid) return []; const de = this.desde;
    const l: Maior[] = Object.values(this.e.jogadores).filter((j) => j.clubeId === gid || j.historico.some((h) => h.clubeId === gid && h.temporada >= de)).map((j) => ({ id: j.id, nome: j.apelido, valor: this.noClube(j)[conta], saiu: j.clubeId !== gid }));
    for (const x of this.g.lendas ?? []) if (x.clubeId === gid) l.push({ id: x.id, nome: x.nome, valor: x[conta], saiu: true });
    return l.filter((x) => x.valor > 0).sort((a, b) => b.valor - a.valor).slice(0, quantos);
  }
  /** Quem para de jogar sai do mundo do jogo: a conta dele fica guardada. */
  parou(j: Jogador): string { const n = this.noClube(j); if (n.jogos < 30) return ''; this.g.lendas = [...(this.g.lendas ?? []), { id: j.id, nome: j.apelido, clubeId: this.g.clubeId!, jogos: n.jogos, gols: n.gols }].sort((a, b) => b.jogos - a.jogos).slice(0, R.guardaLendas); return ` Foram ${n.jogos} jogos${n.gols ? ` e ${n.gols} ${n.gols === 1 ? 'gol' : 'gols'}` : ''} com você.`; }

  /** De onde ele veio até aqui: "Em 2027 tinha geral 80; hoje, 98." */
  private subida(j: Jogador, n: NoClube): string { const hoje = Math.round(overall(j)); return n.geral && hoje - n.geral >= 3 ? ` Em ${n.desde} tinha geral ${n.geral}; hoje, ${hoje}.` : ''; }

  aposJogo(p: Partida) {
    const gid = this.g.clubeId; if (!gid || !p.placar || !p.notas) return; const l: Linha[] = [], clube = this.jogo.clube(gid).nomeCurto, conta = new Map<string, number>(); for (const x of p.gols ?? []) if (x.clubeId === gid && x.tipo !== 'contra') conta.set(x.jogadorId, (conta.get(x.jogadorId) ?? 0) + 1);
    // uma marca por jogo, a maior
    const marcas = this.jogo.elenco(gid).filter((j) => p.notas![j.id] !== undefined).flatMap((j) => {
      const n = this.noClube(j), fez = conta.get(j.id) ?? 0, gols = R.gols.filter((x) => n.gols >= x && n.gols - fez < x).at(-1), jogos = R.jogos.filter((x) => n.jogos === x).at(-1);
      return [...(gols ? [{ j, n, peso: gols * 1.6, titulo: `${gols} gols` }] : []), ...(jogos ? [{ j, n, peso: jogos, titulo: `${jogos} jogos` }] : [])];
    }).sort((a, b) => b.peso - a.peso), m = marcas[0];
    if (m) { const s = this.subida(m.j, m.n); l.push({ texto: `${m.j.apelido} chegou a ${m.titulo} pelo ${clube}.${s}`, tom: 'pos' }); if (m.peso >= 100) this.jogo.memoria.guardar({ tipo: 'marca', titulo: m.titulo, texto: `${m.j.apelido} pelo ${clube}.${s}`, jogadorId: m.j.id, clubeId: gid, peso: 5 + Math.min(4, m.peso / 100) }); }
    else { const lista = this.maiores('gols', 6), eu = lista.findIndex((x) => conta.has(x.id)), quem = lista[eu], abaixo = lista[eu + 1]; if (quem && abaixo && quem.valor >= 20 && quem.valor > abaixo.valor && quem.valor - conta.get(quem.id)! <= abaixo.valor && !conta.has(abaixo.id)) l.push({ texto: `${quem.nome} passou ${abaixo.nome}: ${eu + 1}º que mais marcou com você, ${quem.valor} gols`, tom: 'pos' }); }
    const lado = p.mandanteId === gid ? 0 : 1, adv = this.jogo.clube(lado ? p.mandanteId : p.visitanteId), [a, b] = [p.placar[lado], p.placar[1 - lado]], fim = this.g.fimDaSequencia;
    if (fim && fim.dia === p.dia) { const rec = this.g.recordes?.[fim.tipo === 'v' ? 'maiorSequencia' : 'maiorInvencibilidade'], recorde = !!rec && rec.valor === fim.n, o = fim.tipo === 'v' ? 'vitórias seguidas' : 'jogos sem perder'; l.push({ texto: `O ${adv.nomeCurto} parou você: eram ${fim.n} ${o}${recorde ? ', recorde seu' : ''}`, tom: 'neg' }); this.jogo.memoria.guardar({ tipo: 'sequencia', titulo: `${fim.n} ${o}`, texto: `A série acabou contra o ${adv.nomeCurto}, ${a} a ${b}`, clubeId: adv.id, partidaId: p.id, peso: 4 + Math.min(4, fim.n / 6) }); }
    if (a > b) {
      const deles = this.invicto(adv.id, p); if (deles >= R.invencibilidade) l.push({ texto: `Você acabou com ${deles} jogos sem perder do ${adv.nomeCurto}`, tom: 'pos' });
      const antes = this.ferida(p); if (antes) { l.push({ texto: `Troco dado: ${a} a ${b}, depois do ${antes[1]} a ${antes[0]}`, tom: 'pos' }); this.jogo.vivencia.ganhar(R.xpTroco); this.jogo.memoria.guardar({ tipo: 'troco', titulo: 'Troco dado', texto: `${a} a ${b} no ${adv.nomeCurto}, depois do ${antes[1]} a ${antes[0]}`, clubeId: adv.id, partidaId: p.id, peso: 4 }); }
    }
    this.g.doJogo = { partidaId: p.id, linhas: l };
  }
  /** Há quantos jogos o adversário não perdia antes deste. */
  private invicto(id: string, p: Partida): number { let n = 0; for (const x of this.jogo.partidasDoClube(id).filter((q) => q.jogada && q.placar && q.id !== p.id && q.dia <= p.dia).sort((a, b) => b.dia - a.dia)) { const s = (x.placar![0] - x.placar![1]) * (x.mandanteId === id ? 1 : -1); if (s < 0 || (x.vencedorId && x.vencedorId !== id)) break; n++; } return n; }
  /** A última derrota que ainda dói: por 2 ou mais, ou eliminação. Devolve [meus gols, gols deles]. */
  ferida(p: Partida): [number, number] | null {
    const gid = this.g.clubeId; if (!gid) return null; const adv = p.mandanteId === gid ? p.visitanteId : p.mandanteId, u = this.jogo.partidasDoClube(gid).filter((x) => x.jogada && x.placar && x.id !== p.id && x.dia < p.dia && (x.mandanteId === adv || x.visitanteId === adv)).sort((a, b) => b.dia - a.dia)[0]; if (!u) return null;
    const l = u.mandanteId === gid ? 0 : 1, [a, b] = [u.placar![l], u.placar![1 - l]]; return b - a >= R.revanche ? [a, b] : null;
  }
  dojogo(p: Partida): Linha[] { return this.g.doJogo?.partidaId === p.id ? this.g.doJogo.linhas : []; }

  /** Quem passou de um degrau (70, 75, 80...) neste mês pela primeira vez. */
  degraus(): { j: Jogador; degrau: number; texto: string }[] {
    const gid = this.g.clubeId; if (!gid) return []; const elenco = this.jogo.elenco(gid), r: { j: Jogador; degrau: number; texto: string }[] = [];
    for (const j of elenco) {
      const o = Math.round(overall(j)), d = Math.floor(o / R.degrau) * R.degrau; if (j.degrau === undefined || d <= j.degrau) { j.degrau ??= d; continue; } j.degrau = d; if (j.emprestimo) continue;
      const n = this.noClube(j), melhor = elenco.filter((x) => x.posicao === j.posicao).every((x) => overall(x) <= overall(j)); r.push({ j, degrau: d, texto: `${j.apelido} passou dos ${d}.${n.geral && n.geral < o ? ` Em ${n.desde} tinha ${n.geral}.` : ''}${melhor ? ' É o melhor do elenco na posição.' : ''}` });
    }
    return r.sort((a, b) => b.degrau - a.degrau);
  }

  /** Carreira de antes: o que já foi vivido entra na conta e no álbum, uma vez só. */
  refazer() {
    const g = this.g; if (g.feitosContados) return; g.feitosContados = true; if (!g.historico.length && !g.titulos.length) return;
    const M = this.jogo.memoria, meus = new Set(g.historico.map((h) => `${h.temporada}:${h.clubeId}`)); let gols = 0; for (const j of Object.values(this.e.jogadores)) { for (const h of j.historico) if (meus.has(`${h.temporada}:${h.clubeId}`)) gols += h.gols; if (j.clubeId === g.clubeId) gols += j.temporada.gols; }
    M.aoMenos('gols', gols); M.aoMenos('classicos', g.classicos?.v ?? 0); M.aoMenos('vitorias', g.historico.reduce((s, h) => s + h.vitorias, 0));
    const album = (g.album ??= []); for (const t of g.titulos) if (!album.some((x) => x.tipo === 'titulo' && x.competicaoId === t.competicaoId && x.temporada === t.temporada)) album.push({ dia: Math.min(this.e.dia, diaDe(t.temporada, 12, 15)), temporada: t.temporada, tipo: 'titulo', titulo: 'Campeão', texto: this.jogo.copas.nome(t.competicaoId), competicaoId: t.competicaoId, clubeId: t.clubeId, peso: 10, semDia: true });
    g.titulosVistos = g.titulos.length; M.conferir(); this.jogo.conquistas.recentes.length = 0; // o que já estava feito entra sem festa
  }
}

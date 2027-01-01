/** Conquistas da carreira, recordes, melhor em campo e prêmios de fim de temporada. */
import conquistasJson from '../../dados/conquistas.json';
import type { Jogador, Partida, POSICOES, PremioJogador, PremiosTemporada, RegistroTransferencia, ResumoTemporada } from '../nucleo/entidades/tipos';
import FEITOS from '../../dados/feitos.json';
import { dinheiro, type Jogo } from './jogo';

export interface Conquista { id: string; nome: string; descricao: string; nivel: 'bronze' | 'prata' | 'ouro' | 'lenda'; /** Contagem de memoria.ts que libera sozinha ao chegar no alvo. */ marca?: string; alvo?: number }
const CONQUISTAS = conquistasJson.conquistas as Conquista[];

type Pos = (typeof POSICOES)[number];

export class Conquistas {
  /** Desbloqueadas desde a última vez que a interface olhou (não vai para o save). */
  recentes: Conquista[] = [];
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }
  private get g() { return this.jogo.estado.gestor; }

  /** Todas, com o nome da copa nacional do pacote em uso. */
  todas(): Conquista[] { const copa = this.jogo.nomeCopa('copa-br'); return CONQUISTAS.map((c) => ({ ...c, descricao: c.descricao.replace('Copa Nacional', copa) })); }

  tem(id: string) { return (this.g.conquistas ?? []).some((c) => c.id === id); }

  desbloquear(id: string) {
    if (this.tem(id)) return;
    const c = this.todas().find((x) => x.id === id);
    if (!c) return;
    this.g.conquistas = [...(this.g.conquistas ?? []), { id, dia: this.e.dia, temporada: this.e.temporada, clubeId: this.g.clubeId }];
    this.recentes.push(c);
    this.jogo.vivencia.ganhar(25);
    this.jogo.mensagem('sistema', `Conquista desbloqueada: ${c.nome}`, `${c.descricao}\nNível: ${c.nivel}.`, false);
  }

  private recorde(chave: keyof NonNullable<typeof this.g.recordes>, valor: number, texto: string) {
    const r = (this.g.recordes ??= {});
    if (!r[chave] || valor > r[chave]!.valor) r[chave] = { valor, texto, temporada: this.e.temporada };
  }

  /** Depois de cada jogo do gestor. */
  aposJogo(p: Partida) {
    const gid = this.g.clubeId;
    if (!gid || !p.placar) return;
    const lado = p.mandanteId === gid ? 0 : 1;
    const meus = p.placar[lado], deles = p.placar[1 - lado];
    const adv = this.jogo.clube(lado === 0 ? p.visitanteId : p.mandanteId);
    if (p.notas) {
      const melhor = Object.entries(p.notas).sort((a, b) => b[1] - a[1])[0];
      if (melhor) p.melhorId = melhor[0];
    }
    this.g.jogosTotal = (this.g.jogosTotal ?? 0) + 1;
    const venceu = meus > deles || (meus === deles && p.vencedorId === gid);
    const perdeu = meus < deles || (meus === deles && p.vencedorId && p.vencedorId !== gid);
    { const v = this.g.vitoriasSeguidas ?? 0, i = this.g.invicto ?? 0; if (perdeu && i >= FEITOS.invencibilidade && i > v) this.g.fimDaSequencia = { dia: p.dia, tipo: 'i', n: i }; else if (!(venceu && meus > deles) && v >= FEITOS.sequencia) this.g.fimDaSequencia = { dia: p.dia, tipo: 'v', n: v }; }
    this.g.vitoriasSeguidas = venceu && meus > deles ? (this.g.vitoriasSeguidas ?? 0) + 1 : 0;
    this.g.invicto = perdeu ? 0 : (this.g.invicto ?? 0) + 1;
    if (meus > deles) this.desbloquear('estreia');
    if (meus - deles >= 4) this.desbloquear('goleada');
    if (meus > deles && p.gols) {
      let placar = 0;
      for (const gol of [...p.gols].sort((a, b) => a.minuto - b.minuto)) {
        placar += gol.clubeId === gid ? 1 : -1;
        if (placar < 0) { this.desbloquear('virada'); break; }
      }
    }
    if ((this.g.vitoriasSeguidas ?? 0) >= 5) this.desbloquear('sequencia5');
    if ((this.g.invicto ?? 0) >= 10) this.desbloquear('invicto10');
    if ((this.g.invicto ?? 0) >= 20) this.desbloquear('invicto20');
    if ((this.g.jogosTotal ?? 0) >= 100) this.desbloquear('jogos100');
    const clube = this.jogo.clube(gid);
    if (lado === 0 && p.publico && p.publico >= clube.estadio.capacidade * 0.99) this.desbloquear('lotacao');
    if (meus > deles) this.recorde('maiorVitoria', (meus - deles) * 100 + meus, `${meus} a ${deles} no ${adv.nomeCurto}`);
    this.recorde('maiorSequencia', this.g.vitoriasSeguidas ?? 0, `${this.g.vitoriasSeguidas} vitórias seguidas`);
    this.recorde('maiorInvencibilidade', this.g.invicto ?? 0, `${this.g.invicto} jogos sem perder`);
    this.jogo.memoria.aposJogo(p);
    if (lado === 0 && p.publico) this.recorde('maiorPublico', p.publico, `${p.publico.toLocaleString('pt-BR')} torcedores contra o ${adv.nomeCurto}`);
  }

  aposTransferencia(t: RegistroTransferencia) {
    const gid = this.g.clubeId;
    if (!gid) return;
    this.jogo.memoria.aposTransferencia(t);
    if (t.deId === gid) {
      if (t.valor >= 10e6) this.desbloquear('vendaMilionaria');
      this.recorde('maiorVenda', t.valor, `${t.nome} por ${dinheiro(t.valor)}`);
    }
    if (t.paraId === gid) {
      if (t.geral >= 80) this.desbloquear('contratacaoImpacto');
      if (t.valor > 0) this.recorde('maiorCompra', t.valor, `${t.nome} por ${dinheiro(t.valor)}`);
    }
  }

  diario() {
    const clube = this.jogo.clubeDoGestor();
    if (!clube) return;
    if (this.g.titulosVistos !== undefined && this.g.titulosVistos < this.g.titulos.length) this.jogo.memoria.conferir();
    if ((this.e.pedidos ?? []).filter((p) => p.status === 'cumprido').length >= 5) this.desbloquear('pedidos5');
  }

  // ---------------------------------------------------------------- prêmios
  premios(compId: string, elenco: Jogador[]): PremiosTemporada {
    const n = (j: Jogador) => this.jogo.premios.numeros(j, compId), media = (j: Jogador) => (n(j)[0] ? n(j)[3] / n(j)[0] : 0);
    const minimo = Math.max(4, Math.max(...elenco.map((j) => n(j)[0]), 0) * 0.5);
    const regulares = elenco.filter((j) => n(j)[0] >= minimo), ordem = new Map(this.jogo.tabela(compId).map((l, i) => [l.clubeId, i]));
    const p = (j: Jogador | undefined, valor: string): PremioJogador | undefined => (j ? { jogadorId: j.id, nome: j.nome, clubeId: j.clubeId, valor } : undefined);
    const porNota = [...regulares].sort((a, b) => media(b) - media(a));
    // craque: a nota manda, com um empurrão para quem decide jogos e para quem levou o time ao topo
    const peso = (j: Jogador) => media(j) + Math.min(0.35, ((n(j)[1] + n(j)[2] * 0.7) / n(j)[0]) * 0.3) + 0.25 * (1 - (ordem.get(j.clubeId!) ?? 20) / Math.max(1, ordem.size)), craque = [...regulares].sort((a, b) => peso(b) - peso(a))[0];
    const artilheiro = [...elenco].sort((a, b) => n(b)[1] - n(a)[1] || n(a)[0] - n(b)[0] || (a.id < b.id ? -1 : 1))[0]; // mesmo desempate da lista de líderes
    const garcom = [...elenco].sort((a, b) => n(b)[2] - n(a)[2] || n(a)[0] - n(b)[0] || (a.id < b.id ? -1 : 1))[0];
    const revelacao = porNota.find((j) => this.jogo.idade(j) <= 21);
    const goleiro = porNota.find((j) => j.posicao === 'GOL');
    const grupos: [Pos[], number][] = [[['GOL'], 1], [['LD', 'ZAG', 'LE'], 4], [['VOL', 'MC', 'MEI'], 3], [['PD', 'PE', 'ATA'], 3]];
    const selecao: PremioJogador[] = [];
    for (const [posicoes, q] of grupos) {
      for (const j of porNota.filter((x) => posicoes.includes(x.posicao)).slice(0, q)) selecao.push(p(j, media(j).toFixed(2))!);
    }
    return {
      craque: p(craque, craque ? `nota ${media(craque).toFixed(2).replace('.', ',')}, ${n(craque)[1]} gols e ${n(craque)[2]} assistências` : ''),
      artilheiro: artilheiro && n(artilheiro)[1] > 0 ? p(artilheiro, `${n(artilheiro)[1]} gols`) : undefined,
      garcom: garcom && n(garcom)[2] > 0 ? p(garcom, `${n(garcom)[2]} assistências`) : undefined,
      revelacao: p(revelacao, revelacao ? `nota ${media(revelacao).toFixed(2).replace('.', ',')}, ${this.jogo.idade(revelacao)} anos` : ''),
      goleiro: p(goleiro, goleiro ? `nota ${media(goleiro).toFixed(2).replace('.', ',')}, ${n(goleiro)[4]} jogos sem sofrer gol` : ''),
      selecao,
    };
  }

  /** No fim da temporada (depois do resumo montado). */
  fimTemporada(resumo: ResumoTemporada) {
    const gid = this.g.clubeId;
    if (!gid) return;
    const clube = this.jogo.clube(gid);
    const compId = clube.divisaoId;
    const hist = this.g.historico[this.g.historico.length - 1];
    if (hist && hist.temporada === resumo.temporada) {
      if (hist.posicao <= hist.objetivo) this.desbloquear('objetivo');
      if (hist.posicao <= hist.objetivo - 5) this.desbloquear('superou');
      const comp = this.e.competicoes[compId];
      if (hist.posicao <= hist.objetivo && comp.rebaixamento && hist.objetivo === comp.clubes.length - comp.rebaixamento.vagas) this.desbloquear('fuga');
    }
    const titulosTemp = this.g.titulos.filter((t) => t.temporada === resumo.temporada);
    if (titulosTemp.length) this.desbloquear('titulo');
    if (titulosTemp.some((t) => this.e.competicoes[t.competicaoId]?.nivel === 1)) this.desbloquear('liga');
    if (titulosTemp.some((t) => t.competicaoId.startsWith('copa-') && !t.competicaoId.endsWith('-liga'))) this.desbloquear('copa');
    const estadual = titulosTemp.some((t) => this.jogo.copas.regra(t.competicaoId)?.estadual || t.competicaoId.endsWith('-liga'));
    if (estadual) this.desbloquear('estadual');
    if (estadual && titulosTemp.some((t) => t.competicaoId.startsWith('copa-') && !t.competicaoId.endsWith('-liga')) && titulosTemp.some((t) => this.e.competicoes[t.competicaoId]?.nivel === 1)) this.desbloquear('triplice');
    if (titulosTemp.some((t) => this.e.competicoes[t.competicaoId]?.nivel === 1) && titulosTemp.some((t) => t.competicaoId.startsWith('copa-') && !t.competicaoId.endsWith('-liga'))) this.desbloquear('dobradinha');
    if (resumo.acessos.includes(gid)) this.desbloquear('acesso');
    const pr = resumo.premios?.[compId];
    if (pr?.artilheiro?.clubeId === gid) this.desbloquear('artilheiro');
    if (pr?.craque?.clubeId === gid) this.desbloquear('craque');
    if (pr?.revelacao?.clubeId === gid) this.desbloquear('revelacao');
    const elenco = this.jogo.elenco(gid);
    if (elenco.some((j) => this.jogo.idade(j) <= 19 && j.temporada.jogos >= 15)) this.desbloquear('base');
    const livresContratados = (this.e.transferencias ?? []).filter((t) => t.paraId === gid && t.deId === null && t.dia >= (this.g.desde ?? 0)).map((t) => this.e.jogadores[t.jogadorId]);
    if (livresContratados.some((j) => j && j.clubeId === gid && j.temporada.jogos >= 10)) this.desbloquear('pechincha');
    const seguidas = [...this.g.historico].reverse();
    let n = 0;
    for (const h of seguidas) { if (h.clubeId === gid) n++; else break; }
    if (n >= 3) this.desbloquear('fiel');
    this.jogo.memoria.fimTemporada(resumo.acessos.includes(gid));
  }
}

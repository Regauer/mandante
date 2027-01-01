/** O preço de vencer sempre: rivais se armam, craques recebem convites e o campeão é o jogo da vida dos outros (dados/sucesso.json). */
import R from '../../dados/sucesso.json';
import { clamp, criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { Clube, Jogador, Partida } from '../nucleo/entidades/tipos';
import { diaDe } from '../nucleo/tempo/datas';
import { folhaSalarial, receitaMensalBase } from '../nucleo/gerador/universo';
import { dinheiro, type Jogo } from './jogo';

export class Sucesso {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }
  private onze(id: string): number { const l = this.jogo.elenco(id).map((j) => overall(j)).sort((a, b) => b - a).slice(0, 11); return l.length ? l.reduce((s, v) => s + v, 0) / l.length : 0; }
  private get forca(): number { return (R.forca as Record<string, number>)[this.e.modo.id] ?? 1; }
  private guardado = { dia: -1, v: 0 };
  /** 0 = um time como os outros; 1 = sobra na liga e coleciona títulos. */
  dominio(): number {
    const c = this.jogo.clubeDoGestor(); if (!c || !this.forca) return 0; if (this.guardado.dia === this.e.dia) return this.guardado.v;
    const D = R.dominio, rivais = this.rivais(c).slice(0, 3).map((x) => this.onze(x.id)), media = rivais.reduce((a, b) => a + b, 0) / Math.max(1, rivais.length), sobra = clamp((this.onze(c.id) - media - D.folga) / D.diferenca, 0, 1);
    const titulos = this.e.gestor.titulos.filter((t) => t.temporada > this.e.temporada - D.anos - 1 && (this.e.competicoes[t.competicaoId]?.nivel === 1 || !this.e.competicoes[t.competicaoId])).length, v = clamp(D.pesoDiferenca * sobra + D.porTitulo * titulos, 0, 1) * this.forca;
    this.guardado = { dia: this.e.dia, v: v < D.minimo ? 0 : v }; return this.guardado.v;
  }
  /** Os outros clubes da liga, do mais forte ao mais fraco. */
  private rivais(c: Clube): Clube[] { return this.e.competicoes[c.divisaoId].clubes.filter((id) => id !== c.id).map((id) => this.jogo.clube(id)).sort((a, b) => this.onze(b.id) - this.onze(a.id)); }

  /** Pontos de atributo a mais, só no jogo, para quem enfrenta o time do momento. */
  empenho(p: Partida | undefined, clubeId: string): number { const g = this.e.gestor.clubeId; return p && g && clubeId !== g && (p.mandanteId === g || p.visitanteId === g) ? R.empenho.pontos * this.dominio() : 0; }
  avisoDoJogo(): string | null { return this.dominio() >= R.empenho.avisoAcimaDe ? 'Para eles é o jogo do ano: entram mais ligados.' : null; }

  /** Virada do ano: quem disputa com você recebe dinheiro novo e vai às compras, também fora do país. */
  virarAno() {
    const c = this.jogo.clubeDoGestor(), d = this.dominio(); if (!c || !d) return; const V = R.rivais, chegaram: string[] = [], quem: string[] = [];
    for (const [i, r] of this.rivais(c).slice(0, V.quantos).entries()) {
      const mais = i ? 1 : V.desafiante.vezes;
      const receita = receitaMensalBase(r, this.e.competicoes[r.divisaoId]), n = Math.round(V.reforcos[0] + (V.reforcos[1] - V.reforcos[0]) * d * (i ? 0.6 : 1) * mais);
      this.jogo.lancar(r, 'Aporte de investidores', Math.round((receita * V.caixaEmMeses * d * mais) / 10000) * 10000); r.financas.limiteFolha = Math.round((Math.max(r.financas.limiteFolha, receita) * (1 + V.folha * d * mais)) / 1000) * 1000; r.perfilIA = 'comprador';
      const novos = this.jogo.projetos.reforcar(r, n, { livre: true, acima: V.acimaDoTeto * d + (i ? 0 : V.desafiante.acima * d), caixa: V.caixaMaximo }); if (novos.length) { quem.push(r.nomeCurto); chegaram.push(`${r.nomeCurto}: ${novos.slice(0, 3).map((j) => `${j.apelido} (${Math.round(overall(j))})`).join(', ')}`); }
    }
    if (quem.length) this.jogo.mensagem('imprensa', `O ${quem[0]} montou o time para parar você`, `Investidores novos, elenco reforçado e um objetivo só: acabar com o seu domínio.\n${chegaram.join('\n')}`, true);
  }

  /** Nos primeiros dias da janela, um craque que já ganhou tudo com você recebe um convite. */
  diario() {
    const C = R.convite, c = this.jogo.clubeDoGestor(), w = this.jogo.mercado.janelaAtual(); if (!c || !w || this.e.dia !== w.inicio + C.diasDepoisDeAbrir) return; const d = this.dominio(); if (!d) return;
    const rng = criarRng(derivarSemente(this.e.semente, 'convite', this.e.dia)); if (!rng.chance(C.chance * d)) return; const nivel = this.rivais(c).slice(0, 3).reduce((s, x) => s + this.onze(x.id), 0) / 3;
    const l = this.jogo.elenco(c.id).filter((j) => !j.emprestimo && j.contrato && diaDe(j.contrato.fim, 12, 31) - this.e.dia >= C.contratoMinimoDias && overall(j) >= nivel + C.acimaDosRivais && this.jogo.idade(j) >= C.idade[0] && this.jogo.idade(j) <= C.idade[1] && (j.desdeClube ?? 0) < this.e.temporada && this.e.dia - (j.convidado ?? -9999) >= C.esperaDias && !this.jogo.pre.de(j.id));
    const de = this.pretendente(rng.next()); if (!l.length || !de) return; const j = rng.weighted(l, (x) => (0.4 + x.pers.ambicao / 100) * (x.pers.lealdade !== undefined ? 1.4 - x.pers.lealdade / 100 : 1)); j.convidado = this.e.dia;
    this.jogo.vivencia.conversar('convite', j, `O ${de.nomeCurto} me procurou. ${this.oQueViveu(j)} Eles oferecem ${dinheiro(this.salarioDeCraque(j))} por mês.`);
  }
  /** O que ele viveu com você, em uma frase: o convite pesa mais quando lembra a história dele. */
  private oQueViveu(j: Jogador): string { const t = this.jogo.memoria.noClube(j), taças = this.e.gestor.titulos.filter((x) => x.clubeId === j.clubeId && x.temporada >= (j.desdeClube ?? x.temporada)).length; return t.gols >= 30 ? `Fiz ${t.gols} gols por aqui e quero ver se consigo lá também.` : t.jogos >= 80 ? `Foram ${t.jogos} jogos com esta camisa. Talvez seja a hora de outro desafio.` : taças ? `Aqui já fui campeão ${taças === 1 ? 'uma vez' : `${taças} vezes`}, e lá é outro desafio.` : 'Lá é outro desafio.'; }
  /** Um grande de outro país, com nome para seduzir um craque. */
  private pretendente(sorte: number): Clube | null { const meu = this.jogo.clubeDoGestor()!, l = Object.values(this.e.clubes).filter((x) => this.jogo.paisDo(x.id) !== this.jogo.paisDo(meu.id) && this.e.competicoes[x.divisaoId]?.nivel === 1).sort((a, b) => b.reputacao - a.reputacao).slice(0, 14); return l[Math.floor(sorte * l.length)] ?? null; }
  salarioDeCraque(j: Jogador): number { return Math.round((Math.max(j.contrato?.salario ?? 0, this.jogo.demandaSalarial(j, this.jogo.clubeDoGestor()!)) * R.convite.salario) / 1000) * 1000; }
  /** A diretoria veta quando a folha passaria do limite, como em qualquer renovação. */
  vetoDeCobrir(j: Jogador): string | null { const c = this.jogo.clubeDoGestor(); if (!c || !j.contrato) return null; const sobra = c.financas.limiteFolha - folhaSalarial(this.jogo.elenco(c.id)), sobe = this.salarioDeCraque(j) - j.contrato.salario; return sobe > Math.max(0, sobra) ? `Não cabe na folha: sobe ${dinheiro(sobe)} por mês e restam ${dinheiro(Math.max(0, sobra))}.` : null; }
  cobrir(j: Jogador) { if (j.contrato) j.contrato.salario = this.salarioDeCraque(j); }
}

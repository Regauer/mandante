/** O rumo dos clubes com os anos: virar SAF, acertar a gestão ou entrar em crise. É o que renova as divisões (dados/projetos.json). */
import R from '../../dados/projetos.json';
import { criarRng, derivarSemente, type Rng } from '../nucleo/aleatoriedade/rng';
import { receitaMensalBase } from '../nucleo/gerador/universo';
import { overall } from '../nucleo/entidades/overall';
import type { Clube, Jogador, Projeto } from '../nucleo/entidades/tipos';
import { dinheiro, type Jogo } from './jogo';

export const NOME_PROJETO: Record<Projeto['tipo'], string> = { saf: 'SAF com dinheiro novo', gestao: 'Gestão elogiada', crise: 'Em crise' };

export class Projetos {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }
  private brasil(c: Clube) { return this.jogo.paisDo(c.id) === 'BRA'; }
  /** O projeto do clube, se ainda vale. */
  de(c: Clube): Projeto | null { return c.projeto && c.projeto.ate >= this.e.temporada ? c.projeto : null; }

  /** Todo mês sorteia quem muda de rumo. */
  mensal() {
    const e = this.e, rng = criarRng(derivarSemente(e.semente, 'projetos', e.dia)), caiu = new Set(e.historico.at(-1)?.rebaixados ?? []);
    for (const c of Object.values(e.clubes)) {
      const comp = e.competicoes[c.divisaoId]; if (!comp || this.de(c)) continue; const br = this.brasil(c), meu = c.id === e.gestor.clubeId;
      if (c.natureza !== 'saf') {
        const p = (br ? R.saf.chanceBrasil : R.saf.chanceFora) * (caiu.has(c.id) ? R.saf.seCaiu : 1) * ((c.financas.dividas ?? []).length ? R.saf.seDevendo : 1);
        if (rng.chance(p / 12)) { this.virarSaf(c, rng); continue; }
      }
      if (meu) continue;
      if (comp.nivel >= R.gestao.nivelMinimo && rng.chance(R.gestao.chance / 12)) this.comecar(c, 'gestao', rng, rng.pick(R.gestao.motivos));
      else if (comp.nivel <= R.crise.nivelMaximo && rng.chance(R.crise.chance / 12)) this.comecar(c, 'crise', rng, rng.pick(R.crise.motivos));
    }
  }

  virarSaf(c: Clube, rng: Rng) {
    const origem = rng.pick(R.saf.origens), antes = c.financas.saldo; c.natureza = 'saf';
    for (const d of c.financas.dividas ?? []) if (!d.emprestimo) { d.saldoDevedor = Math.round(d.saldoDevedor * R.saf.abateDivida); d.parcela = Math.round(d.parcela * R.saf.abateDivida); }
    this.comecar(c, 'saf', rng, origem, false); const entrou = c.financas.saldo - antes, meu = c.id === this.e.gestor.clubeId, br = this.brasil(c);
    if (!meu && !this.interessa(c)) return;
    this.jogo.mensagem(meu ? 'diretoria' : 'imprensa', br ? `${c.nomeCurto} vira SAF` : `${c.nomeCurto} tem novo dono`, `${br ? 'Os sócios aprovaram: o futebol do' : 'O'} ${c.nomeCurto} ${br ? 'agora é de' : 'foi comprado por'} ${origem}. ${meu ? `Entraram ${dinheiro(entrou)} no caixa e metade das dívidas antigas foi quitada. O dono quer resultado.` : `O investimento começa em ${dinheiro(entrou)}, e a promessa é subir de patamar em ${c.projeto!.ate - this.e.temporada} anos.`}`, meu);
  }

  private comecar(c: Clube, tipo: Projeto['tipo'], rng: Rng, motivo: string, avisa = true) {
    const r = R[tipo], [a, b] = r.anos, [m0, m1] = r.caixaEmMeses, meu = c.id === this.e.gestor.clubeId;
    c.projeto = { tipo, desde: this.e.temporada, ate: this.e.temporada + rng.int(a, b), motivo };
    this.jogo.lancar(c, tipo === 'crise' ? 'Dívidas cobradas' : 'Aporte de investidores', Math.round((receitaMensalBase(c, this.e.competicoes[c.divisaoId]) * rng.range(m0, m1)) / 10000) * 10000);
    c.financas.limiteFolha = Math.round((c.financas.limiteFolha * r.folha) / 1000) * 1000; if (!meu) c.perfilIA = tipo === 'crise' ? 'conservador' : 'comprador';
    if (avisa && this.interessa(c)) this.jogo.mensagem('imprensa', tipo === 'crise' ? `Crise no ${c.nomeCurto}` : `${c.nomeCurto}, a surpresa`, `${motivo}${tipo === 'crise' ? ' A direção vai vender jogadores para fechar as contas.' : ''}`, false);
  }
  /** Vira notícia o que é do país do gestor, da primeira à terceira divisão ou da divisão dele, com limite por ano. */
  private interessa(c: Clube): boolean {
    const gid = this.e.gestor.clubeId; if (!gid) return false; const meu = this.e.competicoes[this.jogo.clube(gid).divisaoId], comp = this.e.competicoes[c.divisaoId], n = this.e.noticiasDeProjeto; if (this.jogo.paisDo(gid) !== this.jogo.paisDo(c.id) || (comp.nivel > 3 && comp.nivel !== meu.nivel)) return false;
    const ja = n?.temporada === this.e.temporada ? n.n : 0; if (ja >= R.noticiaPorAno) return false; this.e.noticiasDeProjeto = { temporada: this.e.temporada, n: ja + 1 }; return true;
  }

  /** Virada do ano: quem está em alta se reforça e ganha nome; quem está em crise vende. */
  virarAno() {
    const e = this.e, rng = criarRng(derivarSemente(e.semente, 'projetos-ano', e.temporada));
    const antes = e.historico.at(-1); this.indice = null;
    // quem caiu desmancha o time, quem subiu se reforça para a divisão nova
    if (antes) for (const c of Object.values(e.clubes)) {
      if (c.id === e.gestor.clubeId || this.de(c)?.tipo === 'saf') continue; const comp = e.competicoes[c.divisaoId]; if (comp.nivel > 4) continue;
      if (antes.rebaixados.includes(c.id) && rng.chance(R.caiu.chance)) { this.vender(c, rng.int(R.caiu.vendas[0], R.caiu.vendas[1]), R.caiu.desconto); c.reputacao = Math.max(10, c.reputacao + R.caiu.fama); }
      else if (antes.acessos.includes(c.id)) { this.jogo.lancar(c, 'Premiação', Math.round((receitaMensalBase(c, comp) * R.subiu.caixaEmMeses) / 10000) * 10000); c.financas.limiteFolha = Math.max(c.financas.limiteFolha, Math.round(receitaMensalBase(c, comp) / 1000) * 1000); c.reputacao = Math.min(95, c.reputacao + R.subiu.fama); this.reforcar(c, rng.int(R.subiu.reforcos[0], R.subiu.reforcos[1])); }
    }
    for (const c of Object.values(e.clubes)) {
      if (!c.projeto) continue; if (c.projeto.ate < e.temporada) { delete c.projeto; continue; }
      const r = R[c.projeto.tipo], comp = e.competicoes[c.divisaoId], receita = receitaMensalBase(c, comp), meu = c.id === e.gestor.clubeId; c.reputacao = Math.max(10, Math.min(95, Math.round(c.reputacao + r.fama)));
      if (meu) { if (c.projeto.tipo === 'saf') this.jogo.lancar(c, 'Aporte de investidores', Math.round((receita * 3) / 10000) * 10000); continue; }
      if (c.projeto.tipo === 'crise') { this.vender(c, rng.int(R.crise.vendasPorAno[0], R.crise.vendasPorAno[1])); c.financas.limiteFolha = Math.round((Math.min(c.financas.limiteFolha, receita) * r.folha) / 1000) * 1000; continue; }
      const alta = R[c.projeto.tipo]; c.nivelTreino = Math.min(92, c.nivelTreino + alta.estrutura); c.nivelBase = Math.min(92, c.nivelBase + alta.estrutura);
      c.financas.limiteFolha = Math.round((Math.max(c.financas.limiteFolha, receita) * r.folha) / 1000) * 1000; if (c.projeto.tipo === 'saf') this.jogo.lancar(c, 'Aporte de investidores', Math.round((receita * 4) / 10000) * 10000);
      this.reforcar(c, rng.int(alta.reforcosPorAno[0], alta.reforcosPorAno[1]));
    }
  }

  /** Troca os piores titulares por gente melhor de clubes do mesmo tamanho ou menores, no mesmo país. */
  reforcar(c: Clube, n: number, op: { livre?: boolean; acima?: number; caixa?: number } = {}): Jogador[] {
    const novos: Jogador[] = [], pais = this.jogo.paisDo(c.id), teto = this.jogo.mercado.tetoDoClube(c.id) + 2 + (op.acima ?? 0); let caixa = Math.max(0, c.financas.saldo) * (op.caixa ?? 0.8);
    for (let k = 0; k < n; k++) {
      const elenco = this.jogo.elenco(c.id), por = new Map<string, number>(); for (const j of elenco) por.set(j.posicao, Math.max(por.get(j.posicao) ?? 0, overall(j)));
      const fracas = [...por].sort((a, b) => a[1] - b[1]).slice(0, 4); let melhor: { j: Jogador; preco: number; ganho: number } | null = null;
      for (const [pos, tem] of fracas) for (const [j, g] of this.daPosicao(pos)) {
        if (g < tem + R.avancoMinimo || g > teto || j.clubeId === c.id || j.clubeId === this.e.gestor.clubeId || j.emprestimo || (melhor && g - tem <= melhor.ganho) || this.e.jogadores[j.id] !== j) continue; const dono = j.clubeId ? this.jogo.clube(j.clubeId) : null;
        if (dono && (!op.livre && this.jogo.paisDo(dono.id) !== pais || dono.reputacao > c.reputacao + R.folgaDeFama || this.jogo.elenco(dono.id).length < 21)) continue; const preco = dono ? this.jogo.mercado.precoMinimo(j) : 0; if (preco > caixa) continue;
        const ganho = g - tem - preco / 4e7; if (!melhor || ganho > melhor.ganho) melhor = { j, preco, ganho };
      }
      if (!melhor) return novos; caixa -= melhor.preco; const { j, preco } = melhor, salario = Math.round(Math.max(j.contrato?.salario ?? 0, this.jogo.demandaSalarial(j, c)) / 500) * 500;
      this.jogo.mercado.transferir(j, j.clubeId ? this.jogo.clube(j.clubeId) : null, c, preco, { salario, fim: this.e.temporada + 3 }); novos.push(j);
    }
    return novos;
  }
  /** Jogadores por posição, com o geral já contado. Trocar de clube não muda nenhum dos dois, então vale para o dia inteiro. Refazer a cada compra tomava 30 s da virada do ano. */
  private indice: { dia: number; m: Map<string, [Jogador, number][]> } | null = null;
  private daPosicao(pos: string): [Jogador, number][] {
    if (!this.indice || this.indice.dia !== this.e.dia) { const m = new Map<string, [Jogador, number][]>(); for (const j of Object.values(this.e.jogadores)) (m.get(j.posicao) ?? m.set(j.posicao, []).get(j.posicao)!).push([j, overall(j)]); this.indice = { dia: this.e.dia, m }; } return this.indice.m.get(pos) ?? [];
  }

  /** Vende os mais caros para quem pode pagar, com desconto. */
  private vender(c: Clube, n: number, desconto = R.crise.descontoNaVenda) {
    const compradores = Object.values(this.e.clubes).filter((x) => x.id !== c.id && x.id !== this.e.gestor.clubeId && x.reputacao >= c.reputacao - 12 && this.de(x)?.tipo !== 'crise');
    for (const j of [...this.jogo.elenco(c.id)].filter((x) => !x.emprestimo && x.contrato).sort((a, b) => overall(b) - overall(a)).slice(0, n)) {
      const preco = Math.round((this.jogo.mercado.precoMinimo(j) * desconto) / 10000) * 10000, g = overall(j), quer = compradores.filter((x) => this.jogo.elenco(x.id).length < 31 && x.financas.saldo > preco && this.jogo.mercado.tetoDoClube(x.id) >= g - 1).sort((a, b) => Math.abs(a.reputacao - c.reputacao - 4) - Math.abs(b.reputacao - c.reputacao - 4))[0];
      if (quer) this.jogo.mercado.transferir(j, c, quer, preco, { salario: Math.round(Math.max(j.contrato!.salario, this.jogo.demandaSalarial(j, quer)) / 500) * 500, fim: this.e.temporada + 3 });
    }
  }
}

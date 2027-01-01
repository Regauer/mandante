/** Revelações: quem é jovem e se destaca na sua divisão ganha teto no fim do ano, e os clubes de cima vão atrás dele na janela seguinte. É assim que alguém da Série D chega à A. */
import { somarNaEscala } from '../nucleo/entidades/escala';
import evolucao from '../../dados/evolucao.json';
import regras from '../../dados/mercado.json';
import { clamp } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { Clube, Jogador } from '../nucleo/entidades/tipos';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { estimarPotencial } from '../nucleo/gerador/jogador';
import type { Jogo } from './jogo';

const R = evolucao.revelacoes;
export class Joias {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }
  private degrau(c: Clube) { const x = this.e.competicoes[c.divisaoId]; return x && !x.continental && !x.estadual ? { pais: x.pais ?? 'BRA', nivel: x.nivel } : null; }

  /** Fim da temporada: os melhores jovens de cada divisão, pela nota média do ano. */
  revelar() {
    const grupos = new Map<string, Jogador[]>(), nota = (j: Jogador) => j.temporada.notaSoma / Math.max(1, j.temporada.jogos);
    for (const j of Object.values(this.e.jogadores)) {
      if (!j.clubeId || this.jogo.idade(j) > R.idadeMaxima || j.temporada.jogos < R.jogos) continue; const d = this.degrau(this.jogo.clube(j.clubeId)); if (!d) continue;
      const k = `${d.pais}:${d.nivel}`; (grupos.get(k) ?? grupos.set(k, []).get(k)!).push(j);
    }
    const rng = this.jogo.rng; this.e.revelacoes = [];
    for (const [k, l] of grupos) {
      for (const j of l.filter((x) => nota(x) >= R.nota).sort((a, b) => nota(b) - nota(a) || (a.id < b.id ? -1 : 1)).slice(0, Math.ceil(l.length * R.fatia))) {
        const idade = this.jogo.idade(j), fator = R.idades.find(([ate]) => idade <= ate)![1], sobe = rng.range(R.sobe[0], R.sobe[1]) * fator * clamp((R.teto - j.ocultos.potencial) / 20, 0, 1);
        j.potBase = somarNaEscala(j.potBase ?? j.ocultos.potencial, sobe); j.ocultos.potencial = clamp(somarNaEscala(j.ocultos.potencial, sobe), overall(j), 97); j.potEstimado = estimarPotencial(rng, j, this.e.temporada, this.e.modo.larguraOlheiro); this.e.revelacoes.push(j.id);
      }
      // o jornal conta quem brilhou nas divisões de acesso do seu país: é uma lista de compras
      const [pais, nivel] = k.split(':'); if (nivel !== '2' && nivel !== '3') continue; const meu = this.jogo.clubeDoGestor(); if (!meu || (this.degrau(meu)?.pais ?? 'BRA') !== pais) continue;
      const nomes = this.e.revelacoes.map((id) => this.e.jogadores[id]).filter((j) => l.includes(j)).sort((a, b) => nota(b) - nota(a)).slice(0, 5); if (!nomes.length) continue;
      const liga = this.e.competicoes[this.jogo.clube(nomes[0].clubeId!).divisaoId].nomeCurto; this.jogo.mensagem('imprensa', `As revelações da ${liga}`, `${nomes.map((j) => `${j.apelido} (${this.jogo.clube(j.clubeId!).nomeCurto}, ${j.posicao}, ${this.jogo.idade(j)} anos)`).join('; ')}. Clubes de divisões maiores já perguntam por eles.`, false);
    }
  }

  /** Uma vez por semana com a janela aberta: clubes de divisão maior do mesmo país contratam revelações que cabem no elenco e no bolso. */
  garimpar() {
    const lista = this.e.revelacoes; if (!lista?.length) return; const rng = this.jogo.rng, m = this.jogo.mercado, meu = this.e.gestor.clubeId; let feitas = 0;
    for (const id of rng.shuffle([...lista])) {
      if (feitas >= R.porSemana) break; const j = this.e.jogadores[id], de = j?.clubeId ? this.jogo.clube(j.clubeId) : null, d = de && this.degrau(de);
      if (!j || !de || !d || d.nivel <= 1 || de.id === meu || j.emprestimo || this.jogo.pre.de(id) || (this.e.transferencias ?? []).some((t) => t.jogadorId === id && this.e.dia - t.dia < 180)) continue;
      if (!rng.chance(R.chance)) continue; const preco = Math.round(m.valor(j) * R.preco / 10000) * 10000, o = overall(j);
      const cand = Object.values(this.e.clubes).filter((c) => { const x = c.id !== meu && this.degrau(c); if (!x || x.pais !== d.pais || x.nivel >= d.nivel || m.podeGastar(c) < preco) return false; const l = this.jogo.elenco(c.id); if (l.length >= regras.maxElenco - 16) return false;
        const media = m.nivelDoClube(c.id).media; return o >= media - R.folga && j.ocultos.potencial >= media; });
      if (!cand.length) continue; const c = rng.weighted(cand, (x) => (this.degrau(x)!.nivel === d.nivel - 1 ? 3 : 1));
      const salario = Math.round(Math.max((j.contrato?.salario ?? 0) * 1.2, this.jogo.demandaSalarial(j, c)) / 500) * 500; if (folhaSalarial(this.jogo.elenco(c.id)) + salario > c.financas.limiteFolha * 1.05) continue;
      m.transferir(j, de, c, preco, { salario, fim: this.e.temporada + rng.int(3, 4) }); feitas++;
    }
  }
}

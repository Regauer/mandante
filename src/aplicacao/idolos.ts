/** O que acontece ao longo do ano com quem você treina: craque e técnico do mês na sua liga, e a despedida de quem fez história (dados/feitos.json). */
import R from '../../dados/feitos.json';
import { clamp } from '../nucleo/aleatoriedade/rng';
import { chanceAposentadoria } from '../nucleo/desenvolvimento/evolucao';
import type { DoMes, Jogador, Membro } from '../nucleo/entidades/tipos';
import { diaDe, partes } from '../nucleo/tempo/datas';
import type { Jogo } from './jogo';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const nomeDoMes = (m: number) => MESES[m - 1];
const CARGOS_DE_IDOLO = ['jovens', 'fundamentos', 'auxiliar'] as const;

export class Idolos {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }

  // ---------------------------------------------------------------- melhores do mês
  /** Primeiro dia do mês: elege os melhores do mês que passou na liga do gestor e guarda a conta para o próximo. */
  mensal() {
    const meu = this.jogo.clubeDoGestor(); if (!meu) return; const liga = meu.divisaoId, k = this.jogo.premios.chave(liga), hoje = partes(this.e.dia), ano = hoje.mes === 1 ? hoje.ano - 1 : hoje.ano, mes = hoje.mes === 1 ? 12 : hoje.mes - 1, clubes = new Set(this.e.competicoes[liga]?.clubes ?? []);
    const antes = this.e.contaDoMes, vale = antes?.liga === k && antes.ano === ano, dados = Object.values(this.e.jogadores).flatMap((j) => { const n = j.porComp?.[k]; return n && j.clubeId && clubes.has(j.clubeId) ? [{ j, n }] : []; });
    const fez = vale ? dados.map(({ j, n }) => { const a = antes.n[j.id] ?? [0, 0, 0, 0]; return { j, jogos: n[0] - a[0], gols: n[1] - a[1], assist: n[2] - a[2], notas: n[3] - a[3] }; }).filter((x) => x.jogos >= R.mes.jogos) : [];
    this.e.contaDoMes = { liga: k, ano: hoje.ano, n: Object.fromEntries(dados.map(({ j, n }) => [j.id, n.slice(0, 4)])) };
    if (!fez.length) return; const ultimo = this.e.doMes?.[0], nota = (x: (typeof fez)[number]) => x.notas / x.jogos;
    const pontos = (x: (typeof fez)[number]) => (nota(x) - 6) + (x.gols * R.mes.gol + x.assist * R.mes.assistencia) / Math.max(3, x.jogos), c = fez.filter((x) => x.j.id !== ultimo?.craqueId).sort((a, b) => pontos(b) - pontos(a) || (a.j.id < b.j.id ? -1 : 1))[0]; if (!c) return;
    const tecnico = this.tecnico(liga, [...clubes], diaDe(ano, mes, 1), this.e.dia), r: DoMes = { ano, mes, liga, craqueId: c.j.id, craque: c.j.apelido, clubeId: c.j.clubeId!, jogos: c.jogos, gols: c.gols, assistencias: c.assist, nota: Math.round(nota(c) * 10) / 10, tecnicoDe: tecnico?.id, pontos: tecnico?.pontos, deJogos: tecnico?.jogos };
    this.e.doMes = [r, ...(this.e.doMes ?? [])].slice(0, 24); this.contar(r, meu.id);
  }
  /** Quem somou mais pontos do que o elenco prometia. Assim o time que sobra não ganha todo mês. */
  private tecnico(liga: string, clubes: string[], de: number, ate: number): { id: string; pontos: number; jogos: number } | null {
    const forca = new Map(clubes.map((id) => [id, this.jogo.forcaElenco(id)])), conta = new Map<string, { pontos: number; jogos: number; esperado: number }>();
    for (const p of this.e.partidas) {
      if (!p.jogada || !p.placar || p.competicaoId !== liga || p.dia < de || p.dia >= ate) continue;
      for (const l of [0, 1] as const) { const id = l ? p.visitanteId : p.mandanteId, adv = l ? p.mandanteId : p.visitanteId, s = p.placar[l] - p.placar[1 - l], x = conta.get(id) ?? conta.set(id, { pontos: 0, jogos: 0, esperado: 0 }).get(id)!; x.jogos++; x.pontos += s > 0 ? 3 : s === 0 ? 1 : 0; x.esperado += clamp(1.38 + ((forca.get(id) ?? 0) - (forca.get(adv) ?? 0)) * R.mes.porForca + (l ? -0.25 : 0.25), 0.4, 2.75); }
    }
    const v = [...conta].filter(([, x]) => x.jogos >= R.mes.jogos && x.pontos / x.jogos >= R.mes.minimoTecnico).sort((a, b) => (b[1].pontos - b[1].esperado) / b[1].jogos - (a[1].pontos - a[1].esperado) / a[1].jogos)[0];
    return v ? { id: v[0], pontos: v[1].pontos, jogos: v[1].jogos } : null;
  }
  /** Só vira recado quando é com você; os outros meses ficam em Troféus e recordes, Prêmios. */
  private contar(r: DoMes, meu: string) {
    const nome = nomeDoMes(r.mes), liga = this.jogo.copas.nome(r.liga), j = this.e.jogadores[r.craqueId], q = (n: number, um: string, mais: string) => `${n} ${n === 1 ? um : mais}`, gol = [r.gols ? q(r.gols, 'gol', 'gols') : '', r.assistencias ? q(r.assistencias, 'assistência', 'assistências') : ''].filter(Boolean).join(' e ');
    if (r.clubeId === meu && j) {
      j.moral = clamp(j.moral + R.mes.moral, 0, 100); this.jogo.memoria.guardar({ tipo: 'craque-mes', titulo: `Craque de ${nome}`, texto: `${r.craque}, ${gol || `nota ${String(r.nota).replace('.', ',')}`}`, jogadorId: j.id, clubeId: meu, peso: 4 });
      this.jogo.mensagem('imprensa', `${r.craque} é o craque de ${nome}`, `${j.nome} foi eleito o melhor do mês: ${liga}.\n${q(r.jogos, 'jogo', 'jogos')}${gol ? `, ${gol}` : ''}, nota média ${String(r.nota).replace('.', ',')}. A moral dele subiu.`, false, j.id);
    }
    if (r.tecnicoDe === meu) {
      this.jogo.vivencia.ganhar(R.mes.xp); this.jogo.mudarConfianca(R.mes.confianca); this.jogo.memoria.guardar({ tipo: 'tecnico-mes', titulo: `Técnico de ${nome}`, texto: `${r.pontos} pontos em ${r.deJogos} jogos`, clubeId: meu, peso: 4 });
      this.jogo.mensagem('imprensa', `Você é o técnico de ${nome}`, `Foram ${r.pontos} pontos em ${r.deJogos} jogos, mais do que o elenco prometia. O prêmio é da sua liga: ${liga}. A diretoria gostou.`, false);
    }
  }

  // ---------------------------------------------------------------- despedida
  /** No fim do ano, quem fez história com você avisa que vai parar: dá tempo de se despedir. */
  avisarDespedidas() {
    const meu = this.jogo.clubeDoGestor(); if (!meu) return;
    for (const j of this.jogo.elenco(meu.id)) {
      if (j.emprestimo || this.jogo.idade(j) < R.despedida.idade || j.despedida?.ano === this.e.temporada) continue; const n = this.jogo.memoria.noClube(j); if (n.jogos < R.despedida.jogos) continue;
      // na virada ele já terá um ano a mais: é essa a idade que conta
      const para = this.jogo.rng.chance(chanceAposentadoria(j, this.jogo.idade(j) + 1, false)); j.despedida = { ano: this.e.temporada, para }; if (!para) continue;
      this.jogo.vivencia.conversar('despedida', j, `Vou parar no fim do ano. Foram ${n.jogos} jogos${n.gols ? ` e ${n.gols} ${n.gols === 1 ? 'gol' : 'gols'}` : ''} com você, e quero sair por aqui.`);
    }
  }
  /** O cargo em que ele ajudaria mais, e com quantas estrelas. Null quando a comissão já é melhor que ele. */
  vagaNaComissao(j: Jogador): { cargo: (typeof CARGOS_DE_IDOLO)[number]; estrelas: number } | null {
    const estrelas = clamp(Math.round((j.pers.profissionalismo + j.atr.lideranca) / 2 / 20), 2, 4), l = CARGOS_DE_IDOLO.map((cargo) => ({ cargo, tem: this.jogo.comissao.membro(cargo).estrelas })).sort((a, b) => a.tem - b.tem)[0]; return l.tem <= estrelas ? { cargo: l.cargo, estrelas } : null;
  }
  convidar(j: Jogador) { if (j.despedida) j.despedida.comissao = true; }
  /** Passa a camisa ao garoto mais promissor da base, que cresce olhando para ele. */
  herdeiro(): Jogador | null { return [...this.jogo.base()].sort((a, b) => b.potEstimado[1] - a.potEstimado[1])[0] ?? null; }
  passarCamisa() { const g = this.herdeiro(); if (!g) return; g.pers.profissionalismo = clamp(g.pers.profissionalismo + 12, 1, 100); g.ocultos.potencial = Math.max(g.ocultos.potencial, Math.min(90, g.ocultos.potencial + 2)); }

  /** Na virada: null = a sorte de sempre decide; senão, vale o que ele disse na despedida. */
  decidido(j: Jogador): boolean | null { return j.despedida?.ano === this.e.temporada - 1 ? j.despedida.para : null; }
  parou(j: Jogador) {
    const n = this.jogo.memoria.noClube(j), g = this.e.gestor; if (!g.clubeId) return; const v = j.despedida?.comissao ? this.vagaNaComissao(j) : null;
    if (j.despedida?.para) this.jogo.memoria.guardar({ tipo: 'despedida', titulo: 'Fim de uma história', texto: `${j.apelido}, ${n.jogos} jogos${n.gols ? ` e ${n.gols} ${n.gols === 1 ? 'gol' : 'gols'}` : ''} com você`, clubeId: g.clubeId, peso: 8 });
    if (v) { const m: Membro = { nome: j.nome, semente: `idolo:${j.id}`, idade: this.jogo.idade(j), estrelas: v.estrelas, escola: this.jogo.clubeDoGestor()!.tatica.estilo ?? 'equilibrado', ate: Math.min(5, v.estrelas + 1), desde: this.e.dia }; g.comissao = { ...g.comissao, [v.cargo]: m }; }
  }
}

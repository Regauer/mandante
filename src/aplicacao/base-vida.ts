/** A vida na base: o que se descobre de cada garoto com o tempo, os jogos do sub-20 e o veterano que serve de exemplo. */
import regras from '../../dados/base.json';
import { clamp, criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import { categoriasDa, notaCategoria } from '../nucleo/entidades/categorias';
import { overall, overallAtributos } from '../nucleo/entidades/overall';
import { funcoesDa, notaFuncao } from '../nucleo/entidades/funcoes';
import { NOME_POSICAO, POSICOES, type Jogador } from '../nucleo/entidades/tipos';
import { estimarPotencial } from '../nucleo/gerador/jogador';
import type { Jogo } from './jogo';

const D = regras.descoberta, S = regras.sub20, M = regras.mentor;
export type Etapa = 'forte' | 'notas' | 'jeito' | 'fraco' | 'teto' | 'posicao' | 'dom';
export interface Descoberta { id: Etapa; nome: string; em: number; sabe: boolean; texto: string }
const NOMES: Record<Etapa, string> = { forte: 'O que faz melhor', notas: 'Notas por área', jeito: 'Como ele é', fraco: 'O que precisa melhorar', teto: 'Até onde pode ir', posicao: 'Outra posição', dom: 'Um dom' };
/** Personalidade em palavras, do traço mais marcante para o menos. */
const JEITO: [keyof Jogador['pers'], string, string][] = [['profissionalismo', 'é o primeiro a chegar ao treino', 'precisa ser cobrado para treinar'], ['ambicao', 'quer chegar longe e tem pressa', 'não tem pressa para subir'], ['lealdade', 'é apegado ao clube', 'trocaria de clube sem pensar muito'], ['temperamento', 'perde a cabeça quando é provocado', 'é calmo até demais'], ['adaptabilidade', 'se adapta rápido a qualquer lugar', 'sente falta de casa'], ['pressao', 'cresce em jogo grande', 'sente jogo grande']];

export class VidaDaBase {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }
  sabe(j: Jogador): number { return Math.round(j.conhecido ?? D.antigos); }
  dePerto(): Jogador[] { return this.jogo.base().filter((j) => j.dePerto); }
  observar(id: string): { ok: boolean; motivo: string } {
    const j = this.jogo.base().find((x) => x.id === id); if (!j) return { ok: false, motivo: 'Ele não está na base.' }; if (j.dePerto) { delete j.dePerto; return { ok: true, motivo: `A comissão voltou a ver ${j.apelido} no ritmo normal.` }; }
    if (this.dePerto().length >= D.vagas) return { ok: false, motivo: `Dá para acompanhar ${D.vagas} de perto por vez. Libere um antes.` }; j.dePerto = true; return { ok: true, motivo: `${j.apelido} passa a ser acompanhado de perto: as descobertas chegam ${String(D.dePerto).replace('.', ',')} vezes mais rápido.` };
  }
  /** Tudo o que dá para saber dele, na ordem em que aparece. O que falta mostra só em quanto do caminho sai. */
  descobertas(j: Jogador): Descoberta[] {
    const s = this.sabe(j), f = funcoesDa(j.posicao).map((x) => ({ nome: x.nome.toLowerCase(), n: notaFuncao(x.id, (a) => j.atr[a]) })).sort((a, b) => b.n - a.n), traco = JEITO.map(([k, alto, baixo]) => ({ d: Math.abs(j.pers[k] - 52), t: j.pers[k] >= 52 ? alto : baixo })).sort((a, b) => b.d - a.d);
    const outra = POSICOES.filter((p) => p !== j.posicao && (p === 'GOL') === (j.posicao === 'GOL')).map((p) => ({ p, n: overallAtributos(j.atr, p) })).sort((a, b) => b.n - a.n)[0], o = Math.round(overall(j)), teto = j.potEstimado;
    const texto: Record<Etapa, string> = {
      forte: `${f[0].nome[0].toUpperCase()}${f[0].nome.slice(1)}${f[1] ? `, e também ${f[1].nome}` : ''}.`, notas: categoriasDa(j.posicao).map((c) => `${c.nome} ${notaCategoria(c, (a) => j.atr[a])}`).join(', '), jeito: `${traco[0].t[0].toUpperCase()}${traco[0].t.slice(1)} e ${traco[1].t}.`, fraco: `${f.at(-1)!.nome[0].toUpperCase()}${f.at(-1)!.nome.slice(1)}.`,
      teto: teto[1] - o >= 18 ? `Pode ser muito mais do que é hoje: de ${teto[0]} a ${teto[1]}.` : `A comissão aposta em algo entre ${teto[0]} e ${teto[1]}.`, posicao: outra && outra.n >= overallAtributos(j.atr, j.posicao) - 4 ? `Renderia bem de ${NOME_POSICAO[outra.p].toLowerCase()}. Dá para ensinar.` : 'Rende mesmo é na posição dele.', dom: this.dom(j) };
    return (Object.keys(NOMES) as Etapa[]).map((id) => ({ id, nome: NOMES[id], em: D.etapas[id], sabe: s >= D.etapas[id], texto: texto[id] })).sort((a, b) => a.em - b.em);
  }
  private dom(j: Jogador): string { const x = j.ocultos; return x.jogosGrandes >= 68 ? 'Aparece quando o jogo pesa.' : x.consistencia >= 68 ? 'Quase nunca joga mal.' : x.versatilidade >= 68 ? 'Aprende posição nova com facilidade.' : x.propensaoLesao <= 32 ? 'Corpo de ferro: raramente se machuca.' : x.propensaoLesao >= 72 ? 'Atenção: o corpo dele reclama fácil.' : x.consistencia <= 32 ? 'Alterna dias brilhantes e dias apagados.' : 'Nada fora do comum, e isso também é bom de saber.'; }

  /** Jogo grande dos garotos: a comissão aprende sobre todos de uma vez. */
  rodagem(v: number) { for (const j of this.jogo.base()) { this.conhecer(j, v); (j.sub20 ??= { jogos: 0, gols: 0, assist: 0, notaSoma: 0 }).jogos++; j.sub20.notaSoma += 6.6; } }
  chegou(j: Jogador) { j.conhecido = 0; this.reestimar(j, D.larguraNoComeco); }
  private reestimar(j: Jogador, larg: number) { j.potEstimado = estimarPotencial(criarRng(derivarSemente(this.e.semente, 'teto-base', j.id, Math.round(larg * 100))), j, this.e.temporada, this.e.modo.larguraOlheiro * larg); }
  private conhecer(j: Jogador, v: number) {
    const antes = j.conhecido ?? D.antigos, depois = Math.min(100, antes + v); j.conhecido = Math.round(depois * 100) / 100;
    for (const id of Object.keys(D.etapas) as Etapa[]) if (antes < D.etapas[id] && depois >= D.etapas[id]) { if (id === 'notas') this.reestimar(j, 1); if (id === 'teto') this.reestimar(j, D.larguraNoFim); j.descobriu = { dia: this.e.dia, id }; }
  }
  diario() {
    const l = this.jogo.base(); if (!l.length) return; const ajuda = 1 + this.jogo.comissao.ganho('jovens'); for (const j of l) this.conhecer(j, D.porDia * (j.dePerto ? D.dePerto : 1) * ajuda);
    if (this.e.dia % S.dias === 0 && !this.e.calendario.temporadaEncerrada && l.length >= S.minimo) this.jogar(l);
  }
  /** Jogo do sub-20 a cada duas semanas: ninguém precisa clicar, e cada um ganha rodagem e números. O sorteio é à parte e não mexe no resto do mundo. */
  private jogar(l: Jogador[]) {
    const meu = this.jogo.clubeDoGestor()!, rng = criarRng(derivarSemente(this.e.semente, 'sub20', this.e.dia)), vizinhos = this.jogo.competicaoDoClube(meu.id).clubes.filter((c) => c !== meu.id); if (!vizinhos.length) return; const adv = this.jogo.clube(rng.pick(vizinhos));
    const media = l.map((j) => overall(j)).sort((a, b) => b - a).slice(0, 8).reduce((a, b, _i, t) => a + b / t.length, 0), deles = S.base + adv.nivelBase * S.porNivel, d = clamp((media - deles) / 14, -1, 1), gols = (m: number) => { let g = 0, p = Math.exp(-m), s = p; const u = rng.next(); while (u > s && g < 8) { g++; p *= m / g; s += p; } return g; };
    const placar: [number, number] = [gols(1.5 * Math.exp(d * 0.7)), gols(1.4 * Math.exp(-d * 0.7))], quem = new Map<string, { gols: number; assist: number }>(), peso = (j: Jogador) => ({ GOL: 0.01, ZAG: 0.4, LD: 0.4, LE: 0.4, VOL: 0.6, MC: 1.2, MEI: 2.4, PD: 2.8, PE: 2.8, ATA: 3.6 })[j.posicao] * (0.5 + j.atr.finalizacao / 100);
    const conta = (id: string) => quem.get(id) ?? quem.set(id, { gols: 0, assist: 0 }).get(id)!; for (let g = 0; g < placar[0]; g++) { if (!rng.chance(S.golDosSeus)) continue; const a = rng.weighted(l, peso); conta(a.id).gols++; const o = l.filter((x) => x !== a); if (o.length && rng.chance(0.6)) conta(rng.pick(o).id).assist++; }
    let melhor = l[0], topo = 0; for (const j of l) { const q = quem.get(j.id), nota = clamp(6.4 + (overall(j) - deles) / 28 + Math.sign(placar[0] - placar[1]) * 0.25 + (q?.gols ?? 0) * 0.8 + (q?.assist ?? 0) * 0.4 + rng.normal(0, 0.45), 4, 10), n = (j.sub20 ??= { jogos: 0, gols: 0, assist: 0, notaSoma: 0 }); n.jogos++; n.gols += q?.gols ?? 0; n.assist += q?.assist ?? 0; n.notaSoma = Math.round((n.notaSoma + nota) * 10) / 10; if (nota > topo) { topo = nota; melhor = j; } this.conhecer(j, D.jogo * (j.dePerto ? D.dePerto : 1)); }
    this.e.jogosBase = [{ dia: this.e.dia, advId: adv.id, placar, melhorId: melhor.id, nota: Math.round(topo * 10) / 10, gols: [...quem].filter(([, q]) => q.gols).map(([id, q]) => [id, q.gols] as [string, number]) }, ...(this.e.jogosBase ?? [])].slice(0, S.guarda);
  }

  // ---------- veterano de exemplo
  mentores(): Jogador[] { const g = this.e.gestor.clubeId; return g ? this.jogo.elenco(g).filter((j) => (this.jogo.idade(j) >= M.idade && j.pers.profissionalismo >= M.profissional) || !!j.topo).sort((a, b) => b.pers.profissionalismo - a.pers.profissionalismo) : []; }
  /** Garotos sem um veterano por perto, do mais promissor ao menos. */
  semVeterano(): Jogador[] { return this.jogo.base().filter((j) => !this.mentorDe(j)).sort((a, b) => b.potEstimado[1] - a.potEstimado[1]); }
  mentorDe(j: Jogador): Jogador | null { return j.mentorId ? this.mentores().find((x) => x.id === j.mentorId) ?? null : null; }
  darMentor(id: string, mentorId: string | null): { ok: boolean; motivo: string } {
    const j = this.jogo.base().find((x) => x.id === id), m = this.mentores().find((x) => x.id === mentorId); if (!j) return { ok: false, motivo: 'Ele não está na base.' }; if (!mentorId) { delete j.mentorId; return { ok: true, motivo: `${j.apelido} segue sem um veterano por perto.` }; } if (!m) return { ok: false, motivo: 'Esse veterano não pode ajudar agora.' };
    const outro = this.jogo.base().find((x) => x.mentorId === m.id && x.id !== id); if (outro) delete outro.mentorId; j.mentorId = m.id; return { ok: true, motivo: `${m.apelido} vai cuidar de ${j.apelido}${outro ? ` no lugar de ${outro.apelido}` : ''}. O garoto fica mais profissional a cada mês.` };
  }
  mensal() { for (const j of this.jogo.base()) { const m = this.mentorDe(j); if (!m) continue; const falta = m.pers.profissionalismo - j.pers.profissionalismo; if (falta > 0) j.pers.profissionalismo = Math.round(Math.min(m.pers.profissionalismo, j.pers.profissionalismo + M.porMes)); if (j.pers.temperamento > 55) j.pers.temperamento -= 1; } }
}

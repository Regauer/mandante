/** O que dá vontade de continuar: nível e talentos do gestor, desafios do mês, acontecimentos com escolhas e próximas marcas. */
import { CARGOS } from './comissao';
import { CARACTERISTICAS } from '../nucleo/entidades/caracteristicas';
import { efeitoDosTracos, type EfeitoTraco } from './tracos-tecnico';
import desafiosJson from '../../dados/desafios.json';
import eventosJson from '../../dados/eventos.json';
import { perfilDe } from './comeco';
import talentosJson from '../../dados/talentos.json';
import { clamp } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { Desafio, Jogador, PapelId, NivelDesafio, Partida } from '../nucleo/entidades/tipos';
import { receitaMensalBase } from '../nucleo/gerador/universo';
import { partes } from '../nucleo/tempo/datas';
import { dinheiro, type Jogo } from './jogo';
import { papel } from './negocios';
import { CONVERSAS } from './vestiario';

interface Efeito { moral?: number; elenco?: number; condicao?: number; confianca?: number; caixa?: number; potencial?: number; ritmo?: number; /** Adianta (ou atrasa) os treinos em curso. */ treino?: number; promessa?: PapelId; aumento?: boolean; aumentoJusto?: boolean; /** Cobre a oferta do clube de fora. */ cobre?: boolean; /** Quem passou do limite volta aos poucos. */ ajusta?: boolean; /** Começa a treinar uma característica. */ aprende?: boolean; /** Vira o exemplo de um garoto da base. */ mentor?: boolean; /** Vai para a comissão quando parar. */ convida?: boolean; /** Deixa a camisa para um garoto da base. */ herda?: boolean; venda?: boolean }
interface Opcao extends Efeito { rotulo: string; saida: string; risco?: Efeito & { chance: number; saida: string }; /** Acontecimento que esta escolha puxa dias depois. */ depois?: { id: string; dias: number } }
/** Uma consequência, pronta para a tela. */
export interface Consequencia { texto: string; tom: 'pos' | 'neg' | 'neutro' }
interface ModeloEvento { /** Só acontece nesta situação (goleada sofrida, véspera de clássico, folga no calendário...). */ gatilho?: string; /** Só aparece puxado por outro. */ soDepois?: boolean; /** Energia só de quem está na história, não do elenco. */ soEle?: boolean; id: string; quem: string; de: string; titulo: string; texto: string; opcoes: Opcao[] }
export const TALENTOS = talentosJson.talentos;
export type TalentoId = 'negociador' | 'motivador' | 'formador' | 'preparador' | 'financista' | 'paizao' | 'olheiro' | 'vendedor' | 'marqueteiro' | 'disciplinador' | 'carismatico' | 'professor';
const XP = talentosJson.xp, EV = eventosJson.eventos as ModeloEvento[];
interface ModeloDesafio { id: string; titulo: string; texto: string; alvos?: number[]; porJogo?: number; minimo?: number; premio: number }
const DESAFIOS = desafiosJson as Record<NivelDesafio, ModeloDesafio[]>;
const PESO_DESAFIO: Record<NivelDesafio, number> = { comum: 1, medio: 2, dificil: 3 };
/** Contam gols ou jogadores, não partidas: podem passar do número de jogos do mês. */
const SEM_TETO = new Set(['gols', 'garotos', 'artilheiro', 'autores', 'cedo', 'fim', 'assist', 'veterano', 'garotoGol', 'meio', 'nota', 'rodizio', 'segundo', 'lotado']);
export const nivelDesafio = (d: Desafio): NivelDesafio => d.nivel ?? 'comum';
export interface Marco { texto: string; feito: number; alvo: number }

export class Vivencia {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }
  private get g() { return this.jogo.estado.gestor; }

  // ---------------------------------------------------------------- nível e talentos
  private xpDoNivel(n: number) { let s = 0; for (let i = 1; i < n; i++) s += Math.round(talentosJson.niveis.base * Math.pow(i, talentosJson.niveis.expoente - 1)); return s; }
  nivel() {
    const xp = this.g.xp ?? 0; let n = 1;
    while (n < talentosJson.niveis.maximo && xp >= this.xpDoNivel(n + 1)) n++;
    const de = this.xpDoNivel(n), ate = this.xpDoNivel(n + 1), gastos = Object.values(this.g.talentos ?? {}).reduce((s, v) => s + v, 0);
    const gratis = Object.values(perfilDe(this.g.perfil)?.talentos ?? {}).reduce((s, v) => s + v, 0); // os do perfil não gastam pontos
    const cabem = TALENTOS.reduce((s, t) => s + Math.max(0, t.max - (this.g.talentos?.[t.id] ?? 0)), 0); // com tudo no máximo, não promete ponto que não serve
    return { nivel: n, xp: xp - de, falta: ate - de, pontos: Math.max(0, Math.min(cabem, n - 1 - gastos + gratis)) };
  }
  talento(id: TalentoId) { return this.g.talentos?.[id] ?? 0; }
  /** O que as características do técnico mudam: 1 (ou 0, nos pontos) quando não mudam nada. */
  traco(q: EfeitoTraco) { return efeitoDosTracos(this.g.tracos, q); }
  /** Nível das falas: talento e jeito do técnico. */
  get fala() { return Math.max(0, this.talento('motivador') + this.traco('fala')); }
  ganhar(xp: number) {
    const antes = this.nivel().nivel; this.g.xp = (this.g.xp ?? 0) + Math.round(xp * (perfilDe(this.g.perfil)?.xp ?? 1)); const depois = this.nivel().nivel;
    if (depois > antes) this.jogo.mensagem('sistema', `Você chegou ao nível ${depois}`, this.nivel().pontos > 0 ? 'Um ponto de talento está esperando por você no Painel. Escolha em que tipo de gestor quer se tornar.' : 'Seus talentos já estão todos no máximo. O nível conta para os convites de clubes maiores e de seleções.', false);
  }
  melhorar(id: string) {
    const t = TALENTOS.find((x) => x.id === id), atual = this.g.talentos?.[id] ?? 0;
    if (!t || atual >= t.max) return { ok: false, motivo: 'Esse talento já está no máximo.' };
    if (this.nivel().pontos < 1) return { ok: false, motivo: 'Suba de nível para ganhar mais um ponto.' };
    this.g.talentos = { ...(this.g.talentos ?? {}), [id]: atual + 1 };
    return { ok: true, motivo: `${t.nome} subiu para o nível ${atual + 1}.` };
  }

  // ---------------------------------------------------------------- depois do jogo
  aposJogo(p: Partida) {
    const gid = this.g.clubeId; if (!gid || !p.placar) return;
    const l = p.mandanteId === gid ? 0 : 1, a = p.placar[l], b = p.placar[1 - l];
    const adv = this.jogo.clube(l ? p.mandanteId : p.visitanteId), eu = this.jogo.clube(gid);
    let xp = a > b ? XP.vitoria : a === b ? XP.empate : XP.derrota;
    if (a >= b && adv.reputacao > eu.reputacao + 6) xp += XP.zebra;
    if (a - b >= 3) xp += XP.goleada;
    this.ganhar(xp);
    const jeito = this.traco('moral'); if (jeito) for (const j of this.jogo.elenco(gid)) if (p.notas?.[j.id] !== undefined) j.moral = clamp(j.moral + jeito, 0, 100);
    const t = this.talento('paizao'); if (a < b && t) for (const j of this.jogo.elenco(gid)) if (p.notas?.[j.id] !== undefined) j.moral = clamp(j.moral + t, 0, 100);
    this.verificarDesafios();
  }

  // ---------------------------------------------------------------- desafios do mês
  criarDesafios(fora = new Set<string>()) {
    const clube = this.jogo.clubeDoGestor(); if (!clube) return;
    const fim = this.e.dia + 30, jogos = this.jogo.partidasDoClube(clube.id).filter((p) => !p.jogada && p.dia >= this.e.dia && p.dia < fim).length;
    if (jogos < 2) { this.e.desafios = []; return; }
    const rng = this.jogo.rng, faixa = jogos >= 7 ? 2 : jogos >= 5 ? 1 : 0;
    const receita = receitaMensalBase(clube, this.e.competicoes[clube.divisaoId]);
    const criar = (nivel: NivelDesafio, m: ModeloDesafio): Desafio => {
      const alvo = m.alvos ? m.alvos[faixa] : Math.max(m.minimo!, Math.round(jogos * m.porJogo!));
      return { nivel, id: m.id, titulo: m.titulo, alvo: SEM_TETO.has(m.id) ? alvo : Math.min(alvo, jogos), desde: this.e.dia, ate: fim, premio: Math.max(nivel === 'comum' ? 20000 : nivel === 'medio' ? 70000 : 150000, Math.round((receita * m.premio) / 10000) * 10000), feito: false };
    };
    // desafio que o calendário não permite não entra no sorteio
    const emCasa = this.jogo.partidasDoClube(clube.id).filter((p) => !p.jogada && p.dia >= this.e.dia && p.dia < fim && p.mandanteId === clube.id).length;
    const rep = clube.reputacao, contraMaiores = this.jogo.partidasDoClube(clube.id).filter((p) => !p.jogada && p.dia >= this.e.dia && p.dia < fim && this.jogo.clube(p.mandanteId === clube.id ? p.visitanteId : p.mandanteId).reputacao > rep).length, jovens = this.jogo.elenco(clube.id).filter((j) => this.jogo.idade(j) <= 21).length;
    const da = (nivel: NivelDesafio, m: ModeloDesafio) => (m.id === 'favorito' ? contraMaiores >= Math.max(1, m.alvos ? m.alvos[faixa] : 1) : m.id === 'garotos' || m.id === 'garotoGol' ? jovens >= 2 : m.id === 'lotado' ? clube.estadio.capacidade * emCasa * 0.35 >= (m.alvos?.[faixa] ?? 1) * 1000 : m.id === 'casa' ? emCasa >= 1 : !!nivel);
    const usados = new Set((this.e.desafios ?? []).filter((d) => nivelDesafio(d) === 'comum').map((d) => d.id)); // não repete os do mês passado
    const lista = rng.shuffle(DESAFIOS.comum.filter((d) => !usados.has(d.id) && da('comum', d))).slice(0, 3).map((d) => criar('comum', d));
    for (const nivel of ['medio', 'dificil'] as const) {
      const livres = DESAFIOS[nivel].filter((o) => da(nivel, o) && !fora.has(o.id) && !lista.some((d) => d.id === o.id));
      if (livres.length) lista.push(criar(nivel, rng.pick(livres)));
    }
    this.e.desafios = lista;
  }
  /** Uma troca por mês em cada nível: quem não gostou do desafio médio ou do difícil recebe outro. */
  podeTrocar(d: Desafio): boolean { return nivelDesafio(d) !== 'comum' && !d.feito && !d.trocado && this.e.dia - d.desde <= 12; }
  trocarDesafio(id: string, nivel: NivelDesafio) {
    const l = this.e.desafios ?? [], i = l.findIndex((d) => d.id === id && nivelDesafio(d) === nivel); if (i < 0 || !this.podeTrocar(l[i])) return false; const antes = l[i]; this.criarDesafios(new Set(l.map((d) => d.id))); const outro = (this.e.desafios ?? []).find((d) => nivelDesafio(d) === nivel);
    this.e.desafios = l.map((d, k) => (k === i && outro ? { ...outro, desde: antes.desde, ate: antes.ate, trocado: true } : d)); return !!outro; // sem outro possível, a troca do mês não é gasta
  }
  textoDesafio(d: Desafio) { return (DESAFIOS[nivelDesafio(d)].find((x) => x.id === d.id)?.texto ?? '').replace('{n}', String(d.alvo)).replace('{atuações}', d.alvo === 1 ? 'atuação' : 'atuações').replace('(s)', d.alvo === 1 ? '' : 's'); }
  progresso(d: Desafio): number {
    const gid = this.g.clubeId; if (!gid) return 0;
    const js = this.jogo.partidasDoClube(gid).filter((p) => p.jogada && p.dia >= d.desde && p.dia < d.ate && p.placar);
    const casa = (p: Partida) => p.mandanteId === gid, meu = (p: Partida) => p.placar![casa(p) ? 0 : 1], deles = (p: Partida) => p.placar![casa(p) ? 1 : 0];
    let v = 0;
    if (d.id === 'vitorias') v = js.filter((p) => meu(p) > deles(p)).length;
    if (d.id === 'muralha') v = js.filter((p) => deles(p) === 0).length;
    if (d.id === 'gols') v = js.reduce((s, p) => s + meu(p), 0);
    if (d.id === 'fora') v = js.filter((p) => !casa(p) && meu(p) > deles(p)).length;
    if (d.id === 'goleada') v = js.filter((p) => meu(p) - deles(p) >= 3).length;
    if (d.id === 'invicto') v = js.filter((p) => meu(p) >= deles(p)).length;
    const golsMeus = (f: (g: NonNullable<Partida['gols']>[number], p: Partida) => boolean) => js.reduce((s, p) => s + (p.gols ?? []).filter((g) => g.clubeId === gid && g.tipo !== 'contra' && f(g, p)).length, 0);
    if (d.id === 'cedo') v = golsMeus((g) => g.minuto <= 20);
    if (d.id === 'fim') v = golsMeus((g) => g.minuto > 75);
    if (d.id === 'cabeca') v = golsMeus((g) => g.tipo === 'cabeca');
    if (d.id === 'zaga') v = golsMeus((g) => ['ZAG', 'LD', 'LE'].includes(this.e.jogadores[g.jogadorId]?.posicao ?? ''));
    if (d.id === 'banco') v = golsMeus((g, p) => !!p.escalacoes && !p.escalacoes[casa(p) ? 0 : 1].includes(g.jogadorId));
    if (d.id === 'autores') v = new Set(js.flatMap((p) => (p.gols ?? []).filter((g) => g.clubeId === gid && g.tipo !== 'contra').map((g) => g.jogadorId))).size;
    if (d.id === 'limpo') v = js.filter((p) => p.estat && p.estat[casa(p) ? 0 : 1].amarelos <= 1).length;
    if (d.id === 'favorito') v = js.filter((p) => meu(p) > deles(p) && this.jogo.clube(casa(p) ? p.visitanteId : p.mandanteId).reputacao > this.jogo.clube(gid).reputacao).length;
    if (d.id === 'virada') v = js.filter((p) => { let s = 0, atras = false; for (const g of p.gols ?? []) { s += g.clubeId === gid ? 1 : -1; if (s < 0) atras = true; } return atras && meu(p) > deles(p); }).length;
    if (d.id === 'artilheiro') { const c = new Map<string, number>(); for (const p of js) for (const g of p.gols ?? []) if (g.clubeId === gid) c.set(g.jogadorId, (c.get(g.jogadorId) ?? 0) + 1); v = Math.max(0, ...c.values()); }
    if (d.id === 'garotos') v = js.reduce((s, p) => s + Object.keys(p.notas ?? {}).filter((id) => { const j = this.e.jogadores[id]; return j?.clubeId === gid && this.jogo.idade(j) <= 21; }).length, 0);
    const lado = (p: Partida) => (casa(p) ? 0 : 1), autor = (g: { jogadorId: string }) => this.e.jogadores[g.jogadorId];
    if (d.id === 'casa') v = js.filter((p) => casa(p) && meu(p) > deles(p)).length;
    if (d.id === 'primeiro') v = js.filter((p) => [...(p.gols ?? [])].sort((a, b) => a.minuto - b.minuto)[0]?.clubeId === gid).length;
    if (d.id === 'assist') { const c = new Map<string, number>(); for (const p of js) for (const g of p.gols ?? []) if (g.clubeId === gid && g.assistenciaId) c.set(g.assistenciaId, (c.get(g.assistenciaId) ?? 0) + 1); v = Math.max(0, ...c.values()); }
    if (d.id === 'veterano') v = golsMeus((g) => !!autor(g) && this.jogo.idade(autor(g)) >= 32);
    if (d.id === 'garotoGol') v = golsMeus((g) => !!autor(g) && this.jogo.idade(autor(g)) <= 21);
    if (d.id === 'meio') v = golsMeus((g) => ['VOL', 'MC', 'MEI'].includes(autor(g)?.posicao ?? ''));
    if (d.id === 'posse') v = js.filter((p) => (p.estat?.[lado(p)].posse ?? 0) >= 55).length;
    if (d.id === 'chutes') v = js.filter((p) => (p.estat?.[lado(p)].finalizacoes ?? 0) >= 15).length;
    if (d.id === 'escanteio') v = js.filter((p) => (p.estat?.[lado(p)].escanteios ?? 0) >= 6).length;
    if (d.id === 'nota') v = js.reduce((s, p) => s + Object.entries(p.notas ?? {}).filter(([id, n]) => n >= 8 && this.e.jogadores[id]?.clubeId === gid).length, 0);
    if (d.id === 'rodizio') v = new Set(js.flatMap((p) => p.escalacoes?.[lado(p)] ?? [])).size;
    if (d.id === 'dois') v = js.filter((p) => meu(p) >= 2).length;
    if (d.id === 'segundo') v = golsMeus((g) => g.minuto > 45 && g.minuto <= 60);
    if (d.id === 'lotado') v = Math.floor(js.filter(casa).reduce((s, p) => s + (p.publico ?? 0), 0) / 1000);
    return Math.min(d.alvo, v);
  }
  private verificarDesafios() {
    const clube = this.jogo.clubeDoGestor(); if (!clube) return;
    for (const d of this.e.desafios ?? []) {
      if (d.feito || this.progresso(d) < d.alvo) continue;
      d.feito = true; d.feitoEm = this.e.dia; this.jogo.lancar(clube, 'Prêmios de desafios', d.premio); this.jogo.mudarConfianca(PESO_DESAFIO[nivelDesafio(d)]); this.ganhar(XP.desafio * PESO_DESAFIO[nivelDesafio(d)]);
      this.jogo.conquistas.recentes.push({ id: `desafio-${d.id}-${d.desde}`, nome: d.titulo, descricao: `${this.textoDesafio(d)}. O clube ganhou ${dinheiro(d.premio)}.`, nivel: nivelDesafio(d) === 'comum' ? 'prata' : 'ouro' });
    }
  }

  // ---------------------------------------------------------------- acontecimentos com escolhas
  modelo(id: string) { return EV.find((x) => x.id === id) ?? (CONVERSAS as unknown as typeof EV).find((x) => x.id === id) ?? null; }
  /** Conversa puxada por um jogador específico, fora do sorteio dos acontecimentos. */
  conversar(id: string, j: Jogador, motivo: string) {
    const m = this.modelo(id); if (!m) return; const t = (x: string) => this.preencher(x.replace('{motivo}', motivo), j);
    this.jogo.mensagem('jogador', t(m.titulo), t(m.texto), true, j.id); this.e.caixa[this.e.caixa.length - 1].acao = { tipo: 'evento', eventoId: id, jogadorId: j.id };
  }
  private preencher(t: string, j?: Jogador | null) { return t.replaceAll('{j}', j?.apelido ?? 'O jogador').replaceAll('{clube}', this.jogo.clubeDoGestor()?.nomeCurto ?? 'clube'); }
  private escolherPessoa(quem: string): Jogador | null {
    const el = this.jogo.elenco(this.g.clubeId!).filter((j) => j.lesaoDias <= 0), ord = [...el].sort((a, b) => overall(b) - overall(a));
    const lista = quem === 'jovem' ? ord.filter((j) => this.jogo.idade(j) <= 21) : quem === 'lider' ? ord.filter((j) => this.jogo.idade(j) >= 27) : quem === 'atacante' ? ord.filter((j) => ['ATA', 'PD', 'PE', 'MEI'].includes(j.posicao)) : ord.slice(0, 14);
    return lista.length ? this.jogo.rng.pick(lista.slice(0, 8)) : null;
  }
  diario() {
    const clube = this.jogo.clubeDoGestor(); if (!clube) return;
    if (!this.e.desafios?.length || this.e.desafios.some((d) => this.e.dia >= d.ate)) this.criarDesafios();
    this.puxados();
    const vistos = (this.e.eventosVistos ??= {}), ultimo = Math.max(0, ...Object.values(vistos));
    if (this.e.dia - Math.max(ultimo, this.g.desde ?? 0) < eventosJson.intervaloDias || !this.jogo.rng.chance(eventosJson.chanceDia)) return;
    const agora = this.situacao(), livres = EV.filter((x) => !x.soDepois && (!x.gatilho || agora.has(x.gatilho)) && this.e.dia - (vistos[x.id] ?? -9999) >= eventosJson.repeteDias);
    if (!livres.length) return;
    // o que combina com o momento do time aparece bem mais
    const m = this.jogo.rng.weighted(livres, (x) => (x.gatilho ? 9 : 1)), j = m.quem === 'nenhum' ? null : this.escolherPessoa(m.quem);
    if (m.quem !== 'nenhum' && !j) return;
    vistos[m.id] = this.e.dia;
    this.jogo.mensagem(m.de as 'jogador', this.preencher(m.titulo, j), this.preencher(m.texto, j), true, m.de === 'jogador' ? j?.id : undefined);
    this.e.caixa[this.e.caixa.length - 1].acao = { tipo: 'evento', eventoId: m.id, jogadorId: j?.id };
  }
  /** O que está acontecendo com o time hoje: escolhe acontecimentos que fazem sentido. */
  private situacao(): Set<string> {
    const s = new Set<string>(), gid = this.g.clubeId!, clube = this.jogo.clube(gid), dia = this.e.dia, todas = this.jogo.partidasDoClube(gid), foi = todas.filter((p) => p.jogada && p.placar).slice(-6), vem = todas.find((p) => !p.jogada && p.dia >= dia), saldo = (p: Partida) => (p.placar![0] - p.placar![1]) * (p.mandanteId === gid ? 1 : -1), ult = foi.at(-1), mes = partes(dia).mes;
    if (ult && dia - ult.dia <= 4) { if (saldo(ult) <= -4) s.add('goleada'); if (saldo(ult) > 0 && this.jogo.vidaDoClube.classico(ult)) s.add('venceuClassico'); }
    const seg = (f: (p: Partida) => boolean) => { let n = 0; for (const p of [...foi].reverse()) { if (!f(p)) break; n++; } return n; }; if (seg((p) => saldo(p) > 0) >= 4) s.add('vitorias'); if (seg((p) => saldo(p) < 0) >= 3) s.add('derrotas'); if ((this.g.invicto ?? 0) >= 10) s.add('invicto');
    if (vem && vem.dia - dia <= 5 && this.jogo.vidaDoClube.classico(vem)) s.add('vesperaClassico'); if (!this.e.calendario.temporadaEncerrada && (!vem || vem.dia - dia >= 12)) s.add('semJogo');
    const comp = this.jogo.competicaoDoClube(gid), tab = this.jogo.tabela(comp.id), pos = tab.findIndex((l) => l.clubeId === gid); if (tab[pos]?.jogos >= 6) { if (pos === 0) s.add('lider'); if (comp.rebaixamento && pos >= tab.length - comp.rebaixamento.vagas) s.add('zona'); }
    const el = this.jogo.elenco(gid), ord = [...el].sort((a, b) => overall(b) - overall(a)); if (ord.slice(0, 2).some((j) => j.lesaoDias >= 14)) s.add('craqueFora'); if (el.some((j) => this.jogo.idade(j) <= 20 && j.temporada.jogos >= 8)) s.add('garotoJogando');
    const autores = new Set(foi.slice(-5).flatMap((p) => (p.gols ?? []).map((g) => g.jogadorId))); if (foi.length >= 5 && ord.some((j) => ['ATA', 'PD', 'PE'].includes(j.posicao) && j.temporada.jogos >= 6 && !autores.has(j.id) && foi.slice(-5).filter((p) => p.notas?.[j.id] !== undefined).length >= 4)) s.add('jejum');
    if (el.some((j) => j.temporada.amarelos >= 7)) s.add('cartoes'); if (mes >= 6 && ord.slice(0, 14).some((j) => (j.contrato?.fim ?? 9999) <= this.e.temporada)) s.add('contratoAcaba');
    const receita = receitaMensalBase(clube, comp); if (clube.financas.saldo > receita * 12) s.add('caixaCheio'); if (clube.financas.saldo < 0) s.add('caixaVazio');
    if ((this.e.transferencias ?? []).some((t) => t.paraId === gid && dia - t.dia <= 12)) s.add('reforco'); if (mes === 12) s.add('fimDeAno'); if (this.jogo.paisDo(gid) === 'BRA' ? mes >= 6 && mes <= 8 : mes <= 2) s.add('inverno'); if (this.jogo.paisDo(gid) === 'BRA' ? mes <= 2 : mes >= 6 && mes <= 8) s.add('verao');
    return s;
  }
  opcoes(eventoId: string, jogadorId?: string) { const j = jogadorId ? this.e.jogadores[jogadorId] : null, m = this.modelo(eventoId); return (m?.opcoes ?? []).map((o) => ({ rotulo: this.preencher(o.rotulo, j), gera: this.gera(o, j, m!, o), trava: this.trava(o, j), certo: o.risco ? this.sorteio(o, j, m!) : null, puxa: !!o.depois })); }
  /** Por que uma escolha não está à disposição agora. */
  private trava(o: Opcao, j: Jogador | null): string | null {
    if (!j) return null; if (o.cobre) return this.jogo.sucesso.vetoDeCobrir(j); if (o.aprende) return !this.jogo.treino.caracteristicas(j).length ? 'Ele já tem todas as características que cabem.' : this.jogo.treino.emCurso().length >= this.jogo.treino.vagas() ? 'Todas as vagas de treino estão em uso.' : null;
    if (o.convida && !this.jogo.idolos.vagaNaComissao(j)) return 'A sua comissão já tem gente melhor em todos os cargos.'; if (o.herda && !this.jogo.idolos.herdeiro()) return 'Não há garotos na base.';
    return o.mentor && !this.jogo.vidaDaBase.semVeterano().length ? 'Nenhum garoto da base está sem um veterano.' : null;
  }
  /** Escolha com sorte: o lado bom primeiro, com a chance dele. No arquivo, `risco` tanto pode ser o prêmio quanto o tombo. */
  private sorteio(o: Opcao, j: Jogador | null, m: ModeloEvento) {
    const soma = (x: Efeito) => (x.moral ?? 0) + (x.elenco ?? 0) * 1.5 + (x.confianca ?? 0) * 1.5 + (x.condicao ?? 0) + (x.ritmo ?? 0) + (x.caixa ?? 0) * 200 + (x.treino ?? 0) * 40 + (x.potencial ?? 0) * 8, bom = soma(o.risco!) >= soma(o), p = Math.round(o.risco!.chance * 100), a = this.gera(o.risco!, j, m), b = this.gera(o, j, m, o);
    return bom ? { chance: p, gera: a, senao: b } : { chance: 100 - p, gera: b, senao: a };
  }
  private emDinheiro(caixa: number): number { const c = this.jogo.clubeDoGestor()!; return Math.round((receitaMensalBase(c, this.e.competicoes[c.divisaoId]) * caixa * 3) / 1000) * 1000; }
  /** O que uma escolha gera, em palavras curtas: é o mesmo efeito que `responder` aplica. */
  private gera(ef: Efeito, j: Jogador | null, m: ModeloEvento, o?: Opcao): Consequencia[] {
    const l: Consequencia[] = [], n = (v: number | undefined, nome: string, sufixo = '') => { if (v) l.push({ texto: `${nome} ${v > 0 ? '+' : '−'}${Math.abs(v)}${sufixo}`, tom: v > 0 ? 'pos' : 'neg' }); };
    n(ef.moral && j ? ef.moral : 0, `Moral de ${j?.apelido ?? ''}`); n(ef.elenco, 'Moral do elenco'); n(ef.condicao, j && (m.quem === 'jovem' || m.soEle) ? `Energia de ${j.apelido}` : 'Energia do elenco'); n(ef.ritmo, 'Ritmo de jogo'); n(ef.confianca, 'Diretoria');
    if (ef.treino) l.push({ texto: `Treinos ${ef.treino > 0 ? 'adiantam' : 'atrasam'} ${Math.round(Math.abs(ef.treino) * 100)}%`, tom: ef.treino > 0 ? 'pos' : 'neg' });
    n(ef.potencial && j ? ef.potencial : 0, `Potencial de ${j?.apelido ?? ''}`); if (ef.caixa) { const v = this.emDinheiro(ef.caixa); l.push({ texto: `${v >= 0 ? '+' : '−'}${dinheiro(Math.abs(v))}`, tom: v >= 0 ? 'pos' : 'neg' }); }
    if (o?.promessa) l.push({ texto: `Você promete: ${papel(o.promessa).nome.toLowerCase()}`, tom: 'neutro' }); if (o?.aumento || o?.aumentoJusto ) l.push({ texto: 'Salário dele sobe', tom: 'neg' }); if (o?.cobre && j) l.push({ texto: `Salário dele vai a ${dinheiro(this.jogo.sucesso.salarioDeCraque(j))} por mês`, tom: 'neg' }); if (o?.venda) l.push({ texto: 'Clubes podem fazer proposta', tom: 'neutro' });
    if (o?.aprende && j) { const c = this.jogo.treino.caracteristicas(j)[0]; if (c) l.push({ texto: `Aprende ${CARACTERISTICAS[c.caracteristica].nome} em ${c.dias} dias`, tom: 'pos' }); } if (o?.mentor && j) { const b = this.jogo.vidaDaBase.semVeterano()[0]; if (b) l.push({ texto: `Cuida de ${b.apelido}, ${this.jogo.idade(b)} anos`, tom: 'pos' }); }
    if (o?.convida && j) { const c = this.jogo.idolos.vagaNaComissao(j); if (c) l.push({ texto: `${CARGOS.find((x) => x.id === c.cargo)!.nome}, ${c.estrelas} estrelas`, tom: 'pos' }); } if (o?.herda) { const b = this.jogo.idolos.herdeiro(); if (b) l.push({ texto: `${b.apelido} (${this.jogo.idade(b)} anos) cresce`, tom: 'pos' }); }
    if (o?.ajusta) l.push({ texto: 'O geral deles desce aos poucos', tom: 'neg' }, { texto: 'Jogos mais disputados', tom: 'pos' });
    if (!l.length) l.push({ texto: 'Nada muda', tom: 'neutro' }); return l;
  }
  /** Acontecimentos que uma escolha antiga puxou. */
  private puxados() {
    const l = this.e.eventosPuxados; if (!l?.length) return; const hoje = l.filter((x) => x.dia <= this.e.dia); if (!hoje.length) return; this.e.eventosPuxados = l.filter((x) => x.dia > this.e.dia);
    for (const x of hoje) { const m = this.modelo(x.id), j = x.jogadorId ? this.e.jogadores[x.jogadorId] : null; if (!m || x.clubeId !== this.g.clubeId || (m.quem !== 'nenhum' && j?.clubeId !== this.g.clubeId)) continue; this.jogo.mensagem(m.de as 'jogador', this.preencher(m.titulo, j), this.preencher(m.texto, j), true, m.de === 'jogador' ? j?.id : undefined); this.e.caixa[this.e.caixa.length - 1].acao = { tipo: 'evento', eventoId: m.id, jogadorId: j?.id }; }
  }
  /** Responde ao acontecimento da mensagem; devolve o que aconteceu. */
  responder(mensagemId: string, indice: number): string {
    const m = this.e.caixa.find((x) => x.id === mensagemId), a = m?.acao, clube = this.jogo.clubeDoGestor();
    if (!m || m.resolvida || a?.tipo !== 'evento' || !clube) return '';
    const o = this.modelo(a.eventoId)?.opcoes[indice]; if (!o || this.trava(o, a.jogadorId ? this.e.jogadores[a.jogadorId] ?? null : null)) return '';
    const deu = !!o.risco && this.jogo.rng.chance(o.risco.chance), ef: Efeito = deu ? o.risco! : o, j = a.jogadorId ? this.e.jogadores[a.jogadorId] : null;
    const el = this.jogo.elenco(clube.id), sobe = (x: Jogador, d: number) => { x.moral = clamp(x.moral + d, 0, 100); };
    if (ef.elenco) for (const x of el) sobe(x, ef.elenco);
    if (ef.moral && j) sobe(j, ef.moral);
    if (j && o.promessa) j.promessa = { papel: o.promessa, desde: this.e.dia };
    if (j && o.aumento) this.jogo.vestiario.aumentar(j);
    if (j && o.aumentoJusto) this.jogo.vestiario.aumentarParaJusto(j);
    if (o.ajusta) this.jogo.treino.aceitarAjuste();
    if (j && o.aprende) this.jogo.treino.comecar(j.id, { caracteristica: this.jogo.treino.caracteristicas(j)[0].caracteristica });
    if (j && o.mentor) this.jogo.vidaDaBase.darMentor(this.jogo.vidaDaBase.semVeterano()[0].id, j.id);
    if (j && o.convida) this.jogo.idolos.convidar(j);
    if (j && o.herda) this.jogo.idolos.passarCamisa();
    if (j && o.cobre) this.jogo.sucesso.cobrir(j);
    if (j && o.venda) this.jogo.vestiario.ouvirPropostas(j);
    if (ef.condicao) for (const x of j && (this.modelo(a.eventoId)!.quem === 'jovem' || this.modelo(a.eventoId)!.soEle) ? [j] : el) x.condicao = clamp(x.condicao + ef.condicao, 30, 100);
    if (ef.confianca) this.jogo.mudarConfianca(ef.confianca);
    if (ef.ritmo) for (const x of el) x.ritmo = clamp((x.ritmo ?? 70) + ef.ritmo, 20, 100);
    if (ef.treino) for (const x of j?.aprendizado ? [j] : el) this.jogo.treino.adiantar(x, ef.treino);
    if (!deu && o.depois) (this.e.eventosPuxados ??= []).push({ dia: this.e.dia + o.depois.dias, id: o.depois.id, jogadorId: a.jogadorId, clubeId: clube.id });
    if (ef.potencial && j) j.ocultos.potencial = Math.max(Math.min(j.ocultos.potencial, 97), clamp(j.ocultos.potencial + ef.potencial, 1, 94));
    let extra = '';
    if (ef.caixa) { const v = this.emDinheiro(ef.caixa); this.jogo.lancar(clube, v >= 0 ? 'Ações de marketing' : 'Ações com elenco e torcida', v); extra = ` (${v >= 0 ? '+' : '−'}${dinheiro(Math.abs(v))})`; }
    this.ganhar(XP.evento);
    m.resolvida = `${this.preencher(o.rotulo, j).replace(/[.!?]”?$/, (f) => (f.endsWith('”') ? '”' : ''))}. ${this.preencher(deu ? o.risco!.saida : o.saida, j)}${extra}`;
    return m.resolvida;
  }

  // ---------------------------------------------------------------- próximas marcas (o que está quase chegando)
  marcos(): Marco[] {
    const clube = this.jogo.clubeDoGestor(); if (!clube) return [];
    const r: Marco[] = [], prox = (v: number, passos: number[]) => passos.find((p) => p > v);
    const s = this.g.vitoriasSeguidas ?? 0, i = this.g.invicto ?? 0, ps = prox(s, [3, 5, 8, 12]), pi = prox(i, [5, 10, 20, 30]);
    if (s >= 1 && ps) r.push({ texto: `Vitórias seguidas até ${ps}`, feito: s, alvo: ps });
    if (i >= 2 && pi) r.push({ texto: `Jogos sem perder até ${pi}`, feito: i, alvo: pi });
    const total = (j: Jogador, k: 'gols' | 'jogos') => j.temporada[k] + j.historico.filter((h) => h.clubeId === clube.id).reduce((q, h) => q + h[k], 0);
    const marcas = this.jogo.elenco(clube.id).flatMap((j) => { const g = total(j, 'gols'), n = total(j, 'jogos'), pg = prox(g, [10, 25, 50, 100, 150, 200]), pn = prox(n, [50, 100, 200, 300]); return [pg && { texto: `${j.apelido}: ${pg} gols pelo clube`, feito: g, alvo: pg }, pn && { texto: `${j.apelido}: ${pn} jogos pelo clube`, feito: n, alvo: pn }].filter(Boolean) as Marco[]; });
    const jt = this.g.jogosTotal ?? 0, pj = prox(jt, [10, 25, 50, 100, 250, 500]); if (pj) r.push({ texto: `${pj} jogos na carreira`, feito: jt, alvo: pj });
    return [...r, ...marcas.filter((m) => m.feito / m.alvo >= 0.5)].sort((a, b) => b.feito / b.alvo - a.feito / a.alvo).slice(0, 4);
  }
}

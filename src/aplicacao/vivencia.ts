/** O que dá vontade de continuar: nível e talentos do gestor, desafios do mês, acontecimentos com escolhas e próximas marcas. */
import desafiosJson from '../../dados/desafios.json';
import eventosJson from '../../dados/eventos.json';
import { perfilDe } from './comeco';
import talentosJson from '../../dados/talentos.json';
import { clamp } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { Desafio, Jogador, PapelId, NivelDesafio, Partida } from '../nucleo/entidades/tipos';
import { receitaMensalBase } from '../nucleo/gerador/universo';
import { dinheiro, type Jogo } from './jogo';
import { CONVERSAS } from './vestiario';

interface Efeito {
  moral?: number;
  elenco?: number;
  condicao?: number;
  confianca?: number;
  caixa?: number;
  potencial?: number;
  promessa?: PapelId;
  aumento?: boolean;
  venda?: boolean;
}
interface Opcao extends Efeito {
  rotulo: string;
  saida: string;
  risco?: Efeito & { chance: number; saida: string };
}
interface ModeloEvento {
  id: string;
  quem: string;
  de: string;
  titulo: string;
  texto: string;
  opcoes: Opcao[];
}
export const TALENTOS = talentosJson.talentos;
export type TalentoId =
  'negociador' | 'motivador' | 'formador' | 'preparador' | 'financista' | 'paizao';
const XP = talentosJson.xp,
  EV = eventosJson.eventos as ModeloEvento[];
interface ModeloDesafio {
  id: string;
  titulo: string;
  texto: string;
  alvos?: number[];
  porJogo?: number;
  minimo?: number;
  premio: number;
}
const DESAFIOS = desafiosJson as Record<NivelDesafio, ModeloDesafio[]>;
const PESO_DESAFIO: Record<NivelDesafio, number> = { comum: 1, medio: 2, dificil: 3 };
/** Contam gols ou jogadores, não partidas: podem passar do número de jogos do mês. */
const SEM_TETO = new Set(['gols', 'garotos', 'artilheiro', 'autores', 'cedo', 'fim']);
export const nivelDesafio = (d: Desafio): NivelDesafio => d.nivel ?? 'comum';
export interface Marco {
  texto: string;
  feito: number;
  alvo: number;
}

export class Vivencia {
  constructor(private jogo: Jogo) {}
  private get e() {
    return this.jogo.estado;
  }
  private get g() {
    return this.jogo.estado.gestor;
  }

  // ---------------------------------------------------------------- nível e talentos
  private xpDoNivel(n: number) {
    let s = 0;
    for (let i = 1; i < n; i++)
      s += Math.round(talentosJson.niveis.base * Math.pow(i, talentosJson.niveis.expoente - 1));
    return s;
  }
  nivel() {
    const xp = this.g.xp ?? 0;
    let n = 1;
    while (n < talentosJson.niveis.maximo && xp >= this.xpDoNivel(n + 1)) n++;
    const de = this.xpDoNivel(n),
      ate = this.xpDoNivel(n + 1),
      gastos = Object.values(this.g.talentos ?? {}).reduce((s, v) => s + v, 0);
    const gratis = Object.values(perfilDe(this.g.perfil)?.talentos ?? {}).reduce(
      (s, v) => s + v,
      0,
    ); // os do perfil não gastam pontos
    return { nivel: n, xp: xp - de, falta: ate - de, pontos: n - 1 - gastos + gratis };
  }
  talento(id: TalentoId) {
    return this.g.talentos?.[id] ?? 0;
  }
  ganhar(xp: number) {
    const antes = this.nivel().nivel;
    this.g.xp = (this.g.xp ?? 0) + Math.round(xp * (perfilDe(this.g.perfil)?.xp ?? 1));
    const depois = this.nivel().nivel;
    if (depois > antes)
      this.jogo.mensagem(
        'sistema',
        `Você chegou ao nível ${depois}`,
        'Um ponto de talento está esperando por você no Painel. Escolha em que tipo de gestor quer se tornar.',
        false,
      );
  }
  melhorar(id: string) {
    const t = TALENTOS.find((x) => x.id === id),
      atual = this.g.talentos?.[id] ?? 0;
    if (!t || atual >= t.max) return { ok: false, motivo: 'Esse talento já está no máximo.' };
    if (this.nivel().pontos < 1)
      return { ok: false, motivo: 'Suba de nível para ganhar mais um ponto.' };
    this.g.talentos = { ...(this.g.talentos ?? {}), [id]: atual + 1 };
    return { ok: true, motivo: `${t.nome} subiu para o nível ${atual + 1}.` };
  }

  // ---------------------------------------------------------------- depois do jogo
  aposJogo(p: Partida) {
    const gid = this.g.clubeId;
    if (!gid || !p.placar) return;
    const l = p.mandanteId === gid ? 0 : 1,
      a = p.placar[l],
      b = p.placar[1 - l];
    const adv = this.jogo.clube(l ? p.mandanteId : p.visitanteId),
      eu = this.jogo.clube(gid);
    let xp = a > b ? XP.vitoria : a === b ? XP.empate : XP.derrota;
    if (a >= b && adv.reputacao > eu.reputacao + 6) xp += XP.zebra;
    if (a - b >= 3) xp += XP.goleada;
    this.ganhar(xp);
    const t = this.talento('paizao');
    if (a < b && t)
      for (const j of this.jogo.elenco(gid))
        if (p.notas?.[j.id] !== undefined) j.moral = clamp(j.moral + t, 0, 100);
    this.verificarDesafios();
  }

  // ---------------------------------------------------------------- desafios do mês
  criarDesafios() {
    const clube = this.jogo.clubeDoGestor();
    if (!clube) return;
    const fim = this.e.dia + 30,
      jogos = this.jogo
        .partidasDoClube(clube.id)
        .filter((p) => !p.jogada && p.dia >= this.e.dia && p.dia < fim).length;
    if (jogos < 2) {
      this.e.desafios = [];
      return;
    }
    const rng = this.jogo.rng,
      faixa = jogos >= 7 ? 2 : jogos >= 5 ? 1 : 0;
    const receita = receitaMensalBase(clube, this.e.competicoes[clube.divisaoId]);
    const criar = (nivel: NivelDesafio, m: ModeloDesafio): Desafio => {
      const alvo = m.alvos ? m.alvos[faixa] : Math.max(m.minimo!, Math.round(jogos * m.porJogo!));
      return {
        nivel,
        id: m.id,
        titulo: m.titulo,
        alvo: SEM_TETO.has(m.id) ? alvo : Math.min(alvo, jogos),
        desde: this.e.dia,
        ate: fim,
        premio: Math.max(
          nivel === 'comum' ? 20000 : nivel === 'medio' ? 70000 : 150000,
          Math.round((receita * m.premio) / 10000) * 10000,
        ),
        feito: false,
      };
    };
    const usados = new Set(
      (this.e.desafios ?? []).filter((d) => nivelDesafio(d) === 'comum').map((d) => d.id),
    ); // não repete os do mês passado
    const lista = rng
      .shuffle(DESAFIOS.comum.filter((d) => !usados.has(d.id)))
      .slice(0, 3)
      .map((d) => criar('comum', d));
    for (const nivel of ['medio', 'dificil'] as const) {
      const livres = DESAFIOS[nivel].filter((o) => !lista.some((d) => d.id === o.id));
      if (livres.length) lista.push(criar(nivel, rng.pick(livres)));
    }
    this.e.desafios = lista;
  }
  textoDesafio(d: Desafio) {
    return (DESAFIOS[nivelDesafio(d)].find((x) => x.id === d.id)?.texto ?? '')
      .replace('{n}', String(d.alvo))
      .replace('(s)', d.alvo === 1 ? '' : 's');
  }
  progresso(d: Desafio): number {
    const gid = this.g.clubeId;
    if (!gid) return 0;
    const js = this.jogo
      .partidasDoClube(gid)
      .filter((p) => p.jogada && p.dia >= d.desde && p.dia < d.ate && p.placar);
    const casa = (p: Partida) => p.mandanteId === gid,
      meu = (p: Partida) => p.placar![casa(p) ? 0 : 1],
      deles = (p: Partida) => p.placar![casa(p) ? 1 : 0];
    let v = 0;
    if (d.id === 'vitorias') v = js.filter((p) => meu(p) > deles(p)).length;
    if (d.id === 'muralha') v = js.filter((p) => deles(p) === 0).length;
    if (d.id === 'gols') v = js.reduce((s, p) => s + meu(p), 0);
    if (d.id === 'fora') v = js.filter((p) => !casa(p) && meu(p) > deles(p)).length;
    if (d.id === 'goleada') v = js.filter((p) => meu(p) - deles(p) >= 3).length;
    if (d.id === 'invicto') v = js.filter((p) => meu(p) >= deles(p)).length;
    const golsMeus = (f: (g: NonNullable<Partida['gols']>[number], p: Partida) => boolean) =>
      js.reduce(
        (s, p) =>
          s +
          (p.gols ?? []).filter((g) => g.clubeId === gid && g.tipo !== 'contra' && f(g, p)).length,
        0,
      );
    if (d.id === 'cedo') v = golsMeus((g) => g.minuto <= 20);
    if (d.id === 'fim') v = golsMeus((g) => g.minuto > 75);
    if (d.id === 'cabeca') v = golsMeus((g) => g.tipo === 'cabeca');
    if (d.id === 'zaga')
      v = golsMeus((g) =>
        ['ZAG', 'LD', 'LE'].includes(this.e.jogadores[g.jogadorId]?.posicao ?? ''),
      );
    if (d.id === 'banco')
      v = golsMeus(
        (g, p) => !!p.escalacoes && !p.escalacoes[casa(p) ? 0 : 1].includes(g.jogadorId),
      );
    if (d.id === 'autores')
      v = new Set(
        js.flatMap((p) =>
          (p.gols ?? [])
            .filter((g) => g.clubeId === gid && g.tipo !== 'contra')
            .map((g) => g.jogadorId),
        ),
      ).size;
    if (d.id === 'limpo')
      v = js.filter((p) => p.estat && p.estat[casa(p) ? 0 : 1].amarelos <= 1).length;
    if (d.id === 'favorito')
      v = js.filter(
        (p) =>
          meu(p) > deles(p) &&
          this.jogo.clube(casa(p) ? p.visitanteId : p.mandanteId).reputacao >
            this.jogo.clube(gid).reputacao,
      ).length;
    if (d.id === 'virada')
      v = js.filter((p) => {
        let s = 0,
          atras = false;
        for (const g of p.gols ?? []) {
          s += g.clubeId === gid ? 1 : -1;
          if (s < 0) atras = true;
        }
        return atras && meu(p) > deles(p);
      }).length;
    if (d.id === 'artilheiro') {
      const c = new Map<string, number>();
      for (const p of js)
        for (const g of p.gols ?? [])
          if (g.clubeId === gid) c.set(g.jogadorId, (c.get(g.jogadorId) ?? 0) + 1);
      v = Math.max(0, ...c.values());
    }
    if (d.id === 'garotos')
      v = js.reduce(
        (s, p) =>
          s +
          Object.keys(p.notas ?? {}).filter((id) => {
            const j = this.e.jogadores[id];
            return j?.clubeId === gid && this.jogo.idade(j) <= 21;
          }).length,
        0,
      );
    return Math.min(d.alvo, v);
  }
  private verificarDesafios() {
    const clube = this.jogo.clubeDoGestor();
    if (!clube) return;
    for (const d of this.e.desafios ?? []) {
      if (d.feito || this.progresso(d) < d.alvo) continue;
      d.feito = true;
      this.jogo.lancar(clube, 'Prêmios de desafios', d.premio);
      this.jogo.mudarConfianca(PESO_DESAFIO[nivelDesafio(d)]);
      this.ganhar(XP.desafio * PESO_DESAFIO[nivelDesafio(d)]);
      this.jogo.conquistas.recentes.push({
        id: `desafio-${d.id}-${d.desde}`,
        nome: d.titulo,
        descricao: `${this.textoDesafio(d)}. O clube ganhou ${dinheiro(d.premio)}.`,
        nivel: nivelDesafio(d) === 'comum' ? 'prata' : 'ouro',
      });
    }
  }

  // ---------------------------------------------------------------- acontecimentos com escolhas
  modelo(id: string) {
    return (
      EV.find((x) => x.id === id) ??
      (CONVERSAS as unknown as typeof EV).find((x) => x.id === id) ??
      null
    );
  }
  /** Conversa puxada por um jogador específico, fora do sorteio dos acontecimentos. */
  conversar(id: string, j: Jogador, motivo: string) {
    const m = this.modelo(id);
    if (!m) return;
    const t = (x: string) => this.preencher(x.replace('{motivo}', motivo), j);
    this.jogo.mensagem('jogador', t(m.titulo), t(m.texto), true, j.id);
    this.e.caixa[this.e.caixa.length - 1].acao = { tipo: 'evento', eventoId: id, jogadorId: j.id };
  }
  private preencher(t: string, j?: Jogador | null) {
    return t
      .replaceAll('{j}', j?.apelido ?? 'O jogador')
      .replaceAll('{clube}', this.jogo.clubeDoGestor()?.nomeCurto ?? 'clube');
  }
  private escolherPessoa(quem: string): Jogador | null {
    const el = this.jogo.elenco(this.g.clubeId!).filter((j) => j.lesaoDias <= 0),
      ord = [...el].sort((a, b) => overall(b) - overall(a));
    const lista =
      quem === 'jovem'
        ? ord.filter((j) => this.jogo.idade(j) <= 21)
        : quem === 'lider'
          ? ord.filter((j) => this.jogo.idade(j) >= 27)
          : quem === 'atacante'
            ? ord.filter((j) => ['ATA', 'PD', 'PE', 'MEI'].includes(j.posicao))
            : ord.slice(0, 14);
    return lista.length ? this.jogo.rng.pick(lista.slice(0, 8)) : null;
  }
  diario() {
    const clube = this.jogo.clubeDoGestor();
    if (!clube) return;
    if (!this.e.desafios?.length || this.e.desafios.some((d) => this.e.dia >= d.ate))
      this.criarDesafios();
    const vistos = (this.e.eventosVistos ??= {}),
      ultimo = Math.max(0, ...Object.values(vistos));
    if (
      this.e.dia - Math.max(ultimo, this.g.desde ?? 0) < eventosJson.intervaloDias ||
      !this.jogo.rng.chance(eventosJson.chanceDia)
    )
      return;
    const livres = EV.filter((x) => this.e.dia - (vistos[x.id] ?? -9999) >= eventosJson.repeteDias);
    if (!livres.length) return;
    const m = this.jogo.rng.pick(livres),
      j = m.quem === 'nenhum' ? null : this.escolherPessoa(m.quem);
    if (m.quem !== 'nenhum' && !j) return;
    vistos[m.id] = this.e.dia;
    this.jogo.mensagem(
      m.de as 'jogador',
      this.preencher(m.titulo, j),
      this.preencher(m.texto, j),
      true,
      m.de === 'jogador' ? j?.id : undefined,
    );
    this.e.caixa[this.e.caixa.length - 1].acao = {
      tipo: 'evento',
      eventoId: m.id,
      jogadorId: j?.id,
    };
  }
  opcoes(eventoId: string, jogadorId?: string) {
    const j = jogadorId ? this.e.jogadores[jogadorId] : null;
    return (this.modelo(eventoId)?.opcoes ?? []).map((o) => ({
      rotulo: this.preencher(o.rotulo, j),
      arriscado: !!o.risco,
    }));
  }
  /** Responde ao acontecimento da mensagem; devolve o que aconteceu. */
  responder(mensagemId: string, indice: number): string {
    const m = this.e.caixa.find((x) => x.id === mensagemId),
      a = m?.acao,
      clube = this.jogo.clubeDoGestor();
    if (!m || m.resolvida || a?.tipo !== 'evento' || !clube) return '';
    const o = this.modelo(a.eventoId)?.opcoes[indice];
    if (!o) return '';
    const deu = !!o.risco && this.jogo.rng.chance(o.risco.chance),
      ef: Efeito = deu ? o.risco! : o,
      j = a.jogadorId ? this.e.jogadores[a.jogadorId] : null;
    const el = this.jogo.elenco(clube.id),
      sobe = (x: Jogador, d: number) => {
        x.moral = clamp(x.moral + d, 0, 100);
      };
    if (ef.elenco) for (const x of el) sobe(x, ef.elenco);
    if (ef.moral && j) sobe(j, ef.moral);
    if (j && o.promessa) j.promessa = { papel: o.promessa, desde: this.e.dia };
    if (j && o.aumento) this.jogo.vestiario.aumentar(j);
    if (j && o.venda) this.jogo.vestiario.ouvirPropostas(j);
    if (ef.condicao)
      for (const x of j && this.modelo(a.eventoId)!.quem === 'jovem' ? [j] : el)
        x.condicao = clamp(x.condicao + ef.condicao, 30, 100);
    if (ef.confianca) this.jogo.mudarConfianca(ef.confianca);
    if (ef.potencial && j) j.ocultos.potencial = clamp(j.ocultos.potencial + ef.potencial, 1, 94);
    let extra = '';
    if (ef.caixa) {
      const v =
        Math.round(
          (receitaMensalBase(clube, this.e.competicoes[clube.divisaoId]) * ef.caixa * 3) / 1000,
        ) * 1000;
      this.jogo.lancar(clube, v >= 0 ? 'Ações de marketing' : 'Ações com elenco e torcida', v);
      extra = ` (${v >= 0 ? '+' : '−'}${dinheiro(Math.abs(v))})`;
    }
    this.ganhar(XP.evento);
    m.resolvida = `${this.preencher(o.rotulo, j)}. ${this.preencher(deu ? o.risco!.saida : o.saida, j)}${extra}`;
    return m.resolvida;
  }

  // ---------------------------------------------------------------- próximas marcas (o que está quase chegando)
  marcos(): Marco[] {
    const clube = this.jogo.clubeDoGestor();
    if (!clube) return [];
    const r: Marco[] = [],
      prox = (v: number, passos: number[]) => passos.find((p) => p > v);
    const s = this.g.vitoriasSeguidas ?? 0,
      i = this.g.invicto ?? 0,
      ps = prox(s, [3, 5, 8, 12]),
      pi = prox(i, [5, 10, 20, 30]);
    if (s >= 1 && ps) r.push({ texto: `Vitórias seguidas até ${ps}`, feito: s, alvo: ps });
    if (i >= 2 && pi) r.push({ texto: `Jogos sem perder até ${pi}`, feito: i, alvo: pi });
    const total = (j: Jogador, k: 'gols' | 'jogos') =>
      j.temporada[k] +
      j.historico.filter((h) => h.clubeId === clube.id).reduce((q, h) => q + h[k], 0);
    const marcas = this.jogo.elenco(clube.id).flatMap((j) => {
      const g = total(j, 'gols'),
        n = total(j, 'jogos'),
        pg = prox(g, [10, 25, 50, 100, 150, 200]),
        pn = prox(n, [50, 100, 200, 300]);
      return [
        pg && { texto: `${j.apelido}: ${pg} gols pelo clube`, feito: g, alvo: pg },
        pn && { texto: `${j.apelido}: ${pn} jogos pelo clube`, feito: n, alvo: pn },
      ].filter(Boolean) as Marco[];
    });
    const jt = this.g.jogosTotal ?? 0,
      pj = prox(jt, [10, 25, 50, 100, 250, 500]);
    if (pj) r.push({ texto: `${pj} jogos na carreira`, feito: jt, alvo: pj });
    return [...r, ...marcas.filter((m) => m.feito / m.alvo >= 0.5)]
      .sort((a, b) => b.feito / b.alvo - a.feito / a.alvo)
      .slice(0, 4);
  }
}

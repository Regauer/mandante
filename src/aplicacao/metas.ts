/** Metas da temporada: a da liga, uma por copa e duas variadas. Cumprir rende dinheiro na hora e mais verba no ano seguinte. */
import regras from '../../dados/metas.json';
import { criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { Meta, Partida } from '../nucleo/entidades/tipos';
import type { RegraCopa } from '../nucleo/competicoes/copa';
import { receitaMensalBase } from '../nucleo/gerador/universo';
import { dinheiro, type Jogo } from './jogo';

type Extra = (typeof regras.extras)[number] & {
  alvos?: number[];
  porJogo?: number[];
  porRodada?: number[];
};
const EXTRAS = regras.extras as Extra[];
const SO_NO_FIM = new Set(['liga', 'defesa', 'caixa']);

export class Metas {
  constructor(private jogo: Jogo) {}
  private get e() {
    return this.jogo.estado;
  }
  private get g() {
    return this.jogo.estado.gestor;
  }

  lista(): Meta[] {
    return this.g.metas ?? [];
  }

  private valor(peso: number) {
    const c = this.jogo.clubeDoGestor()!;
    const receita = receitaMensalBase(c, this.e.competicoes[c.divisaoId]);
    return Math.max(
      30000,
      Math.round((receita * peso * (this.e.modo.multMetas ?? 1)) / 10000) * 10000,
    );
  }

  /** Cria as metas do ano (ou do resto dele, para quem assume no meio). */
  definir() {
    const c = this.jogo.clubeDoGestor(),
      o = this.g.objetivo;
    if (!c || !o || this.e.calendario.temporadaEncerrada) {
      this.g.metas = [];
      return;
    }
    const comp = this.jogo.competicaoDoClube(c.id),
      t = this.e.temporada;
    const nova = (m: Omit<Meta, 'estado' | 'temporada'>): Meta => ({
      ...m,
      estado: 'aberta',
      temporada: t,
    });
    this.g.metas = [
      nova({
        id: 'liga',
        tipo: 'liga',
        titulo: comp.nomeCurto,
        texto: o.texto,
        motivo: o.motivo,
        alvo: o.posicaoMaxima,
        ref: comp.id,
        premio: this.valor(o.premio ?? 0.6),
        verba: this.valor(o.verba ?? 0.5),
      }),
    ];
    const forcas = comp.clubes.map((id) => this.jogo.clube(id).reputacao).sort((a, b) => b - a);
    const nivel = Math.min(2, Math.floor((forcas.indexOf(c.reputacao) / forcas.length) * 3));
    const rodadas = comp.turnos * (comp.clubes.length - 1);
    const restam = this.jogo.partidasDoClube(c.id).filter((p) => !p.jogada).length;
    const rng = criarRng(derivarSemente(this.e.semente, 'metas', t, c.id));
    for (const x of rng.shuffle([...EXTRAS]).slice(0, regras.quantosExtras)) {
      const alvo =
        x.id === 'caixa'
          ? c.financas.saldo
          : x.alvos
            ? x.alvos[nivel]
            : x.porRodada
              ? Math.round(rodadas * x.porRodada[nivel])
              : Math.max(2, Math.round(restam * x.porJogo![nivel]));
      this.g.metas.push(
        nova({
          id: x.id,
          tipo: 'extra',
          titulo: x.titulo,
          texto: x.texto.replace('{n}', String(alvo)),
          alvo,
          desde: this.e.dia,
          premio: this.valor(x.premio),
          verba: this.valor(x.verba),
        }),
      );
    }
    this.incluirCopas();
  }

  private gruposDa(r: RegraCopa) {
    return r.grupos
      ? Object.values(this.e.competicoes).filter((c) =>
          r.estadual ? c.id === r.grupos!.prefixo : c.id.startsWith(r.grupos!.prefixo),
        )
      : [];
  }

  private clubesDa(r: RegraCopa): string[] {
    const copa = this.e.copas?.[r.id];
    if (copa) {
      return [
        ...new Set([
          ...copa.diretos,
          ...copa.vivos,
          ...this.e.partidas
            .filter((p) => p.competicaoId === r.id)
            .flatMap((p) => [p.mandanteId, p.visitanteId]),
        ]),
      ];
    }
    return this.gruposDa(r).flatMap((c) => c.clubes);
  }

  /** Uma meta para cada copa que o clube disputa. As que são sorteadas durante o ano entram quando aparecem. */
  incluirCopas() {
    const gid = this.g.clubeId,
      metas = this.g.metas;
    if (!gid || !metas?.length) return;
    for (const r of this.jogo.copas.regras()) {
      if (metas.some((m) => m.ref === r.id) || this.e.copas?.[r.id]?.campeao) continue;
      const clubes = this.clubesDa(r);
      if (!clubes.includes(gid)) continue;
      const L = r.fases.length,
        copa = this.e.copas?.[r.id];
      const inicio = copa
        ? (copa.faseInicial ?? 0)
        : Math.max(
            0,
            L -
              Math.floor(Math.log2(Math.max(2, r.grupos!.classificados * this.gruposDa(r).length))),
          );
      const rank =
        clubes
          .map((id) => this.jogo.clube(id).reputacao)
          .sort((a, b) => b - a)
          .indexOf(this.jogo.clube(gid).reputacao) + 1;
      let alvo = Math.min(L - 1, inicio + (copa ? 1 : 0));
      while (alvo < L - 1 && 2 ** (L - alvo - 1) >= rank) {
        alvo++;
      }
      const antes = this.g.copasAnteriores?.[r.id];
      if (antes !== undefined && antes >= alvo) alvo = Math.min(L, alvo + 1);
      const p = r.estadual ? regras.estadual : regras.copa;
      const da = r.estadual ? 'do' : 'da';
      metas.push({
        id: `copa-${r.id}`,
        tipo: 'copa',
        titulo: r.nomeCurto,
        texto:
          alvo >= L
            ? `Conquistar o título ${da} ${r.nomeCurto}`
            : `Chegar à fase: ${r.fases[alvo].nome}`,
        alvo,
        ref: r.id,
        estado: 'aberta',
        temporada: this.e.temporada,
        premio: this.valor(alvo >= L ? p.premioTitulo : p.premio),
        verba: this.valor(p.verba),
      });
    }
  }

  /** Fase mais alta que o clube alcançou na copa (o total de fases = campeão; -1 = ainda não entrou no mata-mata). */
  private faseAlcancada(id: string): number {
    const copa = this.e.copas?.[id];
    const gid = this.g.clubeId;
    const r = this.jogo.copas.regra(id);
    if (!copa || !r) return -1;
    if (copa.campeao === gid) return r.fases.length;
    const minhas = this.e.partidas.filter(
      (p) => p.competicaoId === id && (p.mandanteId === gid || p.visitanteId === gid),
    );
    return minhas.length
      ? Math.max(...minhas.map((p) => p.rodada - 1))
      : copa.diretos.includes(gid!)
        ? (copa.faseInicial ?? 0)
        : -1;
  }

  /** Quanto já foi feito e quanto falta. Na liga o valor é a posição atual. */
  progresso(m: Meta): { feito: number; alvo: number; texto: string } {
    const c = this.jogo.clubeDoGestor()!;
    const elenco = () => this.jogo.elenco(c.id);
    const jogos = () =>
      this.jogo
        .partidasDoClube(c.id)
        .filter((p) => p.jogada && p.placar && p.dia >= (m.desde ?? 0));
    const saldo = (p: Partida) =>
      p.mandanteId === c.id ? p.placar![0] - p.placar![1] : p.placar![1] - p.placar![0];
    const conta = (feito: number) => ({
      feito: Math.min(feito, m.alvo),
      alvo: m.alvo,
      texto: `${Math.min(feito, m.alvo)} de ${m.alvo}`,
    });
    if (m.tipo === 'liga') {
      const pos = this.jogo.posicaoNaTabela(c.id);
      return { feito: pos <= m.alvo ? 1 : 0, alvo: 1, texto: `Hoje em ${pos}º` };
    }
    if (m.tipo === 'copa') {
      const f = this.faseAlcancada(m.ref!);
      const r = this.jogo.copas.regra(m.ref!);
      return {
        feito: Math.max(0, f),
        alvo: Math.max(1, m.alvo),
        texto:
          f < 0
            ? 'Ainda na fase inicial'
            : f >= (r?.fases.length ?? 0)
              ? 'Campeão'
              : (r?.fases[f].nome ?? ''),
      };
    }
    if (m.id === 'artilheiro') return conta(Math.max(0, ...elenco().map((j) => j.temporada.gols)));
    if (m.id === 'garotos') {
      return conta(
        elenco()
          .filter((j) => this.jogo.idade(j) <= 21)
          .reduce((s, j) => s + j.temporada.jogos, 0),
      );
    }
    if (m.id === 'vitorias') return conta(jogos().filter((p) => saldo(p) > 0).length);
    if (m.id === 'casa')
      return conta(jogos().filter((p) => p.mandanteId === c.id && saldo(p) > 0).length);
    if (m.id === 'goleadas') return conta(jogos().filter((p) => saldo(p) >= 3).length);
    if (m.id === 'revelacao') {
      return conta(
        Math.max(
          0,
          ...elenco().map(
            (j) => Math.round(overall(j)) - (j.ovrTemporada ?? Math.round(overall(j))),
          ),
        ),
      );
    }
    if (m.id === 'defesa') {
      const l = this.jogo.tabela(c.divisaoId).find((x) => x.clubeId === c.id);
      const s = l?.golsContra ?? 0;
      return { feito: s <= m.alvo ? 1 : 0, alvo: 1, texto: `${s} sofridos, limite de ${m.alvo}` };
    }
    return {
      feito: c.financas.saldo > m.alvo ? 1 : 0,
      alvo: 1,
      texto: `${dinheiro(c.financas.saldo)} hoje, contra ${dinheiro(m.alvo)}`,
    };
  }

  private eliminado(m: Meta): boolean {
    const r = this.jogo.copas.regra(m.ref!);
    const copa = this.e.copas?.[m.ref!];
    const gid = this.g.clubeId!;
    if (!r) return true;
    if (!copa) return !!r.grupos && !this.clubesDa(r).includes(gid);
    return !copa.vivos.includes(gid) || (!!copa.campeao && copa.campeao !== gid);
  }

  /** Depois de cada jogo do gestor e uma vez por semana. */
  verificar() {
    this.incluirCopas();
    for (const m of this.lista()) {
      if (m.estado !== 'aberta' || SO_NO_FIM.has(m.id)) continue;
      const p = this.progresso(m);
      if (p.feito >= p.alvo && (m.tipo !== 'copa' || this.faseAlcancada(m.ref!) >= m.alvo)) {
        this.cumprir(m);
      } else if (m.tipo === 'copa' && this.eliminado(m)) {
        m.estado = 'falhou';
        if (this.jogo.diretoria.cobranca === 'cobra')
          this.jogo.mudarConfianca(regras.confianca.falhouCopa);
      }
    }
  }

  private cumprir(m: Meta) {
    const c = this.jogo.clubeDoGestor()!;
    m.estado = 'cumprida';
    this.jogo.lancar(c, 'Prêmios por metas', m.premio);
    const b = this.g.bonusVerba;
    this.g.bonusVerba = {
      temporada: m.temporada + 1,
      valor: (b?.temporada === m.temporada + 1 ? b.valor : 0) + m.verba,
    };
    if (m.tipo !== 'liga') {
      this.jogo.mudarConfianca(m.tipo === 'copa' ? regras.confianca.copa : regras.confianca.extra);
    }
    this.jogo.vivencia.ganhar(regras.xp[m.tipo]);
    this.jogo.conquistas.recentes.push({
      id: `meta-${m.id}-${m.temporada}`,
      nome: `Meta cumprida: ${m.titulo}`,
      descricao: `${m.texto}. Entraram ${dinheiro(m.premio)} no caixa e a verba do ano que vem ganhou ${dinheiro(
        m.verba,
      )}.`,
      nivel: 'ouro',
    });
  }

  /** Fim da temporada: fecha o que só se sabe agora e guarda a campanha nas copas para as metas do próximo ano. */
  encerrar(posicao: number) {
    if (!this.g.clubeId) return;
    this.verificar();
    for (const m of this.lista()) {
      if (m.estado !== 'aberta') continue;
      const p =
        m.tipo === 'liga' ? { feito: posicao <= m.alvo ? 1 : 0, alvo: 1 } : this.progresso(m);
      if (m.tipo !== 'copa' && p.feito >= p.alvo) {
        this.cumprir(m);
      } else {
        m.estado = 'falhou';
      }
    }
    this.g.copasAnteriores = Object.fromEntries(
      this.lista()
        .filter((m) => m.tipo === 'copa')
        .map((m) => [m.ref!, this.faseAlcancada(m.ref!)]),
    );
  }
}

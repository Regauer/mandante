/** Mundo das seleções: datas de seleções, eliminatórias, torneios e ranking. As regras ficam em dados/selecoes.json. */
import regras from '../../dados/selecoes.json';
import { clamp, criarRng, derivarSemente, hashString } from '../nucleo/aleatoriedade/rng';
import { disputaPenaltis } from '../nucleo/competicoes/copa';
import { classificacao, gerarConfrontos, type LinhaTabela } from '../nucleo/competicoes/liga';

import {
  convocar,
  diasDaJanela,
  forcaDosOnze,
  melhorCampanha,
  montarChave,
  montarGrupos,
  notaConvocacao,
  placarPorForca,
  variacaoElo,
} from '../nucleo/competicoes/selecoes';
import type {
  Clube,
  Competicao,
  EstadoSelecoes,
  Jogador,
  Partida,
  Posicao,
  Selecao,
  TorneioSelecoes,
} from '../nucleo/entidades/tipos';
import { gerarJogador } from '../nucleo/gerador/jogador';
import { PartidaViva } from './partida-viva';
import { condicoesDaCarreira } from './condicoes';
import {
  simularPartida,
  type ResultadoPartida,
  type TimeEntrada,
} from '../nucleo/motor-partidas/motor';
import { escalar, melhorFormacao } from '../nucleo/tatica/escalacao';
import { diaDe, partes } from '../nucleo/tempo/datas';
import type { Jogo } from './jogo';
import { CarreiraSelecao } from './selecao-carreira';
import { TecnicoIA } from './tecnico-ia';

type Janela = keyof typeof regras.janelas;

export interface RegraTorneio {
  id: string;
  nome: string;
  curto: string;
  tipo: 'eliminatoria' | 'fase-final' | 'repescagem' | 'liga';
  confed?: string;
  resto?: number;
  restos?: number[];
  grupos: number;
  turnos: number;
  datas?: [number, Janela][];
  diretos?: number;
  melhoresSeguintes?: number;
  repescagem?: number;
  para?: string;
  times?: number;
  terceiros?: number;
  convidados?: { confed: string; vagas: number };
  inicio?: { mes: number; dia: number };
  passo?: number;
  fases?: { nome: string; dia: number }[];
  peso?: number;
  final?: { mes: number; dia: number; passo: number };
  janela?: Janela;
}
export const TORNEIOS = regras.torneios as unknown as RegraTorneio[];

const COTAS = regras.convocados as Record<string, number>;
const JANELAS = Object.entries(regras.janelas) as [Janela, { mes: number; dia: number }][];
export const TOTAL_CONVOCADOS = Object.values(COTAS).reduce((a, b) => a + b, 0);
export const AMISTOSO = 'sel-amistoso';
const LETRAS = 'ABCDEFGHIJKLMNOP';
export const ehSelecao = (id: string | null | undefined): boolean => !!id?.startsWith('sel:');

/** Períodos em que os campeonatos tentam parar: as datas de seleções e o grande torneio do ano que interessa ao continente. */
export function pausasDeSelecoes(ano: number, confed?: string): [number, number][] {
  const l: [number, number][] = JANELAS.map(([, j]) => {
    const [a, b] = diasDaJanela(ano, j);
    return [a - 1, b];
  });

  for (const r of TORNEIOS) {
    if (
      r.tipo === 'fase-final' &&
      r.resto === ano % 4 &&
      (!r.confed || r.confed === confed || r.convidados?.confed === confed)
    ) {
      const i = diaDe(ano, r.inicio!.mes, r.inicio!.dia);
      l.push([i - 2, i + r.fases![r.fases!.length - 1].dia]);
    }
  }
  return l;
}

export class Selecoes {
  readonly carreira: CarreiraSelecao;

  constructor(readonly jogo: Jogo) {
    this.carreira = new CarreiraSelecao(this);
  }
  get st(): EstadoSelecoes {
    return this.jogo.estado.selecoes ?? this.criar();
  }

  private rng(...k: (string | number)[]) {
    return criarRng(derivarSemente(this.jogo.estado.semente, 'selecoes', ...k));
  }

  private criar(): EstadoSelecoes {
    const e = this.jogo.estado,
      times: Record<string, Selecao> = {};
    for (const t of regras.times) {
      const id = `sel:${t.sigla}`;
      const h = hashString(id);
      const extra = this.jogo.pacote.selecoes?.[t.nacao];
      times[id] = {
        id,
        nome: t.nacao,
        nomeCurto: t.nacao,
        sigla: t.sigla,
        cidade: '',
        cores: t.cores as [string, string],
        escudo: extra?.escudo,
        desenho: extra?.desenho,
        reputacao: t.nivel,
        torcida: 5000,
        estadio: { nome: 'Estádio Nacional', capacidade: 55000 },
        natureza: 'associativo',
        nivelBase: t.nivel,
        nivelTreino: 60,
        perfilIA: 'conservador',
        divisaoId: AMISTOSO,
        tatica: {
          formacao: (['4-3-3', '4-2-3-1', '4-4-2', '3-5-2', '4-1-4-1'] as const)[h % 5],
          mentalidade: 'equilibrada',
          pressao: 'media',
          linha: 'media',
          ritmo: 'normal',
          escalacao: null,
        },
        financas: { saldo: 0, limiteFolha: 0, receitasTemporada: {}, despesasTemporada: {} },
        precoIngresso: 40,
        nacao: t.nacao,
        confed: t.confed,
        nivel: t.nivel,
        elo: 0,
      };
    }
    const st: EstadoSelecoes = (e.selecoes = {
      times,
      competicoes: {},
      partidas: [],
      torneios: [],
      classificados: {},
      convocados: {},
      extras: {},
      campeoes: [],
      ano: 0,
      carreira: { convites: [], historico: [] },
    });
    st.competicoes[AMISTOSO] = this.comp(
      AMISTOSO,
      'Amistoso internacional',
      'Amistoso',
      Object.keys(times),
      1,
    );
    for (const s of Object.values(times)) {
      s.elo = Math.round(this.forca(s.id) * 20);
      s.reputacao = Math.round(this.forca(s.id));
    }
    return st;
  }

  private comp(
    id: string,
    nome: string,
    nomeCurto: string,
    clubes: string[],
    turnos: number,
  ): Competicao {
    return {
      id,
      nome,
      nomeCurto,
      nivel: 9,
      turnos,
      pontos: { vitoria: 3, empate: 1, derrota: 0 },
      premioPorPosicao: [],
      cotaTvMensalBase: 0,
      cotaTvPorReputacao: 0,
      inicio: { mes: 1, dia: 1 },
      fim: { mes: 12, dia: 31 },
      clubes,
      continental: { copa: id, rotulo: nomeCurto },
    };
  }

  // jogadores e força
  private pools: { chave: string; m: Map<string, Jogador[]> } | null = null;

  pool(id: string): Jogador[] {
    const e = this.jogo.estado,
      chave = `${e.dia}`;
    if (this.pools?.chave !== chave) {
      const m = new Map<string, Jogador[]>();
      for (const j of Object.values(e.jogadores)) {
        const l = m.get(j.nacionalidade);
        if (l) {
          l.push(j);
        } else {
          m.set(j.nacionalidade, [j]);
        }
      }
      this.pools = { chave, m };
      this.forcas.clear();
    }
    return this.pools.m.get(this.jogo.estado.selecoes!.times[id].nacao) ?? [];
  }

  private forcas = new Map<string, number>();

  forca(id: string): number {
    const p = this.pool(id);
    let f = this.forcas.get(id);
    if (f === undefined) {
      this.forcas.set(id, (f = forcaDosOnze(p, this.jogo.estado.selecoes!.times[id].nivel)));
    }
    return f;
  }

  /** País com pouca gente no mundo do jogo: completa a lista com jogadores criados só para a seleção. */
  private completar(id: string, lista: Jogador[]): Jogador[] {
    const st = this.st,
      s = st.times[id],
      e = this.jogo.estado;
    if (lista.length >= 23 && lista.filter((j) => j.posicao === 'GOL').length >= 2) return lista;
    let extras = st.extras[id];
    if (!extras) {
      extras = st.extras[id] = [];
      const rng = this.rng('extras', id, e.temporada);
      let n = 0;
      for (const [pos, q] of Object.entries(COTAS)) {
        for (let i = lista.filter((j) => j.posicao === pos).length; i < q; i++) {
          extras.push(
            gerarJogador(
              {
                rng,
                pacote: this.jogo.pacote,
                novoId: () => `xs-${s.sigla}-${e.temporada}-${++n}`,
                temporada: e.temporada,
              },
              {
                posicao: pos as Posicao,
                alvo: s.nivel - 3 + rng.normal(0, 3),
                idade: rng.int(20, 32),
                clubeId: null,
                nacionalidade: s.nacao,
              },
            ),
          );
        }
      }
    }
    const nova = [...lista];
    for (const x of extras) {
      if (
        nova.length < TOTAL_CONVOCADOS ||
        (x.posicao === 'GOL' && nova.filter((j) => j.posicao === 'GOL').length < 2)
      ) {
        nova.push(x);
      }
    }
    return nova;
  }

  /** Todos os que podem ser chamados, do mais ao menos cotado. */
  candidatos(id: string): Jogador[] {
    const p = this.pool(id);
    return p.length >= TOTAL_CONVOCADOS + 8
      ? p
      : [
          ...p,
          ...this.completar(id, convocar(p, COTAS, regras.escolha)).filter((j) => !p.includes(j)),
        ];
  }

  sugerir(id: string): Jogador[] {
    return this.completar(id, convocar(this.pool(id), COTAS, regras.escolha));
  }

  jogador(id: string): Jogador | undefined {
    const e = this.jogo.estado;
    if (e.jogadores[id]) return e.jogadores[id];
    const sig = id.split('-')[1];
    return this.st.extras[`sel:${sig}`]?.find((j) => j.id === id);
  }

  /** Convocados prontos para jogar: cópias sem suspensão de clube. Quem se aposentou ou se machucou é trocado. */
  elenco(id: string): Jogador[] {
    const st = this.st;
    if (!st.times[id]) return [];
    const ids = st.convocados[id] ?? (st.convocados[id] = this.sugerir(id).map((j) => j.id));
    let lista = ids.map((x) => this.jogador(x)).filter((j): j is Jogador => !!j);
    if (id !== this.carreira.meuId && lista.filter((j) => j.lesaoDias <= 0).length < 18) {
      lista = this.sugerir(id);
      st.convocados[id] = lista.map((j) => j.id);
    }
    return this.completar(id, lista).map((j) => ({
      ...j,
      naSelecao: 0,
      suspensoJogos: st.suspensos?.[j.id] ?? 0,
      clubeId: j.clubeId,
    }));
  }

  definirConvocados(id: string, ids: string[]) {
    this.st.convocados[id] = ids;
    this.st.escolhidos = true;
    this.apresentar(id);
  }

  nota(j: Jogador): number {
    return notaConvocacao(j, regras.escolha);
  }

  /** Fora do período em que a seleção está reunida, ou para trocar quem se machucou. */
  listaAberta(id: string): boolean {
    return (
      this.jogo.estado.dia - (this.st.reunidas?.[id] ?? -99) > 1 ||
      (this.st.convocados[id] ?? []).some((x) => (this.jogador(x)?.lesaoDias ?? 0) > 0)
    );
  }

  // calendário
  ranking(): Selecao[] {
    return Object.values(this.st.times).sort((a, b) => b.elo - a.elo);
  }

  posicao(id: string): number {
    return this.ranking().findIndex((s) => s.id === id) + 1;
  }

  regra(id: string): RegraTorneio | undefined {
    return TORNEIOS.find((t) => t.id === id);
  }

  nome(id: string, curto = false): string {
    const r = this.regra(id.split(':')[0]);
    const p = this.jogo.pacote.nomesCompeticoes?.[id.split(':')[0]];
    return (
      p?.[curto ? 1 : 0] ??
      (curto ? r?.curto : r?.nome) ??
      this.st.competicoes[id]?.nome ??
      'Amistoso internacional'
    );
  }

  private novaPartida(
    competicaoId: string,
    rodada: number,
    dia: number,
    casa: string,
    fora: string,
    fase?: string,
  ): Partida {
    const p: Partida = {
      id: this.jogo.novoId('sp'),
      competicaoId,
      rodada,
      dia,
      mandanteId: casa,
      visitanteId: fora,
      jogada: false,
      ...(fase ? { fase } : {}),
    };
    this.st.partidas.push(p);
    return p;
  }

  private criarGrupos(
    t: TorneioSelecoes,
    r: RegraTorneio,
    grupos: string[][],
    dias: (rodada: number, grupo: number) => number,
  ) {
    grupos.forEach((ids, g) => {
      const id = `${t.id}:${LETRAS[g]}`;
      const rot = grupos.length > 1 ? `Grupo ${LETRAS[g]}` : 'Tabela única';
      this.st.competicoes[id] = this.comp(
        id,
        `${this.nome(r.id)}${grupos.length > 1 ? `, grupo ${LETRAS[g]}` : ''}`,
        rot,
        ids,
        r.turnos ?? 1,
      );
      t.grupos.push(id);
      gerarConfrontos(ids, r.turnos ?? 1, this.rng('grupo', id)).forEach((rod, i) =>
        rod.forEach(([a, b]) => this.novaPartida(id, i + 1, dias(i, g), a, b)),
      );
    });
  }

  private abrirAno(ano: number) {
    const st = this.st,
      resto = ano % 4;
    st.ano = ano;
    const velho = diaDe(ano - 1, 1, 1);
    const eu = this.carreira.meuId;
    const vivos = new Set(
      st.torneios
        .filter((t) => !t.encerrado || t.ano >= ano - 2)
        .flatMap((t) => [...t.grupos, t.id]),
    );
    st.partidas = st.partidas.filter(
      (p) =>
        !p.jogada ||
        p.dia >= velho ||
        p.mandanteId === eu ||
        p.visitanteId === eu ||
        (vivos.has(p.competicaoId) && p.competicaoId !== AMISTOSO),
    );
    st.torneios = st.torneios.filter((t) => vivos.has(t.id));
    for (const id of Object.keys(st.competicoes)) {
      if (id !== AMISTOSO && !vivos.has(id)) delete st.competicoes[id];
    }
    if (ano % 2 === 0) st.extras = {};
    const rank = this.ranking();
    for (const r of TORNEIOS) {
      if (r.tipo === 'fase-final' || !(r.restos ?? [r.resto]).includes(resto)) continue;
      const t: TorneioSelecoes = { id: `${r.id}:${ano}`, chave: r.id, ano, grupos: [], fases: [] };
      if (r.tipo === 'repescagem') {
        const l = (st.classificados['sel-repescagem'] ?? [])
          .slice(0, 4)
          .sort((a, b) => st.times[b].elo - st.times[a].elo);
        st.classificados['sel-repescagem'] = [];
        if (l.length < 4) continue;
        const dia = diasDaJanela(ano, regras.janelas[r.janela!])[1];
        t.fases = [
          {
            nome: 'Jogo único',
            dia,
            partidas: [
              [l[0], l[3]],
              [l[1], l[2]],
            ].map(([a, b]) => this.novaPartida(t.id, 1, dia, a, b, 'Jogo único').id),
          },
        ];
        t.vivos = l;
        st.torneios.push(t);
        continue;
      }
      const ids = rank
        .filter((s) => s.confed === r.confed)
        .map((s) => s.id)
        .slice(0, r.tipo === 'liga' ? 48 : 999);
      const dias = r.datas!.flatMap(([mais, j]) => diasDaJanela(ano + mais, regras.janelas[j]));
      st.torneios.push(t);
      this.criarGrupos(
        t,
        r,
        montarGrupos(ids, r.grupos, this.rng('sorteio', t.id), r.tipo === 'liga'),
        (i) => dias[i],
      );
    }
    this.amistosos(ano);
    st.partidas.sort((a, b) => a.dia - b.dia);
  }

  private amistosos(ano: number) {
    const st = this.st;
    const melhores = this.ranking()
      .slice(0, regras.amistosos.melhores)
      .map((s) => s.id);
    const eu = this.carreira.meuId;
    if (eu && !melhores.includes(eu)) melhores.push(eu);
    for (const [, j] of JANELAS) {
      for (const dia of diasDaJanela(ano, j)) {
        const ocupados = new Set(
          st.partidas.filter((p) => p.dia === dia).flatMap((p) => [p.mandanteId, p.visitanteId]),
        );
        const livres = melhores.filter((id) => !ocupados.has(id));
        const rng = this.rng('amistosos', dia);
        while (livres.length > 1) {
          const a = livres.shift()!;
          const b = livres.splice(
            rng.int(0, Math.min(livres.length, regras.amistosos.distancia) - 1),
            1,
          )[0];
          this.novaPartida(
            AMISTOSO,
            1,
            dia,
            ...((rng.chance(0.5) ? [a, b] : [b, a]) as [string, string]),
          );
        }
      }
    }
  }

  /** Depois da repescagem de março: sorteio dos torneios do meio do ano e as finais da liga europeia. */
  private abrirTorneios(ano: number) {
    const st = this.st,
      rank = this.ranking();
    for (const r of TORNEIOS.filter((x) => x.tipo === 'fase-final' && x.resto === ano % 4)) {
      const ids: string[] = [...new Set(st.classificados[r.id] ?? [])].slice(0, r.times);
      st.classificados[r.id] = [];
      const convidados = r.convidados
        ? rank
            .filter((s) => s.confed === r.convidados!.confed)
            .slice(0, r.convidados.vagas)
            .map((s) => s.id)
        : [];
      for (const s of rank) {
        if (ids.length + convidados.length >= r.times!) break;
        if ((!r.confed || s.confed === r.confed) && !ids.includes(s.id)) ids.push(s.id);
      }
      ids.push(...convidados);
      ids.sort((a, b) => st.times[b].elo - st.times[a].elo);
      const t: TorneioSelecoes = { id: `${r.id}:${ano}`, chave: r.id, ano, grupos: [], fases: [] };
      const inicio = diaDe(ano, r.inicio!.mes, r.inicio!.dia);
      t.inicio = inicio;
      st.torneios.push(t);
      this.criarGrupos(
        t,
        { ...r, turnos: 1 },
        montarGrupos(ids, r.grupos, this.rng('sorteio', t.id)),
        (i, g) => inicio + i * r.passo! + Math.floor((g * r.passo!) / r.grupos),
      );
      const eu = this.carreira.meuId;
      if (eu && ids.includes(eu)) {
        const g = t.grupos.map((x) => st.competicoes[x]).find((c) => c.clubes.includes(eu))!;
        this.jogo.mensagem(
          'imprensa',
          `Sorteio: ${this.nome(r.id, true)} ${ano}`,
          `${st.times[eu].nome} caiu no ${g.nomeCurto}, com ${g.clubes
            .filter((x) => x !== eu)
            .map((x) => st.times[x].nome)
            .join(', ')}. A estreia é em junho.`,
          true,
        );
      }
    }
    for (const t of st.torneios.filter(
      (x) => x.ano === ano - 1 && this.regra(x.chave)?.final && !x.campeao && !x.fases.length,
    )) {
      const r = this.regra(t.chave)!;
      const l = t.grupos.slice(0, 4).map((g) => this.tabela(g)[0].clubeId);
      const dia = diaDe(ano, r.final!.mes, r.final!.dia);
      t.vivos = l;
      t.encerrado = false;
      t.fases = [
        {
          nome: 'Semifinal',
          dia,
          partidas: [
            [l[0], l[3]],
            [l[1], l[2]],
          ].map(([a, b]) => this.novaPartida(t.id, 1, dia, a, b, 'Semifinal').id),
        },
      ];
    }
    st.partidas.sort((a, b) => a.dia - b.dia);
  }

  tabela(compId: string): LinhaTabela[] {
    return classificacao(this.st.competicoes[compId], this.st.partidas);
  }

  // dia a dia
  jogoDeHoje(): Partida | null {
    const eu = this.carreira.meuId;
    if (!eu) return null;
    const d = this.jogo.estado.dia;
    return (
      this.st.partidas.find(
        (p) => p.dia === d && !p.jogada && (p.mandanteId === eu || p.visitanteId === eu),
      ) ?? null
    );
  }

  proxima(id: string): Partida | null {
    const d = this.jogo.estado.dia;
    return (
      this.st.partidas.find(
        (p) => !p.jogada && p.dia >= d && (p.mandanteId === id || p.visitanteId === id),
      ) ?? null
    );
  }

  /** Fecha os jogos de hoje e prepara o que vem. Roda uma vez por dia, antes de o dia virar. */
  diario() {
    const e = this.jogo.estado,
      st = this.st,
      p = partes(e.dia);
    if (st.ano !== p.ano) this.abrirAno(p.ano);
    if (p.mes === 4 && p.dia === 2) this.abrirTorneios(p.ano);
    const hoje = st.partidas.filter((x) => x.dia <= e.dia && !x.jogada);
    if (hoje.length) {
      for (const x of hoje) {
        this.simular(x);
      }
      this.aposJogos();
    }
    this.convocacoes();
    this.carreira.diario();
  }

  /** Quatro dias antes da janela ou do torneio saem as listas; enquanto a seleção joga, o clube fica sem os convocados. */
  private convocacoes() {
    const e = this.jogo.estado;
    const st = this.st;
    const em = new Set<string>();
    const eu = this.carreira.meuId;
    for (const x of st.partidas) {
      if (x.dia > e.dia + 7) break;
      if (x.dia > e.dia && !x.jogada) {
        em.add(x.mandanteId);
        em.add(x.visitanteId);
      }
    }
    const meuClube = e.gestor.clubeId,
      chamados: Jogador[] = [];
    for (const id of em) {
      const x = this.proxima(id)!;
      const falta = x.dia - e.dia;
      const comeca = !st.reunidas?.[id] || e.dia - st.reunidas[id] > 9;
      if (comeca && falta === 7 && id === eu && !st.escolhidos) {
        this.jogo.mensagem(
          'comissao',
          `Hora de convocar: ${st.times[id].nome}`,
          `${st.times[id].nome} joga em 7 dias contra ${
            st.times[x.mandanteId === id ? x.visitanteId : x.mandanteId].nome
          } (${this.nomeJogo(x)}). Faça a lista em Seleção, Convocação. Se preferir não mexer, a comissão chama os melhores.`,
          true,
        );
      }
      if (falta > 3) continue;
      if (comeca) {
        if (!(id === eu && st.escolhidos)) st.convocados[id] = this.sugerir(id).map((j) => j.id);
        for (const j of st.convocados[id]) {
          if (e.jogadores[j]?.clubeId === meuClube && meuClube) chamados.push(e.jogadores[j]);
        }
        if (id === eu) st.escolhidos = false;
      }
      if (comeca && id !== eu) {
        st.times[id].tatica.formacao = melhorFormacao(this.elenco(id), st.times[id].tatica);
      }
      (st.reunidas ??= {})[id] = e.dia;
      this.apresentar(id);
    }
    if (chamados.length) {
      this.jogo.mensagem(
        'imprensa',
        chamados.length === 1
          ? `Convocado: ${chamados[0].apelido}`
          : `${chamados.length} convocados do seu clube`,
        `${chamados.map((j) => `${j.nome} (${j.nacionalidade})`).join('\n')}\nEles desfalcam o clube enquanto a seleção estiver reunida e voltam com menos fôlego.`,
        false,
      );
    }
  }

  private apresentar(id: string) {
    const e = this.jogo.estado;
    if (this.st.reunidas?.[id] === undefined || e.dia - this.st.reunidas[id] > 1) return;
    for (const j of this.st.convocados[id] ?? []) {
      const x = e.jogadores[j];
      if (x) x.naSelecao = 2;
    }
  }

  nomeJogo(p: Partida): string {
    const c = this.st.competicoes[p.competicaoId];
    return `${this.nome(p.competicaoId, false)}${
      p.fase
        ? `, ${p.fase.toLowerCase()}`
        : c && p.competicaoId !== AMISTOSO
          ? `, ${c.nomeCurto.toLowerCase()}, rodada ${p.rodada}`
          : ''
    }`;
  }

  neutro(p: Partida): boolean {
    const r = this.regra(p.competicaoId.split(':')[0]);
    return !!p.fase || r?.tipo === 'fase-final';
  }

  // partidas
  private simular(p: Partida) {
    const eu = this.carreira.meuId;
    if (eu && (p.mandanteId === eu || p.visitanteId === eu)) {
      this.jogar(p);
      return;
    }
    const st = this.st;
    const rng = this.rng('jogo', p.id);
    const placar = placarPorForca(
      rng,
      this.forca(p.mandanteId),
      this.forca(p.visitanteId),
      this.neutro(p),
      regras.forca,
    );
    p.gols = [];
    [p.mandanteId, p.visitanteId].forEach((id, l) => {
      const lista = (st.convocados[id] ?? [])
        .map((x) => this.jogador(x))
        .filter((j): j is Jogador => !!j && j.lesaoDias <= 0);
      if (lista.length < 11) return;
      const onze = [...lista]
        .sort((a, b) => b.atr.decisoes + b.condicao / 4 - a.atr.decisoes - a.condicao / 4)
        .slice(0, 14);
      for (const j of onze) {
        const c = (j.selecao ??= { jogos: 0, gols: 0 });
        c.jogos++;
        j.condicao = Math.max(35, j.condicao - regras.clube.cansaco);
        if (this.jogo.estado.jogadores[j.id] && rng.chance(regras.clube.chanceLesao))
          this.jogo.machucar(j);
      }
      for (let i = 0; i < placar[l]; i++) {
        const j = rng.weighted(onze, (x) =>
          x.posicao === 'GOL'
            ? 0
            : (x.atr.finalizacao / 50) ** 3 *
              (['ATA', 'PD', 'PE'].includes(x.posicao) ? 3 : x.posicao === 'MEI' ? 2 : 0.7),
        );
        j.selecao!.gols++;
        p.gols!.push({
          minuto: rng.int(2, 90),
          clubeId: id,
          jogadorId: j.id,
          assistenciaId: null,
          tipo: 'normal',
        });
      }
    });
    p.gols.sort((a, b) => a.minuto - b.minuto);
    this.registrar(p, placar);
  }

  private registrar(p: Partida, placar: [number, number]) {
    const st = this.st;
    const a = st.times[p.mandanteId];
    const b = st.times[p.visitanteId];
    const peso =
      p.competicaoId === AMISTOSO ? 0.5 : (this.regra(p.competicaoId.split(':')[0])?.peso ?? 1);
    p.jogada = true;
    p.placar = placar;
    const v = variacaoElo(
      a.elo + (this.neutro(p) ? 0 : 60),
      b.elo,
      placar,
      regras.forca.elo * peso,
    );
    a.elo = Math.round(a.elo + v);
    b.elo = Math.round(b.elo - v);
    a.reputacao = clamp(Math.round(a.elo / 20), 20, 99);
    b.reputacao = clamp(Math.round(b.elo / 20), 20, 99);
    if (p.fase) {
      let [x, y] = placar;
      if (x === y) {
        const f = (id: string) => {
          const l = this.elenco(id).filter((j) => j.lesaoDias <= 0);
          const c = l
            .map((j) => (j.atr.finalizacao + j.atr.compostura + j.atr.bolasParadas) / 3)
            .sort((q, w) => w - q)
            .slice(0, 5);
          return [
            c.reduce((q, w) => q + w, 0) / Math.max(1, c.length),
            Math.max(
              30,
              ...l
                .filter((j) => j.posicao === 'GOL')
                .map((j) => (j.atr.defesaPenaltis + j.atr.reflexos) / 2),
            ),
          ];
        };
        const [ca, ga] = f(a.id),
          [cb, gb] = f(b.id);
        p.penaltis = disputaPenaltis(this.rng('penaltis', p.id), ca, ga, cb, gb);
        [x, y] = p.penaltis;
      }
      p.vencedorId = x > y ? a.id : b.id;
    }
  }

  /** Campo do gestor da seleção: escalação dele de um lado, técnico automático do outro. */
  private entradas(p: Partida): [TimeEntrada, TimeEntrada] {
    const v = this.vista()!;
    const eu = this.carreira.meuId;
    const lado = (id: string): TimeEntrada => {
      if (id !== eu) {
        const a = v.tecnico.plano(id, p);
        return {
          clubeId: id,
          tatica: a.tatica,
          titulares: a.titulares,
          banco: a.banco,
          reage: a.reage,
        };
      }
      const t = this.st.times[id].tatica;
      const x =
        v.rodizioHoje === 'completo'
          ? escalar(this.elenco(id), t)
          : v.tecnico.poupar(id, v.rodizioHoje);
      return {
        clubeId: id,
        tatica: t,
        titulares: x.titulares,
        banco: x.banco,
        animo: p.prelecao?.animo,
      };
    };
    return [lado(p.mandanteId), lado(p.visitanteId)];
  }

  jogar(p: Partida) {
    const [m, v] = this.entradas(p),
      a = this.vista()!.arbitroDe(p);
    p.arbitro = a.nome;
    this.concluir(
      p,
      simularPartida({
        mandante: m,
        visitante: v,
        condicoes: this.condicoes(p),
        semente: derivarSemente(this.jogo.estado.semente, p.id),
        registrarEventos: true,
        rigorArbitro: a.rigor,
        neutro: this.neutro(p),
      }),
      [m, v],
    );
  }

  private condicoes(p: Partida) {
    return condicoesDaCarreira(
      this.jogo,
      this.st.times[p.mandanteId],
      this.st.times[p.visitanteId],
      p.dia,
      p.id,
    );
  }

  aoVivo(p: Partida): PartidaViva {
    const hoje = this.st.partidas.filter((x) => x.dia === p.dia && !x.jogada && x !== p);
    for (const x of hoje) {
      this.simular(x);
    }
    const ent = this.entradas(p),
      a = this.vista()!.arbitroDe(p);
    p.arbitro = a.nome;
    const viva = new PartidaViva(
      this.st.times[p.mandanteId],
      this.st.times[p.visitanteId],
      this.nomeJogo(p),
      ent,
      derivarSemente(this.jogo.estado.semente, p.id),
      p.mandanteId === this.carreira.meuId ? 0 : 1,
      { condicoes: this.condicoes(p), rigor: a.rigor, neutro: this.neutro(p) },
      (r) => {
        this.concluir(p, r, ent);
        this.aposJogos();
      },
      hoje.filter(
        (x) =>
          x.competicaoId === p.competicaoId ||
          (p.competicaoId !== AMISTOSO && x.competicaoId !== AMISTOSO),
      ),
    );
    viva.motor.talentoFala = this.jogo.vivencia.talento('motivador');
    return viva;
  }

  jogarHoje(): Partida | null {
    const p = this.jogoDeHoje();
    if (p) {
      this.jogar(p);
      this.aposJogos();
    }
    return p;
  }

  private concluir(p: Partida, r: ResultadoPartida, ent: [TimeEntrada, TimeEntrada]) {
    const st = this.st;
    const eu = this.carreira.meuId;
    const susp = (st.suspensos ??= {});
    const jogaram = new Set(r.participacoes.map((x) => x.jogadorId));
    p.gols = r.gols;
    p.estat = r.estat;
    p.notas = Object.fromEntries(r.participacoes.map((x) => [x.jogadorId, x.nota]));
    p.escalacoes = [
      ent[0].titulares.map((t) => t.jogador.id),
      ent[1].titulares.map((t) => t.jogador.id),
    ];
    p.eventos = r.eventos.filter((x) => !['passe', 'passeErrado', 'conducao'].includes(x.tipo));
    const { mentalidade, pressao, linha, ritmo } = ent[p.mandanteId === eu ? 0 : 1].tatica;
    p.taticaGestor = { mentalidade, pressao, linha, ritmo };
    p.publico = Math.round(38000 + this.rng('publico', p.id).range(0, 30000));
    for (const id of Object.keys(susp)) {
      if (!jogaram.has(id) && --susp[id] <= 0) delete susp[id];
    }
    for (const x of r.participacoes) {
      const j = this.jogador(x.jogadorId);
      if (!j || x.minutos <= 0) continue;
      const c = (j.selecao ??= { jogos: 0, gols: 0 });
      c.jogos++;
      c.gols += x.gols;
      j.condicao = x.condicaoFinal;
      if (x.vermelho) susp[j.id] = 1;
      if (x.lesionado && this.jogo.estado.jogadores[j.id]) this.jogo.machucar(j);
    }
    this.registrar(p, r.placar);
    this.carreira.aposJogo(p);
  }

  // avanço dos torneios
  private aposJogos() {
    const st = this.st;
    for (const t of st.torneios) {
      if (t.encerrado) continue;
      const r = this.regra(t.chave)!;
      if (t.fases.length) {
        this.avancarFase(t, r);
        continue;
      }
      const jogos = st.partidas.filter((p) => t.grupos.includes(p.competicaoId));
      if (!jogos.length || jogos.some((p) => !p.jogada)) continue;
      const tabs = t.grupos.map((g) => this.tabela(g));
      if (r.tipo === 'fase-final') {
        this.criarMataMata(t, r, tabs);
      } else {
        t.encerrado = true;
        if (r.tipo === 'eliminatoria') this.classificar(t, r, tabs);
      }
    }
  }

  private classificar(t: TorneioSelecoes, r: RegraTorneio, tabs: LinhaTabela[][]) {
    const st = this.st;
    const d = r.diretos ?? 1;
    const passam = tabs.flatMap((x) => x.slice(0, d)).map((l) => l.clubeId);
    const seguintes = tabs
      .map((x) => x[d])
      .filter(Boolean)
      .sort(melhorCampanha)
      .map((l) => l.clubeId);
    passam.push(...seguintes.splice(0, r.melhoresSeguintes ?? 0));
    t.classificados = passam;
    (st.classificados[r.para!] ??= []).push(...passam);
    if (r.repescagem) {
      const l = seguintes.slice(0, r.repescagem);
      (st.classificados['sel-repescagem'] ??= []).push(...l);
      t.repescados = l;
    }
    this.carreira.aposEliminatoria(t, passam);
  }

  private criarMataMata(t: TorneioSelecoes, r: RegraTorneio, tabs: LinhaTabela[][]) {
    const pos = (i: number) => tabs.map((x) => x[i]).sort(melhorCampanha);
    const l = [...pos(0), ...pos(1), ...pos(2).slice(0, r.terceiros ?? 0)].map((x) => x.clubeId);
    const grupo = (id: string) => t.grupos.find((g) => this.st.competicoes[g].clubes.includes(id))!;
    t.vivos = l;
    this.criarFase(t, r, montarChave(l, grupo));
    this.carreira.aposGrupos(t);
  }

  private criarFase(t: TorneioSelecoes, r: RegraTorneio, pares: [string, string][]) {
    const f = r.fases![t.fases.length];
    const base = t.inicio! + f.dia;
    const espalha = pares.length >= 16 ? 4 : pares.length >= 8 ? 3 : pares.length > 1 ? 2 : 1;
    const partidas = pares.map(
      ([a, b], i) =>
        this.novaPartida(
          t.id,
          t.fases.length + 1,
          base + Math.floor((i * espalha) / pares.length),
          a,
          b,
          f.nome,
        ).id,
    );
    t.fases.push({ nome: f.nome, dia: base, partidas });
    this.st.partidas.sort((a, b) => a.dia - b.dia);
  }

  private avancarFase(t: TorneioSelecoes, r: RegraTorneio) {
    const st = this.st;
    const f = t.fases[t.fases.length - 1];
    const jogos = f.partidas.map((id) => st.partidas.find((p) => p.id === id)!);
    if (jogos.some((p) => !p?.jogada)) return;
    const v = jogos.map((p) => p.vencedorId!);
    t.vivos = v;
    if (r.tipo === 'repescagem') {
      t.encerrado = true;
      (st.classificados[r.para!] ??= []).push(...v);
      this.carreira.aposEliminatoria(t, v);
      return;
    }
    if (v.length === 1) {
      t.campeao = v[0];
      t.vice = jogos[0].mandanteId === v[0] ? jogos[0].visitanteId : jogos[0].mandanteId;
      t.encerrado = true;
      st.campeoes.push({
        torneio: t.chave,
        ano: partes(this.jogo.estado.dia).ano,
        id: v[0],
        vice: t.vice,
      });
      this.jogo.mensagem(
        'imprensa',
        `${st.times[v[0]].nome} campeã: ${this.nome(t.chave, true)}`,
        `${st.times[v[0]].nome} venceu ${st.times[t.vice].nome} por ${Math.max(...jogos[0].placar!)} a ${Math.min(
          ...jogos[0].placar!,
        )}${
          jogos[0].penaltis
            ? ` (${Math.max(...jogos[0].penaltis)} a ${Math.min(...jogos[0].penaltis)} nos pênaltis)`
            : ''
        } e ficou com o título.`,
        false,
      );
      this.carreira.fimDeTorneio(t);
      return;
    }
    if (r.final) {
      const dia = f.dia + r.final.passo;
      t.fases.push({
        nome: 'Final',
        dia,
        partidas: [this.novaPartida(t.id, 2, dia, v[0], v[1], 'Final').id],
      });
      st.partidas.sort((a, b) => a.dia - b.dia);
      return;
    }
    const pares: [string, string][] = [];
    for (let i = 0; i < v.length; i += 2) {
      pares.push([v[i], v[i + 1]]);
    }
    this.criarFase(t, r, pares);
  }

  // a carreira vista pela seleção
  private _vista: { id: string; dia: number; v: Jogo } | null = null;

  /** O mesmo jogo, com a seleção no lugar do clube: as telas de tática, pré-jogo e partida funcionam sem saber da diferença. */
  vista(): Jogo | null {
    const id = this.carreira.meuId;
    return id ? this.ver(id) : null;
  }

  /** Para rever um jogo de seleção mesmo sem treinar nenhuma. */
  vistaNeutra(): Jogo {
    return this.ver(this.carreira.meuId ?? 'sel:');
  }

  private ver(id: string): Jogo {
    const real = this.jogo,
      e = real.estado,
      st = this.st;
    if (this._vista?.id === id && this._vista.dia === e.dia) return this._vista.v;
    const trocado = <T extends object>(alvo: T, novo: (k: string) => unknown) =>
      new Proxy(alvo, {
        get: (o, k) => (typeof k === 'string' ? novo(k) : undefined) ?? Reflect.get(o, k),
      });
    const gestor = trocado(e.gestor, (k) =>
      k === 'clubeId' ? id : k === 'objetivo' ? null : undefined,
    );
    const clubes = trocado(e.clubes, (k) => st.times[k]);
    const jogadores = trocado(e.jogadores, (k) => (k in e.jogadores ? undefined : this.jogador(k)));
    const estado = trocado(
      e,
      (k) =>
        (
          ({
            gestor,
            clubes,
            jogadores,
            partidas: st.partidas,
            competicoes: st.competicoes,
            copas: {},
          }) as Record<string, unknown>
        )[k],
    );
    const copas = Object.create(real.copas, { nome: { value: (x: string) => this.nome(x) } });
    const v = Object.create(real, {
      estado: { value: estado },
      copas: { value: copas },
      rodizioHoje: { value: 'completo', writable: true },
      elenco: { value: (x: string) => (ehSelecao(x) ? this.elenco(x) : real.elenco(x)) },
      clube: { value: (x: string) => st.times[x] ?? real.clube(x) },
      tabela: { value: (x: string) => this.tabela(x) },
      overallVisto: { value: (j: Jogador, p?: Posicao) => real.geralDe(j, p) },
      conheceBem: { value: () => true },
      arbitroDe: { value: (p: Partida) => this.arbitro(p) },
      paisDo: { value: (x: string) => st.times[x]?.sigla ?? real.paisDo(x) },
    }) as Jogo;
    Object.defineProperty(v, 'tecnico', { value: new TecnicoIA(v) });
    this._vista = { id, dia: e.dia, v };
    return v;
  }

  private arbitro(p: Partida) {
    const l = this.jogo.arbitros(),
      a = l[hashString(p.id) % l.length];
    return {
      nome: p.arbitro ?? a.nome,
      uf: '',
      rigor: 0.78 + (hashString(`rigor:${a.nome}`) % 50) / 100,
    };
  }

  time(id: string): Clube | undefined {
    return this.jogo.estado.selecoes?.times[id];
  }
}

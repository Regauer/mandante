/**
 * Camada de aplicação: casos de uso da carreira (novo jogo, continuar, jogar, mercado, salvar).
 * Coordena o núcleo; não calcula futebol e não conhece a interface.
 */
import REGRAS_CONTRATO from '../../dados/contrato.json';
import { atualizarDoPacote } from './atualizar-pacote';
import { condicoesDaCarreira } from './condicoes';
import type { Condicoes } from '../nucleo/motor-partidas/condicoes';
import { Treino } from './treino';
import { PreContratos } from './pre-contrato';
import { Vestiario } from './vestiario';
import { Comissao } from './comissao';
import { Gestao } from './gestao';
import REGRAS_GESTAO from '../../dados/gestao.json';
import { vagasDaTatica } from '../nucleo/tatica/formacoes';
import {
  efeitoPrelecao,
  opcoesPrelecao,
  type JogoGrande,
  type Prelecao,
} from '../nucleo/motor-partidas/falas';
import { estiloDe } from './comeco';
import { clamp, criarRng, derivarSemente, type Rng, hashString } from '../nucleo/aleatoriedade/rng';
import {
  avaliacaoFinal,
  clubeAceitaGestor,
  pontosEsperados,
  variacaoConfiancaPartida,
  variacaoConfiancaTabela,
  tetoConfianca,
} from '../nucleo/administracao/diretoria';
import { ordenarFaseDeLiga } from '../nucleo/competicoes/suico';
import {
  classificacao,
  gerarConfrontos,
  gerarPartidasLiga,
  type LinhaTabela,
} from '../nucleo/competicoes/liga';
import regrasMercado from '../../dados/mercado.json';
import continentaisJson from '../../dados/continentais.json';
import mundiaisJson from '../../dados/mundiais.json';

type CopaContinental = {
  chave: string;
  nome: string;
  curto: string;
  confed: string;
  prioridade: number;
  campeaoGaranteVaga?: boolean;
  /** Por país, a copa nacional cujo campeão ganha uma das vagas. */ vagasPorCopa?: Record<
    string,
    string
  >;
  total?: number;
  faseDeLiga?: { rodadas: number; direto: number; repescagem: number };
  vagas: Record<string, number>;
  diaSemana: number;
  inicio: { mes: number; dia: number };
  fim: { mes: number; dia: number };
  premioGrupo: number;
  premioCampeao: number;
  fases: { nome: string; data: { mes: number; dia: number }; premio: number }[];
};
const CONTINENTAIS = continentaisJson.copas as unknown as CopaContinental[];
const MUNDIAIS = mundiaisJson;
import {
  ajustarPotencial,
  aplicarFase,
  chanceAposentadoria,
  evoluirMensal,
  recuperarDia,
} from '../nucleo/desenvolvimento/evolucao';
import { overall, overallAtributos } from '../nucleo/entidades/overall';
import { ERRO_MAXIMO_NEBLINA, MODO_EXTRAS_PADRAO, type ModoJogo } from '../nucleo/entidades/modo';
import type {
  Clube,
  Competicao,
  EstadoJogo,
  Jogador,
  Mensagem,
  OrcamentoTemporada,
  Partida,
  Posicao,
  ResumoTemporada,
  Tatica,
  TipoMensagem,
  PapelId,
} from '../nucleo/entidades/tipos';
import { verbaTransferencias } from '../nucleo/mercado/valor';
import {
  estatVazia,
  estimarPotencial,
  gerarJogador,
  idade,
  nomeAleatorio,
  salarioPorOverall,
  type ContextoGerador,
} from '../nucleo/gerador/jogador';
import { validarPacote, type PacoteUniverso } from '../nucleo/gerador/pacote';
import {
  COMPOSICAO_ELENCO,
  custoEstruturaMensal,
  folhaSalarial,
  gerarClube,
  gerarElenco,
  gerarLivres,
  patrocinioMensal,
  receitaMensalBase,
  socioMensal,
  clubeReal,
  elencoReal,
} from '../nucleo/gerador/universo';
import {
  simularPartida,
  type ResultadoPartida,
  type TimeEntrada,
} from '../nucleo/motor-partidas/motor';
import { simularRapido } from '../nucleo/motor-partidas/rapido';
import { escalar } from '../nucleo/tatica/escalacao';
import { diaDe, nomeMes, partes } from '../nucleo/tempo/datas';
import { Mercado } from './transferencias';
import { Diretoria } from './diretoria';
import { Copas, REGRAS_COPAS } from './copas';
import { Conquistas } from './conquistas';
import { PartidaViva } from './partida-viva';
import { Negocios, papel } from './negocios';
import { TecnicoIA, type Rodizio } from './tecnico-ia';
import { Metas } from './metas';
import { Vivencia } from './vivencia';
import { VidaDoClube } from './clube';
import { Seletiva } from './seletiva';
import { ehSelecao, pausasDeSelecoes, Selecoes } from './selecoes';
import EVOLUCAO from '../../dados/evolucao.json';
import { objetivoDaTemporada, type Anterior } from '../nucleo/administracao/metas';
import { Olheiros } from './olheiros';
import regrasLesoes from '../../dados/lesoes.json';

const RL = regrasLesoes;

export type Parada =
  | { tipo: 'jogo'; partida: Partida }
  | { tipo: 'mensagem'; mensagens: Mensagem[] }
  | { tipo: 'fimTemporada' }
  | { tipo: 'novaTemporada' }
  | { tipo: 'desempregado' }
  | { tipo: 'falencia'; motivo: string };

export interface ResultadoContratacao {
  ok: boolean;
  motivo: string;
}

export type { Prelecao } from '../nucleo/motor-partidas/falas';

const TEMPORADA_INICIAL = 2027;
const LIVRES_ALVO = 70;
const NG = EVOLUCAO.novaGeracao;

export class Jogo {
  readonly estado: EstadoJogo;
  readonly pacote: PacoteUniverso;
  /** Gerador com semente da carreira (uso interno da camada de aplicação). */
  rng: Rng;
  readonly mercado: Mercado;
  readonly diretoria: Diretoria;
  readonly copas: Copas;
  readonly conquistas: Conquistas;
  readonly negocios = new Negocios(this);
  readonly vivencia = new Vivencia(this);
  readonly vidaDoClube = new VidaDoClube(this);
  readonly seletiva = new Seletiva(this);
  readonly treino = new Treino(this);
  readonly pre = new PreContratos(this);
  readonly vestiario = new Vestiario(this);
  readonly gestao = new Gestao(this);
  readonly comissao = new Comissao(this);
  readonly selecoes = new Selecoes(this);
  readonly metas = new Metas(this);
  readonly olheiros = new Olheiros(this);
  readonly tecnico = new TecnicoIA(this);

  constructor(estado: EstadoJogo, pacote: PacoteUniverso) {
    this.estado = estado;
    this.pacote = pacote;
    this.rng = criarRng(estado.rng);
    this.mercado = new Mercado(this);
    this.diretoria = new Diretoria(this);
    this.copas = new Copas(this);
    this.conquistas = new Conquistas(this);
  }

  // criação
  static novo(pacote: PacoteUniverso, semente: number, nomeGestor: string, modo: ModoJogo): Jogo {
    const erros = validarPacote(pacote);
    if (erros.length) throw new Error(`Pacote de universo inválido:\n${erros.join('\n')}`);
    const estado: EstadoJogo = {
      versao: 1,
      pacoteId: pacote.id,
      revisaoPacote: pacote.revisao,
      modo: { ...modo },
      semente,
      rng: semente,
      dia: diaDe(TEMPORADA_INICIAL, 1, 10),
      temporada: TEMPORADA_INICIAL,
      pais: pacote.pais,
      clubes: {},
      jogadores: {},
      competicoes: {},
      partidas: [],
      gestor: {
        nome: nomeGestor,
        clubeId: null,
        reputacao: 35,
        confianca: 60,
        objetivo: null,
        historico: [],
        titulos: [],
        demissoes: 0,
        ofertas: [],
      },
      caixa: [],
      historico: [],
      proximoId: 0,
      calendario: { fimTemporada: 0, viradaAno: 0, temporadaEncerrada: false },
      aposentados: [],
    };
    const jogo = new Jogo(estado, pacote);
    jogo.gerarUniverso();
    atualizarDoPacote(estado, pacote);
    return jogo;
  }

  ctx(): ContextoGerador {
    return {
      rng: this.rng,
      pacote: this.pacote,
      novoId: (p) => this.novoId(p),
      temporada: this.estado.temporada,
      larguraOlheiro: this.estado.modo.larguraOlheiro,
    };
  }

  novoId(prefixo: string): string {
    return `${prefixo}${++this.estado.proximoId}`;
  }

  private gerarUniverso() {
    const e = this.estado;
    const dividasReais: [Clube, number, number][] = [];
    const ctx = this.ctx();
    const cidades = this.rng.shuffle([...this.pacote.cidades]);
    let iCidade = 0;
    for (const regra of this.pacote.competicoes) {
      const { clubes: qtd, reputacao, ...resto } = regra;
      const comp: Competicao = { ...resto, clubes: [] };
      e.competicoes[comp.id] = comp;
      const reais = this.pacote.clubesReais?.filter((r) => r.competicao === comp.id);
      if (reais) {
        for (const r of reais) {
          const clube = clubeReal(ctx, comp, r);
          e.clubes[clube.id] = clube;
          comp.clubes.push(clube.id);
          for (const j of r.jogadores.length
            ? elencoReal(ctx, clube, r)
            : gerarElenco(ctx, clube, r.nacionalidade))
            e.jogadores[j.id] = j;
          this.invalidarElencos();
          if (r.dividaMilhoes) dividasReais.push([clube, r.dividaMilhoes, r.receitaMilhoes ?? 0]);
        }
        continue;
      }
      for (let i = 0; i < qtd; i++) {
        const u = (i + this.rng.range(0, 1)) / qtd;
        const rep = reputacao[0] + (reputacao[1] - reputacao[0]) * Math.pow(u, 1.3);
        const clube = gerarClube(ctx, comp, cidades[iCidade++], rep);
        e.clubes[clube.id] = clube;
        comp.clubes.push(clube.id);
        for (const j of gerarElenco(ctx, clube)) e.jogadores[j.id] = j;
        this.invalidarElencos();
      }
    }
    for (const j of gerarLivres(ctx, LIVRES_ALVO)) e.jogadores[j.id] = j;
    this.invalidarElencos();
    this.criarEstaduais();
    this.equilibrarCotas();
    for (const clube of Object.values(e.clubes)) this.iniciarFinancas(clube, true);
    for (const clube of Object.values(e.clubes))
      this.caixaInicial(
        clube,
        dividasReais.find(([c]) => c === clube),
      );
    for (const [clube, divida, receita] of dividasReais)
      this.criarDividaHistorica(clube, divida, receita);
    if (!e.modo.dividasReais)
      for (const clube of Object.values(e.clubes)) clube.financas.dividas = []; // sem dívidas antigas para ninguém: todos começam na mesma régua
    for (const j of Object.values(e.jogadores)) j.ovrTemporada = Math.round(overall(j));
    this.gerarCalendario();
  }

  /** Estaduais do pacote: primeira fase como liga (nível 9, fora do acesso) e mata-mata como copa com gatilho. */
  private criarEstaduais() {
    const e = this.estado;
    const porNome = new Map(
      Object.values(e.clubes)
        .filter((c) => (e.competicoes[c.divisaoId]?.pais ?? 'BRA') === 'BRA')
        .map((c) => [c.nomeCurto, c.id]),
    );
    e.regrasCopas = [];
    for (const r of this.pacote.estaduais ?? []) {
      const clubes = r.clubes.map((n) => porNome.get(n)).filter((x): x is string => !!x);
      if (clubes.length < 3) continue;
      const classificados = Math.min(r.classificados, 2 ** Math.floor(Math.log2(clubes.length)));
      const copa = `${r.id}-mm`;
      e.competicoes[r.id] = {
        id: r.id,
        nome: r.nome,
        nomeCurto: r.nomeCurto,
        nivel: 9,
        turnos: r.turnos,
        pontos: { vitoria: 3, empate: 1, derrota: 0 },
        premioPorPosicao: [],
        cotaTvMensalBase: 0,
        cotaTvPorReputacao: 0,
        inicio: r.inicio,
        fim: r.fim,
        clubes,
        estadual: { uf: r.uf, copa },
      };
      e.regrasCopas.push({
        id: copa,
        nome: r.nome,
        nomeCurto: r.nomeCurto,
        entramDireto: 0,
        gatilho: 'grupos',
        grupos: { prefixo: r.id, classificados },
        fases: r.fases.slice(r.fases.length - Math.log2(classificados)),
        premioCampeao: r.premioCampeao,
        estadual: true,
      });
    }
  }

  /** Ligas nacionais (sem os estaduais). */
  ligas(): Competicao[] {
    return Object.values(this.estado.competicoes).filter((c) => !c.estadual && !c.continental);
  }

  /** País do clube (código de 3 letras), pela liga em que joga. */
  paisDo(clubeId: string): string {
    return this.estado.competicoes[this.estado.clubes[clubeId]?.divisaoId]?.pais ?? 'BRA';
  }

  // copas continentais (dados/continentais.json)
  /** Confederação de uma liga (ausente no Brasil antigo = CSUL). */
  /** Nome de uma copa: o do pacote ou, na falta dele, o de dados/. */
  nomeCopa(id: string, curto = false): string {
    const doPacote = this.pacote.nomesCompeticoes?.[id];
    if (doPacote) return doPacote[curto ? 1 : 0];
    const c =
      CONTINENTAIS.find((x) => x.chave === id) ??
      (MUNDIAIS as unknown as Record<string, { nome: string; curto: string }>)[id];
    if (c) return curto ? c.curto : c.nome;
    const r = REGRAS_COPAS.find((x) => x.id === id);
    return (curto ? r?.nomeCurto : r?.nome) ?? id;
  }

  confedDa(c: Competicao): string | undefined {
    return c.confed ?? ((c.pais ?? 'BRA') === 'BRA' ? 'CSUL' : undefined);
  }

  private ligasPrincipais(confed: string): Competicao[] {
    return this.ligas().filter((c) => c.nivel === 1 && !c.grupo && this.confedDa(c) === confed);
  }

  /** Divide as vagas de todas as copas continentais: por confederação, na ordem de prioridade; quem está numa não entra na seguinte. */
  private distribuirVagas(
    ordemPorPais: Record<string, string[]>,
    extras: Record<string, string[]>,
    campeoes: Record<string, string> = {},
  ): Record<string, string[]> {
    const res: Record<string, string[]> = {};
    const usados = new Set<string>();
    const confeds = [...new Set(CONTINENTAIS.map((c) => c.confed))];
    for (const confed of confeds) {
      const copas = CONTINENTAIS.filter((c) => c.confed === confed).sort(
        (a, b) => a.prioridade - b.prioridade,
      );
      const daConfed = this.ligasPrincipais(confed).flatMap(
        (l) => ordemPorPais[l.pais ?? 'BRA'] ?? [],
      );
      for (const copa of copas) {
        const lista: string[] = (extras[copa.chave] ?? []).filter(
          (id) => this.estado.clubes[id] && !usados.has(id),
        );
        lista.forEach((id) => usados.add(id));
        for (const [pais, q] of Object.entries(copa.vagas as Record<string, number>)) {
          let falta = q;
          const campeao = campeoes[copa.vagasPorCopa?.[pais] ?? ''];
          if (campeao && this.estado.clubes[campeao] && !usados.has(campeao)) {
            lista.push(campeao);
            usados.add(campeao);
            falta--;
          }
          for (const id of ordemPorPais[pais] ?? []) {
            if (falta <= 0) break;
            if (usados.has(id)) continue;
            lista.push(id);
            usados.add(id);
            falta--;
          }
        }
        const total = copa.total ?? 32;
        for (const id of [...daConfed].sort(
          (a, b) => this.clube(b).reputacao - this.clube(a).reputacao,
        )) {
          if (lista.length >= total) break;
          if (!usados.has(id)) {
            lista.push(id);
            usados.add(id);
          }
        }
        res[copa.chave] = lista.slice(0, total);
      }
    }
    return res;
  }

  /** Copas nacionais do país que dão vaga em copa continental. */
  vagasPorCopa(pais: string): { copa: string; destino: string }[] {
    return CONTINENTAIS.flatMap((c) =>
      c.vagasPorCopa?.[pais] && this.copas.regra(c.vagasPorCopa[pais])
        ? [
            {
              copa: this.nomeCopa(c.vagasPorCopa[pais], true),
              destino: this.nomeCopa(c.chave, true),
            },
          ]
        : [],
    );
  }

  /** Faixas de vaga na tabela de uma liga principal (para colorir a classificação). */
  zonasContinentais(comp: Competicao): { curto: string; ate: number }[] {
    if (comp.nivel !== 1 || comp.continental || comp.estadual || comp.grupo) return [];
    const confed = this.confedDa(comp);
    const pais = comp.pais ?? 'BRA';
    let acum = 0;
    return CONTINENTAIS.filter((c) => c.confed === confed)
      .sort((a, b) => a.prioridade - b.prioridade)
      .map((c) => {
        const q =
          ((c.vagas as Record<string, number>)[pais] ?? 0) -
          (c.vagasPorCopa?.[pais] && this.copas.regra(c.vagasPorCopa[pais]) ? 1 : 0);
        acum += Math.max(0, q);
        return { curto: c.curto, ate: acum };
      })
      .filter((z, i, l) => (i === 0 ? z.ate > 0 : z.ate > l[i - 1].ate));
  }

  private ordemPorPaisAtual(tabelas?: Record<string, string[]>): Record<string, string[]> {
    const ordem: Record<string, string[]> = {};
    for (const c of this.ligas().filter((x) => x.nivel === 1 && !x.grupo && this.confedDa(x))) {
      ordem[c.pais ?? 'BRA'] =
        tabelas?.[c.id] ??
        [...c.clubes].sort((a, b) => this.clube(b).reputacao - this.clube(a).reputacao);
    }
    return ordem;
  }

  private montarContinentais() {
    const e = this.estado;
    for (const id of Object.keys(e.competicoes))
      if (e.competicoes[id].continental) delete e.competicoes[id];
    e.regrasCopas = (e.regrasCopas ?? []).filter(
      (r) => !(r as { continental?: boolean }).continental,
    );
    const salvo = e.vagasContinentais?.temporada === e.temporada ? e.vagasContinentais : null;
    const por =
      salvo?.por ??
      (salvo?.lib ? { lib: salvo.lib, sul: salvo.sul ?? [] } : null) ??
      this.distribuirVagas(this.ordemPorPaisAtual(), {});
    const rng = criarRng(derivarSemente(e.semente, 'continentais', e.temporada));
    const gid = e.gestor.clubeId;
    for (const d of CONTINENTAIS) {
      const ids = (por[d.chave] ?? []).filter((id) => e.clubes[id]);
      if (d.faseDeLiga && ids.length >= 36) {
        this.criarFaseDeLiga(rng, d, ids.slice(0, 36));
        continue;
      }
      if (
        ids.length < 16 ||
        !this.ligasPrincipais(d.confed).some(
          (l) => (l.pais ?? 'BRA') !== 'BRA' || d.confed !== 'CSUL',
        )
      )
        continue;
      this.criarGruposCopa(rng, {
        chave: d.chave,
        nome: this.nomeCopa(d.chave),
        curto: this.nomeCopa(d.chave, true),
        ids,
        nGrupos: Math.min(8, Math.floor(ids.length / 4)),
        turnos: 2,
        inicio: d.inicio,
        fim: d.fim,
        diaSemana: d.diaSemana,
        premioGrupo: d.premioGrupo,
        premioCampeao: d.premioCampeao,
        fases: d.faseDeLiga ? d.fases.slice(1) : d.fases,
        gid,
      });
    }
  }

  /** Tabela única com 36 clubes: os 8 primeiros vão às oitavas e do 9º ao 24º jogam a repescagem. */
  private criarFaseDeLiga(rng: ReturnType<typeof criarRng>, d: CopaContinental, ids: string[]) {
    const e = this.estado,
      f = d.faseDeLiga!,
      id = `${d.chave}-g1`,
      nome = this.nomeCopa(d.chave),
      curto = this.nomeCopa(d.chave, true),
      gid = e.gestor.clubeId;
    const clubes = ordenarFaseDeLiga(
      [...ids].sort((a, b) => this.clube(b).reputacao - this.clube(a).reputacao),
      f.rodadas,
      (x) => this.paisDo(x),
      rng,
    );
    e.competicoes[id] = {
      id,
      nome: `${nome} · Fase de liga`,
      nomeCurto: curto,
      nivel: 8,
      turnos: 1,
      rodadasDaFase: f.rodadas,
      pontos: { vitoria: 3, empate: 1, derrota: 0 },
      premioPorPosicao: [],
      cotaTvMensalBase: 0,
      cotaTvPorReputacao: 0,
      inicio: d.inicio,
      fim: d.fim,
      clubes,
      continental: { copa: d.chave, rotulo: 'Fase de liga' },
      diaSemana: d.diaSemana,
      pais: 'INT',
    };
    for (const x of clubes) this.lancar(this.clube(x), 'Premiação continental', d.premioGrupo);
    (e.regrasCopas as unknown[]).push({
      id: d.chave,
      nome,
      nomeCurto: curto,
      entramDireto: f.direto,
      semSorteio: true,
      gatilho: 'grupos',
      grupos: { prefixo: `${d.chave}-g`, classificados: f.direto + f.repescagem },
      fases: d.fases,
      premioCampeao: d.premioCampeao,
      continental: true,
    });
    if (gid && clubes.includes(gid))
      this.mensagem(
        'imprensa',
        `Sorteio: ${curto}`,
        `O ${this.clube(gid).nomeCurto} joga ${f.rodadas} partidas na fase de liga, contra ${f.rodadas} adversários diferentes. Os ${f.direto} primeiros vão direto às oitavas e do ${f.direto + 1}º ao ${f.direto + f.repescagem}º jogam a repescagem.`,
        true,
      );
  }

  private criarGruposCopa(
    rng: ReturnType<typeof criarRng>,
    d: {
      chave: string;
      nome: string;
      curto: string;
      ids: string[];
      nGrupos: number;
      turnos: number;
      inicio?: { mes: number; dia: number };
      fim?: { mes: number; dia: number };
      diaSemana?: number;
      datas?: { mes: number; dia: number }[];
      premioGrupo: number;
      premioCampeao: number;
      fases: { nome: string; data: { mes: number; dia: number }; premio: number }[];
      gid: string | null;
    },
  ) {
    const e = this.estado;
    const ordenados = [...d.ids]
      .sort((a, b) => this.clube(b).reputacao - this.clube(a).reputacao)
      .slice(0, d.nGrupos * 4);
    const grupos: string[][] = Array.from({ length: d.nGrupos }, () => []);
    for (let pote = 0; pote < 4; pote++) {
      for (const id of rng.shuffle(ordenados.slice(pote * d.nGrupos, (pote + 1) * d.nGrupos))) {
        const livres = grupos.map((g, i) => ({ g, i })).filter(({ g }) => g.length === pote);
        const ok =
          livres.find(({ g }) => !g.some((x) => this.paisDo(x) === this.paisDo(id))) ?? livres[0];
        ok.g.push(id);
      }
    }
    grupos.forEach((g, i) => {
      const letra = String.fromCharCode(65 + i);
      e.competicoes[`${d.chave}-g${i + 1}`] = {
        id: `${d.chave}-g${i + 1}`,
        nome: `${d.nome} · Grupo ${letra}`,
        nomeCurto: d.curto,
        nivel: 8,
        turnos: d.turnos,
        pontos: { vitoria: 3, empate: 1, derrota: 0 },
        premioPorPosicao: [],
        cotaTvMensalBase: 0,
        cotaTvPorReputacao: 0,
        inicio: d.inicio ?? { mes: 12, dia: 1 },
        fim: d.fim ?? { mes: 12, dia: 31 },
        clubes: g,
        continental: { copa: d.chave, rotulo: `Grupo ${letra}` },
        ...(d.diaSemana !== undefined ? { diaSemana: d.diaSemana } : {}),
        ...(d.datas ? { datas: d.datas } : {}),
        pais: 'INT',
      };
      for (const id of g) this.lancar(this.clube(id), 'Premiação continental', d.premioGrupo);
    });
    (e.regrasCopas as unknown[]).push({
      id: d.chave,
      nome: d.nome,
      nomeCurto: d.curto,
      entramDireto: 0,
      gatilho: 'grupos',
      grupos: { prefixo: `${d.chave}-g`, classificados: 2 },
      fases: d.fases,
      premioCampeao: d.premioCampeao,
      continental: true,
    });
    if (d.gid && d.ids.includes(d.gid)) {
      const meu = grupos.find((g) => g.includes(d.gid!));
      if (meu)
        this.mensagem(
          'imprensa',
          `Sorteio: ${d.curto}`,
          `O ${this.clube(d.gid).nomeCurto} está no Grupo ${String.fromCharCode(65 + grupos.indexOf(meu))}, com ${meu
            .filter((x) => x !== d.gid)
            .map((x) => `${this.clube(x).nome} (${this.nomePais(this.paisDo(x))})`)
            .join(', ')}. Os dois primeiros vão às oitavas.`,
          true,
        );
    }
  }

  // torneios mundiais (dados/mundiais.json)
  anoDeMundial(temporada = this.estado.temporada): boolean {
    return (
      temporada >= MUNDIAIS.mundial.anoBase &&
      (temporada - MUNDIAIS.mundial.anoBase) % MUNDIAIS.mundial.intervalo === 0
    );
  }

  /** O que falta para o clube chegar ao próximo Mundial de Clubes: vaga pela liga, copa do continente e título. */
  caminhoMundial(clubeId: string) {
    const liga = this.competicaoDoClube(clubeId),
      confed = this.confedDa(liga),
      copa = CONTINENTAIS.filter((c) => c.confed === confed).sort(
        (a, b) => a.prioridade - b.prioridade,
      )[0];
    let ano = this.estado.temporada;
    while (!this.anoDeMundial(ano)) ano++;
    const vagas = (MUNDIAIS.mundial.vagas as Record<string, number>)[confed ?? ''] ?? 0;
    if (!copa || !vagas) return null;
    const desde = ano - 3,
      camp = [
        ...this.estado.historico.map((h) => ({ ano: h.temporada, id: h.campeoes[copa.chave] })),
        { ano: this.estado.temporada, id: this.estado.copas?.[copa.chave]?.campeao },
      ].filter((c): c is { ano: number; id: string } => !!c.id && c.ano >= desde && c.ano <= ano);
    const naCopa = Object.values(this.estado.competicoes).some(
      (c) => c.continental?.copa === copa.chave && c.clubes.includes(clubeId),
    );
    return {
      ano,
      vagas,
      copa: { id: copa.chave as string, nome: this.copas.nome(copa.chave) },
      liga: {
        nome: liga.nomeCurto,
        principal: liga.nivel === 1 && !liga.grupo,
        vagas: (copa.vagas as Record<string, number>)[liga.pais ?? 'BRA'] ?? 0,
      },
      naCopa,
      campeoes: camp,
      classificado: camp.some((c) => c.id === clubeId),
    };
  }

  /** Representantes de uma confederação: campeões dados primeiro, depois os campeões das ligas principais e o resto por reputação (no máx. N por país). */
  private representantes(
    confed: string,
    qtd: number,
    campeoes: string[],
    maxPorPais: number,
  ): string[] {
    const lista: string[] = [];
    const porPais = new Map<string, number>();
    const pode = (id: string) =>
      this.estado.clubes[id] &&
      !lista.includes(id) &&
      (porPais.get(this.paisDo(id)) ?? 0) < maxPorPais;
    const add = (id: string) => {
      lista.push(id);
      porPais.set(this.paisDo(id), (porPais.get(this.paisDo(id)) ?? 0) + 1);
    };
    for (const id of campeoes)
      if (lista.length < qtd && this.estado.clubes[id] && !lista.includes(id)) add(id);
    const forcaLiga = (l: Competicao) =>
      Math.max(0, ...l.clubes.map((id) => this.clube(id).reputacao));
    const ligas = this.ligasPrincipais(confed).sort((a, b) => forcaLiga(b) - forcaLiga(a));
    for (const l of ligas) {
      const lider = this.tabela(l.id)[0]?.clubeId;
      if (lista.length < qtd && lider && pode(lider)) add(lider);
    }
    for (const id of ligas
      .flatMap((l) => l.clubes)
      .sort((a, b) => this.clube(b).reputacao - this.clube(a).reputacao)) {
      if (lista.length >= qtd) break;
      if (pode(id)) add(id);
    }
    return lista;
  }

  /** Campeões da copa principal de uma confederação nos últimos anos (inclui a temporada atual, se já houver campeão). */
  private campeoesContinentais(confed: string, anos: number): string[] {
    const chave = CONTINENTAIS.filter((c) => c.confed === confed).sort(
      (a, b) => a.prioridade - b.prioridade,
    )[0]?.chave;
    if (!chave) return [];
    const atual = this.estado.copas?.[chave]?.campeao;
    const antigos = this.estado.historico
      .slice(-(anos - 1))
      .map((h) => h.campeoes[chave])
      .reverse();
    return [...new Set([atual, ...antigos].filter((x): x is string => !!x))];
  }

  private verificarTorneiosFifa() {
    const e = this.estado;
    if (e.calendario.temporadaEncerrada || e.dia !== diaDe(e.temporada, 12, 1)) return;
    if (e.copas?.mundial || e.copas?.intercontinental || e.competicoes['mundial-g1']) return;
    const confeds = Object.keys(MUNDIAIS.mundial.vagas);
    if (confeds.filter((c) => this.ligasPrincipais(c).length).length < 3) return; // universo sem o mundo
    const gid = e.gestor.clubeId;
    const rng = criarRng(derivarSemente(e.semente, 'fifa', e.temporada));
    let ultimaData: { mes: number; dia: number };
    if (this.anoDeMundial()) {
      const ids = confeds.flatMap((c) =>
        this.representantes(
          c,
          (MUNDIAIS.mundial.vagas as Record<string, number>)[c],
          this.campeoesContinentais(c, 4),
          MUNDIAIS.mundial.maxPorPais,
        ),
      );
      if (ids.length < 16) return;
      const nGrupos = Math.min(8, Math.floor(ids.length / 4));
      this.criarGruposCopa(rng, {
        chave: 'mundial',
        nome: this.nomeCopa('mundial'),
        curto: this.nomeCopa('mundial', true),
        ids,
        nGrupos,
        turnos: 1,
        datas: MUNDIAIS.mundial.datasGrupos,
        premioGrupo: MUNDIAIS.mundial.premioGrupo,
        premioCampeao: MUNDIAIS.mundial.premioCampeao,
        fases: MUNDIAIS.mundial.fases,
        gid,
      });
      for (let i = 1; i <= nGrupos; i++) {
        const comp = e.competicoes[`mundial-g${i}`];
        e.partidas.push(
          ...gerarPartidasLiga(
            e.temporada,
            comp,
            criarRng(derivarSemente(e.semente, 'mundial', e.temporada, i)),
            (x) => this.novoId(x),
          ),
        );
      }
      e.partidas.sort((a, b) => a.dia - b.dia);
      ultimaData = MUNDIAIS.mundial.fases[MUNDIAIS.mundial.fases.length - 1].data;
      this.mensagem(
        'imprensa',
        `${this.nomeCopa('mundial', true)} ${e.temporada}`,
        `Começa em dezembro o ${this.nomeCopa('mundial')}, com ${ids.length} clubes de todos os continentes: ${ids
          .slice(0, 6)
          .map((x) => this.clube(x).nomeCurto)
          .join(', ')} e outros.`,
        !!gid && ids.includes(gid),
      );
    } else {
      const europa =
        this.campeoesContinentais('CEUR', 1)[0] ?? this.representantes('CEUR', 1, [], 1)[0];
      const america =
        this.campeoesContinentais('CSUL', 1)[0] ?? this.representantes('CSUL', 1, [], 1)[0];
      const outros = ['AFC', 'CAF', 'CNOR', 'OFC']
        .flatMap((c) => this.representantes(c, 1, this.campeoesContinentais(c, 1), 1))
        .filter((x) => x !== europa && x !== america)
        .sort((a, b) => this.clube(b).reputacao - this.clube(a).reputacao)
        .slice(0, 2);
      if (!europa || !america || outros.length < 2) return;
      const regra = {
        id: 'intercontinental',
        nome: this.nomeCopa('intercontinental'),
        nomeCurto: this.nomeCopa('intercontinental', true),
        entramDireto: 0,
        fases: MUNDIAIS.intercontinental.fases,
        premioCampeao: MUNDIAIS.intercontinental.premioCampeao,
        semSorteio: true,
        continental: true,
      };
      (e.regrasCopas as unknown[]) = [
        ...(e.regrasCopas ?? []).filter((r) => (r as { id: string }).id !== 'intercontinental'),
        regra,
      ];
      this.copas.abrirAgora(regra as never, [europa, america, outros[0], outros[1]]);
      ultimaData = MUNDIAIS.intercontinental.fases[MUNDIAIS.intercontinental.fases.length - 1].data;
      this.mensagem(
        'imprensa',
        `${this.nomeCopa('intercontinental', true)} ${e.temporada}`,
        `Semifinais: ${this.clube(europa).nomeCurto} x ${this.clube(outros[1]).nomeCurto} e ${this.clube(america).nomeCurto} x ${this.clube(outros[0]).nomeCurto}. A final é em ${ultimaData.dia}/12.`,
        !!gid && [europa, america, ...outros].includes(gid),
      );
    }
    e.calendario.fimTemporada = Math.max(
      e.calendario.fimTemporada,
      diaDe(e.temporada, ultimaData.mes, ultimaData.dia) + 1,
    );
  }

  /** Quantas vagas na copa nacional um estadual dá (além do campeão): mais para os estaduais maiores. */
  vagasCopaPeloEstadual(comp: Competicao): number {
    return Math.max(1, Math.ceil(comp.clubes.length / 4));
  }

  /** Fim da temporada: campeão de cada estadual e os melhores da primeira fase ganham vaga na copa nacional seguinte. */
  private definirVagasCopaBrasil() {
    const e = this.estado;
    const clubes: Record<string, string> = {};
    for (const comp of Object.values(e.competicoes).filter((c) => c.estadual)) {
      const campeao = e.copas?.[comp.estadual!.copa]?.campeao;
      if (campeao) clubes[campeao] = comp.nomeCurto;
      for (const l of this.tabela(comp.id).slice(0, this.vagasCopaPeloEstadual(comp)))
        clubes[l.clubeId] ??= comp.nomeCurto;
    }
    if (!Object.keys(clubes).length) return;
    e.vagasCopaBrasil = { temporada: e.temporada + 1, clubes };
    const gid = e.gestor.clubeId;
    if (gid && clubes[gid] && this.competicaoDoClube(gid).nivel !== 1) {
      this.mensagem(
        'diretoria',
        `Vaga na ${this.nomeCopa('copa-br')} ${e.temporada + 1}!`,
        `A campanha no ${clubes[gid]} garantiu o ${this.clube(gid).nomeCurto} na ${this.nomeCopa('copa-br')} do ano que vem. Mais jogos, cota de participação e chance de enfrentar grandes.`,
        true,
      );
    }
  }

  /** Ordem de entrada na copa nacional: primeira divisão, depois os classificados pelos estaduais, depois o resto por divisão e reputação. */
  ordemCopaBrasil(pais: string, pelosEstaduais: Record<string, string>): string[] {
    const brasileiros = Object.values(this.estado.clubes).filter((c) => this.paisDo(c.id) === pais);
    const nivel = (id: string) => this.competicaoDoClube(id).nivel;
    const porRep = (a: string, b: string) => this.clube(b).reputacao - this.clube(a).reputacao;
    const elite = brasileiros
      .filter((c) => nivel(c.id) === 1)
      .map((c) => c.id)
      .sort(porRep);
    const estaduais = Object.keys(pelosEstaduais)
      .filter((id) => this.estado.clubes[id] && !elite.includes(id))
      .sort(porRep);
    const resto = brasileiros
      .map((c) => c.id)
      .filter((id) => !elite.includes(id) && !estaduais.includes(id))
      .sort((a, b) => nivel(a) - nivel(b) || porRep(a, b));
    return [...elite, ...estaduais, ...resto];
  }

  nomePais(codigo: string): string {
    return (
      (
        {
          BEL: 'Bélgica',
          SCO: 'Escócia',
          AUT: 'Áustria',
          SUI: 'Suíça',
          GRE: 'Grécia',
          CZE: 'República Tcheca',
          DEN: 'Dinamarca',
          CRO: 'Croácia',
          UKR: 'Ucrânia',
          POL: 'Polônia',
          JPN: 'Japão',
          KOR: 'Coreia do Sul',
          QAT: 'Catar',
          UAE: 'Emirados Árabes',
          EGY: 'Egito',
          MAR: 'Marrocos',
          TUN: 'Tunísia',
          RSA: 'África do Sul',
          AUS: 'Austrália',
          USA: 'Estados Unidos',
          MEX: 'México',
          BRA: 'Brasil',
          ARG: 'Argentina',
          URU: 'Uruguai',
          CHI: 'Chile',
          COL: 'Colômbia',
          ECU: 'Equador',
          PAR: 'Paraguai',
          PER: 'Peru',
          ENG: 'Inglaterra',
          ESP: 'Espanha',
          ITA: 'Itália',
          GER: 'Alemanha',
          FRA: 'França',
          POR: 'Portugal',
          NED: 'Holanda',
          TUR: 'Turquia',
          KSA: 'Arábia Saudita',
        } as Record<string, string>
      )[codigo] ?? codigo
    );
  }

  private definirVagasContinentais(resumo: {
    tabelasFinais: Record<string, string[]>;
    campeoes: Record<string, string>;
  }) {
    const e = this.estado;
    const ordem = this.ordemPorPaisAtual(resumo.tabelasFinais);
    const extras: Record<string, string[]> = {};
    for (const c of CONTINENTAIS) {
      if (c.campeaoGaranteVaga && resumo.campeoes[c.chave])
        extras[c.chave] = [resumo.campeoes[c.chave]];
    }
    const por = this.distribuirVagas(ordem, extras, resumo.campeoes);
    e.vagasContinentais = { temporada: e.temporada + 1, por };
    const gid = e.gestor.clubeId;
    const minha = gid ? CONTINENTAIS.find((c) => por[c.chave]?.includes(gid)) : null;
    if (gid && minha)
      this.mensagem(
        'diretoria',
        `Vaga na ${minha.nome} ${e.temporada + 1}!`,
        `O ${this.clube(gid).nomeCurto} vai disputar a ${minha.nome} na próxima temporada. Mais jogos, mais receita e mais vitrine para o elenco.`,
        true,
      );
  }

  /** Estadual que o clube disputa, se houver. */
  estadualDo(clubeId: string): Competicao | null {
    return (
      Object.values(this.estado.competicoes).find(
        (c) => c.estadual && c.clubes.includes(clubeId),
      ) ?? null
    );
  }

  /** Nas ligas de fora, a cota de TV acompanha a folha que os clubes pagam: sem isso, os gigantes fechariam o ano no vermelho. */
  private equilibrarCotas() {
    for (const comp of Object.values(this.estado.competicoes)) {
      if ((comp.pais ?? 'BRA') === 'BRA' || !comp.clubes.length) continue;
      const cs = comp.clubes.map((id) => this.clube(id)),
        media = (f: (c: Clube) => number) => cs.reduce((s, c) => s + f(c), 0) / cs.length;
      const falta =
        media((c) => folhaSalarial(this.elenco(c.id))) * regrasMercado.cotaSobreFolha -
        media((c) => receitaMensalBase(c, comp));
      if (falta > 0)
        comp.cotaTvPorReputacao = Math.round(
          comp.cotaTvPorReputacao + falta / media((c) => c.reputacao),
        );
    }
  }

  private iniciarFinancas(clube: Clube, inicial: boolean) {
    const comp = this.estado.competicoes[clube.divisaoId];
    const receita = receitaMensalBase(clube, comp);
    const folha = folhaSalarial(this.elenco(clube.id));
    if (inicial) {
      this.rng.range(0.8, 3); // o caixa é definido em caixaInicial; o sorteio fica para não mudar mundos já criados
      if (this.rng.chance(0.55)) {
        const saldoDevedor = Math.round((receita * this.rng.range(3, 12)) / 1000) * 1000;
        clube.financas.dividas = [
          ...(clube.financas.dividas ?? []),
          {
            id: this.novoId('d'),
            descricao: 'Dívida histórica do clube',
            saldoDevedor,
            juros: 0.006,
            emprestimo: false,
            parcela: Math.round(saldoDevedor * (0.006 + 1 / 120)),
          },
        ];
      }
    }
    clube.financas.limiteFolha = Math.round(Math.max(folha * 1.04, receita * 0.85) / 1000) * 1000;
    clube.financas.receitasTemporada = {};
    clube.financas.despesasTemporada = {};
  }

  private gerarCalendario() {
    const e = this.estado;
    e.partidas = [];
    this.montarContinentais();
    for (const comp of Object.values(e.competicoes)) {
      const rng = criarRng(derivarSemente(e.semente, 'calendario', e.temporada, comp.id));
      e.partidas.push(
        ...gerarPartidasLiga(
          e.temporada,
          comp,
          rng,
          (p) => this.novoId(p),
          pausasDeSelecoes(e.temporada, this.confedDa(comp)),
        ),
      );
    }
    e.partidas.sort((a, b) => a.dia - b.dia);
    e.partidas = e.partidas.filter((p) => Number.isFinite(p.dia));
    const ultimo = Math.max(diaDe(e.temporada, 12, 1), ...e.partidas.map((p) => p.dia));
    e.calendario = {
      fimTemporada: ultimo + 1,
      viradaAno: diaDe(e.temporada + 1, 1, 8),
      temporadaEncerrada: false,
    };
    this.copas.iniciar();
    this.copas.separarDatas();
    e.calendario.descanso = 4;
  }

  // consultas
  private _elencos: Map<string, Jogador[]> | null = null;
  private _livres: Jogador[] | null = null;
  /** Índice de jogadores por clube; precisa ser invalidado sempre que um jogador muda de clube, entra ou sai do mundo. */
  invalidarElencos() {
    this._elencos = null;
  }

  elenco(clubeId: string): Jogador[] {
    if (!this._elencos) {
      const m = new Map<string, Jogador[]>();
      const livres: Jogador[] = [];
      for (const j of Object.values(this.estado.jogadores)) {
        if (!j.clubeId) {
          livres.push(j);
          continue;
        }
        const l = m.get(j.clubeId);
        if (l) l.push(j);
        else m.set(j.clubeId, [j]);
      }
      this._elencos = m;
      this._livres = livres;
    }
    return (this._elencos.get(clubeId) ?? []).slice();
  }

  /** Muda o jogador de clube sem refazer o índice inteiro (usado em lote; quem chama invalida no fim). */
  private mover(j: Jogador, para: string | null) {
    this.elenco('');
    const de = j.clubeId ? this._elencos!.get(j.clubeId) : this._livres!,
      i = de?.indexOf(j) ?? -1;
    if (i >= 0) de!.splice(i, 1);
    j.clubeId = para;
    if (!para) this._livres!.push(j);
    else {
      const l = this._elencos!.get(para);
      if (l) l.push(j);
      else this._elencos!.set(para, [j]);
    }
  }

  livres(): Jogador[] {
    this.elenco('');
    return [...(this._livres ?? [])];
  }

  clube(id: string): Clube {
    return this.estado.clubes[id] ?? this.selecoes.time(id)!;
  }

  /** Data de seleções: a liga do gestor para e os convocados se apresentam às seleções. */
  dataFifa(dia = this.estado.dia): boolean {
    const id = this.estado.gestor.clubeId;
    if (!id) return false;
    return pausasDeSelecoes(this.estado.temporada, this.confedDa(this.competicaoDoClube(id))).some(
      ([a, b]) => dia >= a && dia <= b,
    );
  }

  clubeDoGestor(): Clube | null {
    const id = this.estado.gestor.clubeId;
    return id ? this.estado.clubes[id] : null;
  }

  competicaoDoClube(clubeId: string): Competicao {
    return this.estado.competicoes[this.estado.clubes[clubeId].divisaoId];
  }

  tabela(compId: string): LinhaTabela[] {
    return classificacao(this.estado.competicoes[compId], this.estado.partidas);
  }

  posicaoNaTabela(clubeId: string): number {
    const comp = this.competicaoDoClube(clubeId);
    return this.tabela(comp.id).findIndex((l) => l.clubeId === clubeId) + 1;
  }

  partidasDoClube(clubeId: string): Partida[] {
    return this.estado.partidas.filter(
      (p) => p.mandanteId === clubeId || p.visitanteId === clubeId,
    );
  }

  proximaPartida(clubeId: string): Partida | null {
    return this.partidasDoClube(clubeId).find((p) => !p.jogada) ?? null;
  }

  idade(j: Jogador): number {
    return idade(j, this.estado.temporada);
  }

  /** Força média dos 11 melhores (para comparações na interface e na IA). */
  /**
   * Como a comissão enxerga cada jogador ao escalar sozinha: perto do certo, nunca exato. Muda a cada semana.
   * No modo que entrega sempre a melhor opção, ela não erra.
   */
  pesoDaComissao(): (j: Jogador) => number {
    if (
      (this.estado.modo.sugestaoTatica ?? (this.estado.modo.id === 'casual' ? 'melhor' : 'boa')) ===
      'melhor'
    )
      return () => 1;
    const semana = Math.floor(this.estado.dia / 7);
    return (j) =>
      1 +
      ((derivarSemente(this.estado.semente, 'comissao', semana, j.id) >>> 0) / 4294967296 - 0.5) *
        0.06;
  }

  forcaElenco(clubeId: string): number {
    const clube = this.clube(clubeId);
    const esc = escalar(this.elenco(clubeId), { ...clube.tatica, escalacao: null });
    if (esc.titulares.length === 0) return 0;
    return esc.titulares.reduce((s, t) => s + overall(t.jogador), 0) / esc.titulares.length;
  }

  /** Índice de dificuldade (cap. 8.4): expectativa da diretoria × recursos disponíveis. */
  dificuldade(clubeId: string): { indice: number; rotulo: string; resumo: string } {
    const comp = this.competicaoDoClube(clubeId);
    const clube = this.clube(clubeId);
    const objetivo = this.objetivoPara(clubeId);
    const forcas = comp.clubes
      .map((c) => ({ c, f: this.forcaElenco(c) }))
      .sort((a, b) => b.f - a.f);
    const rankForca = forcas.findIndex((x) => x.c === clubeId) + 1;
    let indice = (rankForca - objetivo.posicaoMaxima) / 4;
    if (clube.financas.saldo < 0)
      indice += Math.min(1.5, -clube.financas.saldo / (receitaMensalBase(clube, comp) * 6));
    indice = clamp(Math.round(indice + 2), 0, 4);
    const rotulos = ['Tranquilo', 'Acessível', 'Desafiador', 'Difícil', 'Quase impossível'];
    const partesResumo: string[] = [];
    if (clube.reputacao >= 75) partesResumo.push('Gigante');
    else if (clube.reputacao >= 55) partesResumo.push('Clube tradicional');
    else partesResumo.push('Clube modesto');
    if (clube.financas.saldo < 0) partesResumo.push('endividado');
    partesResumo.push(
      rankForca <= 4
        ? 'elenco forte'
        : rankForca >= comp.clubes.length - 4
          ? 'elenco fraco'
          : 'elenco mediano',
    );
    partesResumo.push(
      clube.torcida > 3000
        ? 'torcida enorme e exigente'
        : clube.torcida > 800
          ? 'torcida fiel'
          : 'torcida pequena',
    );
    if (clube.natureza === 'saf') partesResumo.push('SAF com dono cobrando lucro');
    return { indice, rotulo: rotulos[indice], resumo: partesResumo.join(', ') + '.' };
  }

  objetivoPara(clubeId: string) {
    const comp = this.competicaoDoClube(clubeId);
    const ordem = [...comp.clubes].sort(
      (a, b) => this.clube(b).reputacao - this.clube(a).reputacao,
    );
    const rank = ordem.indexOf(clubeId) + 1;
    if (comp.grupo?.de === 'seletiva')
      return rank <= 2
        ? {
            posicaoMaxima: 2,
            texto:
              'Brigar pela vaga na Série D: vencer o grupo da seletiva ou ir longe no estadual',
          }
        : { posicaoMaxima: 4, texto: 'Ficar na metade de cima do grupo da seletiva' };
    if (comp.grupo) {
      return rank <= 2
        ? {
            posicaoMaxima: 2,
            texto: 'Terminar entre os dois primeiros do grupo e brigar pelo acesso',
          }
        : { posicaoMaxima: 4, texto: 'Classificar para o mata-mata (top 4 do grupo)' };
    }
    return objetivoDaTemporada({
      rank,
      total: comp.clubes.length,
      rebaixados: comp.rebaixamento?.vagas ?? 0,
      sobem: comp.acesso?.vagas ?? 0,
      anterior: this.campanhaAnterior(clubeId),
    });
  }

  private campanhaAnterior(clubeId: string): Anterior | null {
    const e = this.estado,
      r = e.historico.at(-1),
      agora = this.competicaoDoClube(clubeId);
    if (!r || r.temporada !== e.temporada - 1) return null;
    for (const comp of this.ligas()) {
      const tab = r.tabelasFinais[comp.id],
        i = tab?.indexOf(clubeId) ?? -1;
      if (i >= 0)
        return {
          posicao: i + 1,
          total: tab.length,
          mudou:
            comp.id === agora.id || comp.nivel === agora.nivel
              ? null
              : comp.nivel > agora.nivel
                ? 'subiu'
                : 'caiu',
        };
    }
    return null;
  }

  /** Caixa de partida pelo tamanho do clube (a receita já reflete fama, torcida e divisão), com um pouco de variação de organização. */
  private caixaInicial(clube: Clube, divida?: [Clube, number, number]) {
    const C = REGRAS_GESTAO.caixaInicial,
      receita = receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]),
      sorte =
        ((derivarSemente(this.estado.semente, 'caixa', clube.id) >>> 0) / 4294967296 - 0.5) * 2;
    const aperto =
      divida && divida[2] > 0 ? Math.min(2.5, divida[1] / divida[2]) * C.apertoPorDivida : 0;
    clube.financas.saldo =
      Math.round(
        ((receita * C.base +
          this.elenco(clube.id).reduce((s, j) => s + this.mercado.valor(j), 0) * C.porElenco) *
          (1 + sorte * C.variacao) *
          Math.max(0.45, 1 - aperto)) /
          10000,
      ) * 10000;
  }

  // carreira
  private ajustarCaixaInicial(clube: Clube) {
    const tipo = this.estado.modo.saldoInicialGestor;
    if (tipo !== 'reforcado') return; // o caixa normal já segue o tamanho do clube, igual para todos
    const receita = receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]);
    const minimo = Math.round(receita * REGRAS_GESTAO.caixaInicial.reforcado);
    if (clube.financas.saldo < minimo) clube.financas.saldo = minimo;
  }

  escolherClube(clubeId: string) {
    const g = this.estado.gestor;
    g.clubeId = clubeId;
    g.desde = this.estado.dia;
    if (this.estado.modo.simplificado || !this.estado.modo.dividasReais)
      this.clube(clubeId).financas.dividas = [];
    g.confianca = this.estado.modo.confiancaInicial;
    g.objetivo = this.objetivoPara(clubeId);
    g.copasAnteriores = undefined;
    g.bonusVerba = undefined;
    this.metas.definir();
    g.ofertas = [];
    const estilo = estiloDe(g.estilo)?.tatica;
    if (estilo) this.clube(clubeId).tatica = { ...estilo, escalacao: null };
    this.formarBaseInicial(clubeId);
    this.vivencia.criarDesafios();
    const clube = this.clube(clubeId);
    this.ajustarCaixaInicial(clube);
    this.mensagem(
      'diretoria',
      `Bem-vindo ao ${clube.nome}`,
      (this.estado.calendario.temporadaEncerrada
        ? 'A temporada já acabou: os objetivos do próximo ano chegam na virada.\n'
        : `A diretoria apresenta o objetivo da temporada ${this.estado.temporada}: ${g.objetivo.texto}.\n`) +
        `Limite de folha salarial: ${dinheiro(clube.financas.limiteFolha)} por mês. Verba para contratações nesta temporada: ${dinheiro(this.orcamento().verba)}. Saldo atual: ${dinheiro(clube.financas.saldo)}.`,
      true,
    );
    const janela = this.mercado.janelaAtual();
    if (janela) {
      this.mensagem(
        'sistema',
        `${janela.nome} aberta`,
        `Até ${partes(janela.fim).dia}/${partes(janela.fim).mes} você pode comprar jogadores de outros clubes (à vista ou parcelado). Os livres podem ser contratados a qualquer momento.`,
        false,
      );
      this.diretoria.talvezCriar('janela');
    }
  }

  definirTatica(t: Tatica) {
    const c = this.clubeDoGestor();
    if (c) c.tatica = t;
  }

  // fluxo do tempo
  /** Avança até o próximo evento que exige atenção (cap. 23.1 e 26). */
  continuar(): Parada {
    const e = this.estado;
    for (let guarda = 0; guarda < 500; guarda++) {
      if (e.gestor.carreiraEncerrada)
        return { tipo: 'falencia', motivo: e.gestor.carreiraEncerrada };
      if (!e.gestor.clubeId) return { tipo: 'desempregado' };
      this.verificarTorneiosFifa();
      const hoje = e.partidas.filter((p) => p.dia === e.dia && !p.jogada);
      const minha = hoje.find(
        (p) => p.mandanteId === e.gestor.clubeId || p.visitanteId === e.gestor.clubeId,
      );
      if (minha) return { tipo: 'jogo', partida: minha };
      if (hoje.length) this.simularPartidas(hoje);
      const daSelecao = this.selecoes.jogoDeHoje();
      if (daSelecao) return { tipo: 'jogo', partida: daSelecao };
      if (!e.gestor.clubeId) return { tipo: 'desempregado' };
      if (!e.calendario.temporadaEncerrada && e.dia >= e.calendario.fimTemporada) {
        this.encerrarTemporada();
        return e.gestor.clubeId ? { tipo: 'fimTemporada' } : { tipo: 'desempregado' };
      }
      if (e.calendario.temporadaEncerrada && e.dia >= e.calendario.viradaAno) {
        this.iniciarNovaTemporada();
        return { tipo: 'novaTemporada' };
      }
      const antes = e.caixa.length;
      this.avancarDia();
      const novas = e.caixa.slice(antes).filter((m) => m.importante);
      if (novas.length) return { tipo: 'mensagem', mensagens: novas };
    }
    return { tipo: 'mensagem', mensagens: [] };
  }

  /** Joga as partidas do dia, incluindo a do clube do gestor. Retorna a partida do gestor. */
  jogarDia(prelecao?: Prelecao): Partida | null {
    const e = this.estado;
    if (ehSelecao(e.gestor.clubeId)) return this.selecoes.jogarHoje();
    const hoje = e.partidas.filter((p) => p.dia === e.dia && !p.jogada);
    const minha =
      hoje.find((p) => p.mandanteId === e.gestor.clubeId || p.visitanteId === e.gestor.clubeId) ??
      null;
    if (minha && prelecao) this.falar(minha, prelecao);
    this.simularPartidas(hoje);
    return minha;
  }

  /** Começa a partida de hoje para ser jogada ao vivo. O resto do dia já fica simulado; o resultado só entra no mundo em `concluir()`. */
  iniciarAoVivo(prelecao?: Prelecao): { partida: Partida; viva: PartidaViva } | null {
    const e = this.estado,
      gid = e.gestor.clubeId;
    if (ehSelecao(gid)) {
      const p = this.selecoes.jogoDeHoje();
      return p && { partida: p, viva: this.selecoes.aoVivo(p) };
    }
    const hoje = e.partidas.filter((p) => p.dia === e.dia && !p.jogada);
    const minha = hoje.find((p) => p.mandanteId === gid || p.visitanteId === gid);
    if (!minha) return null;
    if (prelecao) this.falar(minha, prelecao);
    const resto = hoje.filter((p) => p !== minha);
    this.limparEventosAntigos();
    for (const p of resto) this.simularUma(p);
    const m = this.entradaTime(minha.mandanteId, minha),
      v = this.entradaTime(minha.visitanteId, minha);
    const arb = this.arbitroDe(minha);
    minha.arbitro = arb.nome;
    const viva: PartidaViva = new PartidaViva(
      this.clube(minha.mandanteId),
      this.clube(minha.visitanteId),
      `${this.copas.nome(minha.competicaoId)} · ${minha.fase ?? `rodada ${minha.rodada}`}`,
      [m, v],
      derivarSemente(e.semente, minha.id),
      minha.mandanteId === gid ? 0 : 1,
      { rigor: arb.rigor, condicoes: this.condicoesDe(minha) },
      (r) => {
        if (viva.disputa) minha.penaltis = viva.disputa.simular();
        this.aplicarResultado(minha, r, m, v, true);
        this.fecharDia(hoje);
      },
      resto.filter((p) => p.competicaoId === minha.competicaoId),
    );
    viva.motor.talentoFala = this.vivencia.talento('motivador');
    viva.motor.grande = this.jogoGrande(minha);
    viva.mataMata = !!e.copas?.[minha.competicaoId];
    return { partida: minha, viva };
  }

  /** Jogo que mexe com o grupo: clássico, ou mata-mata de copa e de estadual. */
  jogoGrande(p: Partida): JogoGrande {
    return this.vidaDoClube.classico(p)
      ? 'classico'
      : p.fase && !/grupo|rodada|1ª fase$/i.test(p.fase)
        ? 'mataMata'
        : null;
  }
  /** Preleções possíveis para o jogo de hoje, com a chance de cada uma dar certo e a recomendada. */
  prelecoes(p: Partida) {
    const gid = this.estado.gestor.clubeId!,
      casa = p.mandanteId === gid,
      elenco = this.elenco(gid),
      n = Math.max(1, elenco.length);
    const media = (f: (j: Jogador) => number) => elenco.reduce((s, j) => s + f(j), 0) / n;
    const ultimos = this.partidasDoClube(gid)
        .filter((x) => x.jogada && x.placar)
        .slice(-3),
      saldos = ultimos.map((x) => (x.placar![0] - x.placar![1]) * (x.mandanteId === gid ? 1 : -1));
    return opcoesPrelecao({
      forca:
        this.clube(gid).reputacao -
        this.clube(casa ? p.visitanteId : p.mandanteId).reputacao +
        (casa ? 4 : -4),
      moral: media((j) => j.moral),
      temperamento: media((j) => j.pers.temperamento),
      jovens: elenco.filter((j) => this.idade(j) <= 22 || j.pers.pressao < 45).length / n,
      derrotas: saldos.filter((s) => s < 0).length,
      vitorias: saldos.filter((s) => s > 0).length,
      decisao: /final/i.test(p.fase ?? ''),
      talento: this.vivencia.talento('motivador'),
      usadas: ultimos.map((x) => x.prelecao?.tom ?? ''),
      grande: this.jogoGrande(p),
    });
  }

  /** Fala com o grupo antes do jogo (uma vez por partida). O sorteio depende só da semente: recarregar não muda a reação. */
  falar(p: Partida, tom: Prelecao): NonNullable<Partida['prelecao']> {
    if (p.prelecao) return p.prelecao;
    const rng = criarRng(derivarSemente(this.estado.semente, 'prelecao', p.id, tom)),
      chance = this.prelecoes(p).find((x) => x.tom === tom)?.chance ?? 1;
    const deu = rng.chance(chance),
      { moral, animo, texto } = efeitoPrelecao(tom, deu, this.jogoGrande(p));
    if (moral)
      for (const j of this.elenco(this.estado.gestor.clubeId!))
        j.moral = clamp(j.moral + moral + rng.range(-1.5, 1.5), 0, 100);
    return (p.prelecao = { tom, deu, texto, animo, moral });
  }

  /** Quanto o GER mudou desde o começo da temporada e na última virada de mês. */
  ganhoGeral(j: Jogador): { temporada: number; mes: number } {
    const hoje = Math.round(overall(j));
    return { temporada: hoje - (j.ovrTemporada ?? hoje), mes: hoje - (j.ovrMesAntes ?? hoje) };
  }

  private avancarDia() {
    const e = this.estado;
    this.selecoes.diario();
    e.dia++;
    const folego = 1 + this.comissao.ganho('preparador');
    for (const j of Object.values(e.jogadores))
      recuperarDia(j, j.clubeId === this.estado.gestor.clubeId ? folego * this.treino.descanso : 1);
    this.mercado.diario();
    this.diretoria.diario();
    this.conquistas.diario();
    this.negocios.diario();
    this.vivencia.diario();
    this.vidaDoClube.diario();
    this.seletiva.diario();
    this.treino.diario();
    if (e.gestor.clubeId && !e.gestor.metas) this.metas.definir();
    else if (e.dia % 7 === 0) this.metas.verificar();
    this.olheiros.diario();
    const p = partes(e.dia);
    if (p.dia === 1) {
      this.processarMes(p.mes);
      this.completarElencosIA();
    }
  }

  private processarMes(mes: number) {
    const e = this.estado;
    for (const clube of Object.values(e.clubes)) {
      const comp = e.competicoes[clube.divisaoId];
      const tv = comp.cotaTvMensalBase + comp.cotaTvPorReputacao * clube.reputacao;
      const m = this.multReceita(clube);
      this.lancar(clube, 'Direitos de TV', Math.round(tv * m));
      this.lancar(clube, 'Patrocínio', Math.round(patrocinioMensal(clube) * m));
      this.lancar(clube, 'Sócio-torcedor', Math.round(socioMensal(clube) * m));
      if (mes >= 1 && mes <= 3)
        this.lancar(
          clube,
          (comp?.pais ?? 'BRA') === 'BRA' ? 'Estadual e amistosos' : 'Amistosos de pré-temporada',
          Math.round(
            Math.min(
              clube.estadio.capacidade,
              clube.torcida * 1000 * 0.0065 * (0.7 + clube.reputacao / 200),
            ) *
              22 *
              2.2 *
              m,
          ),
        );
      this.lancar(
        clube,
        'Custos operacionais e impostos',
        -Math.round((tv + patrocinioMensal(clube) + socioMensal(clube)) * m * 0.12),
      );
      this.lancar(clube, 'Salários', -folhaSalarial(this.elenco(clube.id)));
      this.lancar(
        clube,
        'Estrutura e CT',
        -Math.min(custoEstruturaMensal(clube), Math.round(receitaMensalBase(clube, comp) * 0.22)),
      );
      if (clube.financas.saldo < 0)
        this.lancar(
          clube,
          'Juros do cheque especial',
          Math.round(clube.financas.saldo * this.estado.modo.jurosDivida),
        );
      this.pagarDividas(clube);
      this.verificarInsolvencia(clube);
      if (clube.id !== e.gestor.clubeId) {
        const reserva = receitaMensalBase(clube, comp) * 5; // dá para juntar dinheiro de um ano para o outro
        if (clube.financas.saldo > reserva) {
          const inv = Math.round((clube.financas.saldo - reserva) * 0.2);
          const teto = Math.min(95, clube.reputacao + 8);
          const tipo = clube.nivelTreino <= clube.nivelBase ? 'treino' : 'base';
          if ((tipo === 'treino' ? clube.nivelTreino : clube.nivelBase) < teto)
            this.aplicarInvestimento(clube, tipo, inv);
          this.lancar(
            clube,
            'Luvas, comissões e premiações',
            -Math.round((clube.financas.saldo - reserva) * 0.1),
          );
          clube.financas.limiteFolha =
            Math.round(
              Math.min(receitaMensalBase(clube, comp) * 1.25, clube.financas.limiteFolha * 1.03) /
                1000,
            ) * 1000;
        }
      }
    }
    const meuClube = this.clubeDoGestor(),
      olheiros = this.olheiros.custoMensal();
    if (meuClube && olheiros) this.lancar(meuClube, 'Olheiros', -olheiros);
    this.negocios.mensal();
    this.pre.mensal();
    this.vestiario.mensal();
    this.comissao.mensal();
    this.gestao.mensal();
    const gid = e.gestor.clubeId;
    this.mesDaBase();
    const destaques: string[] = [];
    const subiram: { j: Jogador; de: number; para: number }[] = [];
    for (const j of Object.values(e.jogadores)) {
      const clube = j.clubeId ? e.clubes[j.clubeId] : null;
      const minutosMes = j.temporada.minutos - j.minutosRef;
      j.minutosRef = j.temporada.minutos;
      const antes = Math.round(overall(j));
      const jogosMes = j.temporada.jogos - (j.jogosRef ?? 0);
      const notaMes = j.temporada.notaSoma - (j.notaRef ?? 0);
      const golsMes = j.temporada.gols - (j.golsRef ?? 0);
      const mediaMes = jogosMes > 0 ? notaMes / jogosMes : 0;
      evoluirMensal(
        this.rng,
        j,
        this.idade(j),
        (clube?.nivelTreino ?? 30) +
          (j.clubeId === gid && this.idade(j) <= 21 ? this.vivencia.talento('formador') * 8 : 0),
        minutosMes,
        mediaMes,
        j.clubeId === gid
          ? 1 + this.comissao.ganho(this.idade(j) <= 21 ? 'jovens' : 'fundamentos')
          : 1,
      );
      aplicarFase(this.rng, j, this.idade(j), jogosMes, mediaMes);
      j.jogosRef = j.temporada.jogos;
      j.notaRef = j.temporada.notaSoma;
      j.golsRef = j.temporada.gols;
      if (e.modo.potencialDinamico) {
        const d = ajustarPotencial(
          this.rng,
          j,
          this.idade(j),
          jogosMes,
          mediaMes,
          golsMes,
          overall(j),
        );
        if (Math.abs(d) > 0.01) {
          const antigo = j.potEstimado;
          const novo = estimarPotencial(this.rng, j, e.temporada, e.modo.larguraOlheiro);
          if (Math.abs(novo[1] - antigo[1]) >= 2) {
            j.potEstimado = novo;
            if (j.clubeId === gid && d > 0 && novo[1] > antigo[1])
              destaques.push(
                `• ${j.nome} (${this.idade(j)} anos): potencial estimado subiu de ${antigo[0]}–${antigo[1]} para ${novo[0]}–${novo[1]}`,
              );
          }
        }
      }
      const depois = Math.round(overall(j));
      if (j.clubeId === gid && depois > antes) subiram.push({ j, de: antes, para: depois });
      j.ovrMes = depois;
      j.ovrMesAntes = antes;
      if (depois > j.potEstimado[0]) j.potEstimado = [depois, Math.max(depois, j.potEstimado[1])];
      j.moral += (65 - j.moral) * 0.15;
    }
    if (gid) this.treino.anotar();
    if (gid && (destaques.length || subiram.length)) {
      const linhas = subiram
        .sort((a, b) => b.para - b.de - (a.para - a.de))
        .slice(0, 8)
        .map((x) => `• ${x.j.nome}: geral ${x.de} → ${x.para}`);
      this.mensagem(
        'comissao',
        'Relatório do mês: evolução do elenco',
        `${linhas.length ? `Quem evoluiu no mês:\n${linhas.join('\n')}` : ''}${destaques.length ? `${linhas.length ? '\n\n' : ''}Superando expectativas:\n${destaques.join('\n')}` : ''}`,
        false,
      );
    }
    const meu = this.clubeDoGestor();
    if (!meu) return;
    if (e.modo.ajudaDiretoria) this.aconselhar(meu);
    if (mes === 10) {
      const vencendo = this.elenco(meu.id).filter(
        (j) => j.contrato && j.contrato.fim <= e.temporada,
      );
      if (vencendo.length) {
        this.mensagem(
          'comissao',
          'Contratos terminando',
          `Estes jogadores ficam livres no fim da temporada se não renovarem:\n${vencendo.map((j) => `• ${j.nome} (${j.posicao}, ${this.idade(j)} anos)`).join('\n')}`,
          true,
        );
      }
    }
  }

  // dívidas, empréstimos e falência
  private criarDividaHistorica(clube: Clube, dividaMilhoes: number, receitaMilhoes: number) {
    const receitaAnual = receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]) * 12;
    const receitaReal =
      receitaMilhoes > 0
        ? receitaMilhoes
        : Math.max(40, Math.pow(clube.reputacao / 100, 2.5) * 1500);
    const proporcao = Math.min(2.5, dividaMilhoes / receitaReal);
    const saldoDevedor = Math.round((proporcao * receitaAnual * 0.4) / 1000) * 1000;
    if (saldoDevedor < 100000) return;
    const juros = 0.006;
    clube.financas.dividas = [
      ...(clube.financas.dividas ?? []),
      {
        id: this.novoId('d'),
        descricao: 'Dívida histórica do clube',
        saldoDevedor,
        juros,
        emprestimo: false,
        parcela: Math.round(saldoDevedor * (juros + 1 / 120)),
      },
    ];
    const apertado = this.rng.range(0.4, 1.2);
    if (this.estado.modo.dividasReais)
      clube.financas.saldo = Math.max(
        Math.round((receitaAnual / 12) * 0.3),
        Math.min(clube.financas.saldo, Math.round((receitaAnual / 12) * apertado)),
      );
    clube.financas.dividas = (clube.financas.dividas ?? []).filter(
      (d) => d.descricao !== 'Dívida histórica do clube' || d.saldoDevedor === saldoDevedor,
    );
  }

  private pagarDividas(clube: Clube) {
    const dividas = clube.financas.dividas;
    if (!dividas?.length) return;
    const doGestor = clube.id === this.estado.gestor.clubeId;
    for (const d of dividas) {
      if (d.inicio && this.estado.dia < d.inicio) continue; // parcela adiada para a próxima temporada
      const juros = d.saldoDevedor * d.juros;
      const pagamento = Math.min(d.parcela, d.saldoDevedor + juros);
      if (doGestor && !d.emprestimo && clube.financas.saldo < pagamento) {
        const multa = Math.round(pagamento * 0.02);
        d.saldoDevedor = Math.round(d.saldoDevedor + juros + multa);
        d.atrasos = (d.atrasos ?? 0) + 1;
        this.mensagem(
          'diretoria',
          'Parcela da dívida atrasada',
          `Faltou caixa para pagar a parcela de ${dinheiro(pagamento)} (${d.descricao.toLowerCase()}). Juros e multa de ${dinheiro(juros + multa)} entraram na dívida, que agora é ${dinheiro(d.saldoDevedor)}.${(d.atrasos ?? 0) >= 3 ? ' Os atrasos já preocupam a diretoria.' : ''}`,
          (d.atrasos ?? 0) >= 2,
        );
        if ((d.atrasos ?? 0) >= 3) this.mudarConfianca(-2);
        continue;
      }
      if (doGestor) d.atrasos = 0;
      d.saldoDevedor = Math.max(0, Math.round(d.saldoDevedor + juros - pagamento));
      this.lancar(
        clube,
        d.emprestimo ? 'Parcelas de empréstimo' : 'Parcelas da dívida histórica',
        -Math.round(pagamento),
      );
    }
    const quitadas = dividas.filter((d) => d.saldoDevedor < 1000);
    clube.financas.dividas = dividas.filter((d) => d.saldoDevedor >= 1000);
    if (clube.id === this.estado.gestor.clubeId) {
      for (const d of quitadas)
        this.mensagem(
          'diretoria',
          'Dívida quitada',
          `O clube terminou de pagar: ${d.descricao.toLowerCase()}.`,
          false,
        );
      if (quitadas.length && clube.financas.dividas.length === 0)
        this.conquistas.desbloquear('semDividas');
    }
  }

  /** Ritmo de pagamento de uma dívida do clube do gestor: mínimo (metade da parcela), normal ou acelerado (o dobro). */
  definirRitmoDivida(id: string, ritmo: 'minimo' | 'normal' | 'acelerado'): ResultadoContratacao {
    const clube = this.clubeDoGestor();
    const d = clube?.financas.dividas?.find((x) => x.id === id);
    if (!clube || !d || d.emprestimo) return { ok: false, motivo: 'Dívida não encontrada.' };
    d.parcelaBase ??= d.parcela;
    d.ritmo = ritmo;
    d.parcela = Math.round(
      d.parcelaBase * (ritmo === 'minimo' ? 0.5 : ritmo === 'acelerado' ? 2 : 1),
    );
    return {
      ok: true,
      motivo: `Parcela de ${d.descricao.toLowerCase()}: ${dinheiro(d.parcela)} por mês.${ritmo === 'minimo' ? ' Pagar pouco alivia o caixa agora, mas os juros fazem a dívida durar bem mais.' : ''}`,
    };
  }

  /** Paga parte de uma dívida agora (sai do caixa). */
  amortizarDivida(id: string, valor: number): ResultadoContratacao {
    const clube = this.clubeDoGestor();
    const d = clube?.financas.dividas?.find((x) => x.id === id);
    if (!clube || !d) return { ok: false, motivo: 'Dívida não encontrada.' };
    valor = Math.min(Math.round(valor / 1000) * 1000, d.saldoDevedor);
    if (valor <= 0) return { ok: false, motivo: 'Informe um valor.' };
    if (clube.financas.saldo < valor)
      return { ok: false, motivo: `O caixa tem só ${dinheiro(clube.financas.saldo)}.` };
    d.saldoDevedor -= valor;
    this.lancar(clube, 'Amortização de dívidas', -valor);
    if (d.saldoDevedor < 1000)
      clube.financas.dividas = (clube.financas.dividas ?? []).filter((x) => x.id !== id);
    return {
      ok: true,
      motivo: `${dinheiro(valor)} abatidos. Falta ${dinheiro(Math.max(0, d.saldoDevedor))}.`,
    };
  }

  /** Limites do orçamento que o gestor (também diretor) pode definir. */
  limitesOrcamento(): { verbaMax: number; folhaMin: number; folhaMax: number } {
    const clube = this.clubeDoGestor();
    if (!clube) return { verbaMax: 0, folhaMin: 0, folhaMax: 0 };
    const receita = receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]);
    return {
      verbaMax: Math.max(0, Math.round((clube.financas.saldo + receita * 6) / 100000) * 100000),
      folhaMin: Math.round((receita * 0.3) / 1000) * 1000,
      folhaMax:
        Math.round(
          Math.max(
            receita * 1.6,
            clube.financas.limiteFolha,
            folhaSalarial(this.elenco(clube.id)) + Math.max(0, clube.financas.saldo) / 24,
          ) / 1000,
        ) * 1000,
    };
  }

  /** O gestor, como diretor, define a verba de contratações da temporada e o limite da folha. */
  definirOrcamento(verba: number, limiteFolha: number): ResultadoContratacao {
    const clube = this.clubeDoGestor();
    if (!clube) return { ok: false, motivo: 'Você não está em nenhum clube.' };
    const lim = this.limitesOrcamento();
    const o = this.orcamento();
    o.verba = clamp(Math.round(verba / 100000) * 100000, 0, lim.verbaMax);
    clube.financas.limiteFolha = clamp(
      Math.round(limiteFolha / 1000) * 1000,
      lim.folhaMin,
      lim.folhaMax,
    );
    const receita = receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]);
    const alertas: string[] = [];
    if (o.verba > clube.financas.saldo)
      alertas.push('a verba passa do caixa atual: gastar tudo vai deixar o clube no vermelho');
    if (clube.financas.limiteFolha > receita * 1.1)
      alertas.push('a folha pode passar da receita mensal');
    return {
      ok: true,
      motivo: `Orçamento definido: ${dinheiro(o.verba)} para contratações e folha de até ${dinheiro(clube.financas.limiteFolha)}/mês.${alertas.length ? ` Atenção: ${alertas.join('; ')}.` : ''}`,
    };
  }

  /** Total que o clube ainda deve em dívidas de longo prazo. */
  dividaTotal(clube: Clube): number {
    return (clube.financas.dividas ?? []).reduce((s, d) => s + d.saldoDevedor, 0);
  }

  /** Limite do cheque especial: abaixo disso o clube está insolvente. */
  limiteCredito(clube: Clube): number {
    return -Math.round(receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]) * 4);
  }

  // orçamento da diretoria
  /** Verba de transferências da temporada atual (a diretoria define na primeira consulta da temporada). */
  orcamento(): OrcamentoTemporada {
    const g = this.estado.gestor;
    const clube = this.clubeDoGestor();
    if (!clube) return { temporada: this.estado.temporada, verba: 0, gasto: 0, vendas: 0 };
    if (!g.orcamento || g.orcamento.temporada !== this.estado.temporada) {
      const receita = receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]);
      g.orcamento = {
        temporada: this.estado.temporada,
        verba:
          verbaTransferencias(clube.financas.saldo, receita, clube.reputacao) +
          (g.bonusVerba?.temporada === this.estado.temporada ? g.bonusVerba.valor : 0),
        gasto: 0,
        vendas: 0,
      };
    }
    return g.orcamento;
  }

  /** Quanto ainda dá para gastar: verba + 60% do que foi vendido − o que já foi gasto. */
  verbaRestante(): number {
    const o = this.orcamento();
    return Math.round(o.verba + o.vendas * 0.6 - o.gasto);
  }

  /** Meses até o fim da temporada (para saber quantas parcelas caem nesta verba). */
  mesesRestantesTemporada(): number {
    return Math.max(0, (this.estado.calendario.fimTemporada - this.estado.dia) / 30);
  }

  registrarGastoTransferencia(valor: number) {
    this.orcamento().gasto += Math.round(valor);
  }
  registrarVendaTransferencia(valor: number) {
    this.orcamento().vendas += Math.round(valor);
  }

  // categorias de base (clube do gestor)
  /** Garotos da base do clube atual do gestor. */
  base(): Jogador[] {
    const gid = this.estado.gestor.clubeId;
    return (this.estado.base ?? []).filter((j) => j.clubeId === gid);
  }

  private formarBaseInicial(clubeId: string) {
    const e = this.estado;
    const clube = this.clube(clubeId);
    e.base = (e.base ?? []).filter((j) => j.clubeId === clubeId);
    if (e.base.length) return;
    const n = 3 + Math.floor(clube.nivelBase / 30);
    for (let i = 0; i < n; i++) {
      const idadeJ = this.rng.int(15, 18);
      const [pos] = this.rng.weighted(COMPOSICAO_ELENCO, ([, q]) => q);
      const alvo = 24 + clube.nivelBase * 0.2 + this.rng.normal(0, 6) + (idadeJ - 15) * 3;
      const j = gerarJogador(this.ctx(), {
        posicao: pos as Posicao,
        alvo,
        idade: idadeJ,
        clubeId,
        nacionalidade: this.nacaoDoClube(clubeId),
        anosContrato: 3,
        bonusPotencial: (clube.nivelBase - 50) / 6 + (this.rng.chance(0.05) ? 14 : 0),
      });
      j.contrato = {
        salario: Math.round((salarioPorOverall(alvo, idadeJ) * 0.5) / 500) * 500 + 1500,
        fim: e.temporada + 2,
      };
      e.base.push(j);
    }
  }

  private mesDaBase() {
    const e = this.estado;
    const clube = this.clubeDoGestor();
    if (!clube) return;
    e.base = (e.base ?? []).filter((j) => j.clubeId === clube.id);
    for (const j of e.base)
      evoluirMensal(
        this.rng,
        j,
        this.idade(j),
        Math.round((clube.nivelBase + clube.nivelTreino) / 2),
        200,
      );
    if (e.base.length < 12 && this.rng.chance(0.22)) {
      const idadeJ = this.rng.int(15, 17);
      const [pos] = this.rng.weighted(COMPOSICAO_ELENCO, ([, n]) => n);
      const alvo = 22 + clube.nivelBase * 0.2 + this.rng.normal(0, 6) + (idadeJ - 15) * 3;
      const j = gerarJogador(this.ctx(), {
        posicao: pos as Posicao,
        alvo,
        idade: idadeJ,
        clubeId: clube.id,
        nacionalidade: this.nacaoDoClube(clube.id),
        anosContrato: 3,
        bonusPotencial: (clube.nivelBase - 50) / 6 + (this.rng.chance(0.04) ? 14 : 0),
      });
      j.contrato = {
        salario: Math.round((salarioPorOverall(alvo, idadeJ) * 0.5) / 500) * 500 + 1500,
        fim: e.temporada + 2,
      };
      e.base.push(j);
      this.mensagem(
        'comissao',
        `Olheiros: ${j.apelido} chegou à base`,
        `Os olheiros trouxeram ${j.nome} (${j.posicao}, ${idadeJ} anos). Potencial estimado: ${j.potEstimado[0]}–${j.potEstimado[1]}.`,
        false,
      );
    }
  }

  /** Promove um garoto da base ao elenco profissional (contrato de 3 anos). */
  promoverDaBase(id: string): ResultadoContratacao {
    const e = this.estado;
    const clube = this.clubeDoGestor();
    const j = this.base().find((x) => x.id === id);
    if (!clube || !j) return { ok: false, motivo: 'Jogador não está na base.' };
    if (this.elenco(clube.id).length >= regrasMercado.maxElenco)
      return {
        ok: false,
        motivo: `Elenco cheio (máximo ${regrasMercado.maxElenco}). Libere uma vaga antes.`,
      };
    e.base = (e.base ?? []).filter((x) => x.id !== id);
    j.contrato = {
      salario: Math.max(
        j.contrato?.salario ?? 0,
        Math.round((salarioPorOverall(Math.round(overall(j)), this.idade(j)) * 0.6) / 500) * 500 +
          1500,
      ),
      fim: e.temporada + 2,
    };
    e.jogadores[j.id] = j;
    this.invalidarElencos();
    j.ovrTemporada = Math.round(overall(j));
    return {
      ok: true,
      motivo: `${j.apelido} foi promovido ao profissional: contrato até ${j.contrato.fim} por ${dinheiro(j.contrato.salario)}/mês.`,
    };
  }

  dispensarDaBase(id: string): ResultadoContratacao {
    const j = this.base().find((x) => x.id === id);
    if (!j) return { ok: false, motivo: 'Jogador não está na base.' };
    this.estado.base = (this.estado.base ?? []).filter((x) => x.id !== id);
    return { ok: true, motivo: `${j.apelido} foi dispensado da base.` };
  }

  /** Plano de desenvolvimento de um jogador do elenco do gestor (ou da base). */
  definirPlano(id: string, plano: Jogador['plano']): void {
    const j = this.estado.jogadores[id] ?? this.base().find((x) => x.id === id);
    if (!j || j.clubeId !== this.estado.gestor.clubeId) return;
    if (!plano || plano.foco === 'equilibrado') delete j.plano;
    else j.plano = plano;
  }

  /** Quanto o banco empresta agora (depende da receita e do que o clube já deve). */
  limiteEmprestimo(clube: Clube): number {
    const receita = receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]);
    const jaDeve = (clube.financas.dividas ?? [])
      .filter((d) => d.emprestimo)
      .reduce((s, d) => s + d.saldoDevedor, 0);
    const pesoHistorico = this.dividaTotal(clube) - jaDeve;
    return Math.max(0, Math.round((receita * 8 - jaDeve - pesoHistorico * 0.25) / 100000) * 100000);
  }

  /** Parcela mensal de um empréstimo (tabela Price). */
  parcelaEmprestimo(valor: number, meses: number): number {
    const j = this.estado.modo.jurosEmprestimo;
    return Math.round((valor * j) / (1 - Math.pow(1 + j, -meses)));
  }

  pedirEmprestimo(valor: number, meses: number): ResultadoContratacao {
    meses = Math.round(meses);
    const clube = this.clubeDoGestor();
    if (!clube) return { ok: false, motivo: 'Você não está em nenhum clube.' };
    valor = Math.round(valor / 1000) * 1000;
    if (valor <= 0) return { ok: false, motivo: 'Informe um valor.' };
    if (meses < 6 || meses > 72) return { ok: false, motivo: 'Prazo entre 6 e 72 meses.' };
    const limite = this.limiteEmprestimo(clube);
    if (valor > limite)
      return { ok: false, motivo: `O banco aprova no máximo ${dinheiro(limite)} agora.` };
    const parcela = this.parcelaEmprestimo(valor, meses);
    clube.financas.dividas = [
      ...(clube.financas.dividas ?? []),
      {
        id: this.novoId('d'),
        descricao: `Empréstimo bancário (${meses} meses)`,
        saldoDevedor: valor,
        juros: this.estado.modo.jurosEmprestimo,
        parcela,
        emprestimo: true,
      },
    ];
    this.lancar(clube, 'Empréstimo bancário', valor);
    this.mensagem(
      'diretoria',
      'Empréstimo aprovado',
      `O banco liberou ${dinheiro(valor)}. Serão ${meses} parcelas de ${dinheiro(parcela)}.`,
      false,
    );
    return {
      ok: true,
      motivo: `Empréstimo de ${dinheiro(valor)} aprovado: ${meses}x de ${dinheiro(parcela)}.`,
    };
  }

  /** Paga o restante de uma dívida de uma vez, se houver caixa. */
  quitarDivida(id: string): ResultadoContratacao {
    const clube = this.clubeDoGestor();
    const d = clube?.financas.dividas?.find((x) => x.id === id);
    if (!clube || !d) return { ok: false, motivo: 'Dívida não encontrada.' };
    if (clube.financas.saldo < d.saldoDevedor)
      return {
        ok: false,
        motivo: `Faltam ${dinheiro(d.saldoDevedor - clube.financas.saldo)} em caixa para quitar.`,
      };
    this.lancar(clube, 'Quitação de dívidas', -d.saldoDevedor);
    clube.financas.dividas = clube.financas.dividas!.filter((x) => x.id !== id);
    return { ok: true, motivo: `${d.descricao} quitada.` };
  }

  /** Aporte do gestor (opção da nova carreira: injetar dinheiro no clube). */
  injetarDinheiro(clubeId: string, valor: number): ResultadoContratacao {
    const clube = this.estado.clubes[clubeId];
    valor = Math.round(valor);
    if (!clube || !(valor > 0)) return { ok: false, motivo: 'Valor inválido.' };
    this.lancar(clube, 'Aporte do gestor', valor);
    this.estado.gestor.aportes = (this.estado.gestor.aportes ?? 0) + valor;
    const espaco = Math.round((valor * REGRAS_GESTAO.aporte.salarioPorValor) / 1000) * 1000;
    clube.financas.limiteFolha += espaco;
    clube.financas.saldo += espaco * REGRAS_GESTAO.aporte.mesesPagos; // os salários dos reforços não comem a verba
    if (clubeId === this.estado.gestor.clubeId) this.orcamento().verba += valor;
    return {
      ok: true,
      motivo: `${dinheiro(valor)} a mais para contratar no ${clube.nomeCurto}, e o limite de salários subiu ${dinheiro(espaco)} por mês para caber quem chegar.`,
    };
  }

  private renegociar(clube: Clube, descricao: string) {
    const receita = receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]);
    const rombo = Math.round(-clube.financas.saldo + receita);
    const juros = 0.01;
    clube.financas.dividas = [
      ...(clube.financas.dividas ?? []),
      {
        id: this.novoId('d'),
        descricao,
        saldoDevedor: rombo,
        juros,
        emprestimo: false,
        parcela: Math.round(rombo * (juros + 1 / 72)),
      },
    ];
    this.lancar(clube, 'Renegociação de dívidas', rombo);
    clube.financas.mesesNoVermelho = 0;
  }

  private verificarInsolvencia(clube: Clube) {
    const f = clube.financas;
    if (f.saldo >= this.limiteCredito(clube)) {
      f.mesesNoVermelho = 0;
      return;
    }
    f.mesesNoVermelho = (f.mesesNoVermelho ?? 0) + 1;
    const g = this.estado.gestor;
    const doGestor = clube.id === g.clubeId;
    if (!doGestor) {
      if (f.mesesNoVermelho >= 2) this.renegociar(clube, 'Renegociação com credores');
      return;
    }
    const modo = this.estado.modo;
    if (modo.falencia === 'renegociar') {
      this.renegociar(clube, 'Renegociação com credores');
      this.mensagem(
        'diretoria',
        'Dívidas renegociadas',
        'O caixa estourou o limite. A diretoria renegociou com os credores e o rombo virou parcelas mensais. Fique de olho nas finanças.',
        true,
      );
      return;
    }
    if (f.mesesNoVermelho === 1) {
      this.mensagem(
        'diretoria',
        'Alerta de insolvência',
        `O caixa passou do limite de crédito (${dinheiro(this.limiteCredito(clube))}). Venda jogadores, reduza a folha ou peça um empréstimo. Se a situação continuar, ${modo.falencia === 'fimDeCarreira' ? 'o clube pode decretar falência' : 'a diretoria vai intervir'}.`,
        true,
      );
      return;
    }
    if (f.mesesNoVermelho === 2) {
      this.mensagem(
        'diretoria',
        'Último aviso financeiro',
        'Os credores ameaçam pedir a falência do clube. Você tem um mês para colocar o caixa dentro do limite.',
        true,
      );
      return;
    }
    if (modo.falencia === 'resgate' && g.resgateTemporada !== this.estado.temporada) {
      g.resgateTemporada = this.estado.temporada;
      this.renegociar(clube, 'Resgate da diretoria');
      this.mudarConfianca(-20);
      this.mensagem(
        'diretoria',
        'A diretoria interveio',
        'Para evitar a falência, a diretoria renegociou as dívidas. A confiança no seu trabalho caiu bastante, e não haverá outro resgate nesta temporada.',
        true,
      );
      return;
    }
    this.renegociar(clube, 'Plano de recuperação judicial');
    g.carreiraEncerrada = `O ${clube.nome} decretou falência sob o seu comando (${partes(this.estado.dia).ano}). Sem crédito e sem saída, a carreira terminou.`;
    this.demitirGestor('O clube decretou falência.');
    this.mensagem('diretoria', 'Falência', g.carreiraEncerrada, true);
  }

  private aconselhar(clube: Clube) {
    const e = this.estado;
    const g = e.gestor;
    const avisos = (g.avisos ??= {});
    const pode = (k: string) => e.dia - (avisos[k] ?? -9999) >= 60;
    const marcar = (k: string) => {
      avisos[k] = e.dia;
    };
    const comp = e.competicoes[clube.divisaoId];
    const receita = receitaMensalBase(clube, comp);
    const folha = folhaSalarial(this.elenco(clube.id));
    const parcelas = (clube.financas.dividas ?? []).reduce((s, d) => s + d.parcela, 0);
    const resultadoMes = receita - folha - custoEstruturaMensal(clube) - parcelas;
    if (folha > clube.financas.limiteFolha && pode('folha')) {
      marcar('folha');
      this.mensagem(
        'diretoria',
        'Folha acima do limite',
        `A folha (${dinheiro(folha)}) passou do limite combinado (${dinheiro(clube.financas.limiteFolha)}). Sugestão: negocie a saída de reservas caros ou evite novas contratações por enquanto.`,
        true,
      );
    }
    if (
      resultadoMes < 0 &&
      clube.financas.saldo + resultadoMes * 4 < this.limiteCredito(clube) &&
      pode('caixa')
    ) {
      marcar('caixa');
      this.mensagem(
        'diretoria',
        'Projeção de caixa negativa',
        `No ritmo atual o clube perde cerca de ${dinheiro(-resultadoMes)} por mês e estoura o limite em poucos meses. Opções: reduzir a folha, vender um jogador ou pedir um empréstimo na tela de Finanças.`,
        true,
      );
    }
    if (g.confianca < 35 && pode('confianca')) {
      marcar('confianca');
      const machucados = this.elenco(clube.id).filter((j) => j.lesaoDias > 0).length;
      this.mensagem(
        'comissao',
        'Conversa com a comissão técnica',
        `A pressão aumentou. ${machucados >= 3 ? `Temos ${machucados} lesionados: vale rodar o elenco e poupar quem está com condição baixa. ` : ''}Uma mentalidade mais equilibrada e escalar os jogadores mais em forma costuma estabilizar os resultados.`,
        true,
      );
    }
  }

  private multReceita(clube: Clube): number {
    return clube.id === this.estado.gestor.clubeId
      ? this.estado.modo.multReceitaGestor * (1 + this.vivencia.talento('financista') * 0.02)
      : 1;
  }

  lancar(clube: Clube, rubrica: string, valor: number) {
    clube.financas.saldo += valor;
    const alvo = valor >= 0 ? clube.financas.receitasTemporada : clube.financas.despesasTemporada;
    alvo[rubrica] = (alvo[rubrica] ?? 0) + Math.abs(valor);
  }

  // partidas
  /** Escolha do gestor para o jogo de hoje: time completo, misto ou reservas. Volta ao completo depois do jogo. */
  rodizioHoje: Rodizio = 'completo';

  entradaTime(clubeId: string, partida?: Partida): TimeEntrada {
    const clube = this.clube(clubeId);
    const elenco = this.elenco(clubeId);
    const meu = clubeId === this.estado.gestor.clubeId;
    const plano = partida && !meu ? this.tecnico.plano(clubeId, partida) : null;
    const tatica = plano?.tatica ?? (meu ? clube.tatica : { ...clube.tatica, escalacao: null });
    const esc =
      plano ??
      (partida && this.rodizioHoje !== 'completo'
        ? this.tecnico.poupar(clubeId, this.rodizioHoje)
        : escalar(
            elenco,
            tatica,
            9,
            clubeId === this.estado.gestor.clubeId ? this.pesoDaComissao() : undefined,
          ));
    while (esc.titulares.length < 11) {
      const jovem = gerarJogador(this.ctx(), {
        posicao: 'MC',
        alvo: 35,
        idade: 17,
        clubeId,
        nacionalidade: this.nacaoDoClube(clubeId),
        anosContrato: 1,
      });
      this.estado.jogadores[jovem.id] = jovem;
      this.invalidarElencos();
      esc.titulares.push({ jogador: jovem, vaga: esc.titulares.length });
    }
    return {
      clubeId,
      tatica,
      titulares: esc.titulares,
      banco: esc.banco,
      reage: plano?.reage,
      animo: meu ? partida?.prelecao?.animo : undefined,
    };
  }

  private _arbitros: { nome: string; uf: string; elite: boolean }[] | null = null;
  /** Lista de árbitros: do pacote, ou nomes gerados para universos fictícios. */
  arbitros() {
    if (this._arbitros) return this._arbitros;
    const doPacote = this.pacote.arbitros;
    if (doPacote?.length)
      return (this._arbitros = doPacote.map((a) => ({ nome: a.nome, uf: a.uf, elite: !!a.elite })));
    const lista: { nome: string; uf: string; elite: boolean }[] = [];
    const n = this.pacote.nomes,
      s = this.pacote.sobrenomes;
    for (let i = 0; i < 26; i++) {
      const h = hashString(`arbitro:${this.estado.semente}:${i}`);
      lista.push({
        nome: `${n[h % n.length]} ${s[(h >>> 8) % s.length]} ${s[(h >>> 16) % s.length]}`,
        uf: '',
        elite: i < 16,
      });
    }
    return (this._arbitros = lista);
  }

  private arbitroDeFora(
    p: Partida,
    comp?: Competicao,
  ): { nome: string; uf: string; rigor: number } | null {
    const casa = this.paisDo(p.mandanteId),
      fora = this.paisDo(p.visitanteId);
    if (casa === 'BRA' && fora === 'BRA') return null;
    this.nacaoDoClube(p.mandanteId);
    const h = hashString(
      `arbitro:${this.estado.semente}:${casa === fora ? casa + (hashString(p.id) % 14) : p.id}`,
    );
    const neutros = [...this._nacoes!.keys()].filter((x) => x !== casa && x !== fora),
      pais = casa === fora ? casa : (neutros[h % neutros.length] ?? casa);
    const nacao = this._nacoes!.get(pais);
    if (!nacao) return null;
    const { nome } = nomeAleatorio(criarRng(h), this.pacote, nacao);
    return {
      nome,
      uf: comp?.continental || casa !== fora ? nacao : '',
      rigor: 0.78 + (hashString(`rigor:${nome}`) % 50) / 100,
    };
  }

  /** Árbitro escalado para a partida (fixo por partida) e seu rigor com cartões. */
  arbitroDe(p: Partida): { nome: string; uf: string; rigor: number } {
    const comp = this.estado.competicoes[p.competicaoId];
    const estrangeiro = this.arbitroDeFora(p, comp);
    if (estrangeiro) return estrangeiro;
    const todos = this.arbitros();
    const elite =
      !comp ||
      comp.nivel === 1 ||
      (p.fase && ['semi', 'final', 'Semifinal', 'Final'].some((f) => p.fase!.includes(f)));
    const pool = todos.filter((a) => a.elite === !!elite).length
      ? todos.filter((a) => a.elite === !!elite)
      : todos;
    const a = p.arbitro
      ? (todos.find((x) => x.nome === p.arbitro) ?? pool[hashString(p.id) % pool.length])
      : pool[hashString(p.id) % pool.length];
    const rigor = 0.78 + (hashString(`rigor:${a.nome}`) % 50) / 100;
    return { nome: a.nome, uf: a.uf, rigor };
  }

  /** Custo de subir um ponto de estrutura: fica mais caro quanto mais alto o nível. */
  custoPontoEstrutura(nivel: number): number {
    return Math.round((400000 * Math.pow(1.045, nivel - 30)) / 10000) * 10000;
  }

  private aplicarInvestimento(clube: Clube, tipo: 'treino' | 'base', valor: number): number {
    let resto = valor,
      pontos = 0;
    const chave = tipo === 'treino' ? 'nivelTreino' : 'nivelBase';
    while (clube[chave] < 95 && resto >= this.custoPontoEstrutura(clube[chave])) {
      resto -= this.custoPontoEstrutura(clube[chave]);
      clube[chave]++;
      pontos++;
    }
    const gasto = valor - resto;
    if (gasto > 0)
      this.lancar(clube, tipo === 'treino' ? 'Investimento no CT' : 'Investimento na base', -gasto);
    return pontos;
  }

  /** O gestor investe no CT (evolução dos jogadores) ou na base (qualidade dos garotos promovidos). */
  investir(tipo: 'treino' | 'base', valor: number): { ok: boolean; motivo: string } {
    const clube = this.clubeDoGestor();
    if (!clube) return { ok: false, motivo: 'Sem clube.' };
    if (valor <= 0 || valor > clube.financas.saldo)
      return { ok: false, motivo: 'O caixa não comporta esse investimento.' };
    const antes = tipo === 'treino' ? clube.nivelTreino : clube.nivelBase;
    const pontos = this.aplicarInvestimento(clube, tipo, valor);
    if (!pontos)
      return {
        ok: false,
        motivo: `Valor insuficiente: o próximo nível custa ${dinheiro(this.custoPontoEstrutura(antes))}.`,
      };
    if (pontos >= 3) this.mudarConfianca(1);
    return {
      ok: true,
      motivo: `${tipo === 'treino' ? 'CT' : 'Base'} passou de ${antes} para ${antes + pontos}.`,
    };
  }

  private simularPartidas(lista: Partida[]) {
    const gid = this.estado.gestor.clubeId;
    if (lista.some((p) => p.mandanteId === gid || p.visitanteId === gid))
      this.limparEventosAntigos();
    for (const p of lista) this.simularUma(p);
    this.fecharDia(lista);
  }

  private limparEventosAntigos() {
    const principais = new Set([
      'inicio',
      'intervalo',
      'fim',
      'gol',
      'amarelo',
      'vermelho',
      'lesao',
      'substituicao',
      'penalti',
      'defesa',
      'fora',
      'finalizacao',
      'bloqueio',
    ]);
    for (const p of this.estado.partidas)
      if (p.eventos && p.eventos.length > 200)
        p.eventos = p.eventos.filter((ev) => principais.has(ev.tipo));
  }

  /** Tempo, gramado, altitude e viagem deste jogo; ausente quando a opção está desligada. */
  condicoesDe(p: Partida): Condicoes | undefined {
    return condicoesDaCarreira(
      this,
      this.clube(p.mandanteId),
      this.clube(p.visitanteId),
      p.dia,
      p.id,
    );
  }

  private simularUma(p: Partida) {
    const gid = this.estado.gestor.clubeId;
    const detalhada = p.mandanteId === gid || p.visitanteId === gid;
    const m = this.entradaTime(p.mandanteId, p);
    const v = this.entradaTime(p.visitanteId, p);
    const rapido =
      !detalhada && this.paisDo(p.mandanteId) !== 'BRA' && this.paisDo(p.visitanteId) !== 'BRA';
    if (rapido) {
      this.aplicarResultado(
        p,
        simularRapido(m, v, derivarSemente(this.estado.semente, p.id), false, this.condicoesDe(p)),
        m,
        v,
        false,
      );
      return;
    }
    const arb = this.arbitroDe(p);
    p.arbitro = arb.nome;
    const r = simularPartida({
      mandante: m,
      visitante: v,
      semente: derivarSemente(this.estado.semente, p.id),
      registrarEventos: detalhada,
      rigorArbitro: arb.rigor,
      condicoes: this.condicoesDe(p),
    });
    this.aplicarResultado(p, r, m, v, detalhada);
  }

  private fecharDia(lista: Partida[]) {
    this.copas.aposJogos(lista);
    this.copas.verificarGatilhos();
    const gid = this.estado.gestor.clubeId;
    const minha = lista.find((p) => p.mandanteId === gid || p.visitanteId === gid);
    if (minha) {
      this.rodizioHoje = 'completo';
      this.conquistas.aposJogo(minha);
      this.vivencia.aposJogo(minha);
      this.vidaDoClube.aposJogo(minha);
      this.metas.verificar();
    }
  }

  private aplicarResultado(
    p: Partida,
    r: ResultadoPartida,
    m: TimeEntrada,
    v: TimeEntrada,
    detalhada: boolean,
  ) {
    const meuTime = [m, v].find((t) => t.clubeId === this.estado.gestor.clubeId);
    if (meuTime) {
      const vagas = vagasDaTatica(meuTime.tatica);
      this.treino.aposJogo(
        new Map(
          meuTime.titulares.map((t) => [t.jogador.id, vagas[t.vaga]?.pos ?? t.jogador.posicao]),
        ),
        new Map(r.participacoes.map((x) => [x.jogadorId, x.nota])),
      );
    }
    const e = this.estado;
    p.jogada = true;
    p.placar = r.placar;
    p.gols = r.gols;
    p.estat = r.estat;
    if (detalhada) {
      p.notas = Object.fromEntries(r.participacoes.map((x) => [x.jogadorId, x.nota]));
      p.escalacoes = [m.titulares.map((t) => t.jogador.id), v.titulares.map((t) => t.jogador.id)];
      p.eventos = r.eventos;
      const { mentalidade, pressao, linha, ritmo } = (p.mandanteId === e.gestor.clubeId ? m : v)
        .tatica;
      p.taticaGestor = { mentalidade, pressao, linha, ritmo };
    }
    const jogaram = new Set(r.participacoes.map((x) => x.jogadorId));
    for (const clubeId of [p.mandanteId, p.visitanteId]) {
      for (const j of this.elenco(clubeId))
        if (j.suspensoJogos > 0 && !jogaram.has(j.id)) j.suspensoJogos--;
    }
    for (const x of r.participacoes) {
      const j = e.jogadores[x.jogadorId];
      if (!j) continue;
      if (x.minutos > 0) j.temporada.jogos++;
      j.temporada.minutos += x.minutos;
      j.temporada.gols += x.gols;
      j.temporada.assistencias += x.assistencias;
      j.temporada.notaSoma += x.nota;
      j.condicao = x.condicaoFinal;
      this.treino.jogou(j, x.minutos);
      if (x.amarelos > 0 && !x.vermelho) {
        j.temporada.amarelos += 1;
        if (j.temporada.amarelos % 3 === 0) j.suspensoJogos += 1;
      }
      if (x.vermelho) {
        j.temporada.vermelhos++;
        j.suspensoJogos += 1;
      }
      if (x.lesionado) this.lesionar(j);
      else if (x.minutos > 0) this.talvezLesaoPorDesgaste(j, x.minutos);
      const venceu = (x.lado === 0 ? 1 : -1) * Math.sign(r.placar[0] - r.placar[1]);
      j.moral = clamp(j.moral + venceu * 3 + (x.nota - 6.5) * 2, 0, 100);
    }
    const mand = this.clube(p.mandanteId);
    const vis = this.clube(p.visitanteId);
    const demanda =
      mand.torcida *
      1000 *
      0.0065 *
      (0.7 + mand.reputacao / 200) *
      (1 + vis.reputacao / 300) *
      Math.sqrt(30 / mand.precoIngresso);
    const publico = Math.round(
      Math.min(
        this.vidaDoClube.lugares(mand),
        demanda * this.vidaDoClube.publicoDe(p) * this.rng.range(0.8, 1.15),
      ),
    );
    p.publico = publico;
    this.lancar(
      mand,
      'Bilheteria',
      Math.round(publico * mand.precoIngresso * this.multReceita(mand)),
    );
    const gid = e.gestor.clubeId;
    if (gid && (p.mandanteId === gid || p.visitanteId === gid)) this.avaliarGestorAposJogo(p);
  }

  /** Depois do jogo: cansaço e sequência de partidas podem causar lesões leves. Volta antecipada pode ter recaída. */
  private talvezLesaoPorDesgaste(j: Jogador, minutos: number) {
    const d = RL.desgaste;
    const hoje = this.estado.dia;
    j.ultimosJogos = [...(j.ultimosJogos ?? []).filter((x) => hoje - x < d.janelaDias), hoje].slice(
      -4,
    );
    if (j.riscoRecaida) {
      j.riscoRecaida = false;
      if (this.rng.chance(RL.voltaAntecipada.chanceRecaida)) {
        this.lesionar(j, true, 'Recaída');
        return;
      }
    }
    const naJanela = j.ultimosJogos.length;
    let chance =
      d.chanceBase *
      d.multPorJogoNaJanela[Math.min(naJanela, d.multPorJogoNaJanela.length - 1)] *
      (minutos / 90);
    if (j.condicao < d.condicaoLimite)
      chance *= 1 + (d.condicaoLimite - j.condicao) * d.multPorPontoAbaixoDoLimite;
    if (this.idade(j) >= 31) chance *= d.multIdade31;
    chance *= 0.6 + j.ocultos.propensaoLesao / 125;
    if (this.rng.chance(chance)) this.lesionar(j, true);
  }

  /** Lesão que veio de fora do clube (seleção). */
  machucar(j: Jogador) {
    this.lesionar(j);
  }
  geralDe(j: Jogador, pos?: Posicao): number {
    return Math.round(overall(j, pos));
  }

  private lesionar(j: Jogador, desgaste = false, prefixo = '') {
    const lista = desgaste ? RL.desgaste.tipos : this.pacote.lesoes;
    const l = this.rng.weighted(
      lista,
      (x) => x.peso * (!desgaste && x.max >= 40 ? RL.pesoGraves : 1),
    );
    j.lesaoTratada = false;
    j.riscoRecaida = false;
    const modo =
      j.clubeId === this.estado.gestor.clubeId
        ? this.estado.modo.multLesoes *
          (1 - this.vivencia.talento('preparador') * 0.08) *
          (1 - this.comissao.ganho('medico'))
        : 1;
    const dias = Math.max(
      1,
      Math.round(this.rng.range(l.min, l.max) * (0.8 + j.ocultos.propensaoLesao / 250) * modo),
    );
    j.lesaoDias = dias;
    j.lesaoNome = prefixo ? `${prefixo}: ${l.nome.toLowerCase()}` : l.nome;
    if (j.clubeId === this.estado.gestor.clubeId) {
      const dica =
        dias >= RL.tratamento.minimoDias
          ? '\nNa ficha do jogador dá para pedir tratamento intensivo ao departamento médico.'
          : '';
      this.mensagem(
        'comissao',
        `Lesão: ${j.apelido}`,
        `${j.nome} sofreu ${j.lesaoNome.toLowerCase()}${desgaste && !prefixo ? ' (desgaste físico)' : ''} e deve ficar fora por cerca de ${dias} dias.${dica}`,
        dias >= 14,
      );
    }
  }

  // departamento médico
  /** Custo e dias que o tratamento intensivo economizaria (ou o motivo de não poder). */
  avaliarTratamento(j: Jogador): { pode: boolean; custo: number; dias: number; motivo: string } {
    const t = RL.tratamento;
    const custo =
      Math.round(
        clamp((j.contrato?.salario ?? 0) * t.custoPorSalario, t.custoMinimo, t.custoMaximo) / 1000,
      ) * 1000;
    const dias = Math.max(1, Math.min(t.maxDiasReduzidos, Math.round(j.lesaoDias * t.reducao)));
    if (j.clubeId !== this.estado.gestor.clubeId)
      return { pode: false, custo, dias, motivo: 'Só para jogadores do seu clube.' };
    if (j.lesaoDias < t.minimoDias)
      return { pode: false, custo, dias, motivo: 'Lesão curta demais para tratamento intensivo.' };
    if (j.lesaoTratada)
      return { pode: false, custo, dias, motivo: 'Já está em tratamento intensivo.' };
    return { pode: true, custo, dias, motivo: '' };
  }

  tratarLesao(jogadorId: string): { ok: boolean; motivo: string } {
    const j = this.estado.jogadores[jogadorId];
    if (!j) return { ok: false, motivo: 'Jogador não encontrado.' };
    const a = this.avaliarTratamento(j);
    if (!a.pode) return { ok: false, motivo: a.motivo };
    this.lancar(this.clube(j.clubeId!), 'Departamento médico', -a.custo);
    j.lesaoDias -= a.dias;
    j.lesaoTratada = true;
    return {
      ok: true,
      motivo: `Tratamento intensivo iniciado: ${a.dias} dia(s) a menos. Previsão de volta em ${j.lesaoDias} dia(s).`,
    };
  }

  /** Liberar antes da alta (poucos dias restantes): volta cansado e com risco de recaída. */
  podeVoltarAntes(j: Jogador): boolean {
    return (
      j.clubeId === this.estado.gestor.clubeId &&
      j.lesaoDias > 0 &&
      j.lesaoDias <= RL.voltaAntecipada.maxDiasRestantes
    );
  }

  voltarAntes(jogadorId: string): { ok: boolean; motivo: string } {
    const j = this.estado.jogadores[jogadorId];
    if (!j || !this.podeVoltarAntes(j))
      return { ok: false, motivo: 'Só dá para liberar quem está a poucos dias da alta.' };
    j.lesaoDias = 0;
    j.lesaoNome = null;
    j.condicao = Math.min(j.condicao, RL.voltaAntecipada.condicao);
    j.riscoRecaida = true;
    return {
      ok: true,
      motivo: `${j.apelido} liberado. Volta sem ritmo e com ${Math.round(RL.voltaAntecipada.chanceRecaida * 100)}% de risco de recaída no próximo jogo.`,
    };
  }

  /** Jogadores do clube com risco alto de lesão por desgaste (para o painel). */
  emRiscoDeDesgaste(clubeId: string): Jogador[] {
    const hoje = this.estado.dia;
    return this.elenco(clubeId).filter(
      (j) =>
        j.lesaoDias <= 0 &&
        j.condicao < RL.desgaste.condicaoLimite &&
        (j.ultimosJogos ?? []).filter((x) => hoje - x < RL.desgaste.janelaDias).length >= 2,
    );
  }

  private avaliarGestorAposJogo(p: Partida) {
    const g = this.estado.gestor;
    const gid = g.clubeId!;
    const emCasa = p.mandanteId === gid;
    const [gm, gv] = p.placar!;
    const meus = emCasa ? gm : gv;
    const deles = emCasa ? gv : gm;
    const pontos = meus > deles ? 3 : meus === deles ? 1 : 0;
    const adv = this.clube(emCasa ? p.visitanteId : p.mandanteId);
    const esperado = pontosEsperados(this.clube(gid).reputacao, adv.reputacao, emCasa);
    this.mudarConfianca(variacaoConfiancaPartida(pontos, esperado));
    if (p.rodada >= 8 && g.objetivo && p.competicaoId === this.clube(gid).divisaoId) {
      const pos = this.posicaoNaTabela(gid),
        teto = this.diretoria.cobranca === 'cobra' ? tetoConfianca(pos, g.objetivo) : 100,
        d = variacaoConfiancaTabela(pos, g.objetivo);
      if (d > 0 || this.diretoria.cobranca === 'cobra') this.mudarConfianca(d);
      if (g.confianca > teto) g.confianca = Math.max(teto, g.confianca - 4);
    }
    const ultimos = this.partidasDoClube(gid)
      .filter((x) => x.jogada)
      .slice(-3);
    const derrotas = ultimos.filter((x) =>
      x.mandanteId === gid ? x.placar![0] < x.placar![1] : x.placar![1] < x.placar![0],
    ).length;
    if (derrotas === 3 && g.confianca < 55 && this.estado.dia - (g.avisos?.crise ?? -999) > 40) {
      (g.avisos ??= {}).crise = this.estado.dia;
      this.diretoria.talvezCriar('crise');
    }
    if (p.competicaoId === this.clube(gid).divisaoId && (p.rodada === 6 || p.rodada === 22))
      this.diretoria.talvezCriar('temporada');
    if (
      this.estado.modo.limiteDemissaoJogo > 0 &&
      g.confianca <= this.estado.modo.limiteDemissaoJogo
    )
      this.demitirGestor('A sequência de resultados ruins esgotou a paciência da diretoria.');
  }

  /** Aplica uma variação de confiança, ajustada pelo modo de jogo. */
  mudarConfianca(delta: number) {
    const m = this.estado.modo;
    const g = this.estado.gestor;
    g.confianca = clamp(
      g.confianca + delta * (delta < 0 ? m.multPerdaConfianca : m.multGanhoConfianca),
      0,
      100,
    );
  }

  private demitirGestor(motivo: string) {
    const g = this.estado.gestor;
    const antigo = g.clubeId;
    if (!antigo) return;
    const clube = this.clube(antigo);
    g.demissoes++;
    g.reputacao = clamp(g.reputacao - 4, 1, 100);
    g.clubeId = null;
    g.objetivo = null;
    this.mensagem(
      'diretoria',
      `Demitido do ${clube.nome}`,
      `${motivo}\nVocê não é mais o gestor do clube. Avalie as propostas de emprego.`,
      true,
    );
    this.gerarOfertas(antigo);
  }

  gerarOfertas(excluir: string | null) {
    const g = this.estado.gestor;
    const cands = Object.values(this.estado.clubes)
      .filter((c) => c.id !== excluir && clubeAceitaGestor(c, g.reputacao))
      .sort((a, b) => b.reputacao - a.reputacao);
    const escolhidos = this.rng
      .shuffle(cands.slice(0, Math.max(6, Math.floor(cands.length / 2))))
      .slice(0, 3);
    if (escolhidos.length < 3) {
      const menores = Object.values(this.estado.clubes)
        .filter((c) => c.id !== excluir)
        .sort((a, b) => a.reputacao - b.reputacao);
      for (const c of menores) {
        if (escolhidos.length >= 3) break;
        if (!escolhidos.includes(c)) escolhidos.push(c);
      }
    }
    g.ofertas = escolhidos.map((c) => c.id);
  }

  // temporada
  private encerrarTemporada() {
    const e = this.estado;
    const resumo = {
      temporada: e.temporada,
      campeoes: {} as Record<string, string>,
      tabelasFinais: {} as Record<string, string[]>,
      acessos: [] as string[],
      rebaixados: [] as string[],
      artilheiros: {} as EstadoJogo['historico'][number]['artilheiros'],
    };
    for (const comp of this.ligas()) {
      const tab = this.tabela(comp.id);
      resumo.tabelasFinais[comp.id] = tab.map((l) => l.clubeId);
      tab.forEach((l, i) =>
        this.lancar(this.clube(l.clubeId), 'Premiação', comp.premioPorPosicao[i] ?? 0),
      );
      if (comp.grupo) continue;
      resumo.campeoes[comp.id] = tab[0].clubeId;
      if (comp.acesso)
        resumo.acessos.push(...tab.slice(0, comp.acesso.vagas).map((l) => l.clubeId));
      if (comp.rebaixamento)
        resumo.rebaixados.push(...tab.slice(-comp.rebaixamento.vagas).map((l) => l.clubeId));
      const artilheiro = this.elencoDaCompeticao(comp.id).sort(
        (a, b) => b.temporada.gols - a.temporada.gols,
      )[0];
      if (artilheiro)
        resumo.artilheiros[comp.id] = {
          jogadorId: artilheiro.id,
          nome: artilheiro.nome,
          clubeId: artilheiro.clubeId,
          gols: artilheiro.temporada.gols,
        };
      (resumo as ResumoTemporada).premios = {
        ...((resumo as ResumoTemporada).premios ?? {}),
        [comp.id]: this.conquistas.premios(comp.id, this.elencoDaCompeticao(comp.id)),
      };
    }
    for (const copa of Object.values(e.copas ?? {}))
      if (copa.campeao) resumo.campeoes[copa.id] = copa.campeao;
    for (const a of this.copas.acessosPorCopa())
      if (!resumo.acessos.includes(a.clubeId)) resumo.acessos.push(a.clubeId);
    this.seletiva.definir();
    if (e.seletiva?.temporada === e.temporada) {
      resumo.acessos.push(...e.seletiva.sobem);
      resumo.rebaixados.push(...e.seletiva.caem);
    }
    e.historico.push(resumo);
    this.definirVagasContinentais(resumo);
    this.definirVagasCopaBrasil();
    e.calendario.temporadaEncerrada = true;

    const g = e.gestor;
    const gid = g.clubeId;
    if (!gid || !g.objetivo) return;
    const comp = this.competicaoDoClube(gid);
    const pos = this.posicaoNaTabela(gid);
    const linha = this.tabela(comp.id)[pos - 1];
    g.historico.push({
      temporada: e.temporada,
      clubeId: gid,
      competicaoId: comp.id,
      posicao: pos,
      objetivo: g.objetivo.posicaoMaxima,
      jogos: linha.jogos,
      vitorias: linha.vitorias,
      empates: linha.empates,
      derrotas: linha.derrotas,
    });
    if (pos === 1 && !comp.grupo)
      g.titulos.push({ temporada: e.temporada, competicaoId: comp.id, clubeId: gid });
    const av = avaliacaoFinal(pos, g.objetivo);
    if (av.delta > 0 || this.diretoria.cobranca === 'cobra') this.mudarConfianca(av.delta);
    this.metas.encerrar(pos);
    const ganhoRep =
      (g.objetivo.posicaoMaxima - pos) * 0.8 +
      (pos === 1 ? 6 : 0) +
      (resumo.acessos.includes(gid) ? 4 : 0) +
      (this.clube(gid).reputacao - g.reputacao) * 0.05;
    g.reputacao = clamp(Math.round(g.reputacao + ganhoRep), 1, 100);
    const textoCampeao = pos === 1 ? `🏆 CAMPEÃO da ${comp.nomeCurto}!\n` : '';
    const subiu = resumo.acessos.includes(gid) ? 'O clube conquistou o ACESSO!\n' : '';
    const caiu = resumo.rebaixados.includes(gid) ? 'O clube foi REBAIXADO.\n' : '';
    this.conquistas.fimTemporada(resumo as ResumoTemporada);
    const pr = (resumo as ResumoTemporada).premios?.[comp.id];
    if (pr) {
      const linha = (rot: string, x?: { nome: string; clubeId: string | null; valor: string }) =>
        x
          ? `${rot}: ${x.nome} (${x.clubeId ? this.clube(x.clubeId).nomeCurto : 'sem clube'}) — ${x.valor}`
          : '';
      this.mensagem(
        'imprensa',
        `Prêmios da ${comp.nomeCurto} ${e.temporada}`,
        [
          linha('Craque do campeonato', pr.craque),
          linha('Artilheiro', pr.artilheiro),
          linha('Garçom', pr.garcom),
          linha('Revelação', pr.revelacao),
          linha('Melhor goleiro', pr.goleiro),
          '',
          `Seleção: ${pr.selecao.map((s) => s.nome).join(', ')}`,
        ]
          .filter((x, i) => x || i === 5)
          .join('\n'),
        false,
      );
    }
    this.mensagem(
      'diretoria',
      `Fim da temporada ${e.temporada}`,
      `${textoCampeao}${subiu}${caiu}Posição final: ${pos}º na ${comp.nomeCurto}. Objetivo: ${g.objetivo.texto}.\n${av.texto}`,
      true,
    );
    if (g.confianca < this.estado.modo.limiteDemissaoFim)
      this.demitirGestor('A diretoria decidiu não seguir com o trabalho para a próxima temporada.');
  }

  private elencoDaCompeticao(compId: string): Jogador[] {
    const clubes = new Set(this.estado.competicoes[compId].clubes);
    return Object.values(this.estado.jogadores).filter((j) => j.clubeId && clubes.has(j.clubeId));
  }

  private iniciarNovaTemporada() {
    const e = this.estado;
    const resumo = e.historico[e.historico.length - 1];
    for (const comp of this.ligas()) {
      const tab = resumo.tabelasFinais[comp.id];
      if (comp.rebaixamento && e.competicoes[comp.rebaixamento.para])
        for (const id of tab.slice(-comp.rebaixamento.vagas))
          this.moverClube(id, comp.id, comp.rebaixamento.para);
      if (comp.acesso)
        for (const id of tab.slice(0, comp.acesso.vagas))
          this.moverClube(id, comp.id, comp.acesso.para);
    }
    const sobem = this.copas.acessosPorCopa();
    const caem = this.ligas()
      .filter((c) => c.rebaixamento && !e.competicoes[c.rebaixamento.para])
      .flatMap((c) =>
        resumo.tabelasFinais[c.id].slice(-c.rebaixamento!.vagas).map((id) => ({ id, de: c.id })),
      );
    const vagasGrupo: string[] = [];
    for (const s of sobem) {
      vagasGrupo.push(s.de);
      this.moverClube(s.clubeId, s.de, s.para);
    }
    for (const c of caem) {
      const grupos = Object.values(e.competicoes).filter((x) => x.grupo?.de === 'serie-d');
      const destino =
        vagasGrupo.shift() ?? grupos.sort((a, b) => a.clubes.length - b.clubes.length)[0]?.id;
      if (destino) this.moverClube(c.id, c.de, destino);
    }
    this.seletiva.virar();
    for (const clube of Object.values(e.clubes)) {
      if (clube.financas.saldo >= 0) continue;
      const deficit = -clube.financas.saldo;
      this.renegociar(clube, 'Rombo da temporada refinanciado');
      if (clube.id === e.gestor.clubeId)
        this.mensagem(
          'diretoria',
          'Caixa refinanciado',
          `O clube fechou a temporada com ${dinheiro(deficit)} no vermelho. O rombo virou dívida parcelada e a nova temporada começa com caixa positivo. Pague as parcelas para a dívida não crescer.`,
          true,
        );
    }
    for (const comp of this.ligas()) {
      resumo.tabelasFinais[comp.id].forEach((id, i) => {
        const c = this.clube(id);
        const n = resumo.tabelasFinais[comp.id].length;
        let delta = ((n / 2 - i) / n) * 3;
        if (i === 0) delta += 3;
        if (resumo.acessos.includes(id)) delta += 3;
        if (resumo.rebaixados.includes(id)) delta -= 4;
        c.reputacao = clamp(Math.round(c.reputacao + delta + this.rng.normal(0, 0.8)), 10, 99);
      });
    }
    e.temporada++;
    for (const j of Object.values(e.jogadores)) {
      if (j.temporada.jogos > 0)
        j.historico.push({
          temporada: e.temporada - 1,
          clubeId: j.clubeId,
          ...j.temporada,
          geral: Math.round(overall(j)),
        });
      j.temporada = estatVazia();
      j.minutosRef = 0;
      j.jogosRef = 0;
      j.notaRef = 0;
      j.golsRef = 0;
      j.ovrTemporada = Math.round(overall(j));
      j.suspensoJogos = 0;
    }
    this.negocios.devolverTodos();
    this.pre.virada();
    for (const clube of Object.values(e.clubes)) {
      const elenco = this.elenco(clube.id);
      const ovrs = elenco.map((j) => overall(j)).sort((a, b) => a - b);
      const mediana = ovrs[Math.floor(ovrs.length / 2)] ?? 50;
      for (const j of elenco) {
        if (!j.contrato || j.contrato.fim >= e.temporada) continue;
        const ehDoGestor = clube.id === e.gestor.clubeId;
        const renova =
          !ehDoGestor && this.idade(j) < 33 && overall(j) >= mediana - 4 && this.rng.chance(0.75);
        if (renova) {
          j.contrato = {
            salario: salarioPorOverall(overall(j), this.idade(j)),
            fim: e.temporada + this.rng.int(1, 3),
          };
        } else {
          j.clubeId = null;
          j.contrato = null;
          if (ehDoGestor)
            this.mensagem(
              'jogador',
              `${j.apelido} deixou o clube`,
              `${j.nome} terminou o contrato e saiu sem custo.`,
              false,
              j.id,
            );
        }
      }
    }
    this.invalidarElencos();
    for (const j of Object.values(e.jogadores)) {
      const p = chanceAposentadoria(j, this.idade(j), j.clubeId === null);
      if (p > 0 && this.rng.chance(p)) {
        const totalJogos = j.historico.reduce((s, h) => s + h.jogos, 0);
        const totalGols = j.historico.reduce((s, h) => s + h.gols, 0);
        e.aposentados.push({
          id: j.id,
          nome: j.nome,
          temporada: e.temporada - 1,
          idade: this.idade(j),
          jogos: totalJogos,
          gols: totalGols,
        });
        if (j.clubeId === e.gestor.clubeId)
          this.mensagem(
            'jogador',
            `${j.apelido} se aposenta`,
            `${j.nome} anunciou a aposentadoria aos ${this.idade(j)} anos.`,
            false,
            j.id,
          );
        delete e.jogadores[j.id];
        this.invalidarElencos();
      }
    }
    const ctx = this.ctx();
    for (const clube of Object.values(e.clubes)) {
      const qtd = this.rng.int(1, 3);
      for (let i = 0; i < qtd; i++) {
        const [pos] = this.rng.weighted(COMPOSICAO_ELENCO, ([, n]) => n);
        const idadeJ = this.rng.int(16, 18);
        const alvo =
          NG.base + clube.nivelBase * NG.porNivel + this.rng.normal(0, 6) + (idadeJ - 16) * 3;
        const joia = this.rng.chance(0.025) ? 14 : 0;
        const j = gerarJogador(ctx, {
          posicao: pos as Posicao,
          alvo,
          idade: idadeJ,
          clubeId: clube.id,
          nacionalidade: this.nacaoDoClube(clube.id),
          anosContrato: 3,
          bonusPotencial: (clube.nivelBase - 50) / 6 + joia + NG.bonusPotencial,
        });
        j.contrato = {
          salario: Math.round((salarioPorOverall(alvo, idadeJ) * 0.5) / 500) * 500 + 1500,
          fim: e.temporada + 2,
        };
        if (clube.id === e.gestor.clubeId) {
          (e.base ??= []).push(j);
          this.mensagem(
            'comissao',
            `Nova geração na base: ${j.apelido}`,
            `${j.nome} (${j.posicao}, ${idadeJ} anos) chegou às categorias de base. Potencial estimado: ${j.potEstimado[0]}–${j.potEstimado[1]}. Veja em Categorias de base se vale promover.`,
            false,
          );
          continue;
        }
        e.jogadores[j.id] = j;
        this.invalidarElencos();
      }
    }
    if (e.gestor.clubeId) {
      const velhos = this.base().filter((j) => this.idade(j) >= 19);
      if (velhos.length) {
        e.base = (e.base ?? []).filter((j) => !velhos.includes(j));
        this.mensagem(
          'comissao',
          'Garotos liberados da base',
          `Passaram da idade das categorias de base sem ser promovidos e foram liberados:\n${velhos.map((j) => `• ${j.nome} (${j.posicao})`).join('\n')}`,
          false,
        );
      }
    }
    if (e.gestor.clubeId) {
      const cid = e.gestor.clubeId;
      const clube = this.clube(cid);
      const subidos: string[] = [];
      for (const j of [...this.base()].sort((a, b) => overall(b) - overall(a))) {
        if (this.elenco(cid).length >= 18) break;
        if (this.promoverDaBase(j.id).ok) subidos.push(`${j.apelido} (${j.posicao}, da base)`);
      }
      while (this.elenco(cid).length < 18) {
        const tem = (p: string) => this.elenco(cid).filter((x) => x.posicao === p).length;
        const [pos] = COMPOSICAO_ELENCO.map(
          ([p, n]) => [p, n - tem(p as string)] as [string, number],
        ).sort((x, y) => y[1] - x[1])[0];
        const j = gerarJogador(ctx, {
          posicao: pos as Posicao,
          alvo: 34 + clube.nivelBase * 0.25,
          idade: this.rng.int(17, 19),
          clubeId: cid,
          nacionalidade: this.nacaoDoClube(cid),
          anosContrato: 2,
          bonusPotencial: (clube.nivelBase - 50) / 6,
        });
        j.contrato = { salario: 3000, fim: e.temporada + 1 };
        e.jogadores[j.id] = j;
        this.invalidarElencos();
        subidos.push(`${j.nome} (${j.posicao})`);
      }
      if (subidos.length)
        this.mensagem(
          'comissao',
          'Garotos da base promovidos',
          `O elenco estava curto demais para a temporada. A comissão subiu da base:\n${subidos.map((s) => '• ' + s).join('\n')}\nVale reforçar o grupo no mercado.`,
          true,
        );
    }
    const faltam = Math.floor(LIVRES_ALVO / 2) - this.livres().length;
    if (faltam > 0) for (const j of gerarLivres(ctx, faltam)) e.jogadores[j.id] = j;
    this.invalidarElencos();
    for (const clube of Object.values(e.clubes)) {
      this.iniciarFinancas(clube, false);
    }
    for (const clube of Object.values(e.clubes))
      if (clube.id !== e.gestor.clubeId) this.mercadoIA(clube);
    this.invalidarElencos();
    this.completarElencosIA();
    for (const j of Object.values(e.jogadores))
      j.potEstimado = estimarPotencial(this.rng, j, e.temporada, e.modo.larguraOlheiro);
    this.gerarCalendario();
    const g = e.gestor;
    if (g.clubeId) {
      g.objetivo = this.objetivoPara(g.clubeId);
      this.metas.definir();
      g.confianca = clamp(Math.max(g.confianca, 45), 0, 100);
      const c = this.clube(g.clubeId);
      this.diretoria.talvezCriar('temporada');
      this.mensagem(
        'diretoria',
        `Temporada ${e.temporada}`,
        `${g.objetivo.motivo ? `${g.objetivo.motivo}\n` : ''}Objetivo: ${g.objetivo.texto}.\n${this.metas
          .lista()
          .slice(1)
          .map((m) => `• ${m.titulo}: ${m.texto}`)
          .join(
            '\n',
          )}\nDivisão: ${this.competicaoDoClube(c.id).nome}.\nLimite de folha: ${dinheiro(c.financas.limiteFolha)}/mês. Verba para contratações: ${dinheiro(this.orcamento().verba)}. Saldo: ${dinheiro(c.financas.saldo)}.\nComo diretor, você pode redefinir a verba e o limite da folha em Finanças.`,
        true,
      );
    }
  }

  moverClube(id: string, de: string, para: string) {
    const e = this.estado;
    e.competicoes[de].clubes = e.competicoes[de].clubes.filter((c) => c !== id);
    e.competicoes[para].clubes.push(id);
    e.clubes[id].divisaoId = para;
  }

  /** IA simples por regras (cap. 19): completa posições carentes com livres que cabem na folha; libera excedentes. */
  private _nacoes: Map<string, string> | null = null;
  private nacaoDoClube(id: string): string | undefined {
    this._nacoes ??= new Map(
      (this.pacote.clubesReais ?? [])
        .filter((c) => c.nacionalidade)
        .map((c) => [this.estado.competicoes[c.competicao]?.pais ?? 'BRA', c.nacionalidade!]),
    );
    return this._nacoes.get(this.paisDo(id));
  }

  /** Clube da IA que perdeu gente demais sobe garotos da base nas posições mais carentes, para nunca jogar com elenco curto. */
  private completarElencosIA() {
    const conta = new Map<string, number>();
    for (const j of Object.values(this.estado.jogadores))
      if (j.clubeId) conta.set(j.clubeId, (conta.get(j.clubeId) ?? 0) + 1);
    for (const clube of Object.values(this.estado.clubes)) {
      if (clube.id === this.estado.gestor.clubeId) continue;
      for (let n = conta.get(clube.id) ?? 0; n < regrasMercado.minElenco + 2; n++) {
        const tem = (p: string) => this.elenco(clube.id).filter((x) => x.posicao === p).length;
        const [pos] = COMPOSICAO_ELENCO.map(
          ([p, q]) => [p, q - tem(p as string)] as [string, number],
        ).sort((x, y) => y[1] - x[1])[0];
        const idade = this.rng.int(18, 21),
          alvo = Math.max(34, clube.nivelBase - 12),
          j = gerarJogador(this.ctx(), {
            posicao: pos as Posicao,
            alvo,
            idade,
            clubeId: clube.id,
            nacionalidade: this.nacaoDoClube(clube.id),
            anosContrato: 3,
          });
        this.estado.jogadores[j.id] = j;
        this.invalidarElencos();
      }
    }
  }

  private mercadoIA(clube: Clube) {
    let elenco = this.elenco(clube.id);
    const comp = this.estado.competicoes[clube.divisaoId];
    const receita = receitaMensalBase(clube, comp);
    const ordenados = elenco.map((j) => overall(j)).sort((a, b) => a - b);
    const mediana = ordenados[Math.floor(ordenados.length / 2)] ?? 50;
    for (const j of elenco) {
      if (
        this.idade(j) >= 20 &&
        this.idade(j) <= 23 &&
        overall(j) < mediana - 12 &&
        this.rng.chance(0.6)
      ) {
        this.mover(j, null);
        j.contrato = null;
      }
    }
    if (clube.financas.saldo > receita * 14) {
      const investimento = Math.round(clube.financas.saldo * 0.25);
      this.lancar(clube, 'Investimento em estrutura', -investimento);
      clube.nivelTreino = clamp(clube.nivelTreino + 2, 1, 95);
      clube.nivelBase = clamp(clube.nivelBase + 2, 1, 95);
    }
    if (clube.financas.saldo > 0)
      clube.financas.limiteFolha =
        Math.round((clube.financas.limiteFolha + clube.financas.saldo / 36) / 1000) * 1000;
    elenco = this.elenco(clube.id);
    for (const [pos, qtd] of COMPOSICAO_ELENCO) {
      const tem = elenco.filter((j) => j.posicao === pos).length;
      for (let k = tem; k < qtd; k++) {
        const folga = clube.financas.limiteFolha - folhaSalarial(elenco);
        const alvo = this.livres()
          .filter((j) => j.posicao === pos)
          .map((j) => ({ j, d: this.demandaSalarial(j, clube) }))
          .filter((x) => x.d <= Math.max(folga, 8000))
          .sort((a, b) => overall(b.j) - overall(a.j))[0];
        if (!alvo) break;
        this.mover(alvo.j, clube.id);
        alvo.j.contrato = { salario: alvo.d, fim: this.estado.temporada + this.rng.int(0, 2) };
        elenco.push(alvo.j);
      }
    }
    if (elenco.length > 32) {
      const sobra = [...elenco]
        .sort((a, b) => overall(a) - overall(b))
        .slice(0, elenco.length - 30);
      for (const j of sobra) {
        this.mover(j, null);
        j.contrato = null;
      }
    }
  }

  // visão do olheiro
  /** O gestor vê os próprios jogadores com exatidão; os demais, com o erro do olheiro definido pelo modo. */
  conheceBem(j: Jogador): boolean {
    return (
      this.estado.modo.neblina <= 0 ||
      (j.clubeId !== null && j.clubeId === this.estado.gestor.clubeId)
    );
  }

  /** Atributo como o gestor enxerga (erro fixo por jogador e temporada, não muda a cada clique). */
  atributoVisto(j: Jogador, atr: keyof Jogador['atr']): number {
    const real = j.atr[atr];
    if (this.conheceBem(j)) return real;
    const h = hashString(`${j.id}:${atr}:${this.estado.temporada}`) / 0xffffffff;
    return clamp(
      Math.round(real + (h * 2 - 1) * ERRO_MAXIMO_NEBLINA * this.estado.modo.neblina),
      1,
      99,
    );
  }

  /** Geral como o gestor enxerga. */
  overallVisto(j: Jogador, pos?: Posicao): number {
    const real = overall(j, pos);
    if (this.conheceBem(j)) return real;
    const h = hashString(`${j.id}:geral:${this.estado.temporada}`) / 0xffffffff;
    return clamp(
      Math.round(real + (h * 2 - 1) * (ERRO_MAXIMO_NEBLINA / 2) * this.estado.modo.neblina),
      1,
      99,
    );
  }

  // mercado do gestor
  /** Salário pedido por um jogador para assinar com o clube. */
  demandaSalarial(j: Jogador, clube: Clube): number {
    const base = salarioPorOverall(overall(j), this.idade(j));
    const interesse = 1 + clamp((overall(j) - 30 - clube.reputacao * 0.6) / 60, -0.2, 0.6);
    const modo = clube.id === this.estado.gestor.clubeId ? this.estado.modo.multSalarioPedido : 1;
    return Math.round((base * interesse * modo) / 500) * 500;
  }

  contratar(
    jogadorId: string,
    salario: number,
    anos: number,
    luvas = salario * 2,
    funcao?: PapelId,
    combinado = false,
  ): ResultadoContratacao {
    const clube = this.clubeDoGestor();
    const j = this.estado.jogadores[jogadorId];
    if (!clube || !j) return { ok: false, motivo: 'Operação inválida.' };
    if (j.clubeId)
      return {
        ok: false,
        motivo:
          'O jogador tem contrato com outro clube (mercado de transferências entra na próxima fase).',
      };
    const elenco = this.elenco(clube.id);
    if (elenco.length >= 34) return { ok: false, motivo: 'Elenco cheio (máximo 34 jogadores).' };
    const av = combinado ? null : this.mercado.avaliarContrato(j, salario, luvas, anos, funcao);
    if (av && !av.ok) return av;
    if (folhaSalarial(elenco) + salario > clube.financas.limiteFolha)
      return {
        ok: false,
        motivo: `A diretoria vetou: a folha passaria do limite de ${dinheiro(clube.financas.limiteFolha)}.`,
      };
    if (clube.financas.saldo - luvas < this.limiteCredito(clube) * 0.5)
      return { ok: false, motivo: `O caixa não comporta luvas de ${dinheiro(luvas)}.` };
    this.mercado.transferir(j, null, clube, 0, { salario, fim: this.estado.temporada + anos - 1 });
    if (funcao) j.promessa = { papel: funcao, desde: this.estado.dia };
    this.lancar(clube, 'Luvas', -luvas);
    this.registrarGastoTransferencia(luvas);
    this.mensagem(
      'sistema',
      `Contratado: ${j.apelido}`,
      `${j.nome} assinou até o fim de ${j.contrato!.fim} por ${dinheiro(salario)}/mês (luvas de ${dinheiro(luvas)}).`,
      false,
    );
    return { ok: true, motivo: 'Contratado!' };
  }

  custoRescisao(j: Jogador): number {
    if (!j.contrato) return 0;
    const meses = Math.max(
      1,
      (j.contrato.fim - this.estado.temporada) * 12 + (12 - partes(this.estado.dia).mes + 1),
    );
    return j.contrato.salario * Math.min(meses, 6);
  }

  dispensar(jogadorId: string): ResultadoContratacao {
    const clube = this.clubeDoGestor();
    const j = this.estado.jogadores[jogadorId];
    if (!clube || !j || j.clubeId !== clube.id) return { ok: false, motivo: 'Operação inválida.' };
    if (this.elenco(clube.id).length <= 16)
      return { ok: false, motivo: 'O elenco ficaria pequeno demais (mínimo 16).' };
    if (j.emprestimo) {
      const dono = j.emprestimo.donoId;
      j.clubeId = dono;
      delete j.emprestimo;
      this.invalidarElencos();
      return { ok: true, motivo: `${j.apelido} voltou ao ${this.clube(dono).nomeCurto}.` };
    }
    const custo = this.custoRescisao(j);
    this.lancar(clube, 'Rescisões', -custo);
    j.clubeId = null;
    this.invalidarElencos();
    j.contrato = null;
    return { ok: true, motivo: `Contrato rescindido. Multa paga: ${dinheiro(custo)}.` };
  }

  demandaRenovacao(j: Jogador): number {
    const clube = this.clube(j.clubeId!);
    // a renovação parte do que ele ganha hoje: pede aumento, não o salário de quem está sendo comprado
    const R = REGRAS_CONTRATO.renova,
      hoje = j.contrato?.salario ?? 0,
      vale = this.demandaSalarial(j, clube) * 1.05,
      idade = this.idade(j),
      velho = idade >= 31;
    if (!hoje) return Math.round(vale / 500) * 500;
    if (vale <= hoje) return Math.round(Math.max(vale, hoje * (velho ? 0.75 : 1)) / 500) * 500;
    const media = j.temporada.jogos >= 5 ? j.temporada.notaSoma / j.temporada.jogos : 0,
      subiu = Math.max(0, this.ganhoGeral(j).temporada);
    const sobe =
      R.base +
      (media >= 7.2 ? R.fase : 0) +
      Math.min(4, subiu) * R.evoluiu +
      clamp((vale / hoje - 1.2) * 0.25, 0, 1) * R.defasado +
      (j.contrato!.fim <= this.estado.temporada ? R.fimDeContrato : 0) +
      (j.pers.ambicao >= 65 ? R.ambicioso : 0) +
      (idade <= 22 && vale > hoje * 1.6 ? R.joia : 0);
    return (
      Math.round(
        Math.min(
          vale,
          hoje * Math.min(sobe, velho ? R.veterano + (media >= 7.2 ? R.fase : 0) : R.teto),
        ) / 500,
      ) * 500
    );
  }

  /** Até que ano vai o contrato renovado por `anos`: soma ao que ainda falta, com um máximo. */
  fimDaRenovacao(j: Jogador, anos: number): number {
    const t = this.estado.temporada,
      base = Math.max(
        j.contrato?.fim ?? 0,
        t - (this.estado.calendario.temporadaEncerrada ? 0 : 1),
      );
    return Math.max(
      j.contrato?.fim ?? 0,
      Math.min(base + anos, t + REGRAS_CONTRATO.renova.anosMaximo),
    );
  }
  renovar(
    jogadorId: string,
    salario: number,
    anos: number,
    multa?: { mult: number; salario: number },
    funcao?: PapelId,
    combinado = false,
  ): ResultadoContratacao {
    const clube = this.clubeDoGestor();
    const j = this.estado.jogadores[jogadorId];
    if (!clube || !j || j.clubeId !== clube.id || !j.contrato)
      return { ok: false, motivo: 'Operação inválida.' };
    if (j.emprestimo)
      return { ok: false, motivo: 'Ele está emprestado: o contrato é com o clube dele.' };
    const demanda =
      Math.round(
        (this.demandaRenovacao(j) * (multa?.salario ?? 1) * (funcao ? papel(funcao).salario : 1)) /
          500,
      ) * 500;
    if (!combinado && salario < demanda * 0.95)
      return {
        ok: false,
        motivo: `${j.apelido} quer pelo menos ${dinheiro(demanda)} por mês nessas condições.`,
      };
    const folhaNova = folhaSalarial(this.elenco(clube.id)) - j.contrato.salario + salario;
    if (folhaNova > clube.financas.limiteFolha)
      return { ok: false, motivo: 'A diretoria vetou: a folha passaria do limite.' };
    j.contrato = { salario, fim: this.fimDaRenovacao(j, anos) };
    if (funcao) j.promessa = { papel: funcao, desde: this.estado.dia };
    if (multa) {
      j.semMulta = multa.mult === 0 || undefined;
      if (multa.mult) j.multa = Math.round((this.mercado.valor(j) * multa.mult) / 10000) * 10000;
      else delete j.multa;
    }
    const am = this.estado.ameacaMulta;
    let extra = '';
    if (am?.jogadorId === j.id && (j.semMulta || this.negocios.multa(j) > am.valor * 1.05)) {
      delete this.estado.ameacaMulta;
      extra = ` O ${this.clube(am.clubeId).nomeCurto} desistiu de levá-lo.`;
    }
    return {
      ok: true,
      motivo: `${j.apelido} renovou até o fim de ${j.contrato.fim}.${j.semMulta ? ' Contrato sem multa.' : j.multa ? ` Multa: ${dinheiro(j.multa)}.` : ''}${extra}`,
    };
  }

  // caixa de entrada
  mensagem(
    tipo: TipoMensagem,
    titulo: string,
    texto: string,
    importante: boolean,
    jogadorId?: string,
  ) {
    const j = jogadorId ? this.estado.jogadores[jogadorId] : null;
    const remetente = j
      ? {
          nome: j.nome,
          cargo: `${j.posicao} · ${this.idade(j)} anos`,
          semente: j.id + j.nome,
          idade: this.idade(j),
          jogadorId: j.id,
          clubeId: j.clubeId ?? undefined,
        }
      : this.diretoria.remetentePara(tipo, titulo);
    this.estado.caixa.push({
      id: this.novoId('m'),
      dia: this.estado.dia,
      tipo,
      titulo,
      texto,
      lida: false,
      importante,
      remetente,
    });
    if (this.estado.caixa.length > 300) this.estado.caixa.splice(0, this.estado.caixa.length - 300);
  }

  // salvar
  serializar(): string {
    this.estado.rng = this.rng.estado();
    return JSON.stringify({ ...this.estado, pacoteId: this.pacote.id });
  }

  /** @param modoPadrao usado em saves anteriores aos modos de jogo */
  static carregar(json: string, pacote: PacoteUniverso, modoPadrao: ModoJogo): Jogo {
    const estado = JSON.parse(json) as EstadoJogo;
    if (estado.versao !== 1) throw new Error(`Versão de save não suportada: ${estado.versao}`);
    if (!estado.modo) estado.modo = { ...modoPadrao };
    for (const [k, v] of Object.entries(MODO_EXTRAS_PADRAO))
      if ((estado.modo as unknown as Record<string, unknown>)[k] === undefined)
        (estado.modo as unknown as Record<string, unknown>)[k] = v;
    atualizarDoPacote(estado, pacote);
    Jogo.arrumarMandos(estado);
    const jogo = new Jogo(estado, pacote),
      meu = jogo.clubeDoGestor();
    if (meu) jogo.diretoria.conferir();
    // carreiras de antes desta regra: fora do modo realista, a dívida histórica do clube some (empréstimos que você pediu continuam)
    if (estado.modo.dividasReais === undefined) {
      estado.modo.dividasReais = estado.modo.id === 'realista';
      if (meu && !estado.modo.dividasReais)
        meu.financas.dividas = (meu.financas.dividas ?? []).filter((d) => d.emprestimo);
    }
    if (estado.calendario.descanso !== 4) {
      jogo.copas.separarDatas();
      estado.calendario.descanso = 4;
    } // calendário de antes da regra dos três dias e da data de seleções livre
    return jogo;
  }

  /** Saves antigos: ligas que ainda não começaram ganham uma tabela com casa e fora alternados. */
  private static arrumarMandos(estado: EstadoJogo) {
    const porComp = new Map<string, Partida[]>();
    for (const p of estado.partidas)
      (porComp.get(p.competicaoId) ?? porComp.set(p.competicaoId, []).get(p.competicaoId)!).push(p);
    for (const [id, ps] of porComp) {
      const comp = estado.competicoes[id];
      if (!comp || comp.continental || ps.some((p) => p.jogada)) continue;
      const mandos = new Map<string, string>();
      for (const p of [...ps].sort((a, b) => a.rodada - b.rodada)) {
        mandos.set(p.mandanteId, (mandos.get(p.mandanteId) ?? '') + 'C');
        mandos.set(p.visitanteId, (mandos.get(p.visitanteId) ?? '') + 'F');
      }
      if (![...mandos.values()].some((s) => /C{5}|F{5}/.test(s))) continue;
      const nova = gerarConfrontos(
        comp.clubes,
        comp.turnos,
        criarRng(derivarSemente(estado.semente, 'mandos', estado.temporada, id)),
      );
      if (nova.flat().length !== ps.length) continue;
      nova.forEach((rod, i) => {
        const vagas = ps.filter((p) => p.rodada === i + 1);
        if (vagas.length === rod.length)
          rod.forEach(([m, v], k) => {
            vagas[k].mandanteId = m;
            vagas[k].visitanteId = v;
          });
      });
    }
  }

  /** Resumo usado na lista de saves. */
  resumoSave(): string {
    const c = this.clubeDoGestor();
    const p = partes(this.estado.dia);
    const prox = c ? this.proximaPartida(c.id) : null,
      adv = prox
        ? this.clube(prox.mandanteId === c!.id ? prox.visitanteId : prox.mandanteId)
        : null;
    return `${this.estado.gestor.nome} — ${c?.nome ?? 'Desempregado'} — ${p.dia} de ${nomeMes(p.mes)} de ${p.ano}${prox && adv ? ` — ${prox.mandanteId === c!.id ? 'contra o' : 'na casa do'} ${adv.nomeCurto}` : ''}`;
  }
}

export function dinheiro(v: number): string {
  const neg = v < 0;
  const a = Math.abs(v);
  const txt =
    a >= 1e6
      ? `R$ ${(a / 1e6)
          .toFixed(a >= 1e8 ? 0 : a >= 1e7 ? 1 : 2)
          .replace(/(\.\d*?)0+$/, '$1')
          .replace(/\.$/, '')
          .replace('.', ',')} mi`
      : a >= 1e3
        ? `R$ ${Math.round(a / 1e3)} mil`
        : `R$ ${Math.round(a)}`;
  return neg ? `-${txt}` : txt;
}

export { overall, overallAtributos };

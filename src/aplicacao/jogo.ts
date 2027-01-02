/**
 * Camada de aplicação: casos de uso da carreira (novo jogo, continuar, jogar, mercado, salvar).
 * Coordena o núcleo; não calcula futebol e não conhece a interface.
 */
import { Patrocinios } from './patrocinios';
import { RankingClubes } from './ranking-clubes';
import { renovarCedo } from './renovacoes';
import { PreTemporadaGestor } from './pre-temporada';
import { porQueNaoGanhou } from './por-que';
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
import { BASE, conselhoDaBase, paisDoGaroto, ritmoDaBase } from './base';
import { Fechamento } from './fechamento';
import { limiteDoBanco } from '../nucleo/tatica/banco';
import { vagasDaTatica } from '../nucleo/tatica/formacoes';
import { temProrrogacao } from '../nucleo/competicoes/prorrogacao';
import { fatorDePenaltis } from '../nucleo/competicoes/penaltis';
import { devePararEm } from './paradas';
import { Suspensoes } from './suspensoes';
import { falaDaPrelecao, opcoesPrelecao, type JogoGrande, type Prelecao } from '../nucleo/motor-partidas/falas';
import { estiloDe } from './comeco';
import { clamp, criarRng, derivarSemente, type Rng, hashString } from '../nucleo/aleatoriedade/rng';
import {
  avaliacaoFinal, clubeAceitaGestor, pontosEsperados, variacaoConfiancaPartida, variacaoConfiancaTabela, tetoConfianca,
} from '../nucleo/administracao/diretoria';
import { ordenarFaseDeLiga } from '../nucleo/competicoes/suico';
import { classificacao, gerarConfrontos, gerarPartidasLiga, type LinhaTabela } from '../nucleo/competicoes/liga';
import regrasMercado from '../../dados/mercado.json';
import continentaisJson from '../../dados/continentais.json';
import mundiaisJson from '../../dados/mundiais.json';

type CopaContinental = { chave: string; /** Dias exatos das rodadas de grupo. */ datas?: { mes: number; dia: number }[]; nome: string; curto: string; confed: string; prioridade: number; campeaoGaranteVaga?: boolean; /** O campeão ganha vaga nesta outra copa no ano seguinte. */ campeaoSobePara?: string; /** Por país, a copa nacional cujo campeão ganha uma das vagas. */ vagasPorCopa?: Record<string, string>; total?: number; faseDeLiga?: { rodadas: number; direto: number; repescagem: number }; vagas: Record<string, number>; diaSemana: number; inicio: { mes: number; dia: number }; fim: { mes: number; dia: number }; premioGrupo: number; premioCampeao: number; fases: { nome: string; data: { mes: number; dia: number }; premio: number }[] };
const CONTINENTAIS = continentaisJson.copas as unknown as CopaContinental[];
const MUNDIAIS = mundiaisJson;
import { crescerNoJogo, ajustarPotencial, aplicarFase, arredondar, chanceAposentadoria, evoluirMensal, recuperarDia } from '../nucleo/desenvolvimento/evolucao';
import { ESCALA_ATUAL } from '../nucleo/entidades/escala';
import { variarElenco } from '../nucleo/gerador/variedade';
import { overall, overallAtributos } from '../nucleo/entidades/overall';
import { ERRO_MAXIMO_NEBLINA, MODO_EXTRAS_PADRAO, type ModoJogo } from '../nucleo/entidades/modo';
import type { AtributoJogo, Clube, Competicao, EstadoJogo, Jogador, Mensagem, OrcamentoTemporada, Partida, Posicao, ResumoTemporada, Tatica, TipoMensagem, PapelId } from '../nucleo/entidades/tipos';
import { verbaTransferencias } from '../nucleo/mercado/valor';
import { estatVazia, estimarPotencial, gerarJogador, idade, nomeAleatorio, salarioPorOverall, type ContextoGerador } from '../nucleo/gerador/jogador';
import { validarPacote, type PacoteUniverso } from '../nucleo/gerador/pacote';
import {
  COMPOSICAO_ELENCO, custoEstruturaMensal, folhaSalarial, gerarClube, gerarElenco, gerarLivres, livresReais, patrocinioMensal, receitaMensalBase, socioMensal,
  clubeReal, elencoReal,
} from '../nucleo/gerador/universo';
import { simularPartida, type ResultadoPartida, type TimeEntrada } from '../nucleo/motor-partidas/motor';
import { simularRapido } from '../nucleo/motor-partidas/rapido';
import { escalar, type Titular } from '../nucleo/tatica/escalacao';
import { diaDe, nomeMes, partes } from '../nucleo/tempo/datas';
import { Mercado } from './transferencias';
import { Diretoria } from './diretoria';
import { Copas, REGRAS_COPAS } from './copas';
import { Conquistas } from './conquistas';
import { PartidaViva } from './partida-viva';
import { Negocios, papel } from './negocios';
import { TecnicoIA, type Rodizio } from './tecnico-ia';
import { Decisao } from './decisao';
import { Metas } from './metas';
import { Memoria } from './memoria';
import { Vivencia } from './vivencia';
import { VidaDoClube } from './clube';
import { Seletiva } from './seletiva';
import { ehSelecao, Selecoes } from './selecoes';
import { CacaTalentos } from './caca-talentos';
import { TorneioDeBase } from './copinha';
import { Projetos } from './projetos';
import { Sucesso } from './sucesso';
import { Regionais, REGIONAIS } from './regionais';
import EVOLUCAO from '../../dados/evolucao.json';
import { objetivoDaTemporada, type Anterior } from '../nucleo/administracao/metas';
import { VidaDaBase } from './base-vida';
import { Contratos } from './contratos';
import { Joias } from './joias';
import { Idolos } from './idolos';
import FEITOS_REGRAS from '../../dados/feitos.json';
import { Premios } from './premios';
import { Olheiros } from './olheiros';
import regrasLesoes from '../../dados/lesoes.json';

const RL = regrasLesoes;

export type Parada =
  | { tipo: 'jogo'; partida: Partida }
  | { tipo: 'mensagem'; mensagens: Mensagem[] }
  /** Último dia da janela: o relógio anda por horas. */
  | { tipo: 'fechamento' }
  | { tipo: 'fimTemporada' }
  | { tipo: 'novaTemporada' }
  | { tipo: 'desempregado' }
  | { tipo: 'falencia'; motivo: string };

export interface ResultadoContratacao { ok: boolean; motivo: string }

export type { Prelecao } from '../nucleo/motor-partidas/falas';

const TEMPORADA_INICIAL = 2027;
const LIVRES_ALVO = 70;
const NG = EVOLUCAO.novaGeracao;

/** Menos do que isto numa posição o clube resolve na hora: dois goleiros e pelo menos um nas outras. */
const minimoDaPosicao = (pos: string) => (pos === 'GOL' ? 2 : 1);

/** Vai até o fim de um caminho em passos. */
function ateOFim<T>(g: Generator<void, T>): T { let r = g.next(); while (!r.done) r = g.next(); return r.value; }

const DESPEDIDA = FEITOS_REGRAS.despedida;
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
  readonly fechamento = new Fechamento(this);
  readonly vivencia = new Vivencia(this);
  readonly memoria = new Memoria(this);
  readonly vidaDoClube = new VidaDoClube(this);
  readonly seletiva = new Seletiva(this);
  readonly regionais = new Regionais(this);
  readonly projetos = new Projetos(this);
  readonly sucesso = new Sucesso(this);
  readonly caca = new CacaTalentos(this);
  readonly copinha = new TorneioDeBase(this);
  readonly treino = new Treino(this);
  readonly pre = new PreContratos(this);
  readonly vestiario = new Vestiario(this);
  readonly gestao = new Gestao(this);
  readonly patrocinios = new Patrocinios(this);
  readonly ranking = new RankingClubes(this);
  readonly preTemporada = new PreTemporadaGestor(this);
  readonly comissao = new Comissao(this);
  readonly selecoes = new Selecoes(this);
  readonly metas = new Metas(this);
  readonly olheiros = new Olheiros(this);
  readonly joias = new Joias(this);
  readonly premios = new Premios(this);
  readonly idolos = new Idolos(this);
  readonly suspensoes = new Suspensoes(this);
  readonly vidaDaBase = new VidaDaBase(this);
  readonly contratos = new Contratos(this);
  readonly tecnico = new TecnicoIA(this);
  readonly decisao = new Decisao(this);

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
      versao: 1, escala: ESCALA_ATUAL, pacoteId: pacote.id, revisaoPacote: pacote.revisao, modo: { ...modo, dinheiroRevisto: true }, semente, rng: semente, dia: diaDe(TEMPORADA_INICIAL, 1, 10), temporada: TEMPORADA_INICIAL, pais: pacote.pais,
      clubes: {}, jogadores: {}, competicoes: {}, partidas: [],
      gestor: { nome: nomeGestor, clubeId: null, reputacao: 35, confianca: 60, objetivo: null, historico: [], titulos: [], demissoes: 0, ofertas: [], feitosContados: true },
      caixa: [], contaPorComp: true, historico: [], proximoId: 0,
      calendario: { fimTemporada: 0, viradaAno: 0, temporadaEncerrada: false },
      aposentados: [],
    };
    const jogo = new Jogo(estado, pacote);
    jogo.gerarUniverso(); atualizarDoPacote(estado, pacote);
    return jogo;
  }

  ctx(): ContextoGerador {
    return { rng: this.rng, pacote: this.pacote, novoId: (p) => this.novoId(p), temporada: this.estado.temporada, larguraOlheiro: this.estado.modo.larguraOlheiro };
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
          for (const j of r.jogadores.length ? elencoReal(ctx, clube, r) : gerarElenco(ctx, clube, r.nacionalidade)) e.jogadores[j.id] = j; this.invalidarElencos();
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
        for (const j of gerarElenco(ctx, clube)) e.jogadores[j.id] = j; this.invalidarElencos();
      }
    }
    for (const j of [...gerarLivres(ctx, LIVRES_ALVO), ...livresReais(ctx, this.pacote.livres ?? [])]) e.jogadores[j.id] = j; this.invalidarElencos();
    for (const clube of Object.values(e.clubes)) variarElenco(this.elenco(clube.id), `${e.semente}:${clube.id}`, e.temporada);
    this.criarEstaduais();
    this.equilibrarCotas();
    for (const clube of Object.values(e.clubes)) this.iniciarFinancas(clube, true);
    for (const clube of Object.values(e.clubes)) this.caixaInicial(clube, dividasReais.find(([c]) => c === clube));
    for (const [clube, divida, receita] of dividasReais) this.criarDividaHistorica(clube, divida, receita);
    if (!e.modo.dividasReais) for (const clube of Object.values(e.clubes)) clube.financas.dividas = []; // sem dívidas antigas para ninguém: todos começam na mesma régua
    for (const j of Object.values(e.jogadores)) j.ovrTemporada = Math.round(overall(j));
    renovarCedo(this, true); e.renovouCedo = e.temporada;
    this.gerarCalendario();
  }

  /**
   * Carreira criada quando o jogo só tinha clubes brasileiros: põe no mundo as ligas de fora que faltam, com os jogos já passados resolvidos,
   * e abre as copas da América do Sul nas quartas-feiras livres se ainda couberem antes das oitavas. Nada do que já existe na carreira muda.
   * Carreira que já tem o mundo recebe só as ligas novas do pacote que não dependem de acesso (a Rússia entrou assim).
   */
  completarMundo(): boolean {
    const e = this.estado, temMundo = Object.values(e.competicoes).some((c) => !c.continental && (c.pais ?? 'BRA') !== 'BRA'), falta = this.pacote.competicoes.filter((r) => (r.pais ?? 'BRA') !== 'BRA' && !e.competicoes[r.id] && this.pacote.clubesReais?.some((c) => c.competicao === r.id) && (!temMundo || (r.nivel === 1 && !r.rebaixamento)));
    // entre o fim da temporada e a virada não entra ninguém: a virada usa as tabelas já fechadas
    if (e.pacoteId !== this.pacote.id || !falta.length || e.calendario.temporadaEncerrada) return false;
    const ctx = { ...this.ctx(), rng: criarRng(derivarSemente(e.semente, 'mundo', ...(temMundo ? falta.map((r) => r.id) : []))) }, chave = (nome: string, ano: number) => `${nome.toLowerCase()}|${ano}`, ja = new Set(Object.values(e.jogadores).map((j) => chave(j.nome, j.anoNascimento)));
    const novos: Clube[] = [], comps: Competicao[] = [];
    for (const regra of falta) {
      const { clubes: _q, reputacao: _r, ...resto } = regra; void _q; void _r; const comp: Competicao = { ...resto, clubes: [] }; e.competicoes[comp.id] = comp; comps.push(comp);
      for (const r of this.pacote.clubesReais!.filter((c) => c.competicao === comp.id)) {
        const clube = clubeReal(ctx, comp, r); e.clubes[clube.id] = clube; comp.clubes.push(clube.id); novos.push(clube);
        for (const j of r.jogadores.length ? elencoReal(ctx, clube, r) : gerarElenco(ctx, clube, r.nacionalidade)) { if (r.jogadores.length && ja.has(chave(j.nome, j.anoNascimento))) continue; j.ovrTemporada = Math.round(overall(j)); e.jogadores[j.id] = j; }
      }
    }
    this.invalidarElencos(); this.equilibrarCotas(comps); for (const c of novos) { this.iniciarFinancas(c, true); this.caixaInicial(c); c.financas.dividas = []; } this.completarElencosIA();
    const ligas = comps.length, datas = temMundo ? [] : this.copasTardias(comps), partidas = comps.flatMap((comp) => gerarPartidasLiga(e.temporada, comp, criarRng(derivarSemente(e.semente, 'calendario', e.temporada, comp.id)), (p) => this.novoId(p), datas.includes(comp) ? [] : this.pausasDa(comp))).filter((p) => Number.isFinite(p.dia));
    for (const p of partidas) if (p.dia <= e.dia) {
      const r = simularRapido(this.entradaTime(p.mandanteId), this.entradaTime(p.visitanteId), derivarSemente(e.semente, p.id)); p.jogada = true; p.placar = r.placar; p.gols = r.gols; this.premios.anotar(p, r.participacoes);
      for (const x of r.participacoes) { const t = e.jogadores[x.jogadorId]?.temporada; if (t) { t.jogos++; t.gols += x.gols; t.assistencias += x.assistencias; } }
    }
    e.partidas = [...e.partidas, ...partidas].sort((a, b) => a.dia - b.dia); e.calendario.fimTemporada = Math.max(e.calendario.fimTemporada, Math.min(e.calendario.viradaAno - 1, Math.max(...partidas.map((p) => p.dia)) + 1)); this.copas.separarDatas();
    if (temMundo) { this.mensagem('sistema', falta.length === 1 ? `Liga nova no jogo: ${falta[0].nome}` : 'Ligas novas no jogo', `Entraram ${falta.map((r) => r.nome).join(', ')}, com ${novos.length} clubes. Os jogadores já aparecem no mercado, e os jogos que passaram já têm resultado.`, false); return true; }
    const naCopa = datas.some((c) => c.clubes.includes(e.gestor.clubeId ?? ''));
    this.mensagem('sistema', 'O mundo do futebol ficou completo', `Esta carreira começou quando só havia clubes brasileiros. Agora entraram ${ligas} ligas de outros países, com ${novos.length} clubes.${datas.length ? ` As copas da América do Sul desta temporada começam agora, com a fase de grupos no meio da semana${naCopa ? ', e o seu clube está nelas' : ''}.` : ' As copas continentais começam na próxima temporada.'} Seu elenco e seus resultados continuam iguais${naCopa ? ', e a cota da fase de grupos já entrou no caixa' : ''}.`, true);
    return true;
  }
  /** Grupos das copas da América do Sul abertos com a temporada em andamento: seis quartas (ou três, em turno único) até cinco dias antes das oitavas. Devolve os grupos criados e os acrescenta à lista. */
  private copasTardias(comps: Competicao[]): Competicao[] {
    const e = this.estado, sul = CONTINENTAIS.filter((c) => c.confed === 'CSUL'), feitos: Competicao[] = [], por = this.distribuirVagas(this.ordemPorPaisAtual(), {});
    for (const d of sul) {
      const f = d.fases[0].data, limite = diaDe(e.temporada, f.mes, f.dia) - 5, livres: number[] = []; for (let dia = e.dia + 6; dia <= limite; dia++) if (partes(dia).semana === (d.diaSemana ?? 3)) livres.push(dia);
      const turnos = livres.length >= 6 ? 2 : livres.length >= 3 ? 1 : 0, ids = (por[d.chave] ?? []).filter((id) => e.clubes[id]); if (!turnos || ids.length < 16) continue;
      // as semanas em que o clube do gestor já joga perto ficam por último na escolha
      const meus = e.partidas.filter((p) => p.mandanteId === e.gestor.clubeId || p.visitanteId === e.gestor.clubeId).map((p) => p.dia), folga = (x: number) => Math.min(3, ...meus.map((m) => Math.abs(m - x))), pausas = this.selecoes.pausas(e.temporada, d.confed), nota = (x: number) => folga(x) - (pausas.some(([a, b]) => x >= a && x <= b) ? 9 : 0);
      const datas = [...livres].sort((a, b) => nota(b) - nota(a) || b - a).slice(0, turnos * 3).sort((a, b) => a - b).map((x) => { const p = partes(x); return { mes: p.mes, dia: p.dia }; }), antes = new Set(Object.keys(e.competicoes));
      this.criarGruposCopa(criarRng(derivarSemente(e.semente, 'continentais', e.temporada, d.chave)), { chave: d.chave, nome: this.nomeCopa(d.chave), curto: this.nomeCopa(d.chave, true), ids, nGrupos: Math.min(8, Math.floor(ids.length / 4)), turnos, inicio: datas[0], fim: datas.at(-1), datas, premioGrupo: d.premioGrupo, premioCampeao: d.premioCampeao, fases: d.fases, gid: e.gestor.clubeId });
      for (const [id, c] of Object.entries(e.competicoes)) if (!antes.has(id)) feitos.push(c);
    }
    comps.push(...feitos); return feitos;
  }

  /** Estaduais do pacote: primeira fase como liga (nível 9, fora do acesso) e mata-mata como copa com gatilho. */
  private criarEstaduais() {
    const e = this.estado;
    const porNome = new Map(Object.values(e.clubes).filter((c) => (e.competicoes[c.divisaoId]?.pais ?? 'BRA') === 'BRA').map((c) => [c.nomeCurto, c.id]));
    e.regrasCopas = [];
    for (const r of this.pacote.estaduais ?? []) {
      const clubes = r.clubes.map((n) => porNome.get(n)).filter((x): x is string => !!x);
      if (clubes.length < 3) continue;
      const classificados = Math.min(r.classificados, 2 ** Math.floor(Math.log2(clubes.length)));
      const copa = `${r.id}-mm`;
      e.competicoes[r.id] = {
        id: r.id, nome: r.nome, nomeCurto: r.nomeCurto, nivel: 9, turnos: r.turnos, pontos: { vitoria: 3, empate: 1, derrota: 0 },
        premioPorPosicao: [], cotaTvMensalBase: 0, cotaTvPorReputacao: 0, inicio: r.inicio, fim: r.fim, clubes, estadual: { uf: r.uf, copa },
      };
      e.regrasCopas.push({ id: copa, nome: r.nome, nomeCurto: r.nomeCurto, entramDireto: 0, gatilho: 'grupos', grupos: { prefixo: r.id, classificados },
        fases: r.fases.slice(r.fases.length - Math.log2(classificados)), premioCampeao: r.premioCampeao, estadual: true });
    }
  }

  /** Ligas nacionais (sem os estaduais). */
  ligas(): Competicao[] { return Object.values(this.estado.competicoes).filter((c) => !c.estadual && !c.continental); }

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
    const c = CONTINENTAIS.find((x) => x.chave === id) ?? REGIONAIS.find((x) => x.chave === id) ?? (MUNDIAIS as unknown as Record<string, { nome: string; curto: string }>)[id];
    if (c) return curto ? c.curto : c.nome;
    const r = REGRAS_COPAS.find((x) => x.id === id);
    return (curto ? r?.nomeCurto : r?.nome) ?? id;
  }

  copasDoContinente(confed?: string) { return CONTINENTAIS.filter((c) => c.confed === confed); }
  private pausasDa(c: Competicao) { return this.selecoes.pausas(this.estado.temporada, this.confedDa(c), c.pais ?? 'BRA'); }
  confedDa(c: Competicao): string | undefined { return c.confed ?? ((c.pais ?? 'BRA') === 'BRA' ? 'CSUL' : undefined); }

  private ligasPrincipais(confed: string): Competicao[] {
    return this.ligas().filter((c) => c.nivel === 1 && !c.grupo && !c.semContinental && this.confedDa(c) === confed);
  }

  /** Divide as vagas de todas as copas continentais: por confederação, na ordem de prioridade; quem está numa não entra na seguinte. */
  private distribuirVagas(ordemPorPais: Record<string, string[]>, extras: Record<string, string[]>, campeoes: Record<string, string> = {}): Record<string, string[]> {
    const res: Record<string, string[]> = {};
    const usados = new Set<string>();
    const confeds = [...new Set(CONTINENTAIS.map((c) => c.confed))];
    for (const confed of confeds) {
      const copas = CONTINENTAIS.filter((c) => c.confed === confed).sort((a, b) => a.prioridade - b.prioridade);
      const daConfed = this.ligasPrincipais(confed).flatMap((l) => ordemPorPais[l.pais ?? 'BRA'] ?? []);
      for (const copa of copas) {
        const lista: string[] = (extras[copa.chave] ?? []).filter((id) => this.estado.clubes[id] && !usados.has(id));
        lista.forEach((id) => usados.add(id));
        for (const [pais, q] of Object.entries(copa.vagas as Record<string, number>)) {
          let falta = q; const campeao = campeoes[copa.vagasPorCopa?.[pais] ?? ''];
          if (campeao && this.estado.clubes[campeao] && !usados.has(campeao)) { lista.push(campeao); usados.add(campeao); falta--; }
          for (const id of ordemPorPais[pais] ?? []) { if (falta <= 0) break; if (usados.has(id)) continue; lista.push(id); usados.add(id); falta--; }
        }
        const total = copa.total ?? 32;
        for (const id of [...daConfed].sort((a, b) => this.clube(b).reputacao - this.clube(a).reputacao)) { if (lista.length >= total) break; if (!usados.has(id)) { lista.push(id); usados.add(id); } }
        res[copa.chave] = lista.slice(0, total);
      }
    }
    return res;
  }

  /** Copas nacionais do país que dão vaga em copa continental. */
  vagasPorCopa(pais: string): { copa: string; destino: string }[] {
    return CONTINENTAIS.flatMap((c) => (c.vagasPorCopa?.[pais] && this.copas.regra(c.vagasPorCopa[pais]) ? [{ copa: this.nomeCopa(c.vagasPorCopa[pais], true), destino: this.nomeCopa(c.chave, true) }] : []));
  }

  /** Faixas de vaga na tabela de uma liga principal (para colorir a classificação). */
  zonasContinentais(comp: Competicao): { curto: string; ate: number }[] {
    if (comp.nivel !== 1 || comp.continental || comp.estadual || comp.grupo || comp.semContinental) return [];
    const confed = this.confedDa(comp);
    const pais = comp.pais ?? 'BRA';
    let acum = 0;
    return CONTINENTAIS.filter((c) => c.confed === confed).sort((a, b) => a.prioridade - b.prioridade).map((c) => {
      const q = ((c.vagas as Record<string, number>)[pais] ?? 0) - (c.vagasPorCopa?.[pais] && this.copas.regra(c.vagasPorCopa[pais]) ? 1 : 0);
      acum += Math.max(0, q);
      return { curto: this.nomeCopa(c.chave, true), ate: acum };
    }).filter((z, i, l) => i === 0 ? z.ate > 0 : z.ate > l[i - 1].ate);
  }

  private ordemPorPaisAtual(tabelas?: Record<string, string[]>): Record<string, string[]> {
    const ordem: Record<string, string[]> = {};
    for (const c of this.ligas().filter((x) => x.nivel === 1 && !x.grupo && this.confedDa(x))) {
      ordem[c.pais ?? 'BRA'] = tabelas?.[c.id] ?? [...c.clubes].sort((a, b) => this.clube(b).reputacao - this.clube(a).reputacao);
    }
    return ordem;
  }

  private montarContinentais() {
    const e = this.estado;
    for (const id of Object.keys(e.competicoes)) if (e.competicoes[id].continental) delete e.competicoes[id];
    e.regrasCopas = (e.regrasCopas ?? []).filter((r) => !(r as { continental?: boolean }).continental);
    const salvo = e.vagasContinentais?.temporada === e.temporada ? e.vagasContinentais : null;
    const por = salvo?.por ?? (salvo?.lib ? { lib: salvo.lib, sul: salvo.sul ?? [] } : null) ?? this.distribuirVagas(this.ordemPorPaisAtual(), {});
    const rng = criarRng(derivarSemente(e.semente, 'continentais', e.temporada));
    const gid = e.gestor.clubeId;
    for (const d of CONTINENTAIS) {
      const ids = (por[d.chave] ?? []).filter((id) => e.clubes[id]);
      if (d.faseDeLiga && ids.length >= 36) { this.criarFaseDeLiga(rng, d, ids.slice(0, 36)); continue; }
      if (ids.length < 16 || !this.ligasPrincipais(d.confed).some((l) => (l.pais ?? 'BRA') !== 'BRA' || d.confed !== 'CSUL')) continue;
      this.criarGruposCopa(rng, { chave: d.chave, nome: this.nomeCopa(d.chave), curto: this.nomeCopa(d.chave, true), ids, nGrupos: Math.min(8, Math.floor(ids.length / 4)), turnos: 2, inicio: d.inicio, fim: d.fim, diaSemana: d.diaSemana, ...(d.datas ? { datas: d.datas } : {}), premioGrupo: d.premioGrupo, premioCampeao: d.premioCampeao, fases: d.faseDeLiga ? d.fases.slice(1) : d.fases, gid });
    }
  }

  /** Tabela única com 36 clubes: os 8 primeiros vão às oitavas e do 9º ao 24º jogam a repescagem. */
  private criarFaseDeLiga(rng: ReturnType<typeof criarRng>, d: CopaContinental, ids: string[]) {
    const e = this.estado, f = d.faseDeLiga!, id = `${d.chave}-g1`, nome = this.nomeCopa(d.chave), curto = this.nomeCopa(d.chave, true), gid = e.gestor.clubeId;
    const clubes = ordenarFaseDeLiga([...ids].sort((a, b) => this.clube(b).reputacao - this.clube(a).reputacao), f.rodadas, (x) => this.paisDo(x), rng);
    e.competicoes[id] = { id, nome: `${nome} · Fase de liga`, nomeCurto: curto, nivel: 8, turnos: 1, rodadasDaFase: f.rodadas, pontos: { vitoria: 3, empate: 1, derrota: 0 }, premioPorPosicao: [], cotaTvMensalBase: 0, cotaTvPorReputacao: 0, inicio: d.inicio, fim: d.fim, clubes, continental: { copa: d.chave, rotulo: 'Fase de liga' }, diaSemana: d.diaSemana, pais: 'INT' };
    for (const x of clubes) this.lancar(this.clube(x), 'Premiação continental', d.premioGrupo);
    (e.regrasCopas as unknown[]).push({ id: d.chave, nome, nomeCurto: curto, entramDireto: f.direto, semSorteio: true, gatilho: 'grupos', grupos: { prefixo: `${d.chave}-g`, classificados: f.direto + f.repescagem }, fases: d.fases, premioCampeao: d.premioCampeao, continental: true });
    if (gid && clubes.includes(gid)) this.mensagem('imprensa', `Sorteio: ${curto}`, `O ${this.clube(gid).nomeCurto} joga ${f.rodadas} partidas na fase de liga, contra ${f.rodadas} adversários diferentes. Os ${f.direto} primeiros vão direto às oitavas e do ${f.direto + 1}º ao ${f.direto + f.repescagem}º jogam a repescagem.`, true);
  }

  criarGruposCopa(rng: ReturnType<typeof criarRng>, d: { /** Clubes por grupo (padrão 4). */ porGrupo?: number; regional?: boolean; chave: string; nome: string; curto: string; ids: string[]; nGrupos: number; turnos: number; inicio?: { mes: number; dia: number }; fim?: { mes: number; dia: number }; diaSemana?: number; datas?: { mes: number; dia: number }[]; premioGrupo: number; premioCampeao: number; fases: { nome: string; data: { mes: number; dia: number }; premio: number }[]; gid: string | null }) {
    const e = this.estado;
    const N = d.porGrupo ?? 4, ordenados = [...d.ids].sort((a, b) => this.clube(b).reputacao - this.clube(a).reputacao).slice(0, d.nGrupos * N), lugar = (id: string) => (d.regional ? this.estadualDo(id)?.id ?? id : this.paisDo(id));
    const grupos: string[][] = Array.from({ length: d.nGrupos }, () => []);
    for (let pote = 0; pote < N; pote++) {
      for (const id of rng.shuffle(ordenados.slice(pote * d.nGrupos, (pote + 1) * d.nGrupos))) {
        const livres = grupos.map((g, i) => ({ g, i })).filter(({ g }) => g.length === pote);
        const cabe = (g: string[], x: string) => !g.some((y) => y !== g[pote] && lugar(y) === lugar(x)), ok = livres.find(({ g }) => cabe(g, id));
        if (ok) { ok.g.push(id); continue; }
        // sobrou só grupo com clube do mesmo país: troca de lugar com alguém deste pote já sorteado
        const l = livres[0].g, troca = grupos.find((g) => g.length > pote && cabe(g, id) && cabe(l, g[pote])); if (troca) { l.push(troca[pote]); troca[pote] = id; } else l.push(id);
      }
    }
    grupos.forEach((g, i) => {
      const letra = String.fromCharCode(65 + i);
      e.competicoes[`${d.chave}-g${i + 1}`] = {
        id: `${d.chave}-g${i + 1}`, nome: `${d.nome} · Grupo ${letra}`, nomeCurto: d.curto, nivel: 8, turnos: d.turnos, pontos: { vitoria: 3, empate: 1, derrota: 0 },
        premioPorPosicao: [], cotaTvMensalBase: 0, cotaTvPorReputacao: 0, inicio: d.inicio ?? { mes: 12, dia: 1 }, fim: d.fim ?? { mes: 12, dia: 31 }, clubes: g,
        continental: { copa: d.chave, rotulo: `Grupo ${letra}` }, ...(d.diaSemana !== undefined ? { diaSemana: d.diaSemana } : {}), ...(d.datas ? { datas: d.datas } : {}), pais: d.regional ? 'BRA' : 'INT',
      };
      for (const id of g) this.lancar(this.clube(id), d.regional ? 'Premiação da copa' : 'Premiação continental', d.premioGrupo);
    });
    (e.regrasCopas as unknown[]).push({ id: d.chave, nome: d.nome, nomeCurto: d.curto, entramDireto: 0, gatilho: 'grupos', grupos: { prefixo: `${d.chave}-g`, classificados: 2 }, fases: d.fases, premioCampeao: d.premioCampeao, continental: true });
    if (d.gid && d.ids.includes(d.gid)) {
      const meu = grupos.find((g) => g.includes(d.gid!));
      if (meu) this.mensagem('imprensa', `Sorteio: ${d.curto}`, `O ${this.clube(d.gid).nomeCurto} está no Grupo ${String.fromCharCode(65 + grupos.indexOf(meu))}, com ${meu.filter((x) => x !== d.gid).map((x) => (d.regional ? this.clube(x).nomeCurto : `${this.clube(x).nome} (${this.nomePais(this.paisDo(x))})`)).join(', ')}. Os dois primeiros passam.`, true);
    }
  }

  // torneios mundiais (dados/mundiais.json)
  anoDeMundial(temporada = this.estado.temporada): boolean {
    return temporada >= MUNDIAIS.mundial.anoBase && (temporada - MUNDIAIS.mundial.anoBase) % MUNDIAIS.mundial.intervalo === 0;
  }

  /** O que falta para o clube chegar ao próximo Mundial de Clubes: vaga pela liga, copa do continente e título. */
  caminhoMundial(clubeId: string) {
    const liga = this.competicaoDoClube(clubeId), confed = this.confedDa(liga), copa = CONTINENTAIS.filter((c) => c.confed === confed).sort((a, b) => a.prioridade - b.prioridade)[0];
    let ano = this.estado.temporada; while (!this.anoDeMundial(ano)) ano++;
    const vagas = (MUNDIAIS.mundial.vagas as Record<string, number>)[confed ?? ''] ?? 0;
    if (!copa || !vagas) return null;
    const desde = ano - 3, camp = [...this.estado.historico.map((h) => ({ ano: h.temporada, id: h.campeoes[copa.chave] })), { ano: this.estado.temporada, id: this.estado.copas?.[copa.chave]?.campeao }].filter((c): c is { ano: number; id: string } => !!c.id && c.ano >= desde && c.ano <= ano);
    const naCopa = Object.values(this.estado.competicoes).some((c) => c.continental?.copa === copa.chave && c.clubes.includes(clubeId));
    return { ano, vagas, copa: { id: copa.chave as string, nome: this.copas.nome(copa.chave) }, liga: { nome: liga.nomeCurto, principal: liga.nivel === 1 && !liga.grupo, vagas: (copa.vagas as Record<string, number>)[liga.pais ?? 'BRA'] ?? 0 }, naCopa, campeoes: camp, classificado: camp.some((c) => c.id === clubeId) };
  }

  /** Representantes de uma confederação: campeões dados primeiro, depois o ranking do continente e, no que sobrar, campeões das ligas e reputação (no máx. N por país). */
  private representantes(confed: string, qtd: number, campeoes: string[], maxPorPais: number): string[] {
    const lista: string[] = [];
    const porPais = new Map<string, number>();
    const pode = (id: string) => this.estado.clubes[id] && !lista.includes(id) && (porPais.get(this.paisDo(id)) ?? 0) < maxPorPais;
    const add = (id: string) => { lista.push(id); porPais.set(this.paisDo(id), (porPais.get(this.paisDo(id)) ?? 0) + 1); };
    for (const id of campeoes) if (lista.length < qtd && this.estado.clubes[id] && !lista.includes(id)) add(id);
    // depois dos campeões, o ranking do continente: quem vai longe nas copas ganha o lugar
    if (qtd > 1) for (const l of this.ranking.tabela(confed, 40)) if (lista.length < qtd && l.total > 0 && pode(l.clubeId)) add(l.clubeId);
    const forcaLiga = (l: Competicao) => Math.max(0, ...l.clubes.map((id) => this.clube(id).reputacao));
    const ligas = this.ligasPrincipais(confed).sort((a, b) => forcaLiga(b) - forcaLiga(a));
    for (const l of ligas) { const lider = this.tabela(l.id)[0]?.clubeId; if (lista.length < qtd && lider && pode(lider)) add(lider); }
    for (const id of ligas.flatMap((l) => l.clubes).sort((a, b) => this.clube(b).reputacao - this.clube(a).reputacao)) { if (lista.length >= qtd) break; if (pode(id)) add(id); }
    return lista;
  }

  /** Campeões da copa principal de uma confederação nos últimos anos (inclui a temporada atual, se já houver campeão). */
  private campeoesContinentais(confed: string, anos: number): string[] {
    const chave = CONTINENTAIS.filter((c) => c.confed === confed).sort((a, b) => a.prioridade - b.prioridade)[0]?.chave;
    if (!chave) return [];
    const atual = this.estado.copas?.[chave]?.campeao;
    const antigos = this.estado.historico.slice(-(anos - 1)).map((h) => h.campeoes[chave]).reverse();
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
      const ids = confeds.flatMap((c) => this.representantes(c, (MUNDIAIS.mundial.vagas as Record<string, number>)[c], this.campeoesContinentais(c, 4), MUNDIAIS.mundial.maxPorPais));
      if (ids.length < 16) return;
      const nGrupos = Math.min(8, Math.floor(ids.length / 4));
      this.criarGruposCopa(rng, { chave: 'mundial', nome: this.nomeCopa('mundial'), curto: this.nomeCopa('mundial', true), ids, nGrupos, turnos: 1, datas: MUNDIAIS.mundial.datasGrupos, premioGrupo: MUNDIAIS.mundial.premioGrupo, premioCampeao: MUNDIAIS.mundial.premioCampeao, fases: MUNDIAIS.mundial.fases, gid });
      for (let i = 1; i <= nGrupos; i++) {
        const comp = e.competicoes[`mundial-g${i}`];
        e.partidas.push(...gerarPartidasLiga(e.temporada, comp, criarRng(derivarSemente(e.semente, 'mundial', e.temporada, i)), (x) => this.novoId(x)));
      }
      e.partidas.sort((a, b) => a.dia - b.dia);
      ultimaData = MUNDIAIS.mundial.fases[MUNDIAIS.mundial.fases.length - 1].data;
      this.mensagem('imprensa', `${this.nomeCopa('mundial', true)} ${e.temporada}`, `Começa em dezembro o ${this.nomeCopa('mundial')}, com ${ids.length} clubes de todos os continentes: ${ids.slice(0, 6).map((x) => this.clube(x).nomeCurto).join(', ')} e outros.`, !!gid && ids.includes(gid));
    } else {
      const europa = this.campeoesContinentais('CEUR', 1)[0] ?? this.representantes('CEUR', 1, [], 1)[0];
      const america = this.campeoesContinentais('CSUL', 1)[0] ?? this.representantes('CSUL', 1, [], 1)[0];
      const outros = ['AFC', 'CAF', 'CNOR', 'OFC'].flatMap((c) => this.representantes(c, 1, this.campeoesContinentais(c, 1), 1)).filter((x) => x !== europa && x !== america).sort((a, b) => this.clube(b).reputacao - this.clube(a).reputacao).slice(0, 2);
      if (!europa || !america || outros.length < 2) return;
      const regra = { id: 'intercontinental', nome: this.nomeCopa('intercontinental'), nomeCurto: this.nomeCopa('intercontinental', true), entramDireto: 0, fases: MUNDIAIS.intercontinental.fases, premioCampeao: MUNDIAIS.intercontinental.premioCampeao, semSorteio: true, continental: true };
      (e.regrasCopas as unknown[]) = [...(e.regrasCopas ?? []).filter((r) => (r as { id: string }).id !== 'intercontinental'), regra];
      this.copas.abrirAgora(regra as never, [europa, america, outros[0], outros[1]]);
      ultimaData = MUNDIAIS.intercontinental.fases[MUNDIAIS.intercontinental.fases.length - 1].data;
      this.mensagem('imprensa', `${this.nomeCopa('intercontinental', true)} ${e.temporada}`, `Semifinais: ${this.clube(europa).nomeCurto} x ${this.clube(outros[1]).nomeCurto} e ${this.clube(america).nomeCurto} x ${this.clube(outros[0]).nomeCurto}. A final é em ${ultimaData.dia}/12.`, !!gid && [europa, america, ...outros].includes(gid));
    }
    e.calendario.fimTemporada = Math.max(e.calendario.fimTemporada, diaDe(e.temporada, ultimaData.mes, ultimaData.dia) + 1);
  }

  /** Quantas vagas na copa nacional um estadual dá (além do campeão): mais para os estaduais maiores. */
  vagasCopaPeloEstadual(comp: Competicao): number {
    return Math.max(1, Math.ceil(comp.clubes.length / 4));
  }

  /** Fim da temporada: campeão de cada estadual e os melhores da primeira fase ganham vaga na copa nacional seguinte. */
  private definirVagasCopaBrasil() {
    const e = this.estado;
    const clubes: Record<string, string> = {}, campeoes: string[] = [];
    for (const comp of Object.values(e.competicoes).filter((c) => c.estadual)) {
      const campeao = e.copas?.[comp.estadual!.copa]?.campeao;
      if (campeao) { clubes[campeao] = comp.nomeCurto; campeoes.push(campeao); }
      for (const l of this.tabela(comp.id).slice(0, this.vagasCopaPeloEstadual(comp))) clubes[l.clubeId] ??= comp.nomeCurto;
    }
    for (const r of this.regionais.campeoes()) { clubes[r.clubeId] = r.copa; campeoes.push(r.clubeId); }
    if (!Object.keys(clubes).length) return;
    e.vagasCopaBrasil = { temporada: e.temporada + 1, clubes, campeoes };
    const gid = e.gestor.clubeId;
    // o recado só sai para quem cabe na copa: com mais classificados do que lugares, os campeões vêm antes
    if (gid && clubes[gid] && this.competicaoDoClube(gid).nivel !== 1 && this.ordemCopaBrasil('BRA', clubes).slice(0, this.copas.lugares('copa-br')).includes(gid)) {
      this.mensagem('diretoria', `Vaga na ${this.nomeCopa('copa-br')} ${e.temporada + 1}!`, `A campanha no ${clubes[gid]} garantiu o ${this.clube(gid).nomeCurto} na ${this.nomeCopa('copa-br')} do ano que vem. Mais jogos, cota de participação e chance de enfrentar grandes.`, true);
    }
  }

  /** Ordem de entrada na copa nacional: primeira divisão, depois os classificados pelos estaduais, depois o resto por divisão e reputação. */
  ordemCopaBrasil(pais: string, pelosEstaduais: Record<string, string>): string[] {
    const brasileiros = Object.values(this.estado.clubes).filter((c) => this.paisDo(c.id) === pais);
    const nivel = (id: string) => this.competicaoDoClube(id).nivel;
    const porRep = (a: string, b: string) => this.clube(b).reputacao - this.clube(a).reputacao;
    const elite = brasileiros.filter((c) => nivel(c.id) === 1).map((c) => c.id).sort(porRep);
    const ganhou = new Set(this.estado.vagasCopaBrasil?.campeoes ?? []), estaduais = Object.keys(pelosEstaduais).filter((id) => this.estado.clubes[id] && !elite.includes(id)).sort((a, b) => Number(ganhou.has(b)) - Number(ganhou.has(a)) || porRep(a, b));
    const resto = brasileiros.map((c) => c.id).filter((id) => !elite.includes(id) && !estaduais.includes(id)).sort((a, b) => nivel(a) - nivel(b) || porRep(a, b));
    return [...elite, ...estaduais, ...resto];
  }

  nomePais(codigo: string): string {
    return ({ BEL: 'Bélgica', SCO: 'Escócia', AUT: 'Áustria', SUI: 'Suíça', GRE: 'Grécia', CZE: 'República Tcheca', DEN: 'Dinamarca', CRO: 'Croácia', UKR: 'Ucrânia', RUS: 'Rússia', CHN: 'China', CYP: 'Chipre', BUL: 'Bulgária', IDN: 'Indonésia', POL: 'Polônia', JPN: 'Japão', KOR: 'Coreia do Sul', QAT: 'Catar', UAE: 'Emirados Árabes', EGY: 'Egito', MAR: 'Marrocos', TUN: 'Tunísia', RSA: 'África do Sul', AUS: 'Austrália', USA: 'Estados Unidos', MEX: 'México', BRA: 'Brasil', ARG: 'Argentina', URU: 'Uruguai', CHI: 'Chile', COL: 'Colômbia', ECU: 'Equador', PAR: 'Paraguai', PER: 'Peru', ENG: 'Inglaterra', ESP: 'Espanha', ITA: 'Itália', GER: 'Alemanha', FRA: 'França', POR: 'Portugal', NED: 'Holanda', TUR: 'Turquia', KSA: 'Arábia Saudita' } as Record<string, string>)[codigo] ?? codigo;
  }

  private definirVagasContinentais(resumo: { tabelasFinais: Record<string, string[]>; campeoes: Record<string, string> }) {
    const e = this.estado;
    const ordem = this.ordemPorPaisAtual(resumo.tabelasFinais);
    const extras: Record<string, string[]> = {};
    for (const c of CONTINENTAIS) {
      const campeao = resumo.campeoes[c.chave]; if (!campeao) continue;
      for (const para of [c.campeaoGaranteVaga ? c.chave : null, c.campeaoSobePara]) if (para && !(extras[para] ??= []).includes(campeao)) extras[para].push(campeao);
    }
    const por = this.distribuirVagas(ordem, extras, resumo.campeoes);
    e.vagasContinentais = { temporada: e.temporada + 1, por };
    const gid = e.gestor.clubeId;
    const minha = gid ? CONTINENTAIS.find((c) => por[c.chave]?.includes(gid)) : null;
    if (gid && minha) this.mensagem('diretoria', `Vaga na ${minha.nome} ${e.temporada + 1}!`, `O ${this.clube(gid).nomeCurto} vai disputar a ${minha.nome} na próxima temporada. Mais jogos, mais receita e mais vitrine para o elenco.`, true);
  }

  /** Estadual que o clube disputa, se houver. */
  estadualDo(clubeId: string): Competicao | null {
    return Object.values(this.estado.competicoes).find((c) => c.estadual && c.clubes.includes(clubeId)) ?? null;
  }

  /** Nas ligas de fora, a cota de TV acompanha a folha que os clubes pagam: sem isso, os gigantes fechariam o ano no vermelho. */
  private equilibrarCotas(so = Object.values(this.estado.competicoes)) {
    for (const comp of so) {
      if ((comp.pais ?? 'BRA') === 'BRA' || !comp.clubes.length) continue;
      const cs = comp.clubes.map((id) => this.clube(id)), media = (f: (c: Clube) => number) => cs.reduce((s, c) => s + f(c), 0) / cs.length;
      const falta = media((c) => folhaSalarial(this.elenco(c.id))) * regrasMercado.cotaSobreFolha - media((c) => receitaMensalBase(c, comp));
      if (falta > 0) comp.cotaTvPorReputacao = Math.round(comp.cotaTvPorReputacao + falta / media((c) => c.reputacao));
    }
  }

  /** Clube da máquina que mudou de divisão ajusta a folha à receita nova: sem isso, quem cai carrega a folha antiga e quebra. */
  private caberNaFolha(clube: Clube) {
    if (clube.id === this.estado.gestor.clubeId || !(clube.financas.saldo < 0 || this.estado.historico.at(-1)?.rebaixados.includes(clube.id))) return; const comp = this.estado.competicoes[clube.divisaoId], R = regrasMercado.folhaIA, br = (comp.pais ?? 'BRA') === 'BRA', vezes = br ? (R.divisoes as Record<string, number>)[String(comp.nivel)] ?? R.divisoes['4'] : R.fora;
    const teto = Math.round((receitaMensalBase(clube, comp) * vezes) / 1000) * 1000, l = this.elenco(clube.id).filter((j) => j.contrato), folha = l.reduce((s, j) => s + j.contrato!.salario, 0); clube.financas.limiteFolha = Math.min(clube.financas.limiteFolha, teto);
    if (folha > teto * 1.05) { const f = Math.max(R.corte, teto / folha); for (const j of l) j.contrato!.salario = Math.max(regrasMercado.salarios.minimo, Math.round((j.contrato!.salario * f) / 500) * 500); }
  }
  private iniciarFinancas(clube: Clube, inicial: boolean) {
    const comp = this.estado.competicoes[clube.divisaoId];
    const receita = receitaMensalBase(clube, comp);
    const folha = folhaSalarial(this.elenco(clube.id));
    if (inicial) {
      this.rng.range(0.8, 3); // o caixa é definido em caixaInicial; o sorteio fica para não mudar mundos já criados
      if (this.rng.chance(0.55)) {
        const saldoDevedor = Math.round((receita * this.rng.range(3, 12)) / 1000) * 1000;
        clube.financas.dividas = [...(clube.financas.dividas ?? []), { id: this.novoId('d'), descricao: 'Dívida histórica do clube', saldoDevedor, juros: 0.006, emprestimo: false, parcela: Math.round(saldoDevedor * (0.006 + 1 / 120)) }];
      }
    }
    // quem deixou contratos vencerem não perde o espaço que a diretoria já tinha dado, e o clube com dinheiro guardado ganha um pouco mais
    const antes = !inicial && clube.id === this.estado.gestor.clubeId && clube.financas.saldo > 0 ? Math.min(clube.financas.limiteFolha + clube.financas.saldo / 60, receita * 1.3) : 0;
    clube.financas.limiteFolha = Math.round(Math.max(folha * 1.04, receita * 0.85, antes) / 1000) * 1000;
    clube.financas.receitasTemporada = {};
    clube.financas.despesasTemporada = {};
  }

  /** Datas e formato das ligas e dos estaduais seguem o pacote: carreiras antigas ganham o calendário novo na virada do ano. */
  private acertarDatas() {
    const e = this.estado;
    for (const r of this.pacote.competicoes) { const c = e.competicoes[r.id]; if (c) { c.inicio = r.inicio; c.fim = r.fim; } }
    for (const r of this.pacote.estaduais ?? []) {
      const c = e.competicoes[r.id]; if (!c) continue; c.inicio = r.inicio; c.fim = r.fim; if (r.rodadas) c.rodadasDaFase = Math.min(r.rodadas, c.clubes.length - 1); else delete c.rodadasDaFase;
      const regra = e.regrasCopas?.find((x) => x.id === `${r.id}-mm`); if (regra) regra.fases = r.fases.slice(r.fases.length - regra.fases.length);
    }
  }

  /** Começo do ano: onde serão as finais em campo neutro que interessam ao gestor. */
  private anunciarSedes() {
    const gid = this.estado.gestor.clubeId; if (!gid) return; const pais = this.paisDo(gid), conf = this.confedDa(this.competicaoDoClube(gid));
    const ids = [...this.copas.regras().filter((r) => r.pais === pais && !r.supercopa && r.preliminar).map((r) => r.id), ...(pais === 'BRA' ? ['copa-br'] : []), ...this.copasDoContinente(conf).map((c) => c.chave)], l = ids.filter((id) => this.copas.formato(id).neutro.includes('Final')).flatMap((id) => { const s = this.copas.sedeDoAno(id); return s ? [`${this.nomeCopa(id, true)}: ${s.nome}`] : []; });
    if (l.length) this.mensagem('imprensa', `Onde serão as finais de ${this.estado.temporada}`, l.join('\n'), false);
  }

  private gerarCalendario() {
    const e = this.estado;
    e.partidas = []; this.acertarDatas();
    this.montarContinentais(); this.regionais.montar();
    for (const comp of Object.values(e.competicoes)) {
      const rng = criarRng(derivarSemente(e.semente, 'calendario', e.temporada, comp.id));
      e.partidas.push(...gerarPartidasLiga(e.temporada, comp, rng, (p) => this.novoId(p), this.pausasDa(comp), this.copas.semanasDeCopa(comp)));
    }
    e.partidas.sort((a, b) => a.dia - b.dia);
    e.partidas = e.partidas.filter((p) => Number.isFinite(p.dia));
    const ultimo = Math.max(diaDe(e.temporada, 12, 1), ...e.partidas.map((p) => p.dia));
    e.calendario = { fimTemporada: ultimo + 1, viradaAno: diaDe(e.temporada + 1, 1, 8), temporadaEncerrada: false };
    this.copas.iniciar();
    this.copas.separarDatas(); e.calendario.descanso = 5;
  }

  // consultas
  private _elencos: Map<string, Jogador[]> | null = null;
  private _livres: Jogador[] | null = null;
  /** Índice de jogadores por clube; precisa ser invalidado sempre que um jogador muda de clube, entra ou sai do mundo. */
  invalidarElencos() { this._elencos = null; }
  private _emprestados: Jogador[] = [];
  /** Quem está emprestado, sem varrer o mundo inteiro: esta pergunta é feita a cada tela desenhada. */
  emprestados(): Jogador[] { this.elenco(''); return this._emprestados.filter((j) => j.emprestimo); }
  private _ordem = new Map<Jogador, number>();
  /** Um jogador trocou de clube: acerta só as duas listas, na mesma ordem em que o índice inteiro ficaria. Refazer tudo a cada negócio pesava. */
  trocouDeClube(j: Jogador, deId: string | null) {
    if (j.emprestimo && !this._emprestados.includes(j)) this._emprestados.push(j);
    const n = this._ordem.get(j); if (!this._elencos || n === undefined) { this.invalidarElencos(); return; }
    const de = deId ? this._elencos.get(deId) : this._livres!, i = de?.indexOf(j) ?? -1; if (i < 0) { this.invalidarElencos(); return; } de!.splice(i, 1);
    const para = j.clubeId ? this._elencos.get(j.clubeId) ?? this._elencos.set(j.clubeId, []).get(j.clubeId)! : this._livres!, k = para.findIndex((x) => (this._ordem.get(x) ?? Infinity) > n); para.splice(k < 0 ? para.length : k, 0, j);
  }

  elenco(clubeId: string): Jogador[] {
    if (!this._elencos) {
      const m = new Map<string, Jogador[]>();
      const livres: Jogador[] = [];
      this._ordem = new Map(); let n = 0; this._emprestados = [];
      for (const j of Object.values(this.estado.jogadores)) {
        if (j.emprestimo) this._emprestados.push(j);
        this._ordem.set(j, n++); if (!j.clubeId) { livres.push(j); continue; }
        const l = m.get(j.clubeId);
        if (l) l.push(j); else m.set(j.clubeId, [j]);
      }
      this._elencos = m;
      this._livres = livres;
    }
    return (this._elencos.get(clubeId) ?? []).slice();
  }

  /** Muda o jogador de clube sem refazer o índice inteiro (usado em lote; quem chama invalida no fim). */
  private mover(j: Jogador, para: string | null) {
    this.elenco('');
    const de = j.clubeId ? this._elencos!.get(j.clubeId) : this._livres!, i = de?.indexOf(j) ?? -1;
    if (i >= 0) de!.splice(i, 1);
    j.clubeId = para;
    if (!para) this._livres!.push(j); else { const l = this._elencos!.get(para); if (l) l.push(j); else this._elencos!.set(para, [j]); }
  }

  livres(): Jogador[] {
    this.elenco('');
    return [...(this._livres ?? [])];
  }

  clube(id: string): Clube {
    return this.estado.clubes[id] ?? this.selecoes.time(id)!;
  }

  /** Data de seleções: a liga do gestor para e os convocados se apresentam às seleções. */
  dataFifa(dia = this.estado.dia): boolean { const id = this.estado.gestor.clubeId; if (!id) return false; return this.selecoes.pausas(this.estado.temporada, this.confedDa(this.competicaoDoClube(id))).some(([a, b]) => dia >= a && dia <= b); }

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
    return this.estado.partidas.filter((p) => p.mandanteId === clubeId || p.visitanteId === clubeId);
  }

  proximaPartida(clubeId: string): Partida | null {
    return this.partidasDoClube(clubeId).find((p) => !p.jogada && p.dia >= this.estado.dia) ?? null;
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
    if ((this.estado.modo.sugestaoTatica ?? (this.estado.modo.id === 'casual' ? 'melhor' : 'boa')) === 'melhor') return () => 1;
    const semana = Math.floor(this.estado.dia / 7); return (j) => 1 + ((derivarSemente(this.estado.semente, 'comissao', semana, j.id) >>> 0) / 4294967296 - 0.5) * 0.06;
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
    const forcas = comp.clubes.map((c) => ({ c, f: this.forcaElenco(c) })).sort((a, b) => b.f - a.f);
    const rankForca = forcas.findIndex((x) => x.c === clubeId) + 1;
    let indice = (rankForca - objetivo.posicaoMaxima) / 4;
    if (clube.financas.saldo < 0) indice += Math.min(1.5, -clube.financas.saldo / (receitaMensalBase(clube, comp) * 6));
    indice = clamp(Math.round(indice + 2), 0, 4);
    const rotulos = ['Tranquilo', 'Acessível', 'Desafiador', 'Difícil', 'Quase impossível'];
    const partesResumo: string[] = [];
    if (clube.reputacao >= 75) partesResumo.push('Gigante'); else if (clube.reputacao >= 55) partesResumo.push('Clube tradicional'); else partesResumo.push('Clube modesto');
    if (clube.financas.saldo < 0) partesResumo.push('endividado');
    partesResumo.push(rankForca <= 4 ? 'elenco forte' : rankForca >= comp.clubes.length - 4 ? 'elenco fraco' : 'elenco mediano');
    partesResumo.push(clube.torcida > 3000 ? 'torcida enorme e exigente' : clube.torcida > 800 ? 'torcida fiel' : 'torcida pequena');
    if (clube.natureza === 'saf') partesResumo.push('SAF com dono cobrando lucro');
    return { indice, rotulo: rotulos[indice], resumo: partesResumo.join(', ') + '.' };
  }

  objetivoPara(clubeId: string) {
    const comp = this.competicaoDoClube(clubeId);
    const ordem = [...comp.clubes].sort((a, b) => this.clube(b).reputacao - this.clube(a).reputacao);
    const rank = ordem.indexOf(clubeId) + 1;
    if (comp.grupo?.de === 'seletiva') return rank <= 2 ? { posicaoMaxima: 2, texto: 'Brigar pela vaga na Série D: vencer o grupo da seletiva ou ir longe no estadual' } : { posicaoMaxima: 4, texto: 'Ficar na metade de cima do grupo da seletiva' };
    if (comp.grupo) {
      return rank <= 2 ? { posicaoMaxima: 2, texto: 'Terminar entre os dois primeiros do grupo e brigar pelo acesso' } : { posicaoMaxima: 4, texto: 'Classificar para o mata-mata (top 4 do grupo)' };
    }
    return objetivoDaTemporada({ rank, total: comp.clubes.length, rebaixados: comp.rebaixamento?.vagas ?? 0, sobem: comp.acesso?.vagas ?? 0, anterior: this.campanhaAnterior(clubeId) });
  }

  private campanhaAnterior(clubeId: string): Anterior | null {
    const e = this.estado, r = e.historico.at(-1), agora = this.competicaoDoClube(clubeId);
    if (!r || r.temporada !== e.temporada - 1) return null;
    for (const comp of this.ligas()) {
      const tab = r.tabelasFinais[comp.id], i = tab?.indexOf(clubeId) ?? -1;
      if (i >= 0) return { posicao: i + 1, total: tab.length, mudou: comp.id === agora.id || comp.nivel === agora.nivel ? null : comp.nivel > agora.nivel ? 'subiu' : 'caiu' };
    }
    return null;
  }

  /** Caixa de partida pelo tamanho do clube (a receita já reflete fama, torcida e divisão), com um pouco de variação de organização. */
  private caixaInicial(clube: Clube, divida?: [Clube, number, number]) {
    const C = REGRAS_GESTAO.caixaInicial, receita = receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]), sorte = ((derivarSemente(this.estado.semente, 'caixa', clube.id) >>> 0) / 4294967296 - 0.5) * 2;
    const aperto = divida && divida[2] > 0 ? Math.min(2.5, divida[1] / divida[2]) * C.apertoPorDivida : 0; clube.financas.saldo = Math.round(((receita * C.base + this.elenco(clube.id).reduce((s, j) => s + this.mercado.valor(j), 0) * C.porElenco) * (1 + sorte * C.variacao) * Math.max(0.45, 1 - aperto)) / 10000) * 10000;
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
    const g = this.estado.gestor, e = this.estado;
    // o que era do clube antigo fica lá: orçamento, propostas, lista de venda e pedidos
    if (g.clubeId !== clubeId) { delete g.orcamento; for (const p of e.propostas ?? []) this.mercado.encerrarMensagem(p.id, 'Você deixou o clube'); e.propostas = []; e.aVenda = []; e.vitrine = {}; e.bloqueados = []; e.acordos = []; e.retornos = []; e.barganhas = {}; e.pedidos = (e.pedidos ?? []).filter((p) => p.status !== 'aberto'); delete e.ameacaMulta; }
    g.clubeId = clubeId;
    g.desde = this.estado.dia;
    if (this.estado.modo.simplificado || !this.estado.modo.dividasReais) this.clube(clubeId).financas.dividas = [];
    g.confianca = this.estado.modo.confiancaInicial;
    g.objetivo = this.objetivoPara(clubeId);
    delete g.copasAnteriores; delete g.bonusVerba;
    this.metas.definir();
    g.ofertas = [];
    const estilo = estiloDe(g.estilo)?.tatica;
    if (estilo) this.clube(clubeId).tatica = { ...estilo, ...(g.formacao ? { formacao: g.formacao } : {}), escalacao: null };
    this.formarBaseInicial(clubeId);
    this.patrocinios.abrir();
    this.vivencia.criarDesafios(); this.gestao.anotarValores(true);
    const clube = this.clube(clubeId);
    this.ajustarCaixaInicial(clube);
    this.mensagem('diretoria', `Seu novo clube: ${clube.nome}`,
      (this.estado.calendario.temporadaEncerrada ? 'A temporada já acabou: os objetivos do próximo ano chegam na virada.\n' : `A diretoria apresenta o objetivo da temporada ${this.estado.temporada}: ${g.objetivo.texto}.\n`) +
      `Limite de folha salarial: ${dinheiro(clube.financas.limiteFolha)} por mês. Verba para contratações nesta temporada: ${dinheiro(this.orcamento().verba)}. Saldo atual: ${dinheiro(clube.financas.saldo)}.`, true);
    const janela = this.mercado.janelaAtual();
    if (janela) {
      this.mensagem('sistema', `${janela.nome} aberta`, `Até ${partes(janela.fim).dia}/${partes(janela.fim).mes} você pode comprar jogadores de outros clubes (à vista ou parcelado). Os livres podem ser contratados a qualquer momento.`, false);
      this.diretoria.talvezCriar('janela');
    }
  }

  definirTatica(t: Tatica) {
    const c = this.clubeDoGestor();
    if (c) c.tatica = t;
  }

  // fluxo do tempo
  /** Avança até o próximo evento que exige atenção (cap. 23.1 e 26). */
  continuar(ate = Infinity): Parada { return ateOFim(this.passos(ate)); }
  /** O mesmo caminho em passos curtos: a tela respira entre um jogo e outro. Quem usa precisa ir até o fim. */
  *passos(ate = Infinity): Generator<void, Parada> {
    const e = this.estado;
    // com a temporada encerrada, os dias passam de semana em semana: dá tempo de mexer no elenco antes da virada
    if (e.calendario.temporadaEncerrada && ate === Infinity) ate = e.dia + 7;
    for (let guarda = 0; guarda < 500; guarda++) {
      if (e.gestor.carreiraEncerrada) return { tipo: 'falencia', motivo: e.gestor.carreiraEncerrada };
      if (!e.gestor.clubeId) return { tipo: 'desempregado' };
      this.verificarTorneiosFifa();
      const hoje = e.partidas.filter((p) => p.dia === e.dia && !p.jogada);
      const minha = hoje.find((p) => p.mandanteId === e.gestor.clubeId || p.visitanteId === e.gestor.clubeId);
      if (minha) return { tipo: 'jogo', partida: minha };
      if (hoje.length) { yield* this.simularAosPoucos(hoje); yield; }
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
      if (this.fechamento.atual) { this.fechamento.avancar(1); return { tipo: 'fechamento' }; }
      if (this.fechamento.parar()) return { tipo: 'fechamento' };
      const ultima = e.caixa.at(-1)?.id; // a caixa guarda só os 300 últimos: contar pelo tamanho perderia os novos quando ela enche
      yield* this.passarDia(); yield;
      const novas = e.caixa.slice(ultima ? e.caixa.findIndex((m) => m.id === ultima) + 1 : 0).filter((m) => devePararEm(m, e.gestor.naoPara));
      if (novas.length || e.dia >= ate) return { tipo: 'mensagem', mensagens: novas };
    }
    return { tipo: 'mensagem', mensagens: [] };
  }

  /** Joga as partidas do dia, incluindo a do clube do gestor. Retorna a partida do gestor. */
  jogarDia(prelecao?: Prelecao): Partida | null {
    const e = this.estado;
    if (ehSelecao(e.gestor.clubeId)) return this.selecoes.jogarHoje();
    const hoje = e.partidas.filter((p) => p.dia === e.dia), minha = hoje.find((p) => !p.jogada && (p.mandanteId === e.gestor.clubeId || p.visitanteId === e.gestor.clubeId)) ?? null;
    if (minha && prelecao) this.falar(minha, prelecao);
    ateOFim(this.adiantarDia()); if (minha) this.simularUma(minha);
    this.suspensoes.atualizar(); this.fecharDia(hoje);
    return minha;
  }
  /** Joga as outras partidas de hoje, uma por passo. Serve para calcular tudo enquanto a tela de preparação está aberta; o dia só fecha com a partida do gestor. */
  *adiantarDia(): Generator<void, void> {
    const e = this.estado, gid = e.gestor.clubeId; if (ehSelecao(gid)) return;
    const resto = e.partidas.filter((p) => p.dia === e.dia && !p.jogada && p.mandanteId !== gid && p.visitanteId !== gid); if (resto.length) this.limparEventosAntigos();
    for (const p of resto) { if (!p.jogada) this.simularUma(p); yield; }
  }

  /** Começa a partida de hoje para ser jogada ao vivo. O resto do dia já fica simulado; o resultado só entra no mundo em `concluir()`. */
  iniciarAoVivo(prelecao?: Prelecao): { partida: Partida; viva: PartidaViva } | null {
    const e = this.estado, gid = e.gestor.clubeId;
    if (ehSelecao(gid)) { const p = this.selecoes.jogoDeHoje(); return p && { partida: p, viva: this.selecoes.aoVivo(p) }; }
    const hoje = e.partidas.filter((p) => p.dia === e.dia), minha = hoje.find((p) => !p.jogada && (p.mandanteId === gid || p.visitanteId === gid));
    if (!minha) return null;
    if (prelecao) this.falar(minha, prelecao);
    const resto = hoje.filter((p) => p !== minha);
    ateOFim(this.adiantarDia());
    const m = this.entradaTime(minha.mandanteId, minha), v = this.entradaTime(minha.visitanteId, minha);
    const arb = this.arbitroDe(minha);
    minha.arbitro = arb.nome;
    const viva: PartidaViva = new PartidaViva(this.clube(minha.mandanteId), this.clube(minha.visitanteId), `${this.copas.nome(minha.competicaoId)} · ${minha.fase ?? `rodada ${minha.rodada}`}`,
      [m, v], derivarSemente(e.semente, minha.id), minha.mandanteId === gid ? 0 : 1, { rigor: arb.rigor, vale: this.quantoVale(minha), decisivo: this.semEmpate(minha), condicoes: this.condicoesDe(minha), penaltis: fatorDePenaltis(minha.competicaoId), neutro: this.copas.neutro(minha), vantagem: this.copas.daIda(minha) ?? undefined, prorroga: this.vaiAProrrogacao(minha) },
      (r) => { if (viva.disputa) minha.penaltis = viva.disputa.simular(); this.aplicarResultado(minha, r, m, v, true); this.fecharDia(hoje); },
      resto.filter((p) => p.competicaoId === minha.competicaoId));
    viva.motor.talentoFala = this.vivencia.fala; viva.motor.grande = this.jogoGrande(minha); viva.mataMata = !!e.copas?.[minha.competicaoId] && !minha.jogoDeIda;
    return { partida: minha, viva };
  }

  /** O peso do jogo para quem mais precisa dele: briga por título, vaga, contra a queda, ou mata-mata. */
  private quantoVale(p: Partida): number { return Math.max(this.tecnico.importancia(p, p.mandanteId), this.tecnico.importancia(p, p.visitanteId)); }
  /** Mata-mata que se decide hoje: o empate leva aos pênaltis. */
  private vaiAProrrogacao(p: Partida): boolean { return !p.jogoDeIda && !!this.estado.copas?.[p.competicaoId] && temProrrogacao(p.competicaoId, p.fase); }
  private semEmpate(p: Partida): boolean { return !!this.estado.copas?.[p.competicaoId] && !!p.fase && !/grupo|rodada/i.test(p.fase) && !p.jogoDeIda; }
  /** Jogo que mexe com o grupo: clássico, ou mata-mata de copa e de estadual. */
  jogoGrande(p: Partida): JogoGrande { return this.vidaDoClube.classico(p) ? 'classico' : p.fase && !/grupo|rodada|1ª fase$/i.test(p.fase) ? 'mataMata' : null; }
  /** Preleções possíveis para o jogo de hoje, com a chance de cada uma dar certo e a recomendada. */
  prelecoes(p: Partida) {
    const gid = this.estado.gestor.clubeId!, casa = p.mandanteId === gid, elenco = this.elenco(gid), n = Math.max(1, elenco.length);
    const media = (f: (j: Jogador) => number) => elenco.reduce((s, j) => s + f(j), 0) / n;
    const ultimos = this.partidasDoClube(gid).filter((x) => x.jogada && x.placar).slice(-3), saldos = ultimos.map((x) => (x.placar![0] - x.placar![1]) * (x.mandanteId === gid ? 1 : -1));
    return opcoesPrelecao({
      forca: this.clube(gid).reputacao - this.clube(casa ? p.visitanteId : p.mandanteId).reputacao + (casa ? 4 : -4), moral: media((j) => j.moral), temperamento: media((j) => j.pers.temperamento),
      jovens: elenco.filter((j) => this.idade(j) <= 22 || j.pers.pressao < 45).length / n, derrotas: saldos.filter((s) => s < 0).length, vitorias: saldos.filter((s) => s > 0).length,
      talento: this.vivencia.fala, usadas: ultimos.map((x) => x.prelecao?.tom ?? ''), grande: this.jogoGrande(p),
    });
  }

  /** Fala com o grupo antes do jogo (uma vez por partida). Faz sempre o que promete. */
  falar(p: Partida, tom: Prelecao): NonNullable<Partida['prelecao']> {
    if (p.prelecao) return p.prelecao;
    const f = falaDaPrelecao(tom), fases = this.prelecoes(p).find((x) => x.tom === tom)?.fases ?? [];
    if (f.moral) for (const j of this.elenco(this.estado.gestor.clubeId!)) j.moral = clamp(j.moral + f.moral, 0, 100);
    return (p.prelecao = { tom, texto: f.bom, moral: f.moral, fases });
  }

  /** Quanto o GER mudou desde o começo da temporada e na última virada de mês. */
  ganhoGeral(j: Jogador): { temporada: number; mes: number } {
    const hoje = Math.round(overall(j));
    return { temporada: hoje - Math.round(j.ovrTemporada ?? hoje), mes: hoje - Math.round(j.ovrMesAntes ?? hoje) };
  }

  /** Um dia inteiro de uma vez (testes e laboratórios). */
  avancarDia() { ateOFim(this.passarDia()); }
  private *passarDia(): Generator<void, void> {
    const e = this.estado;
    this.selecoes.diario(); yield;
    e.dia++; this.suspensoes.atualizar();
    const folego = (1 + this.comissao.ganho('preparador')) * this.treino.descanso, meu = e.gestor.clubeId; for (const j of Object.values(e.jogadores)) if (j.condicao < 100 || j.lesaoDias > 0 || j.naSelecao) recuperarDia(j, j.clubeId === meu ? folego : 1);
    this.mercado.diario(); yield;
    this.diretoria.diario();
    this.conquistas.diario();
    this.negocios.diario();
    this.vivencia.diario(); this.sucesso.diario();
    this.vidaDoClube.diario();
    this.seletiva.diario(); this.copas.conferirAgenda();
    this.treino.diario(); this.vidaDaBase.diario(); this.caca.diario(); this.copinha.diario();
    if (e.gestor.clubeId && !e.gestor.metas) this.metas.definir();
    else if (e.dia % 7 === 0) this.metas.verificar();
    yield; this.olheiros.diario(); yield; this.patrocinios.diario(); this.decisao.diario();
    const p = partes(e.dia);
    if (p.dia === 1) { yield; yield* this.processarMes(p.mes); yield; this.completarElencosIA(); }
  }

  private *processarMes(mes: number): Generator<void, void> {
    const e = this.estado; if (!e.calendario.temporadaEncerrada) this.copas.darDescanso();
    for (const clube of Object.values(e.clubes)) {
      const comp = e.competicoes[clube.divisaoId];
      for (const [r, v] of this.contasFixas(clube, mes)) this.lancar(clube, r, v);
      if (clube.financas.saldo < 0 && !(clube.id === e.gestor.clubeId && e.modo.falencia === 'cobre')) this.lancar(clube, 'Juros do cheque especial', Math.round(clube.financas.saldo * this.estado.modo.jurosDivida));
      this.pagarDividas(clube);
      this.verificarInsolvencia(clube);
      if (clube.id !== e.gestor.clubeId) {
        const reserva = receitaMensalBase(clube, comp) * 5; // dá para juntar dinheiro de um ano para o outro
        if (clube.financas.saldo > reserva) {
          const inv = Math.round((clube.financas.saldo - reserva) * 0.2);
          const teto = Math.min(95, clube.reputacao + 8);
          const tipo = clube.nivelTreino <= clube.nivelBase ? 'treino' : 'base';
          if ((tipo === 'treino' ? clube.nivelTreino : clube.nivelBase) < teto) this.aplicarInvestimento(clube, tipo, inv);
          this.lancar(clube, 'Luvas, comissões e premiações', -Math.round((clube.financas.saldo - reserva) * 0.1));
          clube.financas.limiteFolha = Math.round(Math.min(receitaMensalBase(clube, comp) * 1.25, clube.financas.limiteFolha * 1.03) / 1000) * 1000;
        }
      }
    }
    const meuClube = this.clubeDoGestor(), olheiros = this.olheiros.custoMensal();
    if (meuClube && olheiros) this.lancar(meuClube, 'Olheiros', -olheiros);
    this.negocios.mensal(); this.projetos.mensal();
    yield; this.pre.mensal(); yield;
    this.vestiario.mensal();
    this.comissao.mensal();
    this.gestao.mensal(); yield;
    const gid = e.gestor.clubeId;
    this.idolos.mensal(); if (partes(e.dia).mes === DESPEDIDA.mes) this.idolos.avisarDespedidas();
    this.mesDaBase();
    // quem saiu emprestado leva junto o plano do clube: evolui como se jogasse aqui, conforme os minutos que tiver lá
    const meuEmprestado = (j: Jogador) => !!meuClube && j.emprestimo?.donoId === gid && j.clubeId !== gid;
    const destaques: string[] = [];
    const subiram: { j: Jogador; de: number; para: number }[] = [];
    let feitos = 0;
    for (const j of Object.values(e.jogadores)) {
      if (++feitos % 600 === 0) yield;
      const clube = j.clubeId ? e.clubes[j.clubeId] : null;
      const minutosMes = j.temporada.minutos - j.minutosRef;
      j.minutosRef = j.temporada.minutos;
      const antes = Math.round(overall(j));
      const jogosMes = j.temporada.jogos - (j.jogosRef ?? 0);
      const notaMes = j.temporada.notaSoma - (j.notaRef ?? 0);
      const golsMes = j.temporada.gols - (j.golsRef ?? 0);
      const mediaMes = jogosMes > 0 ? notaMes / jogosMes : 0;
      evoluirMensal(this.rng, j, this.idade(j), (meuEmprestado(j) ? Math.max(clube?.nivelTreino ?? 30, meuClube!.nivelTreino) : clube?.nivelTreino ?? 30) + ((j.clubeId === gid || meuEmprestado(j)) && this.idade(j) <= 21 ? this.vivencia.talento('formador') * 8 : 0), minutosMes, mediaMes, j.clubeId === gid || meuEmprestado(j) ? (1 + this.comissao.ganho(this.idade(j) <= 21 ? 'jovens' : 'fundamentos')) * (this.idade(j) <= 21 ? this.vivencia.traco('jovens') : 1) : 1, j.clubeId === gid || meuEmprestado(j) ? undefined : EVOLUCAO.arranque.outrosDepois);
      aplicarFase(this.rng, j, this.idade(j), jogosMes, mediaMes); arredondar(j);
      j.jogosRef = j.temporada.jogos; j.notaRef = j.temporada.notaSoma; j.golsRef = j.temporada.gols;
      if (e.modo.potencialDinamico) {
        const d = ajustarPotencial(this.rng, j, this.idade(j), jogosMes, mediaMes, golsMes, overall(j));
        if (Math.abs(d) > 0.01) {
          const antigo = j.potEstimado;
          const novo = estimarPotencial(this.rng, j, e.temporada, e.modo.larguraOlheiro);
          if (Math.abs(novo[1] - antigo[1]) >= 2) {
            j.potEstimado = novo;
            if (j.clubeId === gid && d > 0 && novo[1] > antigo[1]) destaques.push(`• ${j.nome} (${this.idade(j)} anos): potencial estimado subiu de ${antigo[0]}–${antigo[1]} para ${novo[0]}–${novo[1]}`);
          }
        }
      }
      const depois = Math.round(overall(j));
      if (j.clubeId === gid && depois > antes) subiram.push({ j, de: antes, para: depois });
      j.ovrMes = depois; j.ovrMesAntes = antes;
      if (depois > j.potEstimado[0]) j.potEstimado = [depois, Math.max(depois, j.potEstimado[1])];
      j.moral += (65 - j.moral) * 0.15;
    }
    if (gid) this.treino.anotar();
    const passou = this.memoria.feitos.degraus();
    if (passou.length) this.mensagem('comissao', passou.length === 1 ? `${passou[0].j.apelido} passou dos ${passou[0].degrau}` : `${passou.length} jogadores subiram de patamar`, passou.map((x) => x.texto).join('\n'), true, passou[0].j.id);
    if (gid && (destaques.length || subiram.length)) {
      const linhas = subiram.sort((a, b) => b.para - b.de - (a.para - a.de)).slice(0, 8).map((x) => `• ${x.j.nome}: geral ${x.de} → ${x.para}`);
      this.mensagem('comissao', 'Relatório do mês: evolução do elenco',
        `${linhas.length ? `Quem evoluiu no mês:\n${linhas.join('\n')}` : ''}${destaques.length ? `${linhas.length ? '\n\n' : ''}Superando expectativas:\n${destaques.join('\n')}` : ''}`, false);
    }
    const meu = this.clubeDoGestor();
    if (!meu) return;
    if (e.modo.ajudaDiretoria) this.aconselhar(meu);
    if (mes === 10) {
      const vencendo = this.elenco(meu.id).filter((j) => j.contrato && j.contrato.fim <= e.temporada);
      if (vencendo.length) {
        this.mensagem('comissao', 'Contratos terminando',
          `Estes jogadores ficam livres no fim da temporada se não renovarem:\n${vencendo.map((j) => `• ${j.nome} (${j.posicao}, ${this.idade(j)} anos)`).join('\n')}`, true);
      }
    }
  }

  // dívidas, empréstimos e falência
  private criarDividaHistorica(clube: Clube, dividaMilhoes: number, receitaMilhoes: number) {
    const receitaAnual = receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]) * 12;
    const receitaReal = receitaMilhoes > 0 ? receitaMilhoes : Math.max(40, Math.pow(clube.reputacao / 100, 2.5) * 1500);
    const proporcao = Math.min(2.5, dividaMilhoes / receitaReal);
    const saldoDevedor = Math.round((proporcao * receitaAnual * 0.4) / 1000) * 1000;
    if (saldoDevedor < 100000) return;
    const juros = 0.006;
    clube.financas.dividas = [...(clube.financas.dividas ?? []), {
      id: this.novoId('d'), descricao: 'Dívida histórica do clube', saldoDevedor, juros, emprestimo: false,
      parcela: Math.round(saldoDevedor * (juros + 1 / 120)),
    }];
    const apertado = this.rng.range(0.4, 1.2); if (this.estado.modo.dividasReais) clube.financas.saldo = Math.max(Math.round(receitaAnual / 12 * 0.3), Math.min(clube.financas.saldo, Math.round(receitaAnual / 12 * apertado)));
    clube.financas.dividas = (clube.financas.dividas ?? []).filter((d) => d.descricao !== 'Dívida histórica do clube' || d.saldoDevedor === saldoDevedor);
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
        this.mensagem('diretoria', 'Parcela da dívida atrasada', `Faltou caixa para pagar a parcela de ${dinheiro(pagamento)} (${d.descricao.toLowerCase()}). Juros e multa de ${dinheiro(juros + multa)} entraram na dívida, que agora é ${dinheiro(d.saldoDevedor)}.${(d.atrasos ?? 0) >= 3 ? ' Os atrasos já preocupam a diretoria.' : ''}`, (d.atrasos ?? 0) >= 2);
        if ((d.atrasos ?? 0) >= 3 && !['renegociar', 'cobre'].includes(this.estado.modo.falencia)) this.mudarConfianca(-2);
        continue;
      }
      if (doGestor) d.atrasos = 0;
      d.saldoDevedor = Math.max(0, Math.round(d.saldoDevedor + juros - pagamento));
      this.lancar(clube, d.emprestimo ? 'Parcelas de empréstimo' : 'Parcelas da dívida histórica', -Math.round(pagamento));
    }
    const quitadas = dividas.filter((d) => d.saldoDevedor < 1000);
    clube.financas.dividas = dividas.filter((d) => d.saldoDevedor >= 1000);
    if (clube.id === this.estado.gestor.clubeId) {
      for (const d of quitadas) this.mensagem('diretoria', 'Dívida quitada', `O clube terminou de pagar: ${d.descricao.toLowerCase()}.`, false);
      if (quitadas.length && clube.financas.dividas.length === 0) this.conquistas.desbloquear('semDividas');
    }
  }

  /** Ritmo de pagamento de uma dívida do clube do gestor: mínimo (metade da parcela), normal ou acelerado (o dobro). */
  definirRitmoDivida(id: string, ritmo: 'minimo' | 'normal' | 'acelerado'): ResultadoContratacao {
    const clube = this.clubeDoGestor();
    const d = clube?.financas.dividas?.find((x) => x.id === id);
    if (!clube || !d || d.emprestimo) return { ok: false, motivo: 'Dívida não encontrada.' };
    d.parcelaBase ??= d.parcela;
    d.ritmo = ritmo;
    d.parcela = Math.round(d.parcelaBase * (ritmo === 'minimo' ? 0.5 : ritmo === 'acelerado' ? 2 : 1));
    return { ok: true, motivo: `Parcela de ${d.descricao.toLowerCase()}: ${dinheiro(d.parcela)} por mês.${ritmo === 'minimo' ? ' Pagar pouco alivia o caixa agora, mas os juros fazem a dívida durar bem mais.' : ''}` };
  }

  /** Paga parte de uma dívida agora (sai do caixa). */
  amortizarDivida(id: string, valor: number): ResultadoContratacao {
    const clube = this.clubeDoGestor();
    const d = clube?.financas.dividas?.find((x) => x.id === id);
    if (!clube || !d) return { ok: false, motivo: 'Dívida não encontrada.' };
    valor = Math.min(Math.round(valor / 1000) * 1000, d.saldoDevedor);
    if (valor <= 0) return { ok: false, motivo: 'Informe um valor.' };
    if (clube.financas.saldo < valor) return { ok: false, motivo: `O caixa tem só ${dinheiro(clube.financas.saldo)}.` };
    d.saldoDevedor -= valor;
    this.lancar(clube, 'Amortização de dívidas', -valor);
    if (d.saldoDevedor < 1000) clube.financas.dividas = (clube.financas.dividas ?? []).filter((x) => x.id !== id);
    return { ok: true, motivo: `${dinheiro(valor)} abatidos. Falta ${dinheiro(Math.max(0, d.saldoDevedor))}.` };
  }

  /** Limites do orçamento que o gestor (também diretor) pode definir. */
  limitesOrcamento(): { verbaMax: number; folhaMin: number; folhaMax: number } {
    const clube = this.clubeDoGestor();
    if (!clube) return { verbaMax: 0, folhaMin: 0, folhaMax: 0 };
    const receita = receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]);
    return { verbaMax: Math.max(0, Math.round((clube.financas.saldo + receita * 6) / 100000) * 100000), folhaMin: Math.round(receita * 0.3 / 1000) * 1000, folhaMax: Math.round(Math.max(receita * 1.6, clube.financas.limiteFolha, folhaSalarial(this.elenco(clube.id)) + Math.max(0, clube.financas.saldo) / 24) / 1000) * 1000 };
  }

  /** O gestor, como diretor, define a verba de contratações da temporada e o limite da folha. */
  definirOrcamento(verba: number, limiteFolha: number): ResultadoContratacao {
    const clube = this.clubeDoGestor();
    if (!clube) return { ok: false, motivo: 'Você não está em nenhum clube.' };
    const lim = this.limitesOrcamento();
    const o = this.orcamento();
    o.verba = clamp(Math.round(verba / 100000) * 100000, 0, lim.verbaMax);
    clube.financas.limiteFolha = clamp(Math.round(limiteFolha / 1000) * 1000, lim.folhaMin, lim.folhaMax);
    const receita = receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]);
    const alertas: string[] = [];
    if (o.verba > clube.financas.saldo) alertas.push('a verba passa do caixa atual: gastar tudo vai deixar o clube no vermelho');
    if (clube.financas.limiteFolha > receita * 1.1) alertas.push('a folha pode passar da receita mensal');
    return { ok: true, motivo: `Orçamento definido: ${dinheiro(o.verba)} para contratações e folha de até ${dinheiro(clube.financas.limiteFolha)}/mês.${alertas.length ? ` Atenção: ${alertas.join('; ')}.` : ''}` };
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
      g.orcamento = { temporada: this.estado.temporada, verba: verbaTransferencias(clube.financas.saldo, receita, clube.reputacao) + (g.bonusVerba?.temporada === this.estado.temporada ? g.bonusVerba.valor : 0), gasto: 0, vendas: 0 };
    }
    return g.orcamento;
  }

  /** Quanto ainda dá para gastar: verba + 60% do que foi vendido − o que já foi gasto. */
  verbaRestante(): number {
    const o = this.orcamento();
    return Math.round(o.verba + o.vendas * 0.6 - o.gasto);
  }

  /** Meses até o fim da temporada (para saber quantas parcelas caem nesta verba). */
  /** O que entra e sai todo dia 1º, sem contar jogos e negócios. */
  contasFixas(clube: Clube, mes: number): [string, number][] {
    const comp = this.estado.competicoes[clube.divisaoId], tv = comp.cotaTvMensalBase + comp.cotaTvPorReputacao * clube.reputacao, m = this.multReceita(clube);
    return [['Direitos de TV', Math.round(tv * m)], ['Patrocínio', clube.id === this.estado.gestor.clubeId ? this.patrocinios.mensal() : Math.round(patrocinioMensal(clube) * m)], ['Sócio-torcedor', Math.round(socioMensal(clube) * m)],
      ...(mes >= 1 && mes <= 3 ? [[(comp?.pais ?? 'BRA') === 'BRA' ? 'Estadual e amistosos' : 'Amistosos de pré-temporada', Math.round(Math.min(clube.estadio.capacidade, clube.torcida * 1000 * 0.0065 * (0.7 + clube.reputacao / 200)) * 22 * 2.2 * m)] as [string, number]] : []),
      ['Custos operacionais e impostos', -Math.round((tv + patrocinioMensal(clube) + socioMensal(clube)) * m * 0.12)], ['Salários', -folhaSalarial(this.elenco(clube.id))],
      ['Estrutura e CT', -Math.min(custoEstruturaMensal(clube), Math.round(receitaMensalBase(clube, comp) * 0.22))]];
  }
  /** Torcedores que iriam ao jogo, antes do limite do estádio. No clube do gestor, ingresso acima do preço justo afasta mais gente. */
  procuraPorIngresso(casa: Clube, reputacaoDoVisitante: number, preco = casa.precoIngresso): number {
    return casa.torcida * 1000 * 0.0065 * (0.7 + casa.reputacao / 200) * (1 + reputacaoDoVisitante / 300) * Math.sqrt(30 / preco) * (casa.id === this.estado.gestor.clubeId ? this.gestao.fugaPorPreco(casa, preco) * this.patrocinios.publico(casa) : 1);
  }
  multDoGestor() { const c = this.clubeDoGestor(); return c ? this.multReceita(c) : 1; }
  mesesRestantesTemporada(): number {
    return Math.max(0, (this.estado.calendario.fimTemporada - this.estado.dia) / 30);
  }

  registrarGastoTransferencia(valor: number) { this.orcamento().gasto += Math.round(valor); }
  registrarVendaTransferencia(valor: number) { this.orcamento().vendas += Math.round(valor); }

  // categorias de base (clube do gestor)
  /** Garotos da base do clube atual do gestor. */
  base(): Jogador[] {
    const gid = this.estado.gestor.clubeId;
    return (this.estado.base ?? []).filter((j) => j.clubeId === gid);
  }

  /** Garotos com novidade: quem chegou e quem ficou pronto depois da última visita à tela. Deixar na base não é pendência. */
  novosNaBase(): Jogador[] { return this.base().filter((j) => j.vistoBase !== (j.avisoBase ?? '')); }
  verBase() { for (const j of this.base()) j.vistoBase = j.avisoBase ?? ''; }

  private formarBaseInicial(clubeId: string) {
    const e = this.estado;
    const clube = this.clube(clubeId);
    e.base = (e.base ?? []).filter((j) => j.clubeId === clubeId);
    if (e.base.length) return;
    const n = 3 + Math.floor(clube.nivelBase / 30);
    for (let i = 0; i < n; i++) this.novoGaroto(clubeId, 0.05);
  }

  /** Um garoto novo na base: 15 a 18 anos, de qualquer posição e muitas vezes de outro país. */
  private novoGaroto(clubeId: string, chanceJoia: number): Jogador { return this.entrarNaBase(this.criarGaroto(clubeId, { joia: chanceJoia, filosofia: true })); }
  garotoDaPeneira(): Jogador { return this.novoGaroto(this.estado.gestor.clubeId!, 0.08); }
  entrarNaBase(j: Jogador): Jogador { (this.estado.base ??= []).push(j); if (j.conhecido === undefined) this.vidaDaBase.chegou(j); return j; }
  /** Cria o garoto sem pôr na base: é assim que o olheiro traz as fichas. */
  criarGaroto(clubeId: string, op: { joia: number; nacionalidade?: string; posicoes?: Posicao[]; idade?: [number, number]; alvo?: number; bonus?: number; atributos?: AtributoJogo[]; filosofia?: boolean }): Jogador {
    const e = this.estado, clube = this.clube(clubeId), faixa = op.idade ?? BASE.idade, idade = this.rng.int(faixa[0], faixa[1]), fil = op.filosofia && clubeId === e.gestor.clubeId ? BASE.filosofias.find((f) => f.id === e.filosofiaBase) : undefined;
    const [pos] = this.rng.weighted(COMPOSICAO_ELENCO.filter(([p]) => !op.posicoes?.length || op.posicoes.includes(p as Posicao)), ([p, n]) => n * (fil?.pos.includes(p) ? BASE.filosofiaForca.peso : 1)), alvo = 25 + clube.nivelBase * 0.2 + this.rng.normal(0, 6) + (idade - 15) * 3.5 + (op.alvo ?? 0);
    const j = gerarJogador(this.ctx(), { posicao: pos as Posicao, alvo, idade, clubeId, nacionalidade: op.nacionalidade ?? paisDoGaroto(this, clubeId, this.rng), anosContrato: 3, bonusPotencial: (clube.nivelBase - 50) / 6 + (op.bonus ?? 0) + (this.rng.chance(op.joia) ? 14 : 0) });
    for (const a of [...(op.atributos ?? []), ...((fil?.atr ?? []) as AtributoJogo[])]) if (pos !== 'GOL') j.atr[a] = clamp(Math.round(j.atr[a] + BASE.filosofiaForca.bonus), 1, 99);
    j.contrato = { salario: Math.round(salarioPorOverall(overall(j), idade) * 0.5 / 500) * 500 + 1500, fim: e.temporada + 2 }; j.ovrTemporada = Math.round(overall(j));
    if (!op.filosofia) this.vidaDaBase.chegou(j); return j;
  }

  private mesDaBase() {
    const e = this.estado;
    const clube = this.clubeDoGestor();
    if (!clube) return;
    e.base = (e.base ?? []).filter((j) => j.clubeId === clube.id);
    const ajuda = 1 + this.comissao.ganho('jovens'); this.vidaDaBase.mensal();
    for (const j of e.base) {
      const antes = overallAtributos(j.atr, j.posicao); evoluirMensal(this.rng, j, this.idade(j), Math.round((clube.nivelBase + clube.nivelTreino) / 2), 200, 0, ritmoDaBase(antes) * ajuda);
      const subiu = overallAtributos(j.atr, j.posicao) - antes; j.ganhoMes = Math.round((j.ganhoMes === undefined ? subiu : j.ganhoMes * 0.6 + subiu * 0.4) * 100) / 100;
      const o = Math.round(overall(j)); if (o > j.potEstimado[0]) j.potEstimado = [o, Math.max(o, j.potEstimado[1])];
      const c = conselhoDaBase(this, j); if ((c.id === 'suba' || c.id === 'empreste') && !(j.avisosBase ?? (j.avisoBase ? [j.avisoBase] : [])).includes(c.id)) { j.avisosBase = [...(j.avisosBase ?? (j.avisoBase ? [j.avisoBase] : [])), c.id]; j.avisoBase = c.id; this.mensagem('comissao', `Base: ${j.apelido}. ${c.titulo}`, `${j.nome} (${j.posicao}, ${this.idade(j)} anos) está com geral ${o}. ${c.texto}`, false); }
    }
    if (e.base.length < BASE.maximo && this.rng.chance(BASE.chegadaMensal)) {
      const j = this.novoGaroto(clube.id, 0.04), idadeJ = this.idade(j);
      this.mensagem('comissao', `Olheiros: ${j.apelido} chegou à base`, `Os olheiros trouxeram ${j.nome} (${j.posicao}, ${idadeJ} anos, ${j.nacionalidade}). Potencial estimado: ${j.potEstimado[0]}–${j.potEstimado[1]}.`, false);
    }
  }

  /** Promove um garoto da base ao elenco profissional (contrato de 3 anos). */
  /** Salário do garoto ao subir para o profissional: a mesma conta na tela e no contrato. */
  salarioAoSubir(j: Jogador): number { return Math.max(j.contrato?.salario ?? 0, Math.round(salarioPorOverall(Math.round(overall(j)), this.idade(j)) * 0.6 / 500) * 500 + 1500); }
  promoverDaBase(id: string): ResultadoContratacao {
    const e = this.estado;
    const clube = this.clubeDoGestor();
    const j = this.base().find((x) => x.id === id);
    if (!clube || !j) return { ok: false, motivo: 'Jogador não está na base.' };
    if (this.elenco(clube.id).length >= regrasMercado.maxElenco) return { ok: false, motivo: `Elenco cheio (máximo ${regrasMercado.maxElenco}). Libere uma vaga antes.` };
    e.base = (e.base ?? []).filter((x) => x.id !== id);
    j.contrato = { salario: this.salarioAoSubir(j), fim: e.temporada + 2 };
    e.jogadores[j.id] = j; this.invalidarElencos();
    j.ovrTemporada = Math.round(overall(j)); j.daBaseDe = clube.id;
    return { ok: true, motivo: `${j.apelido} foi promovido ao profissional: contrato até ${j.contrato.fim} por ${dinheiro(j.contrato.salario)}/mês.` };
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
    if (!j || (j.clubeId !== this.estado.gestor.clubeId)) return;
    if (!plano || plano.foco === 'equilibrado') delete j.plano; else j.plano = plano;
  }

  /** Quanto o banco empresta agora (depende da receita e do que o clube já deve). */
  limiteEmprestimo(clube: Clube): number {
    const receita = receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]);
    const jaDeve = (clube.financas.dividas ?? []).filter((d) => d.emprestimo).reduce((s, d) => s + d.saldoDevedor, 0);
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
    if (valor > limite) return { ok: false, motivo: `O banco aprova no máximo ${dinheiro(limite)} agora.` };
    const parcela = this.parcelaEmprestimo(valor, meses);
    clube.financas.dividas = [...(clube.financas.dividas ?? []), {
      id: this.novoId('d'), descricao: `Empréstimo bancário (${meses} meses)`, saldoDevedor: valor, juros: this.estado.modo.jurosEmprestimo, parcela, emprestimo: true,
    }];
    this.lancar(clube, 'Empréstimo bancário', valor);
    this.mensagem('diretoria', 'Empréstimo aprovado', `O banco liberou ${dinheiro(valor)}. Serão ${meses} parcelas de ${dinheiro(parcela)}.`, false);
    return { ok: true, motivo: `Empréstimo de ${dinheiro(valor)} aprovado: ${meses}x de ${dinheiro(parcela)}.` };
  }

  /** Paga o restante de uma dívida de uma vez, se houver caixa. */
  quitarDivida(id: string): ResultadoContratacao {
    const clube = this.clubeDoGestor();
    const d = clube?.financas.dividas?.find((x) => x.id === id);
    if (!clube || !d) return { ok: false, motivo: 'Dívida não encontrada.' };
    if (clube.financas.saldo < d.saldoDevedor) return { ok: false, motivo: `Faltam ${dinheiro(d.saldoDevedor - clube.financas.saldo)} em caixa para quitar.` };
    this.lancar(clube, 'Quitação de dívidas', -d.saldoDevedor);
    clube.financas.dividas = clube.financas.dividas!.filter((x) => x.id !== id);
    return { ok: true, motivo: `${d.descricao} quitada.` };
  }

  /** Aporte do gestor (opção da nova carreira: injetar dinheiro no clube). */
  injetarDinheiro(clubeId: string, valor: number): ResultadoContratacao {
    const clube = this.estado.clubes[clubeId];
    valor = Math.min(Math.round(valor), Math.max(0, REGRAS_GESTAO.aporte.maximo - (this.estado.gestor.aportes ?? 0)));
    if (!clube || !(valor > 0)) return { ok: false, motivo: (this.estado.gestor.aportes ?? 0) >= REGRAS_GESTAO.aporte.maximo ? `Você já pôs o máximo de ${dinheiro(REGRAS_GESTAO.aporte.maximo)} nesta carreira.` : 'Valor inválido.' };
    this.lancar(clube, 'Aporte do gestor', valor);
    this.estado.gestor.aportes = (this.estado.gestor.aportes ?? 0) + valor;
    const espaco = Math.round(valor * REGRAS_GESTAO.aporte.salarioPorValor / 1000) * 1000;
    clube.financas.limiteFolha += espaco; clube.financas.saldo += espaco * REGRAS_GESTAO.aporte.mesesPagos; // os salários dos reforços não comem a verba
    if (clubeId === this.estado.gestor.clubeId) this.orcamento().verba += valor;
    return { ok: true, motivo: `${dinheiro(valor)} a mais para contratar no ${clube.nomeCurto}, e o limite de salários subiu ${dinheiro(espaco)} por mês para caber quem chegar.` };
  }

  private renegociar(clube: Clube, descricao: string) {
    const receita = receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]);
    const rombo = Math.round(-clube.financas.saldo + receita), juros = 0.01, meu = clube.id === this.estado.gestor.clubeId;
    // no clube do gestor, cada acordo novo engole os anteriores: uma dívida só, em vez de uma por mês. Com "Renegocia", o que passa do que o clube conseguiria pagar é perdoado
    const outros = clube.financas.dividas ?? [], velhos = meu ? outros.filter((d) => d.acordo || /^(Renegociação com credores|Resgate da diretoria)$/.test(d.descricao)) : [], junto = rombo + velhos.reduce((s, d) => s + d.saldoDevedor, 0);
    const saldoDevedor = meu && this.estado.modo.falencia === 'renegociar' ? Math.min(junto, Math.round(receita * REGRAS_GESTAO.acordo.mesesDeReceita)) : junto;
    clube.financas.dividas = [...outros.filter((d) => !velhos.includes(d)), {
      id: this.novoId('d'), descricao, saldoDevedor, juros, emprestimo: false, parcela: Math.round(saldoDevedor * (juros + 1 / 72)), ...(meu ? { acordo: true } : {}),
    }];
    this.lancar(clube, 'Renegociação de dívidas', rombo);
    if (clube.id !== this.estado.gestor.clubeId) { // o acordo com os credores passa pela folha: antes a dívida só crescia
      const l = this.elenco(clube.id).filter((j) => j.contrato); for (const j of l) j.contrato!.salario = Math.max(regrasMercado.salarios.minimo, Math.round((j.contrato!.salario * 0.88) / 500) * 500); clube.financas.limiteFolha = Math.round(folhaSalarial(this.elenco(clube.id)) / 1000) * 1000;
    }
    clube.financas.mesesNoVermelho = 0;
  }

  /** Opção "A diretoria cobre": quem põe dinheiro e contrata caro não vira devedor. O caixa volta para um mês de receita, e o aviso vem uma vez por temporada. */
  private diretoriaCobre(clube: Clube) {
    const f = clube.financas, g = this.estado.gestor; f.mesesNoVermelho = 0; if (f.saldo >= 0) return;
    const receita = receitaMensalBase(clube, this.estado.competicoes[clube.divisaoId]), falta = Math.round(-f.saldo + receita * REGRAS_GESTAO.cobre.mesesEmCaixa); this.lancar(clube, 'Aporte da diretoria', falta);
    if (g.resgateTemporada !== this.estado.temporada) { g.resgateTemporada = this.estado.temporada; this.mensagem('diretoria', 'A diretoria cobriu o caixa', `Os salários passaram do que o clube arrecada, e a diretoria pôs ${dinheiro(falta)} para fechar o mês. Ela faz isso sempre que faltar, sem dívida e sem cobrança. Para trocar essa regra, abra as Configurações.`, false); }
  }
  private verificarInsolvencia(clube: Clube) {
    const f = clube.financas;
    if (this.estado.modo.falencia === 'cobre' && clube.id === this.estado.gestor.clubeId) { this.diretoriaCobre(clube); return; }
    if (f.saldo >= this.limiteCredito(clube)) { f.mesesNoVermelho = 0; return; }
    f.mesesNoVermelho = (f.mesesNoVermelho ?? 0) + 1;
    const g = this.estado.gestor;
    const doGestor = clube.id === g.clubeId;
    if (!doGestor) { if (f.mesesNoVermelho >= 2) this.renegociar(clube, 'Renegociação com credores'); return; }
    const modo = this.estado.modo;
    if (modo.falencia === 'renegociar') {
      this.renegociar(clube, 'Renegociação com credores');
      this.mensagem('diretoria', 'Dívidas renegociadas', 'O caixa estourou o limite. A diretoria renegociou com os credores e o rombo virou parcelas mensais. A sua carreira não corre risco por causa disso.', true);
      return;
    }
    if (f.mesesNoVermelho === 1) {
      this.mensagem('diretoria', 'Alerta de insolvência', `O caixa passou do limite de crédito (${dinheiro(this.limiteCredito(clube))}). Venda jogadores, reduza a folha ou peça um empréstimo. Se a situação continuar, ${modo.falencia === 'fimDeCarreira' ? 'o clube pode decretar falência' : 'a diretoria vai intervir'}.`, true);
      return;
    }
    if (f.mesesNoVermelho === 2) {
      this.mensagem('diretoria', 'Último aviso financeiro', modo.falencia === 'resgate' ? 'Se o caixa não voltar para dentro do limite em um mês, a diretoria intervém e a confiança no seu trabalho cai.' : 'Os credores ameaçam pedir a falência do clube. Você tem um mês para colocar o caixa dentro do limite.', true);
      return;
    }
    if (modo.falencia === 'resgate') { // a diretoria salva sempre: quem encerra a carreira é só a opção "Fim da carreira"
      const outraVez = g.resgateTemporada === this.estado.temporada; g.resgateTemporada = this.estado.temporada;
      this.renegociar(clube, 'Resgate da diretoria');
      this.mudarConfianca(-20);
      this.mensagem('diretoria', 'A diretoria interveio', `${outraVez ? 'De novo, a' : 'A'} diretoria renegociou as dívidas para salvar o clube. A confiança no seu trabalho caiu bastante: reduza a folha ou venda jogadores.`, true);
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
    const marcar = (k: string) => { avisos[k] = e.dia; };
    const comp = e.competicoes[clube.divisaoId];
    const receita = receitaMensalBase(clube, comp);
    const folha = folhaSalarial(this.elenco(clube.id));
    const parcelas = (clube.financas.dividas ?? []).reduce((s, d) => s + d.parcela, 0);
    const resultadoMes = receita - folha - custoEstruturaMensal(clube) - parcelas;
    if (folha > clube.financas.limiteFolha && pode('folha')) {
      marcar('folha');
      this.mensagem('diretoria', 'Folha acima do limite', `A folha (${dinheiro(folha)}) passou do limite combinado (${dinheiro(clube.financas.limiteFolha)}). Sugestão: negocie a saída de reservas caros ou evite novas contratações por enquanto.`, true);
    }
    if (resultadoMes < 0 && clube.financas.saldo + resultadoMes * 4 < this.limiteCredito(clube) && pode('caixa')) {
      marcar('caixa');
      this.mensagem('diretoria', 'Projeção de caixa negativa', `No ritmo atual o clube perde cerca de ${dinheiro(-resultadoMes)} por mês e estoura o limite em poucos meses. Opções: reduzir a folha, vender um jogador ou pedir um empréstimo na tela de Finanças.`, true);
    }
    if (g.confianca < 35 && pode('confianca')) {
      marcar('confianca');
      const machucados = this.elenco(clube.id).filter((j) => j.lesaoDias > 0).length;
      this.mensagem('comissao', 'Conversa com a comissão técnica', `A pressão aumentou. ${machucados >= 3 ? `Temos ${machucados} lesionados: vale rodar o elenco e poupar quem está com condição baixa. ` : ''}Uma mentalidade mais equilibrada e escalar os jogadores mais em forma costuma estabilizar os resultados.`, true);
    }
  }

  private multReceita(clube: Clube): number {
    return clube.id === this.estado.gestor.clubeId ? this.estado.modo.multReceitaGestor * (1 + this.vivencia.talento('financista') * 0.02) : 1;
  }

  lancar(clube: Clube, rubrica: string, valor: number) {
    clube.financas.saldo += valor;
    const alvo = valor >= 0 ? clube.financas.receitasTemporada : clube.financas.despesasTemporada;
    alvo[rubrica] = (alvo[rubrica] ?? 0) + Math.abs(valor);
    if (clube.id === this.estado.gestor.clubeId) this.gestao.anotar(rubrica, valor);
  }

  // partidas
  /** Escolha do gestor para o jogo de hoje: time completo, misto ou reservas. Volta ao completo depois do jogo. */
  rodizioHoje: Rodizio = 'completo';

  /** Quantos reservas cabem no banco num jogo desta competição. */
  limiteBanco(competicaoId?: string | null): number {
    if (ehSelecao(this.estado.gestor.clubeId)) return limiteDoBanco(null, true);
    const c = competicaoId ? this.estado.competicoes[competicaoId] : undefined;
    return limiteDoBanco(c?.continental ? null : c?.pais ?? (competicaoId ? this.copas.regra(competicaoId)?.pais : null));
  }

  /** O time que um clube poria em campo hoje, só para olhar: não promove garoto nem mexe em nada. */
  entradaPrevista(clubeId: string): { tatica: Tatica; titulares: Titular[]; banco: Jogador[] } { const c = this.clube(clubeId), meu = clubeId === this.estado.gestor.clubeId, tatica = meu ? c.tatica : this.tecnico.base(clubeId), e = escalar(this.elenco(clubeId), tatica, undefined, meu ? this.pesoDaComissao() : undefined); return { tatica, titulares: e.titulares, banco: e.banco }; }
  entradaTime(clubeId: string, partida?: Partida): TimeEntrada {
    const clube = this.clube(clubeId);
    const elenco = this.elenco(clubeId), limite = this.limiteBanco(partida?.competicaoId);
    const meu = clubeId === this.estado.gestor.clubeId;
    const plano = partida && !meu ? this.tecnico.plano(clubeId, partida) : null;
    const tatica = plano?.tatica ?? (meu ? clube.tatica : { ...clube.tatica, escalacao: null });
    const esc = plano ?? (partida && this.rodizioHoje !== 'completo' ? this.tecnico.poupar(clubeId, this.rodizioHoje) : escalar(elenco, tatica, limite, clubeId === this.estado.gestor.clubeId ? this.pesoDaComissao() : undefined));
    while (esc.titulares.length < 11) {
      const vaga = esc.titulares.length, falta = vagasDaTatica(tatica).map((v, i) => ({ v, i })).filter((x) => !esc.titulares.some((t) => t.vaga === x.i)), onde = falta[0] ?? { v: { pos: 'MC' as Posicao }, i: vaga };
      // no seu clube, quem completa o time é a base
      const garoto = meu ? this.base().filter((j) => j.lesaoDias <= 0 && (j.posicao === 'GOL') === (onde.v.pos === 'GOL')).sort((a, b) => overall(b, onde.v.pos) - overall(a, onde.v.pos))[0] : undefined;
      if (garoto && this.promoverDaBase(garoto.id).ok) { esc.titulares.push({ jogador: garoto, vaga: onde.i }); this.mensagem('comissao', `${garoto.apelido}, da base, completou o time`, `Faltava gente disponível para o jogo, e ${garoto.nome} (${garoto.posicao}) subiu para o profissional.`, true, garoto.id); continue; }
      const jovem = gerarJogador(this.ctx(), { posicao: onde.v.pos, alvo: 35, idade: 17, clubeId, nacionalidade: this.nacaoDoClube(clubeId), anosContrato: 1 });
      this.estado.jogadores[jovem.id] = jovem; this.invalidarElencos();
      esc.titulares.push({ jogador: jovem, vaga: onde.i });
    }
    return { clubeId, tatica, titulares: esc.titulares, banco: esc.banco.slice(0, limite), reage: plano?.reage, lesao: meu ? this.riscoDeLesao : undefined, tecnico: meu && this.estado.gestor.tracos?.length ? { cria: this.vivencia.traco('cria'), cede: this.vivencia.traco('cede'), cansa: this.vivencia.traco('cansaco'), bolaParada: this.vivencia.traco('bolaParada') } : undefined, cartao: meu ? (1 - 0.06 * this.vivencia.talento('disciplinador')) * this.vivencia.traco('cartoes') : undefined, animo: meu ? (partida?.prelecao?.animo ?? 0) + this.decisao.animo(partida) || undefined : this.sucesso.empenho(partida, clubeId) || undefined, fala: meu ? partida?.prelecao?.fases : undefined };
  }

  private _arbitros: { nome: string; uf: string; elite: boolean }[] | null = null;
  /** Lista de árbitros: do pacote, ou nomes gerados para universos fictícios. */
  arbitros() {
    if (this._arbitros) return this._arbitros;
    const doPacote = this.pacote.arbitros;
    if (doPacote?.length) return (this._arbitros = doPacote.map((a) => ({ nome: a.nome, uf: a.uf, elite: !!a.elite })));
    const lista: { nome: string; uf: string; elite: boolean }[] = [];
    const n = this.pacote.nomes, s = this.pacote.sobrenomes;
    for (let i = 0; i < 26; i++) {
      const h = hashString(`arbitro:${this.estado.semente}:${i}`);
      lista.push({ nome: `${n[h % n.length]} ${s[(h >>> 8) % s.length]} ${s[(h >>> 16) % s.length]}`, uf: '', elite: i < 16 });
    }
    return (this._arbitros = lista);
  }

  private arbitroDeFora(p: Partida, comp?: Competicao): { nome: string; uf: string; rigor: number } | null {
    const casa = this.paisDo(p.mandanteId), fora = this.paisDo(p.visitanteId);
    if (casa === 'BRA' && fora === 'BRA') return null;
    this.nacaoDoClube(p.mandanteId);
    const h = hashString(`arbitro:${this.estado.semente}:${casa === fora ? casa + (hashString(p.id) % 14) : p.id}`);
    const neutros = [...this._nacoes!.keys()].filter((x) => x !== casa && x !== fora), pais = casa === fora ? casa : neutros[h % neutros.length] ?? casa;
    const nacao = this._nacoes!.get(pais);
    if (!nacao) return null;
    const { nome } = nomeAleatorio(criarRng(h), this.pacote, nacao);
    return { nome, uf: comp?.continental || casa !== fora ? nacao : '', rigor: 0.78 + (hashString(`rigor:${nome}`) % 50) / 100 };
  }

  /** Árbitro escalado para a partida (fixo por partida) e seu rigor com cartões. */
  arbitroDe(p: Partida): { nome: string; uf: string; rigor: number } {
    const comp = this.estado.competicoes[p.competicaoId];
    const mult = this.estado.modo.multCartoes ?? 0.7, estrangeiro = this.arbitroDeFora(p, comp);
    if (estrangeiro) return { ...estrangeiro, rigor: estrangeiro.rigor * mult };
    const todos = this.arbitros();
    const elite = !comp || comp.nivel === 1 || (p.fase && ['semi', 'final', 'Semifinal', 'Final'].some((f) => p.fase!.includes(f)));
    const pool = todos.filter((a) => a.elite === !!elite).length ? todos.filter((a) => a.elite === !!elite) : todos;
    const a = p.arbitro ? (todos.find((x) => x.nome === p.arbitro) ?? pool[hashString(p.id) % pool.length]) : pool[hashString(p.id) % pool.length];
    const rigor = (0.78 + (hashString(`rigor:${a.nome}`) % 50) / 100) * mult;
    return { nome: a.nome, uf: a.uf, rigor };
  }

  /** Custo de subir um ponto de estrutura: fica mais caro quanto mais alto o nível. */
  custoPontoEstrutura(nivel: number): number {
    return Math.round(400000 * Math.pow(1.045, nivel - 30) / 10000) * 10000;
  }

  private aplicarInvestimento(clube: Clube, tipo: 'treino' | 'base', valor: number): number {
    let resto = valor, pontos = 0;
    const chave = tipo === 'treino' ? 'nivelTreino' : 'nivelBase';
    while (clube[chave] < 95 && resto >= this.custoPontoEstrutura(clube[chave])) { resto -= this.custoPontoEstrutura(clube[chave]); clube[chave]++; pontos++; }
    const gasto = valor - resto;
    if (gasto > 0) this.lancar(clube, tipo === 'treino' ? 'Investimento no CT' : 'Investimento na base', -gasto);
    return pontos;
  }

  /** O gestor investe no CT (evolução dos jogadores) ou na base (qualidade dos garotos promovidos). */
  investir(tipo: 'treino' | 'base', valor: number): { ok: boolean; motivo: string } {
    const clube = this.clubeDoGestor();
    if (!clube) return { ok: false, motivo: 'Sem clube.' };
    if (valor <= 0 || valor > clube.financas.saldo) return { ok: false, motivo: 'O caixa não comporta esse investimento.' };
    const antes = tipo === 'treino' ? clube.nivelTreino : clube.nivelBase;
    const pontos = this.aplicarInvestimento(clube, tipo, valor);
    if (!pontos) return { ok: false, motivo: `Valor insuficiente: o próximo nível custa ${dinheiro(this.custoPontoEstrutura(antes))}.` };
    if (pontos >= 3) this.mudarConfianca(1);
    return { ok: true, motivo: `${tipo === 'treino' ? 'CT' : 'Base'} passou de ${antes} para ${antes + pontos}.` };
  }

  private *simularAosPoucos(lista: Partida[]): Generator<void, void> {
    for (const p of lista) { this.simularUma(p); yield; }
    this.suspensoes.atualizar();
    this.fecharDia(lista);
  }

  private limparEventosAntigos() {
    const principais = new Set(['inicio', 'intervalo', 'prorroga', 'meioProrroga', 'fim', 'gol', 'amarelo', 'vermelho', 'lesao', 'substituicao', 'penalti', 'defesa', 'fora', 'finalizacao', 'bloqueio']);
    for (const p of this.estado.partidas) if (p.eventos && p.eventos.length > 200) p.eventos = p.eventos.filter((ev) => principais.has(ev.tipo));
  }

  /** Tempo, gramado, altitude e viagem deste jogo; ausente quando a opção está desligada. */
  condicoesDe(p: Partida): Condicoes | undefined {
    const c = condicoesDaCarreira(this, this.clube(p.mandanteId), this.clube(p.visitanteId), p.dia, p.id); // em campo neutro ninguém leva a vantagem da altitude ou da viagem
    return c && this.copas.neutro(p) ? { ...c, altitude: Math.min(c.altitude, 800), subiu: [0, 0], viagem: [0, 0] } : c;
  }

  private simularUma(p: Partida) {
    const gid = this.estado.gestor.clubeId;
    const detalhada = p.mandanteId === gid || p.visitanteId === gid;
    const m = this.entradaTime(p.mandanteId, p);
    const v = this.entradaTime(p.visitanteId, p);
    const rapido = !detalhada && this.paisDo(p.mandanteId) !== 'BRA' && this.paisDo(p.visitanteId) !== 'BRA';
    if (rapido) { this.aplicarResultado(p, simularRapido(m, v, derivarSemente(this.estado.semente, p.id), this.copas.neutro(p), this.condicoesDe(p), fatorDePenaltis(p.competicaoId), this.vaiAProrrogacao(p) ? this.copas.daIda(p) ?? [0, 0] : null), m, v, false); return; }
    const arb = this.arbitroDe(p);
    p.arbitro = arb.nome;
    const r = simularPartida({ mandante: m, visitante: v, semente: derivarSemente(this.estado.semente, p.id), registrarEventos: detalhada, rigorArbitro: arb.rigor, vale: this.quantoVale(p), decisivo: this.semEmpate(p), condicoes: this.condicoesDe(p), penaltis: fatorDePenaltis(p.competicaoId), neutro: this.copas.neutro(p), vantagem: this.copas.daIda(p) ?? undefined, prorroga: this.vaiAProrrogacao(p) });
    this.aplicarResultado(p, r, m, v, detalhada);
  }

  private fecharDia(lista: Partida[]) {
    this.copas.aposJogos(lista);
    this.copas.verificarGatilhos();
    const gid = this.estado.gestor.clubeId;
    const minha = lista.find((p) => p.mandanteId === gid || p.visitanteId === gid);
    if (minha) { this.rodizioHoje = 'completo'; this.conquistas.aposJogo(minha); this.vivencia.aposJogo(minha); this.vidaDoClube.aposJogo(minha); this.decisao.aposJogo(minha); this.metas.verificar(); }
  }

  private aplicarResultado(p: Partida, r: ResultadoPartida, m: TimeEntrada, v: TimeEntrada, detalhada: boolean) {
    const meuTime = [m, v].find((t) => t.clubeId === this.estado.gestor.clubeId); if (meuTime) { const vagas = vagasDaTatica(meuTime.tatica); this.treino.aposJogo(new Map(meuTime.titulares.map((t) => [t.jogador.id, vagas[t.vaga]?.pos ?? t.jogador.posicao])), new Map(r.participacoes.map((x) => [x.jogadorId, x.nota]))); }
    const e = this.estado;
    p.jogada = true;
    p.placar = r.placar;
    p.gols = r.gols;
    p.estat = r.estat;
    if (detalhada) {
      p.notas = Object.fromEntries(r.participacoes.map((x) => [x.jogadorId, x.nota]));
      p.escalacoes = [m.titulares.map((t) => t.jogador.id), v.titulares.map((t) => t.jogador.id)];
      p.eventos = r.eventos;
      const { mentalidade, pressao, linha, ritmo, estilo } = (p.mandanteId === e.gestor.clubeId ? m : v).tatica;
      p.taticaGestor = { mentalidade, pressao, linha, ritmo, estilo };
    }
    if (r.prorroga) p.prorroga = true;
    this.premios.anotar(p, r.participacoes);
    const jogaram = new Set(r.participacoes.map((x) => x.jogadorId));
    this.suspensoes.aposJogo(p.competicaoId, [p.mandanteId, p.visitanteId], r.participacoes.flatMap((x) => (e.jogadores[x.jogadorId] && (x.amarelos > 0 || x.vermelho) ? [{ j: e.jogadores[x.jogadorId], amarelos: x.amarelos, vermelho: x.vermelho }] : [])), jogaram);
    for (const x of r.participacoes) {
      const j = e.jogadores[x.jogadorId];
      if (!j) continue;
      if (x.minutos > 0) j.temporada.jogos++;
      j.temporada.minutos += x.minutos;
      j.temporada.gols += x.gols;
      j.temporada.assistencias += x.assistencias;
      if (x.minutos > 0) j.temporada.notaSoma += x.nota;
      if (x.minutos > 0) crescerNoJogo(j, this.idade(j), x.minutos, x.nota, j.clubeId === e.gestor.clubeId ? 1 : EVOLUCAO.arranque.outros);
      j.condicao = x.condicaoFinal; this.treino.jogou(j, x.minutos);
      if (x.amarelos > 0 && !x.vermelho) j.temporada.amarelos += 1;
      if (x.vermelho) j.temporada.vermelhos++;
      if (x.lesionado) this.lesionar(j);
      else if (x.minutos > 0) this.talvezLesaoPorDesgaste(j, x.minutos);
      const venceu = (x.lado === 0 ? 1 : -1) * Math.sign(r.placar[0] - r.placar[1]);
      j.moral = clamp(j.moral + venceu * 3 + (x.nota - 6.5) * 2, 0, 100);
    }
    { const meu = e.gestor.clubeId; if (meu && (p.mandanteId === meu || p.visitanteId === meu)) { const l = p.mandanteId === meu ? 0 : 1, d = this.forcaElenco(meu) - this.forcaElenco(l ? p.mandanteId : p.visitanteId), q = porQueNaoGanhou(r, l, meu, d + (l ? -2 : 2), (id) => e.jogadores[id]?.apelido ?? ''); if (q.length) p.porQue = q; } }
    this.patrocinios.aposJogo(p);
    { const cobra = p.prelecao && !p.prelecao.fases?.length ? 0 : falaDaPrelecao((p.prelecao?.tom ?? 'nenhuma') as Prelecao).semVencer ?? 0, meu = e.gestor.clubeId; if (cobra && meu && Math.sign(r.placar[0] - r.placar[1]) * (p.mandanteId === meu ? 1 : -1) <= 0) for (const j of this.elenco(meu)) j.moral = clamp(j.moral + cobra, 0, 100); }
    const mand = this.clube(p.mandanteId);
    const vis = this.clube(p.visitanteId);
    // gigante na cidade pequena: a torcida dele que mora por ali também vai
    const demanda = this.procuraPorIngresso(mand, vis.reputacao) + (vis.reputacao > mand.reputacao + 15 ? this.procuraPorIngresso(vis, mand.reputacao) * 0.15 : 0);
    const neutro = this.copas.neutro(p), publico = Math.round(Math.min(neutro ? this.copas.sede(p).lugares : this.vidaDoClube.lugares(mand), (neutro ? demanda + this.procuraPorIngresso(vis, mand.reputacao) : demanda) * this.vidaDoClube.publicoDe(p) * this.rng.range(0.8, 1.15)));
    p.publico = publico;
    if (neutro) for (const c of [mand, vis]) this.lancar(c, 'Bilheteria', Math.round((publico / 2) * c.precoIngresso * this.multReceita(c)));
    else this.lancar(mand, 'Bilheteria', Math.round(publico * mand.precoIngresso * this.multReceita(mand)));
    const gid = e.gestor.clubeId;
    if (gid && (p.mandanteId === gid || p.visitanteId === gid)) this.avaliarGestorAposJogo(p);
  }

  /** Depois do jogo: cansaço e sequência de partidas podem causar lesões leves. Volta antecipada pode ter recaída. */
  private talvezLesaoPorDesgaste(j: Jogador, minutos: number) {
    const d = RL.desgaste;
    const hoje = this.estado.dia;
    j.ultimosJogos = [...(j.ultimosJogos ?? []).filter((x) => hoje - x < d.janelaDias), hoje].slice(-4);
    if (j.riscoRecaida) {
      j.riscoRecaida = false;
      if (this.rng.chance(RL.voltaAntecipada.chanceRecaida)) { this.lesionar(j, true, 'Recaída'); return; }
    }
    const naJanela = j.ultimosJogos.length;
    let chance = d.chanceBase * d.multPorJogoNaJanela[Math.min(naJanela, d.multPorJogoNaJanela.length - 1)] * (minutos / 90);
    if (j.condicao < d.condicaoLimite) chance *= 1 + (d.condicaoLimite - j.condicao) * d.multPorPontoAbaixoDoLimite;
    if (this.idade(j) >= 31) chance *= d.multIdade31;
    chance *= 0.6 + j.ocultos.propensaoLesao / 125;
    if (j.clubeId === this.estado.gestor.clubeId) chance *= this.riscoDeLesao;
    if (this.rng.chance(chance)) this.lesionar(j, true);
  }

  /** A dificuldade e o preparador mudam a CHANCE de lesão do seu time. O tamanho dela é o da vida real. */
  private get riscoDeLesao() { return (0.4 + 0.6 * this.estado.modo.multLesoes) * (1 - this.vivencia.talento('preparador') * 0.08) * this.vivencia.traco('lesao'); }
  /** Lesão que veio de fora do clube (seleção). */
  machucar(j: Jogador) { this.lesionar(j); }
  geralDe(j: Jogador, pos?: Posicao): number { return Math.round(overall(j, pos)); }

  private lesionar(j: Jogador, desgaste = false, prefixo = '') {
    const l = this.rng.weighted(desgaste ? RL.desgaste.tipos : RL.noLance, (x) => x.peso);
    j.lesaoTratada = false;
    j.riscoRecaida = false;
    const modo = j.clubeId === this.estado.gestor.clubeId ? 1 - this.comissao.ganho('medico') : 1;
    const dias = Math.max(1, Math.min(RL.maximo, Math.round(this.rng.range(l.min, l.max) * (0.85 + j.ocultos.propensaoLesao / 330) * modo)));
    j.lesaoDias = dias;
    j.lesaoNome = prefixo ? `${prefixo}: ${l.nome.toLowerCase()}` : l.nome;
    if (j.clubeId === this.estado.gestor.clubeId) {
      const dica = dias >= RL.tratamento.minimoDias ? '\nNa ficha do jogador dá para pedir tratamento intensivo ao departamento médico.' : '';
      this.mensagem('comissao', `Lesão: ${j.apelido}`, `${j.nome} sofreu ${j.lesaoNome.toLowerCase()}${desgaste && !prefixo ? ' (desgaste físico)' : ''} e deve ficar fora por cerca de ${dias} dias.${dica}`, dias >= 14);
    }
  }

  // departamento médico
  /** Custo e dias que o tratamento intensivo economizaria (ou o motivo de não poder). */
  avaliarTratamento(j: Jogador): { pode: boolean; custo: number; dias: number; motivo: string } {
    const t = RL.tratamento;
    const custo = Math.round(clamp((j.contrato?.salario ?? 0) * t.custoPorSalario, t.custoMinimo, t.custoMaximo) / 1000) * 1000;
    const dias = Math.max(1, Math.min(t.maxDiasReduzidos, Math.round(j.lesaoDias * t.reducao)));
    if (j.clubeId !== this.estado.gestor.clubeId) return { pode: false, custo, dias, motivo: 'Só para jogadores do seu clube.' };
    if (j.lesaoDias < t.minimoDias) return { pode: false, custo, dias, motivo: 'Lesão curta demais para tratamento intensivo.' };
    if (j.lesaoTratada) return { pode: false, custo, dias, motivo: 'Já está em tratamento intensivo.' };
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
    return { ok: true, motivo: `Tratamento intensivo iniciado: ${a.dias} ${a.dias === 1 ? 'dia' : 'dias'} a menos. Previsão de volta em ${j.lesaoDias} ${j.lesaoDias === 1 ? 'dia' : 'dias'}.` };
  }

  /** Liberar antes da alta (poucos dias restantes): volta cansado e com risco de recaída. */
  podeVoltarAntes(j: Jogador): boolean {
    return j.clubeId === this.estado.gestor.clubeId && j.lesaoDias > 0 && j.lesaoDias <= RL.voltaAntecipada.maxDiasRestantes;
  }

  voltarAntes(jogadorId: string): { ok: boolean; motivo: string } {
    const j = this.estado.jogadores[jogadorId];
    if (!j || !this.podeVoltarAntes(j)) return { ok: false, motivo: 'Só dá para liberar quem está a poucos dias da alta.' };
    j.lesaoDias = 0;
    j.lesaoNome = null;
    j.condicao = Math.min(j.condicao, RL.voltaAntecipada.condicao);
    j.riscoRecaida = true;
    return { ok: true, motivo: `${j.apelido} liberado. Volta sem ritmo e com ${Math.round(RL.voltaAntecipada.chanceRecaida * 100)}% de risco de recaída no próximo jogo.` };
  }

  /** Jogadores do clube com risco alto de lesão por desgaste (para o painel). */
  emRiscoDeDesgaste(clubeId: string): Jogador[] {
    const hoje = this.estado.dia;
    return this.elenco(clubeId).filter((j) => j.lesaoDias <= 0 && j.condicao < RL.desgaste.condicaoLimite && (j.ultimosJogos ?? []).filter((x) => hoje - x < RL.desgaste.janelaDias).length >= 2);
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
      const pos = this.posicaoNaTabela(gid), teto = this.diretoria.cobranca === 'cobra' ? tetoConfianca(pos, g.objetivo) : 100, d = variacaoConfiancaTabela(pos, g.objetivo); if (d > 0 || this.diretoria.cobranca === 'cobra') this.mudarConfianca(d);
      if (g.confianca > teto) g.confianca = Math.max(teto, g.confianca - 4);
    }
    const ultimos = this.partidasDoClube(gid).filter((x) => x.jogada).slice(-3);
    const derrotas = ultimos.filter((x) => (x.mandanteId === gid ? x.placar![0] < x.placar![1] : x.placar![1] < x.placar![0])).length;
    if (derrotas === 3 && g.confianca < 55 && this.estado.dia - (g.avisos?.crise ?? -999) > 40) { (g.avisos ??= {}).crise = this.estado.dia; this.diretoria.talvezCriar('crise'); }
    if (p.competicaoId === this.clube(gid).divisaoId && (p.rodada === 6 || p.rodada === 22)) this.diretoria.talvezCriar('temporada');
    if (this.estado.modo.limiteDemissaoJogo > 0 && g.confianca <= this.estado.modo.limiteDemissaoJogo) this.demitirGestor('A sequência de resultados ruins esgotou a paciência da diretoria.');
  }

  /** Aplica uma variação de confiança, ajustada pelo modo de jogo. */
  mudarConfianca(delta: number) {
    const m = this.estado.modo;
    const g = this.estado.gestor;
    g.confianca = clamp(g.confianca + delta * (delta < 0 ? m.multPerdaConfianca * this.vivencia.traco('perde') : m.multGanhoConfianca * this.vivencia.traco('ganha')), 0, 100);
  }

  /** Linha do currículo: só os jogos de liga em que você estava no cargo. Vale no fim da temporada e na demissão. */
  private anotarPassagem() {
    const e = this.estado, g = e.gestor, gid = g.clubeId; if (!gid || !e.clubes[gid]) return; const comp = this.competicaoDoClube(gid), n = { jogos: 0, vitorias: 0, empates: 0, derrotas: 0 };
    for (const p of e.partidas) { if (!p.jogada || !p.placar || p.competicaoId !== comp.id || p.dia < (g.desde ?? 0) || (p.mandanteId !== gid && p.visitanteId !== gid)) continue; const s = (p.placar[0] - p.placar[1]) * (p.mandanteId === gid ? 1 : -1); n.jogos++; if (s > 0) n.vitorias++; else if (s < 0) n.derrotas++; else n.empates++; }
    if (g.historico.some((h) => h.temporada === e.temporada && h.clubeId === gid)) return; const i = this.tabela(comp.id).findIndex((l) => l.clubeId === gid);
    g.historico.push({ temporada: e.temporada, clubeId: gid, competicaoId: comp.id, posicao: i + 1, objetivo: g.objetivo?.posicaoMaxima ?? 0, ...n });
  }
  private demitirGestor(motivo: string) {
    this.anotarPassagem();
    const g = this.estado.gestor;
    const antigo = g.clubeId;
    if (!antigo) return;
    const clube = this.clube(antigo);
    g.demissoes++;
    g.reputacao = clamp(g.reputacao - 4, 1, 100);
    g.clubeId = null;
    g.objetivo = null;
    this.mensagem('diretoria', `Demitido do ${clube.nome}`, `${motivo}\nVocê não é mais o gestor do clube. Avalie as propostas de emprego.`, true);
    this.gerarOfertas(antigo);
  }

  gerarOfertas(excluir: string | null) {
    const g = this.estado.gestor;
    const cands = Object.values(this.estado.clubes)
      .filter((c) => c.id !== excluir && clubeAceitaGestor(c, g.reputacao))
      .sort((a, b) => b.reputacao - a.reputacao);
    const escolhidos = this.rng.shuffle(cands.slice(0, Math.max(6, Math.floor(cands.length / 2)))).slice(0, 3);
    if (escolhidos.length < 3) {
      const menores = Object.values(this.estado.clubes).filter((c) => c.id !== excluir).sort((a, b) => a.reputacao - b.reputacao);
      for (const c of menores) { if (escolhidos.length >= 3) break; if (!escolhidos.includes(c)) escolhidos.push(c); }
    }
    g.ofertas = escolhidos.map((c) => c.id);
  }

  // temporada
  private encerrarTemporada() {
    const e = this.estado;
    const resumo = { temporada: e.temporada, campeoes: {} as Record<string, string>, tabelasFinais: {} as Record<string, string[]>, acessos: [] as string[], rebaixados: [] as string[], artilheiros: {} as EstadoJogo['historico'][number]['artilheiros'] };
    for (const comp of this.ligas()) {
      const tab = this.tabela(comp.id);
      resumo.tabelasFinais[comp.id] = tab.map((l) => l.clubeId);
      tab.forEach((l, i) => this.lancar(this.clube(l.clubeId), 'Premiação', comp.premioPorPosicao[i] ?? 0));
      if (comp.grupo) continue;
      resumo.campeoes[comp.id] = tab[0].clubeId;
      if (comp.acesso) resumo.acessos.push(...tab.slice(0, this.copas.vagasDiretas(comp)).map((l) => l.clubeId));
      if (comp.rebaixamento) resumo.rebaixados.push(...tab.slice(-comp.rebaixamento.vagas).map((l) => l.clubeId));
      const art = this.premios.lideres(comp.id, 'gols', 1)[0];
      if (art) resumo.artilheiros[comp.id] = { jogadorId: art.j.id, nome: art.j.nome, clubeId: art.j.clubeId, gols: art.n[1] };
      (resumo as ResumoTemporada).premios = { ...((resumo as ResumoTemporada).premios ?? {}), [comp.id]: this.conquistas.premios(comp.id, this.elencoDaCompeticao(comp.id)) };
    }
    for (const copa of Object.values(e.copas ?? {})) if (copa.campeao) { resumo.campeoes[copa.id] = copa.campeao; if (copa.vice) (((resumo as ResumoTemporada).vices ??= {})[copa.id] = copa.vice); }
    for (const a of this.copas.acessosPorCopa()) if (!resumo.acessos.includes(a.clubeId)) resumo.acessos.push(a.clubeId);
    this.seletiva.definir();
    if (e.seletiva?.temporada === e.temporada) { resumo.acessos.push(...e.seletiva.sobem); resumo.rebaixados.push(...e.seletiva.caem); }
    this.premios.entregar(resumo as ResumoTemporada); e.historico.push(resumo); this.joias.revelar();
    this.ranking.encerrarAno();
    this.definirVagasContinentais(resumo);
    this.definirVagasCopaBrasil(); this.regionais.guardar();
    e.calendario.temporadaEncerrada = true;

    const g = e.gestor;
    const gid = g.clubeId;
    if (!gid || !g.objetivo) return;
    const comp = this.competicaoDoClube(gid);
    const pos = this.posicaoNaTabela(gid);
    this.anotarPassagem();
    if (pos === 1 && !comp.grupo) { g.titulos.push({ temporada: e.temporada, competicaoId: comp.id, clubeId: gid }); this.patrocinios.titulo(comp.nomeCurto); }
    const av = avaliacaoFinal(pos, g.objetivo);
    if (av.delta > 0 || this.diretoria.cobranca === 'cobra') this.mudarConfianca(av.delta);
    this.metas.encerrar(pos);
    const ganhoRep = (g.objetivo.posicaoMaxima - pos) * 0.8 + (pos === 1 ? 6 : 0) + (resumo.acessos.includes(gid) ? 4 : 0) + (this.clube(gid).reputacao - g.reputacao) * 0.05;
    g.reputacao = clamp(Math.round(g.reputacao + ganhoRep), 1, 100);
    const textoCampeao = pos === 1 ? `🏆 CAMPEÃO da ${comp.nomeCurto}!\n` : '';
    const subiu = resumo.acessos.includes(gid) ? 'O clube conquistou o ACESSO!\n' : '';
    const caiu = resumo.rebaixados.includes(gid) ? 'O clube foi REBAIXADO.\n' : '';
    this.conquistas.fimTemporada(resumo as ResumoTemporada);
    const pr = (resumo as ResumoTemporada).premios?.[comp.id];
    if (pr) {
      const linha = (rot: string, x?: { nome: string; clubeId: string | null; valor: string }) => (x ? `${rot}: ${x.nome} (${x.clubeId ? this.clube(x.clubeId).nomeCurto : 'sem clube'}), ${x.valor}` : '');
      this.mensagem('imprensa', `Prêmios da ${comp.nomeCurto} ${e.temporada}`, [linha('Craque do campeonato', pr.craque), linha('Artilheiro', pr.artilheiro), linha('Garçom', pr.garcom), linha('Revelação', pr.revelacao), linha('Melhor goleiro', pr.goleiro), '', `Seleção: ${pr.selecao.map((s) => s.nome).join(', ')}`].filter((x, i) => x || i === 5).join('\n'), false);
    }
    this.mensagem('diretoria', `Fim da temporada ${e.temporada}`, `${textoCampeao}${subiu}${caiu}Posição final: ${pos}º na ${comp.nomeCurto}. Objetivo: ${g.objetivo.texto}.\n${av.texto}`, true);
    if (g.confianca < this.estado.modo.limiteDemissaoFim) this.demitirGestor('A diretoria decidiu não seguir com o trabalho para a próxima temporada.');
  }

  elencoDaCompeticao(compId: string): Jogador[] {
    const clubes = new Set(this.estado.competicoes[compId].clubes);
    return Object.values(this.estado.jogadores).filter((j) => j.clubeId && clubes.has(j.clubeId));
  }

  private iniciarNovaTemporada() {
    const e = this.estado;
    const resumo = e.historico[e.historico.length - 1];
    for (const comp of this.ligas()) {
      const tab = resumo.tabelasFinais[comp.id];
      if (comp.rebaixamento && e.competicoes[comp.rebaixamento.para]) for (const id of tab.slice(-comp.rebaixamento.vagas)) this.moverClube(id, comp.id, comp.rebaixamento.para);
      if (comp.acesso) for (const id of tab.slice(0, this.copas.vagasDiretas(comp))) this.moverClube(id, comp.id, comp.acesso.para);
    }
    const sobem = this.copas.acessosPorCopa();
    const caem = this.ligas().filter((c) => c.rebaixamento && !e.competicoes[c.rebaixamento.para]).flatMap((c) => resumo.tabelasFinais[c.id].slice(-c.rebaixamento!.vagas).map((id) => ({ id, de: c.id })));
    const vagasGrupo: string[] = [];
    for (const s of sobem) { if (e.competicoes[s.de]?.grupo) vagasGrupo.push(s.de); this.moverClube(s.clubeId, s.de, s.para); }
    for (const c of caem) {
      const grupos = Object.values(e.competicoes).filter((x) => x.grupo?.de === 'serie-d');
      const destino = vagasGrupo.shift() ?? grupos.sort((a, b) => a.clubes.length - b.clubes.length)[0]?.id;
      if (destino) this.moverClube(c.id, c.de, destino);
    }
    this.seletiva.virar();
    for (const clube of Object.values(e.clubes)) {
      if (clube.financas.saldo >= 0) continue;
      const deficit = -clube.financas.saldo;
      this.renegociar(clube, 'Rombo da temporada refinanciado');
      if (clube.id === e.gestor.clubeId) this.mensagem('diretoria', 'Caixa refinanciado', `O clube fechou a temporada com ${dinheiro(deficit)} no vermelho. O rombo virou dívida parcelada e a nova temporada começa com caixa positivo. Pague as parcelas para a dívida não crescer.`, true);
    }
    for (const comp of this.ligas()) {
      resumo.tabelasFinais[comp.id].forEach((id, i) => {
        const c = this.clube(id);
        const n = resumo.tabelasFinais[comp.id].length;
        let delta = ((n / 2 - i) / n) * 3;
        if (i === 0) delta += 3;
        if (resumo.acessos.includes(id)) delta += 3;
        if (resumo.rebaixados.includes(id)) delta -= 4;
        // a fama volta aos poucos para o que o elenco justifica: sem isso, os grandes de toda liga caminhavam para 99
        const forca = this.forcaElenco(id), base = (c.famaBase ??= [c.reputacao, forca]), alvo = base[0] + (forca - base[1]) * 1.2;
        c.reputacao = clamp(Math.round(c.reputacao + delta + (id === e.gestor.clubeId ? 0 : 0.3 * (alvo - c.reputacao)) + this.rng.normal(0, 0.8)), 10, 99);
      });
    }
    e.temporada++;
    for (const j of Object.values(e.jogadores)) {
      if (j.temporada.jogos > 0) j.historico.push({ temporada: e.temporada - 1, clubeId: j.clubeId, ...j.temporada, geral: Math.round(overall(j)) });
      j.temporada = estatVazia(); delete j.porComp;
      j.minutosRef = 0;
      j.jogosRef = 0; j.notaRef = 0; j.golsRef = 0;
      j.ovrTemporada = Math.round(overall(j));
      j.suspensoJogos = 0; delete j.amarelosPor; delete j.suspensoes;
    }
    this.negocios.devolverTodos(); this.patrocinios.virarTemporada();
    const comAcordo = new Set((e.preContratos ?? []).map((p) => p.jogadorId)); this.pre.virada();
    const V = REGRAS_CONTRATO.virada, soltos: Jogador[] = [], saiu: Jogador[] = [], nasceu: Jogador[] = [];
    for (const clube of Object.values(e.clubes)) {
      const elenco = [...this.elenco(clube.id)], ordem = [...elenco].sort((a, b) => overall(b) - overall(a)), lugar = new Map(ordem.map((j, i) => [j.id, i]));
      for (const j of elenco) {
        if (!j.contrato || j.contrato.fim >= e.temporada) continue;
        const ehDoGestor = clube.id === e.gestor.clubeId;
        const i = lugar.get(j.id)!, chance = clamp((i < 11 ? V.titular : i < 18 ? V.opcao : V.reserva - Math.max(0, elenco.length - V.cheio) * V.porExcesso) - Math.max(0, this.idade(j) - V.idade + 1) * V.porAno, V.min, 1), renova = !ehDoGestor && this.rng.chance(chance);
        if (renova) {
          j.contrato = { salario: this.salarioNaRenovacao(j, clube, elenco), fim: e.temporada + (i < 11 && this.idade(j) <= 30 ? this.rng.int(2, 4) : this.rng.int(1, 3)) };
        } else {
          if (ehDoGestor) this.memoria.saiu(j, 0, 'fim');
          j.exClube = clube.nomeCurto; j.clubeId = null; j.contrato = null; soltos.push(j);
          if (ehDoGestor) saiu.push(j);
        }
      }
    }
    this.invalidarElencos();
    // um recado só, com a lista: no clube que não renovou ninguém eram mais de vinte
    if (saiu.length === 1) this.mensagem('jogador', `${saiu[0].apelido} deixou o clube`, `${saiu[0].nome} terminou o contrato e saiu sem custo.`, false, saiu[0].id);
    else if (saiu.length) this.mensagem('comissao', `${saiu.length} jogadores deixaram o clube`, `Terminaram o contrato e saíram sem custo:\n${saiu.sort((a, b) => overall(b) - overall(a)).map((j) => `• ${j.apelido}: ${j.posicao}, geral ${Math.round(overall(j))}, ${this.idade(j)} anos`).join('\n')}`, false);
    for (const j of Object.values(e.jogadores)) {
      if (comAcordo.has(j.id)) continue; // acabou de assinar com o clube novo: não se aposenta antes de se apresentar
      const disse = this.idolos.decidido(j), p = disse === null ? chanceAposentadoria(j, this.idade(j), j.clubeId === null) : disse ? 1 : 0;
      if (p > 0 && this.rng.chance(p)) {
        const totalJogos = j.historico.reduce((s, h) => s + h.jogos, 0);
        const totalGols = j.historico.reduce((s, h) => s + h.gols, 0);
        e.aposentados.push({ id: j.id, nome: j.nome, temporada: e.temporada - 1, idade: this.idade(j), jogos: totalJogos, gols: totalGols });
        const meu = j.clubeId === e.gestor.clubeId || (!!disse && !!e.gestor.clubeId); if (meu) this.idolos.parou(j);
        if (meu) this.mensagem('jogador', disse ? `Obrigado, ${j.apelido}` : `${j.apelido} se aposenta`, `${j.nome} ${disse ? 'parou de jogar' : 'anunciou a aposentadoria'} aos ${this.idade(j)} anos.${this.memoria.feitos.parou(j)}${disse && j.despedida?.comissao && Object.values(e.gestor.comissao ?? {}).some((x) => x.semente === `idolo:${j.id}`) ? ' Ele já começa a trabalhar na sua comissão técnica.' : ''}`, !!disse, j.id);
        delete e.jogadores[j.id]; this.invalidarElencos();
      }
    }
    const ctx = this.ctx();
    for (const clube of Object.values(e.clubes)) {
      const qtd = this.rng.int(1, 3);
      for (let i = 0; i < qtd; i++) {
        if (clube.id === e.gestor.clubeId) {
          const g = this.novoGaroto(clube.id, 0.04);
          nasceu.push(g);
          continue;
        }
        const [pos] = this.rng.weighted(COMPOSICAO_ELENCO, ([, n]) => n);
        const idadeJ = this.rng.int(16, 18);
        const alvo = NG.base + clube.nivelBase * NG.porNivel + this.rng.normal(0, 6) + (idadeJ - 16) * 3;
        const joia = this.rng.chance(0.025) ? 14 : 0;
        const j = gerarJogador(ctx, { posicao: pos as Posicao, alvo, idade: idadeJ, clubeId: clube.id, nacionalidade: this.nacaoDoClube(clube.id), anosContrato: 3, bonusPotencial: (clube.nivelBase - 50) / 6 + joia + NG.bonusPotencial });
        j.contrato = { salario: Math.round(salarioPorOverall(overall(j), idadeJ) * 0.5 / 500) * 500 + 1500, fim: e.temporada + 2 };
        e.jogadores[j.id] = j; this.invalidarElencos();
      }
    }
    if (nasceu.length) this.mensagem('comissao', nasceu.length === 1 ? `Nova geração na base: ${nasceu[0].apelido}` : `Nova geração na base: ${nasceu.length} garotos`, `Chegaram às categorias de base:\n${nasceu.map((g) => `• ${g.nome}: ${g.posicao}, ${this.idade(g)} anos, ${g.nacionalidade}, potencial ${g.potEstimado[0]}–${g.potEstimado[1]}`).join('\n')}`, false);
    for (const j of e.base ?? []) j.ovrTemporada = Math.round(overall(j));
    if (e.gestor.clubeId) {
      const velhos = this.base().filter((j) => this.idade(j) >= BASE.sai);
      if (velhos.length) {
        e.base = (e.base ?? []).filter((j) => !velhos.includes(j));
        this.mensagem('comissao', 'Garotos liberados da base', `Passaram da idade das categorias de base sem ser promovidos e foram liberados:\n${velhos.map((j) => `• ${j.nome} (${j.posicao})`).join('\n')}`, false);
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
        const [pos] = COMPOSICAO_ELENCO.map(([p, n]) => [p, n - tem(p as string)] as [string, number]).sort((x, y) => y[1] - x[1])[0];
        const j = gerarJogador(ctx, { posicao: pos as Posicao, alvo: 34 + clube.nivelBase * 0.25, idade: this.rng.int(17, 19), clubeId: cid, nacionalidade: this.nacaoDoClube(cid), anosContrato: 2, bonusPotencial: (clube.nivelBase - 50) / 6 });
        j.contrato = { salario: 3000, fim: e.temporada + 1 };
        e.jogadores[j.id] = j; this.invalidarElencos();
        subidos.push(`${j.nome} (${j.posicao})`);
      }
      if (subidos.length) this.mensagem('comissao', 'Garotos da base promovidos', `O elenco estava curto demais para a temporada. A comissão subiu da base:\n${subidos.map((s) => '• ' + s).join('\n')}\nVale reforçar o grupo no mercado.`, true);
    }
    const faltam = Math.floor(LIVRES_ALVO / 2) - this.livres().length;
    if (faltam > 0) for (const j of gerarLivres(ctx, faltam)) e.jogadores[j.id] = j; this.invalidarElencos();
    for (const clube of Object.values(e.clubes)) {
      this.iniciarFinancas(clube, false); this.caberNaFolha(clube);
    }
    this.projetos.virarAno(); this.invalidarElencos(); this.sucesso.virarAno(); this.invalidarElencos();
    for (const clube of Object.values(e.clubes)) if (clube.id !== e.gestor.clubeId) this.mercadoIA(clube);
    this.invalidarElencos();
    this.completarElencosIA(); this.invalidarElencos();
    { const falta = Math.floor(LIVRES_ALVO / 2) - this.livres().length; if (falta > 0) for (const j of gerarLivres(ctx, falta)) e.jogadores[j.id] = j; this.invalidarElencos(); } // sempre sobra gente sem clube para garimpar
    // só depois que os clubes se ajeitam, para o recado não oferecer quem já arrumou time
    const nomes = soltos.filter((j) => e.jogadores[j.id] && !j.clubeId).sort((a, b) => overall(b) - overall(a)).slice(0, V.destaques);
    if (e.gestor.clubeId && nomes.length) this.mensagem('comissao', 'Quem ficou sem clube', `Terminaram o contrato e não renovaram. Dá para contratar sem pagar transferência:\n${nomes.map((j) => `• ${j.apelido}: ${j.posicao}, geral ${Math.round(overall(j))}, ${this.idade(j)} anos, ex-${j.exClube}`).join('\n')}`, true);
    for (const j of Object.values(e.jogadores)) j.potEstimado = estimarPotencial(this.rng, j, e.temporada, e.modo.larguraOlheiro);
    this.preTemporada.aplicar(); renovarCedo(this); e.renovouCedo = e.temporada;
    this.gerarCalendario(); this.anunciarSedes();
    const g = e.gestor;
    if (g.clubeId) {
      g.objetivo = this.objetivoPara(g.clubeId);
      this.metas.definir();
      g.confianca = clamp(Math.max(g.confianca, 45), 0, 100);
      const c = this.clube(g.clubeId);
      this.diretoria.talvezCriar('temporada');
      this.mensagem('diretoria', `Temporada ${e.temporada}`, `${g.objetivo.motivo ? `${g.objetivo.motivo}\n` : ''}Objetivo: ${g.objetivo.texto}.\n${this.metas.lista().slice(1).map((m) => `• ${m.titulo}: ${m.texto}`).join('\n')}\nDivisão: ${this.competicaoDoClube(c.id).nome}.\nLimite de folha: ${dinheiro(c.financas.limiteFolha)}/mês. Verba para contratações: ${dinheiro(this.orcamento().verba)}. Saldo: ${dinheiro(c.financas.saldo)}.\nComo diretor, você pode redefinir a verba e o limite da folha em Finanças.`, true);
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
  nacaoDoClube(id: string): string | undefined {
    this._nacoes ??= new Map((this.pacote.clubesReais ?? []).filter((c) => c.nacionalidade).map((c) => [this.estado.competicoes[c.competicao]?.pais ?? 'BRA', c.nacionalidade!]));
    return this._nacoes.get(this.paisDo(id));
  }

  /** Clube da IA que perdeu gente demais sobe garotos da base nas posições mais carentes, para nunca jogar com elenco curto. */
  /** Salário de quem renova com um clube da máquina: a tabela geral, encolhida ao tamanho da folha que o clube aguenta. Sem isso a folha das Séries C e D dobrava em dois anos. */
  salarioNaRenovacao(j: Jogador, clube: Clube, elenco: Jogador[]): number {
    const tabela = salarioPorOverall(overall(j), this.idade(j)), cheia = elenco.reduce((s, x) => s + salarioPorOverall(overall(x), this.idade(x)), 0), cabe = Math.min(1, clube.financas.limiteFolha / Math.max(1, cheia));
    return Math.round(Math.max(Math.min(j.contrato?.salario ?? 0, tabela), tabela * cabe) / 500) * 500 || 500;
  }
  completarElencosIA() {
    const elencos = new Map<string, Map<string, number>>(), jovem = (clube: Clube, pos: Posicao, tem: Map<string, number>) => {
      const j = gerarJogador(this.ctx(), { posicao: pos, alvo: Math.max(34, clube.nivelBase - 12), idade: this.rng.int(18, 21), clubeId: clube.id, nacionalidade: this.nacaoDoClube(clube.id), anosContrato: 3 });
      this.estado.jogadores[j.id] = j; tem.set(pos, (tem.get(pos) ?? 0) + 1);
    };
    for (const j of Object.values(this.estado.jogadores)) if (j.clubeId) { const m = elencos.get(j.clubeId) ?? elencos.set(j.clubeId, new Map()).get(j.clubeId)!; m.set(j.posicao, (m.get(j.posicao) ?? 0) + 1); }
    for (const clube of Object.values(this.estado.clubes)) {
      if (clube.id === this.estado.gestor.clubeId) continue;
      const tem = elencos.get(clube.id) ?? new Map<string, number>(), total = () => [...tem.values()].reduce((x, y) => x + y, 0);
      // posição vazia (ou gol sem reserva) não espera o elenco ficar curto
      for (const [pos] of COMPOSICAO_ELENCO) while ((tem.get(pos) ?? 0) < minimoDaPosicao(pos)) jovem(clube, pos, tem);
      while (total() < regrasMercado.minElenco + 2) jovem(clube, COMPOSICAO_ELENCO.map(([p, q]) => [p, q - (tem.get(p) ?? 0)] as [Posicao, number]).sort((x, y) => y[1] - x[1])[0][0], tem);
    }
    this.invalidarElencos();
  }

  private mercadoIA(clube: Clube) {
    let elenco = this.elenco(clube.id);
    const comp = this.estado.competicoes[clube.divisaoId];
    const receita = receitaMensalBase(clube, comp);
    const ordenados = elenco.map((j) => overall(j)).sort((a, b) => a - b);
    const mediana = ordenados[Math.floor(ordenados.length / 2)] ?? 50;
    for (const j of elenco) {
      if (this.idade(j) >= 20 && this.idade(j) <= 23 && overall(j) < mediana - 12 && this.rng.chance(0.6)) { this.mover(j, null); j.contrato = null; }
    }
    if (clube.financas.saldo > receita * 14) {
      const investimento = Math.round(clube.financas.saldo * 0.25);
      this.lancar(clube, 'Investimento em estrutura', -investimento);
      clube.nivelTreino = clamp(clube.nivelTreino + 2, 1, 95);
      clube.nivelBase = clamp(clube.nivelBase + 2, 1, 95);
    }
    if (clube.financas.saldo > 0) clube.financas.limiteFolha = Math.round((clube.financas.limiteFolha + clube.financas.saldo / 36) / 1000) * 1000;
    elenco = this.elenco(clube.id); let pegou = 0; // um por clube, além de tapar posição vazia: o resto dos livres arruma time ao longo do ano
    for (const [pos, qtd] of COMPOSICAO_ELENCO) {
      const tem = elenco.filter((j) => j.posicao === pos).length;
      for (let k = tem; k < qtd; k++) {
        if (pegou >= 1 && elenco.length >= 20 && k >= minimoDaPosicao(pos)) break; const folga = clube.financas.limiteFolha - folhaSalarial(elenco);
        const alvo = this.livres()
          .filter((j) => j.posicao === pos)
          .map((j) => ({ j, d: this.demandaSalarial(j, clube) }))
          .filter((x) => x.d <= Math.max(folga, 8000))
          .sort((a, b) => overall(b.j) - overall(a.j))[0];
        if (!alvo) break;
        this.mover(alvo.j, clube.id);
        alvo.j.contrato = { salario: alvo.d, fim: this.estado.temporada + this.rng.int(0, 2) };
        elenco.push(alvo.j); pegou++;
      }
    }
    if (elenco.length > 32) {
      const sobra = [...elenco].sort((a, b) => overall(a) - overall(b)).slice(0, elenco.length - 30);
      for (const j of sobra) { this.mover(j, null); j.contrato = null; }
    }
  }

  // visão do olheiro
  /** O gestor vê os próprios jogadores com exatidão; os demais, com o erro do olheiro definido pelo modo. */
  conheceBem(j: Jogador): boolean {
    return this.estado.modo.neblina <= 0 || (j.clubeId !== null && j.clubeId === this.estado.gestor.clubeId);
  }

  /** Atributo como o gestor enxerga (erro fixo por jogador e temporada, não muda a cada clique). */
  atributoVisto(j: Jogador, atr: keyof Jogador['atr']): number {
    const real = j.atr[atr];
    if (this.conheceBem(j)) return real;
    const h = hashString(`${j.id}:${atr}:${this.estado.temporada}`) / 0xffffffff;
    return clamp(Math.round(real + (h * 2 - 1) * ERRO_MAXIMO_NEBLINA * this.estado.modo.neblina), 1, 99);
  }

  /** Geral como o gestor enxerga. */
  overallVisto(j: Jogador, pos?: Posicao): number {
    const real = overall(j, pos);
    if (this.conheceBem(j)) return real;
    const h = hashString(`${j.id}:geral:${this.estado.temporada}`) / 0xffffffff;
    return clamp(Math.round(real + (h * 2 - 1) * (ERRO_MAXIMO_NEBLINA / 2) * this.estado.modo.neblina), 1, 99);
  }

  // mercado do gestor
  /** Salário pedido por um jogador para assinar com o clube. */
  demandaSalarial(j: Jogador, clube: Clube): number {
    const base = salarioPorOverall(overall(j), this.idade(j));
    const interesse = 1 + clamp((overall(j) - 30 - clube.reputacao * 0.6) / 60, -0.2, 0.6);
    const modo = clube.id === this.estado.gestor.clubeId ? this.estado.modo.multSalarioPedido * (1 - 0.02 * this.vivencia.talento('carismatico')) : 1;
    return Math.round((base * interesse * modo) / 500) * 500;
  }

  contratar(jogadorId: string, salario: number, anos: number, luvas = salario * 2, funcao?: PapelId, combinado = false): ResultadoContratacao {
    const clube = this.clubeDoGestor();
    const j = this.estado.jogadores[jogadorId];
    if (!clube || !j) return { ok: false, motivo: 'Operação inválida.' };
    if (j.clubeId) return { ok: false, motivo: 'O jogador tem contrato com outro clube (mercado de transferências entra na próxima fase).' };
    const elenco = this.elenco(clube.id);
    if (elenco.length >= regrasMercado.maxElenco) return { ok: false, motivo: `Elenco cheio (máximo ${regrasMercado.maxElenco} jogadores).` };
    const av = combinado ? null : this.mercado.avaliarContrato(j, salario, luvas, anos, funcao);
    if (av && !av.ok) return av;
    if (folhaSalarial(elenco) + salario > clube.financas.limiteFolha) return { ok: false, motivo: `A diretoria vetou: a folha passaria do limite de ${dinheiro(clube.financas.limiteFolha)}.` };
    if (clube.financas.saldo - luvas < this.limiteCredito(clube) * 0.5) return { ok: false, motivo: `O caixa não comporta luvas de ${dinheiro(luvas)}.` };
    this.mercado.transferir(j, null, clube, 0, { salario, fim: this.fimDeContratoNovo(anos) });
    if (!this.negocios.pedeMulta(j)) j.semMulta = true;
    if (funcao) j.promessa = { papel: funcao, desde: this.estado.dia };
    this.lancar(clube, 'Luvas', -luvas); if (j.chegou) j.chegou.valor = 0;
    this.registrarGastoTransferencia(luvas);
    this.mensagem('sistema', `Contratado: ${j.apelido}`, `${j.nome} assinou até o fim de ${j.contrato!.fim} por ${dinheiro(salario)}/mês (luvas de ${dinheiro(luvas)}).`, false);
    return { ok: true, motivo: 'Contratado!' };
  }

  custoRescisao(j: Jogador): number {
    if (!j.contrato) return 0;
    const meses = Math.max(1, (j.contrato.fim - this.estado.temporada) * 12 + (12 - partes(this.estado.dia).mes + 1));
    return j.contrato.salario * Math.min(meses, 6);
  }

  /** Quanto custa dispensar um grupo e quem pode sair, respeitando o mínimo do elenco. */
  contaDaDispensa(ids: string[]): { custo: number; folha: number; quantos: number; motivo: string | null } {
    const meus = this.elenco(this.estado.gestor.clubeId!), l = ids.map((id) => meus.find((j) => j.id === id)).filter((j): j is Jogador => !!j), sobra = meus.length - l.length, custo = l.filter((j) => !j.emprestimo).reduce((s, j) => s + this.custoRescisao(j), 0);
    return { custo, folha: l.reduce((s, j) => s + (j.contrato?.salario ?? 0) * (j.emprestimo?.paga ?? 1), 0), quantos: l.length, motivo: sobra < 16 ? `Ficariam só ${sobra} jogadores. O mínimo é 16.` : null };
  }
  dispensarVarios(ids: string[]): ResultadoContratacao {
    const c = this.contaDaDispensa(ids); if (c.motivo) return { ok: false, motivo: c.motivo }; let n = 0; for (const id of ids) if (this.dispensar(id).ok) n++;
    return { ok: n > 0, motivo: `${n} ${n === 1 ? 'jogador dispensado' : 'jogadores dispensados'}. Rescisões: ${dinheiro(c.custo)}. A folha cai ${dinheiro(c.folha)} por mês.` };
  }
  dispensar(jogadorId: string): ResultadoContratacao {
    const clube = this.clubeDoGestor();
    const j = this.estado.jogadores[jogadorId];
    if (!clube || !j || j.clubeId !== clube.id) return { ok: false, motivo: 'Operação inválida.' };
    if (this.elenco(clube.id).length <= 16) return { ok: false, motivo: 'O elenco ficaria pequeno demais (mínimo 16).' };
    if (j.emprestimo) { const dono = j.emprestimo.donoId; j.clubeId = dono; delete j.emprestimo; this.invalidarElencos(); return { ok: true, motivo: `${j.apelido} voltou ao ${this.clube(dono).nomeCurto}.` }; }
    const custo = this.custoRescisao(j);
    this.lancar(clube, 'Rescisões', -custo); this.memoria.saiu(j, 0, 'dispensa');
    j.clubeId = null; this.invalidarElencos();
    j.contrato = null;
    return { ok: true, motivo: `Contrato rescindido. Multa paga: ${dinheiro(custo)}.` };
  }

  demandaRenovacao(j: Jogador): number {
    const clube = this.clube(j.clubeId!);
    // a renovação parte do que ele ganha hoje: pede aumento, não o salário de quem está sendo comprado
    const R = REGRAS_CONTRATO.renova, hoje = j.contrato?.salario ?? 0, vale = this.demandaSalarial(j, clube) * 1.05, idade = this.idade(j), velho = idade >= 31; if (!hoje) return Math.round(vale / 500) * 500;
    if (vale <= hoje) return Math.round(Math.max(vale, hoje * (velho ? 0.75 : 1)) * this.contratos.fator(j) / 500) * 500;
    const media = j.temporada.jogos >= 5 ? j.temporada.notaSoma / j.temporada.jogos : 0, subiu = Math.max(0, this.ganhoGeral(j).temporada);
    const sobe = R.base + (media >= 7.2 ? R.fase : 0) + Math.min(4, subiu) * R.evoluiu + clamp((vale / hoje - 1.2) * 0.25, 0, 1) * R.defasado + (j.contrato!.fim <= this.estado.temporada ? R.fimDeContrato : 0) + (j.pers.ambicao >= 65 ? R.ambicioso : 0) + (idade <= 22 && vale > hoje * 1.6 ? R.joia : 0);
    return Math.round(Math.max(vale * R.piso, Math.min(vale, hoje * Math.min(sobe, velho ? R.veterano + (media >= 7.2 ? R.fase : 0) : R.teto))) * this.contratos.fator(j) / 500) * 500;
  }

  /** Último ano de um contrato novo: com a temporada encerrada, o primeiro ano é o que vem. */
  fimDeContratoNovo(anos: number): number { return this.estado.temporada + anos - (this.estado.calendario.temporadaEncerrada ? 0 : 1); }
  /** Até que ano vai o contrato renovado por `anos`: soma ao que ainda falta, com um máximo. */
  fimDaRenovacao(j: Jogador, anos: number): number { const t = this.estado.temporada, base = Math.max(j.contrato?.fim ?? 0, t - (this.estado.calendario.temporadaEncerrada ? 0 : 1)); return Math.max(j.contrato?.fim ?? 0, Math.min(base + anos, t + REGRAS_CONTRATO.renova.anosMaximo)); }
  /** Dias até ele aceitar mexer de novo no contrato. Zero no último ano ou com alguém querendo pagar a multa. */
  esperaParaRenovar(j: Jogador): number { return !j.renovou || (j.contrato?.fim ?? 0) <= this.estado.temporada || this.estado.ameacaMulta?.jogadorId === j.id ? 0 : Math.max(0, j.renovou + REGRAS_CONTRATO.descanso.dias - this.estado.dia); }
  renovar(jogadorId: string, salario: number, anos: number, multa?: { mult: number; salario: number }, funcao?: PapelId, combinado = false): ResultadoContratacao {
    const clube = this.clubeDoGestor();
    const j = this.estado.jogadores[jogadorId];
    if (!clube || !j || j.clubeId !== clube.id || !j.contrato) return { ok: false, motivo: 'Operação inválida.' };
    if (j.emprestimo) return { ok: false, motivo: 'Ele está emprestado: o contrato é com o clube dele.' };
    const pre = this.pre.de(j.id); if (pre) return { ok: false, motivo: `${j.apelido} já assinou com o ${this.clube(pre.paraId).nomeCurto} e sai no fim da temporada.` };
    const espera = this.esperaParaRenovar(j); if (espera > 0) return { ok: false, motivo: `${j.apelido} renovou há pouco. Dá para conversar de novo em ${espera} dias.` };
    const demanda = Math.round((this.demandaRenovacao(j) * (multa?.salario ?? 1) * (funcao ? papel(funcao).salario : 1)) / 500) * 500;
    if (!combinado && salario < demanda * 0.95) return { ok: false, motivo: `${j.apelido} quer pelo menos ${dinheiro(demanda)} por mês nessas condições.` };
    const folhaNova = folhaSalarial(this.elenco(clube.id)) - j.contrato.salario + salario;
    if (folhaNova > clube.financas.limiteFolha) return { ok: false, motivo: 'A diretoria vetou: a folha passaria do limite.' };
    j.contrato = { salario, fim: this.fimDaRenovacao(j, anos) }; j.renovou = this.estado.dia; delete j.naoRenova; delete j.adiaContrato; delete j.magoado;
    if (funcao) j.promessa = { papel: funcao, desde: this.estado.dia };
    if (multa) { j.semMulta = multa.mult === 0 || undefined; if (multa.mult) j.multa = Math.round((this.mercado.valor(j) * multa.mult) / 10000) * 10000; else delete j.multa; }
    const am = this.estado.ameacaMulta; let extra = ''; if (am?.jogadorId === j.id && (j.semMulta || this.negocios.multa(j) > am.valor * 1.05)) { delete this.estado.ameacaMulta; extra = ` O ${this.clube(am.clubeId).nomeCurto} desistiu de levá-lo.`; }
    return { ok: true, motivo: `${j.apelido} renovou até o fim de ${j.contrato.fim}.${j.semMulta ? ' Contrato sem multa.' : j.multa ? ` Multa: ${dinheiro(j.multa)}.` : ''}${extra}` };
  }

  // caixa de entrada
  mensagem(tipo: TipoMensagem, titulo: string, texto: string, importante: boolean, jogadorId?: string) {
    const j = jogadorId ? this.estado.jogadores[jogadorId] : null;
    const remetente = j
      ? { nome: j.nome, cargo: `${j.posicao} · ${this.idade(j)} anos`, semente: j.id + j.nome, idade: this.idade(j), jogadorId: j.id, clubeId: j.clubeId ?? undefined }
      : this.diretoria.remetentePara(tipo, titulo);
    this.estado.caixa.push({ id: this.novoId('m'), dia: this.estado.dia, tipo, titulo, texto, lida: false, importante, remetente });
    if (this.estado.caixa.length > 300) this.estado.caixa.splice(0, this.estado.caixa.length - 300);
  }

  // salvar
  serializar(): string {
    this.estado.rng = this.rng.estado();
    return JSON.stringify({ ...this.estado, pacoteId: this.pacote.id });
  }

  /** O mesmo texto de `serializar`, em pedaços pequenos: a tela respira entre um e outro. Uma carreira longa passa de 80 MB. */
  *partesDoSave(): Generator<string> {
    this.estado.rng = this.rng.estado(); let sep = '{';
    for (const [k, v] of Object.entries({ ...this.estado, pacoteId: this.pacote.id } as Record<string, unknown>)) {
      if (v === undefined) continue;
      const lista = Array.isArray(v), itens = v && typeof v === 'object' ? (lista ? v : Object.entries(v).filter(([, x]) => x !== undefined)) : null;
      if (!itens || itens.length < 400) { yield `${sep}${JSON.stringify(k)}:${JSON.stringify(v)}`; sep = ','; continue; }
      yield `${sep}${JSON.stringify(k)}:${lista ? '[' : '{'}`; sep = ',';
      for (let i = 0; i < itens.length; i += 100) { const p = itens.slice(i, i + 100), t = lista ? JSON.stringify(p) : JSON.stringify(Object.fromEntries(p as [string, unknown][])); yield (i ? ',' : '') + t.slice(1, -1); }
      yield lista ? ']' : '}';
    }
    yield '}';
  }

  /** @param modoPadrao usado em saves anteriores aos modos de jogo */
  static carregar(json: string, pacote: PacoteUniverso, modoPadrao: ModoJogo): Jogo {
    const estado = JSON.parse(json) as EstadoJogo;
    if (estado.versao !== 1) throw new Error(`Versão de save não suportada: ${estado.versao}`);
    if (!estado.modo) estado.modo = { ...modoPadrao };
    for (const [k, v] of Object.entries(MODO_EXTRAS_PADRAO)) if ((estado.modo as unknown as Record<string, unknown>)[k] === undefined) (estado.modo as unknown as Record<string, unknown>)[k] = v;
    atualizarDoPacote(estado, pacote);
    Jogo.arrumarMandos(estado);
    if (!estado.modo.dinheiroRevisto) { estado.modo.dinheiroRevisto = true; if (estado.gestor.aportes && (estado.modo.falencia === 'renegociar' || estado.modo.falencia === 'resgate')) { estado.modo.falencia = 'cobre'; const c = estado.gestor.clubeId ? estado.clubes[estado.gestor.clubeId] : null; if (c) c.financas.dividas = (c.financas.dividas ?? []).filter((d) => !d.acordo && !/^(Renegociação com credores|Resgate da diretoria)$/.test(d.descricao)); estado.modo.detalhes = estado.modo.detalhes?.map((x) => (/resgate por temporada|renegociadas sozinhas|salva o clube/.test(x) ? 'Se faltar dinheiro, a diretoria cobre' : x)); } } // quem pôs dinheiro no clube não queria dívida
    if (estado.gestor.carreiraEncerrada && estado.modo.falencia !== 'fimDeCarreira') delete estado.gestor.carreiraEncerrada; // carreiras encerradas quando a diretoria só salvava uma vez
    const jogo = new Jogo(estado, pacote), meu = jogo.clubeDoGestor(); if (meu) jogo.diretoria.conferir();
    // carreiras de antes desta regra: fora do modo realista, a dívida histórica do clube some (empréstimos que você pediu continuam)
    if (estado.modo.dividasReais === undefined) { estado.modo.dividasReais = estado.modo.id === 'realista'; if (meu && !estado.modo.dividasReais) meu.financas.dividas = (meu.financas.dividas ?? []).filter((d) => d.emprestimo); }
    if (estado.calendario.descanso !== 5) { jogo.copas.separarDatas(); estado.calendario.descanso = 5; } // calendário de antes da regra dos três dias e da data de seleções livre
    jogo.copas.acertarFormato(); jogo.copas.remarcarPerdidas(); if (estado.gestor.titulos.length) estado.gestor.titulosVistos ??= estado.gestor.titulos.length; jogo.memoria.feitos.refazer();
    jogo.comissao.conferir(); jogo.premios.reconstruir(); jogo.completarMundo();
    if (estado.renovouCedo === undefined) { if (estado.gestor.clubeId) renovarCedo(jogo); estado.renovouCedo = estado.temporada; } // carreiras de antes da 0.9.4
    if (estado.gestor.clubeId && estado.clubes[estado.gestor.clubeId] && !estado.patrocinios) jogo.patrocinios.abrir();
    jogo.gestao.anotarValores(true);
    return jogo;
  }

  /** Saves antigos: ligas que ainda não começaram ganham uma tabela com casa e fora alternados. */
  private static arrumarMandos(estado: EstadoJogo) {
    const porComp = new Map<string, Partida[]>();
    for (const p of estado.partidas) (porComp.get(p.competicaoId) ?? porComp.set(p.competicaoId, []).get(p.competicaoId)!).push(p);
    for (const [id, ps] of porComp) {
      const comp = estado.competicoes[id];
      if (!comp || comp.continental || ps.some((p) => p.jogada)) continue;
      const mandos = new Map<string, string>();
      for (const p of [...ps].sort((a, b) => a.rodada - b.rodada)) { mandos.set(p.mandanteId, (mandos.get(p.mandanteId) ?? '') + 'C'); mandos.set(p.visitanteId, (mandos.get(p.visitanteId) ?? '') + 'F'); }
      if (![...mandos.values()].some((s) => /C{5}|F{5}/.test(s))) continue;
      const nova = gerarConfrontos(comp.clubes, comp.turnos, criarRng(derivarSemente(estado.semente, 'mandos', estado.temporada, id)));
      if (nova.flat().length !== ps.length) continue;
      nova.forEach((rod, i) => { const vagas = ps.filter((p) => p.rodada === i + 1); if (vagas.length === rod.length) rod.forEach(([m, v], k) => { vagas[k].mandanteId = m; vagas[k].visitanteId = v; }); });
    }
  }

  /** Resumo usado na lista de saves. */
  resumoSave(): string {
    const c = this.clubeDoGestor();
    const p = partes(this.estado.dia);
    const prox = c ? this.proximaPartida(c.id) : null, adv = prox ? this.clube(prox.mandanteId === c!.id ? prox.visitanteId : prox.mandanteId) : null;
    return `${this.estado.gestor.nome} — ${c?.nome ?? 'Desempregado'} — ${p.dia} de ${nomeMes(p.mes)} de ${p.ano}${prox && adv ? ` — ${prox.mandanteId === c!.id ? 'contra o' : 'na casa do'} ${adv.nomeCurto}` : ''}`;
  }
}

export function dinheiro(v: number): string {
  const neg = v < 0;
  const a = Math.abs(v);
  const grande = (n: number, d: number, u: string) => `R$ ${(n / d).toFixed(n / d >= 100 ? 0 : 1).replace(/\.0$/, '').replace('.', ',')} ${u}`;
  const txt = a >= 1e15 ? 'R$ 999 tri+' : a >= 1e12 ? grande(a, 1e12, 'tri') : a >= 1e10 ? grande(a, 1e9, 'bi') : a >= 1e6 ? `R$ ${(a / 1e6).toFixed(a >= 1e8 ? 0 : a >= 1e7 ? 1 : 2).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '').replace('.', ',')} mi` : a >= 1e3 ? `R$ ${Math.round(a / 1e3)} mil` : `R$ ${Math.round(a)}`;
  return neg ? `-${txt}` : txt;
}

export { overall, overallAtributos };

/**
 * Mandante. © 2026 Nícolas Regauer de Souza.
 *
 * Motor de partidas por zonas e eventos (cap. 11 do documento mestre).
 *
 * O campo é uma grade 12 × 8. A cada lance há um portador da bola, que escolhe uma ação
 * (passe curto, passe longo, conduzir, driblar, cruzar, finalizar) e a resolve contra os
 * adversários próximos. O resultado da partida sai da soma dos lances. Nada é predeterminado
 * e o "overall" nunca é usado: só atributos, tática, condição física e contexto.
 *
 * Toda aleatoriedade vem do Rng com semente: mesma semente ⇒ mesma partida.
 */
import { contraste } from '../entidades/escala';
import { PRORROGACAO } from '../competicoes/prorrogacao';
import { efeitoDoRitmo } from '../desenvolvimento/ritmo';
import { clamp, criarRng, type Rng } from '../aleatoriedade/rng';
import { familiaridade, fatorFamiliaridade } from '../entidades/overall';
import type { Caracteristica } from '../entidades/caracteristicas';
import { ATR_GOLEIRO, type AtributoJogo, type Jogador, type Ordem, type Tatica } from '../entidades/tipos';
import type { EstatTime, EventoPartida, FinalDeJogada, FormacaoId, GolPartida, TipoEvento } from '../entidades/tipos';
import type { Titular } from '../tatica/escalacao';
import { valorNaVaga } from '../tatica/escalacao';
import TROCAS from '../../../dados/trocas.json';
import { qualidadeDaChance } from '../tatica/efeitos';
import { type Condicoes, type EfeitoCondicoes, efeitoDasCondicoes } from './condicoes';
import { vagasDaTatica, type Vaga } from '../tatica/formacoes';
import { forcaDoCapitao, PESOS_BOLA_PARADA, type BolaParada } from '../tatica/especialistas';
import { efeitoDaOrdem, freioDasOrdens, MARCACAO, opcoesPara, RIVAL, type EfeitoOrdem } from '../tatica/ordens';
import { distribuir } from '../tatica/montagem';
import { CERA, LANCES_DA_VIRADA, lerPlano, planoPeloPlacar, type EfeitoPlano } from '../tatica/plano-de-jogo';
import { ATRIBUTOS as ATRIBUTOS_DE_LINHA, diferencaDeAtributos, forcaDaZebra } from './zebra';
import { ESPERA_FALA, juntarFalas, opcoesGrito, textoDoGrito, type FaseFala, type Grito, type JogoGrande } from './falas';
import COMANDO from '../../../dados/comando.json';
import FRENTE from '../../../dados/frente-do-gol.json';
import { PARAMETROS_MOTOR as P } from './parametros';
import { efeitoDosEstilos, type EfeitoEstilo } from './estilos';

export interface TimeEntrada {
  clubeId: string;
  tatica: Tatica;
  titulares: Titular[];
  banco: Jogador[];
  /** Técnico automático que muda a postura conforme o placar. `favorito`: não se contenta com o empate. */
  reage?: { favorito: boolean; azarao: boolean; /** modo de jogo que ele tenta quando o primeiro não resolve */ virada?: Tatica['estilo'] };
  /** Empurrão (ou tropeço) da preleção, em pontos de atributo. */
  animo?: number;
  /** Time mais (ou menos) disciplinado: multiplica a chance de cartão amarelo. */
  cartao?: number;
  /** chance de lesão deste time em relação ao normal (dificuldade, preparador) */
  lesao?: number;
  /** Características do técnico: um lado bom e um ruim do mesmo tamanho (dados/tracos-tecnico.json). */
  tecnico?: { cria: number; cede: number; cansa: number; bolaParada: number };
  /** O que a preleção deu e cobrou, por minutos de jogo. */
  fala?: FaseFala[];
}

export interface EntradaPartida {
  mandante: TimeEntrada;
  visitante: TimeEntrada;
  semente: number;
  registrarEventos: boolean;
  neutro?: boolean;
  /** Gols do jogo de ida: em ida e volta, quem precisa de gol joga como quem está perdendo. */
  vantagem?: [number, number];
  /** Substituições automáticas também para o mandante/visitante (o jogador pode desligar no futuro). */
  maxSubstituicoes?: number;
  /** Chuva, calor, altitude, gramado e viagem. Ausente = condições iguais para todos. */
  condicoes?: Condicoes;
  /** Quanto o jogo vale para os dois, de 0 a 1 (final = 1). Quem precisa do gol no fim se entrega mais quando vale mais. */
  vale?: number;
  /** Mata-mata: empate não serve para ninguém. */
  decisivo?: boolean;
  /** Empate no fim do tempo normal (somando a ida) leva a mais 30 minutos. */
  prorroga?: boolean;
  /** Rigor do árbitro: multiplica a chance de cartão (1 = médio). */
  rigorArbitro?: number;
  /** Quantas vezes mais ou menos pênaltis este campeonato marca (1 = comum). */
  penaltis?: number;
}

export interface ParticipacaoJogador {
  jogadorId: string;
  lado: 0 | 1;
  titular: boolean;
  minutos: number;
  nota: number;
  gols: number;
  assistencias: number;
  amarelos: number;
  vermelho: boolean;
  condicaoFinal: number;
  lesionado: boolean;
}

/** Segundo do apito e último minuto mostrado em cada tempo (3 e 4 são a prorrogação). */
const APITO = [0, 2700, 5400, 6300, 7200], ULTIMO_MINUTO = [0, 50, 99, 108, 124];
export interface ResultadoPartida {
  placar: [number, number];
  gols: GolPartida[];
  estat: [EstatTime, EstatTime];
  participacoes: ParticipacaoJogador[];
  eventos: EventoPartida[];
  /** Teve prorrogação. */
  prorroga?: boolean;
}

const VIRADA: Record<string, string> = { posse: 'parou de rifar a bola e passou a trabalhar o jogo', pontas: 'abriu o time e começou a atacar pelos lados', direto: 'começou a mandar bola longa na área', contra: 'passou a esperar para sair em velocidade', equilibrado: 'largou o plano inicial e reorganizou o time' };

interface PJ {
  /** soma do que os estilos de jogo dele mudam (dados/estilos.json) */
  est: EfeitoEstilo;
  /** Cache da posição: válida enquanto bola e posse não mudam (mesmo cálculo, sem refazer). */
  cBx?: number; cBy?: number; cPosse?: number; cPos?: [number, number];
  j: Jogador;
  lado: 0 | 1;
  vaga: Vaga;
  fam: number;
  cond: number;
  forma: number;
  nota: number;
  minEntrada: number;
  minSaida: number | null;
  amarelos: number;
  vermelho: boolean;
  lesionado: boolean;
  gols: number;
  assist: number;
  titular: boolean;
  car: Set<Caracteristica>;
  /** Efeito das ordens do treinador e, na marcação individual, quem ele segue. */
  ord?: EfeitoOrdem; marca?: string;
  /** Para a leitura do jogo: duelos ganhos e perdidos, bolas perdidas e toques. */
  duG: number; duP: number; perdas: number; toques: number;
  /** Mudou de posição no jogo: até este segundo ainda está se achando. */
  novo?: number;
  /** Pontos que a determinação dá (ou tira) enquanto o time está perdendo. */
  garra?: number;
}

/** Quem costuma aparecer para concluir: sem isto o centroavante faria metade dos gols. */
const PRESENCA_AREA: Record<string, number> = { ATA: P.presencaAtacante, PE: 1.75, PD: 1.75, MEI: 1.8, MC: 1.05, VOL: 0.85 };

interface Time {
  /** O melhor finalizador em campo, conferido a cada minuto. */
  perigo?: { min: number; id: string };
  /** Preço das ordens individuais dadas a muita gente. */
  freio?: { cria: number; cede: number };
  lado: 0 | 1;
  tatica: Tatica;
  emCampo: PJ[];
  banco: Jogador[];
  todos: PJ[];
  subs: number;
  bonus: number;
  posseSeg: number;
  estat: EstatTime;
  vagas: Vaga[];
  lider: number;
  /** Organização do time (saída, lado, virada da bola...). Sem escolhas: undefined. */
  pl?: EfeitoPlano; /** O plano do placar que já entrou. */ pelo?: string;
  /** Falas do técnico que ainda valem e o efeito delas agora. */
  falas: { fases: FaseFala[]; desde: number }[]; fx?: ReturnType<typeof juntarFalas>; esperaFala: number;
  /** Todo mundo na área na bola parada, até o goleiro. `vazio`: até quando o gol dele fica aberto. */
  tudo?: boolean; vazio?: number;
  /** Quem está sendo marcado de perto por este time, e por quem. */
  colados: Map<string, PJ>;
}

/** Chegada ao último terço, para a leitura do jogo: segundo, corredor (0 direita, 1 meio, 2 esquerda de quem ataca) e se virou chute. */
export interface Chegada { t: number; corredor: 0 | 1 | 2; chute: boolean }

type Acao = 'curto' | 'longo' | 'conduzir' | 'driblar' | 'cruzar' | 'finalizar';

const GOLEIRO = new Set<AtributoJogo>(ATR_GOLEIRO);
const FISICOS = new Set<AtributoJogo>(['velocidade', 'aceleracao', 'forca', 'resistencia', 'agilidade', 'equilibrio', 'impulsao', 'coordenacao']);

function estatVazia(): EstatTime {
  return { posse: 0, finalizacoes: 0, noAlvo: 0, xg: 0, escanteios: 0, faltas: 0, amarelos: 0, vermelhos: 0, passes: 0, passesCertos: 0, impedimentos: 0, roubadasNoAtaque: 0, nasCostas: 0 };
}

export function simularPartida(entrada: EntradaPartida): ResultadoPartida {
  return new Motor(entrada).rodar();
}

/** Tom usado na beira do campo durante a partida. */
export type { Grito } from './falas';
/** Escolhas do gestor num pênalti a favor: canto e tipo de batida. */
export interface EscolhaPenalti { canto: 'esq' | 'meio' | 'dir'; batida: 'colocada' | 'forte' }

/** Faixa do campo em que a jogada é aberta para os lados. */
const bxDeCriacao = (x: number) => x >= 4 && x <= 9;

export class Motor {
  private rng: Rng;
  private times: [Time, Time];
  private eventos: EventoPartida[] = [];
  private gols: GolPartida[] = [];
  private placar: [number, number] = [0, 0];
  private t = 0; // segundos
  /** 1 e 2: tempo normal; 3 e 4: prorrogação. */
  private tempo: 1 | 2 | 3 | 4 = 1;
  private fimTempo = 45 * 60;
  // estado do lance
  private posse: 0 | 1 = 0;
  private bx = 5;
  private by = 3;
  private portador!: PJ;
  private ultimoPasse: PJ | null = null;
  private transicao = 0;
  /** Lances desde a última virada da bola. */
  private virada = 99;
  private livre = 0;
  private arrancada = false;
  private rebote = false;
  private janelasSub = [60, 70, 80];
  private janelasReacao = [58, 72, 82];
  /** Avisa quem assiste que um técnico mudou o time. */
  aoReagir: ((lado: 0 | 1, texto: string) => void) | null = null;
  private maxSubs: number;
  private terminou = false; private deBolaParada = false;
  private amb: EfeitoCondicoes | null = null;
  private paradas = { vermelho: 0, lesao: 0 };
  private penaltiPendente: { atk: Time; def: Time } | null = null;
  /** Lado controlado por uma pessoa: não faz substituições automáticas por cansaço e decide os próprios pênaltis. */
  humano: 0 | 1 | null = null;
  /** O time comandado pelo usuário também troca os cansados sozinho. */
  trocasAuto = false;
  /** Quanto os gritos do gestor rendem (talento Motivador). */
  /** Pontos do talento de motivador do gestor. */
  talentoFala = 0;
  /** Clássico ou mata-mata: motivar funciona melhor. */
  grande: JogoGrande = null;
  private chegadas: [Chegada[], Chegada[]] = [[], []];
  private janelasRival = [...RIVAL.minutos];

  /** Nas divisões de baixo os gerais são próximos: cada ponto acima ou abaixo da média de quem está em campo pesa mais (dados/escala.json). */
  private meio = 60; private meioGol = 60; private peso1 = 1; private pontaria = 1;
  /** Quanto falta ou sobra para o nível de referência: a Série D dribla, sofre falta e acerta o alvo entre iguais tanto quanto a Série A. */
  private nivel = 0;
  constructor(private entrada: EntradaPartida) {
    this.rng = criarRng(entrada.semente);
    this.maxSubs = entrada.maxSubstituicoes ?? 5;
    this.times = [this.criarTime(entrada.mandante, 0), this.criarTime(entrada.visitante, 1)];
    if (!entrada.neutro) this.times[0].bonus = P.vantagemCasa;
    { const campo = this.times.flatMap((t) => t.emCampo), linha = campo.filter((p) => p.vaga.pos !== 'GOL'), gol = campo.filter((p) => p.vaga.pos === 'GOL'), media = (l: PJ[], as: readonly AtributoJogo[]) => l.reduce((s, p) => s + as.reduce((q, a) => q + p.j.atr[a], 0) / as.length, 0) / Math.max(1, l.length);
      if (linha.length) this.meio = media(linha, ATRIBUTOS_DE_LINHA); if (gol.length) this.meioGol = media(gol, ATR_GOLEIRO); this.peso1 = contraste(this.meio); this.pontaria = 1 / (1 + (this.peso1 - 1) * P.pontariaNoContraste); }
    this.nivelarExtremos();
    { const l = this.times.flatMap((t) => t.emCampo.filter((p) => p.vaga.pos !== 'GOL').map((p) => p.j.atr.drible)); this.nivel = l.length ? clamp(P.nivelDeReferencia - l.reduce((a, b) => a + b, 0) / l.length, -30, 30) : 0; for (const t of this.times) for (const p of t.emCampo) p.garra = this.garraDe(p.j); }
    if (entrada.condicoes) { this.amb = efeitoDasCondicoes(entrada.condicoes); for (const t of this.times) { const a = this.amb.time[t.lado]; t.bonus += a.bonus; if (a.folego) for (const p of t.emCampo) p.cond = Math.max(30, p.cond - a.folego); } }
  }

  /** Diferença grande demais pesa menos, conforme a tática, o mando, a moral, o cansaço e o dia (ver zebra.ts). */
  private nivelarExtremos() {
    const { mandante: m, visitante: v, neutro } = this.entrada, d = diferencaDeAtributos(m, v) * this.peso1, casaMenor = d < 0;
    const excesso = Math.max(0, Math.abs(d) - P.zebra.diferencaComum); if (!excesso) return;
    const sobra = excesso * forcaDaZebra(casaMenor ? m : v, casaMenor ? v : m, casaMenor && !neutro, this.rng.range(-1, 1)) * Math.sign(d);
    this.times[0].bonus -= sobra / 2; this.times[1].bonus += sobra / 2;
  }

  private criarTime(te: TimeEntrada, lado: 0 | 1): Time {
    const vagas = vagasDaTatica(te.tatica);
    const emCampo = te.titulares.map(({ jogador, vaga }) => this.criarPJ(jogador, lado, vagas[vaga], 0, true));
    const time: Time = { lado, tatica: te.tatica, emCampo, banco: [...te.banco], todos: [...emCampo], subs: 0, bonus: te.animo ?? 0, posseSeg: 0, estat: estatVazia(), vagas, lider: 0, colados: new Map(), falas: te.fala?.length ? [{ fases: te.fala, desde: 0 }] : [], esperaFala: 0 };
    if (time.falas.length) time.fx = juntarFalas(time.falas, 0);
    this.lerOrdens(time);
    this.atualizarLider(time);
    return time;
  }

  private criarPJ(j: Jogador, lado: 0 | 1, vaga: Vaga, min: number, titular: boolean): PJ {
    const forma = this.rng.normal(0, ((100 - j.ocultos.consistencia) / 100) * P.variacaoForma) + (j.moral - 65) / 12 + efeitoDoRitmo(j.ritmo) + this.pesoDoJogo() * ((j.pers.pressao + j.ocultos.jogosGrandes) / 2 - 55) * P.gesto.decisao;
    return { j, lado, vaga, fam: fatorFamiliaridade(familiaridade(j, vaga.pos)), cond: j.condicao, forma, garra: this.garraDe(j), nota: 0, minEntrada: min, minSaida: null, amarelos: 0, vermelho: false, lesionado: false, gols: 0, assist: 0, titular, car: new Set(j.caracteristicas ?? []), est: efeitoDosEstilos(j.caracteristicas), duG: 0, duP: 0, perdas: 0, toques: 0 };
  }

  private garraDe(j: Jogador): number { return clamp((j.atr.determinacao + this.nivel - 65) * P.gesto.garra, -P.gesto.garraMaxima, P.gesto.garraMaxima); }
  /** De 0 (jogo comum) a 1 (final): quanto o jogo mexe com a cabeça de quem joga. */
  private pesoDoJogo(): number { return clamp(((this.entrada.vale ?? 0.5) - 0.55) / 0.45, this.entrada.decisivo ? 0.5 : 0, 1); }

  /** Relê as ordens da tática: valem para quem está em campo, inclusive quem acabou de entrar. */
  private lerOrdens(time: Time) {
    time.pl = lerPlano(time.tatica.plano);
    time.colados = new Map(); time.freio = freioDasOrdens(time.emCampo.filter((p) => p.vaga.pos !== 'GOL').map((p) => time.tatica.ordens?.[p.j.id]));
    for (const p of time.emCampo) { const o = time.tatica.ordens?.[p.j.id]; p.ord = efeitoDaOrdem(o); p.marca = o?.defesa === 'marcar' && p.vaga.pos !== 'GOL' ? o.marca : undefined; if (p.marca) time.colados.set(p.marca, p); p.cBx = undefined; }
  }
  /** Quanto a procura por um jogador cai quando alguém cola nele: depende de quem é melhor nisso. */
  /** O rival vigia quem decide: o melhor finalizador em campo recebe menos livre na frente, e menos ainda depois de cada gol. */
  private vigiado(p: PJ): number {
    const t = this.times[p.lado], min = Math.floor(this.t / 60); if (!t.perigo || t.perigo.min !== min) { let m: PJ | null = null, v = -1; for (const x of t.emCampo) { if (x.vaga.pos === 'GOL') continue; const f = x.j.atr.finalizacao + x.j.atr.compostura * 0.3; if (f > v) { v = f; m = x; } } t.perigo = { min, id: m?.j.id ?? '' }; }
    return (t.perigo.id === p.j.id ? P.vigia.melhor : 1) * P.vigia.porGol ** p.gols;
  }
  private marcado(p: PJ): number {
    const m = this.times[1 - p.lado].colados.get(p.j.id); if (!m) return 1;
    const foge = this.mix(p, { agilidade: 0.35, antecipacao: 0.35, aceleracao: 0.3 }), cola = this.mix(m, { marcacao: 0.5, antecipacao: 0.25, aceleracao: 0.25 });
    return clamp(MARCACAO.procura + (foge - cola) * MARCACAO.porPonto, MARCACAO.limites[0], MARCACAO.limites[1]);
  }

  // ---------- atributos efetivos ----------
  private ef(p: PJ, a: AtributoJogo): number {
    const base = this.peso1 === 1 ? p.j.atr[a] : (GOLEIRO.has(a) ? this.meioGol : this.meio) + (p.j.atr[a] - (GOLEIRO.has(a) ? this.meioGol : this.meio)) * this.peso1;
    // cansado, quem tem determinação segura o corpo e quem tem concentração segura a cabeça
    const gasto = 1 - p.cond / 100, fisico = FISICOS.has(a), segura = (p.fam * p.j.atr[fisico ? 'determinacao' : 'concentracao'] - 60) * P.fibra;
    const fc = 1 - (fisico ? 0.45 : 0.18) * gasto * (1 - segura);
    const time = this.times[p.lado];
    return base * p.fam * fc + p.forma + time.bonus + time.lider + (time.fx?.pontos ?? 0) + (this.placar[1 - p.lado] > this.placar[p.lado] ? p.garra ?? 0 : 0) - (p.novo !== undefined && this.t < p.novo ? COMANDO.adaptacao.pontos : 0);
  }

  /** Pontos acima ou abaixo da média do jogo num atributo: a mesma conta vale na Série A e na Série D. */
  private acima(p: PJ, a: AtributoJogo): number { return this.ef(p, a) + this.nivel - P.nivelDeReferencia; }
  /** Pique: a arrancada conta tanto quanto a velocidade final. */
  private pique(p: PJ): number { return this.ef(p, 'velocidade') * 0.55 + this.ef(p, 'aceleracao') * 0.45; }
  /** Quanto o marcador atrapalha o chute: quem tem equilíbrio chuta inteiro. */
  private torto(c: PJ): number { return clamp(1 - this.acima(c, 'equilibrio') * P.gesto.corpo, 0.5, 1.5); }
  /** O goleiro que comanda a defesa: a zaga lê melhor o passe perto da área. */
  private voz(time: Time): number { const g = this.goleiro(time); return g ? (this.ef(g, 'comunicacao') - 60) * P.vozDoGoleiro : 0; }

  private mix(p: PJ, pesos: Partial<Record<AtributoJogo, number>>): number {
    let s = 0;
    let w = 0;
    for (const k in pesos) {
      const a = k as AtributoJogo;
      s += this.ef(p, a) * pesos[a]!;
      w += pesos[a]!;
    }
    return s / w;
  }

  // ---------- posições ----------
  private posicao(p: PJ): [number, number] {
    if (p.cBx === this.bx && p.cBy === this.by && p.cPosse === this.posse) return p.cPos!;
    const r = this.calcPosicao(p);
    p.cBx = this.bx; p.cBy = this.by; p.cPosse = this.posse; p.cPos = r;
    return r;
  }

  private calcPosicao(p: PJ): [number, number] {
    const time = this.times[p.lado];
    const ataca = p.lado === this.posse;
    const bolaX = ataca ? this.bx : 11 - this.bx;
    const bolaY = ataca ? this.by : 7 - this.by;
    let x: number;
    if (p.vaga.pos === 'GOL') {
      x = 0.3 + Math.max(0, bolaX - 5) * 0.15;
    } else {
      x = p.vaga.x + (bolaX - 5.5) * 0.45 + (ataca ? 0.9 : -0.4);
      const m = time.tatica.mentalidade;
      if (ataca) x += m === 'ofensiva' ? 0.5 : m === 'defensiva' ? -0.5 : 0;
      else x += time.tatica.linha === 'alta' ? 0.9 : time.tatica.linha === 'baixa' ? -0.9 : 0;
      if (ataca) {
        if (p.car.has('chegaNaArea') && bolaX >= 6) x += 1.2;
        if (p.car.has('armadorRecuado')) x -= 0.6;
        if (p.car.has('lateralApoiador')) x += 1.5;
        if (p.car.has('atacaEspaco')) x += 0.2;
        if (p.car.has('pivo')) x += 0.3;
      } else if (p.car.has('lateralApoiador')) x += 0.5;
      if (ataca) x += p.est.x;
      if (p.ord) x += (ataca ? p.ord.x : p.ord.xDefesa) ?? 0;
    }
    let y = p.vaga.y + (bolaY - 3.5) * 0.3;
    if (!ataca && p.est.xDefesa && bolaX >= 4.5) { const k = 0.05 * p.est.xDefesa; x += (bolaX - x) * k; y += (bolaY - y) * k; } // marca na frente: na saída do rival, vai em cima da bola
    if (ataca && p.car.has('caiPelasPontas')) y += p.vaga.y < 3.5 ? -1.5 : 1.5;
    if (ataca && p.est.abre) y += (y < 3.5 ? -1 : 1) * Math.max(p.est.abre, -Math.abs(y - 3.5));
    if (ataca && p.ord?.lado) y += (y < 3.5 ? -1 : 1) * (p.ord.lado > 0 ? p.ord.lado : Math.max(p.ord.lado, -Math.abs(y - 3.5)));
    // colado em alguém: vai para onde ele vai, do lado do gol
    if (!ataca && p.marca) { const alvo = this.times[1 - p.lado].emCampo.find((o) => o.j.id === p.marca); if (alvo) { const [ax, ay] = this.posicao(alvo); const k = MARCACAO.segue; x += (11 - ax - 0.35 - x) * k; y += (7 - ay - y) * k; } }
    x = clamp(x, 0, 11);
    y = clamp(y, 0, 7);
    return ataca ? [x, y] : [11 - x, 7 - y];
  }

  private peso(p: PJ, tx: number, ty: number): number {
    const [x, y] = this.posicao(p);
    const dx = x - tx;
    const dy = (y - ty) * 0.8;
    return Math.exp(-(dx * dx + dy * dy) / (2 * 1.6 * 1.6));
  }

  private escolherPerto(time: Time, tx: number, ty: number, excluir?: PJ, incluirGoleiro = false): PJ {
    const cands = time.emCampo.filter((p) => p !== excluir && (incluirGoleiro || p.vaga.pos !== 'GOL'));
    if (cands.length === 0) return time.emCampo[0];
    const defendendo = time.lado !== this.posse;
    return this.rng.weighted(cands, (p) => (this.peso(p, tx, ty) + 0.01) * (defendendo ? (p.car.has('marcadorImplacavel') ? 1.4 : 1) * p.est.disputa : 1));
  }

  private pressao(): number {
    const def = this.times[1 - this.posse];
    let soma = 0;
    for (const p of def.emCampo) if (p.vaga.pos !== 'GOL') soma += this.peso(p, this.bx, this.by) * (p.ord?.pressao ?? 1);
    const tat = def.tatica;
    let f = tat.pressao === 'alta' ? 1.25 : tat.pressao === 'baixa' ? 0.8 : 1;
    if (this.bx <= 4) f += tat.pressao === 'alta' ? 0.25 : tat.pressao === 'baixa' ? -0.3 : 0;
    if (this.bx >= 8) f += tat.linha === 'baixa' ? 0.25 : tat.linha === 'alta' ? -0.1 : 0;
    if (this.bx >= 9) f += 0.3;
    const [sit, dif] = this.noPlacar(def.lado); f *= P.placar.pressao[sit][dif] * (1 - P.homemAMenos.pressao * (this.falta11(def) - 0.4 * this.falta11(this.times[this.posse])));
    let pr = clamp((soma * f * (def.fx?.pressao ?? 1)) / 1.5, 0, 1.8);
    if (def.pl?.perdeu && this.virada < LANCES_DA_VIRADA) pr = Math.min(1.8, pr * def.pl.perdeu.pressao!);
    // atacar sempre pelo mesmo lado deixa a defesa esperando ali
    const rumo = this.times[this.posse].pl?.lado?.rumo; if (rumo !== undefined && this.bx >= 4 && (rumo === 0 ? Math.abs(this.by - 3.5) < 1.6 : (this.by - 3.5) * rumo > 1)) pr *= 1.03;
    if (this.transicao > 0) pr *= 0.55;
    if (this.livre > 0) pr *= 0.5;
    return pr;
  }

  private goleiro(time: Time): PJ | null {
    return time.emCampo.find((p) => p.vaga.pos === 'GOL') ?? null;
  }

  // ---------- registro ----------
  private ev(tipo: TipoEvento, lado: 0 | 1, jogador?: PJ, outro?: PJ, extra?: Partial<EventoPartida>) {
    if (!this.entrada.registrarEventos) return;
    const x = this.posse === 0 ? this.bx : 11 - this.bx;
    const y = this.posse === 0 ? this.by : 7 - this.by;
    this.eventos.push({ min: Math.min(ULTIMO_MINUTO[this.tempo], Math.floor(this.t / 60) + 1), seg: Math.floor(this.t % 60), tipo, lado, jogadorId: jogador?.j.id, outroId: outro?.j.id, x, y, ...extra });
  }

  // ---------- fluxo ----------
  rodar(): ResultadoPartida {
    this.comecar();
    while (this.passo());
    return this.finalizar();
  }

  comecar() {
    this.ev('inicio', 0);
    this.fimTempo = Infinity;
    this.saida(0);
  }

  /** Avança um lance. Devolve false quando a partida acabou. A partida jogada passo a passo sem interferência é idêntica à de rodar(). */
  passo(): boolean {
    if (this.terminou) return false;
    if (this.penaltiPendente) { this.baterPenalti(); return true; }
    const apito = APITO[this.tempo]; if (this.t >= apito && this.fimTempo === Infinity) this.fimTempo = apito + Math.max(0.5, this.acrescimo()) * 60;
    if (this.t >= this.fimTempo) {
      if (this.tempo === 1) {
        this.ev('intervalo', 0);
        this.tempo = 2;
        this.t = 45 * 60;
        this.fimTempo = Infinity; this.paradas = { vermelho: 0, lesao: 0 };
        for (const time of this.times) for (const p of time.emCampo) p.cond = Math.min(100, p.cond + 4);
        this.saida(1);
        return true;
      }
      // empate no mata-mata com prorrogação: mais dois tempos de quinze, com uma troca extra
      if ((this.tempo === 2 && this.entrada.prorroga && this.noConfronto(0) === 0) || this.tempo === 3) {
        const segunda = this.tempo === 3; this.ev(segunda ? 'meioProrroga' : 'prorroga', 0); if (!segunda) this.maxSubs += PRORROGACAO.substituicoes;
        this.t = APITO[this.tempo]; this.tempo = segunda ? 4 : 3; this.fimTempo = Infinity; this.paradas = { vermelho: 0, lesao: 0 }; for (const time of this.times) for (const p of time.emCampo) p.cond = Math.min(100, p.cond + PRORROGACAO.descanso);
        this.saida(segunda ? 1 : 0); return true;
      }
      this.ev('fim', 0);
      this.terminou = true;
      return false;
    }
    this.verificarSubstituicoes();
    this.reagirAoPlacar();
    this.planosDoPlacar();
    this.rivalColar();
    this.lance();
    return true;
  }

  // ---------- acompanhamento e interferência ao vivo ----------
  get acabou() { return this.terminou; }
  get listaEventos(): readonly EventoPartida[] { return this.eventos; }
  get segundos() { return this.t; }
  get placarAtual(): [number, number] { return [...this.placar]; }
  get esperandoPenalti(): { lado: 0 | 1; cobrador: Jogador } | null {
    if (!this.penaltiPendente) return null;
    return { lado: this.penaltiPendente.atk.lado, cobrador: this.cobradorPenalti(this.penaltiPendente.atk).j };
  }
  folegoDe(id: string): number | undefined { for (const t of this.times) for (const p of t.emCampo) if (p.j.id === id) return p.cond; return undefined; }
  /** Só a tática, sem montar a foto do time: a tela pergunta a cada quadro. */
  taticaDe(lado: 0 | 1): Tatica { return this.times[lado].tatica; }
  /** Manda (ou desiste de mandar) todo mundo para a área na bola parada. */
  todosNaArea(lado: 0 | 1, liga: boolean) { this.times[lado].tudo = liga; }
  /** Está valendo para a tela: no fim do jogo e perdendo. */
  tudoNaArea(lado: 0 | 1): boolean { return !!this.times[lado].tudo && this.noConfronto(lado) < 0; }
  /** Quem está em campo (com fôlego, nota parcial e cartões) e no banco. */
  situacao(lado: 0 | 1) {
    const t = this.times[lado];
    return {
      emCampo: t.emCampo.map((p) => ({ jogador: p.j, vaga: p.vaga, cond: Math.round(p.cond), nota: Math.round(clamp(6 + p.nota, 3, 10) * 10) / 10, ordem: t.tatica.ordens?.[p.j.id], duelos: [p.duG, p.duP] as [number, number], perdas: p.perdas, toques: p.toques, coladoPor: this.times[1 - lado].colados.get(p.j.id)?.j, amarelos: p.amarelos, gols: p.gols, lesionado: p.lesionado })),
      banco: [...t.banco], subsFeitas: t.subs, maxSubs: this.maxSubs, tatica: t.tatica, estat: t.estat, posseSeg: t.posseSeg, chegadas: this.chegadas[lado] as readonly Chegada[],
    };
  }
  /** Muda mentalidade, pressão, linha ou ritmo com a bola rolando. */
  mudarTatica(lado: 0 | 1, m: Partial<Pick<Tatica, 'mentalidade' | 'pressao' | 'linha' | 'ritmo' | 'estilo' | 'plano'>>) {
    this.times[lado].tatica = { ...this.times[lado].tatica, ...m };
    this.lerOrdens(this.times[lado]);
  }
  /** Ordem para um jogador com a bola rolando. `null` tira todas. */
  ordenar(lado: 0 | 1, jogadorId: string, o: Ordem | null) {
    const t = this.times[lado], ordens = { ...t.tatica.ordens }; if (!o) delete ordens[jogadorId]; else { const n = { ...ordens[jogadorId], ...o }; if (n.defesa !== 'marcar') delete n.marca; ordens[jogadorId] = n; }
    t.tatica = { ...t.tatica, ordens }; this.lerOrdens(t);
  }
  /** Quem está cansado e o melhor reserva para a posição dele, do mais cansado para o menos. Só sugere: não muda a partida. */
  sugerirTrocas(lado: 0 | 1): { sai: Jogador; entra: Jogador; pos: Vaga['pos']; cond: number }[] {
    const t = this.times[lado]; if (this.t / 60 < TROCAS.minuto || t.subs >= this.maxSubs) return [];
    const usados = new Set<Jogador>(), l: { sai: Jogador; entra: Jogador; pos: Vaga['pos']; cond: number }[] = [];
    for (const p of [...t.emCampo].filter((x) => x.vaga.pos !== 'GOL' && x.cond < TROCAS.folego).sort((a, b) => a.cond - b.cond)) {
      if (l.length >= this.maxSubs - t.subs) break;
      const entra = t.banco.filter((j) => j.posicao !== 'GOL' && !usados.has(j)).sort((a, b) => valorNaVaga(b, p.vaga.pos) - valorNaVaga(a, p.vaga.pos))[0]; if (!entra) break;
      if (p.cond >= TROCAS.folegoCritico && valorNaVaga(entra, p.vaga.pos) < valorNaVaga(p.j, p.vaga.pos) * (1 - TROCAS.perda)) continue;
      usados.add(entra); l.push({ sai: p.j, entra, pos: p.vaga.pos, cond: Math.round(p.cond) });
    }
    return l;
  }
  trocar(lado: 0 | 1, saiId: string, entraId: string): boolean {
    const time = this.times[lado];
    const sai = time.emCampo.find((p) => p.j.id === saiId);
    const entra = time.banco.find((j) => j.id === entraId);
    return !!sai && !!entra && this.substituir(time, sai, entra);
  }
  /** O que cada grito dá e cobra agora. */
  gritosAgora(lado: 0 | 1, vestiario = false) {
    const time = this.times[lado], media = (f: (p: PJ) => number) => time.emCampo.reduce((x, p) => x + f(p), 0) / Math.max(1, time.emCampo.length);
    const d = diferencaDeAtributos(this.entrada.mandante, this.entrada.visitante);
    return opcoesGrito({
      saldo: this.noConfronto(lado), minuto: this.t / 60, forca: lado === 0 ? d : -d,
      temperamento: media((p) => p.j.pers.temperamento), pressao: media((p) => p.j.pers.pressao), talento: this.talentoFala, grande: this.grande, vestiario,
    });
  }

  /** Fala da beira do campo ou do vestiário: vale alguns minutos e troca a anterior. Não gasta o gerador: a partida com e sem fala segue comparável. */
  gritar(lado: 0 | 1, tom: Grito, vestiario = false): { texto: string } | null {
    const time = this.times[lado], o = this.gritosAgora(lado, vestiario).find((x) => x.tom === tom); if (!o) return null;
    time.falas = [...time.falas.filter((f) => f.desde === 0), { fases: o.fases, desde: Math.max(0.01, this.t / 60) }]; time.fx = juntarFalas(time.falas, this.t / 60); time.esperaFala = this.t + ESPERA_FALA * 60;
    return { texto: textoDoGrito(tom) };
  }
  esperaDoGrito(lado: 0 | 1): number { return Math.max(0, Math.ceil((this.times[lado].esperaFala - this.t) / 60)); }

  /** Muda o desenho com a bola rolando. Fôlego, nota e cartões ficam; quem troca de posição leva uns minutos para se achar. */
  remontar(lado: 0 | 1, d: { formacao: FormacaoId; posicoes?: Vaga[] | null; lugares?: Record<string, number> }): boolean {
    const time = this.times[lado], tatica: Tatica = { ...time.tatica, formacao: d.formacao, posicoes: d.posicoes ?? null }, vagas = vagasDaTatica(tatica);
    const certo = (l?: Record<string, number>) => !!l && time.emCampo.every((p) => vagas[l[p.j.id]] && (vagas[l[p.j.id]].pos === 'GOL') === (p.vaga.pos === 'GOL')) && new Set(time.emCampo.map((p) => l[p.j.id])).size === time.emCampo.length;
    const lugares = certo(d.lugares) ? d.lugares! : distribuir(time.emCampo.map((p) => ({ jogador: p.j, vaga: p.vaga })), vagas); if (!certo(lugares)) return false;
    const ordens = { ...tatica.ordens };
    for (const p of time.emCampo) {
      const nova = vagas[lugares[p.j.id]]; if (nova.pos !== p.vaga.pos) { p.novo = this.t + COMANDO.adaptacao.minutos * 60; p.fam = fatorFamiliaridade(familiaridade(p.j, nova.pos)); }
      p.vaga = nova; p.cBx = undefined; const o = ordens[p.j.id]; if (o) { const n = { ...o } as Record<string, unknown>; for (const k of ['movimento', 'decisao', 'defesa'] as const) if (o[k] && !opcoesPara(k, nova.pos).some((x) => x.id === o[k])) { delete n[k]; if (k === 'defesa') delete n.marca; } ordens[p.j.id] = n as Ordem; }
    }
    time.vagas = vagas; time.tatica = { ...tatica, ordens }; for (const t of this.times) this.lerOrdens(t);
    this.ev('remonta', lado, undefined, undefined, { remonta: { formacao: d.formacao, posicoes: d.posicoes ?? null, lugares } });
    return true;
  }

  /** Quantos jogadores de linha faltam. */
  private falta11(t: Time) { return 10 - t.emCampo.reduce((n, p) => n + (p.vaga.pos === 'GOL' ? 0 : 1), 0); }
  /** Situação no placar: perde ou ganha, e por quanto (até 2). */
  /** Saldo que decide: o do jogo mais o da ida. */
  private noConfronto(l: 0 | 1): number { const v = this.entrada.vantagem ?? [0, 0]; return this.placar[l] - this.placar[1 - l] + v[l] - v[1 - l]; }
  private noPlacar(l: 0 | 1): ['perde' | 'ganha', 0 | 1 | 2] { const s = this.noConfronto(l); return [s < 0 ? 'perde' : 'ganha', Math.min(2, Math.abs(s)) as 0 | 1 | 2]; }
  private acrescimo(): number {
    if (this.tempo > 2) return this.rng.range(0.5, 1.8);
    const A = P.acrescimos, [b, r] = this.tempo === 1 ? A.primeiro : A.segundo, de = this.tempo === 1 ? 0 : 45, gols = this.gols.filter((g) => g.minuto > de).length, d = Math.abs(this.placar[0] - this.placar[1]);
    return b + this.rng.range(0, r) + gols * A.gol + (this.tempo === 2 && this.times.some((x) => x.pl?.cera) ? CERA.acrescimo : 0) + this.paradas.vermelho * A.vermelho + this.paradas.lesao * A.lesao - (this.tempo === 2 && d > 2 ? A.decidido : this.tempo === 2 && d === 2 ? A.decidido * 0.7 : 0);
  }

  private saida(lado: 0 | 1) {
    this.posse = lado;
    this.bx = 5;
    this.by = 3;
    const time = this.times[lado];
    this.portador = time.emCampo.find((p) => ['MC', 'VOL', 'MEI'].includes(p.vaga.pos)) ?? time.emCampo[time.emCampo.length - 1];
    this.ultimoPasse = null;
    this.transicao = 0;
    this.livre = 0;
    this.arrancada = false;
  }

  private tec(l: 0 | 1) { return (l === 0 ? this.entrada.mandante : this.entrada.visitante).tecnico; }
  private avancar(seg: number) {
    const ritmo = this.times[this.posse].tatica.ritmo;
    const dt = seg * (ritmo === 'rapido' ? 0.85 : ritmo === 'lento' ? 1.15 : 1) * (this.times[this.posse].pl?.cera ? CERA.tempo : 1) * (1 - P.retaFinal.pressa * this.precisa(this.posse)) * (1 + P.retaFinal.catimba * this.precisa((1 - this.posse) as 0 | 1));
    this.t += this.amb ? dt / this.amb.ritmo : dt;
    this.times[this.posse].posseSeg += dt;
    for (const time of this.times) {
      const def = time.lado !== this.posse;
      const fPress = def ? (time.tatica.pressao === 'media' ? 1 : P.tatica.pressao[time.tatica.pressao].cansa) : 1;
      const fRitmo = time.tatica.ritmo === 'normal' ? 1 : P.tatica.ritmo[time.tatica.ritmo].cansa;
      for (const p of time.emCampo) {
        const res = p.j.atr.resistencia;
        const taxa = P.fadigaPorMinuto * (P.fadigaResistencia[0] - res / P.fadigaResistencia[1]) * fPress * fRitmo * (p.vaga.pos === 'GOL' ? 0.3 : 1) * (p.ord?.cansa ?? 1) * p.est.folego * (this.tec(p.lado)?.cansa ?? 1) * (this.amb?.time[p.lado].cansa ?? 1) * (time.fx?.cansa ?? 1) * (time.pl?.cansa ?? 1);
        p.cond = Math.max(5, p.cond - (taxa * dt) / 60);
      }
    }
    this.virada++;
    if (this.transicao > 0) this.transicao--;
    if (this.livre > 0) this.livre--;
  }

  private trocarPosse(novo: PJ, bxNovo: number, byNovo: number, contra = true, desarme = false) {
    const perdeu = this.times[this.posse];
    this.posse = novo.lado;
    this.bx = clamp(Math.round(bxNovo), 0, 11);
    this.by = clamp(Math.round(byNovo), 0, 7);
    this.portador = novo;
    this.ultimoPasse = null;
    this.arrancada = false;
    this.rebote = false;
    if (desarme && this.bx >= 8) this.times[this.posse].estat.roubadasNoAtaque!++;
    if (contra && this.bx >= 3 && this.bx <= 7) {
      const exposto = perdeu.tatica.mentalidade === 'ofensiva' || perdeu.tatica.pressao === 'alta' || perdeu.tatica.linha === 'alta';
      this.transicao = (exposto ? 3 : 1) + (this.times[this.posse].tatica.estilo === 'contra' ? P.tatica.arrancada.lances : 0);
    } else this.transicao = 0;
    this.virada = 0; if (this.transicao > 0 || contra) { const minha = this.times[this.posse].pl?.ganhou?.transicaoMinha ?? 0, deles = perdeu.pl?.perdeu?.transicaoDeles ?? 0; if (minha || deles) this.transicao = Math.max(0, this.transicao + minha + (this.transicao > 0 ? deles : 0)); }
  }

  private espelho(x: number, y: number): [number, number] {
    return [11 - x, 7 - y];
  }

  private lance() {
    for (const x of this.times) if (x.falas.length) x.fx = juntarFalas(x.falas, this.t / 60);
    const c = this.portador;
    const atk = this.times[this.posse];
    const pr = this.pressao();
    if (this.naFrente(c)) return this.decidirNaFrente(c, atk, pr);
    const acao = this.escolherAcao(c, atk, pr);
    switch (acao) {
      case 'curto': return this.passe(c, atk, pr, false);
      case 'longo': return this.passe(c, atk, pr, true);
      case 'conduzir': return this.duelo(c, atk, pr, false);
      case 'driblar': return this.duelo(c, atk, pr, true);
      case 'cruzar': return this.cruzamento(c, atk, false);
      case 'finalizar': return this.finalizacao(c, atk, pr, this.arrancada ? 'arrancada' : this.rebote ? 'rebote' : 'jogada');
    }
  }

  /** De frente para o gol: dentro da área pelo meio, ou arrancando sozinho para ela. */
  private naFrente(c: PJ): boolean { return (this.bx >= FRENTE.desde || (this.bx === FRENTE.desde - 1 && this.arrancada)) && this.by >= 2 && this.by <= 5 && c.vaga.pos !== 'GOL'; }
  /** Chance de gol se `c` chutar daquele ponto agora. A mesma conta do chute, para decidir e chutar com o mesmo número. */
  private valorDoChute(c: PJ, bx: number, by: number, pr: number, vezes: number): number {
    const atk = this.times[this.posse], def = this.times[1 - this.posse], gk = this.goleiro(def), xg = clamp(this.xgBase(bx, by) * vezes * (1 - 0.35 * Math.min(1, pr) * this.torto(c)) * P.escalaXg * qualidadeDaChance(atk.tatica, def.tatica) * this.situacaoDaChance(atk, def), 0.01, 0.7);
    const qa = this.mix(c, { finalizacao: 0.55, compostura: 0.25, tecnica: 0.12, coordenacao: 0.08 }), qg = gk ? this.mix(gk, { reflexos: 0.3, posicionamentoGol: 0.25, alcance: 0.17, tempoReacao: 0.16, umContraUm: 0.12 }) : 10;
    return clamp(xg * P.conversao * Math.exp((qa - qg) / P.escalaFinalizacao), 0.004, 0.92) * (1 - P.chanceBloqueio * Math.min(1.5, pr + 0.3));
  }
  private pressaoEm(x: number, y: number): number { const [a, b] = [this.bx, this.by]; this.bx = x; this.by = y; const p = this.pressao(); this.bx = a; this.by = b; return p; }

  /** Na cara do gol: chutar, rolar para quem está livre, tabelar, driblar o goleiro, cavar ou segurar a bola. Quem tem visão enxerga mais companheiros, o fominha pensa em si, e a frieza evita a escolha errada. */
  private decidirNaFrente(c: PJ, atk: Time, pr: number) {
    const def = this.times[1 - this.posse], gk = this.goleiro(def), { bx, by, arrancada: arr } = this, F = FRENTE, vezes = arr ? 2.2 : this.rebote ? 1.3 : 1; c.toques++;
    const cerca = this.escolherPerto(def, bx, by); if (bx >= 10 && this.rng.chance(F.derrubado.chance * Math.min(1.5, pr) * (0.5 + 0.5 * this.ef(cerca, 'agressividade') / 60) * (this.entrada.penaltis ?? 1) * (this.amb?.falta ?? 1))) { this.arrancada = this.rebote = false; return this.falta(c, cerca, atk, def, true); }
    const eu = this.valorDoChute(c, bx, by, pr, vezes), olho = this.mix(c, { visao: 0.6, criatividade: 0.2, decisoes: 0.2 }), cabeca = this.mix(c, { decisoes: 0.5, compostura: 0.3, antecipacao: 0.2 }) + this.nivel;
    const ego = clamp((c.j.pers.ambicao - F.ego.ambicao[0]) / F.ego.ambicao[1] - (this.ef(c, 'trabalhoEquipe') - F.ego.equipe[0]) / F.ego.equipe[1] + (c.car.has('oportunista') ? F.ego.oportunista : 0) + (c.car.has('garcom') ? F.ego.garcom : 0) + ((c.ord?.acoes?.finalizar ?? 1) - 1) * 0.3, F.ego.min, F.ego.max);
    let m: { p: PJ; x: number; y: number; pr: number; passa: number; v: number; g: number } | null = null, livre = 0;
    for (const p of atk.emCampo) {
      if (p === c || p.vaga.pos === 'GOL') continue; const [px, py] = this.posicao(p), g = Math.hypot((px - bx) * 8.75, (py - by) * 8.5); if (g < F.ver.perto || g > F.ver.longe) continue;
      const x = clamp(Math.round(px), 0, 11), y = clamp(Math.round(py), 0, 7); if (x < 9 || y < 2 || y > 5) continue;
      const perto = this.escolherPerto(def, (bx + x) / 2, (by + y) / 2), passa = clamp((arr ? F.rolar.arrancada : F.rolar.passe) + (P.fatorDiferenca * (this.mix(c, { passe: 0.5, visao: 0.25, compostura: 0.25 }) - this.mix(perto, { antecipacao: 0.5, posicionamento: 0.3, marcacao: 0.2 }))) / 100 - F.rolar.pressao * (pr - 1), F.rolar.min, F.rolar.max);
      const pp = this.pressaoEm(x, y) * (arr ? 0.6 : 0.8), v = passa * this.vigiado(p) * ((F.rolar.vigia as Record<string, number>)[p.vaga.pos] ?? 1) * this.valorDoChute(p, x, y, pp, arr ? F.rolar.caraArrancada : F.rolar.cara); livre = Math.max(livre, v);
      if (this.rng.chance(clamp(F.ver.base + (olho + this.nivel - 60) * F.ver.porPonto, F.ver.min, F.ver.max)) && (!m || v > m.v)) m = { p, x, y, pr: pp, passa, v, g };
    }
    const o: [string, number][] = [['chutar', eu * (1 + ego)], ['seguir', F.seguir * (1 + 0.3 * Math.min(1, pr))]]; if (m) o.push(['rolar', m.v * (1 - ego)]);
    const volta = m && m.g <= F.tabela.ate && pr > F.tabela.pressao && !arr ? clamp(m.passa * F.tabela.volta, 0.2, 0.85) : 0; if (volta) o.push(['tabela', volta * this.valorDoChute(c, Math.min(11, bx + 1), by, pr * 0.5, F.rolar.cara) * (1 - ego / 2)]);
    const passaGk = arr && gk ? clamp(F.driblarGoleiro.base + (0.5 * (this.mix(c, { drible: 0.45, agilidade: 0.25, compostura: 0.3 }) - this.mix(gk, { umContraUm: 0.55, saidaGol: 0.3, reflexos: 0.15 }))) / 100, F.driblarGoleiro.min, F.driblarGoleiro.max) : 0;
    if (passaGk) o.push(['drible', passaGk * F.driblarGoleiro.vale * (c.car.has('driblador') ? 1.15 : 1)], ['cavar', eu * (F.cavar.base + (this.mix(c, { tecnica: 0.6, compostura: 0.4 }) + this.nivel - 62) * F.cavar.porPonto)]);
    const T = clamp(F.calma.base - (cabeca - 60) * F.calma.porPonto, F.calma.min, F.calma.max), melhor = Math.max(...o.map((x) => x[1])), k = this.rng.weighted(o, (x) => Math.exp((x[1] - melhor) / T))[0];
    if (k === 'seguir') return this.passe(c, atk, pr, false);
    if (k === 'chutar' || k === 'cavar') return this.finalizacao(c, atk, pr, arr ? 'arrancada' : this.rebote ? 'rebote' : 'jogada', { final: k === 'cavar' ? 'cavadinha' : livre > eu * 1.4 ? 'fominha' : 'sozinho' });
    this.avancar(k === 'tabela' ? F.tabela.tempo : 1.4);
    if (k === 'drible') {
      this.arrancada = false; this.bx = 11;
      if (this.rng.chance(passaGk)) { this.ev('drible', atk.lado, c, gk ?? undefined); return this.finalizacao(c, atk, 0.1, 'jogada', { final: 'drible', xg: F.driblarGoleiro.xg }); }
      gk!.nota += 0.15; c.nota -= 0.05; this.ev('desarme', def.lado, gk!, c); return this.trocarPosse(gk!, 1, 3, false);
    }
    atk.estat.passes++; this.arrancada = this.rebote = false; const alvo = m!;
    if (!this.rng.chance(k === 'tabela' ? volta : alvo.passa)) {
      c.nota += P.notaAcao.passeErrado; c.perdas++; const z = this.escolherPerto(def, (bx + alvo.x) / 2, (by + alvo.y) / 2); this.ev('passeErrado', atk.lado, c, z); z.nota += P.notaAcao.corte;
      if (this.rng.chance(0.25)) return this.escanteio(atk); const [nx, ny] = this.espelho(bx, by); return this.trocarPosse(z, nx, ny);
    }
    atk.estat.passesCertos++; c.nota += P.notaAcao.passeFrente;
    if (k === 'tabela') {
      this.portador = alvo.p; this.ev('passe', atk.lado, c, alvo.p); atk.estat.passes++; atk.estat.passesCertos++; this.portador = c; this.bx = Math.min(11, bx + 1); this.ev('passe', atk.lado, alvo.p, c); this.ultimoPasse = alvo.p;
      return this.finalizacao(c, atk, pr * 0.5, 'jogada', { final: 'tabela', vezes: F.rolar.cara });
    }
    this.ultimoPasse = c; this.portador = alvo.p; this.bx = alvo.x; this.by = alvo.y; this.ev('passe', atk.lado, c, alvo.p);
    return this.finalizacao(alvo.p, atk, alvo.pr, 'jogada', { final: arr ? '2x1' : 'rolada', vezes: arr ? F.rolar.caraArrancada : F.rolar.cara });
  }

  private escolherAcao(c: PJ, atk: Time, pr: number): Acao {
    const bx = this.bx;
    const central = this.by >= 2 && this.by <= 5;
    const m = atk.tatica.mentalidade;
    const r = atk.tatica.ritmo;
    const w: Record<Acao, number> = {
      curto: P.vontade.curto * (1 - 0.15 * pr),
      longo: P.vontade.longo * (bx <= 3 ? 1.5 : bx <= 7 ? 0.9 : 0.25) * (1 + (bx <= 3 ? 0.5 * pr : 0)),
      conduzir: P.vontade.conduzir * (0.6 + this.ef(c, 'velocidade') / 160),
      driblar: (bx >= 4 ? 0.25 + Math.pow(Math.max(20, this.ef(c, 'drible') + this.nivel) / 72, 3) * 1.25 : 0.12) * P.vontade.driblar,
      cruzar: bx >= 8 && !central ? P.vontade.cruzar * (this.ef(c, 'cruzamento') / 60) : 0,
      finalizar: 0,
    };
    if (bx >= 9 && central) w.finalizar = bx === 11 ? P.pesoChute11 : bx === 10 ? P.pesoChute10 : P.pesoChute9 * clamp(1 + this.acima(c, 'chuteLonge') / 60, 0.6, 1.5);
    else if (bx === 8 && central) w.finalizar = P.pesoChuteLonge * (this.ef(c, 'chuteLonge') / 60);
    else if (bx >= 10) w.finalizar = 0.35;
    if (c.car.has('driblador')) w.driblar *= P.estilos.tentaDriblar;
    if (c.car.has('chuteDeLonge')) { if (bx === 8 || bx === 7) w.finalizar += P.pesoChuteLonge * 1.5; }
    if (c.car.has('caiPelasPontas') || c.car.has('lateralApoiador')) w.cruzar *= 1.3;
    if (c.car.has('armadorRecuado')) w.longo *= P.estilos.lancaDeTras;
    if (c.car.has('garcom')) w.longo *= 1.2;
    if (c.car.has('cadenciador')) w.curto *= P.estilos.tocaCurto;
    for (const k in c.est.vontade) w[k as Acao] *= c.est.vontade[k as Acao]!;
    if (this.arrancada) { w.finalizar *= 3; w.curto *= 0.4; }
    if (this.rebote) { w.finalizar *= 2.5; }
    if (m === 'ofensiva') { w.longo *= 1.15; w.driblar *= 1.2; w.finalizar *= 1.12; }
    if (m === 'defensiva') { w.curto *= 1.1; w.driblar *= 0.85; w.finalizar *= 0.92; }
    if (r === 'rapido') { w.longo *= 1.25; w.conduzir *= 1.1; }
    if (r === 'lento') { w.curto *= 1.25; w.longo *= 0.85; }
    if (this.transicao > 0) { w.longo *= 1.6; w.conduzir *= 1.3; }
    const quer = this.precisa(atk.lado); if (quer) for (const [k, v] of Object.entries(P.retaFinal.acoes)) w[k as Acao] *= 1 + v! * quer;
    const e = atk.tatica.estilo, T = P.tatica;
    if (e && e !== 'equilibrado') for (const [k, v] of Object.entries(T.acoes[e])) w[k as Acao] *= v;
    if (e === 'contra' && this.transicao > 0) { w.longo *= T.arrancada.longo; w.conduzir *= T.arrancada.conduzir; }
    const [sit, dif] = this.noPlacar(atk.lado); if (dif) for (const [k, v] of Object.entries(P.placar.acoes[sit])) w[k as Acao] *= 1 + (v! - 1) * (dif === 1 ? 0.7 : 1);
    if (this.amb) { for (const [k, v] of Object.entries(this.amb.vontade)) w[k as Acao] *= v!; if (bx <= 9 && w.finalizar) w.finalizar *= this.amb.chuteLonge; }
    const pl = atk.pl; if (pl) { if (bx <= 3 && pl.saida) { w.curto *= pl.saida.curtoAtras!; w.longo *= pl.saida.longoAtras!; } if (pl.ganhou && this.virada < LANCES_DA_VIRADA) { w.longo *= pl.ganhou.longo ?? 1; w.conduzir *= pl.ganhou.conduzir ?? 1; } }
    if (c.vaga.pos === 'GOL') { w.driblar = 0; w.conduzir = 0; w.finalizar = 0; w.cruzar = 0; w.longo *= 1.6; }
    if (c.ord?.acoes) for (const [k, v] of Object.entries(c.ord.acoes)) w[k as Acao] *= v;
    c.toques++;
    const acoes = Object.keys(w) as Acao[];
    return this.rng.weighted(acoes, (a) => w[a]);
  }

  private receptor(atk: Time, tx: number, ty: number, excluir: PJ, longo = false): PJ {
    const cands = atk.emCampo.filter((p) => p !== excluir && p.vaga.pos !== 'GOL');
    if (cands.length === 0) return excluir;
    return this.rng.weighted(cands, (p) => {
      let w = this.peso(p, tx, ty) + 0.01;
      if (tx >= 8) w *= (PRESENCA_AREA[p.vaga.pos] ?? 1) * this.vigiado(p);
      w *= 1 + P.procuraPorQualidade * ((this.ef(p, 'primeiroToque') + this.ef(p, 'decisoes')) / 2 - 60) / 60;
      if (longo && p.car.has('atacaEspaco')) w *= 2.8;
      if (tx >= 9 && p.car.has('chegaNaArea')) w *= P.estilos.chegaNaArea;
      if (tx >= 10 && p.car.has('oportunista')) w *= P.estilos.oportunista;
      if (longo && p.car.has('pivo')) w *= 1.5;
      w *= p.est.recebe;
      if (p.ord) w *= (p.ord.recebe ?? 1) * (longo ? p.ord.recebeLongo ?? 1 : 1);
      w *= this.marcado(p);
      return w;
    });
  }

  private passe(c: PJ, atk: Time, pr: number, longo: boolean) {
    const def = this.times[1 - this.posse];
    let dx: number;
    let dy: number;
    if (longo) {
      dx = this.rng.int(3, 5);
      dy = this.rng.int(-3, 3);
    } else {
      const frente = (1 + P.retaFinal.paraFrente * this.precisa(atk.lado)) * (atk.tatica.mentalidade === 'ofensiva' ? 1.2 : 1) * (c.car.has('garcom') ? 1.4 : 1) * (this.bx < 8 || atk.tatica.estilo !== 'posse' ? P.tatica.rumo[atk.tatica.estilo ?? ''] ?? 1 : 1.15); // paciência até o último terço; lá, procura a área
      dx = this.rng.weighted([-1, 0, 1, 2], (d) => P.rumoDoPasse[d + 1] * (d > 0 ? frente : 1) * (this.transicao > 0 ? (d > 0 ? 1.8 : 0.5) : 1));
      dy = this.rng.int(-2, 2);
      if (atk.tatica.estilo === 'pontas' && bxDeCriacao(this.bx) && this.rng.chance(P.tatica.abrir)) dy = this.by >= 3.5 ? Math.abs(dy) : -Math.abs(dy);
      const L = atk.pl?.lado; if (L && this.bx >= 3 && this.rng.chance(L.chance!)) dy = L.rumo ? Math.abs(dy) * L.rumo : this.by > 3.5 ? -Math.abs(dy) : Math.abs(dy);
    }
    const tx = clamp(this.bx + dx, 0, 11);
    const ty = clamp(this.by + dy, 0, 7);
    const marcador = this.escolherPerto(def, (this.bx + tx) / 2, (this.by + ty) / 2);
    const qa = this.mix(c, longo && c.vaga.pos === 'GOL' ? { distribuicao: 0.7, visao: 0.15, forca: 0.15 } : longo ? { passe: 0.4, visao: 0.35, tecnica: 0.12, criatividade: 0.13 } : c.vaga.pos === 'GOL' ? { distribuicao: 0.7, decisoes: 0.15, compostura: 0.15 } : dx > 0 && this.bx >= 6 ? { passe: 0.4, visao: 0.2, criatividade: 0.22, decisoes: 0.18 } : { passe: 0.6, tecnica: 0.15, decisoes: 0.15, compostura: 0.1 }) + (longo ? c.est.lanca : c.est.passe);
    const qd = this.mix(marcador, longo ? { posicionamento: 0.4, antecipacao: 0.3, cabeceio: 0.2, forca: 0.1 } : { antecipacao: 0.3, posicionamento: 0.3, marcacao: 0.25, trabalhoEquipe: 0.15 }) + marcador.est.corta + (this.bx >= 6 ? this.voz(def) : 0);
    let base = longo ? P.basePasseLongo : P.basePasseCurto - 0.03 * Math.max(0, dx);
    if (this.bx <= 4 && def.tatica.pressao === 'alta' && !(longo && atk.pl?.saida?.pulaPressao)) base -= P.tatica.sufocoNaSaida;
    if (atk.pl) base += (this.bx <= 3 ? (atk.pl.saida?.passeAtras ?? 0) - (longo ? atk.pl.saida?.longoErra ?? 0 : 0) : 0) + (this.virada < LANCES_DA_VIRADA ? atk.pl.ganhou?.passe ?? 0 : 0);
    if (longo && def.tatica.linha === 'alta') base += 0.08;
    if (longo && def.tatica.linha === 'baixa') base -= 0.06;
    if (longo && c.vaga.pos === 'GOL') base -= 0.05;
    const rec = this.receptor(atk, tx, ty, c, longo), embalo = this.transicao > 0 && dx > 0 ? (this.pique(rec) + this.nivel - P.nivelDeReferencia) * P.encaixe.embalo * 0.2 : 0, domina = ((longo ? (this.mix(rec, { cabeceio: 0.4, forca: 0.35, impulsao: 0.25 }) + this.nivel - P.nivelDeReferencia) * P.encaixe.alto : this.acima(rec, 'primeiroToque') * P.gesto.dominio * (0.5 + 0.6 * Math.min(1.5, pr))) + embalo) / 100;
    const prEf = (c.car.has('cadenciador') ? pr * P.estilos.calmaSobPressao : pr) * c.est.calma;
    const p = clamp(base + domina + (P.fatorDiferenca * (qa - qd)) / 100 + P.retaFinal.empurra * (this.precisa(atk.lado) - this.precisa(def.lado) * 0.6) - (longo ? 0.05 : 0.07) * P.pressaoNoPasse.comum - (longo ? P.pressaoNoPasse.longo : P.pressaoNoPasse.curto) * (prEf - P.pressaoNoPasse.comum) - (tx >= 9 ? 0.05 : 0) - (this.entra(tx, ty) ? FRENTE.entrada.passe : 0) + (c.ord?.passe ?? 0) + (atk.fx?.passe ?? 0) + (this.amb ? this.amb.curto * (longo ? 0.4 : 1) : 0) + P.homemAMenos.passe * (this.falta11(def) - this.falta11(atk)), 0.05, 0.97);
    atk.estat.passes++;
    this.avancar(longo ? P.tempo.longo : P.tempo.curto * (P.tatica.calma[atk.tatica.estilo ?? ''] ?? 1));
    if (this.rng.chance(p)) {
      if (longo && tx >= 9 && this.rng.chance(P.tatica.impedimento[def.tatica.linha])) {
        atk.estat.impedimentos++;
        this.ev('passeErrado', atk.lado, c, undefined, { texto: 'impedimento' });
        const [nx, ny] = this.espelho(tx, ty);
        this.trocarPosse(this.escolherPerto(def, nx, ny, undefined, true), nx, ny, false);
        this.avancar(15);
        return;
      }
      atk.estat.passesCertos++;
      c.nota += dx > 0 ? P.notaAcao.passeFrente : P.notaAcao.passe;
      this.ultimoPasse = c;
      if (tx >= 8 && this.bx < 8) this.chegou(atk.lado, ty);
      this.bx = tx;
      this.by = ty;
      this.portador = rec;
      this.rebote = false;
      this.arrancada = longo && tx >= 9 && this.pique(rec) > this.pique(marcador) + 4 && this.rng.chance(P.tatica.costas[def.tatica.linha] * (rec.car.has('atacaEspaco') ? 2 : 1) * clamp(1 + (this.pique(rec) + this.nivel - P.nivelDeReferencia) * P.encaixe.costas, 0.5, 1.7) * (rec.ord?.arrancada ?? 1));
      if (this.arrancada) atk.estat.nasCostas!++;
      this.ev('passe', atk.lado, c, rec);
    } else {
      c.nota += P.notaAcao.passeErrado; c.perdas++;
      atk.estat.passes += 0;
      this.ev('passeErrado', atk.lado, c, marcador);
      if (longo && this.rng.chance(0.3)) {
        const [nx, ny] = this.espelho(tx, ty);
        this.trocarPosse(this.escolherPerto(def, nx, ny, undefined, true), Math.max(1, nx), ny, false);
        this.avancar(12);
      } else {
        marcador.nota += P.notaAcao.corte;
        const [nx, ny] = this.espelho(tx, ty);
        this.trocarPosse(marcador, nx, ny);
      }
    }
  }

  /** De fora para dentro da área, pelo meio. */
  private entra(x: number, y: number): boolean { return x >= 10 && y >= 2 && y <= 5 && !(this.bx >= 10 && this.by >= 2 && this.by <= 5); }
  /** Entrou no último terço: conta uma vez por ataque. */
  private chegou(lado: 0 | 1, y: number) { const u = this.chegadas[lado].at(-1); if (!u || this.t - u.t > 25) this.chegadas[lado].push({ t: this.t, corredor: y <= 2 ? 0 : y >= 5 ? 2 : 1, chute: false }); }

  private duelo(c: PJ, atk: Time, pr: number, drible: boolean) {
    const def = this.times[1 - this.posse];
    const cola = def.colados.get(c.j.id), marcador = cola && this.rng.chance(MARCACAO.chanceDuelo) ? cola : this.escolherPerto(def, this.bx, this.by);
    const pFalta = (drible ? P.chanceFaltaDrible : P.chanceFaltaConducao) * (0.6 + 0.4 * this.ef(marcador, 'agressividade') / 60) * (def.tatica.pressao === 'alta' ? 1.2 : 1) * (this.amb?.falta ?? 1);
    if (this.rng.chance(pFalta)) return this.falta(c, marcador, atk, def);
    const qa = this.mix(c, drible ? { drible: 0.5, agilidade: 0.2, aceleracao: 0.2, equilibrio: 0.1 } : { tecnica: 0.3, velocidade: 0.3, equilibrio: 0.15, forca: 0.15, coordenacao: 0.1 }) + (this.transicao > 0 ? (this.pique(c) + this.nivel - P.nivelDeReferencia) * P.encaixe.embalo : 0) + (drible ? (c.car.has('driblador') ? P.estilos.drible : 0) + c.est.drible : c.est.conduz);
    const qd = this.mix(marcador, drible ? { desarme: 0.4, marcacao: 0.3, posicionamento: 0.3 } : { marcacao: 0.4, desarme: 0.4, forca: 0.1, concentracao: 0.1 }) + (marcador.car.has('marcadorImplacavel') ? P.estilos.marcacao : 0) + marcador.est.bote + this.acima(marcador, 'agressividade') * P.gesto.raca + (marcador === cola ? MARCACAO.duelo : 0);
    const base = (drible ? P.baseDrible : P.baseConducao) + (!drible && c.car.has('pivo') ? 0.06 : 0);
    const p = clamp(base + ((drible ? P.fatorDuelo : (P.fatorDuelo + P.fatorDiferenca) / 2) * (qa - qd)) / 100 - (drible ? 0.08 : 0.12) * pr + (this.amb ? this.amb.conduzir - this.amb.time[atk.lado].duelo + this.amb.time[def.lado].duelo : 0) + P.homemAMenos.duelo * (this.falta11(def) - this.falta11(atk)) - (this.entra(this.bx + 1, this.by) ? FRENTE.entrada.duelo : 0), 0.05, 0.95);
    this.avancar(drible ? P.tempo.driblar : P.tempo.conduzir);
    this.verificarLesao(c);
    this.verificarLesao(marcador);
    if (this.rng.chance(p)) {
      const dx = drible ? this.rng.int(1, 2) : this.rng.weighted([0, 1], (d) => (d === 1 ? 3 : 1));
      c.duG++; marcador.duP++; if (this.bx < 8 && this.bx + dx >= 8) this.chegou(atk.lado, this.by);
      this.bx = clamp(this.bx + dx, 0, 11);
      this.by = clamp(this.by + this.rng.int(-1, 1), 0, 7);
      if (drible) { c.nota += 0.08; marcador.nota -= 0.03; this.livre = 1; }
      this.ev(drible ? 'drible' : 'conducao', atk.lado, c, marcador);
    } else {
      marcador.duG++; c.duP++; c.perdas++;
      marcador.nota += drible ? P.notaAcao.desarme : P.notaAcao.desarmeConducao;
      c.nota -= drible ? 0.04 : 0.03;
      this.ev('desarme', def.lado, marcador, c);
      const [nx, ny] = this.espelho(this.bx, this.by);
      this.trocarPosse(marcador, nx, ny, true, true);
    }
  }

  private falta(vitima: PJ, autor: PJ, atk: Time, def: Time, penalti = false) {
    def.estat.faltas++;
    autor.nota -= 0.05;
    this.ev('falta', def.lado, autor, vitima);
    this.avancar(20);
    const [, direto, segundo] = P.expulsaoNoTempo.find(([ate]) => this.t < ate * 60)!, tenso = this.t > 4500 && Math.abs(this.noConfronto(0)) <= 1 ? P.tenso : 1;
    const pAmarelo = P.chanceAmarelo * ((def.lado === 0 ? this.entrada.mandante : this.entrada.visitante).cartao ?? 1) * (this.entrada.rigorArbitro ?? 1) * (def.fx?.cartao ?? 1) * (def.pl?.cera ? CERA.cartao : 1) * (0.6 + autor.j.pers.temperamento / 125) * (autor.amarelos > 0 ? 0.28 * segundo * tenso : 1)
      * (P.amareloNoInicio + (P.amareloNoFim - P.amareloNoInicio) * Math.min(1, this.t / 5400));
    if (this.rng.chance(pAmarelo)) {
      autor.amarelos++;
      def.estat.amarelos++;
      autor.nota -= 0.3;
      this.ev('amarelo', def.lado, autor);
      if (autor.amarelos >= 2) this.expulsar(autor, def);
    } else if (this.rng.chance(P.chanceVermelhoDireto * (this.entrada.rigorArbitro ?? 1) * direto * tenso)) {
      this.expulsar(autor, def);
    }
    const central = this.by >= 2 && this.by <= 5;
    if (penalti) return this.penalti(atk, def);
    if (this.bx >= 10 && central && this.rng.chance(P.chancePenaltiNaArea * (this.entrada.penaltis ?? 1))) return this.penalti(atk, def);
    if (this.bx >= 8 && central && this.rng.chance(0.4)) {
      const cobrador = this.batedor(atk, 'falta');
      return this.finalizacao(cobrador, atk, 0.3, 'falta');
    }
    if ((this.bx >= 8 && !central) || (this.bx >= 6 && this.rng.chance(0.4))) { // falta de longe também vai para a área
      const cobrador = this.batedor(atk, 'escanteio');
      return this.cruzamento(cobrador, atk, true);
    }
    this.portador = vitima;
    this.livre = 1;
  }

  private expulsar(p: PJ, time: Time) {
    p.vermelho = true;
    time.estat.vermelhos++;
    p.nota -= 1.5;
    this.paradas.vermelho++;
    const remaneja = this.recompor(p, time);
    this.ev('vermelho', time.lado, p, undefined, remaneja ? { remaneja } : undefined);
    this.sairDeCampo(p, time);
  }

  /** Perdeu alguém da defesa ou da proteção: um companheiro mais adiantado recua para o lugar dele. */
  private recompor(fora: PJ, time: Time): { id: string; vaga: number } | undefined {
    if (!['ZAG', 'LD', 'LE', 'VOL'].includes(fora.vaga.pos)) return undefined;
    const quem = time.emCampo.filter((p) => p !== fora && p.vaga.pos !== 'GOL' && p.vaga.x > fora.vaga.x + 0.5 && !p.marca).sort((a, b) => valorNaVaga(b.j, fora.vaga.pos) + b.vaga.x - valorNaVaga(a.j, fora.vaga.pos) - a.vaga.x)[0]; if (!quem) return undefined;
    const vaga = time.vagas.indexOf(fora.vaga); if (vaga < 0) return undefined;
    quem.vaga = fora.vaga; quem.fam = fatorFamiliaridade(familiaridade(quem.j, fora.vaga.pos)); quem.cBx = undefined; return { id: quem.j.id, vaga };
  }

  private atualizarLider(time: Time) {
    const id = time.tatica.capitao, dono = id ? time.emCampo.find((p) => p.j.id === id) : undefined;
    time.lider = P.gesto.lider * (dono ? forcaDoCapitao(dono.j) : Math.max(0, ...time.emCampo.map((p) => forcaDoCapitao(p.j))));
  }

  private sairDeCampo(p: PJ, time: Time) {
    p.minSaida = Math.floor(this.t / 60);
    time.emCampo = time.emCampo.filter((x) => x !== p);
    this.atualizarLider(time); this.lerOrdens(time);
    if (this.portador === p) {
      const outro = time.emCampo[0];
      if (outro) this.portador = outro;
    }
  }

  private melhor(time: Time, pesos: Partial<Record<AtributoJogo, number>>): PJ {
    let melhor = time.emCampo[0];
    let mv = -1;
    for (const p of time.emCampo) {
      if (p.vaga.pos === 'GOL') continue;
      const v = this.mix(p, pesos);
      if (v > mv) { mv = v; melhor = p; }
    }
    return melhor;
  }

  private cruzamento(c: PJ, atk: Time, bolaParada: boolean) {
    const def = this.times[1 - this.posse];
    const tx = this.rng.chance(0.6) ? 10 : 11;
    const ty = this.rng.int(2, 5);
    const zagueiro = this.escolherPerto(def, tx, ty);
    const gk = this.goleiro(def);
    const qa = this.mix(c, bolaParada ? { bolasParadas: 0.55, cruzamento: 0.35, tecnica: 0.1 } : { cruzamento: 0.8, tecnica: 0.2 }) + (c.car.has('lateralApoiador') || c.car.has('caiPelasPontas') ? P.estilos.cruzamento : 0) + (bolaParada ? c.est.escanteio + (this.tec(c.lado)?.bolaParada ?? 0) : c.est.cruza);
    const qd = this.mix(zagueiro, { cabeceio: 0.35, posicionamento: 0.25, impulsao: 0.25, forca: 0.15 }) + zagueiro.est.alto;
    const qg = gk ? this.mix(gk, { saidaGol: 0.42, jogoAereo: 0.45, comunicacao: 0.13 }) + this.nivel - P.nivelDeReferencia : -20;
    const p = clamp(P.baseCruzamento + (P.encaixe.cruza * (qa - qd)) / 100 - 0.039 - qg * P.gesto.area - (gk?.est.gol.cruzamento ?? 0) + (bolaParada ? P.bolaParadaAcerta + (atk.pl?.escanteio?.acerto ?? 0) + (atk.tudo ? COMANDO.todosNaArea.acerto : 0) : 0), 0.08, 0.75);
    this.avancar(6);
    const alto = this.rng.chance(bolaParada ? P.cruzamentoAlto.bolaParada : P.cruzamentoAlto.jogada); this.ev('cruzamento', atk.lado, c, undefined, { alto });
    if (this.rng.chance(p)) {
      const alvos = atk.emCampo.filter((x) => x !== c && (x.vaga.pos !== 'GOL' || (bolaParada && !!atk.tudo)));
      const rec = this.rng.weighted(alvos, (x) => ((bolaParada ? Math.max(this.peso(x, tx, ty), P.naBolaParada.sobe[x.vaga.pos] ?? 0) : this.peso(x, tx, ty)) + 0.05) * this.marcado(x) * this.vigiado(x) * (bolaParada ? P.naBolaParada.procura[x.vaga.pos] ?? 1 : PRESENCA_AREA[x.vaga.pos] ?? 1) * (!alto ? Math.pow(this.mix(x, { finalizacao: 0.6, antecipacao: 0.4 }) / 50, 2) : Math.pow(Math.max(0.2, this.mix(x, { cabeceio: 0.6, impulsao: 0.4 }) / 50 + (x.j.altura - 175) / 40), 2) * (x.car.has('cabeceador') ? 1.6 : 1) * (x.car.has('pivo') ? 1.3 : 1)));
      // na bola parada, às vezes alguém desvia no caminho: a assistência é de quem desviou
      const desvio = bolaParada && alvos.length > 1 && this.rng.chance(P.desvioNaBolaParada) ? this.rng.weighted(alvos.filter((x) => x !== rec), (x) => Math.max(0.2, this.mix(x, { cabeceio: 0.6, impulsao: 0.4 }) / 50) ** 2) : null;
      this.ultimoPasse = desvio ?? c;
      this.bx = tx;
      this.by = ty;
      this.portador = rec;
      c.nota += 0.05;
      this.deBolaParada = bolaParada; this.finalizacao(rec, atk, 0.5, alto ? 'cabeca' : 'primeira'); this.deBolaParada = false; return;
    }
    zagueiro.nota += 0.05;
    if (this.rng.chance(0.16)) return this.escanteio(atk);
    const [nx, ny] = this.espelho(tx, ty);
    if (bolaParada && atk.tudo) atk.vazio = this.t + COMANDO.todosNaArea.vazio;
    this.trocarPosse(zagueiro, nx + 1, ny); if (bolaParada && atk.tudo) this.transicao = 4; else if (bolaParada && atk.pl?.escanteio?.contra) this.transicao = atk.pl.escanteio.contra;
  }

  private escanteio(atk: Time) {
    if (atk.tudo && this.noConfronto(atk.lado) >= 0) atk.tudo = false; // empatou: o goleiro volta para o gol
    atk.estat.escanteios++;
    this.ev('escanteio', atk.lado);
    this.avancar(20);
    this.bx = 11;
    this.by = this.rng.chance(0.5) ? 0 : 7;
    const cobrador = this.batedor(atk, 'escanteio');
    this.portador = cobrador;
    this.cruzamento(cobrador, atk, true);
  }

  private penalti(atk: Time, def: Time) {
    const cobrador = this.cobradorPenalti(atk);
    atk.estat.finalizacoes++;
    atk.estat.xg += 0.76;
    this.bx = 11;
    this.by = 3;
    this.ev('penalti', atk.lado, cobrador);
    this.avancar(60);
    if (this.humano === atk.lado) { this.penaltiPendente = { atk, def }; return; }
    this.cobrar(atk, def, cobrador);
  }

  private cobradorPenalti(atk: Time): PJ { return this.batedor(atk, 'penalti'); }

  /** O cobrador escolhido na tática, se estiver em campo; senão, o melhor na função. */
  private batedor(time: Time, f: BolaParada): PJ { const id = time.tatica.cobradores?.[f]; return (id && time.emCampo.find((p) => p.j.id === id)) || this.melhor(time, PESOS_BOLA_PARADA[f]); }

  /** Bate o pênalti pendente. Com escolha: acertar o canto oposto ao do goleiro ajuda; bater forte arrisca mais. */
  baterPenalti(escolha?: EscolhaPenalti) {
    const pend = this.penaltiPendente;
    if (!pend) return;
    this.penaltiPendente = null;
    let ajuste = 0;
    if (escolha) {
      const pulo = this.rng.weighted(['esq', 'meio', 'dir'] as const, (x) => (x === 'meio' ? 1 : 2.5));
      ajuste = pulo === escolha.canto ? (escolha.batida === 'forte' ? -0.16 : -0.3) : escolha.batida === 'forte' ? 0.06 : 0.14;
    }
    this.cobrar(pend.atk, pend.def, this.cobradorPenalti(pend.atk), ajuste);
  }

  private cobrar(atk: Time, def: Time, cobrador: PJ, ajuste = 0) {
    const gk = this.goleiro(def);
    const qa = this.mix(cobrador, PESOS_BOLA_PARADA.penalti) + cobrador.est.chute.penalti;
    const qg = gk ? this.mix(gk, { defesaPenaltis: 0.55, reflexos: 0.35, compostura: 0.1 }) + gk.est.gol.penalti : 20;
    const p = clamp(0.76 * Math.exp((qa - qg) / 80), 0.5, 0.92) + ajuste;
    if (this.rng.chance(p)) {
      atk.estat.noAlvo++;
      this.marcarGol(cobrador, atk, def, null, 'penalti', 0.76);
    } else {
      cobrador.nota -= 0.4;
      if (gk && this.rng.chance(0.75)) { atk.estat.noAlvo++; gk.nota += 0.7; this.ev('defesa', def.lado, gk, cobrador, { xg: 0.76, penalti: true }); this.trocarPosse(gk, 1, 3, false); }
      else { this.ev('fora', atk.lado, cobrador, undefined, { xg: 0.76, penalti: true }); this.trocarPosse(gk ?? def.emCampo[0], 1, 3, false); }
    }
  }

  /** Com um a mais há espaço; perdendo, o time se joga e chega em melhor condição. */
  /** De 0 a 1 (ou pouco mais, em jogo grande): quanto este time está indo com tudo atrás do gol de que precisa. */
  private precisa(l: 0 | 1): number {
    const F = P.retaFinal, min = this.t / 60; if (this.tempo === 4 ? min < 113 : this.tempo !== 2 || min < F.desde) return 0; const s = this.noConfronto(l), quer = s < 0 && s > -3 ? 1 : s === 0 && this.entrada.decisivo ? F.empateEmMataMata : 0; if (!quer) return 0;
    return quer * Math.min(1, (min - (this.tempo === 4 ? 112 : F.desde)) / (this.tempo === 4 ? 6 : F.cheio - F.desde)) * (F.vale[0] + (F.vale[1] - F.vale[0]) * (this.entrada.vale ?? 0.5));
  }
  private situacaoDaChance(atk: Time, def: Time): number { const [s, d] = this.noPlacar(atk.lado); return (1 + P.retaFinal.cria * this.precisa(atk.lado)) * (1 + P.retaFinal.contra * this.precisa(def.lado)) * P.placar.cria[s][d] * P.homemAMenos.criaMenos ** this.falta11(atk) * P.homemAMenos.criaMais ** this.falta11(def); }

  private xgBase(bx: number, by: number): number {
    const d = 11 - bx;
    const lat = Math.abs(by - 3.5); // 0.5 central … 3.5 linha lateral
    const tabela = P.tabelaXg[Math.min(d, P.tabelaXg.length - 1)];
    const idx = lat <= 0.5 ? 0 : lat <= 1.5 ? 1 : 2;
    return tabela[idx];
  }

  private finalizacao(c: PJ, atk: Time, pr: number, tipo: 'jogada' | 'primeira' | 'cabeca' | 'arrancada' | 'rebote' | 'falta', como: { final?: FinalDeJogada; vezes?: number; xg?: number } = {}) {
    const extra = como.final ? { final: como.final } : {};
    const def = this.times[1 - this.posse];
    const gk = this.goleiro(def);
    if (tipo !== 'falta' && def.colados.has(c.j.id)) pr += MARCACAO.aperto;
    const d = 11 - this.bx;
    let xg = (tipo === 'falta' ? P.xgFalta : como.xg ? como.xg / P.escalaXg : this.xgBase(this.bx, this.by)) * (como.vezes ?? 1);
    if (tipo === 'cabeca' || tipo === 'primeira') xg *= tipo === 'cabeca' ? 0.72 : 0.65;
    if (tipo === 'arrancada') xg *= 2.2;
    if (tipo === 'rebote') xg *= 1.3;
    if (tipo !== 'falta' && this.ultimoPasse && this.ultimoPasse !== c) xg *= clamp(1 + (this.mix(this.ultimoPasse, { visao: 0.5, criatividade: 0.5 }) + this.nivel - P.nivelDeReferencia + 4) * P.gesto.acucar, 0.8, 1.25); // quem enxerga entrega a bola pronta
    if (tipo !== 'falta') xg *= 1 - 0.35 * Math.min(1, pr) * this.torto(c);
    xg = clamp(xg * P.escalaXg * qualidadeDaChance(atk.tatica, def.tatica) * (this.tec(atk.lado)?.cria ?? 1) * (this.tec(def.lado)?.cede ?? 1) * (atk.freio?.cria ?? 1) * (def.freio?.cede ?? 1) * (atk.fx?.cria ?? 1) * (def.fx?.cede ?? 1) * (atk.pl?.cria ?? 1) * (def.pl?.cede ?? 1) * this.situacaoDaChance(atk, def), 0.01, 0.7);
    if (!como.final) { const V = FRENTE.chance, min = this.t / 60; xg = clamp(xg * (V.porMinuto.find(([ate]) => min <= ate) ?? [0, 1])[1] * (tipo === 'falta' ? 1 : Math.exp(this.rng.normal(0, V.variacao) - (V.variacao * V.variacao) / 2)), 0.008, V.teto); }
    const aberto = def.vazio !== undefined && this.t < def.vazio; if (aberto) xg = Math.min(0.7, xg * 2.2); if (atk.tudo && this.deBolaParada) xg = Math.min(0.7, xg * COMANDO.todosNaArea.xg);
    this.arrancada = false;
    this.rebote = false;
    const uc = this.chegadas[atk.lado].at(-1); if (uc && this.t - uc.t < 40) uc.chute = true;
    atk.estat.finalizacoes++;
    atk.estat.xg += xg;
    if (this.ultimoPasse && this.ultimoPasse !== c) this.ultimoPasse.nota += 0.12;
    this.avancar(7);

    if (tipo !== 'falta' && tipo !== 'arrancada' && this.rng.chance(P.chanceBloqueio * Math.min(1.5, pr + 0.3))) {
      const bloq = this.escolherPerto(def, this.bx, this.by);
      bloq.nota += 0.1;
      this.ev('bloqueio', def.lado, bloq, c, { xg, ...extra });
      if (this.rng.chance(0.35)) return this.escanteio(atk);
      const [nx, ny] = this.espelho(this.bx, this.by);
      return this.trocarPosse(bloq, nx, ny);
    }

    const qa = tipo === 'cabeca'
      ? this.mix(c, { cabeceio: 0.45, impulsao: 0.3, compostura: 0.1, coordenacao: 0.15 })
      : tipo === 'falta'
        ? this.mix(c, { bolasParadas: 0.6, chuteLonge: 0.2, tecnica: 0.2 })
        : tipo === 'primeira'
          ? this.mix(c, { finalizacao: 0.4, coordenacao: 0.3, compostura: 0.15, tecnica: 0.15 })
        : d >= 3
          ? this.mix(c, { chuteLonge: 0.55, tecnica: 0.25, compostura: 0.2 })
        : d === 2 && tipo !== 'arrancada' // da meia-lua, já fora da área
          ? this.mix(c, { chuteLonge: 0.35, finalizacao: 0.25, tecnica: 0.2, compostura: 0.2 })
          : this.mix(c, { finalizacao: 0.52, compostura: 0.23, tecnica: 0.12, coordenacao: 0.13 });
    const ensaio = tipo === 'falta' ? this.tec(atk.lado)?.bolaParada ?? 0 : 0, cola = tipo !== 'falta' && def.colados.has(c.j.id) ? MARCACAO.chute : 0; // chuta com alguém no pé
    const estilo = ensaio - cola + (tipo === 'cabeca' ? (c.car.has('cabeceador') || c.car.has('pivo') ? P.estilos.finalizacao : 0) : d >= 2 ? (c.car.has('chuteDeLonge') ? P.estilos.finalizacao : 0) : c.car.has('oportunista') || c.car.has('chegaNaArea') ? P.estilos.finalizacao : 0) + c.est.chute[tipo === 'falta' ? 'falta' : tipo === 'cabeca' ? 'cabeca' : tipo === 'primeira' ? 'primeira' : d >= 2 ? 'longe' : 'perto'] + (como.final === 'rolada' || como.final === '2x1' ? c.est.chute.primeira * 0.6 : 0);
    const qg = aberto ? COMANDO.todosNaArea.semGoleiro : gk ? (d <= 1 && tipo !== 'falta' ? gk.est.gol.perto : 0) + this.mix(gk, tipo === 'arrancada' ? { umContraUm: 0.5, reflexos: 0.3, saidaGol: 0.15, compostura: 0.05 } : tipo === 'cabeca' ? { reflexos: 0.28, posicionamentoGol: 0.22, alcance: 0.2, jogoAereo: 0.2, tempoReacao: 0.1 } : d <= 1 ? { reflexos: 0.3, posicionamentoGol: 0.2, tempoReacao: 0.15, alcance: 0.12, umContraUm: 0.18, concentracao: 0.05 } : { reflexos: 0.3, posicionamentoGol: 0.26, alcance: 0.22, tempoReacao: 0.16, concentracao: 0.06 }) : 10;
    const pGol = clamp(xg * P.conversao * this.pontaria * Math.exp((qa + estilo - qg) / P.escalaFinalizacao), 0.004, 0.92);
    const r = this.rng.next();
    if (r < pGol) {
      atk.estat.noAlvo++;
      const assist = tipo !== 'falta' && this.ultimoPasse && this.ultimoPasse !== c ? this.ultimoPasse : null;
      return this.marcarGol(c, atk, def, assist, tipo === 'cabeca' ? 'cabeca' : tipo === 'falta' ? 'falta' : 'normal', xg, como.final);
    }
    const pAlvo = clamp(P.baseNoAlvo + (qa + this.nivel * 0.7 - 55) / 220, 0.15, 0.55);
    if (this.rng.chance(pAlvo)) {
      atk.estat.noAlvo++;
      c.nota += 0.06;
      if (gk) gk.nota += 0.22 + xg * 0.8;
      this.ev('defesa', def.lado, gk ?? undefined, c, { xg, ...extra });
      const s = this.rng.next();
      if (s < 0.2) return this.escanteio(atk);
      if (s < 0.2 + 0.15 * (this.amb?.rebote ?? 1)) {
        this.bx = 11;
        this.by = this.rng.int(2, 5);
        const cands = atk.emCampo.filter((p) => p.vaga.pos !== 'GOL');
        this.portador = this.rng.weighted(cands, (p) => (this.peso(p, this.bx, this.by) + 0.01) * (PRESENCA_AREA[p.vaga.pos] ?? 1) * (p.car.has('oportunista') ? 2.5 : 1) * (p.car.has('chegaNaArea') ? 1.5 : 1));
        this.ultimoPasse = null;
        this.rebote = true;
        return;
      }
      return this.trocarPosse(gk ?? def.emCampo[0], 1, 3, false);
    }
    c.nota -= 0.04;
    this.ev('fora', atk.lado, c, undefined, { xg, ...extra });
    this.avancar(10);
    this.trocarPosse(gk ?? def.emCampo[0], 1, 3, false);
  }

  private marcarGol(autor: PJ, atk: Time, def: Time, assist: PJ | null, tipo: GolPartida['tipo'], xg: number, final?: FinalDeJogada) {
    this.placar[atk.lado]++;
    autor.gols++;
    autor.nota += 1.0;
    if (assist) { assist.assist++; assist.nota += 0.6; }
    const gk = this.goleiro(def);
    if (gk) gk.nota -= 0.25;
    for (const p of def.emCampo) if (['ZAG', 'LD', 'LE', 'VOL'].includes(p.vaga.pos)) p.nota -= 0.08;
    const minuto = Math.min(ULTIMO_MINUTO[this.tempo], Math.max(1, Math.ceil(this.t / 60)));
    this.gols.push({ minuto, clubeId: atk.lado === 0 ? this.entrada.mandante.clubeId : this.entrada.visitante.clubeId, jogadorId: autor.j.id, assistenciaId: assist?.j.id ?? null, tipo, ...(this.deBolaParada ? { bolaParada: true } : {}) });
    this.ev('gol', atk.lado, autor, assist ?? undefined, { xg, ...(final ? { final } : {}), ...(tipo === 'penalti' ? { penalti: true } : {}) });
    this.avancar(50);
    this.saida(def.lado);
  }

  private verificarLesao(p: PJ) {
    if (p.lesionado) return;
    const risco = P.chanceLesaoPorDuelo * (p.j.ocultos.propensaoLesao / 50) * (p.cond < 60 ? 1.6 : 1) * ((p.lado === 0 ? this.entrada.mandante : this.entrada.visitante).lesao ?? 1) * (this.amb?.lesao ?? 1);
    if (this.rng.chance(risco)) {
      p.lesionado = true;
      p.nota -= 0.1;
      const time = this.times[p.lado];
      this.ev('lesao', p.lado, p); this.paradas.lesao++;
      const decide = time.lado === this.humano && !this.trocasAuto && time.subs < this.maxSubs && time.banco.length > 0; // no seu time, quem escolhe o substituto é você
      if (decide || !this.substituir(time, p)) {
        p.cond = Math.min(p.cond, 25);
      }
    }
  }

  private verificarSubstituicoes() {
    const min = this.t / 60;
    if (this.janelasSub.length === 0 || min < this.janelasSub[0]) return;
    this.janelasSub.shift();
    for (const time of this.times) {
      if (time.lado === this.humano) { if (this.trocasAuto) for (const s of this.sugerirTrocas(time.lado).slice(0, TROCAS.automaticas)) this.trocar(time.lado, s.sai.id, s.entra.id); continue; }
      this.trocarComoTecnico(time, 2 - Math.min(2, this.janelasSub.length));
    }
  }

  /** O técnico rival mexe por cansaço, cartão, atuação ruim ou para dar fôlego à frente, sem enfraquecer o time à toa. */
  private trocarComoTecnico(time: Time, janela: number) {
    const R = TROCAS.rival, [min, max] = R.quantas[janela], quantas = Math.min(this.maxSubs - time.subs, this.rng.int(min, max)); let feitas = 0;
    const l = time.emCampo.filter((p) => p.vaga.pos !== 'GOL' && p.minEntrada === 0).map((p) => ({ p, s: Math.max(0, R.folego - p.cond) * R.cansaco + (p.amarelos ? R.amarelo : 0) + Math.max(0, -p.nota) * R.nota + (['MC', 'MEI', 'PD', 'PE', 'ATA'].includes(p.vaga.pos) ? R.frente : 0) + this.rng.next() * R.sorte })).sort((a, b) => b.s - a.s);
    for (const { p } of l) {
      if (feitas >= quantas) break;
      const melhor = Math.max(-1, ...time.banco.filter((j) => j.posicao !== 'GOL').map((j) => valorNaVaga(j, p.vaga.pos))), hoje = valorNaVaga(p.j, p.vaga.pos);
      if (p.cond > R.esgotado && melhor < hoje - R.perda) continue;
      if (this.substituir(time, p)) feitas++;
    }
  }

  /** Perdendo, o rival larga o plano que não deu certo e tenta outro. */
  private reagirAoPlacar() {
    const min = this.t / 60;
    if (this.janelasReacao.length === 0 || min < this.janelasReacao[0]) return;
    const marca = this.janelasReacao.shift()!;
    for (const lado of [0, 1] as const) {
      const r = lado === 0 ? this.entrada.mandante.reage : this.entrada.visitante.reage;
      if (!r || lado === this.humano) continue;
      const saldo = this.noConfronto(lado), t = this.times[lado].tatica;
      let m: Partial<Tatica> | null = null, texto = '';
      if (saldo < 0 && saldo > -4) { m = marca >= 82 ? { mentalidade: 'ofensiva', pressao: 'alta', ritmo: 'rapido', linha: 'alta' } : marca >= 72 ? { mentalidade: 'ofensiva', pressao: 'alta', ritmo: 'rapido' } : { mentalidade: 'ofensiva' }; texto = marca >= 82 ? 'foi todo para o ataque' : 'se lançou para buscar o empate'; if (r.virada && r.virada !== t.estilo && marca < 82) { m.estilo = r.virada; texto = VIRADA[r.virada] ?? texto; } }
      else if (saldo === 0 && r.favorito && marca >= 72) { m = { mentalidade: 'ofensiva', ritmo: 'rapido' }; texto = 'quer a vitória e avançou o time'; }
      else if (saldo === 0 && r.azarao && marca >= 72) { m = { mentalidade: 'defensiva', linha: 'baixa' }; texto = 'fechou o time para segurar o empate'; }
      else if (saldo === 1 && marca >= 82) { m = { mentalidade: 'defensiva', linha: 'baixa', ritmo: 'lento' }; texto = 'recuou para segurar o resultado'; }
      else if (saldo >= 2 && marca >= 72) { m = { mentalidade: 'equilibrada', pressao: 'baixa', ritmo: 'lento' }; texto = 'tirou o pé e controla o jogo'; }
      if (saldo === -1 && marca >= 82 && this.rng.chance(COMANDO.todosNaArea.doRival)) this.times[lado].tudo = true;
      if (!m || Object.entries(m).every(([k, v]) => t[k as keyof Tatica] === v)) continue;
      this.mudarTatica(lado, m); this.aoReagir?.(lado, texto);
    }
  }

  /** O técnico rival também olha o jogo: se um jogador seu está decidindo, manda o melhor marcador colar nele. */
  /** O que o treinador deixou combinado para quando estiver ganhando ou perdendo. */
  private planosDoPlacar() {
    for (const time of this.times) {
      if (!time.tatica.plano || time.pelo) continue; const p = planoPeloPlacar(time.tatica, this.noConfronto(time.lado), this.t / 60); if (!p) continue;
      time.pelo = p.nome; time.tatica = { ...time.tatica, ...p.muda }; if (p.formacao) this.remontar(time.lado, { formacao: p.formacao, posicoes: p.posicoes ?? null }); this.lerOrdens(time); this.aoReagir?.(time.lado, `põe o plano em prática: ${p.nome.toLowerCase()}`);
    }
  }

  private rivalColar() {
    if (!this.janelasRival.length || this.t / 60 < this.janelasRival[0]) return; this.janelasRival.shift();
    for (const lado of [0, 1] as const) {
      const r = lado === 0 ? this.entrada.mandante.reage : this.entrada.visitante.reage; if (!r || lado === this.humano || this.times[lado].colados.size) continue;
      const t = this.times[lado], alvo = this.times[1 - lado].emCampo.filter((p) => ['ATA', 'PD', 'PE', 'MEI', 'MC'].includes(p.vaga.pos)).sort((a, b) => b.nota - a.nota)[0]; if (!alvo || alvo.nota < RIVAL.notaMinima || !this.rng.chance(RIVAL.chance)) continue;
      const quem = t.emCampo.filter((p) => ['VOL', 'MC', 'ZAG', 'LD', 'LE'].includes(p.vaga.pos)).sort((a, b) => this.ef(b, 'marcacao') + (b.vaga.pos === 'VOL' ? 8 : 0) - this.ef(a, 'marcacao') - (a.vaga.pos === 'VOL' ? 8 : 0))[0]; if (!quem) continue;
      this.ordenar(lado, quem.j.id, { defesa: 'marcar', marca: alvo.j.id }); this.aoReagir?.(lado, `mandou ${quem.j.apelido} colar em ${alvo.j.apelido}`);
    }
  }

  private substituir(time: Time, sai: PJ, escolhido?: Jogador): boolean {
    if (time.subs >= this.maxSubs || time.banco.length === 0) return false;
    let melhor: Jogador | null = escolhido ?? null;
    let mv = -1;
    if (!escolhido) for (const j of time.banco) {
      if (sai.vaga.pos !== 'GOL' && j.posicao === 'GOL') continue;
      const v = valorNaVaga(j, sai.vaga.pos);
      if (v > mv) { mv = v; melhor = j; }
    }
    if (!melhor) return false;
    time.banco = time.banco.filter((j) => j !== melhor);
    time.subs++;
    const min = Math.floor(this.t / 60);
    const entra = this.criarPJ(melhor, time.lado, sai.vaga, min, false);
    sai.minSaida = min;
    time.emCampo = time.emCampo.map((p) => (p === sai ? entra : p));
    time.todos.push(entra);
    this.atualizarLider(time); this.lerOrdens(time);
    if (this.portador === sai) this.portador = entra;
    this.ev('substituicao', time.lado, entra, sai);
    return true;
  }

  finalizar(): ResultadoPartida {
    const fim = Math.floor(this.t / 60);
    const totalPosse = this.times[0].posseSeg + this.times[1].posseSeg || 1;
    this.times[0].estat.posse = Math.round((this.times[0].posseSeg / totalPosse) * 100);
    this.times[1].estat.posse = 100 - this.times[0].estat.posse;
    const participacoes: ParticipacaoJogador[] = [];
    for (const time of this.times) {
      const sofreu = this.placar[1 - time.lado];
      const resultado = Math.sign(this.placar[time.lado] - sofreu);
      for (const p of time.todos) {
        const minutos = Math.max(0, (p.minSaida ?? fim) - p.minEntrada);
        let nota = 6 + p.nota + resultado * 0.25;
        if (sofreu === 0 && minutos >= 60 && ['GOL', 'ZAG', 'LD', 'LE'].includes(p.vaga.pos)) nota += 0.4;
        if (minutos < 20) nota = 6 + (nota - 6) * 0.5;
        nota = Math.round(clamp(nota, 3, 10) * 10) / 10;
        participacoes.push({
          jogadorId: p.j.id, lado: time.lado, titular: p.titular, minutos, nota, gols: p.gols, assistencias: p.assist,
          amarelos: p.amarelos, vermelho: p.vermelho, condicaoFinal: Math.round(p.cond), lesionado: p.lesionado,
        });
      }
      time.estat.xg = Math.round(time.estat.xg * 100) / 100;
    }
    return { placar: this.placar, gols: this.gols, estat: [this.times[0].estat, this.times[1].estat], participacoes, eventos: this.eventos, ...(this.tempo > 2 ? { prorroga: true } : {}) };
  }
}

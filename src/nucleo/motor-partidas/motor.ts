/**
 * Motor de partidas por zonas e eventos (cap. 11 do documento mestre).
 *
 * O campo é uma grade 12 × 8. A cada lance há um portador da bola, que escolhe uma ação
 * (passe curto, passe longo, conduzir, driblar, cruzar, finalizar) e a resolve contra os
 * adversários próximos. O resultado da partida sai da soma dos lances. Nada é predeterminado
 * e o "overall" nunca é usado: só atributos, tática, condição física e contexto.
 *
 * Toda aleatoriedade vem do Rng com semente: mesma semente ⇒ mesma partida.
 */
import { efeitoDoRitmo } from '../desenvolvimento/ritmo';
import { clamp, criarRng, type Rng } from '../aleatoriedade/rng';
import { familiaridade, fatorFamiliaridade } from '../entidades/overall';
import type { Caracteristica } from '../entidades/caracteristicas';
import type {
  AtributoJogo,
  EstatTime,
  EventoPartida,
  GolPartida,
  Jogador,
  Ordem,
  Tatica,
  TipoEvento,
} from '../entidades/tipos';
import type { Titular } from '../tatica/escalacao';
import { valorNaVaga } from '../tatica/escalacao';
import { qualidadeDaChance } from '../tatica/efeitos';
import { type Condicoes, type EfeitoCondicoes, efeitoDasCondicoes } from './condicoes';
import { vagasDaTatica, type Vaga } from '../tatica/formacoes';
import { forcaDoCapitao, PESOS_BOLA_PARADA, type BolaParada } from '../tatica/especialistas';
import { efeitoDaOrdem, MARCACAO, RIVAL, type EfeitoOrdem } from '../tatica/ordens';
import { diferencaDeAtributos, forcaDaZebra } from './zebra';
import { DURACAO_GRITO, efeitoGrito, opcoesGrito, type Grito, type JogoGrande } from './falas';
import { PARAMETROS_MOTOR as P } from './parametros';

export interface TimeEntrada {
  clubeId: string;
  tatica: Tatica;
  titulares: Titular[];
  banco: Jogador[];

  /** Técnico automático que muda a postura conforme o placar. `favorito`: não se contenta com o empate. */
  reage?: { favorito: boolean; azarao: boolean };

  /** Empurrão (ou tropeço) da preleção, em pontos de atributo. */
  animo?: number;
}

export interface EntradaPartida {
  mandante: TimeEntrada;
  visitante: TimeEntrada;
  semente: number;
  registrarEventos: boolean;
  neutro?: boolean;

  /** Substituições automáticas também para o mandante/visitante (o jogador pode desligar no futuro). */
  maxSubstituicoes?: number;

  /** Chuva, calor, altitude, gramado e viagem. Ausente = condições iguais para todos. */
  condicoes?: Condicoes;

  /** Rigor do árbitro: multiplica a chance de cartão (1 = médio). */
  rigorArbitro?: number;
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

export interface ResultadoPartida {
  placar: [number, number];
  gols: GolPartida[];
  estat: [EstatTime, EstatTime];
  participacoes: ParticipacaoJogador[];
  eventos: EventoPartida[];
}

interface PJ {
  /** Cache da posição: válida enquanto bola e posse não mudam (mesmo cálculo, sem refazer). */
  cBx?: number;
  cBy?: number;
  cPosse?: number;
  cPos?: [number, number];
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
  ord?: EfeitoOrdem;
  marca?: string;

  /** Para a leitura do jogo: duelos ganhos e perdidos, bolas perdidas e toques. */
  duG: number;
  duP: number;
  perdas: number;
  toques: number;
}

/** Quem costuma aparecer para concluir: sem isto o centroavante faria metade dos gols. */
const PRESENCA_AREA: Record<string, number> = {
  ATA: P.presencaAtacante,
  PE: 1.75,
  PD: 1.75,
  MEI: 1.8,
  MC: 1.05,
  VOL: 0.85,
};

interface Time {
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

  /** Quem está sendo marcado de perto por este time, e por quem. */
  colados: Map<string, PJ>;
}

/** Chegada ao último terço, para a leitura do jogo: segundo, corredor (0 direita, 1 meio, 2 esquerda de quem ataca) e se virou chute. */
export interface Chegada {
  t: number;
  corredor: 0 | 1 | 2;
  chute: boolean;
}

type Acao = 'curto' | 'longo' | 'conduzir' | 'driblar' | 'cruzar' | 'finalizar';

const FISICOS = new Set<AtributoJogo>([
  'velocidade',
  'aceleracao',
  'forca',
  'resistencia',
  'agilidade',
  'equilibrio',
  'impulsao',
  'coordenacao',
]);

function estatVazia(): EstatTime {
  return {
    posse: 0,
    finalizacoes: 0,
    noAlvo: 0,
    xg: 0,
    escanteios: 0,
    faltas: 0,
    amarelos: 0,
    vermelhos: 0,
    passes: 0,
    passesCertos: 0,
    impedimentos: 0,
    roubadasNoAtaque: 0,
    nasCostas: 0,
  };
}

export function simularPartida(entrada: EntradaPartida): ResultadoPartida {
  return new Motor(entrada).rodar();
}

/** Tom usado na beira do campo durante a partida. */
export type { Grito } from './falas';

/** Escolhas do gestor num pênalti a favor: canto e tipo de batida. */
export interface EscolhaPenalti {
  canto: 'esq' | 'meio' | 'dir';
  batida: 'colocada' | 'forte';
}

/** Faixa do campo em que a jogada é aberta para os lados. */
const bxDeCriacao = (x: number) => x >= 4 && x <= 9;

export class Motor {
  private rng: Rng;
  private times: [Time, Time];
  private eventos: EventoPartida[] = [];
  private gols: GolPartida[] = [];
  private placar: [number, number] = [0, 0];

  // segundos
  private t = 0;
  private tempo: 1 | 2 = 1;
  private fimTempo = 45 * 60;

  // estado do lance
  private posse: 0 | 1 = 0;
  private bx = 5;
  private by = 3;
  private portador!: PJ;
  private ultimoPasse: PJ | null = null;
  private transicao = 0;
  private livre = 0;
  private arrancada = false;
  private rebote = false;
  private janelasSub = [60, 70, 80];
  private janelasReacao = [58, 72, 82];

  /** Avisa quem assiste que um técnico mudou o time. */
  aoReagir: ((lado: 0 | 1, texto: string) => void) | null = null;
  private maxSubs: number;
  private terminou = false;
  private amb: EfeitoCondicoes | null = null;
  private paradas = { vermelho: 0, lesao: 0 };
  private penaltiPendente: { atk: Time; def: Time } | null = null;

  /** Lado controlado por uma pessoa: não faz substituições automáticas por cansaço e decide os próprios pênaltis. */
  humano: 0 | 1 | null = null;

  /** Quanto os gritos do gestor rendem (talento Motivador). */
  /** Pontos do talento de motivador do gestor. */
  talentoFala = 0;

  /** Clássico ou mata-mata: motivar funciona melhor. */
  grande: JogoGrande = null;
  private chegadas: [Chegada[], Chegada[]] = [[], []];
  private janelasRival = [...RIVAL.minutos];
  private gritos: ({ bonus: number; ate: number } | null)[] = [null, null];

  constructor(private entrada: EntradaPartida) {
    this.rng = criarRng(entrada.semente);
    this.maxSubs = entrada.maxSubstituicoes ?? 5;
    this.times = [this.criarTime(entrada.mandante, 0), this.criarTime(entrada.visitante, 1)];
    if (!entrada.neutro) this.times[0].bonus = P.vantagemCasa;
    this.nivelarExtremos();
    if (entrada.condicoes) {
      this.amb = efeitoDasCondicoes(entrada.condicoes);
      for (const t of this.times) {
        const a = this.amb.time[t.lado];
        t.bonus += a.bonus;
        if (a.folego) {
          for (const p of t.emCampo) {
            p.cond = Math.max(30, p.cond - a.folego);
          }
        }
      }
    }
  }

  /** Diferença grande demais pesa menos, conforme a tática, o mando, a moral, o cansaço e o dia (ver zebra.ts). */
  private nivelarExtremos() {
    const { mandante: m, visitante: v, neutro } = this.entrada;
    const d = diferencaDeAtributos(m, v);
    const casaMenor = d < 0;
    const excesso = Math.max(0, Math.abs(d) - P.zebra.diferencaComum);
    if (!excesso) return;
    const sobra =
      excesso *
      forcaDaZebra(
        casaMenor ? m : v,
        casaMenor ? v : m,
        casaMenor && !neutro,
        this.rng.range(-1, 1),
      ) *
      Math.sign(d);
    this.times[0].bonus -= sobra / 2;
    this.times[1].bonus += sobra / 2;
  }

  private criarTime(te: TimeEntrada, lado: 0 | 1): Time {
    const vagas = vagasDaTatica(te.tatica);
    const emCampo = te.titulares.map(({ jogador, vaga }) =>
      this.criarPJ(jogador, lado, vagas[vaga], 0, true),
    );
    const time: Time = {
      lado,
      tatica: te.tatica,
      emCampo,
      banco: [...te.banco],
      todos: [...emCampo],
      subs: 0,
      bonus: te.animo ?? 0,
      posseSeg: 0,
      estat: estatVazia(),
      vagas,
      lider: 0,
      colados: new Map(),
    };
    this.lerOrdens(time);
    this.atualizarLider(time);
    return time;
  }

  private criarPJ(j: Jogador, lado: 0 | 1, vaga: Vaga, min: number, titular: boolean): PJ {
    const forma =
      this.rng.normal(0, ((100 - j.ocultos.consistencia) / 100) * P.variacaoForma) +
      (j.moral - 65) / 12 +
      efeitoDoRitmo(j.ritmo);
    return {
      j,
      lado,
      vaga,
      fam: fatorFamiliaridade(familiaridade(j, vaga.pos)),
      cond: j.condicao,
      forma,
      nota: 0,
      minEntrada: min,
      minSaida: null,
      amarelos: 0,
      vermelho: false,
      lesionado: false,
      gols: 0,
      assist: 0,
      titular,
      car: new Set(j.caracteristicas ?? []),
      duG: 0,
      duP: 0,
      perdas: 0,
      toques: 0,
    };
  }

  /** Relê as ordens da tática: valem para quem está em campo, inclusive quem acabou de entrar. */
  private lerOrdens(time: Time) {
    time.colados = new Map();
    for (const p of time.emCampo) {
      const o = time.tatica.ordens?.[p.j.id];
      p.ord = efeitoDaOrdem(o);
      p.marca = o?.defesa === 'marcar' && p.vaga.pos !== 'GOL' ? o.marca : undefined;
      if (p.marca) time.colados.set(p.marca, p);
      p.cBx = undefined;
    }
  }

  /** Quanto a procura por um jogador cai quando alguém cola nele: depende de quem é melhor nisso. */
  private marcado(p: PJ): number {
    const m = this.times[1 - p.lado].colados.get(p.j.id);
    if (!m) return 1;
    const foge = this.mix(p, { agilidade: 0.35, antecipacao: 0.35, aceleracao: 0.3 });
    const cola = this.mix(m, { marcacao: 0.5, antecipacao: 0.25, aceleracao: 0.25 });
    return clamp(
      MARCACAO.procura + (foge - cola) * MARCACAO.porPonto,
      MARCACAO.limites[0],
      MARCACAO.limites[1],
    );
  }

  // ---------- atributos efetivos ----------
  private ef(p: PJ, a: AtributoJogo): number {
    const base = p.j.atr[a];
    // cansado, quem tem determinação segura o corpo e quem tem concentração segura a cabeça
    const gasto = 1 - p.cond / 100;
    const fisico = FISICOS.has(a);
    const segura = (p.fam * p.j.atr[fisico ? 'determinacao' : 'concentracao'] - 60) * P.fibra;
    const fc = 1 - (fisico ? 0.45 : 0.18) * gasto * (1 - segura);
    const time = this.times[p.lado];
    return base * p.fam * fc + p.forma + time.bonus + time.lider;
  }

  /** O goleiro que comanda a defesa: a zaga lê melhor o passe perto da área. */
  private voz(time: Time): number {
    const g = this.goleiro(time);
    return g ? (this.ef(g, 'comunicacao') - 60) * P.vozDoGoleiro : 0;
  }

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
    p.cBx = this.bx;
    p.cBy = this.by;
    p.cPosse = this.posse;
    p.cPos = r;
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
      if (ataca) {
        x += m === 'ofensiva' ? 0.5 : m === 'defensiva' ? -0.5 : 0;
      } else {
        x += time.tatica.linha === 'alta' ? 0.9 : time.tatica.linha === 'baixa' ? -0.9 : 0;
      }
      if (ataca) {
        if (p.car.has('chegaNaArea') && bolaX >= 6) x += 1.2;
        if (p.car.has('armadorRecuado')) x -= 0.6;
        if (p.car.has('lateralApoiador')) x += 1.5;
        if (p.car.has('atacaEspaco')) x += 0.6;
        if (p.car.has('pivo')) x += 0.3;
      } else if (p.car.has('lateralApoiador')) x += 0.5;
      if (p.ord) x += (ataca ? p.ord.x : p.ord.xDefesa) ?? 0;
    }
    let y = p.vaga.y + (bolaY - 3.5) * 0.3;
    if (ataca && p.car.has('caiPelasPontas')) y += p.vaga.y < 3.5 ? -1.5 : 1.5;
    if (ataca && p.ord?.lado) {
      y +=
        (y < 3.5 ? -1 : 1) *
        (p.ord.lado > 0 ? p.ord.lado : Math.max(p.ord.lado, -Math.abs(y - 3.5)));
    }
    // colado em alguém: vai para onde ele vai, do lado do gol
    if (!ataca && p.marca) {
      const alvo = this.times[1 - p.lado].emCampo.find((o) => o.j.id === p.marca);
      if (alvo) {
        const [ax, ay] = this.posicao(alvo);
        const k = MARCACAO.segue;
        x += (11 - ax - 0.35 - x) * k;
        y += (7 - ay - y) * k;
      }
    }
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

  private escolherPerto(
    time: Time,
    tx: number,
    ty: number,
    excluir?: PJ,
    incluirGoleiro = false,
  ): PJ {
    const cands = time.emCampo.filter(
      (p) => p !== excluir && (incluirGoleiro || p.vaga.pos !== 'GOL'),
    );
    if (cands.length === 0) return time.emCampo[0];
    const defendendo = time.lado !== this.posse;
    return this.rng.weighted(
      cands,
      (p) =>
        (this.peso(p, tx, ty) + 0.01) * (defendendo && p.car.has('marcadorImplacavel') ? 1.4 : 1),
    );
  }

  private pressao(): number {
    const def = this.times[1 - this.posse];
    let soma = 0;
    for (const p of def.emCampo) {
      if (p.vaga.pos !== 'GOL') soma += this.peso(p, this.bx, this.by) * (p.ord?.pressao ?? 1);
    }
    const tat = def.tatica;
    let f = tat.pressao === 'alta' ? 1.25 : tat.pressao === 'baixa' ? 0.8 : 1;
    if (this.bx <= 4) f += tat.pressao === 'alta' ? 0.25 : tat.pressao === 'baixa' ? -0.3 : 0;
    if (this.bx >= 8) f += tat.linha === 'baixa' ? 0.25 : tat.linha === 'alta' ? -0.1 : 0;
    if (this.bx >= 9) f += 0.3;
    const [sit, dif] = this.noPlacar(def.lado);
    f *=
      P.placar.pressao[sit][dif] *
      (1 -
        P.homemAMenos.pressao * (this.falta11(def) - 0.4 * this.falta11(this.times[this.posse])));
    let pr = clamp((soma * f) / 1.5, 0, 1.8);
    if (this.transicao > 0) pr *= 0.55;
    if (this.livre > 0) pr *= 0.5;
    return pr;
  }

  private goleiro(time: Time): PJ | null {
    return time.emCampo.find((p) => p.vaga.pos === 'GOL') ?? null;
  }

  // ---------- registro ----------
  private ev(
    tipo: TipoEvento,
    lado: 0 | 1,
    jogador?: PJ,
    outro?: PJ,
    extra?: Partial<EventoPartida>,
  ) {
    if (!this.entrada.registrarEventos) return;
    const x = this.posse === 0 ? this.bx : 11 - this.bx;
    const y = this.posse === 0 ? this.by : 7 - this.by;
    this.eventos.push({
      min: Math.min(this.tempo === 1 ? 45 + 5 : 90 + 9, Math.floor(this.t / 60) + 1),
      seg: Math.floor(this.t % 60),
      tipo,
      lado,
      jogadorId: jogador?.j.id,
      outroId: outro?.j.id,
      x,
      y,
      ...extra,
    });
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
    if (this.penaltiPendente) {
      this.baterPenalti();
      return true;
    }
    const apito = this.tempo === 1 ? 2700 : 5400;
    if (this.t >= apito && this.fimTempo === Infinity) {
      this.fimTempo = apito + Math.max(0.5, this.acrescimo()) * 60;
    }
    if (this.t >= this.fimTempo) {
      if (this.tempo === 1) {
        this.ev('intervalo', 0);
        this.tempo = 2;
        this.t = 45 * 60;
        this.fimTempo = Infinity;
        this.paradas = { vermelho: 0, lesao: 0 };
        for (const time of this.times) {
          for (const p of time.emCampo) {
            p.cond = Math.min(100, p.cond + 4);
          }
        }
        this.saida(1);
        return true;
      }
      this.ev('fim', 0);
      this.terminou = true;
      return false;
    }
    this.verificarSubstituicoes();
    this.reagirAoPlacar();
    this.rivalColar();
    this.lance();
    return true;
  }

  // ---------- acompanhamento e interferência ao vivo ----------
  get acabou() {
    return this.terminou;
  }
  get listaEventos(): readonly EventoPartida[] {
    return this.eventos;
  }
  get segundos() {
    return this.t;
  }
  get placarAtual(): [number, number] {
    return [...this.placar];
  }

  get esperandoPenalti(): { lado: 0 | 1; cobrador: Jogador } | null {
    if (!this.penaltiPendente) return null;
    return {
      lado: this.penaltiPendente.atk.lado,
      cobrador: this.cobradorPenalti(this.penaltiPendente.atk).j,
    };
  }

  folegoDe(id: string): number | undefined {
    for (const t of this.times) {
      for (const p of t.emCampo) {
        if (p.j.id === id) return p.cond;
      }
    }
    return undefined;
  }

  /** Quem está em campo (com fôlego, nota parcial e cartões) e no banco. */
  situacao(lado: 0 | 1) {
    const t = this.times[lado];
    return {
      emCampo: t.emCampo.map((p) => ({
        jogador: p.j,
        vaga: p.vaga,
        cond: Math.round(p.cond),
        nota: Math.round(clamp(6 + p.nota, 3, 10) * 10) / 10,
        ordem: t.tatica.ordens?.[p.j.id],
        duelos: [p.duG, p.duP] as [number, number],
        perdas: p.perdas,
        toques: p.toques,
        coladoPor: this.times[1 - lado].colados.get(p.j.id)?.j,
        amarelos: p.amarelos,
        gols: p.gols,
        lesionado: p.lesionado,
      })),
      banco: [...t.banco],
      subsFeitas: t.subs,
      maxSubs: this.maxSubs,
      tatica: t.tatica,
      estat: t.estat,
      posseSeg: t.posseSeg,
      chegadas: this.chegadas[lado] as readonly Chegada[],
    };
  }

  /** Muda mentalidade, pressão, linha ou ritmo com a bola rolando. */
  mudarTatica(
    lado: 0 | 1,
    m: Partial<Pick<Tatica, 'mentalidade' | 'pressao' | 'linha' | 'ritmo' | 'estilo'>>,
  ) {
    this.times[lado].tatica = { ...this.times[lado].tatica, ...m };
    this.lerOrdens(this.times[lado]);
  }

  /** Ordem para um jogador com a bola rolando. `null` tira todas. */
  ordenar(lado: 0 | 1, jogadorId: string, o: Ordem | null) {
    const t = this.times[lado],
      ordens = { ...t.tatica.ordens };
    if (!o) {
      delete ordens[jogadorId];
    } else {
      const n = { ...ordens[jogadorId], ...o };
      if (n.defesa !== 'marcar') delete n.marca;
      ordens[jogadorId] = n;
    }
    t.tatica = { ...t.tatica, ordens };
    this.lerOrdens(t);
  }

  trocar(lado: 0 | 1, saiId: string, entraId: string): boolean {
    const time = this.times[lado];
    const sai = time.emCampo.find((p) => p.j.id === saiId);
    const entra = time.banco.find((j) => j.id === entraId);
    return !!sai && !!entra && this.substituir(time, sai, entra);
  }

  /** Chance de cada grito dar certo agora, com a recomendada marcada. */
  gritosAgora(lado: 0 | 1) {
    const time = this.times[lado];
    const media = (f: (p: PJ) => number) =>
      time.emCampo.reduce((x, p) => x + f(p), 0) / Math.max(1, time.emCampo.length);
    const d = diferencaDeAtributos(this.entrada.mandante, this.entrada.visitante);
    return opcoesGrito({
      saldo: this.placar[lado] - this.placar[1 - lado],
      minuto: this.t / 60,
      forca: lado === 0 ? d : -d,
      moral: media((p) => p.j.moral),
      temperamento: media((p) => p.j.pers.temperamento),
      pressao: media((p) => p.j.pers.pressao),
      repetido: !!this.gritos[lado] && this.gritos[lado]!.ate > this.t,
      talento: this.talentoFala,
      grande: this.grande,
    });
  }

  /** Grito da beira do campo: vale alguns minutos e troca o anterior. Pode dar certo ou errado; repetir logo em seguida quase não funciona. */
  gritar(lado: 0 | 1, tom: Grito): { deu: boolean; texto: string } {
    const time = this.times[lado];
    const deu = this.rng.chance(this.gritosAgora(lado).find((x) => x.tom === tom)!.chance);
    const { bonus, texto } = efeitoGrito(tom, deu, this.grande);
    if (this.gritos[lado]) time.bonus -= this.gritos[lado]!.bonus;
    time.bonus += bonus;
    this.gritos[lado] = { bonus, ate: this.t + DURACAO_GRITO * 60 };
    return { deu, texto };
  }

  private vencerGritos() {
    for (const l of [0, 1] as const) {
      const g = this.gritos[l];
      if (g && g.ate <= this.t) {
        this.times[l].bonus -= g.bonus;
        this.gritos[l] = null;
      }
    }
  }

  /** Quantos jogadores de linha faltam. */
  private falta11(t: Time) {
    return 10 - t.emCampo.reduce((n, p) => n + (p.vaga.pos === 'GOL' ? 0 : 1), 0);
  }

  /** Situação no placar: perde ou ganha, e por quanto (até 2). */
  private noPlacar(l: 0 | 1): ['perde' | 'ganha', 0 | 1 | 2] {
    const s = this.placar[l] - this.placar[1 - l];
    return [s < 0 ? 'perde' : 'ganha', Math.min(2, Math.abs(s)) as 0 | 1 | 2];
  }

  private acrescimo(): number {
    const A = P.acrescimos;
    const [b, r] = this.tempo === 1 ? A.primeiro : A.segundo;
    const de = this.tempo === 1 ? 0 : 45;
    const gols = this.gols.filter((g) => g.minuto > de).length;
    const d = Math.abs(this.placar[0] - this.placar[1]);
    return (
      b +
      this.rng.range(0, r) +
      gols * A.gol +
      this.paradas.vermelho * A.vermelho +
      this.paradas.lesao * A.lesao -
      (this.tempo === 2 && d > 2 ? A.decidido : this.tempo === 2 && d === 2 ? A.decidido * 0.7 : 0)
    );
  }

  private saida(lado: 0 | 1) {
    this.posse = lado;
    this.bx = 5;
    this.by = 3;
    const time = this.times[lado];
    this.portador =
      time.emCampo.find((p) => ['MC', 'VOL', 'MEI'].includes(p.vaga.pos)) ??
      time.emCampo[time.emCampo.length - 1];
    this.ultimoPasse = null;
    this.transicao = 0;
    this.livre = 0;
    this.arrancada = false;
  }

  private avancar(seg: number) {
    const ritmo = this.times[this.posse].tatica.ritmo;
    const dt = seg * (ritmo === 'rapido' ? 0.85 : ritmo === 'lento' ? 1.15 : 1);
    this.t += this.amb ? dt / this.amb.ritmo : dt;
    this.times[this.posse].posseSeg += dt;
    for (const time of this.times) {
      const def = time.lado !== this.posse;
      const fPress = def
        ? time.tatica.pressao === 'media'
          ? 1
          : P.tatica.pressao[time.tatica.pressao].cansa
        : 1;
      const fRitmo = time.tatica.ritmo === 'normal' ? 1 : P.tatica.ritmo[time.tatica.ritmo].cansa;
      for (const p of time.emCampo) {
        const res = p.j.atr.resistencia;
        const taxa =
          P.fadigaPorMinuto *
          (1.35 - res / 100) *
          fPress *
          fRitmo *
          (p.vaga.pos === 'GOL' ? 0.3 : 1) *
          (p.ord?.cansa ?? 1) *
          (this.amb?.time[p.lado].cansa ?? 1);
        p.cond = Math.max(5, p.cond - (taxa * dt) / 60);
      }
    }
    if (this.transicao > 0) this.transicao--;
    if (this.livre > 0) this.livre--;
  }

  private trocarPosse(novo: PJ, bxNovo: number, byNovo: number, contra = true) {
    const perdeu = this.times[this.posse];
    this.posse = novo.lado;
    this.bx = clamp(Math.round(bxNovo), 0, 11);
    this.by = clamp(Math.round(byNovo), 0, 7);
    this.portador = novo;
    this.ultimoPasse = null;
    this.arrancada = false;
    this.rebote = false;
    if (contra && this.bx >= 8) this.times[this.posse].estat.roubadasNoAtaque!++;
    if (contra && this.bx >= 3 && this.bx <= 7) {
      const exposto =
        perdeu.tatica.mentalidade === 'ofensiva' ||
        perdeu.tatica.pressao === 'alta' ||
        perdeu.tatica.linha === 'alta';
      this.transicao =
        (exposto ? 3 : 1) +
        (this.times[this.posse].tatica.estilo === 'contra' ? P.tatica.arrancada.lances : 0);
    } else {
      this.transicao = 0;
    }
  }

  private espelho(x: number, y: number): [number, number] {
    return [11 - x, 7 - y];
  }

  private lance() {
    if (this.gritos[0] || this.gritos[1]) this.vencerGritos();
    const c = this.portador;
    const atk = this.times[this.posse];
    const pr = this.pressao();
    const acao = this.escolherAcao(c, atk, pr);
    switch (acao) {
      case 'curto':
        return this.passe(c, atk, pr, false);
      case 'longo':
        return this.passe(c, atk, pr, true);
      case 'conduzir':
        return this.duelo(c, atk, pr, false);
      case 'driblar':
        return this.duelo(c, atk, pr, true);
      case 'cruzar':
        return this.cruzamento(c, atk, false);
      case 'finalizar':
        return this.finalizacao(
          c,
          atk,
          pr,
          this.arrancada ? 'arrancada' : this.rebote ? 'rebote' : 'jogada',
        );
    }
  }

  private escolherAcao(c: PJ, atk: Time, pr: number): Acao {
    const bx = this.bx;
    const central = this.by >= 2 && this.by <= 5;
    const m = atk.tatica.mentalidade;
    const r = atk.tatica.ritmo;
    const w: Record<Acao, number> = {
      curto: P.vontade.curto * (1 - 0.15 * pr),
      longo:
        P.vontade.longo * (bx <= 3 ? 1.5 : bx <= 7 ? 0.9 : 0.25) * (1 + (bx <= 3 ? 0.5 * pr : 0)),
      conduzir: P.vontade.conduzir * (0.6 + this.ef(c, 'velocidade') / 160),
      driblar:
        (bx >= 4 ? 0.25 + Math.pow(this.ef(c, 'drible') / 72, 3) * 1.25 : 0.12) * P.vontade.driblar,
      cruzar: bx >= 8 && !central ? 2.4 * (this.ef(c, 'cruzamento') / 60) : 0,
      finalizar: 0,
    };
    if (bx >= 9 && central) {
      w.finalizar = bx === 11 ? P.pesoChute11 : bx === 10 ? P.pesoChute10 : P.pesoChute9;
    } else if (bx === 8 && central) {
      w.finalizar = P.pesoChuteLonge * (this.ef(c, 'chuteLonge') / 60);
    } else if (bx >= 10) w.finalizar = 0.35;
    if (c.car.has('driblador')) w.driblar *= P.estilos.tentaDriblar;
    if (c.car.has('chuteDeLonge')) {
      if (bx === 8 || bx === 7) w.finalizar += P.pesoChuteLonge * 1.5;
    }
    if (c.car.has('caiPelasPontas') || c.car.has('lateralApoiador')) w.cruzar *= 1.3;
    if (c.car.has('armadorRecuado')) w.longo *= P.estilos.lancaDeTras;
    if (c.car.has('garcom')) w.longo *= 1.2;
    if (c.car.has('cadenciador')) w.curto *= P.estilos.tocaCurto;
    if (this.arrancada) {
      w.finalizar *= 3;
      w.curto *= 0.4;
    }
    if (this.rebote) {
      w.finalizar *= 2.5;
    }
    if (m === 'ofensiva') {
      w.longo *= 1.15;
      w.driblar *= 1.2;
      w.finalizar *= 1.12;
    }
    if (m === 'defensiva') {
      w.curto *= 1.1;
      w.driblar *= 0.85;
      w.finalizar *= 0.92;
    }
    if (r === 'rapido') {
      w.longo *= 1.25;
      w.conduzir *= 1.1;
    }
    if (r === 'lento') {
      w.curto *= 1.25;
      w.longo *= 0.85;
    }
    if (this.transicao > 0) {
      w.longo *= 1.6;
      w.conduzir *= 1.3;
    }
    const e = atk.tatica.estilo,
      T = P.tatica;
    if (e && e !== 'equilibrado') {
      for (const [k, v] of Object.entries(T.acoes[e])) {
        w[k as Acao] *= v;
      }
    }
    if (e === 'contra' && this.transicao > 0) {
      w.longo *= T.arrancada.longo;
      w.conduzir *= T.arrancada.conduzir;
    }
    const [sit, dif] = this.noPlacar(atk.lado);
    if (dif) {
      for (const [k, v] of Object.entries(P.placar.acoes[sit])) {
        w[k as Acao] *= 1 + (v! - 1) * (dif === 1 ? 0.7 : 1);
      }
    }
    if (this.amb) {
      for (const [k, v] of Object.entries(this.amb.vontade)) {
        w[k as Acao] *= v!;
      }
      if (bx <= 9 && w.finalizar) w.finalizar *= this.amb.chuteLonge;
    }
    if (c.vaga.pos === 'GOL') {
      w.driblar = 0;
      w.conduzir = 0;
      w.finalizar = 0;
      w.cruzar = 0;
      w.longo *= 1.6;
    }
    if (c.ord?.acoes) {
      for (const [k, v] of Object.entries(c.ord.acoes)) {
        w[k as Acao] *= v;
      }
    }
    c.toques++;
    const acoes = Object.keys(w) as Acao[];
    return this.rng.weighted(acoes, (a) => w[a]);
  }

  private receptor(atk: Time, tx: number, ty: number, excluir: PJ, longo = false): PJ {
    const cands = atk.emCampo.filter((p) => p !== excluir && p.vaga.pos !== 'GOL');
    if (cands.length === 0) return excluir;
    return this.rng.weighted(cands, (p) => {
      let w = this.peso(p, tx, ty) + 0.01;
      if (tx >= 8) w *= PRESENCA_AREA[p.vaga.pos] ?? 1;
      w *=
        1 +
        (P.procuraPorQualidade *
          ((this.ef(p, 'primeiroToque') + this.ef(p, 'decisoes')) / 2 - 60)) /
          60;
      if (longo && p.car.has('atacaEspaco')) w *= 1.8;
      if (longo && p.car.has('pivo')) w *= 1.5;
      if (p.ord) w *= (p.ord.recebe ?? 1) * (longo ? (p.ord.recebeLongo ?? 1) : 1);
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
      // paciência até o último terço; lá, procura a área
      const frente =
        (atk.tatica.mentalidade === 'ofensiva' ? 1.2 : 1) *
        (c.car.has('garcom') ? 1.4 : 1) *
        (this.bx < 8 || atk.tatica.estilo !== 'posse'
          ? (P.tatica.rumo[atk.tatica.estilo ?? ''] ?? 1)
          : 1.15);
      dx = this.rng.weighted(
        [-1, 0, 1, 2],
        (d) =>
          P.rumoDoPasse[d + 1] *
          (d > 0 ? frente : 1) *
          (this.transicao > 0 ? (d > 0 ? 1.8 : 0.5) : 1),
      );
      dy = this.rng.int(-2, 2);
      if (
        atk.tatica.estilo === 'pontas' &&
        bxDeCriacao(this.bx) &&
        this.rng.chance(P.tatica.abrir)
      ) {
        dy = this.by >= 3.5 ? Math.abs(dy) : -Math.abs(dy);
      }
    }
    const tx = clamp(this.bx + dx, 0, 11);
    const ty = clamp(this.by + dy, 0, 7);
    const marcador = this.escolherPerto(def, (this.bx + tx) / 2, (this.by + ty) / 2);
    const qa = this.mix(
      c,
      longo
        ? { passe: 0.45, visao: 0.3, tecnica: 0.15, criatividade: 0.1 }
        : c.vaga.pos === 'GOL'
          ? { distribuicao: 0.7, decisoes: 0.15, compostura: 0.15 }
          : dx > 0 && this.bx >= 6
            ? { passe: 0.45, visao: 0.15, criatividade: 0.2, decisoes: 0.2 }
            : { passe: 0.6, tecnica: 0.15, decisoes: 0.15, compostura: 0.1 },
    );
    const qd =
      this.mix(
        marcador,
        longo
          ? { posicionamento: 0.4, antecipacao: 0.3, cabeceio: 0.2, forca: 0.1 }
          : { antecipacao: 0.3, posicionamento: 0.3, marcacao: 0.25, trabalhoEquipe: 0.15 },
      ) + (this.bx >= 6 ? this.voz(def) : 0);
    let base = longo ? P.basePasseLongo : P.basePasseCurto - 0.03 * Math.max(0, dx);
    if (this.bx <= 4 && def.tatica.pressao === 'alta') base -= P.tatica.sufocoNaSaida;
    if (longo && def.tatica.linha === 'alta') base += 0.08;
    if (longo && def.tatica.linha === 'baixa') base -= 0.06;
    const prEf = c.car.has('cadenciador') ? pr * P.estilos.calmaSobPressao : pr;
    const p = clamp(
      base +
        (P.fatorDiferenca * (qa - qd)) / 100 -
        (longo ? 0.05 : 0.07) * P.pressaoNoPasse.comum -
        (longo ? P.pressaoNoPasse.longo : P.pressaoNoPasse.curto) *
          (prEf - P.pressaoNoPasse.comum) -
        (tx >= 9 ? 0.05 : 0) +
        (c.ord?.passe ?? 0) +
        (this.amb ? this.amb.curto * (longo ? 0.4 : 1) : 0) +
        P.homemAMenos.passe * (this.falta11(def) - this.falta11(atk)),
      0.05,
      0.97,
    );
    atk.estat.passes++;
    this.avancar(
      longo ? P.tempo.longo : P.tempo.curto * (P.tatica.calma[atk.tatica.estilo ?? ''] ?? 1),
    );
    if (this.rng.chance(p)) {
      const rec = this.receptor(atk, tx, ty, c, longo);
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
      this.arrancada =
        longo &&
        tx >= 9 &&
        this.ef(rec, 'velocidade') > this.ef(marcador, 'velocidade') + 4 &&
        this.rng.chance(
          P.tatica.costas[def.tatica.linha] *
            (rec.car.has('atacaEspaco') ? 1.6 : 1) *
            (rec.ord?.arrancada ?? 1),
        );
      if (this.arrancada) atk.estat.nasCostas!++;
      this.ev('passe', atk.lado, c, rec);
    } else {
      c.nota += P.notaAcao.passeErrado;
      c.perdas++;
      atk.estat.passes += 0;
      this.ev('passeErrado', atk.lado, c, marcador);
      if (longo && this.rng.chance(0.3)) {
        const [nx, ny] = this.espelho(tx, ty);
        this.trocarPosse(
          this.escolherPerto(def, nx, ny, undefined, true),
          Math.max(1, nx),
          ny,
          false,
        );
        this.avancar(12);
      } else {
        marcador.nota += P.notaAcao.corte;
        const [nx, ny] = this.espelho(tx, ty);
        this.trocarPosse(marcador, nx, ny);
      }
    }
  }

  /** Entrou no último terço: conta uma vez por ataque. */
  private chegou(lado: 0 | 1, y: number) {
    const u = this.chegadas[lado].at(-1);
    if (!u || this.t - u.t > 25) {
      this.chegadas[lado].push({ t: this.t, corredor: y <= 2 ? 0 : y >= 5 ? 2 : 1, chute: false });
    }
  }

  private duelo(c: PJ, atk: Time, pr: number, drible: boolean) {
    const def = this.times[1 - this.posse];
    const cola = def.colados.get(c.j.id);
    const marcador =
      cola && this.rng.chance(MARCACAO.chanceDuelo)
        ? cola
        : this.escolherPerto(def, this.bx, this.by);
    const pFalta =
      (drible ? P.chanceFaltaDrible : P.chanceFaltaConducao) *
      (this.ef(marcador, 'agressividade') / 60) *
      (def.tatica.pressao === 'alta' ? 1.2 : 1) *
      (this.amb?.falta ?? 1);
    if (this.rng.chance(pFalta)) return this.falta(c, marcador, atk, def);
    const qa =
      this.mix(
        c,
        drible
          ? { drible: 0.5, agilidade: 0.25, aceleracao: 0.25 }
          : { tecnica: 0.35, velocidade: 0.3, equilibrio: 0.2, forca: 0.15 },
      ) + (drible && c.car.has('driblador') ? P.estilos.drible : 0);
    const qd =
      this.mix(
        marcador,
        drible
          ? { desarme: 0.4, marcacao: 0.3, posicionamento: 0.3 }
          : { marcacao: 0.4, desarme: 0.4, forca: 0.1, concentracao: 0.1 },
      ) +
      (marcador.car.has('marcadorImplacavel') ? P.estilos.marcacao : 0) +
      (marcador === cola ? MARCACAO.duelo : 0);
    const base =
      (drible ? P.baseDrible : P.baseConducao) + (!drible && c.car.has('pivo') ? 0.06 : 0);
    const p = clamp(
      base +
        ((drible ? P.fatorDuelo : (P.fatorDuelo + P.fatorDiferenca) / 2) * (qa - qd)) / 100 -
        (drible ? 0.08 : 0.12) * pr +
        (this.amb
          ? this.amb.conduzir - this.amb.time[atk.lado].duelo + this.amb.time[def.lado].duelo
          : 0) +
        P.homemAMenos.duelo * (this.falta11(def) - this.falta11(atk)),
      0.05,
      0.95,
    );
    this.avancar(drible ? P.tempo.driblar : P.tempo.conduzir);
    this.verificarLesao(c);
    this.verificarLesao(marcador);
    if (this.rng.chance(p)) {
      const dx = drible ? this.rng.int(1, 2) : this.rng.weighted([0, 1], (d) => (d === 1 ? 3 : 1));
      c.duG++;
      marcador.duP++;
      if (this.bx < 8 && this.bx + dx >= 8) this.chegou(atk.lado, this.by);
      this.bx = clamp(this.bx + dx, 0, 11);
      this.by = clamp(this.by + this.rng.int(-1, 1), 0, 7);
      if (drible) {
        c.nota += 0.08;
        marcador.nota -= 0.03;
        this.livre = 1;
      }
      this.ev(drible ? 'drible' : 'conducao', atk.lado, c, marcador);
    } else {
      marcador.duG++;
      c.duP++;
      c.perdas++;
      marcador.nota += drible ? P.notaAcao.desarme : P.notaAcao.desarmeConducao;
      c.nota -= drible ? 0.04 : 0.03;
      this.ev('desarme', def.lado, marcador, c);
      const [nx, ny] = this.espelho(this.bx, this.by);
      this.trocarPosse(marcador, nx, ny);
    }
  }

  private falta(vitima: PJ, autor: PJ, atk: Time, def: Time) {
    def.estat.faltas++;
    autor.nota -= 0.05;
    this.ev('falta', def.lado, autor, vitima);
    this.avancar(20);
    const [, direto, segundo] = P.expulsaoNoTempo.find(([ate]) => this.t < ate * 60)!;
    const tenso = this.t > 4500 && Math.abs(this.placar[0] - this.placar[1]) <= 1 ? P.tenso : 1;
    const pAmarelo =
      P.chanceAmarelo *
      (this.entrada.rigorArbitro ?? 1) *
      (0.6 + autor.j.pers.temperamento / 125) *
      (autor.amarelos > 0 ? 0.28 * segundo * tenso : 1) *
      (P.amareloNoInicio + (P.amareloNoFim - P.amareloNoInicio) * Math.min(1, this.t / 5400));
    if (this.rng.chance(pAmarelo)) {
      autor.amarelos++;
      def.estat.amarelos++;
      autor.nota -= 0.3;
      this.ev('amarelo', def.lado, autor);
      if (autor.amarelos >= 2) this.expulsar(autor, def);
    } else if (this.rng.chance(P.chanceVermelhoDireto * direto * tenso)) {
      this.expulsar(autor, def);
    }
    const central = this.by >= 2 && this.by <= 5;
    if (this.bx >= 10 && central && this.rng.chance(P.chancePenaltiNaArea))
      return this.penalti(atk, def);
    if (this.bx >= 8 && central && this.rng.chance(0.4)) {
      const cobrador = this.batedor(atk, 'falta');
      return this.finalizacao(cobrador, atk, 0.3, 'falta');
    }
    if (this.bx >= 8 && !central) {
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
    const quem = time.emCampo
      .filter((p) => p !== fora && p.vaga.pos !== 'GOL' && p.vaga.x > fora.vaga.x + 0.5 && !p.marca)
      .sort(
        (a, b) =>
          valorNaVaga(b.j, fora.vaga.pos) + b.vaga.x - valorNaVaga(a.j, fora.vaga.pos) - a.vaga.x,
      )[0];
    if (!quem) return undefined;
    const vaga = time.vagas.indexOf(fora.vaga);
    if (vaga < 0) return undefined;
    quem.vaga = fora.vaga;
    quem.fam = fatorFamiliaridade(familiaridade(quem.j, fora.vaga.pos));
    quem.cBx = undefined;
    return { id: quem.j.id, vaga };
  }

  private atualizarLider(time: Time) {
    const id = time.tatica.capitao;
    const dono = id ? time.emCampo.find((p) => p.j.id === id) : undefined;
    time.lider = dono
      ? forcaDoCapitao(dono.j)
      : Math.max(0, ...time.emCampo.map((p) => forcaDoCapitao(p.j)));
  }

  private sairDeCampo(p: PJ, time: Time) {
    p.minSaida = Math.floor(this.t / 60);
    time.emCampo = time.emCampo.filter((x) => x !== p);
    this.atualizarLider(time);
    this.lerOrdens(time);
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
      if (v > mv) {
        mv = v;
        melhor = p;
      }
    }
    return melhor;
  }

  private cruzamento(c: PJ, atk: Time, bolaParada: boolean) {
    const def = this.times[1 - this.posse];
    const tx = this.rng.chance(0.6) ? 10 : 11;
    const ty = this.rng.int(2, 5);
    const zagueiro = this.escolherPerto(def, tx, ty);
    const gk = this.goleiro(def);
    const qa =
      this.mix(c, { cruzamento: 0.7, tecnica: 0.15, bolasParadas: bolaParada ? 0.3 : 0.15 }) +
      (c.car.has('lateralApoiador') || c.car.has('caiPelasPontas') ? P.estilos.cruzamento : 0);
    const qd = this.mix(zagueiro, {
      cabeceio: 0.35,
      posicionamento: 0.3,
      impulsao: 0.2,
      forca: 0.15,
    });
    const qg = gk ? this.mix(gk, { saidaGol: 0.45, jogoAereo: 0.4, comunicacao: 0.15 }) * 0.25 : 0;
    const p = clamp(
      P.baseCruzamento + (P.fatorDiferenca * (qa - qd)) / 100 - qg / 400 + (bolaParada ? 0.05 : 0),
      0.08,
      0.7,
    );
    this.avancar(6);
    this.ev('cruzamento', atk.lado, c);
    if (this.rng.chance(p)) {
      const alvos = atk.emCampo.filter((x) => x !== c && x.vaga.pos !== 'GOL');
      const alto = this.rng.chance(
        bolaParada ? P.cruzamentoAlto.bolaParada : P.cruzamentoAlto.jogada,
      );
      const rec = this.rng.weighted(
        alvos,
        (x) =>
          (this.peso(x, tx, ty) + 0.05) *
          this.marcado(x) *
          (bolaParada ? 1 : (PRESENCA_AREA[x.vaga.pos] ?? 1)) *
          (!alto
            ? Math.pow(this.mix(x, { finalizacao: 0.6, antecipacao: 0.4 }) / 50, 2)
            : Math.pow(
                Math.max(
                  0.2,
                  this.mix(x, { cabeceio: 0.6, impulsao: 0.4 }) / 50 + (x.j.altura - 175) / 40,
                ),
                2,
              ) *
              (x.car.has('cabeceador') ? 1.6 : 1) *
              (x.car.has('pivo') ? 1.3 : 1)),
      );
      this.ultimoPasse = c;
      this.bx = tx;
      this.by = ty;
      this.portador = rec;
      c.nota += 0.05;
      return this.finalizacao(rec, atk, 0.5, alto ? 'cabeca' : 'primeira');
    }
    zagueiro.nota += 0.05;
    if (this.rng.chance(0.2)) return this.escanteio(atk);
    const [nx, ny] = this.espelho(tx, ty);
    this.trocarPosse(zagueiro, nx + 1, ny);
  }

  private escanteio(atk: Time) {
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
    if (this.humano === atk.lado) {
      this.penaltiPendente = { atk, def };
      return;
    }
    this.cobrar(atk, def, cobrador);
  }

  private cobradorPenalti(atk: Time): PJ {
    return this.batedor(atk, 'penalti');
  }

  /** O cobrador escolhido na tática, se estiver em campo; senão, o melhor na função. */
  private batedor(time: Time, f: BolaParada): PJ {
    const id = time.tatica.cobradores?.[f];
    return (
      (id && time.emCampo.find((p) => p.j.id === id)) || this.melhor(time, PESOS_BOLA_PARADA[f])
    );
  }

  /** Bate o pênalti pendente. Com escolha: acertar o canto oposto ao do goleiro ajuda; bater forte arrisca mais. */
  baterPenalti(escolha?: EscolhaPenalti) {
    const pend = this.penaltiPendente;
    if (!pend) return;
    this.penaltiPendente = null;
    let ajuste = 0;
    if (escolha) {
      const pulo = this.rng.weighted(['esq', 'meio', 'dir'] as const, (x) =>
        x === 'meio' ? 1 : 2.5,
      );
      ajuste =
        pulo === escolha.canto
          ? escolha.batida === 'forte'
            ? -0.16
            : -0.3
          : escolha.batida === 'forte'
            ? 0.06
            : 0.14;
    }
    this.cobrar(pend.atk, pend.def, this.cobradorPenalti(pend.atk), ajuste);
  }

  private cobrar(atk: Time, def: Time, cobrador: PJ, ajuste = 0) {
    const gk = this.goleiro(def);
    const qa = this.mix(cobrador, PESOS_BOLA_PARADA.penalti);
    const qg = gk ? this.mix(gk, { defesaPenaltis: 0.55, reflexos: 0.35, compostura: 0.1 }) : 20;
    const p = clamp(0.76 * Math.exp((qa - qg) / 80), 0.5, 0.92) + ajuste;
    if (this.rng.chance(p)) {
      atk.estat.noAlvo++;
      this.marcarGol(cobrador, atk, def, null, 'penalti', 0.76);
    } else {
      cobrador.nota -= 0.4;
      if (gk && this.rng.chance(0.75)) {
        atk.estat.noAlvo++;
        gk.nota += 0.7;
        this.ev('defesa', def.lado, gk, cobrador, { xg: 0.76, penalti: true });
        this.trocarPosse(gk, 1, 3, false);
      } else {
        this.ev('fora', atk.lado, cobrador, undefined, { xg: 0.76, penalti: true });
        this.trocarPosse(gk ?? def.emCampo[0], 1, 3, false);
      }
    }
  }

  /** Com um a mais há espaço; perdendo, o time se joga e chega em melhor condição. */
  private situacaoDaChance(atk: Time, def: Time): number {
    const [s, d] = this.noPlacar(atk.lado);
    return (
      P.placar.cria[s][d] *
      P.homemAMenos.criaMenos ** this.falta11(atk) *
      P.homemAMenos.criaMais ** this.falta11(def)
    );
  }

  private xgBase(bx: number, by: number): number {
    const d = 11 - bx;
    // 0.5 central … 3.5 linha lateral
    const lat = Math.abs(by - 3.5);
    const tabela = P.tabelaXg[Math.min(d, P.tabelaXg.length - 1)];
    const idx = lat <= 0.5 ? 0 : lat <= 1.5 ? 1 : 2;
    return tabela[idx];
  }

  private finalizacao(
    c: PJ,
    atk: Time,
    pr: number,
    tipo: 'jogada' | 'primeira' | 'cabeca' | 'arrancada' | 'rebote' | 'falta',
  ) {
    const def = this.times[1 - this.posse];
    const gk = this.goleiro(def);
    if (tipo !== 'falta' && def.colados.has(c.j.id)) pr += MARCACAO.aperto;
    const d = 11 - this.bx;
    let xg = tipo === 'falta' ? P.xgFalta : this.xgBase(this.bx, this.by);
    if (tipo === 'cabeca' || tipo === 'primeira') xg *= 0.65;
    if (tipo === 'arrancada') xg *= 2.2;
    if (tipo === 'rebote') xg *= 1.3;
    if (tipo !== 'falta') xg *= 1 - 0.35 * Math.min(1, pr);
    xg = clamp(
      xg * P.escalaXg * qualidadeDaChance(atk.tatica, def.tatica) * this.situacaoDaChance(atk, def),
      0.01,
      0.7,
    );
    this.arrancada = false;
    this.rebote = false;
    const uc = this.chegadas[atk.lado].at(-1);
    if (uc && this.t - uc.t < 40) uc.chute = true;
    atk.estat.finalizacoes++;
    atk.estat.xg += xg;
    if (this.ultimoPasse && this.ultimoPasse !== c) this.ultimoPasse.nota += 0.12;
    this.avancar(7);

    if (
      tipo !== 'falta' &&
      tipo !== 'arrancada' &&
      this.rng.chance(P.chanceBloqueio * Math.min(1.5, pr + 0.3))
    ) {
      const bloq = this.escolherPerto(def, this.bx, this.by);
      bloq.nota += 0.1;
      this.ev('bloqueio', def.lado, bloq, c, { xg });
      if (this.rng.chance(0.35)) return this.escanteio(atk);
      const [nx, ny] = this.espelho(this.bx, this.by);
      return this.trocarPosse(bloq, nx, ny);
    }

    const qa =
      tipo === 'cabeca'
        ? this.mix(c, { cabeceio: 0.55, impulsao: 0.2, compostura: 0.15, coordenacao: 0.1 })
        : tipo === 'falta'
          ? this.mix(c, { bolasParadas: 0.6, chuteLonge: 0.2, tecnica: 0.2 })
          : d >= 3
            ? this.mix(c, { chuteLonge: 0.55, tecnica: 0.25, compostura: 0.2 })
            : this.mix(c, {
                finalizacao: 0.55,
                compostura: 0.25,
                tecnica: 0.12,
                coordenacao: 0.08,
              });
    // chuta com alguém no pé
    const cola = tipo !== 'falta' && def.colados.has(c.j.id) ? MARCACAO.chute : 0;
    const estilo =
      -cola +
      (tipo === 'cabeca'
        ? c.car.has('cabeceador') || c.car.has('pivo')
          ? P.estilos.finalizacao
          : 0
        : d >= 3
          ? c.car.has('chuteDeLonge')
            ? P.estilos.finalizacao
            : 0
          : c.car.has('oportunista') || c.car.has('chegaNaArea')
            ? P.estilos.finalizacao
            : 0);
    const qg = gk
      ? this.mix(
          gk,
          tipo === 'arrancada'
            ? { umContraUm: 0.5, reflexos: 0.3, saidaGol: 0.15, compostura: 0.05 }
            : d <= 1 && tipo !== 'cabeca'
              ? {
                  reflexos: 0.3,
                  posicionamentoGol: 0.2,
                  tempoReacao: 0.15,
                  alcance: 0.12,
                  umContraUm: 0.18,
                  concentracao: 0.05,
                }
              : {
                  reflexos: 0.3,
                  posicionamentoGol: 0.26,
                  alcance: 0.22,
                  tempoReacao: 0.16,
                  concentracao: 0.06,
                },
        )
      : 10;
    const pGol = clamp(
      xg * P.conversao * Math.exp((qa + estilo - qg) / P.escalaFinalizacao),
      0.004,
      0.92,
    );
    const r = this.rng.next();
    if (r < pGol) {
      atk.estat.noAlvo++;
      const assist =
        tipo !== 'falta' && this.ultimoPasse && this.ultimoPasse !== c ? this.ultimoPasse : null;
      return this.marcarGol(
        c,
        atk,
        def,
        assist,
        tipo === 'cabeca' ? 'cabeca' : tipo === 'falta' ? 'falta' : 'normal',
        xg,
      );
    }
    const pAlvo = clamp(P.baseNoAlvo + (qa - 55) / 220, 0.15, 0.55);
    if (this.rng.chance(pAlvo)) {
      atk.estat.noAlvo++;
      c.nota += 0.06;
      if (gk) gk.nota += 0.22 + xg * 0.8;
      this.ev('defesa', def.lado, gk ?? undefined, c, { xg });
      const s = this.rng.next();
      if (s < 0.2) return this.escanteio(atk);
      if (s < 0.2 + 0.15 * (this.amb?.rebote ?? 1)) {
        this.bx = 11;
        this.by = this.rng.int(2, 5);
        const cands = atk.emCampo.filter((p) => p.vaga.pos !== 'GOL');
        this.portador = this.rng.weighted(
          cands,
          (p) =>
            (this.peso(p, this.bx, this.by) + 0.01) *
            (PRESENCA_AREA[p.vaga.pos] ?? 1) *
            (p.car.has('oportunista') ? 2.5 : 1) *
            (p.car.has('chegaNaArea') ? 1.5 : 1),
        );
        this.ultimoPasse = null;
        this.rebote = true;
        return;
      }
      return this.trocarPosse(gk ?? def.emCampo[0], 1, 3, false);
    }
    c.nota -= 0.04;
    this.ev('fora', atk.lado, c, undefined, { xg });
    this.avancar(10);
    this.trocarPosse(gk ?? def.emCampo[0], 1, 3, false);
  }

  private marcarGol(
    autor: PJ,
    atk: Time,
    def: Time,
    assist: PJ | null,
    tipo: GolPartida['tipo'],
    xg: number,
  ) {
    this.placar[atk.lado]++;
    autor.gols++;
    autor.nota += 1.0;
    if (assist) {
      assist.assist++;
      assist.nota += 0.6;
    }
    const gk = this.goleiro(def);
    if (gk) gk.nota -= 0.25;
    for (const p of def.emCampo) {
      if (['ZAG', 'LD', 'LE', 'VOL'].includes(p.vaga.pos)) p.nota -= 0.08;
    }
    const minuto = Math.min(
      this.tempo === 1 ? 45 + 5 : 90 + 9,
      Math.max(1, Math.ceil(this.t / 60)),
    );
    this.gols.push({
      minuto,
      clubeId: atk.lado === 0 ? this.entrada.mandante.clubeId : this.entrada.visitante.clubeId,
      jogadorId: autor.j.id,
      assistenciaId: assist?.j.id ?? null,
      tipo,
    });
    this.ev('gol', atk.lado, autor, assist ?? undefined, {
      xg,
      ...(tipo === 'penalti' ? { penalti: true } : {}),
    });
    this.avancar(50);
    this.saida(def.lado);
  }

  private verificarLesao(p: PJ) {
    if (p.lesionado) return;
    const risco =
      P.chanceLesaoPorDuelo *
      (p.j.ocultos.propensaoLesao / 50) *
      (p.cond < 60 ? 1.6 : 1) *
      (this.amb?.lesao ?? 1);
    if (this.rng.chance(risco)) {
      p.lesionado = true;
      p.nota -= 0.1;
      const time = this.times[p.lado];
      this.ev('lesao', p.lado, p);
      this.paradas.lesao++;
      if (!this.substituir(time, p)) {
        p.cond = Math.min(p.cond, 25);
      }
    }
  }

  private verificarSubstituicoes() {
    const min = this.t / 60;
    if (this.janelasSub.length === 0 || min < this.janelasSub[0]) return;
    this.janelasSub.shift();
    for (const time of this.times) {
      if (time.lado === this.humano) continue;
      let feitas = 0;
      const cansados = [...time.emCampo]
        .filter((p) => p.vaga.pos !== 'GOL' && p.cond < 72)
        .sort((a, b) => a.cond - b.cond);
      for (const p of cansados) {
        if (feitas >= 2) break;
        if (this.substituir(time, p)) feitas++;
      }
    }
  }

  private reagirAoPlacar() {
    const min = this.t / 60;
    if (this.janelasReacao.length === 0 || min < this.janelasReacao[0]) return;
    const marca = this.janelasReacao.shift()!;
    for (const lado of [0, 1] as const) {
      const r = lado === 0 ? this.entrada.mandante.reage : this.entrada.visitante.reage;
      if (!r || lado === this.humano) continue;
      const saldo = this.placar[lado] - this.placar[1 - lado];
      const t = this.times[lado].tatica;
      let m: Partial<Tatica> | null = null,
        texto = '';
      if (saldo < 0 && saldo > -4) {
        m =
          marca >= 82
            ? { mentalidade: 'ofensiva', pressao: 'alta', ritmo: 'rapido', linha: 'alta' }
            : marca >= 72
              ? { mentalidade: 'ofensiva', pressao: 'alta', ritmo: 'rapido' }
              : { mentalidade: 'ofensiva' };
        texto = marca >= 82 ? 'foi todo para o ataque' : 'se lançou para buscar o empate';
      } else if (saldo === 0 && r.favorito && marca >= 72) {
        m = { mentalidade: 'ofensiva', ritmo: 'rapido' };
        texto = 'quer a vitória e avançou o time';
      } else if (saldo === 0 && r.azarao && marca >= 72) {
        m = { mentalidade: 'defensiva', linha: 'baixa' };
        texto = 'fechou o time para segurar o empate';
      } else if (saldo === 1 && marca >= 82) {
        m = { mentalidade: 'defensiva', linha: 'baixa', ritmo: 'lento' };
        texto = 'recuou para segurar o resultado';
      } else if (saldo >= 2 && marca >= 72) {
        m = { mentalidade: 'equilibrada', pressao: 'baixa', ritmo: 'lento' };
        texto = 'tirou o pé e controla o jogo';
      }
      if (!m || Object.entries(m).every(([k, v]) => t[k as keyof Tatica] === v)) continue;
      this.mudarTatica(lado, m);
      this.aoReagir?.(lado, texto);
    }
  }

  /** O técnico rival também olha o jogo: se um jogador seu está decidindo, manda o melhor marcador colar nele. */
  private rivalColar() {
    if (!this.janelasRival.length || this.t / 60 < this.janelasRival[0]) return;
    this.janelasRival.shift();
    for (const lado of [0, 1] as const) {
      const r = lado === 0 ? this.entrada.mandante.reage : this.entrada.visitante.reage;
      if (!r || lado === this.humano || this.times[lado].colados.size) continue;
      const t = this.times[lado];
      const alvo = this.times[1 - lado].emCampo
        .filter((p) => ['ATA', 'PD', 'PE', 'MEI', 'MC'].includes(p.vaga.pos))
        .sort((a, b) => b.nota - a.nota)[0];
      if (!alvo || alvo.nota < RIVAL.notaMinima || !this.rng.chance(RIVAL.chance)) continue;
      const quem = t.emCampo
        .filter((p) => ['VOL', 'MC', 'ZAG', 'LD', 'LE'].includes(p.vaga.pos))
        .sort(
          (a, b) =>
            this.ef(b, 'marcacao') +
            (b.vaga.pos === 'VOL' ? 8 : 0) -
            this.ef(a, 'marcacao') -
            (a.vaga.pos === 'VOL' ? 8 : 0),
        )[0];
      if (!quem) continue;
      this.ordenar(lado, quem.j.id, { defesa: 'marcar', marca: alvo.j.id });
      this.aoReagir?.(lado, `mandou ${quem.j.apelido} colar em ${alvo.j.apelido}`);
    }
  }

  private substituir(time: Time, sai: PJ, escolhido?: Jogador): boolean {
    if (time.subs >= this.maxSubs || time.banco.length === 0) return false;
    let melhor: Jogador | null = escolhido ?? null;
    let mv = -1;
    if (!escolhido) {
      for (const j of time.banco) {
        if (sai.vaga.pos !== 'GOL' && j.posicao === 'GOL') continue;
        const v = valorNaVaga(j, sai.vaga.pos);
        if (v > mv) {
          mv = v;
          melhor = j;
        }
      }
    }
    if (!melhor) return false;
    time.banco = time.banco.filter((j) => j !== melhor);
    time.subs++;
    const min = Math.floor(this.t / 60);
    const entra = this.criarPJ(melhor, time.lado, sai.vaga, min, false);
    sai.minSaida = min;
    time.emCampo = time.emCampo.map((p) => (p === sai ? entra : p));
    time.todos.push(entra);
    this.atualizarLider(time);
    this.lerOrdens(time);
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
        if (sofreu === 0 && minutos >= 60 && ['GOL', 'ZAG', 'LD', 'LE'].includes(p.vaga.pos))
          nota += 0.4;
        if (minutos < 20) nota = 6 + (nota - 6) * 0.5;
        nota = Math.round(clamp(nota, 3, 10) * 10) / 10;
        participacoes.push({
          jogadorId: p.j.id,
          lado: time.lado,
          titular: p.titular,
          minutos,
          nota,
          gols: p.gols,
          assistencias: p.assist,
          amarelos: p.amarelos,
          vermelho: p.vermelho,
          condicaoFinal: Math.round(p.cond),
          lesionado: p.lesionado,
        });
      }
      time.estat.xg = Math.round(time.estat.xg * 100) / 100;
    }
    return {
      placar: this.placar,
      gols: this.gols,
      estat: [this.times[0].estat, this.times[1].estat],
      participacoes,
      eventos: this.eventos,
    };
  }
}

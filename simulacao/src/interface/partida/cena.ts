/**
 * Cena da partida: transforma os lances do motor em futebol visto de cima. Só visual: quem decide o resultado é o motor.
 *
 * Como funciona: com a bola rolando os 22 jogam por conta própria. Quem tem a bola compara as opções de passe (quem chega antes
 * nela, companheiro ou rival?), o espaço para conduzir e a pressão que sofre; os companheiros procuram espaço em volta do seu lugar
 * na forma do time; quem defende pressiona, cobre, marca por perto e guarda a linha. O motor só impõe os lances que contam:
 * de quem é a posse, a perda da bola, a falta, o chute e o gol; quando um deles se aproxima, o jogo é puxado para lá.
 * Ideias de referência: tiki-tech (segurança do passe pelo tempo de chegada, espaço livre) e "Simple Soccer", de Mat Buckland (pontos de apoio).
 * Medidas em metros: x 0–105 (gol do mandante em 0), y 0–68, z altura.
 */
import type { Clube, EventoPartida, Jogador } from '../../nucleo/entidades/tipos';
import type { Caracteristica } from '../../nucleo/entidades/caracteristicas';
import type { Ordem, Tatica } from '../../nucleo/entidades/tipos';
import { taticaPadrao, type Vaga } from '../../nucleo/tatica/formacoes';
import { efeitoDaOrdem, type EfeitoOrdem } from '../../nucleo/tatica/ordens';
import { type Condicoes, efeitoDasCondicoes } from '../../nucleo/motor-partidas/condicoes';
import { chanceDePrimeira, puxaJogada, valorDaIdeia } from './cabeca';
import { corpoDe, sobraDeFolego, type Corpo } from './corpo';
import { conduta, lugares, type Conduta, type Fase, type Lugar } from '../../nucleo/tatica/manual';
import {
  escolherJogada,
  type Jogada,
  papelDaPosicao,
  type Papel,
  type PassoDoPapel,
  RITMO_JOGADA,
  SEM_BOLA,
} from '../../nucleo/tatica/jogadas';

export const CX = 105,
  CY = 68;
const MEIO = CY / 2;
/** Distância da bola ao centro do botão quando está dominada. */
const PE = 1.6;
export type Lado = 0 | 1;
interface P2 {
  x: number;
  y: number;
}

export interface Agente {
  id: string;
  nome: string;
  lado: Lado;
  vaga: Vaga;
  num: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  vmax: number;
  /** direção do corpo (radianos) */
  olhar: number;
  semente: number;
  /** segundos no chão ou batido no drible; comemoração */
  caido: number;
  vibra: number;
  /** lugar para onde está indo pela forma do time */
  tx: number;
  ty: number;
  parado: boolean;
  /** ordem do lance, acima da forma. `em`: segundos que faltam para chegar; `v`: velocidade fixa */
  alvo: { x: number; y: number; em?: number; v?: number; volta?: boolean } | null;
  /** ponto de apoio escolhido perto do lugar na forma do time, e quando pensar de novo */
  dx: number;
  dy: number;
  repensa: number;
  /** segundos que ainda dura a infiltração nas costas da defesa */
  corrida: number;
  /** lugar na formação (0 = goleiro), o que o manual pede em cada fase e o estilo dele */
  /** qualidades que aparecem no movimento, fôlego atual e as ordens do treinador */
  corpo: Corpo;
  cond: number;
  ordem?: Ordem;
  ef?: EfeitoOrdem;
  /** segundos parado olhando depois de passar; passo falso antes da corrida; drible; olhada por cima do ombro (lado e tempo); atraso de quem foi enganado */
  /** atacante em disparada que ele está acompanhando */
  segue: Agente | null;
  /** papel numa jogada coletiva: para onde vai, quando sai, até quando vale e de que lado a bola estava */
  tarefa: { p: PassoDoPapel; sai: number; ate: number; s: number } | null;
  /** é um dos que formam a última linha agora */
  naLinha: boolean;
  /** giro do corpo (rad/s), empurrão de quem encosta e para onde vira ao soltar a bola */
  vg: number;
  ex: number;
  ey: number;
  mirando: { g: number; t: number } | null;
  pausa: number;
  falso: number;
  ginga: number;
  espia: number;
  espiaLado: number;
  tonto: number;
  camisa: number;
  i: number;
  forma: Record<Fase, Lugar> | null;
  car: readonly Caracteristica[];
}

interface Passo {
  /** a bola rola solta neste passo: os dois times decidem por si */ solto?: boolean;
  t: number;
  ini?: () => void;
  roda?: (dt: number, t: number) => boolean;
  dur?: number;
  fim?: () => void;
}
interface Voo {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  z0: number;
  z1: number;
  alto: number;
  dur: number;
  t: number;
  mu: number;
  viu?: Set<Agente>;
}
interface Opcao {
  m: Agente;
  p: P2;
  v: number;
  alto: number;
  seg: number;
  nota: number;
}

const FINAIS = new Set(['gol', 'defesa', 'fora', 'bloqueio']);
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}
const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const suave = (a: number, b: number, v: number) => {
  const k = limitar((v - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
const mistura = (a: number, b: number, k: number) => a + (b - a) * k;
const dist = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.y - b.y);
/** Atrito da bola rolando (por segundo): sai forte e chega mansa. */
const ATRITO_SECO = 0.3;
/** Segundos que uma bola rasteira solta a `v` m/s leva para andar `d` metros. */
const rolar = (d: number, v: number, a: number) => -Math.log(1 - Math.min(0.93, (a * d) / v)) / a;

export type Som =
  | 'chute'
  | 'passe'
  | 'apito'
  | 'apitoInicio'
  | 'apitoIntervalo'
  | 'apitoFinal'
  | 'gol'
  | 'quase'
  | 'defesa'
  | 'trave';

const PADRAO = taticaPadrao();

export class Cena {
  agentes: Agente[] = [];
  bola = { x: CX / 2, y: MEIO, z: 0, giro: 0 };
  dono: Agente | null = null;
  /** Quem vai receber o passe que está no ar (para a tela mostrar o nome). */
  recebe: Agente | null = null;
  posse: Lado = 0;
  t = 0;
  corte = 0;
  rede = 0;
  cartao: { x: number; y: number; cor: string; t: number } | null = null;
  /** perigo 0–1: volume da torcida */
  perigo = 0;
  /** Canto escolhido pelo gestor no pênalti, visto de quem bate. */
  cantoPenalti: 'esq' | 'meio' | 'dir' | null = null;
  aoSom: (s: Som) => void = () => {};
  private fila: Passo[] = [];
  /** Quanto a grama segura a bola: molhada corre mais, encharcada prende. */
  private atrito = ATRITO_SECO;
  /** Chuva e estado do gramado, para a tela desenhar. */
  ambiente: Condicoes | null = null;
  porCondicoes(c: Condicoes | undefined) {
    this.ambiente = c ?? null;
    this.atrito = ATRITO_SECO * (c ? efeitoDasCondicoes(c).atrito : 1);
  }
  private voo: Voo | null = null;
  /** Bola solta que terminou o voo ainda no alto: cai, quica e rola até parar. Nunca fica suspensa. */
  private queda: { vx: number; vy: number; vz: number; dentro: boolean } | null = null;
  private parada = 0;
  /** defensor pego lá na frente → companheiro do meio que cobre o lugar dele até a posse mudar */
  private cobertura = new Map<Agente, Agente>();
  private foco = { x: CX / 2, y: MEIO };
  private ataque: [number, number] = [0.5, 0.5];
  private pressiona: Agente | null = null;
  private relogio = 0;
  private contador = 0;
  private numeros: [number, number] = [12, 12];
  private controle = 0;
  private calma = 0;
  private pensa = 0;
  private veioDe: Agente | null = null;
  private rumo = 0;
  private rumoA: P2 | null = null;
  private chamado: Agente | null = null;

  private tatica: ((() => Tatica) | undefined)[];
  private lida: (Tatica | null)[] = [null, null];
  private conduta: [Conduta, Conduta] = [conduta(taticaPadrao()), conduta(taticaPadrao())];
  /** segundos desde a última troca de posse, e para onde o próximo lance importante vai */
  private apoiam = new Map<Agente, P2>();
  private toques = 0;
  private terceiro: Agente | null = null;
  private desdePerda = 9;
  private destino: { quem: Agente | null; p: P2 } | null = null;

  /** Fôlego de cada um agora; quem assiste liga isto ao motor. */
  folego: ((id: string) => number | undefined) | null = null;
  /** Nome da jogada que acabou de começar, para a tela mostrar por um instante. */
  sinal: { quem: Agente; texto: string; t: number } | null = null;
  private avisar(quem: Agente, texto: string) {
    if (!this.sinal || this.sinal.t < 0.4) this.sinal = { quem, texto, t: 1.5 };
  }
  /** jogada coletiva em curso e quantos segundos faltam para tentar outra */
  jogada: { j: Jogada; ate: number; recebe: Agente | null; lado: Lado } | null = null;
  private folgaJogada = 1;
  contagem: Record<string, number> = {};
  /** Quem acabou de perder a bola: é o primeiro a tentar tomá-la de volta (reação à perda). */
  private perdeu: Agente | null = null;
  /** Já sabe o que fazer antes de dominar; quem tocou e passou para receber de volta. */
  private pronto = false;
  private tabela: { quem: Agente; ate: number } | null = null;
  private bolaLonga = 0;
  private passoLinha: [number, number] = [0, 0];
  private sobe: [number, number] = [0, 0];
  private respiro = 0;

  constructor(
    times: {
      clube: Clube;
      jogadores: { jogador: Jogador; vaga: Vaga; i?: number }[];
      tatica?: () => Tatica;
    }[],
  ) {
    this.tatica = times.map((t) => t.tatica ?? (() => PADRAO));
    times.forEach((t, lado) =>
      t.jogadores.forEach(({ jogador, vaga, i: lugarNaFormacao }, i) =>
        this.agentes.push(this.criar(jogador, lado as Lado, vaga, i + 1, lugarNaFormacao ?? i)),
      ),
    );
    this.lerTaticas();
    this.numerar();
    this.saida(0);
  }

  private criar(j: Jogador, lado: Lado, vaga: Vaga, num: number, i: number): Agente {
    return {
      id: j.id,
      nome: j.apelido,
      lado,
      vaga,
      num,
      x: CX / 2,
      y: MEIO,
      vx: 0,
      vy: 0,
      vmax: corpoDe(j).pico,
      corpo: corpoDe(j),
      cond: j.condicao,
      segue: null,
      tarefa: null,
      naLinha: false,
      vg: 0,
      ex: 0,
      ey: 0,
      mirando: null,
      pausa: 0,
      falso: 0,
      ginga: 0,
      espia: 0,
      espiaLado: 1,
      tonto: 0,
      olhar: lado === 0 ? 0 : Math.PI,
      semente: hash(j.id + j.nome),
      caido: 0,
      vibra: 0,
      tx: CX / 2,
      ty: MEIO,
      parado: true,
      alvo: null,
      dx: 0,
      dy: 0,
      repensa: 0,
      corrida: 0,
      i,
      car: j.caracteristicas,
      forma: null,
      camisa: j.numero ?? 0,
    };
  }

  /** Número da camisa: o de verdade quando se sabe; sem ele, ou repetido, o primeiro livre a partir da posição. */
  private numerar() {
    for (const l of [0, 1] as const) {
      const usados = new Set<number>(),
        meus = this.agentes.filter((a) => a.lado === l);
      for (const a of meus)
        if (a.camisa > 0 && !usados.has(a.camisa)) {
          a.num = a.camisa;
          usados.add(a.camisa);
        } else a.camisa = 0;
      for (const a of meus)
        if (!a.camisa) {
          let n = a.num;
          while (usados.has(n)) n = n >= 11 ? n + 1 : 12;
          a.num = a.camisa = n;
          usados.add(n);
        }
    }
  }

  agente(id?: string): Agente | null {
    return this.agentes.find((a) => a.id === id) ?? null;
  }
  private goleiro(lado: Lado): Agente | null {
    return this.agentes.find((a) => a.lado === lado && a.vaga.pos === 'GOL') ?? null;
  }
  private golX(ataque: Lado): number {
    return ataque === 0 ? CX : 0;
  }
  private sorte(s: string): number {
    return hash(`${s}${++this.contador}`);
  }
  get ocupada(): boolean {
    return this.fila.length > 0 && !this.fundo;
  }
  private fundo = false;
  /** Bola que saiu do campo só volta por lateral, escanteio ou tiro de meta: ninguém vai buscá-la lá fora e segue jogando. */
  private saiu(): boolean {
    const b = this.bola;
    return (
      !this.dono &&
      !this.voo &&
      !this.parada &&
      (b.x < -0.2 || b.x > CX + 0.2 || b.y < -0.2 || b.y > CY + 0.2)
    );
  }
  private repor(lado: Lado) {
    const b = this.bola,
      fundo = b.x < -0.2 || b.x > CX + 0.2,
      ataca = fundo && b.x > CX / 2 === this.golX(lado) > 0;
    this.recebe = null;
    this.queda = null;
    for (const a of this.agentes) a.alvo = null;
    if (ataca) {
      this.arrumarEscanteio(lado);
      return;
    }
    if (fundo) {
      const gk = this.goleiro(lado);
      if (!gk) return;
      const gx = lado === 0 ? 0 : CX,
        dir = lado === 0 ? 1 : -1;
      this.espera(0.6, () => {
        this.bola = { x: gx + dir * 5.5, y: MEIO + (b.y > MEIO ? 5 : -5), z: 0, giro: 0 };
        this.trocarPosse(lado);
      });
      this.fila.push(this.irAte(gk, 2.4), { t: 0, dur: 0.7 });
      return;
    }
    const borda = b.y < MEIO ? 0.3 : CY - 0.3;
    this.agora(() => {
      this.bola.y = borda;
      this.bola.x = limitar(this.bola.x, 1, CX - 1);
      this.bola.z = 0;
      this.trocarPosse(lado);
    });
    this.fila.push(
      {
        t: 0,
        roda: (_dt, t) => {
          const r = this.maisPerto(this.bola, lado, true);
          if (!r) return true;
          r.alvo = { x: this.bola.x, y: this.bola.y, v: 5.5 };
          if (dist(r, this.bola) < 1.4 || t > 5) {
            this.tomar(r);
            this.parada = 1;
            return true;
          }
          return false;
        },
      },
      { t: 0, dur: 0.5 },
    );
  }
  seguir(lado: Lado) {
    if (this.fila.length) return;
    if (this.saiu()) {
      this.fundo = false;
      this.repor(lado);
      return;
    }
    this.fundo = true;
    this.rumoA = this.destino?.p ?? null;
    this.chamado = this.destino?.quem ?? null;
    this.jogar(
      lado !== this.posse &&
        this.desdePerda < Math.max(3, 9 + this.semPressa + this.devePosse()) &&
        !this.destino
        ? this.posse
        : lado,
      1.6,
    );
  }
  /** Parte da posse que o mandante tem no jogo (0 a 1): o que se vê em campo acompanha a estatística. */
  posseAlvo: number | null = null;
  private tempoPosse: [number, number] = [0, 0];
  private devePosse(): number {
    const t = this.tempoPosse[0] + this.tempoPosse[1];
    if (this.posseAlvo === null || t < 20) return 0;
    return limitar(
      (this.posseAlvo - this.tempoPosse[0] / t) * (this.posse === 0 ? 1 : -1) * 90,
      -7,
      12,
    );
  }
  private semPressa = 3;
  /** O próximo lance importante já é conhecido: o jogo vai caminhando para lá. */
  private urgencia = 1;
  private destinoDe: Lado = 0;
  encaminhar(e: EventoPartida | null, urgencia = 1) {
    this.urgencia = urgencia;
    const contra = e && (e.tipo === 'defesa' || e.tipo === 'bloqueio');
    if (e) this.destinoDe = (contra || e.tipo === 'falta' ? 1 - e.lado : e.lado) as Lado;
    this.destino = e
      ? { quem: this.agente(contra ? e.outroId : e.jogadorId), p: this.ponto(e) }
      : null;
  }

  private ponto(e: P2): P2 {
    return {
      x: limitar(((e.x + 0.5 + (this.sorte('x') - 0.5) * 0.6) / 12) * CX, 3, CX - 3),
      y: limitar(((e.y + 0.5 + (this.sorte('y') - 0.5) * 0.6) / 8) * CY, 2.5, CY - 2.5),
    };
  }

  // ------------------------------------------------------------ forma do time
  /** Altura da última linha do time `lado` com a bola a `b` metros do gol dele: linha alta, postura e pressão mudam isso. */
  private linhaDefesa(b: number, lado: Lado): number {
    const h = this.conduta[lado].altura;
    return limitar(0.55 * b + 1.6 + h * limitar(b / 45, 0.15, 1), 7.5, 47 + h * 0.5);
  }

  /** Relê as táticas: o treinador pode mudar tudo no meio do jogo. */
  private lerTaticas() {
    for (const l of [0, 1] as const) {
      const t = this.tatica[l]?.();
      if (!t || t === this.lida[l]) continue;
      this.lida[l] = t;
      this.conduta[l] = conduta(t);
      for (const a of this.agentes)
        if (a.lado === l) {
          a.ordem = t.ordens?.[a.id];
          a.ef = efeitoDaOrdem(a.ordem);
          if (a.i > 0) a.forma = lugares(t, a.i, a.car, this.conduta[l]);
        }
    }
  }

  private lugar(a: Agente, f: P2 = this.foco): P2 {
    const meu = a.lado === 0,
      bx = meu ? f.x : CX - f.x,
      by = meu ? f.y : CY - f.y,
      c = this.conduta[a.lado];
    const volta = (x: number, y: number): P2 => (meu ? { x, y } : { x: CX - x, y: CY - y });
    const k = this.ataque[a.lado];
    if (!a.forma) {
      const d = Math.hypot(bx, by - MEIO) || 1,
        sai = limitar(
          (d < 32 ? d * 0.15 : 4.8 + (d - 32) * (a.lado === this.posse ? 0.8 : 0.66)) +
            c.altura * 0.3 * k +
            (c.pressionam > 1 && d > 60 ? 2 : 0) +
            (d > 40 ? (a.corpo.leitura - 0.5) * 5 : 0),
          1.2,
          a.lado === this.posse ? 32 : 26,
        ); // joga adiantado com a bola longe e volta para a linha quando ela chega
      return volta((bx / d) * sai, MEIO + ((by - MEIO) / d) * sai);
    }
    // sem a bola: bloco compacto que anda junto para o lado dela
    const D = a.forma.defesa,
      dl = this.linhaDefesa(bx, a.lado) + this.passoLinha[a.lado],
      dc = limitar(0.32 * bx + 11, 17, 33) * c.comprimento;
    let dx = dl + D.f * dc + (a.ef?.xDefesa ?? 0) * 6;
    if (D.f > 0.3)
      dx = Math.min(
        dx,
        D.f > 0.7
          ? Math.max(bx + 7, dl + D.f * 27)
          : Math.max(bx - 4, dl + mistura(D.f * 14, D.f * 10, suave(24, 46, bx))),
      ); // o meio-campo volta para trás da linha da bola
    if (D.f > 0.7)
      dx = Math.max(
        dx,
        mistura(30, 46, limitar((D.f - 0.7) / 0.28, 0, 1)) +
          c.altura * 0.4 -
          (a.ef?.xDefesa ? 4 : 0) -
          (bx > 60 ? 99 : 0),
      ); // um ou dois ficam adiantados: prendem zagueiro e dão saída
    const fy = (D.y - 3.5) / 3.5,
      dy =
        D.f < 0.1
          ? MEIO + fy * mistura(18, 20.5, limitar(bx / 50, 0, 1)) + (by - MEIO) * 0.27
          : MEIO + fy * mistura(19.5, 24, limitar(bx / 60, 0, 1)) + (by - MEIO) * 0.84,
      /* a última linha desliza pouco: o lateral do lado oposto fica do outro lado do gol (partida real) */ kk =
        a.lado !== this.posse && D.f < 0.1 ? k ** 2 : k; // quem é da última linha volta primeiro

    // com a bola: saída, criação e ataque são desenhos diferentes, e um vira o outro conforme o time avança
    const S = a.forma.saida,
      C = a.forma.criacao,
      A = a.forma.ataque,
      w1 = suave(26, 46, bx),
      w2 = suave(58, 76, bx);
    const af = mistura(mistura(S.f, C.f, w1), A.f, w2) ** mistura(0.72, 0.9, w1),
      gy = (mistura(mistura(S.y, C.y, w1), A.y, w2) - 3.5) / 3.5,
      lado = Math.sign(gy) || 1;
    const outro = (1 - a.lado) as Lado,
      al = limitar(0.5 * bx + 12 + c.altura * 0.5, 15, 56),
      rival = CX - this.linhaDefesa(CX - bx, outro) - 0.8,
      frente = limitar(Math.max(rival, bx + 6), al + 38, CX - 7);
    let ax = al + af * (frente - al),
      ay = MEIO + limitar(gy * 38 * c.largura, -31.5, 31.5) + (by - MEIO) * 0.1;
    const aberto = Math.abs(gy) > 0.55,
      mesmoLado = (by - MEIO) * gy > 0 && Math.abs(by - MEIO) > 8,
      lateral = a.vaga.pos === 'LD' || a.vaga.pos === 'LE';
    if (lateral && mesmoLado && bx > 52 && c.subida >= 0.9) {
      ax = limitar(bx - 6 + (c.subida - 1) * 16, ax, al + 34);
      ay = MEIO + lado * 27;
    } // apoio por trás; ultrapassar é jogada combinada
    else if (lateral && !mesmoLado && bx > 50 && Math.abs(by - MEIO) > 8 && af < 0.85)
      ay = MEIO + gy * 23; // o lateral do outro lado fecha para segurar o contra-ataque
    else if (
      aberto &&
      !lateral &&
      mesmoLado &&
      bx > 48 &&
      this.jogada?.lado === a.lado &&
      this.jogada.j.id === 'ultrapassagem' &&
      this.agentes.some(
        (o) =>
          o.lado === a.lado &&
          o !== a &&
          (o.vaga.pos === 'LD' || o.vaga.pos === 'LE') &&
          (o.vaga.y - 3.5) * gy > 0,
      )
    )
      ay = MEIO + lado * 21; // o ponta vem por dentro e abre o corredor
    if (bx > 78 && Math.abs(by - MEIO) > 13 && af > 0.5 && !(aberto && mesmoLado)) {
      const ordem = this.agentes
          .filter(
            (o) =>
              o.lado === a.lado &&
              o.forma &&
              o.forma.ataque.f > 0.5 &&
              !(
                Math.abs(o.forma.ataque.y - 3.5) > 1.9 && (by - MEIO) * (o.forma.ataque.y - 3.5) > 0
              ),
          )
          .sort((p, q) => q.forma!.ataque.f - p.forma!.ataque.f || p.num - q.num)
          .indexOf(a),
        s = Math.sign(by - MEIO);
      const area = [
        [94, 0],
        [99, s * 3.5],
        [97, -s * 6],
        [86, s * 3],
        [84, -s * 9],
      ][ordem];
      if (area && ordem < c.naArea) {
        ax = area[0];
        ay = MEIO + area[1];
      } else if (ordem >= c.naArea) ax = Math.min(ax, 80);
    }
    if (a.ef) {
      ax += (a.ef.x ?? 0) * 7;
      if (a.ef.lado)
        ay =
          a.ef.lado > 0
            ? MEIO + lado * Math.max(29, Math.abs(ay - MEIO))
            : MEIO + (ay - MEIO) * 0.4;
    }
    if (ax > rival && ax > bx) ax = Math.max(rival, bx);
    return volta(limitar(mistura(dx, ax, kk), 2, CX - 4), limitar(mistura(dy, ay, kk), 2, CY - 2));
  }

  /** Cinco vezes por segundo o time se reorganiza: um pressiona, um cobre, os outros guardam a linha e marcam por perto. */
  private organizar() {
    this.lerTaticas();
    const defende = (1 - this.posse) as Lado,
      golDef = defende === 0 ? 0 : CX,
      fora = this.agentes.filter((a) => a.lado === defende && a.vaga.pos !== 'GOL' && a.caido <= 0);
    const onde: P2 = this.voo && this.recebe ? { x: this.voo.x1, y: this.voo.y1 } : this.bola;
    // quem vai na bola: o mais perto, com preferência para quem já está entre ela e o gol, e conforme a ordem de caçar ou guardar
    const gol0: P2 = { x: golDef, y: MEIO },
      custo = new Map(
        fora.map((a) => [
          a,
          dist(a, onde) +
            (dist(a, gol0) > dist(onde, gol0) + 1 ? 7 : 0) -
            ((a.ef?.pressao ?? 1) - 1) * 9 +
            (a.ordem?.defesa === 'marcar' && a.ordem.marca !== this.dono?.id ? 6 : 0) -
            (a === this.perdeu && this.desdePerda < 2.5 + this.conduta[defende].recupera * 0.4
              ? 5
              : 0) +
            ((a.forma?.defesa.f ?? 1) < 0.1 && Math.abs(onde.x - golDef) > 24 ? 4.5 : 0),
        ]),
      ); // zagueiro só sai da linha se ninguém do meio chega
    const perto = [...fora].sort((a, b) => custo.get(a)! - custo.get(b)!);
    if (
      !this.pressiona ||
      !fora.includes(this.pressiona) ||
      (perto[0] && custo.get(perto[0])! < custo.get(this.pressiona)! - 2.5)
    )
      this.pressiona = perto[0] ?? null;
    const gatilho = this.sobe[defende] > 0 || Math.min(onde.y, CY - onde.y) < 6; // passe para trás ou bola espremida na lateral: hora de apertar
    let cd = this.conduta[defende];
    if (cd.pressionam > 1) {
      const gas = fora.reduce((s, a) => s + a.cond, 0) / (fora.length || 1);
      if (gas < 66)
        cd = {
          ...cd,
          comeca: mistura(68, cd.comeca, limitar((gas - 52) / 14, 0, 1)),
          pressionam: gas < 57 ? 1 : cd.pressionam,
        };
    } // ninguém aperta lá em cima os 90 minutos
    const reage = this.desdePerda < cd.recupera,
      longe = Math.abs(this.bola.x - golDef) > cd.comeca && !reage;
    // pressão alta manda dois ou três; logo depois de perder a bola, quem está perto aperta para retomar
    const ajudam = new Set(
      perto
        .filter((a) => a !== this.pressiona && dist(a, onde) < (reage ? 15 : 13))
        .slice(0, cd.pressionam - 1 + (reage || gatilho ? 1 : 0)),
    );
    const cobre = perto.find((a) => a !== this.pressiona && !ajudam.has(a)) ?? null;
    const bolaDef = Math.abs(this.bola.x - golDef),
      livres = new Set(
        this.agentes.filter(
          (o) => o.lado === this.posse && o.vaga.pos !== 'GOL' && o !== this.dono,
        ),
      );
    const d = Math.hypot(golDef - onde.x, MEIO - onde.y) || 1,
      ux = (golDef - onde.x) / d,
      uy = (MEIO - onde.y) / d;
    // linha que sobe no passe para trás e recua quando alguém levanta a cabeça com espaço
    const cabeca =
      this.dono &&
      this.dono.vaga.pos !== 'GOL' &&
      this.controle > 0.5 &&
      this.pressao(this.dono) > 6 &&
      bolaDef < 75
        ? -1.8
        : 0;
    const zaga = fora.filter((a) => (a.forma?.defesa.f ?? 1) < 0.1),
      alvoLinha = (this.sobe[defende] > 0 ? 2.4 : 0) + cabeca;
    this.passoLinha[defende] += (alvoLinha - this.passoLinha[defende]) * 0.3;
    this.passoLinha[this.posse] *= 0.7;
    const base = zaga.length ? zaga.reduce((s, a) => s + this.lugar(a).x, 0) / zaga.length : 0,
      vd =
        this.dono && !this.voo ? { x: this.dono.vx * 0.5, y: this.dono.vy * 0.5 } : { x: 0, y: 0 };
    // quem dispara nas costas leva alguém junto: o defensor que lê melhor e está mais perto
    for (const a of this.agentes) {
      a.segue = null;
      a.naLinha = zaga.includes(a);
    }
    // perigo primeiro: cada atacante perto do gol tem um defensor só dele, o mais bem colocado, sempre do lado do gol
    const marca = new Map<Agente, Agente>();
    if (bolaDef < 48)
      for (const o of [...livres]
        .filter(
          (h) => Math.abs(h.x - golDef) < Math.min(26, bolaDef + 12) && Math.abs(h.y - MEIO) < 17,
        )
        .sort((p, q) => dist(p, gol0) - dist(q, gol0))) {
        const m = fora
          .filter(
            (a) =>
              a !== this.pressiona &&
              !ajudam.has(a) &&
              !marca.has(a) &&
              a.ordem?.defesa !== 'marcar',
          )
          .map((a) => ({
            a,
            c:
              dist(a, o) +
              ((a.forma?.defesa.f ?? 1) < 0.1 ? 0 : 3) -
              (this.colados.get(a) === o ? 4 : 0),
          }))
          .sort((p, q) => p.c - q.c)[0]?.a;
        if (m && dist(m, o) < 20) {
          marca.set(m, o);
          livres.delete(o);
        }
      }
    // dois defensores não se cruzam para trocar de homem: cada um fica com o do seu lado
    const pares = [...marca.keys()];
    for (let i = 0; i < pares.length; i++)
      for (let k = i + 1; k < pares.length; k++) {
        const a = pares[i],
          b = pares[k],
          p = marca.get(a)!,
          q = marca.get(b)!;
        if (
          (a.y - b.y) * (p.y - q.y) < 0 &&
          dist(a, q) + dist(b, p) < dist(a, p) + dist(b, q) + 5
        ) {
          marca.set(a, q);
          marca.set(b, p);
        }
      }
    const troca = this.cobrirVagas(zaga, fora, ajudam, defende);
    for (const [foi, fica] of troca) {
      foi.naLinha = false;
      fica.naLinha = true;
    }
    for (const o of this.agentes)
      if (o.lado === this.posse && this.emPique(o) && o.falso <= 0 && Math.abs(o.x - golDef) < 62) {
        const m = fora
          .filter((a) => a !== this.pressiona && !a.segue && (a.forma?.defesa.f ?? 1) < 0.62)
          .sort((a, b) => dist(a, o) - 3 * a.corpo.leitura - dist(b, o) + 3 * b.corpo.leitura)[0];
        if (m && dist(m, o) < 19) m.segue = o;
      }
    // zagueiro não recua sozinho: segura e retarda até o lateral chegar, a não ser com a bola já em cima da área ou alguém disparando
    const linha = this.agentes.filter(
        (a) => a.naLinha && a.lado === defende && a !== this.pressiona,
      ),
      media = linha.length ? linha.reduce((s, a) => s + a.x, 0) / linha.length : base,
      paraTras = defende === 0 ? -1 : 1,
      segura = 0.6 * suave(22, 42, bolaDef);
    this.coreografar();
    if (!this.jogada) this.chamarCorrida();
    const tri = this.triangular();
    this.apoiam = tri;
    const ca = this.conduta[this.posse];
    for (const a of this.agentes) {
      const l = this.lugar(troca.get(a) ?? [...troca].find(([, f]) => f === a)?.[0] ?? a);
      if (a.lado === defende && a.vaga.pos !== 'GOL') {
        const db = dist(a, onde);
        if (longe && a === this.pressiona) {
          const q = cd.comeca < 60 ? 14 : 11;
          l.x = mistura(l.x, onde.x + ux * q, 0.45);
          l.y = mistura(l.y, onde.y + uy * q, 0.45);
        } // espera no próprio campo, só fecha o caminho
        else if (!longe && a === this.pressiona && db < 26) {
          // contenção: chega rápido, freia perto, fica entre a bola e o gol e tapa o passe mais perigoso
          const r = (bolaDef < 40 ? 1.7 : 2.2) * cd.aperto * (1.2 - 0.35 * a.corpo.marcacao),
            tarde = dist(a, gol0) > dist(onde, gol0) - 0.5,
            s = this.sombra(onde, a.lado);
          l.x = onde.x + vd.x + ux * (tarde ? r + 2.6 : r);
          l.y = onde.y + vd.y + uy * r + s * (0.5 + 0.8 * a.corpo.leitura);
        } else if (!longe && ajudam.has(a)) {
          const g = Math.atan2(a.y - onde.y, a.x - onde.x);
          l.x = onde.x + Math.cos(g) * 3.4;
          l.y = onde.y + Math.sin(g) * 3.4;
        } else if (marca.has(a)) {
          const h = marca.get(a)!,
            g = dist(h, gol0) || 1,
            k = 0.88;
          l.x = mistura(l.x, h.x + h.vx * 0.35 + ((golDef - h.x) / g) * 1.7, k);
          l.y = mistura(l.y, h.y + h.vy * 0.35 + ((MEIO - h.y) / g) * 1.7, k);
        } else if (a === cobre && db < 18 && bolaDef < 70) {
          // cobertura: mais perto no meio, junto do gol e contra quem dribla bem; mais longe nos lados (Costa, Garganta et al., 2009)
          const perigoso = suave(45, 18, bolaDef) * (1 - Math.min(1, Math.abs(onde.y - MEIO) / 26)),
            vence =
              this.dono && this.pressiona
                ? this.dono.corpo.drible - this.pressiona.corpo.marcacao
                : 0,
            q = limitar(8.5 - 3 * perigoso - 4 * vence, 4.2, 10.5);
          l.x = mistura(l.x, onde.x + ux * q, 0.7);
          l.y = mistura(l.y, onde.y + uy * q, 0.7);
        } else if (bolaDef < 45 && ((a.forma?.defesa.f ?? 0) < 0.42 || bolaDef > 26)) {
          let m: Agente | null = null,
            dm = 8.5;
          for (const o of livres) {
            const q = Math.hypot(o.x - l.x, o.y - l.y);
            if (q < dm) {
              dm = q;
              m = o;
            }
          }
          const seu = a.ordem?.defesa === 'marcar' ? this.agente(a.ordem.marca) : null;
          if (seu) m = null;
          if (m) {
            livres.delete(m);
            const g = Math.hypot(golDef - m.x, MEIO - m.y) || 1;
            l.x = mistura(l.x, m.x + ((golDef - m.x) / g) * 1.8, 0.65);
            l.y = mistura(l.y, m.y + ((MEIO - m.y) / g) * 1.8, 0.65);
          }
        }
        // marcação individual: vai atrás do homem dele, sempre pelo lado do gol
        if (a.ordem?.defesa === 'marcar' && a !== this.pressiona) {
          const h = this.agente(a.ordem.marca);
          if (h && h.lado !== a.lado && Math.abs(h.x - golDef) < 68) {
            const g = dist(h, gol0) || 1,
              k = 0.8;
            l.x = mistura(l.x, h.x + h.vx * 0.3 + ((golDef - h.x) / g) * 1.9, k);
            l.y = mistura(l.y, h.y + h.vy * 0.3 + ((MEIO - h.y) / g) * 1.9, k);
          }
        }
        if (a.segue) {
          const h = a.segue,
            g = dist(h, gol0) || 1;
          l.x = h.x + h.vx * 0.55 + ((golDef - h.x) / g) * 2.2;
          l.y = h.y + h.vy * 0.4 + ((MEIO - h.y) / g) * 1.6;
        }
        // a última linha anda como uma linha: quem tem bom posicionamento sai menos dela
        if (
          a.naLinha &&
          !a.segue &&
          !marca.has(a) &&
          a !== this.pressiona &&
          !ajudam.has(a) &&
          a.ordem?.defesa !== 'marcar'
        ) {
          const solta = 0.9 + 2.2 * (1 - a.corpo.posicao),
            espera =
              (a.x - media) * paraTras > -0.5 && (base - media) * paraTras > 0
                ? segura * (0.6 + 0.5 * a.corpo.posicao)
                : 0,
            b0 = base + (media - base) * espera;
          l.x = limitar(l.x, b0 - solta, b0 + solta);
        }
      } else if (a.lado === this.posse && a.vaga.pos !== 'GOL' && a !== this.dono) {
        const dir = a.lado === 0 ? 1 : -1,
          vai = this.destinoDaTarefa(a);
        if (vai) {
          l.x = mistura(l.x, vai.x, 0.94);
          l.y = mistura(l.y, vai.y, 0.94);
        } else if (a.corrida > 0) {
          // corrida nas costas: passo falso para perto da bola, depois arranca; se chegar na linha antes do passe, corre em arco para não ficar impedido
          const lim = this.impedimento(a.lado),
            resta = (lim - a.x) * dir,
            vem = this.recebe === a;
          if (a.falso > 0) {
            l.x = mistura(a.x, this.bola.x, 0.25);
            l.y = mistura(a.y, this.bola.y, 0.25);
          } else if (!vem && resta < 1.2) {
            l.x = lim - dir * 0.4;
            l.y = a.y + (Math.abs(a.vy) > 0.4 ? Math.sign(a.vy) : a.y > MEIO ? -1 : 1) * 9;
          } else {
            l.x = a.x + dir * 10;
            l.y = mistura(a.y, MEIO, 0.12);
          }
        } else {
          if (a === this.chamado && this.rumoA) {
            l.x = mistura(l.x, this.rumoA.x, 0.7);
            l.y = mistura(l.y, this.rumoA.y, 0.7);
            const lim = this.impedimento(a.lado);
            if ((l.x - lim) * dir > 0) l.x = lim;
          }
          if ((a.repensa -= 0.2) <= 0) this.apoiar(a, l);
          l.x += a.dx;
          l.y += a.dy;
          const p = tri.get(a);
          if (p) {
            const k = Math.min(0.9, 0.58 * ca.triangulo);
            l.x = mistura(l.x, p.x, k);
            l.y = mistura(
              l.y,
              p.y,
              Math.abs(l.y - MEIO) > 21 && Math.abs(p.y - MEIO) < Math.abs(l.y - MEIO)
                ? k * 0.5
                : k,
            );
          } // quem dá largura não larga a linha para tabelar
          // jogo direto: com a bola no alto, quem está perto da queda chega para brigar pela sobra
          else if (
            ca.sobra &&
            this.voo &&
            this.voo.alto > 1.5 &&
            Math.hypot(a.x - this.voo.x1, a.y - this.voo.y1) < 20 &&
            (a.forma?.defesa.f ?? 0) > 0.3
          ) {
            l.x = mistura(l.x, this.voo.x1 - dir * 5, 0.6);
            l.y = mistura(l.y, this.voo.y1, 0.6);
          }
        }
      }
      if (a.lado === defende) {
        if (!marca.has(a))
          this.semBola(a, l, { onde, ux, uy, golDef, bolaDef, longe, cd, livres, ajudam });
      } else if (a !== this.dono) {
        this.balanco(a, l);
        this.guardar(a, l);
      }
      a.tx = limitar(l.x, 0.5, CX - 0.5);
      a.ty = limitar(l.y, 1, CY - 1);
    }
    this.colados = marca;
    this.espalhar(defende, ajudam);
  }
  private colados = new Map<Agente, Agente>();

  private impedimento(lado: Lado): number {
    const dir = lado === 0 ? 1 : -1,
      xs = this.agentes
        .filter((o) => o.lado !== lado)
        .map((o) => o.x * dir)
        .sort((a, b) => b - a);
    return Math.max(xs[1] ?? 0, this.bola.x * dir, (CX / 2) * dir) * dir;
  }

  /**
   * Triângulos em volta de quem tem a bola: um apoio à frente por dentro, um por fora e um atrás. Os companheiros mais próximos
   * de cada ponta vão se oferecer ali; a última linha fica. Quanto mais o modo de jogo pede toque de bola, mais perto eles chegam.
   */
  private vertices: (P2 | null)[] = [null, null, null];
  /** Quem forma o triângulo com o dono da bola agora: a tela desenha isto. */
  apoios(): Agente[] {
    return this.dono
      ? [...this.apoiam.keys()].filter((a) => a.lado === this.dono!.lado && a !== this.dono)
      : [];
  }
  private triangular(): Map<Agente, P2> {
    const r = new Map<Agente, P2>(),
      quem = this.dono ?? this.recebe;
    if (!quem || this.parada) return r;
    const d = {
      lado: quem.lado,
      x: this.dono || !this.voo ? quem.x : this.voo.x1,
      y: this.dono || !this.voo ? quem.y : this.voo.y1,
    }; // com a bola viajando, já se armam em volta de quem vai receber
    const c = this.conduta[d.lado],
      dir = d.lado === 0 ? 1 : -1,
      dentro = d.y < MEIO ? 1 : -1,
      borda = Math.min(d.y, CY - d.y),
      g = 11.5 - Math.min(2.5, c.triangulo * 1.4),
      lim = this.impedimento(d.lado);
    const pontas = [
      { x: d.x + dir * g * 0.75, y: d.y + dentro * g * 0.75 },
      borda < 9
        ? { x: d.x + dir * g * 1.15, y: d.y + dentro * 1.5 }
        : { x: d.x + dir * g * 0.6, y: d.y - dentro * g * 0.85 },
      { x: d.x - dir * g * 0.8, y: d.y + dentro * g * 0.55 },
    ];
    const livres = this.agentes.filter(
        (o) =>
          o.lado === d.lado &&
          o !== quem &&
          o.forma &&
          o.corrida <= 0 &&
          (!o.tarefa || (c.triangulo > 1 && !o.tarefa.p.pique)) &&
          o.caido <= 0 &&
          dist(o, d) < (c.triangulo > 1 ? 28 : 24),
      ),
      rivais = this.agentes.filter((o) => o.lado !== d.lado && o.vaga.pos !== 'GOL');
    pontas.forEach((p0, i) => {
      // cada vértice procura o ângulo em que a linha de passe fica aberta, sem largar o desenho do triângulo
      const ang = Math.atan2(p0.y - d.y, p0.x - d.x),
        raio = Math.hypot(p0.x - d.x, p0.y - d.y);
      let p = p0,
        nota = -9;
      for (const q of [0, 0.28, -0.28, 0.55, -0.55])
        for (const e of [1, 0.82, 1.2]) {
          const c0 = {
            x: d.x + Math.cos(ang + q) * raio * e,
            y: d.y + Math.sin(ang + q) * raio * e,
          };
          if (c0.y < 1.5 || c0.y > CY - 1.5 || c0.x < 3 || c0.x > CX - 3) continue;
          let fecha = 5,
            marca = 7;
          const vx = c0.x - d.x,
            vy = c0.y - d.y,
            L = vx * vx + vy * vy || 1;
          for (const o of rivais) {
            const z = limitar(((o.x - d.x) * vx + (o.y - d.y) * vy) / L, 0.12, 1);
            fecha = Math.min(fecha, Math.hypot(o.x - d.x - vx * z, o.y - d.y - vy * z));
            marca = Math.min(marca, dist(o, c0));
          }
          const ja = this.vertices[i] && dist(this.vertices[i]!, c0) < 3 ? 0.35 : 0,
            w = Math.min(3, fecha) * 0.55 + marca * 0.1 - Math.abs(q) * 0.7 - Math.abs(e - 1) + ja;
          if (w > nota) {
            nota = w;
            p = c0;
          }
        }
      this.vertices[i] = p;
      if ((p.x - lim) * dir > 0) p.x = lim;
      if (p.y < 1.5 || p.y > CY - 1.5 || p.x < 3 || p.x > CX - 3) return;
      const m = livres
        .filter(
          (o) =>
            !r.has(o) &&
            (o.vaga.pos !== 'ZAG' || (i === 2 && (d.lado === 0 ? d.x : CX - d.x) < 44)) &&
            (i === 2 ||
              (o.forma?.defesa.f ?? 0) > 0.1 ||
              o.vaga.pos === 'LD' ||
              o.vaga.pos === 'LE'),
        )
        .sort((a, b) => dist(a, p) - dist(b, p))[0];
      if (m && dist(m, p) < (c.triangulo > 1 ? 20 : 15)) r.set(m, p);
    });
    return r;
  }

  /** Para onde o corpo aponta: quem ataca se abre para ver a bola e o campo; quem defende fica de lado, entre a bola e o homem dele. */
  private postura(a: Agente): number {
    const b = Math.atan2(this.foco.y - a.y, this.foco.x - a.x);
    if (this.parada || a.vaga.pos === 'GOL') return b;
    const gira = (para: number, k: number) => {
      let d = para - b;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      return b + d * k;
    };
    if (a.lado === this.posse)
      return gira(a.lado === 0 ? 0 : Math.PI, 0.38 * a.corpo.leitura + 0.1);
    let h: Agente | null = a.segue,
      m = 9;
    if (!h)
      for (const o of this.agentes)
        if (o.lado !== a.lado && o !== this.dono && o.vaga.pos !== 'GOL') {
          const q = dist(o, a);
          if (q < m) {
            m = q;
            h = o;
          }
        }
    return h ? gira(Math.atan2(h.y - a.y, h.x - a.x), 0.35) : b;
  }

  // ------------------------------------------------------------ jogadas coletivas
  private emPique(o: Agente): boolean {
    return o.corrida > 0 || (!!o.tarefa?.p.pique && this.t >= o.tarefa.sai);
  }
  /** De que lado do campo ele joga (−1 ou 1 em y, 0 no meio). */
  private flanco(a: Agente): number {
    const d = (a.vaga.y - 3.5) * (a.lado === 0 ? 1 : -1);
    return Math.abs(d) < 0.3 ? 0 : Math.sign(d);
  }

  /** Quem faz cada papel agora, com a bola do lado `s`. */
  private elencoDaJogada(d: Agente, s: number): (p: Papel) => Agente | null {
    const usados = new Set<Agente>(),
      pos = (a: Agente) => papelDaPosicao(a.vaga.pos),
      f = (a: Agente) => a.forma?.defesa.f ?? 0;
    const t = this.agentes.filter(
      (a) =>
        a.lado === d.lado &&
        a !== d &&
        a !== this.recebe &&
        a.vaga.pos !== 'GOL' &&
        a.caido <= 0 &&
        a.cond >= RITMO_JOGADA.folegoMinimo &&
        a.ordem?.movimento !== 'segurar' &&
        !a.alvo,
    );
    return (p) => {
      const l = t.filter((a) => !usados.has(a)),
        de = (nome: string, lado?: number) =>
          l.filter((a) => pos(a) === nome && (lado === undefined || this.flanco(a) === lado)),
        perto = (x: Agente[]) =>
          x.sort((a, b) => dist(a, this.bola) - dist(b, this.bola))[0] ?? null;
      const meias = () => l.filter((a) => pos(a) === 'meia'),
        vols = () =>
          de('volante').length
            ? de('volante')
            : t.some((a) => pos(a) === 'volante') || pos(d) === 'volante'
              ? []
              : meias()
                  .sort((a, b) => f(a) - f(b))
                  .slice(0, 1);
      const r =
        p === 'lateral'
          ? perto(de('lateral', s))
          : p === 'lateralOposto'
            ? perto(de('lateral', -s))
            : p === 'ponta'
              ? perto(de('ponta', s))
              : p === 'pontaOposto'
                ? perto(de('ponta', -s))
                : p === 'zagueiro' || p === 'zagueiroDeFora'
                  ? perto(de('zagueiro', s))
                  : p === 'zagueiroOposto'
                    ? perto(de('zagueiro', -s))
                    : p === 'volante'
                      ? perto(vols())
                      : p === 'armador'
                        ? (l.find((a) => a.vaga.pos === 'MEI') ??
                          meias().sort((a, b) => f(b) - f(a))[0] ??
                          null)
                        : p === 'meia' || p === 'meiaOposto'
                          ? perto(meias())
                          : p === 'atacante' || p === 'atacante2'
                            ? perto(de('atacante'))
                            : null;
      if (r) usados.add(r);
      return r;
    };
  }

  /** Cinco vezes por segundo: começa, mantém ou encerra a jogada do time que tem a bola. */
  private coreografar() {
    const g = this.jogada,
      d = this.dono;
    if (g && (g.lado !== this.posse || this.t > g.ate || this.parada)) this.encerrarJogada();
    if ((this.folgaJogada -= 0.2) > 0 && !(this.desdePerda < 1.4 && !this.jogada)) return;
    if (!d || this.parada || this.controle < 0.15) return;
    const c = this.conduta[d.lado],
      tat = this.lida[d.lado];
    if (!tat) return;
    const b = d.lado === 0 ? this.bola.x : CX - this.bola.x,
      dy = this.bola.y - MEIO,
      s = Math.abs(dy) > 3 ? Math.sign(dy) : this.sorte('lj') < 0.5 ? -1 : 1,
      gol = d.lado === 0 ? CX : 0;
    const rivais = this.agentes.filter((o) => o.lado !== d.lado && o.vaga.pos !== 'GOL'),
      roubou = this.desdePerda < 1.4,
      sit = {
        b,
        lado: Math.abs(dy),
        dono: papelDaPosicao(d.vaga.pos) as string,
        car: d.car,
        roubou,
        apertado: rivais.filter((o) => dist(o, d) < 20).length > 1,
        cheio: rivais.filter((o) => dist(o, this.bola) < 17).length > 2,
        aberta:
          rivais.filter((o) => Math.abs(o.x - gol) < Math.abs(this.bola.x - gol) - 1).length <= 7,
      };
    const area = b > 80 && Math.abs(dy) > 14;
    if (this.jogada && !(area && this.jogada.j.id !== 'areaCheia')) return;
    if (
      !area &&
      !roubou &&
      this.sorte('jg') > RITMO_JOGADA.tenta * 0.2 * (0.6 + 0.4 * c.arrancadas) * puxaJogada(d.corpo)
    )
      return;
    if (roubou && this.sorte('jr') > 0.25 * c.transicao) return;
    const j = escolherJogada(tat, sit, c.subida, this.sorte('qj'));
    if (!j) return;
    const quem = this.elencoDaJogada(d, s),
      feitos = j.papeis
        .map((p) => ({ p, a: quem(p.papel) }))
        .filter((x): x is { p: PassoDoPapel; a: Agente } => !!x.a),
      alvo = feitos.find((x) => x.p.papel === j.recebe)?.a ?? null;
    if (feitos.length < 2 || (j.recebe && !alvo && !j.roubou)) return;
    this.encerrarJogada();
    this.jogada = { j, ate: this.t + j.dura + 0.6, recebe: alvo, lado: d.lado };
    this.contagem[`${d.lado}${j.id}`] = (this.contagem[`${d.lado}${j.id}`] ?? 0) + 1;
    for (const { p, a } of feitos) {
      a.corrida = 0;
      a.pausa = 0;
      a.tarefa = {
        p,
        sai: this.t + (p.espera ?? 0) + 0.45 * (1 - a.corpo.leitura),
        ate: this.t + j.dura + (p.espera ?? 0),
        s,
      };
      if (p.pique && this.pressao(a) < 4) a.falso = 0.3 + 0.25 * a.corpo.leitura;
    }
    if (j.nome) this.avisar(alvo ?? d, j.nome);
  }
  private encerrarJogada() {
    if (!this.jogada) return;
    this.jogada = null;
    for (const a of this.agentes) a.tarefa = null;
    const [m, x] = RITMO_JOGADA.descansa;
    this.folgaJogada = m + this.sorte('fj') * (x - m);
  }

  /** Ponto da jogada para onde ele vai agora, sem passar da linha de impedimento antes do passe. */
  private destinoDaTarefa(a: Agente): P2 | null {
    const g = a.tarefa;
    if (!g || this.t < g.sai || a.falso > 0) return null;
    if (this.t > g.ate) {
      a.tarefa = null;
      return null;
    }
    const dir = a.lado === 0 ? 1 : -1,
      lim = this.impedimento(a.lado),
      [ref, m] = g.p.x,
      zaga = this.agentes.filter((o) => o.lado === a.lado && o.vaga.pos === 'ZAG');
    let x =
        m === null
          ? zaga.reduce((s, o) => s + o.x, 0) / (zaga.length || 1)
          : ref === 'bola'
            ? this.bola.x + dir * m
            : ref === 'linha'
              ? lim + dir * m
              : a.lado === 0
                ? m
                : CX - m,
      y = MEIO + g.s * g.p.y;
    if (this.recebe !== a && (x - lim) * dir > -0.3) {
      x = lim - dir * 0.4;
      if (g.p.pique && Math.abs(a.x - x) < 1.5 && Math.abs(a.y - y) < 2)
        y += (a.y > MEIO ? -1 : 1) * 4;
    } // chegou antes do passe: corre de lado, na linha
    return { x: limitar(x, 2, CX - 2), y: limitar(y, 1.8, CY - 1.8) };
  }

  /** Movimentos sem a bola: encaixe na pressão alta, dobra no lado do campo e zagueiro que retarda em inferioridade. */
  private semBola(
    a: Agente,
    l: P2,
    s: {
      onde: P2;
      ux: number;
      uy: number;
      golDef: number;
      bolaDef: number;
      longe: boolean;
      cd: Conduta;
      livres: Set<Agente>;
      ajudam: Set<Agente>;
    },
  ) {
    if (a.vaga.pos === 'GOL' || a.segue || a.ordem?.defesa === 'marcar') return;
    const { onde, golDef, bolaDef, cd } = s,
      S = SEM_BOLA,
      f = a.forma?.defesa.f ?? 0;
    if (a === this.pressiona) {
      const atras = this.agentes.filter(
        (o) =>
          o.lado === a.lado &&
          o !== a &&
          o.vaga.pos !== 'GOL' &&
          Math.abs(o.x - golDef) < bolaDef - 1,
      ).length;
      if (!s.longe && atras < S.retarda.atras && bolaDef > S.retarda.ate && dist(a, onde) < 14) {
        l.x = onde.x + s.ux * S.retarda.distancia;
        l.y = onde.y + s.uy * S.retarda.distancia;
      }
      return;
    }
    if (s.ajudam.has(a)) return;
    if (cd.pressionam > 1 && !s.longe && CX - bolaDef < S.encaixe.ate && f > 0.35) {
      // cada um pega o seu na saída de bola
      let m: Agente | null = null,
        q = S.encaixe.alcance;
      for (const o of s.livres) {
        const w = Math.hypot(o.x - l.x, o.y - l.y);
        if (w < q) {
          q = w;
          m = o;
        }
      }
      if (m) {
        s.livres.delete(m);
        const g = Math.hypot(golDef - m.x, MEIO - m.y) || 1,
          k = S.encaixe.forca;
        l.x = mistura(l.x, m.x + ((golDef - m.x) / g) * S.encaixe.distancia, k);
        l.y = mistura(l.y, m.y + ((MEIO - m.y) / g) * S.encaixe.distancia, k);
        return;
      }
    }
    const p = this.pressiona;
    if (
      p &&
      bolaDef < S.dobra.ate &&
      Math.abs(onde.y - MEIO) > S.dobra.lado &&
      (p.vaga.pos === 'LD' || p.vaga.pos === 'LE') &&
      a === this.ajudante(p, onde)
    ) {
      l.x = mistura(l.x, onde.x + s.ux * 1.2, 0.8);
      l.y = mistura(l.y, onde.y + Math.sign(MEIO - onde.y) * S.dobra.distancia, 0.8);
    }
  }
  /** Ponta ou meia mais perto para dobrar a marcação com o lateral. */
  private ajudante(p: Agente, onde: P2): Agente | null {
    return (
      this.agentes
        .filter(
          (o) =>
            o.lado === p.lado &&
            o !== p &&
            !o.segue &&
            ['PD', 'PE', 'MC', 'VOL', 'MEI'].includes(o.vaga.pos) &&
            dist(o, onde) < 17,
        )
        .sort((a, b) => dist(a, onde) - dist(b, onde))[0] ?? null
    );
  }
  /** Zagueiro sem papel na jogada fica perto do lugar dele na forma do time: não vira volante nem aparece na área com a bola rolando. */
  private guardar(a: Agente, l: P2) {
    if (a.vaga.pos !== 'ZAG' || a.tarefa || a.segue || a === this.recebe) return;
    const c = this.lugar(a),
      dir = a.lado === 0 ? 1 : -1,
      par = this.agentes.filter(
        (o) => o.lado === a.lado && o !== a && o.vaga.pos === 'ZAG' && o !== this.dono,
      ),
      atras = par.length ? Math.min(...par.map((o) => this.lugar(o).x * dir)) * dir : c.x;
    l.x = limitar(l.x, c.x - 5, c.x + 5);
    if ((l.x - atras) * dir > 7) l.x = atras + dir * 7;
    l.y = limitar(l.y, c.y - 6, c.y + 6);
  }
  /** Com a bola no ataque, quem ficou não descansa: encosta nos atacantes que o rival deixou na frente. */
  private balanco(a: Agente, l: P2) {
    if (a.vaga.pos === 'GOL' || a.tarefa) return;
    const B = SEM_BOLA.balanco,
      b = a.lado === 0 ? this.bola.x : CX - this.bola.x;
    if (b < B.desde || !((a.forma?.defesa.f ?? 1) < 0.1 && a.vaga.pos === 'ZAG')) return;
    const gol = a.lado === 0 ? 0 : CX;
    const h = this.agentes
      .filter(
        (o) =>
          o.lado !== a.lado &&
          o.vaga.pos !== 'GOL' &&
          Math.abs(o.x - gol) < b - 6 &&
          Math.hypot(o.x - l.x, o.y - l.y) < B.alcance,
      )
      .sort((p, q) => Math.hypot(p.x - l.x, p.y - l.y) - Math.hypot(q.x - l.x, q.y - l.y))[0];
    if (!h) return;
    const g = Math.hypot(gol - h.x, MEIO - h.y) || 1;
    l.x = mistura(l.x, h.x + ((gol - h.x) / g) * 2.5, B.forca);
    l.y = mistura(l.y, h.y + ((MEIO - h.y) / g) * 2.5, B.forca);
  }

  /** Ninguém ocupa o lugar do companheiro, e o ataque sempre tem alguém aberto de cada lado. */
  private espalhar(defende: Lado, ajudam: Set<Agente>) {
    for (const l of [0, 1] as const) {
      const ata = l !== defende,
        t = this.agentes.filter((a) => a.lado === l && a.vaga.pos !== 'GOL'),
        b = l === 0 ? this.bola.x : CX - this.bola.x;
      if (ata && b > 38)
        for (const s of [-1, 1]) {
          const f = t.filter(
            (a) =>
              a !== this.dono &&
              a.vaga.pos !== 'ZAG' &&
              !(a.corrida > 0) &&
              !a.tarefa &&
              a.ef?.lado !== -1,
          );
          if (this.dono && (this.dono.y - MEIO) * s > 20) continue;
          const m = f.sort((p, q) => (q.ty - p.ty) * s)[0];
          if (m && (m.ty - MEIO) * s > 6 && (m.ty - MEIO) * s < 26) m.ty = MEIO + s * 27;
        }
      const fixo = (a: Agente) =>
          !!a.tarefa ||
          a === this.dono ||
          a === this.recebe ||
          a === this.pressiona ||
          ajudam.has(a) ||
          !!a.segue ||
          this.colados.has(a) ||
          a.corrida > 0 ||
          a.ordem?.defesa === 'marcar',
        min = ata ? 8 : 6;
      for (let v = 0; v < 3; v++)
        for (let i = 0; i < t.length; i++)
          for (let k = i + 1; k < t.length; k++) {
            const a = t[i],
              c = t[k],
              A = fixo(a),
              C = fixo(c);
            if (A && C) continue;
            const ax = a === this.dono ? a.x : a.tx,
              ay = a === this.dono ? a.y : a.ty,
              cx = c === this.dono ? c.x : c.tx,
              cy = c === this.dono ? c.y : c.ty;
            let dx = cx - ax,
              dy = cy - ay;
            const d = Math.hypot(dx, dy);
            if (d >= min) continue;
            if (d < 0.5) {
              dx = 0.3 * (c.semente - 0.5);
              dy = c.vaga.y >= a.vaga.y ? 1 : -1;
              if (l === 1) dy = -dy;
            }
            const g = Math.hypot(dx, dy) || 1,
              f = (min - d) / g,
              x = a.naLinha && c.naLinha && !ata ? 0.15 : 0.6; // na linha de defesa abre para o lado, não para a frente
            if (!A) {
              const q = C ? 1 : 0.5;
              a.tx = limitar(a.tx - dx * f * q * x, 2, CX - 2);
              a.ty = limitar(a.ty - dy * f * q, 1.5, CY - 1.5);
            }
            if (!C) {
              const q = A ? 1 : 0.5;
              c.tx = limitar(c.tx + dx * f * q * x, 2, CX - 2);
              c.ty = limitar(c.ty + dy * f * q, 1.5, CY - 1.5);
            }
          }
    }
  }

  /** Lateral ou zagueiro pego no ataque: o volante mais perto entra na linha e ele recompõe no meio, em vez de atravessar o campo no pique. */
  private cobrirVagas(
    zaga: Agente[],
    fora: Agente[],
    ajudam: Set<Agente>,
    lado: Lado,
  ): Map<Agente, Agente> {
    const T = this.cobertura,
      gx = lado === 0 ? 0 : CX;
    for (const [a, f] of T)
      if (!fora.includes(a) || !fora.includes(f) || f === this.pressiona) T.delete(a);
    for (const a of zaga) {
      if (T.has(a) || T.size > 1 || a === this.pressiona) continue;
      const l = this.lugar(a),
        d = dist(a, l);
      if (Math.abs(a.x - gx) - Math.abs(l.x - gx) < 10) continue;
      const f = fora
        .filter(
          (o) =>
            !zaga.includes(o) &&
            o !== this.pressiona &&
            !ajudam.has(o) &&
            ![...T.values()].includes(o) &&
            o.ordem?.defesa !== 'marcar' &&
            (o.forma?.defesa.f ?? 1) < 0.5 &&
            dist(o, l) < d - 5,
        )
        .sort((p, q) => dist(p, l) - 5 * p.corpo.leitura - dist(q, l) + 5 * q.corpo.leitura)[0];
      if (f) T.set(a, f);
    }
    return T;
  }

  /** Para que lado (−1, 0, 1) quem aborda deve pender para tapar o passe para a frente mais perigoso. */
  private sombra(b: P2, lado: Lado): number {
    const gx = lado === 0 ? 0 : CX;
    let m: Agente | null = null,
      v = 24;
    for (const o of this.agentes) {
      if (o.lado === lado || o === this.dono || o.vaga.pos === 'GOL') continue;
      const d = dist(o, b),
        adiante = Math.abs(o.x - gx) < Math.abs(b.x - gx) - 2;
      if (adiante && d < v) {
        v = d;
        m = o;
      }
    }
    return m ? limitar((m.y - b.y) / 8, -1, 1) : 0;
  }

  private apoiar(a: Agente, base: P2) {
    a.repensa = (0.9 + this.sorte('ap') * 0.9) * limitar(dist(a, this.bola) / 16, 1, 2.8); // longe da bola, ninguém muda de ideia a toda hora
    const dir = a.lado === 0 ? 1 : -1,
      lim = this.impedimento(a.lado),
      rivais = this.agentes.filter((o) => o.lado !== a.lado),
      meus = this.agentes.filter((o) => o.lado === a.lado && o !== a);
    let melhor = -9,
      bx = 0,
      by = 0;
    for (let i = 0; i < 17; i++) {
      const r = i === 0 ? 0 : i < 9 ? 4 : 8,
        g = (i % 8) * (Math.PI / 4),
        x = base.x + Math.cos(g) * r,
        y = base.y + Math.sin(g) * r;
      if (x < 2 || x > CX - 2 || y < 2 || y > CY - 2 || (x - lim) * dir > 0.2) continue;
      const p = { x, y },
        db = dist(p, this.bola),
        livre = Math.min(9, ...rivais.map((o) => dist(o, p))),
        colega = Math.min(11, ...meus.map((o) => Math.hypot(o.tx - x, o.ty - y)));
      let n =
        livre * 0.13 +
        colega * 0.07 -
        r * 0.045 -
        Math.hypot(x - base.x - a.dx, y - base.y - a.dy) * 0.02;
      if (db < 30 && !this.fechado(this.bola, p, a.lado)) n += 0.4;
      if (db < 7) n -= 0.6;
      // corredores: mais de dois na mesma faixa vertical, ou três na mesma altura, tiram espaço uns dos outros
      let v = 0,
        h = 0;
      for (const o of meus) {
        if (Math.abs(o.ty - y) < 4) v++;
        if (Math.abs(o.tx - x) < 4) h++;
      }
      n -= Math.max(0, v - 1) * 0.12 + Math.max(0, h - 2) * 0.1;
      if (n > melhor) {
        melhor = n;
        bx = x - base.x;
        by = y - base.y;
      }
    }
    a.dx = bx;
    a.dy = by;
  }

  private chamarCorrida() {
    const d = this.dono;
    if (!d || d.vaga.pos === 'GOL' || this.controle < 0.2 || this.controle > 2.4) return;
    const dir = d.lado === 0 ? 1 : -1,
      b = d.lado === 0 ? d.x : CX - d.x;
    if (
      b < 30 ||
      b > 88 ||
      this.pressao(d) < 3 ||
      this.agentes.filter((o) => o.lado === d.lado && o.corrida > 0).length > 1 ||
      this.sorte('co') >
        0.3 *
          this.conduta[d.lado].arrancadas *
          (this.desdePerda < 7 ? this.conduta[d.lado].transicao : 1)
    )
      return;
    const lim = this.impedimento(d.lado);
    // quem vem de trás: um do meio ou um lateral passa da linha da bola para oferecer opção
    if (b > 42 && this.sorte('at') < 0.45) {
      const t = this.agentes
        .filter((o) => {
          const f = o.forma?.ataque.f ?? 0,
            x = (d.x - o.x) * dir;
          return (
            o.lado === d.lado &&
            o !== d &&
            !o.corrida &&
            f > 0.25 &&
            f < 0.85 &&
            x > -4 &&
            x < 16 &&
            dist(o, d) > 8 &&
            dist(o, d) < 32 &&
            (lim - o.x) * dir > 9
          );
        })
        .sort(
          (p, q) =>
            q.corpo.entrega +
            q.cond / 100 +
            this.sorte('aq') -
            p.corpo.entrega -
            p.cond / 100 -
            this.sorte('ap2'),
        )[0];
      if (t) {
        this.disparar(t, 2.8);
        return;
      }
    }
    const l = this.agentes.filter(
      (o) =>
        o.lado === d.lado &&
        o !== d &&
        !(o.corrida > 0) &&
        (o.forma?.ataque.f ?? 0) > 0.55 &&
        o.vaga.pos !== 'GOL' &&
        Math.abs(o.x - lim) < 9 &&
        (lim - o.x) * dir > -0.2 &&
        dist(o, d) < 38,
    );
    if (l.length && Math.abs((d.lado === 0 ? CX : 0) - lim) > 14)
      this.disparar(
        l.find((o) => o.car.includes('atacaEspaco') && this.sorte('ce') < 0.55) ??
          l.find((o) => o.ordem?.movimento === 'costas' && this.sorte('co2') < 0.75) ??
          [...l].sort(
            (p, q) =>
              q.corpo.leitura +
              q.corpo.arranque +
              this.sorte('cq') -
              p.corpo.leitura -
              p.corpo.arranque -
              this.sorte('cp'),
          )[0],
      );
  }

  /** Começa uma corrida para a frente. Com marcador colado, antes finge que vem buscar. */
  private disparar(a: Agente, dur = 3.3) {
    a.corrida = dur;
    a.falso = this.pressao(a) < 4.5 ? 0.35 + 0.3 * a.corpo.leitura : 0;
    a.pausa = 0;
    if (dur > 3) this.avisar(a, 'Nas costas');
  }

  // ------------------------------------------------------------ arrumações
  private limpar() {
    this.fundo = false;
    this.fila = [];
    this.voo = null;
    this.queda = null;
    this.dono = null;
    this.recebe = null;
    this.parada = 0;
    this.rede = 0;
    this.cartao = null;
    this.pressiona = null;
    this.controle = 0;
    this.pensa = 0;
    this.veioDe = null;
    this.rumoA = null;
    this.chamado = null;
    this.jogada = null;
    for (const a of this.agentes) {
      a.corrida = 0;
      a.dx = a.dy = 0;
      a.repensa = a.semente;
      a.alvo = null;
      a.vibra = 0;
      a.caido = 0;
      a.tarefa = null;
      a.pausa = a.falso = a.ginga = a.espia = a.tonto = 0;
    }
  }
  /** Coloca no lugar: com corte de imagem, na hora; no jogo corrido, cada um vai andando até lá. */
  private por(a: Agente, p: P2) {
    if (this.andando) {
      a.tx = p.x;
      a.ty = p.y;
      a.caido = 0;
      a.vibra = 0;
      a.alvo = { ...p, v: limitar(dist(a, p) / 3.2, 1.5, 4.6 + 0.8 * a.corpo.entrega) };
      return;
    }
    a.x = a.tx = p.x;
    a.y = a.ty = p.y;
    a.vx = a.vy = 0;
    a.alvo = null;
    a.caido = 0;
    a.vibra = 0;
    a.parado = true;
    a.olhar = Math.atan2(this.bola.y - a.y, this.bola.x - a.x || 0.01);
  }

  /** Jogo corrido: sem cortes, os times caminham para as bolas paradas. */
  corrido = false;
  private andando = false;
  private preso = false;
  private arrumar(f: () => void) {
    this.andando = this.corrido;
    f();
    this.andando = false;
    this.preso = true;
  }
  private chegarem(max = 4.4): Passo {
    return {
      t: 0,
      roda: (_dt, t) =>
        t > max || (t > 0.8 && this.agentes.every((a) => !a.alvo || dist(a, a.alvo) < 1.3)),
      fim: () => {
        for (const a of this.agentes) a.alvo = null;
      },
    };
  }

  /** Saída de bola: corte de imagem e os 22 já nos lugares, cada time no próprio campo. Depois do gol ou do intervalo ninguém volta andando. */
  saida(lado: Lado, reinicio = false) {
    this.limpar();
    this.andando = false;
    this.corte = 1;
    this.reposta = null;
    this.ultima = { x: CX / 2, y: MEIO };
    this.posse = lado;
    this.parada = 1;
    this.preso = true;
    this.ataque = [0.5, 0.5];
    this.bola = { x: CX / 2, y: MEIO, z: 0, giro: 0 };
    this.foco = { x: CX / 2, y: MEIO };
    for (const a of this.agentes) {
      const x = a.vaga.pos === 'GOL' ? 4 : limitar(((a.vaga.x - 2) / 7) * 34 + 16, 14, 50),
        y = MEIO + ((a.vaga.y - 3.5) / 3.5) * 27;
      const dc = Math.hypot(CX / 2 - x, MEIO - y),
        xx =
          a.lado !== lado && dc < 10 ? CX / 2 - Math.sqrt(Math.max(0, 106 - (y - MEIO) ** 2)) : x;
      this.por(a, a.lado === 0 ? { x: xx, y } : { x: CX - xx, y: CY - y });
    }
    // quem joga atrás de outro recua, para dois botões não começarem no mesmo lugar
    for (const a of this.agentes)
      if (
        this.agentes.some(
          (b) =>
            b !== a &&
            b.lado === a.lado &&
            b.vaga.x > a.vaga.x &&
            Math.hypot(a.tx - b.tx, a.ty - b.ty) < 6,
        )
      )
        this.por(a, { x: a.x + (a.lado === 0 ? -8 : 8), y: a.y });
    const c = this.agentes
      .filter((a) => a.lado === lado && a.vaga.pos !== 'GOL')
      .sort(
        (a, b) => b.vaga.x - a.vaga.x || Math.abs(a.vaga.y - 3.5) - Math.abs(b.vaga.y - 3.5),
      )[0];
    if (c) {
      this.por(c, { x: CX / 2 + (lado === 0 ? 0.8 : -0.8), y: MEIO });
      this.dono = c;
    }
    const tt = this.lida[lado],
      quer = tt?.pressao === 'alta' ? 0.4 : tt?.estilo === 'direto' ? 0.25 : 0;
    this.saidaLonga = this.sorte('sa') < quer ? 'volta' : 'nao';
    this.espera(reinicio ? 1 : 0.7); // um instante para se ver os times postos antes do apito
    if (c)
      this.fila.push({
        t: 0,
        roda: () => {
          // a saída é sempre um passe: curto, para trás ou para o lado
          const dir = lado === 0 ? 1 : -1,
            m = this.agentes
              .filter(
                (o) =>
                  o.lado === lado &&
                  o !== c &&
                  o.vaga.pos !== 'GOL' &&
                  dist(o, c) > 3.5 &&
                  (o.x - c.x) * dir < 1,
              )
              .sort(
                (p, q) =>
                  Math.abs(dist(p, c) - 11) +
                  (p.vaga.pos === 'ATA' ? 5 : 0) -
                  Math.abs(dist(q, c) - 11) -
                  (q.vaga.pos === 'ATA' ? 5 : 0),
              )[0];
          if (!m) return true;
          this.dono = c;
          this.controle = 1;
          const g = dist(m, this.bola);
          this.tocar({
            m,
            p: { x: m.x + dir * 0.6, y: m.y },
            v: limitar(7.5 + this.atrito * g * 1.05, 9.5, 18.5),
            alto: 0,
          });
          this.emSeguida(
            this.viagem(m, () => this.tomar(m)),
            { t: 0, dur: 0.35 },
          );
          return true;
        },
      });
  }

  /** Abre um lance no meio da jogada: bola com quem vai agir e os dois times já na forma certa. */
  abrir(e: EventoPartida) {
    this.limpar();
    this.corte = 1;
    const quem = this.agente(e.jogadorId),
      pt = this.ponto(e);
    this.posse =
      quem &&
      e.tipo !== 'desarme' &&
      e.tipo !== 'falta' &&
      e.tipo !== 'defesa' &&
      e.tipo !== 'bloqueio'
        ? quem.lado
        : ((1 - e.lado) as Lado);
    const dir = this.posse === 0 ? 1 : -1;
    if (e.tipo === 'passe') pt.x = limitar(pt.x - dir * 11, 6, CX - 6);
    this.ataque = this.posse === 0 ? [1, 0] : [0, 1];
    this.foco = { ...pt };
    this.bola = { ...pt, z: 0, giro: 0 };
    for (const a of this.agentes) this.por(a, this.lugar(a));
    const c =
      quem && quem.lado === this.posse
        ? quem
        : (this.agente(e.outroId) ?? this.maisPerto(pt, this.posse, true));
    if (c) {
      const l = this.lugar(c),
        p = c.vaga.pos === 'GOL' ? l : { x: mistura(l.x, pt.x, 0.7), y: mistura(l.y, pt.y, 0.7) };
      this.por(c, p);
      this.bola.x = p.x + dir * 0.8;
      this.bola.y = p.y;
      this.foco = { ...p };
      this.dono = c;
      c.olhar = dir > 0 ? 0 : Math.PI;
    }
    this.organizar();
    for (const a of this.agentes) if (a !== c) this.por(a, { x: a.tx, y: a.ty });
  }

  // ------------------------------------------------------------ elenco em campo
  trocar(sai: string, entra: Jogador) {
    const i = this.agentes.findIndex((a) => a.id === sai);
    if (i < 0) return;
    const velho = this.agentes[i],
      novo = this.criar(entra, velho.lado, velho.vaga, this.numeros[velho.lado]++, velho.i);
    this.lida[velho.lado] = null;
    novo.x = novo.tx = velho.x;
    novo.y = novo.ty = velho.y;
    this.agentes[i] = novo;
    if (this.dono === velho) this.dono = novo;
    this.numerar();
  }
  /** Sai o expulso; quem recuou para cobrir o lugar dele (decisão do motor) passa a jogar ali. */
  expulsar(id: string, r?: { id: string; vaga: number }) {
    const fora = this.agente(id),
      quem = r ? this.agente(r.id) : null;
    if (fora && quem) {
      quem.vaga = fora.vaga;
      quem.i = fora.i;
      const t = this.lida[quem.lado];
      if (t) quem.forma = lugares(t, quem.i, quem.car, this.conduta[quem.lado]);
    }
    this.encerrarJogada();
    this.agentes = this.agentes.filter((a) => a.id !== id);
    if (this.dono?.id === id) this.dono = null;
  }
  aplicarSemMostrar(e: EventoPartida, jogador: (id: string) => Jogador | undefined) {
    if (e.tipo === 'substituicao' && e.jogadorId && e.outroId) {
      const j = jogador(e.jogadorId);
      if (j) this.trocar(e.outroId, j);
    }
    if (e.tipo === 'vermelho' && e.jogadorId) this.expulsar(e.jogadorId, e.remaneja);
  }

  // ------------------------------------------------------------ peças do roteiro
  private espera(dur: number, fim?: () => void) {
    this.fila.push({ t: 0, dur, fim });
  }
  private agora(f: () => void) {
    this.fila.push({ t: 0, dur: 0, fim: f });
  }
  private emSeguida(...p: Passo[]) {
    this.fila.splice(1, 0, ...p);
  }
  /** Goleiro com a bola: anda para a frente da área, nunca para dentro do gol. */
  private comAMao(a: Agente) {
    const g = a.lado === 0 ? 0 : CX,
      dir = a.lado === 0 ? 1 : -1;
    return {
      x: g + dir * limitar(Math.abs(a.x - g) + 3, 5.5, 13),
      y: mistura(a.y, MEIO, 0.3),
      v: 2.6,
    };
  }
  private tomar(a: Agente) {
    // domínio: quem tem técnica mata a bola no pé; quem não tem deixa ela escapar, ainda mais apertado
    this.bolaLonga =
      this.dono === a ? this.bolaLonga : (1 - a.corpo.dominio) * (this.pressao(a) < 3 ? 1.5 : 0.8);
    if (this.dono && this.dono.lado !== a.lado) this.perdeu = this.dono;
    else if (this.veioDe && this.veioDe.lado !== a.lado) this.perdeu = this.veioDe;
    this.pronto =
      this.sorte('dp') < chanceDePrimeira(a.corpo) * (this.conduta[a.lado].toque < 0.9 ? 1.25 : 1);
    this.controle = 0;
    this.calma = this.sorte('cl') < 0.34 ? this.sorte('cm') * 2.6 : 0;
    this.pensa = 0.12; // às vezes para a bola e deixa o time se arrumar
    this.rumo = 0;
    a.corrida = 0;
    this.dono = a;
    this.trocarPosse(a.lado);
    this.recebe = null;
    this.voo = null;
    this.queda = null;
    a.alvo = a.vaga.pos === 'GOL' && !this.parada ? this.comAMao(a) : null;
  }

  /** Tira a bola do pé e a coloca no ar ou na grama até `p`. `v` é a velocidade de saída. Devolve quanto tempo ela leva. */
  private soltar(p: P2, v: number, alto = 0, z1 = 0): number {
    const d = Math.hypot(p.x - this.bola.x, p.y - this.bola.y),
      rasteira = alto <= 0 && v < 19.5,
      dur = Math.max(0.2, rasteira ? rolar(d, v, this.atrito) : d / v);
    if (this.dono) {
      this.dono.mirando = { g: Math.atan2(p.y - this.dono.y, p.x - this.dono.x), t: 0.3 };
      this.dono.alvo = null;
      this.veioDe = this.dono;
      this.dono = null;
    }
    this.queda = null;
    this.voo = {
      x0: this.bola.x,
      y0: this.bola.y,
      x1: p.x,
      y1: p.y,
      z0: this.bola.z,
      z1,
      alto,
      dur,
      t: 0,
      mu: rasteira ? this.atrito : 0.05,
    };
    return dur;
  }

  /** Perdeu a bola: conta o tempo da reação. Recuperou com pressa: o mais adiantado já dispara. */
  private trocarPosse(lado: Lado) {
    if (lado === this.posse) return;
    this.posse = lado;
    if (this.saidaLonga !== 'nao') this.saidaLonga = 'nao';
    this.encerrarJogada();
    this.cobertura.clear();
    this.desdePerda = 0;
    this.toques = 0;
    this.terceiro = null;
    this.semPressa = this.sorte('sp') * (9 + this.conduta[lado].paciencia * 1.2);
    for (const a of this.agentes) {
      a.corrida = 0;
      a.falso = 0;
      if (a.lado !== lado) a.pausa = 0.55 - 0.45 * a.corpo.leitura;
    } // quem lê melhor o jogo reage antes à perda
    const c = this.conduta[lado];
    if (this.parada || this.sorte('ca') > 0.35 * c.arrancadas * c.transicao) return;
    const dir = lado === 0 ? 1 : -1,
      lim = this.impedimento(lado),
      f = this.agentes
        .filter(
          (o) =>
            o.lado === lado &&
            o !== this.dono &&
            (o.forma?.ataque.f ?? 0) > 0.7 &&
            (lim - o.x) * dir > -0.2,
        )
        .sort((p, q) => (q.x - p.x) * dir)
        .slice(0, c.transicao > 1.5 ? 2 : 1);
    for (const a of f) this.disparar(a, 3.6);
  }

  // ------------------------------------------------------------ bola rolando: cada um decide por si
  private pressao(a: P2 & { lado: Lado }): number {
    let m = 99;
    for (const o of this.agentes)
      if (o.lado !== a.lado && o.caido <= 0) m = Math.min(m, dist(o, a));
    return m;
  }

  /** Quanto vale ter a bola em `p`: mais perto do gol e mais por dentro vale mais; o rumo do próximo lance também puxa. */
  private valor(p: P2, lado: Lado): number {
    const b = (lado === 0 ? p.x : CX - p.x) / CX,
      c = 1 - Math.abs(p.y - MEIO) / MEIO;
    // sem lance à vista, a bola circula até o meio do campo de ataque; com um lance a caminho, ela sobe aos poucos, no tempo que falta
    if (!this.rumoA)
      return (
        1.05 * Math.min(b, 0.7) ** 1.4 -
        Math.max(0, b - 0.7) * 0.7 -
        (c > 0.55 ? Math.max(0, b - 0.8) * 2.2 : 0)
      );
    return (
      0.9 * b ** 1.5 + Math.max(0, b - 0.62) * c * 0.8 - (dist(p, this.rumoA) / 62) * this.urgencia
    );
  }

  /** Folga (s) do rival que chega mais perto de cortar a bola rasteira de `a` até `b`. Negativa: ele corta. */
  private folga(a: P2, b: P2, v: number, lado: Lado): number {
    const d = dist(a, b),
      n = Math.max(3, Math.ceil(d / 3));
    let pior = 9;
    for (const o of this.agentes) {
      if (o.lado === lado || o.caido > 0) continue;
      for (let i = 1; i <= n; i++) {
        const s = i / n;
        if (s * d < 2.2) continue;
        const x = mistura(a.x, b.x, s),
          y = mistura(a.y, b.y, s),
          q = Math.hypot(x - o.x - o.vx * 0.25, y - o.y - o.vy * 0.25);
        if (q < 1 && s < 0.93) return -2; // passaria por dentro dele
        pior = Math.min(
          pior,
          0.25 + Math.max(0, q - 1.1) / (o.vmax * 0.78) - rolar(s * d, v, this.atrito),
        );
      }
    }
    return pior;
  }

  /** O corpo dele está virado para o outro lado. */
  private foraDaVista(d: Agente, p: P2): boolean {
    let g = Math.abs(Math.atan2(p.y - d.y, p.x - d.x) - d.olhar) % (2 * Math.PI);
    if (g > Math.PI) g = 2 * Math.PI - g;
    return g > 1.95;
  }
  private opcoes(d: Agente): Opcao[] {
    const c = this.conduta[d.lado],
      b = d.lado === 0 ? this.bola.x : CX - this.bola.x,
      frente =
        c.frente *
        (this.desdePerda < 7
          ? this.jogada?.j.id === 'contraAtaque'
            ? Math.max(1.5, c.transicao)
            : c.transicao * 0.8
          : 1) *
        (this.toques < c.paciencia && b < 78 && !this.destino ? (b < 40 ? 0.3 : 0.55) : 1);
    if (this.saidaLonga === 'volta' && this.toques > 0) this.saidaLonga = 'lanca';
    const saindo =
      Math.hypot(this.bola.x - CX / 2, this.bola.y - MEIO) < 1.5 &&
      this.toques === 0 &&
      this.agentes.every((o) => (o.lado === 0 ? o.x : CX - o.x) < CX / 2 + 1.5); // saída de bola: curta e para trás
    const r: Opcao[] = [],
      dir = d.lado === 0 ? 1 : -1,
      lim = this.impedimento(d.lado),
      aqui = this.valor(this.bola, d.lado),
      rivais = this.agentes.filter((o) => o.lado !== d.lado && o.vaga.pos !== 'GOL'),
      adiante = (x: number) => rivais.filter((o) => (o.x - x) * dir > 0.5).length,
      naFrente = adiante(this.bola.x),
      cheio = rivais.filter((o) => dist(o, this.bola) < 14).length > 4,
      volta = this.tabela && this.t < this.tabela.ate ? this.tabela.quem : null;
    for (const m of this.agentes) {
      if (m === d || m.lado !== d.lado || m.caido > 0 || (m.x - lim) * dir > 0.3) continue;
      const gol = m.vaga.pos === 'GOL',
        pontos: P2[] = [],
        t0 = limitar(dist(m, this.bola) / 13, 0.4, 1.8);
      pontos.push({ x: m.x + m.vx * t0 * 0.8, y: m.y + m.vy * t0 * 0.8 });
      if (!gol && (m.corrida > 0 || m.vx * dir > 2.5)) {
        const f = m.corrida > 0 ? 9 : 5;
        pontos.push({ x: m.x + dir * f, y: m.y + limitar(m.vy, -2, 2) * 1.2 });
      }
      const vai = this.destinoDaTarefa(m);
      if (vai && m.tarefa?.p.pique) {
        const g = dist(m, vai) || 1,
          k = Math.min(1, 10 / g);
        pontos.push({
          x: mistura(m.x, m.tarefa.p.x[0] === 'linha' ? m.x + dir * 10 : vai.x, k),
          y: mistura(m.y, vai.y, k),
        });
      }
      for (const q of pontos) {
        const p = { x: limitar(q.x, 2, CX - 2), y: limitar(q.y, 1.8, CY - 1.8) },
          dd = dist(this.bola, p);
        if (dd < (saindo ? 4 : 5) || dd > (saindo ? 20 : 30 + 20 * d.corpo.visao)) continue; // só enxerga o passe longo quem tem visão
        const livre = this.pressao({ ...p, lado: d.lado }),
          chega = Math.max(0, dist(m, p) - 0.8) / (m.vmax * 0.8) + 0.1;
        const v = limitar(7.5 + this.atrito * dd * 1.05, 9.5, 18.5),
          tr = rolar(dd, v, this.atrito),
          fr = dd < 34 ? Math.min(this.folga(this.bola, p, v, d.lado), tr - chega + 0.5) : -9;
        const va = 15 + dd * 0.11,
          ta = dd / va,
          fa = dd > 15 ? Math.min((livre - 1) / 6 + 0.1, ta - chega + 0.5) : -9;
        const alto = fa > fr + 0.35,
          folga = alto ? fa : fr,
          seg = 1 / (1 + Math.exp(-6 * (folga - 0.05)));
        const nota =
          seg *
            (0.42 +
              (this.destino ? 1.1 + 0.9 * this.urgencia : 1.1) *
                frente *
                (this.valor(p, d.lado) - aqui) +
              0.042 * Math.min(8, livre)) -
          (1 - seg) * 1.3 +
          this.sorte('n') * (0.32 - 0.27 * d.corpo.decisao) -
          (dd > 20 ? (dd - 20) * 0.012 * (1 - d.corpo.passe) : 0) +
          (m === this.veioDe ? 0.1 : 0) -
          (alto ? 0.13 * (1 - c.longa) : 0) -
          Math.max(0, dd - (c.curto > 1 ? 8 : 10)) * 0.031 * c.curto +
          (this.jogada?.recebe === m ? 0.2 : m.tarefa ? 0.05 : 0) +
          valorDaIdeia(
            d.corpo,
            d.car,
            {
              quebra: naFrente - adiante(p.x),
              metros: dd,
              frente: (p.x - this.bola.x) * dir,
              tabela: m === volta,
              terceiro: m === this.terceiro,
              corrida: this.emPique(m) && (p.x - this.bola.x) * dir > 2,
              virada: Math.abs(p.y - this.bola.y) > 24 && livre > 6,
              pivo: m.car.includes('pivo') && livre < 4,
              cego: dd > 8 && this.controle < 1.2 && this.foraDaVista(d, p),
              saida:
                cheio &&
                livre > 5 &&
                (Math.abs(p.y - this.bola.y) > 15 || (p.x - this.bola.x) * dir < -5),
            },
            c.triangulo,
          ) *
            seg +
          (d.ordem?.decisao === 'lancar' && (p.x - this.bola.x) * dir > 14
            ? 0.34
            : d.ordem?.decisao === 'simples'
              ? -Math.max(0, dd - 12) * 0.02
              : 0) +
          ((m.ef?.recebe ?? 1) - 1) * 0.3 +
          (c.longa && (p.x - this.bola.x) * dir > 16 ? 0.3 * c.longa : 0) +
          (c.flanco && Math.abs(p.y - MEIO) > 19 && (p.x - this.bola.x) * dir > -6
            ? 0.2 * c.flanco
            : 0) +
          (Math.abs(p.y - this.bola.y) > 26 && livre > 7 ? 0.16 * c.virada : 0) - // virada para o lado livre
          (gol ? 0.3 : 0) -
          (this.reservado(p, m) ? 0.9 : 0) -
          (Math.abs(p.y - this.bola.y) > 22 && this.t - this.virou < 14 ? 1 : 0) -
          (m === this.veioDe && dd > 18 ? 0.35 : 0); // virou agora há pouco: joga do lado novo, não devolve para a outra ponta
        r.push({ m, p, v: alto ? va : v, alto: alto ? 1.23 * ta * ta : 0, seg, nota });
      }
    }
    return r;
  }

  /** Executar é diferente de decidir: o passe sai com erro de direção e de força (cerca de 3° e 5% para um passador comum, mais apertado sai pior; van Arem et al., 2022). */
  private execucao(d: Agente, p: P2): P2 {
    const g = dist(this.bola, p),
      ang = Math.atan2(p.y - this.bola.y, p.x - this.bola.x),
      gauss = (s: string) => (this.sorte(s) + this.sorte(s) + this.sorte(s) - 1.5) / 0.5,
      ruim =
        (1.75 - 1.4 * d.corpo.passe) *
        (this.controle < 0.4 ? 1.45 - 0.4 * d.corpo.dominio : 1) *
        (this.pressao(d) < 2.5 ? 1.5 : this.pressao(d) > 5 ? 0.55 : 1) *
        (this.fundo && !this.destino ? 1 : 0.35);
    const a = ang + limitar(gauss('ea') * 0.052 * ruim, -0.2, 0.2),
      q = g * (1 + limitar(gauss('eg') * 0.05 * ruim, -0.15, 0.15));
    return {
      x: limitar(this.bola.x + Math.cos(a) * q, 1, CX - 1),
      y: limitar(this.bola.y + Math.sin(a) * q, 1, CY - 1),
    };
  }
  /** Quem recebe corre para onde o passe devia ir e só depois percebe o desvio. */
  private corrige: { a: Agente; p: P2; t: number } | null = null;
  private tocar(o: { m: Agente; p: P2; v: number; alto: number }) {
    this.aoSom('passe');
    this.parada = 0;
    const d = this.dono,
      real = d ? this.execucao(d, o.p) : o.p,
      dur = this.soltar(real, o.v, o.alto);
    this.recebe = o.m;
    o.m.corrida = 0;
    o.m.alvo = { ...o.p, em: dur };
    this.corrige = { a: o.m, p: real, t: 0.2 + 0.3 * (1 - o.m.corpo.leitura) };
    this.toques++;
    this.terceiro = null;
    if (d) {
      d.pausa = 0.6 + this.sorte('pp') * 0.7;
      const r = (1 - d.lado) as Lado,
        tras = (this.voo!.x0 - o.p.x) * (d.lado === 0 ? 1 : -1);
      if (tras > 6) this.sobe[r] = 1.6;
      if (Math.abs(this.voo!.y0 - o.p.y) > 22) this.virou = this.t;
      if (Math.abs(this.voo!.y0 - o.p.y) > 27) this.avisar(d, 'Vira o jogo');
    } // toca e olha; o rival sobe no passe para trás
    // escorada: se quem vai receber está marcado, um terceiro se aproxima de frente para a jogada
    if (d && d.lado === o.m.lado && this.pressao(o.m) < 6) {
      const dir = d.lado === 0 ? 1 : -1;
      this.terceiro =
        this.agentes
          .filter(
            (q) =>
              q.lado === d.lado &&
              q !== d &&
              q !== o.m &&
              q.forma &&
              q.corrida <= 0 &&
              (o.p.x - q.x) * dir > 1 &&
              dist(q, o.p) < 20 &&
              q.forma.defesa.f > 0.1,
          )
          .sort((p, q) => dist(p, o.p) - dist(q, o.p))[0] ?? null;
      if (this.terceiro && !this.terceiro.alvo) {
        const s = Math.sign(this.terceiro.y - o.p.y) || 1;
        this.terceiro.dx = o.p.x + dir * 1 - this.terceiro.tx;
        this.terceiro.dy = o.p.y + s * 8 - this.terceiro.ty;
        this.terceiro.repensa = 1.4;
      }
    }
    // tabela: toca e passa correndo para receber na frente
    if (
      d &&
      !this.fila[0]?.dur &&
      d.lado === o.m.lado &&
      (d.forma?.ataque.f ?? 0) > 0.3 &&
      dist(d, o.m) < 18 &&
      this.pressao(d) > 1.5 &&
      this.sorte('tb') <
        (0.14 + (0.5 * (d.corpo.visao + d.corpo.leitura)) / 2) *
          Math.max(this.conduta[d.lado].arrancadas, this.conduta[d.lado].triangulo) *
          Math.max(0.5, this.conduta[d.lado].triangulo)
    ) {
      this.disparar(d, 2.4);
      d.falso = 0;
      d.pausa = 0;
      this.tabela = { quem: d, ate: this.t + 2.8 };
      this.avisar(d, 'Tabela');
    }
  }

  /** Saída longa: a bola volta e alguém a manda para a lateral, perto do gol rival; o time inteiro sobe e aperta o arremesso. */
  private virou = -99;
  private saidaLonga: 'nao' | 'volta' | 'lanca' = 'nao';
  private lancarParaApertar(d: Agente) {
    const lado = d.lado,
      rival = (1 - lado) as Lado,
      dir = lado === 0 ? 1 : -1,
      cima = d.y < MEIO ? CY + 1 : -1,
      p = {
        x: limitar((lado === 0 ? CX : 0) - dir * (11 + this.sorte('sl') * 9), 4, CX - 4),
        y: cima,
      },
      g = dist(this.bola, p),
      v = 17 + g * 0.11;
    this.saidaLonga = 'nao';
    this.aoSom('passe');
    this.avisar(d, 'Bola longa para apertar');
    this.soltar(p, v, Math.max(4, 1.23 * (g / v) ** 2));
    this.recebe = null;
    this.sobe[lado] = 9;
    this.fundo = true;
    this.fila = [
      this.viagem(null, () => {
        this.posse = rival;
        this.desdePerda = 0;
        this.bola.y = limitar(cima, 0.3, CY - 0.3);
      }),
      { t: 0, dur: 1.2 },
      {
        t: 0,
        roda: (_dt, t) => {
          const r = this.maisPerto(this.bola, rival, true);
          if (!r) return true;
          r.alvo = { x: this.bola.x, y: this.bola.y, v: 4.5 };
          if (dist(r, this.bola) < 1.4 || t > 4) {
            r.alvo = null;
            this.tomar(r);
            this.parada = 1;
            return true;
          }
          return false;
        },
      },
      {
        t: 0,
        dur: 1.2,
        fim: () => {
          this.parada = 0;
          this.sobe[lado] = 6;
        },
      },
      this.livre(2),
    ];
  }

  private decidir(quem: Agente | null, t: number, zona: P2 | null) {
    if (this.saidaLonga === 'lanca' && this.dono && this.controle > 0.35) {
      this.lancarParaApertar(this.dono);
      return;
    }
    const d = this.dono!,
      dir = d.lado === 0 ? 1 : -1,
      gol = d.vaga.pos === 'GOL',
      aperto = this.pressao(d);
    if ((this.fundo || (d !== this.chamado && d !== quem)) && this.naCara()) {
      d.alvo = { x: this.golX(d.lado) - dir * 5, y: mistura(d.y, MEIO, 0.5), v: d.vmax * 0.72 };
      return;
    } // de frente para o gol ninguém recua: vai para cima até chutar ou ser travado
    // quem já sabia o que fazer toca de primeira, se a combinação estiver ali: tabela, terceiro homem ou alguém correndo
    if (
      this.pronto &&
      !gol &&
      !this.parada &&
      d !== quem &&
      this.controle > 0.08 &&
      this.controle < 0.45
    ) {
      const o = this.opcoes(d)
        .filter(
          (x) =>
            x.seg > 0.7 &&
            (x.m === this.terceiro ||
              x.m === this.jogada?.recebe ||
              this.emPique(x.m) ||
              (this.tabela?.quem === x.m && this.t < this.tabela.ate) ||
              aperto < 3),
        )
        .sort((a, b) => b.nota - a.nota)[0];
      if (o && o.nota > 0.42) {
        this.tocar(o);
        return;
      }
    }
    if (
      this.controle >
        (gol
          ? 1.1
          : aperto < 3
            ? 0.62 - 0.3 * d.corpo.dominio
            : 1.3 -
              0.45 * d.corpo.dominio +
              (aperto > 5.5 && !this.parada ? this.calma / Math.max(1, this.urgencia) : 0)) *
          this.conduta[d.lado].toque &&
      d !== quem
    ) {
      const ops = this.opcoes(d).filter(
        (o) => o.seg > (aperto > 5 ? 0.82 : aperto > 3 ? 0.68 : 0.55) + 0.1 * d.corpo.decisao,
      );
      if (quem) for (const o of ops) if (o.m === quem) o.nota += 0.6 + t * 0.55;
      let m: Opcao | null = null;
      for (const o of ops) if (!m || o.nota > m.nota) m = o;
      const espaco = this.parada ? 0 : Math.min(9, this.aFrente(d, 0)) / 9,
        segura =
          this.parada || gol
            ? -1
            : (this.jogada?.j.id === 'isola' ? 0.8 : 0.46) +
              espaco * 0.42 -
              (aperto < 3.5 ? 0.32 : 0) -
              Math.max(0, this.controle - 1.2) * 0.12 -
              Math.max(0, this.conduta[d.lado].triangulo - 0.7) * 0.2 +
              (d.corpo.drible - 0.5) * 0.24 +
              (d.car.includes('driblador') ? 0.1 : 0) +
              (d.car.includes('cadenciador') ? 0.06 : 0) +
              (d.ordem?.decisao === 'arriscar' ? 0.25 : d.ordem?.decisao === 'simples' ? -0.22 : 0);
      if (quem && t > 2.4 && (this.toques > 0 || t > 5) && (!m || m.m !== quem)) {
        const e = this.encontro(this.bola, quem, zona ?? { x: quem.tx, y: quem.ty });
        this.tocar({ m: quem, ...e });
        return;
      }
      if (m && m.nota > segura) {
        this.tocar(m);
        return;
      }
      if (this.controle > 4.5) {
        const l = this.maisPerto({ x: d.x - dir * 10, y: d.y }, d.lado, true, d);
        if (l) {
          this.tocar({ m: l, ...this.encontro(this.bola, l, l) });
          return;
        }
      }
    }
    if (gol && !this.parada) {
      d.alvo = this.comAMao(d);
      return;
    }
    if (this.parada) {
      d.alvo = { x: d.x, y: d.y, v: 1 };
      return;
    }
    // drible curto: quem tem ginga puxa para um lado e deixa o marcador um passo atrás
    const casa = d.lado === 0 ? d.x : CX - d.x;
    if (
      d.ginga <= 0 &&
      aperto < 3.2 &&
      casa > 42 &&
      this.controle > 0.35 &&
      this.sorte('gi') <
        (this.jogada?.j.id === 'isola' ? 0.25 : 0.1) *
          d.corpo.drible *
          (d.car.includes('driblador') ? 1.8 : 1) *
          (d.ordem?.decisao === 'arriscar' ? 2.2 : 1)
    ) {
      const m = this.maisPerto(d, (1 - d.lado) as Lado, true);
      if (m) {
        this.avisar(d, 'Drible');
        d.ginga = 0.9;
        m.tonto = 0.25 + 0.4 * limitar(0.5 + d.corpo.drible - m.corpo.marcacao, 0, 1);
        this.rumo = m.y > d.y ? -0.8 : 0.8;
      }
    }
    if (d.ginga > 0) {
      d.alvo = {
        x: limitar(d.x + Math.cos(this.rumo) * 7 * dir, 1.5, CX - 1.5),
        y: limitar(d.y + Math.sin(this.rumo) * 7, 1.5, CY - 1.5),
        v: d.vmax * 0.82,
      };
      return;
    }
    // ao dominar, primeiro protege e olha; sai para a frente quando há campo
    const recem = this.controle < 1.3 && !this.destino,
      deCostas = recem && aperto < 5;
    let melhor = -9,
      g = this.rumo;
    for (const a of [this.rumo, 0, 0.45, -0.45, 0.9, -0.9, 1.5, -1.5, 2.3, -2.3, 3.1]) {
      const x = d.x + Math.cos(a) * 7 * dir,
        y = d.y + Math.sin(a) * 7;
      if (x < 2 || x > CX - 2 || y < 2 || y > CY - 2) continue;
      const n =
        Math.min(9, this.aFrente(d, a)) * 0.1 +
        Math.cos(a) * (deCostas ? -0.2 : recem ? 0 : 0.26) +
        (this.valor({ x, y }, d.lado) - this.valor(d, d.lado)) * (recem ? 0.4 : 1.5) +
        (a === this.rumo ? 0.15 : 0) -
        (this.reservado({ x, y }, d) ? 1.2 : 0);
      if (n > melhor) {
        melhor = n;
        g = a;
      }
    }
    this.rumo = g;
    const campo = this.aFrente(d, g),
      v =
        aperto < 2.6
          ? 2.6
          : (campo > 9 ? (this.destino ? 5.6 : 4.6) : campo > 6 ? 3.8 : 2.6) *
            this.conduta[d.lado].conducao *
            (0.84 + 0.3 * d.corpo.conducao) *
            (recem ? 0.5 : 1);
    d.alvo = {
      x: limitar(d.x + Math.cos(g) * 7 * dir, 1.5, CX - 1.5),
      y: limitar(d.y + Math.sin(g) * 7, 1.5, CY - 1.5),
      v,
    };
  }
  /**
   * Bote tem consequência: quem encosta de verdade toma a bola ou fica para trás. Vale com a bola rolando solta; nos lances do motor o desfecho já é conhecido.
   * Na cara do gol sem chute à vista, o goleiro sai nos pés ou o zagueiro mais perto trava.
   */
  private colado = 0;
  private cara = 0;
  private folgaBote = 0;
  private dividir(dt: number) {
    this.folgaBote -= dt;
    const d = this.dono;
    const roteiro = !this.fundo;
    if (!d || (roteiro && !this.fila[0]?.solto) || this.parada || d.vaga.pos === 'GOL') {
      this.colado = this.cara = 0;
      return;
    }
    const outro = (1 - d.lado) as Lado,
      z = this.maisPerto(d, outro, true),
      g = z ? dist(z, d) : 99,
      seu = this.destino && this.urgencia > 0.3 ? this.destinoDe === d.lado : null;
    this.cara = (!roteiro || d !== this.chamado) && this.naCara() ? this.cara + dt : 0;
    if (roteiro && this.cara > 0) {
      this.travar(d, dt);
      return;
    }
    if (this.cara > (seu ? 0.55 : 0.3)) {
      const gk = this.goleiro(outro),
        quem = gk && dist(gk, d) < (z ? g + 3 : 99) && dist(gk, d) < 11 ? gk : z;
      this.cara = 0;
      if (quem && dist(quem, d) < 12) {
        this.fundo = true;
        this.fila = [
          this.disputa(() => [quem, d]),
          {
            t: 0,
            fim: () => {
              if (this.dono !== d) return;
              if (quem.vaga.pos === 'GOL') {
                this.aoSom('defesa');
                d.caido = 0.5;
                this.tomar(quem);
              } else this.roubar(quem, d);
            },
          },
        ];
        this.folgaBote = 2;
        return;
      }
    }
    this.colado =
      z && z.caido <= 0 && z.tonto <= 0 && g < 2
        ? this.colado + dt
        : Math.max(0, this.colado - dt * 2);
    if (!z || this.colado < 0.4 || this.folgaBote > 0) return;
    this.colado = 0;
    this.folgaBote = 1.2;
    const ganha = roteiro
      ? 0
      : seu === true
        ? 0.05
        : seu === false
          ? 0.95
          : limitar(
              0.52 + 0.7 * (z.corpo.marcacao - d.corpo.drible) - this.devePosse() * 0.05,
              0.15,
              0.85,
            );
    if (this.sorte('dv') < ganha) this.roubar(z, d);
    else {
      z.caido = 0.45;
      z.tonto = 0.8;
      d.ginga = 0.7;
      this.rumo = z.y > d.y ? -0.6 : 0.6;
    }
  }
  /** Num lance já contado, quem aparece livre na cara do gol sem ser o autor do chute é travado na hora: a bola espirra para um companheiro fora dali e o lance segue. */
  private travar(d: Agente, _dt: number) {
    const outro = (1 - d.lado) as Lado,
      gk = this.goleiro(outro),
      z = this.maisPerto(d, outro, true),
      quem = gk && z && dist(gk, d) < dist(z, d) ? gk : (z ?? gk);
    if (!quem) return;
    if (dist(quem, d) > 2 && this.cara < 1.1) {
      quem.alvo = { x: this.bola.x, y: this.bola.y, v: quem.vmax };
      return;
    }
    this.cara = 0;
    quem.alvo = null;
    d.caido = 0.6;
    const longe = (a: Agente) => !this.reservado(a, { ...a, id: '' }),
      t = [
        this.chamado,
        ...this.agentes
          .filter((a) => a.lado === d.lado && a !== d && a.vaga.pos !== 'GOL')
          .sort((a, b) => dist(a, d) - dist(b, d)),
      ].find(
        (a): a is Agente => !!a && a !== d && a.lado === d.lado && longe(a) && dist(a, d) < 40,
      );
    if (!t) return;
    const g = dist(t, this.bola) || 1,
      k = Math.min(1, 14 / g),
      p = { x: mistura(this.bola.x, t.x, k), y: mistura(this.bola.y, t.y, k) };
    this.aoSom('passe');
    this.sinal = { quem, texto: quem.vaga.pos === 'GOL' ? 'Abafou!' : 'Travou!', t: 1.3 };
    this.soltar(p, 12, 0.5);
    this.recebe = t;
    t.alvo = { ...p, em: (g * k) / 11 };
    this.folgaBote = 1.5;
  }
  /** Quem tem a bola está de frente para o gol, perto e com no máximo um rival no caminho. */
  naCara(): boolean {
    const d = this.dono;
    if (!d || d.vaga.pos === 'GOL' || this.parada) return false;
    const gx = this.golX(d.lado),
      q = Math.abs(d.x - gx);
    if (q > 18 || Math.abs(d.y - MEIO) > 13) return false;
    return (
      this.agentes.filter(
        (o) =>
          o.lado !== d.lado &&
          o.vaga.pos !== 'GOL' &&
          Math.abs(o.x - gx) < q &&
          dist(o, d) < 9 &&
          Math.abs(o.y - MEIO - (d.y - MEIO) * (Math.abs(o.x - gx) / Math.max(1, q))) < 1.6,
      ).length <= 1
    );
  }
  /** Frente do gol é de quem vai finalizar: num lance já contado, só ele recebe ou entra ali; sem lance à vista, ninguém é mandado para lá. */
  private reservado(p: P2, a: Agente): boolean {
    return (
      a !== this.chamado && Math.abs(p.x - this.golX(a.lado)) < 18 && Math.abs(p.y - MEIO) < 13
    );
  }
  /** Bola a menos de 24 m de um dos gols: falta comum aqui não é encenada, fica na narração. */
  pertoDoGol(): boolean {
    return Math.min(this.bola.x, CX - this.bola.x) < 24 && Math.abs(this.bola.y - MEIO) < 22;
  }
  /** De frente, a menos de 27 m e com um palmo de espaço: dá para arriscar. */
  podeArriscar(): boolean {
    const d = this.dono;
    return (
      !!d &&
      d.vaga.pos !== 'GOL' &&
      !this.parada &&
      this.controle > 0.3 &&
      Math.hypot(d.x - this.golX(d.lado), d.y - MEIO) < 27 &&
      Math.abs(d.y - MEIO) < 17 &&
      this.pressao(d) > 1.8
    );
  }
  private aFrente(d: Agente, g: number): number {
    const dir = d.lado === 0 ? 1 : -1,
      x = d.x + Math.cos(g) * 5 * dir,
      y = d.y + Math.sin(g) * 5;
    let m = 99;
    for (const o of this.agentes)
      if (o.lado !== d.lado && o.caido <= 0) m = Math.min(m, Math.hypot(o.x - x, o.y - y));
    return m;
  }

  /** Bola rolando por `dur` segundos. Com `quem`, só acaba quando a bola chega nele: é assim que o jogo caminha para o lance do motor. */
  private livre(dur: number, quem: Agente | null = null, zona: P2 | null = null): Passo {
    return {
      t: 0,
      solto: true,
      ini: () => {
        this.chamado = quem ?? this.chamado;
        if (zona) this.rumoA = zona;
      },
      roda: (dt, t) => {
        if (this.dono) {
          this.controle += dt;
          if (quem && this.dono === quem) return this.controle > 0.3;
          if (quem && t > 8 && this.controle > 0.4 && this.dono.lado === quem.lado) {
            this.tocar({ m: quem, ...this.encontro(this.bola, quem, quem) });
            return false;
          } // demorou: passe direto para ele, sem mágica
          if (quem && t > 16) {
            this.tomar(quem);
            return true;
          }
          if ((this.pensa -= dt) <= 0) {
            this.pensa = 0.14;
            this.decidir(quem, t, zona);
          }
          return !quem && t >= dur && !!this.dono;
        }
        const solta = this.maisPerto(this.bola, this.posse, true),
          r =
            this.recebe ??
            (quem && solta && !this.parada && dist(quem, this.bola) > dist(solta, this.bola) + 4
              ? solta
              : (quem ?? solta));
        if (!r) return true; // bola solta é de quem está mais perto
        const db = dist(r, this.bola);
        if (db < 1.9 && this.bola.z < 1.6 && (!this.voo || this.voo.t > this.voo.dur * 0.6)) {
          this.tomar(r);
          return false;
        }
        if (!this.voo) {
          this.recebe = r;
          r.alvo = { x: this.bola.x, y: this.bola.y, v: r.vmax };
          if (t > 9 + dur) this.tomar(r);
        }
        return false;
      },
    };
  }

  private entregar(quem: Agente, zona: P2 | null = null) {
    this.agora(() => {
      if (this.posse !== quem.lado && this.recebe !== quem)
        this.emSeguida(...this.perda(this.posse));
    });
    this.fila.push(this.livre(0, quem, zona));
  }

  private perda(lado: Lado, lateral = false, paciencia = 4.2): Passo[] {
    let jeito:
        | { tipo: 'desarme'; o: Agente }
        | { tipo: 'corte'; o: Agente; a: Agente; p: P2; v: number }
        | null = null,
      olha = 0;
    return [
      {
        t: 0,
        ini: () => {
          this.sobe[(1 - lado) as Lado] = Math.max(this.sobe[(1 - lado) as Lado], 2);
        },
        roda: (dt, t) => {
          const d = this.dono;
          if (!d) {
            const r = this.recebe ?? this.maisPerto(this.bola, lado, true);
            if (!r) return true;
            if (!this.voo) r.alvo = { x: this.bola.x, y: this.bola.y, v: r.vmax };
            if (dist(r, this.bola) < 1.9 && !this.voo) this.tomar(r);
            return t > 9;
          }
          if (d.lado !== lado) return true;
          // ninguém entrega a bola de graça: o time segue jogando até alguém roubar no corpo ou cortar um passe que dava para alcançar
          this.controle += dt;
          if ((olha -= dt) <= 0) {
            olha = 0.12;
            if (this.controle > 0.3 && d.vaga.pos !== 'GOL') {
              jeito = lateral && t > 0.6 ? null : this.comoPerde(d, t > paciencia);
              if (jeito || (lateral && t > 0.6)) return true;
            }
          }
          if ((this.pensa -= dt) <= 0) {
            this.pensa = 0.14;
            this.decidir(null, t, null);
          }
          return t > paciencia + 2.5 && this.controle > 0.5;
        },
        fim: () => {
          const d = this.dono;
          if (!d || d.lado !== lado) return;
          this.parada = 0;
          const outro = (1 - lado) as Lado,
            dir = lado === 0 ? 1 : -1,
            colegas = this.agentes.filter(
              (o) =>
                o.lado === lado &&
                o !== d &&
                o.vaga.pos !== 'GOL' &&
                dist(o, d) > 7 &&
                dist(o, d) < 42,
            );
          if (jeito?.tipo === 'desarme') {
            const o = jeito.o;
            this.emSeguida(
              this.disputa(() => [o, d]),
              { t: 0, fim: () => this.roubar(o, d) },
            );
            return;
          }
          this.aoSom('passe');
          if (jeito?.tipo === 'corte') {
            // o passe era para o companheiro; o rival leu antes e entrou na frente
            const { o, a, p, v } = jeito,
              dur = this.soltar(p, v);
            o.alvo = { ...p, em: dur };
            a.alvo = { ...p, em: dur * 1.35 };
            this.recebe = null;
            this.toques = 0;
            this.emSeguida(
              this.viagem(o, () => {
                a.alvo = null;
                this.tomar(o);
              }),
            );
            return;
          }
          if (lateral && colegas.length) {
            const a = colegas.sort(
                (p, q) =>
                  Math.min(p.y, CY - p.y) -
                  Math.min(q.y, CY - q.y) +
                  (dist(p, d) - dist(q, d)) * 0.4,
              )[0],
              borda = a.y < MEIO ? -1 : CY + 1,
              x = limitar(a.x + dir * 5, 3, CX - 3);
            a.alvo = { x, y: limitar(borda, 2, CY - 2), v: a.vmax * 0.9 };
            this.soltar({ x, y: borda }, 16);
            this.emSeguida(
              this.viagem(null, () => {
                a.alvo = null;
                this.posse = outro;
                this.bola.y = limitar(borda, 0.3, CY - 0.3);
                this.recebe = null;
              }),
              { t: 0, dur: 0.4 },
              {
                t: 0,
                roda: (_dt, t) => {
                  const r = this.maisPerto(this.bola, outro, true)!;
                  r.alvo = { x: this.bola.x, y: this.bola.y, v: 5.5 };
                  if (dist(r, this.bola) < 1.4 || t > 3) {
                    this.tomar(r);
                    this.parada = 1;
                    return true;
                  }
                  return false;
                },
              },
              { t: 0, dur: 0.5 },
            );
            return;
          }
          // sem saída: bola longa para o mais adiantado, dividida no alto com quem o marca
          const alvo = [...colegas].sort((p, q) => (q.x - p.x) * dir)[0];
          if (!alvo) return;
          const z = this.maisPerto(alvo, outro, true);
          if (!z) return;
          const p = {
              x: limitar(mistura(alvo.x, z.x, 0.6), 3, CX - 3),
              y: limitar(mistura(alvo.y, z.y, 0.6), 2, CY - 2),
            },
            g = dist(this.bola, p),
            v = 15 + g * 0.11,
            dur = this.soltar(p, v, Math.max(2, 1.23 * (g / v) ** 2), 1.2);
          z.alvo = { ...p, em: dur };
          alvo.alvo = { x: p.x - dir * 0.9, y: p.y + 0.9, em: dur };
          this.recebe = null;
          this.emSeguida(
            this.viagem(z, () => {
              alvo.alvo = null;
              this.tomar(z);
            }),
          );
        },
      },
    ];
  }

  /** Como a bola pode mudar de lado agora: desarme de quem está em cima, ou corte num passe que o rival alcança antes. */
  private comoPerde(
    d: Agente,
    forca: boolean,
  ):
    | { tipo: 'desarme'; o: Agente }
    | { tipo: 'corte'; o: Agente; a: Agente; p: P2; v: number }
    | null {
    const dir = d.lado === 0 ? 1 : -1,
      rivais = this.agentes.filter(
        (o) => o.lado !== d.lado && o.vaga.pos !== 'GOL' && o.caido <= 0,
      ),
      m = [...rivais].sort((a, b) => dist(a, d) - dist(b, d))[0];
    const aperto = m ? dist(m, d) : 99;
    if (m && aperto < (forca ? 7 : 3.6)) return { tipo: 'desarme', o: m };
    if (!forca && aperto > 4) return null; // livre, de cabeça erguida, ninguém erra esse passe
    let melhor: { tipo: 'corte'; o: Agente; a: Agente; p: P2; v: number } | null = null,
      nota = forca ? -0.45 : 0;
    for (const a of this.agentes) {
      if (a.lado !== d.lado || a === d || a.vaga.pos === 'GOL') continue;
      const dx = a.x - this.bola.x,
        dy = a.y - this.bola.y,
        g = Math.hypot(dx, dy);
      if (g < 9 || g > 34) continue;
      const v = limitar(7.5 + this.atrito * g * 1.05, 9.5, 18.5);
      for (const o of rivais) {
        const s = ((o.x - this.bola.x) * dx + (o.y - this.bola.y) * dy) / (g * g);
        if (s * g < 5 || s > 0.94) continue;
        const p = { x: this.bola.x + dx * s, y: this.bola.y + dy * s },
          q = dist(o, p);
        if (q < 0.6 && s * g < 8) continue;
        const sobra =
          rolar(s * g, v, this.atrito) -
          Math.max(0, q - 0.7) / (o.vmax * 0.72) -
          0.12 -
          Math.max(0, 2 - q) * 0.12 +
          (dx * dir > 4 ? 0.12 : -0.1) +
          0.15 * o.corpo.leitura; // passe em cima do rival não engana ninguém
        if (sobra > nota && sobra < 1.2) {
          nota = sobra;
          melhor = { tipo: 'corte', o, a, p, v };
        }
      }
    }
    return melhor;
  }

  /** Bola rasteira solta no jogo corrido não atravessa ninguém: quem está no caminho corta, conforme lê o jogo. */
  private cortar() {
    const v = this.voo;
    if (
      !v ||
      !this.fundo ||
      (this.destino && this.urgencia > 0.5) ||
      !this.recebe ||
      this.parada ||
      this.bola.z > 1 ||
      v.t < 0.22
    )
      return;
    for (const o of this.agentes) {
      if (
        o.lado === this.recebe.lado ||
        o.caido > 0 ||
        v.viu?.has(o) ||
        Math.hypot(o.x - this.bola.x, o.y - this.bola.y) > 1
      )
        continue;
      (v.viu ??= new Set()).add(o);
      if (this.sorte('ct') < 0.6 + 0.35 * o.corpo.leitura) {
        this.recebe.alvo = null;
        this.tomar(o);
        return;
      }
    }
  }

  /** O marcador toca na bola, ela espirra e fica com ele. */
  private roubar(quem: Agente, outro: Agente) {
    outro.caido = 0.6;
    const g = quem.lado === 0 ? 1 : -1;
    this.trocarPosse(quem.lado);
    this.recebe = null;
    this.soltar(
      {
        x: limitar(this.bola.x + g * 1.6, 1, CX - 1),
        y: limitar(this.bola.y + (this.sorte('q') - 0.5) * 3, 1, CY - 1),
      },
      9,
    );
    this.recebe = quem;
  }

  private fechado(a: P2, b: P2, lado: Lado): boolean {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      d2 = dx * dx + dy * dy || 1;
    return this.agentes.some((o) => {
      if (o.lado === lado) return false;
      const s = ((o.x - a.x) * dx + (o.y - a.y) * dy) / d2;
      return s > 0.12 && s < 0.9 && Math.hypot(a.x + dx * s - o.x, a.y + dy * s - o.y) < 1.5;
    });
  }

  private encontro(de: P2, para: Agente, pt: P2): { p: P2; v: number; alto: number } {
    const dir = para.lado === 0 ? 1 : -1,
      lim = this.impedimento(para.lado);
    const opcao = (desvio: number) => {
      let p: P2 = { x: para.x, y: para.y },
        v = 14,
        alto = 0;
      for (let i = 0; i < 3; i++) {
        const d = Math.max(4, dist(de, p)),
          longo = d > 32;
        v = longo ? 15 + d * 0.11 : limitar(7.5 + this.atrito * d * 1.05, 9.5, 18.5);
        const t = longo ? d / v : rolar(d, v, this.atrito),
          alcance = para.vmax * 0.75 * t,
          dq = dist(para, pt) || 1,
          f = Math.min(1, alcance / dq);
        alto = longo ? 1.23 * t * t : 0;
        p = { x: mistura(para.x, pt.x, f), y: mistura(para.y, pt.y, f) };
      }
      if ((p.x - lim) * dir > 7) p.x = lim + dir * 7;
      const dx = p.x - de.x,
        dy = p.y - de.y,
        d = Math.hypot(dx, dy) || 1;
      if (desvio) p = { x: p.x - (dy / d) * desvio, y: p.y + (dx / d) * desvio };
      if (d < 5) p = { x: de.x + (dx / d) * 5, y: de.y + (dy / d) * 5 };
      return { p: { x: limitar(p.x, 1.5, CX - 1.5), y: limitar(p.y, 1.5, CY - 1.5) }, v, alto };
    };
    const direto = opcao(0);
    if (direto.alto) return direto;
    let melhor = direto,
      nota = this.folga(de, direto.p, direto.v, para.lado);
    for (const s of [2.5, -2.5, 5, -5]) {
      const o = opcao(s),
        n = o.alto ? -9 : this.folga(de, o.p, o.v, para.lado);
      if (n > nota + 0.1) {
        nota = n;
        melhor = o;
      }
    }
    if (nota > 0) return melhor;
    const d = dist(de, direto.p),
      v = 14 + d * 0.1;
    return d > 7 ? { p: direto.p, v, alto: Math.max(1.8, 1.23 * (d / v) ** 2) } : melhor;
  }

  /** Com a bola no pé: domina, levanta a cabeça e anda um pouco com ela. Some a pressa quando ninguém aperta. */
  private dominar(quem: Agente, extra = 0) {
    let dur = 0.5;
    this.fila.push({
      t: 0,
      ini: () => {
        const rival = this.agentes.reduce(
            (m, o) => (o.lado !== quem.lado ? Math.min(m, dist(o, quem)) : m),
            99,
          ),
          dir = quem.lado === 0 ? 1 : -1;
        dur =
          quem.vaga.pos === 'GOL'
            ? 1.5
            : (rival < 3 ? 0.35 : rival < 7 ? 0.65 : 1.05) + this.sorte('d') * 0.5 + extra;
        if (quem.vaga.pos !== 'GOL' && rival > 3.5 && !this.parada)
          quem.alvo = {
            x: limitar(quem.x + dir * 6, 3, CX - 3),
            y: mistura(quem.y, quem.ty, 0.2),
            v: rival > 7 ? 3.6 : 2.4,
          };
      },
      roda: (_dt, t) => t >= dur,
      fim: () => {
        quem.alvo = null;
      },
    });
  }

  private viagem(para: Agente | null, fim: () => void): Passo {
    return {
      t: 0,
      roda: (_dt, t) => {
        if (this.voo) return false;
        if (!para) return true;
        if (dist(para, this.bola) < 2.2 || t > 7) return true;
        para.alvo = { x: this.bola.x, y: this.bola.y, v: para.vmax };
        return false;
      },
      fim,
    };
  }

  /** Quem não vai finalizar recebe fora da frente do gol: dali ele serve o companheiro, em vez de abrir mão de uma chance clara. */
  private foraDaFrente(a: Agente, p: P2 = a): P2 | null {
    const gx = this.golX(a.lado),
      dir = a.lado === 0 ? 1 : -1;
    if (Math.abs(p.x - gx) > 22 || Math.abs(p.y - MEIO) > 14) return null;
    return Math.abs(p.y - MEIO) > 6
      ? { x: gx - dir * limitar(Math.abs(p.x - gx), 6, 16), y: MEIO + Math.sign(p.y - MEIO) * 20 }
      : { x: gx - dir * 25, y: p.y };
  }
  private passe(de: Agente, para: Agente, pt: P2) {
    const z = this.foraDaFrente(de);
    if (z)
      this.fila.push({
        t: 0,
        roda: (_dt, t) => {
          if (this.dono !== de && this.recebe !== de) de.alvo = { ...z, v: de.vmax * 0.85 };
          return dist(de, z) < 5 || t > 1.6;
        },
      });
    this.entregar(de, z);
    if (z)
      this.fila.push({
        t: 0,
        roda: (_dt, t) => {
          de.alvo = { ...z, v: de.vmax * 0.7 };
          return this.dono !== de || dist(de, z) < 3 || t > 1.4;
        },
        fim: () => {
          de.alvo = null;
        },
      });
    this.agora(() => {
      this.chamado = para;
      this.rumoA = pt;
    });
    this.dominar(de);
    this.agora(() => {
      this.tocar({ m: para, ...this.encontro(this.bola, para, pt) });
      this.emSeguida(this.viagem(para, () => this.tomar(para)));
    });
  }

  // ------------------------------------------------------------ roteiro: um lance do motor vira ações
  executar(
    e: EventoPartida,
    adiante: EventoPartida[],
    jogador: (id: string) => Jogador | undefined,
  ) {
    if (this.fundo) {
      this.fundo = false;
      this.fila = [];
      if (this.voo && !this.recebe) {
        const z = { x: this.voo.x1, y: this.voo.y1 };
        this.recebe =
          this.agentes.find((a) => a.alvo?.em !== undefined && dist(a.alvo as P2, z) < 0.8) ??
          this.maisPerto(z, this.posse, true);
        if (this.recebe) this.recebe.alvo = { ...z, em: Math.max(0.1, this.voo.dur - this.voo.t) };
      }
    }
    this.destino = null;
    const prox: EventoPartida | undefined = adiante[0],
      quem = this.agente(e.jogadorId),
      outro = this.agente(e.outroId),
      pt = this.ponto(e);
    for (const a of this.agentes) if (a !== this.recebe && a !== this.dono) a.alvo = null;
    if (this.saiu() && !['escanteio', 'penalti', 'inicio', 'intervalo', 'fim'].includes(e.tipo))
      this.repor(
        ['defesa', 'bloqueio', 'desarme', 'falta'].includes(e.tipo)
          ? ((1 - e.lado) as Lado)
          : e.lado,
      );
    const fim = [e, ...adiante].findIndex((q) => FINAIS.has(q.tipo) || q.tipo === 'cruzamento'),
      corta = adiante
        .slice(0, Math.max(0, fim))
        .some((q) => ['passeErrado', 'desarme', 'falta'].includes(q.tipo));
    const lance = fim > 0 && !corta ? adiante[fim - 1] : null,
      aoContrario = lance?.tipo === 'defesa' || lance?.tipo === 'bloqueio';
    this.chamado = lance ? this.agente(aoContrario ? lance.outroId : lance.jogadorId) : null;
    this.rumoA = lance ? this.ponto(lance) : pt;
    switch (e.tipo) {
      case 'inicio':
        this.aoSom('apitoInicio');
        this.espera(1);
        break;
      case 'intervalo':
      case 'fim':
        this.aoSom(e.tipo === 'fim' ? 'apitoFinal' : 'apitoIntervalo');
        this.espera(1.2);
        break;
      case 'passe':
        if (quem && outro && lance && fim === 1 && this.chamado === outro)
          this.passe(quem, outro, this.rumoA!);
        else this.jogar(e.lado, 2.1);
        break;
      case 'conducao':
        this.jogar(e.lado, 1.9);
        break;
      case 'drible':
        this.jogar(e.lado, 0.7);
        this.conduzir();
        break;
      case 'passeErrado':
        if (quem) {
          if (e.texto) this.impedir(quem);
          else {
            const lat = this.sorte('lt') < 0.22 && prox?.tipo !== 'conducao' && !lance;
            this.agora(() => {
              if (this.posse === quem.lado) this.emSeguida(...this.perda(quem.lado, lat));
            });
            this.fila.push(this.livre(1));
          }
        }
        break;
      case 'desarme':
        if (quem) this.desarmar(quem);
        break;
      case 'cruzamento':
        if (quem) this.cruzar(quem, prox);
        break;
      case 'gol':
      case 'defesa':
      case 'fora':
      case 'bloqueio':
        this.finalizar(e, quem, outro, prox, pt);
        break;
      case 'falta':
        if (quem && outro) {
          const nomeado = prox && ['amarelo', 'vermelho', 'lesao'].includes(prox.tipo),
            foi = adiante.slice(0, 3).findIndex((q) => q.tipo === 'penalti'),
            naArea =
              foi >= 0 &&
              adiante.slice(0, foi).every((q) => ['amarelo', 'vermelho', 'lesao'].includes(q.tipo));
          let faz: Agente = quem,
            sofre: Agente = outro;
          if (naArea) {
            this.faltaNaArea(quem, outro);
            break;
          }
          this.jogar(outro.lado, 0.4);
          if (nomeado) this.entregar(outro, this.foraDaFrente(outro) ?? { x: outro.x, y: outro.y });
          this.agora(() => {
            if (!nomeado) {
              sofre = this.dono ?? outro;
              faz = this.maisPerto(this.bola, quem.lado, true) ?? quem;
            }
            this.emSeguida(this.disputa(() => [faz, sofre], true));
          });
          this.agora(() => {
            sofre.caido = 1.8;
            faz.caido = 0.5;
            this.dono = null;
            this.recebe = null;
            this.aoSom('apito');
            this.parada = 1;
          });
          this.espera(1.7);
          if (prox && FINAIS.has(prox.tipo))
            this.agora(() =>
              this.arrumarFalta(
                outro.lado,
                this.agente(
                  prox.tipo === 'defesa' || prox.tipo === 'bloqueio'
                    ? prox.outroId
                    : prox.jogadorId,
                ),
              ),
            );
          else if (prox?.tipo === 'cruzamento')
            this.agora(() => this.arrumarFalta(outro.lado, this.agente(prox.jogadorId)));
          else
            this.agora(() => {
              this.posse = outro.lado;
            });
        }
        break;
      case 'amarelo':
      case 'vermelho':
        if (quem) {
          this.agora(() => {
            this.cartao = {
              x: quem.x,
              y: quem.y,
              cor: e.tipo === 'amarelo' ? '#ffd43b' : '#ff4d4d',
              t: 1.8,
            };
          });
          this.espera(1.7, () => {
            if (e.tipo === 'vermelho') this.expulsar(quem.id, e.remaneja);
          });
        }
        break;
      case 'lesao':
        if (quem) {
          this.agora(() => {
            quem.caido = 1.8;
          });
          this.espera(1.8);
        }
        break;
      case 'substituicao': {
        const j = e.jogadorId && jogador(e.jogadorId);
        if (j && e.outroId) this.trocar(e.outroId, j);
        break;
      }
      case 'escanteio':
        this.arrumarEscanteio(e.lado, prox);
        break;
      case 'penalti':
        this.arrumarPenalti(e.lado, quem);
        break;
      default:
        break;
    }
  }

  private jogar(lado: Lado, dur: number) {
    this.agora(() => {
      if (this.posse !== lado) this.emSeguida(...this.perda(this.posse));
    });
    this.fila.push(this.livre(dur));
  }

  private conduzir() {
    let a: Agente | null = null,
      m: Agente | null = null,
      s = 1;
    this.fila.push({
      t: 0,
      ini: () => {
        a = this.dono;
        if (!a || a.vaga.pos === 'GOL') {
          a = null;
          return;
        }
        m = this.maisPerto(a, (1 - a.lado) as Lado, true);
        if (m && dist(m, a) > 9) m = null;
        s = a.y > (m?.y ?? MEIO) ? 1 : -1;
      },
      roda: (_dt, t) => {
        if (!a || !m || this.dono !== a) return true;
        const dir = a.lado === 0 ? 1 : -1,
          passou = (a.x - m.x) * dir > 0.8;
        a.alvo = {
          x: limitar(m.x + dir * (passou ? 8 : 2), 2, CX - 2),
          y: limitar(m.y + s * 3, 2, CY - 2),
          v: dist(a, m) < 4 ? a.vmax * 0.9 : 5,
        };
        if (dist(a, m) < 2.6 && m.caido <= 0) m.caido = 0.7;
        return passou || t > 2.2;
      },
      fim: () => {
        this.controle = 0;
      },
    });
  }

  private disputa(par: () => [Agente, Agente], foraDaArea = false): Passo {
    return {
      t: 0,
      roda: (_dt, t) => {
        const [marcador, portador] = par(),
          dir = portador.lado === 0 ? 1 : -1,
          d = dist(marcador, portador);
        const gol = this.golX(portador.lado),
          fundo = Math.abs(portador.x - gol) < 19 && Math.abs(portador.y - MEIO) < 22; // falta comum perto do gol acontece fora da área, não dentro dela
        portador.alvo =
          foraDaArea && fundo
            ? {
                x: gol - dir * 21,
                y: mistura(portador.y, portador.y > MEIO ? CY - 8 : 8, 0.3),
                v: 4.6,
              }
            : {
                x: portador.x + dir * 4,
                y: mistura(portador.y, marcador.y, 0.3),
                v: d > 7 ? 4 : 2.6,
              };
        marcador.alvo = { x: this.bola.x, y: this.bola.y, v: marcador.vmax * 0.95 };
        return (d < 1.8 && !(foraDaArea && fundo)) || t > (foraDaArea ? 3.4 : 2.4);
      },
      fim: () => {
        for (const a of par()) a.alvo = null;
      },
    };
  }

  private desarmar(ref: Agente) {
    this.agora(() => {
      if (this.posse === ref.lado) return; // já recuperou no lance anterior
      let quem: Agente = ref;
      this.emSeguida(this.livre(0.5), {
        t: 0,
        fim: () => {
          const outro = this.dono;
          if (!outro) return;
          quem = this.maisPerto(outro, ref.lado, true) ?? ref;
          this.emSeguida(
            this.disputa(() => [quem, outro]),
            { t: 0, fim: () => this.roubar(quem, outro) },
          );
        },
      });
    });
    this.fila.push(this.livre(1));
  }

  private impedir(quem: Agente) {
    this.jogar(quem.lado, 0.8);
    this.agora(() => {
      const d = this.dono;
      if (!d) return;
      const dir = d.lado === 0 ? 1 : -1,
        a = this.agentes
          .filter((o) => o.lado === d.lado && o !== d && o.vaga.pos !== 'GOL')
          .sort((p, q) => (q.x - p.x) * dir)[0];
      if (!a) return;
      const p = {
        x: limitar(Math.max(a.x * dir, this.impedimento(d.lado) * dir) * dir + dir * 6, 4, CX - 4),
        y: a.y,
      };
      this.aoSom('passe');
      const dur = this.soltar(p, 19, 3.5);
      a.alvo = { ...p, em: dur };
      this.recebe = a;
      this.emSeguida(
        this.viagem(a, () => {
          this.aoSom('apito');
          this.recebe = null;
          this.parada = 1;
        }),
        {
          t: 0,
          dur: 0.9,
          fim: () => {
            a.alvo = null;
            this.posse = (1 - d.lado) as Lado;
          },
        },
      );
    });
  }

  /** Pênalti tem de ser visto: o atacante entra na área com a bola, o defensor chega atrasado e o derruba ali dentro. */
  private faltaNaArea(faz: Agente, sofre: Agente) {
    const gx = this.golX(sofre.lado),
      dir = sofre.lado === 0 ? 1 : -1,
      s = this.sorte('pa'),
      alvo: P2 = { x: gx - dir * (7 + s * 5), y: MEIO + (this.sorte('pb') - 0.5) * 22 },
      dentro = (p: P2) => Math.abs(p.x - gx) < 15 && Math.abs(p.y - MEIO) < 19;
    this.jogar(sofre.lado, 0.3); // quem vai sofrer a falta corre para perto da área e recebe lá
    const perto: P2 = { x: gx - dir * 20, y: alvo.y },
      corre =
        (r: Passo['roda']): Passo['roda'] =>
        (dt, t) => {
          if (this.dono !== sofre && this.recebe !== sofre)
            sofre.alvo = { ...perto, v: sofre.vmax * 0.95 };
          return r!(dt, t);
        };
    this.fila.push({ t: 0, roda: corre((_dt, t) => dist(sofre, perto) < 14 || t > 9) });
    this.agora(() => {
      if (this.posse !== sofre.lado && this.recebe !== sofre)
        this.emSeguida(...this.perda(this.posse));
    });
    const l = this.livre(0, sofre, perto);
    this.fila.push({ ...l, roda: corre(l.roda) });
    this.fila.push({
      t: 0,
      ini: () => {
        this.parada = 0;
      },
      roda: (_dt, t) => {
        if (this.dono !== sofre) this.tomar(sofre);
        sofre.caido = 0;
        sofre.alvo = { ...alvo, v: sofre.vmax * 0.86 };
        faz.alvo = {
          x: sofre.x + dir * (dentro(sofre) ? 0.6 : 3),
          y: mistura(sofre.y, MEIO, 0.12),
          v: faz.vmax,
        };
        return (dentro(sofre) && (dist(faz, sofre) < 1.9 || dist(sofre, alvo) < 1.2)) || t > 14;
      },
      fim: () => {
        sofre.alvo = faz.alvo = null;
      },
    });
    this.fila.push({
      t: 0,
      roda: (_dt, t) => {
        sofre.alvo = { x: sofre.x + dir * 0.8, y: sofre.y, v: 2.2 };
        faz.alvo = { x: this.bola.x, y: this.bola.y, v: faz.vmax };
        return dist(faz, sofre) < 1.7 || t > 1.4;
      },
      fim: () => {
        sofre.alvo = faz.alvo = null;
        sofre.caido = 2.2;
        faz.caido = 0.7;
        this.dono = null;
        this.recebe = null;
        this.aoSom('apito');
        this.parada = 1;
        this.sinal = { quem: sofre, texto: 'Pênalti!', t: 2 };
      },
    });
    this.espera(2);
  }

  private irAte(quem: Agente, max: number): Passo {
    return {
      t: 0,
      roda: (_dt, t) => {
        quem.alvo = { x: this.bola.x, y: this.bola.y, v: 6.2 };
        return (dist(quem, this.bola) < 1.6 && !this.voo) || t > max + 1.2;
      },
      fim: () => {
        if (dist(quem, this.bola) < 6) this.tomar(quem);
        quem.alvo = null;
      },
    };
  }

  private cruzar(quem: Agente, prox?: EventoPartida) {
    const parada =
      this.parada > 0 &&
      this.posse === quem.lado &&
      Math.abs(this.golX(quem.lado) - this.bola.x) < 46; // bola parada do outro time não serve: ele cobra e a bola precisa ser recuperada
    if (parada) {
      const bate =
        dist(quem, this.bola) < 15 ? quem : (this.maisPerto(this.bola, quem.lado, true) ?? quem);
      this.fila.push({
        t: 0,
        roda: (_dt, t) => {
          bate.alvo = { x: this.bola.x - (quem.lado === 0 ? 0.6 : -0.6), y: this.bola.y, v: 5.5 };
          return dist(bate, this.bola) < 1.5 || t > 2.5;
        },
        fim: () => {
          bate.alvo = null;
        },
      });
    }
    const conclui =
      prox && FINAIS.has(prox.tipo)
        ? this.agente(
            prox.tipo === 'defesa' || prox.tipo === 'bloqueio' ? prox.outroId : prox.jogadorId,
          )
        : null;
    const s = this.sorte('c'),
      dir = quem.lado === 0 ? 1 : -1,
      gx = this.golX(quem.lado);
    const zona = { x: gx - dir * (6.5 + s * 4.5), y: MEIO + (this.sorte('z') - 0.5) * 9 };
    // o cruzamento espera quem vai concluir: ele ataca a bola em corrida, e ela sai quando dá para os dois se encontrarem
    const voa = () => Math.max(0.6, dist(this.bola, zona) / 18),
      alcanca = () => (conclui ? conclui.vmax * 0.82 * voa() : 99),
      chega = () => !conclui || dist(conclui, zona) < alcanca() + 0.8,
      espera2: P2 = { x: zona.x - dir * 9, y: mistura(zona.y, CY - quem.y, 0.25) };
    const ataca = () => {
      if (conclui && conclui !== quem)
        conclui.alvo = {
          ...(dist(conclui, espera2) < 2.5 || (conclui.x - espera2.x) * dir > 0
            ? { x: conclui.x, y: conclui.y, v: 1.2 }
            : { ...espera2, v: conclui.vmax * 0.92 }),
        };
    };
    if (!parada) {
      // cruzamento sai de perto da área: quem vai cruzar sobe pela ponta enquanto o time troca passes, e recebe lá
      const d0 = quem.lado === 0 ? 1 : -1,
        ala: P2 = { x: this.golX(quem.lado) - d0 * 25, y: quem.y > MEIO ? CY - 9 : 9 };
      const vem = () => {
        if (
          conclui &&
          conclui !== quem &&
          conclui !== this.dono &&
          conclui !== this.recebe &&
          dist(conclui, espera2) > 5
        )
          conclui.alvo = { ...espera2, v: conclui.vmax * 0.85 };
      }; // quem conclui já ataca a área
      if (dist(quem, ala) > 16) {
        this.jogar(quem.lado, 0.2);
        const l = this.livre(0.2);
        this.fila.push({
          ...l,
          roda: (dt, t) => {
            if (this.dono !== quem && this.recebe !== quem)
              quem.alvo = { ...ala, v: quem.vmax * 0.88 };
            vem();
            return l.roda!(dt, t) && (dist(quem, ala) < 15 || t > 7);
          },
        });
      }
      this.agora(vem);
      this.entregar(quem, ala);
    }
    if (!parada)
      this.fila.push({
        t: 0,
        ini: () => {
          const borda = quem.y > MEIO ? CY - 6 : 6;
          quem.alvo = {
            x: limitar(gx - dir * 11, 6, CX - 6),
            y: Math.abs(quem.y - MEIO) > 14 ? borda : MEIO + (quem.y > MEIO ? 19 : -19),
            v: quem.vmax * 0.8,
          };
        },
        roda: (_dt, t) => {
          const perto = Math.abs(gx - quem.x) < 31;
          if (t > 1.2 && perto && quem.alvo) quem.alvo.v = 2.6;
          ataca();
          return perto ? (t > 0.9 && chega()) || t > 5 : t > 6.5;
        },
        fim: () => {
          quem.alvo = null;
        },
      });
    else
      this.fila.push({
        t: 0,
        roda: (_dt, t) => {
          ataca();
          return (t > 0.8 && chega()) || t > 1.8;
        },
      });
    this.agora(() => {
      const recebe = conclui ?? this.maisPerto(zona, (1 - quem.lado) as Lado, true);
      if (conclui) {
        const g = dist(conclui, zona),
          m = alcanca();
        if (g > m) {
          const f = m / g;
          zona.x = mistura(conclui.x, zona.x, f);
          zona.y = mistura(conclui.y, zona.y, f);
        }
      }
      this.aoSom('chute');
      if (Math.abs(this.bola.y - zona.y) > 22) this.virou = this.t;
      const dur = this.soltar(zona, 18, 3.4, conclui ? 1.9 : 1.2);
      if (recebe) recebe.alvo = { ...zona, em: dur };
      for (const a of this.agentes)
        if (a !== recebe && a.vaga.pos !== 'GOL' && dist(a, zona) < 9)
          a.alvo = { x: mistura(a.x, zona.x, 0.5), y: mistura(a.y, zona.y, 0.5), v: 4.5 };
      this.recebe = conclui;
      if (this.posse !== quem.lado) this.trocarPosse(quem.lado);
      this.emSeguida(
        this.viagem(recebe, () => {
          this.parada = 0;
          for (const a of this.agentes) a.alvo = null;
          if (recebe) this.tomar(recebe);
        }),
      );
    });
  }

  private finalizar(
    e: EventoPartida,
    quem: Agente | null,
    outro: Agente | null,
    prox: EventoPartida | undefined,
    pt: P2,
  ) {
    const contra = e.tipo === 'defesa' || e.tipo === 'bloqueio',
      ataque = (contra ? 1 - e.lado : e.lado) as Lado,
      chutador = contra ? outro : quem;
    if (!chutador) return;
    const gx = this.golX(ataque),
      dir = ataque === 0 ? 1 : -1,
      gk = this.goleiro((1 - ataque) as Lado);
    const h = this.sorte('g'),
      penalti = this.parada === 2,
      falta = this.parada === 1 && this.posse === ataque && Math.abs(gx - this.bola.x) < 40,
      esc = penalti ? this.cantoPenalti : null,
      queda = this.voo ? { x: this.voo.x1, y: this.voo.y1 } : this.bola,
      cabeceio =
        !this.parada &&
        this.bola.z > 1 &&
        this.posse === ataque &&
        Math.hypot(queda.x - gx, queda.y - MEIO) < 17; // bola alta no meio do campo não é cabeçada
    this.cantoPenalti = null;
    if (gk && !penalti)
      this.agora(() => {
        const a = Math.atan2(pt.y - MEIO, (pt.x - gx) * -dir || 1),
          sai = limitar(Math.hypot(pt.x - gx, pt.y - MEIO) * 0.16, 1.2, 4.2);
        gk.alvo = {
          x: gx - dir * Math.max(1, Math.cos(a) * sai),
          y: MEIO + Math.sin(a) * sai,
          v: gk.vmax * 1.05,
        };
      });
    const canto = esc ? (esc === 'meio' ? 0 : (esc === 'esq' ? 1 : -1) * dir) : h > 0.5 ? 1 : -1;
    if (penalti || falta)
      this.fila.push({
        t: 0,
        ini: () => {
          chutador.alvo = { x: this.bola.x - dir * 0.7, y: this.bola.y, v: 5 };
        },
        roda: (_dt, t) => (t > 0.5 && dist(chutador, this.bola) < 1.2) || t > 2.2,
      });
    else {
      // chute sai de onde o lance aconteceu: antes, o time leva a bola para o ataque e quem vai concluir chega lá
      const noGol = Math.hypot(pt.x - gx, pt.y - MEIO),
        perto = (folga: number) =>
          Math.hypot(chutador.x - gx, chutador.y - MEIO) < Math.min(33, noGol + folga);
      if (!cabeceio && !perto(12)) {
        this.jogar(ataque, 0.2);
        const l = this.livre(0.2);
        this.fila.push({
          ...l,
          roda: (dt, t) => {
            if (this.dono !== chutador && this.recebe !== chutador) {
              const lim = this.impedimento(ataque);
              chutador.alvo = {
                x: (pt.x - lim) * dir > 0 ? lim : pt.x,
                y: pt.y,
                v: chutador.vmax * 0.86,
              };
            }
            return l.roda!(dt, t) && (perto(12) || t > 12);
          },
        });
      }
      if (!cabeceio) this.entregar(chutador, pt);
      this.fila.push({
        t: 0,
        ini: () => {
          const d = dist(chutador, pt),
            f = Math.min(1, 9 / (d || 1));
          if (!cabeceio)
            chutador.alvo = {
              x: mistura(chutador.x, pt.x, f),
              y: mistura(chutador.y, pt.y, f),
              v: chutador.vmax * 0.85,
            };
        },
        roda: (_dt, t) => {
          if (!cabeceio && !perto(6) && t < 13) {
            chutador.alvo = { x: pt.x, y: pt.y, v: chutador.vmax * 0.8 };
            return false;
          }
          const pronto = !chutador.alvo || dist(chutador, chutador.alvo) < 0.9 || t > 1.5;
          if (pronto && !cabeceio && gk && t < 3.2 && dist(gk, { x: gx, y: MEIO }) > 5.5) {
            chutador.alvo = {
              x: gx - dir * Math.max(8, Math.abs(gx - chutador.x) - 2),
              y: chutador.y,
              v: 2.8,
            };
            return false;
          }
          return pronto;
        },
        fim: () => {
          chutador.alvo = null;
        },
      }); // ajeita a bola enquanto o goleiro se coloca
    }
    this.agora(() => {
      this.aoSom('chute');
      this.parada = 0;
      chutador.alvo = null;
      const longe = Math.hypot(gx - this.bola.x, MEIO - this.bola.y),
        v = limitar(20 + longe * 0.25, 21, 28);
      if (e.tipo === 'bloqueio' && quem) {
        const z =
          dist(quem, this.bola) < 7
            ? quem
            : (this.maisPerto({ x: this.bola.x + dir * 3, y: this.bola.y }, quem.lado, true) ??
              quem);
        const p = { x: this.bola.x + dir * 3.2, y: mistura(this.bola.y, MEIO, 0.15) };
        z.alvo = { ...p, em: 0.22 };
        this.soltar(p, 20);
        this.emSeguida(
          this.viagem(null, () => {
            z.alvo = null;
            if (prox?.tipo === 'escanteio')
              this.soltar({ x: gx + dir * 2, y: quem.y > MEIO ? CY - 12 : 12 }, 14, 2);
            else if (dist(z, this.bola) < 2.6) this.tomar(z);
            else {
              const pega = this.maisPerto(this.bola, z.lado, true) ?? z;
              this.trocarPosse(z.lado);
              this.soltar(
                {
                  x: limitar(mistura(this.bola.x, pega.x, 0.6) + dir * 0.5, 1, CX - 1),
                  y: mistura(this.bola.y, pega.y, 0.6),
                },
                8,
              );
              this.recebe = pega;
              this.emSeguida(this.irAte(pega, 3));
            }
          }),
          { t: 0, dur: 0.5, roda: () => !this.voo },
        );
        return;
      }
      if (e.tipo === 'gol') {
        const y = MEIO + canto * (1.5 + h * 1.6),
          pulo = penalti && h > 0.35 ? (canto === 0 ? 1 : -canto) : canto;
        const dur = this.soltar({ x: gx + dir * 1.5, y }, v, 0.5, 0.4 + h);
        if (gk)
          gk.alvo = { x: gx - dir * 0.7, y: MEIO + pulo * (penalti ? 2.4 : 1.5), em: dur * 1.25 };
        this.emSeguida(
          this.viagem(null, () => {
            this.rede = 1;
            this.aoSom('gol');
            this.festa(chutador);
          }),
          { t: 0, dur: 4 },
        );
        return;
      }
      if (e.tipo === 'defesa' && gk) {
        const y = MEIO + canto * (0.5 + h * 2.3),
          p = { x: gx - dir * 1, y },
          rebote =
            prox &&
            (prox.tipo === 'escanteio' || (prox.jogadorId !== gk.id && prox.lado === ataque));
        const dur = this.soltar(p, v, 0.4, 0.8);
        gk.alvo = { ...p, em: dur * 0.95 };
        this.emSeguida(
          this.viagem(null, () => {
            this.aoSom('defesa');
            gk.alvo = null;
            gk.vx *= 0.15;
            gk.vy *= 0.3;
            if (prox?.tipo === 'escanteio')
              this.soltar({ x: gx + dir * 2.5, y: MEIO + canto * 9 }, 13, 0.8);
            else if (rebote) {
              // o goleiro solta: todo mundo por perto vai na bola, atacantes e defensores
              const p = { x: gx - dir * (7 + h * 4), y: MEIO + canto * (3 + h * 5) };
              this.soltar(p, 11, 0.6);
              this.sinal = { quem: gk, texto: 'Rebote!', t: 1.6 };
              for (const l of [0, 1] as const)
                this.agentes
                  .filter((a) => a.lado === l && a.vaga.pos !== 'GOL')
                  .sort((a, b) => dist(a, p) - dist(b, p))
                  .slice(0, l === ataque ? 2 : 3)
                  .forEach((a, i) => {
                    a.alvo = {
                      x: p.x + (l === ataque ? 0 : -dir * (0.8 + i)) * (l === ataque ? 1 : -1),
                      y: p.y + (i - 1) * 1.6,
                      v: a.vmax * 0.95,
                    };
                  });
            } else if (dist(gk, this.bola) < 2.6) this.tomar(gk);
            else {
              this.soltar({ x: gx - dir * 3.5, y: mistura(this.bola.y, gk.y, 0.5) }, 6, 0.2);
              this.emSeguida(this.irAte(gk, 3));
            } // espalmou: vai buscar a bola que ficou viva
          }),
          { t: 0, dur: rebote ? 0.5 : 1.6 },
        );
        return;
      }
      const rente = (e.xg ?? 0) >= 0.2,
        cima = h > 0.62,
        y = MEIO + canto * (cima ? h * 3 : rente ? 4.3 : 5 + h * 5);
      const dur = this.soltar({ x: gx + dir * 4, y }, v, 0.4, cima ? 3.6 : 0.6);
      if (gk) gk.alvo = { x: gx - dir * 0.8, y: MEIO + canto * 1.8, em: dur * 1.2 };
      this.emSeguida(
        this.viagem(null, () => this.aoSom(rente ? 'trave' : 'quase')),
        {
          t: 0,
          dur: 1,
          fim: () => {
            if (gk) {
              gk.alvo = null;
              this.queda = null;
              this.bola = { x: gx - dir * 5.5, y: MEIO + canto * 5, z: 0, giro: 0 };
              this.posse = gk.lado;
            }
          },
        },
        ...(gk ? [this.irAte(gk, 2.4), { t: 0, dur: 0.9 }] : []),
      );
    });
  }

  private festa(autor: Agente) {
    const canto = { x: autor.lado === 0 ? CX - 7 : 7, y: autor.y > MEIO ? CY - 5 : 5 };
    for (const a of this.agentes) {
      if (a.vaga.pos === 'GOL') {
        a.alvo = null;
        continue;
      }
      if (a.lado !== autor.lado) {
        a.alvo = { x: a.x + (a.lado === 0 ? -8 : 8), y: a.y, v: 1.6 };
        continue;
      }
      const g = a.semente * Math.PI * 2;
      a.alvo =
        a === autor
          ? { ...canto, v: 6.5 }
          : {
              x: canto.x + Math.cos(g) * 3,
              y: limitar(canto.y + Math.sin(g) * 3, 1, CY - 1),
              v: 5.6,
            };
      a.vibra = 4;
    }
  }

  // ------------------------------------------------------------ bolas paradas (com corte de imagem, como na TV)
  /** Escanteio marcado com a bola longe da linha: antes ela chega lá de verdade, num lançamento que o zagueiro corta para fora. */
  private ateOFundo(lado: Lado) {
    const rival = (1 - lado) as Lado,
      gx = this.golX(lado),
      dir = lado === 0 ? 1 : -1;
    let tentou = 0;
    const lancar = (): void => {
      const d = this.dono;
      if (!d || d.lado !== lado) {
        // a bola sobrou dividida: quem ataca chega nela primeiro
        const q = this.maisPerto(this.bola, lado, true);
        if (q && tentou++ < 2) {
          this.dono = null;
          this.emSeguida(this.irAte(q, 3), { t: 0, fim: lancar });
        }
        return;
      }
      this.parada = 0;
      const s = d.y > MEIO ? 1 : -1,
        ponta = { x: gx - dir * 9, y: MEIO + s * 17 },
        z = this.maisPerto(ponta, rival, true);
      if (!z) return;
      const longe = dist(this.bola, z),
        alcance = Math.min(9, longe * 0.4),
        k = Math.min(1, alcance / (dist(z, ponta) || 1)),
        p = { x: mistura(z.x, ponta.x, k), y: mistura(z.y, ponta.y, k) };
      const g = dist(this.bola, p),
        v = 15 + g * 0.11,
        dur = this.soltar(p, v, Math.max(1.5, 1.23 * (g / v) ** 2), 1.2),
        corre = this.maisPerto(p, lado, true, d);
      this.aoSom('passe');
      this.recebe = null;
      z.alvo = { ...p, em: dur };
      if (corre) corre.alvo = { x: p.x - dir * 1.2, y: p.y - s, em: dur * 1.05 };
      this.emSeguida(
        this.viagem(z, () => {
          if (corre) corre.alvo = null;
          z.alvo = null;
          this.dono = null;
          this.sinal = { quem: z, texto: 'Cortou!', t: 1.3 };
          this.aoSom('passe');
          this.soltar(
            { x: gx + dir * 2, y: MEIO + s * limitar(Math.abs(p.y - MEIO) + 3, 9, 28) },
            14,
            1.4,
          );
          this.emSeguida({ t: 0, roda: () => !this.voo }, { t: 0, dur: 0.4 });
        }),
      );
    };
    this.agora(() => {
      const b = this.bola,
        d = this.dono;
      if (!this.corrido || b.x < 0 || b.x > CX || b.y < 0 || b.y > CY) return;
      if ((d?.lado ?? this.posse) === rival)
        this.emSeguida(...this.perda(rival, false, 2.2), { t: 0, fim: lancar });
      else if (d) lancar();
      else {
        const q = this.maisPerto(b, lado, true);
        if (q) this.emSeguida(this.irAte(q, 3), { t: 0, fim: lancar });
      }
    });
  }
  private arrumarEscanteio(lado: Lado, prox?: EventoPartida) {
    this.ateOFundo(lado);
    this.agora(() =>
      this.arrumar(() => {
        const perto = this.bola.y;
        this.limparBola(lado);
        const gx = this.golX(lado),
          dir = lado === 0 ? 1 : -1,
          cobrador = this.agente(prox?.jogadorId) ?? this.maisPerto(this.bola, lado, true),
          py = perto > MEIO ? CY - 0.4 : 0.4,
          s = py > MEIO ? 1 : -1;
        this.bola = { x: gx - dir * 0.4, y: py, z: 0, giro: 0 };
        const areaA = [
            [10, 0],
            [9, 5],
            [8, -6],
            [12, -3],
            [11, 8],
          ],
          sobra = [
            [21, -4],
            [24, 9],
            [46, -6],
            [48, 8],
          ],
          areaD = [
            [1, 3.4],
            [5, 5],
            [5, 1],
            [5, -3],
            [8, 7],
            [8, 2.5],
            [9, -2],
            [8, -7],
            [17, 2],
            [30, 0],
          ];
        const at = this.agentes
            .filter((a) => a.lado === lado && a !== cobrador && a.vaga.pos !== 'GOL')
            .sort((a, b) => altura(b) - altura(a)),
          de = this.agentes
            .filter((a) => a.lado !== lado && a.vaga.pos !== 'GOL')
            .sort((a, b) => a.vaga.x - b.vaga.x);
        for (const [l, vaga] of [
          [at, (i: number) => (i < 5 ? areaA[i] : (sobra[i - 5] ?? [50, 0]))],
          [de, (i: number) => areaD[i] ?? [22, 0]],
        ] as [Agente[], (i: number) => number[]][])
          this.semCruzar(
            l.map((a, i) => ({ a, p: { x: gx - dir * vaga(i)[0], y: MEIO + s * vaga(i)[1] } })),
          ).forEach(({ a, p }) => this.por(a, p));
        this.goleiros(lado);
        if (cobrador) this.por(cobrador, { x: gx + dir * 0.6, y: py + s * 0.5 });
      }),
    );
    this.fila.push(this.chegarem());
    function altura(a: Agente) {
      return (a.vaga.pos === 'ZAG' ? 2 : a.vaga.pos === 'ATA' ? 1.8 : 1) + a.semente * 0.5;
    }
  }

  private limparBola(lado: Lado) {
    this.voo = null;
    this.dono = null;
    this.recebe = null;
    if (!this.andando) this.corte = 1;
    this.posse = lado;
    this.parada = 1;
    for (const a of this.agentes) {
      a.alvo = null;
      a.caido = 0;
    }
  }
  private goleiros(ataque: Lado) {
    const g1 = this.goleiro((1 - ataque) as Lado),
      g2 = this.goleiro(ataque),
      gx = this.golX(ataque),
      dir = ataque === 0 ? 1 : -1;
    if (g1) this.por(g1, { x: gx - dir * 1.2, y: MEIO });
    if (g2) this.por(g2, { x: ataque === 0 ? 16 : CX - 16, y: MEIO });
  }

  /** Os dois zagueiros, e os dois laterais, não trocam de lado por causa de uma bola parada: cada um fica com a vaga do lado em que joga. */
  private semCruzar(l: { a: Agente; p: P2 }[]) {
    const lat = (a: Agente) => (a.vaga.y - 3.5) * (a.lado === 0 ? 1 : -1),
      tipo = (a: Agente) =>
        a.vaga.pos === 'LD' || a.vaga.pos === 'LE' ? 'L' : a.vaga.pos === 'ZAG' ? 'Z' : '';
    for (const t of ['Z', 'L']) {
      const g = l.filter((x) => tipo(x.a) === t),
        ps = g.map((x) => x.p).sort((p, q) => p.y - q.y);
      [...g]
        .sort((x, y) => lat(x.a) - lat(y.a))
        .forEach((x, i) => {
          x.p = ps[i];
        });
    }
    return l;
  }
  private arrumarFalta(lado: Lado, cobrador: Agente | null) {
    this.arrumar(() => this.montarFalta(lado, cobrador));
  }
  private montarFalta(lado: Lado, cobrador: Agente | null) {
    const b = { x: this.bola.x, y: this.bola.y };
    this.limparBola(lado);
    this.bola = { ...b, z: 0, giro: 0 };
    const gx = this.golX(lado),
      dir = lado === 0 ? 1 : -1,
      d = Math.hypot(gx - b.x, MEIO - b.y) || 1,
      ux = (gx - b.x) / d,
      uy = (MEIO - b.y) / d,
      n = d > 33 ? 0 : Math.abs(b.y - MEIO) < 16 ? 4 : 2;
    if (d > 40) {
      // longe do gol: os dois times na forma de sempre, com o adversário a dez passos da bola
      this.foco = { ...b };
      for (const a of this.agentes) {
        if (a === cobrador) continue;
        const q = this.lugar(a),
          r = Math.hypot(q.x - b.x, q.y - b.y);
        this.por(
          a,
          a.lado !== lado && r < 9.5
            ? { x: b.x + ux * 9.5, y: b.y + uy * 9.5 + (q.y < b.y ? -2 : 2) }
            : q,
        );
      }
      if (cobrador) this.por(cobrador, { x: b.x - dir * 2, y: b.y + 0.8 });
      this.emSeguida(this.chegarem(2.6));
      return;
    }
    const de = this.agentes
        .filter((a) => a.lado !== lado && a.vaga.pos !== 'GOL')
        .sort((a, c) => c.vaga.x - a.vaga.x),
      at = this.agentes
        .filter((a) => a.lado === lado && a !== cobrador && a.vaga.pos !== 'GOL')
        .sort((a, c) => c.vaga.x - a.vaga.x);
    const linha = limitar(Math.abs(gx - b.x) - 7, 8, 18);
    this.semCruzar(
      de.map((a, i) => ({
        a,
        p:
          i < n
            ? {
                x: b.x + ux * 9.15 - uy * (i - (n - 1) / 2) * 2,
                y: b.y + uy * 9.15 + ux * (i - (n - 1) / 2) * 2,
              }
            : { x: gx - dir * linha, y: MEIO + (i - n - (de.length - n - 1) / 2) * 5.5 },
      })),
    ).forEach(({ a, p }) => this.por(a, p));
    this.semCruzar(
      at.map((a, i) => ({
        a,
        p:
          i < 5
            ? { x: gx - dir * (linha + 2.2), y: MEIO + (i - 2) * 5.5 + 2.75 }
            : { x: b.x - dir * (6 + (i - 5) * 9), y: MEIO + (i % 2 ? 9 : -9) },
      })),
    ).forEach(({ a, p }) => this.por(a, p));
    this.goleiros(lado);
    if (cobrador) this.por(cobrador, { x: b.x - dir * 3, y: b.y + 1.2 });
    this.emSeguida(this.chegarem(), { t: 0, dur: 0.5 });
  }

  private arrumarPenalti(lado: Lado, cobrador: Agente | null) {
    this.agora(() =>
      this.arrumar(() => {
        this.limparBola(lado);
        this.parada = 2;
        this.aoSom('apito');
        const gx = this.golX(lado),
          dir = lado === 0 ? 1 : -1;
        this.bola = { x: gx - dir * 11, y: MEIO, z: 0, giro: 0 };
        // na meia-lua os dois times se misturam, atrás de vagas para o rebote; dois de cada ficam para trás
        const time = (l: Lado) =>
            this.agentes
              .filter((a) => a.lado === l && a.vaga.pos !== 'GOL' && a !== cobrador)
              .sort((p, q) => (l === lado ? q.vaga.x - p.vaga.x : p.vaga.x - q.vaga.x)),
          at = time(lado),
          de = time((1 - lado) as Lado);
        const perto = [
          ...de.slice(0, 7).map((a, i) => ({ a, k: i * 2 })),
          ...at.slice(0, 6).map((a, i) => ({ a, k: i * 2 + 1 })),
        ].sort((p, q) => p.k - q.k);
        perto.forEach(({ a }, i, l) => {
          const g = (i / (l.length - 1) - 0.5) * 2,
            arco = Math.sqrt(Math.max(0, 1 - ((g * 17) / 9.4) ** 2)) * 3.9;
          this.por(a, { x: gx - dir * (17.6 + arco + a.semente * 1.4), y: MEIO + g * 17 });
        });
        at.slice(6).forEach((a, i) =>
          this.por(a, { x: gx - dir * (34 + i * 12), y: MEIO + (i % 2 ? 9 : -9) }),
        );
        de.slice(7).forEach((a, i) =>
          this.por(a, { x: gx - dir * (31 + i * 10), y: MEIO + (i % 2 ? -5 : 6) }),
        );
        this.goleiros(lado);
        const g = this.goleiro((1 - lado) as Lado);
        if (g) this.por(g, { x: gx - dir * 0.4, y: MEIO });
        if (cobrador) this.por(cobrador, { x: gx - dir * 14.5, y: MEIO + 1 });
      }),
    );
    this.fila.push(this.chegarem());
    this.espera(0.6);
  }

  private maisPerto(p: P2, lado: Lado, linha = false, menos: Agente | null = null): Agente | null {
    return (
      this.agentes
        .filter((a) => a !== menos && a.lado === lado && (!linha || a.vaga.pos !== 'GOL'))
        .sort((a, b) => dist(a, p) - dist(b, p))[0] ?? null
    );
  }

  // ------------------------------------------------------------ relógio da cena
  /** Bola que mudou de lugar com o jogo parado: a antiga some enquanto a nova aparece, como a que o gandula repõe. */
  reposta: { x: number; y: number; t: number } | null = null;
  private ultima: P2 = { x: CX / 2, y: MEIO };
  passo(dt: number) {
    const { x: x0, y: y0 } = this.ultima;
    this.avancar(dt);
    this.ultima = { x: this.bola.x, y: this.bola.y };
    if (this.reposta && (this.reposta.t -= dt) <= 0) this.reposta = null;
    if (Math.hypot(this.bola.x - x0, this.bola.y - y0) > 2.5 + 45 * dt)
      this.reposta = { x: x0, y: y0, t: 0.45 };
  }
  private avancar(dt: number) {
    this.t += dt;
    this.desdePerda += dt;
    if (!this.parada) this.tempoPosse[this.posse] += dt;
    if (this.sinal && (this.sinal.t -= dt) <= 0) this.sinal = null;
    this.corte = Math.max(0, this.corte - dt * 2.4);
    this.rede = Math.max(0, this.rede - dt * 0.7);
    if (this.cartao && (this.cartao.t -= dt) <= 0) this.cartao = null;

    if (this.voo) {
      const v = this.voo;
      v.t += dt;
      const s = Math.min(1, v.t / v.dur),
        e = (1 - Math.exp(-v.mu * v.t)) / (1 - Math.exp(-v.mu * v.dur));
      this.bola.x = mistura(v.x0, v.x1, Math.min(1, e));
      this.bola.y = mistura(v.y0, v.y1, Math.min(1, e));
      this.bola.z = Math.max(0, mistura(v.z0, v.z1, s) + 4 * v.alto * s * (1 - s));
      this.bola.giro += dt * 14;
      if (s >= 1) {
        this.voo = null;
        if (this.bola.z > 0.05) {
          const g = Math.hypot(v.x1 - v.x0, v.y1 - v.y0) || 1,
            f = Math.min(9, (g / v.dur) * 0.45) / g;
          this.queda = {
            vx: (v.x1 - v.x0) * f,
            vy: (v.y1 - v.y0) * f,
            vz: limitar((v.z1 - v.z0 - 4 * v.alto) / v.dur, -7, 2),
            dentro: v.x1 > 0 && v.x1 < CX && v.y1 > 0 && v.y1 < CY,
          };
        }
      } else this.cortar();
    }
    if (this.queda && !this.voo && !this.dono) {
      const q = this.queda,
        b = this.bola;
      q.vz -= 9.8 * dt;
      b.z += q.vz * dt;
      b.x += q.vx * dt;
      b.y += q.vy * dt;
      b.giro += dt * 8;
      if (b.z <= 0) {
        b.z = 0;
        q.vz = q.vz < -1.2 ? -q.vz * 0.5 : 0;
        q.vx *= q.vz ? 0.75 : Math.exp(-dt * 1.4);
        q.vy *= q.vz ? 0.75 : Math.exp(-dt * 1.4);
      }
      if (q.dentro) {
        b.x = limitar(b.x, 0.6, CX - 0.6);
        b.y = limitar(b.y, 0.6, CY - 0.6);
      }
      if (
        b.x < -4 ||
        b.x > CX + 4 ||
        ((b.x < -1.4 || b.x > CX + 1.4) && Math.abs(b.y - MEIO) < 3.7)
      )
        q.vx = 0; // placa ou rede seguram
      if (b.z === 0 && !q.vz && Math.hypot(q.vx, q.vy) < 0.15) this.queda = null;
    }
    if (this.corrige && (this.corrige.t -= dt) <= 0) {
      const { a, p: q } = this.corrige;
      if (this.voo && this.recebe === a)
        a.alvo = { ...q, em: Math.max(0.1, this.voo.dur - this.voo.t) };
      this.corrige = null;
    }
    this.dividir(dt);
    const p = this.fila[0];
    if (p) {
      if (p.ini) {
        const f = p.ini;
        p.ini = undefined;
        f();
      }
      p.t += dt;
      if (p.roda ? p.roda(dt, p.t) && p.t >= (p.dur ?? 0) : p.t >= (p.dur ?? 0)) {
        p.fim?.();
        const i = this.fila.indexOf(p);
        if (i >= 0) this.fila.splice(i, 1);
      }
    }

    // os times se orientam por onde a bola vai estar: o fim do passe, o rumo de quem conduz e, um pouco, o próximo lance
    const vai: P2 = this.voo
      ? { x: this.voo.x1, y: this.voo.y1 }
      : {
          x: this.bola.x + (this.dono?.vx ?? 0) * 1.1,
          y: this.bola.y + (this.dono?.vy ?? 0) * 0.6,
        };
    if (this.destino && !this.parada) {
      vai.x = mistura(vai.x, this.destino.p.x, 0.22);
      vai.y = mistura(vai.y, this.destino.p.y, 0.1);
    }
    const kf = 1 - Math.exp(-dt / 0.55),
      ka = (l: number) =>
        1 -
        Math.exp(
          -dt /
            (l === this.posse
              ? (this.desdePerda < 1.5 ? 3.4 : 1.7) * this.conduta[l].abre
              : this.desdePerda < this.conduta[l].recupera
                ? 2
                : 1.3),
        ); // ninguém abre o time antes de ter certeza da posse; perdeu, recompõe mais depressa
    this.foco.x += (limitar(vai.x, 0, CX) - this.foco.x) * kf;
    this.foco.y += (limitar(vai.y, 0, CY) - this.foco.y) * kf;
    for (const l of [0, 1] as const)
      this.ataque[l] += ((l === this.posse ? 1 : 0) - this.ataque[l]) * ka(l);
    for (const l of [0, 1] as const) this.sobe[l] = Math.max(0, this.sobe[l] - dt);
    this.bolaLonga *= 1 - Math.min(1, dt * 1.6);
    if ((this.respiro -= dt) <= 0) {
      this.respiro = 2;
      if (this.folego)
        for (const a of this.agentes) {
          a.cond = this.folego(a.id) ?? a.cond;
          a.vmax = a.corpo.pico * sobraDeFolego(a.cond);
        }
    }
    if ((this.relogio -= dt) <= 0) {
      this.relogio = 0.2;
      if (!this.parada) this.preso = false;
      if (!this.preso) this.organizar();
    }
    if (this.dono?.alvo && !this.parada) {
      const q = this.dono.alvo;
      q.x = limitar(q.x, 1, CX - 1);
      q.y = limitar(q.y, 1, CY - 1);
    } // ninguém sai de campo com a bola
    this.mover(dt);

    if (this.dono && !this.voo) {
      const d = this.dono,
        v = Math.hypot(d.vx, d.vy),
        pe = PE + v * 0.05 * (1.3 - 0.6 * d.corpo.dominio) + this.bolaLonga,
        mao = d.vaga.pos === 'GOL' && !this.parada,
        solto = this.parada > 0,
        qx = d.x + (mao ? (d.lado === 0 ? 0.5 : -0.5) : Math.cos(d.olhar) * pe),
        qy = d.y + (mao ? 0 : Math.sin(d.olhar) * pe),
        px = solto ? qx : limitar(qx, 0.3, CX - 0.3),
        py = solto ? qy : limitar(qy, 0.3, CY - 0.3),
        k = 1 - Math.exp(-dt * 11),
        n = Math.hypot(px - this.bola.x, py - this.bola.y),
        f = n * k > 15 * dt ? (15 * dt) / n : k;
      this.bola.x += (px - this.bola.x) * f;
      this.bola.y += (py - this.bola.y) * f;
      this.bola.z *= 1 - k;
      this.bola.giro += v * dt * 2.5;
    }
    const gol = Math.min(
      Math.hypot(this.bola.x, this.bola.y - MEIO),
      Math.hypot(CX - this.bola.x, this.bola.y - MEIO),
    );
    this.perigo += (limitar(1 - (gol - 12) / 32, 0, 1) - this.perigo) * Math.min(1, dt * 1.6);
  }

  private mover(dt: number) {
    const posse = this.posse,
      aperto = Math.abs(this.foco.x - (posse === 0 ? CX : 0)) < 34,
      longe = (a: Agente) => suave(14, 38, dist(a, this.bola));
    // perigo: a bola anda depressa para o gol ou já está perto dele
    const golD = posse === 0 ? CX : 0,
      faltam = Math.abs(this.bola.x - golD),
      avanca = this.dono && !this.voo ? (this.dono.vx * (posse === 0 ? 1 : -1)) / 6 : 0,
      perigo = limitar(
        suave(60, 26, faltam) * 0.7 + Math.max(0, avanca) * 0.6 * suave(85, 50, faltam),
        0,
        1,
      );
    for (const a of this.agentes) {
      if (a.vibra > 0) a.vibra -= dt;
      if (a.falso > 0) a.falso -= dt;
      else if (a.corrida > 0) a.corrida -= dt;
      if (a.pausa > 0) a.pausa -= dt;
      if (a.ginga > 0) a.ginga -= dt;
      if (a.tonto > 0) a.tonto -= dt;
      if (a.espia > 0) a.espia -= dt;
      // goleiro adiantado com a bola perto do gol dele larga tudo e volta, até em bola parada
      if (a.vaga.pos === 'GOL' && a !== this.dono && a !== this.recebe) {
        const g = a.lado === 0 ? 0 : CX,
          fora = Math.abs(a.x - g),
          aponta =
            this.posse !== a.lado &&
            !!this.destino &&
            this.urgencia > 0.35 &&
            Math.abs(this.destino.p.x - g) < 40,
          perto =
            Math.abs(this.bola.x - g) < (aponta ? 78 : 0) ||
            Math.abs(this.bola.x - g) <
              (this.jogada?.j.roubou || (this.voo && Math.abs(this.voo.x1 - g) < 30) ? 62 : 50);
        if (perto && fora > 8 && this.posse !== a.lado)
          a.alvo = { x: g + (a.lado === 0 ? 2.5 : -2.5), y: MEIO, v: a.vmax * 1.05, volta: true };
        else if (a.alvo?.volta && (fora < 5 || !perto)) a.alvo = null;
      }
      if (a.caido > 0) {
        a.caido -= dt;
        const w = Math.hypot(a.vx, a.vy),
          f = w > 0.01 ? Math.max(0, 1 - Math.min(w, (6 + w * 0.6) * dt) / w) : 0;
        a.vx *= f;
        a.vy *= f;
      } // escorrega e para
      else {
        let v = 0,
          tx = a.tx,
          ty = a.ty;
        if (a.alvo) {
          tx = a.alvo.x;
          ty = a.alvo.y;
          const d = Math.hypot(tx - a.x, ty - a.y);
          if (a.alvo.em !== undefined) {
            a.alvo.em -= dt;
            v =
              d < 0.15
                ? 0
                : Math.min(
                    a.vmax * 1.05,
                    d / Math.max(0.12, a.alvo.em),
                    a.vaga.pos === 'GOL' ? Math.sqrt(12 * d) : 99,
                  );
          } else
            v =
              d < 0.3 ? 0 : Math.min(a.alvo.v ?? 5, Math.sqrt((a.vaga.pos === 'GOL' ? 6 : 10) * d));
        } else if (!this.preso || !this.parada) {
          const d = Math.hypot(tx - a.x, ty - a.y);
          if (a.falso > 0) v = 2.6;
          else if (a.tarefa && this.t >= a.tarefa.sai && !this.parada) {
            a.parado = false;
            v = a.tarefa.p.pique
              ? Math.min(
                  a.vmax *
                    ((this.jogada?.j.certo || this.jogada?.j.roubou || a.tarefa.p.x[0] === 'linha'
                      ? 0.68
                      : 0.56) +
                      0.18 * a.corpo.arranque),
                  1.8 + d * 0.7,
                )
              : Math.min(a.vmax * 0.48, 0.8 + d * 0.26);
          } else if (a.corrida > 0) v = a.vmax * (0.7 + 0.18 * a.corpo.arranque);
          else if (
            a === this.pressiona &&
            this.voo &&
            this.recebe &&
            this.recebe.lado !== a.lado &&
            !this.parada &&
            dist(a, this.recebe) < 11 &&
            this.conduta[a.lado].comeca > Math.abs(this.bola.x - (a.lado === 0 ? 0 : CX))
          ) {
            a.parado = false;
            const falta = Math.max(0.25, this.voo.dur - this.voo.t);
            v = Math.min(
              a.vmax * (0.7 + 0.2 * a.corpo.leitura),
              Math.max(2, (dist(a, { x: this.voo.x1, y: this.voo.y1 }) - 1.2) / falta),
            );
          } // gatilho: o marcador chega junto com a bola
          else if (a === this.pressiona && this.dono && !this.parada) {
            a.parado = false;
            const db = dist(a, this.dono),
              vp = Math.hypot(this.dono.vx, this.dono.vy);
            v = Math.min(
              a.vmax * 0.95,
              db > 9
                ? (3.5 + 1.1 * a.corpo.entrega) * (this.conduta[a.lado].pressionam > 1 ? 1.45 : 1)
                : db > 4
                  ? this.conduta[a.lado].pressionam > 1
                    ? 4.6
                    : 3.4
                  : Math.max(1.6, vp + d * 1.1),
            );
          } // chega forte, freia e acompanha
          else if (
            d > (a.naLinha && a.lado !== posse ? 0.9 : a.parado ? mistura(1.4, 4.2, longe(a)) : 0.7)
          ) {
            a.parado = false;
            const urgente = a === this.pressiona || (a.lado !== posse && aperto);
            v = (d < 18 ? 0.35 + d * 0.17 : 3.6) * mistura(1.05, 0.86, longe(a)); // anda para acertar o lugar, trota para acompanhar e só corre quando ficou para trás
            const golDele = a.lado === 0 ? 0 : CX,
              volta =
                a.vaga.pos === 'GOL' &&
                d > 1.5 &&
                (a.lado !== posse || Math.abs(this.foco.x - golDele) < 48) &&
                Math.abs(a.x - golDele) > Math.abs(tx - golDele) + 1; // goleiro adiantado volta correndo assim que o rival tem a bola
            v = volta
              ? Math.min(a.vmax, 3.5 + d * 1.1)
              : Math.min(
                  a.vmax * 0.95,
                  v *
                    (urgente
                      ? 1.4
                      : this.apoiam.has(a)
                        ? 1.1 + 0.3 * this.conduta[a.lado].triangulo
                        : a.lado !== posse && d > 5
                          ? 1.2
                          : 1),
                  Math.sqrt(4 * d),
                );
            // perdeu a bola e está à frente do lugar dele: volta em velocidade, não no trote
            const atrasado =
              a.lado !== posse &&
              (a.lado === 0 ? a.x - tx : tx - a.x) > (a.naLinha ? 3 : mistura(9, 2.5, perigo));
            if (atrasado)
              v = Math.min(
                a.vmax *
                  mistura(
                    a.naLinha ? (a.vaga.y < 1.2 || a.vaga.y > 5.8 ? 0.78 : 0.7) : 0.5,
                    a.naLinha ? 0.94 : 0.76,
                    perigo,
                  ),
                (a.naLinha
                  ? 2.2 + d * (0.3 + 0.12 * a.corpo.leitura)
                  : 1.2 + d * (0.15 + 0.1 * a.corpo.entrega)) *
                  mistura(0.9, 1.5, perigo) +
                  (a.naLinha ? 0 : 1.8 * perigo),
              ); // trote enquanto a jogada está longe, pique quando vem perigo
            // o time sobe junto: quem tem papel no ataque trota para acompanhar a bola, em vez de assistir de longe
            else if (a.lado === posse && a.forma && !this.parada && a.forma.ataque.f > 0.45) {
              const fal = a.lado === 0 ? tx - a.x : a.x - tx,
                bo = a.lado === 0 ? this.bola.x : CX - this.bola.x;
              if (fal > 4 && bo > 42)
                v = Math.max(
                  v,
                  Math.min(
                    a.vmax * mistura(0.38, 0.46, a.forma.ataque.f),
                    (1.2 + fal * 0.22) * (0.85 + 0.3 * a.corpo.entrega),
                  ),
                );
            }
            // a linha se acerta com passos curtos e rápidos, sem esperar ficar longe
            else if (a.naLinha && a.lado !== posse)
              v = Math.max(v, Math.min(4.4, 0.6 + Math.abs(a.x - tx) * 0.7));
            if (a.segue)
              v = Math.min(a.vmax * 0.95, Math.hypot(a.segue.vx, a.segue.vy) * 0.85 + d * 1.1);
            if (a.pausa > 0 && a !== this.pressiona) v *= 0.4;
          } else {
            a.parado = true;
            if (!this.parada) {
              v = 0.3;
              tx = a.x + Math.cos(this.t * 0.8 + a.semente * 9);
              ty = a.y + Math.sin(this.t * 0.7 + a.semente * 17);
            }
          } // ninguém fica estátua
        }
        const d = Math.hypot(tx - a.x, ty - a.y) || 1;
        let ax = ((tx - a.x) / d) * v - a.vx,
          ay = ((ty - a.y) / d) * v - a.vy;
        const m = Math.hypot(ax, ay),
          lim =
            (a.tonto > 0
              ? 1.2
              : (a.alvo?.em !== undefined
                  ? 7.4
                  : a.alvo
                    ? 5
                    : this.emPique(a) || a === this.pressiona
                      ? 3.8
                      : limitar(m * 1.15, 0.5, a.vaga.pos === 'GOL' ? 5 : 2.5)) *
                (0.68 + 0.64 * a.corpo.arranque)) * dt; // arranque de gente, não de motor
        const w0 = Math.hypot(a.vx, a.vy),
          sobe = a.vx * ax + a.vy * ay > 0,
          lim2 = a.alvo ? lim : lim * (sobe ? Math.max(0.35, 1.15 - (0.95 * w0) / a.vmax) : 1.25); // sai trotando e leva uns 4 s até o pico (Silva et al., 2025)
        if (m > lim2) {
          ax *= lim2 / m;
          ay *= lim2 / m;
        }
        a.vx += ax;
        a.vy += ay;
        // saindo de campo: freia antes de bater na placa ou entrar na rede
        const gol = a.vaga.pos === 'GOL',
          leva = a === this.dono && !this.parada,
          marg = gol || leva ? 1.6 : 0.5,
          sobra = gol ? -0.1 : leva ? 0.2 : 2.4,
          fx =
            a.x < marg && a.vx < 0
              ? a.x + sobra
              : a.x > CX - marg && a.vx > 0
                ? CX + sobra - a.x
                : 9,
          my = leva ? 1.6 : 0,
          sy = leva ? 0.2 : 1.4,
          fy = a.y < my && a.vy < 0 ? a.y + sy : a.y > CY - my && a.vy > 0 ? CY + sy - a.y : 9;
        if (fx < 9)
          a.vx = Math.sign(a.vx) * Math.min(Math.abs(a.vx), Math.sqrt(12 * Math.max(0, fx)));
        if (fy < 9)
          a.vy = Math.sign(a.vy) * Math.min(Math.abs(a.vy), Math.sqrt(12 * Math.max(0, fy)));
      }
    }
    const emp = this.agentes.map(() => [0, 0]);
    for (let i = 0; i < this.agentes.length; i++)
      for (let k = i + 1; k < this.agentes.length; k++) {
        const a = this.agentes[i],
          b = this.agentes[k],
          dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy) || 0.01;
        if (a.lado === b.lado && d < 4.5 && !this.parada && !a.alvo && !b.alvo) {
          const f = ((4.5 - d) * 0.45) / d;
          emp[i][0] -= dx * f;
          emp[i][1] -= dy * f;
          emp[k][0] += dx * f;
          emp[k][1] += dy * f;
        } // companheiros se dão espaço
        if (d < 1.9) {
          const f = (Math.min(1.9 - d, 1.2) * 2.8) / d;
          emp[i][0] -= dx * f;
          emp[i][1] -= dy * f;
          emp[k][0] += dx * f;
          emp[k][1] += dy * f;
        } // corpo encosta e desvia, sem tranco
      }
    const mola = 1 - Math.exp(-dt * 3.5);
    for (const [i, a] of this.agentes.entries()) {
      if ((a.x < -0.8 && emp[i][0] < 0) || (a.x > CX + 0.8 && emp[i][0] > 0)) emp[i][0] = 0; // ninguém é empurrado para dentro da rede
      a.ex += (emp[i][0] - a.ex) * mola;
      a.ey += (emp[i][1] - a.ey) * mola;
      a.x = limitar(a.x + (a.vx + a.ex) * dt, -2.5, CX + 2.5);
      a.y = limitar(a.y + (a.vy + a.ey) * dt, -1.5, CY + 1.5);
      if (a.mirando && (a.mirando.t -= dt) <= 0) a.mirando = null;
      const v = Math.hypot(a.vx, a.vy),
        mira = a.mirando
          ? a.mirando.g
          : v > 1.2 && (a === this.dono || v > 3)
            ? Math.atan2(a.vy, a.vx)
            : a === this.dono
              ? a.olhar
              : this.postura(a);
      // olhada por cima do ombro: quem lê melhor o jogo confere as costas mais vezes; com alguém colado, quase não dá
      if (
        a.espia <= 0 &&
        a !== this.dono &&
        a !== this.recebe &&
        v < 4 &&
        dist(a, this.bola) < 40 &&
        hash(`${a.semente}${Math.floor(this.t * 5)}`) < 0.2 * (0.25 + 0.4 * a.corpo.visao)
      ) {
        a.espia = 0.32;
        a.espiaLado = a.y > this.bola.y ? 1 : -1;
      }
      let dif = mira + (a.espia > 0 ? a.espiaLado * 1.1 : 0) - a.olhar;
      while (dif > Math.PI) dif -= 2 * Math.PI;
      while (dif < -Math.PI) dif += 2 * Math.PI;
      // o corpo gira com inércia: começa devagar, vira e freia
      const teto = (a.mirando ? 9 : 5.5) + 3.5 * a.corpo.giro,
        quer = limitar(dif * (5 + 4 * a.corpo.giro), -teto, teto);
      a.vg += (quer - a.vg) * Math.min(1, dt * 16);
      a.olhar += a.vg * dt;
    }
  }
}

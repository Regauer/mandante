/**
 * Condutor da partida: o relógio manda. Ele anda num ritmo fixo, multiplicado pela velocidade escolhida, e a cena acompanha:
 * a bola rola solta com a posse que o motor indica, e só os lances que contam são encenados, começando um pouco antes da hora deles.
 */
import type { EventoPartida, Jogador } from '../../nucleo/entidades/tipos';
import type { Cena, Lado } from './cena';

/** Segundos de jogo por segundo de tela em 1x: noventa minutos em cerca de nove. */
export const RITMO = 10;

/** Ritmo entre um lance e outro em "melhores momentos". */
const SALTO = 75;

/** Quantos segundos de jogo antes da hora o lance começa a ser montado. */
const ANTES = 55;

const CHUTE = new Set(['gol', 'defesa', 'fora', 'bloqueio']);
const PAUSA = new Set(['inicio', 'intervalo', 'fim']);
export const hora = (e: EventoPartida) => (e.min - 1) * 60 + e.seg;

/** Quem finaliza: na defesa e no bloqueio, o lance está no nome de quem impediu. */
const autor = (e: EventoPartida) =>
  e.tipo === 'defesa' || e.tipo === 'bloqueio' ? e.outroId : e.jogadorId;

export interface Fonte {
  readonly eventos: readonly EventoPartida[];
  preparar(i: number): void;
  jogador: (id?: string) => Jogador | undefined;
  motor: { esperandoPenalti: unknown; situacao?: (l: 0 | 1) => { posseSeg: number } };
}

export interface Ganchos {
  registrar(e: EventoPartida, mudo: boolean): void;
  pulo(v: boolean): void;
  penalti(): void;
  momento(e: EventoPartida): boolean;
  corrido(): boolean;
}

export class Condutor {
  i = 0;
  relogio = 0;
  pulando = false;
  pendente: EventoPartida | null = null;
  ultimo: EventoPartida | null = null;

  /** o lance atual foi aberto com corte de imagem (sem começo para repetir) */
  aberto = false;
  private ate = -1;
  private bola: Lado = 0;
  private quieto = 0;
  private reinicia: Lado | null = null;
  private encenado: EventoPartida | null = null;

  constructor(
    private viva: Fonte,
    private cena: Cena,
    private g: Ganchos,
  ) {}

  /** Quanto o relógio passou do lance que está sendo mostrado. */
  get atraso() {
    return this.encenado ? this.relogio - hora(this.encenado) : 0;
  }

  registrar(e: EventoPartida, mudo = false) {
    this.ultimo = e;
    if (e.tipo === 'gol') this.reinicia = (1 - e.lado) as Lado;
    if (e.tipo === 'intervalo') {
      this.reinicia = 1;
      this.relogio = 2700;
    }
    this.g.registrar(e, mudo);
  }

  /** O desfecho apareceu na tela (rede, defesa, trave): agora conta no placar. */
  confirmar() {
    const e = this.pendente;
    if (e) {
      this.pendente = null;
      this.registrar(e);
    }
  }

  private espiaPosse = 0;
  private presa = 0;

  private calado(e: EventoPartida) {
    if (['passe', 'conducao', 'drible', 'cruzamento', 'desarme', 'escanteio'].includes(e.tipo)) {
      this.bola = e.lado;
    } else if (e.tipo === 'passeErrado' || e.tipo === 'falta') this.bola = (1 - e.lado) as Lado;
    this.cena.aplicarSemMostrar(e, this.viva.jogador as (id: string) => Jogador | undefined);
    this.registrar(e, true);
    this.i++;
  }

  private importa(e: EventoPartida, folga: number): boolean {
    // atrasou demais: chance pequena vira só narração, para o relógio não descolar do lance
    if (e.tipo !== 'gol' && CHUTE.has(e.tipo) && folga > ((e.xg ?? 0) > 0.2 ? 100 : 55))
      return false;
    if (PAUSA.has(e.tipo) || this.g.momento(e)) return true;
    if (!this.g.corrido()) return false;
    if (e.tipo === 'amarelo') return folga < 60;
    // chute sem perigo colado em outro lance fica só na narração: sobra tempo para a bola rodar
    if (CHUTE.has(e.tipo)) return folga < 35 && ((e.xg ?? 0) >= 0.09 || this.quieto > 20);
    return e.tipo === 'falta' && !this.cena.pertoDoGol() && folga < 15 && this.quieto > 16;
  }

  private ligado(a: EventoPartida, b: EventoPartida): boolean {
    if (a.tipo === 'passe') return CHUTE.has(b.tipo) && a.outroId === autor(b);
    if (a.tipo === 'escanteio') return b.tipo === 'cruzamento' || CHUTE.has(b.tipo);
    if (a.tipo === 'cruzamento' || a.tipo === 'penalti') return CHUTE.has(b.tipo);
    return (
      (a.tipo === 'falta' || a.tipo === 'amarelo') &&
      (CHUTE.has(b.tipo) ||
        ['cruzamento', 'penalti', 'amarelo', 'vermelho', 'lesao'].includes(b.tipo))
    );
  }

  private mostrar() {
    const e = this.viva.eventos[this.i++];
    this.encenado = e;
    this.quieto = 0;
    this.reinicia = null;
    if (e.tipo === 'inicio') this.cena.saida(0);
    if (CHUTE.has(e.tipo)) {
      this.bola = (e.tipo === 'gol' ? 1 - e.lado : e.tipo === 'fora' ? 1 - e.lado : e.lado) as Lado;
    } else if (e.tipo === 'falta') {
      this.bola = (1 - e.lado) as Lado;
    } else {
      this.bola = e.lado;
    }
    this.cena.corrido = this.g.corrido();
    this.cena.executar(
      e,
      this.viva.eventos.slice(this.i, this.i + 4),
      this.viva.jogador as (id: string) => Jogador | undefined,
    );
    if (CHUTE.has(e.tipo) && e.tipo !== 'bloqueio') {
      this.pendente = e;
    } else {
      this.registrar(e);
    }
  }

  private pular(v: boolean) {
    if (this.pulando !== v) {
      this.pulando = v;
      this.g.pulo(v);
    }
  }

  /**
   * Quem está em posição de chutar não espera o relógio: se o motor tem um chute deste time logo adiante, de quem está com a bola ou de
   * alguém ao lado, ele sai agora. Nenhum chute é inventado e nenhum lance importante é pulado.
   */
  private chuteDaVez(achou: number): number {
    if (!this.g.corrido() || this.reinicia !== null) return -1;
    const d = this.cena.dono;
    if (!d) return -1;
    const cara = this.cena.naCara(),
      ev = this.viva.eventos;
    if (!cara && !this.cena.podeArriscar()) return -1;
    for (let k = this.i; k < ev.length && hora(ev[k]) - this.relogio < (cara ? 300 : 150); k++) {
      const e = ev[k];
      if (PAUSA.has(e.tipo) || ['penalti', 'vermelho', 'lesao', 'substituicao'].includes(e.tipo))
        return -1;
      if (CHUTE.has(e.tipo)) {
        const lado = e.tipo === 'defesa' || e.tipo === 'bloqueio' ? 1 - e.lado : e.lado;
        const a = this.cena.agente(autor(e));
        if (
          lado === d.lado &&
          a &&
          (a === d || (cara && Math.hypot(a.x - d.x, a.y - d.y) < 16)) &&
          !(k > 0 && ['escanteio', 'cruzamento', 'falta', 'penalti'].includes(ev[k - 1].tipo))
        ) {
          return k;
        }
      }
      if (k === achou) return -1;
    }
    return -1;
  }

  /** Um quadro. `dt` já vem multiplicado pela velocidade: o relógio e os jogadores aceleram juntos. */
  passo(dt: number) {
    const { viva, cena } = this;
    viva.preparar(this.i);
    if (cena.ocupada) {
      this.relogio += dt * RITMO * (this.atraso > 130 ? 0.5 : 1);
      return;
    }
    this.confirmar();
    viva.preparar(this.i);
    if (!viva.eventos[this.i]) {
      if (viva.motor.esperandoPenalti) this.g.penalti();
      return;
    }
    if (this.i <= this.ate) {
      this.mostrar();
      return;
    }
    // o desvio mandou para escanteio: a cobrança vem na sequência, com os times indo para a área
    const antes = viva.eventos[this.i - 1];
    if (
      antes &&
      antes === this.encenado &&
      (antes.tipo === 'bloqueio' || antes.tipo === 'defesa') &&
      viva.eventos[this.i].tipo === 'escanteio'
    ) {
      let f = this.i;
      while (viva.eventos[f + 1] && this.ligado(viva.eventos[f], viva.eventos[f + 1])) {
        f++;
      }
      this.ate = f;
      this.mostrar();
      return;
    }
    if ((this.espiaPosse -= dt) <= 0) {
      this.espiaPosse = 2;
      const a = viva.motor.situacao?.(0).posseSeg ?? 0;
      const b = viva.motor.situacao?.(1).posseSeg ?? 0;
      cena.posseAlvo = a + b > 120 ? a / (a + b) : null;
    }
    this.quieto += dt;
    this.relogio += dt * (this.pulando ? SALTO : RITMO);
    if (this.reinicia !== null) {
      cena.corrido = this.g.corrido();
      cena.saida(
        this.reinicia,
        this.ultimo?.tipo === 'gol' || (cena.corrido && this.relogio > 2760),
      );
      this.bola = this.reinicia;
      this.reinicia = null;
    }

    const ev = viva.eventos;
    let achou = -1;
    for (let k = this.i; k < ev.length; k++) {
      if (this.importa(ev[k], this.relogio - hora(ev[k]))) {
        achou = k;
        break;
      }
      if (PAUSA.has(ev[k].tipo)) break;
    }
    const perto = this.chuteDaVez(achou);
    if (perto >= 0) {
      while (this.i < perto) {
        this.calado(ev[this.i]);
      }
      this.ate = perto;
      this.aberto = false;
      this.mostrar();
      return;
    }
    const alvo = achou < 0 ? null : ev[achou];
    const falta = alvo ? hora(alvo) - this.relogio : Infinity;
    // alguém está na cara do gol e o próximo lance não é o chute dele: primeiro essa jogada se resolve em campo
    if (
      alvo &&
      !PAUSA.has(alvo.tipo) &&
      !this.pulando &&
      cena.naCara() &&
      (this.presa += dt) < 2.5
    ) {
      cena.encaminhar(null);
      cena.seguir(this.bola);
      return;
    }
    if (!cena.naCara()) this.presa = 0;
    if (alvo && falta <= (PAUSA.has(alvo.tipo) ? 0 : this.pulando ? 25 : ANTES)) {
      let s = achou;
      while (s > this.i && this.ligado(ev[s - 1], ev[s])) {
        s--;
      }
      while (this.i < s) {
        this.calado(ev[this.i]);
      }
      const corta = this.pulando && !PAUSA.has(alvo.tipo);
      if (corta) cena.abrir(ev[s]);
      this.aberto = corta && s === achou;
      this.pular(false);
      this.ate = achou;
      this.mostrar();
      return;
    }
    while (this.i < ev.length && hora(ev[this.i]) <= this.relogio && this.i !== achou) {
      this.calado(ev[this.i]);
    }
    if (!this.g.corrido() && (!alvo || falta > ANTES)) {
      this.pular(true);
    } else if (this.g.corrido()) this.pular(false);
    cena.encaminhar(
      alvo && !PAUSA.has(alvo.tipo) && falta < ANTES + 95 ? alvo : null,
      Math.min(1, Math.max(0.15, 1 - (falta - ANTES) / 95)),
    );
    cena.seguir(
      alvo && !PAUSA.has(alvo.tipo) && falta < ANTES + 70
        ? ((alvo.tipo === 'defesa' || alvo.tipo === 'bloqueio' || alvo.tipo === 'falta'
            ? 1 - alvo.lado
            : alvo.lado) as Lado)
        : this.bola,
    );
  }
}

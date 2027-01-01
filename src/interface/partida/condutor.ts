/**
 * Mandante. © 2026 Nícolas Regauer de Souza.
 *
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
const ANTES = 68;
const CHUTE = new Set(['gol', 'defesa', 'fora', 'bloqueio']), PAUSA = new Set(['inicio', 'intervalo', 'prorroga', 'meioProrroga', 'fim']);
const fimDoMinuto = (s: number) => Math.floor(s / 60) * 60 + 59.9;
/** Lances que só contam quando acontecem na tela: chute, apito, cartão. */
const ESPERA = new Set(['gol', 'defesa', 'fora', 'bloqueio', 'falta', 'passeErrado', 'amarelo', 'vermelho', 'lesao', 'penalti']);
export const hora = (e: EventoPartida) => (e.min - 1) * 60 + e.seg;
/** Quem finaliza: na defesa e no bloqueio, o lance está no nome de quem impediu. */
const autor = (e: EventoPartida) => (e.tipo === 'defesa' || e.tipo === 'bloqueio' ? e.outroId : e.jogadorId);

export interface Fonte { readonly eventos: readonly EventoPartida[]; preparar(i: number): void; jogador: (id?: string) => Jogador | undefined; motor: { esperandoPenalti: unknown; situacao?: (l: 0 | 1) => { posseSeg: number } } }
export interface Ganchos { registrar(e: EventoPartida, mudo: boolean): void; pulo(v: boolean): void; penalti(): void; momento(e: EventoPartida): boolean; corrido(): boolean }

export class Condutor {
  i = 0; relogio = 0; pulando = false; pendente: EventoPartida | null = null; ultimo: EventoPartida | null = null;
  /** o lance atual foi aberto com corte de imagem (sem começo para repetir) */
  aberto = false;
  private ate = -1; private bola: Lado = 0; private quieto = 0; private reinicia: Lado | null = null; private encenado: EventoPartida | null = null;
  /** Até onde a tela já começou a montar: uma ordem do gestor só pode mudar o que vem depois. */
  get corte() { return Math.min(this.viva.eventos.length, Math.max(this.i, this.ate + 1)); }
  constructor(private viva: Fonte, private cena: Cena, private g: Ganchos) {}

  /** Quanto o relógio passou do lance que está sendo mostrado. */
  get atraso() { return this.encenado ? this.relogio - hora(this.encenado) : 0; }

  /** O que o placar mostra: o relógio, sem saltos. */
  mostrador = 0;
  /** Hora do lance que está sendo encenado, há quanto tempo de tela e quanto ele costuma levar até acontecer. */
  private mira: number | null = null; private tEnc = 0; private leva = 5; private costuma: Record<string, number> = { chute: 6, falta: 4, passeErrado: 7, amarelo: 0.3, vermelho: 0.3, penalti: 5, lesao: 1.8, outro: 3 };
  private chave = (e: EventoPartida) => (CHUTE.has(e.tipo) ? 'chute' : this.costuma[e.tipo] ? e.tipo : 'outro');
  /** Último segundo do minuto do próximo lance que vai aparecer: o placar não passa dele antes de o lance acontecer. */
  private teto(): number { if (this.mira !== null) return fimDoMinuto(this.mira); const ev = this.viva.eventos; for (let k = this.i; k < ev.length; k++) { if (PAUSA.has(ev[k].tipo)) return Infinity; if (this.g.momento(ev[k]) || (this.g.corrido() && (ESPERA.has(ev[k].tipo) && (ev[k].tipo !== 'passeErrado' || ev[k].texto === 'impedimento')))) return fimDoMinuto(hora(ev[k])); } return Infinity; }
  private andar(passo: number) { this.relogio = Math.max(this.relogio, Math.min(this.relogio + passo, this.teto())); }
  /** Com um lance em cena: o relógio mira a hora dele e chega junto. Depois do desfecho, segue no ritmo normal. */
  private relogioEmCena(dt: number) {
    this.tEnc += dt; if (this.mira === null) { this.andar(dt * Math.max(0.35, RITMO * Math.min(1, (this.teto() - this.relogio) / 28))); return; } // outro lance vem no mesmo minuto: o relógio vai freando em vez de bater no fim e ficar parado
    const resta = this.mira - this.relogio, falta = this.leva - this.tEnc; const devagar = Math.min(1, Math.max(0.35, (this.teto() - this.relogio) / 12)); // perto de virar o minuto do lance ele quase para, mas não para
    this.andar(dt * Math.min(28, resta <= 0 ? devagar : Math.max(devagar, falta > 1.2 ? resta / falta : resta * 0.3)));
  }

  registrar(e: EventoPartida, mudo = false) {
    this.ultimo = e; if (e.tipo === 'gol') this.reinicia = (1 - e.lado) as Lado;
    if (e.tipo === 'intervalo') { this.reinicia = 1; this.relogio = this.mostrador = 2700; }
    if (e.tipo === 'prorroga') { this.reinicia = 0; this.relogio = this.mostrador = 5400; }
    if (e.tipo === 'meioProrroga') { this.reinicia = 1; this.relogio = this.mostrador = 6300; }
    this.g.registrar(e, mudo);
  }
  /** O desfecho apareceu na tela (rede, defesa, trave): agora conta no placar. */
  confirmar() { const e = this.pendente; if (!e) return; this.pendente = null; if (this.mira !== null) { this.relogio = Math.max(this.relogio, this.mira); const k = this.chave(e); this.costuma[k] += (Math.min(14, this.tEnc) - this.costuma[k]) * 0.2; this.mira = null; } this.registrar(e); }
  /** Apito: a falta e o impedimento contam agora, e não quando o lance terminar de ser mostrado. */
  apitou() { if (this.pendente && ['falta', 'passeErrado'].includes(this.pendente.tipo)) this.confirmar(); }

  private espiaPosse = 0; private presa = 0;
  private calado(e: EventoPartida) {
    if (['passe', 'conducao', 'drible', 'cruzamento', 'desarme', 'escanteio'].includes(e.tipo)) this.bola = e.lado; else if (e.tipo === 'passeErrado' || e.tipo === 'falta') this.bola = (1 - e.lado) as Lado;
    this.cena.aplicarSemMostrar(e, this.viva.jogador as (id: string) => Jogador | undefined); this.registrar(e, true); this.i++;
  }
  private importa(e: EventoPartida, folga: number): boolean {
    // o placar já passou do minuto dele: vira só narração, com o minuto certo; o que decide jogo aparece sempre
    if (!PAUSA.has(e.tipo) && !this.g.momento(e) && this.relogio > fimDoMinuto(hora(e))) return false;
    if (e.tipo !== 'gol' && CHUTE.has(e.tipo) && folga > ((e.xg ?? 0) > 0.2 ? 100 : 55)) return false;
    if (PAUSA.has(e.tipo) || this.g.momento(e)) return true;
    if (!this.g.corrido()) return false;
    if (e.tipo === 'passeErrado') return e.texto === 'impedimento' && folga < 45 && this.quieto > 1.5;
    if (e.tipo === 'amarelo') return folga < 60;
    // chute sem perigo colado em outro lance fica só na narração: sobra tempo para a bola rodar
    if (CHUTE.has(e.tipo)) return folga < 35 && ((e.xg ?? 0) >= 0.09 || this.quieto > 20);
    return e.tipo === 'falta' && !this.cena.pertoDoGol() && folga < 15 && this.quieto > 25;
  }
  private ligado(a: EventoPartida, b: EventoPartida): boolean {
    if (a.tipo === 'passe') return CHUTE.has(b.tipo) && a.outroId === autor(b);
    if (a.tipo === 'escanteio') return b.tipo === 'cruzamento' || CHUTE.has(b.tipo);
    if (a.tipo === 'cruzamento' || a.tipo === 'penalti') return CHUTE.has(b.tipo);
    return (a.tipo === 'falta' || a.tipo === 'amarelo') && (CHUTE.has(b.tipo) || ['cruzamento', 'penalti', 'amarelo', 'vermelho', 'lesao'].includes(b.tipo));
  }
  private mostrar() {
    const e = this.viva.eventos[this.i++]; this.encenado = e; this.quieto = 0; this.reinicia = null; if (e.tipo === 'inicio') this.cena.saida(0);
    if (CHUTE.has(e.tipo)) this.bola = (e.tipo === 'gol' ? 1 - e.lado : e.tipo === 'fora' ? 1 - e.lado : e.lado) as Lado; else if (e.tipo === 'falta' || e.tipo === 'passeErrado') this.bola = (1 - e.lado) as Lado; else if (e.tipo !== 'remonta' && e.tipo !== 'substituicao') this.bola = e.lado;
    this.cena.corrido = this.g.corrido(); this.cena.executar(e, this.viva.eventos.slice(this.i, this.i + 4), this.viva.jogador as (id: string) => Jogador | undefined);
    if (ESPERA.has(e.tipo)) { this.pendente = e; this.mira = hora(e); this.tEnc = 0; this.leva = 1.5 + this.costuma[this.chave(e)] * 1.6; } else { const f = this.i <= this.ate ? this.viva.eventos[this.ate] : undefined; if (f && ESPERA.has(f.tipo) && f !== e) { if (this.mira !== hora(f)) { this.mira = hora(f); this.tEnc = 0; } this.leva = 6 + this.costuma[this.chave(f)] * 1.6; } else this.mira = null; this.registrar(e); }
  }
  private pular(v: boolean) { if (this.pulando !== v) { this.pulando = v; this.g.pulo(v); } }

  /**
   * Quem está em posição de chutar não espera o relógio: se o motor tem um chute deste time logo adiante, de quem está com a bola ou de
   * alguém ao lado, ele sai agora. Nenhum chute é inventado e nenhum lance importante é pulado.
   */
  private chuteDaVez(achou: number): number {
    if (!this.g.corrido() || this.reinicia !== null) return -1; const d = this.cena.dono; if (!d) return -1; const cara = this.cena.naCara(), ev = this.viva.eventos; if (!cara && !this.cena.podeArriscar()) return -1;
    for (let k = this.i; k < ev.length && hora(ev[k]) - this.relogio < (cara ? 130 : 90); k++) {
      const e = ev[k]; if (PAUSA.has(e.tipo) || ['penalti', 'vermelho', 'lesao', 'substituicao'].includes(e.tipo)) return -1;
      if (CHUTE.has(e.tipo)) { const lado = e.tipo === 'defesa' || e.tipo === 'bloqueio' ? 1 - e.lado : e.lado, a = this.cena.agente(autor(e)); if (lado === d.lado && a && (a === d || (cara && Math.hypot(a.x - d.x, a.y - d.y) < 16)) && !(k > 0 && ['escanteio', 'cruzamento', 'falta', 'penalti'].includes(ev[k - 1].tipo))) return k; }
      if (k === achou) return -1;
    }
    return -1;
  }

  /** O mostrador alcança o relógio depressa, girando, sem pular números na cara de quem olha. */
  private girar(dt: number) { this.mostrador = this.mostrador > this.relogio ? this.relogio : Math.min(this.relogio, this.mostrador + Math.max((this.relogio - this.mostrador) * 8, 12) * dt); }

  /** Segundos de tela já gastos. Jogo com muitas chances seguidas atrasa; o relógio recupera devagar nos trechos sem lance, para a partida caber nos seus 13 a 15 minutos. */
  private tela = 0;
  private recupera(): number { return 1 + Math.min(0.5, Math.max(0, (this.tela - this.relogio * 0.144 - 15) / 100)); }

  /** Um quadro. `dt` já vem multiplicado pela velocidade: o relógio e os jogadores aceleram juntos. */
  passo(dt: number) {
    const { viva, cena } = this; this.tela += dt;
    viva.preparar(this.i);
    if (this.i === 0 && viva.eventos[0]?.tipo === 'inicio') { this.mostrar(); return; } // o apito vem antes do primeiro toque: a saída acontece uma vez só
    // o placar chega ao minuto do lance junto com ele
    if (cena.ocupada) { this.relogioEmCena(dt); this.girar(dt); return; }
    this.confirmar(); viva.preparar(this.i);
    if (!viva.eventos[this.i]) { if (viva.motor.esperandoPenalti) this.g.penalti(); return; }
    if (this.i <= this.ate) { this.mostrar(); return; }
    // o desvio mandou para escanteio: a cobrança vem na sequência, com os times indo para a área
    const antes = viva.eventos[this.i - 1]; if (antes && antes === this.encenado && (antes.tipo === 'bloqueio' || antes.tipo === 'defesa') && viva.eventos[this.i].tipo === 'escanteio') { let f = this.i; while (viva.eventos[f + 1] && this.ligado(viva.eventos[f], viva.eventos[f + 1])) f++; this.ate = f; this.mostrar(); return; }
    if ((this.espiaPosse -= dt) <= 0) { this.espiaPosse = 2; const a = viva.motor.situacao?.(0).posseSeg ?? 0, b = viva.motor.situacao?.(1).posseSeg ?? 0; cena.posseAlvo = a + b > 120 ? a / (a + b) : null; const tem = [false, false]; for (let k = this.i; k < viva.eventos.length && hora(viva.eventos[k]) - this.relogio < 300; k++) { const e = viva.eventos[k]; if (CHUTE.has(e.tipo)) tem[e.tipo === 'defesa' || e.tipo === 'bloqueio' ? 1 - e.lado : e.lado] = true; } cena.semChute = [!tem[0], !tem[1]]; }
    this.quieto += dt; this.andar(dt * (this.pulando ? SALTO : RITMO * this.recupera())); this.girar(dt);
    if (this.reinicia !== null) { cena.corrido = this.g.corrido(); cena.saida(this.reinicia, this.ultimo?.tipo === 'gol' || cena.corrido && this.relogio > 2760); this.bola = this.reinicia; this.reinicia = null; }

    const ev = viva.eventos; let achou = -1;
    for (let k = this.i; k < ev.length; k++) {
      if (this.importa(ev[k], this.relogio - hora(ev[k]))) { achou = k; break; }
      if (PAUSA.has(ev[k].tipo)) break;
    }
    const perto = this.chuteDaVez(achou); if (perto >= 0) { while (this.i < perto) this.calado(ev[this.i]); this.ate = perto; this.aberto = false; this.mostrar(); return; }
    const alvo = achou < 0 ? null : ev[achou], falta = alvo ? hora(alvo) - this.relogio : Infinity;
    // alguém está na cara do gol e o próximo lance não é o chute dele: primeiro essa jogada se resolve em campo
    if (alvo && !PAUSA.has(alvo.tipo) && !this.pulando && cena.naCara() && (this.presa += dt) < 2.5) { cena.encaminhar(null); cena.seguir(this.bola); return; } if (!cena.naCara()) this.presa = 0;
    if (alvo && falta <= (PAUSA.has(alvo.tipo) ? 0 : this.pulando ? 25 : ANTES)) {
      let s = achou; while (s > this.i && this.ligado(ev[s - 1], ev[s])) s--;
      while (this.i < s) this.calado(ev[this.i]);
      const corta = this.pulando && !PAUSA.has(alvo.tipo); if (corta) cena.abrir(ev[s]); this.aberto = corta && s === achou; this.pular(false);
      this.ate = achou; this.mostrar(); return;
    }
    while (this.i < ev.length && hora(ev[this.i]) <= this.relogio && this.i !== achou) this.calado(ev[this.i]);
    if (!this.g.corrido() && (!alvo || falta > ANTES)) this.pular(true); else if (this.g.corrido()) this.pular(false);
    cena.encaminhar(alvo && !PAUSA.has(alvo.tipo) && falta < ANTES + 95 ? alvo : null, Math.min(1, Math.max(0.15, 1 - (falta - ANTES) / 95))); cena.seguir(alvo && !PAUSA.has(alvo.tipo) && falta < ANTES + 70 ? ((alvo.tipo === 'defesa' || alvo.tipo === 'bloqueio' || alvo.tipo === 'falta' ? 1 - alvo.lado : alvo.lado) as Lado) : this.bola);
  }
}

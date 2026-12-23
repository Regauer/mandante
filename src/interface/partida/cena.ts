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
import type { Vaga } from '../../nucleo/tatica/formacoes';

export const CX = 105, CY = 68;
const MEIO = CY / 2;
/** Distância da bola ao centro do botão quando está dominada. */
const PE = 1.6;
export type Lado = 0 | 1;
interface P2 { x: number; y: number }

export interface Agente {
  id: string; nome: string; lado: Lado; vaga: Vaga; num: number;
  x: number; y: number; vx: number; vy: number; vmax: number;
  /** direção do corpo (radianos) */
  olhar: number; semente: number;
  /** segundos no chão ou batido no drible; comemoração */
  caido: number; vibra: number;
  /** lugar para onde está indo pela forma do time */
  tx: number; ty: number; parado: boolean;
  /** ordem do lance, acima da forma. `em`: segundos que faltam para chegar; `v`: velocidade fixa */
  alvo: { x: number; y: number; em?: number; v?: number } | null;
  /** ponto de apoio escolhido perto do lugar na forma do time, e quando pensar de novo */
  dx: number; dy: number; repensa: number;
  /** segundos que ainda dura a infiltração nas costas da defesa */
  corrida: number;
}

interface Passo { t: number; ini?: () => void; roda?: (dt: number, t: number) => boolean; dur?: number; fim?: () => void }
interface Voo { x0: number; y0: number; x1: number; y1: number; z0: number; z1: number; alto: number; dur: number; t: number; mu: number }
interface Opcao { m: Agente; p: P2; v: number; alto: number; seg: number; nota: number }

const FINAIS = new Set(['gol', 'defesa', 'fora', 'bloqueio']);
export function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }
const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const mistura = (a: number, b: number, k: number) => a + (b - a) * k;
const dist = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.y - b.y);
/** Atrito da bola rolando (por segundo): sai forte e chega mansa. */
const ATRITO = 0.3;
/** Segundos que uma bola rasteira solta a `v` m/s leva para andar `d` metros. */
const tempoRolando = (d: number, v: number) => -Math.log(1 - Math.min(0.93, (ATRITO * d) / v)) / ATRITO;

export type Som = 'chute' | 'passe' | 'apito' | 'apitoInicio' | 'apitoIntervalo' | 'apitoFinal' | 'gol' | 'quase' | 'defesa' | 'trave';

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
  private voo: Voo | null = null;
  private parada = 0;
  private foco = { x: CX / 2, y: MEIO };
  private ataque: [number, number] = [0.5, 0.5];
  private pressiona: Agente | null = null;
  private relogio = 0;
  private contador = 0;
  private numeros: [number, number] = [12, 12];
  private controle = 0; private pensa = 0; private veioDe: Agente | null = null; private rumo = 0;
  private rumoA: P2 | null = null; private chamado: Agente | null = null;

  constructor(times: { clube: Clube; jogadores: { jogador: Jogador; vaga: Vaga }[] }[]) {
    times.forEach((t, lado) => t.jogadores.forEach(({ jogador, vaga }, i) => this.agentes.push(this.criar(jogador, lado as Lado, vaga, i + 1))));
    this.saida(0);
  }

  private criar(j: Jogador, lado: Lado, vaga: Vaga, num: number): Agente {
    return {
      id: j.id, nome: j.apelido, lado, vaga, num, x: CX / 2, y: MEIO, vx: 0, vy: 0, vmax: 6.6 + (j.atr.velocidade / 100) * 2.4,
      olhar: lado === 0 ? 0 : Math.PI, semente: hash(j.id + j.nome), caido: 0, vibra: 0, tx: CX / 2, ty: MEIO, parado: true, alvo: null, dx: 0, dy: 0, repensa: 0, corrida: 0,
    };
  }

  agente(id?: string): Agente | null { return this.agentes.find((a) => a.id === id) ?? null; }
  private goleiro(lado: Lado): Agente | null { return this.agentes.find((a) => a.lado === lado && a.vaga.pos === 'GOL') ?? null; }
  private golX(ataque: Lado): number { return ataque === 0 ? CX : 0; }
  private sorte(s: string): number { return hash(`${s}${++this.contador}`); }
  get ocupada(): boolean { return this.fila.length > 0 && !this.fundo; }
  private fundo = false;
  seguir(lado: Lado) { if (this.fila.length) return; this.fundo = true; this.rumoA = null; this.chamado = null; this.jogar(lado, 1.6); }

  private ponto(e: P2): P2 {
    return { x: limitar(((e.x + 0.5 + (this.sorte('x') - 0.5) * 0.6) / 12) * CX, 3, CX - 3), y: limitar(((e.y + 0.5 + (this.sorte('y') - 0.5) * 0.6) / 8) * CY, 2.5, CY - 2.5) };
  }

  // ------------------------------------------------------------ forma do time
  private linhaDefesa(b: number): number { return limitar(0.55 * b + 3, 7, 47); }

  private lugar(a: Agente, f: P2 = this.foco): P2 {
    const meu = a.lado === 0, bx = meu ? f.x : CX - f.x, by = meu ? f.y : CY - f.y;
    const volta = (x: number, y: number): P2 => (meu ? { x, y } : { x: CX - x, y: CY - y });
    const k = this.ataque[a.lado];
    if (a.vaga.pos === 'GOL') {
      const d = Math.hypot(bx, by - MEIO) || 1, sai = limitar(d * 0.13, 1.2, mistura(6, 15, k));
      return volta((bx / d) * sai, MEIO + ((by - MEIO) / d) * sai);
    }
    const linha = this.agentes.filter((o) => o.lado === a.lado && o.vaga.pos !== 'GOL');
    let menor = 11, maior = 0;
    for (const o of linha) { menor = Math.min(menor, o.vaga.x); maior = Math.max(maior, o.vaga.x); }
    const fx = (a.vaga.x - menor) / Math.max(1, maior - menor), fy = (a.vaga.y - 3.5) / 3.5, ponta = Math.abs(fy) > 0.6, lado = Math.sign(fy) || 1;

    const dl = this.linhaDefesa(bx), dc = limitar(0.32 * bx + 11, 17, 33);
    let dx = dl + fx * dc;
    if (fx > 0.3) dx = Math.min(dx, Math.max(bx + 9, dl + fx * 20));
    const dy = MEIO + fy * mistura(18, 23, limitar(bx / 60, 0, 1)) + (by - MEIO) * 0.36;

    const al = limitar(0.6 * bx + 3, 13, 55), rival = CX - this.linhaDefesa(CX - bx) - 0.8, frente = limitar(Math.max(rival, bx + 6), al + 26, CX - 7);
    let ax = al + fx * (frente - al), ay = MEIO + fy * 31 + (by - MEIO) * 0.1;
    const mesmoLado = (by - MEIO) * fy > 0 && Math.abs(by - MEIO) > 8;
    if (ponta) {
      const lateral = fx < 0.45, dobra = mesmoLado && bx > 58;
      if (lateral) { ax += bx > 35 ? 9 : 4; if (dobra) ax = limitar(bx + (bx > 72 ? 3 : -3), ax, al + 24); ay = MEIO + lado * (dobra ? 29 : bx > 60 ? 21 : 26); }
      else ay = MEIO + lado * (dobra && linha.some((o) => o !== a && o.vaga.x < a.vaga.x && Math.abs(o.vaga.y - a.vaga.y) < 1) ? 20 : 28);
    }
    if (bx > 78 && Math.abs(by - MEIO) > 13 && fx > 0.5 && !(ponta && mesmoLado)) {
      const ordem = linha.filter((o) => (o.vaga.x - menor) / Math.max(1, maior - menor) > 0.5 && !(Math.abs((o.vaga.y - 3.5) / 3.5) > 0.6 && (by - MEIO) * (o.vaga.y - 3.5) > 0)).sort((p, q) => q.vaga.x - p.vaga.x || p.num - q.num).indexOf(a), s = Math.sign(by - MEIO);
      const area = [[94, 0], [99, s * 3.5], [97, -s * 6], [86, s * 3], [84, -s * 9]][ordem];
      if (area) { ax = area[0]; ay = MEIO + area[1]; }
    }
    if (ax > rival && ax > bx) ax = Math.max(rival, bx);
    return volta(limitar(mistura(dx, ax, k), 2, CX - 4), limitar(mistura(dy, ay, k), 2, CY - 2));
  }

  /** Cinco vezes por segundo o time se reorganiza: um pressiona, um cobre, os outros guardam a linha e marcam por perto. */
  private organizar() {
    const defende = (1 - this.posse) as Lado, golDef = defende === 0 ? 0 : CX, fora = this.agentes.filter((a) => a.lado === defende && a.vaga.pos !== 'GOL' && a.caido <= 0);
    const onde: P2 = this.voo && this.recebe ? { x: this.voo.x1, y: this.voo.y1 } : this.bola;
    const perto = [...fora].sort((a, b) => dist(a, onde) - dist(b, onde));
    if (!this.pressiona || !fora.includes(this.pressiona) || (perto[0] && dist(perto[0], onde) < dist(this.pressiona, onde) - 2.5)) this.pressiona = perto[0] ?? null;
    const cobre = perto.find((a) => a !== this.pressiona) ?? null;
    const bolaDef = Math.abs(this.bola.x - golDef), livres = new Set(this.agentes.filter((o) => o.lado === this.posse && o.vaga.pos !== 'GOL' && o !== this.dono));
    const d = Math.hypot(golDef - onde.x, MEIO - onde.y) || 1, ux = (golDef - onde.x) / d, uy = (MEIO - onde.y) / d;
    this.chamarCorrida();
    for (const a of this.agentes) {
      const l = this.lugar(a);
      if (a.lado === defende && a.vaga.pos !== 'GOL') {
        const db = dist(a, onde);
        if (a === this.pressiona && db < 24 && bolaDef < 88) { const r = bolaDef < 40 ? 2.1 : 3; l.x = onde.x + ux * r; l.y = onde.y + uy * r; }
        else if (a === cobre && db < 18 && bolaDef < 70) { l.x = mistura(l.x, onde.x + ux * 8, 0.6); l.y = mistura(l.y, onde.y + uy * 8, 0.6); }
        else if (bolaDef < 45) {
          let m: Agente | null = null, dm = 8.5;
          for (const o of livres) { const q = Math.hypot(o.x - l.x, o.y - l.y); if (q < dm) { dm = q; m = o; } }
          if (m) { livres.delete(m); const g = Math.hypot(golDef - m.x, MEIO - m.y) || 1; l.x = mistura(l.x, m.x + ((golDef - m.x) / g) * 1.8, 0.65); l.y = mistura(l.y, m.y + ((MEIO - m.y) / g) * 1.8, 0.65); }
        }
      } else if (a.lado === this.posse && a.vaga.pos !== 'GOL' && a !== this.dono) {
        const dir = a.lado === 0 ? 1 : -1;
        if (a.corrida > 0) { l.x = a.x + dir * 10; l.y = mistura(a.y, MEIO, 0.12); }
        else {
          if (a === this.chamado && this.rumoA) { l.x = mistura(l.x, this.rumoA.x, 0.7); l.y = mistura(l.y, this.rumoA.y, 0.7); const lim = this.impedimento(a.lado); if ((l.x - lim) * dir > 0) l.x = lim; }
          if ((a.repensa -= 0.2) <= 0) this.apoiar(a, l);
          l.x += a.dx; l.y += a.dy;
        }
      }
      a.tx = limitar(l.x, 0.5, CX - 0.5); a.ty = limitar(l.y, 1, CY - 1);
    }
  }

  private impedimento(lado: Lado): number {
    const dir = lado === 0 ? 1 : -1, xs = this.agentes.filter((o) => o.lado !== lado).map((o) => o.x * dir).sort((a, b) => b - a);
    return Math.max(xs[1] ?? 0, this.bola.x * dir, (CX / 2) * dir) * dir;
  }

  private apoiar(a: Agente, base: P2) {
    a.repensa = 0.9 + this.sorte('ap') * 0.9;
    const dir = a.lado === 0 ? 1 : -1, lim = this.impedimento(a.lado), rivais = this.agentes.filter((o) => o.lado !== a.lado), meus = this.agentes.filter((o) => o.lado === a.lado && o !== a);
    let melhor = -9, bx = 0, by = 0;
    for (let i = 0; i < 17; i++) {
      const r = i === 0 ? 0 : i < 9 ? 4 : 8, g = (i % 8) * (Math.PI / 4), x = base.x + Math.cos(g) * r, y = base.y + Math.sin(g) * r;
      if (x < 2 || x > CX - 2 || y < 2 || y > CY - 2 || (x - lim) * dir > 0.2) continue;
      const p = { x, y }, db = dist(p, this.bola), livre = Math.min(9, ...rivais.map((o) => dist(o, p))), colega = Math.min(11, ...meus.map((o) => Math.hypot(o.tx - x, o.ty - y)));
      let n = livre * 0.13 + colega * 0.07 - r * 0.045 - Math.hypot(x - base.x - a.dx, y - base.y - a.dy) * 0.02;
      if (db < 30 && !this.fechado(this.bola, p, a.lado)) n += 0.4;
      if (db < 7) n -= 0.6;
      if (n > melhor) { melhor = n; bx = x - base.x; by = y - base.y; }
    }
    a.dx = bx; a.dy = by;
  }

  private chamarCorrida() {
    const d = this.dono; if (!d || d.vaga.pos === 'GOL' || this.controle < 0.25 || this.controle > 1.6) return;
    const dir = d.lado === 0 ? 1 : -1, b = d.lado === 0 ? d.x : CX - d.x;
    if (b < 30 || b > 88 || this.pressao(d) < 3 || this.agentes.some((o) => o.lado === d.lado && o.corrida > 0) || this.sorte('co') > 0.2) return;
    const lim = this.impedimento(d.lado), l = this.agentes.filter((o) => o.lado === d.lado && o !== d && o.vaga.x > 5 && o.vaga.pos !== 'GOL' && Math.abs(o.x - lim) < 9 && (lim - o.x) * dir > -0.2 && dist(o, d) < 38);
    if (l.length && Math.abs((d.lado === 0 ? CX : 0) - lim) > 14) l[Math.floor(this.sorte('cq') * l.length)].corrida = 1.9;
  }

  // ------------------------------------------------------------ arrumações
  private limpar() { this.fundo = false; this.fila = []; this.voo = null; this.dono = null; this.recebe = null; this.parada = 0; this.rede = 0; this.cartao = null; this.pressiona = null; this.controle = 0; this.pensa = 0; this.veioDe = null; this.rumoA = null; this.chamado = null; for (const a of this.agentes) { a.corrida = 0; a.dx = a.dy = 0; a.repensa = a.semente; a.alvo = null; a.vibra = 0; a.caido = 0; } }
  private por(a: Agente, p: P2) { a.x = a.tx = p.x; a.y = a.ty = p.y; a.vx = a.vy = 0; a.alvo = null; a.caido = 0; a.vibra = 0; a.parado = true; a.olhar = Math.atan2(this.bola.y - a.y, this.bola.x - a.x || 0.01); }

  saida(lado: Lado) {
    this.limpar(); this.posse = lado; this.corte = 1; this.parada = 1; this.ataque = [0.5, 0.5];
    this.bola = { x: CX / 2, y: MEIO, z: 0, giro: 0 }; this.foco = { x: CX / 2, y: MEIO };
    for (const a of this.agentes) {
      const x = a.vaga.pos === 'GOL' ? 4 : limitar(((a.vaga.x - 2) / 7) * 34 + 16, 14, 50), y = MEIO + ((a.vaga.y - 3.5) / 3.5) * 27;
      const dc = Math.hypot(CX / 2 - x, MEIO - y), xx = a.lado !== lado && dc < 10 ? CX / 2 - Math.sqrt(Math.max(0, 106 - (y - MEIO) ** 2)) : x;
      this.por(a, a.lado === 0 ? { x: xx, y } : { x: CX - xx, y: CY - y });
    }
    // quem joga atrás de outro recua, para dois botões não começarem no mesmo lugar
    for (const a of this.agentes) if (this.agentes.some((b) => b !== a && b.lado === a.lado && b.vaga.x > a.vaga.x && dist(a, b) < 6)) this.por(a, { x: a.x + (a.lado === 0 ? -8 : 8), y: a.y });
    const c = this.agentes.filter((a) => a.lado === lado && a.vaga.pos !== 'GOL').sort((a, b) => b.vaga.x - a.vaga.x || Math.abs(a.vaga.y - 3.5) - Math.abs(b.vaga.y - 3.5))[0];
    if (c) { this.por(c, { x: CX / 2 + (lado === 0 ? 0.8 : -0.8), y: MEIO }); this.dono = c; }
  }

  /** Abre um lance no meio da jogada: bola com quem vai agir e os dois times já na forma certa. */
  abrir(e: EventoPartida) {
    this.limpar(); this.corte = 1;
    const quem = this.agente(e.jogadorId), pt = this.ponto(e);
    this.posse = quem && e.tipo !== 'desarme' && e.tipo !== 'falta' && e.tipo !== 'defesa' && e.tipo !== 'bloqueio' ? quem.lado : (1 - e.lado) as Lado;
    const dir = this.posse === 0 ? 1 : -1;
    if (e.tipo === 'passe') pt.x = limitar(pt.x - dir * 11, 6, CX - 6);
    this.ataque = this.posse === 0 ? [1, 0] : [0, 1];
    this.foco = { ...pt }; this.bola = { ...pt, z: 0, giro: 0 };
    for (const a of this.agentes) this.por(a, this.lugar(a));
    const c = quem && quem.lado === this.posse ? quem : this.agente(e.outroId) ?? this.maisPerto(pt, this.posse, true);
    if (c) {
      const l = this.lugar(c), p = c.vaga.pos === 'GOL' ? l : { x: mistura(l.x, pt.x, 0.7), y: mistura(l.y, pt.y, 0.7) };
      this.por(c, p); this.bola.x = p.x + dir * 0.8; this.bola.y = p.y; this.foco = { ...p }; this.dono = c; c.olhar = dir > 0 ? 0 : Math.PI;
    }
    this.organizar();
    for (const a of this.agentes) if (a !== c) this.por(a, { x: a.tx, y: a.ty });
  }

  // ------------------------------------------------------------ elenco em campo
  trocar(sai: string, entra: Jogador) {
    const i = this.agentes.findIndex((a) => a.id === sai);
    if (i < 0) return;
    const velho = this.agentes[i], novo = this.criar(entra, velho.lado, velho.vaga, this.numeros[velho.lado]++);
    novo.x = novo.tx = velho.x; novo.y = novo.ty = velho.y;
    this.agentes[i] = novo;
    if (this.dono === velho) this.dono = novo;
  }
  expulsar(id: string) { this.agentes = this.agentes.filter((a) => a.id !== id); if (this.dono?.id === id) this.dono = null; }
  aplicarSemMostrar(e: EventoPartida, jogador: (id: string) => Jogador | undefined) {
    if (e.tipo === 'substituicao' && e.jogadorId && e.outroId) { const j = jogador(e.jogadorId); if (j) this.trocar(e.outroId, j); }
    if (e.tipo === 'vermelho' && e.jogadorId) this.expulsar(e.jogadorId);
  }

  // ------------------------------------------------------------ peças do roteiro
  private espera(dur: number, fim?: () => void) { this.fila.push({ t: 0, dur, fim }); }
  private agora(f: () => void) { this.fila.push({ t: 0, dur: 0, fim: f }); }
  private emSeguida(...p: Passo[]) { this.fila.splice(1, 0, ...p); }
  private tomar(a: Agente) { this.controle = 0; this.pensa = 0.12; this.rumo = 0; a.corrida = 0; this.dono = a; this.posse = a.lado; this.recebe = null; this.voo = null; a.alvo = null; }

  /** Tira a bola do pé e a coloca no ar ou na grama até `p`. `v` é a velocidade de saída. Devolve quanto tempo ela leva. */
  private soltar(p: P2, v: number, alto = 0, z1 = 0): number {
    const d = Math.hypot(p.x - this.bola.x, p.y - this.bola.y), rasteira = alto <= 0 && v < 19.5, dur = Math.max(0.2, rasteira ? tempoRolando(d, v) : d / v);
    if (this.dono) { this.dono.olhar = Math.atan2(p.y - this.dono.y, p.x - this.dono.x); this.dono.alvo = null; this.veioDe = this.dono; this.dono = null; }
    this.voo = { x0: this.bola.x, y0: this.bola.y, x1: p.x, y1: p.y, z0: this.bola.z, z1, alto, dur, t: 0, mu: rasteira ? ATRITO : 0.05 };
    return dur;
  }

  // ------------------------------------------------------------ bola rolando: cada um decide por si
  private pressao(a: P2 & { lado: Lado }): number { let m = 99; for (const o of this.agentes) if (o.lado !== a.lado && o.caido <= 0) m = Math.min(m, dist(o, a)); return m; }

  /** Quanto vale ter a bola em `p`: mais perto do gol e mais por dentro vale mais; o rumo do próximo lance também puxa. */
  private valor(p: P2, lado: Lado): number {
    const b = (lado === 0 ? p.x : CX - p.x) / CX, c = 1 - Math.abs(p.y - MEIO) / MEIO;
    return 0.9 * b ** 1.5 + Math.max(0, b - 0.62) * c * 0.8 - (this.rumoA ? dist(p, this.rumoA) / 62 : 0);
  }

  /** Folga (s) do rival que chega mais perto de cortar a bola rasteira de `a` até `b`. Negativa: ele corta. */
  private folga(a: P2, b: P2, v: number, lado: Lado): number {
    const d = dist(a, b), n = Math.max(3, Math.ceil(d / 3)); let pior = 9;
    for (const o of this.agentes) {
      if (o.lado === lado || o.caido > 0) continue;
      for (let i = 1; i <= n; i++) {
        const s = i / n; if (s * d < 2.2) continue;
        const x = mistura(a.x, b.x, s), y = mistura(a.y, b.y, s), q = Math.hypot(x - o.x - o.vx * 0.25, y - o.y - o.vy * 0.25);
        pior = Math.min(pior, 0.25 + Math.max(0, q - 1.1) / (o.vmax * 0.78) - tempoRolando(s * d, v));
      }
    }
    return pior;
  }

  private opcoes(d: Agente): Opcao[] {
    const r: Opcao[] = [], dir = d.lado === 0 ? 1 : -1, lim = this.impedimento(d.lado), aqui = this.valor(this.bola, d.lado);
    for (const m of this.agentes) {
      if (m === d || m.lado !== d.lado || m.caido > 0 || (m.x - lim) * dir > 0.3) continue;
      const gol = m.vaga.pos === 'GOL', pontos: P2[] = [], t0 = limitar(dist(m, this.bola) / 13, 0.4, 1.8);
      pontos.push({ x: m.x + m.vx * t0 * 0.8, y: m.y + m.vy * t0 * 0.8 });
      if (!gol && (m.corrida > 0 || m.vx * dir > 2.5)) { const f = m.corrida > 0 ? 9 : 5; pontos.push({ x: m.x + dir * f, y: m.y + limitar(m.vy, -2, 2) * 1.2 }); }
      for (const q of pontos) {
        const p = { x: limitar(q.x, 2, CX - 2), y: limitar(q.y, 1.8, CY - 1.8) }, dd = dist(this.bola, p); if (dd < 5 || dd > 46) continue;
        const livre = this.pressao({ ...p, lado: d.lado }), chega = Math.max(0, dist(m, p) - 0.8) / (m.vmax * 0.8) + 0.1;
        const v = limitar(7.5 + ATRITO * dd * 1.05, 9.5, 18.5), tr = tempoRolando(dd, v), fr = dd < 34 ? Math.min(this.folga(this.bola, p, v, d.lado), tr - chega + 0.5) : -9;
        const va = 15 + dd * 0.11, ta = dd / va, fa = dd > 15 ? Math.min((livre - 1) / 6 + 0.1, ta - chega + 0.5) : -9;
        const alto = fa > fr + 0.35, folga = alto ? fa : fr, seg = 1 / (1 + Math.exp(-6 * (folga - 0.05)));
        const nota = seg * (0.42 + 2.1 * (this.valor(p, d.lado) - aqui) + 0.045 * Math.min(8, livre)) - (1 - seg) * 1.3 + this.sorte('n') * 0.14
          - (m === this.veioDe ? 0.13 : 0) - (alto ? 0.13 : 0) - Math.max(0, dd - 22) * 0.012 - (gol ? 0.3 : 0);
        r.push({ m, p, v: alto ? va : v, alto: alto ? 1.23 * ta * ta : 0, seg, nota });
      }
    }
    return r;
  }

  private tocar(o: { m: Agente; p: P2; v: number; alto: number }) {
    this.aoSom('passe'); this.parada = 0;
    const dur = this.soltar(o.p, o.v, o.alto); this.recebe = o.m; o.m.corrida = 0; o.m.alvo = { ...o.p, em: dur };
  }

  private decidir(quem: Agente | null, t: number, zona: P2 | null) {
    const d = this.dono!, dir = d.lado === 0 ? 1 : -1, gol = d.vaga.pos === 'GOL', aperto = this.pressao(d);
    if (this.controle > (gol ? 1.1 : aperto < 3 ? 0.3 : 0.5 + d.semente * 0.3) && d !== quem) {
      const ops = this.opcoes(d).filter((o) => o.seg > 0.7);
      if (quem) for (const o of ops) if (o.m === quem) o.nota += 0.5 + t * 0.4;
      let m: Opcao | null = null; for (const o of ops) if (!m || o.nota > m.nota) m = o;
      const espaco = this.parada ? 0 : Math.min(9, this.aFrente(d, 0)) / 9, segura = this.parada || gol ? -1 : 0.44 + espaco * 0.3 - (aperto < 3.5 ? 0.3 : 0) - Math.max(0, this.controle - 0.9) * 0.17;
      if (quem && t > 3.4 && (!m || m.m !== quem)) { const e = this.encontro(this.bola, quem, zona ?? { x: quem.tx, y: quem.ty }); this.tocar({ m: quem, ...e }); return; }
      if (m && m.nota > segura) { this.tocar(m); return; }
      if (this.controle > 4.5) { const l = this.maisPerto({ x: d.x - dir * 10, y: d.y }, d.lado, true, d); if (l) { this.tocar({ m: l, ...this.encontro(this.bola, l, l) }); return; } }
    }
    if (gol || this.parada) { d.alvo = { x: d.x, y: d.y, v: 1 }; return; }
    let melhor = -9, g = this.rumo;
    for (const a of [this.rumo, 0, 0.45, -0.45, 0.9, -0.9, 1.5, -1.5]) {
      const x = d.x + Math.cos(a) * 7 * dir, y = d.y + Math.sin(a) * 7; if (x < 2 || x > CX - 2 || y < 2 || y > CY - 2) continue;
      const n = Math.min(9, this.aFrente(d, a)) * 0.1 + Math.cos(a) * 0.3 + (this.valor({ x, y }, d.lado) - this.valor(d, d.lado)) * 1.5 + (a === this.rumo ? 0.15 : 0);
      if (n > melhor) { melhor = n; g = a; }
    }
    this.rumo = g; const campo = this.aFrente(d, g), v = aperto < 2.6 ? 2.6 : campo > 9 ? 5.8 : campo > 6 ? 4.4 : 3;
    d.alvo = { x: limitar(d.x + Math.cos(g) * 7 * dir, 1.5, CX - 1.5), y: limitar(d.y + Math.sin(g) * 7, 1.5, CY - 1.5), v };
  }
  private aFrente(d: Agente, g: number): number {
    const dir = d.lado === 0 ? 1 : -1, x = d.x + Math.cos(g) * 5 * dir, y = d.y + Math.sin(g) * 5; let m = 99;
    for (const o of this.agentes) if (o.lado !== d.lado && o.caido <= 0) m = Math.min(m, Math.hypot(o.x - x, o.y - y));
    return m;
  }

  /** Bola rolando por `dur` segundos. Com `quem`, só acaba quando a bola chega nele: é assim que o jogo caminha para o lance do motor. */
  private livre(dur: number, quem: Agente | null = null, zona: P2 | null = null): Passo {
    return { t: 0, ini: () => { this.chamado = quem ?? this.chamado; if (zona) this.rumoA = zona; }, roda: (dt, t) => {
      if (this.dono) {
        this.controle += dt;
        if (quem && this.dono === quem) return this.controle > 0.3;
        if (quem && t > 11) { this.tomar(quem); this.bola.x = quem.x; this.bola.y = quem.y; return true; }
        if ((this.pensa -= dt) <= 0) { this.pensa = 0.14; this.decidir(quem, t, zona); }
        return !quem && t >= dur && !!this.dono;
      }
      const r = this.recebe ?? quem ?? this.maisPerto(this.bola, this.posse, true); if (!r) return true;
      const db = dist(r, this.bola);
      if (db < 1.9 && this.bola.z < 1.6 && (!this.voo || this.voo.t > this.voo.dur * 0.6)) { this.tomar(r); return false; }
      if (!this.voo) { this.recebe = r; r.alvo = { x: this.bola.x, y: this.bola.y, v: r.vmax }; if (t > 9 + dur) this.tomar(r); }
      return false;
    } };
  }

  private entregar(quem: Agente, zona: P2 | null = null) {
    this.agora(() => { if (this.posse !== quem.lado && this.recebe !== quem) this.emSeguida(...this.perda(this.posse)); });
    this.fila.push(this.livre(0, quem, zona));
  }

  private perda(lado: Lado, lateral = false): Passo[] {
    return [{ t: 0, roda: (dt, t) => {
      if (this.dono) { this.controle += dt; if ((this.pensa -= dt) <= 0) { this.pensa = 0.2; if (this.controle < 0.45) this.decidir(this.dono, 0, null); } return this.controle > 0.45; }
      const r = this.recebe ?? this.maisPerto(this.bola, lado, true); if (!r) return true;
      if (!this.voo) r.alvo = { x: this.bola.x, y: this.bola.y, v: r.vmax };
      if ((dist(r, this.bola) < 1.9 && !this.voo) || t > 5) this.tomar(r);
      return false;
    }, fim: () => {
      const d = this.dono; if (!d || d.lado !== lado) return;
      this.parada = 0; const dir = lado === 0 ? 1 : -1, rivais = this.agentes.filter((o) => o.lado !== lado && o.vaga.pos !== 'GOL' && o.caido <= 0), colegas = this.agentes.filter((o) => o.lado === lado && o !== d && o.vaga.pos !== 'GOL' && dist(o, d) > 7 && dist(o, d) < 42);
      this.aoSom('passe');
      if (lateral && colegas.length) {
        const a = colegas.sort((p, q) => Math.min(p.y, CY - p.y) - Math.min(q.y, CY - q.y) + (dist(p, d) - dist(q, d)) * 0.4)[0], borda = a.y < MEIO ? -1 : CY + 1, x = limitar(a.x + dir * 5, 3, CX - 3);
        a.alvo = { x, y: limitar(borda, 2, CY - 2), v: a.vmax * 0.9 }; this.soltar({ x, y: borda }, 16);
        this.emSeguida(this.viagem(null, () => { a.alvo = null; this.posse = (1 - lado) as Lado; this.bola.y = limitar(borda, 0.3, CY - 0.3); this.recebe = null; }), { t: 0, dur: 0.4 }, { t: 0, roda: (dt, t) => { const r = this.maisPerto(this.bola, (1 - lado) as Lado, true)!; r.alvo = { x: this.bola.x, y: this.bola.y, v: 5.5 }; if (dist(r, this.bola) < 1.4 || t > 3) { this.tomar(r); this.parada = 1; return true; } return false; } }, { t: 0, dur: 0.5 });
        return;
      }
      let melhor: P2 | null = null, ladrao: Agente | null = null, custo = 99;
      for (const o of rivais) for (const a of colegas) {
        const dx = a.x - this.bola.x, dy = a.y - this.bola.y, s = limitar(((o.x - this.bola.x) * dx + (o.y - this.bola.y) * dy) / (dx * dx + dy * dy || 1), 0.4, 1), p = { x: this.bola.x + dx * s, y: this.bola.y + dy * s };
        const c = dist(p, o) + (dx * dir < -3 ? 3 : 0) + (dist(p, this.bola) < 6 ? 4 : 0); if (c < custo) { custo = c; melhor = p; ladrao = o; }
      }
      if (!melhor || !ladrao) return;
      const quem = ladrao, dd = dist(this.bola, melhor), v = limitar(7 + ATRITO * dd, 9, 17), dur = this.soltar(melhor, v);
      quem.alvo = { ...melhor, em: dur }; this.recebe = null;
      this.emSeguida(this.viagem(quem, () => this.tomar(quem)));
    } }];
  }

  private fechado(a: P2, b: P2, lado: Lado): boolean {
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy || 1;
    return this.agentes.some((o) => { if (o.lado === lado) return false; const s = ((o.x - a.x) * dx + (o.y - a.y) * dy) / d2; return s > 0.12 && s < 0.9 && Math.hypot(a.x + dx * s - o.x, a.y + dy * s - o.y) < 1.5; });
  }

  private encontro(de: P2, para: Agente, pt: P2): { p: P2; v: number; alto: number } {
    const dir = para.lado === 0 ? 1 : -1, lim = this.impedimento(para.lado);
    const opcao = (desvio: number) => {
      let p: P2 = { x: para.x, y: para.y }, v = 14, alto = 0;
      for (let i = 0; i < 3; i++) {
        const d = Math.max(4, dist(de, p)), longo = d > 32; v = longo ? 15 + d * 0.11 : limitar(7.5 + ATRITO * d * 1.05, 9.5, 18.5);
        const t = longo ? d / v : tempoRolando(d, v), alcance = para.vmax * 0.75 * t, dq = dist(para, pt) || 1, f = Math.min(1, alcance / dq); alto = longo ? 1.23 * t * t : 0;
        p = { x: mistura(para.x, pt.x, f), y: mistura(para.y, pt.y, f) };
      }
      if ((p.x - lim) * dir > 7) p.x = lim + dir * 7;
      const dx = p.x - de.x, dy = p.y - de.y, d = Math.hypot(dx, dy) || 1;
      if (desvio) p = { x: p.x - (dy / d) * desvio, y: p.y + (dx / d) * desvio };
      if (d < 5) p = { x: de.x + (dx / d) * 5, y: de.y + (dy / d) * 5 };
      return { p: { x: limitar(p.x, 1.5, CX - 1.5), y: limitar(p.y, 1.5, CY - 1.5) }, v, alto };
    };
    const direto = opcao(0); if (direto.alto) return direto;
    let melhor = direto, nota = this.folga(de, direto.p, direto.v, para.lado);
    for (const s of [2.5, -2.5]) { const o = opcao(s), n = o.alto ? -9 : this.folga(de, o.p, o.v, para.lado); if (n > nota + 0.1) { nota = n; melhor = o; } }
    if (nota > 0) return melhor;
    const d = dist(de, direto.p), v = 14 + d * 0.1; return d > 11 ? { p: direto.p, v, alto: Math.max(1.8, 1.23 * (d / v) ** 2) } : melhor;
  }

  /** Com a bola no pé: domina, levanta a cabeça e anda um pouco com ela. Some a pressa quando ninguém aperta. */
  private dominar(quem: Agente, extra = 0) {
    let dur = 0.5;
    this.fila.push({ t: 0, ini: () => {
      const rival = this.agentes.reduce((m, o) => (o.lado !== quem.lado ? Math.min(m, dist(o, quem)) : m), 99), dir = quem.lado === 0 ? 1 : -1;
      dur = quem.vaga.pos === 'GOL' ? 1.5 : (rival < 3 ? 0.35 : rival < 7 ? 0.65 : 1.05) + this.sorte('d') * 0.5 + extra;
      if (quem.vaga.pos !== 'GOL' && rival > 3.5 && !this.parada) quem.alvo = { x: limitar(quem.x + dir * 6, 3, CX - 3), y: mistura(quem.y, quem.ty, 0.2), v: rival > 7 ? 3.6 : 2.4 };
    }, roda: (_dt, t) => t >= dur, fim: () => { quem.alvo = null; } });
  }

  private viagem(para: Agente | null, fim: () => void): Passo {
    return { t: 0, roda: (_dt, t) => {
      if (this.voo) return false;
      if (!para) return true;
      if (dist(para, this.bola) < 2.2 || t > 7) return true;
      para.alvo = { x: this.bola.x, y: this.bola.y, v: para.vmax }; return false;
    }, fim };
  }

  private passe(de: Agente, para: Agente, pt: P2) {
    this.entregar(de);
    this.agora(() => { this.chamado = para; this.rumoA = pt; });
    this.dominar(de);
    this.agora(() => { this.tocar({ m: para, ...this.encontro(this.bola, para, pt) }); this.emSeguida(this.viagem(para, () => this.tomar(para))); });
  }

  // ------------------------------------------------------------ roteiro: um lance do motor vira ações
  executar(e: EventoPartida, adiante: EventoPartida[], jogador: (id: string) => Jogador | undefined) {
    if (this.fundo) { this.fundo = false; this.fila = []; }
    const prox: EventoPartida | undefined = adiante[0], quem = this.agente(e.jogadorId), outro = this.agente(e.outroId), pt = this.ponto(e);
    for (const a of this.agentes) if (a !== this.recebe && a !== this.dono) a.alvo = null;
    const fim = [e, ...adiante].findIndex((q) => FINAIS.has(q.tipo) || q.tipo === 'cruzamento'), corta = adiante.slice(0, Math.max(0, fim)).some((q) => ['passeErrado', 'desarme', 'falta'].includes(q.tipo));
    const lance = fim > 0 && !corta ? adiante[fim - 1] : null, aoContrario = lance?.tipo === 'defesa' || lance?.tipo === 'bloqueio';
    this.chamado = lance ? this.agente(aoContrario ? lance.outroId : lance.jogadorId) : null; this.rumoA = lance ? this.ponto(lance) : pt;
    switch (e.tipo) {
      case 'inicio': this.aoSom('apitoInicio'); this.espera(1); break;
      case 'intervalo': case 'fim': this.aoSom(e.tipo === 'fim' ? 'apitoFinal' : 'apitoIntervalo'); this.espera(1.2); break;
      case 'passe':
        if (quem && outro && lance && fim === 1 && this.chamado === outro) this.passe(quem, outro, this.rumoA!); else this.jogar(e.lado, 2.1);
        break;
      case 'conducao': this.jogar(e.lado, 1.9); break;
      case 'drible': this.jogar(e.lado, 0.7); this.conduzir(); break;
      case 'passeErrado': if (quem) { if (e.texto) this.impedir(quem); else { const lat = this.sorte('lt') < 0.22 && prox?.tipo !== 'conducao' && !lance; this.agora(() => { if (this.posse === quem.lado) this.emSeguida(...this.perda(quem.lado, lat)); }); this.fila.push(this.livre(1)); } } break;
      case 'desarme': if (quem) this.desarmar(quem); break;
      case 'cruzamento': if (quem) this.cruzar(quem, prox); break;
      case 'gol': case 'defesa': case 'fora': case 'bloqueio': this.finalizar(e, quem, outro, prox, pt); break;
      case 'falta':
        if (quem && outro) {
          const nomeado = prox && ['amarelo', 'vermelho', 'lesao'].includes(prox.tipo); let faz: Agente = quem, sofre: Agente = outro;
          this.jogar(outro.lado, 0.8);
          if (nomeado) this.entregar(outro, { x: outro.x, y: outro.y });
          this.agora(() => { if (!nomeado) { sofre = this.dono ?? outro; faz = this.maisPerto(this.bola, quem.lado, true) ?? quem; } this.emSeguida(this.disputa(() => [faz, sofre])); });
          this.agora(() => { sofre.caido = 1.8; faz.caido = 0.5; this.dono = null; this.recebe = null; this.aoSom('apito'); this.parada = 1; });
          this.espera(1.7);
          if (prox && FINAIS.has(prox.tipo)) this.agora(() => this.arrumarFalta(outro.lado, this.agente(prox.tipo === 'defesa' || prox.tipo === 'bloqueio' ? prox.outroId : prox.jogadorId)));
          else if (prox?.tipo === 'cruzamento') this.agora(() => this.arrumarFalta(outro.lado, this.agente(prox.jogadorId)));
          else this.agora(() => { this.posse = outro.lado; });
        }
        break;
      case 'amarelo': case 'vermelho':
        if (quem) { this.agora(() => { this.cartao = { x: quem.x, y: quem.y, cor: e.tipo === 'amarelo' ? '#ffd43b' : '#ff4d4d', t: 1.8 }; }); this.espera(1.7, () => { if (e.tipo === 'vermelho') this.expulsar(quem.id); }); }
        break;
      case 'lesao': if (quem) { this.agora(() => { quem.caido = 1.8; }); this.espera(1.8); } break;
      case 'substituicao': { const j = e.jogadorId && jogador(e.jogadorId); if (j && e.outroId) this.trocar(e.outroId, j); break; }
      case 'escanteio': this.arrumarEscanteio(e.lado, prox); break;
      case 'penalti': this.arrumarPenalti(e.lado, quem); break;
      default: break;
    }
  }

  private jogar(lado: Lado, dur: number) {
    this.agora(() => { if (this.posse !== lado) this.emSeguida(...this.perda(this.posse)); });
    this.fila.push(this.livre(dur));
  }

  private conduzir() {
    let a: Agente | null = null, m: Agente | null = null, s = 1;
    this.fila.push({ t: 0, ini: () => { a = this.dono; if (!a || a.vaga.pos === 'GOL') { a = null; return; } m = this.maisPerto(a, (1 - a.lado) as Lado, true); if (m && dist(m, a) > 9) m = null; s = a.y > (m?.y ?? MEIO) ? 1 : -1; }, roda: (_dt, t) => {
      if (!a || !m || this.dono !== a) return true;
      const dir = a.lado === 0 ? 1 : -1, passou = (a.x - m.x) * dir > 0.8;
      a.alvo = { x: limitar(m.x + dir * (passou ? 8 : 2), 2, CX - 2), y: limitar(m.y + s * 3, 2, CY - 2), v: dist(a, m) < 4 ? a.vmax * 0.9 : 5 };
      if (dist(a, m) < 2.6 && m.caido <= 0) m.caido = 0.7;
      return passou || t > 2.2;
    }, fim: () => { this.controle = 0; } });
  }

  private disputa(par: () => [Agente, Agente]): Passo {
    return { t: 0, roda: (_dt, t) => {
      const [marcador, portador] = par(), dir = portador.lado === 0 ? 1 : -1, d = dist(marcador, portador);
      portador.alvo = { x: portador.x + dir * 4, y: mistura(portador.y, marcador.y, 0.3), v: d > 7 ? 4 : 2.6 };
      marcador.alvo = { x: this.bola.x, y: this.bola.y, v: marcador.vmax * 0.95 };
      return d < 1.8 || t > 3;
    }, fim: () => { for (const a of par()) a.alvo = null; } };
  }

  private desarmar(ref: Agente) {
    this.agora(() => {
      if (this.posse === ref.lado) return; // já recuperou no lance anterior
      let quem: Agente = ref;
      this.emSeguida(this.livre(0.5), { t: 0, fim: () => {
        const outro = this.dono; if (!outro) return;
        quem = this.maisPerto(outro, ref.lado, true) ?? ref;
        this.emSeguida(this.disputa(() => [quem, outro]), { t: 0, fim: () => {
          outro.caido = 0.6; const g = quem.lado === 0 ? 1 : -1; this.posse = quem.lado; this.recebe = null;
          this.soltar({ x: limitar(this.bola.x + g * 1.6, 1, CX - 1), y: limitar(this.bola.y + (this.sorte('q') - 0.5) * 3, 1, CY - 1) }, 9); this.recebe = quem;
        } });
      } });
    });
    this.fila.push(this.livre(1));
  }

  private impedir(quem: Agente) {
    this.jogar(quem.lado, 0.8);
    this.agora(() => {
      const d = this.dono; if (!d) return; const dir = d.lado === 0 ? 1 : -1, a = this.agentes.filter((o) => o.lado === d.lado && o !== d && o.vaga.pos !== 'GOL').sort((p, q) => (q.x - p.x) * dir)[0]; if (!a) return;
      const p = { x: limitar(Math.max(a.x * dir, this.impedimento(d.lado) * dir) * dir + dir * 6, 4, CX - 4), y: a.y }; this.aoSom('passe');
      const dur = this.soltar(p, 19, 3.5); a.alvo = { ...p, em: dur }; this.recebe = a;
      this.emSeguida(this.viagem(a, () => { this.aoSom('apito'); this.recebe = null; this.parada = 1; }), { t: 0, dur: 0.9, fim: () => { a.alvo = null; this.posse = (1 - d.lado) as Lado; } });
    });
  }

  private irAte(quem: Agente, max: number): Passo {
    return { t: 0, roda: (_dt, t) => { quem.alvo = { x: this.bola.x, y: this.bola.y, v: 5.5 }; return dist(quem, this.bola) < 1.4 || t > max; }, fim: () => { if (dist(quem, this.bola) < 6) this.tomar(quem); quem.alvo = null; } };
  }

  private cruzar(quem: Agente, prox?: EventoPartida) {
    const parada = this.parada > 0;
    if (!parada) this.entregar(quem, { x: quem.lado === 0 ? CX - 13 : 13, y: (quem.y > MEIO ? CY - 8 : 8) });
    const conclui = prox && FINAIS.has(prox.tipo) ? this.agente(prox.tipo === 'defesa' || prox.tipo === 'bloqueio' ? prox.outroId : prox.jogadorId) : null;
    const s = this.sorte('c'), dir = quem.lado === 0 ? 1 : -1, gx = this.golX(quem.lado);
    const zona = { x: gx - dir * (6.5 + s * 4.5), y: MEIO + (this.sorte('z') - 0.5) * 9 };
    if (!parada) this.fila.push({ t: 0, ini: () => { const borda = quem.y > MEIO ? CY - 6 : 6; quem.alvo = { x: limitar(gx - dir * 11, 6, CX - 6), y: Math.abs(quem.y - MEIO) > 14 ? borda : quem.y, v: quem.vmax * 0.8 }; }, roda: (_dt, t) => t > 0.9 || !quem.alvo || dist(quem, quem.alvo) < 1, fim: () => { quem.alvo = null; } });
    else this.espera(0.9);
    this.agora(() => {
      const recebe = conclui ?? this.maisPerto(zona, (1 - quem.lado) as Lado, true);
      this.aoSom('chute');
      const dur = this.soltar(zona, 18, 3.4, conclui ? 1.9 : 1.2);
      if (recebe) recebe.alvo = { ...zona, em: dur };
      for (const a of this.agentes) if (a !== recebe && a.vaga.pos !== 'GOL' && dist(a, zona) < 9) a.alvo = { x: mistura(a.x, zona.x, 0.5), y: mistura(a.y, zona.y, 0.5), v: 4.5 };
      this.recebe = conclui;
      this.emSeguida(this.viagem(recebe, () => { this.parada = 0; for (const a of this.agentes) a.alvo = null; if (recebe) this.tomar(recebe); }));
    });
  }

  private finalizar(e: EventoPartida, quem: Agente | null, outro: Agente | null, prox: EventoPartida | undefined, pt: P2) {
    const contra = e.tipo === 'defesa' || e.tipo === 'bloqueio', ataque = (contra ? 1 - e.lado : e.lado) as Lado, chutador = contra ? outro : quem;
    if (!chutador) return;
    const gx = this.golX(ataque), dir = ataque === 0 ? 1 : -1, gk = this.goleiro((1 - ataque) as Lado);
    const h = this.sorte('g'), penalti = this.parada === 2, falta = this.parada === 1, esc = penalti ? this.cantoPenalti : null, cabeceio = !this.parada && this.bola.z > 1;
    this.cantoPenalti = null;
    const canto = esc ? (esc === 'meio' ? 0 : (esc === 'esq' ? 1 : -1) * dir) : h > 0.5 ? 1 : -1;
    if (penalti || falta) this.fila.push({ t: 0, ini: () => { chutador.alvo = { x: this.bola.x - dir * 0.7, y: this.bola.y, v: 5 }; }, roda: (_dt, t) => (t > 0.5 && dist(chutador, this.bola) < 1.2) || t > 2.2 });
    else {
      if (!cabeceio) this.entregar(chutador, pt);
      this.fila.push({ t: 0, ini: () => { const d = dist(chutador, pt), f = Math.min(1, 9 / (d || 1)); if (!cabeceio) chutador.alvo = { x: mistura(chutador.x, pt.x, f), y: mistura(chutador.y, pt.y, f), v: chutador.vmax * 0.85 }; }, roda: (_dt, t) => !chutador.alvo || dist(chutador, chutador.alvo) < 0.9 || t > 1.5, fim: () => { chutador.alvo = null; } });
    }
    this.agora(() => {
      this.aoSom('chute'); this.parada = 0; chutador.alvo = null;
      const longe = Math.hypot(gx - this.bola.x, MEIO - this.bola.y), v = limitar(20 + longe * 0.25, 21, 28);
      if (e.tipo === 'bloqueio' && quem) {
        const p = { x: this.bola.x + dir * 3.2, y: mistura(this.bola.y, MEIO, 0.15) };
        quem.alvo = { ...p, em: 0.22 }; this.soltar(p, 20);
        this.emSeguida(this.viagem(null, () => { quem.alvo = null; if (prox?.tipo === 'escanteio') this.soltar({ x: gx + dir * 2, y: quem.y > MEIO ? CY - 12 : 12 }, 14, 2); else this.tomar(quem); }), { t: 0, dur: 0.5, roda: () => !this.voo });
        return;
      }
      if (e.tipo === 'gol') {
        const y = MEIO + canto * (1.5 + h * 1.6), pulo = penalti && h > 0.35 ? (canto === 0 ? 1 : -canto) : canto;
        const dur = this.soltar({ x: gx + dir * 1.5, y }, v, 0.5, 0.4 + h);
        if (gk) gk.alvo = { x: gx - dir * 0.7, y: MEIO + pulo * (penalti ? 2.4 : 1.5), em: dur * 1.25 };
        this.emSeguida(this.viagem(null, () => { this.rede = 1; this.bola.z = 0; this.aoSom('gol'); this.festa(chutador); }), { t: 0, dur: 4 });
        return;
      }
      if (e.tipo === 'defesa' && gk) {
        const y = MEIO + canto * (0.5 + h * 2.3), p = { x: gx - dir * 1, y }, rebote = prox && (prox.tipo === 'escanteio' || (prox.jogadorId !== gk.id && prox.lado === ataque));
        const dur = this.soltar(p, v, 0.4, 0.8); gk.alvo = { ...p, em: dur * 0.95 };
        this.emSeguida(this.viagem(null, () => {
          this.aoSom('defesa'); gk.alvo = null;
          if (prox?.tipo === 'escanteio') this.soltar({ x: gx + dir * 2.5, y: MEIO + canto * 9 }, 13, 0.8);
          else if (rebote) this.soltar({ x: gx - dir * (6 + h * 4), y: MEIO + canto * (3 + h * 5) }, 11, 0.6);
          else this.tomar(gk);
        }), { t: 0, dur: rebote ? 0.5 : 1.6 });
        return;
      }
      const rente = (e.xg ?? 0) >= 0.2, cima = h > 0.62, y = MEIO + canto * (cima ? h * 3 : rente ? 4.3 : 5 + h * 5);
      const dur = this.soltar({ x: gx + dir * 4, y }, v, 0.4, cima ? 3.6 : 0.6);
      if (gk) gk.alvo = { x: gx - dir * 0.8, y: MEIO + canto * 1.8, em: dur * 1.2 };
      this.emSeguida(this.viagem(null, () => this.aoSom(rente ? 'trave' : 'quase')), { t: 0, dur: 1, fim: () => {
        if (gk) { gk.alvo = null; this.bola = { x: gx - dir * 5.5, y: MEIO + canto * 5, z: 0, giro: 0 }; this.posse = gk.lado; }
      } }, ...(gk ? [this.irAte(gk, 2.4), { t: 0, dur: 0.9 }] : []));
    });
  }

  private festa(autor: Agente) {
    const canto = { x: autor.lado === 0 ? CX - 7 : 7, y: autor.y > MEIO ? CY - 5 : 5 };
    for (const a of this.agentes) {
      if (a.vaga.pos === 'GOL') { a.alvo = null; continue; }
      if (a.lado !== autor.lado) { a.alvo = { x: a.x + (a.lado === 0 ? -8 : 8), y: a.y, v: 1.6 }; continue; }
      const g = a.semente * Math.PI * 2;
      a.alvo = a === autor ? { ...canto, v: 6.5 } : { x: canto.x + Math.cos(g) * 3, y: limitar(canto.y + Math.sin(g) * 3, 1, CY - 1), v: 5.6 };
      a.vibra = 4;
    }
  }

  // ------------------------------------------------------------ bolas paradas (com corte de imagem, como na TV)
  private arrumarEscanteio(lado: Lado, prox?: EventoPartida) {
    this.agora(() => {
      const perto = this.bola.y; this.limparBola(lado);
      const gx = this.golX(lado), dir = lado === 0 ? 1 : -1, cobrador = this.agente(prox?.jogadorId) ?? this.maisPerto(this.bola, lado, true), py = perto > MEIO ? CY - 0.4 : 0.4, s = py > MEIO ? 1 : -1;
      this.bola = { x: gx - dir * 0.4, y: py, z: 0, giro: 0 };
      const areaA = [[10, 0], [9, 5], [8, -6], [12, -3], [11, 8]], sobra = [[21, -4], [24, 9], [46, -6], [48, 8]], areaD = [[1, 3.4], [5, 5], [5, 1], [5, -3], [8, 7], [8, 2.5], [9, -2], [8, -7], [17, 2], [30, 0]];
      const at = this.agentes.filter((a) => a.lado === lado && a !== cobrador && a.vaga.pos !== 'GOL').sort((a, b) => altura(b) - altura(a)), de = this.agentes.filter((a) => a.lado !== lado && a.vaga.pos !== 'GOL').sort((a, b) => a.vaga.x - b.vaga.x);
      at.forEach((a, i) => { const q = i < 5 ? areaA[i] : sobra[i - 5] ?? [50, 0]; this.por(a, { x: gx - dir * q[0], y: MEIO + s * q[1] }); });
      de.forEach((a, i) => { const q = areaD[i] ?? [22, 0]; this.por(a, { x: gx - dir * q[0], y: MEIO + s * q[1] }); });
      this.goleiros(lado);
      if (cobrador) this.por(cobrador, { x: gx + dir * 0.6, y: py + s * 0.5 });
    });
    this.espera(0.9);
    function altura(a: Agente) { return (a.vaga.pos === 'ZAG' ? 2 : a.vaga.pos === 'ATA' ? 1.8 : 1) + a.semente * 0.5; }
  }

  private limparBola(lado: Lado) { this.voo = null; this.dono = null; this.recebe = null; this.corte = 1; this.posse = lado; this.parada = 1; for (const a of this.agentes) { a.alvo = null; a.caido = 0; } }
  private goleiros(ataque: Lado) {
    const g1 = this.goleiro((1 - ataque) as Lado), g2 = this.goleiro(ataque), gx = this.golX(ataque), dir = ataque === 0 ? 1 : -1;
    if (g1) this.por(g1, { x: gx - dir * 1.2, y: MEIO });
    if (g2) this.por(g2, { x: ataque === 0 ? 16 : CX - 16, y: MEIO });
  }

  private arrumarFalta(lado: Lado, cobrador: Agente | null) {
    const b = { x: this.bola.x, y: this.bola.y }; this.limparBola(lado); this.bola = { ...b, z: 0, giro: 0 };
    const gx = this.golX(lado), dir = lado === 0 ? 1 : -1, d = Math.hypot(gx - b.x, MEIO - b.y) || 1, ux = (gx - b.x) / d, uy = (MEIO - b.y) / d, n = Math.abs(b.y - MEIO) < 16 ? 4 : 2;
    const de = this.agentes.filter((a) => a.lado !== lado && a.vaga.pos !== 'GOL').sort((a, c) => c.vaga.x - a.vaga.x), at = this.agentes.filter((a) => a.lado === lado && a !== cobrador && a.vaga.pos !== 'GOL').sort((a, c) => c.vaga.x - a.vaga.x);
    const linha = limitar(Math.abs(gx - b.x) - 7, 8, 18);
    de.forEach((a, i) => this.por(a, i < n ? { x: b.x + ux * 9.15 - uy * (i - (n - 1) / 2) * 1.5, y: b.y + uy * 9.15 + ux * (i - (n - 1) / 2) * 1.5 } : { x: gx - dir * linha, y: MEIO + (i - n - (de.length - n - 1) / 2) * 5 }));
    at.forEach((a, i) => this.por(a, i < 5 ? { x: gx - dir * (linha + 1), y: MEIO + (i - 2) * 5 + 2.2 } : { x: b.x - dir * (6 + (i - 5) * 9), y: MEIO + (i % 2 ? 9 : -9) }));
    this.goleiros(lado);
    if (cobrador) this.por(cobrador, { x: b.x - dir * 3, y: b.y + 1.2 });
    this.emSeguida({ t: 0, dur: 1.3 });
  }

  private arrumarPenalti(lado: Lado, cobrador: Agente | null) {
    this.agora(() => {
      this.limparBola(lado); this.parada = 2; this.aoSom('apito');
      const gx = this.golX(lado), dir = lado === 0 ? 1 : -1;
      this.bola = { x: gx - dir * 11, y: MEIO, z: 0, giro: 0 };
      this.agentes.filter((a) => a.vaga.pos !== 'GOL' && a !== cobrador).forEach((a, i, l) => { const g = (i / (l.length - 1) - 0.5) * 2; this.por(a, { x: gx - dir * (18.5 + (1 - Math.min(1, Math.abs(g) * 2.2)) * 3.2 + (i % 2) * 1.6), y: MEIO + g * 19 }); });
      this.goleiros(lado); const g = this.goleiro((1 - lado) as Lado); if (g) this.por(g, { x: gx - dir * 0.4, y: MEIO });
      if (cobrador) this.por(cobrador, { x: gx - dir * 14.5, y: MEIO + 1 });
    });
    this.espera(1.2);
  }

  private maisPerto(p: P2, lado: Lado, linha = false, menos: Agente | null = null): Agente | null {
    return this.agentes.filter((a) => a !== menos && a.lado === lado && (!linha || a.vaga.pos !== 'GOL')).sort((a, b) => dist(a, p) - dist(b, p))[0] ?? null;
  }

  // ------------------------------------------------------------ relógio da cena
  passo(dt: number) {
    this.t += dt;
    this.corte = Math.max(0, this.corte - dt * 2.4);
    this.rede = Math.max(0, this.rede - dt * 0.7);
    if (this.cartao && (this.cartao.t -= dt) <= 0) this.cartao = null;

    if (this.voo) {
      const v = this.voo; v.t += dt;
      const s = Math.min(1, v.t / v.dur), e = (1 - Math.exp(-v.mu * v.t)) / (1 - Math.exp(-v.mu * v.dur));
      this.bola.x = mistura(v.x0, v.x1, Math.min(1, e)); this.bola.y = mistura(v.y0, v.y1, Math.min(1, e));
      this.bola.z = Math.max(0, mistura(v.z0, v.z1, s) + 4 * v.alto * s * (1 - s)); this.bola.giro += dt * 14;
      if (s >= 1) this.voo = null;
    }
    const p = this.fila[0];
    if (p) {
      if (p.ini) { const f = p.ini; p.ini = undefined; f(); }
      p.t += dt;
      if (p.roda ? p.roda(dt, p.t) && p.t >= (p.dur ?? 0) : p.t >= (p.dur ?? 0)) { p.fim?.(); const i = this.fila.indexOf(p); if (i >= 0) this.fila.splice(i, 1); }
    }

    const kf = 1 - Math.exp(-dt / 0.55), ka = (l: number) => 1 - Math.exp(-dt / (l === this.posse ? 1.5 : 0.7)); // perdeu a bola: recompõe rápido; ganhou: abre aos poucos
    this.foco.x += (this.bola.x - this.foco.x) * kf; this.foco.y += (this.bola.y - this.foco.y) * kf;
    for (const l of [0, 1] as const) this.ataque[l] += ((l === this.posse ? 1 : 0) - this.ataque[l]) * ka(l);
    if ((this.relogio -= dt) <= 0) { this.relogio = 0.2; if (!this.parada) this.organizar(); }
    this.mover(dt);

    if (this.dono && !this.voo) {
      const d = this.dono, v = Math.hypot(d.vx, d.vy), px = d.x + Math.cos(d.olhar) * (PE + v * 0.05), py = d.y + Math.sin(d.olhar) * (PE + v * 0.05), k = 1 - Math.exp(-dt * 11), n = Math.hypot(px - this.bola.x, py - this.bola.y), f = n * k > 15 * dt ? (15 * dt) / n : k;
      this.bola.x += (px - this.bola.x) * f; this.bola.y += (py - this.bola.y) * f; this.bola.z *= 1 - k; this.bola.giro += v * dt * 2.5;
    }
    const gol = Math.min(Math.hypot(this.bola.x, this.bola.y - MEIO), Math.hypot(CX - this.bola.x, this.bola.y - MEIO));
    this.perigo += (limitar(1 - (gol - 12) / 32, 0, 1) - this.perigo) * Math.min(1, dt * 1.6);
  }

  private mover(dt: number) {
    const posse = this.posse, aperto = Math.abs(this.foco.x - (posse === 0 ? CX : 0)) < 38;
    for (const a of this.agentes) {
      if (a.vibra > 0) a.vibra -= dt;
      if (a.corrida > 0) a.corrida -= dt;
      if (a.caido > 0) { a.caido -= dt; a.vx *= 1 - Math.min(1, dt * 6); a.vy *= 1 - Math.min(1, dt * 6); }
      else {
        let v = 0, tx = a.tx, ty = a.ty;
        if (a.alvo) {
          tx = a.alvo.x; ty = a.alvo.y; const d = Math.hypot(tx - a.x, ty - a.y);
          if (a.alvo.em !== undefined) { a.alvo.em -= dt; v = d < 0.15 ? 0 : Math.min(a.vmax * 1.05, d / Math.max(0.12, a.alvo.em)); }
          else v = d < 0.3 ? 0 : Math.min(a.alvo.v ?? 5, Math.sqrt(10 * d));
        } else if (!this.parada) {
          const d = Math.hypot(tx - a.x, ty - a.y);
          if (a.corrida > 0) v = a.vmax * 0.93;
          else if (a.parado ? d > 1.6 : d > 0.6) {
            a.parado = false;
            const urgente = a === this.pressiona || (a.lado !== posse && aperto);
            v = d < 3 ? 1.5 + d * 0.35 : d < 7 ? 3.4 : d < 14 ? 4.8 : 6.4;
            v = Math.min(a.vmax * 0.95, v * (urgente ? 1.35 : a.lado !== posse && d > 8 ? 1.25 : 1), Math.sqrt(8 * d));
          } else a.parado = true;
        }
        const d = Math.hypot(tx - a.x, ty - a.y) || 1; let ax = ((tx - a.x) / d) * v - a.vx, ay = ((ty - a.y) / d) * v - a.vy;
        const m = Math.hypot(ax, ay), lim = (a.alvo?.em !== undefined ? 10 : a.alvo ? 7.5 : 5.5) * dt; if (m > lim) { ax *= lim / m; ay *= lim / m; }
        a.vx += ax; a.vy += ay;
      }
    }
    for (let i = 0; i < this.agentes.length; i++) for (let k = i + 1; k < this.agentes.length; k++) {
      const a = this.agentes[i], b = this.agentes[k], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
      if (d < 1.7) { const f = ((1.7 - d) / d) * Math.min(0.5, dt * 5); a.x -= dx * f; a.y -= dy * f; b.x += dx * f; b.y += dy * f; }
    }
    for (const a of this.agentes) {
      a.x = limitar(a.x + a.vx * dt, -2.5, CX + 2.5); a.y = limitar(a.y + a.vy * dt, -1.5, CY + 1.5);
      const v = Math.hypot(a.vx, a.vy), mira = v > 1.2 && (a === this.dono || v > 3) ? Math.atan2(a.vy, a.vx) : Math.atan2(this.bola.y - a.y, this.bola.x - a.x);
      if (a === this.dono && v <= 1.2) continue;
      let dif = mira - a.olhar; while (dif > Math.PI) dif -= 2 * Math.PI; while (dif < -Math.PI) dif += 2 * Math.PI;
      a.olhar += dif * Math.min(1, dt * 7);
    }
  }
}


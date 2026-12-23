/** Desenho da cena no canvas: campo visto de cima, com os jogadores como botões numerados. */
import { CX, CY, type Agente, type Cena, type Lado } from './cena';

export interface Uniforme { camisa: string; detalhe: string; calcao: string; numero: string }
export type Camera = 'campo' | 'perto';
/** Faixa em volta do gramado, em metros. */
const MARGEM = 14;

const rgb = (h: string): [number, number, number] => { const m = h.replace('#', ''); const f = m.length === 3 ? [...m].map((c) => c + c).join('') : m.padEnd(6, '0'); return [parseInt(f.slice(0, 2), 16) || 0, parseInt(f.slice(2, 4), 16) || 0, parseInt(f.slice(4, 6), 16) || 0]; };
const distancia = (a: string, b: string) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], (x[1] - y[1]) * 1.3, x[2] - y[2]); };
const luz = (h: string) => { const [r, g, b] = rgb(h); return (r * 0.299 + g * 0.587 + b * 0.114) / 255; };
const contraste = (h: string) => (luz(h) > 0.55 ? '#10151f' : '#ffffff');
const clarear = (h: string) => { let c = rgb(h); for (let i = 0; i < 6 && (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255 < 0.3; i++) c = c.map((x) => Math.round(x + (255 - x) * 0.16)) as [number, number, number]; return '#' + c.map((x) => x.toString(16).padStart(2, '0')).join(''); };
/** Cores dos dois times nos gráficos: a da camisa, clareada se sumir no painel escuro, e nunca iguais entre si. */
export function coresDeBarra(casa: Uniforme, fora: Uniforme): [string, string] {
  const a = clarear(casa.camisa);
  return [a, [clarear(fora.camisa), clarear(fora.detalhe), '#dfe6f5', '#8fa3c7'].find((c) => distancia(c, a) > 90) ?? '#dfe6f5'];
}
const GRAMA = '#2f8f46';

/** Uniformes que não se confundem entre si nem com o gramado: se bater, o visitante joga de camisa reserva. */
export function uniformes(m: [string, string], v: [string, string]): [Uniforme, Uniforme, string, string] {
  const serve = (c: string, outro?: string) => distancia(c, GRAMA) > 85 && (!outro || distancia(c, outro) > 120);
  const casa = serve(m[0]) ? m[0] : serve(m[1]) ? m[1] : '#f4f6fb';
  const fora = [v[0], v[1], '#f4f6fb', '#1b2340', '#ffd43b'].find((c) => serve(c, casa)) ?? '#f4f6fb';
  const u = (camisa: string, par: [string, string]): Uniforme => { const det = distancia(par[1], camisa) > 60 ? par[1] : distancia(par[0], camisa) > 60 ? par[0] : contraste(camisa); return { camisa, detalhe: det, calcao: det, numero: contraste(camisa) }; };
  const gol = ['#ff8a3d', '#b6f23c', '#c86bff', '#20c9c9'].filter((c) => distancia(c, casa) > 110 && distancia(c, fora) > 110);
  return [u(casa, m), u(fora, v), gol[0] ?? '#ff8a3d', gol[1] ?? '#c86bff'];
}

export class Pintor {
  camera: Camera = 'campo';
  /** Nome embaixo de todos os botões, ou só de quem está na jogada. */
  nomes: 'bola' | 'todos' = 'bola';
  comRastro = true;
  /** Fator do tamanho das peças. */
  pecas = 1;
  private camX = CX / 2; private camY = CY / 2; private zoom = 1;
  private W = 0; private H = 0; private s = 1;
  private gramado: HTMLCanvasElement | null = null;
  private rastro: { x: number; y: number; z: number; t: number }[] = [];
  constructor(private cv: HTMLCanvasElement, private uni: [Uniforme, Uniforme, string, string], private cores: [string, string, string, string]) {}

  private p(x: number, y: number): [number, number] { return [this.W / 2 + (x - this.camX) * this.s, this.H / 2 - (y - this.camY) * this.s]; }

  private seguir(c: Cena, dt: number) {
    const cabe = Math.min(this.W / (CX + 9), this.H / (CY + 7)), perto = this.camera === 'perto', k = c.corte > 0.9 ? 1 : 1 - Math.exp(-dt / 0.6);
    this.zoom += ((perto ? 1.75 : 1) - this.zoom) * k; this.s = cabe * this.zoom;
    const mx = this.W / this.s / 2, my = this.H / this.s / 2, prende = (v: number, m: number, t: number, b: number) => (m * 2 >= t + b * 2 ? t / 2 : Math.min(t + b - m, Math.max(m - b, v)));
    const ax = prende(c.bola.x + (perto ? (c.posse === 0 ? 5 : -5) : 0), mx, CX, 4.5), ay = prende(c.bola.y, my, CY, 3.5);
    this.camX += (ax - this.camX) * k; this.camY += (ay - this.camY) * k;
  }

  desenhar(c: Cena, dt: number, replay = false) {
    const cv = this.cv, dpr = Math.min(2, window.devicePixelRatio || 1), L = cv.clientWidth, A = cv.clientHeight;
    if (cv.width !== Math.round(L * dpr) || cv.height !== Math.round(A * dpr)) { cv.width = Math.round(L * dpr); cv.height = Math.round(A * dpr); }
    const g = cv.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.W = L; this.H = A; if (!L || !A) return;
    this.seguir(c, dt);
    g.fillStyle = '#23693a'; g.fillRect(0, 0, L, A);
    const [gx, gy] = this.p(-MARGEM, CY + MARGEM); this.gramado ??= this.pintarGramado();
    g.imageSmoothingQuality = 'high'; g.drawImage(this.gramado, gx, gy, (CX + MARGEM * 2) * this.s, (CY + MARGEM * 2) * this.s);
    this.trave(g, 0, c); this.trave(g, CX, c);
    this.linhaDoPasse(g, c, dt);
    const lista = [...c.agentes].sort((a, b) => Number(a === c.dono) - Number(b === c.dono) || b.y - a.y);
    for (const a of lista) this.botao(g, a, c);
    for (const a of lista) if (a === c.dono || a === c.recebe || this.nomes === 'todos') this.nome(g, a, a === c.dono);
    this.desenharBola(g, c);
    if (c.cartao) { const [x, y] = this.p(c.cartao.x, c.cartao.y), r = Math.max(15, this.s * 2); g.save(); g.translate(x + r, y - r * 1.4); g.rotate(0.12); g.fillStyle = c.cartao.cor; g.strokeStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.roundRect(-r * 0.5, -r * 0.7, r, r * 1.4, 3); g.fill(); g.stroke(); g.restore(); }
    if (c.corte > 0.4 && !replay) { g.fillStyle = `rgba(8,14,26,${(c.corte - 0.4) * 1.5})`; g.fillRect(0, 0, L, A); }
  }

  private pintarGramado(): HTMLCanvasElement {
    const e = 16, t = document.createElement('canvas'); t.width = (CX + MARGEM * 2) * e; t.height = (CY + MARGEM * 2) * e;
    const g = t.getContext('2d')!; g.fillStyle = '#23693a'; g.fillRect(0, 0, t.width, t.height); g.setTransform(e, 0, 0, e, MARGEM * e, MARGEM * e);
    g.fillStyle = '#2a7a44'; g.beginPath(); g.roundRect(-3.2, -2.8, CX + 6.4, CY + 5.6, 1.5); g.fill();
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#e9eef7' : this.cores[0]; for (const y of [-4.1, CY + 3]) g.fillRect((i * CX) / 12, y, CX / 12, 1.1); }
    for (let i = 0; i < 18; i++) { g.fillStyle = i % 2 ? '#348e4f' : '#2f8549'; g.fillRect((i * CX) / 18, 0, CX / 18 + 0.02, CY); }
    g.strokeStyle = 'rgba(255,255,255,.86)'; g.lineWidth = 0.2; g.strokeRect(0, 0, CX, CY);
    const li = (x0: number, y0: number, x1: number, y1: number) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }, arco = (x: number, y: number, r: number, a0: number, a1: number) => { g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke(); };
    const ponto = (x: number, y: number) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 0.28, 0, 7); g.fill(); }, m = CY / 2, b = Math.acos(5.5 / 9.15);
    li(CX / 2, 0, CX / 2, CY); arco(CX / 2, m, 9.15, 0, 7); ponto(CX / 2, m);
    for (const l of [0, 1]) {
      const X = (d: number) => (l ? CX - d : d);
      g.strokeRect(Math.min(X(0), X(16.5)), m - 20.16, 16.5, 40.32); g.strokeRect(Math.min(X(0), X(5.5)), m - 9.16, 5.5, 18.32); ponto(X(11), m);
      if (l) arco(X(11), m, 9.15, Math.PI - b, Math.PI + b); else arco(X(11), m, 9.15, -b, b);
    }
    arco(0, 0, 1, 0, Math.PI / 2); arco(CX, 0, 1, Math.PI / 2, Math.PI); arco(CX, CY, 1, Math.PI, Math.PI * 1.5); arco(0, CY, 1, Math.PI * 1.5, Math.PI * 2);
    return t;
  }

  private trave(g: CanvasRenderingContext2D, x: number, c: Cena) {
    const d = x === 0 ? -1 : 1, balanco = c.rede > 0 && c.bola.x > CX / 2 === x > 0 ? Math.sin(c.rede * 16) * c.rede * 0.5 : 0, y0 = CY / 2 - 3.66, y1 = CY / 2 + 3.66, fundo = 2.3 + balanco;
    g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i <= 8; i++) { const y = y0 + ((y1 - y0) * i) / 8, [a, b] = this.p(x, y), [e, f] = this.p(x + d * fundo, y); g.moveTo(a, b); g.lineTo(e, f); }
    for (let i = 1; i <= 3; i++) { const [a, b] = this.p(x + (d * fundo * i) / 3, y0), [e, f] = this.p(x + (d * fundo * i) / 3, y1); g.moveTo(a, b); g.lineTo(e, f); }
    g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = Math.max(3, this.s * 0.36); g.lineCap = 'round'; const [a, b] = this.p(x, y0), [e, f] = this.p(x, y1); g.beginPath(); g.moveTo(a, b); g.lineTo(e, f); g.stroke(); g.lineCap = 'butt';
  }

  private linhaDoPasse(g: CanvasRenderingContext2D, c: Cena, dt: number) {
    for (const q of this.rastro) q.t -= dt;
    this.rastro = c.corte > 0.5 ? [] : this.rastro.filter((q) => q.t > 0);
    if (!c.dono && this.comRastro) this.rastro.push({ x: c.bola.x, y: c.bola.y, z: c.bola.z, t: 0.7 });
    g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = Math.max(2, this.s * 0.26);
    for (let i = 1; i < this.rastro.length; i++) { const a = this.rastro[i - 1], b = this.rastro[i]; if (Math.hypot(a.x - b.x, a.y - b.y) > 4) continue; const p = this.p(a.x, a.y), q = this.p(b.x, b.y); g.globalAlpha = Math.max(0, b.t / 0.7) * 0.4; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
    g.globalAlpha = 1; g.lineCap = 'butt';
  }

  private raio() { return Math.max(11, this.s * 1.32) * this.pecas; }

  private desenharBola(g: CanvasRenderingContext2D, c: Cena) {
    const b = c.bola, [sx, sy] = this.p(b.x, b.y), r = Math.max(4.2, this.s * 0.46) * (1 + b.z * 0.09), y = sy - b.z * this.s * 0.55;
    g.fillStyle = 'rgba(0,0,0,.38)'; g.beginPath(); g.ellipse(sx + 1 + b.z * 1.5, sy + 2, r * 0.95, r * 0.8, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(sx, y, r, 0, 7); g.fill();
    g.save(); g.clip(); g.fillStyle = '#1b2233'; for (let i = 0; i < 3; i++) { const a = b.giro * 0.4 + i * 2.1; g.beginPath(); g.arc(sx + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66, r * 0.3, 0, 7); g.fill(); } g.restore();
    g.strokeStyle = 'rgba(8,14,26,.8)'; g.lineWidth = 1.2; g.beginPath(); g.arc(sx, y, r, 0, 7); g.stroke();
  }

  /** O botão: base com sombra, borda na segunda cor, número e um bico que mostra para onde o jogador está virado. */
  private botao(g: CanvasRenderingContext2D, a: Agente, c: Cena) {
    const u = this.uni[a.lado], gk = a.vaga.pos === 'GOL', camisa = gk ? this.uni[(2 + a.lado) as 2 | 3] : u.camisa, borda = gk ? '#10151f' : u.detalhe, dono = a === c.dono;
    const [x, y0] = this.p(a.x, a.y), pula = a.vibra > 0 ? Math.abs(Math.sin(a.vibra * 7 + a.semente * 9)) : 0, r = this.raio() * (1 + pula * 0.12), y = y0 - pula * 5;
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x + 1.5, y0 + 3, r * 1.02, r * 0.96, 0, 0, 7); g.fill();
    if (dono) { g.strokeStyle = '#ffe066'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + 4, 0, 7); g.stroke(); }
    g.globalAlpha = a.caido > 0 ? 0.6 : 1;
    const o = -a.olhar; g.fillStyle = borda; g.beginPath(); g.moveTo(x + Math.cos(o) * r * 1.36, y + Math.sin(o) * r * 1.36); g.lineTo(x + Math.cos(o + 0.5) * r, y + Math.sin(o + 0.5) * r); g.lineTo(x + Math.cos(o - 0.5) * r, y + Math.sin(o - 0.5) * r); g.fill();
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = camisa; g.beginPath(); g.arc(x, y, r * 0.84, 0, 7); g.fill();
    g.fillStyle = gk ? '#10151f' : u.numero; g.font = `700 ${Math.round(r * 1.08)}px Bahnschrift, "Segoe UI", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(a.num), x, y + r * 0.06);
    g.globalAlpha = 1;
  }

  private nome(g: CanvasRenderingContext2D, a: Agente, forte: boolean) {
    const [x, y0] = this.p(a.x, a.y), r = this.raio(), y = y0 + r + 14, tam = forte ? 15 : 13;
    g.font = `600 ${tam}px Bahnschrift, "Segoe UI", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(a.nome).width + 14, h = tam + 7, cx = Math.min(this.W - w / 2 - 4, Math.max(w / 2 + 4, x)), cy = y > this.H - h / 2 - 4 ? y0 - r - 14 : y;
    g.fillStyle = forte ? 'rgba(8,14,26,.88)' : 'rgba(8,14,26,.6)'; g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2, w, h, h / 2); g.fill(); g.fillStyle = '#fff'; g.fillText(a.nome, cx, cy + 0.5);
  }
}

// ------------------------------------------------------------------ replay
type Quadro = { b: Cena['bola']; dono: string | null; a: number[][]; posse: Lado; perigo: number };
/** Guarda os últimos segundos da cena e repete o gol em câmera lenta. */
export class Replay {
  private q: Quadro[] = []; private acum = 0; private pos = -1; private ids: Agente[] = [];
  gravar(c: Cena, dt: number) {
    this.acum += dt; if (this.acum < 1 / 30) return; this.acum = 0;
    this.q.push({ b: { ...c.bola }, dono: c.dono?.id ?? null, posse: c.posse, perigo: c.perigo, a: c.agentes.map((a) => [a.x, a.y, a.vx, a.vy, a.olhar, a.caido]) });
    if (this.q.length > 165) this.q.shift(); this.ids = c.agentes;
  }
  limpar() { this.q = []; this.pos = -1; }
  iniciar() { this.pos = Math.max(0, this.q.length - 150); return this.q.length > 45; }
  /** Avança e aplica o quadro na cena de replay; devolve false no fim. */
  passo(c: Cena, dt: number): boolean {
    this.pos += dt * 30; const i = Math.floor(this.pos), f = this.q[i], n = this.q[Math.min(i + 1, this.q.length - 1)];
    if (!f) return false; const k = this.pos - i, m = (a: number, b: number) => a + (b - a) * k;
    c.bola = { x: m(f.b.x, n.b.x), y: m(f.b.y, n.b.y), z: m(f.b.z, n.b.z), giro: m(f.b.giro, n.b.giro) }; c.posse = f.posse; c.perigo = Math.max(0.75, f.perigo); c.corte = 0;
    c.agentes = f.a.map((v, z) => { const w = n.a[z] ?? v, o = this.ids[z]; return { ...o, x: m(v[0], w[0]), y: m(v[1], w[1]), vx: v[2], vy: v[3], olhar: v[4], caido: v[5], vibra: 0 }; });
    c.dono = c.agentes.find((a) => a.id === f.dono) ?? null; c.recebe = null; return true;
  }
}

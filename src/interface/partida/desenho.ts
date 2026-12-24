/** Desenho da cena no canvas: campo visto de cima, com os jogadores como botões numerados. */
import { CX, CY, type Agente, type Cena, type Lado } from './cena';

export interface Uniforme {
  camisa: string;
  detalhe: string;
  calcao: string;
  numero: string;
}
export type Camera = 'campo' | 'perto';

/** Faixa em volta do gramado, em metros. */
const MARGEM = 14;

const rgb = (h: string): [number, number, number] => {
  const m = h.replace('#', '');
  const f = m.length === 3 ? [...m].map((c) => c + c).join('') : m.padEnd(6, '0');

  return [
    parseInt(f.slice(0, 2), 16) || 0,
    parseInt(f.slice(2, 4), 16) || 0,
    parseInt(f.slice(4, 6), 16) || 0,
  ];
};

const distancia = (a: string, b: string) => {
  const x = rgb(a),
    y = rgb(b);
  return Math.hypot(x[0] - y[0], (x[1] - y[1]) * 1.3, x[2] - y[2]);
};

const luz = (h: string) => {
  const [r, g, b] = rgb(h);
  return (r * 0.299 + g * 0.587 + b * 0.114) / 255;
};
const contraste = (h: string) => (luz(h) > 0.55 ? '#10151f' : '#ffffff');

const clarear = (h: string) => {
  let c = rgb(h);

  for (let i = 0; i < 6 && (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255 < 0.3; i++) {
    c = c.map((x) => Math.round(x + (255 - x) * 0.16)) as [number, number, number];
  }
  return '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('');
};

/** Cores dos dois times nos gráficos: a da camisa, clareada se sumir no painel escuro, e nunca iguais entre si. */
export function coresDeBarra(casa: Uniforme, fora: Uniforme): [string, string] {
  const a = clarear(casa.camisa);

  return [
    a,
    [clarear(fora.camisa), clarear(fora.detalhe), '#dfe6f5', '#8fa3c7'].find(
      (c) => distancia(c, a) > 90,
    ) ?? '#dfe6f5',
  ];
}
const GRAMA = '#2f8f46';

/** Uniformes que não se confundem entre si nem com o gramado: se bater, o visitante joga de camisa reserva. */
export function uniformes(
  m: [string, string],
  v: [string, string],
): [Uniforme, Uniforme, string, string] {
  const serve = (c: string, outro?: string) =>
    distancia(c, GRAMA) > 85 && (!outro || distancia(c, outro) > 120);
  const casa = serve(m[0]) ? m[0] : serve(m[1]) ? m[1] : '#f4f6fb';
  const fora =
    [v[0], v[1], '#f4f6fb', '#1b2340', '#ffd43b'].find((c) => serve(c, casa)) ?? '#f4f6fb';

  const u = (camisa: string, par: [string, string]): Uniforme => {
    const det =
      distancia(par[1], camisa) > 60
        ? par[1]
        : distancia(par[0], camisa) > 60
          ? par[0]
          : contraste(camisa);
    return { camisa, detalhe: det, calcao: det, numero: contraste(camisa) };
  };

  const gol = ['#ff8a3d', '#b6f23c', '#c86bff', '#20c9c9'].filter(
    (c) => distancia(c, casa) > 110 && distancia(c, fora) > 110,
  );
  return [u(casa, m), u(fora, v), gol[0] ?? '#ff8a3d', gol[1] ?? '#c86bff'];
}

export class Pintor {
  camera: Camera = 'campo';

  /** Nome embaixo de todos os botões, ou só de quem está na jogada. */
  nomes: 'bola' | 'todos' = 'bola';
  comRastro = true;

  /** O que ajuda o gestor a ler o jogo: lado dele, jogador escolhido, sinais ligados. */
  meu: Lado | null = null;
  escolhido: string | null = null;
  sinais = true;

  /** Linhas táticas ligadas ou não. É só o desenho; os jogadores se movem do mesmo jeito. */
  linhas = false;

  /** Linhas do bloco de quem defende e triângulos em volta da bola. */
  private triangulos = new Map<string, { ids: [string, string, string]; a: number }>();
  private bloco: [number, number] = [0, 0];

  /** Fator do tamanho das peças. */
  pecas = 1;
  private camX = CX / 2;
  private camY = CY / 2;
  private zoom = 1;
  private W = 0;
  private H = 0;
  private s = 1;
  private gramado: HTMLCanvasElement | null = null;
  private rastro: { x: number; y: number; z: number; t: number }[] = [];

  constructor(
    private cv: HTMLCanvasElement,
    private uni: [Uniforme, Uniforme, string, string],
    private cores: [string, string, string, string],
  ) {}

  private p(x: number, y: number): [number, number] {
    return [this.W / 2 + (x - this.camX) * this.s, this.H / 2 - (y - this.camY) * this.s];
  }

  /** Quem está debaixo do ponteiro (medidas da tela, dentro do canvas). */
  sob(c: Cena, px: number, py: number): Agente | null {
    let m: Agente | null = null,
      d = this.raio() * 1.7;
    for (const a of c.agentes) {
      const [x, y] = this.p(a.x, a.y),
        q = Math.hypot(x - px, y - py);
      if (q < d) {
        d = q;
        m = a;
      }
    }
    return m;
  }

  /** Linha de quem está colado em quem, do seu lado ou contra você. */
  private marcacoes(g: CanvasRenderingContext2D, c: Cena) {
    for (const a of c.agentes) {
      if (a.ordem?.defesa !== 'marcar') continue;
      const o = c.agente(a.ordem.marca);
      if (!o) continue;
      const [x0, y0] = this.p(a.x, a.y),
        [x1, y1] = this.p(o.x, o.y);
      g.strokeStyle = a.lado === this.meu ? 'rgba(92,200,255,.6)' : 'rgba(255,120,100,.6)';
      g.lineWidth = 2;
      g.setLineDash([5, 6]);
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
      g.setLineDash([]);
    }
  }

  /** Fôlego baixo, ordem ativa e jogador escolhido, sem poluir o campo. */
  private estado(g: CanvasRenderingContext2D, a: Agente) {
    const [x, y] = this.p(a.x, a.y),
      r = this.raio();
    if (a.id === this.escolhido) {
      g.strokeStyle = '#5cc8ff';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y, r + 7, 0, 7);
      g.stroke();
      const [tx, ty] = this.p(a.tx, a.ty);
      if (Math.hypot(tx - x, ty - y) > r * 1.8) {
        g.strokeStyle = 'rgba(92,200,255,.55)';
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(tx, ty);
        g.stroke();
        g.fillStyle = 'rgba(92,200,255,.8)';
        g.beginPath();
        g.arc(tx, ty, 4, 0, 7);
        g.fill();
      }
    }
    if (!this.sinais || a.lado !== this.meu || a.vaga.pos === 'GOL') return;
    if (a.cond < 72) {
      g.strokeStyle = 'rgba(8,14,26,.55)';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(x, y, r + 3, 0, 7);
      g.stroke();
      g.strokeStyle = a.cond < 55 ? '#ff6b5b' : '#ffc23d';
      g.beginPath();
      g.arc(x, y, r + 3, -Math.PI / 2, -Math.PI / 2 + (a.cond / 100) * Math.PI * 2);
      g.stroke();
    }
    if (a.ef) {
      g.fillStyle = '#5cc8ff';
      g.strokeStyle = '#0a1120';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(x + r * 0.8, y - r * 0.8, 4.5, 0, 7);
      g.fill();
      g.stroke();
    }
  }

  /** As três linhas de quem defende e o triângulo que o dono da bola tem agora, com linha cheia no passe aberto e tracejada no fechado. Tudo aparece e some aos poucos. */
  private desenhoTatico(g: CanvasRenderingContext2D, c: Cena, dt: number) {
    const defende = (1 - c.posse) as Lado,
      anda = Math.min(1, dt * 3.5);
    for (const l of [0, 1] as const) {
      this.bloco[l] += ((l === defende ? 1 : 0) - this.bloco[l]) * anda;
      if (this.bloco[l] < 0.03) continue;
      const grupos: Agente[][] = [[], [], []];
      for (const a of c.agentes) {
        if (a.lado === l && a.vaga.pos !== 'GOL') {
          const f = a.forma?.defesa.f ?? 0;
          grupos[a.naLinha || f < 0.1 ? 0 : f > 0.72 ? 2 : 1].push(a);
        }
      }
      g.lineJoin = 'round';
      g.lineCap = 'round';
      for (const [i, q] of grupos.entries()) {
        if (q.length < 2) continue;
        q.sort((a, b) => a.vaga.y - b.vaga.y);
        g.beginPath();
        q.forEach((a, k) => {
          const [x, y] = this.p(a.x, a.y);
          if (k) {
            g.lineTo(x, y);
          } else {
            g.moveTo(x, y);
          }
        });
        g.globalAlpha = this.bloco[l] * (i === 0 ? 0.5 : 0.34);
        g.strokeStyle = 'rgba(8,14,26,.8)';
        g.lineWidth = Math.max(5, this.s * 0.6);
        g.stroke();
        g.strokeStyle = this.uni[l].camisa;
        g.lineWidth = Math.max(2.5, this.s * 0.3);
        g.globalAlpha = this.bloco[l] * (i === 0 ? 0.95 : 0.7);
        g.stroke();
      }
    }
    const d = c.dono;
    const ap =
      d && d.vaga.pos !== 'GOL'
        ? c
            .apoios()
            .filter((a) => Math.hypot(a.x - d.x, a.y - d.y) < 19)
            .sort((a, b) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(b.x - d.x, b.y - d.y))
            .slice(0, 2)
        : [];
    const chave = d && ap.length === 2 ? [d.id, ...ap.map((a) => a.id).sort()].join() : '';
    if (chave && !this.triangulos.has(chave)) {
      this.triangulos.set(chave, { ids: [d!.id, ap[0].id, ap[1].id], a: 0 });
    }
    for (const [k, t] of this.triangulos) {
      t.a += ((k === chave ? 1 : 0) - t.a) * Math.min(1, dt * (k === chave ? 5 : 3));
      if (k !== chave && t.a < 0.04) {
        this.triangulos.delete(k);
        continue;
      }
      const [o, p, q] = t.ids.map((i) => c.agente(i));
      if (!o || !p || !q) {
        this.triangulos.delete(k);
        continue;
      }
      const [ox, oy] = this.p(o.x, o.y);
      const [px, py] = this.p(p.x, p.y);
      const [qx, qy] = this.p(q.x, q.y);
      g.globalAlpha = t.a * 0.16;
      g.fillStyle = '#ffc23d';
      g.beginPath();
      g.moveTo(ox, oy);
      g.lineTo(px, py);
      g.lineTo(qx, qy);
      g.closePath();
      g.fill();
      g.globalAlpha = t.a * 0.35;
      g.strokeStyle = '#ffc23d';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(qx, qy);
      g.stroke();
      for (const m of [p, q]) {
        const vx = m.x - o.x;
        const vy = m.y - o.y;
        const L = vx * vx + vy * vy || 1;
        const fechado = c.agentes.some((r) => {
          if (r.lado === o.lado) return false;
          const z = Math.max(0.1, Math.min(1, ((r.x - o.x) * vx + (r.y - o.y) * vy) / L));
          return Math.hypot(r.x - o.x - vx * z, r.y - o.y - vy * z) < 1.6;
        });
        const [mx, my] = this.p(m.x, m.y);
        g.globalAlpha = t.a * (fechado ? 0.45 : 0.9);
        g.setLineDash(fechado ? [5, 7] : []);
        g.lineWidth = fechado ? 1.5 : 2.5;
        g.beginPath();
        g.moveTo(ox, oy);
        g.lineTo(mx, my);
        g.stroke();
        g.setLineDash([]);
      }
    }
    g.globalAlpha = 1;
    g.lineCap = 'butt';
  }

  private jogada(g: CanvasRenderingContext2D, c: Cena) {
    const s = c.sinal;
    if (!s || !this.sinais) return;
    const [x, y0] = this.p(s.quem.x, s.quem.y),
      y = y0 - this.raio() - 17;
    g.globalAlpha = Math.min(1, s.t * 2.2);
    g.font = '700 14px Bahnschrift, "Segoe UI", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = g.measureText(s.texto).width + 18;
    g.fillStyle = '#ffc23d';
    g.beginPath();
    g.roundRect(x - w / 2, y - 11, w, 22, 11);
    g.fill();
    g.fillStyle = '#1a1406';
    g.fillText(s.texto, x, y + 0.5);
    g.globalAlpha = 1;
  }

  private seguir(c: Cena, dt: number) {
    const cabe = Math.min(this.W / (CX + 9), this.H / (CY + 7));
    const perto = this.camera === 'perto';
    const k = c.corte > 0.9 ? 1 : 1 - Math.exp(-dt / 0.6);
    this.zoom += ((perto ? 1.75 : 1) - this.zoom) * k;
    this.s = cabe * this.zoom;
    const mx = this.W / this.s / 2;
    const my = this.H / this.s / 2;
    const prende = (v: number, m: number, t: number, b: number) =>
      m * 2 >= t + b * 2 ? t / 2 : Math.min(t + b - m, Math.max(m - b, v));
    const ax = prende(c.bola.x + (perto ? (c.posse === 0 ? 5 : -5) : 0), mx, CX, 4.5);
    const ay = prende(c.bola.y, my, CY, 3.5);
    this.camX += (ax - this.camX) * k;
    this.camY += (ay - this.camY) * k;
  }

  desenhar(c: Cena, dt: number, replay = false) {
    const cv = this.cv;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const L = cv.clientWidth;
    const A = cv.clientHeight;
    if (cv.width !== Math.round(L * dpr) || cv.height !== Math.round(A * dpr)) {
      cv.width = Math.round(L * dpr);
      cv.height = Math.round(A * dpr);
    }
    const g = cv.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.W = L;
    this.H = A;
    if (!L || !A) return;
    this.seguir(c, dt);
    g.fillStyle = '#23693a';
    g.fillRect(0, 0, L, A);
    const [gx, gy] = this.p(-MARGEM, CY + MARGEM);
    this.gramado ??= this.pintarGramado();
    g.imageSmoothingQuality = 'high';
    g.drawImage(this.gramado, gx, gy, (CX + MARGEM * 2) * this.s, (CY + MARGEM * 2) * this.s);
    this.trave(g, 0, c);
    this.trave(g, CX, c);
    this.linhaDoPasse(g, c, dt);
    const lista = [...c.agentes].sort(
      (a, b) => Number(a === c.dono) - Number(b === c.dono) || b.y - a.y,
    );
    if (!replay) {
      if (this.linhas) this.desenhoTatico(g, c, dt);
      this.marcacoes(g, c);
    }
    for (const a of lista) {
      this.botao(g, a, c);
    }
    if (!replay) {
      for (const a of lista) {
        this.estado(g, a);
      }
    }
    for (const a of lista) {
      if (a === c.dono || a === c.recebe || a.id === this.escolhido || this.nomes === 'todos') {
        this.nome(g, a, a === c.dono);
      }
    }
    this.desenharBola(g, c);
    if (!replay) this.jogada(g, c);
    if (c.cartao) {
      const [x, y] = this.p(c.cartao.x, c.cartao.y);
      const r = Math.max(15, this.s * 2);
      g.save();
      g.translate(x + r, y - r * 1.4);
      g.rotate(0.12);
      g.fillStyle = c.cartao.cor;
      g.strokeStyle = 'rgba(0,0,0,.35)';
      g.beginPath();
      g.roundRect(-r * 0.5, -r * 0.7, r, r * 1.4, 3);
      g.fill();
      g.stroke();
      g.restore();
    }
    this.tempoRuim(g, c, dt);
    if (c.corte > 0.4 && !replay) {
      g.fillStyle = `rgba(8,14,26,${(c.corte - 0.4) * 1.5})`;
      g.fillRect(0, 0, L, A);
    }
  }

  private gotas: { x: number; y: number; v: number }[] = [];

  /** Chuva por cima do campo e o verde mais fechado da grama molhada. */
  private tempoRuim(g: CanvasRenderingContext2D, c: Cena, dt: number) {
    const a = c.ambiente;
    if (!a) return;
    if (a.chuva === 'nao') {
      this.gotas.length = 0;
      return;
    }
    const forte = a.chuva === 'forte',
      n = forte ? 170 : 60;
    g.fillStyle = forte ? 'rgba(10,26,44,.2)' : 'rgba(10,26,44,.09)';
    g.fillRect(0, 0, this.W, this.H);
    while (this.gotas.length < n) {
      this.gotas.push({
        x: Math.abs(Math.sin(this.gotas.length * 12.9898) * 43758.5453) % 1,
        y: Math.abs(Math.sin(this.gotas.length * 78.233) * 12543.123) % 1,
        v: 0.9 + (this.gotas.length % 7) / 9,
      });
    }
    this.gotas.length = n;
    g.strokeStyle = forte ? 'rgba(214,230,255,.34)' : 'rgba(214,230,255,.24)';
    g.lineWidth = 1.2;
    g.beginPath();
    const t = Math.min(0.05, dt);
    for (const p of this.gotas) {
      p.y += p.v * t * (forte ? 1.9 : 1.3);
      p.x -= p.v * t * 0.16;
      if (p.y > 1) p.y -= 1;
      if (p.x < 0) p.x += 1;
      const x = p.x * this.W,
        y = p.y * this.H,
        L = forte ? 15 : 10;
      g.moveTo(x, y);
      g.lineTo(x + L * 0.16, y - L);
    }
    g.stroke();
  }

  private pintarGramado(): HTMLCanvasElement {
    const e = 16,
      t = document.createElement('canvas');
    t.width = (CX + MARGEM * 2) * e;
    t.height = (CY + MARGEM * 2) * e;
    const g = t.getContext('2d')!;
    g.fillStyle = '#23693a';
    g.fillRect(0, 0, t.width, t.height);
    g.setTransform(e, 0, 0, e, MARGEM * e, MARGEM * e);
    g.fillStyle = '#2a7a44';
    g.beginPath();
    g.roundRect(-3.2, -2.8, CX + 6.4, CY + 5.6, 1.5);
    g.fill();
    for (let i = 0; i < 12; i++) {
      g.fillStyle = i % 2 ? '#e9eef7' : this.cores[0];
      for (const y of [-4.1, CY + 3]) {
        g.fillRect((i * CX) / 12, y, CX / 12, 1.1);
      }
    }
    for (let i = 0; i < 18; i++) {
      g.fillStyle = i % 2 ? '#348e4f' : '#2f8549';
      g.fillRect((i * CX) / 18, 0, CX / 18 + 0.02, CY);
    }
    g.strokeStyle = 'rgba(255,255,255,.86)';
    g.lineWidth = 0.2;
    g.strokeRect(0, 0, CX, CY);
    const li = (x0: number, y0: number, x1: number, y1: number) => {
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    };
    const arco = (x: number, y: number, r: number, a0: number, a1: number) => {
      g.beginPath();
      g.arc(x, y, r, a0, a1);
      g.stroke();
    };
    const ponto = (x: number, y: number) => {
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(x, y, 0.28, 0, 7);
      g.fill();
    };
    const m = CY / 2;
    const b = Math.acos(5.5 / 9.15);
    li(CX / 2, 0, CX / 2, CY);
    arco(CX / 2, m, 9.15, 0, 7);
    ponto(CX / 2, m);
    for (const l of [0, 1]) {
      const X = (d: number) => (l ? CX - d : d);
      g.strokeRect(Math.min(X(0), X(16.5)), m - 20.16, 16.5, 40.32);
      g.strokeRect(Math.min(X(0), X(5.5)), m - 9.16, 5.5, 18.32);
      ponto(X(11), m);
      if (l) {
        arco(X(11), m, 9.15, Math.PI - b, Math.PI + b);
      } else {
        arco(X(11), m, 9.15, -b, b);
      }
    }
    arco(0, 0, 1, 0, Math.PI / 2);
    arco(CX, 0, 1, Math.PI / 2, Math.PI);
    arco(CX, CY, 1, Math.PI, Math.PI * 1.5);
    arco(0, CY, 1, Math.PI * 1.5, Math.PI * 2);
    return t;
  }

  private trave(g: CanvasRenderingContext2D, x: number, c: Cena) {
    const d = x === 0 ? -1 : 1;
    const balanco =
      c.rede > 0 && c.bola.x > CX / 2 === x > 0 ? Math.sin(c.rede * 16) * c.rede * 0.5 : 0;
    const y0 = CY / 2 - 3.66;
    const y1 = CY / 2 + 3.66;
    const fundo = 2.3 + balanco;
    g.strokeStyle = 'rgba(255,255,255,.42)';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i <= 8; i++) {
      const y = y0 + ((y1 - y0) * i) / 8;
      const [a, b] = this.p(x, y);
      const [e, f] = this.p(x + d * fundo, y);
      g.moveTo(a, b);
      g.lineTo(e, f);
    }
    for (let i = 1; i <= 3; i++) {
      const [a, b] = this.p(x + (d * fundo * i) / 3, y0);
      const [e, f] = this.p(x + (d * fundo * i) / 3, y1);
      g.moveTo(a, b);
      g.lineTo(e, f);
    }
    g.stroke();
    g.strokeStyle = '#fff';
    g.lineWidth = Math.max(3, this.s * 0.36);
    g.lineCap = 'round';
    const [a, b] = this.p(x, y0),
      [e, f] = this.p(x, y1);
    g.beginPath();
    g.moveTo(a, b);
    g.lineTo(e, f);
    g.stroke();
    g.lineCap = 'butt';
  }

  private linhaDoPasse(g: CanvasRenderingContext2D, c: Cena, dt: number) {
    for (const q of this.rastro) {
      q.t -= dt;
    }
    this.rastro = c.corte > 0.5 ? [] : this.rastro.filter((q) => q.t > 0);
    if (!c.dono && this.comRastro)
      this.rastro.push({ x: c.bola.x, y: c.bola.y, z: c.bola.z, t: 0.7 });
    g.strokeStyle = '#fff';
    g.lineCap = 'round';
    g.lineWidth = Math.max(2, this.s * 0.26);
    for (let i = 1; i < this.rastro.length; i++) {
      const a = this.rastro[i - 1],
        b = this.rastro[i];
      if (Math.hypot(a.x - b.x, a.y - b.y) > 4) continue;
      const p = this.p(a.x, a.y),
        q = this.p(b.x, b.y);
      g.globalAlpha = Math.max(0, b.t / 0.7) * 0.4;
      g.beginPath();
      g.moveTo(p[0], p[1]);
      g.lineTo(q[0], q[1]);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.lineCap = 'butt';
  }

  private raio() {
    return Math.max(11, this.s * 1.32) * this.pecas;
  }

  private desenharBola(g: CanvasRenderingContext2D, c: Cena) {
    // reposição: a antiga some e a nova aparece
    const troca = c.reposta;
    if (!troca) {
      this.umaBola(g, c.bola);
      return;
    }
    const k = Math.max(0, Math.min(1, troca.t / 0.45));
    g.globalAlpha = k;
    this.umaBola(g, { x: troca.x, y: troca.y, z: 0, giro: 0 });
    g.globalAlpha = 1 - k;
    this.umaBola(g, c.bola);
    g.globalAlpha = 1;
  }

  private umaBola(g: CanvasRenderingContext2D, b: Cena['bola']) {
    const [sx, sy] = this.p(b.x, b.y);
    const r = Math.max(4.2, this.s * 0.46) * (1 + b.z * 0.09);
    const y = sy - b.z * this.s * 0.55;
    g.fillStyle = 'rgba(0,0,0,.38)';
    g.beginPath();
    g.ellipse(sx + 1 + b.z * 1.5, sy + 2, r * 0.95, r * 0.8, 0, 0, 7);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(sx, y, r, 0, 7);
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = '#1b2233';
    for (let i = 0; i < 3; i++) {
      const a = b.giro * 0.4 + i * 2.1;
      g.beginPath();
      g.arc(sx + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66, r * 0.3, 0, 7);
      g.fill();
    }
    g.restore();
    g.strokeStyle = 'rgba(8,14,26,.8)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(sx, y, r, 0, 7);
    g.stroke();
  }

  /** O botão: base com sombra, borda na segunda cor, número e um bico que mostra para onde o jogador está virado. */
  private botao(g: CanvasRenderingContext2D, a: Agente, c: Cena) {
    const u = this.uni[a.lado];
    const gk = a.vaga.pos === 'GOL';
    const camisa = gk ? this.uni[(2 + a.lado) as 2 | 3] : u.camisa;
    const borda = gk ? '#10151f' : u.detalhe;
    const dono = a === c.dono;
    const [x, y0] = this.p(a.x, a.y);
    const pula = a.vibra > 0 ? Math.abs(Math.sin(a.vibra * 7 + a.semente * 9)) : 0;
    const r = this.raio() * (1 + pula * 0.12);
    const y = y0 - pula * 5;
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.beginPath();
    g.ellipse(x + 1.5, y0 + 3, r * 1.02, r * 0.96, 0, 0, 7);
    g.fill();
    if (dono) {
      g.strokeStyle = '#ffe066';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y, r + 4, 0, 7);
      g.stroke();
    }
    g.globalAlpha = a.caido > 0 ? 0.6 : 1;
    const o = -a.olhar;
    g.fillStyle = borda;
    g.beginPath();
    g.moveTo(x + Math.cos(o) * r * 1.36, y + Math.sin(o) * r * 1.36);
    g.lineTo(x + Math.cos(o + 0.5) * r, y + Math.sin(o + 0.5) * r);
    g.lineTo(x + Math.cos(o - 0.5) * r, y + Math.sin(o - 0.5) * r);
    g.fill();
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
    g.fillStyle = camisa;
    g.beginPath();
    g.arc(x, y, r * 0.84, 0, 7);
    g.fill();
    g.fillStyle = gk ? '#10151f' : u.numero;
    g.font = `700 ${Math.round(r * 1.08)}px Bahnschrift, "Segoe UI", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(a.num), x, y + r * 0.06);
    g.globalAlpha = 1;
  }

  private nome(g: CanvasRenderingContext2D, a: Agente, forte: boolean) {
    const [x, y0] = this.p(a.x, a.y);
    const r = this.raio();
    const y = y0 + r + 14;
    const tam = forte ? 15 : 13;
    g.font = `600 ${tam}px Bahnschrift, "Segoe UI", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = g.measureText(a.nome).width + 14;
    const h = tam + 7;
    const cx = Math.min(this.W - w / 2 - 4, Math.max(w / 2 + 4, x));
    const cy = y > this.H - h / 2 - 4 ? y0 - r - 14 : y;
    g.fillStyle = forte ? 'rgba(8,14,26,.88)' : 'rgba(8,14,26,.6)';
    g.beginPath();
    g.roundRect(cx - w / 2, cy - h / 2, w, h, h / 2);
    g.fill();
    g.fillStyle = '#fff';
    g.fillText(a.nome, cx, cy + 0.5);
  }
}

// ------------------------------------------------------------------ replay
type Quadro = { b: Cena['bola']; dono: string | null; a: number[][]; posse: Lado; perigo: number };

/** Guarda os últimos segundos da cena e repete o gol em câmera lenta. */
export class Replay {
  private q: Quadro[] = [];
  private acum = 0;
  private pos = -1;
  private ids: Agente[] = [];

  gravar(c: Cena, dt: number) {
    this.acum += dt;
    if (this.acum < 1 / 30) return;
    this.acum = 0;
    this.q.push({
      b: { ...c.bola },
      dono: c.dono?.id ?? null,
      posse: c.posse,
      perigo: c.perigo,
      a: c.agentes.map((a) => [a.x, a.y, a.vx, a.vy, a.olhar, a.caido]),
    });
    if (this.q.length > 165) this.q.shift();
    this.ids = c.agentes;
  }

  limpar() {
    this.q = [];
    this.pos = -1;
  }

  iniciar() {
    this.pos = Math.max(0, this.q.length - 150);
    return this.q.length > 45;
  }

  /** Avança e aplica o quadro na cena de replay; devolve false no fim. */
  passo(c: Cena, dt: number): boolean {
    this.pos += dt * 30;
    const i = Math.floor(this.pos);
    const f = this.q[i];
    const n = this.q[Math.min(i + 1, this.q.length - 1)];
    if (!f) return false;
    const k = this.pos - i,
      m = (a: number, b: number) => a + (b - a) * k;
    c.bola = {
      x: m(f.b.x, n.b.x),
      y: m(f.b.y, n.b.y),
      z: m(f.b.z, n.b.z),
      giro: m(f.b.giro, n.b.giro),
    };
    c.posse = f.posse;
    c.perigo = Math.max(0.75, f.perigo);
    c.corte = 0;
    c.agentes = f.a.map((v, z) => {
      const w = n.a[z] ?? v,
        o = this.ids[z];
      return {
        ...o,
        x: m(v[0], w[0]),
        y: m(v[1], w[1]),
        vx: v[2],
        vy: v[3],
        olhar: v[4],
        caido: v[5],
        vibra: 0,
      };
    });
    c.dono = c.agentes.find((a) => a.id === f.dono) ?? null;
    c.recebe = null;
    return true;
  }
}

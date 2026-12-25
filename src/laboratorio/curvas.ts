/** Como a bola se move nos chutes de gol: quanto a curva abre em relação à reta, a maior virada num quadro e as paradas secas perto do gol. Uso: npx tsx src/laboratorio/curvas.ts [jogos] [semente] [arquivo.json com os trajetos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import { vagasDaTatica } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';

type P = { x: number; y: number; z: number };
const N = Number(process.argv[2] ?? 5), S = Number(process.argv[3] ?? 0), H = 1 / 60, jogo = Jogo.novo(lerPacote(), 5, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]), cs = Object.values(jogo.estado.clubes);
const trajetos: { d: number; abre: number; vira: number; pts: number[][] }[] = []; let secas = 0, gols = 0; const onde: Record<string, number> = {};
for (let n = S; n < S + N; n++) {
  const v = criarAmistoso(jogo, cs[(n * 3 + 1) % cs.length].id, cs[(n * 7 + 4) % cs.length].id, null, n); let acabou = false;
  const cena = new Cena(([0, 1] as const).map((l) => { const g = vagasDaTatica(v.entradas[l].tatica); return { clube: v.clube(l), jogadores: v.inicial[l].map((x) => ({ jogador: x.jogador, vaga: g[x.vaga], i: x.vaga })), tatica: () => v.entradas[l].tatica }; }));
  const c = new Condutor(v, cena, { corrido: () => true, pulo() {}, penalti() { v.motor.baterPenalti({ canto: 'esq', batida: 'forte' }); }, momento: (e) => ['gol', 'penalti', 'vermelho', 'intervalo', 'fim', 'inicio'].includes(e.tipo), registrar(e) { if (e.tipo === 'fim') acabou = true; } });
  cena.aoSom = (s) => { if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar(); };
  const x = cena as unknown as { voo: object | null; valeGol: boolean; dono: unknown; fila: unknown[] }; let pts: P[] = [], ant: P = { ...cena.bola }, v0 = 0, ultimo: object | null = null;
  const fechar = () => {
    if (pts.length > 6) {
      const a = pts[0], b = pts.at(-1)!, d = Math.hypot(b.x - a.x, b.y - a.y) || 1; let abre = 0, vira = 0;
      for (const p of pts) abre = Math.max(abre, Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / d);
      for (let i = 2; i < pts.length; i++) { const p = Math.atan2(pts[i - 1].y - pts[i - 2].y, pts[i - 1].x - pts[i - 2].x), q = Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x); vira = Math.max(vira, Math.abs(Math.atan2(Math.sin(q - p), Math.cos(q - p)))); }
      gols++; trajetos.push({ d, abre, vira: (vira * 180) / Math.PI, pts: pts.map((p) => [+p.x.toFixed(2), +p.y.toFixed(2)]) });
    } pts = [];
  };
  for (let k = 0; !acabou && k < 60 * 1200; k++) {
    cena.passo(H); c.passo(H); const b = cena.bola, vel = Math.hypot(b.x - ant.x, b.y - ant.y) / H, perto = Math.min(b.x, 105 - b.x) < 6 && Math.abs(b.y - 34) < 8;
    if (x.valeGol && x.voo) { if (x.voo !== ultimo) { fechar(); ultimo = x.voo; } pts.push({ ...b }); } else if (pts.length) { fechar(); ultimo = null; }
    if (perto && v0 > 9 && vel < 0.5 && !x.dono && !x.valeGol) { secas++; const k = `x${Math.min(b.x, 105 - b.x).toFixed(1)}`; onde[k] = (onde[k] ?? 0) + 1; }
    v0 = vel; ant = { ...b };
  }
}
const med = (f: (t: (typeof trajetos)[0]) => number) => { const l = trajetos.map(f).sort((a, b) => a - b); return `mediana ${l[l.length >> 1]?.toFixed(2)}, maior ${l.at(-1)?.toFixed(2)}`; };
console.log(`${N} jogos, ${gols} chutes de gol | abertura da curva (m): ${med((t) => t.abre)} | abertura / distância: ${med((t) => t.abre / t.d)} | virada por quadro (graus): ${med((t) => t.vira)} | bola parando seca perto do gol: ${secas} ${JSON.stringify(onde)}`);
if (process.argv[4]) fs.writeFileSync(process.argv[4], JSON.stringify(trajetos));

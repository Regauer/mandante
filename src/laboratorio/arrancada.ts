/** Atacante com a bola e campo livre até o gol: quantas vezes acontece e como termina. ANTES=1 desliga a arrancada, para comparar. Uso: npx tsx src/laboratorio/arrancada.ts [jogos] [semente] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena, type Agente } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import { vagasDaTatica } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';

const N = Number(process.argv[2] ?? 6), S = Number(process.argv[3] ?? 0), H = 1 / 30, jogo = Jogo.novo(lerPacote(), 5, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]), cs = Object.values(jogo.estado.clubes).filter((c) => c.reputacao > 72);
const passes: { gol: number; aperto: number; ofic: boolean; t: number; lado: number; deu?: boolean; de: string }[] = []; let ap = 99, dg = 0, visto = false;
const fim: Record<string, number> = {}, dur: number[] = [], vel: number[] = []; let casos = 0, chutes = 0, tela = 0;
for (let n = S; n < S + N; n++) {
  const v = criarAmistoso(jogo, cs[(n * 3 + 1) % cs.length].id, cs[(n * 7 + 4) % cs.length].id, null, n); let acabou = false, chute = '';
  const cena = new Cena(([0, 1] as const).map((l) => { const g = vagasDaTatica(v.entradas[l].tatica); return { clube: v.clube(l), jogadores: v.inicial[l].map((x) => ({ jogador: x.jogador, vaga: g[x.vaga], i: x.vaga })), tatica: () => v.entradas[l].tatica }; }));
  const livre = cena.sozinho.bind(cena); if (process.env.ANTES) cena.sozinho = () => false;
  const c = new Condutor(v, cena, { corrido: () => true, pulo() {}, penalti() { v.motor.baterPenalti({ canto: 'esq', batida: 'forte' }); }, momento: (e) => ['gol', 'penalti', 'vermelho', 'intervalo', 'fim', 'inicio'].includes(e.tipo) || (e.xg ?? 0) > 0.05, registrar(e, mudo) { if (!mudo && ['gol', 'defesa', 'fora', 'bloqueio'].includes(e.tipo)) { chutes++; chute = e.tipo; } if (e.tipo === 'fim') acabou = true; } });
  cena.aoSom = (s) => { if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar(); };
  const I = cena as unknown as { parada: number; preso: boolean; ultimoChute?: unknown }; let orig = ''; const origem = () => { const q = cena as unknown as { chamado: Agente | null; controle: number }; return q.chamado === quem ? 'ele era o chamado' : q.chamado ? 'havia outro chamado' : 'sem chamado'; }; let quem: Agente | null = null, t0 = 0, x0 = 0, sinal = 0;
  for (let k = 0; !acabou && k < 30 * 1200; k++) {
    const era = cena.dono; if (era === quem && quem) orig = origem(); cena.passo(H); c.passo(H); tela += H; const d = cena.dono, t = k * H; if (chute || cena.perigo > 0.98) for (const p of passes) if (t - p.t < 5 && t >= p.t && !p.deu) p.deu = true;
    if (!quem) { chute = ''; if (d && d.vaga.pos !== 'GOL' && !I.parada && !I.preso && livre(d)) { if ((sinal += H) > 0.4) { quem = d; t0 = t; x0 = d.x; casos++; chute = ''; } } else sinal = 0; continue; }
    const passou = t - t0, solto = d !== quem; if (d === quem) { ap = Math.min(...cena.agentes.filter((o) => o.lado !== quem!.lado && o.caido <= 0).map((o) => Math.hypot(o.x - quem!.x, o.y - quem!.y))); dg = Math.abs((quem.lado === 0 ? 105 : 0) - quem.x); visto = livre(d); }
    if (passou > 0.5 && d === quem) vel.push(Math.hypot(quem.vx, quem.vy));
    const como = chute || (cena.perigo > 0.98 && !d && Math.abs(cena.bola.x - (quem.lado === 0 ? 105 : 0)) < 4) ? 'finalizou' : solto && d ? (d.lado === quem.lado ? 'passou' : 'perdeu a bola') : passou > 9 ? 'nada' : ''; if (!como) continue;
    if (como === 'passou') passes.push({ gol: dg, aperto: ap, ofic: visto, t, lado: quem.lado, de: orig });
    fim[como] = (fim[como] ?? 0) + 1; dur.push(Math.abs(quem.x - x0)); quem = null; sinal = 0;
  }
}
const med = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
console.log(`${N} jogos, ${(casos / N).toFixed(1)} vezes por jogo com campo livre; ${Object.entries(fim).map(([k, q]) => `${k} ${((q / casos) * 100).toFixed(0)}%`).join(', ')}; corre ${med(dur).toFixed(0)} m a ${med(vel).toFixed(1)} m/s; ${(chutes / N).toFixed(1)} chutes vistos por jogo, ${(tela / 60 / N).toFixed(1)} min`);
const p = passes; console.log(`   passes ${p.length}: apertado (<2,5 m) ${p.filter((x) => x.aperto < 2.5).length}, livre e ainda com caminho ${p.filter((x) => x.ofic && x.aperto >= 2.5).length}, caminho fechou ${p.filter((x) => !x.ofic && x.aperto >= 2.5).length}; ${p.filter((x) => x.deu).length} viraram perigo em 5 s; livres que não viraram: ${JSON.stringify(p.filter((x) => x.ofic && x.aperto >= 2.5 && !x.deu).reduce((o: Record<string, number>, x) => ({ ...o, [x.de]: (o[x.de] ?? 0) + 1 }), {}))}; a ${med(p.map((x) => x.gol)).toFixed(0)} m do gol`);

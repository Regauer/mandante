/** O que se vê na linha do gol: bola que aparece dentro da rede sem ser gol, e gol que entra por fora da trave. Conta também o placar, que não pode mudar. Uso: npx tsx src/laboratorio/linha-do-gol.ts [jogos] [semente] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import { vagasDaTatica } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';

const N = Number(process.argv[2] ?? 5), S = Number(process.argv[3] ?? 0), H = 1 / 30, jogo = Jogo.novo(lerPacote(), 5, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]), cs = Object.values(jogo.estado.clubes).filter((c) => c.reputacao > 72);
const conta: Record<string, number> = {}, falso: Record<string, number> = {}; let gols = 0, porFora = 0, vistos = 0, placar = 0, invisiveis = 0;
for (let n = S; n < S + N; n++) {
  const v = criarAmistoso(jogo, cs[(n * 3 + 1) % cs.length].id, cs[(n * 7 + 4) % cs.length].id, null, n); let acabou = false, t = 0; const lances: { t: number; tipo: string }[] = [], dentro: { ini: number; fim: number }[] = [], cruzou: { t: number; dy: number; de: string }[] = [];
  const cena = new Cena(([0, 1] as const).map((l) => { const g = vagasDaTatica(v.entradas[l].tatica); return { clube: v.clube(l), jogadores: v.inicial[l].map((x) => ({ jogador: x.jogador, vaga: g[x.vaga], i: x.vaga })), tatica: () => v.entradas[l].tatica }; }));
  const c = new Condutor(v, cena, { corrido: () => true, pulo() {}, penalti() { v.motor.baterPenalti({ canto: 'esq', batida: 'forte' }); }, momento: (e) => ['gol', 'penalti', 'vermelho', 'intervalo', 'fim', 'inicio'].includes(e.tipo) || (e.xg ?? 0) > 0.05, registrar(e, mudo) { if (!mudo && ['gol', 'defesa', 'fora', 'bloqueio'].includes(e.tipo)) { lances.push({ t, tipo: e.tipo }); conta[e.tipo] = (conta[e.tipo] ?? 0) + 1; } if (e.tipo === 'fim') acabou = true; } });
  cena.aoSom = (s) => { if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar(); };
  let antes = { x: 52, y: 34 };
  for (let k = 0; !acabou && k < 30 * 1200; k++) {
    cena.passo(H); c.passo(H); t += H; const b = cena.bola, alem = Math.max(-b.x, b.x - 105), tela = Math.abs(b.y + b.z * 0.55 - 34); // na tela, a altura empurra a bola para cima
    if (alem > 0 && alem < 2.4 && tela < 3.66) { const u = dentro.at(-1); if (u && t - u.fim < 0.6) u.fim = t; else dentro.push({ ini: t, fim: t }); }
    if (alem > 0 && Math.max(-antes.x, antes.x - 105) <= 0 && Math.hypot(b.x - antes.x, b.y - antes.y) < 3) cruzou.push({ t, dy: Math.abs(b.y + b.z * 0.55 - 34), de: JSON.stringify({ antes, b, voo: (cena as unknown as { voo: unknown }).voo }) }); antes = { x: b.x, y: b.y };
  }
  const g = lances.filter((l) => l.tipo === 'gol'); gols += g.length; placar += v.motor.placarAtual[0] + v.motor.placarAtual[1];
  for (const d of dentro) { vistos++; if (g.some((l) => l.t > d.ini - 2 && l.t < d.fim + 3)) continue; const l = [...lances].sort((a, b) => Math.abs(a.t - d.ini) - Math.abs(b.t - d.ini))[0], tipo = l && Math.abs(l.t - d.ini) < 4 ? l.tipo : 'outro lance'; falso[tipo] = (falso[tipo] ?? 0) + 1; }
  for (const l of g) { const x = cruzou.filter((q) => Math.abs(q.t - l.t) < 2.5).at(-1); if (!x) invisiveis++; else if (x.dy > 3.66) { porFora++; console.log('  por fora:', x.dy.toFixed(2), x.de); } }
}
console.log(`${N} jogos | lances vistos ${JSON.stringify(conta)} | gols no placar ${placar} | pareceu gol e não era: ${Object.values(falso).reduce((a, b) => a + b, 0)} ${JSON.stringify(falso)} | gol que entrou por fora da trave: ${porFora} de ${gols} (sem cruzar a linha: ${invisiveis})`);

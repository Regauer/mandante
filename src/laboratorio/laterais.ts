/** Os laterais em cada tática pronta: tempo no lado trocado, invasões do corredor do outro e onde jogam com e sem a bola. Uso: npx tsx src/laboratorio/laterais.ts [parte] [partes] [jogos] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena, type Agente } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import type { Tatica } from '../nucleo/entidades/tipos';
import { taticaPadrao, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { TATICAS_PRONTAS, usarPronta } from '../nucleo/tatica/montagem';
import { lerPacote } from './pacote';

const PARTE = Number(process.argv[2] ?? 0), DE = Number(process.argv[3] ?? 1), N = Number(process.argv[4] ?? 2), H = 1 / 30;
const j = Jogo.novo(lerPacote(), 5, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]), cs = Object.values(j.estado.clubes).filter((c) => c.reputacao > 72), med = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN), f = (v: number) => (Number.isFinite(v) ? v.toFixed(0) : '-');
for (const p of TATICAS_PRONTAS.filter((_, i) => i % DE === PARTE)) {
  const minha = usarPronta(taticaPadrao(), p) as Tatica; let trocados = 0, foraDoLado = 0, cruzou = 0, seg = 0, episodios = 0, dentro = false; const casos: string[] = [];
  const m: Record<string, number[]> = { ldc: [], lds: [], lec: [], les: [], linha: [], larg: [], bloco: [], ldx: [], lex: [], press: [] };
  for (let n = 0; n < N; n++) {
    const v = criarAmistoso(j, cs[(n * 3 + 1) % cs.length].id, cs[(n * 7 + 4) % cs.length].id, null, n), ts = [minha, taticaPadrao()] as Tatica[]; v.motor.mudarTatica(0, { estilo: minha.estilo, mentalidade: minha.mentalidade, pressao: minha.pressao, linha: minha.linha, ritmo: minha.ritmo }); let fim = false, lance = '';
    const cena = new Cena(([0, 1] as const).map((l) => { const g = vagasDaTatica(ts[l]); return { clube: v.clube(l), jogadores: v.inicial[l].map((x) => ({ jogador: x.jogador, vaga: g[x.vaga], i: x.vaga })), tatica: () => ts[l] }; }));
    const c = new Condutor(v, cena, { corrido: () => true, pulo() {}, penalti() { v.motor.baterPenalti({ canto: 'esq', batida: 'forte' }); }, momento: (e) => ['gol', 'penalti', 'vermelho', 'intervalo', 'fim', 'inicio'].includes(e.tipo) || (e.xg ?? 0) > 0.1, registrar(e, mudo) { if (!mudo) lance = e.tipo; if (e.tipo === 'fim') fim = true; } }); cena.aoSom = (s) => { if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar(); };
    const I = cena as unknown as { parada: number; preso: boolean }; dentro = false;
    for (let k = 0; !fim && k < 30 * 900; k++) {
      cena.passo(H); c.passo(H); if (k % 6 || I.parada || I.preso || cena.corte > 0) continue;
      const eu = cena.agentes.filter((a) => a.lado === 0 && a.vaga.pos !== 'GOL'), ld = eu.find((a) => a.vaga.pos === 'LD'), le = eu.find((a) => a.vaga.pos === 'LE'); if (!ld || !le) continue; seg += 0.2;
      // vaga.y diz de que lado cada um joga; a tela pode desenhar invertido, então vale a comparação entre os dois
      const ordem = Math.sign(casa(ld) - casa(le)), troca = (ld.y - le.y) * ordem < 0; if (troca) { trocados += 0.2; if (!dentro) { episodios++; if (casos.length < 5) casos.push(`j${n} ${Math.floor(c.relogio / 60)}' ${lance} bola ${cena.bola.x.toFixed(0)},${cena.bola.y.toFixed(0)} posse ${cena.posse} LD ${ld.x.toFixed(0)},${ld.y.toFixed(0)} LE ${le.x.toFixed(0)},${le.y.toFixed(0)}`); } } dentro = troca;
      for (const a of [ld, le]) { if ((a.y - 34) * Math.sign(casa(a) - 34) < -6) foraDoLado += 0.1; } if ((ld.y - 34) * (le.y - 34) > 0 && Math.abs(ld.y - le.y) < 12) cruzou += 0.2;
      const posse = cena.posse === 0; m[posse ? 'ldc' : 'lds'].push(casaDist(ld)); m[posse ? 'lec' : 'les'].push(casaDist(le)); if (posse) { m.ldx.push(ld.x); m.lex.push(le.x); m.larg.push(Math.max(...eu.map((a) => a.y)) - Math.min(...eu.map((a) => a.y))); } else { const zs = eu.filter((a) => a.vaga.pos === 'ZAG').map((a) => a.x); m.linha.push(med(zs)); m.bloco.push(Math.max(...eu.map((a) => a.x)) - Math.min(...eu.map((a) => a.x))); m.press.push(Math.min(...eu.map((a) => Math.hypot(a.x - cena.bola.x, a.y - cena.bola.y)))); }
    }
  }
  console.log(`${p.nome.padEnd(26)} ${p.desenho.padEnd(9)} trocados ${(trocados / N).toFixed(1)} s/jogo em ${(episodios / N).toFixed(1)} vezes | do lado errado ${(foraDoLado / N).toFixed(0)} s | os dois juntos ${(cruzou / N).toFixed(0)} s de ${(seg / N).toFixed(0)} | dist. da linha lateral LD ${f(med(m.ldc))}/${f(med(m.lds))} LE ${f(med(m.lec))}/${f(med(m.les))} | altura c/ bola LD ${f(med(m.ldx))} LE ${f(med(m.lex))} | zaga s/ bola ${f(med(m.linha))} largura ${f(med(m.larg))} bloco ${f(med(m.bloco))} pressão ${med(m.press).toFixed(1)} m`);
  if (process.env.VER) for (const x of casos) console.log('     ', x);
}
function casa(a: Agente) { return (a.vaga.y / 7) * 68; }
function casaDist(a: Agente) { return casa(a) > 34 ? 68 - a.y : a.y; }

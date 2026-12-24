/**
 * Laboratório da cena da partida: roda jogos sem tela e mede se o que se vê parece futebol
 * (passes que chegam, linhas juntas, velocidades humanas). Uso: npx tsx src/laboratorio/cena.ts [jogos] [semente]
 */
import fs from 'node:fs';
import { lerPacote } from './pacote';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena, CX } from '../interface/partida/cena';
import { vagasDaTatica } from '../nucleo/tatica/formacoes';

const jogos = Number(process.argv[2] ?? 2);
const semente = Number(process.argv[3] ?? 5);

const pacote = lerPacote();
const modo = JSON.parse(fs.readFileSync('dados/modos.json', 'utf8')).find(
  (m: { id: string }) => m.id === 'equilibrado',
);

const j = Jogo.novo(pacote, semente, 'Lab', modo);
const clubes = Object.values(j.estado.clubes).filter((c) => c.reputacao > 75);

const q = (l: number[], p: number) => {
  const s = [...l].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : NaN;
};
const f = (v: number, c = 1) => v.toFixed(c);

const passe: number[] = [];
const erro: number[] = [];
const vel: number[] = [];
const linha: number[] = [];
const bloco: number[] = [];
const larguraA: number[] = [];
const larguraD: number[] = [];
const chute: number[] = [];
const pertoBola: number[] = [];
const durLance: number[] = [];
const viradas: number[] = [];
const junto: number[] = [];
const recua: number[] = [];

let saltos = 0;
let quadros = 0;
let impedidos = 0;
let atacantes = 0;
let preso = 0;
let comDono = 0;

for (let n = 0; n < jogos; n++) {
  const a = clubes[(n * 7 + 3) % clubes.length];
  const b = clubes[(n * 11 + 8) % clubes.length];
  if (a === b) continue;

  const viva = criarAmistoso(j, a.id, b.id, null, n);
  const cena = new Cena(
    ([0, 1] as const).map((l) => {
      const v = vagasDaTatica(viva.entradas[l].tatica);
      return {
        clube: viva.clube(l),
        jogadores: viva.inicial[l].map((t) => ({ jogador: t.jogador, vaga: v[t.vaga] })),
      };
    }),
  );
  const dir = new Map<string, number>(),
    giros = new Map<string, number>();
  let tempo = 0;
  const DT = 1 / 40;

  for (let i = 0; i < 420; i++) {
    viva.preparar(i);
    const e = viva.eventos[i];
    if (!e || e.tipo === 'fim') break;
    if (i && viva.eventos[i - 1].tipo === 'gol')
      cena.saida((1 - viva.eventos[i - 1].lado) as 0 | 1);
    if (i && viva.eventos[i - 1].tipo === 'intervalo') cena.saida(1);
    const antes = { ...cena.bola };
    viva.preparar(i + 4);
    cena.executar(e, viva.eventos.slice(i + 1, i + 5), viva.jogador);
    let t = 0,
      soltou: { x: number; y: number } | null = null;
    while (cena.ocupada && t < 20) {
      const bx = cena.bola.x,
        by = cena.bola.y,
        dono = cena.dono;
      cena.passo(DT);
      t += DT;
      tempo += DT;
      quadros++;
      if (dono && !cena.dono) soltou = { x: bx, y: by };
      if (!dono && cena.dono && soltou && e.tipo === 'passe') {
        passe.push(Math.hypot(cena.bola.x - soltou.x, cena.bola.y - soltou.y));
        erro.push(Math.hypot(cena.bola.x - cena.dono.x, cena.bola.y - cena.dono.y));
        recua.push((cena.bola.x - soltou.x) * (cena.dono.lado === 0 ? 1 : -1));
        soltou = null;
      }
      if (cena.dono) comDono++;
      if (Math.hypot(cena.bola.x - bx, cena.bola.y - by) > 34 * DT && cena.corte < 0.9) {
        saltos++;
        if (process.env.VER)
          console.log('salto', e.tipo, f(Math.hypot(cena.bola.x - bx, cena.bola.y - by)));
      }
      if (e.tipo !== 'passe' && e.tipo !== 'conducao') continue;
      for (const p of cena.agentes) {
        if (p.vaga.pos === 'GOL') continue;
        const v = Math.hypot(p.vx, p.vy);
        vel.push(v);
        if (v > 1.5) {
          const d = Math.atan2(p.vy, p.vx),
            o = dir.get(p.id);
          if (o !== undefined) {
            let g = Math.abs(d - o);
            if (g > Math.PI) g = 2 * Math.PI - g;
            if (g > 1.6) (giros.set(p.id, (giros.get(p.id) ?? 0) + 1), dir.set(p.id, d));
          } else {
            dir.set(p.id, d);
          }
          if (quadros % 20 === 0) dir.set(p.id, d);
        }
      }
      if (quadros % 20) continue;
      const def = (1 - cena.posse) as 0 | 1;
      const m = (x: number, l: number) => (l === 0 ? x : CX - x);
      const z = cena.agentes
        .filter((p) => p.lado === def && ['ZAG', 'LD', 'LE'].includes(p.vaga.pos) && p.vaga.x < 3.6)
        .map((p) => m(p.x, def));
      linha.push(Math.max(...z) - Math.min(...z));
      const todos = (l: 0 | 1) => cena.agentes.filter((p) => p.lado === l && p.vaga.pos !== 'GOL');
      const xs = todos(def).map((p) => p.x);
      const yd = todos(def).map((p) => p.y);
      const ya = todos(cena.posse).map((p) => p.y);
      bloco.push(Math.max(...xs) - Math.min(...xs));
      larguraD.push(Math.max(...yd) - Math.min(...yd));
      larguraA.push(Math.max(...ya) - Math.min(...ya));
      const ult = Math.min(...z),
        bm = m(cena.bola.x, def);
      for (const p of todos(cena.posse)) {
        if (p.vaga.x > 6.5) {
          atacantes++;
          const x = m(p.x, def);
          if (x < Math.min(ult, bm) - 1.5) impedidos++;
        }
      }
      pertoBola.push(
        Math.min(...todos(def).map((p) => Math.hypot(p.x - cena.bola.x, p.y - cena.bola.y))),
      );
      for (const p of todos(cena.posse)) {
        junto.push(
          Math.min(
            ...todos(cena.posse)
              .filter((o) => o !== p)
              .map((o) => Math.hypot(o.x - p.x, o.y - p.y)),
          ),
        );
      }
    }
    if (t >= 20) {
      preso++;
      console.log('PRESO em', e.tipo);
    }
    if (['passe', 'conducao'].includes(e.tipo)) durLance.push(t);
    if (['gol', 'defesa', 'fora'].includes(e.tipo)) {
      const l = e.tipo === 'defesa' ? 1 - e.lado : e.lado;
      void antes;
      chute.push(Math.abs((l === 0 ? CX : 0) - ((e.x + 0.5) / 12) * CX));
    }
  }

  for (const v of giros.values()) {
    viradas.push(v / (tempo / 60));
  }
}

const tri = (n: string, l: number[], alvo: string) =>
  console.log(
    n.padEnd(40),
    `p10 ${f(q(l, 0.1))}  mediana ${f(q(l, 0.5))}  p90 ${f(q(l, 0.9))}  máx ${f(q(l, 1))}`.padEnd(
      56,
    ),
    alvo,
  );
tri('Passe (m)', passe, 'real: 5 a 30, mediana ~15');
tri('Avanço do passe (m)', recua, 'maioria à frente ou de lado');
tri('Bola longe de quem recebeu (m)', erro, 'até 2');
tri('Velocidade (m/s)', vel, 'mediana 1 a 3,5; pico até 9');
tri('Profundidade da linha de defesa (m)', linha, 'até ~8');
tri('Bloco sem bola: comprimento (m)', bloco, '25 a 40');
tri('Bloco sem bola: largura (m)', larguraD, '30 a 45');
tri('Com bola: largura (m)', larguraA, '45 a 62');
tri('Marcador mais perto da bola (m)', pertoBola, '1,5 a 8');
tri('Companheiro mais próximo (m)', junto, '6 a 14');
tri('Meias-voltas por minuto, por jogador', viradas, 'até ~8');
tri('Duração de um lance (s)', durLance, '1,5 a 4');

console.log(
  `Saltos da bola: ${saltos} · lances presos: ${preso} · atacante adiantado: ${f(
    (impedidos / atacantes) * 100,
  )}% · bola dominada: ${f((comDono / quadros) * 100)}% do tempo`,
);

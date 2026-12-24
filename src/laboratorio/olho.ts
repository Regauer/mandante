/** Os lances que o olho estranha, contados em partidas inteiras em 1x: na cara do gol sem chutar, bote que não dá em nada, atacante solto na área, linha de defesa toda de um lado, zagueiro fora do lugar, bola que atravessa o campo de ponta a ponta sem parar e bola que aparece no pé de alguém. Uso: npx tsx src/laboratorio/olho.ts [estilo] [jogos] [semente] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { criarAmistoso } from '../aplicacao/partida-viva';
import { Cena, type Agente } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import type { Tatica } from '../nucleo/entidades/tipos';
import { taticaPadrao, vagasDaTatica } from '../nucleo/tatica/formacoes';
import { lerPacote } from './pacote';
const TAT: Record<string, Partial<Tatica>> = {
    equilibrado: {},
    posse: { estilo: 'posse' },
    pontas: { estilo: 'pontas' },
    direto: { estilo: 'direto' },
    contra: { estilo: 'contra' },
    sufoco: { mentalidade: 'ofensiva', pressao: 'alta', linha: 'alta', ritmo: 'rapido' },
  },
  nome = process.argv[2] ?? 'equilibrado',
  N = Number(process.argv[3] ?? 4),
  S = Number(process.argv[4] ?? 0);
const j = Jogo.novo(
    lerPacote(),
    5,
    'Lab',
    JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1],
  ),
  cs = Object.values(j.estado.clubes).filter((c) => c.reputacao > 72),
  H = 1 / 30;
type P = { x: number; y: number };
const d2 = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y),
  CH = new Set(['gol', 'defesa', 'fora', 'bloqueio', 'penalti']);
type Dentro = {
  parada: number;
  preso: boolean;
  fila: unknown[];
  fundo: boolean;
  voo: unknown;
  tomar(a: Agente): void;
};
const soma: Record<string, number> = {},
  ex: Record<string, string[]> = {};
let t = 0,
  rot = '';
const mais = (k: string, x?: string, q = 1) => {
  soma[k] = (soma[k] ?? 0) + q;
  if (x && (ex[k] ??= []).length < 400) ex[k].push(`${rot} ${t.toFixed(0)}s ${x}`);
};
let vivo = 0,
  seg3 = 0,
  golsV = 0,
  golsC = 0,
  ch = 0,
  trocas = 0;
for (let n = S; n < S + N; n++) {
  const v = criarAmistoso(
      j,
      cs[(n * 3 + 1) % cs.length].id,
      cs[(n * 7 + 4) % cs.length].id,
      null,
      n,
    ),
    ts = [{ ...taticaPadrao(), formacao: '4-3-3', ...TAT[nome] }, taticaPadrao()] as Tatica[];
  let fim = false,
    som = -9;
  rot = `j${n}`;
  const cena = new Cena(
      ([0, 1] as const).map((l) => {
        const g = vagasDaTatica(ts[l]);
        return {
          clube: v.clube(l),
          jogadores: v.inicial[l].map((x) => ({ jogador: x.jogador, vaga: g[x.vaga], i: x.vaga })),
          tatica: () => ts[l],
        };
      }),
    ),
    c = new Condutor(v, cena, {
      corrido: () => true,
      pulo() {},
      penalti() {
        v.motor.baterPenalti({ canto: 'esq', batida: 'forte' });
      },
      momento: (e) =>
        ['gol', 'penalti', 'vermelho', 'intervalo', 'fim', 'inicio'].includes(e.tipo) ||
        (e.xg ?? 0) > 0.1,
      registrar(e, m) {
        if (e.tipo === 'gol') golsC++;
        if (CH.has(e.tipo)) {
          ch++;
          if (m) mais('chute só narrado');
        }
        if (e.tipo === 'fim') fim = true;
      },
    });
  const enc = c as unknown as { encenado: { tipo: string; lado: number } | null };
  cena.aoSom = (s) => {
    if (s === 'chute' && (c.pendente || enc.encenado?.tipo === 'bloqueio')) {
      const e = enc.encenado!,
        lado = e.tipo === 'defesa' || e.tipo === 'bloqueio' ? 1 - e.lado : e.lado,
        m = Math.hypot(cena.bola.x - (lado ? 0 : 105), cena.bola.y - 34);
      mais('chutes encenados');
      mais('metros do chute', undefined, m);
      if (m > 32) mais('CHUTE DE MUITO LONGE', `${m.toFixed(0)} m ${e.tipo}`);
    }
    if (s === 'chute') som = t;
    if (s === 'gol') golsV++;
    if (['gol', 'defesa', 'quase', 'trave'].includes(s)) c.confirmar();
  };
  const I = cena as unknown as Dentro,
    tomar = I.tomar.bind(cena);
  I.tomar = (a) => {
    const d = d2(a, cena.bola);
    if (d > 3 && !I.parada)
      mais(
        'bola aparece no pé de longe',
        `${d.toFixed(1)} m ${a.vaga.pos} em ${enc.encenado?.tipo}`,
      );
    if (cena.dono && cena.dono.lado !== a.lado) trocas++;
    tomar(a);
  };
  let cara = 0,
    caraDe: Agente | null = null,
    cont = 0,
    contDe: Agente | null = null,
    solto = 0,
    umLado = 0,
    bolaParada = -99,
    ult: { y: number; t: number } | null = null,
    seq = 0,
    antes: Agente | null = null,
    bAntes = { x: 0, y: 0 };
  const zagF = new Map<string, number>(),
    zagA = new Map<string, number>(),
    ordem = new Map<number, { s: string; t: number }>(),
    vai = new Map<string, { dir: number; x: number; n: number; t: number }>();
  for (let k = 0; !fim && k < 30 * 1200; k++) {
    cena.passo(H);
    c.passo(H);
    t = k * H;
    const jogo = !I.parada && !I.preso && cena.corte <= 0;
    if (I.parada) bolaParada = t;
    if (!jogo) {
      cara = cont = solto = umLado = 0;
      ult = null;
      continue;
    }
    vivo += H;
    const d = cena.dono,
      ata = cena.posse,
      gx = ata === 0 ? 105 : 0,
      bd = Math.abs(cena.bola.x - gx),
      def = cena.agentes.filter((a) => a.lado !== ata && a.vaga.pos !== 'GOL');
    // na cara do gol
    const boa =
      d &&
      d.vaga.pos !== 'GOL' &&
      Math.abs(d.x - gx) < 17 &&
      Math.abs(d.y - 34) < 13 &&
      def.filter(
        (o) =>
          Math.abs(o.x - gx) < Math.abs(d.x - gx) &&
          Math.abs(o.y - 34 - (d.y - 34) * (Math.abs(o.x - gx) / Math.max(1, Math.abs(d.x - gx)))) <
            1.6 &&
          d2(o, d) < 9,
      ).length <= 1;
    if (boa) {
      cara = d === caraDe ? cara + H : H;
      caraDe = d;
    } else {
      if (cara > 0.5 && caraDe) {
        if (t - som < 1) mais('na cara: chutou');
        else if (/Travou|Abafou/.test(cena.sinal?.texto ?? ''))
          mais('na cara: travado pela defesa');
        else {
          const q = cena.dono?.lado === caraDe.lado || (!cena.dono && cena.posse === caraDe.lado);
          mais(
            q ? 'NA CARA: TOCOU OU SAIU SEM CHUTAR' : 'na cara: foi desarmado',
            `${caraDe.vaga.pos} ${cara.toFixed(1)}s em ${enc.encenado?.tipo}${cena.ocupada ? '*' : ''} ${caraDe.x.toFixed(0)},${caraDe.y.toFixed(0)}`,
          );
        }
      }
      cara = 0;
    }
    // bote sem consequência
    const m =
      d && d.vaga.pos !== 'GOL' ? Math.min(...def.map((o) => (o.caido > 0 ? 99 : d2(o, d)))) : 99;
    if (d && d === contDe && m < 2) {
      cont += H;
      if (Math.abs(cont - 1.2) < H / 2)
        mais('BOTE SEM CONSEQUÊNCIA (1,2 s colado e segue)', cena.ocupada ? 'encenando' : 'livre');
    } else {
      cont = 0;
      contDe = d;
    }
    if (d && d !== antes) {
      if (antes && antes.lado === d.lado && !d.lado === !antes.lado) {
        const dy = cena.bola.y - bAntes.y;
        if (Math.abs(dy) > 30) {
          if (ult && t - ult.t < 12 && Math.sign(ult.y) !== Math.sign(dy)) {
            seq++;
            mais('VIRADA DE PONTA A PONTA SEGUIDA DE OUTRA', `${antes.vaga.pos}→${d.vaga.pos}`);
          }
          ult = { y: dy, t };
          mais('viradas');
        }
      } else ult = null;
      antes = d;
    }
    if (d) bAntes = { x: cena.bola.x, y: cena.bola.y };
    // defesa
    const emCampo =
      cena.bola.x > 0 &&
      cena.bola.x < 105 &&
      cena.rede <= 0 &&
      !cena.agentes.some((a) => a.vibra > 0);
    if (bd < 35 && emCampo) {
      seg3 += H;
      const at = cena.agentes.filter(
          (a) =>
            a.lado === ata &&
            a !== d &&
            a.vaga.pos !== 'GOL' &&
            Math.abs(a.x - gx) < 18 &&
            Math.abs(a.y - 34) < 12,
        ),
        s = at.find((a) => Math.min(...def.map((o) => d2(o, a))) > 5);
      solto = s ? solto + H : 0;
      if (s) mais('s atacante solto na área', undefined, H);
      if (Math.abs(solto - 1) < H / 2)
        mais(
          'ATACANTE SOLTO NA ÁREA 1 s',
          `${s!.vaga.pos} bola ${cena.bola.x.toFixed(0)},${cena.bola.y.toFixed(0)}`,
        );
      const l = def.filter((a) => a.naLinha).map((a) => a.y - 34);
      if (l.length > 3) {
        const um = Math.max(...l) < 2 || Math.min(...l) > -2;
        umLado = um ? umLado + H : 0;
        if (um) mais('s linha toda de um lado', undefined, H);
        mais('largura', undefined, (Math.max(...l) - Math.min(...l)) * H);
        mais('sl', undefined, H);
        if (Math.abs(umLado - 1) < H / 2) mais('LINHA TODA DE UM LADO 1 s');
      }
    }
    // zagueiro
    for (const l of [0, 1]) {
      const z = cena.agentes.filter((a) => a.lado === l && a.vaga.pos === 'ZAG');
      for (const a of z) {
        const x = l ? 105 - a.x : a.x,
          b = l ? 105 - cena.bola.x : cena.bola.x,
          parado = t - bolaParada < 15;
        if (!parado && emCampo) {
          const o = z.find((q) => q !== a),
            adiante = o ? x - (l ? 105 - o.x : o.x) : 0;
          const f = ata === l && adiante > 12 && a !== d ? (zagF.get(a.id) ?? 0) + H : 0;
          zagF.set(a.id, f);
          if (Math.abs(f - 1) < H / 2)
            mais(
              'ZAGUEIRO SOBE 12 m À FRENTE DO OUTRO',
              `${a.tarefa ? 'jogada' : 'sem jogada'} x ${x.toFixed(0)} bola ${b.toFixed(0)}`,
            );
          const g = ata === l && x > 78 ? (zagA.get(a.id) ?? 0) + H : 0;
          zagA.set(a.id, g);
          if (Math.abs(g - 0.5) < H / 2)
            mais(
              'ZAGUEIRO NA ÁREA RIVAL COM BOLA ROLANDO',
              `${a.tarefa ? cena.jogada?.j.id : 'sem jogada'}`,
            );
          const w = vai.get(a.id) ?? { dir: 0, x, n: 0, t };
          if (Math.abs(x - w.x) > 4) {
            const s = Math.sign(x - w.x);
            if (w.dir && s !== w.dir) {
              if (t - w.t < 5) mais('zagueiro vai e volta (4 m em 5 s)');
              w.t = t;
            }
            w.dir = s;
            w.x = x;
          } else if ((x - w.x) * w.dir > 0) w.x = x;
          vai.set(a.id, w);
        }
      }
      if (z.length === 2) {
        const s = z[0].y < z[1].y - 1 ? 'a' : z[0].y > z[1].y + 1 ? 'b' : '',
          o = ordem.get(l);
        if (s && s !== o?.s) {
          if (o)
            mais(
              t - bolaParada < 15
                ? 'zagueiros trocam de lado após bola parada'
                : 'ZAGUEIROS TROCAM DE LADO',
              enc.encenado?.tipo,
            );
          ordem.set(l, { s, t });
        }
      }
    }
  }
}
const slargo = soma['sl'] || 1;
console.log(
  `\n== ${nome}: ${N} jogos, ${(vivo / 60 / N).toFixed(1)} min de bola rolando, chutes ${(ch / N).toFixed(0)}, gols vistos/contados ${golsV}/${golsC}, trocas de posse no pé ${(trocas / N).toFixed(0)}, largura média da linha ${((soma['largura'] ?? 0) / slargo).toFixed(1)} m, s no terço final ${(seg3 / N).toFixed(0)}`,
);
for (const [k, q] of Object.entries(soma).sort())
  if (!['sl', 'largura'].includes(k))
    console.log(
      `${(q / N).toFixed(1).padStart(7)}/jogo  ${k}${
        ex[k]
          ? `   ${ex[k]
              .filter((_, i) => i % Math.max(1, Math.floor(ex[k].length / 5)) === 0)
              .slice(0, 6)
              .join(' | ')}`
          : ''
      }`,
    );

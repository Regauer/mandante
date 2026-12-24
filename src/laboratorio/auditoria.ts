/** Auditoria de temporadas: pontos, artilheiros e nível contra o que se vê no futebol. Uso: npx tsx src/laboratorio/auditoria.ts [temporadas] [semente] */
import { Jogo } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import { lerPacote } from './pacote';
import modosJson from '../../dados/modos.json';
import type { ModoJogo } from '../nucleo/entidades/modo';

const n = Number(process.argv[2] ?? 2),
  semente = Number(process.argv[3] ?? 7);
const jogo = Jogo.novo(
  lerPacote(),
  semente,
  'Lab',
  (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!,
);
jogo.escolherClube(jogo.estado.competicoes['nac-a'].clubes[8]);
const LIGAS = ['nac-a', 'nac-b', 'eng-1', 'esp-1', 'ita-1', 'ger-1', 'fra-1', 'arg-1'];
const forca = () =>
  Object.fromEntries(
    LIGAS.flatMap((l) => jogo.estado.competicoes[l].clubes.map((c) => [c, jogo.forcaElenco(c)])),
  );
let inicio = forca();
const seq = (r: string, l: string) =>
  Math.max(0, ...r.split(new RegExp(`[^${l}]+`)).map((x) => x.length));
function relatorio() {
  const e = jogo.estado;
  const brs = Object.values(e.clubes).filter((c) =>
      jogo.estado.competicoes['nac-a'].clubes.includes(c.id),
    ),
    cola: Record<string, number> = {};
  let maior = 0,
    dois = 0,
    total = 0,
    soma = 0;
  for (const c of brs) {
    const ps = e.partidas
      .filter((p) => p.jogada && p.placar && (p.mandanteId === c.id || p.visitanteId === c.id))
      .sort((a, b) => a.dia - b.dia);
    const r = ps
      .map((p) => {
        const s = (p.placar![0] - p.placar![1]) * (p.mandanteId === c.id ? 1 : -1);
        return s > 0 ? 'V' : s < 0 ? 'D' : 'E';
      })
      .join('');
    const v = seq(r, 'V');
    maior = Math.max(maior, v);
    soma += v;
    total += ps.length;
    for (let i = 1; i < ps.length; i++) {
      const d = ps[i].dia - ps[i - 1].dia;
      if (d < 2) {
        const k = [ps[i - 1], ps[i]].map((p) => p.competicaoId.replace(/-.*/, '')).join('>');
        cola[k] = (cola[k] ?? 0) + 1;
      } else if (d === 2) dois++;
    }
  }
  console.log(
    `\nSérie A em ${e.temporada}: ${(total / 20).toFixed(0)} jogos por clube | maior sequência de vitórias ${maior}, média ${(soma / 20).toFixed(1)} | jogos em dias seguidos ${JSON.stringify(cola)} | com 2 dias ${dois}`,
  );
  console.log(`\n== ${e.temporada}`);
  for (const id of LIGAS) {
    const comp = e.competicoes[id],
      t = jogo.tabela(id),
      pts = (l: (typeof t)[number]) => l.vitorias * 3 + l.empates,
      cai = comp.rebaixamento?.vagas ?? 0;
    const gols = t.reduce((s, l) => s + l.golsPro, 0) / (t.reduce((s, l) => s + l.jogos, 0) / 2);
    const js = comp.clubes.flatMap((c) => jogo.elenco(c)),
      top = [...js].sort((a, b) => b.temporada.gols - a.temporada.gols).slice(0, 3);
    const ordem = [...comp.clubes].sort((a, b) => inicio[b] - inicio[a]),
      campeao = t[0].clubeId;
    const desvio = t.reduce((s, l, i) => s + Math.abs(ordem.indexOf(l.clubeId) - i), 0) / t.length;
    console.log(
      `${comp.nomeCurto.padEnd(16)} jogos ${t[0].jogos} | campeão ${jogo.clube(campeao).nomeCurto} ${pts(t[0])} pts (${ordem.indexOf(campeao) + 1}º mais forte) | vice ${pts(t[1])} | último salvo ${cai ? pts(t[t.length - cai - 1]) : '-'} | lanterna ${pts(t[t.length - 1])} | gols/jogo ${gols.toFixed(2)} | troca média de posição ${desvio.toFixed(1)}`,
    );
    console.log(
      `${''.padEnd(16)} artilheiros (todas as copas): ${top.map((j) => `${j.apelido ?? j.nome} ${j.temporada.gols} em ${j.temporada.jogos}j, ${overall(j).toFixed(0)}`).join(' · ')}`,
    );
  }
}
const alvo = jogo.estado.temporada + n;
let feito = 0;
while (jogo.estado.temporada < alvo) {
  if (jogo.estado.calendario.temporadaEncerrada && feito !== jogo.estado.temporada) {
    feito = jogo.estado.temporada;
    relatorio();
  }
  const antes = jogo.estado.temporada,
    p = jogo.continuar();
  if (p.tipo === 'jogo') jogo.jogarDia();
  if (p.tipo === 'falencia') break;
  if (p.tipo === 'desempregado') {
    if (!jogo.estado.gestor.ofertas.length) break;
    jogo.escolherClube(jogo.estado.gestor.ofertas[0]);
  }
  if (jogo.estado.temporada !== antes) inicio = forca();
}

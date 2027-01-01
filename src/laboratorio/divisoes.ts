/** Estatísticas do motor completo por divisão, com os clubes do pacote. Uso: npx tsx src/laboratorio/divisoes.ts [jogos por divisão] [ids] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { simularPartida } from '../nucleo/motor-partidas/motor';
import { escalar } from '../nucleo/tatica/escalacao';
import { lerPacote } from './pacote';
const N = Number(process.argv[2] ?? 150), so = process.argv[3]?.split(','), j = Jogo.novo(lerPacote(), 5, 'L', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]);
const cs = new Map<string, ReturnType<typeof escalar>>(), time = (id: string, t: ReturnType<typeof j.clube>['tatica']) => cs.get(id) ?? cs.set(id, escalar(j.elenco(id).map((x) => ({ ...x, condicao: 100, moral: 70, lesaoDias: 0, suspensoJogos: 0, naSelecao: 0 })), t)).get(id)!;
console.log('divisão'.padEnd(12), 'gols  empate casa% faltas amar verm chutes alvo esc passes certo pên  drible');
for (const c of j.ligas().filter((x) => (so ? so.includes(x.id) : (x.pais ?? 'BRA') === 'BRA')).sort((a, b) => a.nivel - b.nivel).filter((x, i, l) => so || l.findIndex((y) => y.nivel === x.nivel) === i)) {
  const s: Record<string, number> = {}, soma = (k: string, v: number) => (s[k] = (s[k] ?? 0) + v); let dr = 0;
  for (let n = 0; n < N; n++) { const a = c.clubes[n % c.clubes.length], b = c.clubes[(n + 1 + Math.floor(n / c.clubes.length)) % c.clubes.length]; if (a === b) continue; const e = [a, b].map((id) => { const t = { ...j.clube(id).tatica, escalacao: null }, x = time(id, t); return { clubeId: id, tatica: t, titulares: x.titulares, banco: x.banco }; }), r = simularPartida({ mandante: e[0], visitante: e[1], semente: n * 7 + 3, registrarEventos: true });
    soma('n', 1); soma('g', r.placar[0] + r.placar[1]); if (r.placar[0] === r.placar[1]) soma('e', 1); if (r.placar[0] > r.placar[1]) soma('c', 1); for (const x of r.estat) { soma('f', x.faltas); soma('am', x.amarelos); soma('ve', x.vermelhos); soma('ch', x.finalizacoes); soma('al', x.noAlvo); soma('es', x.escanteios); soma('pa', x.passes); soma('pc', x.passesCertos); } soma('pe', r.eventos.filter((x) => x.tipo === 'penalti').length); dr += e.flatMap((x) => x.titulares).filter((x) => x.jogador.posicao !== 'GOL').reduce((q, x) => q + x.jogador.atr.drible / 20, 0); }
  const m = (k: string, d = 2, q = 1) => ((s[k] ?? 0) / s.n / q).toFixed(d); console.log(c.nomeCurto.slice(0, 12).padEnd(12), m('g'), m('e'), ' ', m('c'), ' ', m('f', 1, 2), ' ', m('am', 2, 2), m('ve'), m('ch', 1, 2), m('al', 1, 2), m('es', 1, 2), m('pa', 0, 2), (s.pc / s.pa).toFixed(2), m('pe'), (dr / s.n).toFixed(1));
}

/** O olheiro com "Reserva para a posição" traz quem serve e aceita o banco? npx tsx src/laboratorio/reservas-olheiro.ts carreira.json */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { lerPacote } from './pacote';
const j = Jogo.carregar(fs.readFileSync(process.argv[2], 'utf8'), lerPacote(), JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[1]), O = j.olheiros, o = O.lista()[0]; O.lista().slice(1).forEach((x) => { x.proximo = j.estado.dia + 999; });
console.log('olheiro nível', o.nivel, '| verba', Math.round(j.verbaRestante() / 1e6), 'mi');
for (const v of O.reservas()) {
  o.achados = []; o.descartados = []; O.definirMissao(o.id, v.posicao, v.posicao === o.posicao && o.perfil === 'reserva' ? 'pronto' : 'reserva'); o.perfil = 'reserva'; o.posicao = v.posicao; o.achados = []; o.proximo = 0; O.diario();
  console.log(`${v.posicao} titular ${v.titular}, reserva hoje ${v.hoje ? `${v.hoje.apelido} ${v.atual}` : 'ninguém'} ->`, o.achados.map((a) => { const x = j.estado.jogadores[a.jogadorId], p = j.mercado.pedida(x, 'reserva'); return `${x.apelido} ${Math.round(j.overallVisto(x, v.posicao))} (${j.idade(x)}a, ${p.nivel.nome}, ${Math.round(p.salario / 1000)} mil/mês, ${(x.clubeId ? j.mercado.valorVisto(x) / 1e6 : 0).toFixed(1)} mi)`; }).join('; ') || 'NINGUÉM');
}

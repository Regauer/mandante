/** Datas de seleções, torneios de seleções, Mundial de Clubes e Intercontinental, ano a ano, com o clube do gestor no Brasil: a liga para quando deve? Quem perde jogador com o calendário andando? Quem foi campeão? Uso: npx tsx src/laboratorio/torneios.ts [até o ano] [semente] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { pausasDeSelecoes } from '../aplicacao/selecoes';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { lerPacote } from './pacote';

const ATE = Number(process.argv[2] ?? 2030), S = Number(process.argv[3] ?? 5), so = new Set(['eng', 'esp', 'ita', 'ger', 'fra', 'por', 'arg', 'ksa', 'jpn', 'egy', 'mar', 'usa', 'mex']), pacote = lerPacote(); pacote.competicoes = pacote.competicoes.filter((c) => so.has(c.id.slice(0, 3)) || (c.pais ?? 'BRA') === 'BRA');
const jogo = Jogo.novo(pacote, S, 'Lab', { ...JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[0], limiteDemissaoJogo: 0, limiteDemissaoFim: 0 }), e = jogo.estado, id = Object.values(e.clubes).sort((a, b) => b.reputacao - a.reputacao).filter((c) => c.divisaoId === 'nac-a')[1].id, t0 = Date.now(); jogo.escolherClube(id);
let ano = 0, dentro = 0, semEles = 0, chamados = new Set<string>(), feitos = 0, ultimo = 0; const liga = () => jogo.competicaoDoClube(id).id, nome = (x?: string) => (x ? jogo.estado.clubes[x]?.nomeCurto ?? jogo.selecoes.st.times[x]?.nome ?? x : '-'), lidas = new Set<string>();
while (e.temporada <= ATE && Date.now() - t0 < 1500000) {
  if (ano !== e.temporada) { ano = e.temporada; dentro = semEles = feitos = 0; chamados = new Set(); const P = pausasDeSelecoes(ano, 'CSUL'); console.log(`\n${ano} | pausas no Brasil: ${P.map(([a, b]) => `${formatarDataCurta(a)} a ${formatarDataCurta(b)}`).join(', ')}`); }
  const p = jogo.continuar(), pausa = pausasDeSelecoes(ano, 'CSUL').some(([a, b]) => e.dia >= a && e.dia <= b);
  if (p.tipo === 'jogo') { const fora = jogo.elenco(id).filter((j) => j.naSelecao); if (p.partida.competicaoId === liga()) feitos++; if (pausa && e.dia !== ultimo) { dentro++; console.log(`   jogo na pausa: ${formatarDataCurta(e.dia)} ${jogo.copas.nome(p.partida.competicaoId)}`); } else if (fora.length) semEles++; ultimo = e.dia; jogo.jogarDia(); } else if (p.tipo === 'fechamento') jogo.fechamento.avancar(24, true);
  for (const j of jogo.elenco(id)) if (j.naSelecao) chamados.add(j.apelido); if (!e.gestor.clubeId) jogo.escolherClube(id);
  for (const c of Object.values(e.copas ?? {})) if (['mundial', 'intercontinental', 'lib', 'ucl'].includes(c.id) && c.campeao && !lidas.has(c.id + ano)) { lidas.add(c.id + ano); console.log(`   ${jogo.nomeCopa(c.id)}: campeão ${nome(c.campeao)}; finalistas e semis: ${c.fases.slice(-2).flatMap((f) => f.partidas.map((x) => { const q = e.partidas.find((y) => y.id === x); return q ? `${nome(q.mandanteId)} ${q.placar?.join('x')} ${nome(q.visitanteId)}` : ''; })).join(' | ')}`); }
  for (const c of jogo.selecoes.st.campeoes as { id?: string; torneio?: string; ano: number; campeao?: string; selecao?: string }[]) { const k = JSON.stringify(c); if (!lidas.has(k)) { lidas.add(k); console.log(`   seleções: ${JSON.stringify(c).replace(/sel:(\w+)/g, (_x, s: string) => nome(`sel:${s}`))}`); } }
  if (e.calendario.temporadaEncerrada && !lidas.has(`fim${ano}`)) { lidas.add(`fim${ano}`); console.log(`   liga ${feitos} jogos; jogos dentro de pausa ${dentro}; jogos com convocado fora ${semEles}; convocados no ano: ${[...chamados].join(', ') || 'ninguém'} | ${((Date.now() - t0) / 1000).toFixed(0)} s`); }
}

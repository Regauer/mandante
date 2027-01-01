/** O calendário respeita descanso e datas de seleções? Uso: npx tsx src/laboratorio/calendario.ts [temporadas] [semente] [clube] [mundo] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { formatarDataCurta } from '../nucleo/tempo/datas';
import { lerPacote } from './pacote';

const T = Number(process.argv[2] ?? 1), S = Number(process.argv[3] ?? 5), pacote = lerPacote(); if (process.argv[5] !== 'mundo') pacote.competicoes = pacote.competicoes.filter((c) => ['BRA', 'ARG', 'URU'].includes(c.pais ?? 'BRA'));
const jogo = Jogo.novo(pacote, S, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8')).find((m: { id: string }) => m.id === 'equilibrado')), e = jogo.estado, meu = Object.values(e.clubes).find((c) => c.nomeCurto === (process.argv[4] ?? 'Horizonte'))!.id; jogo.escolherClube(meu);
const fim = Date.now() + Number(process.env.LIMITE ?? 100) * 1000; console.log('criado em', process.uptime().toFixed(0), 's');
for (let t = 0; t < T && Date.now() < fim; t++) {
  const ano = e.temporada, br = (id: string) => jogo.paisDo(id) === 'BRA'; let k = 0, piorFora = 0; let copas: NonNullable<typeof e.copas> = {}, subiu = ''; const vistos = new Map<string, (typeof e.partidas)[number]>(), desfalque: string[] = [];
  while (e.temporada === ano && k++ < 800 && Date.now() < fim) {
    const p = jogo.continuar(); if (p.tipo === 'jogo') { const fora = jogo.elenco(meu).filter((j) => j.naSelecao).length; piorFora = Math.max(piorFora, fora); if (fora > 3) desfalque.push(`${formatarDataCurta(p.partida.dia)} ${jogo.copas.nome(p.partida.competicaoId)}: ${fora}`); jogo.jogarDia(); } else if (p.tipo === 'fechamento') jogo.fechamento.avancar(24, true);
    if (p.tipo === 'fimTemporada' || e.calendario.temporadaEncerrada) for (const x of e.partidas) if (e.temporada === ano) { vistos.set(x.id, x); if (copas !== e.copas) { copas = e.copas ?? {}; subiu = jogo.copas.acessosPorCopa().filter((a) => a.para === 'nac-a').map((a) => jogo.clube(a.clubeId).nomeCurto).join(', '); } } if (!e.gestor.clubeId) jogo.escolherClube(meu);
  }
  const l = [...vistos.values()].filter((p) => br(p.mandanteId) || br(p.visitanteId)), pausas = jogo.selecoes.pausas(ano, 'CSUL', 'BRA'), por = new Map<string, number[]>(); for (const p of l) for (const c of [p.mandanteId, p.visitanteId]) if (br(c)) (por.get(c) ?? por.set(c, []).get(c)!).push(p.dia);
  let curto = 0, mesmo = 0; const quais: Record<string, number> = {}; for (const [quem, d] of por) { d.sort((a, b) => a - b); for (let i = 1; i < d.length; i++) { if (d[i] - d[i - 1] < 3) { curto++; const n = [d[i - 1], d[i]].map((x) => jogo.copas.nome(l.find((p) => p.dia === x && (p.mandanteId === quem || p.visitanteId === quem))!.competicaoId).slice(0, 22)).join(' + '); quais[n] = (quais[n] ?? 0) + 1; } if (d[i] === d[i - 1]) mesmo++; } }
  const naPausa = l.filter((p) => pausas.some(([a, b]) => p.dia >= a && p.dia <= b)), conta: Record<string, number> = {}; for (const p of naPausa) conta[jogo.copas.nome(p.competicaoId)] = (conta[jogo.copas.nome(p.competicaoId)] ?? 0) + 1;
  console.log(`\n${ano}: ${l.length} jogos no Brasil | descanso menor que 3 dias: ${curto} (mesmo dia ${mesmo}) ${JSON.stringify(quais)} | em data de seleções: ${naPausa.length} ${JSON.stringify(conta)} | não jogados: ${l.filter((p) => !p.jogada).length} | meus com 4+ na seleção: ${desfalque.join('; ') || 'nenhum'} (pior ${piorFora})`);
  for (const [id, c] of Object.entries(copas)) if ((c.nome.match(/Brasil|Gaú|Paulis|Nord|Verde|Sudeste|Libert|Sul-Am|acesso|Série D/))) console.log('  ', c.nome, c.fases.map((f) => `${f.nome} ${formatarDataCurta(f.dia)}`).join(' | '), '→', c.campeao ? jogo.clube(c.campeao).nomeCurto : '-', id === 'acesso-b' ? subiu : '');
  for (const c of ['copa-br']) { const x = l.filter((p) => p.competicaoId === c && p.rodada >= 4).sort((a, b) => a.dia - b.dia); console.log('   dias da copa:', x.map((p) => `${formatarDataCurta(p.dia)} ${p.fase!.slice(0, 7)}${p.jogoDeIda ? ' ida' : ''} ${jogo.clube(p.mandanteId).nomeCurto}-${jogo.clube(p.visitanteId).nomeCurto}`).join(' | ')); }
  const meus = l.filter((p) => p.mandanteId === meu || p.visitanteId === meu).sort((a, b) => a.dia - b.dia); console.log('  meus:', meus.map((p) => `${formatarDataCurta(p.dia)} ${jogo.copas.nome(p.competicaoId).slice(0, 14)}${p.fase ? ` ${p.fase}` : ''}`).join(', '));
}

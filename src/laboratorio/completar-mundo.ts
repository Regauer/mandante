/** Carreira antiga, só com clubes brasileiros: abre, completa o mundo e joga adiante para conferir se tudo anda. Só lê o arquivo. Uso: npx tsx src/laboratorio/completar-mundo.ts <carreira.json> [dias] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { formatarData } from '../nucleo/tempo/datas';
import { lerPacote } from './pacote';

const texto = fs.readFileSync(process.argv[2], 'utf8'), antes = JSON.parse(texto), dias = Number(process.argv[3] ?? 0), t0 = Date.now(), modos = JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'));
const j = Jogo.carregar(texto, lerPacote(), modos[2]), e = j.estado, eu = e.gestor.clubeId!; console.log(`abriu em ${((Date.now() - t0) / 1000).toFixed(1)} s; clubes ${Object.keys(antes.clubes).length} para ${Object.keys(e.clubes).length}, jogadores ${Object.keys(antes.jogadores).length} para ${Object.keys(e.jogadores).length}, arquivo ${(texto.length / 1e6).toFixed(0)} MB para ${(JSON.stringify(e).length / 1e6).toFixed(0)} MB`);
console.log('elenco igual:', Object.values(antes.jogadores as Record<string, { id: string; clubeId: string }>).every((x) => e.jogadores[x.id]?.clubeId === x.clubeId), '| caixa igual:', antes.clubes[eu].financas.saldo === e.clubes[eu].financas.saldo, '| resultados iguais:', antes.partidas.filter((p: { jogada: boolean }) => p.jogada).every((p: { id: string; placar: number[] }) => JSON.stringify(e.partidas.find((x) => x.id === p.id)?.placar) === JSON.stringify(p.placar)));
console.log('comissão:', JSON.stringify(Object.fromEntries(Object.entries(antes.gestor.comissao ?? {}).map(([k, m]) => [k, `${(m as { estrelas: number }).estrelas} para ${e.gestor.comissao![k].estrelas}`]))), '| fama', j.comissao.fama());
console.log(e.caixa.at(-1)!.titulo, '|', e.caixa.at(-1)!.texto);
const meus = () => e.partidas.filter((p) => p.mandanteId === eu || p.visitanteId === eu);
for (const c of Object.values(e.competicoes)) if (c.continental && c.clubes.includes(eu)) console.log(c.nome, '|', c.clubes.map((x) => `${j.clube(x).nomeCurto} (${j.paisDo(x)} ${Math.round(j.clube(x).reputacao)})`).join(', '));
console.log('próximos:', meus().filter((p) => !p.jogada).slice(0, 14).map((p) => `${formatarData(p.dia)} ${p.competicaoId} ${j.clube(p.mandanteId).nomeCurto} x ${j.clube(p.visitanteId).nomeCurto}`).join('\n  '));
const d = meus().filter((p) => !p.jogada).map((p) => p.dia).sort((a, b) => a - b); console.log('menor intervalo entre jogos:', Math.min(...d.slice(1).map((x, i) => x - d[i])), 'dias');
console.log('ligas de fora:', ['arg-1', 'eng-1'].map((k) => { const t = j.tabela(k); return `${k} ${t.slice(0, 3).map((l) => `${j.clube(l.clubeId).nomeCurto} ${l.pontos}`).join(', ')} (${t[0].jogos} jogos)`; }).join(' | '));
const ate = e.dia + dias, t1 = Date.now(); let passos = 0; while (e.dia < ate && Date.now() - t1 < 85000) { const p = j.continuar(); passos++; if (p.tipo === 'jogo') j.jogarDia(); else if (p.tipo === 'fechamento') j.fechamento.avancar(24, true); }
if (dias) { console.log(`andou até ${formatarData(e.dia)} em ${((Date.now() - t1) / 1000).toFixed(0)} s (${passos} passos)`); for (const p of meus().filter((x) => x.jogada && /^(lib|sul)/.test(x.competicaoId))) console.log(' ', formatarData(p.dia), p.competicaoId, p.fase ?? '', j.clube(p.mandanteId).nomeCurto, p.placar!.join(' x '), j.clube(p.visitanteId).nomeCurto); const c = e.copas?.lib; console.log('campeão continental:', c?.campeao ? j.clube(c.campeao).nomeCurto : `ainda na fase ${c?.faseAtual ?? 'de grupos'}`, '| temporada', e.temporada); }

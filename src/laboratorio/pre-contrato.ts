/** Pré-contrato do começo ao fim: assina em julho com jogadores de vários clubes, joga até a virada e confere quem chegou, com que contrato e de onde. Uso: npx tsx src/laboratorio/pre-contrato.ts [semente] [brasil|mundo] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import { partes } from '../nucleo/tempo/datas';
import { lerPacote } from './pacote';

const S = Number(process.argv[2] ?? 5), pacote = lerPacote(); if ((process.argv[3] ?? 'brasil') === 'brasil') pacote.competicoes = pacote.competicoes.filter((c) => (c.pais ?? 'BRA') === 'BRA' || c.id === 'arg-1');
const jogo = Jogo.novo(pacote, S, 'Lab', JSON.parse(fs.readFileSync('dados/modos.json', 'utf8')).find((m: { id: string }) => m.id === 'equilibrado')), e = jogo.estado, id = jogo.ligas().find((c) => c.id === 'nac-a')!.clubes[9]; jogo.escolherClube(id);
const passo = () => { const p = jogo.continuar(); if (p.tipo === 'jogo') jogo.jogarDia(); else if (p.tipo === 'fechamento') jogo.fechamento.avancar(24, true); if (!e.gestor.clubeId) jogo.escolherClube(id); };
const cedo = Object.values(e.jogadores).find((j) => j.clubeId && j.clubeId !== id && j.contrato?.fim === e.temporada)!; console.log('em janeiro dá para assinar?', jogo.pre.livreParaAssinar(cedo));
while (partes(e.dia).mes < 7 && e.temporada === 2027) passo();
const meu = jogo.clube(id); meu.financas.limiteFolha *= 2; meu.financas.saldo += 50e6; const feitos: { id: string; de: string; geral: number; anos: number }[] = [], media = overall(jogo.elenco(id)[8]);
for (const j of Object.values(e.jogadores)) { if (feitos.length >= 8) break; if (!jogo.pre.livreParaAssinar(j) || j.clubeId === id || feitos.some((x) => x.de === j.clubeId) || overall(j) > media || overall(j) < media - 14) continue; const p = jogo.mercado.pedida(j, 'titular'), anos = 3, r = jogo.pre.assinar(j.id, p.salario * 1.15, anos, 'titular', p.luvas); if (r.ok) feitos.push({ id: j.id, de: j.clubeId!, geral: overall(j), anos }); }
console.log(`${partes(e.dia).dia}/${partes(e.dia).mes}/${e.temporada}: assinei ${feitos.length}; nos registros, ${jogo.pre.meus().length}; já no elenco: ${feitos.filter((x) => e.jogadores[x.id].clubeId === id).length}`);
const antes = jogo.elenco(id).length; while (e.temporada === 2027) passo();
for (const x of feitos) { const j = e.jogadores[x.id]; console.log(`  ${j ? j.apelido : 'aposentado'} de ${jogo.clube(x.de).nomeCurto} → ${j?.clubeId ? jogo.clube(j.clubeId).nomeCurto : '-'} ${j?.clubeId === id ? `CHEGOU, contrato até ${j.contrato?.fim} (esperado ${2028 + x.anos - 1}), promessa ${j.promessa?.papel}` : 'NÃO CHEGOU'}`); }
console.log(`${partes(e.dia).dia}/${partes(e.dia).mes}/${e.temporada} | chegaram ${feitos.filter((x) => e.jogadores[x.id]?.clubeId === id).length} de ${feitos.length} | elenco ${antes} → ${jogo.elenco(id).length} | recado: ${e.caixa.find((m) => /se apresent/.test(m.titulo))?.titulo ?? 'nenhum'}`);

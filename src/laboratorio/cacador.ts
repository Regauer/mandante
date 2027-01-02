/** Fiscal: joga uma carreira (cópia) e desconfia de tudo. Uso: npx tsx src/laboratorio/cacador.ts <carreira.json|novo> [dias=420] [semente] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { ilustrar } from '../aplicacao/ilustracao';
import { PISO_GERAL } from '../nucleo/entidades/escala';
import { overall } from '../nucleo/entidades/overall';
import { lerPacote } from './pacote';
const arq = process.argv[2] ?? 'novo', DIAS = Number(process.argv[3] ?? 420), pacote = lerPacote(), modo = JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[2];
const j = arq === 'novo' ? Jogo.novo(pacote, Number(process.argv[4] ?? 5), 'Lab', modo) : Jogo.carregar(fs.readFileSync(arq, 'utf8'), pacote, modo), e = j.estado; if (!e.gestor.clubeId) j.escolherClube(j.ligas().find((c) => c.id === 'nac-b')!.clubes[6]);
const A = new Map<string, { n: number; ex: string[] }>(), diz = (k: string, x: string) => { const a = A.get(k) ?? A.set(k, { n: 0, ex: [] }).get(k)!; a.n++; if (a.ex.length < 4 && !a.ex.includes(x)) a.ex.push(x); }, data = (d: number) => new Date(d * 864e5).toISOString().slice(0, 10);
const arqs = new Map<string, boolean>(), existe = (p?: string) => { if (!p || /^(data|blob|http)/.test(p)) return true; const c = `dados/universos/${p}`; if (!arqs.has(c)) arqs.set(c, fs.existsSync(c)); return arqs.get(c)!; };
const vistos = new Set<string>(), por = new Map<string, string>();
function textos() {
  for (const m of e.caixa) { if (vistos.has(m.id)) continue; vistos.add(m.id); const t = `${m.titulo}\n${m.texto}`, r = `${data(m.dia)} [${m.tipo}] ${m.titulo} :: ${m.texto.slice(0, 130).replace(/\n/g, ' / ')}`;
    for (const [k, x] of [['undefined/NaN/null', /undefined|NaN|\bnull\b|\[object|Infinity/], ['chave de modelo', /\$\{|\{\w+\}/], ['contração errada', /\b(de o|de a|de os|de as|em o|em a|em os|por o|por a|a o|a os)\b (?=[A-ZÁÉÍÓÚ])/], ['plural errado', /\b1 (jogos|gols|dias|meses|anos|vitórias|pontos|convocados|partidas|semanas|jogadores)\b/], ['espaço ou ponto dobrado', / {2,}|\.\.(?!\.)|,,| ,| \.(?!\d)|\?\./], ['R$ 0 ou negativo', /R\$ (0(?![,.\d])|-)/], ['código interno', /\b(nac-[a-z]|copa-br|sel:|sel-|reg-|est-[a-z]{2}|c\d{2,}|j\d{3,})\b/], ['decimal comprido', /\d[.,]\d{4,}/], ['travessão', /—/], ['vazio', /^\s*\n|\n\s*$/]] as [string, RegExp][]) if (x.test(t)) diz(`texto: ${k}`, r);
    const i = ilustrar(j, m); if (i.jogador && !m.sobreId && !t.includes(i.jogador.apelido) && !t.includes(i.jogador.nome) && !m.remetente?.jogadorId && !m.acao) diz('recado mostra a foto de quem não é citado', `${r} -> ${i.jogador.nome}`);
    const k = `${m.dia}|${m.titulo}|${m.texto}`; if (por.has(k)) diz('recado repetido no mesmo dia', r); por.set(k, m.id); }
}
let diaAnt = e.dia; const recadosPorDia = new Map<number, number>();
function mundo() {
  const g = e.gestor.clubeId;
  for (const c of Object.values(e.clubes)) { const n = c.nomeCurto, l = j.elenco(c.id); for (const [k, v] of Object.entries(c.financas)) if (typeof v === 'number' && !Number.isFinite(v)) diz('dinheiro não é número', `${n} ${k}`); if (l.length < 16) diz('elenco com menos de 16', `${data(e.dia)} ${n} (${c.divisaoId}) ${l.length}`); if (l.length > 45) diz('elenco com mais de 45', `${data(e.dia)} ${n} ${l.length}`); if (l.length && !l.some((x) => x.posicao === 'GOL')) diz('sem goleiro', `${data(e.dia)} ${n}`); if (!existe(c.escudo)) diz('escudo que não existe', `${n} ${c.escudo}`);  }
  for (const x of Object.values(e.jogadores)) { const o = overall(x), q = `${x.nome} (${x.posicao}, ${j.idade(x)}) GER ${o.toFixed(1)}`; if (!(o >= PISO_GERAL - 0.6 && o <= 99)) diz('GER fora da escala', q); if (x.ocultos.potencial < o - 6) diz('teto bem abaixo do GER', `${q} teto ${x.ocultos.potencial.toFixed(1)}`); if (Object.values(x.atr).some((v) => !(v >= 1 && v <= 99))) diz('atributo fora de 1 a 99', q); if (x.clubeId && !e.clubes[x.clubeId]) diz('jogador em clube que não existe', q); if (x.clubeId && !x.contrato) diz('no clube sem contrato', q); if (x.contrato && x.contrato.fim < e.temporada && x.clubeId) diz('contrato vencido e continua no clube', `${q} ${x.contrato.fim} ${e.clubes[x.clubeId]?.nomeCurto}`); if (x.contrato && !(x.contrato.salario > 0)) diz('salário zero ou inválido', q); const i = j.idade(x); if (i < 15 || i > 44) diz('idade estranha', q); const v = j.mercado.valor(x); if (!(v >= 0) || !Number.isFinite(v)) diz('valor inválido', q); if (i <= 18 && o < 58 && v > 3e6) diz('garoto de GER baixo caro', `${q} R$ ${(v / 1e6).toFixed(1)} mi`); if (!existe(x.foto)) diz('foto que não existe', `${q} ${x.foto}`); if (x.condicao < 0 || x.condicao > 100) diz('fôlego fora de 0 a 100', q); }
  const dia = new Map<string, number[]>(); for (const p of e.partidas) for (const c of [p.mandanteId, p.visitanteId]) (dia.get(c) ?? dia.set(c, []).get(c)!).push(p.dia); for (const [c, d] of dia) { d.sort((a, b) => a - b); for (let i = 1; i < d.length; i++) if (d[i] - d[i - 1] < 3 && d[i] > e.dia) diz(c === g ? 'SEU TIME com menos de 3 dias' : 'outro time com menos de 3 dias', `${e.clubes[c]?.nomeCurto} ${data(d[i - 1])} ${data(d[i])}`); }
  for (const p of e.partidas) { if (!p.jogada && p.dia < e.dia) diz('jogo que passou sem ser jogado', `${data(p.dia)} ${p.competicaoId}`); if (p.jogada && p.gols && p.placar && p.gols.length !== p.placar[0] + p.placar[1]) diz('gols não batem com o placar', `${data(p.dia)} ${p.placar} ${p.gols.length}`); }
  for (const c of Object.values(e.competicoes)) if (new Set(c.clubes).size !== c.clubes.length) diz('clube repetido na competição', c.nome);
}
const tam = new Map(Object.values(e.competicoes).filter((c) => c.nivel < 5 && !c.estadual).map((c) => [c.id, c.clubes.length])); let ano = e.temporada;
const fim = e.dia + DIAS, limite = Date.now() + Number(process.env.LIMITE ?? 200) * 1000; let passos = 0, maior = 0; textos(); mundo();
while (e.dia < fim && passos++ < 3000 && Date.now() < limite) {
  const t0 = performance.now(), p = j.continuar(); if (p.tipo === 'jogo') { const q = p.partida; if (q.mandanteId.startsWith('sel:')) { j.selecoes.jogarHoje(); continue; } const g = e.gestor.clubeId!, antes = new Map(j.elenco(g).map((x) => [x.id, { les: x.lesaoDias, sus: (x as unknown as { suspenso?: number }).suspenso ?? 0 }])); j.jogarDia(); const esc = q.escalacoes?.[q.mandanteId === g ? 0 : 1] ?? []; for (const id of esc) if ((antes.get(id)?.les ?? 0) > 0) diz('machucado começou jogando', `${data(q.dia)} ${e.jogadores[id]?.nome}`); } else if (p.tipo === 'fechamento') j.fechamento.avancar(24, true); else if (p.tipo === 'desempregado') j.escolherClube(e.gestor.ofertas[0]);
  maior = Math.max(maior, performance.now() - t0); textos(); recadosPorDia.set(e.dia, e.caixa.filter((m) => m.dia === e.dia).length);
  if (e.dia - diaAnt >= 21) { diaAnt = e.dia; mundo(); }
  if (e.temporada !== ano) { ano = e.temporada; for (const c of Object.values(e.competicoes)) if (tam.has(c.id) && tam.get(c.id) !== c.clubes.length) diz('liga mudou de tamanho', `${c.nome} ${tam.get(c.id)} -> ${c.clubes.length}`); mundo(); }
}
let lotado = ''; mundo(); const cheios = [...recadosPorDia].filter(([, n]) => n > 8); if (cheios.length) { const [d] = [...cheios].sort((a, b) => b[1] - a[1])[0]; lotado = `\ndia mais cheio, ${data(d)}:\n   ${e.caixa.filter((m) => m.dia === d).map((m) => `[${m.tipo}] ${m.titulo}`).join('\n   ')}`; }
if (cheios.length) diz('dia com mais de 8 recados', cheios.slice(0, 4).map(([d, n]) => `${data(d)}: ${n}`).join(', '));
console.log(`${arq.split(/[\\/]/).pop()}: até ${data(e.dia)}, ${passos} passos, ${vistos.size} recados, passo mais demorado ${maior.toFixed(0)} ms, demitido ${!e.gestor.clubeId}`);
for (const [k, a] of [...A].sort((x, y) => x[0].localeCompare(y[0]))) console.log(`\n${k}: ${a.n}\n   ${a.ex.join('\n   ')}`);
console.log(lotado);

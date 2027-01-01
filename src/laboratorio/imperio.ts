/** A carreira longa perde a graça? Joga vários anos num clube grande do jeito de quem quer dominar: treino sempre cheio, CT crescendo, titulares renovados e nenhum craque vendido. Mostra, por ano, o seu time contra os rivais. Uso: npx tsx src/laboratorio/imperio.ts [anos=8] [clube=Horizonte] [semente=5] [modo=equilibrado] */
import fs from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import { lerPacote } from './pacote';

const N = Number(process.argv[2] ?? 8), modos = JSON.parse(fs.readFileSync('dados/modos.json', 'utf8')), arq = process.argv[3]?.endsWith('.json') ? process.argv[3] : null, jogo = arq ? Jogo.carregar(fs.readFileSync(arq, 'utf8'), lerPacote(), modos[2]) : Jogo.novo(lerPacote(), Number(process.argv[4] ?? 5), 'Lab', modos.find((m: { id: string }) => m.id === (process.argv[5] ?? 'equilibrado'))), e = jogo.estado;
const meu = arq ? jogo.clubeDoGestor()! : Object.values(e.clubes).find((c) => c.nomeCurto === (process.argv[3] ?? 'Horizonte'))!; if (!arq) { jogo.escolherClube(meu.id); meu.nivelTreino = 95; meu.vagasTreino = 5; }
const onze = (id: string) => { const l = jogo.elenco(id).map((j) => overall(j)).sort((a, b) => b - a).slice(0, 11); return l.reduce((a, b) => a + b, 0) / l.length; };
const cuidar = () => {
  const l = [...jogo.elenco(meu.id)].filter((j) => !j.emprestimo).sort((a, b) => overall(b) - overall(a));
  for (const j of l.slice(0, 22)) if (!j.aprendizado) { const r = jogo.treino.reforco(j); if (!r.motivo) jogo.treino.comecar(j.id, { foco: 'posicao' }); }
  for (const j of l.slice(0, 20)) if (j.contrato && j.contrato.fim <= e.temporada) jogo.renovar(j.id, jogo.demandaRenovacao(j), 3);
  for (const p of [...(e.propostas ?? [])]) { const j = e.jogadores[p.jogadorId]; if (j && l.indexOf(j) > 18) jogo.mercado.aceitarProposta(p.id); else jogo.mercado.recusarProposta(p.id); }
  for (const m of e.caixa) if (m.acao?.tipo === 'evento' && !m.resolvida) jogo.vivencia.responder(m.id, 0);
};
const t0 = Date.now(), alvo = e.temporada + N; let n = 0; console.log('ano   meu onze  top3 da liga  melhor do mundo  95+ (meus)  aprov. liga  gols pró-contra  títulos  caixa  saíram');
while (e.temporada < alvo && n++ < 60000) {
  const p = jogo.continuar(); if (p.tipo === 'jogo') jogo.jogarDia(); else if (p.tipo === 'desempregado') { console.log('demitido', e.temporada); break; }
  e.gestor.confianca = 90; if (n % 6 === 0) cuidar();
  if (p.tipo === 'fimTemporada') { meu.nivelTreino = 95;
    const comp = e.competicoes[meu.divisaoId], t = jogo.tabela(comp.id), i = t.findIndex((x) => x.clubeId === meu.id), x = t[i], top = comp.clubes.filter((c) => c !== meu.id).map(onze).sort((a, b) => b - a).slice(0, 3), mundo = Math.max(...Object.keys(e.clubes).filter((c) => c !== meu.id).map(onze)), todos = Object.values(e.jogadores).filter((j) => overall(j) >= 94.5);
    console.log(e.temporada, onze(meu.id).toFixed(1).padStart(8), (top.reduce((a, b) => a + b, 0) / 3).toFixed(1).padStart(10), mundo.toFixed(1).padStart(14), `${todos.length} (${todos.filter((j) => j.clubeId === meu.id).length})`.padStart(12), `${Math.round((x.pontos / (x.jogos * 3)) * 100)}% (${i + 1}º)`.padStart(12), `${x.golsPro}-${x.golsContra}`.padStart(12), String(e.gestor.titulos.filter((q) => q.temporada === e.temporada).length).padStart(8), (meu.financas.saldo / 1e6).toFixed(0).padStart(8), (e.transferencias ?? []).filter((q) => q.deId === meu.id && q.geral >= 80 && q.dia > e.dia - 330).length, `${((Date.now() - t0) / 1000).toFixed(0)} s`); }
}

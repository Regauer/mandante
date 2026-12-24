/**
 * Laboratório de carreira: joga como um gestor automático (compra, vende, responde e-mails)
 * e confere invariantes a cada dia. Serve para caçar bugs sem interface.
 * Uso: npm run lab:carreira -- [temporadas] [semente] [sigla-do-clube] [modo]
 */
import { Jogo } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import { lerPacote } from './pacote';
import modosJson from '../../dados/modos.json';
import type { ModoJogo } from '../nucleo/entidades/modo';

const n = Number(process.argv[2] ?? 1);
const semente = Number(process.argv[3] ?? 7);
const sigla = process.argv[4];
const modo = (modosJson as ModoJogo[]).find((m) => m.id === (process.argv[5] ?? 'equilibrado'))!;
const jogo = Jogo.novo(lerPacote(), semente, 'Lab', modo);

const clube =
  Object.values(jogo.estado.clubes).find((c) => c.sigla === sigla) ??
  jogo.clube(jogo.estado.competicoes['nac-a'].clubes[5]);
jogo.escolherClube(clube.id);

const problemas: string[] = [];
const conta = {
  compras: 0,
  tentativas: 0,
  vendas: 0,
  recusadas: 0,
  propostas: 0,
  mensagens: 0,
  jogos: 0,
};

function checar(rotulo: string) {
  const e = jogo.estado;

  for (const j of Object.values(e.jogadores)) {
    if (j.clubeId && !e.clubes[j.clubeId])
      problemas.push(`${rotulo}: ${j.nome} em clube inexistente`);
    if (j.clubeId && !j.contrato) problemas.push(`${rotulo}: ${j.nome} com clube e sem contrato`);
    for (const [k, v] of Object.entries(j.atr)) {
      if (!Number.isFinite(v)) problemas.push(`${rotulo}: ${j.nome} atributo ${k}=${v}`);
    }
  }

  for (const c of Object.values(e.clubes)) {
    if (!Number.isFinite(c.financas.saldo)) problemas.push(`${rotulo}: saldo inválido ${c.nome}`);
    const n = jogo.elenco(c.id).length;
    if (n < 14) problemas.push(`${rotulo}: ${c.nomeCurto} com ${n} jogadores`);
  }
}

const t0 = performance.now();
const alvo = jogo.estado.temporada + n;
let guarda = 0;

while (jogo.estado.temporada < alvo && guarda++ < 200000) {
  const p = jogo.continuar();

  if (p.tipo === 'jogo') {
    jogo.jogarDia();
    conta.jogos++;
  } else if (p.tipo === 'mensagem') {
    conta.mensagens += p.mensagens.length;
  } else if (p.tipo === 'desempregado') {
    console.log('Demitido em', jogo.estado.dia, 'ofertas', jogo.estado.gestor.ofertas);
    if (!jogo.estado.gestor.ofertas.length) break;
    jogo.escolherClube(jogo.estado.gestor.ofertas[0]);
  } else if (p.tipo === 'falencia') {
    console.log('Falência:', p.motivo);
    break;
  }

  // Gestor automático: responde propostas e tenta uma compra por semana na janela
  for (const pr of [...(jogo.estado.propostas ?? [])]) {
    conta.propostas++;
    if (jogo.rng.chance(0.5)) {
      if (jogo.mercado.aceitarProposta(pr.id).ok) conta.vendas++;
    } else {
      jogo.mercado.contrapropor(pr.id, pr.valor * 1.2);
      conta.recusadas++;
    }
  }
  const meu = jogo.clubeDoGestor();

  if (meu && jogo.mercado.janelaAtual() && jogo.estado.dia % 9 === 0) {
    const alvos = Object.values(jogo.estado.jogadores).filter(
      (j) =>
        j.clubeId &&
        j.clubeId !== meu.id &&
        overall(j) > jogo.forcaElenco(meu.id) &&
        overall(j) < jogo.forcaElenco(meu.id) + 6,
    );
    const j = alvos[Math.floor(jogo.rng.next() * alvos.length)];
    if (j) {
      conta.tentativas++;
      const r = jogo.mercado.proporCompra(j.id, jogo.mercado.valorVisto(j) * 1.3);
      const valor = r.resposta?.tipo === 'contraproposta' ? r.resposta.valor : 0;
      if (valor) jogo.mercado.proporCompra(j.id, valor);
      if (jogo.mercado.acordo(j.id)) {
        const f = jogo.mercado.fecharCompra(j.id, jogo.mercado.salarioPedido(j), 3);
        if (f.ok) conta.compras++;
      }
    }
  }
  if (guarda % 50 === 0) checar(`dia ${jogo.estado.dia}`);
}
checar('fim');
const trans = jogo.estado.transferencias ?? [];

console.log(
  `\nCarreira de laboratório: ${n} temporada(s), ${clube.nomeCurto}, modo ${modo.nome} — ${(
    (performance.now() - t0) /
    1000
  ).toFixed(1)} s`,
);
console.log(conta);
console.log(`Transferências no mundo: ${trans.length}. Maiores:`);

for (const t of [...trans].sort((a, b) => b.valor - a.valor).slice(0, 8)) {
  console.log(
    `  ${t.nome} (${t.posicao} ${t.geral}) ${t.deId ? jogo.clube(t.deId).nomeCurto : 'livre'} → ${
      jogo.clube(t.paraId).nomeCurto
    }: R$ ${(t.valor / 1e6).toFixed(1)} mi`,
  );
}
const meu = jogo.clubeDoGestor();

if (meu) {
  console.log(
    `Gestor: ${meu.nomeCurto}, saldo R$ ${(meu.financas.saldo / 1e6).toFixed(1)} mi, confiança ${jogo.estado.gestor.confianca.toFixed(
      0,
    )}`,
  );
}

console.log(
  problemas.length
    ? `\nPROBLEMAS (${problemas.length}):\n${[...new Set(problemas)].slice(0, 30).join('\n')}`
    : '\nNenhum problema de integridade encontrado.',
);

for (const h of jogo.estado.historico) {
  console.log(
    `Temporada ${h.temporada}: campeões`,
    Object.entries(h.campeoes)
      .map(([c, id]) => `${jogo.copas.nome(c)}: ${jogo.clube(id).nomeCurto}`)
      .join(' · '),
  );
}

console.log(
  'Títulos do gestor:',
  jogo.estado.gestor.titulos
    .map((t) => `${t.temporada} ${jogo.copas.nome(t.competicaoId)}`)
    .join(', ') || 'nenhum',
);
const pedidos = jogo.estado.pedidos ?? [];

console.log(
  `Pedidos da diretoria: ${pedidos.length} (cumpridos ${pedidos.filter((p) => p.status === 'cumprido').length}, falhos ${
    pedidos.filter((p) => p.status === 'falhou').length
  })`,
  pedidos.map((p) => p.modeloId).join(', '),
);
console.log('Conquistas:', (jogo.estado.gestor.conquistas ?? []).map((c) => c.id).join(', '));
console.log(
  'Recordes:',
  Object.values(jogo.estado.gestor.recordes ?? {})
    .map((r) => r!.texto)
    .join(' | '),
);
const ult = jogo.estado.historico[jogo.estado.historico.length - 1];

if (ult?.premios) {
  console.log(
    'Prêmios Série A:',
    JSON.stringify(
      Object.fromEntries(
        Object.entries(ult.premios['nac-a'] ?? {})
          .filter(([k]) => k !== 'selecao')
          .map(([k, v]) => [k, (v as { nome: string }).nome]),
      ),
    ),
  );
}
const imp = jogo.estado.caixa.filter((m) => m.tipo === 'imprensa');
console.log(
  'Imprensa na caixa:',
  imp.length,
  '· exemplos:',
  imp
    .slice(-4)
    .map((m) => m.titulo)
    .join(' | '),
);

{
  let erros = 0;

  for (const c of Object.values(jogo.estado.clubes)) {
    const a = jogo
      .elenco(c.id)
      .map((j) => j.id)
      .sort()
      .join();
    const b = Object.values(jogo.estado.jogadores)
      .filter((j) => j.clubeId === c.id)
      .map((j) => j.id)
      .sort()
      .join();
    if (a !== b) erros++;
  }
  console.log('Índice de elencos:', erros ? `${erros} clubes divergentes!` : 'consistente');
  const c3 = jogo.estado.competicoes['nac-c'];

  if (c3) {
    console.log(
      'Série C:',
      c3.clubes.length,
      'clubes · campeão',
      jogo.estado.historico.at(-1)?.campeoes['nac-c']
        ? jogo.clube(jogo.estado.historico.at(-1)!.campeoes['nac-c']).nomeCurto
        : '-',
    );
  }
}

{
  const h = jogo.estado.historico.at(-1)!;
  const nm = (id?: string) => (id ? jogo.clube(id).nomeCurto : '-');

  console.log(
    'Série D campeão:',
    nm(h.campeoes['serie-d']),
    '· acessos totais:',
    h.acessos.map(nm).join(', '),
  );
  const tam = Object.values(jogo.estado.competicoes)
    .map((c) => `${c.id}:${c.clubes.length}`)
    .join(' ');
  console.log('Tamanhos agora:', tam);
  console.log('Jogadores no mundo:', Object.keys(jogo.estado.jogadores).length);
}

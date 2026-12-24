/**
 * Laboratório de longo prazo (cap. 29): joga várias temporadas sem interface e mostra os indicadores de saúde.
 * Uso: npm run lab:temporadas -- [temporadas] [semente]
 */
import { Jogo } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import ficticio from '../../dados/universos/ficticio/universo.json';
import { lerPacote } from './pacote';
import modosJson from '../../dados/modos.json';
import type { ModoJogo } from '../nucleo/entidades/modo';

// npm run lab:temporadas -- <n> <semente> [ficticio|completo] [realista|equilibrado|dinamico]
const pacote =
  process.argv[4] === 'ficticio' || !process.argv[4]
    ? (ficticio as unknown as PacoteUniverso)
    : lerPacote();

export function jogarTemporadas(jogo: Jogo, n: number, aoFim?: (jogo: Jogo) => void) {
  const alvo = jogo.estado.temporada + n;
  let seguranca = 0;

  while (jogo.estado.temporada < alvo && seguranca++ < 100000) {
    const parada = jogo.continuar();
    if (parada.tipo === 'jogo') {
      jogo.jogarDia();
    } else if (parada.tipo === 'desempregado') {
      if (jogo.estado.calendario.temporadaEncerrada) aoFim?.(jogo);
      jogo.escolherClube(jogo.estado.gestor.ofertas[0]);
    } else if (parada.tipo === 'fimTemporada') aoFim?.(jogo);
  }
}

function principal() {
  const n = Number(process.argv[2] ?? 10);
  const semente = Number(process.argv[3] ?? 2027);
  const t0 = performance.now();

  const modo = {
    ...(modosJson as ModoJogo[]).find((m) => m.id === (process.argv[5] ?? 'equilibrado'))!,
    ...(process.env.SEM_POT ? { potencialDinamico: false } : {}),
  };
  const jogo = Jogo.novo(pacote, semente, 'Laboratório', modo);
  const meu = jogo.estado.competicoes['nac-b'].clubes[5];
  jogo.escolherClube(meu);
  console.log(
    `\nLaboratório de temporadas — ${n} temporadas, semente ${semente}, modo ${modo.nome}\n`,
  );

  console.log(
    'Temp | Campeão A            | Campeão B            | Gols/j | Jogad. | Ovr méd | 70+ | Idade | Saldo méd A | Saldo méd B | Endiv. | Gestor',
  );
  let tAnterior = performance.now();

  jogarTemporadas(jogo, n, (j) => {
    const e = j.estado;
    const res = e.historico[e.historico.length - 1];
    const jogos = e.partidas.filter((p) => p.jogada);
    const gols = jogos.reduce((s, p) => s + p.placar![0] + p.placar![1], 0) / jogos.length;
    const comClube = Object.values(e.jogadores).filter((x) => x.clubeId);
    const ovrs = comClube.map((x) => overall(x));
    const media = ovrs.reduce((a, b) => a + b, 0) / ovrs.length;
    const craques = ovrs.filter((o) => o >= 70).length;
    const idade = comClube.reduce((s, x) => s + j.idade(x), 0) / comClube.length;
    const saldo = (div: string) => {
      const cs = e.competicoes[div].clubes.map((id) => e.clubes[id].financas.saldo);
      return cs.reduce((a, b) => a + b, 0) / cs.length / 1e6;
    };
    const endiv =
      Object.values(e.clubes).filter((c) => c.financas.saldo < 0).length /
      Object.keys(e.clubes).length;
    const g = e.gestor;
    const h = g.historico[g.historico.length - 1];
    const dt = performance.now() - tAnterior;
    tAnterior = performance.now();
    console.log(
      `${res.temporada} | ${e.clubes[res.campeoes['nac-a']].nome.slice(0, 20).padEnd(20)} | ${e.clubes[
        res.campeoes['nac-b']
      ].nome
        .slice(0, 20)
        .padEnd(
          20,
        )} | ${gols.toFixed(2).padStart(6)} | ${String(comClube.length).padStart(6)} | ${media
        .toFixed(1)
        .padStart(7)} | ${String(craques).padStart(3)} | ${idade.toFixed(1).padStart(5)} | ${saldo(
        'nac-a',
      )
        .toFixed(1)
        .padStart(
          11,
        )} | ${saldo('nac-b').toFixed(1).padStart(11)} | ${(endiv * 100).toFixed(0).padStart(5)}% | ${
        h ? `${h.posicao}º (obj ${h.objetivo}) conf ${Math.round(g.confianca)}` : 'desempregado'
      }  [${(dt / 1000).toFixed(1)}s]`,
    );
  });
  const campeoes = new Set(jogo.estado.historico.map((h) => h.campeoes['nac-a']));

  console.log(
    `\nCampeões diferentes na Série A: ${campeoes.size} em ${jogo.estado.historico.length} temporadas.`,
  );

  console.log(
    `Aposentados: ${jogo.estado.aposentados.length}. Tamanho do save: ${(
      jogo.serializar().length /
      1024 /
      1024
    ).toFixed(1)} MB. Tempo total: ${((performance.now() - t0) / 1000).toFixed(1)} s.`,
  );
}

if (process.argv[1]?.includes('temporadas')) principal();

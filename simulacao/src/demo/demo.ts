/** Mandante. © 2026 Nícolas Regauer de Souza.
 * Demonstração da simulação: dois times gerados na hora, o motor decide os lances e a cena move os 22 jogadores. */
import { PartidaViva } from '../aplicacao/partida-viva';
import { Cena, type Lado } from '../interface/partida/cena';
import { Condutor } from '../interface/partida/condutor';
import { Pintor, uniformes } from '../interface/partida/desenho';
import { narrar } from '../interface/partida/narracao';
import { criarRng } from '../nucleo/aleatoriedade/rng';
import type { Competicao, EventoPartida, FormacaoId, Tatica } from '../nucleo/entidades/tipos';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { gerarClube, gerarElenco } from '../nucleo/gerador/universo';
import { escalar } from '../nucleo/tatica/escalacao';
import { FORMACOES, NOMES_TATICA, taticaPadrao, vagasDaTatica } from '../nucleo/tatica/formacoes';
import pacoteJson from '../../dados/universos/ficticio/universo.json';

const pacote = pacoteJson as unknown as PacoteUniverso;
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const CORES: [string, string][] = [
  ['#1f6feb', '#ffffff'],
  ['#e5484d', '#ffffff'],
  ['#0f9d58', '#ffffff'],
  ['#f2c230', '#1b1b1b'],
  ['#7a3ff2', '#ffffff'],
  ['#ffffff', '#111111'],
];
const estado = {
  velocidade: 1,
  linhas: true,
  pausado: false,
  taticas: [taticaPadrao(), taticaPadrao()] as [Tatica, Tatica],
};
let semente = Number(new URLSearchParams(location.search).get('semente')) || 7;
let parar = () => {};

/** Um clube inventado com elenco completo. A mesma semente gera sempre o mesmo time. */
function criarTime(numero: number, forca: number) {
  let proximo = 0;
  const contexto = {
    rng: criarRng(numero),
    pacote,
    novoId: (p: string) => `${p}${numero}-${++proximo}`,
    temporada: 2027,
  };
  const liga = { ...pacote.competicoes[0], clubes: [] } as unknown as Competicao;
  const clube = gerarClube(contexto, liga, pacote.cidades[numero % pacote.cidades.length], forca);
  return { clube, elenco: gerarElenco(contexto, clube) };
}

function novaPartida() {
  parar();
  const times = [criarTime(semente * 2 + 1, 74), criarTime(semente * 2 + 2, 74)];
  times[0].clube.cores = CORES[semente % CORES.length];
  times[1].clube.cores = CORES[(semente + 2) % CORES.length];
  const entrada = (lado: Lado) => {
    const escalado = escalar(times[lado].elenco, estado.taticas[lado], 9);
    return {
      clubeId: times[lado].clube.id,
      tatica: estado.taticas[lado],
      titulares: escalado.titulares,
      banco: escalado.banco,
    };
  };
  const partida = new PartidaViva(
    times[0].clube,
    times[1].clube,
    'Demonstração',
    [entrada(0), entrada(1)],
    semente,
    null,
  );
  const cena = new Cena(
    ([0, 1] as const).map((lado) => {
      const vagas = vagasDaTatica(estado.taticas[lado]);
      const jogadores = partida.inicial[lado].map((x) => ({
        jogador: x.jogador,
        vaga: vagas[x.vaga],
        i: x.vaga,
      }));
      return { clube: partida.clube(lado), jogadores, tatica: () => estado.taticas[lado] };
    }),
  );
  const pintor = new Pintor(
    el<HTMLCanvasElement>('campo'),
    uniformes(times[0].clube.cores, times[1].clube.cores),
    [...times[0].clube.cores, ...times[1].clube.cores],
  );
  const placar = [0, 0];
  let lances = 0,
    acabou = false,
    quadro = 0,
    antes = performance.now();
  el('casa').textContent = times[0].clube.nomeCurto;
  el('fora').textContent = times[1].clube.nomeCurto;
  el('lances').replaceChildren();

  const registrar = (evento: EventoPartida) => {
    if (evento.tipo === 'gol') placar[evento.lado]++;
    if (evento.tipo === 'fim') acabou = true;
    el('placar').textContent = `${placar[0]} a ${placar[1]}`;
    const texto = narrar(
      partida.jogador,
      evento,
      lances++,
      (lado) => partida.clube(lado).nomeCurto,
    );
    if (!texto || ['passe', 'conducao', 'drible', 'passeErrado', 'desarme'].includes(evento.tipo))
      return;
    const item = document.createElement('li');
    item.textContent = `${evento.min}' ${texto}`;
    item.className = evento.tipo;
    el('lances').prepend(item);
  };
  const importantes = ['gol', 'penalti', 'vermelho', 'intervalo', 'fim', 'inicio'];
  const condutor = new Condutor(partida, cena, {
    corrido: () => true,
    pulo() {},
    penalti: () => partida.bater({ canto: 'esq', batida: 'colocada' }),
    momento: (evento) => importantes.includes(evento.tipo) || (evento.xg ?? 0) > 0.05,
    registrar,
  });
  cena.aoSom = (som) => {
    if (['gol', 'defesa', 'quase', 'trave'].includes(som)) condutor.confirmar();
  };

  const laco = (agora: number) => {
    const passou = Math.min(0.05, (agora - antes) / 1000);
    antes = agora;
    if (!estado.pausado && !acabou) {
      let falta = passou * estado.velocidade;
      while (falta > 0) {
        const passo = Math.min(1 / 30, falta);
        cena.passo(passo);
        falta -= passo;
      }
      condutor.passo(passou * estado.velocidade);
    }
    pintor.linhas = estado.linhas;
    pintor.desenhar(cena, passou * estado.velocidade);
    const minuto = Math.floor(condutor.relogio / 60),
      segundo = Math.floor(condutor.relogio % 60);
    el('relogio').textContent =
      `${String(minuto).padStart(2, '0')}:${String(segundo).padStart(2, '0')}`;
    quadro = requestAnimationFrame(laco);
  };
  quadro = requestAnimationFrame(laco);
  parar = () => cancelAnimationFrame(quadro);
}

/** Menus de tática: mudam o time no meio do jogo, na cena e no motor. */
function montarMenus() {
  for (const lado of [0, 1] as const) {
    const caixa = el(lado ? 'tatica-fora' : 'tatica-casa');
    const menu = (
      rotulo: string,
      opcoes: [string, string][],
      valor: string,
      mudar: (v: string) => void,
    ) => {
      const nome = document.createElement('label'),
        lista = document.createElement('select');
      for (const [id, texto] of opcoes) lista.add(new Option(texto, id, false, id === valor));
      lista.onchange = () => mudar(lista.value);
      nome.append(rotulo, lista);
      caixa.append(nome);
    };
    const troca = (parte: Partial<Tatica>) =>
      (estado.taticas[lado] = { ...estado.taticas[lado], ...parte });
    menu(
      'Formação',
      Object.keys(FORMACOES).map((f) => [f, f]),
      estado.taticas[lado].formacao,
      (v) => {
        troca({ formacao: v as FormacaoId });
        novaPartida();
      },
    );
    menu('Jogo', Object.entries(NOMES_TATICA.estilo), 'equilibrado', (v) =>
      troca({ estilo: v as Tatica['estilo'] }),
    );
    menu('Pressão', Object.entries(NOMES_TATICA.pressao), 'media', (v) =>
      troca({ pressao: v as Tatica['pressao'] }),
    );
    menu('Linha', Object.entries(NOMES_TATICA.linha), 'media', (v) =>
      troca({ linha: v as Tatica['linha'] }),
    );
  }
}

for (const botao of document.querySelectorAll<HTMLButtonElement>('[data-velocidade]')) {
  botao.onclick = () => {
    estado.velocidade = Number(botao.dataset.velocidade);
    for (const b of document.querySelectorAll('[data-velocidade]'))
      b.setAttribute('aria-pressed', String(b === botao));
  };
}
el('pausa').onclick = () => {
  estado.pausado = !estado.pausado;
  el('pausa').textContent = estado.pausado ? 'Continuar' : 'Pausar';
};
el('linhas').onclick = () => {
  estado.linhas = !estado.linhas;
  el('linhas').setAttribute('aria-pressed', String(estado.linhas));
};
el('outra').onclick = () => {
  semente++;
  novaPartida();
};
montarMenus();
novaPartida();

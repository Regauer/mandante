/** Partida ao vivo: campo em movimento, melhores momentos ou jogo corrido, e o gestor à beira do campo. */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Jogo } from '../../aplicacao/jogo';
import type { PartidaViva } from '../../aplicacao/partida-viva';
import type { EventoPartida, Tatica } from '../../nucleo/entidades/tipos';
import type { EscolhaPenalti, Grito } from '../../nucleo/motor-partidas/motor';
import { NOMES_TATICA, vagasDaTatica } from '../../nucleo/tatica/formacoes';
import { Escudo } from '../componentes';
import { FotoJogador } from '../foto';
import { Cena, type Lado, type Som } from './cena';
import { mudarPrefs as mudar, prefs as prefsAgora, usePrefs } from '../preferencias';
import { coresDeBarra, Pintor, Replay, uniformes } from './desenho';
import { MedidorTatica } from '../medidor-tatica';
import { TROCA_TATICA, type EscolhaTatica } from '../../nucleo/tatica/efeitos';
import { narrar } from './narracao';
import { resumoCondicoes } from '../../aplicacao/condicoes';
import { lerPartida } from '../../aplicacao/leitura-partida';
import { lerCondicoes } from '../../nucleo/motor-partidas/condicoes';
import type { Ordem } from '../../nucleo/entidades/tipos';
import { OrdensJogador } from '../ordens-jogador';
import { toque } from '../sons';
import { SomPartida } from './som';
import { Condutor } from './condutor';
import { Penaltis } from './penaltis';

interface Lance {
  id: number;
  min: string;
  texto: string;
  tipo: string;
  lado: Lado;
}

interface Num {
  chutes: number;
  alvo: number;
  xg: number;
  esc: number;
  faltas: number;
  passes: number;
}
type Pausa = 'usuario' | 'intervalo' | 'penalti' | 'disputa' | 'fim' | null;

/** Velocidades da partida: valem para o relógio e para os jogadores. */
const VELOCIDADES = [1, 2, 4];
const NIVEIS: [string, string][] = [
  ['baixa', 'Baixa'],
  ['media', 'Média'],
  ['alta', 'Alta'],
];

const AJUSTES: [EscolhaTatica, string, [string, string][]][] = [
  ['estilo', 'Modo de jogo', Object.entries(NOMES_TATICA.estilo)],
  [
    'mentalidade',
    'Postura',
    [
      ['defensiva', 'Defensiva'],
      ['equilibrada', 'Normal'],
      ['ofensiva', 'Ofensiva'],
    ],
  ],
  ['pressao', 'Pressão', NIVEIS],
  ['linha', 'Linha', NIVEIS],
  [
    'ritmo',
    'Ritmo',
    [
      ['lento', 'Lento'],
      ['normal', 'Normal'],
      ['rapido', 'Rápido'],
    ],
  ],
];

/** O jeito do adversário em uma linha; muda quando ele reage no meio do jogo. */
const descreverTatica = (t: Tatica) =>
  [
    t.formacao,
    NOMES_TATICA.estilo[t.estilo ?? 'equilibrado'].toLowerCase(),
    `postura ${NOMES_TATICA.mentalidade[t.mentalidade].toLowerCase()}`,
    `pressão ${NOMES_TATICA.pressao[t.pressao].toLowerCase()}`,
    NOMES_TATICA.linha[t.linha].toLowerCase(),
  ].join(', ');

const zero = (): Num => ({ chutes: 0, alvo: 0, xg: 0, esc: 0, faltas: 0, passes: 0 });
const seg = (e: EventoPartida) => (e.min - 1) * 60 + e.seg;

/** Vale parar para mostrar? Chances reais, cartões, lesões, pênaltis e o apito. */
function momento(e: EventoPartida): boolean {
  const k = { grandes: 2.2, normal: 1, todas: 0.25 }[prefsAgora().chances];
  if (['gol', 'penalti', 'vermelho', 'lesao', 'intervalo', 'fim', 'inicio'].includes(e.tipo))
    return true;
  if (e.tipo === 'defesa') return (e.xg ?? 1) >= 0.04 * k;
  if (e.tipo === 'fora') return (e.xg ?? 1) >= 0.056 * k;
  return e.tipo === 'bloqueio' && (e.xg ?? 0) >= 0.1 * k;
}

const NARRA = new Set([
  'inicio',
  'intervalo',
  'fim',
  'gol',
  'defesa',
  'fora',
  'bloqueio',
  'amarelo',
  'vermelho',
  'lesao',
  'substituicao',
  'penalti',
  'escanteio',
]);
const CHUTE = new Set(['gol', 'defesa', 'fora', 'bloqueio']);

export function AoVivo({
  jogo,
  viva,
  aoFim,
}: {
  jogo: Jogo;
  viva: PartidaViva;
  aoFim: () => void;
}) {
  const prefs = usePrefs();
  const [pausa, setPausa] = useState<Pausa>(null);
  const [lances, setLances] = useState<Lance[]>([]);
  const [gol, setGol] = useState<{ lado: Lado; id?: string; assist?: string } | null>(null);
  const [repetindo, setRepetindo] = useState(false);
  const [pulando, setPulando] = useState(false);
  const [aba, setAba] = useState<'lances' | 'time' | 'numeros'>('lances');
  const [sai, setSai] = useState<string | null>(null);

  /** Jogador escolhido em campo ou na lista: abre as ordens dele. */
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const pintorRef = useRef<Pintor | null>(null);

  const escolher = (id: string | null) => {
    setEscolhido(id);
    setSai(null);
    if (id) setAba(meu === null ? 'numeros' : 'time');
  };
  const [recado, setRecado] = useState<string | null>(null);
  const [, pintar] = useReducer((x: number) => x + 1, 0);
  const tela = useRef<HTMLCanvasElement>(null);
  const meu = viva.meuLado;

  // tudo que muda a cada quadro fica fora do React
  const r = useRef({
    t: 0,
    tempo: 1,
    placar: [0, 0] as [number, number],
    num: [zero(), zero()] as [Num, Num],
    ritmo: new Array<number>(20).fill(0),
    ambiente: -999,
    repete: false,
    seq: 0,
    repetido: null as EventoPartida | null,
  });

  // toda partida abre no modo escolhido nas preferências (jogo corrido, de fábrica); trocar aqui vale só para este jogo
  const [modo, setModo] = useState(prefs.modo);
  const ctl = useRef({ pausa: null as Pausa, prefs, modo });
  ctl.current = { pausa, prefs, modo };
  const uni = useMemo(() => uniformes(viva.mandante.cores, viva.visitante.cores), [viva]);

  const cena = useMemo(
    () =>
      new Cena(
        ([0, 1] as const).map((l) => {
          const vagas = vagasDaTatica(viva.entradas[l].tatica);
          return {
            clube: viva.clube(l),
            jogadores: viva.inicial[l].map((t) => ({
              jogador: t.jogador,
              vaga: vagas[t.vaga],
              i: t.vaga,
            })),
            tatica: () => viva.motor.situacao(l).tatica,
          };
        }),
      ),
    [viva],
  );
  useMemo(() => cena.porCondicoes(viva.opcoes.condicoes), [cena, viva]);

  const guia = useRef<Condutor | null>(null);
  const escolhidoAgora = useRef<string | null>(null);
  escolhidoAgora.current = escolhido;

  const relogio = () => {
    const x = r.current;
    const m = Math.floor(x.t / 60) + 1;
    const teto = x.tempo === 1 ? 45 : 90;
    return m > teto ? `${teto}+${m - teto}'` : `${m}'`;
  };

  /** Relógio do placar: anda sem parar, em minutos e segundos, no ritmo da velocidade escolhida. */
  const cronometro = useRef<HTMLSpanElement>(null);

  const hora = () => {
    const s = Math.max(0, Math.floor(guia.current?.relogio ?? 0));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  /** O lance aconteceu: narração, placar e números. */
  const registrar = useCallback(
    (e: EventoPartida, mudo = false) => {
      const x = r.current;
      x.t = Math.max(x.tempo === 2 ? 2700 : 0, seg(e));
      if (e.tipo === 'intervalo') {
        x.tempo = 2;
      }
      const n = x.num[e.lado];
      const faixa = Math.min(19, Math.floor(x.t / 300) + (x.tempo === 2 ? 1 : 0));
      const sinal = (l: number) => (l === 0 ? 1 : -1);
      if (CHUTE.has(e.tipo)) {
        const l = (e.tipo === 'defesa' || e.tipo === 'bloqueio' ? 1 - e.lado : e.lado) as Lado;
        x.num[l].chutes++;
        x.num[l].xg += e.xg ?? 0;
        if (e.tipo === 'gol' || e.tipo === 'defesa') x.num[l].alvo++;
        x.ritmo[faixa] += sinal(l) * (2 + (e.xg ?? 0) * 6);
      }
      if (e.tipo === 'escanteio') {
        n.esc++;
        x.ritmo[faixa] += sinal(e.lado);
      }
      if (e.tipo === 'falta') n.faltas++;
      if (e.tipo === 'passe') {
        n.passes++;
        if (e.lado === 0 ? e.x >= 8 : e.x <= 3) x.ritmo[faixa] += sinal(e.lado) * 0.2;
      }
      if (e.tipo === 'gol') {
        x.placar[e.lado]++;
        if (!mudo) setGol({ lado: e.lado, id: e.jogadorId, assist: e.outroId });
      }
      const texto = narrar(viva.jogador, e, x.seq, (l) => viva.clube(l).nomeCurto);
      const ambiente = !NARRA.has(e.tipo) && !mudo && x.t - x.ambiente > 100;
      if (texto && (NARRA.has(e.tipo) || ambiente)) {
        if (ambiente) x.ambiente = x.t;
        const l: Lance = {
          id: x.seq,
          min: ['inicio', 'intervalo', 'fim'].includes(e.tipo) ? '' : relogio(),
          texto,
          tipo: e.tipo,
          lado: e.lado,
        };
        setLances((a) => [l, ...a].slice(0, 90));
      }
      x.seq++;
      if (!mudo) pintar();
    },
    [viva],
  );

  const encerrar = useCallback(() => {
    if (viva.abrirDisputa()?.vencedor === null) {
      setGol(null);
      setRepetindo(false);
      setPulando(false);
      setPausa('disputa');
      pintar();
      return;
    }
    viva.concluir();
    setGol(null);
    setRepetindo(false);
    setPulando(false);
    setPausa('fim');
    setAba('numeros');
    pintar();
  }, [viva]);

  const direto = () => {
    const x = r.current,
      c = guia.current!;
    viva.terminar();
    if (c.pendente) registrar(c.pendente, true);
    c.pendente = null;
    x.repete = false;
    while (c.i < viva.eventos.length) {
      const e = viva.eventos[c.i++];
      cena.aplicarSemMostrar(e, viva.jogador);
      registrar(e, true);
    }
    encerrar();
  };

  useEffect(() => {
    const cv = tela.current!;
    const som = new SomPartida(viva.mandante.estadio.capacidade >= 12000);
    const replay = new Replay();
    const pintor = new Pintor(cv, uni, [...viva.mandante.cores, ...viva.visitante.cores]);
    pintorRef.current = pintor;
    pintor.meu = meu;
    cena.folego = (id) => viva.motor.folegoDe(id);
    const espelho = Object.assign(Object.create(Object.getPrototypeOf(cena)), cena) as Cena;
    const x = r.current;
    let quadro = 0,
      antes = performance.now(),
      pintado = 0;
    const c = (guia.current ??= new Condutor(viva, cena, {
      momento,
      corrido: () => ctl.current.modo === 'corrido',
      pulo: (v) => {
        setPulando(v);
        replay.limpar();
      },
      penalti: () => setPausa('penalti'),
      registrar: (e, mudo) => {
        registrar(e, mudo);
        if (mudo) return;
        if (e.tipo === 'intervalo') setPausa('intervalo');
        if ((e.tipo === 'amarelo' || e.tipo === 'vermelho') && e.lado === 0) som.reclamar();
        if (e.tipo === 'fim') {
          som.fim(x.placar[0] - x.placar[1]);
          encerrar();
        }
        if (e.tipo !== 'gol') setGol(null);
      },
    }));
    cena.aoSom = (s: Som) => {
      {
        const q = c.pendente;
        som.tocar(s, q ? (q.tipo === 'defesa' ? 1 - q.lado : q.lado) === 0 : true);
      }
      if (s === 'gol' || s === 'defesa' || s === 'quase' || s === 'trave') c.confirmar();
    };

    viva.motor.aoReagir = (lado, texto) => {
      if (lado !== meu) setRecado(`${viva.clube(lado).nomeCurto} ${texto}`);
    };

    const mostrarHora = () => {
      const h = hora();
      if (cronometro.current && cronometro.current.textContent !== h)
        cronometro.current.textContent = h;
    };

    const laco = (agora: number) => {
      quadro = requestAnimationFrame(laco);
      const real = Math.min(0.05, (agora - antes) / 1000);
      antes = agora;
      const { pausa: ps, prefs: pf } = ctl.current;
      pintor.camera = pf.camera;
      pintor.nomes = pf.nomes;
      pintor.comRastro = pf.rastro;
      pintor.sinais = pf.sinais;
      pintor.linhas = pf.linhas;
      pintor.escolhido = escolhidoAgora.current;
      pintor.pecas = { pequenas: 0.84, medias: 1, grandes: 1.2 }[pf.pecas];
      som.ambiente(pf.som && (!ps || ps === 'penalti'), cena.perigo);
      if (x.repete) {
        if (ps === 'usuario') return;
        if (!replay.passo(espelho, real * 0.55) || pf.vel > 1) {
          x.repete = false;
          setRepetindo(false);
          setGol(null);
          replay.limpar();
        } else {
          espelho.t += real;
          pintor.desenhar(espelho, real, true);
          return;
        }
      }
      if (ps && ps !== 'penalti') {
        pintor.desenhar(cena, real);
        return;
      }
      let resta = real * pf.vel;
      while (resta > 0) {
        const d = Math.min(1 / 45, resta);
        cena.passo(d);
        replay.gravar(cena, d);
        resta -= d;
      }
      if (ps !== 'penalti') {
        const u = c.ultimo;
        if (
          !cena.ocupada &&
          u?.tipo === 'gol' &&
          !c.pendente &&
          pf.vel === 1 &&
          pf.replay &&
          !c.aberto &&
          u !== x.repetido &&
          replay.iniciar()
        ) {
          x.repetido = u;
          x.repete = true;
          setRepetindo(true);
        } else {
          c.passo(real * pf.vel);
        }
      }
      mostrarHora();
      if (agora - pintado > 500) {
        pintado = agora;
        pintar();
      }
      pintor.desenhar(cena, real * pf.vel);
    };
    quadro = requestAnimationFrame(laco);
    return () => {
      cancelAnimationFrame(quadro);
      som.fechar();
      cena.aoSom = () => {};
    };
  }, [cena, viva, uni, registrar, encerrar]);

  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === ' ') {
        e.preventDefault();
        setPausa((p) => (p === 'usuario' ? null : p === null ? 'usuario' : p));
      }
      if (e.key.toLowerCase() === 'l') mudar({ linhas: !prefsAgora().linhas });
      if (['1', '2', '3'].includes(e.key)) mudar({ vel: VELOCIDADES[Number(e.key) - 1] });
      if (e.key === 'Escape') e.stopPropagation();
    };
    window.addEventListener('keydown', t, true);
    return () => window.removeEventListener('keydown', t, true);
  });

  useEffect(() => {
    if (!recado) return;
    const t = setTimeout(() => setRecado(null), 4200);
    return () => clearTimeout(t);
  }, [recado]);

  const x = r.current;
  const sit = meu === null ? null : viva.motor.situacao(meu);

  const gritar = (tom: Grito) => {
    const f = viva.gritar(tom);
    if (f) {
      setRecado(`${f.deu ? 'Deu certo!' : 'Não deu certo.'} ${f.texto}`);
      pintar();
    }
  };

  const ordenar = (id: string, o: Ordem | null) => {
    if (meu === null) return;
    viva.motor.ordenar(meu, id, o);
    toque('aplicar');
    pintar();
  };

  const avisosDoTempo =
    viva.opcoes.condicoes && x.t < 480 && pausa !== 'fim'
      ? lerCondicoes(viva.opcoes.condicoes, meu)
      : [];

  const leituras =
    meu === null || pausa === 'fim' ? [] : lerPartida(viva.motor, meu, x.t).slice(0, 2);
  const clara = jogo.estado.modo.sugestaoTatica === 'melhor';

  const ajustar = (k: EscolhaTatica, v: string) => {
    if (meu === null) return;
    viva.motor.mudarTatica(meu, { [k]: v });
    const t = TROCA_TATICA[k][v];
    setRecado(
      t ? `Seu time ganha: ${t.ganha}. O preço: ${t.paga}.` : 'Seu time volta ao equilíbrio.',
    );
    pintar();
  };

  const entrar = (id: string) => {
    if (meu === null || !sai) return;
    const a = viva.jogador(sai)?.apelido,
      b = viva.jogador(id)?.apelido;
    setRecado(
      viva.motor.trocar(meu, sai, id)
        ? `${b} entra no lugar de ${a} na próxima parada.`
        : 'Não dá mais para fazer essa troca.',
    );
    setSai(null);
    pintar();
  };

  const bater = (e: EscolhaPenalti) => {
    cena.cantoPenalti = e.canto;
    viva.bater(e);
    setPausa(null);
  };
  const cobrador = pausa === 'penalti' ? viva.motor.esperandoPenalti?.cobrador : null;
  const posse = Math.round(
    (x.num[0].passes / Math.max(1, x.num[0].passes + x.num[1].passes)) * 100,
  );

  const cores = coresDeBarra(uni[0], uni[1]);
  const barra = (l: 0 | 1) => cores[l];
  const maxRitmo = Math.max(4, ...x.ritmo.map(Math.abs));
  const autor = gol?.id ? viva.jogador(gol.id) : null;
  const minuto = Math.floor(x.t / 60) + 1;

  const Gritos = () => (
    <>
      {viva.gritosAgora().map((g) => (
        <button
          key={g.tom}
          className={`chip fala ${g.recomendada ? 'recomendada' : ''}`}
          title={`${g.recomendada ? 'Recomendada. ' : ''}${g.motivo} Vale alguns minutos.`}
          onClick={() => gritar(g.tom)}
        >
          {g.recomendada && '★ '}
          {g.nome} <span className="pos">{Math.round(g.chance * 100)}%</span>{' '}
          <span className="neg">{100 - Math.round(g.chance * 100)}%</span>
        </button>
      ))}
    </>
  );

  return (
    <div
      className="jogo-vivo"
      role="dialog"
      aria-label={`Partida ao vivo: ${viva.mandante.nome} x ${viva.visitante.nome}`}
    >
      <div className="jv-campo">
        <canvas
          ref={tela}
          aria-hidden="true"
          onClick={(e) => {
            const q = e.currentTarget.getBoundingClientRect();
            const a = pintorRef.current?.sob(cena, e.clientX - q.left, e.clientY - q.top);
            escolher(a && a.id !== escolhido ? a.id : null);
            if (a) toque('abrir');
          }}
          onMouseMove={(e) => {
            const q = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.cursor = pintorRef.current?.sob(
              cena,
              e.clientX - q.left,
              e.clientY - q.top,
            )
              ? 'var(--mao)'
              : 'var(--seta)';
          }}
        />
        <div className="jv-placar">
          <Escudo clube={viva.mandante} tamanho={30} />
          <b>{viva.mandante.nomeCurto}</b>
          <span className="jv-gols num">
            {x.placar[0]}
            <i>:</i>
            {x.placar[1]}
          </span>
          <b>{viva.visitante.nomeCurto}</b>
          <Escudo clube={viva.visitante} tamanho={30} />
          {pausa === 'fim' || pausa === 'intervalo' ? (
            <span className="jv-tempo num">{pausa === 'fim' ? 'Fim' : 'Intervalo'}</span>
          ) : (
            <span key="relogio" className="jv-tempo num" ref={cronometro}>
              {hora()}
            </span>
          )}
          {prefs.vel > 1 && !pausa && <span className="jv-vel num">{prefs.vel}x</span>}
        </div>
        <p className="jv-titulo">
          {viva.titulo}
          {viva.opcoes.condicoes && <small>{resumoCondicoes(viva.opcoes.condicoes)}</small>}
        </p>
        {repetindo && <div className="jv-replay">Replay</div>}
        {pulando && !pausa && (
          <div className="jv-pulo">
            <span className="num">{relogio()}</span> O jogo segue. Próximo lance de perigo já vem…
          </div>
        )}
        {recado && (
          <div className="jv-recado" role="status">
            {recado}
          </div>
        )}
        {gol && !repetindo && (
          <div
            className="jv-gol"
            style={{
              ['--cor' as string]: uni[gol.lado].camisa,
              ['--tinta' as string]: uni[gol.lado].numero,
            }}
          >
            {autor && <FotoJogador jogo={jogo} j={autor} tamanho={84} />}
            <div>
              <strong>Gol do {viva.clube(gol.lado).nomeCurto}!</strong>
              <span>
                {autor?.apelido}
                {gol.assist ? `, com passe de ${viva.jogador(gol.assist)?.apelido}` : ''}
              </span>
            </div>
          </div>
        )}
        {cobrador && (
          <div className="jv-cartao">
            <h2>Pênalti! {cobrador.apelido} vai bater</h2>
            <p className="mudo">
              Escolha o canto e o jeito. Colocada rende mais se o goleiro errar o lado; forte sofre
              menos se ele acertar.
            </p>
            <div className="jv-gol-alvo">
              {(['esq', 'meio', 'dir'] as const).map((c) => (
                <div key={c}>
                  <span>{c === 'esq' ? 'Esquerda' : c === 'meio' ? 'Meio' : 'Direita'}</span>
                  <button className="btn" onClick={() => bater({ canto: c, batida: 'colocada' })}>
                    Colocada
                  </button>
                  <button className="btn" onClick={() => bater({ canto: c, batida: 'forte' })}>
                    Forte
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
        {pausa === 'intervalo' && (
          <div className="jv-cartao">
            <h2>
              Intervalo: {x.placar[0]} a {x.placar[1]}
            </h2>
            {meu !== null ? (
              <>
                <p
                  className="mudo"
                  title="Em verde, a chance de dar certo; em vermelho, a de dar errado."
                >
                  O que você diz no vestiário?
                </p>
                <div className="chips">
                  <Gritos />
                </div>
              </>
            ) : (
              <p className="mudo">Os times voltam já.</p>
            )}
            <button className="btn primario grande-btn" onClick={() => setPausa(null)}>
              Começar o segundo tempo
            </button>
          </div>
        )}
        {pausa === 'disputa' && viva.disputa && (
          <Penaltis jogo={jogo} viva={viva} disputa={viva.disputa} cores={uni} aoFim={encerrar} />
        )}
        {pausa === 'fim' && (
          <div className="jv-cartao">
            <h2>
              {meu !== null && viva.disputa
                ? viva.disputa.vencedor === meu
                  ? 'Classificado nos pênaltis!'
                  : 'Fora nos pênaltis'
                : meu === null || x.placar[0] === x.placar[1]
                  ? 'Fim de jogo'
                  : x.placar[meu] > x.placar[1 - meu]
                    ? 'Vitória!'
                    : 'Não deu dessa vez'}
            </h2>
            <p className="jv-final">
              <Escudo clube={viva.mandante} tamanho={64} />
              <span className="num">
                {x.placar[0]} a {x.placar[1]}
                {viva.disputa && (
                  <small>
                    {viva.disputa.placar[0]} a {viva.disputa.placar[1]} nos pênaltis
                  </small>
                )}
              </span>
              <Escudo clube={viva.visitante} tamanho={64} />
            </p>
            <button className="btn primario grande-btn" onClick={aoFim} autoFocus>
              Continuar
            </button>
          </div>
        )}
      </div>
      <aside className="jv-lado">
        <div className="abas" role="tablist">
          {(
            [
              ['lances', 'Lances'],
              ...(meu !== null ? [['time', 'Seu time']] : []),
              ['numeros', 'Números'],
            ] as ['lances' | 'time' | 'numeros', string][]
          ).map(([id, n]) => (
            <button
              key={id}
              role="tab"
              aria-selected={aba === id}
              className={`chip ${aba === id ? 'ativo' : ''}`}
              onClick={() => setAba(id)}
            >
              {n}
            </button>
          ))}
        </div>
        {(aba === 'lances' || (aba === 'time' && !escolhido)) &&
          (leituras.length > 0 || avisosDoTempo.length > 0) && (
            <div className="jv-leitura">
              {avisosDoTempo.map((x) => (
                <p key={x} className="jv-tempo-aviso">
                  {x}
                </p>
              ))}
              {leituras.map((l) => (
                <button
                  key={l.id}
                  className={l.tom}
                  onClick={() => (l.jogadorId ? escolher(l.jogadorId) : setAba('time'))}
                >
                  <strong>{l.texto}</strong>
                  {(clara || l.tom === 'neutro') && <span>{l.dica}</span>}
                </button>
              ))}
            </div>
          )}
        {aba === 'lances' && (
          <div className="jv-lances">
            {lances.map((l) => (
              <div
                key={l.id}
                className={`lance-vivo ev-${l.tipo} ${
                  l.tipo === 'gol' ? (meu === null || l.lado === meu ? 'meu' : 'deles') : ''
                }`}
              >
                <span className="min num">{l.min}</span>
                <span>{l.texto}</span>
              </div>
            ))}
          </div>
        )}
        {aba === 'time' && sit && escolhido && (
          <FichaAoVivo
            jogo={jogo}
            viva={viva}
            meu={meu!}
            id={escolhido}
            ordenar={ordenar}
            fechar={() => setEscolhido(null)}
            tirar={() => {
              setSai(escolhido);
              setEscolhido(null);
            }}
            fim={pausa === 'fim'}
          />
        )}
        {aba === 'time' && sit && !escolhido && (
          <div className="jv-time">
            {AJUSTES.map(([k, rotulo, valores]) => (
              <div key={k} className="jv-ajuste">
                <span className="mudo">{rotulo}</span>
                <div className="chips">
                  {valores.map(([v, nome]) => (
                    <button
                      key={v}
                      className={`chip ${(sit.tatica[k] ?? 'equilibrado') === v ? 'ativo' : ''}`}
                      onClick={() => ajustar(k, v)}
                    >
                      {nome}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <p className="jv-dica">
              O {viva.clube((1 - meu!) as Lado).nomeCurto} joga assim:{' '}
              {descreverTatica(viva.motor.situacao((1 - meu!) as Lado).tatica)}.
            </p>
            <MedidorTatica tatica={sit.tatica} />
            <p className="jv-dica">
              {sit.subsFeitas >= sit.maxSubs
                ? 'Você já fez todas as trocas.'
                : sai
                  ? `Quem entra no lugar de ${viva.jogador(sai)?.apelido}?`
                  : `Toque num jogador, aqui ou no campo, para dar ordens ou trocar. Restam ${
                      sit.maxSubs - sit.subsFeitas
                    } trocas.`}
            </p>
            {sai && sit.subsFeitas < sit.maxSubs ? (
              <>
                {sit.banco.map((j) => (
                  <button key={j.id} className="jv-jog" onClick={() => entrar(j.id)}>
                    <FotoJogador jogo={jogo} j={j} tamanho={34} />
                    <span className="pos">{j.posicao}</span>
                    <span className="nome">{j.apelido}</span>
                    <b className="num">{jogo.overallVisto(j)}</b>
                  </button>
                ))}
                <button className="btn" onClick={() => setSai(null)}>
                  Cancelar troca
                </button>
              </>
            ) : (
              sit.emCampo.map((p) => (
                <button
                  key={p.jogador.id}
                  className="jv-jog"
                  disabled={pausa === 'fim'}
                  onClick={() => escolher(p.jogador.id)}
                >
                  <FotoJogador jogo={jogo} j={p.jogador} tamanho={34} />
                  <span className="pos">{p.vaga.pos}</span>
                  <span className="nome">
                    {p.jogador.apelido}
                    {p.amarelos ? ' 🟨' : ''}
                    {p.lesionado ? ' ✚' : ''}
                  </span>
                  <i className="folego" title={`Fôlego ${p.cond}%`}>
                    <i
                      style={{
                        width: `${p.cond}%`,
                        background:
                          p.cond < 55
                            ? 'var(--cartao)'
                            : p.cond < 72
                              ? 'var(--placar)'
                              : 'var(--positivo)',
                      }}
                    />
                  </i>
                  <b className="num">{p.nota.toFixed(1)}</b>
                </button>
              ))
            )}
          </div>
        )}
        {aba === 'numeros' && (
          <div className="jv-numeros">
            <p className="mudo">Quem pressionou mais, a cada 5 minutos</p>
            <div className="jv-ritmo" aria-hidden="true">
              {x.ritmo.map((v, i) => (
                <i key={i}>
                  <b
                    style={
                      v >= 0
                        ? { bottom: '50%', height: `${(v / maxRitmo) * 48}%`, background: barra(0) }
                        : { top: '50%', height: `${(-v / maxRitmo) * 48}%`, background: barra(1) }
                    }
                  />
                </i>
              ))}
            </div>
            {(
              [
                ['Posse', posse, 100 - posse, '%'],
                ['Finalizações', x.num[0].chutes, x.num[1].chutes, ''],
                ['No alvo', x.num[0].alvo, x.num[1].alvo, ''],
                ['Gols esperados', x.num[0].xg, x.num[1].xg, 'xg'],
                ['Escanteios', x.num[0].esc, x.num[1].esc, ''],
                ['Faltas', x.num[0].faltas, x.num[1].faltas, ''],
              ] as [string, number, number, string][]
            ).map(([n, a, b, u]) => {
              const f = (v: number) => (u === 'xg' ? v.toFixed(1).replace('.', ',') : `${v}${u}`);
              const p = a + b > 0 ? (a / (a + b)) * 100 : 50;
              return (
                <div key={n} className="jv-num">
                  <b className="num">{f(a)}</b>
                  <span>{n}</span>
                  <b className="num">{f(b)}</b>
                  <i>
                    <i style={{ width: `${p}%`, background: barra(0) }} />
                    <i style={{ width: `${100 - p}%`, background: barra(1) }} />
                  </i>
                </div>
              );
            })}
            {viva.outros.length > 0 && (
              <>
                <h3>Outros jogos</h3>
                {viva.outros.slice(0, 12).map((p) => {
                  const g = (p.gols ?? []).filter((q) => q.minuto <= minuto || pausa === 'fim');
                  return (
                    <div key={p.id} className="outro">
                      <span>{jogo.clube(p.mandanteId).nomeCurto}</span>
                      <span className="num">
                        {g.filter((q) => q.clubeId === p.mandanteId).length} :{' '}
                        {g.filter((q) => q.clubeId === p.visitanteId).length}
                      </span>
                      <span>{jogo.clube(p.visitanteId).nomeCurto}</span>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}
      </aside>
      <footer className="jv-controles">
        <button
          className="jv-play"
          onClick={() => setPausa((p) => (p === 'usuario' ? null : p === null ? 'usuario' : p))}
          disabled={!!pausa && pausa !== 'usuario'}
          aria-label={pausa === 'usuario' ? 'Continuar' : 'Pausar'}
          title="Espaço"
        >
          {pausa === 'usuario' ? '▶' : '❚❚'}
        </button>
        <div className="segmento" role="group" aria-label="Velocidade">
          {VELOCIDADES.map((v) => (
            <button key={v} aria-pressed={prefs.vel === v} onClick={() => mudar({ vel: v })}>
              {v}x
            </button>
          ))}
        </div>
        <div className="segmento" role="group" aria-label="O que mostrar">
          <button aria-pressed={modo === 'corrido'} onClick={() => setModo('corrido')}>
            Jogo corrido
          </button>
          <button aria-pressed={modo === 'momentos'} onClick={() => setModo('momentos')}>
            Só os momentos
          </button>
        </div>
        <div className="segmento" role="group" aria-label="Câmera">
          <button
            aria-pressed={prefs.camera === 'campo'}
            onClick={() => mudar({ camera: 'campo' })}
          >
            Campo todo
          </button>
          <button
            aria-pressed={prefs.camera === 'perto'}
            onClick={() => mudar({ camera: 'perto' })}
          >
            Perto da bola
          </button>
        </div>
        <button
          className="chip"
          aria-pressed={prefs.linhas}
          title="Mostra ou esconde as linhas de defesa e os triângulos (tecla L)"
          onClick={() => mudar({ linhas: !prefs.linhas })}
        >
          {prefs.linhas ? 'Linhas táticas ligadas' : 'Linhas táticas desligadas'}
        </button>
        <button
          className="chip"
          aria-pressed={prefs.som}
          onClick={() => mudar({ som: !prefs.som })}
        >
          {prefs.som ? 'Som ligado' : 'Som desligado'}
        </button>
        <span className="espaco" />
        {meu !== null && pausa !== 'fim' && <Gritos />}
        {pausa !== 'fim' && (
          <button className="btn" onClick={direto}>
            Ir ao resultado
          </button>
        )}
      </footer>
    </div>
  );
}

/** Um jogador durante a partida: como está indo e, se é seu, as ordens; se é do rival, quem manda colar nele. */
function FichaAoVivo({
  jogo,
  viva,
  meu,
  id,
  ordenar,
  fechar,
  tirar,
  fim,
}: {
  jogo: Jogo;
  viva: PartidaViva;
  meu: Lado;
  id: string;
  ordenar: (id: string, o: Ordem | null) => void;
  fechar: () => void;
  tirar: () => void;
  fim: boolean;
}) {
  const eu = viva.motor.situacao(meu);
  const eles = viva.motor.situacao((1 - meu) as Lado);
  const p = eu.emCampo.find((x) => x.jogador.id === id);
  const r = eles.emCampo.find((x) => x.jogador.id === id);
  const a = p ?? r;
  const [guardou, setGuardou] = useState(false);

  if (!a) {
    return (
      <div className="jv-ficha">
        <p className="mudo">Ele não está mais em campo.</p>
        <button className="btn" onClick={fechar}>
          Voltar ao time
        </button>
      </div>
    );
  }

  const [g, q] = a.duelos;
  const atacam = eles.emCampo
    .filter((x) => x.vaga.pos !== 'GOL')
    .sort((x, y) => y.vaga.x - x.vaga.x)
    .map((x) => ({ id: x.jogador.id, nome: `${x.jogador.apelido} (${x.vaga.pos})` }));
  const meuClube = jogo.estado.gestor.clubeId === viva.clube(meu).id ? jogo.clubeDoGestor() : null;

  const marcadores = r
    ? eu.emCampo
        .filter((x) => !['GOL', 'ATA', 'PD', 'PE'].includes(x.vaga.pos))
        .sort((x, y) => y.jogador.atr.marcacao + y.cond / 4 - x.jogador.atr.marcacao - x.cond / 4)
        .slice(0, 4)
    : [];
  const jaCola = r
    ? eu.emCampo.find((x) => x.ordem?.defesa === 'marcar' && x.ordem.marca === id)
    : undefined;

  return (
    <div className="jv-ficha">
      <header>
        <FotoJogador jogo={jogo} j={a.jogador} tamanho={64} />
        <div>
          <strong>{a.jogador.apelido}</strong>
          <span>
            {a.vaga.pos}
            {r ? `, ${viva.clube((1 - meu) as Lado).nomeCurto}` : ''}
          </span>
        </div>
        <b className="num">{a.nota.toFixed(1).replace('.', ',')}</b>
        <button className="pj-fechar" onClick={fechar} aria-label="Voltar ao time">
          ✕
        </button>
      </header>
      <dl>
        <div>
          <dt>Fôlego</dt>
          <dd className={a.cond < 58 ? 'neg' : ''}>{a.cond}%</dd>
        </div>
        <div>
          <dt>Duelos</dt>
          <dd>
            {g} de {g + q}
          </dd>
        </div>
        <div>
          <dt>Toques</dt>
          <dd>{a.toques}</dd>
        </div>
        <div>
          <dt>Perdas</dt>
          <dd>{a.perdas}</dd>
        </div>
      </dl>
      {p && a.coladoPor && <p className="jv-dica">{a.coladoPor.apelido} está colado nele.</p>}
      {p && !fim && (
        <>
          <OrdensJogador
            j={p.jogador}
            pos={p.vaga.pos}
            ordem={p.ordem}
            alvos={atacam}
            aoMudar={(o) => ordenar(id, o)}
          />
          <div className="linha-acoes">
            {eu.subsFeitas < eu.maxSubs && (
              <button className="btn" onClick={tirar}>
                Trocar jogador
              </button>
            )}
            {p.ordem && (
              <button className="btn" onClick={() => ordenar(id, null)}>
                Tirar ordens
              </button>
            )}
            {meuClube && p.ordem && p.ordem.defesa !== 'marcar' && (
              <button
                className="btn"
                disabled={guardou}
                onClick={() => {
                  meuClube.tatica = {
                    ...meuClube.tatica,
                    ordens: { ...meuClube.tatica.ordens, [id]: { ...p.ordem } },
                  };
                  setGuardou(true);
                }}
              >
                {guardou ? 'Guardado' : 'Usar sempre'}
              </button>
            )}
          </div>
        </>
      )}
      {r &&
        !fim &&
        (jaCola ? (
          <>
            <p className="jv-dica">{jaCola.jogador.apelido} está colado nele.</p>
            <button
              className="btn"
              onClick={() => ordenar(jaCola.jogador.id, { defesa: 'normal' })}
            >
              Soltar a marcação
            </button>
          </>
        ) : (
          <>
            <h3>Mandar alguém colar nele</h3>
            <div className="jv-colar">
              {marcadores.map((x) => (
                <button
                  key={x.jogador.id}
                  className="jv-jog"
                  onClick={() => ordenar(x.jogador.id, { defesa: 'marcar', marca: id })}
                >
                  <FotoJogador jogo={jogo} j={x.jogador} tamanho={34} />
                  <span className="pos">{x.vaga.pos}</span>
                  <span className="nome">{x.jogador.apelido}</span>
                  <b className="num">{Math.round(x.jogador.atr.marcacao / 5)}</b>
                </button>
              ))}
            </div>
            <p className="mudo">O número é a marcação de cada um, de 1 a 20.</p>
          </>
        ))}
    </div>
  );
}

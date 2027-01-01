/** Partida ao vivo: campo em movimento, melhores momentos ou jogo corrido, e o gestor à beira do campo. */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Jogo } from '../../aplicacao/jogo';
import type { PartidaViva } from '../../aplicacao/partida-viva';
import type { EventoPartida } from '../../nucleo/entidades/tipos';
import type { EscolhaPenalti, Grito } from '../../nucleo/motor-partidas/motor';
import { vagasDaTatica } from '../../nucleo/tatica/formacoes';
import { Escudo } from '../componentes';
import { FotoJogador } from '../foto';
import { Cena, type Lado, type Som } from './cena';
import { mudarPrefs as mudar, prefs as prefsAgora, usePrefs } from '../preferencias';
import { coresDeBarra, Pintor, Replay, uniformes } from './desenho';
import { TROCA_TATICA, type EscolhaTatica } from '../../nucleo/tatica/efeitos';
import { narrar } from './narracao';
import { resumoCondicoes } from '../../aplicacao/condicoes';
import { lerPartida, type Leitura } from '../../aplicacao/leitura-partida';
import type { Comando } from '../../aplicacao/partida-viva';
import { porQueNaoGanhou } from '../../aplicacao/por-que';
import { TabelaViva } from '../../aplicacao/tabela-viva';
import { diferencaDeAtributos } from '../../nucleo/motor-partidas/zebra';
import { BarraTatica, Conselho, Falas, FuncaoDoJogador, Gerencia, QuadroDoTime, useRascunho, type PropsComando } from './comando';
import { lerCondicoes } from '../../nucleo/motor-partidas/condicoes';
import type { Ordem, PlanoDeJogo } from '../../nucleo/entidades/tipos';
import { PlanoDeJogoPainel } from '../plano-de-jogo';
import { toque } from '../sons';
import { SomPartida } from './som';
import { Condutor } from './condutor';
import { Fogos } from '../fogos';
import { Beirada } from './beirada';
import { manchete, valeOque, puxaTorcida, tensao } from './emocao';
import { EscolhaDoPenalti, Penaltis } from './penaltis';
import { Velocidade, VELOCIDADE_MAXIMA } from './velocidade';

interface Lance { id: number; min: string; texto: string; tipo: string; lado: Lado }
interface Num { chutes: number; alvo: number; xg: number; esc: number; faltas: number; passes: number }
type Pausa = 'usuario' | 'intervalo' | 'penalti' | 'disputa' | 'fim' | null;

/** Menor intervalo entre dois quadros da partida (ms): 60 por segundo num monitor comum, 72 num de 144 Hz. */
const QUADRO = 13;
const zero = (): Num => ({ chutes: 0, alvo: 0, xg: 0, esc: 0, faltas: 0, passes: 0 });
const seg = (e: EventoPartida) => (e.min - 1) * 60 + e.seg;

/** Vale parar para mostrar? Chances reais, cartões, lesões, pênaltis e o apito. */
function momento(e: EventoPartida): boolean {
  const k = { grandes: 2.2, normal: 1, todas: 0.25 }[prefsAgora().chances];
  if (['gol', 'penalti', 'vermelho', 'lesao', 'intervalo', 'prorroga', 'meioProrroga', 'fim', 'inicio'].includes(e.tipo)) return true;
  if (e.tipo === 'defesa') return (e.xg ?? 1) >= 0.04 * k;
  if (e.tipo === 'fora') return (e.xg ?? 1) >= 0.056 * k;
  return e.tipo === 'bloqueio' && (e.xg ?? 0) >= 0.1 * k;
}
const NARRA = new Set(['inicio', 'intervalo', 'prorroga', 'meioProrroga', 'fim', 'gol', 'defesa', 'fora', 'bloqueio', 'amarelo', 'vermelho', 'lesao', 'substituicao', 'remonta', 'penalti', 'escanteio']);
const CHUTE = new Set(['gol', 'defesa', 'fora', 'bloqueio']);

export function AoVivo({ jogo, viva, aoFim }: { jogo: Jogo; viva: PartidaViva; aoFim: () => void }) {
  const prefs = usePrefs();
  const [tudo, setTudo] = useState(false);
  const [pausa, setPausa] = useState<Pausa>(null);
  const [lances, setLances] = useState<Lance[]>([]);
  const [gol, setGol] = useState<{ lado: Lado; id?: string; assist?: string; titulo: string; forte: boolean; vale?: string | null } | null>(null);
  /** Gol em outro campo e posição na tabela agora. */
  const [alheio, setAlheio] = useState<{ texto: string; tom: 'bom' | 'ruim' | '' } | null>(null), [posicao, setPosicao] = useState<number | null>(null), posRef = useRef<number | null>(null), minutoVisto = useRef(0);
  /** Aviso grande dos minutos finais. */
  const [fita, setFita] = useState<string | null>(null), raiz = useRef<HTMLDivElement>(null);
  const [repetindo, setRepetindo] = useState(false);
  const [pulando, setPulando] = useState(false);
  const [aba, setAba] = useState<'lances' | 'time' | 'plano' | 'numeros'>(viva.meuLado === null ? 'lances' : 'time');
  /** Tela cheia para mexer no time com o adversário ao lado. */
  const [gerencia, setGerencia] = useState(false), [falando, setFalando] = useState(false), dispensadas = useRef(new Map<string, number>());
  /** Jogador escolhido em campo ou na lista: abre as ordens dele. */
  const [escolhido, setEscolhido] = useState<string | null>(null), pintorRef = useRef<Pintor | null>(null);
  const escolher = (id: string | null) => { setEscolhido(id); if (id) setAba(meu === null ? 'numeros' : 'time'); };
  const [recado, setRecado] = useState<string | null>(null);
  const [, pintar] = useReducer((x: number) => x + 1, 0);
  const tela = useRef<HTMLCanvasElement>(null);
  const meu = viva.meuLado;

  // tudo que muda a cada quadro fica fora do React
  const r = useRef({ t: 0, tempo: 1, placar: [0, 0] as [number, number], num: [zero(), zero()] as [Num, Num], ritmo: new Array<number>(20).fill(0), ambiente: -999, repete: false, seq: 0, repetido: null as EventoPartida | null, atras: [false, false] as [boolean, boolean], entrou: new Map<string, number>(), autores: new Map<string, number>() });
  const tabelaViva = useMemo(() => { const p = jogo.estado.partidas.find((q) => !q.jogada && q.dia === jogo.estado.dia && q.mandanteId === viva.mandante.id && q.visitanteId === viva.visitante.id); return meu !== null && p && TabelaViva.serve(jogo, p) ? new TabelaViva(jogo, p, viva.outros) : null; }, [jogo, viva, meu]);
  // toda partida abre no modo escolhido nas preferências (jogo corrido, de fábrica); trocar aqui vale só para este jogo
  const [modo, setModo] = useState(prefs.modo);
  const ctl = useRef({ pausa: null as Pausa, prefs, modo });
  ctl.current = { pausa, prefs, modo };
  const uni = useMemo(() => uniformes(viva.mandante.cores, viva.visitante.cores), [viva]);
  const guia = useRef<Condutor | null>(null);
  const cena = useMemo(() => new Cena(([0, 1] as const).map((l) => { const vagas = vagasDaTatica(viva.entradas[l].tatica); return { clube: viva.clube(l), jogadores: viva.inicial[l].map((t) => ({ jogador: t.jogador, vaga: vagas[t.vaga], i: t.vaga })), tatica: () => viva.taticaNaTela(l, guia.current?.i ?? 0) }; })), [viva]);
  useMemo(() => cena.porCondicoes(viva.opcoes.condicoes), [cena, viva]);
  const fotoAgora = useRef<ReturnType<PartidaViva['vista']>[]>([]), vestiario = useRef(false); useEffect(() => { if (vestiario.current && pausa !== 'intervalo') viva.voltarDoIntervalo(); }, [pausa, viva]);
  const escolhidoAgora = useRef<string | null>(null); escolhidoAgora.current = escolhido;

  const relogio = () => { const x = r.current, m = Math.floor(x.t / 60) + 1, teto = x.tempo === 1 ? 45 : 90; return m > teto ? `${teto}+${m - teto}'` : `${m}'`; };
  /** Relógio do placar: anda sem parar, em minutos e segundos, no ritmo da velocidade escolhida. */
  const cronometro = useRef<HTMLSpanElement>(null);
  const hora = () => { const s = Math.max(0, Math.floor(guia.current?.mostrador ?? 0)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

  /** O lance aconteceu: narração, placar e números. */
  const registrar = useCallback((e: EventoPartida, mudo = false) => {
    const x = r.current;
    x.t = Math.max(x.tempo === 3 ? 5400 : x.tempo === 2 ? 2700 : 0, seg(e));
    if (e.tipo === 'intervalo') { x.tempo = 2; } if (e.tipo === 'prorroga') { x.tempo = 3; x.t = 5400; } if (e.tipo === 'meioProrroga') x.t = 6300;
    const n = x.num[e.lado], faixa = Math.min(19, Math.floor(x.t / 300) + (x.tempo > 1 ? 1 : 0)), sinal = (l: number) => (l === 0 ? 1 : -1);
    if (CHUTE.has(e.tipo)) { const l = (e.tipo === 'defesa' || e.tipo === 'bloqueio' ? 1 - e.lado : e.lado) as Lado; x.num[l].chutes++; x.num[l].xg += e.xg ?? 0; if (e.tipo === 'gol' || e.tipo === 'defesa') x.num[l].alvo++; x.ritmo[faixa] += sinal(l) * (2 + (e.xg ?? 0) * 6); }
    if (e.tipo === 'escanteio') { n.esc++; x.ritmo[faixa] += sinal(e.lado); }
    if (e.tipo === 'falta') n.faltas++;
    if (e.tipo === 'passe') { n.passes++; if (e.lado === 0 ? e.x >= 8 : e.x <= 3) x.ritmo[faixa] += sinal(e.lado) * 0.2; }
    if (e.tipo === 'substituicao' && e.jogadorId) x.entrou.set(e.jogadorId, Math.floor(x.t / 60) + 1);
    if (e.tipo === 'gol') {
      const agora = Math.floor(x.t / 60) + 1, m = manchete(e, [...x.placar], agora, meu, viva.mataMata, { atras: x.atras[e.lado], entrou: e.jogadorId ? x.entrou.get(e.jogadorId) : undefined, n: x.seq, tabelou: cena.t - cena.tabelou < 7 }), antes = posRef.current; x.placar[e.lado]++; x.atras[1 - e.lado] ||= x.placar[1 - e.lado] < x.placar[e.lado];
      const j = viva.jogador(e.jogadorId), fez = (x.autores.get(e.jogadorId ?? '') ?? 0) + 1; x.autores.set(e.jogadorId ?? '', fez); const pos = tabelaViva && meu !== null ? tabelaViva.em(agora, [...x.placar]).findIndex((l) => l.clubeId === viva.clube(meu).id) + 1 : 0; if (pos) { posRef.current = pos; setPosicao(pos); }
      const entrou = x.entrou.get(e.jogadorId ?? ''), vale = m.titulo.startsWith('ENTROU') ? `Você colocou aos ${entrou}'` : e.lado === meu || viva.mataMata ? valeOque({ lado: e.lado, depois: [...x.placar], vantagem: viva.opcoes.vantagem, mataMata: viva.mataMata, golsNoAno: (j?.temporada.gols ?? 0) + fez, autor: j?.apelido, posicao: pos && antes && e.lado === meu ? [antes, pos] : undefined }) : null;
      if (!mudo) { setGol({ lado: e.lado, id: e.jogadorId, assist: e.outroId, ...m, vale }); if (pintorRef.current && prefsAgora().animacoes) pintorRef.current.tremor = m.forte ? 1 : 0.55; }
    }
    const texto = narrar(viva.jogador, e, x.seq, (l) => viva.clube(l).nomeCurto);
    const ambiente = !NARRA.has(e.tipo) && !mudo && x.t - x.ambiente > 100;
    if (texto && (NARRA.has(e.tipo) || ambiente || !mudo && e.texto === 'impedimento')) { if (ambiente) x.ambiente = x.t; const l: Lance = { id: x.seq, min: ['inicio', 'intervalo', 'prorroga', 'meioProrroga', 'fim'].includes(e.tipo) ? '' : relogio(), texto, tipo: e.tipo, lado: e.lado }; setLances((a) => [l, ...a].slice(0, 90)); }
    x.seq++;
    if (!mudo) pintar();
  }, [viva]);

  const encerrar = useCallback(() => { if (viva.abrirDisputa()?.vencedor === null) { setGol(null); setRepetindo(false); setPulando(false); setRecado(null); setPausa('disputa'); pintar(); return; } viva.concluir(); setGol(null); setRepetindo(false); setPulando(false); setPausa('fim'); setAba('numeros'); pintar(); }, [viva]);

  const direto = () => {
    const x = r.current, c = guia.current!; viva.terminar(); if (c.pendente) registrar(c.pendente, true); c.pendente = null; x.repete = false;
    while (c.i < viva.eventos.length) { const e = viva.eventos[c.i++]; cena.aplicarSemMostrar(e, viva.jogador); registrar(e, true); }
    encerrar();
  };

  useEffect(() => {
    const cv = tela.current!; const som = new SomPartida(viva.mandante.estadio.capacidade >= 12000); const replay = new Replay();
    const pintor = new Pintor(cv, uni, [...viva.mandante.cores, ...viva.visitante.cores]);
    pintor.placas = jogo.patrocinios.placas(viva.mandante.id).map((m) => ({ cor: m.cor, tinta: m.tinta, curto: m.curto, logo: (m.logo ?? []).map(([d, c]) => [new Path2D(d), c ?? m.tinta] as [Path2D, string]) }));
    if (import.meta.env.DEV) (window as unknown as { __cena: Cena }).__cena = cena; // só no navegador de testes
    pintorRef.current = pintor; pintor.meu = meu; cena.tudo = (l) => viva.motor.tudoNaArea(l); cena.folego = (id) => { for (const l of [0, 1] as const) for (const p of (fotoAgora.current[l] ??= viva.vista(l, guia.current?.i ?? 0)).emCampo) if (p.jogador.id === id) return p.cond; return undefined; };
    viva.esperarNoIntervalo = meu !== null;
    const espelho = Object.assign(Object.create(Object.getPrototypeOf(cena)), cena) as Cena;
    const x = r.current; let calma = 14, lento = 0, avisou = 0, visto = -1; const situacao = () => ({ minuto: Math.floor((c?.relogio ?? 0) / 60) + 1, placar: x.placar, vantagem: viva.opcoes.vantagem, meu, decisivo: viva.mataMata, perigo: cena.perigo });
    let quadro = 0, antes = performance.now(), pintado = 0;
    const c = guia.current ??= new Condutor(viva, cena, {
      momento, corrido: () => ctl.current.modo === 'corrido', pulo: (v) => { setPulando(v); replay.limpar(); }, penalti: () => setPausa('penalti'),
      registrar: (e, mudo) => {
        registrar(e, mudo); if (mudo) return;
        if (e.tipo === 'intervalo' || e.tipo === 'prorroga') { vestiario.current = true; setPausa('intervalo'); if (meu !== null) { setEscolhido(null); setGerencia(true); } }
        if (e.tipo === 'substituicao' && meu !== null && e.lado !== meu && viva.jogador(e.jogadorId)) setRecado(`Troca no ${viva.clube(e.lado).nomeCurto}: entra ${viva.jogador(e.jogadorId)!.apelido}${viva.jogador(e.outroId) ? `, sai ${viva.jogador(e.outroId)!.apelido}` : ''}.`);
        if (e.tipo === 'vermelho' && e.lado === meu && prefsAgora().pararExpulsao) { const q = e.remaneja && viva.jogador(e.remaneja.id)?.apelido; setPausa('usuario'); setAba('time'); setEscolhido(null); setRecado(`${viva.jogador(e.jogadorId)?.apelido} foi expulso.${q ? ` ${q} recuou para o lugar dele.` : ''} Arrume o time ou siga assim.`); }
        if (e.tipo === 'lesao' && e.lado === meu && prefsAgora().pararLesao && !viva.motor.trocasAuto && e.jogadorId && viva.vista(meu, c.i).emCampo.some((p) => p.jogador.id === e.jogadorId) && viva.motor.situacao(meu).subsFeitas < viva.motor.situacao(meu).maxSubs) { setPausa('usuario'); setAba('time'); setEscolhido(e.jogadorId); setRecado(`${viva.jogador(e.jogadorId)?.apelido} se machucou. Escolha quem entra ou siga com ele.`); }
        if ((e.tipo === 'amarelo' || e.tipo === 'vermelho') && e.lado === 0) som.reclamar();
        if (e.tipo === 'fim') { som.fim(x.placar[0] - x.placar[1]); encerrar(); }
        if (e.tipo !== 'gol') setGol(null);
      },
    });
    cena.aoSom = (s: Som) => {
      // chance clara: um instante de câmera lenta entre o pé e o gol
      if (s === 'chute' && (c.pendente?.xg ?? 0) >= 0.16 && ctl.current.prefs.vel === 1 && ctl.current.prefs.animacoes) lento = 0.55;
      if (s === 'trave' && ctl.current.prefs.animacoes) pintor.tremor = 0.5;
      { const q = c.pendente; som.tocar(s, q ? (q.tipo === 'defesa' ? 1 - q.lado : q.lado) === 0 : true); }
      if (s === 'gol' || s === 'defesa' || s === 'quase' || s === 'trave') c.confirmar(); if (s === 'apito') c.apitou();
    };

    // o motor está à frente: o recado espera a tela chegar ao lance
    const ditos = new Set<unknown>();

    const mostrarHora = () => { const h = hora(); if (cronometro.current && cronometro.current.textContent !== h) cronometro.current.textContent = h; };

    const laco = (agora: number) => {
      quadro = requestAnimationFrame(laco); if (agora - antes < QUADRO) return; // num monitor de 144 Hz, metade dos quadros basta e a placa de vídeo respira
      const real = Math.min(0.05, (agora - antes) / 1000); antes = agora;
      const { pausa: ps, prefs: pf } = ctl.current;
      pintor.camera = pf.camera; pintor.nomes = pf.nomes; pintor.comRastro = pf.rastro; pintor.sinais = pf.sinais; pintor.linhas = pf.linhas; pintor.impedimento = pf.impedimento; pintor.escolhido = escolhidoAgora.current; pintor.pecas = { pequenas: 0.84, medias: 1, grandes: 1.2 }[pf.pecas]; const sit0 = situacao(), aperta = tensao(sit0); som.ambiente(pf.som && (!ps || ps === 'penalti'), cena.perigo, ps === 'penalti' ? 0.95 : aperta); pintor.foco = pf.animacoes && !ps ? Math.max(0, (cena.perigo - 0.45) / 0.55) : 0;
      if (Math.abs(aperta - visto) > 0.04) { visto = aperta; const te = pf.animacoes ? aperta : 0; raiz.current?.style.setProperty('--tensao', te.toFixed(2)); raiz.current?.classList.toggle('tenso', te > 0.56); }
      if (!ps && !x.repete && (calma -= real) <= 0) { const q = puxaTorcida(sit0, cena.posse === 0, cena.dado()); calma = q === 'ole' ? 2.6 : 16 + cena.dado() * 16; if (q) som.puxar(q); }
      if (!ps && avisou < 1 && sit0.minuto >= 85 && sit0.minuto < 90) { avisou = 1; if (aperta > 0.45) { setFita(viva.mataMata ? 'Cinco minutos para decidir' : 'Cinco minutos. Um gol muda tudo'); som.momento('subida'); } }
      if (!ps && avisou < 2 && sit0.minuto > 90) { avisou = 2; if (aperta > 0.4) { setFita('Acréscimos'); som.momento('impacto'); } }
      if (x.repete) {
        if (ps === 'usuario') return;
        if (!replay.passo(espelho, real * 0.55) || pf.vel > 1) { x.repete = false; setRepetindo(false); setGol(null); replay.limpar(); }
        else { espelho.t += real; pintor.desenhar(espelho, real, true); return; }
      }
      if (ps && ps !== 'penalti') { pintor.desenhar(cena, real); return; }
      if (lento > 0) lento -= real; const ritmo = lento > 0 ? 0.4 : pf.vel;
      let resta = real * ritmo;
      while (resta > 0) { const d = Math.min(1 / 45, resta); cena.passo(d); replay.gravar(cena, d); resta -= d; }
      if (ps !== 'penalti') {
        const u = c.ultimo;
        if (!cena.ocupada && u?.tipo === 'gol' && !c.pendente && pf.vel === 1 && pf.replay && !c.aberto && u !== x.repetido && replay.iniciar()) { x.repetido = u; x.repete = true; setRepetindo(true); }
        else c.passo(real * ritmo);
      }
      for (const q of viva.reacoes) if (q.n <= c.i && !ditos.has(q)) { ditos.add(q); if (q.n > c.i - 30) setRecado(`${q.lado === meu ? 'Seu time' : viva.clube(q.lado).nomeCurto} ${q.texto}`); }
      mostrarHora(); if (agora - pintado > 500) { fotoAgora.current = []; pintado = agora; pintar(); }
      pintor.desenhar(cena, real * pf.vel);
    };
    quadro = requestAnimationFrame(laco);
    return () => { cancelAnimationFrame(quadro); som.fechar(); cena.aoSom = () => {}; };
  }, [cena, viva, uni, registrar, encerrar]);

  useEffect(() => { if (!gol || repetindo) return; const t = setTimeout(() => setGol(null), 3500); return () => clearTimeout(t); }, [gol, repetindo]);
  useEffect(() => { if (!fita) return; const t = setTimeout(() => setFita(null), 3200); return () => clearTimeout(t); }, [fita]);
  useEffect(() => { if (!recado) return; const t = setTimeout(() => setRecado(null), 5200); return () => clearTimeout(t); }, [recado]);

  const indice = guia.current?.i ?? 0, vista = (l: Lado) => viva.vista(l, guia.current?.i ?? 0), x = r.current, sit = meu === null ? null : viva.mandado(indice), rasc = useRascunho(sit), acabou = pausa === 'fim' || pausa === 'disputa';
  /** Tudo que o gestor faz passa por aqui: a partida é refeita a partir do lance que está na tela. */
  const mandar = (cs: Comando[]) => { const c = guia.current; if (!c || acabou) return false; const ok = viva.comandar(cs, c.corte, cs.some((q) => q.tipo === 'troca' || q.tipo === 'desenho') && pausa !== 'intervalo' ? 'parada' : 'agora'); fotoAgora.current = []; pintar(); return ok; };
  const fazer = () => { const cs = rasc.comandos(), trocas = cs.flatMap((c) => (c.tipo === 'troca' ? [`${viva.jogador(c.entra)?.apelido} no lugar de ${viva.jogador(c.sai)?.apelido}`] : [])); if (mandar(cs)) { toque('aplicar'); setRecado(`${trocas.length ? `Entra ${trocas.join(', ')}` : 'O time vai mudar de posição'}${pausa === 'intervalo' ? '.' : ' quando a bola parar.'}`); } else setRecado('Não dá mais para fazer essa mudança.'); rasc.limpar(); setEscolhido(null); };
  const gritar = (tom: Grito) => { const c = guia.current; if (!c) return; const f = viva.gritar(tom, c.corte); fotoAgora.current = []; setFalando(false); if (f) { toque('aplicar'); setRecado(f.texto); } pintar(); };
  const ordenar = (id: string, o: Ordem | null) => { if (mandar([{ tipo: 'ordem', id, ordem: o }])) toque('aplicar'); };
  const ajustar = (k: EscolhaTatica, v: string) => { if (!mandar([{ tipo: 'tatica', muda: { [k]: v } }])) return; const t = TROCA_TATICA[k][v]; setRecado(t ? `Seu time ganha: ${t.ganha}. O preço: ${t.paga}.` : 'Seu time volta ao equilíbrio.'); };
  const planejar = (plano: PlanoDeJogo) => { if (mandar([{ tipo: 'tatica', muda: { plano } }])) toque('aplicar'); };
  const abrirGerencia = () => { setPausa((p) => p ?? 'usuario'); setGerencia(true); setFalando(false); };
  const voltar = () => { if (rasc.mudou) fazer(); setGerencia(false); setEscolhido(null); setPausa(null); };
  const mudarTrocas = (trocas: 'sugerir' | 'auto' | 'nada') => { mudar({ trocas }); };
  useEffect(() => { if (meu !== null) { if (prefs.trocas === 'auto') viva.automaticas(true); else if (viva.motor.trocasAuto && guia.current) mandar([{ tipo: 'automaticas', liga: false }]); } }, [prefs.trocas, viva]); // eslint-disable-line react-hooks/exhaustive-deps
  const avisosDoTempo = viva.opcoes.condicoes && x.t < 480 && !acabou ? lerCondicoes(viva.opcoes.condicoes, meu) : [];
  const estrelas = Math.max(jogo.comissao.membro('auxiliar').estrelas, jogo.estado.modo.simplificado ? 3 : 1), clara = jogo.estado.modo.sugestaoTatica === 'melhor' || estrelas >= 2, minutoAgora = x.t / 60;
  const bola = ([0, 1] as const).map((l) => vista(l).posseSeg), leituras = meu === null || acabou ? [] : lerPartida({ situacao: (l: Lado) => (l === meu ? { ...vista(l), ...sit!, emCampo: vista(l).emCampo.map((p) => ({ ...p, ordem: sit!.tatica.ordens?.[p.jogador.id] })).filter((p) => sit!.emCampo.some((q) => q.jogador.id === p.jogador.id)) } : vista(l)) } as unknown as Parameters<typeof lerPartida>[0], meu, x.t, { placar: x.placar, xg: [x.num[0].xg, x.num[1].xg], posse: bola[0] + bola[1] ? (100 * bola[0]) / (bola[0] + bola[1]) : 50 }).filter((l) => (l.nivel ?? 1) <= estrelas).map((l) => (estrelas === 1 ? { ...l, acao: undefined } : l));
  const conselho = leituras.find((l) => l.acao && (dispensadas.current.get(l.id) ?? -99) < minutoAgora - 15), dispensar = (id: string) => { dispensadas.current.set(id, minutoAgora); pintar(); };
  const aplicar = (l: Leitura) => { if (mandar(l.acao!)) { toque('aplicar'); setRecado(l.acao!.some((c) => c.tipo === 'troca' || c.tipo === 'desenho') && pausa !== 'intervalo' ? 'Feito. Vale quando a bola parar.' : 'Feito.'); } dispensar(l.id); };
  const sugestao = prefs.trocas === 'sugerir' && !pausa && !gol && !repetindo ? viva.trocasSugeridas()[0] : undefined, automatica = pausa ? null : viva.trocaAutomatica(indice);
  const aceitar = (saiId: string, entraId: string) => { const a = viva.jogador(saiId)?.apelido, b = viva.jogador(entraId)?.apelido; setRecado(mandar([{ tipo: 'troca', sai: saiId, entra: entraId }]) ? `${b} entra no lugar de ${a} quando a bola parar.` : 'Não dá mais para fazer essa troca.'); toque('aplicar'); };
  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return;
      if (e.key === ' ') { e.preventDefault(); setPausa((p) => (p === 'usuario' ? null : p === null ? 'usuario' : p)); }
      if (e.key?.toLowerCase() === 'i') mudar({ impedimento: !prefsAgora().impedimento });
      if (e.key?.toLowerCase() === 'l') mudar({ linhas: !prefsAgora().linhas });
      if (Number(e.key) >= 1 && Number(e.key) <= VELOCIDADE_MAXIMA) mudar({ vel: Number(e.key) });
      if (e.key?.toLowerCase() === 'g' && meu !== null && pausa !== 'fim' && pausa !== 'penalti' && pausa !== 'disputa') { if (gerencia) voltar(); else abrirGerencia(); }
      if (e.key === 'Enter' && rasc.mudou) { e.preventDefault(); fazer(); }
      if (e.key === 'Escape') { e.stopPropagation(); if (falando) setFalando(false); else if (rasc.mudou) rasc.limpar(); else if (escolhido) setEscolhido(null); else if (gerencia && pausa !== 'intervalo') voltar(); }
    };
    window.addEventListener('keydown', t, true); return () => window.removeEventListener('keydown', t, true);
  });
  const bater = (e: EscolhaPenalti) => { cena.cantoPenalti = e.canto; viva.bater(e); setPausa(null); };
  const cobrador = pausa === 'penalti' ? viva.motor.esperandoPenalti?.cobrador : null;
  const tempoDeBola = ([0, 1] as const).map((l) => vista(l).posseSeg), posse = tempoDeBola[0] + tempoDeBola[1] > 0 ? Math.round((tempoDeBola[0] / (tempoDeBola[0] + tempoDeBola[1])) * 100) : 50; // a mesma conta do resultado
  const cores = coresDeBarra(uni[0], uni[1]), barra = (l: 0 | 1) => cores[l];
  const maxRitmo = Math.max(4, ...x.ritmo.map(Math.abs));
  const autor = gol?.id ? viva.jogador(gol.id) : null;
  const minuto = Math.floor(x.t / 60) + 1;
  const rivalAgora = meu === null ? null : vista((1 - meu) as Lado), alvos = rivalAgora ? [...rivalAgora.emCampo].filter((q) => q.vaga.pos !== 'GOL').sort((p, q) => q.vaga.x - p.vaga.x).map((q) => ({ id: q.jogador.id, nome: `${q.jogador.apelido} (${q.vaga.pos})` })) : [];
  const comando: PropsComando | null = sit && meu !== null ? { jogo, viva, sit, rasc, cor: uni[meu].camisa, escolhido, escolher, fazer, ajustar, planejar, ordenar, alvos, parado: acabou, trocas: prefs.trocas, mudarTrocas } : null, doRival = !!escolhido && !!rivalAgora?.emCampo.some((p) => p.jogador.id === escolhido);
  // gols dos outros campos: conta os que mexem com o seu time e, na reta final, todos os da parte de cima e de baixo
  useEffect(() => {
    if (!tabelaViva || meu === null) return; const id = viva.clube(meu).id, tab = tabelaViva.em(minuto, [...x.placar]), pos = tab.findIndex((l) => l.clubeId === id) + 1, antes = posRef.current, novos = tabelaViva.golsEntre(minutoVisto.current, minuto); minutoVisto.current = Math.max(minuto, minutoVisto.current); posRef.current = pos; setPosicao(pos);
    const lugar = (c: string) => tab.findIndex((l) => l.clubeId === c) + 1, g = novos.filter((q) => (antes !== null && pos !== antes) || tabelaViva.reta || Math.min(Math.abs(lugar(q.clubeId) - pos), Math.abs(lugar(q.adversarioId) - pos)) <= 2).at(-1); if (!g || pausa === 'fim') return;
    const mudou = antes !== null && pos !== antes ? (pos < antes ? ` Você sobe para ${pos}º!` : ` Você cai para ${pos}º.`) : '';
    setAlheio({ texto: `Gol em outro campo: ${jogo.clube(g.mandanteId).nomeCurto} ${g.placar[0]} x ${g.placar[1]} ${jogo.clube(g.mandanteId === g.clubeId ? g.adversarioId : g.clubeId).nomeCurto}, ${jogo.estado.jogadores[g.jogadorId]?.apelido ?? jogo.clube(g.clubeId).nomeCurto}.${mudou}`, tom: !mudou ? '' : pos < antes! ? 'bom' : 'ruim' });
  }, [minuto]); // eslint-disable-line react-hooks/exhaustive-deps
  // o aviso some no próprio tempo: preso ao minuto, em 2x ou mais ele nunca saía da tela
  useEffect(() => { if (!alheio) return; const t = setTimeout(() => setAlheio(null), 4600); return () => clearTimeout(t); }, [alheio]);
  useEffect(() => { if (pausa === 'fim') setAlheio(null); }, [pausa]);
  const n1 = (v: number) => v.toFixed(1).replace('.', ',');
  /** Quem saiu feliz: nos pênaltis, na soma da ida e volta ou no placar do dia. */
  const soma = viva.opcoes.vantagem ?? [0, 0], passou = meu !== null && (viva.disputa ? viva.disputa.vencedor === meu : x.placar[meu] + soma[meu] > x.placar[1 - meu] + soma[1 - meu]);
  const decisao = / · Final$/i.test(viva.titulo), porQue = useMemo(() => { if (pausa !== 'fim' || meu === null || viva.disputa?.vencedor === meu || (viva.opcoes.vantagem && passou)) return []; const d = diferencaDeAtributos(viva.entradas[0], viva.entradas[1]); return porQueNaoGanhou(viva.concluir(), meu, viva.clube(meu).id, (meu === 0 ? d : -d) + (viva.opcoes.neutro ? 0 : meu === 0 ? 2 : -2), (id) => viva.jogador(id)?.apelido ?? ''); }, [pausa, viva, meu]);

  return (
    <div ref={raiz} className={`jogo-vivo${meu !== null ? ' com-comando' : ''}`} role="dialog" aria-label={`Partida ao vivo: ${viva.mandante.nome} x ${viva.visitante.nome}`}>
      <div className="jv-campo">
        <canvas ref={tela} aria-hidden="true" onClick={(e) => { const q = e.currentTarget.getBoundingClientRect(), a = pintorRef.current?.sob(cena, e.clientX - q.left, e.clientY - q.top); escolher(a && a.id !== escolhido ? a.id : null); if (a) toque('abrir'); }} onMouseMove={(e) => { const q = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.cursor = pintorRef.current?.sob(cena, e.clientX - q.left, e.clientY - q.top) ? 'var(--mao)' : 'var(--seta)'; }} />
        <div className="jv-placar">
          <Escudo clube={viva.mandante} tamanho={30} /><b>{viva.mandante.nomeCurto}</b>
          <span className="jv-gols num">{x.placar[0]}<i>:</i>{x.placar[1]}{viva.opcoes.vantagem && <small title="Soma da ida e da volta">{x.placar[0] + viva.opcoes.vantagem[0]} a {x.placar[1] + viva.opcoes.vantagem[1]} na soma</small>}</span>
          <b>{viva.visitante.nomeCurto}</b><Escudo clube={viva.visitante} tamanho={30} />
          {pausa === 'fim' || pausa === 'intervalo' || pausa === 'disputa' ? <span className="jv-tempo num">{pausa === 'fim' ? 'Fim' : pausa === 'disputa' ? 'Pênaltis' : x.tempo === 3 ? 'Prorrogação' : 'Intervalo'}</span> : <span key="relogio" className="jv-tempo num" ref={cronometro}>{hora()}</span>}
          {posicao !== null && <span className="jv-pos num" title="Sua posição na tabela com os resultados de agora">{posicao}º na tabela</span>}
          {prefs.vel > 1 && !pausa && <span className="jv-vel num">{prefs.vel}x</span>}
        </div>
        <p className="jv-titulo">{viva.titulo}{viva.opcoes.condicoes && <small>{resumoCondicoes(viva.opcoes.condicoes)}</small>}</p>
        <i className="jv-aperto" aria-hidden="true" />
        {meu !== null && !pausa && <Beirada jogo={jogo} cores={viva.clube(meu).cores} saldo={x.placar[meu] - x.placar[1 - meu]} minuto={Math.floor(x.t / 60) + 1} gol={gol ? (gol.lado === meu ? 'meu' : 'deles') : null} />}
        {repetindo && <div className="jv-replay">Replay</div>}
        {alheio && !gol && !repetindo && <div className={`jv-alheio ${alheio.tom}`} role="status">{alheio.texto}</div>}
        {fita && !gol && <div className="jv-fita" role="status">{fita}</div>}
        {pulando && !pausa && <div className="jv-pulo"><span className="num">{relogio()}</span> O jogo segue. Próximo lance de perigo já vem…</div>}
        {recado && <div className="jv-recado" role="status">{recado}</div>}
        {automatica ? (
          <div className="jv-troca" role="status"><Dupla jogo={jogo} viva={viva} sai={automatica.sai} entra={automatica.entra} titulo="A comissão vai trocar" /><div className="acoes"><button className="btn" onClick={() => { mudarTrocas('nada'); setRecado('Certo: as trocas agora são com você.'); }}>Não, deixe comigo</button></div></div>
        ) : sugestao ? (
          <div className="jv-troca" role="status"><Dupla jogo={jogo} viva={viva} sai={sugestao.sai.id} entra={sugestao.entra.id} titulo="Hora de trocar?" nota={`${sugestao.pos} ${jogo.overallVisto(sugestao.entra, sugestao.pos)}`} folego={sugestao.cond} /><div className="acoes"><button className="btn primario" onClick={() => aceitar(sugestao.sai.id, sugestao.entra.id)}>Trocar</button><button className="btn" title="Escolher outro reserva" onClick={() => { setAba('time'); setEscolhido(sugestao.sai.id); viva.recusarTroca(sugestao.sai.id, sugestao.cond); }}>Outro</button><button className="btn" onClick={() => { viva.recusarTroca(sugestao.sai.id, sugestao.cond); pintar(); }}>Agora não</button></div></div>
        ) : conselho && !pausa && !gol && !repetindo ? <div className="jv-assist"><Conselho l={conselho} dica={clara} aplicar={aplicar} dispensar={() => dispensar(conselho.id)} abrir={conselho.jogadorId ? () => escolher(conselho.jogadorId!) : undefined} /></div> : null}
        {gol && !repetindo && (
          <>{(meu === null || gol.lado === meu) && <Fogos key={`${x.placar}`} cores={[...viva.clube(gol.lado).cores, '#ffffff']} forca={gol.forte ? 1.4 : 0.6} segundos={gol.forte ? 3 : 1.6} />}
          <div className={`jv-gol${gol.forte ? ' forte' : ''}`} style={{ ['--cor' as string]: uni[gol.lado].camisa, ['--tinta' as string]: uni[gol.lado].numero }}>
            {autor && <FotoJogador jogo={jogo} j={autor} tamanho={84} />}
            <div><strong>{gol.titulo}</strong><span>{autor?.apelido}{gol.assist ? `, com passe de ${viva.jogador(gol.assist)?.apelido}` : ''}</span>{gol.vale && <em>{gol.vale}</em>}</div>
          </div></>
        )}
        {cobrador && (
          <div className="jv-cartao">
            <h2>Pênalti! {cobrador.apelido} vai bater</h2>
            <p className="mudo">Clique onde ele vai bater.</p>
            <EscolhaDoPenalti aoBater={bater} />
          </div>
        )}
        {pausa === 'intervalo' && !gerencia && (
          <div className="jv-cartao jv-intervalo" role="dialog" aria-label={x.tempo === 3 ? 'Antes da prorrogação' : 'Intervalo'}>
            <span className="mudo">{x.tempo === 3 ? 'Tudo igual: prorrogação' : 'Intervalo'}</span>{x.tempo === 3 && <p className="mudo" style={{ margin: 0 }}>Dois tempos de 15 minutos e uma troca a mais.</p>}
            <div className="jv-int-placar"><Escudo clube={viva.mandante} tamanho={46} /><b className="num">{x.placar[0]} a {x.placar[1]}</b><Escudo clube={viva.visitante} tamanho={46} /></div>
            <dl>{([['Chutes', x.num[0].chutes, x.num[1].chutes], ['Gols esperados', n1(x.num[0].xg), n1(x.num[1].xg)], ['Posse', `${posse}%`, `${100 - posse}%`]] as [string, string | number, string | number][]).map(([n, a, b]) => <div key={n}><dd className="num">{a}</dd><dt>{n}</dt><dd className="num">{b}</dd></div>)}</dl>
            <div className="linha-acoes">{comando && <button className="btn" onClick={() => setGerencia(true)}>Gerenciar o time</button>}<button className="btn primario" onClick={() => setPausa(null)}>Continuar o jogo</button></div>
          </div>
        )}
        {pausa === 'usuario' && comando && !gerencia && <button className="btn jv-gerenciar" onClick={() => setGerencia(true)} title="Tecla G">Ver o time inteiro e o adversário</button>}
        {pausa === 'disputa' && viva.disputa && <Penaltis jogo={jogo} viva={viva} disputa={viva.disputa} cores={uni} aoFim={encerrar} />}
        {pausa === 'fim' && (
          <div className={`jv-cartao${passou ? ' venceu' : ''}`}>
            {passou && meu !== null && <Fogos cores={[...viva.clube(meu).cores, '#ffd75e']} forca={0.6} segundos={3} />}
            <h2>{meu !== null && viva.disputa ? (viva.disputa.vencedor === meu ? (decisao ? 'Campeão nos pênaltis!' : 'Classificado nos pênaltis!') : decisao ? 'Vice nos pênaltis' : 'Fora nos pênaltis') : meu !== null && viva.opcoes.vantagem ? (passou ? (decisao ? 'Campeão na soma!' : 'Passou na soma!') : decisao ? 'Vice na soma' : 'Fora na soma') : meu === null || x.placar[0] === x.placar[1] ? 'Fim de jogo' : x.placar[meu] > x.placar[1 - meu] ? 'Vitória!' : 'Não deu dessa vez'}</h2>
            <p className="jv-final"><Escudo clube={viva.mandante} tamanho={64} /><span className="num">{x.placar[0]} a {x.placar[1]}{viva.opcoes.vantagem && <small>Na soma: {x.placar[0] + viva.opcoes.vantagem[0]} a {x.placar[1] + viva.opcoes.vantagem[1]}</small>}{viva.disputa && <small>{viva.disputa.placar[0]} a {viva.disputa.placar[1]} nos pênaltis</small>}</span><Escudo clube={viva.visitante} tamanho={64} /></p>
            {porQue.length > 0 && <div className="jv-porque"><h3>{x.placar[0] === x.placar[1] ? 'Por que não ganhamos' : 'Por que perdemos'}</h3>{porQue.map((f) => <p key={f}>{f}</p>)}</div>}
            <button className="btn primario grande-btn" onClick={aoFim} autoFocus>Continuar</button>
          </div>
        )}
      </div>

      <aside className="jv-lado">
        <div className="abas" role="tablist">
          {([...(meu !== null ? [['time', 'Comando'], ['plano', 'Como jogar']] : []), ['lances', 'Lances'], ['numeros', 'Números']] as ['lances' | 'time' | 'plano' | 'numeros', string][]).map(([id, n]) => <button key={id} role="tab" aria-selected={aba === id} className={`chip ${aba === id ? 'ativo' : ''}`} onClick={() => setAba(id)}>{n}</button>)}
        </div>
        {aba === 'lances' && (leituras.length > 0 || avisosDoTempo.length > 0) && <div className="jv-leitura">{avisosDoTempo.map((x) => <p key={x} className="jv-tempo-aviso">{x}</p>)}{leituras.slice(0, 2).map((l) => <Conselho key={l.id} l={l} dica={clara} aplicar={aplicar} abrir={l.jogadorId ? () => escolher(l.jogadorId!) : undefined} />)}</div>}
        {aba === 'lances' && <div className="jv-lances">{lances.map((l) => <div key={l.id} className={`lance-vivo ev-${l.tipo} ${l.tipo === 'gol' ? (meu === null || l.lado === meu ? 'meu' : 'deles') : ''}`}><span className="min num">{l.min}</span><span>{l.texto}</span></div>)}</div>}
        {aba === 'time' && comando && (doRival ? <FichaRival jogo={jogo} viva={viva} vista={vista} meu={meu!} id={escolhido!} ordenar={ordenar} fechar={() => setEscolhido(null)} fim={acabou} /> : <div className="cm-lado"><BarraTatica {...comando} /><QuadroDoTime {...comando} /><FuncaoDoJogador {...comando} /></div>)}
        {aba === 'plano' && comando && <div className="cm-lado"><PlanoDeJogoPainel t={comando.sit.tatica} aoAjustar={ajustar} aoPlano={planejar} parado={acabou} compacto /></div>}
        {aba === 'numeros' && (
          <div className="jv-numeros">
            <p className="mudo">Quem pressionou mais, a cada 5 minutos</p>
            <div className="jv-ritmo" aria-hidden="true">{x.ritmo.map((v, i) => <i key={i}><b style={v >= 0 ? { bottom: '50%', height: `${(v / maxRitmo) * 48}%`, background: barra(0) } : { top: '50%', height: `${(-v / maxRitmo) * 48}%`, background: barra(1) }} /></i>)}</div>
            {([['Posse', posse, 100 - posse, '%'], ['Finalizações', x.num[0].chutes, x.num[1].chutes, ''], ['No alvo', x.num[0].alvo, x.num[1].alvo, ''], ['Gols esperados', x.num[0].xg, x.num[1].xg, 'xg'], ['Escanteios', x.num[0].esc, x.num[1].esc, ''], ['Faltas', x.num[0].faltas, x.num[1].faltas, '']] as [string, number, number, string][]).map(([n, a, b, u]) => { const f = (v: number) => (u === 'xg' ? v.toFixed(1).replace('.', ',') : `${v}${u}`), p = a + b > 0 ? (a / (a + b)) * 100 : 50; return <div key={n} className="jv-num"><b className="num">{f(a)}</b><span>{n}</span><b className="num">{f(b)}</b><i><i style={{ width: `${p}%`, background: barra(0) }} /><i style={{ width: `${100 - p}%`, background: barra(1) }} /></i></div>; })}
            {viva.outros.length > 0 && <><h3>Outros jogos</h3>{viva.outros.slice(0, 12).map((p) => { const g = (p.gols ?? []).filter((q) => q.minuto <= minuto || pausa === 'fim'); return <div key={p.id} className="outro"><span>{jogo.clube(p.mandanteId).nomeCurto}</span><span className="num">{g.filter((q) => q.clubeId === p.mandanteId).length} : {g.filter((q) => q.clubeId === p.visitanteId).length}</span><span>{jogo.clube(p.visitanteId).nomeCurto}</span></div>; })}</>}
          </div>
        )}
      </aside>

      <footer className="jv-controles">
        <button className="jv-play" onClick={() => setPausa((p) => (p === 'usuario' ? null : p === null ? 'usuario' : p))} disabled={!!pausa && pausa !== 'usuario'} aria-label={pausa === 'usuario' ? 'Continuar' : 'Pausar'} title="Espaço">{pausa === 'usuario' ? '▶' : '❚❚'}</button>
        <Velocidade valor={prefs.vel} aoMudar={(vel) => mudar({ vel })} />
        <div className="segmento" role="group" aria-label="O que mostrar"><button aria-pressed={modo === 'corrido'} onClick={() => setModo('corrido')}>Jogo corrido</button><button aria-pressed={modo === 'momentos'} onClick={() => setModo('momentos')}>Só os momentos</button></div>
        <button className={`chip ${prefs.camera === 'perto' ? 'ativo' : ''}`} aria-pressed={prefs.camera === 'perto'} title={prefs.camera === 'perto' ? 'Voltar a ver o campo todo' : 'Acompanhar a bola de perto'} onClick={() => mudar({ camera: prefs.camera === 'perto' ? 'campo' : 'perto' })}>Câmera perto</button>
        <button className={`chip ${prefs.linhas ? 'ativo' : ''}`} aria-pressed={prefs.linhas} title="Mostra ou esconde as linhas de defesa e os triângulos (tecla L)" onClick={() => mudar({ linhas: !prefs.linhas })}>Linhas</button>
        <button className={`chip ${prefs.impedimento ? 'ativo' : ''}`} aria-pressed={prefs.impedimento} title="A linha do penúltimo defensor. A bandeira laranja marca quem está à frente dela: se receber agora, é impedimento (tecla I)" onClick={() => mudar({ impedimento: !prefs.impedimento })}>Impedimento</button>
        <button className={`chip ${prefs.som ? 'ativo' : ''}`} title={prefs.som ? 'Desligar o som' : 'Ligar o som'} aria-pressed={prefs.som} onClick={() => mudar({ som: !prefs.som })}>Som</button>
        <span className="espaco" />
        {comando && !acabou && meu !== null && x.t / 60 >= 85 && x.placar[meu] + (viva.opcoes.vantagem?.[meu] ?? 0) < x.placar[1 - meu] + (viva.opcoes.vantagem?.[1 - meu] ?? 0) && <button className={`btn${tudo ? ' ativo' : ' primario'}`} aria-pressed={tudo} title="Na próxima falta ou escanteio perto da área, até o goleiro sobe. Se perder a bola, o seu gol fica vazio." onClick={() => { setTudo(!tudo); viva.comandar([{ tipo: 'tudo', liga: !tudo }], guia.current?.corte ?? viva.eventos.length); }}>{tudo ? 'Todos na área!' : 'Todos na área'}</button>}
        {comando && !acabou && pausa !== 'intervalo' && <div className="jv-falar">{falando && <div className="jv-balao"><Falas viva={viva} aoFalar={gritar} /></div>}<button className={`btn${falando ? ' ativo' : ''}`} aria-expanded={falando} onClick={() => setFalando(!falando)}><span>Falar<span className="jv-mais"> com o time</span></span>{viva.esperaDoGrito() > 0 ? ` (${viva.esperaDoGrito()}')` : ''}</button><button className="btn" onClick={abrirGerencia} title="Tecla G">Gerenciar</button></div>}
        {pausa !== 'fim' && pausa !== 'disputa' && <button className="btn" onClick={direto}>Ir ao resultado</button>}
      </footer>
      {gerencia && comando && rivalAgora && <Gerencia {...comando} titulo={pausa === 'intervalo' ? (x.tempo === 3 ? 'Antes da prorrogação' : 'Intervalo') : `Pausa aos ${relogio()}`} placar={`${x.placar[0]} a ${x.placar[1]}`} indice={indice} rival={rivalAgora} ladoRival={(1 - meu!) as Lado} leituras={leituras.slice(0, 3)} aplicar={aplicar} aoFalar={gritar} voltar={voltar} rotuloVoltar={rasc.mudou ? 'Fazer e voltar' : pausa === 'intervalo' ? 'Começar o segundo tempo' : 'Voltar ao jogo'} vestiario={pausa === 'intervalo'} numeros={[['Chutes', `${x.num[0].chutes}`, `${x.num[1].chutes}`], ['Gols esperados', n1(x.num[0].xg), n1(x.num[1].xg)], ['Posse', `${posse}%`, `${100 - posse}%`]]} />}
    </div>
  );
}

/** Um jogador do adversário durante a partida: como está indo e quem manda colar nele. */
function FichaRival({ jogo, viva, vista, meu, id, ordenar, fechar, fim }: { jogo: Jogo; viva: PartidaViva; vista: (l: Lado) => ReturnType<PartidaViva['vista']>; meu: Lado; id: string; ordenar: (id: string, o: Ordem | null) => void; fechar: () => void; fim: boolean }) {
  const eu = vista(meu), a = vista((1 - meu) as Lado).emCampo.find((x) => x.jogador.id === id); if (!a) return null;
  const [g, q] = a.duelos, marcadores = eu.emCampo.filter((x) => !['GOL', 'ATA', 'PD', 'PE'].includes(x.vaga.pos)).sort((x, y) => y.jogador.atr.marcacao + y.cond / 4 - x.jogador.atr.marcacao - x.cond / 4).slice(0, 4), jaCola = eu.emCampo.find((x) => x.ordem?.defesa === 'marcar' && x.ordem.marca === id);
  return (
    <div className="jv-ficha">
      <header><FotoJogador jogo={jogo} j={a.jogador} tamanho={64} /><div><strong>{a.jogador.apelido}</strong><span>{a.vaga.pos}, {viva.clube((1 - meu) as Lado).nomeCurto}</span></div><b className="num">{a.nota.toFixed(1).replace('.', ',')}</b><button className="pj-fechar" onClick={fechar} aria-label="Voltar ao seu time">✕</button></header>
      <dl><div><dt>Fôlego</dt><dd className={a.cond < 58 ? 'neg' : ''}>{a.cond}%</dd></div><div><dt>Duelos</dt><dd>{g} de {g + q}</dd></div><div><dt>Toques</dt><dd>{a.toques}</dd></div><div><dt>Perdas</dt><dd>{a.perdas}</dd></div></dl>
      {!fim && a.vaga.pos !== 'GOL' && (jaCola ? <><p className="jv-dica">{jaCola.jogador.apelido} está colado nele.</p><button className="btn" onClick={() => ordenar(jaCola.jogador.id, { defesa: 'normal' })}>Soltar a marcação</button></> : <><h3>Mandar alguém colar nele</h3><div className="jv-colar">{marcadores.map((x) => <button key={x.jogador.id} className="jv-jog" onClick={() => ordenar(x.jogador.id, { defesa: 'marcar', marca: id })}><FotoJogador jogo={jogo} j={x.jogador} tamanho={34} /><span className="pos">{x.vaga.pos}</span><span className="nome">{x.jogador.apelido}</span><b className="num">{Math.round(x.jogador.atr.marcacao / 5)}</b></button>)}</div><p className="mudo">O número é a marcação de cada um, de 1 a 20.</p></>)}
    </div>
  );
}
/** Quem sai e quem entra, com foto. */
function Dupla({ jogo, viva, sai, entra, titulo, nota, folego }: { jogo: Jogo; viva: PartidaViva; sai: string; entra: string; titulo: string; nota?: string; folego?: number }) {
  const a = viva.jogador(sai), b = viva.jogador(entra); if (!a || !b) return null;
  return <><strong className="jv-troca-titulo">{titulo}</strong><div className="jv-dupla"><span><FotoJogador jogo={jogo} j={a} tamanho={64} /><b>{a.apelido}</b><small className="neg">Sai{folego !== undefined ? `, fôlego ${folego}%` : ''}</small></span><i aria-hidden="true">⇄</i><span><FotoJogador jogo={jogo} j={b} tamanho={64} /><b>{b.apelido}</b><small className="pos">Entra{nota ? ` de ${nota}` : ''}</small></span></div></>;
}

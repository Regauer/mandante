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
import { MedidorTatica } from '../medidor-tatica';
import { TROCA_TATICA, type EscolhaTatica } from '../../nucleo/tatica/efeitos';
import { narrar } from './narracao';
import { SomPartida } from './som';

interface Lance { id: number; min: string; texto: string; tipo: string; lado: Lado }
interface Num { chutes: number; alvo: number; xg: number; esc: number; faltas: number; passes: number }
type Pausa = 'usuario' | 'intervalo' | 'penalti' | 'fim' | null;
/** Segundos de jogo por segundo de tela no jogo corrido em 1x. */
const NIVEIS: [string, string][] = [['baixa', 'Baixa'], ['media', 'Média'], ['alta', 'Alta']];
const AJUSTES: [EscolhaTatica, string, [string, string][]][] = [['mentalidade', 'Postura', [['defensiva', 'Defensiva'], ['equilibrada', 'Normal'], ['ofensiva', 'Ofensiva']]], ['pressao', 'Pressão', NIVEIS], ['linha', 'Linha', NIVEIS], ['ritmo', 'Ritmo', [['lento', 'Lento'], ['normal', 'Normal'], ['rapido', 'Rápido']]]];

const RITMO_CORRIDO = 12;

const zero = (): Num => ({ chutes: 0, alvo: 0, xg: 0, esc: 0, faltas: 0, passes: 0 });
const seg = (e: EventoPartida) => (e.min - 1) * 60 + e.seg;

/** Vale parar para mostrar? Chances reais, cartões, lesões, pênaltis e o apito. */
function momento(e: EventoPartida): boolean {
  const k = { grandes: 2.2, normal: 1, todas: 0.25 }[prefsAgora().chances];
  if (['gol', 'penalti', 'vermelho', 'lesao', 'intervalo', 'fim', 'inicio'].includes(e.tipo)) return true;
  if (e.tipo === 'defesa') return (e.xg ?? 1) >= 0.04 * k;
  if (e.tipo === 'fora') return (e.xg ?? 1) >= 0.056 * k;
  return e.tipo === 'bloqueio' && (e.xg ?? 0) >= 0.1 * k;
}
const NARRA = new Set(['inicio', 'intervalo', 'fim', 'gol', 'defesa', 'fora', 'bloqueio', 'amarelo', 'vermelho', 'lesao', 'substituicao', 'penalti', 'escanteio']);
const CHUTE = new Set(['gol', 'defesa', 'fora', 'bloqueio']);

export function AoVivo({ jogo, viva, aoFim }: { jogo: Jogo; viva: PartidaViva; aoFim: () => void }) {
  const prefs = usePrefs();
  const [pausa, setPausa] = useState<Pausa>(null);
  const [lances, setLances] = useState<Lance[]>([]);
  const [gol, setGol] = useState<{ lado: Lado; id?: string; assist?: string } | null>(null);
  const [repetindo, setRepetindo] = useState(false);
  const [pulando, setPulando] = useState(false);
  const [aba, setAba] = useState<'lances' | 'time' | 'numeros'>('lances');
  const [sai, setSai] = useState<string | null>(null);
  const [recado, setRecado] = useState<string | null>(null);
  const [, pintar] = useReducer((x: number) => x + 1, 0);
  const tela = useRef<HTMLCanvasElement>(null);
  const meu = viva.meuLado;

  // tudo que muda a cada quadro fica fora do React
  const r = useRef({ i: 0, t: 0, mostra: 0, tempo: 1, placar: [0, 0] as [number, number], num: [zero(), zero()] as [Num, Num], ritmo: new Array<number>(20).fill(0), aberto: false, pendente: null as EventoPartida | null, ultimo: null as EventoPartida | null, pulo: false, ambiente: -999, vivo: 0, ate: 0, repete: false, seq: 0 });
  const ctl = useRef({ pausa: null as Pausa, prefs });
  ctl.current = { pausa, prefs };
  const uni = useMemo(() => uniformes(viva.mandante.cores, viva.visitante.cores), [viva]);
  const cena = useMemo(() => new Cena(([0, 1] as const).map((l) => { const vagas = vagasDaTatica(viva.entradas[l].tatica); return { clube: viva.clube(l), jogadores: viva.inicial[l].map((t) => ({ jogador: t.jogador, vaga: vagas[t.vaga] })) }; })), [viva]);

  const relogio = () => { const x = r.current, m = Math.floor(x.t / 60) + 1, teto = x.tempo === 1 ? 45 : 90; return m > teto ? `${teto}+${m - teto}'` : `${m}'`; };
  /** Relógio do placar: anda sem parar, em minutos e segundos, no ritmo da velocidade escolhida. */
  const cronometro = useRef<HTMLSpanElement>(null);
  const hora = () => { const s = Math.max(0, Math.floor(r.current.mostra)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

  /** O lance aconteceu: narração, placar e números. */
  const registrar = useCallback((e: EventoPartida, mudo = false) => {
    const x = r.current;
    x.t = Math.max(x.tempo === 2 ? 2700 : 0, seg(e)); x.ultimo = e;
    if (e.tipo === 'intervalo') { x.tempo = 2; }
    const n = x.num[e.lado], faixa = Math.min(19, Math.floor(x.t / 300) + (x.tempo === 2 ? 1 : 0)), sinal = (l: number) => (l === 0 ? 1 : -1);
    if (CHUTE.has(e.tipo)) { const l = (e.tipo === 'defesa' || e.tipo === 'bloqueio' ? 1 - e.lado : e.lado) as Lado; x.num[l].chutes++; x.num[l].xg += e.xg ?? 0; if (e.tipo === 'gol' || e.tipo === 'defesa') x.num[l].alvo++; x.ritmo[faixa] += sinal(l) * (2 + (e.xg ?? 0) * 6); }
    if (e.tipo === 'escanteio') { n.esc++; x.ritmo[faixa] += sinal(e.lado); }
    if (e.tipo === 'falta') n.faltas++;
    if (e.tipo === 'passe') { n.passes++; if (e.lado === 0 ? e.x >= 8 : e.x <= 3) x.ritmo[faixa] += sinal(e.lado) * 0.2; }
    if (e.tipo === 'gol') { x.placar[e.lado]++; if (!mudo) setGol({ lado: e.lado, id: e.jogadorId, assist: e.outroId }); }
    const texto = narrar(viva.jogador, e, x.seq, (l) => viva.clube(l).nomeCurto);
    const ambiente = !NARRA.has(e.tipo) && !mudo && x.t - x.ambiente > 100;
    if (texto && (NARRA.has(e.tipo) || ambiente)) { if (ambiente) x.ambiente = x.t; const l: Lance = { id: x.seq, min: ['inicio', 'intervalo', 'fim'].includes(e.tipo) ? '' : relogio(), texto, tipo: e.tipo, lado: e.lado }; setLances((a) => [l, ...a].slice(0, 90)); }
    x.seq++;
    if (!mudo) pintar();
  }, [viva]);

  const encerrar = useCallback(() => { viva.concluir(); setGol(null); setRepetindo(false); setPulando(false); setPausa('fim'); setAba('numeros'); pintar(); }, [viva]);

  const direto = () => {
    const x = r.current; viva.terminar(); if (x.pendente) registrar(x.pendente, true); x.pendente = null; x.repete = false;
    while (x.i < viva.eventos.length) { const e = viva.eventos[x.i++]; cena.aplicarSemMostrar(e, viva.jogador); registrar(e, true); }
    encerrar();
  };

  useEffect(() => {
    const cv = tela.current!; const som = new SomPartida(viva.mandante.estadio.capacidade >= 12000); const replay = new Replay();
    const pintor = new Pintor(cv, uni, [...viva.mandante.cores, ...viva.visitante.cores]);
    const espelho = Object.assign(Object.create(Object.getPrototypeOf(cena)), cena) as Cena;
    const x = r.current;
    let quadro = 0, antes = performance.now(), contagem = 0;
    cena.aoSom = (s: Som) => {
      { const q = x.pendente; som.tocar(s, q ? (q.tipo === 'defesa' ? 1 - q.lado : q.lado) === 0 : true); }
      if (x.pendente && (s === 'gol' || s === 'defesa' || s === 'quase' || s === 'trave')) { const e = x.pendente; x.pendente = null; registrar(e); }
    };

    viva.motor.aoReagir = (lado, texto) => { if (lado !== meu) setRecado(`${viva.clube(lado).nomeCurto} ${texto}`); };

    const mostrar = (e: EventoPartida) => {
      if (e.tipo === 'inicio') cena.saida(0);
      if (x.ultimo?.tipo === 'gol' && !x.aberto) cena.saida((1 - x.ultimo.lado) as Lado);
      if (x.ultimo?.tipo === 'intervalo') cena.saida(1);
      x.aberto = false;
      cena.executar(e, viva.eventos.slice(x.i, x.i + 4), viva.jogador);
      if (CHUTE.has(e.tipo) && e.tipo !== 'bloqueio') x.pendente = e; else registrar(e);
      if (e.tipo === 'intervalo') setPausa('intervalo');
      if ((e.tipo === 'amarelo' || e.tipo === 'vermelho') && e.lado === 0) som.reclamar();
      if (e.tipo === 'fim') { som.fim(x.placar[0] - x.placar[1]); encerrar(); }
      if (e.tipo !== 'gol') setGol(null);
    };

    /** Escolhe o próximo lance a mostrar. Em "melhores momentos", o relógio corre até a próxima chance. */
    const proximo = (dt: number) => {
      if (x.pendente) { const e = x.pendente; x.pendente = null; registrar(e); }
      viva.preparar(x.i);
      let e = viva.eventos[x.i];
      if (!e) { if (viva.motor.esperandoPenalti) setPausa('penalti'); return; }
      const limite = x.t + dt * 75;
      const corrido = ctl.current.prefs.modo === 'corrido';
      if (corrido) {
        if (!x.pulo && seg(e) < x.vivo * RITMO_CORRIDO - 50) x.ate = seg(e) + 260;
        if (!(x.pulo || x.ate > seg(e)) || seg(e) >= x.ate) { if (x.pulo) { x.pulo = false; setPulando(false); cena.abrir(e); x.aberto = true; replay.limpar(); } x.ate = 0; x.i++; mostrar(e); return; }
      }
      for (;;) {
        if (corrido && seg(e) >= x.ate) return;
        let alvo = -1;
        for (let k = x.i; k < Math.min(x.i + 9, viva.eventos.length); k++) if (momento(viva.eventos[k])) { alvo = k; break; }
        const inicio = alvo < 0 ? Infinity : ['intervalo', 'fim', 'inicio', 'vermelho', 'lesao'].includes(viva.eventos[alvo].tipo) ? alvo : alvo - 5;
        if (x.i >= inicio) {
          x.ate = 0;
          if (x.pulo) { x.pulo = false; setPulando(false); if (!['intervalo', 'fim'].includes(e.tipo)) { cena.abrir(e); x.aberto = true; replay.limpar(); } }
          x.i++; mostrar(e); return;
        }
        if (!x.pulo) { x.pulo = true; setPulando(true); }
        if (seg(e) > limite && x.ultimo?.tipo !== 'intervalo') { x.t = limite; cena.seguir(e.lado); if (++contagem % 6 === 0) pintar(); return; }
        cena.aplicarSemMostrar(e, viva.jogador); registrar(e, true); x.i++;
        viva.preparar(x.i); e = viva.eventos[x.i];
        if (!e) return;
      }
    };

    /** Leva o relógio até a hora do próximo lance, de forma contínua. `dt` já vem multiplicado pela velocidade. */
    const andarRelogio = (dt: number) => {
      const e = viva.eventos[x.i], alvo = Math.max(x.t, e && e.tipo !== 'fim' ? seg(e) : x.t);
      if (x.mostra < x.t - 90 || x.mostra > alvo + 30) x.mostra = x.t; // o jogo adiantou ou mudou de tempo
      x.mostra = Math.min(Math.max(alvo, x.mostra), x.mostra + Math.max(dt, (alvo - x.mostra) * (1 - Math.exp(-dt / 1.6))));
      const h = hora(); if (cronometro.current && cronometro.current.textContent !== h) cronometro.current.textContent = h;
    };

    const laco = (agora: number) => {
      quadro = requestAnimationFrame(laco);
      const real = Math.min(0.05, (agora - antes) / 1000); antes = agora;
      const { pausa: ps, prefs: pf } = ctl.current;
      pintor.camera = pf.camera; pintor.nomes = pf.nomes; pintor.comRastro = pf.rastro; pintor.pecas = { pequenas: 0.84, medias: 1, grandes: 1.2 }[pf.pecas]; som.ambiente(pf.som && (!ps || ps === 'penalti'), cena.perigo);
      if (x.repete) {
        if (ps === 'usuario') return;
        if (!replay.passo(espelho, real * 0.55) || pf.vel > 1) { x.repete = false; setRepetindo(false); setGol(null); replay.limpar(); }
        else { espelho.t += real; pintor.desenhar(espelho, real, true); return; }
      }
      if (ps && ps !== 'penalti') { pintor.desenhar(cena, real); return; }
      let resta = real * pf.vel;
      x.vivo += resta; andarRelogio(resta);
      while (resta > 0) { const d = Math.min(1 / 45, resta); cena.passo(d); replay.gravar(cena, d); resta -= d; }
      if (!cena.ocupada && ps !== 'penalti') {
        if (x.ultimo?.tipo === 'gol' && !x.pendente && pf.vel === 1 && pf.replay && !x.aberto && x.ultimo !== ultimoRepetido && replay.iniciar()) { ultimoRepetido = x.ultimo; x.repete = true; setRepetindo(true); }
        else proximo(real * pf.vel);
      }
      pintor.desenhar(cena, real * pf.vel);
    };
    let ultimoRepetido: EventoPartida | null = null;
    quadro = requestAnimationFrame(laco);
    return () => { cancelAnimationFrame(quadro); som.fechar(); cena.aoSom = () => {}; };
  }, [cena, viva, uni, registrar, encerrar]);

  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === ' ') { e.preventDefault(); setPausa((p) => (p === 'usuario' ? null : p === null ? 'usuario' : p)); }
      if (['1', '2', '3'].includes(e.key)) mudar({ vel: Number(e.key) });
      if (e.key === 'Escape') e.stopPropagation();
    };
    window.addEventListener('keydown', t, true); return () => window.removeEventListener('keydown', t, true);
  });
  useEffect(() => { if (!recado) return; const t = setTimeout(() => setRecado(null), 4200); return () => clearTimeout(t); }, [recado]);

  const x = r.current, sit = meu === null ? null : viva.motor.situacao(meu);
  const gritar = (tom: Grito) => { const f = viva.gritar(tom); if (f) { setRecado(`${f.deu ? 'Deu certo!' : 'Não deu certo.'} ${f.texto}`); pintar(); } };
  const ajustar = (k: EscolhaTatica, v: string) => { if (meu === null) return; viva.motor.mudarTatica(meu, { [k]: v }); const t = TROCA_TATICA[k][v]; setRecado(t ? `Seu time ganha: ${t.ganha}. O preço: ${t.paga}.` : 'Seu time volta ao equilíbrio.'); pintar(); };
  const entrar = (id: string) => { if (meu === null || !sai) return; const a = viva.jogador(sai)?.apelido, b = viva.jogador(id)?.apelido; setRecado(viva.motor.trocar(meu, sai, id) ? `${b} entra no lugar de ${a} na próxima parada.` : 'Não dá mais para fazer essa troca.'); setSai(null); pintar(); };
  const bater = (e: EscolhaPenalti) => { cena.cantoPenalti = e.canto; viva.bater(e); setPausa(null); };
  const cobrador = pausa === 'penalti' ? viva.motor.esperandoPenalti?.cobrador : null;
  const posse = Math.round((x.num[0].passes / Math.max(1, x.num[0].passes + x.num[1].passes)) * 100);
  const cores = coresDeBarra(uni[0], uni[1]), barra = (l: 0 | 1) => cores[l];
  const maxRitmo = Math.max(4, ...x.ritmo.map(Math.abs));
  const autor = gol?.id ? viva.jogador(gol.id) : null;
  const minuto = Math.floor(x.t / 60) + 1;
  const Gritos = () => <>{viva.gritosAgora().map((g) => <button key={g.tom} className={`chip fala ${g.recomendada ? 'recomendada' : ''}`} title={`${g.recomendada ? 'Recomendada. ' : ''}${g.motivo} Vale alguns minutos.`} onClick={() => gritar(g.tom)}>{g.recomendada && '★ '}{g.nome} <span className="pos">{Math.round(g.chance * 100)}%</span> <span className="neg">{100 - Math.round(g.chance * 100)}%</span></button>)}</>;

  return (
    <div className="jogo-vivo" role="dialog" aria-label={`Partida ao vivo: ${viva.mandante.nome} x ${viva.visitante.nome}`}>
      <div className="jv-campo">
        <canvas ref={tela} aria-hidden="true" />
        <div className="jv-placar">
          <Escudo clube={viva.mandante} tamanho={30} /><b>{viva.mandante.nomeCurto}</b>
          <span className="jv-gols num">{x.placar[0]}<i>:</i>{x.placar[1]}</span>
          <b>{viva.visitante.nomeCurto}</b><Escudo clube={viva.visitante} tamanho={30} />
          {pausa === 'fim' || pausa === 'intervalo' ? <span className="jv-tempo num">{pausa === 'fim' ? 'Fim' : 'Intervalo'}</span> : <span key="relogio" className="jv-tempo num" ref={cronometro}>{hora()}</span>}
          {prefs.vel > 1 && !pausa && <span className="jv-vel num">{prefs.vel}x</span>}
        </div>
        <p className="jv-titulo">{viva.titulo}</p>
        {repetindo && <div className="jv-replay">Replay</div>}
        {pulando && !pausa && <div className="jv-pulo"><span className="num">{relogio()}</span> O jogo segue. Próximo lance de perigo já vem…</div>}
        {recado && <div className="jv-recado" role="status">{recado}</div>}
        {gol && !repetindo && (
          <div className="jv-gol" style={{ ['--cor' as string]: uni[gol.lado].camisa, ['--tinta' as string]: uni[gol.lado].numero }}>
            {autor && <FotoJogador jogo={jogo} j={autor} tamanho={84} />}
            <div><strong>Gol do {viva.clube(gol.lado).nomeCurto}!</strong><span>{autor?.apelido}{gol.assist ? `, com passe de ${viva.jogador(gol.assist)?.apelido}` : ''}</span></div>
          </div>
        )}
        {cobrador && (
          <div className="jv-cartao">
            <h2>Pênalti! {cobrador.apelido} vai bater</h2>
            <p className="mudo">Escolha o canto e o jeito. Colocada rende mais se o goleiro errar o lado; forte sofre menos se ele acertar.</p>
            <div className="jv-gol-alvo">
              {(['esq', 'meio', 'dir'] as const).map((c) => <div key={c}><span>{c === 'esq' ? 'Esquerda' : c === 'meio' ? 'Meio' : 'Direita'}</span><button className="btn" onClick={() => bater({ canto: c, batida: 'colocada' })}>Colocada</button><button className="btn" onClick={() => bater({ canto: c, batida: 'forte' })}>Forte</button></div>)}
            </div>
          </div>
        )}
        {pausa === 'intervalo' && (
          <div className="jv-cartao">
            <h2>Intervalo: {x.placar[0]} a {x.placar[1]}</h2>
            {meu !== null ? <><p className="mudo">O que você diz no vestiário? Em verde, a chance de dar certo; em vermelho, a de dar errado. Aproveite para mexer no time ao lado.</p><div className="chips"><Gritos /></div></> : <p className="mudo">Os times voltam já.</p>}
            <button className="btn primario grande-btn" onClick={() => setPausa(null)}>Começar o segundo tempo</button>
          </div>
        )}
        {pausa === 'fim' && (
          <div className="jv-cartao">
            <h2>{meu === null || x.placar[0] === x.placar[1] ? 'Fim de jogo' : x.placar[meu] > x.placar[1 - meu] ? 'Vitória!' : 'Não deu dessa vez'}</h2>
            <p className="jv-final"><Escudo clube={viva.mandante} tamanho={64} /><span className="num">{x.placar[0]} a {x.placar[1]}</span><Escudo clube={viva.visitante} tamanho={64} /></p>
            <button className="btn primario grande-btn" onClick={aoFim} autoFocus>Continuar</button>
          </div>
        )}
      </div>

      <aside className="jv-lado">
        <div className="abas" role="tablist">
          {([['lances', 'Lances'], ...(meu !== null ? [['time', 'Seu time']] : []), ['numeros', 'Números']] as ['lances' | 'time' | 'numeros', string][]).map(([id, n]) => <button key={id} role="tab" aria-selected={aba === id} className={`chip ${aba === id ? 'ativo' : ''}`} onClick={() => setAba(id)}>{n}</button>)}
        </div>
        {aba === 'lances' && <div className="jv-lances">{lances.map((l) => <div key={l.id} className={`lance-vivo ev-${l.tipo} ${l.tipo === 'gol' ? (meu === null || l.lado === meu ? 'meu' : 'deles') : ''}`}><span className="min num">{l.min}</span><span>{l.texto}</span></div>)}</div>}
        {aba === 'time' && sit && (
          <div className="jv-time">
            {AJUSTES.map(([k, rotulo, valores]) => <div key={k} className="jv-ajuste"><span className="mudo">{rotulo}</span><div className="chips">{valores.map(([v, nome]) => <button key={v} className={`chip ${sit.tatica[k] === v ? 'ativo' : ''}`} onClick={() => ajustar(k, v)}>{nome}</button>)}</div></div>)}
            <MedidorTatica tatica={sit.tatica} />
            <p className="jv-dica">{sit.subsFeitas >= sit.maxSubs ? 'Você já fez todas as trocas.' : sai ? `Quem entra no lugar de ${viva.jogador(sai)?.apelido}?` : `Toque em quem vai sair. Restam ${sit.maxSubs - sit.subsFeitas} trocas.`}</p>
            {sai && sit.subsFeitas < sit.maxSubs
              ? <>{sit.banco.map((j) => <button key={j.id} className="jv-jog" onClick={() => entrar(j.id)}><FotoJogador jogo={jogo} j={j} tamanho={34} /><span className="pos">{j.posicao}</span><span className="nome">{j.apelido}</span><b className="num">{jogo.overallVisto(j)}</b></button>)}<button className="btn" onClick={() => setSai(null)}>Cancelar troca</button></>
              : sit.emCampo.map((p) => <button key={p.jogador.id} className="jv-jog" disabled={sit.subsFeitas >= sit.maxSubs || pausa === 'fim'} onClick={() => setSai(p.jogador.id)}><FotoJogador jogo={jogo} j={p.jogador} tamanho={34} /><span className="pos">{p.vaga.pos}</span><span className="nome">{p.jogador.apelido}{p.amarelos ? ' 🟨' : ''}{p.lesionado ? ' ✚' : ''}</span><i className="folego" title={`Fôlego ${p.cond}%`}><i style={{ width: `${p.cond}%`, background: p.cond < 55 ? 'var(--cartao)' : p.cond < 72 ? 'var(--placar)' : 'var(--positivo)' }} /></i><b className="num">{p.nota.toFixed(1)}</b></button>)}
          </div>
        )}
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
        <div className="segmento" role="group" aria-label="Velocidade">{[1, 2, 3].map((v) => <button key={v} aria-pressed={prefs.vel === v} onClick={() => mudar({ vel: v })}>{v}x</button>)}</div>
        <div className="segmento" role="group" aria-label="O que mostrar"><button aria-pressed={prefs.modo === 'momentos'} onClick={() => mudar({ modo: 'momentos' })}>Momentos</button><button aria-pressed={prefs.modo === 'corrido'} onClick={() => mudar({ modo: 'corrido' })}>Jogo corrido</button></div>
        <div className="segmento" role="group" aria-label="Câmera"><button aria-pressed={prefs.camera === 'campo'} onClick={() => mudar({ camera: 'campo' })}>Campo todo</button><button aria-pressed={prefs.camera === 'perto'} onClick={() => mudar({ camera: 'perto' })}>Perto da bola</button></div>
        <button className="chip" aria-pressed={prefs.som} onClick={() => mudar({ som: !prefs.som })}>{prefs.som ? 'Som ligado' : 'Som desligado'}</button>
        <span className="espaco" />
        {meu !== null && pausa !== 'fim' && <Gritos />}
        {pausa !== 'fim' && <button className="btn" onClick={direto}>Ir ao resultado</button>}
      </footer>
    </div>
  );
}


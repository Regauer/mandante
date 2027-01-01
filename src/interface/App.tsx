import { descreverPersonalizado } from './modos';
import { filaDeSalvar } from './fila-de-salvar';
import { Comparador } from './comparar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { janelaAberta, prenderFoco } from './foco';
import { destinoMensagem } from '../aplicacao/conselhos';
import { dinheiro, Jogo, type Parada } from '../aplicacao/jogo';
import type { Jogador, Mensagem, Partida } from '../nucleo/entidades/tipos';
import { formatarData } from '../nucleo/tempo/datas';
import { Escudo, Janela, ProtecaoErro } from './componentes';
import { esquecerAba, GavetaJogador, JanelaPartida } from './detalhes';
import * as saves from './persistencia';
import { MercadoTela } from './mercado';
import { CentralTela } from './caixa';
import { PreJogo } from './aovivo';
import { AoVivo } from './partida/aovivo';
import type { PartidaViva } from '../aplicacao/partida-viva';
import { HistoricoTela } from './historico';
import { Avisos, DataViva, useAvisos } from './movimento';
import { Guia, marcarGuia, secaoDoGuia } from './guia';
import { confirmar, Confirmador } from './confirmar';
import type { Conquista } from '../aplicacao/conquistas';
import { Financas } from './financas';
import { Partidas, TabelaTela, type PropsTela } from './telas';
import { TaticaTela } from './tatica';
import { CentralElenco } from './elenco';
import { EntradaDiaDeJogo } from './entrada';
import { PainelCarreira } from './painel';
import { PatrociniosTela } from './patrocinios';
import { FimDeTemporada } from './fim-temporada';
import { Icone } from './icones';
import { FechamentoTela, horaDoPrazo } from './fechamento';
import { AbasDaArea, abaAberta, areaAberta, areaDe, AREAS, Busca, pendencias, type Secao } from './navegacao';
import { GestorTela } from './gestor';
import { JogoRapido } from './jogo-rapido';
import { BaseTela } from './base';
import { DiretoriaTela } from './diretoria';
import { ConvocacaoTela, SelecaoTela, SemSelecao, TorneiosSelecoes } from './selecao';
import { TreinoTela } from './treino';
import { ComissaoTela } from './comissao';
import { ehSelecao } from '../aplicacao/selecoes';
import { Emblema } from './logo';
import { Configuracoes } from './configuracoes';
import { mudarPrefs, prefs } from './preferencias';
import { Inicio } from './inicio';
import { NovaCarreira } from './nova-carreira';
import { EscolhaClube } from './escolha-clube';
import { RetratoTecnico, tecnicoDe } from './tecnico';
import { CenaMomento, useMomentos } from './momentos';
import { RecadosAbertos } from './recado-aberto';
import { PaginaTime } from './time';
import { MenuContexto } from './menu-contexto';
import { ConversaNegociacao, type TipoConversa } from './negociacao';
import { FotoJogador } from './foto';
import { pedidoDeTime } from './mercado';
import { tocar } from './sons';
import { carregarPacote, MODO_PADRAO, PACOTE_PRINCIPAL } from './pacotes';


/** Onde cada recado mora. */
const telaDa = (m: Mensagem): Secao => (destinoMensagem(m) === 'noticia' ? 'noticias' : 'caixa');
/** Telas que ocupam tudo, sem o menu do lado. */
const telaCheia = (s: Secao) => s === 'caixa' || s === 'noticias';

export function App() {
  const [jogo, setJogo] = useState<Jogo | null>(null);
  // Só em desenvolvimento: acesso ao estado pelo console para depuração.
  if (import.meta.env.DEV) (window as unknown as { __jogo?: Jogo | null }).__jogo = jogo;
  const [tela, setTela] = useState<'inicio' | 'novo' | 'escolha' | 'jogo' | 'rapido'>('inicio');
  const [versao, setVersao] = useState(0);
  const atualizar = useCallback(() => setVersao((v) => v + 1), []);

  if (tela === 'rapido') return <RapidoAvulso aoSair={() => setTela('inicio')} />;
  if (tela === 'inicio' || !jogo) {
    if (tela === 'novo') return <NovaCarreira aoSair={() => setTela('inicio')} aoComecar={(j) => { setJogo(j); setTela('jogo'); }} />;
    return <Inicio aoNovo={() => setTela('novo')} aoRapido={() => setTela('rapido')} aoCarregar={(j) => { setJogo(j); setTela(j.estado.gestor.clubeId ? 'jogo' : 'escolha'); }} />;
  }
  if (tela === 'escolha') return <EscolhaClube jogo={jogo} aoEscolher={(id) => { jogo.escolherClube(id); setTela('jogo'); atualizar(); }} />;
  return <Carreira jogo={jogo} versao={versao} atualizar={atualizar} aoSair={() => { setJogo(null); setTela('inicio'); }} />;
}

// ============================================================ Tela inicial
/** Mundo à parte, só para partidas soltas: fica pronto uma vez e é reaproveitado até fechar o jogo. */
let mundoRapido: Jogo | null = null;
function RapidoAvulso({ aoSair }: { aoSair: () => void }) {
  const [pronto, setPronto] = useState(!!mundoRapido);
  useEffect(() => {
    if (mundoRapido) return;
    let vivo = true;
    void carregarPacote(PACOTE_PRINCIPAL).then((p) => { if (!vivo) return; mundoRapido ??= Jogo.novo(p, 2026, 'Convidado', MODO_PADRAO); setPronto(true); });
    return () => { vivo = false; };
  }, []);
  return <main className="conteudo rapido-solto"><button className="btn" onClick={aoSair}>‹ Voltar ao menu</button>{pronto && mundoRapido ? <JogoRapido jogo={mundoRapido} /> : <p className="vazio">Chamando os times para o campo…</p>}</main>;
}

// ============================================================ Carreira
function Carreira({ jogo, versao, atualizar, aoSair }: { jogo: Jogo; versao: number; atualizar: () => void; aoSair: () => void }) {
  const [secao, setSecaoBruta] = useState<Secao>('painel');
  const [historicoSecoes, setHistoricoSecoes] = useState<Secao[]>([]);
  /** Troca de seção guardando a anterior, para o botão Voltar. */
  const setSecao = (pedida: Secao) => setSecaoBruta((atual) => { const s = areaAberta(jogo, areaDe(pedida).id) ? pedida : 'caixa'; if (atual !== s) setHistoricoSecoes((h) => [...h.slice(-19), atual]); return s; });
  useEffect(() => { document.querySelector('.conteudo')?.scrollTo(0, 0); window.scrollTo(0, 0); }, [secao]);
  const voltar = () => setHistoricoSecoes((todas) => { const h = todas.filter((s) => areaAberta(jogo, areaDe(s).id)), ant = h[h.length - 1]; if (ant) setSecaoBruta(ant); return h.slice(0, -1); });
  const [jogador, setJogadorBruto] = useState<Jogador | null>(null), setJogador = (j: Jogador | null) => { if (!j) esquecerAba(); setJogadorBruto(j); };
  const [partida, setPartida] = useState<Partida | null>(null);
  const [diaDeJogo, setDiaDeJogo] = useState<Partida | null>(null);
  const [mensagens, setMensagens] = useState<Mensagem[] | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [preJogo, setPreJogo] = useState(false);
  const [aoVivo, setAoVivo] = useState<{ partida: Partida; viva: PartidaViva } | null>(null);
  const [brindes, setBrindes] = useState<Conquista[]>([]);
  const colherConquistas = () => {
    const novas = jogo.conquistas.recentes.splice(0);
    if (novas.length) {
      tocar(novas.some((x) => x.id.startsWith('desafio-') || x.id.startsWith('meta-')) ? 'nivel' : 'conquista');
      setBrindes((b) => [...b, ...novas]);
      for (const c of novas) setTimeout(() => setBrindes((b) => b.filter((x) => x.id !== c.id)), 6500);
    }
  };
  const momentos = useMomentos(jogo), avisos = useAvisos(jogo);
  useEffect(() => { if (!aoVivo) { momentos.colher(); avisos.colher(); } }); // depois de cada ação, vê se aconteceu algo grande
  const [aviso, setAviso] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [config, setConfig] = useState(false), [seta, setSeta] = useState(false);
  /** Página de um time, conversa e dispensa pedidas de qualquer lugar (clique no escudo ou botão direito). */
  const [time, setTime] = useState<string | null>(null), [conversa, setConversa] = useState<{ j: Jogador; tipo: TipoConversa; propostaId?: string } | null>(null), [dispensa, setDispensa] = useState<Jogador | null>(null);
  const noMercado = (nome: string) => { pedidoDeTime.nome = nome; setTime(null); setJogador(null); setSecao('painel'); setTimeout(() => setSecao('mercado'), 0); };
  useEffect(() => { const f = (e: Event) => { marcarGuia('time'); setTime((e as CustomEvent<string>).detail); }; window.addEventListener('ver-clube', f); return () => window.removeEventListener('ver-clube', f); }, []);
  useEffect(() => { const f = (e: Event) => { const { id, tipo, propostaId } = (e as CustomEvent<{ id: string; tipo: TipoConversa; propostaId?: string }>).detail, j = jogo.estado.jogadores[id]; if (j) setConversa({ j, tipo, propostaId }); }; window.addEventListener('conversar', f); return () => window.removeEventListener('conversar', f); }, [jogo]);
  useEffect(() => { const f = (e: Event) => setSecao((e as CustomEvent<Secao>).detail); window.addEventListener('ir-secao', f); return () => window.removeEventListener('ir-secao', f); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const tinhaTime = useRef(false); useEffect(() => { if (time) tinhaTime.current = true; else if (tinhaTime.current) { tinhaTime.current = false; marcarGuia('time-fechou'); } }, [time]);
  useEffect(() => { const f = () => { jogo.estado.gestor.tutorial = 0; delete jogo.estado.gestor.guia; setConfig(false); atualizar(); }; window.addEventListener('rever-guia', f); return () => window.removeEventListener('rever-guia', f); }, [jogo, atualizar]);
  useEffect(() => { if (!seta) return; const f = () => setSeta(false); window.addEventListener('click', f); return () => window.removeEventListener('click', f); }, [seta]);
  /** Quando salvou por último (hora do relógio e dia da carreira). */
  const [salvo, setSalvo] = useState<{ hora: string; auto: boolean } | null>(null);
  const diaSalvo = useRef(jogo.estado.dia);
  /** Última aba aberta em cada área: o menu volta para onde você estava. */
  const ultimaAba = useRef<Record<string, Secao>>({});
  const cheia = telaCheia(secao);
  if (!cheia) ultimaAba.current[areaDe(secao).id] = secao;
  /** Recado que o aviso no canto pediu para abrir. */
  const [recado, setRecado] = useState<string | null>(null);
  const versaoAgora = useRef(versao); versaoAgora.current = versao;
  const clube = jogo.clubeDoGestor();
  const nomeSave = jogo.estado.arquivo ?? saves.nomeArquivo(jogo.estado.gestor.nome);

  /** Dias passando ou jogos sendo calculados: nada é gravado no meio do caminho. */
  const passando = useRef<Promise<void> | null>(null), passos = useRef(0), semAntes = useRef(false);
  const gravar = useCallback(async (auto: boolean, antes: boolean): Promise<boolean> => {
    try {
      const s = await saves.salvarAosPoucos(auto ? `${nomeSave}-auto` : nomeSave, jogo.resumoSave() + (auto ? ' (automático)' : ''), () => jogo.partesDoSave(), () => `${versaoAgora.current}:${jogo.estado.dia}:${passos.current}`, () => antes && semAntes.current, () => passando.current);
      if (s) window.dispatchEvent(new CustomEvent('carreira-salva', { detail: s })); else return false;
      diaSalvo.current = jogo.estado.dia;
      setSalvo({ hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), auto });
      if (!auto) avisos.mostrar({ texto: 'Carreira salva' });
      return true;
    } catch (e) { avisos.mostrar({ texto: `Não deu para salvar: ${e}`, erro: true }); console.error(e); return false; }
  }, [jogo, nomeSave]); // eslint-disable-line react-hooks/exhaustive-deps
  const salvar = useMemo(() => filaDeSalvar(gravar), [gravar]);

  // a carreira nova já nasce salva
  useEffect(() => { if (prefs().salvarAuto !== 'nunca') void salvar(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** Salvamento automático no ritmo escolhido nas configurações. */
  const salvarNoRitmo = (depoisDaPartida: boolean) => {
    const r = prefs().salvarAuto, passou = jogo.estado.dia - diaSalvo.current;
    if (r === 'partida' ? depoisDaPartida : r === 'semana' ? passou >= 7 : r === 'mes' && passou >= 30) void salvar(true);
  };

  const antesDaSelecao = useRef<Secao | null>(null), naSelecao = (s: Secao) => areaDe(s).id === 'selecao';
  const devolverAoClube = () => { const s = antesDaSelecao.current; antesDaSelecao.current = null; if (s) setSecaoBruta((atual) => (naSelecao(atual) ? s : atual)); };
  useEffect(() => { if (!diaDeJogo) devolverAoClube(); }, [diaDeJogo]); // eslint-disable-line react-hooks/exhaustive-deps
  const tratarParada = (p: Parada) => {
    if (p.tipo === 'jogo') {
      setDiaDeJogo(p.partida);
      // jogo da seleção: a tela já vira a da seleção, para ninguém achar que o clube vai jogar desfalcado; depois volta para onde estava
      if (ehSelecao(p.partida.mandanteId) && jogo.selecoes.vista()) { if (!naSelecao(secao)) antesDaSelecao.current = secao; if (!naSelecao(secao) || secao !== 'selecao-tatica') setSecao('selecao-tatica'); avisos.mostrar({ texto: 'Dia de jogo da seleção: este é o time dela' }); }
      else devolverAoClube();
    }
    else if (p.tipo === 'fechamento') { if (secao !== 'fechamento') { tocar('aviso'); setSecao('fechamento'); } }
    else if (p.tipo === 'mensagem') { setMensagens(p.mensagens); tocar('aviso'); }
    else if (p.tipo === 'fimTemporada' || p.tipo === 'novaTemporada') { if (p.tipo === 'fimTemporada') setFim(0); setMensagens(jogo.estado.caixa.filter((m) => !m.lida && m.importante).slice(-4)); void salvar(true); }
    else if (p.tipo === 'desempregado') setMensagens(jogo.estado.caixa.slice(-1));
    else if (p.tipo === 'falencia') void salvar(true);
  };

  /** Fim de temporada: passo em que a tela abre. */
  const [fim, setFim] = useState<number | null>(null);
  useEffect(() => { const f = (e: Event) => setFim((e as CustomEvent<number>).detail ?? 0); window.addEventListener('fim-temporada', f); return () => window.removeEventListener('fim-temporada', f); }, []);
  const [entrada, setEntrada] = useState(false);
  const fimEntrada = useCallback(() => setEntrada(false), []);

  const emPassos = async <T,>(f: () => Promise<T>): Promise<T> => {
    let fim = () => {}; passos.current++; passando.current = new Promise((r) => { fim = r; });
    try { return await f(); } finally { passos.current++; passando.current = null; fim(); }
  };
  /** Com a preparação aberta, os outros jogos do dia já vão sendo calculados. */
  const adiantado = useRef<Promise<void> | null>(null);
  const adiantar = () => (adiantado.current ??= emPassos(() => saves.aosPoucos(jogo.adiantarDia())).finally(() => { adiantado.current = null; }));

  /** `ate`: anda no máximo até esse dia, mas sempre para no que precisa de você. */
  const continuar = (ate?: number) => {
    if (ocupado) return;
    setOcupado(true);
    setAviso(null);
    setTimeout(async () => {
      try {
        if (diaDeJogo) {
          setEntrada(prefs().entrada);
          setPreJogo(true);
          if (prefs().salvarAuto === 'partida') { semAntes.current = false; void salvar(true, true); } // guarda antes do jogo, com a tela de preparação aberta: fechar no meio da partida não volta dias
          void adiantar();
        } else {
          const t = performance.now(), p = await emPassos(() => saves.aosPoucos(jogo.passos(ate)));
          window.dispatchEvent(new CustomEvent('dias-passaram', { detail: { dia: jogo.estado.dia, tipo: p.tipo, ms: performance.now() - t } })); tratarParada(p);
          salvarNoRitmo(false);
        }
      } catch (e) { setAviso(`Erro na simulação: ${e}`); console.error(e); }
      setOcupado(false);
      if (!aoVivo) colherConquistas();
      atualizar();
    }, 10);
  };

  /** Jogo da seleção abre com a seleção no lugar do clube. */
  const jogoDe = (p: Partida | null): Jogo => (p && ehSelecao(p.mandanteId) ? jogo.selecoes.vista() ?? jogo : jogo);
  const jogar = async (vivo: boolean) => {
    setPreJogo(false); setOcupado(true);
    if (!vivo) semAntes.current = true; // o resultado será salvo logo em seguida
    const j = jogoDe(diaDeJogo); try { await adiantar(); } catch (e) { setAviso(`Erro na simulação: ${e}`); console.error(e); return; } finally { setOcupado(false); }
    if (vivo) {
      const s = j.iniciarAoVivo();
      if (s) { setAoVivo(s); return; }
    }
    const p = j.jogarDia();
    setDiaDeJogo(null);
    if (p) { setPartida(p); colherConquistas(); }
    salvarNoRitmo(true);
    atualizar();
  };

  useEffect(() => prenderFoco(), []);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'F11') { e.preventDefault(); mudarPrefs({ telaCheia: !prefs().telaCheia }); return; }
      if (aoVivo || momentos.atual) return; // com a bola rolando, nada de salvar ou avançar o dia
      if (e.key === 'Enter' && e.ctrlKey) { if (!janelaAberta()) continuar(); return; } // com uma janela na frente, o dia não passa por trás dela
      if (e.key?.toLowerCase() === 'k' && e.ctrlKey) { e.preventDefault(); setBuscando(true); }
      if (buscando) return;
      if (e.key === 's' && e.ctrlKey) { e.preventDefault(); void salvar(false); }
      if (e.key === 'Escape') {
        if (dispensa || jogador || partida || mensagens || preJogo || config || time) { if (dispensa) { setDispensa(null); return; } if (jogador) { setJogador(null); return; } if (partida) { setPartida(null); return; } setTime(null); setConfig(false); setJogador(null); setPartida(null); setMensagens(null); setPreJogo(false); }
        else if (!(e.target instanceof HTMLInputElement) && historicoSecoes.length) voltar();
      }
      if (e.key === 'Backspace' && e.altKey) voltar();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  if (jogo.estado.gestor.carreiraEncerrada) {
    const g = jogo.estado.gestor;
    return (
      <main className="conteudo fim-carreira">
        <h1>Fim de carreira</h1>
        <p className="lead">{g.carreiraEncerrada}</p>
        <p>{new Set(g.historico.map((h) => h.temporada)).size} {new Set(g.historico.map((h) => h.temporada)).size === 1 ? 'temporada' : 'temporadas'} · {g.titulos.length} {g.titulos.length === 1 ? 'título' : 'títulos'} · reputação final {g.reputacao}</p>
        <button className="btn primario" onClick={aoSair}>Voltar ao menu</button>
      </main>
    );
  }
  if (!clube) {
    return <EscolhaClube jogo={jogo} aoEscolher={(id) => { jogo.escolherClube(id); setMensagens(null); atualizar(); }} />;
  }
  const prox = diaDeJogo ?? jogo.proximaPartida(clube.id);
  const conta = pendencias(jogo);
  const sairDaCentral = () => { setRecado(null); if (historicoSecoes.length) voltar(); else setSecao('painel'); };
  const props: PropsTela = { jogo, versao, atualizar, abrirJogador: setJogador, jogadorAberto: jogador?.id ?? null, abrirPartida: setPartida, irPara: (s) => setSecao(s as Secao), avancarAte: (d) => continuar(d), abrirRecado: (m) => setMensagens([m]) };

  return (
    <div className={`app${cheia ? ' cheia' : ''}`}>
      <header className="placar-faixa">
        <div className="placar-marca">
          <button className="btn-voltar" onClick={voltar} disabled={historicoSecoes.length === 0} title="Voltar para a tela anterior (Esc)" aria-label="Voltar para a tela anterior">‹</button>
          <Escudo clube={clube} tamanho={30} />
          <button className="topo-tecnico" title="Você" onClick={() => setSecao('gestor' as Secao)}><RetratoTecnico a={tecnicoDe(jogo.estado.gestor)} cores={clube.cores} tamanho={34} rosto /></button>
          <div><div className="clube-nome">{clube.nomeCurto}</div><div className="sub">{jogo.estado.gestor.nome} · {jogo.estado.modo.nome}</div></div>
        </div>
        <div className="placar-centro">
          <div className="lampadas placar-data"><DataViva dia={jogo.estado.dia} />{horaDoPrazo(jogo) && <b className="placar-hora">{horaDoPrazo(jogo)}</b>}</div>
          <div className="placar-proximo">
            <span className="rotulo">{diaDeJogo ? 'Dia de jogo' : 'Próxima partida'}{prox && jogo.vidaDoClube.classico(prox) ? ': clássico' : ''}</span>
            <span className="jogo">{prox ? `${jogo.clube(prox.mandanteId).nomeCurto} x ${jogo.clube(prox.visitanteId).nomeCurto} · ${formatarData(prox.dia)}` : 'Temporada encerrada'}</span>
          </div>
        </div>
        <button className="btn-buscar btn-sino" aria-current={cheia ? 'page' : undefined} onClick={() => (cheia ? sairDaCentral() : setSecao('caixa'))} title={cheia ? 'Fechar notificações (Esc)' : 'Abrir notificações'} aria-label={`Notificações${conta.caixa ? `, ${conta.caixa} esperando` : ''}`}><Icone nome="caixa" />{!!conta.caixa && <b className="contador">{conta.caixa}</b>}</button>
        <button className="btn-buscar" onClick={() => setBuscando(true)} title="Achar jogador, tela ou função (Ctrl+K)"><Icone nome="buscar" /><span>Buscar</span><kbd>Ctrl K</kbd></button>
        <button className={`btn-continuar${ocupado ? ' correndo' : diaDeJogo ? ' vai-jogar' : ''}`} onClick={() => continuar()} disabled={ocupado} title="Ctrl+Enter">
          {ocupado ? 'Simulando…' : diaDeJogo ? 'Jogar partida' : jogo.fechamento.atual ? 'Passar 1 hora' : 'Continuar'}
        </button>
        {diaDeJogo ? <button className="btn btn-simular" disabled={ocupado} title="Vai direto ao resultado" onClick={() => jogar(false)}>Simular</button> : !jogo.fechamento.atual && <div className="continuar-ate"><button className="btn" disabled={ocupado} aria-expanded={seta} aria-label="Escolher até quando ir" title="Escolher até quando ir" onClick={(e) => { e.stopPropagation(); setSeta(!seta); }}>▾</button>{seta && <div className="menu-contexto" role="menu"><strong>Avançar</strong><button role="menuitem" onClick={() => continuar(jogo.estado.dia + 1)}>1 dia</button><button role="menuitem" onClick={() => continuar(jogo.estado.dia + 7)}>1 semana</button><button role="menuitem" onClick={() => continuar()}>Até acontecer algo</button><button role="menuitem" onClick={() => setConfig(true)}>Escolher em que parar…</button></div>}</div>}
      </header>
      {!cheia && <nav className="nav" aria-label="Seções">
        <div className="nav-marca"><Emblema tamanho={30} /><span>MANDANTE</span></div>
        {AREAS.filter((a) => areaAberta(jogo, a.id) || a.id === areaDe(secao).id).map((a) => {
          const total = a.itens.reduce((t, i) => t + (conta[i.id] ?? 0), 0), doGuia = secaoDoGuia(jogo, secao), alvo = !!doGuia && a.itens.some((i) => i.id === doGuia);
          return (
            <button key={a.id} aria-current={areaDe(secao).id === a.id ? 'page' : undefined} onClick={() => setSecao(abaAberta(jogo, ultimaAba.current[a.id] ?? a.itens[0].id) ? ultimaAba.current[a.id] ?? a.itens[0].id : a.itens.find((i) => abaAberta(jogo, i.id))!.id)} title={a.resumo} className={`nav-area${a.id === 'rapido' ? ' nav-rapido' : ''}${alvo && areaDe(secao).id !== a.id ? ' guia-alvo' : ''}`}>
              <Icone nome={a.id === 'mercado' ? 'mercado' : a.itens[0].id} tamanho={22} /><span className="nav-rotulo"><strong>{a.rotulo}</strong></span>
              {total > 0 && <span className="contador">{total}</span>}
            </button>
          );
        })}
        <div className="rodape">
          <button onClick={() => setConfig(true)}><Icone nome="config" /> Configurações</button>
          <button onClick={() => void salvar(false)} title="Ctrl+S"><Icone nome="salvar" /><span className="nav-salvar">Salvar{salvo && <small>{salvo.auto ? 'Automático' : 'Salvo'} às {salvo.hora}</small>}</span></button>
          <button onClick={async () => { if (prefs().confirmarSaida && !(await confirmar('Salvar e voltar ao menu principal?', 'Salvar e sair'))) return; if (!(await salvar(true)) && !(await confirmar('Não deu para salvar. Sair mesmo assim e perder o que mudou?', 'Sair sem salvar'))) return; aoSair(); }}><Icone nome="sair" /> Sair para o menu</button>
        </div>
      </nav>}
      <main className="conteudo">
        {!cheia && <AbasDaArea jogo={jogo} secao={secao} aoIr={setSecao} conta={conta} />}
        {aviso && <div className="aviso">{aviso}</div>}
        <ProtecaoErro key={secao} aoVoltar={() => setSecao('painel')}>
        <div className="secao">
        {secao === 'painel' && <PainelCarreira {...props} />}
        {secao === 'elenco' && <CentralElenco {...props} />}
        {secao === 'tatica' && <TaticaTela {...props} />}
        {secao === 'partidas' && <Partidas {...props} />}
        {secao === 'tabela' && <TabelaTela {...props} />}
        {secao === 'mercado' && <MercadoTela {...props} aba="procurar" />}
        {secao === 'observados' && <MercadoTela {...props} aba="observados" />}
        {secao === 'negociacoes' && <MercadoTela {...props} aba="negociacoes" />}
        {secao === 'emprestimos' && <MercadoTela {...props} aba="emprestimos" />}
        {secao === 'fechamento' && <FechamentoTela {...props} />}
        {secao === 'transferencias' && <MercadoTela {...props} aba="noticias" />}
        {secao === 'patrocinios' && <PatrociniosTela {...props} />}
        {secao === 'gestor' && <GestorTela {...props} />}
        {secao === 'rapido' && <JogoRapido jogo={jogo} />}
        {secao === 'financas' && <Financas {...props} />}
        {cheia && <CentralTela {...props} jornal={secao === 'noticias'} recado={recado} aoSair={sairDaCentral} />}
        {secao === 'historico' && <HistoricoTela {...props} />}
        {secao === 'treino' && <TreinoTela {...props} />}
        {secao === 'base' && <BaseTela {...props} />}
        {secao === 'comissao' && <ComissaoTela {...props} />}
        {secao === 'diretoria' && <DiretoriaTela {...props} />}
        {secao === 'selecao' && <SelecaoTela {...props} />}
        {secao === 'convocacao' && <ConvocacaoTela {...props} />}
        {secao === 'selecao-tatica' && (jogo.selecoes.vista() ? <TaticaTela {...props} jogo={jogo.selecoes.vista()!} abrirJogador={(j) => { const x = jogo.estado.jogadores[j.id]; if (x) setJogador(x); }} /> : <SemSelecao irPara={props.irPara} />)}
        {secao === 'selecao-torneios' && <TorneiosSelecoes {...props} />}
        </div>
        </ProtecaoErro>
      </main>
      {jogador && <GavetaJogador key={jogador.id} jogo={jogo} jogador={jogador} aoFechar={() => setJogador(null)} aoMudar={atualizar} />}
      {partida && <JanelaPartida jogo={ehSelecao(partida.mandanteId) ? jogo.selecoes.vistaNeutra() : jogo} partida={partida} aoFechar={() => setPartida(null)} aoSeguir={!diaDeJogo && partida.dia === jogo.estado.dia ? () => { setPartida(null); continuar(); } : undefined} />}
      {ocupado && <div className="passando-dias" aria-hidden />}
      {preJogo && diaDeJogo && entrada && <EntradaDiaDeJogo jogo={jogoDe(diaDeJogo)} partida={diaDeJogo} aoFim={fimEntrada} />}
      {preJogo && diaDeJogo && !entrada && <PreJogo jogo={jogoDe(diaDeJogo)} partida={diaDeJogo} aoJogar={jogar} aoTatica={() => { setPreJogo(false); setSecao(ehSelecao(diaDeJogo.mandanteId) ? 'selecao-tatica' : 'tatica'); }} aoFechar={() => setPreJogo(false)} />}
      {aoVivo && <AoVivo jogo={jogoDe(aoVivo.partida)} viva={aoVivo.viva} aoFim={() => { aoVivo.viva.concluir(); setPartida(aoVivo.partida); setAoVivo(null); setDiaDeJogo(null); colherConquistas(); salvarNoRitmo(true); atualizar(); }} />}
      {config && <Configuracoes aoFechar={() => setConfig(false)} ultimoSave={salvo ? `às ${salvo.hora}` : null} condicoes={{ ligadas: !!jogo.estado.condicoesReais, mudar: (v) => { jogo.estado.condicoesReais = v; atualizar(); } }} rivais={{ valor: jogo.estado.modo.rivais ?? 'normal', mudar: (v) => { jogo.estado.modo = { ...jogo.estado.modo, rivais: v }; atualizar(); } }} falencia={{ valor: jogo.estado.modo.falencia, mudar: (v) => { jogo.estado.modo = { ...jogo.estado.modo, falencia: v, detalhes: jogo.estado.modo.id === 'personalizado' ? descreverPersonalizado({ ...jogo.estado.modo, falencia: v }) : jogo.estado.modo.detalhes }; atualizar(); } }} paradas={{ desligadas: jogo.estado.gestor.naoPara ?? [], mudar: (l) => { jogo.estado.gestor.naoPara = l; atualizar(); } }} />}
      <Confirmador />{!aoVivo && <Comparador jogo={jogo} />}
      <Guia jogo={jogo} secao={secao} irPara={(s) => setSecao(s as Secao)} atualizar={atualizar} />
      {buscando && <Busca jogo={jogo} aoIr={setSecao} aoJogador={setJogador} aoFechar={() => setBuscando(false)} />}
      {momentos.atual && !aoVivo && <CenaMomento key={`${momentos.atual.tipo}${'jogador' in momentos.atual ? momentos.atual.jogador.id : ''}${momentos.atual.tipo === 'titulo' ? `${momentos.atual.competicaoId}${momentos.atual.temporada}` : ''}`} jogo={jogo} m={momentos.atual} aoFechar={momentos.fechar} />}
      {!aoVivo && !momentos.atual && !cheia && <Avisos jogo={jogo} lista={avisos.lista} brindes={brindes} aoFechar={avisos.fechar} aoFecharBrinde={(id) => setBrindes((b) => b.filter((x) => x.id !== id))} aoAbrir={(m) => { setRecado(m.id); setSecao(telaDa(m)); }} />}
      {fim !== null && jogo.preTemporada.aberta && !momentos.atual && <FimDeTemporada key={fim} jogo={jogo} passoInicial={fim} abrirJogador={setJogador} aoFechar={() => { setFim(null); atualizar(); }} />}
      {mensagens && mensagens.length > 0 && !conversa && (fim === null || !jogo.preTemporada.aberta) && <RecadosAbertos jogo={jogo} mensagens={mensagens} aoFechar={() => setMensagens(null)} aoSeguir={diaDeJogo ? undefined : () => { setMensagens(null); continuar(); }} abrirJogador={setJogador} conversar={(j, tipo, propostaId) => setConversa({ j, tipo, propostaId })} irPara={(m) => { setMensagens(null); setRecado(m.id); setSecao(telaDa(m)); }} atualizar={atualizar} />}
      {time && jogo.estado.clubes[time] && <PaginaTime key={time} jogo={jogo} clubeId={time} aoFechar={() => setTime(null)} abrirJogador={setJogador} abrirPartida={setPartida} atualizar={atualizar} aoMercado={noMercado} />}
      {conversa && <ConversaNegociacao jogo={jogo} j={conversa.j} tipo={conversa.tipo} propostaId={conversa.propostaId} aoFechar={() => { setConversa(null); atualizar(); }} aoMudar={atualizar} />}
      {dispensa && <Janela estreita aoFechar={() => setDispensa(null)}><h2>Dispensar {dispensa.apelido}?</h2><div className="sair-fotos"><span><FotoJogador jogo={jogo} j={dispensa} tamanho={72} /></span></div>{(() => { const c = jogo.contaDaDispensa([dispensa.id]); return <><p className={c.motivo ? 'neg' : ''}>{c.motivo ?? <>O clube paga <strong>{dinheiro(c.custo)}</strong> em rescisão e a folha cai <strong>{dinheiro(c.folha)}</strong> por mês. Não dá para desfazer.</>}</p><div className="linha-acoes"><button className="btn perigo" disabled={!!c.motivo} onClick={() => { avisos.mostrar({ texto: jogo.dispensarVarios([dispensa.id]).motivo }); setDispensa(null); setJogador(null); atualizar(); }}>Dispensar</button><button className="btn primario" onClick={() => setDispensa(null)}>Manter no elenco</button></div></>; })()}</Janela>}
      {!aoVivo && <MenuContexto jogo={jogo} acoes={{ ficha: setJogador, conversar: (j, tipo) => setConversa({ j, tipo }), clube: setTime, dispensar: setDispensa, noMercado, avisar: (t) => avisos.mostrar({ texto: t }), atualizar }} />}
    </div>
  );
}


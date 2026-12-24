import { useCallback, useEffect, useRef, useState } from 'react';
import { destinoMensagem } from '../aplicacao/conselhos';
import { resumoCondicoes } from '../aplicacao/condicoes';
import { Jogo, type Parada } from '../aplicacao/jogo';
import { lerCondicoes } from '../nucleo/motor-partidas/condicoes';
import type { Jogador, Mensagem, Partida } from '../nucleo/entidades/tipos';
import { formatarData } from '../nucleo/tempo/datas';
import { Escudo, Janela, ProtecaoErro } from './componentes';
import { GavetaJogador, JanelaPartida } from './detalhes';
import * as saves from './persistencia';
import { MercadoTela } from './mercado';
import { CentralTela, EscolhasEvento, RostoRemetente } from './caixa';
import { PreJogo } from './aovivo';
import { AoVivo } from './partida/aovivo';
import type { PartidaViva } from '../aplicacao/partida-viva';
import { HistoricoTela } from './historico';
import { Avisos, DataViva, useAvisos } from './movimento';
import { Guia, PASSOS_GUIA } from './guia';
import type { Conquista } from '../aplicacao/conquistas';
import { Financas, Partidas, TabelaTela, type PropsTela } from './telas';
import { TaticaTela } from './tatica';
import { CentralElenco } from './elenco';
import { EntradaDiaDeJogo } from './entrada';
import { PainelCarreira } from './painel';
import { Icone } from './icones';
import { AbasDaArea, areaAberta, areaDe, AREAS, Busca, pendencias, type Secao } from './navegacao';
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
import { prefs } from './preferencias';
import { Inicio } from './inicio';
import { NovaCarreira } from './nova-carreira';
import { EscolhaClube } from './escolha-clube';
import { CenaMomento, useMomentos } from './momentos';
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
    if (tela === 'novo') {
      return (
        <NovaCarreira
          aoSair={() => setTela('inicio')}
          aoComecar={(j) => {
            setJogo(j);
            setTela('jogo');
          }}
        />
      );
    }
    return (
      <Inicio
        aoNovo={() => setTela('novo')}
        aoRapido={() => setTela('rapido')}
        aoCarregar={(j) => {
          setJogo(j);
          setTela(j.estado.gestor.clubeId ? 'jogo' : 'escolha');
        }}
      />
    );
  }

  if (tela === 'escolha') {
    return (
      <EscolhaClube
        jogo={jogo}
        aoEscolher={(id) => {
          jogo.escolherClube(id);
          setTela('jogo');
          atualizar();
        }}
      />
    );
  }

  return (
    <Carreira
      jogo={jogo}
      versao={versao}
      atualizar={atualizar}
      aoSair={() => {
        setJogo(null);
        setTela('inicio');
      }}
    />
  );
}

// ============================================================ Tela inicial
/** Mundo à parte, só para partidas soltas: fica pronto uma vez e é reaproveitado até fechar o jogo. */
let mundoRapido: Jogo | null = null;

function RapidoAvulso({ aoSair }: { aoSair: () => void }) {
  const [pronto, setPronto] = useState(!!mundoRapido);

  useEffect(() => {
    if (mundoRapido) return;
    let vivo = true;
    void carregarPacote(PACOTE_PRINCIPAL).then((p) => {
      if (!vivo) return;
      mundoRapido ??= Jogo.novo(p, 2026, 'Convidado', MODO_PADRAO);
      setPronto(true);
    });
    return () => {
      vivo = false;
    };
  }, []);

  return (
    <main className="conteudo rapido-solto">
      <button className="btn" onClick={aoSair}>
        ‹ Voltar ao menu
      </button>
      {pronto && mundoRapido ? (
        <JogoRapido jogo={mundoRapido} />
      ) : (
        <p className="vazio">Chamando os times para o campo…</p>
      )}
    </main>
  );
}

// ============================================================ Carreira
function Carreira({
  jogo,
  versao,
  atualizar,
  aoSair,
}: {
  jogo: Jogo;
  versao: number;
  atualizar: () => void;
  aoSair: () => void;
}) {
  const [secao, setSecaoBruta] = useState<Secao>('painel');
  const [historicoSecoes, setHistoricoSecoes] = useState<Secao[]>([]);

  /** Troca de seção guardando a anterior, para o botão Voltar. */
  const setSecao = (pedida: Secao) =>
    setSecaoBruta((atual) => {
      const s = areaAberta(jogo, areaDe(pedida).id) ? pedida : 'caixa';
      if (atual !== s) setHistoricoSecoes((h) => [...h.slice(-19), atual]);
      return s;
    });

  useEffect(() => {
    document.querySelector('.conteudo')?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [secao]);

  const voltar = () =>
    setHistoricoSecoes((todas) => {
      const h = todas.filter((s) => areaAberta(jogo, areaDe(s).id));
      const ant = h[h.length - 1];
      if (ant) setSecaoBruta(ant);
      return h.slice(0, -1);
    });
  const [jogador, setJogador] = useState<Jogador | null>(null);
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
      tocar('confirma');
      setBrindes((b) => [...b, ...novas]);
      for (const c of novas) {
        setTimeout(() => setBrindes((b) => b.filter((x) => x.id !== c.id)), 6500);
      }
    }
  };
  const momentos = useMomentos(jogo),
    avisos = useAvisos(jogo);

  // depois de cada ação, vê se aconteceu algo grande
  useEffect(() => {
    if (!aoVivo) {
      momentos.colher();
      avisos.colher();
    }
  });
  const [aviso, setAviso] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [config, setConfig] = useState(false);

  /** Quando salvou por último (hora do relógio e dia da carreira). */
  const [salvo, setSalvo] = useState<{ hora: string; auto: boolean } | null>(null);
  const diaSalvo = useRef(jogo.estado.dia);

  /** Última aba aberta em cada área: o menu volta para onde você estava. */
  const ultimaAba = useRef<Record<string, Secao>>({});
  const cheia = telaCheia(secao);
  if (!cheia) ultimaAba.current[areaDe(secao).id] = secao;

  /** Recado que o aviso no canto pediu para abrir. */
  const [recado, setRecado] = useState<string | null>(null);
  const salvando = useRef(false);
  const clube = jogo.clubeDoGestor();
  const nomeSave = jogo.estado.arquivo ?? saves.nomeArquivo(jogo.estado.gestor.nome);

  // eslint-disable-line react-hooks/exhaustive-deps
  const salvar = useCallback(
    async (auto: boolean) => {
      if (salvando.current) return;
      salvando.current = true;
      try {
        await saves.salvar(
          auto ? `${nomeSave}-auto` : nomeSave,
          jogo.resumoSave() + (auto ? ' (automático)' : ''),
          jogo.serializar(),
        );
        diaSalvo.current = jogo.estado.dia;
        setSalvo({
          hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          auto,
        });
        if (!auto) avisos.mostrar({ texto: 'Carreira salva' });
      } catch (e) {
        avisos.mostrar({ texto: `Não deu para salvar: ${e}`, erro: true });
        console.error(e);
      }
      salvando.current = false;
    },
    [jogo, nomeSave],
  );

  // a carreira nova já nasce salva
  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (prefs().salvarAuto !== 'nunca') void salvar(true);
  }, []);

  /** Salvamento automático no ritmo escolhido nas configurações. */
  const salvarNoRitmo = (depoisDaPartida: boolean) => {
    const r = prefs().salvarAuto;
    const passou = jogo.estado.dia - diaSalvo.current;
    if (
      r === 'partida' ? depoisDaPartida : r === 'semana' ? passou >= 7 : r === 'mes' && passou >= 30
    ) {
      void salvar(true);
    }
  };

  const tratarParada = (p: Parada) => {
    if (p.tipo === 'jogo') {
      setDiaDeJogo(p.partida);
    } else if (p.tipo === 'mensagem') {
      setMensagens(p.mensagens);
      tocar('aviso');
    } else if (p.tipo === 'fimTemporada' || p.tipo === 'novaTemporada') {
      setMensagens(jogo.estado.caixa.filter((m) => !m.lida && m.importante).slice(-4));
      void salvar(true);
    } else if (p.tipo === 'desempregado') {
      setMensagens(jogo.estado.caixa.slice(-1));
    } else if (p.tipo === 'falencia') void salvar(true);
  };

  const [entrada, setEntrada] = useState(false);
  const fimEntrada = useCallback(() => setEntrada(false), []);

  const continuar = () => {
    if (ocupado) return;
    setOcupado(true);
    setAviso(null);
    setTimeout(() => {
      try {
        if (diaDeJogo) {
          setEntrada(prefs().entrada);
          setPreJogo(true);
        } else {
          tratarParada(jogo.continuar());
          salvarNoRitmo(false);
        }
      } catch (e) {
        setAviso(`Erro na simulação: ${e}`);
        console.error(e);
      }
      setOcupado(false);
      if (!aoVivo) colherConquistas();
      atualizar();
    }, 10);
  };

  /** Jogo da seleção abre com a seleção no lugar do clube. */
  const jogoDe = (p: Partida | null): Jogo =>
    p && ehSelecao(p.mandanteId) ? (jogo.selecoes.vista() ?? jogo) : jogo;

  const jogar = (vivo: boolean) => {
    setPreJogo(false);
    const j = jogoDe(diaDeJogo);
    if (vivo) {
      const s = j.iniciarAoVivo();
      if (s) {
        setAoVivo(s);
        return;
      }
    }
    const p = j.jogarDia();
    setDiaDeJogo(null);
    if (p) {
      setPartida(p);
      colherConquistas();
    }
    salvarNoRitmo(true);
    atualizar();
  };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      // com a bola rolando, nada de salvar ou avançar o dia
      if (aoVivo || momentos.atual) return;
      if (e.key === 'Enter' && e.ctrlKey) continuar();
      if (e.key.toLowerCase() === 'k' && e.ctrlKey) {
        e.preventDefault();
        setBuscando(true);
      }
      if (buscando) return;
      if (e.key === 's' && e.ctrlKey) {
        e.preventDefault();
        void salvar(false);
      }
      if (e.key === 'Escape') {
        if (jogador || partida || mensagens || preJogo || config) {
          setConfig(false);
          setJogador(null);
          setPartida(null);
          setMensagens(null);
          setPreJogo(false);
        } else if (!(e.target instanceof HTMLInputElement) && historicoSecoes.length) voltar();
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
        <p>
          {g.historico.length} temporada(s) · {g.titulos.length} título(s) · reputação final{' '}
          {g.reputacao}
        </p>
        <button className="btn primario" onClick={aoSair}>
          Voltar ao menu
        </button>
      </main>
    );
  }

  if (!clube) {
    return (
      <EscolhaClube
        jogo={jogo}
        aoEscolher={(id) => {
          jogo.escolherClube(id);
          setMensagens(null);
          atualizar();
        }}
      />
    );
  }
  const prox = diaDeJogo ?? jogo.proximaPartida(clube.id);
  const conta = pendencias(jogo);

  const sairDaCentral = () => {
    setRecado(null);
    if (historicoSecoes.length) {
      voltar();
    } else {
      setSecao('painel');
    }
  };

  const props: PropsTela = {
    jogo,
    versao,
    atualizar,
    abrirJogador: setJogador,
    abrirPartida: setPartida,
    irPara: (s) => setSecao(s as Secao),
  };

  return (
    <div className={`app${cheia ? ' cheia' : ''}`}>
      <header className="placar-faixa">
        <div className="placar-marca">
          <button
            className="btn-voltar"
            onClick={voltar}
            disabled={historicoSecoes.length === 0}
            title="Voltar para a tela anterior (Esc)"
            aria-label="Voltar para a tela anterior"
          >
            ‹
          </button>
          <Escudo clube={clube} tamanho={30} />
          <div>
            <div className="clube-nome">{clube.nomeCurto}</div>
            <div className="sub">
              {jogo.estado.gestor.nome} · {jogo.estado.modo.nome}
            </div>
          </div>
        </div>
        <div className="placar-centro">
          <div className="lampadas placar-data">
            <DataViva dia={jogo.estado.dia} />
          </div>
          <div className="placar-proximo">
            <span className="rotulo">
              {diaDeJogo ? 'Dia de jogo' : 'Próxima partida'}
              {prox && jogo.vidaDoClube.classico(prox) ? ': clássico' : ''}
            </span>
            <span className="jogo">
              {prox
                ? `${jogo.clube(prox.mandanteId).nomeCurto} x ${jogo.clube(prox.visitanteId).nomeCurto} · ${formatarData(
                    prox.dia,
                  )}`
                : 'Temporada encerrada'}
            </span>
          </div>
        </div>
        <button
          className="btn-buscar btn-sino"
          aria-current={cheia ? 'page' : undefined}
          onClick={() => (cheia ? sairDaCentral() : setSecao('caixa'))}
          title={cheia ? 'Fechar notificações (Esc)' : 'Abrir notificações'}
          aria-label={`Notificações${conta.caixa ? `, ${conta.caixa} esperando` : ''}`}
        >
          <Icone nome="caixa" />
          {!!conta.caixa && <b className="contador">{conta.caixa}</b>}
        </button>
        <button
          className="btn-buscar"
          onClick={() => setBuscando(true)}
          title="Achar jogador, tela ou função (Ctrl+K)"
        >
          <Icone nome="buscar" />
          <span>Buscar</span>
          <kbd>Ctrl K</kbd>
        </button>
        <button
          className={`btn-continuar${ocupado ? ' correndo' : diaDeJogo ? ' vai-jogar' : ''}${
            jogo.estado.gestor.tutorial === PASSOS_GUIA.length - 1 ? ' guia-alvo' : ''
          }`}
          onClick={continuar}
          disabled={ocupado}
          title="Ctrl+Enter"
        >
          {ocupado ? 'Simulando…' : diaDeJogo ? 'Jogar partida' : 'Continuar'}
        </button>
      </header>
      {!cheia && (
        <nav className="nav" aria-label="Seções">
          <div className="nav-marca">
            <Emblema tamanho={30} />
            <span>MANDANTE</span>
          </div>
          {AREAS.filter((a) => areaAberta(jogo, a.id) || a.id === areaDe(secao).id).map((a) => {
            const total = a.itens.reduce((t, i) => t + (conta[i.id] ?? 0), 0);
            const alvo =
              jogo.estado.gestor.tutorial !== undefined &&
              a.itens.some((i) => i.id === PASSOS_GUIA[jogo.estado.gestor.tutorial!]?.secao);
            return (
              <button
                key={a.id}
                aria-current={areaDe(secao).id === a.id ? 'page' : undefined}
                onClick={() => setSecao(ultimaAba.current[a.id] ?? a.itens[0].id)}
                title={a.resumo}
                className={`nav-area${a.id === 'rapido' ? ' nav-rapido' : ''}${
                  alvo && areaDe(secao).id !== a.id ? ' guia-alvo' : ''
                }`}
              >
                <Icone nome={a.itens[0].id} tamanho={22} />
                <span className="nav-rotulo">
                  <strong>{a.rotulo}</strong>
                </span>
                {total > 0 && <span className="contador">{total}</span>}
              </button>
            );
          })}
          <div className="rodape">
            <button onClick={() => setConfig(true)}>
              <Icone nome="config" /> Configurações
            </button>
            <button onClick={() => void salvar(false)} title="Ctrl+S">
              <Icone nome="salvar" />
              <span className="nav-salvar">
                Salvar
                {salvo && (
                  <small>
                    {salvo.auto ? 'Automático' : 'Salvo'} às {salvo.hora}
                  </small>
                )}
              </span>
            </button>
            <button
              onClick={async () => {
                if (prefs().confirmarSaida && !confirm('Salvar e voltar ao menu principal?'))
                  return;
                await salvar(true);
                aoSair();
              }}
            >
              <Icone nome="sair" /> Sair para o menu
            </button>
          </div>
        </nav>
      )}
      <main className="conteudo">
        {!cheia && <AbasDaArea secao={secao} aoIr={setSecao} conta={conta} />}
        {aviso && <div className="aviso">{aviso}</div>}
        {diaDeJogo && !cheia && (
          <div className="aviso">
            Dia de jogo: {jogo.clube(diaDeJogo.mandanteId).nomeCurto} x{' '}
            {jogo.clube(diaDeJogo.visitanteId).nomeCurto}. Ajuste a tática se quiser e clique em
            Jogar partida.
            {(() => {
              const c = jogo.condicoesDe(diaDeJogo);
              return c ? (
                <span className="dia-tempo">
                  <strong>{resumoCondicoes(c)}.</strong>{' '}
                  {lerCondicoes(
                    c,
                    diaDeJogo.mandanteId === jogo.estado.gestor.clubeId ? 0 : 1,
                  ).join(' ')}
                </span>
              ) : null;
            })()}
          </div>
        )}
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
            {secao === 'transferencias' && <MercadoTela {...props} aba="noticias" />}
            {secao === 'gestor' && <GestorTela {...props} />}
            {secao === 'rapido' && <JogoRapido jogo={jogo} />}
            {secao === 'financas' && <Financas {...props} />}
            {cheia && (
              <CentralTela
                {...props}
                jornal={secao === 'noticias'}
                recado={recado}
                aoSair={sairDaCentral}
              />
            )}
            {secao === 'historico' && <HistoricoTela {...props} />}
            {secao === 'treino' && <TreinoTela {...props} />}
            {secao === 'base' && <BaseTela {...props} />}
            {secao === 'comissao' && <ComissaoTela {...props} />}
            {secao === 'diretoria' && <DiretoriaTela {...props} />}
            {secao === 'selecao' && <SelecaoTela {...props} />}
            {secao === 'convocacao' && <ConvocacaoTela {...props} />}
            {secao === 'selecao-tatica' &&
              (jogo.selecoes.vista() ? (
                <TaticaTela
                  {...props}
                  jogo={jogo.selecoes.vista()!}
                  abrirJogador={(j) => {
                    const x = jogo.estado.jogadores[j.id];
                    if (x) setJogador(x);
                  }}
                />
              ) : (
                <SemSelecao irPara={props.irPara} />
              ))}
            {secao === 'selecao-torneios' && <TorneiosSelecoes {...props} />}
          </div>
        </ProtecaoErro>
      </main>
      {jogador && (
        <GavetaJogador
          key={jogador.id}
          jogo={jogo}
          jogador={jogador}
          aoFechar={() => setJogador(null)}
          aoMudar={atualizar}
        />
      )}
      {partida && (
        <JanelaPartida
          jogo={ehSelecao(partida.mandanteId) ? jogo.selecoes.vistaNeutra() : jogo}
          partida={partida}
          aoFechar={() => setPartida(null)}
        />
      )}
      {preJogo && diaDeJogo && entrada && (
        <EntradaDiaDeJogo jogo={jogoDe(diaDeJogo)} partida={diaDeJogo} aoFim={fimEntrada} />
      )}
      {preJogo && diaDeJogo && !entrada && (
        <PreJogo
          jogo={jogoDe(diaDeJogo)}
          partida={diaDeJogo}
          aoJogar={jogar}
          aoTatica={() => {
            setPreJogo(false);
            setSecao(ehSelecao(diaDeJogo.mandanteId) ? 'selecao-tatica' : 'tatica');
          }}
          aoFechar={() => setPreJogo(false)}
        />
      )}
      {aoVivo && (
        <AoVivo
          jogo={jogoDe(aoVivo.partida)}
          viva={aoVivo.viva}
          aoFim={() => {
            aoVivo.viva.concluir();
            setPartida(aoVivo.partida);
            setAoVivo(null);
            setDiaDeJogo(null);
            colherConquistas();
            salvarNoRitmo(true);
            atualizar();
          }}
        />
      )}
      {config && (
        <Configuracoes
          aoFechar={() => setConfig(false)}
          ultimoSave={salvo ? `às ${salvo.hora}` : null}
          condicoes={{
            ligadas: !!jogo.estado.condicoesReais,
            mudar: (v) => {
              jogo.estado.condicoesReais = v;
              atualizar();
            },
          }}
        />
      )}
      <Guia jogo={jogo} secao={secao} irPara={(s) => setSecao(s as Secao)} atualizar={atualizar} />
      {buscando && (
        <Busca
          jogo={jogo}
          aoIr={setSecao}
          aoJogador={setJogador}
          aoFechar={() => setBuscando(false)}
        />
      )}
      {momentos.atual && !aoVivo && (
        <CenaMomento
          key={`${momentos.atual.tipo}${'jogador' in momentos.atual ? momentos.atual.jogador.id : ''}`}
          jogo={jogo}
          m={momentos.atual}
          aoFechar={momentos.fechar}
        />
      )}
      {!aoVivo && !momentos.atual && !cheia && (
        <Avisos
          jogo={jogo}
          lista={avisos.lista}
          brindes={brindes}
          aoFechar={avisos.fechar}
          aoFecharBrinde={(id) => setBrindes((b) => b.filter((x) => x.id !== id))}
          aoAbrir={(m) => {
            setRecado(m.id);
            setSecao(telaDa(m));
          }}
        />
      )}
      {mensagens && mensagens.length > 0 && (
        <Janela estreita aoFechar={() => setMensagens(null)}>
          {mensagens.map((m) => {
            m.lida = true;
            return (
              <div key={m.id} className="aviso-msg">
                <div className="carta-cab">
                  <RostoRemetente jogo={jogo} m={m} tamanho={52} />
                  <div>
                    <div className="carta-de">{m.remetente?.nome}</div>
                    <div className="mudo">{m.remetente?.cargo}</div>
                  </div>
                </div>
                <h2>{m.titulo}</h2>
                <p className="texto-msg" style={{ margin: 0 }}>
                  {m.texto}
                </p>
                <EscolhasEvento jogo={jogo} m={m} aoResponder={atualizar} />
                {m.resolvida && <p className="desfecho">{m.resolvida}</p>}
              </div>
            );
          })}
          <div className="linha-acoes">
            {mensagens.some((m) => m.acao && m.acao.tipo !== 'evento' && !m.resolvida) && (
              <button
                className="btn primario"
                onClick={() => {
                  const m = mensagens.find(
                    (x) => x.acao && x.acao.tipo !== 'evento' && !x.resolvida,
                  )!;
                  setMensagens(null);
                  setRecado(m.id);
                  setSecao(telaDa(m));
                }}
              >
                Responder
              </button>
            )}
            <button
              className={`btn ${mensagens.some((m) => m.acao && !m.resolvida) ? '' : 'primario'}`}
              onClick={() => setMensagens(null)}
            >
              {mensagens.some((m) => m.acao && !m.resolvida) ? 'Decidir depois' : 'Entendi'}
            </button>
          </div>
        </Janela>
      )}
    </div>
  );
}

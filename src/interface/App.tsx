import { useCallback, useEffect, useRef, useState } from 'react';
import { dinheiro, Jogo, type Parada } from '../aplicacao/jogo';
import type { Jogador, Mensagem, Partida } from '../nucleo/entidades/tipos';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { formatarData } from '../nucleo/tempo/datas';
import { Escudo, Estrelas, Janela, ProtecaoErro } from './componentes';
import { LogoCompeticao } from './logo-competicao';
import { GavetaJogador, JanelaPartida } from './detalhes';
import * as saves from './persistencia';
import { MercadoTela } from './mercado';
import { CaixaTela, RostoRemetente } from './caixa';
import { AoVivo, PreJogo } from './aovivo';
import { Brindes, HistoricoTela } from './historico';
import { Guia, PASSOS_GUIA } from './guia';
import type { Conquista } from '../aplicacao/conquistas';
import type { Prelecao } from '../aplicacao/jogo';
import { Financas, Partidas, TabelaTela, type PropsTela } from './telas';
import { TaticaTela } from './tatica';
import { CentralElenco } from './elenco';
import { EntradaDiaDeJogo } from './entrada';
import { NoticiasTela } from './noticias';
import { PainelCarreira } from './painel';
import { Icone } from './icones';
import { BaseTela } from './base';
import { DiretoriaTela } from './diretoria';
import { Emblema, Logotipo } from './logo';

import modosJson from '../../dados/modos.json';
import { descreverPersonalizado, EditorPersonalizado } from './modos';
import type { ModoJogo } from '../nucleo/entidades/modo';

const MODOS = modosJson as ModoJogo[];
const MODO_PADRAO = MODOS.find((m) => m.id === 'equilibrado') ?? MODOS[0];

// Pacotes de universo encontrados em dados/universos/*/universo.json
const PACOTES = Object.values(import.meta.glob('../../dados/universos/*/universo.json', { eager: true, import: 'default' })) as PacoteUniverso[];

function pacotePorId(id: string): PacoteUniverso {
  return PACOTES.find((p) => p.id === id) ?? PACOTES[0];
}

type Secao = 'painel' | 'elenco' | 'tatica' | 'base' | 'partidas' | 'tabela' | 'mercado' | 'noticias' | 'financas' | 'diretoria' | 'caixa' | 'historico';
/** Menu em grupos, como nos modos carreira: clube, time, competições, mercado e gestão. */
const GRUPOS_MENU: { titulo: string; itens: [Secao, string][] }[] = [
  { titulo: 'Clube', itens: [['painel', 'Painel'], ['caixa', 'Caixa de entrada'], ['noticias', 'Notícias']] },
  { titulo: 'Time', itens: [['tatica', 'Elenco e tática'], ['elenco', 'Central do elenco'], ['base', 'Categorias de base']] },
  { titulo: 'Competições', itens: [['partidas', 'Calendário'], ['tabela', 'Classificação']] },
  { titulo: 'Mercado', itens: [['mercado', 'Transferências']] },
  { titulo: 'Gestão', itens: [['diretoria', 'Diretoria'], ['financas', 'Finanças'], ['historico', 'Histórico']] },
];

export function App() {
  const [jogo, setJogo] = useState<Jogo | null>(null);
  // Só em desenvolvimento: acesso ao estado pelo console para depuração.
  if (import.meta.env.DEV) (window as unknown as { __jogo?: Jogo | null }).__jogo = jogo;
  const [tela, setTela] = useState<'inicio' | 'novo' | 'escolha' | 'jogo'>('inicio');
  const [versao, setVersao] = useState(0);
  const atualizar = useCallback(() => setVersao((v) => v + 1), []);

  if (tela === 'inicio' || !jogo) {
    if (tela === 'novo') return <NovoJogo aoVoltar={() => setTela('inicio')} aoCriar={(j) => { setJogo(j); setTela('escolha'); }} />;
    return <Inicio aoNovo={() => setTela('novo')} aoCarregar={(j) => { setJogo(j); setTela(j.estado.gestor.clubeId ? 'jogo' : 'escolha'); }} />;
  }
  if (tela === 'escolha') return <EscolhaClube jogo={jogo} aoEscolher={(id, aporte) => { jogo.escolherClube(id); if (aporte) jogo.injetarDinheiro(id, aporte); setTela('jogo'); atualizar(); }} />;
  return <Carreira jogo={jogo} versao={versao} atualizar={atualizar} aoSair={() => { setJogo(null); setTela('inicio'); }} />;
}

// ============================================================ Tela inicial
function Inicio({ aoNovo, aoCarregar }: { aoNovo: () => void; aoCarregar: (j: Jogo) => void }) {
  const [lista, setLista] = useState<saves.InfoSave[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => { saves.listar().then(setLista).catch((e) => setErro(String(e))); }, []);
  const abrir = async (s: saves.InfoSave) => {
    try {
      const json = await saves.carregar(s.nome);
      const pacoteId = (JSON.parse(json) as { pacoteId?: string }).pacoteId ?? 'ficticio';
      aoCarregar(Jogo.carregar(json, pacotePorId(pacoteId), MODO_PADRAO));
    } catch (e) { setErro(`Não foi possível abrir o save: ${e}`); }
  };
  const recente = lista?.[0];
  const outras = lista?.slice(1) ?? [];
  const partes = (r: string) => { const [quem, clube, quando] = r.split(' — '); return { quem, clube: clube ?? r, quando: quando ?? '' }; };
  return (
    <main className="hub">
      <div className="hub-luzes" aria-hidden="true" />
      <section className="hub-marca">
        <Logotipo tamanho={340} />
        <p className="hub-frase">Do estadual ao topo do Brasileiro: monte o elenco, desenhe a tática e responda à diretoria.</p>
        <div className="hub-acoes">
          {recente && (
            <button className="hub-continuar" onClick={() => abrir(recente)}>
              <span className="rotulo">Continuar</span>
              <span className="clube">{partes(recente.resumo).clube}</span>
              <span className="quando">{partes(recente.resumo).quando} · salvo em {new Date(recente.modificado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>
            </button>
          )}
          <button className={`btn ${recente ? '' : 'primario'} hub-nova`} onClick={aoNovo}>Nova carreira</button>
        </div>
        {erro && <div className="erro">{erro}</div>}
      </section>
      <section className="hub-lado">
        <h2>Suas carreiras</h2>
        {lista === null && <p className="mudo">Procurando carreiras salvas…</p>}
        {lista && lista.length === 0 && <p className="mudo">Nenhuma carreira salva ainda. Comece uma nova e ela aparece aqui.</p>}
        {outras.length > 0 && (
          <div className="hub-saves">
            {outras.map((s) => { const x = partes(s.resumo); return (
              <button key={s.nome} className="hub-save" onClick={() => abrir(s)}>
                <span className="clube">{x.clube}</span>
                <span className="mudo">{x.quem} · {x.quando}</span>
              </button>
            ); })}
          </div>
        )}
        {recente && outras.length === 0 && <p className="mudo">Sua única carreira está no botão Continuar.</p>}
        <h2>No jogo</h2>
        <ul className="hub-fatos">
          <li><strong>840</strong> clubes reais de 41 ligas, do Brasil à Premier League, Ásia e África</li>
          <li><strong>24</strong> estaduais, Copa do Brasil, Libertadores, Champions e Mundial de Clubes</li>
          <li><strong>4</strong> modos de jogo e um personalizado</li>
          <li>Tática desenhada à mão e partida ao vivo em campo de botão</li>
        </ul>
      </section>
      <footer className="hub-rodape">Mandante 0.1 · uso pessoal · fotos e escudos com a procedência registrada no pacote de dados</footer>
    </main>
  );
}

function NovoJogo({ aoVoltar, aoCriar }: { aoVoltar: () => void; aoCriar: (j: Jogo) => void }) {
  const [nome, setNome] = useState('');
  const [pacoteId, setPacoteId] = useState(PACOTES[PACOTES.length - 1]?.id ?? 'ficticio');
  const [semente, setSemente] = useState(() => Math.floor(Date.now() % 1000000));
  const [modoId, setModoId] = useState(MODO_PADRAO.id);
  const [personalizado, setPersonalizado] = useState<ModoJogo>({ ...MODO_PADRAO, id: 'personalizado', nome: 'Personalizado', resumo: 'Do seu jeito: ajuste cada regra.', paraQuem: 'Para quem quer montar a própria experiência.', detalhes: [] });
  const [guia, setGuia] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);
  const criar = () => {
    setGerando(true);
    setTimeout(() => {
      try {
        const modo = modoId === 'personalizado' ? { ...personalizado, detalhes: descreverPersonalizado(personalizado) } : MODOS.find((m) => m.id === modoId) ?? MODO_PADRAO;
        const j = Jogo.novo(pacotePorId(pacoteId), semente, nome.trim() || 'Gestor', modo);
        if (guia) j.estado.gestor.tutorial = 0;
        aoCriar(j);
      } catch (e) { setErro(String(e)); setGerando(false); }
    }, 30);
  };
  return (
    <main className="inicio">
      <div className="inicio-caixa">
        <h1 className="marca" style={{ fontSize: 44 }}>Nova carreira</h1>
        <p className="lead" style={{ marginTop: 12 }}>Você será o gestor do clube: escala, define a tática, contrata e responde à diretoria.</p>
        {erro && <div className="erro">{erro}</div>}
        <h2 style={{ marginTop: 8 }}>Modo de jogo</h2>
        <div className="modos" role="radiogroup" aria-label="Modo de jogo">
          {MODOS.map((m) => (
            <button key={m.id} role="radio" aria-label={m.nome} aria-checked={m.id === modoId} className={`modo${m.id === modoId ? ' escolhido' : ''}`} onClick={() => setModoId(m.id)}>
              <span className="modo-nome">{m.nome}</span>
              <span className="modo-resumo">{m.resumo}</span>
              <span className="modo-quem">{m.paraQuem}</span>
              <ul>{m.detalhes.map((d) => <li key={d}>{d}</li>)}</ul>
            </button>
          ))}
          <button role="radio" aria-label="Personalizado" aria-checked={modoId === 'personalizado'} className={`modo${modoId === 'personalizado' ? ' escolhido' : ''}`} onClick={() => setModoId('personalizado')}>
            <span className="modo-nome">Personalizado</span>
            <span className="modo-resumo">Do seu jeito: ajuste cada regra.</span>
            <span className="modo-quem">Parte do Equilibrado. Mexa nas alavancas abaixo.</span>
            <ul>{descreverPersonalizado(personalizado).map((d) => <li key={d}>{d}</li>)}</ul>
          </button>
        </div>
        {modoId === 'personalizado' && <EditorPersonalizado modo={personalizado} aoMudar={setPersonalizado} />}
        <label className="marcar" style={{ display: 'block', margin: '6px 0 14px' }}><input type="checkbox" checked={guia} onChange={(e) => setGuia(e.target.checked)} /> Mostrar o guia para iniciantes (ensina passo a passo como jogar)</label>
        <p className="mudo" style={{ fontSize: 12, margin: '0 0 18px' }}>O modo fica gravado na carreira. Ele não muda o mundo gerado, só o quanto a vida do gestor é dura.</p>
        <div className="grade" style={{ maxWidth: 420 }}>
          <div className="campo"><label htmlFor="nome">Seu nome</label><input id="nome" type="text" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Como a imprensa vai te chamar" autoFocus /></div>
          <div className="campo"><label htmlFor="pac">Universo</label>
            <select id="pac" value={pacoteId} onChange={(e) => setPacoteId(e.target.value)}>{PACOTES.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
          </div>
          <div className="campo"><label htmlFor="sem">Semente do mundo</label><input id="sem" type="number" value={semente} onChange={(e) => setSemente(Number(e.target.value))} />
            <span className="mudo" style={{ fontSize: 12 }}>A mesma semente gera o mesmo mundo.</span></div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn" onClick={aoVoltar}>Voltar</button>
            <button className="btn primario" onClick={criar} disabled={gerando}>{gerando ? 'Gerando o mundo…' : 'Criar mundo'}</button>
          </div>
        </div>
      </div>
    </main>
  );
}

function EscolhaClube({ jogo, aoEscolher }: { jogo: Jogo; aoEscolher: (id: string, aporte: number) => void }) {
  const ofertas = jogo.estado.gestor.ofertas;
  // Brasil primeiro (por divisão); depois cada país, com a primeira divisão antes da segunda. Estaduais e grupos continentais ficam de fora.
  const comps = jogo.ligas().map((c) => ({ ...c, nomeCurto: (c.pais ?? 'BRA') === 'BRA' ? c.nomeCurto : `${c.nomePais ?? c.pais} · ${c.nomeCurto}` }))
    .sort((a, b) => Number((a.pais ?? 'BRA') !== 'BRA') - Number((b.pais ?? 'BRA') !== 'BRA') || (a.nomePais ?? '').localeCompare(b.nomePais ?? '') || a.nivel - b.nivel);
  const [sel, setSel] = useState<string | null>(ofertas[0] ?? null);
  // abas: país → liga (a Série D junta todos os grupos)
  const ligasPorPais = new Map<string, { id: string; nomeCurto: string; clubes: string[] }[]>();
  for (const c of comps) {
    const pais = c.nomePais ?? ((c.pais ?? 'BRA') === 'BRA' ? 'Brasil' : c.pais ?? '');
    const l = ligasPorPais.get(pais) ?? [];
    if (c.grupo) { const d = l.find((x) => x.id === 'serie-d'); if (d) d.clubes.push(...c.clubes); else l.push({ id: 'serie-d', nomeCurto: 'Série D', clubes: [...c.clubes] }); }
    else l.push({ id: c.id, nomeCurto: (c.pais ?? 'BRA') === 'BRA' ? c.nomeCurto : c.nomeCurto.replace(/^.*? · /, ''), clubes: c.clubes });
    ligasPorPais.set(pais, l);
  }
  const ORDEM_PAISES = ['Brasil', 'Inglaterra', 'Espanha', 'Itália', 'Alemanha', 'França', 'Portugal', 'Holanda', 'Bélgica', 'Turquia', 'Escócia', 'Áustria', 'Suíça', 'Grécia', 'República Tcheca', 'Dinamarca', 'Croácia', 'Ucrânia', 'Polônia', 'Argentina', 'Uruguai', 'Colômbia', 'Chile', 'Equador', 'Paraguai', 'Peru', 'México', 'Estados Unidos', 'Arábia Saudita', 'Catar', 'Emirados Árabes', 'Japão', 'Coreia do Sul', 'Austrália', 'Egito', 'Marrocos', 'Tunísia', 'África do Sul'];
  const posPais = (p: string) => { const i = ORDEM_PAISES.indexOf(p); return i < 0 ? 999 : i; };
  const paises = [...ligasPorPais.keys()].sort((a, b) => posPais(a) - posPais(b) || a.localeCompare(b));
  const [paisSel, setPaisSel] = useState(paises[0]);
  const [ligaSel, setLigaSel] = useState<string | null>(null);
  const ligasDoPais = ligasPorPais.get(paisSel) ?? [];
  const ligaAtual = ligasDoPais.find((l) => l.id === ligaSel) ?? ligasDoPais[0];
  const clube = sel ? jogo.clube(sel) : null;
  const dif = sel ? jogo.dificuldade(sel) : null;
  const obj = sel ? jogo.objetivoPara(sel) : null;
  const desempregado = jogo.estado.gestor.historico.length > 0 || ofertas.length > 0;
  const lista = (ids: string[]) => [...ids].sort((a, b) => jogo.clube(b).reputacao - jogo.clube(a).reputacao);
  const [aporte, setAporte] = useState(0);
  const [aporteTexto, setAporteTexto] = useState('');
  const PRESETS = [0, 1e6, 5e6, 10e6, 50e6, 100e6];
  const lerAporte = (t: string) => { setAporteTexto(t); const n = Number(t.replace(/\./g, '').replace(',', '.')); setAporte(isFinite(n) && n > 0 ? Math.round(n * 1e6) / 1e6 * 1 : 0); };
  const divida = clube ? jogo.dividaTotal(clube) : 0;
  return (
    <main className="conteudo" style={{ height: '100%' }}>
      <h1>{desempregado ? 'Propostas de emprego' : 'Escolha seu clube'}</h1>
      <p className="lead">{desempregado ? 'Clubes interessados no seu trabalho.' : 'Qualquer clube do universo. Veja o desafio antes de confirmar.'}</p>
      {!desempregado && (
        <div className="escolha-paises" role="tablist" aria-label="País">
          {paises.map((pais) => <button key={pais} role="tab" aria-selected={pais === paisSel} onClick={() => { setPaisSel(pais); setLigaSel(null); }}>{pais}</button>)}
        </div>
      )}
      {!desempregado && (
        <div className="escolha-ligas" role="tablist" aria-label="Liga">
          {ligasDoPais.map((l) => (
            <button key={l.id} role="tab" aria-selected={l.id === ligaAtual?.id} onClick={() => setLigaSel(l.id)}>
              <LogoCompeticao jogo={jogo} id={l.id === 'serie-d' ? 'serie-d' : l.id} tamanho={40} rotulo={l.nomeCurto} />
              <span>{l.nomeCurto}</span>
            </button>
          ))}
        </div>
      )}
      <div className="escolha-corpo">
        <div className="grade-clubes">
          {lista(desempregado ? ofertas : ligaAtual?.clubes ?? []).map((id) => {
            const c = jogo.clube(id);
            return (
              <button key={id} className={`cartao-clube ${id === sel ? 'ativo' : ''}`} onClick={() => setSel(id)}>
                <Escudo clube={c} tamanho={60} />
                <strong>{c.nomeCurto}</strong>
                <Estrelas valor={c.reputacao} />
                <small className="mudo">força {jogo.forcaElenco(id).toFixed(0)}</small>
              </button>
            );
          })}
        </div>
        {clube && dif && obj ? (
          <div className="bloco escolha-detalhe">
            <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}><Escudo clube={clube} tamanho={64} /><div><h1>{clube.nome}</h1><p className="mudo" style={{ margin: 0 }}>{clube.cidade} · {jogo.competicaoDoClube(clube.id).nome}</p></div></div>
            <p style={{ fontFamily: 'var(--display)', fontSize: 18, margin: '16px 0 4px' }}>{dif.resumo}</p>
            <p style={{ margin: 0 }}>Dificuldade: <strong className={dif.indice >= 3 ? 'neg' : dif.indice <= 1 ? 'pos' : 'ambar'}>{dif.rotulo}</strong></p>
            <div className="grade grade-3" style={{ margin: '16px 0' }}>
              <div><h3>Objetivo</h3>{obj.texto}</div>
              <div><h3>Força do elenco</h3><span className="grande">{jogo.forcaElenco(clube.id).toFixed(0)}</span></div>
              <div><h3>Caixa</h3><span className={`grande ${clube.financas.saldo < 0 ? 'neg' : ''}`}>{dinheiro(clube.financas.saldo)}</span></div>
              <div><h3>Estádio</h3>{clube.estadio.nome}<br /><span className="mudo">{clube.estadio.capacidade.toLocaleString('pt-BR')} lugares</span></div>
              <div><h3>Torcida</h3>{clube.torcida >= 1000 ? `${(clube.torcida / 1000).toFixed(1).replace('.', ',')} ${clube.torcida >= 2000 ? 'milhões' : 'milhão'}` : `${clube.torcida} mil`}</div>
              <div><h3>Natureza</h3>{clube.natureza === 'saf' ? 'SAF (dono investidor)' : 'Associativo (presidente eleito)'}</div>
              <div><h3>Dívida de longo prazo</h3><span className={divida > 0 ? 'neg' : 'pos'}>{divida > 0 ? dinheiro(divida) : 'Nenhuma'}</span></div>
            </div>
            {!desempregado && (
              <fieldset className="aporte">
                <legend>Injetar dinheiro no clube</legend>
                <p className="mudo" style={{ margin: '0 0 8px' }}>Opcional: um aporte seu entra no caixa assim que você assumir.</p>
                <div className="aporte-opcoes">
                  {PRESETS.map((v) => (
                    <button key={v} type="button" className={`chip ${aporte === v && !aporteTexto ? 'ativo' : ''}`} onClick={() => { setAporte(v); setAporteTexto(''); }}>
                      {v === 0 ? 'Nenhum' : dinheiro(v)}
                    </button>
                  ))}
                  <label className="aporte-livre">Outro valor (R$)
                    <input inputMode="numeric" placeholder="ex.: 25000000" value={aporteTexto} onChange={(e) => lerAporte(e.target.value)} />
                  </label>
                </div>
              </fieldset>
            )}
            <button className="btn primario" style={{ padding: '10px 22px', fontSize: 16 }} onClick={() => aoEscolher(clube.id, desempregado ? 0 : aporte)}>
              Assumir o {clube.nomeCurto}{!desempregado && aporte > 0 ? ` com ${dinheiro(aporte)}` : ''}
            </button>
          </div>
        ) : <p className="mudo">Escolha um clube para ver o desafio.</p>}
      </div>
    </main>
  );
}

// ============================================================ Carreira
function Carreira({ jogo, versao, atualizar, aoSair }: { jogo: Jogo; versao: number; atualizar: () => void; aoSair: () => void }) {
  const [secao, setSecaoBruta] = useState<Secao>('painel');
  const [historicoSecoes, setHistoricoSecoes] = useState<Secao[]>([]);
  /** Troca de seção guardando a anterior, para o botão Voltar. */
  const setSecao = (s: Secao) => setSecaoBruta((atual) => { if (atual !== s) setHistoricoSecoes((h) => [...h.slice(-19), atual]); return s; });
  const voltar = () => setHistoricoSecoes((h) => { const ant = h[h.length - 1]; if (ant) setSecaoBruta(ant); return h.slice(0, -1); });
  const [jogador, setJogador] = useState<Jogador | null>(null);
  const [partida, setPartida] = useState<Partida | null>(null);
  const [diaDeJogo, setDiaDeJogo] = useState<Partida | null>(null);
  const [mensagens, setMensagens] = useState<Mensagem[] | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [preJogo, setPreJogo] = useState(false);
  const [aoVivo, setAoVivo] = useState<Partida | null>(null);
  const [brindes, setBrindes] = useState<Conquista[]>([]);
  const colherConquistas = () => {
    const novas = jogo.conquistas.recentes.splice(0);
    if (novas.length) {
      setBrindes((b) => [...b, ...novas]);
      for (const c of novas) setTimeout(() => setBrindes((b) => b.filter((x) => x.id !== c.id)), 6500);
    }
  };
  const [aviso, setAviso] = useState<string | null>(null);
  const salvando = useRef(false);
  const clube = jogo.clubeDoGestor();
  const nomeSave = saves.nomeArquivo(jogo.estado.gestor.nome);

  const salvar = useCallback(async (auto: boolean) => {
    if (salvando.current) return;
    salvando.current = true;
    try {
      const estado = JSON.parse(jogo.serializar());
      estado.pacoteId = jogo.pacote.id;
      await saves.salvar(auto ? `${nomeSave}-auto` : nomeSave, jogo.resumoSave() + (auto ? ' (automático)' : ''), JSON.stringify(estado));
      if (!auto) setAviso('Carreira salva.');
    } catch (e) { setAviso(`Erro ao salvar: ${e}`); }
    salvando.current = false;
  }, [jogo, nomeSave]);

  const tratarParada = (p: Parada) => {
    if (p.tipo === 'jogo') setDiaDeJogo(p.partida);
    else if (p.tipo === 'mensagem') setMensagens(p.mensagens);
    else if (p.tipo === 'fimTemporada' || p.tipo === 'novaTemporada') { setMensagens(jogo.estado.caixa.filter((m) => !m.lida && m.importante).slice(-4)); void salvar(true); }
    else if (p.tipo === 'desempregado') setMensagens(jogo.estado.caixa.slice(-1));
    else if (p.tipo === 'falencia') void salvar(true);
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
          setEntrada(true);
          setPreJogo(true);
        } else {
          tratarParada(jogo.continuar());
        }
      } catch (e) { setAviso(`Erro na simulação: ${e}`); console.error(e); }
      setOcupado(false);
      if (!aoVivo) colherConquistas();
      atualizar();
    }, 10);
  };

  const jogar = (prelecao: Prelecao, vivo: boolean) => {
    setPreJogo(false);
    const p = jogo.jogarDia(prelecao);
    setDiaDeJogo(null);
    if (p) { if (vivo && p.eventos?.length) setAoVivo(p); else { setPartida(p); colherConquistas(); } }
    void salvar(true);
    atualizar();
  };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && e.ctrlKey) continuar();
      if (e.key === 's' && e.ctrlKey) { e.preventDefault(); void salvar(false); }
      if (e.key === 'Escape') {
        if (jogador || partida || mensagens || preJogo) { setJogador(null); setPartida(null); setMensagens(null); setPreJogo(false); }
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
        <p>{g.historico.length} temporada(s) · {g.titulos.length} título(s) · reputação final {g.reputacao}</p>
        <button className="btn primario" onClick={aoSair}>Voltar ao menu</button>
      </main>
    );
  }
  if (!clube) {
    return <EscolhaClube jogo={jogo} aoEscolher={(id, aporte) => { jogo.escolherClube(id); if (aporte) jogo.injetarDinheiro(id, aporte); setMensagens(null); atualizar(); }} />;
  }
  const prox = diaDeJogo ?? jogo.proximaPartida(clube.id);
  const naoLidas = jogo.estado.caixa.filter((m) => !m.lida).length;
  const props: PropsTela = { jogo, versao, atualizar, abrirJogador: setJogador, abrirPartida: setPartida, irPara: (s) => setSecao(s as Secao) };

  return (
    <div className="app">
      <header className="placar-faixa">
        <div className="placar-marca">
          <button className="btn-voltar" onClick={voltar} disabled={historicoSecoes.length === 0} title="Voltar para a tela anterior (Esc)" aria-label="Voltar para a tela anterior">‹</button>
          <Escudo clube={clube} tamanho={30} />
          <div><div className="clube-nome">{clube.nomeCurto}</div><div className="sub">{jogo.estado.gestor.nome} · {jogo.estado.modo.nome}</div></div>
        </div>
        <div className="placar-centro">
          <div className="lampadas placar-data">{formatarData(jogo.estado.dia)}</div>
          <div className="placar-proximo">
            <span className="rotulo">{diaDeJogo ? 'Dia de jogo' : 'Próxima partida'}</span>
            <span className="jogo">{prox ? `${jogo.clube(prox.mandanteId).nomeCurto} x ${jogo.clube(prox.visitanteId).nomeCurto} · ${formatarData(prox.dia)}` : 'Temporada encerrada'}</span>
          </div>
        </div>
        <button className={`btn-continuar${jogo.estado.gestor.tutorial === PASSOS_GUIA.length - 1 ? ' guia-alvo' : ''}`} onClick={continuar} disabled={ocupado} title="Ctrl+Enter">
          {ocupado ? 'Simulando…' : diaDeJogo ? 'Jogar partida' : 'Continuar'}
        </button>
      </header>
      <nav className="nav" aria-label="Seções">
        <div className="nav-marca"><Emblema tamanho={30} /><span>MANDANTE</span></div>
        {GRUPOS_MENU.map((g) => (
          <div key={g.titulo} className="nav-grupo">
            <span className="nav-titulo">{g.titulo}</span>
            {g.itens.map(([id, rotulo]) => (
              <button key={id} aria-current={secao === id ? 'page' : undefined} onClick={() => setSecao(id)} className={jogo.estado.gestor.tutorial !== undefined && PASSOS_GUIA[jogo.estado.gestor.tutorial]?.secao === id && secao !== id ? 'guia-alvo' : undefined}>
                <Icone nome={id} /><span className="nav-rotulo">{rotulo}</span>
                {id === 'caixa' && naoLidas > 0 && <span className="contador">{naoLidas}</span>}
                {id === 'base' && jogo.base().length > 0 && <span className="contador neutro">{jogo.base().length}</span>}
              </button>
            ))}
          </div>
        ))}
        <div className="rodape">
          <button onClick={() => void salvar(false)} title="Ctrl+S">Salvar</button>
          <button onClick={async () => { await salvar(true); aoSair(); }}>Sair para o menu</button>
        </div>
      </nav>
      <main className="conteudo">
        {aviso && <div className="aviso">{aviso}</div>}
        {diaDeJogo && <div className="aviso">Dia de jogo contra o {jogo.clube(diaDeJogo.mandanteId === clube.id ? diaDeJogo.visitanteId : diaDeJogo.mandanteId).nome}. Ajuste a tática se quiser e clique em Jogar partida.</div>}
        <ProtecaoErro key={secao} aoVoltar={() => setSecao('painel')}>
        <div className="secao">
        {secao === 'painel' && <PainelCarreira {...props} />}
        {secao === 'elenco' && <CentralElenco {...props} />}
        {secao === 'noticias' && <NoticiasTela {...props} />}
        {secao === 'tatica' && <TaticaTela {...props} />}
        {secao === 'partidas' && <Partidas {...props} />}
        {secao === 'tabela' && <TabelaTela {...props} />}
        {secao === 'mercado' && <MercadoTela {...props} />}
        {secao === 'financas' && <Financas {...props} />}
        {secao === 'caixa' && <CaixaTela {...props} />}
        {secao === 'historico' && <HistoricoTela {...props} />}
        {secao === 'base' && <BaseTela {...props} />}
        {secao === 'diretoria' && <DiretoriaTela {...props} />}
        </div>
        </ProtecaoErro>
      </main>
      {jogador && <GavetaJogador key={jogador.id} jogo={jogo} jogador={jogador} aoFechar={() => setJogador(null)} aoMudar={atualizar} />}
      {partida && <JanelaPartida jogo={jogo} partida={partida} aoFechar={() => setPartida(null)} />}
      {preJogo && diaDeJogo && entrada && <EntradaDiaDeJogo jogo={jogo} partida={diaDeJogo} aoFim={fimEntrada} />}
      {preJogo && diaDeJogo && !entrada && <PreJogo jogo={jogo} partida={diaDeJogo} aoJogar={jogar} aoTatica={() => { setPreJogo(false); setSecao('tatica'); }} aoFechar={() => setPreJogo(false)} />}
      {aoVivo && <AoVivo jogo={jogo} partida={aoVivo} aoFim={() => { setPartida(aoVivo); setAoVivo(null); colherConquistas(); }} />}
      <Guia jogo={jogo} secao={secao} irPara={(s) => setSecao(s as Secao)} atualizar={atualizar} />
      {brindes.length > 0 && <Brindes itens={brindes} aoFechar={(id) => setBrindes((b) => b.filter((x) => x.id !== id))} />}
      {mensagens && mensagens.length > 0 && (
        <Janela estreita aoFechar={() => setMensagens(null)}>
          {mensagens.map((m) => { m.lida = true; return (
            <div key={m.id} className="aviso-msg">
              <div className="carta-cab"><RostoRemetente jogo={jogo} m={m} tamanho={52} /><div><div className="carta-de">{m.remetente?.nome}</div><div className="mudo">{m.remetente?.cargo}</div></div></div>
              <h2>{m.titulo}</h2><p className="texto-msg" style={{ margin: 0 }}>{m.texto}</p>
            </div>
          ); })}
          <div className="linha-acoes">
            {mensagens.some((m) => m.acao && !m.resolvida) && <button className="btn primario" onClick={() => { setMensagens(null); setSecao('caixa'); }}>Responder</button>}
            <button className={`btn ${mensagens.some((m) => m.acao && !m.resolvida) ? '' : 'primario'}`} onClick={() => setMensagens(null)}>{mensagens.some((m) => m.acao && !m.resolvida) ? 'Depois' : 'Entendi'}</button>
          </div>
        </Janela>
      )}
    </div>
  );
}

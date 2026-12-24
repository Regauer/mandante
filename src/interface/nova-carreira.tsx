/** Criação da carreira em quatro passos: você, dificuldade, começo e clube. */
import { useState, type ReactNode } from 'react';
import {
  AJUSTES,
  APORTES,
  ESTILOS,
  estiloDe,
  opcaoAtual,
  PERFIS,
  prepararGestor,
} from '../aplicacao/comeco';
import { dinheiro, Jogo } from '../aplicacao/jogo';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { FORMACOES } from '../nucleo/tatica/formacoes';
import { EscolhaClube } from './escolha-clube';
import { descreverPersonalizado, EditorPersonalizado } from './modos';
import { carregarPacote, MODO_PADRAO, MODOS, PACOTE_PRINCIPAL, PACOTES } from './pacotes';
import * as saves from './persistencia';
import { mudarPrefs, usePrefs } from './preferencias';

const PASSOS = ['Você', 'Dificuldade', 'Começo', 'Clube'];

function Opcoes<T extends string | number | boolean>({
  rotulo,
  ajuda,
  valor,
  opcoes,
  aoMudar,
  children,
}: {
  rotulo: string;
  ajuda: string;
  valor: T | null;
  opcoes: [T, string][];
  aoMudar: (v: T) => void;
  children?: ReactNode;
}) {
  return (
    <div className="nc-linha">
      <div>
        <strong>{rotulo}</strong>
        <small>{ajuda}</small>
      </div>
      <div className="nc-controles">
        <div className="segmento" role="group" aria-label={rotulo}>
          {opcoes.map(([v, n]) => (
            <button key={String(v)} aria-pressed={v === valor} onClick={() => aoMudar(v)}>
              {n}
            </button>
          ))}
        </div>
        {children}
      </div>
    </div>
  );
}

function CampoDoEstilo({ estilo }: { estilo: string }) {
  const e = estiloDe(estilo);
  const vagas = e?.tatica ? FORMACOES[e.tatica.formacao] : null;

  return (
    <figure className="nc-campo">
      <svg viewBox="0 0 70 100" role="img" aria-label={e?.texto}>
        <path d="M2 2H68V98H2ZM2 50H68M18 2V16H52V2M18 98V84H52V98" />
        <circle cx="35" cy="50" r="9" />
        {vagas?.map((v, i) => (
          <circle
            key={i}
            className="nc-peca"
            cx={5 + (v.y / 7) * 60}
            cy={95 - (v.x / 11) * 90}
            r="3.6"
          />
        ))}
        {!vagas && (
          <text x="35" y="70" textAnchor="middle">
            Formação do clube
          </text>
        )}
      </svg>
      <figcaption>
        <strong>{e?.nome}</strong>
        {e?.texto}
      </figcaption>
    </figure>
  );
}

export function NovaCarreira({
  aoSair,
  aoComecar,
}: {
  aoSair: () => void;
  aoComecar: (j: Jogo) => void;
}) {
  const p = usePrefs();
  const [passo, setPasso] = useState(0);
  const [nome, setNome] = useState('');
  const [perfil, setPerfil] = useState(PERFIS[0].id);
  const [estilo, setEstilo] = useState(ESTILOS[0].id);
  const [base, setBase] = useState(MODO_PADRAO);
  const [modo, setModo] = useState<ModoJogo>(MODO_PADRAO);
  const [condicoes, setCondicoes] = useState(false);
  const [comeco, setComeco] = useState<'escolher' | 'propostas'>('escolher');
  const [aporte, setAporte] = useState(0);
  const [livre, setLivre] = useState('');
  const [guia, setGuia] = useState(true);
  const [pacoteId, setPacoteId] = useState(PACOTE_PRINCIPAL);
  const [semente, setSemente] = useState(() => Math.floor(Date.now() % 1000000));
  const [jogo, setJogo] = useState<Jogo | null>(null);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [, redesenhar] = useState(0);
  const ajustado = (Object.keys(base) as (keyof ModoJogo)[]).some((k) => base[k] !== modo[k]);

  const criarMundo = () => {
    setGerando(true);
    setErro(null);
    setTimeout(async () => {
      try {
        const m = ajustado
          ? {
              ...modo,
              id: 'personalizado',
              nome: `${base.nome} ajustado`,
              resumo: 'Do seu jeito.',
              detalhes: descreverPersonalizado(modo),
            }
          : base;
        const j = Jogo.novo(await carregarPacote(pacoteId), semente, nome.trim() || 'Gestor', m);
        if (guia) j.estado.gestor.tutorial = 0;
        if (condicoes) j.estado.condicoesReais = true;
        prepararGestor(j, { perfil, estilo, comeco });
        j.estado.arquivo = await saves.nomeLivre(j.estado.gestor.nome);
        setJogo(j);
        setPasso(3);
      } catch (e) {
        setErro(`Não foi possível criar o mundo: ${e}`);
      }
      setGerando(false);
    }, 30);
  };

  const ir = (n: number) => {
    if (n === 3) {
      criarMundo();
    } else {
      setJogo(null);
      setPasso(n);
    }
  };

  const cabeca = (
    <header className="nc-topo">
      <button className="btn" onClick={() => (passo === 0 ? aoSair() : ir(passo - 1))}>
        ‹ {passo === 0 ? 'Menu' : 'Voltar'}
      </button>
      <ol>
        {PASSOS.map((x, i) => (
          <li key={x}>
            <button
              aria-current={i === passo ? 'step' : undefined}
              className={i < passo ? 'feito' : ''}
              disabled={gerando}
              onClick={() => i !== passo && ir(i)}
            >
              <b>{i + 1}</b>
              {x}
            </button>
          </li>
        ))}
      </ol>
      {passo < 3 ? (
        <button className="btn primario" disabled={gerando} onClick={() => ir(passo + 1)}>
          {gerando ? 'Criando o mundo…' : passo === 2 ? 'Ver clubes' : 'Avançar'}
        </button>
      ) : (
        <span />
      )}
    </header>
  );

  if (passo === 3 && jogo) {
    return (
      <EscolhaClube
        jogo={jogo}
        aporte={aporte}
        cabeca={cabeca}
        aoTrocarPropostas={() => {
          jogo.gerarOfertas(null);
          redesenhar((n) => n + 1);
        }}
        aoEscolher={(id) => {
          jogo.escolherClube(id);
          if (aporte) jogo.injetarDinheiro(id, aporte);
          aoComecar(jogo);
        }}
      />
    );
  }

  return (
    <main className="nc">
      {cabeca}
      <div className="nc-corpo">
        {erro && <div className="erro">{erro}</div>}
        {passo === 0 && (
          <div className="nc-voce">
            <div>
              <h1>Quem é o novo comandante?</h1>
              <label className="nc-nome">
                Seu nome
                <input
                  type="text"
                  value={nome}
                  maxLength={40}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Como a imprensa vai te chamar"
                  autoFocus
                />
              </label>
              <h2>Sua história</h2>
              <div className="nc-cartoes" role="radiogroup" aria-label="Sua história">
                {PERFIS.map((x) => (
                  <button
                    key={x.id}
                    role="radio"
                    aria-checked={x.id === perfil}
                    onClick={() => setPerfil(x.id)}
                  >
                    <strong>{x.nome}</strong>
                    <span>{x.texto}</span>
                  </button>
                ))}
              </div>
              <h2>Como seu time joga</h2>
              <div className="nc-cartoes curtos" role="radiogroup" aria-label="Como seu time joga">
                {ESTILOS.map((x) => (
                  <button
                    key={x.id}
                    role="radio"
                    aria-checked={x.id === estilo}
                    onClick={() => setEstilo(x.id)}
                  >
                    <strong>{x.nome}</strong>
                  </button>
                ))}
              </div>
            </div>
            <CampoDoEstilo estilo={estilo} />
          </div>
        )}
        {passo === 1 && (
          <>
            <h1>Qual o tamanho do desafio?</h1>
            <div className="nc-modos" role="radiogroup" aria-label="Dificuldade">
              {MODOS.map((m) => (
                <button
                  key={m.id}
                  role="radio"
                  aria-checked={m.id === base.id}
                  onClick={() => {
                    setBase(m);
                    setModo(m);
                  }}
                >
                  <strong>{m.nome}</strong>
                  <span>{m.resumo}</span>
                </button>
              ))}
            </div>
            <div className="nc-titulo">
              <h2>{ajustado ? `${base.nome}, com seus ajustes` : `O que muda no ${base.nome}`}</h2>
              {ajustado && (
                <button className="btn mini" onClick={() => setModo(base)}>
                  Desfazer ajustes
                </button>
              )}
            </div>
            <div className="nc-ajustes">
              {AJUSTES.map((a) => {
                const i = opcaoAtual(a, modo);
                return (
                  <Opcoes
                    key={a.id}
                    rotulo={a.rotulo}
                    ajuda={i < 0 ? 'Valor seu, do ajuste fino.' : a.ajuda}
                    valor={i < 0 ? null : i}
                    opcoes={a.opcoes.map((o, n) => [n, o.nome])}
                    aoMudar={(n) => setModo({ ...modo, ...a.opcoes[n].valores })}
                  />
                );
              })}
            </div>
            <details className="nc-fino">
              <summary>Ajuste fino</summary>
              <EditorPersonalizado modo={modo} aoMudar={setModo} />
            </details>
          </>
        )}
        {passo === 2 && (
          <>
            <h1>Como a carreira começa</h1>
            <div className="nc-ajustes unica">
              <Opcoes
                rotulo="Primeiro clube"
                ajuda={
                  comeco === 'escolher'
                    ? 'Você escolhe entre todos os clubes do jogo.'
                    : 'Três clubes que aceitam a sua reputação fazem propostas.'
                }
                valor={comeco}
                opcoes={[
                  ['escolher', 'Eu escolho'],
                  ['propostas', 'Receber propostas'],
                ]}
                aoMudar={setComeco}
              />
              <Opcoes
                rotulo="Dinheiro seu no clube"
                ajuda="Entra no caixa e abre espaço na folha assim que você assume."
                valor={livre ? null : aporte}
                opcoes={APORTES.map((v) => [v, v ? dinheiro(v) : 'Nenhum'])}
                aoMudar={(v) => {
                  setAporte(v);
                  setLivre('');
                }}
              >
                <label className="nc-livre">
                  Outro valor, em milhões
                  <input
                    type="text"
                    inputMode="decimal"
                    value={livre}
                    placeholder="250"
                    onChange={(e) => {
                      const t = e.target.value.replace(/[^\d,.]/g, ''),
                        n = Number(t.replace(',', '.'));
                      setLivre(t);
                      setAporte(isFinite(n) ? Math.round(n * 1e6) : 0);
                    }}
                  />
                </label>
              </Opcoes>
              {PACOTES.length > 1 && (
                <Opcoes
                  rotulo="Clubes e jogadores"
                  ajuda="No mundo inventado, os times têm a mesma força, com nomes e escudos criados para o jogo."
                  valor={pacoteId}
                  opcoes={PACOTES.map((x) => [x.id, x.nome] as [string, string])}
                  aoMudar={setPacoteId}
                />
              )}
              <Opcoes
                rotulo="Condições de jogo"
                ajuda="Chuva, calor, altitude, gramado e viagem passam a mexer nas partidas. Em “Iguais para todos”, nada disso conta."
                valor={condicoes}
                opcoes={[
                  [false, 'Iguais para todos'],
                  [true, 'Realistas'],
                ]}
                aoMudar={setCondicoes}
              />
              <Opcoes
                rotulo="Guia passo a passo"
                ajuda="Mostra onde fica cada coisa nos primeiros dias."
                valor={guia}
                opcoes={[
                  [true, 'Sim'],
                  [false, 'Não'],
                ]}
                aoMudar={setGuia}
              />
              <Opcoes
                rotulo="Salvamento automático"
                ajuda="Também salva sempre ao sair e na virada da temporada."
                valor={p.salvarAuto}
                opcoes={[
                  ['partida', 'A cada partida'],
                  ['semana', 'Toda semana'],
                  ['mes', 'Todo mês'],
                  ['nunca', 'Desligado'],
                ]}
                aoMudar={(v) => mudarPrefs({ salvarAuto: v })}
              />
              <Opcoes
                rotulo="Partida ao vivo"
                ajuda="Dá para trocar durante o jogo."
                valor={p.modo}
                opcoes={[
                  ['corrido', 'Jogo corrido'],
                  ['momentos', 'Só os momentos'],
                ]}
                aoMudar={(v) => mudarPrefs({ modo: v })}
              />
            </div>
            <details className="nc-fino">
              <summary>Mundo do jogo</summary>
              <div className="nc-mundo">
                <label>
                  Número do mundo
                  <input
                    type="number"
                    value={semente}
                    onChange={(e) => setSemente(Number(e.target.value))}
                  />
                  <small className="mudo">O mesmo número cria o mesmo mundo.</small>
                </label>
              </div>
            </details>
          </>
        )}
      </div>
    </main>
  );
}

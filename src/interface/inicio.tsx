/** Menu principal: continuar em destaque e o resto a um clique, sem textos sobrando. */
import { getCurrentWindow } from '@tauri-apps/api/window';
import { useEffect, useMemo, useState } from 'react';
import { Jogo } from '../aplicacao/jogo';
import { Abertura } from './abertura';
import { Escudo, Janela } from './componentes';
import { Configuracoes } from './configuracoes';
import { Icone } from './icones';
import { Logotipo } from './logo';
import { acharClube, carregarPacote, MODO_PADRAO } from './pacotes';
import type { ClubeReal } from '../nucleo/gerador/pacote';
import * as saves from './persistencia';

interface CarreiraSalva {
  base: string;
  recente: saves.InfoSave;
  arquivos: string[];
  quem: string;
  clube: string;
  data: string;
  proximo?: string;
}

/** O save manual e o automático da mesma carreira viram um item só (vale o mais novo). */
function agrupar(lista: saves.InfoSave[]): CarreiraSalva[] {
  const m = new Map<string, CarreiraSalva>();

  for (const s of [...lista].sort((a, b) => b.modificado - a.modificado)) {
    const base = s.nome.replace(/-auto$/, ''),
      ja = m.get(base);
    if (ja) {
      ja.arquivos.push(s.nome);
      continue;
    }
    const [quem, clube, data, proximo] = s.resumo.replace(/ \(automático\)$/, '').split(' — ');
    m.set(base, {
      base,
      recente: s,
      arquivos: [s.nome],
      quem,
      clube: clube ?? s.resumo,
      data: data ?? '',
      proximo,
    });
  }
  return [...m.values()];
}

const quando = (ms: number) =>
  new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function EscudoSalvo({ nome, tamanho }: { nome: string; tamanho: number }) {
  const [c, setC] = useState<ClubeReal | null>(null);

  useEffect(() => {
    let vivo = true;
    void acharClube(nome).then((x) => {
      if (vivo) setC(x);
    });
    return () => {
      vivo = false;
    };
  }, [nome]);

  if (!c) {
    return (
      <span className="hub-sem-escudo" style={{ width: tamanho, height: tamanho }}>
        <Icone nome="gestor" tamanho={tamanho * 0.5} />
      </span>
    );
  }

  return (
    <Escudo
      clube={
        {
          id: `salvo-${c.sigla}`,
          sigla: c.sigla,
          cores: c.cores,
          escudo: c.escudo,
          desenho: c.desenho,
          cidade: c.cidade,
        } as Parameters<typeof Escudo>[0]['clube']
      }
      tamanho={tamanho}
    />
  );
}

function Carregar({
  carreiras,
  aoAbrir,
  aoApagar,
  aoFechar,
}: {
  carreiras: CarreiraSalva[];
  aoAbrir: (c: CarreiraSalva) => void;
  aoApagar: (c: CarreiraSalva) => void;
  aoFechar: () => void;
}) {
  const [apagar, setApagar] = useState<string | null>(null);

  return (
    <Janela aoFechar={aoFechar}>
      <h1>Suas carreiras</h1>
      <ul className="lista-carreiras">
        {carreiras.map((c) => (
          <li key={c.base}>
            <EscudoSalvo nome={c.clube} tamanho={56} />
            <div>
              <strong>{c.clube}</strong>
              <span>
                {c.quem}, {c.data}
              </span>
              <small className="mudo">Salva em {quando(c.recente.modificado)}</small>
            </div>
            {apagar === c.base ? (
              <span className="confirmar">
                <span>Apagar de vez?</span>
                <button
                  className="btn perigo"
                  onClick={() => {
                    aoApagar(c);
                    setApagar(null);
                  }}
                >
                  Apagar
                </button>
                <button className="btn" onClick={() => setApagar(null)}>
                  Manter
                </button>
              </span>
            ) : (
              <span className="confirmar">
                <button className="btn" onClick={() => setApagar(c.base)}>
                  Apagar
                </button>
                <button className="btn primario" onClick={() => aoAbrir(c)}>
                  Jogar
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {!carreiras.length && (
        <p className="vazio">Nenhuma carreira salva. Comece uma nova no menu.</p>
      )}
    </Janela>
  );
}

export function Inicio({
  aoNovo,
  aoRapido,
  aoCarregar,
}: {
  aoNovo: () => void;
  aoRapido: () => void;
  aoCarregar: (j: Jogo) => void;
}) {
  const [lista, setLista] = useState<saves.InfoSave[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [janela, setJanela] = useState<'carregar' | 'config' | null>(null);
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const reler = () =>
    saves
      .listar()
      .then(setLista)
      .catch((e) => setErro(String(e)));
  useEffect(() => {
    void reler();
  }, []);
  const carreiras = useMemo(() => agrupar(lista ?? []), [lista]);

  const abrir = async (c: CarreiraSalva) => {
    setAbrindo(c.base);
    setJanela(null);
    setErro(null);
    try {
      const json = await saves.carregar(c.recente.nome);
      const pacoteId = /"pacoteId":"([^"]+)"/.exec(json)?.[1] ?? 'ficticio';
      const j = Jogo.carregar(json, await carregarPacote(pacoteId), MODO_PADRAO);
      j.estado.arquivo ??= c.base;
      aoCarregar(j);
    } catch (e) {
      setErro(`Não foi possível abrir esta carreira: ${e}`);
      setAbrindo(null);
    }
  };

  const apagar = async (c: CarreiraSalva) => {
    try {
      for (const n of c.arquivos) await saves.excluir(n);
    } catch (e) {
      setErro(`Não foi possível apagar: ${e}`);
    }
    await reler();
  };
  const topo = carreiras[0];

  return (
    <main className="menu-inicial">
      <Abertura />
      <svg
        className="menu-campo"
        viewBox="0 0 1000 640"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <circle cx="500" cy="320" r="150" />
        <path d="M500 0V640M0 130H150V510H0M1000 130H850V510H1000" />
        <circle cx="500" cy="320" r="4" className="ponto" />
      </svg>
      <Logotipo tamanho={400} />
      <nav className="menu-opcoes" aria-label="Menu principal">
        {topo && (
          <button className="menu-continuar" onClick={() => abrir(topo)} disabled={!!abrindo}>
            <EscudoSalvo nome={topo.clube} tamanho={104} />
            <span>
              <b>{abrindo === topo.base ? 'Abrindo…' : 'Continuar'}</b>
              <strong>{topo.clube}</strong>
              <span>{topo.data}</span>
              {topo.proximo && <span>Próximo jogo {topo.proximo}</span>}
            </span>
          </button>
        )}
        <button className={`menu-item ${lista && !topo ? 'destaque' : ''}`} onClick={aoNovo}>
          <Icone nome="contrato" tamanho={24} /> Nova carreira
        </button>
        {carreiras.length > 0 && (
          <button className="menu-item" onClick={() => setJanela('carregar')}>
            <Icone nome="salvar" tamanho={24} /> Carregar carreira{' '}
            <span className="conta">{carreiras.length}</span>
          </button>
        )}
        <button className="menu-item" onClick={aoRapido}>
          <Icone nome="rapido" tamanho={24} /> Jogo rápido
        </button>
        <button className="menu-item" onClick={() => setJanela('config')}>
          <Icone nome="config" tamanho={24} /> Configurações
        </button>
        {saves.noTauri() && (
          <button className="menu-item" onClick={() => void getCurrentWindow().close()}>
            <Icone nome="sair" tamanho={24} /> Sair do jogo
          </button>
        )}
        {erro && <div className="erro">{erro}</div>}
      </nav>
      {janela === 'config' && <Configuracoes aoFechar={() => setJanela(null)} />}
      {janela === 'carregar' && (
        <Carregar
          carreiras={carreiras}
          aoAbrir={abrir}
          aoApagar={apagar}
          aoFechar={() => setJanela(null)}
        />
      )}
    </main>
  );
}

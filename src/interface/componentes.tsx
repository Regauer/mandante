import { BarraEnergia } from './barra-energia';
import { Component, useEffect, useReducer, useState, type ErrorInfo, type ReactNode } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import { EmblemaEstilo } from './estilo-jogo';
import { para20 } from '../nucleo/entidades/overall';
import type { Clube, Jogador } from '../nucleo/entidades/tipos';
import { urlEscudoDesenhado } from './escudo-desenhado';

// Escudos do pacote são servidos pelo caminho (dados/universos/<pacote>/escudos*/...); sem arquivo, cai no escudo desenhado.
const urlEscudo = (caminho?: string) => (caminho ? `/dados/universos/${caminho}` : undefined);
const escudosQuebrados = new Set<string>();

// Escudos SVG pesados são desenhados uma vez em 128 px e reaproveitados nas listas (leve em PC fraco).
const rasters = new Map<string, string>();
const pendentes = new Set<string>();
const ouvintes = new Set<() => void>();

function rasterizar(url: string) {
  if (rasters.has(url) || pendentes.has(url) || typeof document === 'undefined') return;
  pendentes.add(url);
  const img = new Image();

  img.onload = () => {
    try {
      const alvo = Math.max(256, Math.round(128 * (window.devicePixelRatio || 1) * 1.5));
      const k = alvo / Math.max(img.naturalWidth || 128, img.naturalHeight || 128);
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round((img.naturalWidth || 128) * k));
      cv.height = Math.max(1, Math.round((img.naturalHeight || 128) * k));
      cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
      rasters.set(url, cv.toDataURL('image/png'));
    } catch {
      rasters.set(url, url);
    }
    pendentes.delete(url);
    for (const o of ouvintes) {
      o();
    }
  };

  img.onerror = () => {
    escudosQuebrados.add(url);
    pendentes.delete(url);
    for (const o of ouvintes) {
      o();
    }
  };
  img.src = url;
}

export function Escudo({ clube, tamanho = 28 }: { clube: Clube; tamanho?: number }) {
  const [, redesenhar] = useReducer((x: number) => x + 1, 0);
  const bruta = urlEscudo(clube.escudo);
  const urlBruta = bruta && !escudosQuebrados.has(bruta) ? bruta : undefined;
  const usaRaster = !!urlBruta && urlBruta.includes('.svg') && tamanho <= 64;

  useEffect(() => {
    if (!usaRaster || rasters.has(urlBruta!)) return;
    ouvintes.add(redesenhar);
    rasterizar(urlBruta!);
    return () => {
      ouvintes.delete(redesenhar);
    };
  }, [usaRaster, urlBruta]);
  const url = usaRaster ? (rasters.get(urlBruta!) ?? urlBruta) : urlBruta;

  if (url) {
    return (
      <img
        className="escudo"
        src={url}
        alt=""
        decoding="async"
        draggable={false}
        style={{ width: tamanho, height: tamanho, objectFit: 'contain' }}
        onError={() => {
          escudosQuebrados.add(url);
          redesenhar();
        }}
      />
    );
  }

  return (
    <img
      className="escudo"
      src={urlEscudoDesenhado(clube, tamanho >= 44)}
      alt=""
      decoding="async"
      draggable={false}
      style={{ width: tamanho, height: tamanho, objectFit: 'contain' }}
    />
  );
}

export function NomeClube({
  clube,
  tamanho = 22,
  curto = false,
}: {
  clube: Clube;
  tamanho?: number;
  curto?: boolean;
}) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <Escudo clube={clube} tamanho={tamanho} />
      <span>{curto ? clube.nomeCurto : clube.nome}</span>
    </span>
  );
}

export function classeValor(v20: number): string {
  return v20 <= 6 ? 'v-1' : v20 <= 10 ? 'v-2' : v20 <= 14 ? 'v-3' : v20 <= 17 ? 'v-4' : 'v-5';
}

export function Atributo({ nome, valor }: { nome: string; valor: number }) {
  const v = para20(valor);

  return (
    <div className="atr">
      <span>{nome}</span>
      <span className={`v ${classeValor(v)}`}>{v}</span>
    </div>
  );
}

export function Forma({ ultimos }: { ultimos: ('V' | 'E' | 'D')[] }) {
  return (
    <span className="forma">
      {ultimos.map((r, i) => (
        <i key={i} className={r}>
          {r}
        </i>
      ))}
    </span>
  );
}

export function Estrelas({ valor }: { valor: number }) {
  // overall 1–100 → 0,5–5 estrelas
  const e = Math.max(0.5, Math.min(5, Math.round(((valor - 25) / 13) * 2) / 2));
  return (
    <span className="ambar" title={`${valor}`}>
      {'★'.repeat(Math.floor(e))}
      {e % 1 ? '½' : ''}
    </span>
  );
}

export function EtiquetasJogador({ j }: { j: Jogador }) {
  return (
    <>
      {j.caracteristicas.map((c) => (
        <EmblemaEstilo key={c} c={c} tamanho={30} rotulo />
      ))}
      {j.lesaoDias > 0 && (
        <span className="etiqueta lesao">
          {j.lesaoNome} ({j.lesaoDias}d)
        </span>
      )}
      {j.suspensoJogos > 0 && <span className="etiqueta lesao">Suspenso</span>}
      {!!j.naSelecao && <span className="etiqueta">Na seleção</span>}
    </>
  );
}

export function Segmentado<T extends string>({
  opcoes,
  valor,
  aoMudar,
}: {
  opcoes: { v: T; rotulo: string }[];
  valor: T;
  aoMudar: (v: T) => void;
}) {
  return (
    <span className="segmentado" role="group">
      {opcoes.map((o) => (
        <button key={o.v} aria-pressed={o.v === valor} onClick={() => aoMudar(o.v)}>
          {o.rotulo}
        </button>
      ))}
    </span>
  );
}

export function Janela({
  children,
  aoFechar,
  estreita,
}: {
  children: ReactNode;
  aoFechar?: () => void;
  estreita?: boolean;
}) {
  return (
    <div
      className="veu"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) aoFechar?.();
      }}
    >
      <div className={`janela${estreita ? ' estreita' : ''}`} role="dialog" aria-modal="true">
        {aoFechar && (
          <button
            className="janela-fechar"
            onClick={aoFechar}
            title="Fechar (Esc)"
            aria-label="Fechar"
          >
            ✕
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

type Coluna<T> = {
  id: string;
  rotulo: string;
  valor: (t: T) => string | number;
  render?: (t: T) => ReactNode;
  num?: boolean;
  titulo?: string;
};

/** Tabela densa com ordenação por coluna (público de simulador vive de listas). */
export function TabelaOrdenavel<T>({
  linhas,
  colunas,
  chave,
  aoClicar,
  ordemInicial,
  classeLinha,
}: {
  linhas: T[];
  colunas: Coluna<T>[];
  chave: (t: T) => string;
  aoClicar?: (t: T) => void;
  ordemInicial?: string;
  classeLinha?: (t: T) => string;
}) {
  const [ordem, setOrdem] = useState<{ id: string; desc: boolean } | null>(
    ordemInicial ? { id: ordemInicial, desc: true } : null,
  );
  const col = ordem ? colunas.find((c) => c.id === ordem.id) : null;

  const ordenadas = col
    ? [...linhas].sort((a, b) => {
        const va = col.valor(a),
          vb = col.valor(b);
        const r =
          typeof va === 'number' && typeof vb === 'number'
            ? va - vb
            : String(va).localeCompare(String(vb));
        return ordem!.desc ? -r : r;
      })
    : linhas;

  return (
    <table>
      <thead>
        <tr>
          {colunas.map((c) => (
            <th
              key={c.id}
              className={`ord${c.num ? ' n' : ''}`}
              title={c.titulo}
              onClick={() => setOrdem((o) => ({ id: c.id, desc: o?.id === c.id ? !o.desc : true }))}
            >
              {c.rotulo}
              {ordem?.id === c.id ? (ordem.desc ? ' ▾' : ' ▴') : ''}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ordenadas.map((l) => (
          <tr
            key={chave(l)}
            data-id={chave(l)}
            className={`${aoClicar ? 'clicavel' : ''} ${classeLinha?.(l) ?? ''}`}
            onClick={() => aoClicar?.(l)}
          >
            {colunas.map((c) => (
              <td key={c.id} className={c.num ? 'n' : ''}>
                {c.render ? c.render(l) : c.valor(l)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Setinha verde ou vermelha ao lado do geral: quanto subiu ou caiu na temporada. Ao passar o mouse, mostra também o último mês. */
export function GanhoGeral({ jogo, j, detalhe }: { jogo: Jogo; j: Jogador; detalhe?: boolean }) {
  const { temporada, mes } = jogo.ganhoGeral(j);
  const n = temporada || mes;
  const texto = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : 'igual');
  if (!n) return null;

  return (
    <span
      className={`ganho ${n > 0 ? 'sobe' : 'cai'}${detalhe ? ' maior' : ''}`}
      title={`Temporada: ${texto(temporada)}\nÚltimo mês: ${texto(mes)}`}
      aria-label={`Geral ${n > 0 ? 'subiu' : 'caiu'} ${Math.abs(n)}`}
    >
      <svg viewBox="0 0 12 12" aria-hidden="true">
        <path
          d={
            n > 0
              ? 'M6 1.500 L10.800 7 H7.900 V10.500 H4.100 V7 H1.200 Z'
              : 'M6 10.500 L10.800 5 H7.900 V1.500 H4.100 V5 H1.200 Z'
          }
        />
      </svg>
      {Math.abs(n)}
    </span>
  );
}

export function colunasJogador(jogo: Jogo, extra: Coluna<Jogador>[] = []): Coluna<Jogador>[] {
  return [
    {
      id: 'pos',
      rotulo: 'Pos',
      valor: (j) =>
        ['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA'].indexOf(j.posicao),
      render: (j) => <span className="pos-tag">{j.posicao}</span>,
    },
    {
      id: 'nome',
      rotulo: 'Nome',
      valor: (j) => j.nome,
      render: (j) => (
        <span>
          {j.nome}
          {j.lesaoDias > 0 && (
            <span className="neg" title={j.lesaoNome ?? ''}>
              {' '}
              ✚
            </span>
          )}
          {!!j.naSelecao && (
            <span className="etiqueta" style={{ marginLeft: 6 }}>
              Na seleção
            </span>
          )}
          {j.suspensoJogos > 0 && (
            <span className="neg" title="Suspenso">
              {' '}
              ■
            </span>
          )}
        </span>
      ),
    },
    { id: 'idade', rotulo: 'Idade', valor: (j) => jogo.idade(j), num: true },
    {
      id: 'ovr',
      rotulo: 'Geral',
      valor: (j) => jogo.overallVisto(j),
      render: (j) => (
        <span title={jogo.conheceBem(j) ? undefined : 'Avaliação do olheiro: pode ter erro'}>
          {jogo.overallVisto(j)}
          {jogo.conheceBem(j) ? '' : '*'}
          <GanhoGeral jogo={jogo} j={j} />
        </span>
      ),
      num: true,
      titulo:
        'Geral na posição principal (resumo; o motor usa os atributos). * = avaliação do olheiro',
    },
    {
      id: 'pot',
      rotulo: 'Potencial',
      valor: (j) => j.potEstimado[1],
      render: (j) => (
        <span>
          {j.potEstimado[0]}–{j.potEstimado[1]}
        </span>
      ),
      num: true,
      titulo: 'Estimativa do olheiro',
    },
    {
      id: 'estilo',
      rotulo: 'Estilo de jogo',
      valor: (j) => j.caracteristicas.length,
      render: (j) => (
        <span className="estilos-linha">
          {j.caracteristicas.map((c) => (
            <EmblemaEstilo key={c} c={c} tamanho={32} rotulo={j.caracteristicas.length === 1} />
          ))}
        </span>
      ),
    },
    {
      id: 'cond',
      rotulo: 'Energia',
      valor: (j) => j.condicao,
      render: (j) => <BarraEnergia v={j.condicao} />,
    },
    ...extra,
  ];
}

/** Se uma tela quebrar, mostra o erro no lugar dela em vez de deixar o aplicativo em branco. */
export class ProtecaoErro extends Component<
  { children: ReactNode; aoVoltar?: () => void },
  { erro: Error | null }
> {
  state = { erro: null as Error | null };

  static getDerivedStateFromError(erro: Error) {
    return { erro };
  }

  componentDidCatch(erro: Error, info: ErrorInfo) {
    console.error('Erro na tela:', erro, info.componentStack);
  }

  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div className="bloco erro-tela" role="alert">
        <h2>Esta tela encontrou um problema</h2>
        <p className="mudo">
          A carreira continua salva. Volte para outra seção e tente de novo; se repetir, anote a
          mensagem abaixo.
        </p>
        <pre>{String(this.state.erro.message)}</pre>
        <button
          className="btn primario"
          onClick={() => {
            this.setState({ erro: null });
            this.props.aoVoltar?.();
          }}
        >
          Voltar
        </button>
      </div>
    );
  }
}

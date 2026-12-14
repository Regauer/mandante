import { Component, useEffect, useReducer, useState, type ErrorInfo, type ReactNode } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import { CARACTERISTICAS } from '../nucleo/entidades/caracteristicas';
import { para20 } from '../nucleo/entidades/overall';
import type { Clube, Jogador } from '../nucleo/entidades/tipos';

// Imagens de escudo dos pacotes de universo (dados/universos/<pacote>/escudos/*)
// Escudos do pacote são servidos pelo caminho (dados/universos/<pacote>/escudos*/...); sem arquivo, cai no escudo desenhado.
const urlEscudo = (caminho?: string) => (caminho ? `/dados/universos/${caminho}` : undefined);
const escudosQuebrados = new Set<string>();

/** Escudo gerado a partir das cores e da sigla. O pacote de dados reais pode substituir por imagem. */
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
      // desenha em 256 px (ou mais em telas com escala alta) para não borrar
      const alvo = Math.max(256, Math.round(128 * (window.devicePixelRatio || 1) * 1.5));
      const k = alvo / Math.max(img.naturalWidth || 128, img.naturalHeight || 128);
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round((img.naturalWidth || 128) * k));
      cv.height = Math.max(1, Math.round((img.naturalHeight || 128) * k));
      cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
      rasters.set(url, cv.toDataURL('image/png'));
    } catch { rasters.set(url, url); }
    pendentes.delete(url);
    for (const o of ouvintes) o();
  };
  img.onerror = () => { escudosQuebrados.add(url); pendentes.delete(url); for (const o of ouvintes) o(); };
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
    return () => { ouvintes.delete(redesenhar); };
  }, [usaRaster, urlBruta]);
  const [c1, c2] = clube.cores;
  const id = `e${clube.id}`;
  const url = usaRaster ? rasters.get(urlBruta!) ?? urlBruta : urlBruta;
  if (url) return <img className="escudo" src={url} alt="" decoding="async" draggable={false} style={{ width: tamanho, height: tamanho, objectFit: 'contain' }} onError={() => { escudosQuebrados.add(url); redesenhar(); }} />;
  return (
    <svg width={tamanho} height={tamanho * 1.15} viewBox="0 0 40 46" aria-hidden="true">
      <defs>
        <clipPath id={id}><path d="M20 1 L38 6 V22 C38 34 30 41 20 45 C10 41 2 34 2 22 V6 Z" /></clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect width="40" height="46" fill={c1} />
        <rect x="14" width="12" height="46" fill={c2} opacity="0.9" />
      </g>
      <path d="M20 1 L38 6 V22 C38 34 30 41 20 45 C10 41 2 34 2 22 V6 Z" fill="none" stroke="rgba(0,0,0,.45)" strokeWidth="2" />
      <text x="20" y="27" textAnchor="middle" fontFamily="Bahnschrift, sans-serif" fontWeight="700" fontSize="11" fill={c1 === '#ffffff' ? '#111' : '#fff'} stroke="rgba(0,0,0,.5)" strokeWidth="0.6">{clube.sigla}</text>
    </svg>
  );
}

export function NomeClube({ clube, tamanho = 22, curto = false }: { clube: Clube; tamanho?: number; curto?: boolean }) {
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
    <div className="atr"><span>{nome}</span><span className={`v ${classeValor(v)}`}>{v}</span></div>
  );
}

export function Forma({ ultimos }: { ultimos: ('V' | 'E' | 'D')[] }) {
  return <span className="forma">{ultimos.map((r, i) => <i key={i} className={r}>{r}</i>)}</span>;
}

export function Estrelas({ valor }: { valor: number }) {
  // overall 1–100 → 0,5–5 estrelas
  const e = Math.max(0.5, Math.min(5, Math.round((valor - 25) / 13 * 2) / 2));
  return <span className="ambar" title={`${valor}`}>{'★'.repeat(Math.floor(e))}{e % 1 ? '½' : ''}</span>;
}

export function EtiquetasJogador({ j }: { j: Jogador }) {
  return (
    <>
      {j.caracteristicas.map((c) => (
        <span key={c} className="etiqueta estilo" title={CARACTERISTICAS[c].descricao}>{CARACTERISTICAS[c].nome}</span>
      ))}
      {j.lesaoDias > 0 && <span className="etiqueta lesao">{j.lesaoNome} ({j.lesaoDias}d)</span>}
      {j.suspensoJogos > 0 && <span className="etiqueta lesao">Suspenso</span>}
    </>
  );
}

export function Segmentado<T extends string>({ opcoes, valor, aoMudar }: { opcoes: { v: T; rotulo: string }[]; valor: T; aoMudar: (v: T) => void }) {
  return (
    <span className="segmentado" role="group">
      {opcoes.map((o) => (
        <button key={o.v} aria-pressed={o.v === valor} onClick={() => aoMudar(o.v)}>{o.rotulo}</button>
      ))}
    </span>
  );
}

export function Janela({ children, aoFechar, estreita }: { children: ReactNode; aoFechar?: () => void; estreita?: boolean }) {
  return (
    <div className="veu" onMouseDown={(e) => { if (e.target === e.currentTarget) aoFechar?.(); }}>
      <div className={`janela${estreita ? ' estreita' : ''}`} role="dialog" aria-modal="true">
        {aoFechar && <button className="janela-fechar" onClick={aoFechar} title="Fechar (Esc)" aria-label="Fechar">✕</button>}
        {children}
      </div>
    </div>
  );
}

type Coluna<T> = { id: string; rotulo: string; valor: (t: T) => string | number; render?: (t: T) => ReactNode; num?: boolean; titulo?: string };

/** Tabela densa com ordenação por coluna (público de simulador vive de listas). */
export function TabelaOrdenavel<T>({ linhas, colunas, chave, aoClicar, ordemInicial, classeLinha }: {
  linhas: T[]; colunas: Coluna<T>[]; chave: (t: T) => string; aoClicar?: (t: T) => void; ordemInicial?: string; classeLinha?: (t: T) => string;
}) {
  const [ordem, setOrdem] = useState<{ id: string; desc: boolean } | null>(ordemInicial ? { id: ordemInicial, desc: true } : null);
  const col = ordem ? colunas.find((c) => c.id === ordem.id) : null;
  const ordenadas = col
    ? [...linhas].sort((a, b) => {
        const va = col.valor(a), vb = col.valor(b);
        const r = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb));
        return ordem!.desc ? -r : r;
      })
    : linhas;
  return (
    <table>
      <thead>
        <tr>
          {colunas.map((c) => (
            <th key={c.id} className={`ord${c.num ? ' n' : ''}`} title={c.titulo}
              onClick={() => setOrdem((o) => ({ id: c.id, desc: o?.id === c.id ? !o.desc : true }))}>
              {c.rotulo}{ordem?.id === c.id ? (ordem.desc ? ' ▾' : ' ▴') : ''}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ordenadas.map((l) => (
          <tr key={chave(l)} data-id={chave(l)} className={`${aoClicar ? 'clicavel' : ''} ${classeLinha?.(l) ?? ''}`} onClick={() => aoClicar?.(l)}>
            {colunas.map((c) => <td key={c.id} className={c.num ? 'n' : ''}>{c.render ? c.render(l) : c.valor(l)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function colunasJogador(jogo: Jogo, extra: Coluna<Jogador>[] = []): Coluna<Jogador>[] {
  return [
    { id: 'pos', rotulo: 'Pos', valor: (j) => ['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA'].indexOf(j.posicao), render: (j) => <span className="pos-tag">{j.posicao}</span> },
    { id: 'nome', rotulo: 'Nome', valor: (j) => j.nome, render: (j) => (
      <span>{j.nome}{j.lesaoDias > 0 && <span className="neg" title={j.lesaoNome ?? ''}> ✚</span>}{j.suspensoJogos > 0 && <span className="neg" title="Suspenso"> ■</span>}</span>
    ) },
    { id: 'idade', rotulo: 'Idade', valor: (j) => jogo.idade(j), num: true },
    { id: 'ovr', rotulo: 'Geral', valor: (j) => jogo.overallVisto(j), render: (j) => <span title={jogo.conheceBem(j) ? undefined : 'Avaliação do olheiro: pode ter erro'}>{jogo.overallVisto(j)}{jogo.conheceBem(j) ? '' : '*'}</span>, num: true, titulo: 'Geral na posição principal (resumo; o motor usa os atributos). * = avaliação do olheiro' },
    { id: 'pot', rotulo: 'Potencial', valor: (j) => j.potEstimado[1], render: (j) => <span>{j.potEstimado[0]}–{j.potEstimado[1]}</span>, num: true, titulo: 'Estimativa do olheiro' },
    { id: 'estilo', rotulo: 'Estilo de jogo', valor: (j) => j.caracteristicas.length, render: (j) => <span className="mudo">{j.caracteristicas.map((c) => CARACTERISTICAS[c].nome).join(', ')}</span> },
    { id: 'cond', rotulo: 'Cond.', valor: (j) => j.condicao, render: (j) => <span className={j.condicao < 70 ? 'neg' : ''}>{Math.round(j.condicao)}%</span>, num: true },
    ...extra,
  ];
}

/** Se uma tela quebrar, mostra o erro no lugar dela em vez de deixar o aplicativo em branco. */
export class ProtecaoErro extends Component<{ children: ReactNode; aoVoltar?: () => void }, { erro: Error | null }> {
  state = { erro: null as Error | null };
  static getDerivedStateFromError(erro: Error) { return { erro }; }
  componentDidCatch(erro: Error, info: ErrorInfo) { console.error('Erro na tela:', erro, info.componentStack); }
  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div className="bloco erro-tela" role="alert">
        <h2>Esta tela encontrou um problema</h2>
        <p className="mudo">A carreira continua salva. Volte para outra seção e tente de novo; se repetir, anote a mensagem abaixo.</p>
        <pre>{String(this.state.erro.message)}</pre>
        <button className="btn primario" onClick={() => { this.setState({ erro: null }); this.props.aoVoltar?.(); }}>Voltar</button>
      </div>
    );
  }
}

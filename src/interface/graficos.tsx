/** Gráficos das finanças, em SVG: linha do caixa com previsão, entradas e saídas por mês, barras de valor e linha pequena. */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { dinheiro } from '../aplicacao/jogo';

/** Conferidas para daltonismo e contraste sobre o painel escuro. */
const ENTRA = '#2f9fd8', SAI = '#d98a1f';
const curto = (v: number) => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1e15 ? `${s}999 tri+` : a >= 1e12 ? `${s}${(a / 1e12).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} tri` : a >= 1e10 ? `${s}${(a / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} bi` : a >= 1e6 ? `${s}${(a / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: a >= 1e7 ? 0 : 1 })} mi` : a >= 1e3 ? `${s}${Math.round(a / 1e3)} mil` : `${s}${Math.round(a)}`; };
/** Marcas redondas do eixo, sempre com o zero. */
function marcas(min: number, max: number, n = 4): number[] {
  const faixa = Math.max(1, max - min), bruto = faixa / n, p = 10 ** Math.floor(Math.log10(bruto)), passo = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= bruto)!, l: number[] = [];
  for (let v = Math.floor(min / passo) * passo; v <= max + passo * 0.999; v += passo) l.push(Math.round(v)); return l;
}
function useLargura(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null), [w, setW] = useState(600);
  useLayoutEffect(() => { const e = ref.current; if (!e) return; const f = () => setW(Math.max(260, e.clientWidth)); f(); const o = new ResizeObserver(f); o.observe(e); return () => o.disconnect(); }, []);
  return [ref, w];
}
const Balao = ({ x, y, largura, children }: { x: number; y: number; largura: number; children: ReactNode }) => <div className="gr-balao" style={{ left: Math.min(Math.max(x, 90), largura - 90), top: y }}>{children}</div>;

export interface PontoCaixa { x: number; rotulo: string; saldo: number; previsto?: boolean }
/** Saldo no tempo: linha cheia no que já aconteceu, tracejada na previsão. */
export function LinhaDoCaixa({ pontos, eixo, altura = 230 }: { pontos: PontoCaixa[]; eixo: { x: number; rotulo: string }[]; altura?: number }) {
  const [ref, W] = useLargura(), [foco, setFoco] = useState<number | null>(null), H = altura, e = 62, d = 16, t = 14, b = 28;
  const ys = marcas(Math.min(0, ...pontos.map((p) => p.saldo)), Math.max(1, ...pontos.map((p) => p.saldo))), y0 = ys[0], y1 = ys.at(-1)!, x0 = pontos[0].x, x1 = Math.max(x0 + 1, pontos.at(-1)!.x);
  const X = (v: number) => e + ((v - x0) / (x1 - x0)) * (W - e - d), Y = (v: number) => t + ((y1 - v) / Math.max(1, y1 - y0)) * (H - t - b), linha = (l: PontoCaixa[]) => l.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.saldo).toFixed(1)}`).join('');
  const real = pontos.filter((p) => !p.previsto), prev = [real.at(-1)!, ...pontos.filter((p) => p.previsto)], hoje = real.at(-1)!, fim = pontos.at(-1)!, p = foco === null ? null : pontos[foco];
  const mover = (cx: number, alvo: Element) => { const r = alvo.getBoundingClientRect(), px = cx - r.left; let m = 0; pontos.forEach((q, i) => { if (Math.abs(X(q.x) - px) < Math.abs(X(pontos[m].x) - px)) m = i; }); setFoco(m); };
  return (
    <div className="gr" ref={ref}>
      <svg width={W} height={H} role="img" aria-label={`Caixa hoje: ${dinheiro(hoje.saldo)}. Previsão para ${fim.rotulo}: ${dinheiro(fim.saldo)}.`} onPointerMove={(ev) => mover(ev.clientX, ev.currentTarget)} onPointerLeave={() => setFoco(null)}>
        {ys.map((v) => <g key={v}><line x1={e} x2={W - d} y1={Y(v)} y2={Y(v)} className={v === 0 ? 'gr-zero' : 'gr-grade'} /><text x={e - 8} y={Y(v) + 4} textAnchor="end">{curto(v)}</text></g>)}
        {eixo.filter((m) => X(m.x) > e + 14 && X(m.x) < W - 24).map((m) => <text key={m.x} x={X(m.x)} y={H - 8} textAnchor="middle">{m.rotulo}</text>)}
        {real.length > 1 && <path d={`${linha(real)}L${X(hoje.x)} ${Y(Math.max(0, y0))}L${X(real[0].x)} ${Y(Math.max(0, y0))}Z`} fill={ENTRA} opacity={0.12} />}
        <path d={linha(real)} className="gr-linha" stroke={ENTRA} /><path d={linha(prev)} className="gr-linha" stroke={ENTRA} strokeDasharray="6 5" opacity={0.85} />
        <circle cx={X(hoje.x)} cy={Y(hoje.saldo)} r={5} fill={ENTRA} className="gr-ponto" />
        {p && <><line x1={X(p.x)} x2={X(p.x)} y1={t} y2={H - b} className="gr-mira" /><circle cx={X(p.x)} cy={Y(p.saldo)} r={5} fill={ENTRA} className="gr-ponto" /></>}
      </svg>
      {p && <Balao x={X(p.x)} y={Math.max(4, Y(p.saldo) - 62)} largura={W}><strong>{dinheiro(p.saldo)}</strong><span>{p.rotulo}{p.previsto ? ', previsão' : ''}</span></Balao>}
    </div>
  );
}

export interface MesDeCaixa { rotulo: string; entrou: number; saiu: number; previsto?: boolean }
/** Duas colunas por mês: o que entrou e o que saiu. Meses previstos ficam só no contorno. */
export function EntradasESaidas({ meses }: { meses: MesDeCaixa[] }) {
  const [ref, W] = useLargura(), [foco, setFoco] = useState<number | null>(null), H = 230, e = 62, t = 14, b = 28, ys = marcas(0, Math.max(1, ...meses.flatMap((m) => [m.entrou, m.saiu]))), topo = ys.at(-1)!;
  const faixa = (W - e - 8) / meses.length, larg = Math.min(22, (faixa - 10) / 2), Y = (v: number) => t + (1 - v / topo) * (H - t - b), base = Y(0);
  const coluna = (x: number, v: number, cor: string, prev?: boolean) => { const h = Math.max(v > 0 ? 2 : 0, base - Y(v)), r = Math.min(4, h); return h > 0 && <path d={`M${x} ${base}V${base - h + r}Q${x} ${base - h} ${x + r} ${base - h}H${x + larg - r}Q${x + larg} ${base - h} ${x + larg} ${base - h + r}V${base}Z`} fill={cor} fillOpacity={prev ? 0.22 : 1} stroke={prev ? cor : 'none'} />; };
  const m = foco === null ? null : meses[foco];
  return (
    <div className="gr" ref={ref}>
      <svg width={W} height={H} role="img" aria-label="Entradas e saídas por mês" onPointerLeave={() => setFoco(null)}>
        {ys.map((v) => <g key={v}><line x1={e} x2={W - 8} y1={Y(v)} y2={Y(v)} className={v === 0 ? 'gr-zero' : 'gr-grade'} /><text x={e - 8} y={Y(v) + 4} textAnchor="end">{curto(v)}</text></g>)}
        {meses.map((q, i) => { const c = e + faixa * (i + 0.5); return <g key={i} onPointerEnter={() => setFoco(i)}><rect x={e + faixa * i} y={t} width={faixa} height={H - t} fill={foco === i ? 'rgba(255,255,255,.05)' : 'transparent'} rx={8} />{coluna(c - larg - 1, q.entrou, ENTRA, q.previsto)}{coluna(c + 1, q.saiu, SAI, q.previsto)}<text x={c} y={H - 8} textAnchor="middle">{q.rotulo}</text></g>; })}
      </svg>
      {m && <Balao x={e + faixa * (foco! + 0.5)} y={6} largura={W}><strong className={m.entrou >= m.saiu ? 'pos' : 'neg'}>{m.entrou >= m.saiu ? '+' : '−'}{dinheiro(Math.abs(m.entrou - m.saiu))}</strong><span>Entrou {dinheiro(m.entrou)}</span><span>Saiu {dinheiro(m.saiu)}</span>{m.previsto && <span>Previsão</span>}</Balao>}
    </div>
  );
}
export const LegendaCaixa = () => <p className="gr-legenda"><span><i style={{ background: ENTRA }} />Entrou</span><span><i style={{ background: SAI }} />Saiu</span></p>;

/** Lista com barra: do maior para o menor, com o valor escrito ao lado. */
export function BarrasDeValor({ itens, lado, total }: { itens: { id: string; nome: ReactNode; v: number; aoClicar?: () => void }[]; lado: 'entra' | 'sai'; total?: number }) {
  const max = Math.max(1, ...itens.map((x) => x.v)), soma = total ?? itens.reduce((s, x) => s + x.v, 0);
  return <ul className="gr-barras">{itens.map((x) => { const dentro = <><span className="gr-nome">{x.nome}</span><span className="gr-trilho"><i style={{ width: `${(x.v / max) * 100}%`, background: lado === 'entra' ? ENTRA : SAI }} /></span><b className="num">{dinheiro(x.v)}</b><small>{Math.round((x.v / Math.max(1, soma)) * 100)}%</small></>; return <li key={x.id}>{x.aoClicar ? <button onClick={x.aoClicar}>{dentro}</button> : <div>{dentro}</div>}</li>; })}</ul>;
}

/** Linha pequena, sem eixo: só o desenho da subida ou da queda. */
export function LinhaPequena({ serie }: { serie: number[] }) {
  const l = serie.length > 1 ? serie : [serie[0] ?? 0, serie[0] ?? 0], min = Math.min(...l), max = Math.max(...l), X = (i: number) => 4 + (i / (l.length - 1)) * 82, Y = (v: number) => (max === min ? 14 : 24 - ((v - min) / (max - min)) * 20);
  return <svg className="gr-pequena" width={92} height={28} aria-hidden="true"><path d={l.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('')} className="gr-linha" stroke={ENTRA} /><circle cx={X(l.length - 1)} cy={Y(l.at(-1)!)} r={3.5} fill={ENTRA} /></svg>;
}

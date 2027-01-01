/** Camisa do clube desenhada pelo jogo: estilo e cores do clube, escudo no peito e, só depois de assinar, o nome dos patrocinadores. */
import { useId, type ReactNode } from 'react';
import { marca } from '../aplicacao/patrocinios';
import type { Clube, ContratoPatrocinio, EspacoPatrocinio, EstiloCamisa, Uniforme } from '../nucleo/entidades/tipos';
import { Escudo } from './componentes';

const ESTILOS: EstiloCamisa[] = ['liso', 'listras', 'liso', 'faixas', 'metades', 'liso', 'diagonal', 'faixaPeito', 'mangas', 'finas'];
const luz = (h: string) => { const n = parseInt(h.slice(1).padEnd(6, '0').slice(0, 6), 16); return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255; };
/** O uniforme do clube; o inventado ganha um desenho próprio, sempre o mesmo. */
export function uniformeDe(c: Clube): Uniforme { if (c.uniforme) return c.uniforme; const h = [...c.id].reduce((s, x) => (s * 31 + x.charCodeAt(0)) >>> 0, 7); return { estilo: c.desenho ? ESTILOS[h % ESTILOS.length] : 'liso', cores: [...c.cores] }; }
/** O segundo uniforme troca as cores e fica liso. */
const reserva = (u: Uniforme): Uniforme => { const b = u.cores.find((c) => Math.abs(luz(c) - luz(u.cores[0])) > 0.35) ?? '#ffffff'; return { estilo: 'liso', cores: [b === u.cores[0] ? '#ffffff' : b, u.cores[0]] }; };

const CORPO = 'M34 14L46 9C50 17 70 17 74 9L86 14L112 30L102 54L88 47V126H32V47L18 54L8 30Z', TRONCO = 'M34 14L46 9C50 17 70 17 74 9L86 14L88 47V126H32V47Z';
function Pano({ u, id }: { u: Uniforme; id: string }) {
  const [a, b = '#ffffff', c] = u.cores, x: ReactNode[] = [], r = (k: string, p: object) => x.push(<rect key={k} {...p} />);
  if (u.estilo === 'listras') for (let i = 0; i < 8; i++) { r(`l${i}`, { x: 30 + i * 8, y: 0, width: 8, height: 130, fill: i % 2 ? b : a }); if (c) r(`c${i}`, { x: 29.2 + i * 8, y: 0, width: 1.6, height: 130, fill: c }); }
  if (u.estilo === 'finas') for (let i = 0; i < 14; i++) r(`f${i}`, { x: 31 + i * 4.3, y: 0, width: 1, height: 130, fill: b, opacity: 0.75 });
  if (u.estilo === 'faixas') for (let i = 0; i < 9; i++) { r(`h${i}`, { x: 0, y: 4 + i * 14, width: 120, height: 14, fill: i % 2 ? b : a }); if (c) r(`k${i}`, { x: 0, y: 3 + i * 14, width: 120, height: 2, fill: c }); }
  if (u.estilo === 'metades') r('m', { x: 60, y: 0, width: 60, height: 130, fill: b });
  if (u.estilo === 'quadros') for (let i = 0; i < 6; i++) for (let k = 0; k < 9; k++) if ((i + k) % 2) r(`q${i}${k}`, { x: 30 + i * 10, y: k * 14, width: 10, height: 14, fill: b });
  if (u.estilo === 'faixaPeito') { r('p', { x: 0, y: 50, width: 120, height: 15, fill: b }); if (c) r('p2', { x: 0, y: 65, width: 120, height: 9, fill: c }); }
  const mangas = u.estilo === 'mangas' || u.estilo === 'metades' ? b : a;
  return <><path d={CORPO} fill={mangas} /><g clipPath={`url(#${id})`}><rect width="120" height="130" fill={a} />{x}{u.estilo === 'diagonal' && <path d="M22 14L38 4L100 112L84 124Z" fill={b} />}</g></>;
}
/** Nome da marca num espaço: a letra encolhe para caber. */
function Nome({ id, x, y, larg, alt, girar }: { id: string; x: number; y: number; larg: number; alt: number; girar?: number }) { const m = marca(id), t = Math.min(alt * 0.74, larg / (m.curto.length * 0.6)); return <g transform={`translate(${x} ${y})${girar ? ` rotate(${girar})` : ''}`}><rect x={-larg / 2} y={-alt / 2} width={larg} height={alt} rx="1.6" fill={m.cor} /><text textAnchor="middle" dominantBaseline="central" fontSize={t} fontWeight="800" fill={m.tinta}>{m.curto}</text></g>; }

export function Camisa({ clube, contratos = [], lado = 'frente', segundo = false, tamanho = 180, destaque }: { clube: Clube; contratos?: ContratoPatrocinio[]; lado?: 'frente' | 'costas'; segundo?: boolean; tamanho?: number; destaque?: EspacoPatrocinio | null }) {
  const id = `cam${useId().replace(/:/g, '')}`, u = segundo ? reserva(uniformeDe(clube)) : uniformeDe(clube), de = (e: EspacoPatrocinio) => contratos.find((c) => c.espaco === e)?.marca, tinta = luz(u.cores[0]) > 0.62 && u.estilo !== 'listras' ? '#14203a' : '#ffffff', material = de('material'), calcao = u.calcao ?? (luz(u.cores[0]) > 0.8 ? u.cores[1] ?? '#ffffff' : '#ffffff');
  const vago = (e: EspacoPatrocinio, x: number, y: number, w: number, h: number) => destaque === e && !de(e) && <rect className="cam-vago" x={x - w / 2} y={y - h / 2} width={w} height={h} rx="2" />;
  return (
    <span className="camisa" style={{ width: tamanho }}>
      <svg viewBox="0 0 120 168" role="img" aria-label={`Camisa do ${clube.nomeCurto}, ${lado}`}>
        <defs><clipPath id={id}><path d={TRONCO} /></clipPath><linearGradient id={`${id}s`} x1="0" x2="1"><stop offset="0" stopColor="#000" stopOpacity="0.28" /><stop offset="0.3" stopColor="#fff" stopOpacity="0.08" /><stop offset="0.7" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.26" /></linearGradient></defs>
        <path d="M34 124H86L92 164H64L60 138L56 164H28Z" fill={calcao} /><path d="M34 124H86L92 164H64L60 138L56 164H28Z" fill={`url(#${id}s)`} />
        <Pano u={u} id={id} />
        <path d={CORPO} fill={`url(#${id}s)`} stroke="rgba(0,0,0,0.35)" strokeWidth="0.8" />
        {lado === 'frente' ? <path d="M46 9C50 17 70 17 74 9L71 8C67 14 53 14 49 8Z" fill={u.cores[1] ?? tinta} stroke="rgba(0,0,0,.3)" strokeWidth=".5" /> : <path d="M46 9C52 12 68 12 74 9L72 7C66 9 54 9 48 7Z" fill={u.cores[1] ?? tinta} />}
        {lado === 'frente' && material && <g transform="translate(41 29) scale(0.52)"><path d={marca(material).simbolo} fill={tinta} stroke="#00000055" strokeWidth=".6" /></g>}
        {lado === 'frente' ? <>{de('principal') ? <Nome id={de('principal')!} x={60} y={62} larg={46} alt={12} /> : vago('principal', 60, 62, 46, 12)}</> : <>
          <text x="60" y="66" textAnchor="middle" fontSize="34" fontWeight="800" fill={tinta} stroke="#0006" strokeWidth=".7">10</text>{de('costas') ? <Nome id={de('costas')!} x={60} y={28} larg={40} alt={8.5} /> : vago('costas', 60, 28, 40, 8.5)}</>}
        {de('manga') ? <><Nome id={de('manga')!} x={20.5} y={39} larg={16} alt={6.5} girar={-27} /><Nome id={de('manga')!} x={99.5} y={39} larg={16} alt={6.5} girar={27} /></> : <>{vago('manga', 21, 39, 13, 7)}{vago('manga', 99, 39, 13, 7)}</>}
        {de('calcao') ? <Nome id={de('calcao')!} x={76} y={146} larg={19} alt={6.5} /> : vago('calcao', 76, 146, 19, 7)}
        {destaque === 'material' && !material && <rect className="cam-vago" x="40" y="27" width="13" height="9" rx="2" />}
      </svg>
      {lado === 'frente' && <i className="cam-escudo"><Escudo clube={clube} tamanho={Math.round(tamanho * 0.115)} /></i>}
    </span>
  );
}

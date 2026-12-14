/**
 * Retrato ilustrado gerado a partir de uma semente (nome da pessoa).
 * Mesmo nome ⇒ mesmo rosto. Não usa fotos de pessoas reais.
 */
import { memo } from 'react';

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const PELES = ['#f3d2b3', '#e8b98f', '#d39a6a', '#b07548', '#8a5530', '#5e3a20'];
const CABELOS = ['#1d1612', '#3b2618', '#6b4426', '#a87442', '#d9b26a', '#8d8d8d', '#e6e2da'];
const FUNDOS = ['#2b3a55', '#3a2f4f', '#2f4a4a', '#4a3a2c', '#2c3d5c', '#3d2c3c', '#33405e'];

export interface OpcoesRosto {
  semente: string;
  /** Cor da roupa (ex.: cor do clube). */
  roupa?: string;
  /** Idade aproximada: mais velhos têm cabelo grisalho e menos cabelo. */
  idade?: number;
  /** Mulher: cabelo mais longo, sem barba. */
  feminino?: boolean;
  /** Pele (0–5) quando conhecida. */
  pele?: number;
  formal?: boolean;
}

export const Rosto = memo(function Rosto({ semente, roupa = '#33405e', idade = 40, feminino, pele, formal, tamanho = 44 }: OpcoesRosto & { tamanho?: number }) {
  const h = hash(semente);
  const r = (n: number, k: number) => Math.floor(((h >>> k) % 1000) / 1000 * n);
  const tomPele = PELES[pele ?? r(PELES.length, 1)];
  const grisalho = idade >= 55 ? (r(2, 3) ? 5 : 6) : idade >= 45 && r(3, 5) === 0 ? 5 : -1;
  const corCabelo = CABELOS[grisalho >= 0 ? grisalho : r(5, 7)];
  const estilo = feminino ? 5 + r(2, 9) : idade >= 50 && r(3, 11) === 0 ? 0 : 1 + r(4, 9);
  const barba = !feminino && r(10, 13) < (idade > 30 ? 4 : 2);
  const bigode = !feminino && !barba && r(10, 15) === 0;
  const oculos = r(10, 17) < (idade >= 45 ? 3 : 1);
  const fundo = FUNDOS[r(FUNDOS.length, 19)];
  const olhoY = 47;
  const sombra = 'rgba(0,0,0,.18)';
  return (
    <svg className="rosto" width={tamanho} height={tamanho} viewBox="0 0 100 100" aria-hidden="true">
      <defs><clipPath id={`rc${h}`}><circle cx="50" cy="50" r="50" /></clipPath></defs>
      <g clipPath={`url(#rc${h})`}>
        <rect width="100" height="100" fill={fundo} />
        {/* cabelo longo atrás */}
        {estilo >= 5 && <path d={estilo === 5 ? 'M24 46 Q22 86 34 92 L66 92 Q78 86 76 46 Z' : 'M26 44 Q24 70 30 74 L70 74 Q76 70 74 44 Z'} fill={corCabelo} />}
        {/* ombros e roupa */}
        <path d="M10 104 Q12 78 34 73 L66 73 Q88 78 90 104 Z" fill={roupa} />
        {formal && <><path d="M42 73 L50 90 L58 73 Z" fill="#f2f2f2" /><path d="M48 76 L50 92 L52 76 Z" fill="#7a1f2b" /></>}
        {!formal && <path d="M40 73 Q50 84 60 73" fill="none" stroke={sombra} strokeWidth="3" />}
        {/* pescoço */}
        <rect x="42" y="60" width="16" height="16" rx="6" fill={tomPele} />
        <rect x="42" y="66" width="16" height="6" fill={sombra} />
        {/* orelhas e cabeça */}
        <ellipse cx="29" cy="49" rx="5" ry="7" fill={tomPele} />
        <ellipse cx="71" cy="49" rx="5" ry="7" fill={tomPele} />
        <ellipse cx="50" cy="46" rx="21" ry="25" fill={tomPele} />
        {/* cabelo */}
        {estilo === 1 && <path d="M29 42 Q30 20 50 19 Q70 20 71 42 Q66 30 50 29 Q34 30 29 42 Z" fill={corCabelo} />}
        {estilo === 2 && <path d="M28 44 Q27 16 52 17 Q74 19 72 44 L68 36 Q60 26 44 30 Q34 33 31 44 Z" fill={corCabelo} />}
        {estilo === 3 && <path d="M30 38 Q32 22 50 22 Q68 22 70 38 Q60 31 50 31 Q40 31 30 38 Z" fill={corCabelo} opacity="0.9" />}
        {estilo === 4 && <path d="M27 46 Q24 14 50 14 Q78 14 73 46 Q72 30 62 27 Q54 33 38 29 Q30 32 27 46 Z" fill={corCabelo} />}
        {estilo === 0 && <path d="M29 44 Q29 36 33 34 L33 44 Z M71 44 Q71 36 67 34 L67 44 Z" fill={corCabelo} />}
        {estilo >= 5 && <path d="M27 46 Q26 18 50 18 Q74 18 73 46 Q68 30 54 28 Q44 34 31 38 Z" fill={corCabelo} />}
        {/* sobrancelhas, olhos, nariz, boca */}
        <path d={`M38 ${olhoY - 6} Q42 ${olhoY - 8} 46 ${olhoY - 6}`} stroke={grisalho >= 0 ? '#6d6d6d' : corCabelo === '#e6e2da' ? '#888' : '#2a1d14'} strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d={`M54 ${olhoY - 6} Q58 ${olhoY - 8} 62 ${olhoY - 6}`} stroke={grisalho >= 0 ? '#6d6d6d' : corCabelo === '#e6e2da' ? '#888' : '#2a1d14'} strokeWidth="2" fill="none" strokeLinecap="round" />
        <ellipse cx="42" cy={olhoY} rx="2.3" ry="2.6" fill="#1b1410" />
        <ellipse cx="58" cy={olhoY} rx="2.3" ry="2.6" fill="#1b1410" />
        <path d="M50 49 Q47 56 50 57" stroke={sombra} strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d={`M43 ${62 - r(2, 21)} Q50 ${66 - r(2, 21)} 57 ${62 - r(2, 21)}`} stroke="#7a3b2e" strokeWidth="2" fill="none" strokeLinecap="round" />
        {barba && <path d="M30 50 Q31 70 50 72 Q69 70 70 50 Q66 62 58 63 Q50 60 42 63 Q34 62 30 50 Z" fill={corCabelo} opacity="0.85" />}
        {bigode && <path d="M42 59 Q50 55 58 59 Q50 58 42 59 Z" fill={corCabelo} stroke={corCabelo} strokeWidth="2" />}
        {oculos && <g fill="none" stroke="#1b1b1b" strokeWidth="1.6"><rect x="35" y="42" width="13" height="10" rx="3" /><rect x="52" y="42" width="13" height="10" rx="3" /><path d="M48 46 L52 46" /></g>}
      </g>
    </svg>
  );
});

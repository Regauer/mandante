/**
 * Retrato ilustrado gerado a partir de uma semente (nome da pessoa).
 * Mesmo nome ⇒ mesmo rosto. Não usa fotos de pessoas reais.
 */
import { memo } from 'react';

function hash(s: string): number {
  let h = 2166136261;

  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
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

  /** Chance (0–100) de um visual fora do comum. Clube pequeno tem mais figura. */
  zoeira?: number;
}

const CORES_VIVAS = [
  '#e0457b',
  '#3f8efc',
  '#37b679',
  '#8b5cf6',
  '#f2e6c9',
  '#f2762e',
  '#d62f2f',
  '#22b8c7',
];
type Figura = 'moicano' | 'black' | 'coque' | 'trancas' | 'careca' | 'topete' | 'topetao' | 'longo';

/** Uma em cada quatro pessoas tem um visual marcante; as outras continuam comuns. Sempre o mesmo para a mesma pessoa. */
function visual(semente: string, idade: number, feminino?: boolean, chance = 26) {
  const h = hash(`${semente}·visual`);
  const r = (n: number, k: number) => ((h >>> k) % 997) % n;
  if (r(100, 0) >= chance) return {};

  const figuras: Figura[] = feminino
    ? ['coque', 'black', 'trancas', 'longo']
    : idade >= 58
      ? ['careca', 'longo', 'coque']
      : ['moicano', 'black', 'coque', 'trancas', 'careca', 'topete', 'longo', 'topetao', 'topetao'];
  const figura = r(10, 4) < 7 ? figuras[r(figuras.length, 7)] : undefined;

  return {
    figura,
    tinta:
      figura !== 'careca' && r(10, 10) < (figura === 'topetao' ? 10 : figura === 'moicano' ? 8 : 5)
        ? CORES_VIVAS[r(CORES_VIVAS.length, 12)]
        : undefined,
    barba: feminino
      ? undefined
      : ([undefined, 'grande', 'grande', 'cavanhaque', 'guidao'] as const)[r(5, 14)],
    brinco: r(10, 16) < 4,
    redondos: r(10, 18) < 3,
    piercing: r(10, 20) < 4,
  } as {
    piercing?: boolean;
    figura?: Figura;
    tinta?: string;
    barba?: 'grande' | 'cavanhaque' | 'guidao';
    brinco?: boolean;
    redondos?: boolean;
  };
}

export const Rosto = memo(function Rosto({
  semente,
  roupa = '#33405e',
  idade = 40,
  feminino,
  pele,
  formal,
  tamanho = 44,
  zoeira,
}: OpcoesRosto & {
  tamanho?: number;
}) {
  const h = hash(semente);
  const r = (n: number, k: number) => Math.floor((((h >>> k) % 1000) / 1000) * n);
  const tomPele = PELES[pele ?? r(PELES.length, 1)];
  const grisalho = idade >= 55 ? (r(2, 3) ? 5 : 6) : idade >= 45 && r(3, 5) === 0 ? 5 : -1;
  const v = visual(semente, idade, feminino, zoeira);
  const natural = CABELOS[grisalho >= 0 ? grisalho : r(5, 7)];
  const corCabelo = v.tinta ?? natural;
  const estilo = v.figura
    ? -1
    : feminino
      ? 5 + r(2, 9)
      : idade >= 50 && r(3, 11) === 0
        ? 0
        : 1 + r(4, 9);
  const barba = !feminino && !v.barba && r(10, 13) < (idade > 30 ? 4 : 2);
  const bigode = !feminino && !barba && !v.barba && r(10, 15) === 0;
  const oculos = !v.redondos && r(10, 17) < (idade >= 45 ? 3 : 1);
  const fundo = FUNDOS[r(FUNDOS.length, 19)];
  const olhoY = 47;
  const sombra = 'rgba(0,0,0,.18)';
  return (
    <svg
      className="rosto"
      width={tamanho}
      height={tamanho}
      viewBox="0 0 100 100"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={`rc${h}`}>
          <circle cx="50" cy="50" r="50" />
        </clipPath>
      </defs>
      <g clipPath={`url(#rc${h})`}>
        <rect width="100" height="100" fill={fundo} />
        {v.figura === 'black' && <circle cx="50" cy="34" r="29" fill={corCabelo} />}
        {v.figura === 'coque' && <circle cx="50" cy="13" r="9" fill={corCabelo} />}
        {v.figura === 'longo' && (
          <path d="M25 42 Q20 74 27 86 L73 86 Q80 74 75 42 Z" fill={corCabelo} />
        )}
        {v.figura === 'trancas' &&
          [25, 31, 69, 75].map((x) => (
            <path
              key={x}
              d={`M${x} 36 Q${x < 50 ? x - 4 : x + 4} 60 ${x} 82`}
              stroke={corCabelo}
              strokeWidth="5.5"
              strokeDasharray="6 1.6"
              strokeLinecap="round"
              fill="none"
            />
          ))}
        {estilo >= 5 && (
          <path
            d={
              estilo === 5
                ? 'M24 46 Q22 86 34 92 L66 92 Q78 86 76 46 Z'
                : 'M26 44 Q24 70 30 74 L70 74 Q76 70 74 44 Z'
            }
            fill={corCabelo}
          />
        )}
        <path d="M10 104 Q12 78 34 73 L66 73 Q88 78 90 104 Z" fill={roupa} />
        {formal && (
          <>
            <path d="M42 73 L50 90 L58 73 Z" fill="#f2f2f2" />
            <path d="M48 76 L50 92 L52 76 Z" fill="#7a1f2b" />
          </>
        )}
        {!formal && <path d="M40 73 Q50 84 60 73" fill="none" stroke={sombra} strokeWidth="3" />}
        <rect x="42" y="60" width="16" height="16" rx="6" fill={tomPele} />
        <rect x="42" y="66" width="16" height="6" fill={sombra} />
        <ellipse cx="29" cy="49" rx="5" ry="7" fill={tomPele} />
        <ellipse cx="71" cy="49" rx="5" ry="7" fill={tomPele} />
        <ellipse cx="50" cy="46" rx="21" ry="25" fill={tomPele} />
        {v.figura === 'moicano' && (
          <>
            <path
              d="M29 44 Q30 24 43 21 L43 27 Q34 31 31 44 Z M71 44 Q70 24 57 21 L57 27 Q66 31 69 44 Z"
              fill={natural}
              opacity="0.35"
            />
            <path
              d="M39 32 L36 14 L42 18 L44 7 L50 14 L56 7 L58 18 L64 14 L61 32 Q50 26 39 32 Z"
              fill={corCabelo}
            />
          </>
        )}
        {v.figura === 'black' && (
          <path d="M27 46 Q22 14 50 13 Q78 14 73 46 Q70 33 50 32 Q30 33 27 46 Z" fill={corCabelo} />
        )}
        {(v.figura === 'coque' || v.figura === 'trancas') && (
          <path d="M28 44 Q27 18 50 18 Q73 18 72 44 Q66 29 50 28 Q34 29 28 44 Z" fill={corCabelo} />
        )}
        {v.figura === 'longo' && (
          <path d="M26 48 Q24 17 50 17 Q76 17 74 48 Q70 30 51 24 Q32 30 26 48 Z" fill={corCabelo} />
        )}
        {v.figura === 'topete' && (
          <path
            d="M29 42 Q26 26 34 21 Q34 6 58 9 Q74 13 71 42 Q68 30 60 27 Q46 30 34 28 Q31 33 29 42 Z"
            fill={corCabelo}
          />
        )}
        {v.figura === 'topetao' && (
          <>
            <path
              d="M28 43 Q24 22 40 14 Q36 -2 64 1 Q86 6 80 24 Q74 30 71 43 Q68 32 58 29 Q44 32 34 29 Q30 34 28 43 Z"
              fill={corCabelo}
            />
            <path
              d="M42 13 Q54 5 74 12 M44 20 Q56 13 72 20"
              stroke="rgba(255,255,255,.35)"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />
          </>
        )}
        {estilo === 1 && (
          <path d="M29 42 Q30 20 50 19 Q70 20 71 42 Q66 30 50 29 Q34 30 29 42 Z" fill={corCabelo} />
        )}
        {estilo === 2 && (
          <path
            d="M28 44 Q27 16 52 17 Q74 19 72 44 L68 36 Q60 26 44 30 Q34 33 31 44 Z"
            fill={corCabelo}
          />
        )}
        {estilo === 3 && (
          <path
            d="M30 38 Q32 22 50 22 Q68 22 70 38 Q60 31 50 31 Q40 31 30 38 Z"
            fill={corCabelo}
            opacity="0.9"
          />
        )}
        {estilo === 4 && (
          <path
            d="M27 46 Q24 14 50 14 Q78 14 73 46 Q72 30 62 27 Q54 33 38 29 Q30 32 27 46 Z"
            fill={corCabelo}
          />
        )}
        {estilo === 0 && (
          <path d="M29 44 Q29 36 33 34 L33 44 Z M71 44 Q71 36 67 34 L67 44 Z" fill={natural} />
        )}
        {estilo >= 5 && (
          <path d="M27 46 Q26 18 50 18 Q74 18 73 46 Q68 30 54 28 Q44 34 31 38 Z" fill={corCabelo} />
        )}
        <path
          d={`M38 ${olhoY - 6} Q42 ${olhoY - 8} 46 ${olhoY - 6}`}
          stroke={grisalho >= 0 ? '#6d6d6d' : corCabelo === '#e6e2da' ? '#888' : '#2a1d14'}
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d={`M54 ${olhoY - 6} Q58 ${olhoY - 8} 62 ${olhoY - 6}`}
          stroke={grisalho >= 0 ? '#6d6d6d' : corCabelo === '#e6e2da' ? '#888' : '#2a1d14'}
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        <ellipse cx="42" cy={olhoY} rx="2.3" ry="2.6" fill="#1b1410" />
        <ellipse cx="58" cy={olhoY} rx="2.3" ry="2.6" fill="#1b1410" />
        <path
          d="M50 49 Q47 56 50 57"
          stroke={sombra}
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d={`M43 ${62 - r(2, 21)} Q50 ${66 - r(2, 21)} 57 ${62 - r(2, 21)}`}
          stroke="#7a3b2e"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        {v.barba === 'grande' && (
          <>
            <path
              d="M29 48 Q27 74 41 85 Q50 92 59 85 Q73 74 71 48 Q68 59 59 59 Q50 55 41 59 Q32 59 29 48 Z"
              fill={v.tinta && r(2, 23) ? corCabelo : natural}
            />
            <path
              d="M43 65 Q50 69 57 65"
              stroke="#7a3b2e"
              strokeWidth="2.4"
              fill="none"
              strokeLinecap="round"
            />
          </>
        )}
        {v.barba === 'cavanhaque' && (
          <path
            d="M42 59 Q50 55 58 59 L58 67 Q56 76 50 77 Q44 76 42 67 Z M45 62 L45 66 Q50 69 55 66 L55 62 Q50 60 45 62 Z"
            fillRule="evenodd"
            fill={natural}
          />
        )}
        {v.barba === 'guidao' && (
          <path
            d="M50 58 Q44 55 39 60 Q35 63 32 58 Q33 67 41 65 Q47 64 50 61 Q53 64 59 65 Q67 67 68 58 Q65 63 61 60 Q56 55 50 58 Z"
            fill={natural}
          />
        )}
        {v.piercing && (
          <g fill="none" stroke="#e8edf5" strokeWidth="1.7">
            <path d="M47.500 56.500 a2.600 2.600 0 1 0 5 0" />
            <path d="M62.500 38.500 v4.500" strokeLinecap="round" />
          </g>
        )}
        {v.brinco && <circle cx="28" cy="56" r="2.2" fill="#ffd75e" />}
        {v.redondos && (
          <g fill="rgba(255,255,255,.12)" stroke="#d9a441" strokeWidth="1.7">
            <circle cx="41.5" cy="47" r="7" />
            <circle cx="58.5" cy="47" r="7" />
            <path d="M48.5 46 L51.5 46" />
          </g>
        )}
        {barba && (
          <path
            d="M30 50 Q31 70 50 72 Q69 70 70 50 Q66 62 58 63 Q50 60 42 63 Q34 62 30 50 Z"
            fill={corCabelo}
            opacity="0.85"
          />
        )}
        {bigode && (
          <path
            d="M42 59 Q50 55 58 59 Q50 58 42 59 Z"
            fill={corCabelo}
            stroke={corCabelo}
            strokeWidth="2"
          />
        )}
        {oculos && (
          <g fill="none" stroke="#1b1b1b" strokeWidth="1.6">
            <rect x="35" y="42" width="13" height="10" rx="3" />
            <rect x="52" y="42" width="13" height="10" rx="3" />
            <path d="M48 46 L52 46" />
          </g>
        )}
      </g>
    </svg>
  );
});

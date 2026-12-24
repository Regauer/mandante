/** Taças: foto do pacote quando existe; sem ela, um desenho próprio para cada tipo de competição. */
import { useId, type ReactNode } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import type { Partida } from '../nucleo/entidades/tipos';
import { chaveLogo } from './logo-competicao';

type Forma = 'liga' | 'copa' | 'continental' | 'mundial' | 'estadual' | 'selecoes' | 'placa';
type Metal = 'ouro' | 'prata' | 'bronze';

const METAIS: Record<Metal, [string, string, string, string]> = {
  ouro: ['#8a5f12', '#f6d678', '#c99a2e', '#ffe9a6'],
  prata: ['#5d6b80', '#e6edf6', '#a3b1c4', '#ffffff'],
  bronze: ['#6d3f1d', '#e3a675', '#b06c3a', '#f7cfa9'],
};

const DESENHO: Record<Forma, (m: string, l: string, e: string) => ReactNode> = {
  // cálice alto com coroa: campeonato de pontos corridos
  liga: (m, l, e) => (
    <>
      <path d="M66 34L78 12 92 28 100 6 108 28 122 12 134 34Z" fill={m} />
      <path d="M60 38H140C140 92 128 126 110 140V176H90V140C72 126 60 92 60 38Z" fill={m} />
      <path d="M60 38H140V50H60z" fill={l} opacity=".7" />
      <path
        d="M76 60C78 92 84 112 94 124"
        stroke={l}
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M84 150H116M80 176H120L130 200H70Z" fill={m} stroke={e} strokeWidth="2" />
    </>
  ),
  // duas alças abertas: copa em mata-mata
  copa: (m, l, e) => (
    <>
      <path
        d="M54 38C18 34 12 62 24 86C34 106 52 114 68 116M146 38C182 34 188 62 176 86C166 106 148 114 132 116"
        fill="none"
        stroke={m}
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path d="M52 20H148C148 92 134 134 108 146V178H92V146C66 134 52 92 52 20Z" fill={m} />
      <ellipse cx="100" cy="20" rx="48" ry="8" fill={e} stroke={l} strokeWidth="3" />
      <path
        d="M68 40C70 84 78 112 90 126"
        stroke={l}
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M80 178H120L128 200H72Z" fill={m} />
    </>
  ),
  // jarro largo com faixa de estrelas: torneio do continente
  continental: (m, l, e) => (
    <>
      <path
        d="M62 30C20 18 10 60 26 98C36 120 54 128 70 124M138 30C180 18 190 60 174 98C164 120 146 128 130 124"
        fill="none"
        stroke={m}
        strokeWidth="13"
        strokeLinecap="round"
      />
      <path d="M74 10H126L120 34C146 52 148 118 116 150V180H84V150C52 118 54 52 80 34Z" fill={m} />
      <path d="M61 82H139V104H61z" fill={e} opacity=".55" />
      {[76, 100, 124].map((x) => (
        <path
          key={x}
          d={`M${x} 85l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z`}
          fill={l}
        />
      ))}
      <path
        d="M78 48C68 58 66 68 66 76"
        stroke={l}
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M74 180H126L134 200H66Z" fill={m} />
    </>
  ),
  // globo sobre pilares: título do mundo entre clubes
  mundial: (m, l, e) => (
    <>
      <path
        d="M70 200C82 160 80 130 62 104M130 200C118 160 120 130 138 104M100 200V120"
        fill="none"
        stroke={m}
        strokeWidth="13"
        strokeLinecap="round"
      />
      <circle cx="100" cy="64" r="52" fill={m} />
      <path
        d="M100 12V116M48 64H152M100 12C70 34 70 94 100 116M100 12C130 34 130 94 100 116M58 36H142M58 92H142"
        fill="none"
        stroke={e}
        strokeWidth="3"
        opacity=".7"
      />
      <path
        d="M66 40C74 28 86 22 96 21"
        stroke={l}
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  // salva: prato gravado dos estaduais
  estadual: (m, l, e) => (
    <>
      <circle cx="100" cy="98" r="86" fill={m} />
      <circle cx="100" cy="98" r="66" fill="none" stroke={e} strokeWidth="4" />
      <circle
        cx="100"
        cy="98"
        r="74"
        fill="none"
        stroke={l}
        strokeWidth="3"
        strokeDasharray="4 9"
      />
      <path
        d="M100 56l12.5 25.5 28 4-20.3 19.8 4.8 28-25-13.2-25 13.2 4.8-28L59.5 85.5l28-4z"
        fill={l}
        stroke={e}
        strokeWidth="3"
      />
      <path d="M66 186H134L142 202H58Z" fill={m} />
    </>
  ),
  // figura que ergue o globo: torneios de seleções
  selecoes: (m, l, e) => (
    <>
      <path
        d="M70 200C70 168 92 160 86 128C80 100 58 96 60 66C62 92 92 90 100 104C108 90 138 92 140 66C142 96 120 100 114 128C108 160 130 168 130 200Z"
        fill={m}
      />
      <circle cx="100" cy="54" r="42" fill={m} stroke={e} strokeWidth="2" />
      <path
        d="M72 40C86 30 96 44 110 36C120 30 130 38 136 46M62 66C78 58 92 72 108 62C122 56 132 64 139 70"
        fill="none"
        stroke={e}
        strokeWidth="5"
        opacity=".6"
        strokeLinecap="round"
      />
      <path
        d="M74 34C80 26 88 21 96 20"
        stroke={l}
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M94 120C96 150 84 168 82 194"
        stroke={l}
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  // escudo sobre pedestal: divisões de acesso
  placa: (m, l, e) => (
    <>
      <path d="M100 8L164 30V88C164 132 136 160 100 178C64 160 36 132 36 88V30Z" fill={m} />
      <path
        d="M100 26L148 42V88C148 122 126 144 100 158C74 144 52 122 52 88V42Z"
        fill="none"
        stroke={e}
        strokeWidth="4"
      />
      <path d="M100 62L128 90H112V126H88V90H72Z" fill={l} stroke={e} strokeWidth="3" />
      <path d="M72 180H128L136 200H64Z" fill={m} />
    </>
  ),
};

function tipoDe(jogo: Jogo, id: string): [Forma, Metal] {
  if (id.startsWith('sel-') && jogo.selecoes.regra(id)) {
    return ['selecoes', id === 'sel-mundo' ? 'ouro' : 'prata'];
  }
  if (id === 'mundial' || id === 'intercontinental') return ['mundial', 'ouro'];
  const c = jogo.estado.competicoes[id],
    r = jogo.copas.regra(id);

  if (c && !c.continental && !c.estadual && !c.grupo) {
    return c.nivel === 1 ? ['liga', 'ouro'] : ['placa', c.nivel === 2 ? 'prata' : 'bronze'];
  }
  if (r?.estadual || c?.estadual) return ['estadual', 'prata'];
  if (['lib', 'ucl', 'cafcl', 'afccl', 'ccc'].includes(id)) return ['continental', 'prata'];
  if (['sul', 'uel', 'uecl', 'cafcc', 'afc2'].includes(id)) return ['continental', 'bronze'];
  if (id === 'serie-d') return ['placa', 'bronze'];
  return ['copa', 'ouro'];
}

/** Jogo que entrega a taça. */
export const valeTaca = (p: Partida | null | undefined): boolean =>
  /^(grande )?final$/i.test(p?.fase ?? '');

export function Trofeu({
  jogo,
  id: bruto,
  tamanho = 72,
  classe = '',
}: {
  jogo: Jogo;
  id: string;
  tamanho?: number;
  classe?: string;
}) {
  const uid = useId();
  const id = chaveLogo(jogo, bruto);
  const foto = jogo.pacote.trofeus?.[id];
  const nome = jogo.copas.nome(id);

  if (foto) {
    return (
      <img
        className={`trofeu-img ${classe}`}
        src={`/dados/universos/${foto}`}
        alt={`Taça: ${nome}`}
        style={{ height: tamanho, maxWidth: tamanho * 0.95 }}
        draggable={false}
      />
    );
  }

  const [forma, metal] = tipoDe(jogo, id);
  const [escuro, claro, medio, luz] = METAIS[metal];
  const g = `m${uid.replace(/:/g, '')}`;

  return (
    <svg
      className={`trofeu-img ${classe}`}
      viewBox="0 0 200 246"
      role="img"
      aria-label={`Taça: ${nome}`}
      style={{ height: tamanho }}
    >
      <defs>
        <linearGradient id={g} x1="0" x2="1">
          <stop offset="0" stopColor={escuro} />
          <stop offset=".28" stopColor={claro} />
          <stop offset=".46" stopColor={medio} />
          <stop offset=".68" stopColor={luz} />
          <stop offset="1" stopColor={escuro} />
        </linearGradient>
      </defs>
      {DESENHO[forma](`url(#${g})`, luz, escuro)}
      <path d="M62 200H138L142 232H58Z" fill="#1a2438" />
      <path d="M52 232H148V244H52Z" fill="#101828" />
      <path d="M78 209H122V221H78Z" fill={medio} />
    </svg>
  );
}

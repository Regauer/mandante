/** Emblemas das características: um símbolo próprio para cada estilo, com a cor da família (ataque, criação, defesa, liderança). */
import type { ReactNode } from 'react';
import { CARACTERISTICAS, type Caracteristica } from '../nucleo/entidades/caracteristicas';

type Familia = 'ataque' | 'criacao' | 'defesa' | 'mental';

// Um símbolo forte por estilo, num quadro de 48 por 48. t = traço, c = cheio, v = vazado (cor do fundo).
const Bola = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g transform={`translate(${x} ${y}) scale(${r / 7})`}>
    <circle className="c" r="7" />
    <path
      className="v"
      d="M0 -3.2L3 -1 1.9 2.6H-1.9L-3 -1zM-1.6 -7h3.2L0 -5.2zM7 -2.6V.8L5.3 -1zM-7 -2.6V.8L-5.3 -1zM5.2 4.800L2.6 6.6 3.3 4.300zM-5.2 4.800L-2.6 6.6 -3.3 4.300z"
    />
  </g>
);

const SIMBOLO: Record<Caracteristica, [Familia, ReactNode]> = {
  // do meio para as duas pontas
  caiPelasPontas: [
    'criacao',
    <>
      <path
        className="t"
        d="M24 29C24 19 18 16 10 16M24 29C24 19 30 16 38 16M16 8.500L8.5 16 16 23.500M32 8.500L39.5 16 32 23.5"
      />
      <Bola x={24} y={36.5} r={7.5} />
    </>,
  ],
  // entra no gol
  chegaNaArea: [
    'ataque',
    <>
      <path className="t" d="M5.5 28V7.500H42.500V28" />
      <path className="fino" d="M14.5 9V20M33.5 9V20M7 17H17M31 17H41" />
      <path className="c" d="M24 13L35.5 26H29V43H19V26H12.500z" />
    </>,
  ],
  // a prancheta de quem arma o jogo
  armadorRecuado: [
    'criacao',
    <>
      <path
        className="c"
        d="M11 7H18V4H30V7H37A3 3 0 0 1 40 10V42A3 3 0 0 1 37 45H11A3 3 0 0 1 8 42V10A3 3 0 0 1 11 7z"
      />
      <path
        className="corte"
        d="M13.5 35.500a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M20 30C22 23 27 26 31.5 18M26.5 18L32 16.5 33.5 22M29 32L35 38M35 32L29 38M18.5 10H29.5"
      />
    </>,
  ],
  // de costas para o gol, gira sobre o zagueiro
  pivo: [
    'ataque',
    <>
      <path
        className="c"
        d="M24 5A5.5 5.5 0 1 1 24 16A5.5 5.5 0 1 1 24 5zM17 18.500H31L41 24 38.5 28.5 31 25V31L35 44H28.500L24 34 19.5 44H13L17 31V25L9.5 28.5 7 24z"
      />
      <path className="t medio" d="M4.5 37C6 42 8 44 11 45.500M43.5 37C42 42 40 44 37 45.5" />
    </>,
  ],
  // foguete rumo ao espaço
  atacaEspaco: [
    'ataque',
    <>
      <path
        className="c"
        d="M42 5C31 5 22 11 16.5 21L9 22.5 5.5 29.5 14.5 29 19 33.5 18.5 42.5 25.5 39 27 31.500C37 26 43 17 42 5z"
      />
      <path className="v" d="M31 12.500A4.5 4.5 0 1 1 31 21.500A4.5 4.5 0 1 1 31 12.500z" />
      <path className="c apagado" d="M12 32.500C7.5 34 5.5 38 5 43C10 42.5 14 40.5 15.5 36z" />
    </>,
  ],
  // costura entre os cones
  driblador: [
    'ataque',
    <>
      <path className="t" d="M7 41L18 29 25 35 38 14" />
      <path className="c" d="M29 11L43 5 42.5 20z" />
      <path className="c apagado" d="M6 24L12 8 18 24zM30 43L36 27 42 43z" />
    </>,
  ],
  // a bola vira cometa
  chuteDeLonge: [
    'ataque',
    <>
      <Bola x={32} y={16} r={11.5} />
      <path
        className="c"
        d="M20.5 22C21 28 25 31 29.5 30.500L4 45zM17 16.500C16 20 17 23 18 25L4 32zM36.5 31C31 33 27 32.5 24 31.500L17 44z"
      />
    </>,
  ],
  // a testada
  cabeceador: [
    'ataque',
    <>
      <Bola x={35} y={12.5} r={8.5} />
      <path
        className="c"
        d="M18 10C26 10 30.5 15 30 22L33 28 29.5 29.500V33.500A3.5 3.5 0 0 1 26 37H23.500V44H9V34C6 31 5 27 5 23C5 15 10 10 18 10z"
      />
      <path className="t medio" d="M21.5 5L20 2.500M43 24.500L45 27M36.5 25.500V29" />
    </>,
  ],
  // chuteira com asa
  lateralApoiador: [
    'criacao',
    <>
      <path
        className="c"
        d="M22 22L30 19C31 25 35 28 41 29.500C44 30.5 45 33 45 36.500H12C11 31 12 26 14 22.500z"
      />
      <path className="c" d="M13 39.500H19V44H13zM25 39.500H31V44H25zM37 39.500H43V44H37z" />
      <path
        className="c"
        d="M25.5 17.500C24 10 16 5.5 3 5C4.5 9 7 11 10 12C7.5 12.2 6 12 4.5 11.500C6.5 16 9.5 17.5 12.5 18C11 18.5 9.5 18.5 8 18C11 22.5 18 22.5 25.5 17.500z"
      />
    </>,
  ],
  // escudo com cadeado: por aqui ninguém passa
  marcadorImplacavel: [
    'defesa',
    <>
      <path className="c" d="M24 3L42 9V22C42 33 34 41 24 45.500C14 41 6 33 6 22V9z" />
      <path className="corte" d="M18.5 21V17A5.5 5.5 0 0 1 29.5 17V21" />
      <path className="v" d="M15 20.500H33V33.500H15z" />
      <path
        className="c"
        d="M24 23.500A2.4 2.4 0 0 1 25.2 28V31H22.800V28A2.4 2.4 0 0 1 24 23.500z"
      />
    </>,
  ],
  // a bandeja coberta do garçom, servida na mão
  garcom: [
    'criacao',
    <>
      <path
        className="c"
        d="M24 6.500A3 3 0 0 1 26.2 11.500C35.5 12.5 41.5 19 42 27.500H6C6.5 19 12.5 12.5 21.8 11.500A3 3 0 0 1 24 6.500zM3.5 30H44.500V34H3.500z"
      />
      <path className="corte" d="M13 23C14.5 19.5 17 17.5 20.5 16.5" />
      <path
        className="c"
        d="M17 36.500H34C33 40 31 41.5 28 42V46H19V41C17.5 40 17 38.5 17 36.500z"
      />
    </>,
  ],
  // na mira, só esperando a sobra
  oportunista: [
    'ataque',
    <>
      <path
        className="t medio"
        d="M24 8.500A15.5 15.5 0 1 1 24 39.500A15.5 15.5 0 1 1 24 8.500zM24 2.500V12M24 36V45.500M2.5 24H12M36 24H45.5"
      />
      <Bola x={24} y={24} r={8.5} />
    </>,
  ],
  // dono do tempo
  cadenciador: [
    'criacao',
    <>
      <path className="t" d="M11 6H37M11 42H37" />
      <path
        className="t medio"
        d="M15 7C15 17 21.5 20 21.5 24S15 31 15 41M33 7C33 17 26.5 20 26.5 24S33 31 33 41"
      />
      <path
        className="c"
        d="M18.5 14H29.500C28 17.5 25 19 24 21.500C23 19 20 17.5 18.5 14zM17.5 39.500C18 33 23 32 24 29C25 32 30 33 30.5 39.500z"
      />
    </>,
  ],
  // a coroa de quem manda no time
  lider: [
    'mental',
    <>
      <path
        className="c"
        d="M5 13L14.5 21 24 6 33.5 21 43 13 39 33H9zM9 36H39V42.500H9zM5 6.500A3 3 0 1 1 5 12.500A3 3 0 1 1 5 6.500zM43 6.500A3 3 0 1 1 43 12.500A3 3 0 1 1 43 6.500z"
      />
      <path className="v" d="M24 21L28 26.5 24 32 20 26.500z" />
    </>,
  ],
};

/** O ganho em campo, em uma linha. */
const BONUS: Record<Caracteristica, string> = {
  caiPelasPontas: 'Abre mais o jogo e cruza um pouco melhor.',
  chegaNaArea: 'Aparece mais na área e finaliza um pouco melhor de perto.',
  armadorRecuado: 'Recua para sair jogando e arrisca mais lançamentos.',
  pivo: 'Segura melhor a bola e ganha mais pelo alto.',
  atacaEspaco: 'Recebe mais bolas nas costas da defesa.',
  driblador: 'Tenta mais dribles e acerta um pouco mais.',
  chuteDeLonge: 'Arrisca mais de fora da área, com um pouco mais de qualidade.',
  cabeceador: 'Mais procurado nos cruzamentos e um pouco melhor de cabeça.',
  lateralApoiador: 'Sobe mais e cruza um pouco melhor, deixando espaço atrás.',
  marcadorImplacavel: 'Entra em mais disputas e desarma um pouco mais.',
  garcom: 'Procura mais o passe para a frente.',
  oportunista: 'Chega primeiro nos rebotes e finaliza um pouco melhor.',
  cadenciador: 'Sente menos a pressão e toca mais curto.',
  lider: 'Enquanto está em campo, o time todo rende um pouco mais.',
};

export function EmblemaEstilo({
  c,
  tamanho = 30,
  rotulo = false,
}: {
  c: Caracteristica;
  tamanho?: number;
  rotulo?: boolean;
}) {
  const [familia, simbolo] = SIMBOLO[c],
    { nome } = CARACTERISTICAS[c];

  return (
    <span className={`estilo-jogo ${familia}`} title={rotulo ? BONUS[c] : `${nome}: ${BONUS[c]}`}>
      <svg width={tamanho} height={tamanho} viewBox="0 0 80 80" role="img" aria-label={nome}>
        <path
          className="fundo"
          d="M31.5 3.500h17a9 9 0 0 1 6.4 2.600l19 19a9 9 0 0 1 2.6 6.400v17a9 9 0 0 1-2.6 6.400l-19 19a9 9 0 0 1-6.4 2.600h-17a9 9 0 0 1-6.4-2.600l-19-19a9 9 0 0 1-2.6-6.400v-17a9 9 0 0 1 2.6-6.400l19-19a9 9 0 0 1 6.4-2.600z"
        />
        <g transform="translate(12.9 12.9) scale(1.13)">{simbolo}</g>
      </svg>
      {rotulo && <span>{nome}</span>}
    </span>
  );
}

/** Emblema grande com nome e efeito, para a ficha do jogador. */
export function FichaEstilo({ c }: { c: Caracteristica }) {
  return (
    <div className="ficha-estilo">
      <EmblemaEstilo c={c} tamanho={64} />
      <div>
        <strong>{CARACTERISTICAS[c].nome}</strong>
        <span className="mudo">{BONUS[c]}</span>
      </div>
    </div>
  );
}

/** Emblemas das características: um símbolo próprio para cada estilo, com a cor da família (ataque, criação, defesa, liderança). */
import type { ReactNode } from 'react';
import { CARACTERISTICAS, type Caracteristica } from '../nucleo/entidades/caracteristicas';

type Familia = 'ataque' | 'criacao' | 'defesa' | 'mental';

// Um símbolo forte por estilo, num quadro de 48 por 48. t = traço, c = cheio, v = vazado (cor do fundo).
const Bola = ({ x, y, r }: { x: number; y: number; r: number }) => <g transform={`translate(${x} ${y}) scale(${r / 7})`}><circle className="c" r="7" /><path className="v" d="M0 -3.2L3 -1 1.9 2.6H-1.9L-3 -1zM-1.6 -7h3.2L0 -5.2zM7 -2.6V.8L5.3 -1zM-7 -2.6V.8L-5.3 -1zM5.2 4.800L2.6 6.6 3.3 4.300zM-5.2 4.800L-2.6 6.6 -3.3 4.300z" /></g>;
const SIMBOLO: Record<Caracteristica, [Familia, ReactNode]> = {
  // do meio para as duas pontas
  caiPelasPontas: ['criacao', <><path className="t" d="M24 29C24 19 18 16 10 16M24 29C24 19 30 16 38 16M16 8.500L8.5 16 16 23.500M32 8.500L39.5 16 32 23.5" /><Bola x={24} y={36.5} r={7.5} /></>],
  // entra no gol
  chegaNaArea: ['ataque', <><path className="t" d="M5.5 28V7.500H42.500V28" /><path className="fino" d="M14.5 9V20M33.5 9V20M7 17H17M31 17H41" /><path className="c" d="M24 13L35.5 26H29V43H19V26H12.500z" /></>],
  // a prancheta de quem arma o jogo
  armadorRecuado: ['criacao', <><path className="c" d="M11 7H18V4H30V7H37A3 3 0 0 1 40 10V42A3 3 0 0 1 37 45H11A3 3 0 0 1 8 42V10A3 3 0 0 1 11 7z" /><path className="corte" d="M13.5 35.500a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M20 30C22 23 27 26 31.5 18M26.5 18L32 16.5 33.5 22M29 32L35 38M35 32L29 38M18.5 10H29.5" /></>],
  // de costas para o gol, gira sobre o zagueiro
  pivo: ['ataque', <><path className="c" d="M24 5A5.5 5.5 0 1 1 24 16A5.5 5.5 0 1 1 24 5zM17 18.500H31L41 24 38.5 28.5 31 25V31L35 44H28.500L24 34 19.5 44H13L17 31V25L9.5 28.5 7 24z" /><path className="t medio" d="M4.5 37C6 42 8 44 11 45.500M43.5 37C42 42 40 44 37 45.5" /></>],
  // foguete rumo ao espaço
  atacaEspaco: ['ataque', <><path className="c" d="M42 5C31 5 22 11 16.5 21L9 22.5 5.5 29.5 14.5 29 19 33.5 18.5 42.5 25.5 39 27 31.500C37 26 43 17 42 5z" /><path className="v" d="M31 12.500A4.5 4.5 0 1 1 31 21.500A4.5 4.5 0 1 1 31 12.500z" /><path className="c apagado" d="M12 32.500C7.5 34 5.5 38 5 43C10 42.5 14 40.5 15.5 36z" /></>],
  // costura entre os cones
  driblador: ['ataque', <><path className="t" d="M7 41L18 29 25 35 38 14" /><path className="c" d="M29 11L43 5 42.5 20z" /><path className="c apagado" d="M6 24L12 8 18 24zM30 43L36 27 42 43z" /></>],
  // a bola vira cometa
  chuteDeLonge: ['ataque', <><Bola x={32} y={16} r={11.5} /><path className="c" d="M20.5 22C21 28 25 31 29.5 30.500L4 45zM17 16.500C16 20 17 23 18 25L4 32zM36.5 31C31 33 27 32.5 24 31.500L17 44z" /></>],
  // a testada
  cabeceador: ['ataque', <><Bola x={35} y={12.5} r={8.5} /><path className="c" d="M18 10C26 10 30.5 15 30 22L33 28 29.5 29.500V33.500A3.5 3.5 0 0 1 26 37H23.500V44H9V34C6 31 5 27 5 23C5 15 10 10 18 10z" /><path className="t medio" d="M21.5 5L20 2.500M43 24.500L45 27M36.5 25.500V29" /></>],
  // chuteira com asa
  lateralApoiador: ['criacao', <><path className="c" d="M22 22L30 19C31 25 35 28 41 29.500C44 30.5 45 33 45 36.500H12C11 31 12 26 14 22.500z" /><path className="c" d="M13 39.500H19V44H13zM25 39.500H31V44H25zM37 39.500H43V44H37z" /><path className="c" d="M25.5 17.500C24 10 16 5.5 3 5C4.5 9 7 11 10 12C7.5 12.2 6 12 4.5 11.500C6.5 16 9.5 17.5 12.5 18C11 18.5 9.5 18.5 8 18C11 22.5 18 22.5 25.5 17.500z" /></>],
  // escudo com cadeado: por aqui ninguém passa
  marcadorImplacavel: ['defesa', <><path className="c" d="M24 3L42 9V22C42 33 34 41 24 45.500C14 41 6 33 6 22V9z" /><path className="corte" d="M18.5 21V17A5.5 5.5 0 0 1 29.5 17V21" /><path className="v" d="M15 20.500H33V33.500H15z" /><path className="c" d="M24 23.500A2.4 2.4 0 0 1 25.2 28V31H22.800V28A2.4 2.4 0 0 1 24 23.500z" /></>],
  // a bandeja coberta do garçom, servida na mão
  garcom: ['criacao', <><path className="c" d="M24 6.500A3 3 0 0 1 26.2 11.500C35.5 12.5 41.5 19 42 27.500H6C6.5 19 12.5 12.5 21.8 11.500A3 3 0 0 1 24 6.500zM3.5 30H44.500V34H3.500z" /><path className="corte" d="M13 23C14.5 19.5 17 17.5 20.5 16.5" /><path className="c" d="M17 36.500H34C33 40 31 41.5 28 42V46H19V41C17.5 40 17 38.5 17 36.500z" /></>],
  // na mira, só esperando a sobra
  oportunista: ['ataque', <><path className="t medio" d="M24 8.500A15.5 15.5 0 1 1 24 39.500A15.5 15.5 0 1 1 24 8.500zM24 2.500V12M24 36V45.500M2.5 24H12M36 24H45.5" /><Bola x={24} y={24} r={8.5} /></>],
  // dono do tempo
  cadenciador: ['criacao', <><path className="t" d="M11 6H37M11 42H37" /><path className="t medio" d="M15 7C15 17 21.5 20 21.5 24S15 31 15 41M33 7C33 17 26.5 20 26.5 24S33 31 33 41" /><path className="c" d="M18.5 14H29.500C28 17.5 25 19 24 21.500C23 19 20 17.5 18.5 14zM17.5 39.500C18 33 23 32 24 29C25 32 30 33 30.5 39.500z" /></>],
  // do gol para o ataque, com a bola no pé
  saiJogando: ['defesa', <><Bola x={11} y={35.5} r={9} /><path className="t" d="M20 31C32 29 21 18 33 13.500" /><path className="c" d="M30 3.500L45 9 36 22z" /></>],
  // a luva e a marca da cal
  pegadorPenalti: ['defesa', <><path className="c" d="M13 44V31L5.5 22.500A3.2 3.2 0 0 1 10.500 18.500L15.500 23V10A3 3 0 0 1 21.500 10V20H23V6.500A3 3 0 0 1 29 6.500V20H30.500V9A3 3 0 0 1 36.500 9V22.500H38V15.500A3 3 0 0 1 44 15.500V32C44 39.500 39 44 33 44z" /><path className="v" d="M28.500 26A6.5 6.5 0 1 1 28.500 39A6.5 6.5 0 1 1 28.500 26z" /><path className="c" d="M28.500 30A2.500 2.500 0 1 1 28.500 35A2.500 2.500 0 1 1 28.500 30z" /></>],
  // soca a bola por cima de todo mundo
  donoDaArea: ['defesa', <><Bola x={24} y={10.5} r={8.5} /><path className="t medio" d="M5 45V24H14M43 45V24H34" /><path className="c" d="M17 23H31A3 3 0 0 1 34 26V31A6 6 0 0 1 30 36V45H18V36A6 6 0 0 1 14 31V26A3 3 0 0 1 17 23z" /></>],
  // a pata do gato
  reflexoDeGato: ['defesa', <path className="c" d="M24 23C32.500 23 39.500 31.500 38 38.500C36.500 45.500 29 42 24 42S11.500 45.500 10 38.500C8.500 31.500 15.500 23 24 23zM7.500 15A4.500 5.500 0 1 1 7.500 26A4.500 5.500 0 1 1 7.500 15zM17.500 5A4.700 6.500 0 1 1 17.500 18A4.700 6.500 0 1 1 17.500 5zM30.500 5A4.700 6.500 0 1 1 30.500 18A4.700 6.500 0 1 1 30.500 5zM40.500 15A4.500 5.500 0 1 1 40.500 26A4.500 5.500 0 1 1 40.500 15z" />],
  // tijolo por tijolo
  zagueiroConstrutor: ['criacao', <><path className="c" d="M3 32.500H22.500V44H3zM25.500 32.500H45V44H25.500zM14 18.500H34V30H14z" /><Bola x={24} y={9} r={7} /></>],
  // vê antes e dá o bote
  antecipa: ['defesa', <><path className="c" d="M2 24C9 9 39 9 46 24C39 39 9 39 2 24z" /><path className="v" d="M24 14.500A9.500 9.500 0 1 1 24 33.500A9.500 9.500 0 1 1 24 14.500z" /><path className="c" d="M26.500 15.500L17.500 25.500H23L21 33 30.500 22H25z" /></>],
  // a estrela no peito
  xerife: ['defesa', <><path className="c" d="M24 2.500L30.500 16.500 45.500 18.500 34.500 29 37.500 44.500 24 36.500 10.500 44.500 13.500 29 2.500 18.500 17.500 16.500z" /><path className="v" d="M24 19.500A5.500 5.500 0 1 1 24 30.500A5.500 5.500 0 1 1 24 19.500z" /></>],
  // sai da linha e vira para o meio
  lateralPorDentro: ['criacao', <><path className="t medio" d="M5 4V44" /><path className="t" d="M15 44V32C15 22 20 17.500 29 17.500" /><path className="c" d="M27.500 6L44.500 17.500 27.500 29z" /></>],
  // rua fechada
  lateralMarcador: ['defesa', <><path className="t" d="M12 26V44M36 26V44" /><path className="c" d="M4 9H44A2 2 0 0 1 46 11V26A2 2 0 0 1 44 28H4A2 2 0 0 1 2 26V11A2 2 0 0 1 4 9z" /><path className="v" d="M12 13H19L12 24H5zM26 13H33L26 24H19zM40 13H43V20L40.500 24H33z" /></>],
  // bateria cheia
  incansavel: ['mental', <><path className="c" d="M5 11H37A3 3 0 0 1 40 14V34A3 3 0 0 1 37 37H5A3 3 0 0 1 2 34V14A3 3 0 0 1 5 11zM42 18.500H46V29.500H42z" /><path className="v" d="M24.500 13.500L12.500 25.500H19.500L17 35 29.500 22.500H22.500z" /></>],
  // o cerco
  marcaNaFrente: ['defesa', <><Bola x={24} y={24} r={9} /><path className="c" d="M16.500 2H31.500L24 12.500zM16.500 46H31.500L24 35.500zM2 16.500V31.500L12.500 24zM46 16.500V31.500L35.500 24z" /></>],
  // a bandeirinha de escanteio
  bolaParada: ['criacao', <><path className="t" d="M9 45V4" /><path className="c" d="M11 4L38 13 11 23z" /><Bola x={32} y={36} r={9.5} /></>],
  // da ponta para o meio
  cortaParaDentro: ['ataque', <><path className="t medio" d="M43.500 4V44" /><path className="t" d="M34 4V15C34 25 28 29.500 20 29.500" /><path className="c" d="M21.500 18L4 29.500 21.500 41z" /></>],
  // linha de fundo e cruzamento
  vaiAoFundo: ['criacao', <><path className="t" d="M11 45V17" /><path className="c" d="M1.500 19L11 3 20.500 19z" /><path className="t medio" d="M25 10C35 10 39 16 39.500 24" /><Bola x={38} y={35} r={8.5} /></>],
  // ninguém segura
  carregaABola: ['ataque', <><Bola x={31} y={24} r={14} /><path className="t medio" d="M4 13H15M2 24H12.500M4 35H15" /></>],
  // a máscara de quem engana a zaga
  falsoNove: ['criacao', <><path className="c" d="M3 12C13 7.500 19 12.500 24 15.500C29 12.500 35 7.500 45 12C46.500 28 38.500 38 30 34.500C27 33 25 30 24 28.500C23 30 21 33 18 34.500C9.500 38 1.500 28 3 12z" /><path className="v" d="M9 19C14 15.500 19 18 20.500 23C16 26.500 10 25 9 19zM39 19C34 15.500 29 18 27.500 23C32 26.500 38 25 39 19z" /></>],
  // um toque só
  dePrimeira: ['ataque', <><path className="c" d="M4 14L17 4H22V44H12V17L4 22z" /><Bola x={36} y={33} r={9.5} /><path className="t medio" d="M29 18L32 13M37 17V10M44 20L47.500 15.500" /></>],
  // de um lado ao outro
  viraOJogo: ['criacao', <><Bola x={10} y={36} r={8.5} /><path className="t" d="M10 23C14 6 35 5 38 22" /><path className="c" d="M28 22L38.500 40 47 21z" /></>],
  // a coroa de quem manda no time
  lider: ['mental', <><path className="c" d="M5 13L14.5 21 24 6 33.5 21 43 13 39 33H9zM9 36H39V42.500H9zM5 6.500A3 3 0 1 1 5 12.500A3 3 0 1 1 5 6.500zM43 6.500A3 3 0 1 1 43 12.500A3 3 0 1 1 43 6.500z" /><path className="v" d="M24 21L28 26.5 24 32 20 26.500z" /></>],
};
/** O ganho em campo, em uma linha. */
const BONUS: Record<Caracteristica, string> = {
  caiPelasPontas: 'Abre mais o jogo e cruza um pouco melhor.', chegaNaArea: 'Aparece mais na área e finaliza um pouco melhor de perto.', armadorRecuado: 'Recua para sair jogando e arrisca mais lançamentos.',
  pivo: 'Segura melhor a bola e ganha mais pelo alto.', atacaEspaco: 'Recebe mais bolas nas costas da defesa.', driblador: 'Tenta mais dribles e acerta um pouco mais.',
  chuteDeLonge: 'Arrisca mais de fora da área, com um pouco mais de qualidade.', cabeceador: 'Mais procurado nos cruzamentos e um pouco melhor de cabeça.', lateralApoiador: 'Sobe mais e cruza um pouco melhor, deixando espaço atrás.',
  marcadorImplacavel: 'Entra em mais disputas e desarma um pouco mais.', garcom: 'Procura mais o passe para a frente.', oportunista: 'Chega primeiro nos rebotes e finaliza um pouco melhor.',
  saiJogando: 'Passa melhor e sente menos a pressão na saída.', pegadorPenalti: 'Defende um pouco mais pênaltis.', donoDaArea: 'O rival acerta menos cruzamentos na área.', reflexoDeGato: 'Defende um pouco mais os chutes de perto.',
  zagueiroConstrutor: 'Acerta mais passes e arrisca mais lançamentos.', antecipa: 'Corta mais passes.', xerife: 'Desarma um pouco mais e ganha mais pelo alto na defesa.',
  lateralPorDentro: 'Joga por dentro, passa melhor e cruza menos.', lateralMarcador: 'Sobe menos e desarma mais.', incansavel: 'Cansa 15% menos e entra em mais lances.', marcaNaFrente: 'Rouba mais bolas lá na frente e cansa um pouco mais.',
  bolaParada: 'Cobra melhor falta, escanteio e pênalti.', cortaParaDentro: 'Fecha para o meio, chuta mais e cruza menos.', vaiAoFundo: 'Joga aberto, cruza mais e melhor.', carregaABola: 'Conduz mais e perde menos a bola conduzindo.',
  falsoNove: 'Recua para receber, passa melhor e serve os pontas.', dePrimeira: 'Finaliza melhor sem dominar.', viraOJogo: 'Acerta mais passes longos.',
  cadenciador: 'Sente menos a pressão e toca mais curto.', lider: 'Enquanto está em campo, o time todo rende um pouco mais.',
};

export function EmblemaEstilo({ c, tamanho = 30, rotulo = false }: { c: Caracteristica; tamanho?: number; rotulo?: boolean }) {
  const [familia, simbolo] = SIMBOLO[c], { nome } = CARACTERISTICAS[c];
  return (
    <span className={`estilo-jogo ${familia}`} title={rotulo ? BONUS[c] : `${nome}: ${BONUS[c]}`}>
      <svg width={tamanho} height={tamanho} viewBox="0 0 80 80" role="img" aria-label={nome}>
        <path className="fundo" d="M31.5 3.500h17a9 9 0 0 1 6.4 2.600l19 19a9 9 0 0 1 2.6 6.400v17a9 9 0 0 1-2.6 6.400l-19 19a9 9 0 0 1-6.4 2.600h-17a9 9 0 0 1-6.4-2.600l-19-19a9 9 0 0 1-2.6-6.400v-17a9 9 0 0 1 2.6-6.400l19-19a9 9 0 0 1 6.4-2.600z" />
        <g transform="translate(12.9 12.9) scale(1.13)">{simbolo}</g>
      </svg>
      {rotulo && <span>{nome}</span>}
    </span>
  );
}

/** Emblema grande com nome e efeito, para a ficha do jogador. */
export function FichaEstilo({ c }: { c: Caracteristica }) {
  return <div className="ficha-estilo"><EmblemaEstilo c={c} tamanho={64} /><div><strong>{CARACTERISTICAS[c].nome}</strong><span className="mudo">{BONUS[c]}</span></div></div>;
}

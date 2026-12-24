/** Disputa de pênaltis jogável: você escolhe onde e como bater e para onde o seu goleiro pula. As contas são do núcleo; aqui só a cena. */
import { useEffect, useRef, useState } from 'react';
import type { Jogo } from '../../aplicacao/jogo';
import type { PartidaViva } from '../../aplicacao/partida-viva';

import {
  cantoPreferido,
  chancesDoPenalti,
  notaDeCobrador,
  type Batida,
  type Canto,
  type Chute,
  type Cobranca,
  type DisputaPenaltis,
} from '../../nucleo/competicoes/disputa';
import { Escudo } from '../componentes';
import { FotoJogador } from '../foto';
import type { Uniforme } from './desenho';

const X: Record<Canto, number> = { esq: 150, meio: 300, dir: 450 };
const CANTOS: Canto[] = ['esq', 'meio', 'dir'];
const NOME: Record<Canto, string> = { esq: 'esquerda', meio: 'meio', dir: 'direita' };

const BATIDAS: { id: Batida; nome: string; dica: string }[] = [
  {
    id: 'colocada',
    nome: 'Colocada',
    dica: 'Mais precisa. Se o goleiro acertar o canto, ele costuma pegar.',
  },
  { id: 'forte', nome: 'Forte', dica: 'Mais difícil de pegar, mais fácil de mandar para fora.' },
  {
    id: 'cavadinha',
    nome: 'Cavadinha',
    dica: 'No meio, por cima. Se o goleiro pular é gol; se ele ficar, é vexame.',
  },
];

/** Para onde a bola vai na tela. */
function destino(c: Cobranca): { x: number; y: number } {
  const canto = c.chute.batida === 'cavadinha' ? 'meio' : c.chute.canto;
  const alto = c.chute.altura === 'alto' || c.chute.batida === 'cavadinha';
  const y = alto ? 98 : 186;

  if (c.saida === 'fora') {
    return alto || canto === 'meio'
      ? { x: X[canto], y: 22 }
      : { x: canto === 'esq' ? 58 : 542, y: 176 };
  }

  return c.saida === 'defesa'
    ? { x: X[c.pulo] + (c.pulo === 'esq' ? -26 : c.pulo === 'dir' ? 26 : 0), y }
    : { x: X[canto] + (canto === 'esq' ? -22 : canto === 'dir' ? 22 : 0), y };
}

export function Penaltis({
  jogo,
  viva,
  disputa: d,
  cores,
  aoFim,
}: {
  jogo: Jogo;
  viva: PartidaViva;
  disputa: DisputaPenaltis;
  cores: [Uniforme, Uniforme, string, string];
  aoFim: () => void;
}) {
  const meu = viva.meuLado!;
  const [batida, setBatida] = useState<Batida>('colocada');
  const [ultima, setUltima] = useState<Cobranca | null>(null);
  const [voando, setVoando] = useState(false);
  const [zona, setZona] = useState<string | null>(null);
  const rel = useRef<number[]>([]);
  useEffect(() => () => rel.current.forEach(clearTimeout), []);

  const acabou = d.vencedor !== null;
  const vez = d.lado;
  const minha = vez === meu;
  const livre = !ultima && !acabou;
  const quem = acabou ? null : d.cobrador;
  const gk = d.goleiros[(1 - (ultima?.lado ?? vez)) as 0 | 1];

  const cobrar = (chute?: Chute, pulo?: Canto) => {
    if (!livre) return;
    const c = d.cobrar(chute, pulo);
    setZona(null);
    setUltima(c);
    setVoando(false);
    rel.current = [
      window.setTimeout(() => setVoando(true), 40),
      window.setTimeout(() => {
        setUltima(null);
        setVoando(false);
        setBatida('colocada');
      }, 2300),
    ];
  };

  const escolher = (canto: Canto, altura: 'alto' | 'baixo') =>
    minha
      ? cobrar({ canto: batida === 'cavadinha' ? 'meio' : canto, altura, batida })
      : cobrar(undefined, canto);

  const bola = ultima && voando ? destino(ultima) : { x: 300, y: 276 };
  const pulo = ultima && voando ? ultima.pulo : 'meio';
  const cor = cores[(3 - (ultima?.lado ?? vez)) as 2 | 3] as unknown as string;

  const bolinhas = (l: 0 | 1) => {
    const c = d.cobrancas.filter((x) => x.lado === l && (x !== ultima || voando));
    return (
      <span className="pen-bolas">
        {Array.from({ length: Math.max(5, c.length) }, (_, i) => (
          <i
            key={i}
            className={c[i] ? (c[i].saida === 'gol' ? 'gol' : 'perdeu') : ''}
            title={
              c[i]
                ? `${c[i].jogador.apelido}: ${
                    c[i].saida === 'gol'
                      ? 'gol'
                      : c[i].saida === 'defesa'
                        ? 'defendeu'
                        : 'para fora'
                  }`
                : undefined
            }
          />
        ))}
      </span>
    );
  };

  const mostra = d.placar.map(
    (g, l) => g - (ultima && !voando && ultima.lado === l && ultima.saida === 'gol' ? 1 : 0),
  );
  const risco =
    quem && minha
      ? chancesDoPenalti(
          quem,
          d.goleiros[(1 - meu) as 0 | 1],
          { canto: 'esq', altura: 'baixo', batida },
          'meio',
        )
      : null;

  return (
    <div className="jv-cartao pen">
      <header>
        {([0, 1] as const).map((l) => (
          <div key={l} className={l ? 'dir' : ''}>
            <Escudo clube={viva.clube(l)} tamanho={40} />
            <b className="num">{mostra[l]}</b>
            {bolinhas(l)}
          </div>
        ))}
      </header>
      <svg viewBox="0 0 600 300" role="img" aria-label="Gol visto de quem bate">
        <rect x="-600" y="222" width="1800" height="78" fill="#2f8a4a" />
        <path d="M96 60 H504 L522 46 M96 60 L78 46" stroke="rgba(255,255,255,.18)" fill="none" />
        {Array.from({ length: 21 }, (_, i) => (
          <path key={`v${i}`} d={`M${100 + i * 20} 62 V222`} stroke="rgba(255,255,255,.13)" />
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <path key={`h${i}`} d={`M98 ${80 + i * 20} H502`} stroke="rgba(255,255,255,.13)" />
        ))}
        <path
          d="M94 224 V58 H506 V224"
          fill="none"
          stroke="#fff"
          strokeWidth="8"
          strokeLinejoin="round"
        />
        {livre &&
          CANTOS.flatMap((c, i) =>
            (minha && batida !== 'cavadinha'
              ? (['alto', 'baixo'] as const)
              : minha && c !== 'meio'
                ? []
                : (['inteiro'] as const)
            ).map((a) => {
              const id = `${c}${a}`;
              const y = a === 'baixo' ? 142 : 64;
              const h = a === 'inteiro' ? 156 : 76;
              return (
                <rect
                  key={id}
                  className={`pen-zona${zona === id ? ' sobre' : ''}`}
                  x={102 + i * 133}
                  y={y}
                  width="129"
                  height={h}
                  rx="10"
                  role="button"
                  tabIndex={0}
                  aria-label={
                    minha
                      ? `Bater ${a === 'alto' ? 'no alto' : a === 'baixo' ? 'embaixo' : ''}, ${NOME[c]}`
                      : `Pular para ${NOME[c]}`
                  }
                  onPointerEnter={() => setZona(id)}
                  onPointerLeave={() => setZona(null)}
                  onClick={() => escolher(c, a === 'alto' ? 'alto' : 'baixo')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      escolher(c, a === 'alto' ? 'alto' : 'baixo');
                    }
                  }}
                />
              );
            }),
          )}
        <g
          className="pen-goleiro"
          style={{
            transform: `translate(${X[pulo]}px, ${pulo === 'meio' ? 160 : 172}px) rotate(${
              pulo === 'esq' ? -62 : pulo === 'dir' ? 62 : 0
            }deg)`,
          }}
        >
          <path
            d="M-13 -4 L-30 -44 M13 -4 L30 -44"
            stroke={cor}
            strokeWidth="11"
            strokeLinecap="round"
          />
          <circle cx="-31" cy="-49" r="8" fill="#f3f5fa" />
          <circle cx="31" cy="-49" r="8" fill="#f3f5fa" />
          <rect x="-17" y="-12" width="34" height="44" rx="11" fill={cor} />
          <path
            d="M-8 32 L-12 60 M8 32 L12 60"
            stroke="#141a28"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <circle cx="0" cy="-26" r="12" fill="#c99b77" />
        </g>
        <g
          className="pen-bola"
          style={{
            transform: `translate(${bola.x}px, ${bola.y}px) scale(${ultima && voando ? 0.72 : 1})`,
          }}
        >
          <circle r="13" fill="#fff" stroke="#1b2233" strokeWidth="1.5" />
          <circle r="4.5" fill="#1b2233" />
        </g>
        {ultima && voando && (
          <text className={`pen-texto ${ultima.saida}`} x="300" y="142" textAnchor="middle">
            {ultima.saida === 'gol'
              ? 'GOL!'
              : ultima.saida === 'defesa'
                ? 'DEFENDEU!'
                : 'PARA FORA!'}
          </text>
        )}
      </svg>
      {acabou && !ultima ? (
        <>
          <h2>{d.vencedor === meu ? 'Seu time passou!' : 'Não deu desta vez'}</h2>
          <button className="btn primario grande-btn" autoFocus onClick={aoFim}>
            Continuar
          </button>
        </>
      ) : (
        quem && (
          <div className="pen-rodape">
            <FotoJogador
              jogo={jogo}
              j={ultima?.jogador ?? (minha ? quem : (gk ?? quem))}
              tamanho={56}
            />
            <div>
              {ultima ? (
                <strong>{ultima.jogador.apelido} bateu</strong>
              ) : minha ? (
                <>
                  <strong>Clique onde {quem.apelido} vai bater</strong>
                  <div className="chips">
                    {BATIDAS.map((b) => (
                      <button
                        key={b.id}
                        className={`chip${batida === b.id ? ' ativo' : ''}`}
                        aria-pressed={batida === b.id}
                        title={b.dica}
                        onClick={() => setBatida(b.id)}
                      >
                        {b.nome}
                      </button>
                    ))}
                    {risco && (
                      <small
                        className="mudo"
                        title="Chance de mandar para fora batendo embaixo, no canto"
                      >
                        erra {Math.round(risco.fora * 100)}%
                      </small>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <strong>
                    {quem.apelido} vai bater. Para onde {gk?.apelido ?? 'o goleiro'} pula?
                  </strong>
                  <small className="mudo">
                    Ele costuma bater na {NOME[cantoPreferido(quem)]} da tela.
                  </small>
                </>
              )}
            </div>
            {!ultima && minha && (
              <select
                aria-label="Trocar o cobrador"
                value={quem.id}
                onChange={(e) => {
                  d.escolherCobrador(e.target.value);
                  setZona(`${zona ?? ''} `);
                }}
              >
                {d.disponiveis(meu).map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.apelido} ({Math.round(notaDeCobrador(j))})
                  </option>
                ))}
              </select>
            )}
            {!ultima && (
              <button
                className="link"
                onClick={() => {
                  d.simular();
                  aoFim();
                }}
              >
                Simular o resto
              </button>
            )}
          </div>
        )
      )}
    </div>
  );
}

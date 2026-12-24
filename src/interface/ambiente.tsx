/** Imagens de ambiente discretas: a foto do estádio quando o pacote tem, ou uma cena desenhada nas cores do clube. */
import { memo, type ReactNode } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import type { Clube } from '../nucleo/entidades/tipos';

export type Lugar = 'estadio' | 'imprensa' | 'diretoria' | 'treino' | 'trofeus';
const fotos = new WeakMap<object, Map<string, string>>();

/** Foto do estádio do clube, se o pacote tiver. */
export function fotoEstadio(jogo: Jogo, clube: Clube): string | null {
  let m = fotos.get(jogo.pacote);

  if (!m) {
    m = new Map(
      (jogo.pacote.clubesReais ?? [])
        .filter((c) => c.estadio.foto)
        .map((c) => [c.nomeCurto, c.estadio.foto!]),
    );
    fotos.set(jogo.pacote, m);
  }
  const f = m.get(clube.nomeCurto);
  return f ? `/dados/universos/${f}` : null;
}

const serie = (n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i));

const CENAS: Record<Lugar, (a: string, b: string) => ReactNode> = {
  // arquibancada em anel, refletores e gramado listrado
  estadio: (a, b) => (
    <>
      <rect width="800" height="300" fill="#0b1426" />
      <path d="M0 96C200 40 600 40 800 96V196H0z" fill="#17263f" />
      <path d="M0 128C200 78 600 78 800 128V206H0z" fill={a} opacity=".55" />
      <path d="M0 164C200 122 600 122 800 164V214H0z" fill={b} opacity=".32" />
      {serie(13, (i) => (
        <path
          key={i}
          d={`M${i * 66} ${72 + Math.abs(i - 6) ** 2 * 0.7}L${i * 66 + (6 - i) * 5} 214`}
          stroke="#0b1426"
          strokeWidth="3"
          opacity=".7"
        />
      ))}
      {serie(150, (i) => (
        <circle
          key={i}
          cx={(i * 53.7) % 800}
          cy={100 + ((i * 37) % 96)}
          r="1.7"
          fill={i % 3 ? '#e9eef7' : b}
          opacity={0.25 + ((i * 7) % 5) / 9}
        />
      ))}
      {[90, 270, 530, 710].map((x) => (
        <g key={x}>
          <path d={`M${x} 26V92`} stroke="#33486d" strokeWidth="5" />
          <rect x={x - 28} y="10" width="56" height="20" rx="4" fill="#dcebff" />
          <path
            d={`M${x - 28} 30L${x - 90} 214H${x + 90}L${x + 28} 30z`}
            fill="#cfe4ff"
            opacity=".07"
          />
        </g>
      ))}
      <path d="M0 214H800V300H0z" fill="#2c7a45" />
      {serie(9, (i) =>
        i % 2 ? (
          <path key={i} d={`M${i * 89} 214h89L${(i + 1) * 118 - 130} 300h-118z`} fill="#338a50" />
        ) : null,
      )}
      <path
        d="M400 214V300M330 214C330 246 470 246 470 214M0 228H800"
        fill="none"
        stroke="#e9eef7"
        strokeWidth="2.5"
        opacity=".5"
      />
    </>
  ),
  // painel de entrevistas com mesa e microfones
  imprensa: (a, b) => (
    <>
      <rect width="800" height="300" fill="#13203a" />
      <rect x="250" y="16" width="420" height="190" rx="8" fill="#e9eef7" opacity=".92" />
      {serie(28, (i) => {
        const x = 280 + (i % 7) * 60,
          y = 42 + Math.floor(i / 7) * 46;
        return i % 2 ? (
          <circle key={i} cx={x} cy={y} r="11" fill={a} />
        ) : (
          <path
            key={i}
            d={`M${x - 12} ${y - 9}h24v9c0 8-7 13-12 15-5-2-12-7-12-15z`}
            fill={b === '#ffffff' ? '#33486d' : b}
          />
        );
      })}
      <path d="M190 206H740L770 300H160z" fill="#1f3154" />
      <path d="M190 206H740V216H190z" fill="#33486d" />
      {[400, 440, 480, 520].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 206L${x + (i - 1.5) * 9} 168`} stroke="#0b1426" strokeWidth="4" />
          <rect
            x={x + (i - 1.5) * 9 - 8}
            y="142"
            width="16"
            height="30"
            rx="8"
            fill={['#ffc23d', '#5cc8ff', '#ff6b5b', '#4fd08a'][i]}
          />
        </g>
      ))}
      <rect x="590" y="176" width="14" height="30" rx="3" fill="#8fd0ff" opacity=".8" />
      <path d="M60 300C60 240 90 236 96 206C102 236 132 240 132 300z" fill="#0b1426" />
      <circle cx="96" cy="190" r="18" fill="#0b1426" />
      <rect x="104" y="196" width="46" height="24" rx="4" fill="#0b1426" />
    </>
  ),
  // sala com vista para o estádio
  diretoria: (a) => (
    <>
      <rect width="800" height="300" fill="#1c2136" />
      <rect x="180" y="20" width="560" height="160" fill="#22406b" />
      <path d="M180 150C320 96 600 96 740 150V180H180z" fill={a} opacity=".5" />
      <path d="M180 164H740V180H180z" fill="#2f7a48" />
      {[250, 400, 550, 690].map((x) => (
        <g key={x}>
          <path d={`M${x} 62V120`} stroke="#16253f" strokeWidth="4" />
          <rect x={x - 16} y="52" width="32" height="12" rx="2" fill="#e6f1ff" />
        </g>
      ))}
      <path
        d="M366 20V180M554 20V180M180 20H740V180H180z"
        fill="none"
        stroke="#0f1528"
        strokeWidth="9"
      />
      <path d="M150 226H770L800 262H120z" fill="#6b4a2f" />
      <path d="M120 262H800V276H120z" fill="#4c331f" />
      {[210, 330, 450, 570, 690].map((x) => (
        <path
          key={x}
          d={`M${x} 226V196C${x} 184 ${x + 46} 184 ${x + 46} 196V226z`}
          fill="#0f1528"
        />
      ))}
      {[250, 420, 590].map((x) => (
        <path key={x} d={`M${x} 236h44l6 12h-52z`} fill="#e9eef7" opacity=".85" />
      ))}
      <path
        d="M60 300V160M60 200C30 190 24 150 40 130C56 150 62 170 60 200C62 160 84 130 104 134C108 166 84 190 60 200"
        fill="none"
        stroke="#3f8f5c"
        strokeWidth="9"
        strokeLinecap="round"
      />
    </>
  ),
  // campo de treino com cones, bolas e montanhas ao fundo
  treino: (a, b) => (
    <>
      <rect width="800" height="300" fill="#27486f" />
      <circle cx="610" cy="84" r="34" fill="#ffd98a" opacity=".9" />
      <path d="M0 170L130 92L250 160L380 76L520 162L640 108L800 170V200H0z" fill="#1c3658" />
      <path d="M0 178H800V300H0z" fill="#2f8a4d" />
      <path d="M0 200H800V226H0zM0 256H800V300H0z" fill="#37995a" />
      <path d="M560 180V122H730V180" fill="none" stroke="#e9eef7" strokeWidth="6" />
      {serie(7, (i) => (
        <path
          key={i}
          d={`M${578 + i * 24} 122V180M560 ${134 + i * 8}H730`}
          stroke="#e9eef7"
          strokeWidth="1"
          opacity=".4"
        />
      ))}
      {serie(6, (i) => (
        <path
          key={i}
          d={`M${190 + i * 62} ${246 - i * 9}l12-32 12 32z`}
          fill={i % 2 ? '#ffc23d' : '#ff6b5b'}
        />
      ))}
      {[
        [120, 262],
        [152, 270],
        [136, 246],
        [480, 262],
      ].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="13" fill="#fff" />
          <path d={`M${x} ${y - 6}l5.5 4-2 6.5h-7l-2-6.5z`} fill="#16253f" />
        </g>
      ))}
      <path d="M40 210h64v60H40z" fill={a} />
      <path d="M40 226h64v12H40z" fill={b} />
    </>
  ),
  // estante de vidro com taças iluminadas
  trofeus: (a) => (
    <>
      <rect width="800" height="300" fill="#161226" />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <path
            d={`M${150 + i * 130} 14h110v250H${150 + i * 130}z`}
            fill="#231d3b"
            stroke="#3b3260"
            strokeWidth="3"
          />
          <path
            d={`M${190 + i * 130} 14h30l34 250H${156 + i * 130}z`}
            fill="#ffe9a6"
            opacity=".1"
          />
          <path
            d={`M${150 + i * 130} 132h110M${150 + i * 130} 264h110`}
            stroke="#6a5aa8"
            strokeWidth="4"
          />
          {[0, 1].map((k) => (
            <g key={k} transform={`translate(${205 + i * 130} ${54 + k * 132})`}>
              <path
                d="M-22 0H22C22 32 14 46 4 52V64H14V76H-14V64H-4V52C-14 46-22 32-22 0z"
                fill={(i + k) % 3 === 0 ? '#ffc23d' : (i + k) % 3 === 1 ? '#c9d5e6' : '#c98a55'}
              />
              <path
                d="M-22 5C-38 4-36 26-18 30M22 5C38 4 36 26 18 30"
                fill="none"
                stroke={(i + k) % 3 === 0 ? '#ffc23d' : (i + k) % 3 === 1 ? '#c9d5e6' : '#c98a55'}
                strokeWidth="5"
              />
            </g>
          ))}
        </g>
      ))}
      <path d="M0 276H800V300H0z" fill={a} opacity=".6" />
    </>
  ),
};

/** Cena desenhada, para usar como fundo. */
export const Cena = memo(function Cena({
  lugar,
  cores,
}: {
  lugar: Lugar;
  cores: [string, string];
}) {
  return (
    <svg
      className="cena"
      viewBox="0 0 800 300"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {CENAS[lugar](cores[0], cores[1])}
    </svg>
  );
});

/** Faixa de cabeçalho com a cena à direita, sumindo atrás do texto. */
export function CabecalhoCena({
  lugar,
  cores,
  foto,
  children,
}: {
  lugar: Lugar;
  cores: [string, string];
  foto?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="cabecalho cabecalho-cena">
      <div className="cena-lado">
        {foto ? (
          <img className="cena" src={foto} alt="" draggable={false} />
        ) : (
          <Cena lugar={lugar} cores={cores} />
        )}
      </div>
      {children}
    </div>
  );
}

/** Estádio do mandante como fundo de uma tela inteira ou de um bloco. */
export function FundoEstadio({ jogo, clube }: { jogo: Jogo; clube: Clube }) {
  const foto = fotoEstadio(jogo, clube);

  return (
    <div className="fundo-estadio">
      {foto ? (
        <img className="cena" src={foto} alt="" draggable={false} />
      ) : (
        <Cena lugar="estadio" cores={clube.cores} />
      )}
    </div>
  );
}

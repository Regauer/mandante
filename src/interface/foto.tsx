import { memo, useState } from 'react';
import type { Jogo } from '../aplicacao/jogo';
import type { Jogador } from '../nucleo/entidades/tipos';
import { Rosto } from './rosto';

/** Caminho servido da foto (o pacote guarda "real/fotos-rosto/x.jpg"). Saves antigos apontam para a foto original: usa o recorte no rosto. */
export function urlFoto(caminho?: string): string | null {
  if (!caminho) return null;
  const m = caminho.match(/^([^/]+)\/(?:fotos|fotos-int)\/([^/]+)\.\w+$/);
  return `/dados/universos/${m ? `${m[1]}/fotos-rosto/${m[2]}.jpg` : caminho}`;
}

/** Retrato padrão de quem não tem foto confirmada: neutro, igual para todos, só com a camisa do clube. Nunca inventa o rosto de alguém real. */
function RetratoPadrao({ tamanho, cores }: { tamanho: number; cores?: string[] }) {
  const camisa = cores?.[0] ?? '#4a5a7a',
    gola = cores?.[1] ?? '#e6ebf5';

  return (
    <svg
      className="foto silhueta"
      width={tamanho}
      height={tamanho}
      viewBox="0 0 96 96"
      role="img"
      aria-label="Sem foto"
    >
      <defs>
        <linearGradient id="rp-fundo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3e527a" />
          <stop offset="1" stopColor="#1c2844" />
        </linearGradient>
      </defs>
      <rect width="96" height="96" fill="url(#rp-fundo)" />
      <path
        d="M8 98 C9 79 20 72 37 69 L59 69 C76 72 87 79 88 98 Z"
        fill={camisa}
        stroke="rgba(8,14,26,.35)"
        strokeWidth="1.5"
      />
      <path
        d="M36 69 Q48 82 60 69"
        fill="none"
        stroke={gola}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M40 56 L40 68 Q48 77 56 68 L56 56 Z" fill="#8e9cb8" />
      <path d="M40 61 Q48 68 56 61 L56 65 Q48 72 40 65 Z" fill="rgba(20,30,52,.28)" />
      <ellipse cx="48" cy="41" rx="17.500" ry="21" fill="#a6b2ca" />
      <ellipse cx="30.500" cy="43" rx="3" ry="5" fill="#a6b2ca" />
      <ellipse cx="65.500" cy="43" rx="3" ry="5" fill="#a6b2ca" />
      <path
        d="M30 40 Q28 17 48 16.500 Q68 17 66 40 Q64 29 56 27 Q46 30 37 28 Q32 31 30 40 Z"
        fill="#57678a"
      />
    </svg>
  );
}
const comFotos = new WeakMap<object, boolean>();

/** O pacote tem fotos de verdade? Aí ninguém ganha rosto desenhado. */
const pacoteComFotos = (jogo: Jogo) => {
  const p = jogo.pacote as object & { clubesReais?: { jogadores?: { foto?: string }[] }[] };
  if (!comFotos.has(p))
    comFotos.set(p, !!p.clubesReais?.some((c) => c.jogadores?.some((j) => j.foto)));
  return comFotos.get(p)!;
};

/** Foto real do jogador (quando o pacote tem) ou o retrato padrão com a camisa do clube; no mundo inventado, um rosto desenhado sem exageros. */
export const FotoJogador = memo(function FotoJogador({
  jogo,
  j,
  tamanho = 48,
}: {
  jogo: Jogo;
  j: Jogador;
  tamanho?: number;
}) {
  const url = urlFoto(j.foto);
  const [falhou, setFalhou] = useState(false);
  // sem arquivo (pacote incompleto): retrato padrão
  if (url && !falhou) {
    return (
      <img
        className="foto"
        src={url}
        alt=""
        width={tamanho}
        height={tamanho}
        loading="lazy"
        decoding="async"
        draggable={false}
        onError={() => setFalhou(true)}
      />
    );
  }
  const clube = j.clubeId ? jogo.estado.clubes[j.clubeId] : null;
  if (j.semFoto || url || pacoteComFotos(jogo)) {
    return <RetratoPadrao tamanho={tamanho} cores={clube?.cores} />;
  }
  return (
    <Rosto
      semente={j.id + j.nome}
      idade={jogo.idade(j) + 5}
      roupa={clube?.cores[0] ?? '#4a5568'}
      tamanho={tamanho}
      zoeira={0}
    />
  );
});

/** Abertura do jogo: o círculo do campo se desenha, o emblema aparece e o nome entra. Dois segundos, sem som, e qualquer toque pula. */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Emblema, Logotipo } from './logo';
import { prefs } from './preferencias';

// uma vez por execução do jogo
let jaFoi = false;

export function Abertura() {
  const [fase, setFase] = useState<'dentro' | 'saindo' | 'fora'>(() =>
    jaFoi || !prefs().animacoes || matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'fora'
      : 'dentro',
  );
  useEffect(() => {
    jaFoi = true;
  }, []);

  useEffect(() => {
    if (fase === 'fora') return;
    const sair = () => setFase((f) => (f === 'dentro' ? 'saindo' : f));
    const t = setTimeout(
      fase === 'dentro' ? sair : () => setFase('fora'),
      fase === 'dentro' ? 2100 : 480,
    );
    window.addEventListener('pointerdown', sair);
    window.addEventListener('keydown', sair);
    return () => {
      clearTimeout(t);
      window.removeEventListener('pointerdown', sair);
      window.removeEventListener('keydown', sair);
    };
  }, [fase]);
  if (fase === 'fora') return null;

  return createPortal(
    <div className={`abertura ${fase}`} role="presentation">
      <svg viewBox="0 0 1000 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path className="ab-linha" pathLength={1} d="M500 -10V650" />
        <circle className="ab-circulo" pathLength={1} cx="500" cy="320" r="170" />
      </svg>
      <div className="ab-emblema">
        <Emblema tamanho={210} />
      </div>
      <div className="ab-nome">
        <Logotipo tamanho={400} />
      </div>
    </div>,
    document.body,
  );
}

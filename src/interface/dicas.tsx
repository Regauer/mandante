/** Balão do jogo: o que está em `title` aparece ao passar o mouse ou focar, sem a demora e o visual do Windows. Assim a tela fica só com o essencial. */
import { useEffect, useRef, useState } from 'react';

export function Dicas() {
  const [d, setD] = useState<{ texto: string; x: number; y: number; baixo: boolean } | null>(null);
  const dono = useRef<{ el: HTMLElement; texto: string } | null>(null);

  useEffect(() => {
    let espera = 0;
    const solta = () => {
      clearTimeout(espera);
      const o = dono.current;
      if (o) {
        if (!o.el.hasAttribute('title')) o.el.setAttribute('title', o.texto);
        dono.current = null;
      }
      setD(null);
    };
    const pega = (e: Event) => {
      const el = (e.target as Element | null)?.closest?.('[title]') as HTMLElement | null;
      if (dono.current && dono.current.el.contains(e.target as Node) && !el) return;
      if (!el || (dono.current && el === dono.current.el)) {
        if (!el) solta();
        return;
      }
      solta();
      const texto = el.getAttribute('title') ?? '';
      if (!texto || el instanceof SVGElement) return;
      // o balão do Windows não aparece junto
      el.removeAttribute('title');
      dono.current = { el, texto };
      espera = window.setTimeout(
        () => {
          if (!el.isConnected) {
            dono.current = null;
            return;
          }
          const r = el.getBoundingClientRect(),
            baixo = r.top < 110;
          setD({
            texto,
            x: Math.min(innerWidth - 170, Math.max(170, r.left + r.width / 2)),
            y: baixo ? r.bottom + 9 : r.top - 9,
            baixo,
          });
        },
        e.type === 'focusin' ? 0 : 220,
      );
    };
    const foco = (e: Event) => {
      if ((e.target as Element).matches?.(':focus-visible')) pega(e);
    };
    // a tela mudou: o balão não fica para trás
    const vigia = window.setInterval(() => {
      if (dono.current && !dono.current.el.isConnected) solta();
    }, 300);
    addEventListener('pointerover', pega);
    addEventListener('focusin', foco);
    addEventListener('focusout', solta);
    addEventListener('pointerdown', solta);
    addEventListener('scroll', solta, true);
    addEventListener('keydown', solta);
    return () => {
      solta();
      clearInterval(vigia);
      removeEventListener('pointerover', pega);
      removeEventListener('focusin', foco);
      removeEventListener('focusout', solta);
      removeEventListener('pointerdown', solta);
      removeEventListener('scroll', solta, true);
      removeEventListener('keydown', solta);
    };
  }, []);

  return d ? (
    <div
      className={`dica-balao${d.baixo ? ' baixo' : ''}`}
      role="tooltip"
      style={{ left: d.x, top: d.y }}
    >
      {d.texto}
    </div>
  ) : null;
}

/** Interrogação que guarda a explicação. */
export const Ajuda = ({ children }: { children: string }) => (
  <button type="button" className="ajuda" title={children} aria-label={children}>
    ?
  </button>
);

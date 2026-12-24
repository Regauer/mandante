/** Arrastar com o ponteiro. A página rola sozinha quando ele chega perto da borda de cima ou de baixo. */
import { useCallback, useEffect, useRef, useState } from 'react';

const BORDA = 130,
  PASSO = 26;

export function usePuxar<T>(aoSoltar: (item: T, p: { x: number; y: number }) => void) {
  const [puxando, setPuxando] = useState<{ item: T; x: number; y: number } | null>(null);

  const soltar = useRef(aoSoltar);
  const limpar = useRef<(() => void) | null>(null);
  const moveu = useRef(false);
  soltar.current = aoSoltar;
  useEffect(() => () => limpar.current?.(), []);

  const comecar = useCallback((item: T, e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const area =
      (e.currentTarget as HTMLElement).closest('.conteudo') ?? document.scrollingElement!;
    let x = x0,
      y = y0,
      quadro = 0;
    moveu.current = false;
    const rolar = () => {
      const r = area.getBoundingClientRect();
      const cima = Math.max(0, r.top);
      const baixo = Math.min(innerHeight, r.bottom);
      const v = y < cima + BORDA ? -(cima + BORDA - y) : y > baixo - BORDA ? y - baixo + BORDA : 0;
      if (v) area.scrollTop += Math.sign(v) * Math.max(2, Math.min(1, Math.abs(v) / BORDA) * PASSO);
      quadro = requestAnimationFrame(rolar);
    };
    const mover = (m: PointerEvent) => {
      x = m.clientX;
      y = m.clientY;
      if (!moveu.current && Math.hypot(x - x0, y - y0) > 6) {
        moveu.current = true;
        document.body.classList.add('puxando');
        quadro = requestAnimationFrame(rolar);
      }
      if (moveu.current) {
        m.preventDefault();
        setPuxando({ item, x, y });
      }
    };
    const fim = () => {
      cancelAnimationFrame(quadro);
      document.body.classList.remove('puxando');
      removeEventListener('pointermove', mover);
      removeEventListener('pointerup', largar);
      removeEventListener('pointercancel', fim);
      removeEventListener('keydown', tecla, true);
      limpar.current = null;
      setPuxando(null);
    };
    const largar = () => {
      const foi = moveu.current;
      fim();
      if (foi) soltar.current(item, { x, y });
    };
    const tecla = (k: KeyboardEvent) => {
      if (k.key === 'Escape') {
        k.stopPropagation();
        fim();
      }
    };
    limpar.current?.();
    limpar.current = fim;
    addEventListener('pointermove', mover, { passive: false });
    addEventListener('pointerup', largar);
    addEventListener('pointercancel', fim);
    addEventListener('keydown', tecla, true);
  }, []);

  /** O clique que vem logo depois de arrastar não conta. */
  const foiArrasto = () => {
    const m = moveu.current;
    moveu.current = false;
    return m;
  };
  return { puxando, comecar, foiArrasto };
}

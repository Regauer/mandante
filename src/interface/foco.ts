/** Teclado nas janelas: com uma janela na frente, Tab, Enter e espaço ficam dentro dela. */
const JANELAS = '.veu, .conversa-fundo, .momento, .jogo-vivo, .entrada', FOCAVEL = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), summary, a[href], [tabindex="0"]';

/** A janela da frente, se houver. A ficha lateral também conta para o atalho de avançar o dia. */
const daFrente = () => [...document.querySelectorAll<HTMLElement>(JANELAS)].at(-1) ?? null;
export const janelaAberta = () => !!daFrente() || !!document.querySelector('.gaveta');

export function prenderFoco(): () => void {
  const tecla = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' && e.key !== 'Enter' && e.key !== ' ') return;
    const j = daFrente(); if (!j || j.classList.contains('jogo-vivo')) return;
    const l = [...j.querySelectorAll<HTMLElement>(FOCAVEL)].filter((x) => x.getClientRects().length > 0); if (!l.length) return;
    const onde = document.activeElement as HTMLElement | null, dentro = !!onde && j.contains(onde);
    if (e.key !== 'Tab') { if (!dentro && onde && onde !== document.body) { e.preventDefault(); e.stopPropagation(); l[0].focus(); } return; }
    if (!dentro) { e.preventDefault(); (j.querySelector<HTMLElement>('input[type="text"]:not(:disabled)') ?? l[0]).focus(); return; }
    if (e.shiftKey ? onde === l[0] : onde === l.at(-1)) { e.preventDefault(); (e.shiftKey ? l.at(-1)! : l[0]).focus(); }
  };
  window.addEventListener('keydown', tecla, true); return () => window.removeEventListener('keydown', tecla, true);
}

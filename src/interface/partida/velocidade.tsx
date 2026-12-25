/** Velocidade da partida: arrasta de 1x a 5x. O relógio e os jogadores aceleram juntos. */
export const VELOCIDADE_MAXIMA = 5;
const PASSOS = Array.from({ length: VELOCIDADE_MAXIMA }, (_, i) => i + 1);

export function Velocidade({ valor, aoMudar }: { valor: number; aoMudar: (v: number) => void }) {
  return (
    <div className="veloc" title="Arraste, ou use as teclas 1 a 5">
      <input type="range" min={1} max={VELOCIDADE_MAXIMA} step={1} value={valor} aria-label="Velocidade da partida" aria-valuetext={`${valor}x`} style={{ '--cheio': `${((valor - 1) / (VELOCIDADE_MAXIMA - 1)) * 100}%` } as React.CSSProperties} onChange={(e) => aoMudar(Number(e.target.value))} onPointerUp={(e) => e.currentTarget.blur()} />
      <div className="veloc-marcas">{PASSOS.map((v) => <button key={v} type="button" tabIndex={-1} className={v === valor ? 'on' : ''} onClick={() => aoMudar(v)}>{v}x</button>)}</div>
    </div>
  );
}

/** Escolha das características do técnico: até duas, cada uma com um lado bom e um ruim. */
import { MAXIMO_DE_TRACOS, TRACOS } from '../aplicacao/tracos-tecnico';
import { toque } from './sons';

export function EscolhaDeTracos({ tracos, mudar }: { tracos: string[]; mudar: (t: string[]) => void }) {
  return (
    <div className="tt-lista" role="group" aria-label="Características do técnico">{TRACOS.map((t) => { const tem = tracos.includes(t.id), cheio = !tem && tracos.length >= MAXIMO_DE_TRACOS; return (
      <button key={t.id} aria-pressed={tem} title={t.frase} onClick={() => { toque('soltar'); mudar(tem ? tracos.filter((x) => x !== t.id) : cheio ? [...tracos.slice(1), t.id] : [...tracos, t.id]); }}>
        <strong>{t.nome}</strong><span className="tt-bom">{t.bom}</span><span className="tt-ruim">{t.ruim}</span>
      </button>); })}</div>
  );
}

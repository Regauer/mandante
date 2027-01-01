/** Técnicos de verdade para jogar como eles. Só existe no pacote real: no mundo inventado a lista vem vazia e nada disto aparece. */
import { useState } from 'react';
import type { AparenciaTecnico } from '../nucleo/entidades/tipos';
import type { TecnicoReal } from '../nucleo/gerador/pacote';
import { urlFoto } from './foto';
import { toque } from './sons';

const LISTAS = import.meta.glob('../../dados/universos/*/tecnicos.json', { eager: true, import: 'default' }) as Record<string, TecnicoReal[]>;
export const TECNICOS_REAIS: TecnicoReal[] = Object.values(LISTAS).flat();
const ABAS: [string, string, (t: TecnicoReal) => boolean][] = [['brasil', 'No Brasil hoje', (t) => !!t.noBrasil], ['famosos', 'Famosos', (t) => !t.noBrasil && !t.lenda], ['lendas', 'Lendas', (t) => !!t.lenda]];
/** Linhas sempre cheias. */
const colunas = (n: number) => [5, 4, 6, 7].find((c) => n % c === 0) ?? 5;

export function ListaDeTecnicos({ escolhido, escolher }: { escolhido: string | null; escolher: (t: TecnicoReal | null) => void }) {
  const [aba, setAba] = useState('brasil'), l = TECNICOS_REAIS.filter(ABAS.find(([id]) => id === aba)![2]);
  return (
    <div className="tre">
      <div className="tre-abas" role="tablist">{ABAS.map(([id, nome]) => <button key={id} role="tab" aria-selected={id === aba} onClick={() => { toque('soltar'); setAba(id); }}>{nome}</button>)}</div>
      <div className="tre-lista" role="radiogroup" aria-label="Técnicos" style={{ gridTemplateColumns: `repeat(${colunas(l.length)}, minmax(0, 1fr))` }}>{l.map((t) => (
        <button key={t.id} role="radio" aria-checked={t.id === escolhido} title={t.frase} onClick={() => { toque('aplicar'); escolher(t.id === escolhido ? null : t); }}>
          {t.foto ? <img className="tre-foto" src={urlFoto(t.foto)!} alt="" loading="lazy" decoding="async" /> : <span className="tre-foto sem" aria-hidden="true" />}
          <span className="tre-nome">{t.escudo && <img src={urlFoto(t.escudo)!} alt="" />}<strong>{t.nome}</strong></span>
        </button>))}</div>
    </div>
  );
}
/** A aparência que acompanha a foto: idade e país dele, com o desenho de reserva para quando a foto não carregar. */
export const aparenciaDe = (t: TecnicoReal, a: AparenciaTecnico, ano: number): AparenciaTecnico => ({ ...a, foto: t.foto, idade: Math.min(85, Math.max(30, ano - t.nasceu)), pais: t.pais, bordao: '', expressao: 'calmo', chapeu: 'nenhum', marca: 'nenhuma', fundo: undefined });


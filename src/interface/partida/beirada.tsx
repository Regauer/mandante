/** O técnico à beira do campo: a expressão e o que ele faz mudam com o placar e com o relógio. */
import { useEffect, useRef, useState } from 'react';
import type { Jogo } from '../../aplicacao/jogo';
import type { Expressao } from '../../nucleo/entidades/tipos';
import { maniaDe, RetratoTecnico, tecnicoDe } from '../tecnico';

type Momento = 'calmo' | 'tenso' | 'gol' | 'sofre';
export function Beirada({ jogo, cores, saldo, minuto, gol }: { jogo: Jogo; cores: string[]; saldo: number; minuto: number; gol: 'meu' | 'deles' | null }) {
  const a = tecnicoDe(jogo.estado.gestor), m = maniaDe(a.mania), aperta = minuto >= 75 && Math.abs(saldo) <= 1, [fala, setFala] = useState<string | null>(null), usadas = useRef<Partial<Record<Momento, number>>>({}), sorte = useRef(jogo.estado.dia);
  // calma e tensão falam uma vez por jogo; gol, sempre, mas só depois que a placa sai da frente
  const momento: Momento | '' = gol === 'meu' ? 'gol' : gol === 'deles' ? 'sofre' : aperta ? 'tenso' : minuto >= 20 && minuto < 70 ? 'calmo' : '';
  const dizer = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => dizer.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (!momento) return; const n = usadas.current[momento] ?? 0, deGol = momento === 'gol' || momento === 'sofre'; if (!deGol && n) return; usadas.current[momento] = n + 1;
    const l = [...m[momento], ...(momento === 'gol' && a.bordao ? [`“${a.bordao}”`] : [])], frase = l[(sorte.current + n) % l.length]; dizer.current.forEach(clearTimeout); setFala(null);
    dizer.current = [setTimeout(() => setFala(frase), deGol ? 4200 : 200), setTimeout(() => setFala(null), deGol ? 8600 : 4800)];
  }, [momento]); // eslint-disable-line react-hooks/exhaustive-deps
  const ex: Expressao = gol === 'meu' ? 'sorriso' : gol === 'deles' ? 'bravo' : saldo >= 2 ? 'sorriso' : saldo < 0 || aperta ? 'bravo' : a.expressao;
  return <div className={`beirada${gol === 'meu' ? ' pula' : ''}`}><RetratoTecnico a={a} cores={cores} tamanho={62} rosto expressao={ex} />{fala && <span role="status">{fala}</span>}</div>;
}

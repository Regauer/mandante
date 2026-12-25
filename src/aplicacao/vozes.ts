/** O jeito de falar de cada dirigente e de cada empresário. Só o texto muda: valores, paciência e dificuldade são os mesmos para todos. */
import vozes from '../../dados/vozes.json';
import { hashString } from '../nucleo/aleatoriedade/rng';

export type SituacaoClube = keyof (typeof vozes)['clube']['formal'];
const CLUBE = vozes.clube as Record<string, Record<SituacaoClube, string[]>>, AGENTE = vozes.empresario as Record<string, Record<string, string[] | undefined>>;
const trocar = (t: string, x: Record<string, string>) => Object.entries(x).reduce((s, [k, v]) => s.split(`{${k}}`).join(v), t);
const sorteado = (l: string[], chave: string) => l[(hashString(chave) >>> 3) % l.length];

/** Um clube fala sempre do mesmo jeito, e dois clubes seguidos raramente falam igual. */
export const vozDoClube = (clubeId: string) => sorteado(Object.keys(CLUBE), `voz:${clubeId}`);
export const vozDoAgente = (jogadorId: string) => sorteado(Object.keys(AGENTE), `agente:${jogadorId}`);
export function falaDoClube(clubeId: string, s: SituacaoClube, x: Record<string, string>, n = 0): string { const l = CLUBE[vozDoClube(clubeId)][s]; return trocar(l[((hashString(`${clubeId}${x.j ?? ''}${s}`) >>> 3) + n) % l.length], x); }
/** As falas próprias desse empresário para o momento, ou nada: aí valem as comuns, de dados/contrato.json. */
export const falasDoAgente = (jogadorId: string, momento: string): string[] | undefined => AGENTE[vozDoAgente(jogadorId)][momento];
export const oiDoAgente = (jogadorId: string, apelido: string) => trocar(sorteado(falasDoAgente(jogadorId, 'oi') ?? AGENTE.classico.oi!, `oi:${jogadorId}`), { j: apelido });

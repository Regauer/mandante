/**
 * Sons do jogo. As gravações ficam em dados/sons (pasta removível); sem ela valem os sons livres de dados/sons-livres.
 * Para não cansar: cada grupo alterna entre gravações, nunca repete a última e respeita um intervalo mínimo.
 */
import { prefs } from './preferencias';

interface Amostra { arquivo: string; volume: number }
type Lista = { sons: Record<string, Amostra[]> };
const URLS = import.meta.glob('../../dados/{sons,sons-livres}/*.{mp3,wav}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const LISTAS = import.meta.glob('../../dados/{sons,sons-livres}/sons.json', { eager: true, import: 'default' }) as Record<string, Lista>;
const comPasta = (pasta: string) => Object.entries(LISTAS[`../../dados/${pasta}/sons.json`]?.sons ?? {}).map(([g, l]) => [g, l.map((a) => ({ ...a, arquivo: `${pasta}/${a.arquivo}` }))]);
/** Gravações de dados/sons (pasta removível) ou, sem elas, os sons livres sintetizados. */
const LISTA: Record<string, Amostra[]> = Object.fromEntries([...comPasta('sons-livres'), ...comPasta('sons')]);
/** Segundos mínimos entre dois sons do mesmo grupo. */
const INTERVALO: Record<string, number> = { quase: 5, vaia: 45, aviso: 20, confirma: 1.5, chute: 0.12, apito: 1.5 };

let ctx: AudioContext | null = null, saida: GainNode | null = null;
const prontos = new Map<string, Promise<AudioBuffer | null>>();
const ultimo = new Map<string, number>(), quando = new Map<string, number>();
let sorteio = Date.now() % 2147483647; // só variedade de som; não toca no gerador da carreira
const proximo = () => (sorteio = (Math.imul(sorteio, 48271) >>> 0) % 2147483647);

function abrir(): AudioContext | null {
  try {
    if (!ctx) { ctx = new AudioContext(); saida = ctx.createGain(); saida.connect(ctx.destination); }
    if (ctx.state === 'suspended') void ctx.resume();
    saida!.gain.value = prefs().volume / 70;
    return ctx;
  } catch { return null; }
}
function carregar(a: Amostra): Promise<AudioBuffer | null> {
  let p = prontos.get(a.arquivo);
  if (!p) {
    const url = URLS[`../../dados/${a.arquivo}`], c = abrir();
    p = url && c ? fetch(url).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).catch(() => null) : Promise.resolve(null);
    prontos.set(a.arquivo, p);
  }
  return p;
}
function escolher(grupo: string): Amostra | null {
  const l = LISTA[grupo]; if (!l?.length) return null;
  let i = proximo() % l.length; if (l.length > 1 && i === ultimo.get(grupo)) i = (i + 1) % l.length;
  ultimo.set(grupo, i); return l[i];
}

export const prepararSons = (...grupos: string[]) => { for (const g of grupos) for (const a of LISTA[g] ?? []) void carregar(a); };

export interface SomTocando { parar: (s?: number) => void; volume: (v: number, s?: number) => void }
const MUDO: SomTocando = { parar: () => {}, volume: () => {} };

/** Toca uma gravação do grupo. `partida` obedece a “Som da partida”; o resto, a “Sons do jogo”. */
export function tocar(grupo: string, o: { volume?: number; atraso?: number; partida?: boolean; repetir?: boolean; variar?: number; intervalo?: number } = {}): SomTocando {
  const p = prefs(); if (!(o.partida ? p.som : p.sonsMenu) || p.volume === 0) return MUDO;
  const agora = performance.now() / 1000;
  if (agora - (quando.get(grupo) ?? -1e9) < (o.intervalo ?? INTERVALO[grupo] ?? 0)) return MUDO;
  const c = abrir(), a = escolher(grupo); if (!c || !a) return MUDO;
  quando.set(grupo, agora);
  const g = c.createGain(); let alvo = o.volume ?? 1, fonte: AudioBufferSourceNode | null = null, morto = false;
  g.gain.value = o.repetir ? 0 : a.volume * alvo; g.connect(saida!);
  void carregar(a).then((b) => {
    if (!b || morto) return;
    fonte = c.createBufferSource(); fonte.buffer = b; fonte.playbackRate.value = 1 + ((proximo() % 1000) / 500 - 1) * (o.variar ?? 0);
    const t = c.currentTime + (o.atraso ?? 0);
    if (o.repetir) { fonte.loop = true; fonte.loopStart = 0.05; fonte.loopEnd = b.duration - 0.05; g.gain.setTargetAtTime(a.volume * alvo, t, 0.8); }
    else if (b.duration > 3) { g.gain.setValueAtTime(a.volume * alvo, t + b.duration - 1.6); g.gain.linearRampToValueAtTime(0, t + b.duration); } // termina sumindo, sem corte seco
    fonte.connect(g); fonte.start(t, o.repetir ? proximo() % Math.max(1, Math.floor(b.duration)) : 0);
    fonte.onended = () => g.disconnect();
  });
  return {
    volume: (v, s = 0.5) => { if (v === alvo) return; alvo = v; g.gain.setTargetAtTime(a.volume * v, c.currentTime, s); },
    parar: (s = 0.5) => { morto = true; g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, s / 3); try { fonte?.stop(c.currentTime + s); } catch { /* já parou */ } },
  };
}


/** Mexer na tela é silencioso. Só o que vale de verdade (aplicar uma mudança no time) ganha uma nota curta e macia. */
export function toque(tipo: 'pegar' | 'soltar' | 'aplicar' | 'abrir') { if (tipo === 'aplicar') tocar('toque', { intervalo: 0.15 }); }

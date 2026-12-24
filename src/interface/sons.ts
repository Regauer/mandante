/**
 * Sons do jogo. As gravações ficam em dados/sons (pasta removível); sem ela valem os sons livres de dados/sons-livres.
 * Para não cansar: cada grupo alterna entre gravações, nunca repete a última e respeita um intervalo mínimo.
 */
import { prefs } from './preferencias';

interface Amostra {
  arquivo: string;
  volume: number;
}
type Lista = { sons: Record<string, Amostra[]> };

const URLS = import.meta.glob('../../dados/{sons,sons-livres}/*.{mp3,wav}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
const LISTAS = import.meta.glob('../../dados/{sons,sons-livres}/sons.json', {
  eager: true,
  import: 'default',
}) as Record<string, Lista>;

const comPasta = (pasta: string) =>
  Object.entries(LISTAS[`../../dados/${pasta}/sons.json`]?.sons ?? {}).map(([g, l]) => [
    g,
    l.map((a) => ({ ...a, arquivo: `${pasta}/${a.arquivo}` })),
  ]);

/** Gravações de dados/sons (pasta removível) ou, sem elas, os sons livres sintetizados. */
const LISTA: Record<string, Amostra[]> = Object.fromEntries([
  ...comPasta('sons-livres'),
  ...comPasta('sons'),
]);

/** Segundos mínimos entre dois sons do mesmo grupo. */
const INTERVALO: Record<string, number> = {
  quase: 5,
  vaia: 45,
  aviso: 20,
  confirma: 1.5,
  chute: 0.12,
  apito: 1.5,
};

let ctx: AudioContext | null = null,
  saida: GainNode | null = null;
const prontos = new Map<string, Promise<AudioBuffer | null>>();

const ultimo = new Map<string, number>();
const quando = new Map<string, number>();

// só variedade de som; não toca no gerador da carreira
let sorteio = Date.now() % 2147483647;
const proximo = () => (sorteio = (Math.imul(sorteio, 48271) >>> 0) % 2147483647);

function abrir(): AudioContext | null {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      saida = ctx.createGain();
      saida.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    saida!.gain.value = prefs().volume / 70;
    return ctx;
  } catch {
    return null;
  }
}

function carregar(a: Amostra): Promise<AudioBuffer | null> {
  let p = prontos.get(a.arquivo);

  if (!p) {
    const url = URLS[`../../dados/${a.arquivo}`],
      c = abrir();
    p =
      url && c
        ? fetch(url)
            .then((r) => r.arrayBuffer())
            .then((b) => c.decodeAudioData(b))
            .catch(() => null)
        : Promise.resolve(null);
    prontos.set(a.arquivo, p);
  }
  return p;
}

function escolher(grupo: string): Amostra | null {
  const l = LISTA[grupo];
  if (!l?.length) return null;
  let i = proximo() % l.length;
  if (l.length > 1 && i === ultimo.get(grupo)) i = (i + 1) % l.length;
  ultimo.set(grupo, i);
  return l[i];
}

export const prepararSons = (...grupos: string[]) => {
  for (const g of grupos) {
    for (const a of LISTA[g] ?? []) {
      void carregar(a);
    }
  }
};

export interface SomTocando {
  parar: (s?: number) => void;
  volume: (v: number, s?: number) => void;
}
const MUDO: SomTocando = { parar: () => {}, volume: () => {} };

/** Toca uma gravação do grupo. `partida` obedece a “Som da partida”; o resto, a “Sons do jogo”. */
export function tocar(
  grupo: string,
  o: {
    volume?: number;
    atraso?: number;
    partida?: boolean;
    repetir?: boolean;
    variar?: number;
    intervalo?: number;
  } = {},
): SomTocando {
  const p = prefs();
  if (!(o.partida ? p.som : p.sonsMenu) || p.volume === 0) return MUDO;
  const agora = performance.now() / 1000;
  if (agora - (quando.get(grupo) ?? -1e9) < (o.intervalo ?? INTERVALO[grupo] ?? 0)) return MUDO;
  const c = abrir(),
    a = escolher(grupo);
  if (!c || !a) return MUDO;
  quando.set(grupo, agora);
  const g = c.createGain();

  let alvo = o.volume ?? 1;
  let fonte: AudioBufferSourceNode | null = null;
  let morto = false;
  g.gain.value = o.repetir ? 0 : a.volume * alvo;
  g.connect(saida!);

  void carregar(a).then((b) => {
    if (!b || morto) return;
    fonte = c.createBufferSource();
    fonte.buffer = b;
    fonte.playbackRate.value = 1 + ((proximo() % 1000) / 500 - 1) * (o.variar ?? 0);
    const t = c.currentTime + (o.atraso ?? 0);
    // termina sumindo, sem corte seco
    if (o.repetir) {
      fonte.loop = true;
      fonte.loopStart = 0.05;
      fonte.loopEnd = b.duration - 0.05;
      g.gain.setTargetAtTime(a.volume * alvo, t, 0.8);
    } else if (b.duration > 3) {
      g.gain.setValueAtTime(a.volume * alvo, t + b.duration - 1.6);
      g.gain.linearRampToValueAtTime(0, t + b.duration);
    }
    fonte.connect(g);
    fonte.start(t, o.repetir ? proximo() % Math.max(1, Math.floor(b.duration)) : 0);
    fonte.onended = () => g.disconnect();
  });

  return {
    volume: (v, s = 0.5) => {
      if (v === alvo) return;
      alvo = v;
      g.gain.setTargetAtTime(a.volume * v, c.currentTime, s);
    },
    parar: (s = 0.5) => {
      morto = true;
      g.gain.cancelScheduledValues(c.currentTime);
      g.gain.setTargetAtTime(0, c.currentTime, s / 3);
      try {
        fonte?.stop(c.currentTime + s);
      } catch {
        /* já parou */
      }
    },
  };
}

/**
 * Toques curtos e graves para quem mexe na tela, feitos na hora: bola tocando a grama ao pegar e soltar um jogador, prancheta ao aplicar.
 * Ficam bem abaixo do volume geral, para não brigar com a música de quem joga ouvindo alguma coisa.
 */
const TOQUES = {
  pegar: [{ de: 150, para: 95, dura: 0.05, forca: 0.1, sopro: 0 }],
  soltar: [{ de: 120, para: 58, dura: 0.09, forca: 0.2, sopro: 0.05 }],
  aplicar: [
    { de: 190, para: 150, dura: 0.06, forca: 0.12, sopro: 0.02 },
    { de: 250, para: 205, dura: 0.08, forca: 0.12, sopro: 0.02 },
  ],
  abrir: [{ de: 90, para: 80, dura: 0.05, forca: 0.02, sopro: 0.045 }],
};
let ruido: AudioBuffer | null = null;

export function toque(tipo: keyof typeof TOQUES) {
  const p = prefs();
  if (!p.sonsMenu || p.volume === 0) return;
  const c = abrir();
  if (!c) return;

  if (!ruido) {
    ruido = c.createBuffer(1, Math.round(c.sampleRate * 0.12), c.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (proximo() % 2000) / 1000 - 1;
    }
  }

  TOQUES[tipo].forEach((n, i) => {
    const t = c.currentTime + i * 0.085;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(n.de, t);
    o.frequency.exponentialRampToValueAtTime(n.para, t + n.dura);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(n.forca, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + n.dura + 0.05);
    o.connect(g).connect(saida!);
    o.start(t);
    o.stop(t + n.dura + 0.07);
    if (n.sopro) {
      const s = c.createBufferSource();
      const f = c.createBiquadFilter();
      const h = c.createGain();
      s.buffer = ruido;
      f.type = 'bandpass';
      f.frequency.value = 1500;
      f.Q.value = 0.7;
      h.gain.setValueAtTime(n.sopro, t);
      h.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      s.connect(f).connect(h).connect(saida!);
      s.start(t);
      s.stop(t + 0.11);
    }
  });
}

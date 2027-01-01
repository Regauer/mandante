/** O estádio durante a partida: torcida do mandante de fundo, reações, apito e bola, com gravações reais. */
import { prepararSons, tocar, type SomTocando } from '../sons';
import type { Som } from './cena';

export class SomPartida {
  private fundo: SomTocando | null = null;
  private reacao: SomTocando | null = null;
  private peito: SomTocando | null = null;
  private canto: SomTocando | null = null;
  /** `cheio`: estádio grande; senão, arquibancada de jogo pequeno. */
  constructor(private cheio: boolean) { prepararSons('chute', 'trave', 'rede', 'coracao', 'apito', 'apitoLongo', 'quase', cheio ? 'gol' : 'golPequeno', 'golFora'); }

  /** `tensao` de 0 a 1: aperta o fim do jogo, a torcida sobe junto e o coração bate. */
  ambiente(ligado: boolean, perigo: number, tensao = 0) {
    if (!ligado) { this.fundo?.parar(1); this.fundo = null; this.peito?.parar(0.6); this.peito = null; this.canto?.parar(0.6); this.canto = null; return; }
    if (tensao > 0.62) { this.peito ??= tocar('coracao', { partida: true, repetir: true, volume: 0.2 }); this.peito.volume(Math.round((tensao - 0.5) * 20) / 10, 0.7); } else if (this.peito && tensao < 0.5) { this.peito.parar(1.2); this.peito = null; }
    this.fundo ??= tocar(this.cheio ? 'torcidaGrande' : 'torcidaPequena', { partida: true, repetir: true, volume: 0.35 });
    this.fundo.volume(Math.round((0.35 + perigo * 0.5 + tensao * 0.25) * 10) / 10, 0.9);
  }
  /** A arquibancada puxa alguma coisa: bateria, palmas, olé ou assobio. */
  puxar(q: 'bateria' | 'palmasRitmo' | 'ole' | 'assobio') { this.canto = tocar(q, { partida: true, volume: this.cheio ? 1 : 0.6, intervalo: q === 'ole' ? 2.4 : 12 }); }
  momento(q: 'impacto' | 'subida' | 'rufo') { tocar(q, { partida: true, volume: 0.8 }); }
  /** `mandante`: o lance é do time da casa (é a torcida dele que reage mais alto). */
  tocar(s: Som, mandante: boolean) {
    const p = { partida: true } as const;
    if (s === 'chute') tocar('chute', { ...p, volume: 0.9, variar: 0.08 });
    else if (s === 'passe') tocar('chute', { ...p, volume: 0.1, variar: 0.15, intervalo: 1.6 });
    else if (s === 'apito') tocar('apito', p);
    else if (s === 'apitoInicio') tocar('apitoLongo', p);
    else if (s === 'apitoIntervalo') tocar('apitoDuplo', p);
    else if (s === 'apitoFinal') tocar('apitoFinal', p);
    else if (s === 'gol') { tocar('rede', { ...p, volume: 0.9 }); this.canto?.parar(0.3); this.reacao?.parar(0.4); this.reacao = tocar(mandante ? (this.cheio ? 'gol' : 'golPequeno') : 'golFora', { ...p, volume: mandante ? 1 : 0.7 }); }
    else if (s === 'trave') { tocar('trave', p); this.reacao = tocar('quase', { ...p, volume: mandante ? 1 : 0.5 }); }
    else if (mandante) this.reacao = tocar('quase', { ...p, volume: 0.75 });
  }
  reclamar() { tocar('vaia', { partida: true, volume: 0.7 }); }
  fim(resultado: number) { this.ambiente(false, 0); if (resultado > 0) tocar('aplauso', { partida: true, atraso: 1.6 }); else if (resultado < 0) tocar('vaia', { partida: true, atraso: 1.6, volume: 0.6 }); }
  fechar() { this.fundo?.parar(0.8); this.peito?.parar(0.4); this.canto?.parar(0.4); this.reacao?.parar(0.8); this.fundo = null; }
}


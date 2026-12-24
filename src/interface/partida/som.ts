/** O estádio durante a partida: torcida do mandante de fundo, reações, apito e bola, com gravações reais. */
import { prepararSons, tocar, type SomTocando } from '../sons';
import type { Som } from './cena';

export class SomPartida {
  private fundo: SomTocando | null = null;
  private reacao: SomTocando | null = null;

  /** `cheio`: estádio grande; senão, arquibancada de jogo pequeno. */
  constructor(private cheio: boolean) {
    prepararSons('chute', 'apito', 'apitoLongo', 'quase', cheio ? 'gol' : 'golPequeno', 'golFora');
  }

  ambiente(ligado: boolean, perigo: number) {
    if (!ligado) {
      this.fundo?.parar(1);
      this.fundo = null;
      return;
    }
    this.fundo ??= tocar(this.cheio ? 'torcidaGrande' : 'torcidaPequena', {
      partida: true,
      repetir: true,
      volume: 0.35,
    });
    this.fundo.volume(Math.round((0.35 + perigo * 0.5) * 10) / 10, 0.9);
  }

  /** `mandante`: o lance é do time da casa (é a torcida dele que reage mais alto). */
  tocar(s: Som, mandante: boolean) {
    const p = { partida: true } as const;
    if (s === 'chute') {
      tocar('chute', { ...p, volume: 0.9, variar: 0.08 });
    } else if (s === 'passe') {
      tocar('chute', { ...p, volume: 0.1, variar: 0.15, intervalo: 1.6 });
    } else if (s === 'apito') {
      tocar('apito', p);
    } else if (s === 'apitoInicio') {
      tocar('apitoLongo', p);
    } else if (s === 'apitoIntervalo') {
      tocar('apitoDuplo', p);
    } else if (s === 'apitoFinal') {
      tocar('apitoFinal', p);
    } else if (s === 'gol') {
      this.reacao?.parar(0.4);
      this.reacao = tocar(mandante ? (this.cheio ? 'gol' : 'golPequeno') : 'golFora', {
        ...p,
        volume: mandante ? 1 : 0.7,
      });
    } else if (mandante) {
      this.reacao = tocar('quase', { ...p, volume: s === 'trave' ? 1 : 0.75 });
    }
  }

  reclamar() {
    tocar('vaia', { partida: true, volume: 0.7 });
  }

  fim(resultado: number) {
    this.ambiente(false, 0);
    if (resultado > 0) {
      tocar('aplauso', { partida: true, atraso: 1.6 });
    } else if (resultado < 0) tocar('vaia', { partida: true, atraso: 1.6, volume: 0.6 });
  }

  fechar() {
    this.fundo?.parar(0.8);
    this.reacao?.parar(0.8);
    this.fundo = null;
  }
}

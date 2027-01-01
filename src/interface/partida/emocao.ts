/** A temperatura do jogo: quanto a situação aperta o peito, o que a torcida faz e a manchete de cada gol. Só som e imagem: nada aqui muda a partida. */
import type { EventoPartida } from '../../nucleo/entidades/tipos';

export interface Situacao { minuto: number; placar: [number, number]; vantagem?: [number, number]; meu: 0 | 1 | null; decisivo: boolean; perigo: number }
const limitar = (v: number) => Math.max(0, Math.min(1, v)), sobe = (a: number, b: number, v: number) => limitar((v - a) / (b - a));

/** 0 = passeio, 1 = coração na boca. Cresce no fim, com placar apertado, em mata-mata e quando a bola ronda o gol. */
export function tensao(s: Situacao): number {
  const l = s.meu ?? 0, v = s.vantagem ?? [0, 0], saldo = s.placar[l] + v[l] - s.placar[1 - l] - v[1 - l], aperto = Math.abs(saldo) === 0 ? 1 : Math.abs(saldo) === 1 ? 0.85 : Math.abs(saldo) === 2 ? 0.3 : 0;
  const hora = 0.15 + 0.6 * sobe(60, 92, s.minuto) + (s.minuto >= 88 ? 0.15 : 0), precisa = s.decisivo && saldo <= 0 ? 0.18 : saldo === -1 ? 0.08 : 0;
  return limitar(aperto * (hora + precisa + 0.35 * s.perigo) * (s.decisivo ? 1.12 : 1));
}

/** O que gritar na tela quando sai um gol. */
export function manchete(e: EventoPartida, antes: [number, number], minuto: number, meu: 0 | 1 | null, decisivo: boolean, mais: { /** O time que marcou já esteve atrás neste jogo. */ atras?: boolean; /** Reserva que entrou: minuto. */ entrou?: number; /** A tabela apareceu mesmo em campo. */ tabelou?: boolean; /** Para variar as frases. */ n?: number } = {}): { titulo: string; forte: boolean } {
  const l = e.lado, eu = antes[l] + 1, eles = antes[1 - l], tarde = minuto >= 88, bom = meu === null || l === meu;
  if (!bom) return { titulo: tarde && eu - eles === 1 ? 'Nos acréscimos do sofrimento' : eu === eles ? 'Empataram' : 'Gol deles', forte: false };
  if (tarde && eu - eles === 1) return { titulo: decisivo ? 'É PARA A HISTÓRIA!' : 'NO ÚLTIMO SUSPIRO!', forte: true };
  if (tarde && eu === eles) return { titulo: 'EMPATE NO FIM!', forte: true };
  if (eu === eles) return { titulo: 'EMPATOU!', forte: false };
  if (eu - eles === 1 && eles > 0) return mais.atras ? { titulo: 'VIROU!', forte: true } : { titulo: 'NA FRENTE DE NOVO!', forte: false };
  if (mais.entrou !== undefined && meu !== null) return { titulo: 'ENTROU E RESOLVEU!', forte: true };
  const F: Partial<Record<NonNullable<EventoPartida['final']>, string>> = { tabela: mais.tabelou === false ? 'DE PÉ EM PÉ!' : 'QUE TABELA!', '2x1': 'DOIS CONTRA UM!', rolada: ['SÓ EMPURROU!', 'DE BANDEJA!', 'NA MEDIDA!', 'PRESENTE!', 'QUE PASSE!'][(mais.n ?? 0) % 5], drible: 'DEIXOU O GOLEIRO NO CHÃO!', cavadinha: 'DE CAVADINHA!' };
  if (e.final && F[e.final]) return { titulo: F[e.final]!, forte: e.final !== 'rolada' };
  const longe = (l === 0 ? 11 - e.x : e.x) >= 3; if (longe) return { titulo: 'GOLAÇO!', forte: true };
  return { titulo: eu - eles >= 4 ? 'É GOLEADA!' : eu - eles === 3 ? 'TÁ FÁCIL!' : 'GOOOOL!', forte: eu - eles >= 4 };
}

/** O que a arquibancada puxa agora: bateria, palmas, olé ou assobio. `sorte` vem de fora, de 0 a 1. */
export function puxaTorcida(s: Situacao, posseDeCasa: boolean, sorte: number): 'bateria' | 'palmasRitmo' | 'ole' | 'assobio' | null {
  const saldo = s.placar[0] - s.placar[1];
  if (saldo >= 2 && s.minuto >= 65 && posseDeCasa) return sorte < 0.75 ? 'ole' : 'bateria';
  if (saldo === 1 && s.minuto >= 86) return posseDeCasa ? 'palmasRitmo' : 'assobio';
  if (saldo < 0 && s.minuto >= 70) return sorte < 0.45 ? 'palmasRitmo' : sorte < 0.6 ? 'bateria' : null;
  return sorte < 0.5 ? 'bateria' : sorte < 0.75 ? 'palmasRitmo' : null;
}

/** O que este gol muda, numa linha: a vaga, a tabela ou a conta do artilheiro. */
export function valeOque(x: { lado: 0 | 1; depois: [number, number]; vantagem?: [number, number]; mataMata: boolean; golsNoAno: number; autor?: string; posicao?: [antes: number, agora: number] }): string | null {
  const v = x.vantagem ?? [0, 0], saldo = x.depois[x.lado] + v[x.lado] - x.depois[1 - x.lado] - v[1 - x.lado];
  if (x.mataMata || x.vantagem) return saldo > 0 ? (saldo === 1 ? 'Classificando!' : `Classificando, com ${saldo} de folga`) : saldo === 0 ? 'Assim vai para os pênaltis' : `Falta${saldo < -1 ? 'm' : ''} ${-saldo} para levar aos pênaltis`;
  if (x.posicao && x.posicao[1] < x.posicao[0]) return `Subindo para ${x.posicao[1]}º`;
  return x.autor && x.golsNoAno >= 5 && x.golsNoAno % 5 === 0 ? `${x.golsNoAno}º gol no ano` : null;
}

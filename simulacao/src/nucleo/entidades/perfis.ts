/**
 * Quanto cada atributo que NÃO pesa no GER da posição costuma ficar abaixo do GER (escala para GER 75; proporcional nos outros).
 * Segue a lógica dos jogos de carreira: zagueiro finaliza mal, atacante não marca, ponta não ganha no alto. Valores próprios do Mandante.
 */
import type { AtributoJogo, Posicao } from './tipos';

const LATERAL = { finalizacao: -26, cabeceio: -14, chuteLonge: -22, primeiroToque: -5, visao: -14, tecnica: -8, bolasParadas: -24, forca: -8, agilidade: -2, equilibrio: -4, impulsao: -6, coordenacao: -4, decisoes: -5, concentracao: -5, lideranca: -12, criatividade: -18, determinacao: -3, agressividade: -3, compostura: -6 };
const PONTA = { cabeceio: -27, desarme: -38, marcacao: -40, visao: -6, bolasParadas: -10, chuteLonge: -8, forca: -18, resistencia: -6, equilibrio: -1, impulsao: -14, coordenacao: -2, decisoes: -7, concentracao: -9, posicionamento: -32, antecipacao: -18, lideranca: -14, trabalhoEquipe: -11, determinacao: -5, agressividade: -22, compostura: -5 };

export const PERFIL_POSICAO: Record<Posicao, Partial<Record<AtributoJogo, number>>> = {
  GOL: { passe: -38, finalizacao: -60, drible: -58, primeiroToque: -42, cruzamento: -60, cabeceio: -58, desarme: -58, marcacao: -58, visao: -26, tecnica: -48, bolasParadas: -56, chuteLonge: -58, velocidade: -32, aceleracao: -32, forca: -10, resistencia: -36, agilidade: -22, equilibrio: -22, impulsao: -6, coordenacao: -12, posicionamento: -56, antecipacao: -40, lideranca: -10, criatividade: -52, trabalhoEquipe: -14, determinacao: -6, agressividade: -40 },
  ZAG: { finalizacao: -38, chuteLonge: -36, drible: -20, primeiroToque: -14, cruzamento: -32, visao: -24, tecnica: -20, bolasParadas: -38, aceleracao: -12, resistencia: -8, agilidade: -20, equilibrio: -14, coordenacao: -10, lideranca: -5, criatividade: -34, trabalhoEquipe: -4, determinacao: -3, agressividade: 1 },
  LD: LATERAL,
  LE: LATERAL,
  VOL: { finalizacao: -22, drible: -9, primeiroToque: -3, cruzamento: -18, cabeceio: -9, visao: -8, tecnica: -5, bolasParadas: -20, chuteLonge: -10, velocidade: -12, aceleracao: -12, agilidade: -11, equilibrio: -4, impulsao: -5, coordenacao: -4, lideranca: -6, criatividade: -14, determinacao: -2, agressividade: 0, compostura: -3 },
  MC: { finalizacao: -13, drible: -3, cruzamento: -10, cabeceio: -19, marcacao: -14, bolasParadas: -12, velocidade: -9, aceleracao: -8, forca: -12, agilidade: -4, equilibrio: -3, impulsao: -13, coordenacao: -3, concentracao: -4, antecipacao: -7, lideranca: -8, determinacao: -3, agressividade: -10, compostura: -2 },
  MEI: { cruzamento: -7, cabeceio: -26, desarme: -34, marcacao: -36, bolasParadas: -6, velocidade: -6, aceleracao: -3, forca: -19, resistencia: -8, equilibrio: -1, impulsao: -20, coordenacao: -2, concentracao: -8, posicionamento: -28, antecipacao: -14, lideranca: -10, trabalhoEquipe: -9, determinacao: -5, agressividade: -22 },
  PD: PONTA,
  PE: PONTA,
  ATA: { passe: -10, cruzamento: -18, desarme: -45, marcacao: -45, visao: -11, bolasParadas: -14, chuteLonge: -7, resistencia: -8, agilidade: -5, equilibrio: -5, impulsao: -3, coordenacao: -3, concentracao: -8, posicionamento: -40, lideranca: -10, criatividade: -11, trabalhoEquipe: -10, determinacao: -3, agressividade: -16 },
};

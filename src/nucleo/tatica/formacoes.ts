import type { FormacaoId, Posicao, Tatica } from '../entidades/tipos';

/** Vaga da formação: função e posição-base na grade (x 0–11 do próprio gol ao adversário; y 0–7 da direita à esquerda). */
export interface Vaga {
  pos: Posicao;
  x: number;
  y: number;
}

const GOL: Vaga = { pos: 'GOL', x: 0.3, y: 3.5 };
const LINHA4: Vaga[] = [
  { pos: 'LD', x: 2.8, y: 0.7 }, { pos: 'ZAG', x: 2.2, y: 2.6 }, { pos: 'ZAG', x: 2.2, y: 4.4 }, { pos: 'LE', x: 2.8, y: 6.3 },
];

const LINHA3: Vaga[] = [{ pos: 'ZAG', x: 2.3, y: 1.9 }, { pos: 'ZAG', x: 2.0, y: 3.5 }, { pos: 'ZAG', x: 2.3, y: 5.1 }];

export const FORMACOES: Record<FormacaoId, Vaga[]> = {
  '4-4-2': [GOL, ...LINHA4,
    { pos: 'PD', x: 5.8, y: 0.8 }, { pos: 'MC', x: 5.2, y: 2.7 }, { pos: 'MC', x: 5.2, y: 4.3 }, { pos: 'PE', x: 5.8, y: 6.2 },
    { pos: 'ATA', x: 8.4, y: 2.8 }, { pos: 'ATA', x: 8.4, y: 4.2 }],
  '4-3-3': [GOL, ...LINHA4,
    { pos: 'VOL', x: 4.2, y: 3.5 }, { pos: 'MC', x: 5.6, y: 2.3 }, { pos: 'MC', x: 5.6, y: 4.7 },
    { pos: 'PD', x: 8.2, y: 1.0 }, { pos: 'ATA', x: 8.8, y: 3.5 }, { pos: 'PE', x: 8.2, y: 6.0 }],
  '4-2-3-1': [GOL, ...LINHA4,
    { pos: 'VOL', x: 4.4, y: 2.7 }, { pos: 'VOL', x: 4.4, y: 4.3 },
    { pos: 'PD', x: 7.0, y: 1.0 }, { pos: 'MEI', x: 7.0, y: 3.5 }, { pos: 'PE', x: 7.0, y: 6.0 }, { pos: 'ATA', x: 8.9, y: 3.5 }],
  '3-5-2': [GOL,
    { pos: 'ZAG', x: 2.3, y: 1.9 }, { pos: 'ZAG', x: 2.0, y: 3.5 }, { pos: 'ZAG', x: 2.3, y: 5.1 },
    { pos: 'LD', x: 5.2, y: 0.5 }, { pos: 'VOL', x: 4.4, y: 3.5 }, { pos: 'MC', x: 5.7, y: 2.4 }, { pos: 'MC', x: 5.7, y: 4.6 }, { pos: 'LE', x: 5.2, y: 6.5 },
    { pos: 'ATA', x: 8.5, y: 2.8 }, { pos: 'ATA', x: 8.5, y: 4.2 }],
  '4-1-4-1': [GOL, ...LINHA4,
    { pos: 'VOL', x: 4.1, y: 3.5 },
    { pos: 'PD', x: 6.3, y: 0.9 }, { pos: 'MC', x: 5.8, y: 2.7 }, { pos: 'MC', x: 5.8, y: 4.3 }, { pos: 'PE', x: 6.3, y: 6.1 },
    { pos: 'ATA', x: 8.9, y: 3.5 }],
  '3-4-2-1': [GOL, ...LINHA3,
    { pos: 'LD', x: 5.0, y: 0.5 }, { pos: 'VOL', x: 4.6, y: 2.7 }, { pos: 'VOL', x: 4.6, y: 4.3 }, { pos: 'LE', x: 5.0, y: 6.5 },
    { pos: 'MEI', x: 7.2, y: 2.2 }, { pos: 'MEI', x: 7.2, y: 4.8 }, { pos: 'ATA', x: 8.9, y: 3.5 }],
  '3-4-3': [GOL, ...LINHA3,
    { pos: 'LD', x: 5.0, y: 0.5 }, { pos: 'MC', x: 5.0, y: 2.7 }, { pos: 'MC', x: 5.0, y: 4.3 }, { pos: 'LE', x: 5.0, y: 6.5 },
    { pos: 'PD', x: 8.2, y: 1.1 }, { pos: 'ATA', x: 8.8, y: 3.5 }, { pos: 'PE', x: 8.2, y: 5.9 }],
  '5-4-1': [GOL,
    { pos: 'LD', x: 2.7, y: 0.5 }, { pos: 'ZAG', x: 2.1, y: 2.0 }, { pos: 'ZAG', x: 1.9, y: 3.5 }, { pos: 'ZAG', x: 2.1, y: 5.0 }, { pos: 'LE', x: 2.7, y: 6.5 },
    { pos: 'PD', x: 5.6, y: 1.2 }, { pos: 'MC', x: 5.0, y: 2.7 }, { pos: 'MC', x: 5.0, y: 4.3 }, { pos: 'PE', x: 5.6, y: 5.8 }, { pos: 'ATA', x: 8.7, y: 3.5 }],
  '4-3-1-2': [GOL, ...LINHA4,
    { pos: 'VOL', x: 4.2, y: 3.5 }, { pos: 'MC', x: 5.4, y: 2.2 }, { pos: 'MC', x: 5.4, y: 4.8 },
    { pos: 'MEI', x: 7.1, y: 3.5 }, { pos: 'ATA', x: 8.6, y: 2.6 }, { pos: 'ATA', x: 8.6, y: 4.4 }],
};

export const LISTA_FORMACOES = Object.keys(FORMACOES) as FormacaoId[];

/** Vagas efetivas da tática: as desenhadas pelo gestor ou as da formação. */
export function vagasDaTatica(t: Tatica): Vaga[] {
  const base = FORMACOES[t.formacao];
  return t.posicoes && t.posicoes.length === base.length ? t.posicoes : base;
}

/** Função que a vaga assume pelo lugar no campo (x 0–11 do próprio gol; y 0–7 da direita à esquerda). */
export function posicaoPorLugar(x: number, y: number): Posicao {
  const lado = y < 1.6 ? 'dir' : y > 5.4 ? 'esq' : 'meio';
  if (x < 3.6) return lado === 'dir' ? 'LD' : lado === 'esq' ? 'LE' : 'ZAG';
  if (x < 4.9) return lado === 'dir' ? 'LD' : lado === 'esq' ? 'LE' : 'VOL';
  if (x < 6.6) return lado === 'dir' ? 'PD' : lado === 'esq' ? 'PE' : 'MC';
  if (x < 7.9) return lado === 'dir' ? 'PD' : lado === 'esq' ? 'PE' : 'MEI';
  return lado === 'dir' ? 'PD' : lado === 'esq' ? 'PE' : 'ATA';
}

/** Desenho da linha, ex.: "4-2-3-1", contado pelas faixas do campo. */
export function desenhoDaTatica(vagas: Vaga[]): string {
  const faixas = [0, 0, 0, 0];
  for (const v of vagas) {
    if (v.pos === 'GOL') continue;
    faixas[v.x < 3.6 ? 0 : v.x < 4.9 ? 1 : v.x < 7.9 ? 2 : 3]++;
  }
  return faixas.filter((n) => n > 0).join('-');
}

/** O desenho que o time usa de verdade: a formação do livro ou, com gente mudada de lugar, o que se vê no campo. */
export const nomeDoDesenho = (t: Pick<Tatica, 'formacao' | 'posicoes'>): string => (t.posicoes ? desenhoDaTatica(t.posicoes) : t.formacao);

export function taticaPadrao(formacao: FormacaoId = '4-4-2'): Tatica {
  return { formacao, mentalidade: 'equilibrada', pressao: 'media', linha: 'media', ritmo: 'normal', escalacao: null };
}

export const NOMES_TATICA = {
  estilo: { equilibrado: 'Equilibrado', posse: 'Toque de bola', pontas: 'Pelas pontas', direto: 'Jogo direto', contra: 'Contra-ataque' },
  mentalidade: { defensiva: 'Defensiva', equilibrada: 'Equilibrada', ofensiva: 'Ofensiva' },
  pressao: { baixa: 'Baixa', media: 'Média', alta: 'Alta' },
  linha: { baixa: 'Bloco baixo', media: 'Linha média', alta: 'Linha alta' },
  ritmo: { lento: 'Cadenciado', normal: 'Normal', rapido: 'Acelerado' },
} as const;

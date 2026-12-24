/** O tempo do jogo é contado em dias desde 1970-01-01 (UTC). */
const MS_DIA = 86400000;

export function diaDe(ano: number, mes: number, dia: number): number {
  return Math.floor(Date.UTC(ano, mes - 1, dia) / MS_DIA);
}

export function partes(d: number): { ano: number; mes: number; dia: number; semana: number } {
  const dt = new Date(d * MS_DIA);
  return {
    ano: dt.getUTCFullYear(),
    mes: dt.getUTCMonth() + 1,
    dia: dt.getUTCDate(),
    semana: dt.getUTCDay(),
  };
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const MESES_LONGOS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export function formatarData(d: number): string {
  const p = partes(d);
  return `${SEMANA[p.semana]}, ${String(p.dia).padStart(2, '0')} ${MESES[p.mes - 1]} ${p.ano}`;
}

export function formatarDataCurta(d: number): string {
  const p = partes(d);
  return `${String(p.dia).padStart(2, '0')}/${String(p.mes).padStart(2, '0')}`;
}

export function nomeMes(mes: number): string {
  return MESES_LONGOS[mes - 1];
}

/** Primeiro domingo em ou depois do dia informado. */
export function proximoDomingo(d: number): number {
  const s = partes(d).semana;
  return d + ((7 - s) % 7);
}

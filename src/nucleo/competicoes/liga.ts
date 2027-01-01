import type { Rng } from '../aleatoriedade/rng';
import type { Competicao, Partida } from '../entidades/tipos';
import { diaDe, proximoDomingo, partes } from '../tempo/datas';

/**
 * Tabela de confrontos em pontos corridos pelo método do círculo.
 * Retorna rodadas, cada uma com pares [mandante, visitante].
 * O returno inverte o mando do turno.
 */
export function gerarConfrontos(clubes: string[], turnos: number, rng: Rng): [string, string][][] {
  const turno = confrontosDaLista(rng.shuffle([...clubes]));
  const todas: [string, string][][] = [];
  for (let t = 0; t < turnos; t++) {
    for (const rod of turno) todas.push(t % 2 === 0 ? rod : rod.map(([a, b]) => [b, a] as [string, string]));
  }
  return todas;
}

/** Um turno completo na ordem dada. */
function confrontosDaLista(clubes: string[]): [string, string][][] {
  const lista = [...clubes];
  if (lista.length % 2 === 1) lista.unshift('__folga__');
  const n = lista.length;
  const turno: [string, string][][] = [];
  const arr = [...lista];
  for (let r = 0; r < n - 1; r++) {
    const rodada: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = arr[i];
      const b = arr[n - 1 - i];
      if (a === '__folga__' || b === '__folga__') continue;
      // cada clube anda uma casa por rodada, então o par (i) já alterna o mando; só o clube fixo (par 0) depende da rodada
      rodada.push((i === 0 ? r : i) % 2 === 0 ? [a, b] : [b, a]);
    }
    turno.push(rodada);
    arr.splice(1, 0, arr.pop()!);
  }
  return turno;
}

/**
 * Datas das rodadas: domingos entre início e fim; se faltar domingo, acrescenta rodadas de quarta-feira
 * espalhadas pela temporada (o calendário apertado é característica, não defeito).
 * `pausas`: períodos sem rodada (jogos de seleções), do mais curto ao mais longo; só valem se o resto do calendário comportar.
 */
// O mesmo dia do mês cai em dia da semana diferente a cada ano: usa o mais perto da data com o dia certo (quarta de copa continua quarta).
export const noDiaDaSemana = (dia: number, semana?: number): number => { if (semana === undefined) return dia; const d = (semana - partes(dia).semana + 7) % 7; return dia + (d > 3 ? d - 7 : d); };
/** As datas de dados/ foram escritas para 2027: nos outros anos vale o mesmo dia da semana, perto da data. */
export const naTemporada = (temporada: number, d: { mes: number; dia: number }): number => noDiaDaSemana(diaDe(temporada, d.mes, d.dia), partes(diaDe(2027, d.mes, d.dia)).semana);
export function datasRodadas(temporada: number, comp: Competicao, numRodadas: number, pausas: [number, number][] = [], ocupados: number[] = []): number[] {
  if (comp.datas?.length) {
    const ds = comp.datas.map((d) => noDiaDaSemana(diaDe(temporada, d.mes, d.dia), comp.diaSemana));
    while (ds.length < numRodadas) ds.push(ds[ds.length - 1] + 3);
    return ds.slice(0, numRodadas);
  }
  if (comp.diaSemana !== undefined) {
    let d = diaDe(temporada, comp.inicio.mes, comp.inicio.dia);
    while (partes(d).semana !== comp.diaSemana) d++;
    const fimD = diaDe(temporada, comp.fim.mes, comp.fim.dia);
    const semanas: number[] = [];
    for (; d <= fimD; d += 7) semanas.push(d);
    const passo = Math.max(1, Math.floor(semanas.length / Math.max(1, numRodadas)));
    const datas: number[] = [];
    for (let i = 0; i < numRodadas; i++) datas.push(semanas[i * passo] ?? (semanas[semanas.length - 1] ?? d) + 7 * (i - semanas.length + 1));
    return datas;
  }
  const inicio = proximoDomingo(diaDe(temporada, comp.inicio.mes, comp.inicio.dia));
  const fim = diaDe(temporada, comp.fim.mes, comp.fim.dia);
  let domingos: number[] = [];
  for (let d = inicio; d <= fim; d += 7) domingos.push(d);
  for (const [a, b] of [...pausas].sort((x, y) => x[1] - x[0] - (y[1] - y[0]))) {
    const sobra = domingos.filter((d) => d < a || d > b);
    if (sobra.length && numRodadas - sobra.length <= sobra.length * 0.55) domingos = sobra;
  }
  const faltam = Math.max(0, numRodadas - domingos.length);
  // Quartas-feiras espalhadas sem repetir (cada domingo empresta no máximo uma quarta).
  // as semanas de copa e as de seleção ficam por último
  const livres = domingos.map((d) => d + 3).filter((q) => !pausas.some(([a, b]) => q >= a && q <= b)), calmas = livres.filter((q) => !ocupados.some((x) => Math.abs(x - q) < 3)), resto = domingos.map((d) => d + 3).filter((q) => !calmas.includes(q));
  const espalhar = (l: number[], n: number) => Array.from({ length: n }, (_, i) => l[Math.floor(((i + 0.5) * l.length) / n)]);
  const k = Math.min(faltam, domingos.length), n1 = Math.min(k, calmas.length), quartas = [...espalhar(calmas, n1), ...espalhar(resto, k - n1)];
  const datas = [...domingos, ...quartas].sort((a, b) => a - b);
  // Calendário curto demais até para isso: acrescenta datas depois do fim (nunca deixa rodada sem dia).
  while (datas.length < numRodadas) datas.push((datas[datas.length - 1] ?? inicio) + (datas.length % 2 ? 3 : 4));
  return datas.slice(0, numRodadas);
}

export function gerarPartidasLiga(temporada: number, comp: Competicao, rng: Rng, novoId: (p: string) => string, pausas?: [number, number][], ocupados?: number[]): Partida[] {
  // fase de liga: a ordem dos clubes já foi escolhida (suico.ts), então não se embaralha
  const rodadas = comp.rodadasDaFase ? confrontosDaLista(comp.estadual ? rng.shuffle([...comp.clubes]) : comp.clubes).slice(0, comp.rodadasDaFase) : gerarConfrontos(comp.clubes, comp.turnos, rng);
  const datas = datasRodadas(temporada, comp, rodadas.length, pausas, ocupados);
  const partidas: Partida[] = [];
  rodadas.forEach((rod, i) => {
    for (const [m, v] of rod) {
      partidas.push({ id: novoId('p'), competicaoId: comp.id, rodada: i + 1, dia: datas[i], mandanteId: m, visitanteId: v, jogada: false });
    }
  });
  return partidas;
}

export interface LinhaTabela {
  clubeId: string;
  jogos: number;
  vitorias: number;
  empates: number;
  derrotas: number;
  golsPro: number;
  golsContra: number;
  saldo: number;
  pontos: number;
  ultimos: ('V' | 'E' | 'D')[];
}

/** Classificação. Critérios: pontos, vitórias, saldo, gols pró, confronto direto (pontos), sigla estável. */
export function classificacao(comp: Competicao, partidas: Partida[]): LinhaTabela[] {
  const linhas = new Map<string, LinhaTabela>();
  for (const c of comp.clubes) {
    linhas.set(c, { clubeId: c, jogos: 0, vitorias: 0, empates: 0, derrotas: 0, golsPro: 0, golsContra: 0, saldo: 0, pontos: 0, ultimos: [] });
  }
  const jogos = partidas
    .filter((p) => p.competicaoId === comp.id && p.jogada && p.placar)
    .sort((a, b) => a.dia - b.dia);
  const direto = new Map<string, number>();
  for (const p of jogos) {
    const [gm, gv] = p.placar!;
    const m = linhas.get(p.mandanteId);
    const v = linhas.get(p.visitanteId);
    if (!m || !v) continue;
    m.jogos++; v.jogos++;
    m.golsPro += gm; m.golsContra += gv; v.golsPro += gv; v.golsContra += gm;
    const pm = gm > gv ? comp.pontos.vitoria : gm === gv ? comp.pontos.empate : comp.pontos.derrota;
    const pv = gv > gm ? comp.pontos.vitoria : gm === gv ? comp.pontos.empate : comp.pontos.derrota;
    m.pontos += pm; v.pontos += pv;
    if (gm > gv) { m.vitorias++; v.derrotas++; m.ultimos.push('V'); v.ultimos.push('D'); }
    else if (gm < gv) { v.vitorias++; m.derrotas++; m.ultimos.push('D'); v.ultimos.push('V'); }
    else { m.empates++; v.empates++; m.ultimos.push('E'); v.ultimos.push('E'); }
    direto.set(`${p.mandanteId}|${p.visitanteId}`, (direto.get(`${p.mandanteId}|${p.visitanteId}`) ?? 0) + pm);
    direto.set(`${p.visitanteId}|${p.mandanteId}`, (direto.get(`${p.visitanteId}|${p.mandanteId}`) ?? 0) + pv);
  }
  const tabela = [...linhas.values()];
  for (const l of tabela) {
    l.saldo = l.golsPro - l.golsContra;
    l.ultimos = l.ultimos.slice(-5);
  }
  tabela.sort((a, b) =>
    b.pontos - a.pontos ||
    b.vitorias - a.vitorias ||
    b.saldo - a.saldo ||
    b.golsPro - a.golsPro ||
    (direto.get(`${b.clubeId}|${a.clubeId}`) ?? 0) - (direto.get(`${a.clubeId}|${b.clubeId}`) ?? 0) ||
    a.clubeId.localeCompare(b.clubeId),
  );
  return tabela;
}

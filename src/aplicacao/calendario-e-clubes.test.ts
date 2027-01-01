import { beforeAll, describe, expect, it } from 'vitest';
import modosJson from '../../dados/modos.json';
import projetos from '../../dados/projetos.json';
import pacoteJson from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { diaDe, partes } from '../nucleo/tempo/datas';
import { Jogo } from './jogo';
import { diasDaFifa, pausasDeSelecoes } from './selecoes';

const base = pacoteJson as unknown as PacoteUniverso, pacote = { ...base, competicoes: base.competicoes.filter((c) => (c.pais ?? 'BRA') === 'BRA') };
const novo = (s = 5) => { const j = Jogo.novo(pacote, s, 'T', (modosJson as unknown as ModoJogo[])[1]); j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[6]); return j; };
/** Joga até o dia, sem parar em nada. */
const ate = (j: Jogo, dia: number, olhar?: () => void) => { let k = 0; while (j.estado.dia < dia && k++ < 500) { const p = j.continuar(dia); if (p.tipo === 'jogo') j.jogarDia(); else if (p.tipo === 'fechamento') j.fechamento.avancar(24, true); olhar?.(); } };

it('janelas da FIFA batem com o calendário oficial', () => {
  const oficial: [number, 'mar' | 'jun' | 'set' | 'out' | 'nov', [number, number], [number, number]][] = [[2027, 'mar', [3, 25], [3, 30]], [2027, 'jun', [6, 10], [6, 15]], [2027, 'set', [9, 23], [9, 28]], [2027, 'out', [9, 30], [10, 5]], [2027, 'nov', [11, 11], [11, 16]], [2028, 'mar', [3, 23], [3, 28]], [2028, 'jun', [6, 1], [6, 6]], [2028, 'set', [9, 21], [9, 26]], [2029, 'out', [10, 4], [10, 9]], [2030, 'mar', [3, 21], [3, 26]], [2030, 'nov', [11, 14], [11, 19]]];
  for (const [ano, j, [m, d], [m2, d2]] of oficial) expect([ano, j, ...diasDaFifa(ano, j)]).toEqual([ano, j, diaDe(ano, m, d), diaDe(ano, m2, d2)]);
  expect(partes(pausasDeSelecoes(2027, 'CSUL')[0][0]).dia).toBe(22);
});

describe('um ano de Brasil', () => {
  let j: Jogo; beforeAll(() => { j = novo(); });
  it('estaduais acabam antes da data de seleções de março e a primeira divisão só começa depois deles', () => {
    ate(j, diaDe(2027, 3, 14)); const finais = Object.values(j.estado.copas!).filter((c) => c.id.endsWith('-mm')); expect(finais.length).toBeGreaterThan(8); for (const c of finais) expect(c.campeao, c.nome).toBeTruthy();
    expect(Math.min(...j.estado.partidas.filter((p) => p.competicaoId === 'nac-a').map((p) => p.dia))).toBeGreaterThan(diaDe(2027, 3, 7));
  }, 120000);
  it('nenhum jogo no Brasil cai em data de seleções, e quase todos têm três dias de descanso', () => {
    const fora = j.selecoes.pausas(2027, 'CSUL', 'BRA'), l = j.estado.partidas; expect(l.filter((p) => fora.some(([a, b]) => p.dia >= a && p.dia <= b))).toHaveLength(0);
    const por = new Map<string, number[]>(); for (const p of l) for (const c of [p.mandanteId, p.visitanteId]) (por.get(c) ?? por.set(c, []).get(c)!).push(p.dia); let curto = 0, n = 0; for (const d of por.values()) { d.sort((a, b) => a - b); for (let i = 1; i < d.length; i++) { n++; if (d[i] - d[i - 1] < 3) curto++; expect(d[i]).not.toBe(d[i - 1]); } } expect(curto / n).toBeLessThan(0.02);
  });
  it('copas regionais: grupos sem quem está em copa continental e Copa nacional com a primeira divisão só na terceira fase', () => {
    const reg = Object.values(j.estado.competicoes).filter((c) => c.continental?.copa.startsWith('reg-')); if (reg.length) { const cont = new Set(Object.values(j.estado.competicoes).filter((c) => c.continental && !c.continental.copa.startsWith('reg-')).flatMap((c) => c.clubes)); for (const c of reg.flatMap((x) => x.clubes)) expect(cont.has(c)).toBe(false); }
    const c = j.estado.copas!['copa-br'], a = new Set(j.estado.competicoes['nac-a'].clubes), primeira = c.fases[0].partidas.map((id) => j.estado.partidas.find((p) => p.id === id)!); expect(c.diretos.filter((x) => a.has(x)).length).toBe(20); for (const p of primeira) { expect(a.has(p.mandanteId) || a.has(p.visitanteId)).toBe(false); }
  });
  it('jogo com o elenco convocado é adiado, com descanso e aviso', () => {
    const gid = j.estado.gestor.clubeId!, p = j.partidasDoClube(gid).find((x) => !x.jogada && x.dia > j.estado.dia + 2)!; p.dia = j.estado.dia + 5; const st = j.selecoes.st, sel = Object.keys(st.times)[0], outra = Object.keys(st.times)[1];
    st.convocados[sel] = j.elenco(gid).slice(0, 12).map((x) => x.id); st.partidas.push({ id: 'xx', competicaoId: 'sel-amistoso', rodada: 1, dia: p.dia, mandanteId: sel, visitanteId: outra, jogada: false }); const antes = p.dia; j.copas.conferirAgenda();
    expect(p.dia).toBeGreaterThan(antes + 1); expect(j.estado.caixa.some((m) => m.titulo.startsWith('Jogo adiado'))).toBe(true); for (const o of j.partidasDoClube(gid)) if (o !== p) expect(Math.abs(o.dia - p.dia)).toBeGreaterThanOrEqual(3);
  });
});

describe('rumo dos clubes', () => {
  it('SAF: dinheiro novo, dívida menor e notícia; crise vende; tudo passa com os anos', () => {
    const j = novo(9), e = j.estado, c = Object.values(e.clubes).find((x) => x.natureza === 'associativo' && e.competicoes[x.divisaoId].nivel === 2)!; c.financas.dividas = [{ id: 'd', descricao: 'x', saldoDevedor: 1e7, juros: 0.006, emprestimo: false, parcela: 1e5 }]; const caixa = c.financas.saldo;
    j.projetos.virarSaf(c, { pick: <T,>(l: readonly T[]) => l[0], int: (a: number) => a, range: (a: number) => a, chance: () => true } as never); expect(c.natureza).toBe('saf'); expect(c.financas.saldo).toBeGreaterThan(caixa); expect(c.financas.dividas![0].saldoDevedor).toBe(5e6); expect(e.caixa.some((m) => m.titulo.includes('vira SAF'))).toBe(true); expect(j.projetos.de(c)!.tipo).toBe('saf');
    e.temporada += 10; expect(j.projetos.de(c)).toBeNull(); j.projetos.virarAno(); expect(c.projeto).toBeUndefined();
  });
  it('investimento não é absurdo', () => { expect(projetos.saf.caixaEmMeses[1]).toBeLessThanOrEqual(12); expect(projetos.saf.folha).toBeLessThan(1.4); });
});

it('ninguém joga com menos de três dias de descanso: a copa anda ou o jogo de liga vai para outra data, e o técnico é avisado', () => {
  const j = Jogo.novo(pacote, 9, 'T', (modosJson as unknown as ModoJogo[])[2]), gid = j.ligas().find((c) => c.id === 'nac-b')!.clubes[4]; j.escolherClube(gid); const meus = () => j.partidasDoClube(gid).filter((p) => !p.jogada).sort((a, b) => a.dia - b.dia);
  const l = meus(), a = l[12], b = l[13], era = b.dia; b.dia = a.dia + 2; j.copas.conferirAgenda(); const d = meus().map((p) => p.dia); for (let i = 1; i < d.length; i++) expect(d[i] - d[i - 1]).toBeGreaterThanOrEqual(3);
  expect(j.estado.caixa.some((m) => /remarcado/.test(m.titulo))).toBe(true); expect(era).toBeGreaterThan(0);
});

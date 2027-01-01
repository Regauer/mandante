import { describe, expect, it } from 'vitest';
import modosJson from '../../dados/modos.json';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { patrocinioMensal } from '../nucleo/gerador/universo';
import { Jogo } from './jogo';
import { ESPACOS } from './patrocinios';

const novo = (i = 2, s = 5) => { const j = Jogo.novo(pacoteJson as unknown as PacoteUniverso, s, 'T', (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!); j.escolherClube(j.ligas()[0].clubes[i]); return j; };
describe('patrocínios', () => {
  it('chegam propostas diferentes para cada espaço, e assinar passa a pagar todo mês', () => {
    const j = novo(), P = j.patrocinios; P.diario(); for (const e of ESPACOS) { const l = P.ofertas(e.id); expect(l.length).toBeGreaterThanOrEqual(2); expect(new Set(l.map((o) => o.tipo)).size).toBeGreaterThan(1); expect(new Set(l.map((o) => o.marca)).size).toBe(l.length); }
    const antes = P.mensal(), o = P.ofertas('principal')[0]; expect(P.assinar(o.id).ok).toBe(true); expect(P.contrato('principal')!.marca).toBe(o.marca); expect(P.ofertas('principal')).toHaveLength(0); expect(P.mensal()).toBeGreaterThan(antes);
  });
  it('pedir mais tem limite, sem sorteio: passou dele, cansam e vão embora', () => {
    const P = novo().patrocinios; P.diario(); const o = P.ofertas('costas')[0], teto = o.teto; let n = 0; while (P.ofertas('costas').some((x) => x.id === o.id) && n++ < 12) { P.pedirMais(o.id); expect(o.mensal).toBeLessThanOrEqual(teto); } expect(n).toBeLessThan(12); expect(P.ofertas('costas').some((x) => x.id === o.id)).toBe(false);
  });
  it('quem não liga para isso não fica sem dinheiro: o diretor fecha, e o total fica perto do que entrava antes', () => {
    for (const i of [0, 8, 18]) { const j = novo(i, 7 + i), c = j.clubeDoGestor()!, era = patrocinioMensal(c) * j.multDoGestor(); j.patrocinios.diario(); for (let d = 0; d < 26; d++) { j.estado.dia++; j.patrocinios.diario(); } const agora = j.patrocinios.mensal(); expect(j.patrocinios.contratos().length).toBe(5); expect(agora / era).toBeGreaterThan(0.68); expect(agora / era).toBeLessThan(1.0); }
  });
  it('escolher as melhores e vender o nome do estádio rende um pouco mais, não uma fortuna', () => {
    for (const i of [0, 8, 18]) { const j = novo(i, 20 + i), c = j.clubeDoGestor()!, era = patrocinioMensal(c) * j.multDoGestor(), nome = c.estadio.nome, P = j.patrocinios; P.diario(); for (const e of ESPACOS) { const o = [...P.ofertas(e.id)].filter((x) => x.tipo === 'fixo').concat(P.ofertas(e.id)).sort((a, b) => P.valorTotal(b) - P.valorTotal(a))[0]; for (let k = 0; k < 4 && o.paciencia === 3; k++) P.pedirMais(o.id); expect(P.assinar(o.id).ok).toBe(true); } expect(P.mensal() / era).toBeLessThan(1.18); expect(P.mensal() / era).toBeGreaterThan(0.8); expect(c.estadio.nome).not.toBe(nome); expect(c.estadio.original).toBe(nome); }
  });
  it('a carreira salva guarda os contratos e o nome volta quando o acordo acaba', () => {
    const j = novo(4, 3), P = j.patrocinios, nome = j.clubeDoGestor()!.estadio.nome; P.diario(); P.assinar(P.ofertas('estadio')[0].id); const c = P.contrato('estadio')!; c.fim = j.estado.temporada; j.estado.temporada++; P.virarTemporada(); expect(j.clubeDoGestor()!.estadio.nome).toBe(nome); expect(P.contrato('estadio')).toBeUndefined();
  });
});

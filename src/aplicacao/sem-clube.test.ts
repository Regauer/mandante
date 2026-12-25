import { describe, expect, it } from 'vitest';
import regras from '../../dados/mercado.json';
import modos from '../../dados/modos.json';
import universo from '../../dados/universos/inventado/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import { overall } from '../nucleo/entidades/overall';
import type { JogadorReal, PacoteUniverso } from '../nucleo/gerador/pacote';
import { Jogo } from './jogo';

const base = { ...universo, competicoes: universo.competicoes.filter((c) => ((c as { pais?: string }).pais ?? 'BRA') === 'BRA') } as unknown as PacoteUniverso, modo = modos[2] as unknown as ModoJogo;
const solto: JogadorReal = { nome: 'Livre da Silva', apelido: 'Livrinho', nacionalidade: 'Brasil', posicao: 'MEI', anoNascimento: 1993, nivel: 74, exClube: 'Clube Antigo', completado: true };
const novo = (p = base, s = 7) => { const j = Jogo.novo(p, s, 'Teste', modo); j.escolherClube(j.ligas().find((c) => c.id === 'nac-a')!.clubes[9]); return j; };

describe('jogadores sem clube', () => {
  it('os do pacote começam livres, no nível certo, e assinam com luvas pequenas', () => {
    const j = novo({ ...base, livres: [solto] }), x = Object.values(j.estado.jogadores).find((y) => y.nome === solto.nome)!; expect(x.clubeId).toBeNull(); expect(x.exClube).toBe('Clube Antigo'); expect(Math.abs(overall(x) - 74)).toBeLessThan(1.5);
    const p = j.mercado.pedida(x); expect(p.luvas / p.salario).toBeGreaterThanOrEqual(regras.luvasSemClube[0] - 0.1); expect(p.luvas / p.salario).toBeLessThanOrEqual(regras.luvasSemClube[1] + 0.1);
  });
  it('carreira já começada recebe os livres e o contrato pesquisado dos outros times, sem repetir ninguém nem mexer no seu elenco', () => {
    const velho = novo({ ...base, revisao: 3 }), eu = velho.estado.gestor.clubeId!, nac = base.clubesReais!.find((c) => c.competicao === 'nac-a' && c.nomeCurto !== velho.clube(eu).nomeCurto)!, alvo = nac.jogadores[0], salvo = JSON.stringify(velho.estado);
    const pacote = { ...base, revisao: 4, livres: [solto], clubesReais: base.clubesReais!.map((c) => (c === nac ? { ...c, jogadores: c.jogadores.map((r) => (r === alvo ? { ...r, contratoAte: 2031 } : r)) } : c)) } as PacoteUniverso, k = Jogo.carregar(salvo, pacote, modo);
    expect(Object.values(k.estado.jogadores).filter((y) => y.nome === solto.nome)).toHaveLength(1); expect(Object.values(k.estado.jogadores).find((y) => y.nome === alvo.nome && y.clubeId && k.clube(y.clubeId).nomeCurto === nac.nomeCurto)!.contrato!.fim).toBe(2031);
    expect(k.elenco(eu).map((y) => [y.id, y.contrato!.fim]).sort()).toEqual(velho.elenco(eu).map((y) => [y.id, y.contrato!.fim]).sort()); expect(Object.values(Jogo.carregar(JSON.stringify(k.estado), pacote, modo).estado.jogadores).filter((y) => y.nome === solto.nome)).toHaveLength(1);
  });
  it('na virada, titular quase sempre renova, reserva menos, e quem não renova vai para a lista com o clube de onde saiu', () => {
    const j = novo(), e = j.estado, outros = Object.values(e.clubes).filter((c) => c.id !== e.gestor.clubeId), papel = new Map<string, 'titular' | 'reserva'>(); for (const c of outros) [...j.elenco(c.id)].sort((a, b) => overall(b) - overall(a)).forEach((x, i) => { x.contrato!.fim = e.temporada; if (j.idade(x) < 31) papel.set(x.id, i < 11 ? 'titular' : 'reserva'); });
    e.historico.push({ temporada: e.temporada, campeoes: {}, tabelasFinais: Object.fromEntries(j.ligas().map((c) => [c.id, [...c.clubes]])), acessos: [], rebaixados: [], artilheiros: {} } as unknown as (typeof e.historico)[number]);
    (j as unknown as { iniciarNovaTemporada(): void }).iniciarNovaTemporada(); const saiu = (t: string) => { const l = [...papel].filter(([id, p]) => p === t && e.jogadores[id]).map(([id]) => e.jogadores[id]); return l.filter((x) => x.exClube !== undefined || !x.clubeId).length / l.length; };
    expect(saiu('titular')).toBeLessThan(0.1); expect(saiu('reserva')).toBeGreaterThan(saiu('titular')); expect(j.livres().filter((x) => x.exClube).length).toBeGreaterThan(5); expect(e.caixa.some((m) => m.titulo === 'Quem ficou sem clube')).toBe(true);
  });
  it('o elenco comporta 50, como no regulamento', () => expect(regras.maxElenco).toBe(50));
});

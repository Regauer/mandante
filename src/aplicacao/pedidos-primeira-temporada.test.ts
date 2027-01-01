import { describe, expect, it } from 'vitest';
import modosJson from '../../dados/modos.json';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { Jogador, Mensagem } from '../nucleo/entidades/tipos';
import { overall } from '../nucleo/entidades/overall';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { fatorDePenaltis } from '../nucleo/competicoes/penaltis';
import { ConversaContrato } from './conversa-contrato';
import { ilustrar } from './ilustracao';
import { Jogo } from './jogo';
import { assuntoDaParada, devePararEm } from './paradas';

const base = pacoteJson as unknown as PacoteUniverso, modo = (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!, dia = (g: Jogo) => (g as unknown as { avancarDia(): void }).avancarDia();
const novo = (s = 5) => { const g = Jogo.novo(base, s, 'Teste', modo); g.escolherClube(g.ligas()[0].clubes[2]); while (!g.mercado.janelaAtual()) dia(g); return g; };
const recado = (titulo: string, acao?: Mensagem['acao']): Mensagem => ({ id: 'x', dia: 1, tipo: 'diretoria', titulo, texto: '', lida: false, importante: true, acao }) as Mensagem;

describe('pedidos depois da primeira temporada', () => {
  it('rival não faz proposta, não pede emprestado e não paga multa', () => {
    const g = novo(), meu = g.clubeDoGestor()!, rival = g.clube(g.ligas()[0].clubes.find((id) => id !== meu.id)!), rivais = g.vidaDoClube.rivais.bind(g.vidaDoClube); g.vidaDoClube.rivais = (a, b) => (a.id === rival.id && b.id === meu.id) || (b.id === rival.id && a.id === meu.id) || rivais(a, b); rival.financas.saldo = 9e9;
    const m = g.mercado as unknown as { compradores(j: Jogador, c: typeof meu, v: boolean): typeof meu[] };
    for (const j of g.elenco(meu.id)) { expect(m.compradores(j, meu, true).some((c) => c.id === rival.id)).toBe(false); expect(g.negocios.interessados(j).some((o) => o.clubeId === rival.id)).toBe(false); }
  });
  it('depois de renovar, ele só volta à mesa bem mais tarde, e os anos não passam do limite', () => {
    const g = novo(), j = g.elenco(g.estado.gestor.clubeId!).find((x) => g.idade(x) <= 25)!; g.clubeDoGestor()!.financas.limiteFolha = 1e9; j.contrato!.fim = g.estado.temporada + 1;
    expect(g.renovar(j.id, 9e6, 5, undefined, undefined, true).ok).toBe(true); expect(j.contrato!.fim - g.estado.temporada).toBeLessThanOrEqual(5);
    expect(g.renovar(j.id, 9e6, 2, undefined, undefined, true).ok).toBe(false); expect(new ConversaContrato(g, j, 'renovacao').etapa).toBe('rompido'); g.estado.dia += 400; expect(g.esperaParaRenovar(j)).toBe(0);
  });
  it('de 18 a 23 anos eles topam 4 e 5 anos', () => {
    const g = novo(); for (const j of Object.values(g.estado.jogadores).filter((x) => x.clubeId && x.clubeId !== g.estado.gestor.clubeId && g.idade(x) >= 18 && g.idade(x) <= 23).slice(0, 40)) for (const n of [4, 5]) { const c = new ConversaContrato(g, j, 'livre'); c.oferecerPapel('estrela'); expect(c.oferecerAnos(n).ok).toBe(true); }
  });
  it('emprestado: dá para acertar o preço da compra, e o clube avisa antes de o prazo acabar', () => {
    const g = novo(), meu = g.clubeDoGestor()!, j = Object.values(g.estado.jogadores).find((x) => x.clubeId && x.clubeId !== meu.id && x.contrato && overall(x) < 70)!; j.emprestimo = { donoId: j.clubeId!, fim: g.estado.temporada, paga: 0.5 }; j.clubeId = meu.id; g.invalidarElencos();
    const baixo = g.negocios.proporOpcao(j.id, 1000); expect(baixo.ok).toBe(false); expect(baixo.contra).toBeGreaterThan(1000); expect(g.negocios.proporOpcao(j.id, baixo.contra!).ok).toBe(true); expect(j.emprestimo!.opcao).toBeGreaterThan(0);
    g.estado.dia = g.estado.calendario.fimTemporada - 50; g.negocios.diario(); expect(g.estado.caixa.filter((m) => m.titulo.includes(`empréstimo de ${j.apelido}`)).length).toBe(1); g.negocios.diario(); g.estado.dia += 40; g.negocios.diario(); expect(g.estado.caixa.filter((m) => m.titulo.includes(`empréstimo de ${j.apelido}`)).length).toBe(2);
  });
  it('o gestor escolhe em que o Continuar para, e demissão para sempre', () => {
    expect(assuntoDaParada(recado('Proposta do Alfa por Zé', { tipo: 'propostaRecebida', propostaId: 'p' }))).toBe('ofertas'); expect(assuntoDaParada(recado('Alfa quer pagar a multa de Zé'))).toBe('ofertas'); expect(assuntoDaParada(recado('Janela fechando'))).toBe('janela');
    expect(devePararEm(recado('Janela fechando'), ['janela'])).toBe(false); expect(devePararEm(recado('Janela fechando'), ['ofertas'])).toBe(true); expect(devePararEm(recado('Demitido do Alfa'), ['clube'])).toBe(true);
  });
  it('dispensar em grupo cobra todas as rescisões e respeita o mínimo do elenco', () => {
    const g = novo(), id = g.estado.gestor.clubeId!, l = g.elenco(id), tres = l.slice(0, 3).map((j) => j.id), conta = g.contaDaDispensa(tres), saldo = g.clubeDoGestor()!.financas.saldo;
    expect(g.dispensarVarios(tres).ok).toBe(true); expect(g.elenco(id).length).toBe(l.length - 3); expect(saldo - g.clubeDoGestor()!.financas.saldo).toBe(conta.custo); expect(g.contaDaDispensa(g.elenco(id).map((j) => j.id)).motivo).not.toBeNull();
  });
  it('treino de geral não tem limite na temporada enquanto ele pode crescer, emenda sozinho e preenche as vagas num clique', () => {
    const g = novo(), j = g.elenco(g.estado.gestor.clubeId!).find((x) => g.idade(x) >= 24)!; j.reforcos = { temporada: g.estado.temporada, n: 9 }; j.potBase = j.ocultos.potencial = 97; expect(g.treino.comecar(j.id, { foco: 'posicao' }).ok).toBe(true); j.aprendizado!.feito = 0.999; const n = overall(j); g.treino.diario(); expect(j.aprendizado?.foco).toBe('posicao'); expect(j.aprendizado!.feito).toBeLessThan(0.2); expect(overall(j)).toBeGreaterThanOrEqual(n);
    expect(g.treino.preencher().ok).toBe(true); expect(g.treino.emCurso().length).toBe(g.treino.vagas()); expect(g.treino.preencher().ok).toBe(false);
  });
  it('convite de seleção não ganha escudo de clube', () => {
    const g = novo(), c = Object.values(g.estado.clubes)[5]; g.mensagem('diretoria', `Convite: seleção de ${c.nomeCurto}`, 'x', true); expect(ilustrar(g, g.estado.caixa.at(-1)!).clubes).toEqual([]);
  });
  it('cada campeonato tem a sua chance de pênalti, também nos grupos', () => { expect(fatorDePenaltis('lib-g3')).toBe(fatorDePenaltis('lib')); expect(fatorDePenaltis('nac-d13')).toBe(fatorDePenaltis('nac-d')); expect(fatorDePenaltis('xyz-9')).toBe(1); });
});

/** Erros achados no teste em equipe de 25/12/2026. Cada caso aqui já aconteceu no jogo. */
import { describe, expect, it } from 'vitest';
import modosJson from '../../dados/modos.json';
import pacoteJson from '../../dados/universos/ficticio/universo.json';
import type { ModoJogo } from '../nucleo/entidades/modo';
import type { Jogador } from '../nucleo/entidades/tipos';
import { overall } from '../nucleo/entidades/overall';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';
import { receitaMensalBase } from '../nucleo/gerador/universo';
import { escalar } from '../nucleo/tatica/escalacao';
import { taticaPadrao } from '../nucleo/tatica/formacoes';
import { manterTitulares, TATICAS_PRONTAS, usarPronta } from '../nucleo/tatica/montagem';
import { diaDe } from '../nucleo/tempo/datas';
import { clubesCitados } from './ilustracao';
import { Jogo } from './jogo';
import { TALENTOS } from './vivencia';

const base = pacoteJson as unknown as PacoteUniverso, modo = (modosJson as ModoJogo[]).find((m) => m.id === 'equilibrado')!;
type Dias = { avancarDia(): void }; const dia = (g: Jogo) => (g as unknown as Dias).avancarDia();
const novo = (n = 2, s = 5) => { const g = Jogo.novo(base, s, 'Teste', modo); g.escolherClube(g.ligas()[0].clubes[n]); while (!g.mercado.janelaAtual()) dia(g); return g; };
const deFora = (g: Jogo, f: (j: Jogador) => boolean = () => true) => Object.values(g.estado.jogadores).filter((j) => j.clubeId && j.clubeId !== g.estado.gestor.clubeId && !j.emprestimo && f(j)).sort((a, b) => g.mercado.valor(b) - g.mercado.valor(a));

describe('erros do teste em equipe', () => {
  it('com a caixa cheia, o Continuar ainda para nos recados importantes', () => {
    const g = novo(); for (let i = 0; i < 320; i++) g.mensagem('sistema', `Recado ${i}`, 'x', false); expect(g.estado.caixa.length).toBe(300);
    const h = g as unknown as { passarDia(): Generator<void> }, passa = h.passarDia.bind(g); let deu = false; h.passarDia = function* () { yield* passa(); if (!deu) { deu = true; g.mensagem('diretoria', 'Urgente', 'Pagaram a multa', true); } };
    const p = g.continuar(); if (p.tipo === 'jogo') return; expect(p.tipo).toBe('mensagem'); expect(p.tipo === 'mensagem' && p.mensagens.some((m) => m.titulo === 'Urgente')).toBe(true);
  });
  it('bônus impossível não compra ninguém, e extras valem no máximo uma parte do preço', () => {
    const g = novo(), gol = deFora(g, (j) => j.posicao === 'GOL')[0], ata = deFora(g, (j) => j.posicao === 'ATA')[0], b = { valor: 500e6, meta: 'gols' as const, alvo: 8 };
    expect(g.negocios.valorExtras(gol, { bonus: b })).toBe(0); expect(g.negocios.valorExtras(ata, { bonus: b })).toBeLessThanOrEqual(g.mercado.valor(ata) * 0.21); expect(g.mercado.proporCompra(gol.id, 5000, false, { bonus: b }).ok).toBe(false);
  });
  it('compra parcelada pede entrada, e as parcelas têm limite', () => {
    const g = novo(), j = deFora(g)[0], semEntrada = g.mercado.proporCompra(j.id, 1e6, { entrada: 0, parcelas: 36, adiar: true }); expect(semEntrada.ok).toBe(false); expect(semEntrada.motivo).toContain('entrada');
    const meu = g.clubeDoGestor()!, teto = receitaMensalBase(meu, g.estado.competicoes[meu.divisaoId]) * 6; expect(g.mercado.proporCompra(j.id, teto * 1.5, { entrada: 0.2, parcelas: 36, adiar: true }).ok).toBe(false);
  });
  it('quem acabou de chegar não dá lucro fácil', () => {
    const g = novo(), m = g.mercado as unknown as { tetoDeRecemChegado(j: Jogador): number }, j = g.elenco(g.estado.gestor.clubeId!)[3]; expect(m.tetoDeRecemChegado(j)).toBe(Infinity);
    j.chegou = { dia: g.estado.dia, valor: 0 }; expect(m.tetoDeRecemChegado(j)).toBeLessThan(g.mercado.valor(j) * 0.5); j.chegou = { dia: g.estado.dia, valor: 1e6 }; expect(m.tetoDeRecemChegado(j)).toBeCloseTo(1.1e6); g.estado.dia += 370; expect(m.tetoDeRecemChegado(j)).toBe(Infinity);
  });
  it('trocar de clube não leva o orçamento nem as propostas do antigo', () => {
    const g = novo(0), l = g.ligas(), antes = g.orcamento().verba; g.estado.aVenda = ['x']; g.escolherClube(l[l.length - 1].clubes.at(-1)!); expect(g.orcamento().verba).toBeLessThan(antes); expect(g.estado.aVenda).toEqual([]); expect(g.estado.propostas).toEqual([]);
  });
  it('quem já assinou com outro clube não renova nem é vendido no caminho', () => {
    const g = novo(), outro = g.ligas()[0].clubes[5], j = g.elenco(g.estado.gestor.clubeId!)[2], k = deFora(g)[4]; g.estado.preContratos = [j, k].map((x) => ({ jogadorId: x.id, paraId: outro, salario: 1000, anos: 2, dia: g.estado.dia }));
    expect(g.renovar(j.id, 1e7, 3).ok).toBe(false); expect(g.mercado.proporCompra(k.id, 1e9).motivo).toContain('já assinou'); expect(g.negocios.pagarMulta(k.id).ok).toBe(false);
  });
  it('o acordo cai com a janela, e venda só com ela aberta', () => {
    const g = novo(), jan = g.mercado.janelaAtual()!, j = deFora(g, (x) => g.mercado.valor(x) < 2e6)[0]; g.estado.dia = jan.fim; g.orcamento().verba = 1e9; g.clubeDoGestor()!.financas.saldo = 1e9;
    const r = g.mercado.proporCompra(j.id, g.mercado.precoParaMim(j) * 2); expect(r.ok, r.motivo).toBe(true); expect(g.estado.acordos!.at(-1)!.expira).toBe(jan.fim); g.estado.dia++; expect(g.mercado.acordo(j.id)).toBeNull();
  });
  it('jogador sem clube respeita o limite do elenco, que é 50', () => {
    const g = novo(), meu = g.clubeDoGestor()!, livres = Object.values(g.estado.jogadores).filter((j) => !j.clubeId); while (g.elenco(meu.id).length < 36) { deFora(g).at(-1)!.clubeId = meu.id; (g as unknown as { invalidarElencos(): void }).invalidarElencos(); }
    meu.financas.limiteFolha = 1e9; meu.financas.saldo = 1e9; const r = g.contratar(livres[0].id, 1e6, 2, 0, 'titular', true); expect(r.ok, r.motivo).toBe(true);
  });
  it('contrato de um ano assinado com a temporada encerrada vale o ano seguinte', () => { const g = novo(); expect(g.fimDeContratoNovo(1)).toBe(g.estado.temporada); g.estado.calendario.temporadaEncerrada = true; expect(g.fimDeContratoNovo(1)).toBe(g.estado.temporada + 1); });
  it('sem clube não quer dizer parado o ano inteiro: alguns acertam com times do nível deles', () => {
    const g = novo(), conta = () => Object.values(g.estado.jogadores).filter((j) => !j.clubeId && overall(j) >= 56).length, antes = conta(); if (antes < 6) return; for (let i = 0; i < 70; i++) dia(g); expect(conta()).toBeLessThan(antes);
  });
  it('mudar a formação mantém os onze escolhidos', () => {
    const g = novo(), el = g.elenco(g.estado.gestor.clubeId!), t = { ...taticaPadrao(), escalacao: null }, onze = escalar(el, t).titulares, trocado = onze.map((x) => x.jogador.id).sort();
    for (const p of TATICAS_PRONTAS) { const l = manterTitulares(onze, usarPronta(t, p)); expect([...l].sort()).toEqual(trocado); }
  });
  it('o nome completo do clube não vira outro clube no recado', () => {
    const g = novo(), [a, b] = g.ligas()[0].clubes.map((id) => g.clube(id)); b.nomeCurto = 'Porto'; a.nome = 'Clube Atlético Porto Alegrense'; a.nomeCurto = 'Atlético'; expect(clubesCitados(g, 'Bem-vindo ao Clube Atlético Porto Alegrense').map((c) => c.nomeCurto)).toEqual(['Atlético']);
  });
  it('desafio de vencer time maior só aparece quando há jogo contra time maior', () => {
    const g = novo(), meu = g.clubeDoGestor()!; meu.reputacao = 100; for (const c of Object.values(g.estado.clubes)) if (c !== meu) c.reputacao = Math.min(c.reputacao, 90);
    for (let i = 0; i < 40; i++) { g.vivencia.criarDesafios(); expect((g.estado.desafios ?? []).some((d) => d.id === 'favorito')).toBe(false); }
  });
  it('com todos os talentos no máximo, o nível não promete mais ponto', () => {
    const g = novo(); g.estado.gestor.xp = 1e9; expect(g.vivencia.nivel().pontos).toBeGreaterThan(0); g.estado.gestor.talentos = Object.fromEntries(TALENTOS.map((t) => [t.id, t.max])); expect(g.vivencia.nivel().pontos).toBe(0);
  });
  it('quem chegou não sai na mesma janela, nem à venda nem em troca', () => {
    const g = novo(), j = g.elenco(g.estado.gestor.clubeId!)[3], alvo = deFora(g)[3]; j.chegou = { dia: g.estado.dia, valor: 0 }; g.mercado.alternarAVenda(j.id); expect(g.mercado.aVenda(j.id)).toBe(false);
    expect(g.negocios.leituraTroca(j.id, alvo).ok).toBe(false); expect(g.mercado.proporCompra(alvo.id, 1e6, false, { trocaId: j.id }).ok).toBe(false); g.estado.dia = g.mercado.janelaAtual()!.fim + 1; while (!g.mercado.janelaAtual()) g.estado.dia++; expect(g.mercado.recemChegado(j)).toBe(false);
  });
  it('na troca valem a lesão e o pré-contrato, como na venda', () => {
    const g = novo(), j = g.elenco(g.estado.gestor.clubeId!)[3], alvo = deFora(g)[3], cheio = g.negocios.valorDaTroca(j, alvo); j.lesaoDias = 200; expect(g.negocios.valorDaTroca(j, alvo)).toBeLessThan(cheio * 0.6); j.lesaoDias = 0;
    g.estado.preContratos = [{ jogadorId: j.id, paraId: g.ligas()[0].clubes[6], salario: 1, anos: 1, dia: 0 }]; expect(g.negocios.leituraTroca(j.id, alvo).ok).toBe(false);
  });
  it('abrir espaço na folha não gasta a verba de uma compra já acertada, e dá para desistir dela', () => {
    const g = novo(), j = deFora(g, (x) => g.mercado.valor(x) > 5e5)[5]; g.orcamento().verba = 2e7; const antes = g.gestao.divisao().verba; g.estado.acordos = [{ jogadorId: j.id, clubeId: j.clubeId!, valor: 1.5e7, plano: { entrada: 1, parcelas: 0, adiar: false }, expira: g.estado.dia + 5 }];
    expect(g.gestao.divisao().verba).toBe(antes - 1.5e7); g.gestao.dividir(1e12); expect(g.verbaRestante()).toBeGreaterThanOrEqual(1.5e7); g.mercado.desistirDoAcordo(j.id); expect(g.mercado.acordo(j.id)).toBeNull(); expect(g.mercado.separado()).toBe(0);
  });
  it('depois da meia-noite do último dia a janela está fechada', () => { const g = novo(); g.estado.dia = g.mercado.janelaAtual()!.fim; g.estado.fechamento = { dia: g.estado.dia, hora: 24, feed: [], mesas: [], comprei: 0, vendi: 0, acabou: true }; expect(g.mercado.janelaAtual()).toBeNull(); });
  it('cartões contam por competição, e a suspensão é cumprida nela', () => {
    const g = novo(), id = g.estado.gestor.clubeId!, j = g.elenco(id)[3], ps = g.partidasDoClube(id).filter((p) => !p.jogada && p.dia >= g.estado.dia).sort((a, b) => a.dia - b.dia), A = ps[0].competicaoId, B = Object.keys(g.estado.competicoes).find((c) => g.premios.chave(c) !== g.premios.chave(A))!, cartao = (c: string) => g.suspensoes.aposJogo(c, [id], [{ j, amarelos: 1, vermelho: false }], new Set([j.id]));
    cartao(A); cartao(B); cartao(B); g.suspensoes.atualizar(); expect(j.suspensoJogos).toBe(0); cartao(A); expect(g.suspensoes.pendurado(j)).toBe(true); cartao(A); g.suspensoes.atualizar(); expect(j.suspensoJogos).toBe(1);
    g.suspensoes.aposJogo(B, [id], [], new Set()); g.suspensoes.atualizar(); expect(j.suspensoJogos).toBe(1); g.suspensoes.aposJogo(A, [id], [], new Set()); g.suspensoes.atualizar(); expect(j.suspensoJogos).toBe(0);
  });
  it('largar o treino de geral perto do fim e recomeçar não encurta o prazo do próximo', () => {
    const g = novo(), j = g.elenco(g.estado.gestor.clubeId!).filter((x) => g.idade(x) >= 24 && g.idade(x) <= 27).sort((a, b) => overall(a) - overall(b))[0], antes = (j.potBase = j.ocultos.potencial = 90, g.treino.reforco(j).dias); let voltas = 0;
    const T = g.treino as unknown as { somar(j: Jogador, v: number): void }; while (voltas < 5 && g.treino.comecar(j.id, { foco: 'posicao' }).ok) { T.somar(j, 0.9); g.treino.parar(j.id); voltas++; } expect(j.reforcos!.n).toBeCloseTo(4.5, 1); expect(g.treino.reforco(j).dias).toBeGreaterThan(antes * 2);
  });
  it('faltando gente, quem completa o time é a base', () => {
    const g = novo(), id = g.estado.gestor.clubeId!, garotos = new Set(g.base().map((j) => j.id)), el = g.elenco(id); el.slice(9).forEach((j) => { j.lesaoDias = 30; }); const p = g.partidasDoClube(id).find((x) => !x.jogada)!, t = g.entradaTime(id, p).titulares;
    expect(t).toHaveLength(11); expect(new Set(t.map((x) => x.vaga)).size).toBe(11); expect(t.filter((x) => garotos.has(x.jogador.id)).length).toBeGreaterThan(0); expect(g.estado.caixa.some((m) => m.titulo.includes('completou o time'))).toBe(true);
  });
});

describe('achados do veterano e do analista', () => {
  it('campeão estadual tem lugar na copa nacional, e os negócios do seu clube não somem', () => {
    const j = Jogo.novo(pacoteJson as unknown as PacoteUniverso, 21, 'Teste', modo); j.escolherClube(j.ligas()[0].clubes[0]); const e = j.estado, pequenos = Object.values(e.clubes).sort((a, b) => a.reputacao - b.reputacao).map((c) => c.id), campeao = pequenos.find((id) => (e.competicoes[e.clubes[id].divisaoId].pais ?? 'BRA') === 'BRA' && e.competicoes[e.clubes[id].divisaoId].nivel > 1)!;
    const outros = Object.fromEntries(Object.values(e.clubes).filter((c) => (e.competicoes[c.divisaoId].pais ?? 'BRA') === 'BRA').map((c) => [c.id, 'Estadual'])); e.vagasCopaBrasil = { temporada: e.temporada + 1, clubes: { ...outros, [campeao]: 'Estadual' }, campeoes: [campeao] };
    const elite = j.ligas().find((c) => c.nivel === 1)!.clubes.length; expect(j.ordemCopaBrasil('BRA', e.vagasCopaBrasil.clubes).indexOf(campeao)).toBeLessThanOrEqual(elite);
    const eu = j.clubeDoGestor()!, a = Object.values(e.clubes).filter((c) => c.id !== eu.id); const x = j.elenco(a[0].id)[0]; j.mercado.transferir(x, a[0], eu, 1000, { salario: 1000, fim: e.temporada + 1 });
    const y = j.elenco(a[1].id)[0]; for (let i = 0; i < 300; i++) j.mercado.transferir(y, a[1 + (i % 2)], a[2 - (i % 2)], 0, { salario: 1000, fim: e.temporada + 1 });
    expect(e.transferencias!.some((t) => t.paraId === eu.id)).toBe(true); expect(e.transferencias!.length).toBeLessThanOrEqual(251);
  });
  it('em julho o clube da máquina renova os melhores antes de o pré-contrato abrir', () => {
    const j = Jogo.novo(pacoteJson as unknown as PacoteUniverso, 22, 'Teste', modo); j.escolherClube(j.ligas()[0].clubes[0]); const e = j.estado, top = Object.values(e.clubes).filter((c) => c.id !== e.gestor.clubeId).flatMap((c) => [...j.elenco(c.id)].sort((a, b) => overall(b) - overall(a)).slice(0, 11)).filter((x) => j.idade(x) <= 31); for (const x of top) x.contrato = { salario: 5000, fim: e.temporada };
    e.dia = diaDe(e.temporada, 7, 1); j.pre.mensal(); expect(top.filter((x) => x.contrato!.fim > e.temporada).length / top.length).toBeGreaterThan(0.8);
  });
});

describe('elencos da máquina', () => {
  it('ninguém fica sem goleiro nem com posição vazia, mesmo com elenco cheio', () => {
    const g = Jogo.novo(base, 31, 'Teste', modo); g.escolherClube(g.ligas()[0].clubes[0]); const alvo = g.clube(g.ligas()[0].clubes[3]);
    for (const x of g.elenco(alvo.id)) if (x.posicao === 'GOL' || x.posicao === 'PE') { x.posicao = 'MC'; } g.invalidarElencos(); g.completarElencosIA();
    for (const c of Object.values(g.estado.clubes)) { if (c.id === g.estado.gestor.clubeId) continue; const l = g.elenco(c.id), tem = (p: string) => l.filter((x) => x.posicao === p).length; expect(tem('GOL')).toBeGreaterThanOrEqual(2); for (const p of ['ZAG', 'LD', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA']) expect(tem(p), c.nome + ' ' + p).toBeGreaterThan(0); }
  });
});
describe('currículo do gestor', () => {
  it('a demissão guarda os jogos feitos no clube, e o clube novo conta só os seus', () => {
    const g = Jogo.novo(base, 41, 'Teste', modo), l = g.ligas()[0].clubes; g.escolherClube(l[0]); let n = 0; while (n < 6) { const p = g.continuar(); if (p.tipo === 'jogo') { g.jogarDia(); if (p.partida?.competicaoId === g.ligas()[0].id || g.partidasDoClube(l[0]).filter((x) => x.jogada && x.competicaoId === g.ligas()[0].id).length > n) n = g.partidasDoClube(l[0]).filter((x) => x.jogada && x.competicaoId === g.ligas()[0].id).length; } }
    (g as unknown as { demitirGestor(m: string): void }).demitirGestor('Teste'); const h = g.estado.gestor.historico; expect(h.length).toBe(1); expect(h[0].clubeId).toBe(l[0]); expect(h[0].jogos).toBe(n); expect(h[0].vitorias + h[0].empates + h[0].derrotas).toBe(n);
  });
});

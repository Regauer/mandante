import regrasMercado from '../../../dados/mercado.json';
import evolucaoJson from '../../../dados/evolucao.json';
import { clamp, criarRng, derivarSemente } from '../aleatoriedade/rng';
import type { Clube, Competicao, Jogador, PerfilIA, Posicao } from '../entidades/tipos';
import { LISTA_FORMACOES, taticaPadrao } from '../tatica/formacoes';
import { posicoesDeVerdade } from '../desenvolvimento/aprendizado';
import { gerarJogador, type ContextoGerador } from './jogador';
import type { ClubeReal, JogadorReal } from './pacote';

/** Quem já joga em outras posições na vida real chega sabendo. */
const comPosicoes = (j: Jogador) => { posicoesDeVerdade(j); return j; };
/** Composição padrão de um elenco (26 jogadores). */
export const COMPOSICAO_ELENCO: [Posicao, number][] = [
  ['GOL', 3], ['ZAG', 4], ['LD', 2], ['LE', 2], ['VOL', 3], ['MC', 3], ['MEI', 2], ['PD', 2], ['PE', 2], ['ATA', 3],
];

/** Qualidade média (overall) esperada de um titular para a reputação do clube. */
export function qualidadePorReputacao(rep: number): number {
  return 34 + rep * 0.44;
}

function sigla(nome: string): string {
  const partes = nome.split(' ').filter((p) => p.length > 2);
  return (partes[partes.length - 1] ?? nome).slice(0, 3).toUpperCase();
}

export function gerarClube(ctx: ContextoGerador, comp: Competicao, cidade: string, rep: number): Clube {
  const { rng, pacote } = ctx;
  const prefixo = rng.pick(pacote.prefixosClube);
  const nome = `${prefixo} ${cidade}`;
  const cores = rng.pick(pacote.cores);
  const torcida = Math.round(Math.pow(rep / 100, 2.2) * 12000 + rng.range(20, 200)); // milhares
  const capacidade = Math.round(clamp(8000 + Math.pow(rep / 100, 1.6) * 62000 + rng.normal(0, 5000), 6000, 80000) / 500) * 500;
  const perfis: PerfilIA[] = ['formador', 'comprador', 'vendedor', 'conservador', 'apostador'];
  return {
    id: ctx.novoId('c'),
    nome,
    nomeCurto: cidade,
    sigla: sigla(cidade),
    cidade,
    cores,
    reputacao: Math.round(rep),
    torcida,
    estadio: { nome: `${rng.pick(pacote.nomesEstadio)} ${cidade}`, capacidade },
    natureza: rng.chance(0.2) ? 'saf' : 'associativo',
    nivelBase: Math.round(clamp(rep + rng.normal(0, 12), 10, 95)),
    nivelTreino: Math.round(clamp(rep + rng.normal(0, 10), 10, 95)),
    perfilIA: rng.pick(perfis),
    divisaoId: comp.id,
    tatica: taticaPadrao(rng.pick(LISTA_FORMACOES)),
    financas: { saldo: 0, limiteFolha: 0, receitasTemporada: {}, despesasTemporada: {} },
    precoIngresso: Math.round((10 + rep * 0.25) / 5) * 5,
  };
}

/** Cria um clube a partir do pacote de dados reais (o que não é informado é gerado). */
export function clubeReal(ctx: ContextoGerador, comp: Competicao, r: ClubeReal): Clube {
  const { rng } = ctx;
  const perfis: PerfilIA[] = ['formador', 'comprador', 'vendedor', 'conservador', 'apostador'];
  return {
    id: ctx.novoId('c'),
    nome: r.nome,
    nomeCurto: r.nomeCurto,
    sigla: r.sigla,
    cidade: r.cidade,
    cores: r.cores,
    escudo: r.escudo, ...(r.uniforme ? { uniforme: r.uniforme } : {}),
    desenho: r.desenho,
    reputacao: Math.round(r.reputacao),
    torcida: r.torcida,
    estadio: { ...r.estadio },
    natureza: r.natureza ?? 'associativo',
    nivelBase: Math.round(clamp(r.reputacao + rng.normal(0, 10), 10, 95)),
    nivelTreino: Math.round(clamp(r.reputacao + rng.normal(0, 8), 10, 95)),
    perfilIA: rng.pick(perfis),
    divisaoId: comp.id,
    tatica: taticaPadrao(rng.pick(LISTA_FORMACOES)),
    financas: { saldo: 0, limiteFolha: 0, receitasTemporada: {}, despesasTemporada: {} },
    precoIngresso: Math.round((10 + r.reputacao * 0.25) / 5) * 5,
  };
}

/** Elenco real; completa com jovens gerados se faltar gente em alguma posição. */
export function elencoReal(ctx: ContextoGerador, clube: Clube, r: ClubeReal): Jogador[] {
  const { rng } = ctx;
  const elenco = r.jogadores.map((j) => comPosicoes(gerarJogador(ctx, {
    posicao: j.posicao, alvo: j.nivel, idade: ctx.temporada - j.anoNascimento, clubeId: clube.id, real: j,
  })));
  const q = qualidadePorReputacao(clube.reputacao);
  const minimo: [Posicao, number][] = [['GOL', 3], ['ZAG', 3], ['LD', 1], ['LE', 1], ['VOL', 2], ['MC', 2], ['MEI', 1], ['PD', 1], ['PE', 1], ['ATA', 2]];
  for (const [pos, qtd] of minimo) {
    for (let n = elenco.filter((j) => j.posicao === pos).length; n < qtd; n++) {
      const idadeJ = rng.int(17, 20);
      elenco.push(gerarJogador(ctx, { posicao: pos, alvo: q - 12 - (21 - idadeJ) * 2, idade: idadeJ, clubeId: clube.id, bonusPotencial: 6, nacionalidade: r.nacionalidade }));
    }
  }
  // elenco real curto (fonte incompleta): completa até 20 com jogadores do nível do clube
  const ciclo: Posicao[] = ['ZAG', 'MC', 'ATA', 'VOL', 'LD', 'LE', 'MEI', 'PD', 'PE', 'GOL'];
  for (let i = 0; elenco.length < 20; i++) {
    const idadeJ = rng.int(19, 31);
    elenco.push(gerarJogador(ctx, { posicao: ciclo[i % ciclo.length], alvo: q - 6 + rng.int(-4, 3), idade: idadeJ, clubeId: clube.id, nacionalidade: r.nacionalidade }));
  }
  // Elencos reais são maiores e mais estrelados: normaliza o custo inicial ao de um elenco de 26 (equilíbrio calibrado).
  const fator = Math.min(1, COMPOSICAO_ELENCO.reduce((s, [, n]) => s + n, 0) / elenco.length) * 0.9;
  // a folha do clube não muda; dentro dela, quem é melhor leva uma parte maior
  const S = regrasMercado.salarios, comContrato = elenco.filter((j) => j.contrato), folha = comContrato.reduce((s, j) => s + j.contrato!.salario, 0) * fator, peso = (j: Jogador) => Math.pow(j.contrato!.salario, S.expoente), pesos = comContrato.reduce((s, j) => s + peso(j), 0);
  for (const j of comContrato) j.contrato!.salario = Math.max(S.minimo, Math.round((folha * peso(j)) / pesos / 500) * 500);
  return elenco;
}

/** Gera o elenco completo de um clube, coerente com a reputação. */
const JOIAS = evolucaoJson.joiasEscondidas;
export function gerarElenco(ctx: ContextoGerador, clube: Clube, nacionalidade?: string): Jogador[] {
  const { rng } = ctx;
  const q = qualidadePorReputacao(clube.reputacao), sorte = criarRng(derivarSemente(rng.estado(), clube.id, 'joias')); // sorteio à parte: as joias não mudam o resto do mundo
  const elenco: Jogador[] = [];
  for (const [pos, qtd] of COMPOSICAO_ELENCO) {
    for (let i = 0; i < qtd; i++) {
      const titular = i === 0 || (i === 1 && ['ZAG', 'MC', 'ATA', 'VOL'].includes(pos));
      const reserva = i >= 2 || (!titular && i >= 1);
      const idadeJ = Math.round(clamp(rng.normal(reserva && rng.chance(0.4) ? 21 : 26.5, 4), 17, 37));
      let alvo = titular ? q + rng.normal(0, 4) : q - 5 + rng.normal(0, 5);
      if (idadeJ <= 20) alvo -= (21 - idadeJ) * 2.5;
      if (idadeJ >= 33) alvo -= (idadeJ - 32) * 1.5;
      const joia = idadeJ <= JOIAS.idadeMaxima && sorte.chance(JOIAS.chance) ? sorte.range(JOIAS.bonus[0], JOIAS.bonus[1]) : 0;
      elenco.push(gerarJogador(ctx, { posicao: pos, alvo, idade: idadeJ, clubeId: clube.id, nacionalidade, bonusPotencial: joia }));
    }
  }
  return elenco;
}

export function folhaSalarial(jogadores: Jogador[]): number {
  return jogadores.reduce((s, j) => s + (j.contrato?.salario ?? 0) * (j.emprestimo?.paga ?? 1), 0);
}

/** Receita mensal estimada (sem bilheteria) — base do limite de folha. */
export function receitaMensalBase(clube: Clube, comp: Competicao): number {
  return comp.cotaTvMensalBase + comp.cotaTvPorReputacao * clube.reputacao + patrocinioMensal(clube) + socioMensal(clube);
}

export function patrocinioMensal(clube: Clube): number {
  return Math.round(clube.reputacao * clube.reputacao * 90);
}

export function socioMensal(clube: Clube): number {
  return Math.round(clube.torcida * 12);
}

export function custoEstruturaMensal(clube: Clube): number {
  return Math.round(200000 + clube.reputacao * 6000 + (clube.nivelBase + clube.nivelTreino) * 2000);
}

/** Jogadores livres iniciais (mercado sem contrato). */
/** Quem está sem clube de verdade, segundo o pacote. */
export function livresReais(ctx: ContextoGerador, l: JogadorReal[]): Jogador[] {
  return l.map((r) => ({ ...comPosicoes(gerarJogador(ctx, { posicao: r.posicao, alvo: r.nivel, idade: ctx.temporada - r.anoNascimento, clubeId: null, real: r })), exClube: r.exClube, ritmo: 35 })); // parado: chega sem ritmo de jogo
}

export function gerarLivres(ctx: ContextoGerador, quantidade: number): Jogador[] {
  const { rng } = ctx;
  const lista: Jogador[] = [];
  const posicoes = COMPOSICAO_ELENCO.flatMap(([p, n]) => Array(n).fill(p) as Posicao[]);
  for (let i = 0; i < quantidade; i++) {
    const pos = rng.pick(posicoes);
    const idadeJ = Math.round(clamp(rng.normal(27, 5), 18, 36));
    const alvo = clamp(rng.normal(52, 9), 30, 74);
    lista.push(gerarJogador(ctx, { posicao: pos, alvo, idade: idadeJ, clubeId: null }));
  }
  return lista;
}

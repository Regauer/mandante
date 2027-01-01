import { cru, escalar } from '../entidades/escala';
import regrasMercado from '../../../dados/mercado.json';
import { clamp, type Rng, hashString } from '../aleatoriedade/rng';
import { overallAtributos, PESOS_POSICAO } from '../entidades/overall';
import {
  ATR_FISICOS, ATR_GOLEIRO, ATR_JOGO, ATR_OCULTOS, ATR_PERSONALIDADE,
  type AtributoJogo, type Atributos, type Jogador, type Personalidade, type Posicao, type Ocultos,
} from '../entidades/tipos';
import { PERFIL_POSICAO } from '../entidades/perfis';
import { CARACTERISTICAS, type Caracteristica } from '../entidades/caracteristicas';
import type { PacoteUniverso } from './pacote';

export interface ContextoGerador {
  rng: Rng;
  pacote: PacoteUniverso;
  novoId: (prefixo: string) => string;
  temporada: number;
  /** Multiplica a largura da faixa de potencial (modo de jogo). */
  larguraOlheiro?: number;
}

const ALTURA: Record<Posicao, [number, number]> = {
  GOL: [189, 5], ZAG: [186, 5], LD: [175, 5], LE: [175, 5], VOL: [180, 5],
  MC: [177, 6], MEI: [174, 6], PD: [173, 6], PE: [173, 6], ATA: [181, 6],
};

const SECUNDARIAS: Record<Posicao, Posicao[]> = {
  GOL: [], ZAG: ['VOL', 'LD', 'LE'], LD: ['PD', 'LE', 'ZAG'], LE: ['PE', 'LD', 'ZAG'], VOL: ['MC', 'ZAG'],
  MC: ['VOL', 'MEI'], MEI: ['MC', 'ATA', 'PD', 'PE'], PD: ['PE', 'MEI', 'ATA', 'LD'], PE: ['PD', 'MEI', 'ATA', 'LE'], ATA: ['MEI', 'PD', 'PE'],
};

const ATR_GOL_SET = new Set<string>(ATR_GOLEIRO);
const FISICOS_RAPIDOS = new Set<string>(['velocidade', 'aceleracao', 'agilidade']);

/** Importância 0–1 de cada atributo para a posição. */
function importancias(pos: Posicao): Record<AtributoJogo, number> {
  const pesos = PESOS_POSICAO[pos];
  const max = Math.max(...Object.values(pesos).map((v) => v ?? 0));
  const out = {} as Record<AtributoJogo, number>;
  for (const a of ATR_JOGO) out[a] = (pesos[a] ?? 0) / max;
  return out;
}
const IMPORTANCIAS = Object.fromEntries(
  (Object.keys(PESOS_POSICAO) as Posicao[]).map((p) => [p, importancias(p)]),
) as Record<Posicao, Record<AtributoJogo, number>>;

/**
 * Gera atributos coerentes com a posição e com um overall-alvo.
 * Atributos importantes ficam acima do alvo; irrelevantes, abaixo; goleiros têm atributos de linha baixos e vice-versa.
 */
export function gerarAtributos(rng: Rng, pos: Posicao, alvo: number, idade: number): Atributos {
  const imp = IMPORTANCIAS[pos];
  const atr = {} as Atributos;
  for (const a of ATR_JOGO) {
    const ehGol = ATR_GOL_SET.has(a);
    let v: number;
    if (pos !== 'GOL' && ehGol) v = rng.normal(14, 5);
    else if (imp[a] > 0) v = alvo + (imp[a] - 0.35) * 18 + rng.normal(0, 5.5);
    else v = Math.max(9 + rng.next() * 8, alvo * (1 + (PERFIL_POSICAO[pos][a] ?? -8) / 75) + rng.normal(0, 6.5));
    if (a === 'forca' && idade < 21) v -= (21 - idade) * 2;
    if (FISICOS_RAPIDOS.has(a) && idade > 30) v -= (idade - 30) * 2;
    if ((a === 'decisoes' || a === 'posicionamento' || a === 'compostura') && idade > 27) v += (idade - 27) * 0.8;
    atr[a] = v;
  }
  // Ajuste fino: desloca os atributos relevantes para o overall bater o alvo.
  // Acima de 88 cada ponto custa o dobro: ninguém tem 99 em tudo, nem os craques.
  for (const a of ATR_JOGO) if (atr[a] > 88) atr[a] = 88 + (atr[a] - 88) * 0.5;
  for (let i = 0; i < 4; i++) {
    const delta = alvo - overallAtributos(atr, pos);
    for (const a of ATR_JOGO) if (imp[a] > 0) atr[a] = clamp(atr[a] + delta, 1, 97);
  }
  for (const a of ATR_JOGO) atr[a] = Math.round(clamp(atr[a], 1, 99));
  return atr;
}

function gerarPersonalidade(rng: Rng): Personalidade {
  const p = {} as Personalidade;
  for (const a of ATR_PERSONALIDADE) p[a] = Math.round(clamp(rng.normal(55, 18), 1, 99));
  return p;
}

/** Margem de crescimento possível por idade (sorteio assimétrico: a maioria cresce pouco). */
function margemPotencial(rng: Rng, idade: number): number {
  const teto = idade <= 17 ? 34 : idade <= 19 ? 28 : idade <= 21 ? 20 : idade <= 23 ? 12 : idade <= 25 ? 6 : idade <= 27 ? 2 : 0;
  const u = rng.next();
  return teto * (0.15 + 0.85 * u * u);
}

export function gerarOcultos(rng: Rng, alvo: number, idade: number, bonusPotencial = 0): Ocultos {
  const o = {} as Ocultos;
  for (const a of ATR_OCULTOS) o[a] = Math.round(clamp(rng.normal(55, 17), 1, 99));
  o.potencial = Math.round(clamp(alvo + margemPotencial(rng, idade) + bonusPotencial, alvo, 96));
  return o;
}

/** Nomes e sobrenomes por nacionalidade, tirados dos jogadores estrangeiros do próprio pacote (combinados ao acaso). */
const nomesPorNacao = new WeakMap<PacoteUniverso, Map<string, { nomes: string[]; sobrenomes: string[] }>>();
function nomesDaNacao(pacote: PacoteUniverso, nacao?: string) {
  if (!nacao || nacao === pacote.nacionalidade) return null;
  let m = nomesPorNacao.get(pacote);
  if (!m) {
    m = new Map();
    for (const c of pacote.clubesReais ?? []) for (const j of c.jogadores) {
      const p = j.nome.split(' ').filter((x) => x.length > 2);
      if (p.length < 2) continue;
      const l = m.get(j.nacionalidade) ?? m.set(j.nacionalidade, { nomes: [], sobrenomes: [] }).get(j.nacionalidade)!;
      l.nomes.push(p[0]); l.sobrenomes.push(p[p.length - 1]);
    }
    nomesPorNacao.set(pacote, m);
  }
  const l = m.get(nacao);
  return l && l.nomes.length >= 12 ? l : null;
}

/** Nomes que já têm dono: os jogadores do pacote e, no mundo inventado, o resumo numérico dos conhecidos de verdade (o nome em si não vai no pacote). */
const comDono = new WeakMap<PacoteUniverso, Set<number>>(), semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function temDono(pacote: PacoteUniverso, nome: string): boolean {
  let s = comDono.get(pacote); if (!s) { s = new Set(pacote.evitar ?? []); for (const c of pacote.clubesReais ?? []) for (const j of c.jogadores) for (const n of [j.nome, j.apelido]) if (n?.includes(' ')) s.add(hashString(semAcento(n))); comDono.set(pacote, s); }
  return s.has(hashString(semAcento(nome)));
}
/** Nome de garoto criado pelo jogo: sorteia de novo quando sai o de alguém conhecido. */
export function nomeAleatorio(rng: Rng, pacote: PacoteUniverso, nacao?: string): { nome: string; apelido: string } {
  let n = sortearNome(rng, pacote, nacao); for (let t = 0; t < 12 && (temDono(pacote, n.nome) || temDono(pacote, n.apelido)); t++) n = sortearNome(rng, pacote, nacao);
  return n;
}
function sortearNome(rng: Rng, pacote: PacoteUniverso, nacao?: string): { nome: string; apelido: string } {
  const fora = nomesDaNacao(pacote, nacao);
  if (fora) { const n = rng.pick(fora.nomes), s = rng.pick(fora.sobrenomes); return { nome: `${n} ${s}`, apelido: rng.chance(0.5) ? `${n[0]}. ${s}` : `${n} ${s}` }; }
  const prenome = rng.pick(pacote.nomes);
  const sobrenome = rng.pick(pacote.sobrenomes);
  const usaSobrenome = rng.chance(0.45);
  const apelido = usaSobrenome ? `${prenome[0]}. ${sobrenome}` : prenome;
  const meio = rng.chance(0.5) ? ` ${rng.pick(pacote.sobrenomes)}` : '';
  return { nome: `${prenome}${meio} ${sobrenome}`, apelido };
}

const S = regrasMercado.salarios;
export function salarioPorOverall(geral: number, idade: number): number {
  const ovr = cru(geral);
  const base = 430 * Math.exp(0.09 * ovr) * (ovr >= 58 ? 1 : Math.max(0.22, 1 - (58 - ovr) * 0.05));
  const fatorIdade = idade < 21 ? S.jovem + (1 - S.jovem) * clamp((ovr - S.jovemDe) / (S.jovemCheio - S.jovemDe), 0, 1) : idade > 32 ? 0.85 : 1;
  return Math.round((base * fatorIdade) / 500) * 500;
}

export interface OpcoesJogador {
  /** Nacionalidade de quem é gerado (ausente: a do pacote). */
  nacionalidade?: string;
  posicao: Posicao;
  alvo: number;
  idade: number;
  clubeId: string | null;
  bonusPotencial?: number;
  anosContrato?: number;
  /** Dados de um jogador real (pacote de dados reais). O que faltar é gerado. */
  real?: DadosReais;
}

export interface DadosReais {
  nome: string;
  apelido: string;
  nacionalidade: string;
  altura?: number;
  peso?: number;
  pe?: 'D' | 'E' | 'A';
  secundarias?: Partial<Record<Posicao, number>>;
  caracteristicas?: Caracteristica[];
  /** O estilo veio de descrições públicas (e não de estimativa). */
  estiloReal?: boolean;
  /** Teto estimado pela pesquisa (1–100). */
  potencial?: number;
  /** Atributos acima e abaixo do nível do jogador. */
  atributosFortes?: string[];
  atributosFracos?: string[];
  comoJoga?: string;
  contratoAte?: number;
  /** O ano veio de um conjunto geral, não de pesquisa sobre ele. */
  contratoDoConjunto?: boolean;
  confianca?: 'alta' | 'média' | 'baixa';
  /** O texto de "como joga" foi deduzido do físico (sem descrição pública). */
  estiloDeduzido?: boolean;
  /** Procedência do dado (ex.: wd:Q123, en:Página da Wikipedia). */
  ref?: string;
  foto?: string;
  numero?: number;
  auge?: number; desdeClube?: number; clubesNaCarreira?: number;
}

/** Puxa os atributos fortes para cima e os fracos para baixo, em torno da média do jogador. */
export function aplicarFortesFracos(atr: Atributos, pos: Posicao, fortes: string[] = [], fracos: string[] = []) {
  const chaves = Object.keys(atr) as (keyof Atributos)[];
  const media = overallAtributos(atr, pos) - 2;
  for (const f of fortes) { const k = f as keyof Atributos; if (chaves.includes(k)) atr[k] = Math.round(clamp(Math.max(atr[k], media + 9), 1, 99)); }
  for (const f of fracos) { const k = f as keyof Atributos; if (chaves.includes(k)) atr[k] = Math.round(clamp(Math.min(atr[k], media - 9), 1, 99)); }
}

/** Atributos que cada característica exige: o estilo real puxa esses atributos para cima. */
export const ATRIBUTOS_DA_CARACTERISTICA: Record<Caracteristica, (keyof Atributos)[]> = {
  caiPelasPontas: ['cruzamento', 'velocidade'], chegaNaArea: ['finalizacao', 'antecipacao'], armadorRecuado: ['passe', 'visao'],
  pivo: ['forca', 'cabeceio', 'primeiroToque'], atacaEspaco: ['velocidade', 'aceleracao', 'antecipacao'], driblador: ['drible', 'agilidade'],
  chuteDeLonge: ['chuteLonge', 'tecnica'], cabeceador: ['cabeceio', 'impulsao'], lateralApoiador: ['cruzamento', 'resistencia'],
  marcadorImplacavel: ['marcacao', 'desarme', 'agressividade'], garcom: ['visao', 'passe', 'criatividade'], oportunista: ['finalizacao', 'antecipacao', 'compostura'],
  cadenciador: ['passe', 'compostura', 'primeiroToque'], lider: ['lideranca', 'determinacao'],
  saiJogando: ['distribuicao', 'compostura'], pegadorPenalti: ['defesaPenaltis'], donoDaArea: ['saidaGol', 'jogoAereo'], reflexoDeGato: ['reflexos', 'tempoReacao'],
  zagueiroConstrutor: ['passe', 'compostura', 'tecnica'], antecipa: ['antecipacao', 'posicionamento'], xerife: ['forca', 'cabeceio', 'agressividade'],
  lateralPorDentro: ['passe', 'tecnica', 'decisoes'], lateralMarcador: ['marcacao', 'posicionamento'], incansavel: ['resistencia', 'trabalhoEquipe'], marcaNaFrente: ['trabalhoEquipe', 'resistencia', 'agressividade'],
  bolaParada: ['bolasParadas', 'cruzamento'], cortaParaDentro: ['drible', 'chuteLonge', 'finalizacao'], vaiAoFundo: ['cruzamento', 'velocidade', 'drible'], carregaABola: ['velocidade', 'drible', 'equilibrio'],
  falsoNove: ['passe', 'visao', 'primeiroToque'], dePrimeira: ['finalizacao', 'coordenacao'], viraOJogo: ['visao', 'passe'],
};

/** Garante que os atributos ligados a cada característica fiquem acima da média do jogador. */
export function reforcarCaracteristicas(atr: Atributos, pos: Posicao, car: Caracteristica[]) {
  const media = overallAtributos(atr, pos) - 3;
  for (const c of car) for (const a of ATRIBUTOS_DA_CARACTERISTICA[c]) atr[a] = Math.round(clamp(Math.max(atr[a], media + 6), 1, 99));
}

/** Físico, estilo e pontos fortes mudam o DESENHO do jogador, não o GER: desloca por igual os atributos que pesam na posição. */
/** Liderança de um jogador real: idade, tempo de casa e nível contam; quem é descrito como líder fica no topo. Uma parte pequena é da pessoa. */
export function liderancaReal(r: { nome: string; anoNascimento: number; nivel: number; desdeClube?: number; caracteristicas?: readonly string[] }, temporada: number): number {
  const idade = temporada - r.anoNascimento, casa = r.desdeClube ? Math.min(6, Math.max(0, temporada - r.desdeClube)) : 0, seu = (hashString(r.nome) % 13) - 6, lider = r.caracteristicas?.includes('lider');
  return Math.round(clamp(30 + Math.min(14, Math.max(0, idade - 18)) * 1.7 + casa * 2 + (r.nivel - 65) * 0.4 + seu + (lider ? 22 : 0), lider ? 78 : 20, lider ? 95 : 76));
}
export function recentrar(atr: Atributos, pos: Posicao, alvo: number) {
  const chaves = Object.keys(PESOS_POSICAO[pos]) as AtributoJogo[];
  for (let i = 0; i < 6; i++) {
    const delta = alvo - overallAtributos(atr, pos);
    if (Math.abs(delta) < 0.3) break;
    for (const a of chaves) atr[a] = clamp(atr[a] + delta, 1, 98);
  }
  for (const a of chaves) atr[a] = Math.round(atr[a]);
}

/** Sem data pesquisada: quantos anos faltam de contrato (1 = acaba nesta temporada). */
const PRAZO = [0.15, 0.3, 0.3, 0.25];
export function gerarJogador(ctx: ContextoGerador, op: OpcoesJogador): Jogador {
  const { rng, pacote } = ctx;
  const real = op.real;
  const { nome, apelido } = real ?? nomeAleatorio(rng, pacote, op.nacionalidade);
  const [hMedia, hDesvio] = ALTURA[op.posicao];
  const altura = real?.altura ?? Math.round(clamp(rng.normal(hMedia, hDesvio), 160, 205));
  const bruto = clamp(op.alvo, 15, 92), alvo = escalar(bruto);
  const atr = gerarAtributos(rng, op.posicao, alvo, op.idade);
  const peso = real?.peso ?? Math.round(altura - 100 - rng.range(-4, 12));
  aplicarFisico(atr, altura, peso, hMedia);

  let secundarias: Jogador['secundarias'] = {};
  if (real?.secundarias) secundarias = { ...real.secundarias };
  else for (const s of SECUNDARIAS[op.posicao]) {
    if (rng.chance(0.4)) secundarias[s] = Math.round(rng.range(50, 90));
  }
  const caracteristicas = real?.caracteristicas ?? sortearCaracteristicas(rng, op.posicao, atr);
  if (real?.caracteristicas) reforcarCaracteristicas(atr, op.posicao, caracteristicas);
  if (real) aplicarFortesFracos(atr, op.posicao, real.atributosFortes, real.atributosFracos);
  recentrar(atr, op.posicao, alvo);
  // limite do corpo: nem o melhor dos muito altos gira como um baixinho
  if (altura > 182 && op.posicao !== 'GOL') { atr.agilidade = Math.min(atr.agilidade, Math.round(96 - (altura - 180) * 1.3)); atr.equilibrio = Math.min(atr.equilibrio, Math.round(96 - (altura - 180) * 0.9)); }
  const ocultos = gerarOcultos(rng, bruto, op.idade, op.bonusPotencial ?? 0);
  if (real?.potencial) ocultos.potencial = Math.round(clamp(Math.max(real.potencial, bruto), bruto, 97));
  ocultos.potencial = Math.round(Math.max(alvo, escalar(ocultos.potencial)));
  const pe: Jogador['pe'] = real?.pe ?? (op.posicao === 'LE' || op.posicao === 'PE'
    ? (rng.chance(0.7) ? 'E' : 'D')
    : rng.chance(0.75) ? 'D' : rng.chance(0.8) ? 'E' : 'A');

  const anos = op.anosContrato ?? rng.weighted([1, 2, 3, 4], (n) => PRAZO[n - 1]); if (real) atr.lideranca = liderancaReal({ ...real, nome, anoNascimento: ctx.temporada - op.idade, nivel: alvo }, ctx.temporada);
  const j: Jogador = {
    id: ctx.novoId('j'),
    nome,
    apelido,
    nacionalidade: real?.nacionalidade ?? op.nacionalidade ?? pacote.nacionalidade,
    anoNascimento: ctx.temporada - op.idade,
    altura,
    peso,
    pe,
    posicao: op.posicao,
    secundarias,
    atr,
    caracteristicas,
    ...(real?.estiloReal ? { estiloReal: true } : {}),
    ...(real?.comoJoga ? { comoJoga: real.comoJoga } : {}),
    ...(real?.estiloDeduzido ? { estiloDeduzido: true } : {}),
    ...(real?.atributosFortes?.length ? { fortes: real.atributosFortes } : {}),
    ...(real?.atributosFracos?.length ? { fracos: real.atributosFracos } : {}),
    ...(real?.confianca ? { confiancaDados: real.confianca } : {}),
    ...(real ? {} : { inventado: true }),
    ...(real?.foto ? { foto: real.foto } : {}), ...(real?.numero ? { numero: real.numero } : {}),
    ...(real?.auge ? { auge: real.auge } : {}),
    ...(real?.desdeClube ? { desdeClube: real.desdeClube } : {}),
    ...(real?.clubesNaCarreira ? { clubesNaCarreira: real.clubesNaCarreira } : {}),
    pers: gerarPersonalidade(rng),
    ocultos,
    clubeId: op.clubeId,
    contrato: op.clubeId ? { salario: salarioPorOverall(Math.round(overallAtributos(atr, op.posicao)), op.idade), fim: real?.contratoAte && real.contratoAte >= ctx.temporada ? real.contratoAte : ctx.temporada + anos - 1 } : null, ...(op.clubeId && real?.contratoAte === ctx.temporada && !real.contratoDoConjunto ? { contratoCerto: true } : {}),
    condicao: 100,
    moral: 65,
    lesaoDias: 0,
    lesaoNome: null,
    suspensoJogos: 0,
    temporada: estatVazia(),
    minutosRef: 0,
    historico: [],
    potEstimado: [0, 0],
  };
  j.potEstimado = estimarPotencial(rng, j, ctx.temporada, ctx.larguraOlheiro);
  return j;
}

/**
 * Altura e peso mexem no físico: mais alto ⇒ melhor no alto e mais força; mais pesado para a altura ⇒
 * mais força e equilíbrio, menos aceleração e agilidade. Usado pelo gerador e pelo importador de dados reais.
 */
export function aplicarFisico(atr: Atributos, altura: number, peso: number, alturaMedia = 178) {
  const dAlt = altura - alturaMedia;
  const imc = peso / Math.pow(altura / 100, 2);
  const dImc = imc - 23; // referência de atleta
  const aj = (a: AtributoJogo, v: number) => { atr[a] = Math.round(clamp(atr[a] + v, 1, 99)); };
  aj('cabeceio', dAlt * 0.6);
  aj('jogoAereo', dAlt * 0.6);
  aj('alcance', dAlt * 0.4);
  aj('impulsao', dAlt * 0.25);
  aj('forca', dAlt * 0.3 + dImc * 2);
  aj('equilibrio', dImc * 1);
  // centro de gravidade: quem é muito alto gira e arranca pior, quem é baixo muda de direção mais rápido (goleiros se comparam entre si)
  const alto = altura - (alturaMedia >= 186 ? alturaMedia : 178);
  aj('agilidade', -alto * 0.85 - dImc * 1.5);
  aj('equilibrio', -alto * 0.45);
  aj('drible', -alto * 0.3);
  aj('aceleracao', -alto * 0.35 - dImc * 1.2);
}

type RegraCarac = { c: Caracteristica; nota: (a: Atributos) => number };
const REGRAS_CARAC: RegraCarac[] = [
  { c: 'caiPelasPontas', nota: (a) => (a.cruzamento + a.velocidade + a.drible) / 3 },
  { c: 'chegaNaArea', nota: (a) => (a.finalizacao + a.antecipacao + a.aceleracao) / 3 },
  { c: 'armadorRecuado', nota: (a) => (a.passe + a.visao + a.decisoes) / 3 },
  { c: 'pivo', nota: (a) => (a.forca + a.cabeceio + a.primeiroToque) / 3 },
  { c: 'atacaEspaco', nota: (a) => (a.velocidade + a.aceleracao + a.antecipacao) / 3 },
  { c: 'driblador', nota: (a) => (a.drible + a.agilidade + a.tecnica) / 3 },
  { c: 'chuteDeLonge', nota: (a) => a.chuteLonge },
  { c: 'cabeceador', nota: (a) => (a.cabeceio + a.impulsao) / 2 },
  { c: 'lateralApoiador', nota: (a) => (a.cruzamento + a.resistencia + a.velocidade) / 3 },
  { c: 'marcadorImplacavel', nota: (a) => (a.marcacao + a.agressividade + a.determinacao) / 3 },
  { c: 'garcom', nota: (a) => (a.visao + a.passe + a.criatividade) / 3 },
  { c: 'oportunista', nota: (a) => (a.antecipacao + a.compostura + a.finalizacao) / 3 },
  { c: 'cadenciador', nota: (a) => (a.passe + a.compostura + a.primeiroToque) / 3 },
  { c: 'lider', nota: (a) => a.lideranca },
  { c: 'saiJogando', nota: (a) => (a.distribuicao + a.compostura) / 2 },
  { c: 'pegadorPenalti', nota: (a) => a.defesaPenaltis },
  { c: 'donoDaArea', nota: (a) => (a.saidaGol + a.jogoAereo) / 2 },
  { c: 'reflexoDeGato', nota: (a) => (a.reflexos + a.tempoReacao) / 2 },
  { c: 'zagueiroConstrutor', nota: (a) => (a.passe + a.compostura + a.tecnica) / 3 },
  { c: 'antecipa', nota: (a) => (a.antecipacao + a.posicionamento) / 2 },
  { c: 'xerife', nota: (a) => (a.forca + a.cabeceio + a.agressividade) / 3 },
  { c: 'lateralPorDentro', nota: (a) => (a.passe + a.tecnica + a.decisoes) / 3 },
  { c: 'lateralMarcador', nota: (a) => (a.marcacao + a.posicionamento + a.desarme) / 3 },
  { c: 'incansavel', nota: (a) => (a.resistencia + a.trabalhoEquipe) / 2 },
  { c: 'marcaNaFrente', nota: (a) => (a.trabalhoEquipe + a.resistencia + a.agressividade) / 3 },
  { c: 'bolaParada', nota: (a) => a.bolasParadas },
  { c: 'cortaParaDentro', nota: (a) => (a.drible + a.chuteLonge + a.finalizacao) / 3 },
  { c: 'vaiAoFundo', nota: (a) => (a.cruzamento + a.velocidade + a.drible) / 3 },
  { c: 'carregaABola', nota: (a) => (a.velocidade + a.drible + a.equilibrio) / 3 },
  { c: 'falsoNove', nota: (a) => (a.passe + a.visao + a.primeiroToque) / 3 },
  { c: 'dePrimeira', nota: (a) => (a.finalizacao + a.coordenacao) / 2 },
  { c: 'viraOJogo', nota: (a) => (a.visao + a.passe) / 2 },
];

/** Sorteia 0–3 características coerentes com a posição e com os pontos fortes do jogador. */
export function sortearCaracteristicas(rng: Rng, pos: Posicao, atr: Atributos): Caracteristica[] {
  const media = overallAtributos(atr, pos) - 4;
  const candidatas = REGRAS_CARAC
    .filter((r) => (CARACTERISTICAS[r.c].posicoes as readonly Posicao[]).includes(pos))
    .map((r) => ({ c: r.c, forca: r.nota(atr) - media }))
    .filter((r) => r.forca > 2);
  const escolhidas: Caracteristica[] = [];
  const qtd = rng.weighted([0, 1, 2, 3], (n) => [1.5, 4, 3, 1][n]);
  while (escolhidas.length < qtd && candidatas.length > 0) {
    const r = rng.weighted(candidatas, (x) => x.forca);
    escolhidas.push(r.c);
    candidatas.splice(candidatas.indexOf(r), 1);
  }
  return escolhidas;
}

export function estatVazia() {
  return { jogos: 0, minutos: 0, gols: 0, assistencias: 0, notaSoma: 0, amarelos: 0, vermelhos: 0 };
}

/** Estimativa do olheiro: faixa em volta do potencial real, mais larga para jovens. */
export function estimarPotencial(rng: Rng, j: Jogador, temporada: number, multLargura = 1): [number, number] {
  const idade = temporada - j.anoNascimento;
  const atual = Math.round(overallAtributos(j.atr, j.posicao));
  const largura = (idade <= 19 ? 12 : idade <= 22 ? 8 : idade <= 25 ? 4 : 2) * multLargura;
  const erro = rng.normal(0, largura / 3);
  const centro = j.ocultos.potencial + erro;
  const min = Math.max(atual, Math.round(centro - largura / 2));
  const max = Math.max(min, Math.round(centro + largura / 2));
  return [min, Math.min(99, max)];
}

export function idade(j: Jogador, temporada: number): number {
  return temporada - j.anoNascimento;
}

export const FISICOS = ATR_FISICOS;

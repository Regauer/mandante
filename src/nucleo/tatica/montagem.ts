/** Utilitários de quem monta o time: táticas prontas, escalações por objetivo e a força de cada setor. */
import prontas from '../../../dados/taticas-prontas.json';
import { overall } from '../entidades/overall';
import type { Jogador, Tatica } from '../entidades/tipos';
import { encaixeContra, qualidadeDaChance } from './efeitos';
import { escalar, valorNaVaga, type Titular } from './escalacao';
import { vagasDaTatica, type Vaga } from './formacoes';

export type TaticaPronta = Pick<Tatica, 'formacao' | 'posicoes' | 'estilo' | 'mentalidade' | 'pressao' | 'linha' | 'ritmo'> & { id: string; nome: string; desenho: string; descricao: string };
export const TATICAS_PRONTAS = prontas as unknown as TaticaPronta[];

/** Troca o desenho e o jeito de jogar; capitão, cobradores e banco ficam. O time é escalado de novo para o desenho novo. */
export function usarPronta(t: Tatica, p: Omit<TaticaPronta, 'id' | 'nome' | 'desenho' | 'descricao'>): Tatica {
  const { formacao, estilo, mentalidade, pressao, linha, ritmo } = p;
  return { ...t, formacao, estilo, mentalidade, pressao, linha, ritmo, posicoes: p.posicoes ? p.posicoes.map((v) => ({ ...v })) : null, escalacao: null };
}
/** Mesmos onze no desenho novo: cada um vai para a vaga em que rende mais. Quem ficaria muito fora de posição dá lugar a um reserva dela. */
export function manterTitulares(titulares: Titular[], t: Tatica, reservas: Jogador[] = []): (string | null)[] {
  const vagas = vagasDaTatica(t), r: (string | null)[] = vagas.map(() => null), sobram = titulares.map((x) => x.jogador);
  const pares = vagas.flatMap((v, i) => sobram.filter((j) => (v.pos === 'GOL') === (j.posicao === 'GOL')).map((j) => ({ i, j, n: valorNaVaga(j, v.pos) }))).sort((a, b) => b.n - a.n), postos = new Set<string>();
  for (const p of pares) if (!r[p.i] && !postos.has(p.j.id)) { r[p.i] = p.j.id; postos.add(p.j.id); }
  const de = new Map([...sobram, ...reservas].map((j) => [j.id, j]));
  vagas.forEach((v, i) => { const j = r[i] ? de.get(r[i]!) : null, atual = j ? valorNaVaga(j, v.pos) : 0; if (j && atual >= valorNaVaga(j, j.posicao) - 12) return; const melhor = reservas.filter((x) => !r.includes(x.id) && (x.posicao === 'GOL') === (v.pos === 'GOL')).sort((a, b) => valorNaVaga(b, v.pos) - valorNaVaga(a, v.pos))[0]; if (melhor && valorNaVaga(melhor, v.pos) > atual + 6) r[i] = melhor.id; });
  return r;
}
export const mesmaTatica = (t: Tatica, p: TaticaPronta) => t.formacao === p.formacao && (t.estilo ?? 'equilibrado') === p.estilo && t.mentalidade === p.mentalidade && t.pressao === p.pressao && t.linha === p.linha && t.ritmo === p.ritmo
  && vagasDaTatica(t).every((v, i) => { const q = vagasDaTatica(p as unknown as Tatica)[i]; return Math.abs(v.x - q.x) < 0.05 && Math.abs(v.y - q.y) < 0.05; });

const media = (l: number[]) => (l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : 0);
/** Força de cada setor pelo que cada um rende na função em que está. */
export function setores(titulares: Titular[], vagas: Vaga[]) {
  const nota = (serve: (v: Vaga) => boolean) => media(titulares.filter((x) => serve(vagas[x.vaga])).map((x) => overall(x.jogador, vagas[x.vaga].pos)));
  return { ataque: nota((v) => v.pos === 'ATA' || ((v.pos === 'PD' || v.pos === 'PE') && v.x >= 6.6)), meio: nota((v) => ['VOL', 'MC', 'MEI'].includes(v.pos) || ((v.pos === 'PD' || v.pos === 'PE') && v.x < 6.6)), defesa: nota((v) => ['GOL', 'ZAG', 'LD', 'LE'].includes(v.pos)), geral: nota(() => true) };
}
/** Geral médio que o elenco alcança num desenho, com a melhor escalação para ele. */
export function encaixe(elenco: Jogador[], t: Tatica): number { const x = { ...t, escalacao: null }; return setores(escalar(elenco, x).titulares, vagasDaTatica(x)).geral; }

/**
 * Tática pronta para enfrentar o adversário. Contra um time bem mais forte, prefere as cautelosas.
 * No modo `boa`, devolve da segunda à quarta colocada (`sorteio` de 0 a 1 decide): a melhor fica para o treinador descobrir.
 */
export function sugestaoContra(deles: Tatica, diferenca: number, elenco: Jogador[], t: Tatica, modo: 'melhor' | 'boa' = 'boa', sorteio = 0): TaticaPronta {
  const cautela = (p: TaticaPronta) => (diferenca <= -2.5 ? Math.min(1.4, -diferenca / 5) * (p.mentalidade === 'defensiva' ? 3.4 : p.linha === 'baixa' || p.estilo === 'contra' ? 2.4 : p.mentalidade === 'ofensiva' ? -4 : p.estilo === 'posse' ? -1.5 : 0) : diferenca >= 4 ? (p.mentalidade === 'ofensiva' ? 1.5 : p.mentalidade === 'defensiva' ? -4 : 0) : p.mentalidade === 'defensiva' ? -2 : 0);
  // o que ela cria e o que ela cede contra este adversário, em relação à tática de agora
  const vale = (p: TaticaPronta) => { const x = usarPronta(t, p); return encaixe(elenco, x) + (encaixeContra(x, deles) - 1) * 38 - (encaixeContra(deles, x) - 1) * 28 + Math.log(qualidadeDaChance(x, deles) / qualidadeDaChance(deles, x)) * 7 + cautela(p); };
  return [...TATICAS_PRONTAS].filter((p) => p.id !== 'tudo').map((p) => ({ p, v: vale(p) })).sort((a, b) => b.v - a.v)[modo === 'melhor' ? 0 : 1 + Math.min(2, Math.floor(sorteio * 3))].p;
}

export type Objetivo = 'melhor' | 'descansar' | 'jovens';
export const OBJETIVOS: { id: Objetivo; nome: string; dica: string }[] = [
  { id: 'melhor', nome: 'Time da comissão', dica: 'Quem eles acham que rende mais hoje' },
  { id: 'descansar', nome: 'Poupar cansados', dica: 'Tira quem está sem fôlego e mantém o nível possível' },
  { id: 'jovens', nome: 'Dar chance aos jovens', dica: 'Até 21 anos ganham preferência quando estão perto' },
];
/** Escalação pronta para um objetivo, na ordem das vagas. */
export function escalarPara(elenco: Jogador[], t: Tatica, objetivo: Objetivo, idade: (j: Jogador) => number, olhar: (j: Jogador) => number = () => 1): (string | null)[] {
  const peso = objetivo === 'descansar' ? (j: Jogador) => (j.condicao < 75 ? 0.6 : j.condicao < 88 ? 0.86 : 1) : objetivo === 'jovens' ? (j: Jogador) => (idade(j) <= 21 ? 1.22 : 1) : () => 1;
  const titulares = escalar(elenco, { ...t, escalacao: null }, undefined, (j) => peso(j) * olhar(j)).titulares; return vagasDaTatica(t).map((_, i) => titulares.find((x) => x.vaga === i)?.jogador.id ?? null);
}

/** Coloca `id` na vaga. Se já era titular, troca de lugar com quem estava. */
export function colocarNaVaga(atual: (string | null)[], vaga: number, id: string): (string | null)[] {
  const nova = [...atual], de = atual.indexOf(id); if (de >= 0) nova[de] = atual[vaga]; nova[vaga] = id; return nova;
}
/** Quem sai do time vai para o banco no lugar de quem entrou; dois reservas trocam entre si. */
export function trocarNoBanco(banco: string[], entra: string, sai: string): string[] {
  const a = banco.indexOf(entra), b = banco.indexOf(sai), nova = [...banco]; if (a < 0 && b < 0) return banco; if (a >= 0) nova[a] = sai; if (b >= 0) nova[b] = entra; return nova;
}

/** Quem vai para onde quando o desenho muda com a bola rolando: cada um perto do que sabe fazer e de onde já está. Com gente a menos, sobra vazia a vaga mais adiantada que tenha outra igual. */
export function distribuir(emCampo: { jogador: Jogador; vaga: Vaga }[], vagas: Vaga[]): Record<string, number> {
  const r: Record<string, number> = {}, gol = vagas.findIndex((v) => v.pos === 'GOL'), goleiro = emCampo.find((p) => p.vaga.pos === 'GOL'); if (goleiro && gol >= 0) r[goleiro.jogador.id] = gol;
  const linha = emCampo.filter((p) => p !== goleiro); let livres = vagas.map((v, i) => ({ v, i })).filter((x) => x.i !== gol);
  while (livres.length > linha.length) { const ordem = [...livres].sort((a, b) => b.v.x - a.v.x), fora = ordem.find((x) => livres.some((o) => o !== x && o.v.pos === x.v.pos)) ?? ordem[0]; livres = livres.filter((x) => x !== fora); }
  const vale = (p: (typeof linha)[number], v: Vaga) => valorNaVaga(p.jogador, v.pos) - 0.6 * Math.hypot(p.vaga.x - v.x, p.vaga.y - v.y), quem = [...linha].sort((a, b) => a.vaga.x - b.vaga.x || a.vaga.y - b.vaga.y), para = livres.sort((a, b) => a.v.x - b.v.x || a.v.y - b.v.y);
  for (let mudou = true, n = 0; mudou && n < 30; n++) { mudou = false; for (let a = 0; a < quem.length; a++) for (let b = a + 1; b < quem.length; b++) if (vale(quem[a], para[b].v) + vale(quem[b], para[a].v) > vale(quem[a], para[a].v) + vale(quem[b], para[b].v) + 1e-6) { [para[a], para[b]] = [para[b], para[a]]; mudou = true; } }
  quem.forEach((p, i) => { if (para[i]) r[p.jogador.id] = para[i].i; }); return r;
}

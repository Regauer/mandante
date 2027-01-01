/** Olheiros da base: mandar alguém a um país, esperar e virar as fichas que ele trouxer (dados/base.json, caca). */
import regras from '../../dados/base.json';
import bandeiras from '../../dados/bandeiras.json';
import selecoes from '../../dados/selecoes.json';
import { criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { AtributoJogo, CartaDaBase, Jogador, MissaoDaBase, Posicao } from '../nucleo/entidades/tipos';
import type { Jogo } from './jogo';

const C = regras.caca, TIMES = new Map(selecoes.times.map((t) => [t.nacao, t])), CODIGO = bandeiras.paises as Record<string, string>;
export const PERFIS_CACA = C.perfis, DURACOES_CACA = C.duracoes;
export const REGIOES: Record<string, string> = { CSUL: 'América do Sul', CNOR: 'América do Norte e Central', CEUR: 'Europa', CAF: 'África', AFC: 'Ásia', OFC: 'Oceania' };
export interface PaisDaCaca { pais: string; codigo: string; regiao: string; /** 1 a 5: tamanho e qualidade do futebol de lá. */ forca: number; distancia: 'casa' | 'continente' | 'mundo'; escola: { nome: string; atr: string[] } | null }

export class CacaTalentos {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }
  get missoes(): MissaoDaBase[] { return this.e.caca?.missoes ?? []; }
  get cartas(): CartaDaBase[] { return this.e.caca?.cartas ?? []; }
  private get st() { return (this.e.caca ??= { missoes: [], cartas: [] }); }
  vagas(): number { const n = this.jogo.clubeDoGestor()?.nivelBase ?? 0; return C.vagasPorNivel.filter((x) => n >= x).length; }
  /** Nível da base que abre a próxima vaga de olheiro. */
  proximaVaga(): number | null { return C.vagasPorNivel[this.vagas()] ?? null; }

  escolaDe(pais: string) { const x = Object.values(C.escolas).find((s) => s.paises.includes(pais)); return x ? { nome: x.nome, atr: x.atr } : null; }
  private lista: { dia: number; l: PaisDaCaca[] } | null = null;
  /** Países com gente bastante no mundo do jogo, dos mais fortes aos mais fracos. */
  paises(): PaisDaCaca[] {
    if (this.lista && this.e.dia - this.lista.dia < 60) return this.lista.l;
    const casa = this.jogo.nacaoDoClube(this.e.gestor.clubeId ?? '') ?? this.jogo.pacote.nacionalidade, confed = TIMES.get(casa)?.confed, conta = new Map<string, number>(); for (const j of Object.values(this.e.jogadores)) conta.set(j.nacionalidade, (conta.get(j.nacionalidade) ?? 0) + 1);
    const l = [...conta].filter(([p, n]) => p === casa || (n >= 14 && CODIGO[p] && TIMES.has(p))).map(([pais]): PaisDaCaca => {
      const t = TIMES.get(pais), nivel = t?.nivel ?? 60; return { pais, codigo: CODIGO[pais] ?? '', regiao: REGIOES[t?.confed ?? ''] ?? 'Outros', forca: nivel >= 82 ? 5 : nivel >= 76 ? 4 : nivel >= 70 ? 3 : nivel >= 63 ? 2 : 1, distancia: pais === casa ? 'casa' : t?.confed === confed ? 'continente' : 'mundo', escola: this.escolaDe(pais) };
    }).sort((a, b) => Number(b.distancia === 'casa') - Number(a.distancia === 'casa') || b.forca - a.forca || a.pais.localeCompare(b.pais));
    this.lista = { dia: this.e.dia, l }; return l;
  }

  custo(pais: string, duracao: number): number {
    const p = this.paises().find((x) => x.pais === pais), d = C.duracoes[duracao], c = this.jogo.clubeDoGestor(); if (!p || !d || !c) return 0;
    return Math.round((d.dias * (C.custoPorDia + c.nivelBase * C.custoPorNivel) * C.distancia[p.distancia]) / 1000) * 1000;
  }
  enviar(pais: string, perfil: string, duracao: number): { ok: boolean; motivo: string } {
    const clube = this.jogo.clubeDoGestor(), d = C.duracoes[duracao], p = this.paises().find((x) => x.pais === pais); if (!clube || !d || !p) return { ok: false, motivo: 'Escolha um país.' };
    if (this.missoes.length >= this.vagas()) return { ok: false, motivo: 'Todos os olheiros da base estão viajando.' };
    if (this.missoes.some((m) => m.pais === pais)) return { ok: false, motivo: 'Já tem um olheiro lá.' };
    const custo = this.custo(pais, duracao); if (clube.financas.saldo < custo) return { ok: false, motivo: 'O caixa não paga a viagem.' };
    this.jogo.lancar(clube, 'Olheiros', -custo); this.st.missoes.push({ id: this.jogo.novoId('mb'), pais, perfil, duracao, inicio: this.e.dia, fim: this.e.dia + d.dias });
    return { ok: true, motivo: `O olheiro embarcou. Volta em ${d.dias} dias.` };
  }

  diario() {
    const s = this.e.caca; if (!s) return; if (!this.e.gestor.clubeId) return;
    if (s.cartas.some((c) => c.ate < this.e.dia)) s.cartas = s.cartas.filter((c) => c.ate >= this.e.dia);
    for (const m of s.missoes.filter((x) => x.fim <= this.e.dia)) this.voltar(m);
  }
  private voltar(m: MissaoDaBase) {
    const s = this.st, d = C.duracoes[m.duracao], perfil = C.perfis.find((x) => x.id === m.perfil) ?? C.perfis[0], p = this.paises().find((x) => x.pais === m.pais), clube = this.jogo.clubeDoGestor()!, rng = criarRng(derivarSemente(this.e.semente, 'caca', m.id));
    s.missoes = s.missoes.filter((x) => x.id !== m.id); const olho = this.jogo.vivencia.talento('olheiro'), n = rng.int(d.achados[0], d.achados[1]), novos: CartaDaBase[] = [];
    for (let i = 0; i < n; i++) {
      const j = this.jogo.criarGaroto(clube.id, { joia: d.joia * (1 + olho * 0.2) * ((p?.forca ?? 2) / 3), nacionalidade: m.pais, posicoes: perfil.pos as Posicao[], idade: perfil.idade as [number, number] | undefined, alvo: (perfil.alvo ?? 0) + (p?.forca ?? 2) - 3, bonus: d.bonus + (perfil.bonus ?? 0) + ((p?.forca ?? 2) - 2) * 0.6, atributos: (p?.escola?.atr ?? []) as AtributoJogo[] });
      novos.push({ id: this.jogo.novoId('cb'), jogador: j, ate: this.e.dia + C.validade, pais: m.pais });
    }
    s.cartas = [...s.cartas, ...novos].slice(-C.maxCartas);
    this.jogo.mensagem('comissao', `Olheiro voltou: ${m.pais}`, `Ele trouxe ${n} ${n === 1 ? 'ficha' : 'fichas'}. Abra em Base, Caçar talentos. Valem por ${C.validade} dias.`, true);
  }

  /** Carta que faz barulho ao virar: teto de titular do clube ou mais. */
  brilho(c: CartaDaBase): 'comum' | 'boa' | 'joia' { const teto = c.jogador.potEstimado[1], l = this.jogo.elenco(this.e.gestor.clubeId!).map((j) => overall(j)).sort((a, b) => b - a); return teto >= Math.min(90, (l[4] ?? 75) + 4) ? 'joia' : teto >= Math.min(82, l[10] ?? 65) ? 'boa' : 'comum'; }
  virar(id: string) { const c = this.cartas.find((x) => x.id === id); if (c) c.vista = true; }
  luvas(j: Jogador): number { return Math.round((C.luvas + Math.max(0, j.potEstimado[1] - 60) * C.luvasPorPonto * (1 + (this.jogo.clubeDoGestor()?.reputacao ?? 50) / 50)) / 1000) * 1000; }
  trazer(id: string): { ok: boolean; motivo: string } {
    const c = this.cartas.find((x) => x.id === id), clube = this.jogo.clubeDoGestor(); if (!c || !clube) return { ok: false, motivo: 'Essa ficha não vale mais.' };
    if (this.jogo.base().length >= regras.maximo) return { ok: false, motivo: `A base está cheia (${regras.maximo}). Suba ou libere alguém antes.` };
    const luvas = this.luvas(c.jogador); if (clube.financas.saldo < luvas) return { ok: false, motivo: 'O caixa não paga as luvas da família.' };
    this.jogo.lancar(clube, 'Olheiros', -luvas); this.jogo.entrarNaBase(c.jogador); this.jogo.memoria.soma('fichas'); this.jogo.memoria.conferir(); this.deixar(id); return { ok: true, motivo: `${c.jogador.apelido} chegou à base.` };
  }
  deixar(id: string) { if (this.e.caca) this.e.caca.cartas = this.e.caca.cartas.filter((x) => x.id !== id); }
}

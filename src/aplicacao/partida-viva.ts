/** Partida jogada lance a lance: o motor avança aos poucos e o gestor pode interferir (gritos, trocas, tática e pênaltis). */
import COMANDO from '../../dados/comando.json';
import TROCAS from '../../dados/trocas.json';
import { criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import { DisputaPenaltis, notaDeCobrador } from '../nucleo/competicoes/disputa';
import type { Clube, EventoPartida, FormacaoId, Jogador, Ordem, Partida, Tatica, TipoEvento } from '../nucleo/entidades/tipos';
import { Motor, type EscolhaPenalti, type Grito, type ResultadoPartida, type TimeEntrada } from '../nucleo/motor-partidas/motor';
import { textoDoGrito } from '../nucleo/motor-partidas/falas';
import type { Condicoes } from '../nucleo/motor-partidas/condicoes';
import type { Vaga } from '../nucleo/tatica/formacoes';
import type { Jogo } from './jogo';

/** Quantos lances à frente a tela conhece: o bastante para saber que vem chance, pouco para a interferência valer logo. */
const FOLGA = 36;

type Situacao = ReturnType<Motor['situacao']>;
/** Tudo que o gestor faz durante a partida. */
export type Comando =
  | { tipo: 'tatica'; muda: Partial<Pick<Tatica, 'mentalidade' | 'pressao' | 'linha' | 'ritmo' | 'estilo' | 'plano'>> }
  | { tipo: 'desenho'; formacao: FormacaoId; posicoes?: Vaga[] | null; lugares?: Record<string, number> }
  | { tipo: 'troca'; sai: string; entra: string }
  | { tipo: 'ordem'; id: string; ordem: Ordem | null }
  | { tipo: 'fala'; tom: Grito; vestiario: boolean }
  | { tipo: 'penalti'; escolha: EscolhaPenalti }
  | { tipo: 'tudo'; liga: boolean }
  | { tipo: 'automaticas'; liga: boolean };
/** Bola parada: é quando troca e formação podem entrar. */
const PARADA = new Set<TipoEvento>(['falta', 'escanteio', 'fora', 'defesa', 'gol', 'penalti', 'lesao', 'vermelho', 'amarelo', 'intervalo', 'prorroga', 'meioProrroga', 'substituicao', 'remonta']);

export class PartidaViva {
  private _motor: Motor;
  get motor() { return this._motor; }
  /** O que já foi mostrado ou preparado. Depois de um comando, a partida é refeita dali em diante e os lances antigos continuam os mesmos objetos. */
  private lista: EventoPartida[] = [];
  /** Comandos na ordem, com o passo do motor em que valeram. Mesma semente e mesmo diário dão a mesma partida. */
  private diario: { passo: number; grupo: number; c: Comando }[] = []; private passos = 0; private grupo = 0;
  /** O que o técnico adversário mudou, na altura do lance em que mudou. */
  reacoes: { n: number; lado: 0 | 1; texto: string }[] = [];
  readonly inicial: [{ jogador: Jogador; vaga: number }[], { jogador: Jogador; vaga: number }[]];
  private jogadores = new Map<string, Jogador>();
  private feito: ResultadoPartida | null = null;

  constructor(
    readonly mandante: Clube, readonly visitante: Clube, readonly titulo: string,
    readonly entradas: [TimeEntrada, TimeEntrada], private semente: number,
    /** Lado comandado pelo usuário; null = só assistir. */
    readonly meuLado: 0 | 1 | null,
    readonly opcoes: { neutro?: boolean; /** Quanto o jogo vale (0 a 1) e se o empate não serve a ninguém. */ vale?: number; decisivo?: boolean; /** Gols do jogo de ida, na ordem mandante e visitante. */ vantagem?: [number, number]; rigor?: number; condicoes?: Condicoes; penaltis?: number; /** Empate leva à prorrogação. */ prorroga?: boolean } = {},
    private aoConcluir: (r: ResultadoPartida) => void = () => {},
    /** Outros jogos da mesma competição no dia (já simulados), para o placar paralelo. */
    readonly outros: Partida[] = [],
  ) {
    this._motor = this.criar(); this._motor.humano = meuLado;
    this.inicial = [entradas[0].titulares, entradas[1].titulares];
    for (const t of entradas) for (const j of [...t.titulares.map((x) => x.jogador), ...t.banco]) this.jogadores.set(j.id, j);
    this.motor.comecar(); this.lista = [...this.motor.listaEventos]; this.ouvir();
  }
  private criar() { return new Motor({ mandante: this.entradas[0], visitante: this.entradas[1], semente: this.semente, registrarEventos: true, neutro: this.opcoes.neutro, vantagem: this.opcoes.vantagem, rigorArbitro: this.opcoes.rigor, penaltis: this.opcoes.penaltis, condicoes: this.opcoes.condicoes, vale: this.opcoes.vale, decisivo: this.opcoes.decisivo, prorroga: this.opcoes.prorroga }); }
  private ouvir() { this._motor.aoReagir = (lado, texto) => this.reacoes.push({ n: this._motor.listaEventos.length, lado, texto }); }

  clube(lado: 0 | 1) { return lado === 0 ? this.mandante : this.visitante; }
  jogador = (id?: string) => (id ? this.jogadores.get(id) : undefined);
  get eventos(): readonly EventoPartida[] { return this.lista; }

  /** Na tela, o segundo tempo só é jogado depois da conversa no vestiário: antes, parte dele já estava decidida quando a janela abria. */
  esperarNoIntervalo = false; private noVestiario = false; /** Paradas em que o time ficou à espera do gestor (intervalo e antes da prorrogação) e de quantas ele já voltou. */ private paradas = 0; private voltas = 0;
  voltarDoIntervalo() { if (this.noVestiario) { this.noVestiario = false; this.voltas = this.paradas; } }
  /** Como cada time estava quando cada lance aconteceu. O motor anda na frente da tela, e quem assiste não pode ver o futuro. */
  private fotos: { n: number; times: [Situacao, Situacao] }[] = [];
  /** Garante lances simulados um pouco à frente do que já foi mostrado. Para quando há pênalti para o usuário bater. */
  preparar(indice: number) {
    while (this.fotos.length > 1 && this.fotos[1].n <= indice) this.fotos.shift();
    while (!this.noVestiario && !this.motor.acabou && !this.motor.esperandoPenalti && this.lista.length < indice + FOLGA) if (!this.andar(true)) break;
  }
  /** Um passo do motor, com a foto do time depois dele. */
  private andar(foto: boolean): boolean {
    const m = this._motor, antes = m.listaEventos.length, segue = m.passo(), l = m.listaEventos; this.passos++;
    for (let i = this.lista.length; i < l.length; i++) this.lista.push(l[i]);
    if (l.length > antes) { if (foto) this.fotos.push({ n: l.length, times: [m.situacao(0), m.situacao(1)] }); if (l.slice(antes).some((e) => e.tipo === 'intervalo' || e.tipo === 'prorroga')) { this.paradas++; if (this.esperarNoIntervalo && this.paradas > this.voltas) { this.noVestiario = true; this.falouNoVestiario = false; } } }
    return segue;
  }
  private aplicar(m: Motor, c: Comando): boolean {
    const l = this.meuLado; if (c.tipo === 'automaticas') { m.trocasAuto = c.liga; return true; } if (l === null) return false;
    switch (c.tipo) {
      case 'tatica': m.mudarTatica(l, c.muda); return true;
      case 'desenho': return m.remontar(l, c);
      case 'troca': return m.trocar(l, c.sai, c.entra);
      case 'ordem': m.ordenar(l, c.id, c.ordem); return true;
      case 'tudo': m.todosNaArea(l, c.liga); return true;
      case 'fala': return !!m.gritar(l, c.tom, c.vestiario);
      case 'penalti': m.baterPenalti(c.escolha); return true;
    }
  }
  /** Vale no ponto em que o motor está, sem refazer nada. */
  private agora(c: Comando) { this.grupo++; const foi = this.aplicar(this._motor, c); if (foi) this.diario.push({ passo: this.passos, grupo: this.grupo, c }); const l = this._motor.listaEventos; for (let i = this.lista.length; i < l.length; i++) this.lista.push(l[i]); return foi; }
  /** Refaz a partida até ter mostrado `corte` lances, com o diário dado. Os lances de antes do corte ficam os mesmos. Devolve o que estava mandado e ainda não tinha valido. */
  private refazer(corte: number, diario: PartidaViva['diario']): Comando[] {
    const velho = this._motor, m = this.criar(); m.humano = velho.humano; m.talentoFala = velho.talentoFala; m.grande = velho.grande; m.comecar(); this._motor = m; this.passos = 0; this.paradas = 0; this.noVestiario = false;
    const antigos = this.lista; this.lista = []; for (let i = 0; i < m.listaEventos.length; i++) this.lista.push(m.listaEventos[i]);
    let k = 0; const porAqui = () => { while (k < diario.length && diario[k].passo <= this.passos) this.aplicar(m, diario[k++].c); const l = m.listaEventos; for (let i = this.lista.length; i < l.length; i++) this.lista.push(l[i]); };
    porAqui(); while (this.lista.length < corte && !m.acabou && !this.noVestiario) { if (m.esperandoPenalti) break; this.andar(false); porAqui(); }
    const n = this.lista.length; for (let i = 0; i < Math.min(n, antigos.length); i++) this.lista[i] = antigos[i];
    this.diario = diario.slice(0, k); this.reacoes = this.reacoes.filter((r) => r.n <= n); this.fotos = this.fotos.filter((f) => f.n <= n); if (!this.fotos.length || this.fotos.at(-1)!.n < n) this.fotos.push({ n, times: [m.situacao(0), m.situacao(1)] }); this.ouvir(); return diario.slice(k).map((x) => x.c);
  }
  /** Ordens do gestor a partir do lance que está na tela. O motor anda na frente, então a partida é refeita dali: nada do que já apareceu muda. Troca e desenho esperam a bola parar. */
  comandar(cs: Comando[], corte: number, quando: 'agora' | 'parada' = 'agora'): boolean {
    if (this.feito || (this.motor.acabou && corte >= this.lista.length) || !cs.length) return false;
    const espera = this.refazer(Math.min(corte, this.lista.length), this.diario), poe = (l: Comando[]) => {
      const grupo = ++this.grupo; let foi = false; for (const c of l) if (this.aplicar(this._motor, c)) { foi = true; this.diario.push({ passo: this.passos, grupo, c }); }
      const m = this._motor, e = m.listaEventos; for (let i = this.lista.length; i < e.length; i++) this.lista.push(e[i]); this.fotos.push({ n: e.length, times: [m.situacao(0), m.situacao(1)] }); return foi;
    };
    if (quando === 'parada') { this.ateParar(); return poe([...espera, ...cs]); }
    const foi = poe(cs); if (espera.length) { this.ateParar(); poe(espera); } return foi;
  }
  private ateParar() { const t0 = this.motor.segundos; while (!this.motor.acabou && !this.motor.esperandoPenalti && !this.noVestiario && !PARADA.has(this.lista.at(-1)?.tipo ?? 'intervalo') && this.motor.segundos - t0 < COMANDO.paradaSegundos) this.andar(true); }
  /** Troca que a comissão vai fazer sozinha e ainda não apareceu na tela. */
  trocaAutomatica(indice: number): { sai: string; entra: string } | null {
    if (this.meuLado === null || !this.motor.trocasAuto) return null; const minhas = new Set(this.diario.flatMap((d) => (d.c.tipo === 'troca' ? [d.c.entra] : [])));
    const e = this.lista.slice(indice, indice + 12).find((x) => x.tipo === 'substituicao' && x.lado === this.meuLado && x.jogadorId && !minhas.has(x.jogadorId)); return e ? { sai: e.outroId!, entra: e.jogadorId! } : null;
  }
  automaticas(liga: boolean) { if (this._motor.trocasAuto !== liga) this.agora({ tipo: 'automaticas', liga }); }
  /** O time como está na tela depois de `indice` lances. Tática, ordens, banco e trocas são os de agora, porque é você quem manda. */
  vista(lado: 0 | 1, indice: number): Situacao {
    const agora = this.motor.situacao(lado), foto = this.motor.acabou && indice >= this.lista.length ? null : [...this.fotos].reverse().find((f) => f.n <= indice) ?? this.fotos[0]; if (!foto) return agora;
    const s = foto.times[lado], meu = lado === this.meuLado; return { ...s, emCampo: s.emCampo.map((p) => ({ ...p, ordem: agora.tatica.ordens?.[p.jogador.id] })), ...(meu ? { tatica: agora.tatica, banco: agora.banco, subsFeitas: agora.subsFeitas } : {}) };
  }
  /** Tática que vale no lance que está na tela. A sua é a de agora; a do adversário só muda quando a mudança aparece. */
  taticaNaTela(lado: 0 | 1, indice: number): Tatica { if (lado === this.meuLado) return this._motor.taticaDe(lado); let f = this.fotos[0]; for (const x of this.fotos) { if (x.n > indice) break; f = x; } return f ? f.times[lado].tatica : this._motor.taticaDe(lado); }
  /** O seu time com o que você já mandou, mesmo que a bola ainda não tenha parado. Fôlego e nota são os da tela. */
  mandado(indice: number): Situacao | null {
    if (this.meuLado === null) return null; const tela = this.vista(this.meuLado, indice), agora = this.motor.situacao(this.meuLado), fora = new Set(this.lista.slice(indice).filter((e) => e.lado === this.meuLado && (e.tipo === 'vermelho')).map((e) => e.jogadorId));
    const volta = tela.emCampo.filter((p) => fora.has(p.jogador.id)); return { ...agora, emCampo: [...agora.emCampo, ...volta].map((p) => { const v = tela.emCampo.find((x) => x.jogador.id === p.jogador.id); return v ? { ...v, vaga: p.vaga, ordem: p.ordem } : { ...p, cond: Math.round(p.jogador.condicao), nota: 6, espera: true }; }) };
  }
  gritosAgora() { return this.meuLado === null ? [] : this.motor.gritosAgora(this.meuLado, this.noVestiario); }
  private falouNoVestiario = false;
  /** Minutos que faltam para o time escutar outra fala. No vestiário sempre cabe uma. */
  esperaDoGrito(): number { return this.meuLado === null ? 0 : this.noVestiario && !this.falouNoVestiario ? 0 : this.motor.esperaDoGrito(this.meuLado); }
  gritar(tom: Grito, corte = this.lista.length): { texto: string } | null { if (this.meuLado === null || this.esperaDoGrito() > 0) return null; const vestiario = this.noVestiario; if (!this.comandar([{ tipo: 'fala', tom, vestiario }], corte)) return null; if (vestiario) this.falouNoVestiario = true; return { texto: textoDoGrito(tom) }; }
  /** Empate aqui vai para os pênaltis. */
  mataMata = false; disputa: DisputaPenaltis | null = null;
  /** Abre a disputa depois do apito, se for o caso: batem os que terminaram em campo, do melhor para o pior. */
  abrirDisputa(): DisputaPenaltis | null {
    const [a, b] = this.motor.placarAtual, [x0, y0] = this.opcoes.vantagem ?? [0, 0]; if (this.disputa || !this.mataMata || !this.motor.acabou || a + x0 !== b + y0 || this.meuLado === null) return this.disputa;
    const l = ([0, 1] as const).map((x) => this.motor.situacao(x).emCampo), rng = criarRng(derivarSemente(this.semente, 'disputa')), time = (x: 0 | 1) => l[x].filter((p) => p.vaga.pos !== 'GOL').map((p) => p.jogador).sort((p, q) => notaDeCobrador(q) - notaDeCobrador(p)), gol = (x: 0 | 1) => l[x].find((p) => p.vaga.pos === 'GOL')?.jogador ?? null;
    return (this.disputa = new DisputaPenaltis(rng, [time(0), time(1)], [gol(0), gol(1)], rng.chance(0.5) ? 0 : 1));
  }
  bater(e: EscolhaPenalti) { this.agora({ tipo: 'penalti', escolha: e }); }

  /** Vai direto ao apito final (pênalti pendente é batido sozinho). */
  terminar() { if (this.motor.acabou) return; this.noVestiario = false; this.voltas = 9; this.automaticas(true); while (this.andar(false)); }
  /** Trocas sugeridas por cansaço. A recusada só volta se o jogador cansar bem mais. */
  private recusadas = new Map<string, number>();
  trocasSugeridas() { return this.meuLado === null || this.motor.acabou ? [] : this.motor.sugerirTrocas(this.meuLado).filter((s) => s.cond <= (this.recusadas.get(s.sai.id) ?? 999) - TROCAS.insiste); }
  recusarTroca(id: string, cond: number) { this.recusadas.set(id, cond); }

  concluir(): ResultadoPartida {
    if (!this.feito) { this.terminar(); this.feito = this.motor.finalizar(); this.aoConcluir(this.feito); }
    return this.feito;
  }
}

/** Todos inteiros e de bom humor: usado nos amistosos, para nada da carreira interferir nem ser alterado. */
function descansado(t: TimeEntrada): TimeEntrada {
  const novo = (j: Jogador): Jogador => ({ ...j, condicao: 100, moral: 70 });
  return { ...t, titulares: t.titulares.map((x) => ({ ...x, jogador: novo(x.jogador) })), banco: t.banco.map(novo) };
}

/** Amistoso entre dois clubes quaisquer do mundo. Não mexe na carreira. `numero` muda o jogo a cada partida. */
export function criarAmistoso(jogo: Jogo, mandanteId: string, visitanteId: string, meuLado: 0 | 1 | null, numero: number, titulo = 'Amistoso', neutro = false, aoConcluir?: (r: ResultadoPartida) => void, condicoes?: Condicoes): PartidaViva {
  const m = jogo.clube(mandanteId), v = jogo.clube(visitanteId), ids = [mandanteId, visitanteId];
  const entrada = (lado: 0 | 1): TimeEntrada => {
    if (lado === meuLado) return descansado(jogo.entradaTime(ids[lado]));
    const a = jogo.tecnico.avulso(ids[lado], ids[1 - lado], `amistoso:${numero}`);
    return a.titulares.length < 11 ? descansado(jogo.entradaTime(ids[lado])) : descansado({ clubeId: ids[lado], tatica: a.tatica, titulares: a.titulares, banco: a.banco, reage: a.reage });
  };
  return new PartidaViva(m, v, titulo, [entrada(0), entrada(1)],
    derivarSemente(jogo.estado.semente, `amistoso:${mandanteId}:${visitanteId}:${numero}`), meuLado, { neutro, condicoes }, aoConcluir);
}

/** Partida jogada lance a lance: o motor avança aos poucos e o gestor pode interferir (gritos, trocas, tática e pênaltis). */
import TROCAS from '../../dados/trocas.json';
import { criarRng, derivarSemente } from '../nucleo/aleatoriedade/rng';
import { DisputaPenaltis, notaDeCobrador } from '../nucleo/competicoes/disputa';
import type { Clube, Jogador, Partida } from '../nucleo/entidades/tipos';
import { Motor, type EscolhaPenalti, type Grito, type ResultadoPartida, type TimeEntrada } from '../nucleo/motor-partidas/motor';
import type { Condicoes } from '../nucleo/motor-partidas/condicoes';
import type { Jogo } from './jogo';

/** Quantos lances à frente a tela conhece: o bastante para saber que vem chance, pouco para a interferência valer logo. */
const FOLGA = 36;

export class PartidaViva {
  readonly motor: Motor;
  readonly inicial: [{ jogador: Jogador; vaga: number }[], { jogador: Jogador; vaga: number }[]];
  private jogadores = new Map<string, Jogador>();
  private feito: ResultadoPartida | null = null;

  constructor(
    readonly mandante: Clube, readonly visitante: Clube, readonly titulo: string,
    readonly entradas: [TimeEntrada, TimeEntrada], private semente: number,
    /** Lado comandado pelo usuário; null = só assistir. */
    readonly meuLado: 0 | 1 | null,
    readonly opcoes: { neutro?: boolean; rigor?: number; condicoes?: Condicoes } = {},
    private aoConcluir: (r: ResultadoPartida) => void = () => {},
    /** Outros jogos da mesma competição no dia (já simulados), para o placar paralelo. */
    readonly outros: Partida[] = [],
  ) {
    this.motor = new Motor({ mandante: entradas[0], visitante: entradas[1], semente, registrarEventos: true, neutro: opcoes.neutro, rigorArbitro: opcoes.rigor, condicoes: opcoes.condicoes });
    this.motor.humano = meuLado;
    this.inicial = [entradas[0].titulares, entradas[1].titulares];
    for (const t of entradas) for (const j of [...t.titulares.map((x) => x.jogador), ...t.banco]) this.jogadores.set(j.id, j);
    this.motor.comecar();
  }

  clube(lado: 0 | 1) { return lado === 0 ? this.mandante : this.visitante; }
  jogador = (id?: string) => (id ? this.jogadores.get(id) : undefined);
  get eventos() { return this.motor.listaEventos; }

  /** Garante lances simulados um pouco à frente do que já foi mostrado. Para quando há pênalti para o usuário bater. */
  preparar(indice: number) {
    while (!this.motor.acabou && !this.motor.esperandoPenalti && this.motor.listaEventos.length < indice + FOLGA) if (!this.motor.passo()) break;
  }
  gritosAgora() { return this.meuLado === null ? [] : this.motor.gritosAgora(this.meuLado); }
  gritar(tom: Grito) { return this.meuLado === null ? null : this.motor.gritar(this.meuLado, tom); }
  /** Empate aqui vai para os pênaltis. */
  mataMata = false; disputa: DisputaPenaltis | null = null;
  /** Abre a disputa depois do apito, se for o caso: batem os que terminaram em campo, do melhor para o pior. */
  abrirDisputa(): DisputaPenaltis | null {
    const [a, b] = this.motor.placarAtual; if (this.disputa || !this.mataMata || !this.motor.acabou || a !== b || this.meuLado === null) return this.disputa;
    const l = ([0, 1] as const).map((x) => this.motor.situacao(x).emCampo), rng = criarRng(derivarSemente(this.semente, 'disputa')), time = (x: 0 | 1) => l[x].filter((p) => p.vaga.pos !== 'GOL').map((p) => p.jogador).sort((p, q) => notaDeCobrador(q) - notaDeCobrador(p)), gol = (x: 0 | 1) => l[x].find((p) => p.vaga.pos === 'GOL')?.jogador ?? null;
    return (this.disputa = new DisputaPenaltis(rng, [time(0), time(1)], [gol(0), gol(1)], rng.chance(0.5) ? 0 : 1));
  }
  bater(e: EscolhaPenalti) { this.motor.baterPenalti(e); }

  /** Vai direto ao apito final (pênalti pendente é batido sozinho). */
  terminar() { this.motor.trocasAuto = true; while (this.motor.passo()); }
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

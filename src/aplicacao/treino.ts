/** Treino individual: aprender posição ou característica, com prazo, vagas no CT e pausa por lesão. */
import { CARACTERISTICAS, type Caracteristica } from '../nucleo/entidades/caracteristicas';
import { familiaridade, overall, overallAtributos } from '../nucleo/entidades/overall';
import { NOME_POSICAO, POSICOES, type Aprendizado, type Jogador, type Posicao } from '../nucleo/entidades/tipos';
import { DIAS_POR_JOGO, SEMANA, type PlanoSemana, REFORCO, diasParaReforco, focosDeReforco, limiteDeReforcos, reforcar, adaptar, RITMO_DATA_FIFA, ADAPTACAO, VAGAS, caracteristicasPossiveis, diasParaCaracteristica, diasParaPosicao, distancia, DOMINIO, vagasDeTreino, type Distancia } from '../nucleo/desenvolvimento/aprendizado';
import { dinheiro, type Jogo } from './jogo';

export interface OpcaoPosicao { posicao: Posicao; dias: number; distancia: Distancia; sabe: number; hoje: number; depois: number }
export interface OpcaoCaracteristica { caracteristica: Caracteristica; dias: number }

export class Treino {
  constructor(private jogo: Jogo) {}
  private get ct() { return this.jogo.clubeDoGestor()?.nivelTreino ?? 30; }
  private meus(): Jogador[] { const g = this.jogo.estado.gestor.clubeId; return g ? this.jogo.elenco(g) : []; }
  private garotos(): Jogador[] { return this.jogo.estado.gestor.clubeId ? this.jogo.base() : []; }
  naBase(j: Jogador): boolean { return !this.jogo.estado.jogadores[j.id]; }
  /** A base tem as próprias vagas: ensinar um garoto não tira o lugar de quem está no profissional. */
  vagasDaBase(): number { return VAGAS.naBase.minimo + Math.floor((this.jogo.clubeDoGestor()?.nivelBase ?? 30) / VAGAS.naBase.porNivel); }
  emCursoNaBase(): Jogador[] { return this.garotos().filter((j) => j.aprendizado); }
  // ---------- plano da semana: energia ou ritmo de jogo
  get plano(): PlanoSemana { return this.jogo.estado.gestor.planoSemana ?? 'equilibrado'; }
  mudarPlano(p: PlanoSemana) { this.jogo.estado.gestor.planoSemana = p; }
  /** Quanto o dia de hoje recupera de energia. */
  get descanso(): number { return SEMANA.planos[this.plano].energia; }
  ritmo(j: Jogador): number { return Math.round(j.ritmo ?? SEMANA.comeco); }
  private mexerNoRitmo(j: Jogador, v: number) { j.ritmo = Math.round(Math.max(20, Math.min(100, (j.ritmo ?? SEMANA.comeco) + v)) * 10) / 10; }
  jogou(j: Jogador, minutos: number) { if (j.clubeId === this.jogo.estado.gestor.clubeId) this.mexerNoRitmo(j, (minutos / 90) * SEMANA.jogo); }
  vagas(): number { return vagasDeTreino(this.ct) + (this.jogo.clubeDoGestor()?.vagasTreino ?? 0); }
  /** Nível do CT que dá a próxima vaga de graça, ou null se já deu todas. */
  nivelDaProximaVaga(): number | null { const n = (Math.floor(this.ct / VAGAS.porNivelCT) + 1) * VAGAS.porNivelCT; return n <= 95 ? n : null; }
  /** Preço de abrir mais uma vaga, ou null quando chegou ao máximo. */
  custoDaVaga(): number | null { const n = this.jogo.clubeDoGestor()?.vagasTreino ?? 0; return n >= VAGAS.extras ? null : Math.round((this.jogo.custoPontoEstrutura(this.ct) * VAGAS.custoEmNiveis * (n + 1)) / 10000) * 10000; }
  abrirVaga(): { ok: boolean; motivo: string } {
    const c = this.jogo.clubeDoGestor(), custo = this.custoDaVaga(); if (!c) return { ok: false, motivo: 'Sem clube.' }; if (custo === null) return { ok: false, motivo: 'O CT já tem todas as vagas que cabem.' };
    if (c.financas.saldo < custo) return { ok: false, motivo: `Custa ${dinheiro(custo)} e o caixa tem ${dinheiro(c.financas.saldo)}.` };
    this.jogo.lancar(c, 'Investimento no CT', -custo); c.vagasTreino = (c.vagasTreino ?? 0) + 1; return { ok: true, motivo: `Vaga aberta: agora ${this.vagas()} jogadores treinam ao mesmo tempo.` };
  }
  emCurso(): Jogador[] { return this.meus().filter((j) => j.aprendizado).sort((a, b) => this.faltam(a) - this.faltam(b)); }
  faltam(j: Jogador): number { const a = j.aprendizado; return a ? Math.max(1, Math.ceil((a.dias * (1 - a.feito)) / (1 + this.jogo.comissao.ganho('auxiliar')))) : 0; }
  nome(a: Aprendizado, j?: Jogador): string { return a.foco ? `Subir o geral${a.foco !== 'posicao' && j ? `: ${(a.foco.startsWith('pos:') ? `como ${NOME_POSICAO[a.foco.slice(4) as Posicao].toLowerCase()}` : focosDeReforco(j.posicao).find((f) => f.id === a.foco)?.nome.toLowerCase() ?? '')}` : ''}` : a.posicao ? NOME_POSICAO[a.posicao] : CARACTERISTICAS[a.caracteristica!].nome; }

  posicoes(j: Jogador): OpcaoPosicao[] {
    return POSICOES.flatMap((p) => { const dias = diasParaPosicao(j, p, this.jogo.idade(j), this.ct), d = distancia(j.posicao, p); return dias && d ? [{ posicao: p, dias, distancia: d, sabe: familiaridade(j, p), hoje: overall(j, p), depois: Math.round(Math.max(overallAtributos(j.atr, p), overallAtributos(j.atr, j.posicao) - ADAPTACAO[d])) }] : []; }).sort((a, b) => b.depois - a.depois || a.dias - b.dias);
  }
  /** Treino para o geral subir 1 ponto: prazo, quantos ainda cabem nesta temporada e, se não dá, por quê. */
  reforco(j: Jogador): { dias: number; restam: number; focos: { id: string; nome: string }[]; motivo: string | null } {
    const idade = this.jogo.idade(j), feitos = j.reforcos?.temporada === this.jogo.estado.temporada ? j.reforcos.n : 0, restam = Math.max(0, limiteDeReforcos(idade) - feitos), teto = Math.max(j.ocultos.potencial + REFORCO.folgaPotencial, j.curvaGeral?.[0]?.[1] ?? 0);
    if (this.naBase(j)) return { dias: 0, restam: 0, focos: [], motivo: 'Na base o geral já sobe rápido sozinho. Escolha o foco no plano de treino.' };
    return { dias: diasParaReforco(j, idade, this.ct, feitos), restam, focos: [...focosDeReforco(j.posicao).map(({ id, nome }) => ({ id, nome })), ...this.domina(j).map((p) => ({ id: `pos:${p}`, nome: `Como ${NOME_POSICAO[p].toLowerCase()}` }))], motivo: !restam ? 'Já fez todos os treinos de geral desta temporada.' : overallAtributos(j.atr, j.posicao) >= teto ? 'Está no máximo que pode render hoje. Só jogando muito bem ele abre espaço para crescer mais.' : null };
  }
  /** Geral mês a mês, terminando no de agora. */
  curva(j: Jogador): [number, number][] { const h = j.curvaGeral ?? (j.ovrTemporada !== undefined ? [[this.jogo.estado.dia - 30, j.ovrTemporada] as [number, number]] : []); return [...h, [this.jogo.estado.dia, Math.round(overallAtributos(j.atr, j.posicao) * 10) / 10]]; }
  /** Começo do mês: guarda o geral de cada um para o gráfico. */
  anotar() { for (const j of this.meus()) j.curvaGeral = [...(j.curvaGeral ?? []), [this.jogo.estado.dia, Math.round(overallAtributos(j.atr, j.posicao) * 10) / 10] as [number, number]].slice(-24); }
  caracteristicas(j: Jogador): OpcaoCaracteristica[] { return caracteristicasPossiveis(j).map((c) => ({ caracteristica: c, dias: diasParaCaracteristica(j, c, this.jogo.idade(j), this.ct) })).sort((a, b) => a.dias - b.dias); }

  comecar(id: string, alvo: { posicao: Posicao } | { caracteristica: Caracteristica } | { foco: string }): { ok: boolean; motivo: string } {
    const j = [...this.meus(), ...this.garotos()].find((x) => x.id === id); if (!j) return { ok: false, motivo: 'Só dá para treinar quem está no seu clube.' };
    if (this.naBase(j)) { if (!j.aprendizado && this.emCursoNaBase().length >= this.vagasDaBase()) return { ok: false, motivo: `As ${this.vagasDaBase()} vagas de treino especial da base estão ocupadas.` }; }
    else if (!j.aprendizado && this.emCurso().length >= this.vagas()) return { ok: false, motivo: `As ${this.vagas()} vagas de treino estão ocupadas. Espere alguém terminar, interrompa um treino ou melhore o CT.` };
    if ('foco' in alvo) { const r = this.reforco(j); if (r.motivo) return { ok: false, motivo: r.motivo }; j.aprendizado = { foco: alvo.foco, dias: r.dias, feito: 0, de: Math.round(overallAtributos(j.atr, j.posicao) * 10) / 10 }; return { ok: true, motivo: `${j.apelido} vai subir 1 ponto no geral em cerca de ${this.faltam(j)} dias. Jogar bem adianta.` }; }
    const dias = 'posicao' in alvo ? this.posicoes(j).find((x) => x.posicao === alvo.posicao)?.dias : this.caracteristicas(j).find((x) => x.caracteristica === alvo.caracteristica)?.dias;
    if (!dias) return { ok: false, motivo: 'Ele não pode aprender isso.' };
    j.aprendizado = { ...alvo, dias, feito: 0, ...('posicao' in alvo ? { de: familiaridade(j, alvo.posicao) } : {}) };
    return { ok: true, motivo: `${j.apelido} começou a treinar: ${this.nome(j.aprendizado)}. Leva cerca de ${dias} dias.` };
  }
  parar(id: string) { const j = this.jogo.estado.jogadores[id] ?? this.garotos().find((x) => x.id === id); if (j) delete j.aprendizado; }

  /** Troca a posição principal por uma que ele já domina. A antiga continua dominada. */
  tornarPrincipal(id: string, p: Posicao): { ok: boolean; motivo: string } {
    const j = [...this.meus(), ...this.garotos()].find((x) => x.id === id); if (!j || (j.secundarias[p] ?? 0) < DOMINIO) return { ok: false, motivo: 'Ele ainda não domina essa posição.' };
    const antiga = j.posicao, antes = overall(j); j.posicao = p; delete j.secundarias[p]; j.secundarias[antiga] = 95; const muda = overall(j) - antes;
    if (j.ovrTemporada !== undefined) j.ovrTemporada += muda; if (j.ovrMesAntes !== undefined) j.ovrMesAntes += muda; if (j.aprendizado?.posicao === antiga) delete j.aprendizado;
    return { ok: true, motivo: `${j.apelido} agora é ${NOME_POSICAO[p].toLowerCase()}.` };
  }
  domina(j: Jogador): Posicao[] { return (Object.keys(j.secundarias) as Posicao[]).filter((p) => (j.secundarias[p] ?? 0) >= DOMINIO); }

  private somar(j: Jogador, v: number) {
    const a = j.aprendizado!, passo = Math.min(1 - a.feito, v); a.feito = Math.min(1, a.feito + v);
    if (a.foco) { // o geral sobe um pouco por dia; parar no meio não perde o que já entrou
      const antes = Math.round(overall(j)); reforcar(j, a.foco, passo); const agora = Math.round(overall(j)); j.ocultos.potencial = Math.max(j.ocultos.potencial, agora); if (agora > j.potEstimado[0]) j.potEstimado = [Math.max(antes, agora), Math.max(agora, j.potEstimado[1])];
      if (a.feito < 1) return; const t = this.jogo.estado.temporada; j.reforcos = { temporada: t, n: (j.reforcos?.temporada === t ? j.reforcos.n : 0) + 1 }; delete j.aprendizado;
      this.jogo.mensagem('comissao', `${j.apelido} terminou o treino: geral ${agora}`, `Começou com ${String(a.de).replace('.', ',')} e agora tem ${agora}.${this.reforco(j).motivo ? '' : ' Já pode começar outro.'}`, true, j.id); return;
    }
    if (a.posicao) { const falta = 1 - a.feito + passo; adaptar(j, a.posicao, falta > 0 ? passo / falta : 1); j.secundarias[a.posicao] = Math.round(a.de! + (DOMINIO - a.de!) * a.feito); }
    if (a.feito < 1) return;
    delete j.aprendizado; if (a.caracteristica && !j.caracteristicas.includes(a.caracteristica)) j.caracteristicas = [...j.caracteristicas, a.caracteristica];
    this.jogo.mensagem('comissao', a.posicao ? `${j.apelido} aprendeu a jogar de ${NOME_POSICAO[a.posicao].toLowerCase()}` : `${j.apelido} ganhou uma característica: ${this.nome(a)}`, a.posicao ? `O treino terminou. Ali o geral dele é ${overall(j, a.posicao)}; na posição principal, ${overall(j)}. Em Treino dá para trocar a posição principal.` : `${CARACTERISTICAS[a.caracteristica!].descricao}\nO efeito em campo é um bônus pequeno.`, true, j.id);
  }
  diario() {
    const pausa = this.jogo.dataFifa(), semana = SEMANA.planos[this.plano].ritmo;
    for (const j of this.garotos()) { for (const p of this.domina(j)) adaptar(j, p, 0.03); if (j.aprendizado) this.somar(j, 1 / j.aprendizado.dias); }
    for (const j of this.meus()) {
      if (!j.naSelecao) this.mexerNoRitmo(j, j.lesaoDias > 0 ? SEMANA.lesao : semana);
      if (j.plano?.foco === 'posicao') { const p = j.plano.posicao; delete j.plano; if (p && !j.aprendizado) this.comecar(j.id, { posicao: p }); }
      // posição já dominada não fica para trás: os atributos dela acompanham o jogador
      for (const p of this.domina(j)) adaptar(j, p, 0.03);
      if (j.aprendizado && j.lesaoDias <= 0 && !j.naSelecao) this.somar(j, ((pausa ? RITMO_DATA_FIFA : 1) * (1 + this.jogo.comissao.ganho('auxiliar'))) / j.aprendizado.dias);
    }
  }
  /** Jogar na posição que está aprendendo vale mais do que um dia de treino; jogar bem adianta o treino do geral. */
  aposJogo(posicaoDe: Map<string, Posicao>, notas = new Map<string, number>()) {
    for (const j of this.meus()) if (j.aprendizado?.foco) { const n = notas.get(j.id) ?? 0, dias = n >= REFORCO.notaOtima ? REFORCO.diasOtima : n >= REFORCO.notaBoa ? REFORCO.diasNota : n > 0 || posicaoDe.has(j.id) ? REFORCO.diasJogo : 0; if (dias) this.somar(j, dias / j.aprendizado.dias); }
    for (const j of this.meus()) if (j.aprendizado?.posicao && posicaoDe.get(j.id) === j.aprendizado.posicao) this.somar(j, DIAS_POR_JOGO / j.aprendizado.dias);
  }
}

/** Treino individual: aprender posição ou característica, com prazo, vagas no CT e pausa por lesão. */
import { CARACTERISTICAS, type Caracteristica } from '../nucleo/entidades/caracteristicas';
import { familiaridade, overall, overallAtributos } from '../nucleo/entidades/overall';
import { NOME_POSICAO, POSICOES, type Aprendizado, type Jogador, type Posicao } from '../nucleo/entidades/tipos';
import { DIAS_POR_JOGO, SEMANA, type PlanoSemana, REFORCO, diasParaReforco, focosDeReforco, reforcar, limiteDoTreino, adaptar, RITMO_DATA_FIFA, ADAPTACAO, VAGAS, caracteristicasPossiveis, diasParaCaracteristica, diasParaPosicao, distancia, DOMINIO, vagasDeTreino, type Distancia } from '../nucleo/desenvolvimento/aprendizado';
import { dinheiro, type Jogo } from './jogo';

export interface OpcaoPosicao { posicao: Posicao; dias: number; distancia: Distancia; sabe: number; hoje: number; depois: number }
export interface OpcaoCaracteristica { caracteristica: Caracteristica; dias: number }

/** Treinar "como lateral" sobe o geral de lateral: é ali que o limite conta. */
const posDoFoco = (foco: string, j: Jogador): Posicao => (foco.startsWith('pos:') ? (foco.slice(4) as Posicao) : j.posicao);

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
  /** Quantas vagas ainda dá para abrir, e o preço de várias de uma vez. */
  vagasQueCabem(): number { return Math.max(0, VAGAS.extras - (this.jogo.clubeDoGestor()?.vagasTreino ?? 0)); }
  custoDeVagas(q: number): number { const n = this.jogo.clubeDoGestor()?.vagasTreino ?? 0; let s = 0; for (let k = 0; k < q; k++) s += Math.round((this.jogo.custoPontoEstrutura(this.ct) * VAGAS.custoEmNiveis * (n + k + 1)) / 10000) * 10000; return s; }
  custoDeNiveis(q: number): number { let s = 0; for (let k = 0; k < q; k++) s += this.jogo.custoPontoEstrutura(this.ct + k); return s; }
  /** Sobe vários níveis do CT e abre várias vagas de uma vez. As vagas vêm primeiro: o preço delas cresce com o nível. */
  melhorar(niveis: number, vagas: number): { ok: boolean; motivo: string } {
    const c = this.jogo.clubeDoGestor(); if (!c) return { ok: false, motivo: 'Sem clube.' }; const total = this.custoDeVagas(vagas) + this.custoDeNiveis(niveis); if (!(niveis + vagas > 0)) return { ok: false, motivo: 'Escolha quantos níveis ou vagas.' };
    if (c.financas.saldo < total) return { ok: false, motivo: `Custa ${dinheiro(total)} e o caixa tem ${dinheiro(c.financas.saldo)}.` };
    for (let k = 0; k < vagas; k++) this.abrirVaga(); for (let k = 0; k < niveis; k++) this.jogo.investir('treino', this.jogo.custoPontoEstrutura(this.ct));
    return { ok: true, motivo: `CT no nível ${this.ct}, com ${this.vagas()} vagas de treino.` };
  }
  emCurso(): Jogador[] { return this.meus().filter((j) => j.aprendizado).sort((a, b) => this.faltam(a) - this.faltam(b)); }
  faltam(j: Jogador): number { const a = j.aprendizado; return a ? Math.max(1, Math.ceil((a.dias * (1 - a.feito)) / (1 + this.jogo.comissao.ganho('auxiliar')))) : 0; }
  nome(a: Aprendizado, j?: Jogador): string { return a.foco ? `Subir o geral${a.foco !== 'posicao' && j ? `: ${(a.foco.startsWith('pos:') ? `como ${NOME_POSICAO[a.foco.slice(4) as Posicao].toLowerCase()}` : focosDeReforco(j.posicao).find((f) => f.id === a.foco)?.nome.toLowerCase() ?? '')}` : ''}` : a.posicao ? NOME_POSICAO[a.posicao] : CARACTERISTICAS[a.caracteristica!].nome; }

  posicoes(j: Jogador): OpcaoPosicao[] {
    return POSICOES.flatMap((p) => { const dias = diasParaPosicao(j, p, this.jogo.idade(j), this.ct), d = distancia(j.posicao, p); return dias && d ? [{ posicao: p, dias, distancia: d, sabe: familiaridade(j, p), hoje: overall(j, p), depois: Math.round(Math.max(overallAtributos(j.atr, p), overallAtributos(j.atr, j.posicao) - ADAPTACAO[d])) }] : []; }).sort((a, b) => b.depois - a.depois || a.dias - b.dias);
  }
  /** Treino para o geral subir 1 ponto: prazo, e se ele já está no máximo que se esperava (aí demora mais, e o teto sobe junto). */
  reforco(j: Jogador): { dias: number; noTeto: boolean; focos: { id: string; nome: string }[]; motivo: string | null } {
    const idade = this.jogo.idade(j), feitos = j.reforcos?.temporada === this.jogo.estado.temporada ? j.reforcos.n : 0, teto = Math.max(j.ocultos.potencial + REFORCO.folgaPotencial, j.curvaGeral?.[0]?.[1] ?? 0);
    if (this.naBase(j)) return { dias: 0, noTeto: false, focos: [], motivo: 'Na base o geral já sobe rápido sozinho. Escolha o foco no plano de treino.' };
    const noTeto = overallAtributos(j.atr, j.posicao) >= teto;
    // cada um tem o seu limite: chegou nele, o treino só mantém. Sem isso todo mundo virava craque só treinando
    if (this.noLimite(j)) return { dias: 0, noTeto: true, focos: [], motivo: 'Chegou ao limite dele: daqui em diante só mantém o nível.' };
    return { dias: Math.round(diasParaReforco(j, idade, this.ct, feitos) * (noTeto ? REFORCO.noTeto : 1)), noTeto, focos: [...focosDeReforco(j.posicao).map(({ id, nome }) => ({ id, nome })), ...this.domina(j).map((p) => ({ id: `pos:${p}`, nome: `Como ${NOME_POSICAO[p].toLowerCase()}` }))], motivo: null };
  }
  limite(j: Jogador): number { return Math.round(limiteDoTreino(j, this.jogo.idade(j))); }
  noLimite(j: Jogador, pos: Posicao = j.posicao): boolean { return overallAtributos(j.atr, pos) >= limiteDoTreino(j, this.jogo.idade(j)) - 0.05; }
  /** Geral mês a mês, terminando no de agora. */
  curva(j: Jogador): [number, number][] { const h = j.curvaGeral ?? (j.ovrTemporada !== undefined ? [[this.jogo.estado.dia - 30, j.ovrTemporada] as [number, number]] : []); return [...h, [this.jogo.estado.dia, Math.round(overallAtributos(j.atr, j.posicao) * 10) / 10]]; }
  /** Começo do mês: guarda o geral de cada um para o gráfico. */
  anotar() { for (const j of this.meus()) j.curvaGeral = [...(j.curvaGeral ?? []), [this.jogo.estado.dia, Math.round(overallAtributos(j.atr, j.posicao) * 10) / 10] as [number, number]].slice(-24); }
  caracteristicas(j: Jogador): OpcaoCaracteristica[] { return caracteristicasPossiveis(j).map((c) => ({ caracteristica: c, dias: diasParaCaracteristica(j, c, this.jogo.idade(j), this.ct) })).sort((a, b) => a.dias - b.dias); }

  comecar(id: string, alvo: { posicao: Posicao } | { caracteristica: Caracteristica } | { foco: string }): { ok: boolean; motivo: string } {
    const j = [...this.meus(), ...this.garotos()].find((x) => x.id === id); if (!j) return { ok: false, motivo: 'Só dá para treinar quem está no seu clube.' };
    if (this.naBase(j)) { if (!j.aprendizado && this.emCursoNaBase().length >= this.vagasDaBase()) return { ok: false, motivo: `As ${this.vagasDaBase()} vagas de treino especial da base estão ocupadas.` }; }
    else if (!j.aprendizado && this.emCurso().length >= this.vagas()) return { ok: false, motivo: `As ${this.vagas()} vagas de treino estão ocupadas. Espere alguém terminar, interrompa um treino ou melhore o CT.` };
    if ('foco' in alvo) { this.contarParcial(j); delete j.aprendizado; const r = this.reforco(j); if (r.motivo) return { ok: false, motivo: r.motivo }; if (this.noLimite(j, posDoFoco(alvo.foco, j))) return { ok: false, motivo: 'Nessa posição ele já chegou ao limite dele.' }; j.aprendizado = { foco: alvo.foco, dias: r.dias, feito: 0, de: Math.round(overallAtributos(j.atr, j.posicao) * 10) / 10 }; return { ok: true, motivo: `${j.apelido} vai subir 1 ponto no geral em cerca de ${this.faltam(j)} dias. Jogar bem adianta.` }; }
    this.contarParcial(j); const dias = 'posicao' in alvo ? this.posicoes(j).find((x) => x.posicao === alvo.posicao)?.dias : this.caracteristicas(j).find((x) => x.caracteristica === alvo.caracteristica)?.dias;
    if (!dias) return { ok: false, motivo: 'Ele não pode aprender isso.' };
    j.aprendizado = { ...alvo, dias, feito: 0, ...('posicao' in alvo ? { de: familiaridade(j, alvo.posicao) } : {}) };
    return { ok: true, motivo: `${j.apelido} começou a treinar: ${this.nome(j.aprendizado)}. Leva cerca de ${dias} dias.` };
  }
  /** Quem está livre e ainda sobe o geral com treino. */
  podem(): Jogador[] { return this.meus().filter((j) => !j.aprendizado && !j.emprestimo && j.lesaoDias <= 7 && !this.reforco(j).motivo); }
  /** Vagas que dá para preencher agora: vaga sem ninguém para treinar não é aviso. */
  vagasUteis(): number { return Math.max(0, Math.min(this.vagas() - this.emCurso().length, this.podem().length)); }
  /** Um clique: põe para treinar o geral quem mais ganha com isso, até acabarem as vagas. Jovem com espaço para crescer e titular vêm antes. */
  preencher(): { ok: boolean; motivo: string; nomes: string[] } {
    const livres = this.vagas() - this.emCurso().length; if (livres <= 0) return { ok: false, motivo: 'Todas as vagas já estão em uso.', nomes: [] };
    const vale = (j: Jogador) => { const i = this.jogo.idade(j), espaco = Math.max(0, (j.potEstimado[0] + j.potEstimado[1]) / 2 - overall(j)); return espaco * (i <= 21 ? 2 : i <= 24 ? 1.4 : 0.8) + overall(j) * 0.12 - (i > 30 ? 6 : 0) - this.reforco(j).dias / 14; };
    const l = this.podem().sort((a, b) => vale(b) - vale(a)).slice(0, livres), nomes = l.filter((j) => this.comecar(j.id, { foco: 'posicao' }).ok).map((j) => j.apelido);
    return { ok: nomes.length > 0, motivo: nomes.length ? `Começaram a treinar: ${nomes.join(', ')}.` : 'Quem está livre já chegou ao limite ou está machucado.', nomes };
  }
  parar(id: string) { const j = this.jogo.estado.jogadores[id] ?? this.garotos().find((x) => x.id === id); if (j) { this.contarParcial(j); delete j.aprendizado; } }
  /** Treino de geral largado no meio conta pela parte feita: senão, parar aos 90% e recomeçar daria pontos sem limite. */
  private contarParcial(j: Jogador) { const a = j.aprendizado; if (!a?.foco || a.feito <= 0) return; const t = this.jogo.estado.temporada; j.reforcos = { temporada: t, n: (j.reforcos?.temporada === t ? j.reforcos.n : 0) + a.feito }; }

  /** Troca a posição principal por uma que ele já domina. A antiga continua dominada. */
  tornarPrincipal(id: string, p: Posicao): { ok: boolean; motivo: string } {
    const j = [...this.meus(), ...this.garotos()].find((x) => x.id === id); if (!j || (j.secundarias[p] ?? 0) < DOMINIO) return { ok: false, motivo: 'Ele ainda não domina essa posição.' };
    const antiga = j.posicao, antes = overall(j); j.posicao = p; delete j.secundarias[p]; j.secundarias[antiga] = 95; const muda = overall(j) - antes;
    if (j.ovrTemporada !== undefined) j.ovrTemporada += muda; if (j.ovrMesAntes !== undefined) j.ovrMesAntes += muda; if (j.aprendizado?.posicao === antiga) delete j.aprendizado;
    return { ok: true, motivo: `${j.apelido} agora é ${NOME_POSICAO[p].toLowerCase()}.` };
  }
  domina(j: Jogador): Posicao[] { return (Object.keys(j.secundarias) as Posicao[]).filter((p) => (j.secundarias[p] ?? 0) >= DOMINIO); }

  /** Um acontecimento adianta ou atrasa o treino. Adiantar também conta no geral; atrasar só alonga o prazo. */
  adiantar(j: Jogador, v: number) { const a = j.aprendizado; if (!a) return; if (v > 0) this.somar(j, Math.min(v, Math.max(0, 0.98 - a.feito))); else a.dias = Math.round(a.dias * (1 - v)); }
  private somar(j: Jogador, v: number) {
    const a = j.aprendizado!, passo = Math.min(1 - a.feito, v); a.feito = Math.min(1, a.feito + v);
    if (a.foco) { // o geral sobe um pouco por dia; parar no meio não perde o que já entrou
      j.potBase ??= j.ocultos.potencial; const antes = Math.round(overall(j)); reforcar(j, a.foco, Math.max(0, Math.min(passo, limiteDoTreino(j, this.jogo.idade(j)) - overallAtributos(j.atr, posDoFoco(a.foco, j))))); const agora = Math.round(overall(j)); j.ocultos.potencial = Math.max(j.ocultos.potencial, agora); if (agora > j.potEstimado[0]) j.potEstimado = [Math.max(antes, agora), Math.max(agora, j.potEstimado[1])];
      if (a.feito < 1) return; const t = this.jogo.estado.temporada; j.reforcos = { temporada: t, n: (j.reforcos?.temporada === t ? j.reforcos.n : 0) + 1 }; delete j.aprendizado;
      const segue = a.repete !== false && !this.reforco(j).motivo && !this.noLimite(j, posDoFoco(a.foco, j)); if (segue) j.aprendizado = { foco: a.foco, dias: this.reforco(j).dias, feito: 0, de: Math.round(overallAtributos(j.atr, j.posicao) * 10) / 10 };
      this.jogo.mensagem('comissao', `${j.apelido} terminou o treino: geral ${agora}`, `Começou com ${String(a.de).replace('.', ',')} e agora tem ${agora}.${segue ? ' Já começou o próximo, com o mesmo foco.' : ''}`, !segue, j.id); return;
    }
    if (a.posicao) { const falta = 1 - a.feito + passo; adaptar(j, a.posicao, falta > 0 ? passo / falta : 1); j.secundarias[a.posicao] = Math.round(a.de! + (DOMINIO - a.de!) * a.feito); }
    if (a.feito < 1) return;
    delete j.aprendizado; if (a.caracteristica && !j.caracteristicas.includes(a.caracteristica)) j.caracteristicas = [...j.caracteristicas, a.caracteristica];
    this.jogo.mensagem('comissao', a.posicao ? `${j.apelido} aprendeu a jogar de ${NOME_POSICAO[a.posicao].toLowerCase()}` : `${j.apelido} ganhou uma característica: ${this.nome(a)}`, a.posicao ? `O treino terminou. Ali o geral dele é ${overall(j, a.posicao)}; na posição principal, ${overall(j)}. Em Treino dá para trocar a posição principal.` : `${CARACTERISTICAS[a.caracteristica!].descricao}\nO efeito em campo é um bônus pequeno.`, true, j.id);
  }
  /** Quem bateu no próprio limite libera a vaga, com um aviso só para todos. */
  private soltarNoLimite() {
    const l = this.meus().filter((j) => j.aprendizado?.foco && this.noLimite(j, posDoFoco(j.aprendizado.foco, j))); if (!l.length) return; for (const j of l) delete j.aprendizado;
    if (l.length === 1 && !l[0].topo) { const j = l[0], n = this.jogo.memoria.noClube(j), o = Math.round(overall(j)); j.topo = true; this.jogo.vivencia.conversar('topo', j, `${j.apelido} chegou ao melhor nível dele: ${o}.${n.geral && n.geral < o ? ` Em ${n.desde}, tinha ${n.geral}.` : ''}`); return; }
    for (const j of l) j.topo = true;
    this.jogo.mensagem('comissao', l.length === 1 ? `${l[0].apelido} segue no melhor nível dele` : `${l.length} jogadores chegaram ao melhor nível deles`, `${l.map((j) => `${j.apelido} (${Math.round(overall(j))})`).join(', ')}. Agora é manter o nível: a vaga de treino ficou livre, e dá para usar em uma característica nova.`, false, l[0].id);
  }
  /** Quem cresceu além do limite numa carreira antiga. A idade não piora a conta de quem já passou dos 29. */
  private alemDoLimite() { return this.meus().filter((j) => !j.emprestimo).map((j) => ({ j, alvo: limiteDoTreino(j, Math.min(29, this.jogo.idade(j))) })).filter((x) => overallAtributos(x.j.atr, x.j.posicao) > x.alvo + 0.5); }
  /** Uma vez por carreira: a comissão mostra quem passou do limite e o gestor escolhe. */
  private reavaliar() {
    const e = this.jogo.estado; if (e.reavaliou) return; e.reavaliou = true; const l = this.alemDoLimite(); if (l.length < REFORCO.ajuste.minimo) return;
    this.jogo.mensagem('comissao', 'A comissão reavaliou o seu elenco', `Você levou ${l.length} jogadores além do que se esperava deles: é o melhor trabalho que esta comissão já viu. Manter todos nesse nível cobra um preço. Sugestão: deixar o treino mais leve, e eles voltam ao limite aos poucos, uns ${REFORCO.ajuste.porAno} pontos por temporada. Os campeonatos ficam mais disputados.\n${l.sort((a, b) => overall(b.j) - overall(a.j)).slice(0, 14).map(({ j, alvo }) => `${j.apelido}: ${Math.round(overall(j))} → ${Math.round(alvo)}`).join('\n')}${l.length > 14 ? `\ne mais ${l.length - 14}` : ''}`, true); e.caixa[e.caixa.length - 1].acao = { tipo: 'evento', eventoId: 'reavaliacao' };
  }
  aceitarAjuste() { for (const { j, alvo } of this.alemDoLimite()) j.ajuste = alvo; }
  private ajustar() { for (const j of this.meus()) if (j.ajuste !== undefined) { const passa = overallAtributos(j.atr, j.posicao) - j.ajuste; if (passa <= 0.02) { delete j.ajuste; continue; } reforcar(j, 'posicao', -Math.min(passa, REFORCO.ajuste.porAno / 365)); j.ocultos.potencial = Math.min(j.ocultos.potencial, Math.max(j.ajuste, overallAtributos(j.atr, j.posicao))); } }
  diario() {
    this.reavaliar(); this.ajustar(); this.soltarNoLimite(); const pausa = this.jogo.dataFifa(), semana = SEMANA.planos[this.plano].ritmo;
    for (const j of this.garotos()) { for (const p of this.domina(j)) adaptar(j, p, 0.03); if (j.aprendizado) this.somar(j, 1 / j.aprendizado.dias); }
    for (const j of this.meus()) {
      if (!j.naSelecao) this.mexerNoRitmo(j, j.lesaoDias > 0 ? SEMANA.lesao : semana);
      if (j.plano?.foco === 'posicao') { const p = j.plano.posicao; delete j.plano; if (p && !j.aprendizado) this.comecar(j.id, { posicao: p }); }
      // posição já dominada não fica para trás: os atributos dela acompanham o jogador
      for (const p of this.domina(j)) adaptar(j, p, 0.03);
      if (j.aprendizado && j.lesaoDias <= 0 && !j.naSelecao) this.somar(j, ((pausa ? RITMO_DATA_FIFA : 1) * (1 + this.jogo.comissao.ganho('auxiliar')) * (1 + this.jogo.vivencia.talento('professor') * 0.1) * this.jogo.vivencia.traco('treino')) / j.aprendizado.dias);
    }
  }
  /** Jogar na posição que está aprendendo vale mais do que um dia de treino; jogar bem adianta o treino do geral. */
  aposJogo(posicaoDe: Map<string, Posicao>, notas = new Map<string, number>()) {
    for (const j of this.meus()) if (j.aprendizado?.foco) { const n = notas.get(j.id) ?? 0, dias = n >= REFORCO.notaOtima ? REFORCO.diasOtima : n >= REFORCO.notaBoa ? REFORCO.diasNota : n > 0 || posicaoDe.has(j.id) ? REFORCO.diasJogo : 0; if (dias) this.somar(j, dias / j.aprendizado.dias); }
    for (const j of this.meus()) if (j.aprendizado?.posicao && posicaoDe.get(j.id) === j.aprendizado.posicao) this.somar(j, DIAS_POR_JOGO / j.aprendizado.dias);
  }
}

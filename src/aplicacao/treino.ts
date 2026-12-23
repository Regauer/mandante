/** Treino individual: aprender posição ou característica, com prazo, vagas no CT e pausa por lesão. */
import { CARACTERISTICAS, type Caracteristica } from '../nucleo/entidades/caracteristicas';
import { familiaridade, overall, overallAtributos } from '../nucleo/entidades/overall';
import { NOME_POSICAO, POSICOES, type Aprendizado, type Jogador, type Posicao } from '../nucleo/entidades/tipos';
import { DIAS_POR_JOGO, RITMO_DATA_FIFA, caracteristicasPossiveis, diasParaCaracteristica, diasParaPosicao, distancia, DOMINIO, vagasDeTreino, type Distancia } from '../nucleo/desenvolvimento/aprendizado';
import type { Jogo } from './jogo';

export interface OpcaoPosicao { posicao: Posicao; dias: number; distancia: Distancia; sabe: number; hoje: number; depois: number }
export interface OpcaoCaracteristica { caracteristica: Caracteristica; dias: number }

export class Treino {
  constructor(private jogo: Jogo) {}
  private get ct() { return this.jogo.clubeDoGestor()?.nivelTreino ?? 30; }
  private meus(): Jogador[] { const g = this.jogo.estado.gestor.clubeId; return g ? this.jogo.elenco(g) : []; }
  vagas(): number { return vagasDeTreino(this.ct); }
  emCurso(): Jogador[] { return this.meus().filter((j) => j.aprendizado).sort((a, b) => this.faltam(a) - this.faltam(b)); }
  faltam(j: Jogador): number { const a = j.aprendizado; return a ? Math.max(1, Math.ceil((a.dias * (1 - a.feito)) / (1 + this.jogo.comissao.ganho('auxiliar')))) : 0; }
  nome(a: Aprendizado): string { return a.posicao ? NOME_POSICAO[a.posicao] : CARACTERISTICAS[a.caracteristica!].nome; }

  posicoes(j: Jogador): OpcaoPosicao[] {
    return POSICOES.flatMap((p) => { const dias = diasParaPosicao(j, p, this.jogo.idade(j), this.ct), d = distancia(j.posicao, p); return dias && d ? [{ posicao: p, dias, distancia: d, sabe: familiaridade(j, p), hoje: overall(j, p), depois: Math.round(overallAtributos(j.atr, p) * (0.7 + 0.003 * DOMINIO)) }] : []; }).sort((a, b) => b.depois - a.depois || a.dias - b.dias);
  }
  caracteristicas(j: Jogador): OpcaoCaracteristica[] { return caracteristicasPossiveis(j).map((c) => ({ caracteristica: c, dias: diasParaCaracteristica(j, c, this.jogo.idade(j), this.ct) })).sort((a, b) => a.dias - b.dias); }

  comecar(id: string, alvo: { posicao: Posicao } | { caracteristica: Caracteristica }): { ok: boolean; motivo: string } {
    const j = this.meus().find((x) => x.id === id); if (!j) return { ok: false, motivo: 'Só dá para treinar quem está no seu elenco.' };
    if (!j.aprendizado && this.emCurso().length >= this.vagas()) return { ok: false, motivo: `As ${this.vagas()} vagas de treino estão ocupadas. Espere alguém terminar, interrompa um treino ou melhore o CT.` };
    const dias = 'posicao' in alvo ? this.posicoes(j).find((x) => x.posicao === alvo.posicao)?.dias : this.caracteristicas(j).find((x) => x.caracteristica === alvo.caracteristica)?.dias;
    if (!dias) return { ok: false, motivo: 'Ele não pode aprender isso.' };
    j.aprendizado = { ...alvo, dias, feito: 0, ...('posicao' in alvo ? { de: familiaridade(j, alvo.posicao) } : {}) };
    return { ok: true, motivo: `${j.apelido} começou a treinar: ${this.nome(j.aprendizado)}. Leva cerca de ${dias} dias.` };
  }
  parar(id: string) { const j = this.jogo.estado.jogadores[id]; if (j) delete j.aprendizado; }

  /** Troca a posição principal por uma que ele já domina. A antiga continua dominada. */
  tornarPrincipal(id: string, p: Posicao): { ok: boolean; motivo: string } {
    const j = this.meus().find((x) => x.id === id); if (!j || (j.secundarias[p] ?? 0) < DOMINIO) return { ok: false, motivo: 'Ele ainda não domina essa posição.' };
    const antiga = j.posicao, antes = overall(j); j.posicao = p; delete j.secundarias[p]; j.secundarias[antiga] = 95; const muda = overall(j) - antes;
    if (j.ovrTemporada !== undefined) j.ovrTemporada += muda; if (j.ovrMesAntes !== undefined) j.ovrMesAntes += muda; if (j.aprendizado?.posicao === antiga) delete j.aprendizado;
    return { ok: true, motivo: `${j.apelido} agora é ${NOME_POSICAO[p].toLowerCase()}.` };
  }
  domina(j: Jogador): Posicao[] { return (Object.keys(j.secundarias) as Posicao[]).filter((p) => (j.secundarias[p] ?? 0) >= DOMINIO); }

  private somar(j: Jogador, v: number) {
    const a = j.aprendizado!; a.feito = Math.min(1, a.feito + v);
    if (a.posicao) j.secundarias[a.posicao] = Math.round(a.de! + (DOMINIO - a.de!) * a.feito);
    if (a.feito < 1) return;
    delete j.aprendizado; if (a.caracteristica && !j.caracteristicas.includes(a.caracteristica)) j.caracteristicas = [...j.caracteristicas, a.caracteristica];
    this.jogo.mensagem('comissao', a.posicao ? `${j.apelido} aprendeu a jogar de ${NOME_POSICAO[a.posicao].toLowerCase()}` : `${j.apelido} ganhou uma característica: ${this.nome(a)}`, a.posicao ? `O treino terminou. Ali o geral dele é ${overall(j, a.posicao)}; na posição principal, ${overall(j)}. Em Treino dá para trocar a posição principal.` : `${CARACTERISTICAS[a.caracteristica!].descricao}\nO efeito em campo é um bônus pequeno.`, true, j.id);
  }
  diario() {
    const pausa = this.jogo.dataFifa();
    for (const j of this.meus()) {
      if (j.plano?.foco === 'posicao') { const p = j.plano.posicao; delete j.plano; if (p && !j.aprendizado) this.comecar(j.id, { posicao: p }); }
      if (j.aprendizado && j.lesaoDias <= 0 && !j.naSelecao) this.somar(j, ((pausa ? RITMO_DATA_FIFA : 1) * (1 + this.jogo.comissao.ganho('auxiliar'))) / j.aprendizado.dias);
    }
  }
  /** Jogar na posição que está aprendendo vale mais do que um dia de treino. */
  aposJogo(posicaoDe: Map<string, Posicao>) {
    for (const j of this.meus()) if (j.aprendizado?.posicao && posicaoDe.get(j.id) === j.aprendizado.posicao) this.somar(j, DIAS_POR_JOGO / j.aprendizado.dias);
  }
}

/** Contratos no fim: quem precisa de uma decisão sua, e o aviso de que o clube não vai renovar. */
import { clamp } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador } from '../nucleo/entidades/tipos';
import regras from '../../dados/contrato.json';
import type { Jogo } from './jogo';

const R = regras.fim;
export class Contratos {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }
  /** Do seu clube, com vínculo até o fim desta temporada. Emprestado de fora não conta: o contrato é com o dono. */
  vencendo(): Jogador[] {
    const g = this.e.gestor.clubeId; if (!g) return [];
    return [...this.jogo.elenco(g).filter((j) => !j.emprestimo), ...this.jogo.negocios.emprestadosPorMim()].filter((j) => j.contrato && j.contrato.fim <= this.e.temporada).sort((a, b) => overall(b) - overall(a));
  }
  vence(j: Jogador): boolean { return !!j.contrato && j.contrato.fim <= this.e.temporada; }
  naoRenova(j: Jogador): boolean { return j.naoRenova === this.e.temporada && this.vence(j); }
  /** Esperam uma resposta sua: ainda sem decisão, sem pré-contrato com outro clube e sem pedido de adiar. */
  pendentes(): Jogador[] { return this.vencendo().filter((j) => !this.naoRenova(j) && !this.jogo.pre.de(j.id) && (j.adiaContrato ?? 0) <= this.e.dia); }
  adiar(id: string) { const j = this.vencendo().find((x) => x.id === id); if (j) j.adiaContrato = this.e.dia + R.adia; }
  /** O que ele representa: lugar no elenco e quanto jogou. */
  leitura(j: Jogador): { lugar: number; naPosicao: number; opcoes: number } {
    const l = this.jogo.elenco(this.e.gestor.clubeId!).slice().sort((a, b) => overall(b) - overall(a)), p = l.filter((x) => x.posicao === j.posicao); return { lugar: l.indexOf(j) + 1, naPosicao: p.indexOf(j) + 1, opcoes: p.length };
  }
  /** Avisa que não vai renovar. Ele cumpre o contrato e sai de graça; a reação depende do jeito dele e do tamanho dele no time. */
  dispensar(id: string): { ok: boolean; motivo: string } {
    const j = this.vencendo().find((x) => x.id === id); if (!j || this.naoRenova(j)) return { ok: false, motivo: 'Não há o que avisar.' };
    const { lugar } = this.leitura(j), titular = lugar > 0 && lugar <= 11, frio = j.pers.profissionalismo >= 60, perde = Math.round((titular ? R.moralTitular : R.moral) * (frio ? 0.5 : 1)); j.naoRenova = this.e.temporada; j.moral = clamp(j.moral - perde, 0, 100);
    const fala = frio ? 'Agradeço por falarem cara a cara. Vou honrar a camisa até o último jogo.' : j.pers.temperamento >= 65 ? 'Esperava mais respeito depois de tudo. Vou procurar quem me queira.' : titular ? 'Não esperava ouvir isso agora. Preciso de um tempo para digerir.' : 'Tudo bem, já imaginava. Vou aproveitar para jogar o que der.';
    this.jogo.mensagem('jogador', `${j.apelido} soube que não fica`, `${fala}\nEle joga até o fim de ${j.contrato!.fim} e sai de graça. De julho em diante, pode assinar com outro clube.`, false, j.id);
    return { ok: true, motivo: `${j.apelido} foi avisado e sai no fim de ${j.contrato!.fim}.` };
  }
  /** Mudou de ideia: ele aceita conversar de novo, mais caro do que antes. */
  voltarAtras(id: string): { ok: boolean; motivo: string } { const j = this.vencendo().find((x) => x.id === id); if (!j || !this.naoRenova(j)) return { ok: false, motivo: 'Nada a desfazer.' }; delete j.naoRenova; j.magoado = this.e.temporada; return { ok: true, motivo: `${j.apelido} topa conversar, mas vai pedir mais.` }; }
  fator(j: Jogador): number { return j.magoado === this.e.temporada ? R.magoado : 1; }
}

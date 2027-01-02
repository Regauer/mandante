/** Último dia da janela: o jogo para e o relógio anda por horas. Quem vende tem mais pressa a cada hora, e as propostas deixadas na mesa são respondidas no caminho. */
import regras from '../../dados/fechamento.json';
import { overall } from '../nucleo/entidades/overall';
import type { FechamentoDaJanela, MesaDeNegocio } from '../nucleo/entidades/tipos';
import { arredondarValor } from '../nucleo/mercado/valor';
import { ehSelecao } from './selecoes';
import { dinheiro, type Jogo } from './jogo';

export const FIM_DO_DIA = regras.fim;

export class Fechamento {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }
  /** O dia em curso, se o relógio estiver andando. */
  get atual(): FechamentoDaJanela | null { const f = this.e.fechamento; return f && f.dia === this.e.dia && !f.acabou ? f : null; }
  /** O último que aconteceu, para mostrar o resumo depois que fecha. */
  get ultimo(): FechamentoDaJanela | null { return this.e.fechamento ?? null; }
  /** De 0 (começo do dia) a 1 (última hora). */
  get progresso(): number { const f = this.atual; return f ? Math.min(1, (f.hora - regras.comeca) / (regras.fim - regras.comeca)) : 0; }

  /** Chamado antes de virar o dia: diz se o jogo deve parar no último dia da janela. */
  parar(): boolean {
    const jan = this.jogo.mercado.janelaAtual(), e = this.e, gid = e.gestor.clubeId;
    if (!jan || e.dia !== jan.fim || !gid || ehSelecao(gid) || e.modo.simplificado) return false;
    if (e.fechamento?.dia === e.dia) return !e.fechamento.acabou;
    const jogou = e.partidas.some((p) => p.dia === e.dia && p.jogada && (p.mandanteId === gid || p.visitanteId === gid));
    e.fechamento = { dia: e.dia, hora: jogou ? regras.depoisDoJogo : regras.comeca, feed: [], mesas: [], comprei: 0, vendi: 0 };
    this.contar('sistema', `Último dia da janela. Tudo o que não fechar até a meia-noite só volta na próxima.`);
    return true;
  }
  private contar(tipo: FechamentoDaJanela['feed'][number]['tipo'], texto: string, jogadorId?: string) { const f = this.e.fechamento!; f.feed = [{ hora: f.hora, tipo, texto, ...(jogadorId ? { jogadorId } : {}) }, ...f.feed].slice(0, 80); }

  // ---------------------------------------------------------------- propostas na mesa
  mesa(jogadorId: string): MesaDeNegocio | null { return this.e.fechamento?.mesas.find((m) => m.jogadorId === jogadorId) ?? null; }
  /** Deixa uma proposta com o clube. A resposta vem em algumas horas, e o clube fica mais flexível perto do fim. */
  propor(jogadorId: string, bruto: number): { ok: boolean; motivo: string } {
    const f = this.atual, j = this.e.jogadores[jogadorId]; if (!f || !j?.clubeId) return { ok: false, motivo: 'A janela já fechou.' };
    const valor = arredondarValor(bruto), veto = this.jogo.mercado.vetoDaCompra(j, valor); if (veto) return { ok: false, motivo: veto };
    const abertas = f.mesas.filter((m) => m.estado === 'esperando' && m.jogadorId !== jogadorId); if (abertas.length >= regras.maximoNaMesa) return { ok: false, motivo: `Você já espera ${regras.maximoNaMesa} respostas. Aguarde ou retire uma proposta.` };
    const resposta = Math.min(regras.fim, f.hora + this.jogo.rng.int(regras.resposta[0], regras.resposta[1])), antiga = this.mesa(jogadorId);
    f.mesas = [{ jogadorId, clubeId: j.clubeId, valor, resposta, estado: 'esperando', rodada: (antiga?.rodada ?? 0) + 1 }, ...f.mesas.filter((m) => m.jogadorId !== jogadorId)];
    this.contar('sua', `Você ofereceu ${dinheiro(valor)} ao ${this.jogo.clube(j.clubeId).nomeCurto} por ${j.apelido}.`, j.id);
    return { ok: true, motivo: `Proposta enviada. O ${this.jogo.clube(j.clubeId).nomeCurto} responde até ${resposta >= 24 ? 'meia-noite' : `${resposta}h`}.` };
  }
  retirar(jogadorId: string) { const f = this.e.fechamento; if (f) f.mesas = f.mesas.filter((m) => m.jogadorId !== jogadorId); }

  private responder(m: MesaDeNegocio) {
    const j = this.e.jogadores[m.jogadorId]; if (!j || j.clubeId !== m.clubeId) { m.estado = 'recusada'; m.texto = 'Ele já foi para outro clube.'; this.contar('ruim', `${j?.apelido ?? 'O jogador'} foi para outro clube antes da resposta.`); return; }
    const r = this.jogo.mercado.responderNoPrazo(j, m.valor, regras.pressa * this.progresso); m.estado = r.ok ? 'aceita' : 'recusada'; m.texto = r.motivo; m.pede = r.pede;
    this.contar(r.ok ? 'boa' : 'ruim', r.motivo, j.id);
  }

  // ---------------------------------------------------------------- relógio
  /** Passa até `horas` horas. Para antes quando chega resposta ou oferta. Devolve quantas passaram. */
  avancar(horas: number, semParar = false): number {
    let n = 0; for (; n < horas && this.atual; n++) if (this.umaHora() && !semParar) return n + 1; return n;
  }
  /** Uma hora de mercado. Verdadeiro quando algo pede a atenção do gestor. */
  private umaHora(): boolean {
    const f = this.atual!, e = this.e, m = this.jogo.mercado, rng = this.jogo.rng; f.hora++; let chama = false;
    for (const x of f.mesas) if (x.estado === 'esperando' && x.resposta <= f.hora) { this.responder(x); chama = true; }
    // quem ofereceu por um jogador seu também corre contra o relógio
    for (const p of [...(e.propostas ?? [])]) {
      const j = e.jogadores[p.jogadorId], c = this.jogo.clube(p.clubeId); if (!j || p.emprestimo) continue;
      if (p.valor < p.teto && rng.chance(regras.melhora)) { p.valor = Math.min(p.teto, arredondarValor(p.valor * rng.range(regras.aumento[0], regras.aumento[1]))); this.contar('oferta', `O ${c.nomeCurto} subiu a oferta por ${j.apelido} para ${dinheiro(p.valor)}.`, j.id); chama = true; }
      else if (p.interesse === 'baixo' && rng.chance(regras.desiste)) { e.propostas = (e.propostas ?? []).filter((x) => x !== p); m.encerrarMensagem(p.id, 'O comprador foi atrás de outro'); this.contar('ruim', `O ${c.nomeCurto} desistiu de ${j.apelido}.`, j.id); }
    }
    if (f.hora < regras.fim) {
      const antes = new Set((e.propostas ?? []).map((p) => p.id)), ultima = e.transferencias?.[0];
      m.ofertasDoPrazo(regras.oferta, regras.emprestimo, regras.maximoDeOfertas); m.comprasDoPrazo(regras.compras, regras.comprasExtras);
      for (const p of e.propostas ?? []) if (!antes.has(p.id)) { const j = e.jogadores[p.jogadorId]; p.expira = e.dia; this.contar('oferta', p.emprestimo ? `O ${this.jogo.clube(p.clubeId).nomeCurto} quer ${j.apelido} (${j.posicao}, geral ${overall(j)}) emprestado.` : `O ${this.jogo.clube(p.clubeId).nomeCurto} ofereceu ${dinheiro(p.valor)} por ${j.apelido} (${j.posicao}, geral ${overall(j)}).`, j.id); chama = true; }
      for (const t of e.transferencias ?? []) { if (t === ultima) break; if (t.paraId !== e.gestor.clubeId && t.deId !== e.gestor.clubeId) this.contar('mercado', `${this.jogo.clube(t.paraId).nomeCurto} contratou ${t.nome}${t.deId ? `, do ${this.jogo.clube(t.deId).nomeCurto}` : ''}, por ${dinheiro(t.valor)}.`, t.jogadorId); }
    }
    if (f.hora >= regras.fim) this.fechar();
    return chama;
  }
  private fechar() {
    const f = this.e.fechamento!, gid = this.e.gestor.clubeId, hoje = (this.e.transferencias ?? []).filter((t) => t.dia === f.dia);
    f.mesas = f.mesas.filter((m) => m.estado !== 'esperando'); f.comprei = hoje.filter((t) => t.paraId === gid).length; f.vendi = hoje.filter((t) => t.deId === gid).length;
    this.contar('sistema', `Janela fechada. Hoje você contratou ${f.comprei} e vendeu ${f.vendi}.`); f.acabou = true;
  }
}

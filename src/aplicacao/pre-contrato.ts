/** Pré-contrato: no último semestre do vínculo, o jogador acerta com outro clube de graça e muda na virada da temporada. Vale para você e para os rivais. */
import regrasJson from '../../dados/mercado.json';
import { hashString } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador, PapelId, PreContrato } from '../nucleo/entidades/tipos';
import { salarioPorOverall } from '../nucleo/gerador/jogador';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { partes } from '../nucleo/tempo/datas';
import { dinheiro, type Jogo } from './jogo';


const R = regrasJson.preContrato;
export class PreContratos {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }
  private get l(): PreContrato[] { return this.e.preContratos ?? []; }
  de(id: string) { return this.l.find((p) => p.jogadorId === id) ?? null; }
  meus() { return this.l.filter((p) => p.paraId === this.e.gestor.clubeId); }
  /** Aberto de julho em diante para quem fica livre no fim da temporada. */
  livreParaAssinar(j: Jogador) { return !!j.clubeId && !j.emprestimo && !!j.contrato && j.contrato.fim <= this.e.temporada && partes(this.e.dia).mes >= R.mes && !this.e.calendario.temporadaEncerrada && !this.de(j.id); }

  assinar(id: string, salario: number, anos: number, papel: PapelId, luvas: number): { ok: boolean; motivo: string } {
    const j = this.e.jogadores[id], meu = this.jogo.clubeDoGestor(); if (!meu || !j || j.clubeId === meu.id || !this.livreParaAssinar(j)) return { ok: false, motivo: 'Ele não pode assinar pré-contrato agora.' };
    const elenco = this.jogo.elenco(meu.id), ficam = elenco.filter((x) => x.contrato && x.contrato.fim > this.e.temporada && this.de(x.id)?.paraId === undefined);
    if (ficam.length + this.meus().length >= regrasJson.maxElenco) return { ok: false, motivo: 'Seu elenco do ano que vem já está cheio.' };
    const av = this.jogo.mercado.avaliarContrato(j, salario, luvas, anos, papel); if (!av.ok) return av;
    const folha = folhaSalarial(ficam) + this.meus().reduce((s, p) => s + p.salario, 0) + salario; if (folha > meu.financas.limiteFolha) return { ok: false, motivo: `A diretoria vetou: a folha do ano que vem passaria do limite de ${dinheiro(meu.financas.limiteFolha)}.` };
    if (meu.financas.saldo - luvas < this.jogo.limiteCredito(meu) * 0.5) return { ok: false, motivo: 'O caixa não comporta as luvas.' };
    if (luvas > 0) this.jogo.lancar(meu, 'Luvas', -luvas);
    this.e.preContratos = [...this.l, { jogadorId: id, paraId: meu.id, salario, anos, dia: this.e.dia, papel }];
    this.jogo.mensagem('sistema', `Pré-contrato: ${j.apelido}`, `${j.nome} assinou com o ${meu.nomeCurto} e chega na virada da temporada, sem custo de transferência. Até lá, ele segue no ${this.jogo.clube(j.clubeId!).nomeCurto}.`, false);
    return { ok: true, motivo: `${j.apelido} chega em janeiro, de graça.` };
  }

  /** Clube da máquina não deixa o craque sair de graça: renova os melhores antes de o pré-contrato abrir. */
  private renovarAntes() {
    const V = R.renovaAntes, rng = this.jogo.rng, meu = this.e.gestor.clubeId;
    for (const c of Object.values(this.e.clubes)) { if (c.id === meu) continue; const elenco = this.jogo.elenco(c.id); for (const j of [...elenco].sort((a, b) => overall(b) - overall(a)).slice(0, V.melhores)) { if (!j.contrato || j.emprestimo || j.contrato.fim > this.e.temporada || !rng.chance(V.chance - Math.max(0, this.jogo.idade(j) - V.idade) * V.porAno)) continue; j.contrato = { salario: Math.max(j.contrato.salario, this.jogo.salarioNaRenovacao(j, c, elenco)), fim: this.e.temporada + (this.jogo.idade(j) <= 30 ? rng.int(2, 4) : rng.int(1, 2)) }; } }
  }
  /** Uma vez por mês os clubes procuram quem está em fim de contrato. */
  mensal() {
    const mes = partes(this.e.dia).mes, meu = this.jogo.clubeDoGestor(), rng = this.jogo.rng; if (mes < R.mes || this.e.calendario.temporadaEncerrada) return; if (mes === R.mes) this.renovarAntes();
    if (meu && mes === R.mes) { const v = this.jogo.elenco(meu.id).filter((j) => this.livreParaAssinar(j)); if (v.length) this.jogo.mensagem('comissao', 'Já podem assinar com outro clube', `Estão no último semestre de contrato e podem fechar pré-contrato de graça:\n${v.map((j) => `• ${j.nome} (${j.posicao}, ${this.jogo.idade(j)} anos)`).join('\n')}\nRenovar encerra o assunto.`, true); }
    const clubes = Object.values(this.e.clubes).filter((c) => c.reputacao >= R.reputacaoMinima);
    for (const j of Object.values(this.e.jogadores)) {
      const ehMeu = !!meu && j.clubeId === meu.id; if (!this.livreParaAssinar(j) || overall(j) < R.geralMinimo || this.jogo.idade(j) > R.idadeMaxima || !rng.chance(ehMeu ? R.chanceMeu : R.chance)) continue;
      const de = this.jogo.clube(j.clubeId!), o = overall(j), pais = this.jogo.paisDo(de.id);
      const quer = clubes.filter((c) => c.id !== de.id && c.id !== meu?.id && c.reputacao >= de.reputacao - R.folga && c.reputacao <= de.reputacao + 18 && (hashString(`${c.id}${j.id}`) % 5 === 0 || this.jogo.paisDo(c.id) === pais) && this.jogo.elenco(c.id).length < 32 && o >= this.jogo.mercado.melhorNaPosicao(c.id, j.posicao) - 4 && o <= this.jogo.mercado.melhorNaPosicao(c.id, j.posicao) + 9);
      if (!quer.length) continue; const c = rng.weighted(quer, (x) => this.jogo.mercado.pesoComprador(x, de, j));
      this.e.preContratos = [...this.l, { jogadorId: j.id, paraId: c.id, salario: Math.round(Math.max(j.contrato!.salario * 1.05, salarioPorOverall(o, this.jogo.idade(j))) / 500) * 500, anos: rng.int(2, 4), dia: this.e.dia }];
      if (ehMeu) this.jogo.mensagem('comissao', `${j.apelido} assinou com o ${c.nomeCurto}`, `${j.nome} fechou pré-contrato e sai de graça no fim da temporada. Até lá, ele segue no elenco. Para evitar isso, renove antes do último semestre.`, true, j.id);
      else if (o >= 80 || (meu && this.jogo.paisDo(c.id) === this.jogo.paisDo(meu.id) && o >= 73)) this.jogo.mensagem('imprensa', `${j.apelido} acerta com o ${c.nomeCurto}`, `${j.nome} assinou pré-contrato e deixa o ${de.nomeCurto} no fim da temporada.`, false);
    }
  }

  /** Virada do ano: cada um se apresenta ao clube novo. */
  virada() {
    const chegam: string[] = [];
    for (const p of this.l) { const j = this.e.jogadores[p.jogadorId], de = j?.clubeId ? this.jogo.clube(j.clubeId) : null; if (!j || !de || !j.contrato || j.contrato.fim >= this.e.temporada) { if (p.paraId === this.e.gestor.clubeId) this.jogo.mensagem('comissao', `O pré-contrato de ${j?.apelido ?? 'um jogador'} caiu`, j && de ? `${j.nome} renovou ou mudou de clube antes da virada e segue no ${de.nomeCurto}.` : 'Ele encerrou a carreira antes de se apresentar.', true); continue; } this.jogo.mercado.transferir(j, de, this.jogo.clube(p.paraId), 0, { salario: p.salario, fim: this.e.temporada + p.anos - 1 }); if (p.paraId === this.e.gestor.clubeId) { chegam.push(j.nome); if (p.papel) j.promessa = { papel: p.papel, desde: this.e.dia }; if (!this.jogo.negocios.pedeMulta(j)) j.semMulta = true; } }
    this.e.preContratos = []; if (chegam.length) this.jogo.mensagem('comissao', chegam.length === 1 ? `${chegam[0]} se apresentou` : 'Reforços se apresentaram', `Chegaram por pré-contrato: ${chegam.join(', ')}.`, true);
  }
}

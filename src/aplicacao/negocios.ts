/** Negócios além da compra simples: empréstimos, multa rescisória, venda futura, bônus por meta e função prometida. */
import regras from '../../dados/negocios.json';
import CONTRATO from '../../dados/contrato.json';
import { clamp, hashString } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { Clube, Extras, Jogador, PapelId, PropostaRecebida, TermosEmprestimo } from '../nucleo/entidades/tipos';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { arredondarValor } from '../nucleo/mercado/valor';
import { dinheiro, type Jogo, type ResultadoContratacao } from './jogo';
import { REGRAS_MERCADO } from './transferencias';

export const NEGOCIOS = regras;
export const PAPEIS = regras.papeis as { id: PapelId; nome: string; salario: number; folga: number; jogos: number; texto: string }[];
export const papel = (id?: PapelId) => PAPEIS.find((p) => p.id === id) ?? PAPEIS[2];
export interface OfertaEmprestimo extends TermosEmprestimo { clubeId: string }
/** Resposta do dono quando você pede alguém: se não serve, o que serviria. */
export interface RespostaEmprestimo extends ResultadoContratacao { contra?: { parte: number; taxa: number } }

export class Negocios {
  constructor(private jogo: Jogo) {}
  private get e() { return this.jogo.estado; }
  private get m() { return this.jogo.mercado; }

  // ---------------------------------------------------------------- multa rescisória
  multa(j: Jogador): number { return j.multa ?? arredondarValor(this.m.valor(j) * (this.m.importancia(j) === 2 ? regras.multa.destaque : regras.multa.comum)); }
  /** Quem é ambicioso pede uma multa no contrato, para poder sair. Os outros assinam sem multa. */
  pedeMulta(j: Jogador): boolean { return j.querMulta ?? j.pers.ambicao >= CONTRATO.descanso.pedeMulta; }
  /** Paga a multa à vista: o clube não pode recusar, nem por um intocável. Falta acertar com o jogador. */
  pagarMulta(id: string): ResultadoContratacao {
    const j = this.e.jogadores[id], meu = this.jogo.clubeDoGestor();
    if (!j?.clubeId || !meu || j.clubeId === meu.id || j.emprestimo) return { ok: false, motivo: 'Operação inválida.' };
    if (!this.m.janelaAtual()) return { ok: false, motivo: 'A janela de transferências está fechada.' };
    const pre = this.jogo.pre.de(id); if (pre) return { ok: false, motivo: `${j.apelido} já assinou com o ${this.jogo.clube(pre.paraId).nomeCurto} para a próxima temporada.` };
    const v = this.multa(j), verba = this.jogo.verbaRestante();
    if (v > verba) return { ok: false, motivo: `A multa é de ${dinheiro(v)} e a verba da temporada tem ${dinheiro(Math.max(0, verba))}.` };
    if (meu.financas.saldo - v < this.jogo.limiteCredito(meu) * 0.5) return { ok: false, motivo: 'A multa é paga à vista e o caixa não comporta.' };
    this.e.acordos = [...(this.e.acordos ?? []).filter((a) => a.jogadorId !== id), { jogadorId: id, clubeId: j.clubeId, valor: v, plano: { entrada: 1, parcelas: 0, adiar: false }, expira: Math.min(this.e.dia + REGRAS_MERCADO.diasValidadeAcordo, this.m.janelaAtual()!.fim) }];
    return { ok: true, motivo: `Multa de ${dinheiro(v)} aceita: o ${this.jogo.clube(j.clubeId).nomeCurto} não pode segurar ${j.apelido}. Agora é com ele.` };
  }

  /** Só paga a multa quem ganha um titular, ou uma joia de até 21 anos com teto acima do titular de lá. */
  private serveParaMulta(j: Jogador, clubeId: string): boolean { const dono = this.m.melhorNaPosicao(clubeId, j.posicao), o = overall(j); return o >= dono - 1 && o >= this.m.nivelDoClube(clubeId).media - 2 || this.jogo.idade(j) <= 21 && j.potEstimado[0] > dono && o >= dono - 12; }

  // ---------------------------------------------------------------- extras da proposta
  /** Quanto os extras valem para o vendedor, em dinheiro de hoje. */
  valorExtras(alvo: Jogador, x: Extras): number {
    const idade = this.jogo.idade(alvo), v = this.m.valor(alvo);
    let s = (x.revenda ?? 0) * v * (idade <= 22 ? regras.revenda.pesoJovem : idade <= 27 ? regras.revenda.pesoMeio : regras.revenda.pesoVelho);
    if (x.bonus?.valor) { const B = regras.bonus, chance = x.bonus.meta === 'gols' ? B.chance.gols[alvo.posicao] : B.chance.jogos; s += Math.min(x.bonus.valor, v * B.maximo / Math.max(0.05, chance)) * B.peso * chance; }
    const t = x.trocaId ? this.e.jogadores[x.trocaId] : null;
    if (t) s += this.valorDaTroca(t, alvo);
    return s;
  }
  /** Quanto um jogador seu conta numa troca, com os mesmos cortes de uma venda. */
  valorDaTroca(t: Jogador, alvo: Jogador): number { return this.m.valorDeSaida(t) * (this.serve(t, alvo) ? regras.troca.precisa : regras.troca.sobra); }
  private serve(t: Jogador, alvo: Jogador): boolean {
    const el = this.jogo.elenco(alvo.clubeId!).filter((x) => x.id !== alvo.id && x.posicao === t.posicao).map((x) => overall(x));
    return el.length < 2 || overall(t) >= Math.max(...el) - 3;
  }
  leituraTroca(tid: string, alvo: Jogador): { texto: string; ok: boolean } {
    const t = this.e.jogadores[tid], v = this.jogo.clube(alvo.clubeId!), meu = this.jogo.clubeDoGestor()!;
    const pre = this.jogo.pre.de(tid); if (pre) return { ok: false, texto: `${t.apelido} já assinou com o ${this.jogo.clube(pre.paraId).nomeCurto} para a próxima temporada.` };
    if (this.m.recemChegado(t)) return { ok: false, texto: `${t.apelido} chegou nesta janela e só pode sair na próxima.` };
    if (v.reputacao < meu.reputacao - 18) return { ok: false, texto: `${t.apelido} não aceita ir para o ${v.nomeCurto}.` };
    return this.serve(t, alvo) ? { ok: true, texto: `O ${v.nomeCurto} gosta de ${t.apelido}: conta como ${dinheiro(this.valorDaTroca(t, alvo))}.` } : { ok: true, texto: `O ${v.nomeCurto} não precisa de ${t.apelido}: conta só como ${dinheiro(this.valorDaTroca(t, alvo))}.` };
  }
  /** Depois da transferência: quem tinha porcentagem recebe; os combinados novos ficam anotados. */
  aplicarRevenda(j: Jogador, de: Clube, valor: number) {
    const r = j.revenda; if (!r || valor <= 0) return; delete j.revenda;
    const dono = this.e.clubes[r.clubeId]; if (!dono || dono.id === de.id) return;
    const v = Math.round(valor * r.pct), gid = this.e.gestor.clubeId;
    this.jogo.lancar(de, 'Repasse de venda futura', -v); this.jogo.lancar(dono, 'Porcentagem de venda futura', v);
    if (dono.id === gid) this.jogo.mensagem('diretoria', `Dinheiro que volta: ${j.apelido} foi vendido`, `Você guardou ${Math.round(r.pct * 100)}% de uma venda futura de ${j.nome}. O ${de.nomeCurto} negociou o jogador e o clube recebeu ${dinheiro(v)}.`, true);
    else if (de.id === gid) this.jogo.mensagem('diretoria', 'Repasse da venda', `${Math.round(r.pct * 100)}% da venda de ${j.apelido} (${dinheiro(v)}) foi para o ${dono.nomeCurto}, como combinado na compra.`, false);
  }

  // ---------------------------------------------------------------- empréstimos
  emprestadosParaMim() { return this.jogo.elenco(this.e.gestor.clubeId!).filter((j) => j.emprestimo); }
  emprestadosPorMim() { return this.jogo.emprestados().filter((j) => j.emprestimo!.donoId === this.e.gestor.clubeId && this.e.jogadores[j.id] === j); }

  /** Bom demais para vir emprestado: quem está bem acima dos onze melhores do seu time prefere ficar onde está. */
  bomDemais(j: Jogador): boolean { const l = this.jogo.elenco(this.e.gestor.clubeId!).map((x) => overall(x)).sort((a, b) => b - a).slice(0, 11); return overall(j) > l.reduce((s, v) => s + v, 0) / Math.max(1, l.length) + regras.emprestimo.acimaDoTime; }
  /** Reservas de outros clubes que jogariam no seu nível, os melhores primeiro. */
  sugestoes(n: number): Jogador[] {
    const meu = this.jogo.clubeDoGestor(); if (!meu) return [];
    const meus = this.jogo.elenco(meu.id).map((j) => overall(j)).sort((a, b) => b - a), piso = meus[Math.min(meus.length - 1, 13)] ?? 50;
    const cabe = Math.max(meu.financas.limiteFolha - folhaSalarial(this.jogo.elenco(meu.id)), meu.financas.limiteFolha * 0.02) * 2;
    const sai: Jogador[] = [], vistos = new Set<string>();
    for (const folga of [1, 5, 10]) {
    const r: { j: Jogador; o: number }[] = [];
    for (const j of Object.values(this.e.jogadores)) {
      if (vistos.has(j.id)) continue;
      if (!j.clubeId || j.clubeId === meu.id || j.emprestimo || !j.contrato || j.contrato.fim <= this.e.temporada || j.lesaoDias > 30 || j.contrato.salario > cabe) continue;
      const o = this.jogo.overallVisto(j); if (o < piso - folga || o > piso + 14) continue;
      r.push({ j, o });
    }
    r.sort((a, b) => b.o - a.o);
    for (const { j } of r) { vistos.add(j.id); if (!this.bomDemais(j) && this.m.importancia(j) < 1 && this.m.dificuldade(j).id <= 4) sai.push(j); if (sai.length >= n) break; }
    if (sai.length >= Math.min(n, 6)) break;
    }
    return sai;
  }

  /** Pede um jogador emprestado até o fim da temporada, pagando parte do salário e, se quiser, uma taxa. */
  pedirEmprestado(id: string, minhaParte: number, taxa: number, opcao: boolean): RespostaEmprestimo {
    const j = this.e.jogadores[id], meu = this.jogo.clubeDoGestor();
    if (!j?.clubeId || !meu || j.clubeId === meu.id || !j.contrato || j.emprestimo) return { ok: false, motivo: 'Esse jogador não pode ser emprestado agora.' };
    if (!this.m.janelaAtual()) return { ok: false, motivo: 'A janela de transferências está fechada.' };
    const dono = this.jogo.clube(j.clubeId), idade = this.jogo.idade(j), imp = this.m.importancia(j), el = this.jogo.elenco(meu.id);
    if (el.length >= REGRAS_MERCADO.maxElenco) return { ok: false, motivo: 'Seu elenco está cheio.' };
    if (this.emprestadosParaMim().length >= regras.emprestimo.maxElencoEmprestados) return { ok: false, motivo: `O limite é de ${regras.emprestimo.maxElencoEmprestados} emprestados no elenco.` };
    if (j.contrato.fim <= this.e.temporada) return { ok: false, motivo: `O contrato de ${j.apelido} termina nesta temporada. Não dá para emprestar.` };
    if (imp >= 1) return { ok: false, motivo: `${j.apelido} joga aqui. Só sai vendido.` };
    if (this.bomDemais(j)) return { ok: false, motivo: `${j.apelido} só sai emprestado para um time do nível dele.` };
    if (this.m.dificuldade(j).id >= 5 && minhaParte < 1) return { ok: false, motivo: `${j.apelido} está muito acima do seu time. Só conversamos se vocês pagarem todo o salário dele.` };
    const conversa = (this.e.conversasEmprestimo ??= {})[id]; if (conversa && this.e.dia - conversa.dia >= regras.emprestimo.esfria) delete this.e.conversasEmprestimo[id];
    const tentativas = this.e.conversasEmprestimo[id]?.n ?? 0; if (tentativas >= regras.emprestimo.tentativas) return { ok: false, motivo: `O ${dono.nomeCurto} cansou da conversa. Tente de novo daqui a alguns dias.` };
    const nota = (imp === -1 ? 0.45 : 0.2) + (idade <= 22 ? 0.2 : 0) + minhaParte * 0.45 + clamp((taxa / Math.max(1, this.m.valor(j))) * 4, 0, 0.5) - (opcao && idade <= 22 ? 0.15 : 0);
    if (nota < regras.emprestimo.aceita) {
      this.e.conversasEmprestimo[id] = { dia: this.e.dia, n: tentativas + 1 };
      // o dono diz o que serviria: primeiro mais salário; se nem tudo basta, completa com taxa
      let falta = regras.emprestimo.aceita - nota; const parte = Math.min(1, Math.ceil((minhaParte + falta / 0.45) * 20) / 20); falta -= (parte - minhaParte) * 0.45; const mais = falta > 0.001 ? (Math.min(0.5, clamp((taxa / Math.max(1, this.m.valor(j))) * 4, 0, 0.5) + falta) / 4) * this.m.valor(j) : 0, novaTaxa = Math.max(taxa, Math.ceil((mais * 1.02) / 10000) * 10000), ultima = tentativas + 1 >= regras.emprestimo.tentativas;
      return { ok: false, motivo: `${regras.emprestimo.aceita - nota > 0.3 ? 'Assim não compensa para nós.' : 'Estamos perto.'} Fechamos se vocês pagarem ${Math.round(parte * 100)}% do salário${novaTaxa > 0 ? ` e ${dinheiro(novaTaxa)} de taxa` : ''}.${ultima ? ' É a nossa última palavra.' : ''}`, contra: { parte, taxa: novaTaxa } };
    }
    const peso = j.contrato.salario * minhaParte;
    if (folhaSalarial(el) + peso > meu.financas.limiteFolha) return { ok: false, motivo: `A folha passaria do limite de ${dinheiro(meu.financas.limiteFolha)}.` };
    if (taxa > this.jogo.verbaRestante() || meu.financas.saldo - taxa < this.jogo.limiteCredito(meu) * 0.5) return { ok: false, motivo: 'A taxa não cabe na verba ou no caixa.' };
    if (taxa > 0) { this.jogo.lancar(meu, 'Taxa de empréstimo', -taxa); this.jogo.lancar(dono, 'Taxa de empréstimo', taxa); this.jogo.registrarGastoTransferencia(taxa); }
    this.mover(j, dono, meu, minhaParte, opcao ? arredondarValor(this.m.precoMinimo(j) * regras.emprestimo.opcaoMult) : undefined);
    this.jogo.mensagem('sistema', `Emprestado: ${j.apelido}`, `${j.nome} fica até o fim da temporada. Você paga ${Math.round(minhaParte * 100)}% do salário.${j.emprestimo!.opcao ? ` Opção de compra: ${dinheiro(j.emprestimo!.opcao)}.` : ''}`, false);
    return { ok: true, motivo: `Fechado! ${j.apelido} joga com você até o fim da temporada.` };
  }
  private mover(j: Jogador, dono: Clube, para: Clube, paga: number, opcao?: number, papel?: TermosEmprestimo['papel']) {
    j.emprestimo = { donoId: dono.id, fim: this.e.temporada, paga, opcao, ...(papel ? { papel } : {}) }; j.clubeId = para.id; this.jogo.invalidarElencos();
    this.e.aVenda = (this.e.aVenda ?? []).filter((x) => x !== j.id); for (const p of this.e.propostas ?? []) if (p.jogadorId === j.id) this.m.encerrarMensagem(p.id, `Ele foi emprestado ao ${para.nomeCurto}`); this.e.propostas = (this.e.propostas ?? []).filter((p) => p.jogadorId !== j.id); this.e.acordos = (this.e.acordos ?? []).filter((a) => a.jogadorId !== j.id);
  }
  exercerOpcao(id: string): ResultadoContratacao {
    const j = this.e.jogadores[id], meu = this.jogo.clubeDoGestor(), x = j?.emprestimo;
    if (!meu || !x?.opcao || j.clubeId !== meu.id) return { ok: false, motivo: 'Esse empréstimo não tem opção de compra.' };
    if (x.opcao > this.jogo.verbaRestante() || meu.financas.saldo - x.opcao < this.jogo.limiteCredito(meu) * 0.5) return { ok: false, motivo: `Faltou dinheiro: a opção custa ${dinheiro(x.opcao)}.` };
    const salario = Math.max(j.contrato?.salario ?? 0, this.jogo.demandaSalarial(j, meu));
    if (folhaSalarial(this.jogo.elenco(meu.id)) - (j.contrato?.salario ?? 0) * x.paga + salario > meu.financas.limiteFolha) return { ok: false, motivo: 'O salário dele não cabe no limite da folha.' };
    delete j.emprestimo; this.m.transferir(j, this.jogo.clube(x.donoId), meu, x.opcao, { salario, fim: this.e.temporada + 3 }); this.jogo.registrarGastoTransferencia(x.opcao);
    return { ok: true, motivo: `${j.apelido} é seu em definitivo por ${dinheiro(x.opcao)}!` };
  }
  /** Acerta ou renegocia o preço de compra de quem está emprestado ao seu clube. O dono cede um pouco a cada conversa. */
  proporOpcao(id: string, valor: number): ResultadoContratacao & { contra?: number } {
    const j = this.e.jogadores[id], meu = this.jogo.clubeDoGestor(), x = j?.emprestimo, C = regras.emprestimo.compra; if (!meu || !x || j.clubeId !== meu.id) return { ok: false, motivo: 'Ele não está emprestado ao seu clube.' };
    const dono = this.jogo.clube(x.donoId), n = x.conversasOpcao ?? 0; if (n >= C.conversas) return { ok: false, motivo: `O ${dono.nomeCurto} não quer mais falar de preço nesta temporada.${x.opcao ? ` Vale o combinado: ${dinheiro(x.opcao)}.` : ''}` };
    const justo = this.m.precoMinimo(j) * (j.temporada.jogos >= 15 ? 1.05 : 1), minimo = arredondarValor(justo * Math.max(C.minimo - 0.1, C.minimo + 0.12 - n * C.cede)), pede = x.opcao ? Math.min(x.opcao, minimo) : minimo; x.conversasOpcao = n + 1;
    if (valor >= pede) { x.opcao = arredondarValor(Math.min(valor, x.opcao ?? valor)); return { ok: true, motivo: `Combinado: ${dinheiro(x.opcao)}. É só exercer a compra até o fim da temporada.` }; }
    return { ok: false, contra: pede, motivo: valor < pede * 0.6 ? `Muito longe. Por menos de ${dinheiro(pede)} ele volta para casa.` : `Quase lá. Fechamos por ${dinheiro(pede)}.` };
  }
  /** Antes de o direito acabar, o clube lembra: dá tempo de comprar, acertar o preço ou deixar voltar. */
  private avisarOpcoes() {
    const falta = this.e.calendario.fimTemporada - this.e.dia; if (this.e.calendario.temporadaEncerrada) return;
    regras.emprestimo.compra.avisos.forEach((dias, i) => { if (falta > dias) return; for (const j of this.emprestadosParaMim()) { const x = j.emprestimo!; if ((x.avisos ?? 0) > i) continue; x.avisos = i + 1; const dono = this.jogo.clube(x.donoId); this.jogo.mensagem('comissao', `${i ? 'Últimos dias' : 'Está chegando a hora'}: empréstimo de ${j.apelido}`, `${j.nome} volta ao ${dono.nomeCurto} em ${Math.max(1, falta)} dias. Até aqui: ${j.temporada.jogos} ${j.temporada.jogos === 1 ? 'jogo' : 'jogos'}, ${j.temporada.gols} ${j.temporada.gols === 1 ? 'gol' : 'gols'}, geral ${Math.round(overall(j))}.\n${x.opcao ? `Você tem o direito de comprar por ${dinheiro(x.opcao)}. Depois disso, o direito acaba.` : 'Não há preço de compra combinado. Dá para acertar um agora.'}\nVeja em Mercado, Empréstimos.`, true, j.id); } });
  }
  /** Clubes que levariam o jogador emprestado, e o que oferecem. */
  interessados(j: Jogador): OfertaEmprestimo[] {
    const meu = this.jogo.clubeDoGestor(); if (!meu || j.clubeId !== meu.id || j.emprestimo || !j.contrato || !this.m.janelaAtual()) return [];
    const o = overall(j), pais = this.jogo.paisDo(meu.id);
    return Object.values(this.e.clubes).filter((c) => c.id !== meu.id && !this.jogo.vidaDoClube.rivais(c, meu) && this.jogo.paisDo(c.id) === pais && c.reputacao < meu.reputacao + 5 && c.reputacao >= o - 32).map((c) => {
      const mesma = this.jogo.elenco(c.id).filter((x) => x.posicao === j.posicao).map((x) => overall(x)), melhor = Math.max(0, ...mesma), h = (hashString(`${j.id}:${c.id}:${this.e.temporada}`) % 100) / 100;
      return { c, h, dif: o - melhor };
    }).filter((x) => x.dif > -5 && x.dif < 14).sort((a, b) => b.h - a.h).slice(0, 3).map(({ c, h, dif }) => ({ clubeId: c.id, paga: Math.round(clamp(0.25 + h * 0.35 + dif * 0.02, 0.2, 0.85) * 20) / 20, papel: dif > 0 ? 'titular' as const : 'rodizio' as const }));
  }
  emprestar(id: string, of: OfertaEmprestimo): ResultadoContratacao {
    const j = this.e.jogadores[id], meu = this.jogo.clubeDoGestor();
    if (!j || !meu || j.clubeId !== meu.id || j.emprestimo || !this.m.janelaAtual()) return { ok: false, motivo: 'Não dá para emprestar agora.' };
    if (!j.contrato || j.contrato.fim <= this.e.temporada) return { ok: false, motivo: 'Renove o contrato antes: ele termina nesta temporada.' };
    if (this.jogo.elenco(meu.id).length <= REGRAS_MERCADO.minElenco) return { ok: false, motivo: `O elenco ficaria pequeno demais (mínimo ${REGRAS_MERCADO.minElenco}).` };
    const para = this.jogo.clube(of.clubeId); if (of.taxa) { this.jogo.lancar(para, 'Taxa de empréstimo', -of.taxa); this.jogo.lancar(meu, 'Taxa de empréstimo', of.taxa); }
    this.mover(j, meu, para, of.paga, of.opcao, of.papel);
    return { ok: true, motivo: `${j.apelido} vai jogar no ${para.nomeCurto} até o fim da temporada. ${this.descrever(of)}` };
  }
  /** Quanto custa trazer um emprestado de volta antes da hora: a parte do salário que o outro clube deixaria de pagar e uma multa sobre o valor dele. Fora da janela sai mais caro. */
  taxaDeRetorno(j: Jogador): number {
    const R = regras.emprestimo.retorno, x = j.emprestimo; if (!x) return 0;
    return arredondarValor(Math.max(R.minimo, (this.salarioRestante(j) * x.paga * R.salario + this.m.valor(j) * R.valor) * (this.m.janelaAtual() ? 1 : R.foraDaJanela)));
  }
  chamarDeVolta(id: string): ResultadoContratacao {
    const j = this.e.jogadores[id], meu = this.jogo.clubeDoGestor(); if (!j?.emprestimo || !meu || j.emprestimo.donoId !== meu.id || !j.clubeId) return { ok: false, motivo: 'Ele não está emprestado pelo seu clube.' };
    const taxa = this.taxaDeRetorno(j), onde = this.jogo.clube(j.clubeId);
    if (meu.financas.saldo < taxa) return { ok: false, motivo: `Faltam ${dinheiro(taxa - meu.financas.saldo)} em caixa para a taxa.` };
    this.jogo.lancar(meu, 'Retorno de emprestados', -taxa); this.jogo.lancar(onde, 'Retorno de emprestados', taxa);
    delete j.emprestimo; j.clubeId = meu.id; this.jogo.invalidarElencos(); this.jogo.completarElencosIA();
    return { ok: true, motivo: `${j.apelido} está de volta. O ${onde.nomeCurto} recebeu ${dinheiro(taxa)}.` };
  }
  // ---------------------------------------------------------------- negociar quem sai emprestado
  /** Em uma frase, o que ficou combinado. */
  descrever(t: TermosEmprestimo): string { return `Eles pagam ${Math.round(t.paga * 100)}% do salário${t.taxa ? ` e ${dinheiro(t.taxa)} de taxa` : ''}${t.opcao ? `, com opção de compra por ${dinheiro(t.opcao)}` : ''}.`; }
  /** Salário que falta pagar até o fim da temporada: é sobre ele que a porcentagem incide. */
  salarioRestante(j: Jogador): number { return Math.round((j.contrato?.salario ?? 0) * this.jogo.mesesRestantesTemporada()); }
  /** Preço de compra justo para uma opção no fim do empréstimo. */
  opcaoJusta(j: Jogador): number { return arredondarValor(this.m.valor(j) * regras.emprestimo.opcaoMult); }
  /** Quanto o clube pode gastar neste empréstimo (salário e taxa). Fica guardado na proposta e o gestor não vê. */
  tetoEmprestimo(j: Jogador, of: OfertaEmprestimo, interesse: 'baixo' | 'medio' | 'alto'): number { const R = regras.emprestimo; return Math.round(Math.min(1, of.paga + R.folgaSalario[interesse]) * this.salarioRestante(j) + this.m.valor(j) * R.taxaMaxima[interesse]); }
  /** Um clube interessado vira uma proposta, para negociar como as que chegam sozinhas. */
  abrirConversa(id: string, of: OfertaEmprestimo): PropostaRecebida | null {
    const j = this.e.jogadores[id]; if (!j || j.clubeId !== this.e.gestor.clubeId || j.emprestimo) return null; const ja = (this.e.propostas ?? []).find((p) => p.jogadorId === id && p.clubeId === of.clubeId && p.emprestimo); if (ja) return ja;
    const { clubeId, ...termos } = of, interesse = this.interesseNoEmprestimo(j, of), p: PropostaRecebida = { id: this.jogo.novoId('p'), jogadorId: id, clubeId, valor: 0, teto: this.tetoEmprestimo(j, of, interesse), dia: this.e.dia, expira: this.e.dia + REGRAS_MERCADO.diasValidadePropostaRecebida, contrapropostas: 0, interesse, emprestimo: termos };
    this.e.propostas = [...(this.e.propostas ?? []).filter((x) => !(x.jogadorId === id && x.emprestimo)), p]; return p;
  }
  interesseNoEmprestimo(j: Jogador, of: OfertaEmprestimo): 'baixo' | 'medio' | 'alto' { const melhor = Math.max(0, ...this.jogo.elenco(of.clubeId).filter((x) => x.posicao === j.posicao).map((x) => overall(x))), d = overall(j) - melhor; return d >= 4 ? 'alto' : d >= 0 ? 'medio' : 'baixo'; }

  /** Você pede outros termos num empréstimo que está saindo. Eles aceitam até o teto deles, chegam no meio do caminho ou desistem. */
  contraproporEmprestimo(propostaId: string, quer: TermosEmprestimo): ResultadoContratacao {
    const p = this.m.propostaPorId(propostaId), j = p && this.e.jogadores[p.jogadorId]; if (!p?.emprestimo || !j || p.expira < this.e.dia) return { ok: false, motivo: 'A proposta não está mais válida.' };
    const R = regras.emprestimo, c = this.jogo.clube(p.clubeId), S = this.salarioRestante(j), nivel = p.interesse ?? 'medio', paga = clamp(Math.round(quer.paga * 20) / 20, 0, 1), taxa = arredondarValor(Math.max(0, quer.taxa ?? 0)), justa = this.opcaoJusta(j), opcao = quer.opcao ? arredondarValor(quer.opcao) : undefined;
    if (!p.teto) p.teto = this.tetoEmprestimo(j, { clubeId: p.clubeId, ...p.emprestimo }, nivel);
    p.contrapropostas++;
    // opção de compra a preço bom vale dinheiro para eles; exigir vaga de titular para quem seria rodízio custa
    const agrado = opcao && opcao <= justa * 1.25 ? this.m.valor(j) * R.opcaoAgrada : 0, exige = quer.papel === 'titular' && p.emprestimo.papel !== 'titular' ? Math.max(1, S) * R.minutosCusta : 0, custo = paga * S + taxa + exige, teto = p.teto + agrado;
    if (custo <= teto) { p.emprestimo = { paga, papel: quer.papel, ...(taxa ? { taxa } : {}), ...(opcao ? { opcao } : {}) }; return { ok: true, motivo: `Fechado do nosso lado. ${this.descrever(p.emprestimo)} Falta só você confirmar.` }; }
    if (p.contrapropostas >= R.rodadas[nivel] || custo > teto * R.abuso) { this.e.propostas = (this.e.propostas ?? []).filter((x) => x.id !== p.id); this.m.encerrarMensagem(p.id, 'O clube desistiu'); return { ok: false, motivo: `O ${c.nomeCurto} achou pesado demais e desistiu do empréstimo.` }; }
    // sobe primeiro o salário, que é o que mais pesa para você; o que sobrar vira taxa
    const passo = p.contrapropostas / R.rodadas[nivel], atual = p.emprestimo.paga * S + (p.emprestimo.taxa ?? 0), da = atual + (p.teto - atual) * (0.45 + 0.4 * passo), nova = S > 0 ? Math.max(p.emprestimo.paga, Math.min(paga, Math.floor((da / S) * 20) / 20)) : paga, sobra = arredondarValor(Math.max(p.emprestimo.taxa ?? 0, Math.min(taxa, da - nova * S)));
    p.emprestimo = { paga: nova, papel: p.emprestimo.papel, ...(sobra ? { taxa: sobra } : {}), ...(opcao && agrado ? { opcao } : p.emprestimo.opcao ? { opcao: p.emprestimo.opcao } : {}) };
    const restam = R.rodadas[nivel] - p.contrapropostas; return { ok: false, motivo: `Assim não dá. Chegamos a isto: ${this.descrever(p.emprestimo).replace(/^Eles pagam/, 'pagamos')}${restam <= 1 ? ' É a nossa última proposta.' : ''}` };
  }

  /** O clube que levou seu jogador com opção de compra fica com ele se valeu a pena e se tem dinheiro. */
  private usaOpcao(j: Jogador): boolean {
    const x = j.emprestimo!, gid = this.e.gestor.clubeId; if (!x.opcao || x.donoId !== gid || !j.clubeId || j.clubeId === gid) return false; const c = this.jogo.clube(j.clubeId), dono = this.jogo.clube(x.donoId);
    if (j.temporada.jogos < 8 || this.m.valor(j) < x.opcao * 0.9 || c.financas.saldo < x.opcao * 1.2) return false;
    delete j.emprestimo; j.clubeId = dono.id; this.jogo.invalidarElencos(); this.m.transferir(j, dono, c, x.opcao, { salario: Math.max(j.contrato?.salario ?? 0, this.jogo.demandaSalarial(j, c)), fim: this.e.temporada + 3 }); this.jogo.registrarVendaTransferencia(x.opcao);
    this.jogo.mensagem('diretoria', `${c.nomeCurto} comprou ${j.apelido}`, `Eles usaram a opção de compra do empréstimo e pagaram ${dinheiro(x.opcao)}.`, true); return true;
  }
  /** Fim de temporada: todo emprestado volta para casa. */
  devolverTodos() {
    const gid = this.e.gestor.clubeId, voltam: string[] = [];
    for (const j of Object.values(this.e.jogadores)) { const x = j.emprestimo; if (!x) continue; if (this.usaOpcao(j)) continue; if (x.donoId === gid) voltam.push(j.apelido); j.clubeId = x.donoId; delete j.emprestimo; }
    this.jogo.invalidarElencos();
    if (voltam.length) this.jogo.mensagem('comissao', 'De volta do empréstimo', `Reapresentaram-se: ${voltam.join(', ')}.`, false);
  }

  // ---------------------------------------------------------------- rotina
  mensal() {
    const gid = this.e.gestor.clubeId, meu = this.jogo.clubeDoGestor(), linhas: string[] = [];
    for (const j of Object.values(this.e.jogadores)) {
      const x = j.emprestimo; if (!x || !j.contrato || !j.clubeId) continue;
      const v = Math.round(j.contrato.salario * (1 - x.paga));
      this.jogo.lancar(this.jogo.clube(x.donoId), 'Salários de emprestados', -v);
      if (x.donoId === gid) linhas.push(`• ${j.apelido} (${this.jogo.clube(j.clubeId).nomeCurto}): ${j.temporada.jogos} ${j.temporada.jogos === 1 ? 'jogo' : 'jogos'}, ${j.temporada.gols} ${j.temporada.gols === 1 ? 'gol' : 'gols'}, geral ${Math.round(overall(j))}`);
    }
    if (linhas.length) this.jogo.mensagem('comissao', 'Notícias dos emprestados', linhas.join('\n'), false);
    if (!meu) return;
    for (const j of this.jogo.elenco(meu.id)) {
      const b = j.bonusPendente;
      if (b && (b.meta === 'jogos' ? j.temporada.jogos : j.temporada.gols) - (b.temporada === this.e.temporada ? b.desde ?? 0 : 0) >= b.alvo) { delete j.bonusPendente; if (j.chegou) j.chegou.valor += b.valor; this.jogo.lancar(meu, 'Compra de jogadores', -b.valor); const c = this.e.clubes[b.paraId]; if (c) this.jogo.lancar(c, 'Venda de jogadores', b.valor); this.jogo.mensagem('diretoria', `Bônus de ${j.apelido}`, `Ele chegou a ${b.alvo} ${b.meta} e o clube pagou ${dinheiro(b.valor)} ao ${c?.nomeCurto ?? 'antigo clube'}, como combinado.`, false); }
      const p = j.promessa; if (!p) continue;
      const jogos = this.jogo.partidasDoClube(meu.id).filter((x) => x.jogada && x.dia > p.desde);
      if (jogos.length < 5) continue;
      const taxa = jogos.filter((x) => x.notas?.[j.id] !== undefined).length / jogos.length; p.desde = this.e.dia;
      if (j.lesaoDias > 0) continue;
      if (taxa + 0.05 < papel(p.papel).jogos) { const cobrou = p.cobrou !== undefined && this.e.dia - p.cobrou < 90; j.moral = clamp(j.moral - (cobrou ? 5 : 14), 0, 100); if (cobrou) continue; p.cobrou = this.e.dia; this.jogo.mensagem('jogador', `${j.apelido} cobra a promessa`, `“Combinamos que eu seria ${papel(p.papel).nome.toLowerCase()}, e joguei ${Math.round(taxa * 100)}% das partidas. Preciso de mais minutos.”`, false, j.id); } else j.moral = clamp(j.moral + 3, 0, 100);
    }
  }
  diario() {
    const meu = this.jogo.clubeDoGestor(); if (meu) this.avisarOpcoes(); if (!meu || this.e.modo.simplificado) return;
    const am = this.e.ameacaMulta;
    if (am && this.e.dia >= am.dia) {
      delete this.e.ameacaMulta; const j = this.e.jogadores[am.jogadorId], c = this.e.clubes[am.clubeId];
      if (j && c && j.clubeId === meu.id && !j.emprestimo && this.m.janelaAtual()) {
        if (j.semMulta || this.multa(j) > am.valor * 1.05) this.jogo.mensagem('diretoria', `${c.nomeCurto} desiste de ${j.apelido}`, j.semMulta ? `Sem multa no contrato, o ${c.nomeCurto} não pode mais levá-lo.` : `A nova multa de ${dinheiro(this.multa(j))} espantou o ${c.nomeCurto}. Boa jogada.`, true);
        else { this.m.transferir(j, meu, c, am.valor, { salario: Math.round(Math.max(j.contrato?.salario ?? 0, this.jogo.demandaSalarial(j, c))), fim: this.e.temporada + 3 }); this.jogo.registrarVendaTransferencia(am.valor); this.jogo.mensagem('diretoria', `${c.nomeCurto} pagou a multa de ${j.apelido}`, `Entraram ${dinheiro(am.valor)} no caixa. Parte já voltou para a sua verba.`, true); }
      }
    }
    const jan = this.m.janelaAtual(); if (!jan || this.e.ameacaMulta || jan.fim - this.e.dia < regras.multa.diasAviso + 1) return;
    for (const j of this.jogo.elenco(meu.id)) {
      if (j.emprestimo || j.semMulta || this.jogo.pre.de(j.id) || (j.chegou && this.e.dia - j.chegou.dia < regras.recemChegado.dias) || this.jogo.idade(j) > 30 || this.m.importancia(j) < 1 || !this.jogo.rng.chance(regras.multa.chanceAmeacaDia)) continue;
      const v = this.multa(j), c = Object.values(this.e.clubes).filter((x) => x.id !== meu.id && !this.jogo.vidaDoClube.rivais(x, meu) && x.reputacao >= meu.reputacao + 4 && x.financas.saldo > v * 1.3 && this.serveParaMulta(j, x.id)).sort((a, b) => hashString(a.id + this.e.dia) - hashString(b.id + this.e.dia))[0];
      if (!c) continue;
      this.e.ameacaMulta = { jogadorId: j.id, clubeId: c.id, valor: v, dia: this.e.dia + regras.multa.diasAviso };
      this.jogo.mensagem('diretoria', `${c.nomeCurto} quer pagar a multa de ${j.apelido}`, `Eles pretendem depositar ${dinheiro(v)} em ${regras.multa.diasAviso} dias. Se quiser segurar ${j.nome}, renove com uma multa maior, ou sem multa, antes disso. Se não fizer nada, ele sai e o dinheiro entra.`, true); return;
    }
  }
}

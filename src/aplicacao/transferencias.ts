/**
 * Mercado de transferências: valor de mercado, propostas do gestor, ofertas da IA pelos jogadores
 * do gestor e negócios entre clubes da IA. Coordena regras do núcleo (nucleo/mercado).
 */
import regras from '../../dados/mercado.json';
import { clamp, hashString } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';
import type { Clube, Jogador, PlanoPagamento, PropostaRecebida, RegistroTransferencia } from '../nucleo/entidades/tipos';
import { folhaSalarial, receitaMensalBase } from '../nucleo/gerador/universo';
import {
  arredondarValor, bonusSalarioTransferencia, importanciaNoElenco, jogadorAceitaTransferencia, orcamentoTransferencias,
  barganhar, custoNaTemporada, iniciarBarganha, momentoJogador, valorPresentePlano, precoMinimoVenda, valorMercado, type RegrasBarganha, type Importancia, type RespostaVenda,
} from '../nucleo/mercado/valor';
import { diaDe, partes } from '../nucleo/tempo/datas';
import { dinheiro, type Jogo, type ResultadoContratacao } from './jogo';

export const REGRAS_MERCADO = regras;

export interface Janela { nome: string; inicio: number; fim: number }

export class Mercado {
  constructor(private jogo: Jogo) {}

  private get e() { return this.jogo.estado; }

  // ---------------------------------------------------------------- janelas
  janelas(ano = partes(this.e.dia).ano): Janela[] {
    return regras.janelas.map((j) => ({ nome: j.nome, inicio: diaDe(ano, j.inicio.mes, j.inicio.dia), fim: diaDe(ano, j.fim.mes, j.fim.dia) }));
  }

  janelaAtual(): Janela | null {
    return this.janelas().find((j) => this.e.dia >= j.inicio && this.e.dia <= j.fim) ?? null;
  }

  proximaJanela(): Janela {
    const ano = partes(this.e.dia).ano;
    return [...this.janelas(ano), ...this.janelas(ano + 1)].find((j) => j.fim >= this.e.dia)!;
  }

  // ---------------------------------------------------------------- valor
  anosContrato(j: Jogador): number {
    return j.contrato ? Math.max(0, j.contrato.fim - this.e.temporada) : 0;
  }

  /** Valor de mercado real (usado pela IA). */
  valor(j: Jogador): number {
    const pot = (j.potEstimado[0] + j.potEstimado[1]) / 2;
    return valorMercado(overall(j), this.jogo.idade(j), pot, this.anosContrato(j), regras);
  }

  /** Valor como o gestor enxerga (com o erro do olheiro). */
  valorVisto(j: Jogador): number {
    const pot = (j.potEstimado[0] + j.potEstimado[1]) / 2;
    return valorMercado(this.jogo.overallVisto(j), this.jogo.idade(j), pot, this.anosContrato(j), regras);
  }

  private ruido(j: Jogador): number {
    const janela = this.janelaAtual()?.inicio ?? 0;
    return (hashString(`${j.id}:venda:${janela}`) / 0xffffffff) * 2 - 1;
  }

  private emDificuldade(c: Clube): boolean {
    return c.financas.saldo < 0;
  }

  precoMinimo(j: Jogador): number {
    const vendedor = this.jogo.clube(j.clubeId!);
    const ovrs = this.jogo.elenco(vendedor.id).map((x) => overall(x));
    return precoMinimoVenda(this.valor(j), importanciaNoElenco(overall(j), ovrs), vendedor.perfilIA, this.jogo.idade(j), this.emDificuldade(vendedor), this.anosContrato(j), this.momento(j));
  }

  momento(j: Jogador): number {
    const t = j.temporada;
    return momentoJogador(t.jogos ? t.notaSoma / t.jogos : 0, t.jogos, j.moral);
  }

  importancia(j: Jogador): Importancia {
    if (!j.clubeId) return 0;
    return importanciaNoElenco(overall(j), this.jogo.elenco(j.clubeId).map((x) => overall(x)));
  }

  /** O que a área de negociação mostra: importância, postura do clube e faixa provável de preço. */
  leitura(j: Jogador): { importancia: string; postura: string; tom: 'pos' | 'neg' | 'mudo'; faixa: [number, number] | null; momento: string } {
    const imp = this.importancia(j);
    const importancia = imp === 2 ? 'Peça-chave do time' : imp === 1 ? 'Titular' : imp === 0 ? 'Reserva' : 'Fora dos planos';
    const mo = this.momento(j);
    const momento = mo > 0.35 ? 'Em alta' : mo < -0.35 ? 'Em baixa' : 'Estável';
    if (!j.clubeId || j.clubeId === this.e.gestor.clubeId) return { importancia, postura: '', tom: 'mudo', faixa: null, momento };
    if (this.intocavel(j)) return { importancia, postura: 'Não quer vender de jeito nenhum', tom: 'neg', faixa: null, momento };
    const visto = this.valorVisto(j);
    const fator = this.precoMinimo(j) / Math.max(1, this.valor(j));
    const recusas = this.e.recusas?.[j.clubeId] ?? 0;
    const postura = recusas >= regras.recusasAteIrritar ? 'Irritado com suas propostas' : fator >= 1.4 ? 'Só vende com proposta alta' : fator >= 1.1 ? 'Vende, mas sem desconto' : fator >= 0.92 ? 'Aceita vender pelo valor' : 'Quer se desfazer: aceita menos';
    const tom = fator >= 1.4 || recusas >= regras.recusasAteIrritar ? 'neg' : fator < 0.92 ? 'pos' : 'mudo';
    // faixa vista com o erro do olheiro (não entrega o número exato)
    const centro = visto * fator;
    const larg = 0.08 + this.e.modo.neblina * 0.07;
    return { importancia, postura, tom, faixa: [arredondarValor(centro * (1 - larg)), arredondarValor(centro * (1 + larg))], momento };
  }

  private intocavel(j: Jogador): boolean {
    const vendedor = this.jogo.clube(j.clubeId!);
    const ovrs = this.jogo.elenco(vendedor.id).map((x) => overall(x)).sort((a, b) => b - a);
    return overall(j) >= ovrs[0] && this.jogo.idade(j) <= 27 && vendedor.reputacao >= 70 && !this.emDificuldade(vendedor);
  }

  // ---------------------------------------------------------------- listas
  observado(id: string) { return (this.e.observados ?? []).includes(id); }

  alternarObservado(id: string) {
    const l = (this.e.observados ??= []);
    const i = l.indexOf(id);
    if (i >= 0) l.splice(i, 1); else l.push(id);
  }

  aVenda(id: string) { return (this.e.aVenda ?? []).includes(id); }

  alternarAVenda(id: string) {
    const l = (this.e.aVenda ??= []);
    const i = l.indexOf(id);
    if (i >= 0) l.splice(i, 1); else l.push(id);
  }

  acordo(jogadorId: string) {
    return (this.e.acordos ?? []).find((a) => a.jogadorId === jogadorId && a.expira >= this.e.dia) ?? null;
  }

  // ---------------------------------------------------------------- compra pelo gestor
  /** Proposta do gestor por um jogador de outro clube. */
  proporCompra(jogadorId: string, valor: number, formaPagamento: boolean | PlanoPagamento = false): ResultadoContratacao & { resposta?: RespostaVenda } {
    const plano: PlanoPagamento = typeof formaPagamento === 'object' ? formaPagamento : formaPagamento ? { entrada: 0.4, parcelas: 12, adiar: false } : { entrada: 1, parcelas: 0, adiar: false };
    const parcelado = plano.entrada < 1;
    const meu = this.jogo.clubeDoGestor();
    const j = this.e.jogadores[jogadorId];
    if (!meu || !j || !j.clubeId || j.clubeId === meu.id) return { ok: false, motivo: 'Operação inválida.' };
    if (!this.janelaAtual()) return { ok: false, motivo: `A janela de transferências está fechada. Próxima: ${this.proximaJanela().nome.toLowerCase()}.` };
    const vendedor = this.jogo.clube(j.clubeId);
    const recusas = (this.e.recusas ??= {});
    if ((recusas[vendedor.id] ?? 0) >= regras.recusasAteIrritar) return { ok: false, motivo: `O ${vendedor.nomeCurto} se irritou com as propostas baixas e não negocia mais com você nesta janela.` };
    valor = arredondarValor(valor);
    if (valor <= 0) return { ok: false, motivo: 'Informe um valor.' };
    const entrada = valor * plano.entrada;
    const naTemporada = custoNaTemporada(valor, plano, this.jogo.mesesRestantesTemporada());
    const restante = this.jogo.verbaRestante();
    if (naTemporada > restante) return { ok: false, motivo: `A diretoria vetou: essa compra pesa ${dinheiro(naTemporada)} na verba desta temporada e restam ${dinheiro(Math.max(0, restante))}. Parcele, adie parte para a próxima temporada, venda alguém ou peça mais verba.` };
    if (meu.financas.saldo - entrada < this.jogo.limiteCredito(meu) * 0.5) return { ok: false, motivo: `O caixa não comporta ${parcelado ? 'a entrada de ' + dinheiro(entrada) : 'esse valor'}. Saldo atual: ${dinheiro(meu.financas.saldo)}.${parcelado ? '' : ' Tente parcelar.'}` };
    if (this.intocavel(j)) return { ok: false, motivo: `O ${vendedor.nomeCurto} considera ${j.apelido} inegociável.`, resposta: { tipo: 'recusa', motivo: 'Inegociável.' } };
    // Barganha: o clube guarda pedido e piso por jogador e janela; parcelado vale um pouco menos para o vendedor
    const regrasB = (regras as unknown as { barganha: RegrasBarganha }).barganha;
    const janelaId = this.janelaAtual()!.inicio;
    const barg = (this.e.barganhas ??= {});
    let b = barg[j.id];
    if (!b || b.janela !== janelaId) b = { ...iniciarBarganha(this.precoMinimo(j) * (1 + this.ruido(j) * 0.08), this.emDificuldade(vendedor), regrasB), janela: janelaId };
    const resultado = barganhar(b, valorPresentePlano(valor, plano), regrasB);
    barg[j.id] = { ...resultado.barganha, janela: janelaId };
    // o clube pensa no que recebe de fato; a contraproposta volta no valor nominal equivalente para este plano
    const fatorPlano = valorPresentePlano(1, plano);
    const r = resultado.resposta.tipo === 'contraproposta' ? { ...resultado.resposta, valor: arredondarValor(resultado.resposta.valor / fatorPlano) } : resultado.resposta;
    if (resultado.esgotou && r.tipo !== 'aceita') {
      recusas[vendedor.id] = regras.recusasAteIrritar;
      delete barg[j.id];
      return { ok: false, motivo: `O ${vendedor.nomeCurto} cansou da negociação e encerrou as conversas nesta janela.`, resposta: { tipo: 'recusa', motivo: 'Encerrou.' } };
    }
    if (r.tipo === 'aceita') {
      this.e.acordos = [...(this.e.acordos ?? []).filter((a) => a.jogadorId !== j.id), { jogadorId: j.id, clubeId: vendedor.id, valor, parcelado, plano, expira: this.e.dia + regras.diasValidadeAcordo }];
      recusas[vendedor.id] = 0;
      delete barg[j.id];
      return { ok: true, motivo: `O ${vendedor.nomeCurto} aceitou ${dinheiro(valor)}. Agora acerte o contrato com ${j.apelido} em até ${regras.diasValidadeAcordo} dias.`, resposta: r };
    }
    const pac = barg[j.id].paciencia;
    const aviso = pac <= 1 ? ' A diretoria dá sinais de impaciência.' : '';
    const texto = r.tipo === 'contraproposta'
      ? (resultado.barganha.rodadas > 1 && valor >= resultado.barganha.piso
        ? `Podemos nos encontrar no meio: ${dinheiro(r.valor)} e fechamos.${aviso}`
        : `${dinheiro(valor)} é pouco. Baixamos para ${dinheiro(r.valor)}, mas não muito além disso.${aviso}`)
      : `${r.motivo}${aviso}`;
    return { ok: false, motivo: texto, resposta: r };
  }

  /** Salário que o jogador pede para vir (já considera o clube de origem). */
  salarioPedido(j: Jogador): number {
    const meu = this.jogo.clubeDoGestor()!;
    const base = this.jogo.demandaSalarial(j, meu);
    if (!j.clubeId) return base;
    const origem = this.jogo.clube(j.clubeId);
    const atual = j.contrato?.salario ?? 0;
    return Math.round(Math.max(base, atual * bonusSalarioTransferencia(origem.reputacao, meu.reputacao)) / 500) * 500;
  }

  jogadorTopa(j: Jogador): boolean {
    const meu = this.jogo.clubeDoGestor()!;
    if (!j.clubeId) return this.jogo.aceitaClube(j, meu);
    const origem = this.jogo.clube(j.clubeId);
    const folga = this.e.modo.folgaAceitacao;
    return jogadorAceitaTransferencia(j, overall(j), origem.reputacao, meu.reputacao, folga);
  }

  /** Fecha a contratação de um jogador com valor já acertado com o clube. */
  fecharCompra(jogadorId: string, salario: number, anos: number): ResultadoContratacao {
    const meu = this.jogo.clubeDoGestor();
    const j = this.e.jogadores[jogadorId];
    const ac = this.acordo(jogadorId);
    if (!meu || !j || !ac || j.clubeId !== ac.clubeId) return { ok: false, motivo: 'Não há acordo válido com o clube.' };
    const elenco = this.jogo.elenco(meu.id);
    if (elenco.length >= regras.maxElenco) return { ok: false, motivo: `Elenco cheio (máximo ${regras.maxElenco}).` };
    if (!this.jogadorTopa(j)) return { ok: false, motivo: `${j.apelido} não quer trocar o ${this.jogo.clube(j.clubeId).nomeCurto} pelo seu clube agora.` };
    const pede = this.salarioPedido(j);
    if (salario < pede * 0.95) return { ok: false, motivo: `${j.apelido} quer pelo menos ${dinheiro(pede)} por mês.` };
    if (folhaSalarial(elenco) + salario > meu.financas.limiteFolha) return { ok: false, motivo: `A diretoria vetou: a folha passaria do limite de ${dinheiro(meu.financas.limiteFolha)}.` };
    const plano: PlanoPagamento = ac.plano ?? (ac.parcelado ? { entrada: 0.4, parcelas: 12, adiar: false } : { entrada: 1, parcelas: 0, adiar: false });
    const entrada = Math.round(ac.valor * plano.entrada);
    if (meu.financas.saldo - entrada < this.jogo.limiteCredito(meu) * 0.5) return { ok: false, motivo: 'O caixa não comporta mais o valor acertado.' };
    const vendedor = this.jogo.clube(j.clubeId);
    this.transferir(j, vendedor, meu, ac.valor, { salario, fim: this.e.temporada + anos - 1 });
    this.jogo.registrarGastoTransferencia(custoNaTemporada(ac.valor, plano, this.jogo.mesesRestantesTemporada()));
    if (plano.entrada < 1 && plano.parcelas > 0) {
      // O vendedor recebe tudo (o banco antecipa); o comprador devolve o resto em parcelas sem juros, agora ou a partir da próxima temporada.
      const resto = ac.valor - entrada;
      this.jogo.lancar(meu, 'Compra de jogadores', resto);
      meu.financas.dividas = [...(meu.financas.dividas ?? []), {
        id: this.jogo.novoId('d'), descricao: `Parcelas da compra de ${j.apelido}${plano.adiar ? ' (a partir da próxima temporada)' : ''}`, saldoDevedor: resto,
        parcela: Math.round(resto / plano.parcelas), juros: 0, emprestimo: true, ...(plano.adiar ? { inicio: diaDe(this.e.temporada + 1, 1, 15) } : {}),
      }];
    }
    this.e.acordos = (this.e.acordos ?? []).filter((a) => a.jogadorId !== j.id);
    this.e.observados = (this.e.observados ?? []).filter((id) => id !== j.id);
    this.jogo.mensagem('sistema', `Reforço: ${j.apelido}`, `${j.nome} é o novo reforço do ${meu.nomeCurto}. Custou ${dinheiro(ac.valor)} ao ${vendedor.nomeCurto} e assinou até ${j.contrato!.fim} por ${dinheiro(salario)}/mês.`, false);
    return { ok: true, motivo: `${j.apelido} contratado por ${dinheiro(ac.valor)}!` };
  }

  /** Move o jogador entre clubes e registra a transferência. */
  transferir(j: Jogador, de: Clube | null, para: Clube, valor: number, contrato: { salario: number; fim: number }) {
    if (de) this.jogo.lancar(de, 'Venda de jogadores', valor);
    this.jogo.lancar(para, 'Compra de jogadores', -valor);
    const reg: RegistroTransferencia = { dia: this.e.dia, jogadorId: j.id, nome: j.nome, deId: de?.id ?? null, paraId: para.id, valor, posicao: j.posicao, geral: Math.round(overall(j)) };
    this.e.transferencias = [reg, ...(this.e.transferencias ?? [])].slice(0, 250);
    this.jogo.conquistas.aposTransferencia(reg);
    j.clubeId = para.id; this.jogo.invalidarElencos();
    j.contrato = contrato;
    j.moral = clamp(j.moral + 8, 0, 100);
    this.e.aVenda = (this.e.aVenda ?? []).filter((id) => id !== j.id);
    this.e.propostas = (this.e.propostas ?? []).filter((p) => p.jogadorId !== j.id);
  }

  // ---------------------------------------------------------------- propostas recebidas
  propostaPorId(id: string) { return (this.e.propostas ?? []).find((p) => p.id === id) ?? null; }

  aceitarProposta(id: string): ResultadoContratacao {
    const p = this.propostaPorId(id);
    const meu = this.jogo.clubeDoGestor();
    if (!p || !meu || p.expira < this.e.dia) return { ok: false, motivo: 'A proposta não está mais válida.' };
    const j = this.e.jogadores[p.jogadorId];
    if (!j || j.clubeId !== meu.id) return { ok: false, motivo: 'O jogador não está mais no seu elenco.' };
    if (this.jogo.elenco(meu.id).length <= regras.minElenco) return { ok: false, motivo: `O elenco ficaria pequeno demais (mínimo ${regras.minElenco}).` };
    const comprador = this.jogo.clube(p.clubeId);
    const salario = Math.round(Math.max(j.contrato?.salario ?? 0, this.jogo.demandaSalarial(j, comprador)) / 500) * 500;
    this.transferir(j, meu, comprador, p.valor, { salario, fim: this.e.temporada + 3 });
    this.jogo.registrarVendaTransferencia(p.valor);
    this.resolverMensagem(id, `Vendido por ${dinheiro(p.valor)}`);
    this.jogo.mensagem('sistema', `${j.apelido} vendido`, `${j.nome} foi vendido ao ${comprador.nome} por ${dinheiro(p.valor)}.`, false);
    return { ok: true, motivo: `${j.apelido} vendido ao ${comprador.nomeCurto} por ${dinheiro(p.valor)}.` };
  }

  recusarProposta(id: string): ResultadoContratacao {
    const p = this.propostaPorId(id);
    if (!p) return { ok: false, motivo: 'A proposta não está mais válida.' };
    this.e.propostas = (this.e.propostas ?? []).filter((x) => x.id !== id);
    this.resolverMensagem(id, 'Recusada');
    const j = this.e.jogadores[p.jogadorId];
    const volta = p.interesse === 'alto' ? 0.7 : p.interesse === 'medio' ? 0.3 : 0;
    if (j && this.jogo.rng.chance(volta)) {
      this.e.retornos = [...(this.e.retornos ?? []), { jogadorId: j.id, clubeId: p.clubeId, valor: arredondarValor(Math.min(p.teto * 1.05, p.valor * this.jogo.rng.range(1.1, 1.25))), dia: this.e.dia + this.jogo.rng.int(3, 7) }];
    }
    if (j && j.pers.ambicao > 70 && this.jogo.clube(p.clubeId).reputacao > this.jogo.clube(j.clubeId!).reputacao + 8) {
      j.moral = clamp(j.moral - 12, 0, 100);
      return { ok: true, motivo: `Proposta recusada. ${j.apelido} queria ir e ficou chateado.` };
    }
    return { ok: true, motivo: 'Proposta recusada.' };
  }

  /** Pede mais dinheiro: o comprador sobe até o teto ou desiste. */
  contrapropor(id: string, valor: number): ResultadoContratacao {
    const p = this.propostaPorId(id);
    if (!p || p.expira < this.e.dia) return { ok: false, motivo: 'A proposta não está mais válida.' };
    const comprador = this.jogo.clube(p.clubeId);
    valor = arredondarValor(valor);
    p.contrapropostas++;
    if (valor <= p.teto) {
      p.valor = valor;
      return { ok: true, motivo: `O ${comprador.nomeCurto} aceitou pagar ${dinheiro(valor)}. Aceite a proposta para concluir.` };
    }
    const rodadas = p.interesse === 'alto' ? 3 : p.interesse === 'baixo' ? 1 : 2;
    if (p.contrapropostas >= rodadas || valor > p.teto * (p.interesse === 'alto' ? 1.4 : 1.25)) {
      this.e.propostas = (this.e.propostas ?? []).filter((x) => x.id !== id);
      this.resolverMensagem(id, 'O comprador desistiu');
      return { ok: false, motivo: `O ${comprador.nomeCurto} achou caro demais e desistiu do negócio.` };
    }
    p.valor = arredondarValor((p.valor + p.teto) / 2);
    return { ok: false, motivo: `O ${comprador.nomeCurto} não chega a ${dinheiro(valor)}, mas melhora a oferta para ${dinheiro(p.valor)}.` };
  }

  private resolverMensagem(propostaId: string, texto: string) {
    for (const m of this.e.caixa) if (m.acao?.tipo === 'propostaRecebida' && m.acao.propostaId === propostaId) m.resolvida = texto;
  }

  // ---------------------------------------------------------------- rotina diária
  diario() {
    const janela = this.janelaAtual();
    // limpa expirados
    const expiradas = (this.e.propostas ?? []).filter((p) => p.expira < this.e.dia);
    for (const p of expiradas) this.resolverMensagem(p.id, 'Expirou');
    this.e.propostas = (this.e.propostas ?? []).filter((p) => p.expira >= this.e.dia);
    this.e.acordos = (this.e.acordos ?? []).filter((a) => a.expira >= this.e.dia);
    this.e.rumores = (this.e.rumores ?? []).filter((r) => this.e.dia - r.dia <= 25 && this.e.jogadores[r.jogadorId]?.clubeId !== r.clubeId);
    if (!janela) {
      this.e.retornos = [];
      if (this.e.comprasJanela || Object.keys(this.e.recusas ?? {}).length) { this.e.comprasJanela = 0; this.e.recusas = {}; }
      return;
    }
    if (this.e.dia === janela.inicio) {
      this.e.comprasJanela = 0;
      this.e.recusas = {};
      if (this.jogo.clubeDoGestor()) this.jogo.mensagem('sistema', `Abriu a ${janela.nome.toLowerCase()}`, `Até ${partes(janela.fim).dia}/${partes(janela.fim).mes} você pode comprar jogadores de outros clubes. Use os filtros do Mercado e a lista de observados.`, false);
      this.jogo.diretoria.talvezCriar('janela');
    }
    if (this.e.dia === janela.fim - 3 && this.jogo.clubeDoGestor()) {
      this.jogo.mensagem('sistema', 'Janela fechando', 'Faltam 3 dias para o fim da janela de transferências. Depois disso só jogadores livres.', true);
    }
    this.processarRetornos();
    this.ofertasDaIA();
    this.boatosFalsos();
    if (partes(this.e.dia).semana === 3) this.comprasEntreIA(janela);
  }

  /** Clubes da IA fazem propostas pelos jogadores do gestor. */
  private ofertasDaIA() {
    const meu = this.jogo.clubeDoGestor();
    if (!meu) return;
    if (this.e.dia - (this.e.gestor.desde ?? -999) < 14) return;
    const pendentes = (this.e.propostas ?? []).length;
    if (pendentes >= 3) return;
    const rng = this.jogo.rng;
    for (const j of this.jogo.elenco(meu.id)) {
      const aVenda = this.aVenda(j.id);
      const chance = aVenda ? regras.chanceDiariaPropostaAVenda : regras.chanceDiariaPropostaPorJogador * clamp((overall(j) - 50) / 20, 0.2, 2);
      if (!rng.chance(chance)) continue;
      if ((this.e.propostas ?? []).some((p) => p.jogadorId === j.id)) continue;
      const valor = this.valor(j);
      const candidatos = Object.values(this.e.clubes).filter((c) => {
        if (c.id === meu.id) return false;
        const rec = receitaMensalBase(c, this.e.competicoes[c.divisaoId]);
        if (orcamentoTransferencias(c, rec) < valor * 0.9) return false;
        const ovrs = this.jogo.elenco(c.id).filter((x) => x.posicao === j.posicao).map((x) => overall(x));
        return ovrs.length < 2 || overall(j) > Math.max(...ovrs) - 3;
      });
      if (!candidatos.length) continue;
      // quem já foi citado pela imprensa tem prioridade
      const boato = (this.e.rumores ?? []).find((r) => r.jogadorId === j.id && r.verdadeiro && candidatos.some((c) => c.id === r.clubeId));
      const c = boato ? this.jogo.clube(boato.clubeId) : rng.pick(candidatos);
      if (!boato && !aVenda && overall(j) >= 68 && rng.chance(0.5)) {
        this.criarRumor(j, c, valor, true);
        return;
      }
      this.criarProposta(j, c, valor * rng.range(aVenda ? 0.8 : 0.9, aVenda ? 1.05 : 1.2), aVenda);
      return;
    }
  }

  /** Quanto o clube comprador quer o jogador: carência na posição e dinheiro sobrando. */
  private interesseDe(c: Clube, j: Jogador, valor: number): 'baixo' | 'medio' | 'alto' {
    const ovrs = this.jogo.elenco(c.id).filter((x) => x.posicao === j.posicao).map((x) => overall(x));
    const melhor = ovrs.length ? Math.max(...ovrs) : 0;
    const folgaDinheiro = orcamentoTransferencias(c, receitaMensalBase(c, this.e.competicoes[c.divisaoId])) / Math.max(1, valor);
    const pontos = (overall(j) - melhor) / 4 + (folgaDinheiro - 1.2) + (c.perfilIA === 'comprador' ? 1 : 0);
    return pontos >= 2 ? 'alto' : pontos >= 0.5 ? 'medio' : 'baixo';
  }

  private criarProposta(j: Jogador, c: Clube, bruto: number, aVenda: boolean, retorno = false) {
    const rng = this.jogo.rng;
    const valor = this.valor(j);
    const interesse = this.interesseDe(c, j, valor);
    const oferta = arredondarValor(bruto);
    const fatorTeto = interesse === 'alto' ? rng.range(1.25, 1.5) : interesse === 'medio' ? rng.range(1.1, 1.3) : rng.range(1.02, 1.12);
    const prop: PropostaRecebida = { id: this.jogo.novoId('p'), jogadorId: j.id, clubeId: c.id, valor: oferta, teto: arredondarValor(oferta * fatorTeto), dia: this.e.dia, expira: this.e.dia + regras.diasValidadePropostaRecebida, contrapropostas: 0, interesse };
    this.e.propostas = [...(this.e.propostas ?? []), prop];
    const leitura = interesse === 'alto' ? 'Nos bastidores, o clube trata o jogador como prioridade: há espaço para pedir bem mais.'
      : interesse === 'medio' ? 'O interesse parece real, mas o clube tem limite. Dá para negociar um pouco.'
      : 'O clube está só sondando. Se pedir muito, deve desistir.';
    this.jogo.mensagem('diretoria', retorno ? `${c.nomeCurto} volta à carga por ${j.apelido}` : `Proposta do ${c.nomeCurto} por ${j.apelido}`,
      `O ${c.nome} ${retorno ? 'melhorou a oferta e agora oferece' : 'ofereceu'} ${dinheiro(oferta)} por ${j.nome} (${j.posicao}, ${this.jogo.idade(j)} anos).\nValor de mercado estimado: ${dinheiro(valor)}.${aVenda ? '' : `\n${leitura}`}\nVocê pode aceitar, recusar ou pedir mais. A proposta vale por ${regras.diasValidadePropostaRecebida} dias.`,
      true);
    this.e.caixa[this.e.caixa.length - 1].acao = { tipo: 'propostaRecebida', propostaId: prop.id };
  }

  private processarRetornos() {
    const meu = this.jogo.clubeDoGestor();
    const hoje = (this.e.retornos ?? []).filter((r) => r.dia <= this.e.dia);
    if (!hoje.length) return;
    this.e.retornos = (this.e.retornos ?? []).filter((r) => r.dia > this.e.dia);
    for (const r of hoje) {
      const j = this.e.jogadores[r.jogadorId];
      if (!meu || !j || j.clubeId !== meu.id || (this.e.propostas ?? []).some((p) => p.jogadorId === j.id)) continue;
      this.criarProposta(j, this.jogo.clube(r.clubeId), r.valor, false, true);
    }
  }

  private criarRumor(j: Jogador, c: Clube, preco: number, verdadeiro: boolean) {
    this.e.rumores = [...(this.e.rumores ?? []), { id: this.jogo.novoId('r'), jogadorId: j.id, clubeId: c.id, dia: this.e.dia, preco, verdadeiro }];
    const de = j.clubeId ? this.jogo.clube(j.clubeId) : null;
    const meu = j.clubeId === this.e.gestor.clubeId;
    const fonte = this.jogo.rng.pick(['segundo apuração da imprensa', 'segundo jornalistas próximos ao clube', 'de acordo com o noticiário', 'segundo um empresário ouvido pela reportagem']);
    const titulo = this.jogo.rng.pick([`${c.nomeCurto} de olho em ${j.apelido}`, `${j.apelido} na mira do ${c.nomeCurto}`, `Bastidores: ${c.nomeCurto} sonda ${j.apelido}`]);
    this.jogo.mensagem('imprensa', titulo,
      `O ${c.nome} estuda uma proposta por ${j.nome}${de ? ` (${de.nomeCurto})` : ''}, ${fonte}. Os valores giram em torno de ${dinheiro(arredondarValor(preco))}.${meu ? '\nSe a proposta chegar, ela aparece aqui na caixa de entrada.' : ''}`, false);
  }

  /** De vez em quando a imprensa solta boatos que não se confirmam. */
  private boatosFalsos() {
    const rng = this.jogo.rng;
    if (!rng.chance(0.05)) return;
    const famosos = Object.values(this.e.jogadores).filter((x) => x.clubeId && overall(x) >= 72);
    if (!famosos.length) return;
    const j = rng.pick(famosos);
    const clubes = Object.values(this.e.clubes).filter((c) => c.id !== j.clubeId && c.reputacao >= this.jogo.clube(j.clubeId!).reputacao - 5);
    if (!clubes.length) return;
    this.criarRumor(j, rng.pick(clubes), this.valor(j) * rng.range(1, 1.4), false);
  }

  /** Clubes da IA reforçam posições fracas comprando de clubes menores. */
  private comprasEntreIA(janela: { inicio: number; fim: number }) {
    void janela;
    if ((this.e.comprasJanela ?? 0) >= regras.comprasIAporJanela) return;
    const rng = this.jogo.rng;
    const meuId = this.e.gestor.clubeId;
    const recentes = new Set((this.e.transferencias ?? []).filter((t) => this.e.dia - t.dia < 180).map((t) => t.jogadorId));
    const compradores = rng.shuffle(Object.values(this.e.clubes).filter((c) => c.id !== meuId));
    let feitas = 0;
    for (const c of compradores) {
      if (feitas >= 4 || (this.e.comprasJanela ?? 0) >= regras.comprasIAporJanela) break;
      const rec = receitaMensalBase(c, this.e.competicoes[c.divisaoId]);
      const orc = orcamentoTransferencias(c, rec);
      if (orc < 300000 || !rng.chance(c.perfilIA === 'comprador' ? 0.6 : c.perfilIA === 'conservador' ? 0.15 : 0.35)) continue;
      const elenco = this.jogo.elenco(c.id);
      if (elenco.length >= 32) continue;
      // posição mais fraca entre os titulares prováveis
      const porPos = new Map<string, number>();
      for (const x of elenco) porPos.set(x.posicao, Math.max(porPos.get(x.posicao) ?? 0, overall(x)));
      const mediaTop = elenco.map((x) => overall(x)).sort((a, b) => b - a).slice(0, 11).reduce((s, v) => s + v, 0) / 11;
      const fracas = [...porPos.entries()].filter(([, o]) => o < mediaTop - 3).map(([p]) => p);
      if (!fracas.length) continue;
      const pos = rng.pick(fracas);
      const alvo = Object.values(this.e.jogadores)
        .filter((x) => x.clubeId && x.clubeId !== c.id && x.clubeId !== meuId && !recentes.has(x.id) && x.posicao === pos && overall(x) > (porPos.get(pos) ?? 0) + 2)
        .filter((x) => this.jogo.clube(x.clubeId!).reputacao < c.reputacao + 3 && this.jogo.idade(x) <= 31)
        .map((x) => ({ x, preco: this.precoMinimo(x) }))
        .filter(({ x, preco }) => preco <= orc && !this.intocavel(x))
        .sort((a, b) => overall(b.x) - overall(a.x))[0];
      if (!alvo) continue;
      const salario = Math.round(Math.max(alvo.x.contrato?.salario ?? 0, this.jogo.demandaSalarial(alvo.x, c)) / 500) * 500;
      if (folhaSalarial(elenco) + salario > c.financas.limiteFolha * 1.05) continue;
      const vendedor = this.jogo.clube(alvo.x.clubeId!);
      const grande = alvo.preco >= 2e6 || c.reputacao >= 65;
      const boato = (this.e.rumores ?? []).find((r) => r.jogadorId === alvo.x.id && r.clubeId === c.id);
      if (grande && !boato) { this.criarRumor(alvo.x, c, alvo.preco, true); continue; }
      if (boato && this.e.dia - boato.dia < 3) continue;
      if (boato && !rng.chance(0.8)) {
        this.e.rumores = (this.e.rumores ?? []).filter((r) => r !== boato);
        this.jogo.mensagem('imprensa', `Esfriou: ${alvo.x.apelido} fica no ${vendedor.nomeCurto}`, `As conversas entre ${c.nomeCurto} e ${vendedor.nomeCurto} por ${alvo.x.nome} não avançaram.`, false);
        continue;
      }
      this.transferir(alvo.x, vendedor, c, alvo.preco, { salario, fim: this.e.temporada + rng.int(2, 4) });
      this.e.comprasJanela = (this.e.comprasJanela ?? 0) + 1;
      feitas++;
      if (alvo.preco >= 4e6 || c.reputacao >= 80) {
        this.jogo.mensagem('imprensa', `${c.nomeCurto} contrata ${alvo.x.apelido}`, `O ${c.nome} acertou a compra de ${alvo.x.nome} (${pos}), que estava no ${vendedor.nomeCurto}. Valor: ${dinheiro(alvo.preco)}.`, false);
      }
    }
  }
}

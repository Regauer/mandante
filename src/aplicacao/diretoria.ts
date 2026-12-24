/**
 * Pessoas do clube (remetentes dos e-mails) e pedidos da diretoria.
 * Os pedidos vêm de modelos em dados/pedidos.json; o jogo sorteia e acompanha o cumprimento.
 */
import pessoas from '../../dados/pessoas.json';
import pedidosJson from '../../dados/pedidos.json';
import { hashString } from '../nucleo/aleatoriedade/rng';
import { overall } from '../nucleo/entidades/overall';

import {
  NOME_POSICAO,
  type Clube,
  type PedidoDiretoria,
  type Posicao,
  type Remetente,
  type TipoMensagem,
  type TipoPedido,
} from '../nucleo/entidades/tipos';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { dinheiro, type Jogo } from './jogo';

type Papel = 'presidente' | 'diretor' | 'auxiliar' | 'medico' | 'olheiro' | 'jornalista';

interface Modelo {
  id: string;
  tipo: string;
  titulo: string;
  texto: string;
  obrigatorio: boolean;
  recompensa: number;
  penalidade: number;
  quando: string;
}
const MODELOS = pedidosJson.modelos as Modelo[];

export class Diretoria {
  constructor(private jogo: Jogo) {}
  private get e() {
    return this.jogo.estado;
  }

  // ---------------------------------------------------------------- pessoas
  pessoa(papel: Papel, clubeId: string | null): Remetente {
    const p = this.jogo.pacote;
    const chave = `${clubeId ?? 'liga'}:${papel}`;
    const h = hashString(chave);
    const feminino =
      papel === 'jornalista' ? h % 2 === 0 : papel === 'medico' ? h % 3 === 0 : h % 9 === 0;
    const primeiros = feminino ? pessoas.nomesFemininos : p.nomes;
    const nome = `${primeiros[h % primeiros.length]} ${p.sobrenomes[(h >>> 8) % p.sobrenomes.length]}`;
    const clube = clubeId ? (this.jogo.estado.clubes[clubeId] ?? null) : null;
    let cargo = pessoas.cargos[papel];
    if (papel === 'presidente' && clube?.natureza === 'saf') cargo = pessoas.cargos.dono;
    if (papel === 'jornalista')
      cargo = `${cargo} · ${pessoas.veiculos[(h >>> 4) % pessoas.veiculos.length]}`;
    // quem você contratou para a comissão assina as mensagens do cargo
    const seu =
      clubeId === this.jogo.estado.gestor.clubeId
        ? this.jogo.estado.gestor.comissao?.[papel]
        : undefined;
    if (seu) {
      return {
        nome: seu.nome,
        cargo,
        semente: seu.semente,
        idade: seu.idade,
        feminino: seu.feminino,
        clubeId: clube?.id,
      };
    }
    const idade =
      papel === 'presidente'
        ? 52 + (h % 20)
        : papel === 'jornalista'
          ? 26 + (h % 20)
          : 35 + (h % 22);
    return {
      nome,
      cargo,
      semente: chave + nome,
      idade,
      feminino,
      clubeId: clube ? clube.id : undefined,
    };
  }

  /** Remetente padrão para cada tipo de mensagem. */
  remetentePara(tipo: TipoMensagem, titulo: string): Remetente {
    const cid = this.e.gestor.clubeId;
    if (tipo === 'diretoria') {
      return this.pessoa(
        /proposta|reforço|contratado|vendido/i.test(titulo) ? 'diretor' : 'presidente',
        cid,
      );
    }
    if (tipo === 'comissao') {
      return this.pessoa(
        /lesão/i.test(titulo)
          ? 'medico'
          : /base|talento|olheiro/i.test(titulo)
            ? 'olheiro'
            : 'auxiliar',
        cid,
      );
    }
    if (tipo === 'imprensa') {
      return {
        ...this.pessoa('jornalista', `imprensa${hashString(titulo) % 4}`),
        clubeId: undefined,
      };
    }
    return this.pessoa('diretor', cid);
  }

  // ---------------------------------------------------------------- pedidos
  abertos(): PedidoDiretoria[] {
    return (this.e.pedidos ?? []).filter((p) => p.status === 'aberto');
  }

  /** Como a diretoria cobra os pedidos. Dá para mudar no meio da carreira; o que já está aberto acompanha. */
  get cobranca(): 'cobra' | 'bonus' | 'desligado' {
    return !this.e.modo.pedidosDiretoria
      ? 'desligado'
      : this.e.modo.pedidosSemCobranca
        ? 'bonus'
        : 'cobra';
  }

  mudarCobranca(c: 'cobra' | 'bonus' | 'desligado') {
    this.e.modo = {
      ...this.e.modo,
      pedidosDiretoria: c !== 'desligado',
      pedidosSemCobranca: c === 'bonus',
    };
    if (c === 'desligado') {
      for (const p of this.abertos()) {
        this.marcar(p.id, 'Cancelado');
      }
      this.e.pedidos = (this.e.pedidos ?? []).filter((p) => p.status !== 'aberto');
    } else if (c === 'bonus') {
      for (const p of this.abertos()) {
        p.obrigatorio = false;
        p.penalidade = 0;
      }
    }
  }

  /** Sorteia pedidos em momentos-chave (abertura de janela, início e meio da temporada, crise). */
  talvezCriar(momento: 'janela' | 'temporada' | 'crise') {
    if (!this.e.modo.pedidosDiretoria) return;
    const clube = this.jogo.clubeDoGestor();
    if (!clube || this.abertos().length >= 3) return;
    const rng = this.jogo.rng;
    const endividado =
      clube.financas.saldo < 0 ||
      folhaSalarial(this.jogo.elenco(clube.id)) > clube.financas.limiteFolha;
    const possiveis = MODELOS.filter(
      (m) =>
        m.quando === momento ||
        (momento === 'janela' && m.quando === 'janelaEndividado' && endividado),
    ).filter((m) => !this.abertos().some((a) => a.modeloId === m.id));
    const qtd = momento === 'janela' ? rng.int(1, 2) : 1;
    for (const m of rng.shuffle(possiveis).slice(0, qtd)) {
      const p = this.montar(m, clube);
      if (p) {
        this.e.pedidos = [...(this.e.pedidos ?? []), p].slice(-40);
        const tag = p.obrigatorio ? 'Exigência' : 'Pedido';
        this.jogo.mensagem(
          'diretoria',
          `${tag}: ${p.titulo}`,
          `${p.texto}\n\nPrazo: até ${new Date(p.prazo * 86400000).toLocaleDateString('pt-BR', {
            timeZone: 'UTC',
          })}.\n${
            p.obrigatorio
              ? `Se cumprir: confiança +${p.recompensa}. Se não cumprir: confiança −${p.penalidade}.`
              : `É opcional: se cumprir, a confiança sobe ${p.recompensa}.`
          }`,
          p.obrigatorio,
        );
        this.e.caixa[this.e.caixa.length - 1].acao = { tipo: 'pedidoDiretoria', pedidoId: p.id };
      }
    }
  }

  private montar(m: Modelo, clube: Clube): PedidoDiretoria | null {
    const rng = this.jogo.rng;
    const elenco = this.jogo.elenco(clube.id);
    const janela = this.jogo.mercado.janelaAtual();
    const hoje = this.e.dia;
    const prazoJanela = janela ? janela.fim : hoje + 60;
    const base: Omit<PedidoDiretoria, 'tipo' | 'alvo' | 'base' | 'prazo' | 'titulo' | 'texto'> = {
      id: this.jogo.novoId('ped'),
      modeloId: m.id,
      obrigatorio: m.obrigatorio && !this.e.modo.pedidosSemCobranca,
      recompensa: m.recompensa,
      penalidade: this.e.modo.pedidosSemCobranca ? 0 : m.penalidade,
      criado: hoje,
      status: 'aberto',
    };
    const preencher = (s: string, v: Record<string, string>) =>
      s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
    const tipo = m.tipo as TipoPedido;
    const forca = this.jogo.forcaElenco(clube.id);
    switch (tipo) {
      case 'contratar': {
        if (!janela) return null;
        const porPos = new Map<Posicao, number>();
        for (const j of elenco) {
          porPos.set(j.posicao, Math.max(porPos.get(j.posicao) ?? 0, overall(j)));
        }
        const pos = ([...porPos.entries()].sort((a, b) => a[1] - b[1])[0]?.[0] ?? 'ATA') as Posicao;
        const alvo = Math.round(
          Math.max((porPos.get(pos) ?? 50) + 3, forca - (m.obrigatorio ? 0 : 2)),
        );
        const v = { pos_nome: NOME_POSICAO[pos].toLowerCase(), n: String(alvo) };
        return {
          ...base,
          tipo,
          pos,
          alvo,
          base: 0,
          prazo: prazoJanela,
          titulo: preencher(m.titulo, v),
          texto: preencher(m.texto, v),
        };
      }
      case 'contratarJovem': {
        if (!janela) return null;
        const alvo = Math.round(Math.min(85, forca + 6));
        return {
          ...base,
          tipo,
          alvo,
          base: 0,
          prazo: prazoJanela,
          titulo: m.titulo,
          texto: preencher(m.texto, { n: String(alvo) }),
        };
      }
      case 'minutosJovens': {
        const jovens = elenco.filter((j) => this.jogo.idade(j) <= 21);
        if (jovens.length < 2) return null;
        const alvo = rng.int(6, 12);
        return {
          ...base,
          tipo,
          alvo,
          base: jovens.reduce((s, j) => s + j.temporada.jogos, 0),
          prazo: hoje + 60,
          titulo: m.titulo,
          texto: preencher(m.texto, { n: String(alvo) }),
        };
      }
      case 'reduzirFolha': {
        if (!janela) return null;
        const alvo =
          Math.round(Math.min(clube.financas.limiteFolha, folhaSalarial(elenco) * 0.9) / 1000) *
          1000;
        return {
          ...base,
          tipo,
          alvo,
          base: 0,
          prazo: prazoJanela,
          titulo: m.titulo,
          texto: preencher(m.texto, { valor: dinheiro(alvo) }),
        };
      }
      case 'vender': {
        if (!janela) return null;
        const alvo = Math.round(Math.max(1e6, -clube.financas.saldo * 0.5) / 100000) * 100000;
        return {
          ...base,
          tipo,
          alvo,
          base: clube.financas.receitasTemporada['Venda de jogadores'] ?? 0,
          prazo: prazoJanela,
          titulo: m.titulo,
          texto: preencher(m.texto, { valor: dinheiro(alvo) }),
        };
      }
      case 'posicao': {
        const comp = this.jogo.competicaoDoClube(clube.id);
        const obj = this.e.gestor.objetivo?.posicaoMaxima ?? 10;
        const alvo = Math.max(1, obj - 1);
        const partidas = this.e.partidas.filter((p) => p.competicaoId === comp.id);
        const meio = Math.ceil(Math.max(...partidas.map((p) => p.rodada)) / 2);
        const dia = partidas
          .filter((p) => p.rodada === meio)
          .reduce((mx, p) => Math.max(mx, p.dia), hoje + 30);
        return {
          ...base,
          tipo,
          alvo,
          base: 0,
          prazo: dia + 1,
          titulo: m.titulo,
          texto: preencher(m.texto, { n: String(alvo) }),
        };
      }
      case 'invicto':
      case 'gols': {
        const proximos = this.jogo.partidasDoClube(clube.id).filter((p) => !p.jogada);
        const n = tipo === 'invicto' ? rng.int(3, 5) : 8;
        if (proximos.length < n) return null;
        const alvo = tipo === 'invicto' ? n : Math.round(n * (forca >= 70 ? 1.4 : 1.15));
        const jogados = this.jogo.partidasDoClube(clube.id).filter((p) => p.jogada).length;
        return {
          ...base,
          tipo,
          alvo,
          base: jogados,
          prazo: proximos[n - 1].dia + 1,
          titulo: m.titulo,
          texto: preencher(m.texto, { n: String(alvo) }),
        };
      }
      case 'naoVender': {
        if (!janela) return null;
        const craque = [...elenco].sort((a, b) => overall(b) - overall(a))[0];
        if (!craque) return null;
        return {
          ...base,
          tipo,
          alvo: 0,
          jogadorId: craque.id,
          base: 0,
          prazo: prazoJanela,
          titulo: m.titulo,
          texto: preencher(m.texto, { jogador: craque.nome }),
        };
      }
    }
    return null;
  }

  /** Progresso atual de um pedido (para a interface) e se já foi cumprido. */
  progresso(p: PedidoDiretoria): { texto: string; cumprido: boolean } {
    const clube = this.jogo.clubeDoGestor();
    if (!clube) return { texto: '', cumprido: false };
    const elenco = this.jogo.elenco(clube.id);
    const contratados = (this.e.transferencias ?? [])
      .filter((t) => t.paraId === clube.id && t.dia >= p.criado)
      .map((t) => this.e.jogadores[t.jogadorId])
      .filter((j) => j && j.clubeId === clube.id);
    switch (p.tipo) {
      case 'contratar': {
        const ok = contratados.some((j) => j.posicao === p.pos && overall(j) >= p.alvo);
        return { texto: ok ? 'Reforço contratado' : 'Nenhum reforço à altura ainda', cumprido: ok };
      }
      case 'contratarJovem': {
        const ok = contratados.some((j) => this.jogo.idade(j) <= 21 && j.potEstimado[1] >= p.alvo);
        return { texto: ok ? 'Jovem contratado' : 'Ainda não contratou', cumprido: ok };
      }
      case 'minutosJovens': {
        const atual =
          elenco
            .filter((j) => this.jogo.idade(j) <= 21)
            .reduce((s, j) => s + j.temporada.jogos, 0) - p.base;
        return { texto: `${Math.max(0, atual)} de ${p.alvo} jogos`, cumprido: atual >= p.alvo };
      }
      case 'reduzirFolha': {
        const folha = folhaSalarial(elenco);
        return {
          texto: `Folha atual ${dinheiro(folha)} (meta ${dinheiro(p.alvo)})`,
          cumprido: folha <= p.alvo,
        };
      }
      case 'vender': {
        const vendas = (clube.financas.receitasTemporada['Venda de jogadores'] ?? 0) - p.base;
        return {
          texto: `${dinheiro(Math.max(0, vendas))} de ${dinheiro(p.alvo)}`,
          cumprido: vendas >= p.alvo,
        };
      }
      case 'posicao': {
        const pos = this.jogo.posicaoNaTabela(clube.id);
        return { texto: `Hoje em ${pos}º (meta: até ${p.alvo}º)`, cumprido: false };
      }
      case 'invicto':
      case 'gols': {
        const jogos = this.jogo
          .partidasDoClube(clube.id)
          .filter((x) => x.jogada)
          .slice(p.base);
        if (p.tipo === 'invicto') {
          const perdeu = jogos.some((x) =>
            x.mandanteId === clube.id ? x.placar![0] < x.placar![1] : x.placar![1] < x.placar![0],
          );
          return {
            texto: perdeu ? 'Perdeu um jogo' : `${jogos.length} de ${p.alvo} jogos sem perder`,
            cumprido: !perdeu && jogos.length >= p.alvo,
          };
        }
        const gols = jogos
          .slice(0, 8)
          .reduce((s, x) => s + (x.mandanteId === clube.id ? x.placar![0] : x.placar![1]), 0);
        return { texto: `${gols} de ${p.alvo} gols`, cumprido: gols >= p.alvo };
      }
      case 'naoVender': {
        const j = p.jogadorId ? this.e.jogadores[p.jogadorId] : null;
        const ficou = !!j && j.clubeId === clube.id;
        return {
          texto: ficou ? `${j!.apelido} continua no clube` : 'O jogador saiu',
          cumprido: false,
        };
      }
    }
  }

  /** Verificação diária: conclui pedidos cumpridos e cobra os vencidos. */
  diario() {
    const clube = this.jogo.clubeDoGestor();
    if (!clube) return;
    for (const p of this.abertos()) {
      const pr = this.progresso(p);
      const venceu = this.e.dia >= p.prazo;
      let cumprido = pr.cumprido;
      if (venceu && p.tipo === 'posicao') cumprido = this.jogo.posicaoNaTabela(clube.id) <= p.alvo;
      if (venceu && p.tipo === 'naoVender') cumprido = pr.texto.includes('continua');
      if (p.tipo === 'naoVender' && pr.texto === 'O jogador saiu') {
        this.falhar(p);
        continue;
      }
      if (p.tipo === 'invicto' && pr.texto === 'Perdeu um jogo') {
        this.falhar(p);
        continue;
      }
      if (cumprido) {
        this.concluir(p);
      } else if (venceu) this.falhar(p);
    }
  }

  /** Fecha na hora o pedido que acabou de ser atendido, sem esperar a virada do dia. */
  conferir() {
    if (this.jogo.clubeDoGestor()) {
      for (const p of this.abertos()) {
        if (this.progresso(p).cumprido) this.concluir(p);
      }
    }
  }

  private concluir(p: PedidoDiretoria) {
    p.status = 'cumprido';
    this.jogo.mudarConfianca(p.recompensa);
    this.marcar(p.id, `Cumprido! Confiança da diretoria +${p.recompensa}.`);
    this.jogo.mensagem(
      'diretoria',
      `Pedido cumprido: ${p.titulo}`,
      `A diretoria reconhece o trabalho. Confiança +${p.recompensa}.`,
      true,
    );
  }

  private falhar(p: PedidoDiretoria) {
    p.status = 'falhou';
    this.marcar(
      p.id,
      p.obrigatorio && p.penalidade > 0
        ? `Não cumprido. Confiança da diretoria −${p.penalidade}.`
        : 'Não cumprido.',
    );
    if (p.obrigatorio && p.penalidade > 0) {
      this.jogo.mudarConfianca(-p.penalidade);
      this.jogo.mensagem(
        'diretoria',
        `Exigência não cumprida: ${p.titulo}`,
        `A diretoria cobrou e não foi atendida. Confiança −${p.penalidade}.`,
        false,
      );
    }
  }

  private marcar(pedidoId: string, texto: string) {
    for (const m of this.e.caixa) {
      if (m.acao?.tipo === 'pedidoDiretoria' && m.acao.pedidoId === pedidoId) m.resolvida = texto;
    }
  }
}

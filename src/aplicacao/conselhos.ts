/** Separa o que exige atenção do que é negócio, conselho ou só notícia, e reúne os conselhos dos auxiliares sobre a situação de hoje. */
import { overall } from '../nucleo/entidades/overall';
import { PARAMETROS_MOTOR } from '../nucleo/motor-partidas/parametros';
import { diferencaDeAtributos, motivosZebra } from '../nucleo/motor-partidas/zebra';
import type { Mensagem, Partida, Remetente } from '../nucleo/entidades/tipos';
import { dinheiro, type Jogo } from './jogo';

export type Destino = 'importante' | 'conselho' | 'negocio' | 'noticia';
const NEGOCIO =
  /^(Reforço:|Contratado:|Emprestado:|Repasse da venda|Dinheiro que volta|Proposta|Abriu a|Janela fechando)| (vendido|aberta)$|quer pagar a multa| desiste de /;

/** Vale também para mensagens de carreiras antigas, por isso olha só o que toda mensagem tem. */
export function destinoMensagem(m: Mensagem): Destino {
  if (m.acao?.tipo === 'propostaRecebida' || (!m.acao && NEGOCIO.test(m.titulo))) return 'negocio';
  if (m.acao) return 'importante';
  if (m.tipo === 'imprensa') return 'noticia';
  if (m.tipo === 'sistema') return m.importante ? 'importante' : 'noticia';

  if (m.tipo === 'comissao') {
    return m.importante || /^(Lesão|Contratos)/.test(m.titulo) ? 'importante' : 'conselho';
  }
  return 'importante';
}

/** Seções da central de notificações. */
export type SecaoCaixa = 'clube' | 'elenco' | 'negocios' | 'conselhos' | 'jornal';

export function secaoDaMensagem(m: Mensagem): SecaoCaixa {
  const d = destinoMensagem(m);

  return d === 'negocio'
    ? 'negocios'
    : d === 'conselho'
      ? 'conselhos'
      : d === 'noticia'
        ? 'jornal'
        : m.tipo === 'comissao' || m.tipo === 'jogador'
          ? 'elenco'
          : 'clube';
}

/** Espera uma escolha do gestor. Pedido da diretoria não conta: ele se cumpre no dia a dia, não com um clique. */
export const pedeResposta = (m: Mensagem) =>
  !!m.acao && !m.resolvida && m.acao.tipo !== 'pedidoDiretoria';

/** O que aparece no contador: escolhas em aberto e recados não lidos do último mês. Conselho e jornal não cobram atenção. */
export const chamaAtencao = (m: Mensagem, hoje: number) =>
  (pedeResposta(m) || (!m.lida && hoje - m.dia <= 30)) &&
  !['conselhos', 'jornal'].includes(secaoDaMensagem(m));

export interface Conselho {
  id: string;
  de: Remetente;
  titulo: string;
  texto: string;
  botao: string;
  irPara: string;
  jogadorId?: string;
}

const lista = (nomes: string[]) =>
  nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}` : nomes[0];

/** Só leitura: nada aqui muda a carreira nem usa o gerador de sorte. */
export function conselhos(jogo: Jogo): Conselho[] {
  const e = jogo.estado,
    clube = jogo.clubeDoGestor();
  if (!clube) return [];

  const saida: Conselho[] = [];
  const elenco = jogo.elenco(clube.id);
  const quem = (p: 'medico' | 'olheiro' | 'auxiliar' | 'diretor') =>
    jogo.diretoria.pessoa(p, clube.id);

  const melhores = [...elenco].sort((a, b) => overall(b) - overall(a));
  const janela = jogo.mercado.janelaAtual();

  const fora = new Set(
    (clube.tatica?.escalacao ?? []).filter(
      (id): id is string =>
        !!id &&
        (!e.jogadores[id] ||
          e.jogadores[id].clubeId !== clube.id ||
          e.jogadores[id].lesaoDias > 0 ||
          e.jogadores[id].suspensoJogos > 0),
    ),
  );

  if (fora.size) {
    saida.push({
      id: 'fora',
      de: quem('auxiliar'),
      titulo: 'Tem gente fora na sua escalação',
      texto: `${lista([...fora].map((id) => e.jogadores[id]?.apelido ?? 'Um jogador'))} não pode jogar. Escolha os substitutos antes da partida.`,
      botao: 'Ajustar o time',
      irPara: 'tatica',
    });
  }

  const cansados = jogo.emRiscoDeDesgaste(clube.id);

  if (cansados.length) {
    saida.push({
      id: 'cansaco',
      de: quem('medico'),
      titulo:
        cansados.length === 1
          ? `Poupe ${cansados[0].apelido}`
          : `${cansados.length} jogadores no limite físico`,
      texto: `${lista(cansados.slice(0, 4).map((j) => `${j.apelido} (${Math.round(j.condicao)}%)`))}. Jogar assim aumenta o risco de lesão.`,
      botao: 'Mexer no time',
      irPara: 'tatica',
      jogadorId: cansados.length === 1 ? cansados[0].id : undefined,
    });
  }

  const prox = jogo.proximaPartida(clube.id);

  if (prox) {
    const adv = jogo.clube(prox.mandanteId === clube.id ? prox.visitanteId : prox.mandanteId);
    const jogos = jogo
      .partidasDoClube(adv.id)
      .filter((p) => p.jogada && p.placar)
      .slice(-5);
    if (jogos.length >= 3) {
      const [feitos, sofridos] = jogos.reduce(
        ([f, s], p) => {
          const casa = p.mandanteId === adv.id;
          return [f + p.placar![casa ? 0 : 1], s + p.placar![casa ? 1 : 0]];
        },
        [0, 0],
      );
      const media = (n: number) => (n / jogos.length).toFixed(1).replace('.', ',');
      const dica =
        sofridos / jogos.length >= 1.5
          ? 'A defesa deles anda aberta: dá para atacar mais.'
          : feitos / jogos.length >= 1.8
            ? 'O ataque deles está forte: uma linha mais recuada pode ajudar.'
            : feitos / jogos.length <= 0.8
              ? 'Eles marcam pouco: dá para adiantar a linha e pressionar.'
              : 'Jogo equilibrado: vale manter o plano e guardar uma troca ofensiva para o segundo tempo.';
      saida.push({
        id: 'rival',
        de: quem('auxiliar'),
        titulo: `Como jogar contra o ${adv.nomeCurto}`,
        texto: `Nos últimos ${jogos.length} jogos eles fizeram ${media(feitos)} e sofreram ${media(sofridos)} gols por partida. ${dica}`,
        botao: 'Ver a tática',
        irPara: 'tatica',
      });
    }
  }

  const vencendo = melhores
    .slice(0, 16)
    .filter((j) => j.contrato && j.contrato.fim <= e.temporada && !j.emprestimo);

  if (vencendo.length) {
    saida.push({
      id: 'contratos',
      de: quem('diretor'),
      titulo:
        vencendo.length === 1
          ? `Renove com ${vencendo[0].apelido}`
          : 'Renove com quem é importante',
      texto: `${lista(vencendo.slice(0, 4).map((j) => j.apelido))}: contrato só até o fim deste ano. Depois disso, a saída é de graça.`,
      botao: 'Ver contratos',
      irPara: 'elenco',
      jogadorId: vencendo.length === 1 ? vencendo[0].id : undefined,
    });
  }

  const falta = jogo.olheiros.necessidades()[0];
  const achados = jogo.olheiros.novos();

  if (falta) {
    saida.push({
      id: 'reforco',
      de: quem('olheiro'),
      titulo: 'Onde o elenco precisa de reforço',
      texto: `${jogo.olheiros.textoNecessidade(falta).replace(/[.]?$/, '.')}${
        achados
          ? ` Os olheiros têm ${achados === 1 ? 'um nome novo' : `${achados} nomes novos`} para mostrar.`
          : ''
      }`,
      botao: 'Ver opções',
      irPara: 'mercado',
    });
  }

  const garoto = [...jogo.base()].sort((a, b) => overall(b) - overall(a))[0];

  if (
    garoto &&
    melhores.length > 14 &&
    overall(garoto) >= overall(melhores[Math.min(20, melhores.length - 1)])
  ) {
    saida.push({
      id: 'base',
      de: quem('olheiro'),
      titulo: `${garoto.apelido} já pode subir`,
      texto: `O garoto de ${jogo.idade(garoto)} anos treina no nível dos reservas do time principal.`,
      botao: 'Ver a base',
      irPara: 'base',
    });
  }

  const rodadas = Math.max(0, ...elenco.map((j) => j.temporada.jogos));

  if (rodadas >= 8) {
    const caros = melhores
      .slice(11)
      .filter(
        (j) =>
          j.contrato &&
          !j.emprestimo &&
          j.lesaoDias === 0 &&
          j.temporada.jogos <= rodadas * 0.2 &&
          jogo.idade(j) >= 23,
      )
      .sort((a, b) => b.contrato!.salario - a.contrato!.salario)[0];
    if (caros && elenco.length > 22) {
      saida.push({
        id: 'encostado',
        de: quem('diretor'),
        titulo: `${caros.apelido} quase não joga`,
        texto: `Foram ${caros.temporada.jogos} jogos no ano e ${dinheiro(caros.contrato!.salario)} de salário por mês. Vender ou emprestar alivia a folha.`,
        botao: 'Ver o elenco',
        irPara: 'elenco',
        jogadorId: caros.id,
      });
    }
    const triste = melhores
      .slice(0, 18)
      .filter((j) => j.moral < 35)
      .sort((a, b) => a.moral - b.moral)[0];
    if (triste) {
      saida.push({
        id: 'moral',
        de: quem('auxiliar'),
        titulo: `${triste.apelido} está desanimado`,
        texto:
          'Mais minutos em campo e vitórias costumam resolver. Se continuar assim, pode pedir para sair.',
        botao: 'Ver o time',
        irPara: 'tatica',
        jogadorId: triste.id,
      });
    }
  }

  if (clube.financas.saldo < 0) {
    saida.push({
      id: 'caixa',
      de: quem('diretor'),
      titulo: 'O caixa está no vermelho',
      texto: `Faltam ${dinheiro(-clube.financas.saldo)}. Vender alguém ou renegociar as parcelas evita problema com a diretoria.`,
      botao: 'Ver finanças',
      irPara: 'financas',
    });
  } else if (janela && janela.fim - e.dia <= 12 && jogo.verbaRestante() > 0 && falta) {
    saida.push({
      id: 'verba',
      de: quem('diretor'),
      titulo: 'Ainda há verba para gastar',
      texto: `Sobram ${dinheiro(jogo.verbaRestante())} e a janela fecha em ${Math.max(1, janela.fim - e.dia)} dia(s).`,
      botao: 'Procurar jogador',
      irPara: 'mercado',
    });
  }
  return saida;
}

/** Leitura do pré-jogo: o quanto a força pesa neste jogo e o que pode aproximar (ou afastar) a zebra. Null quando os times se equivalem. */
export function leituraDoJogo(
  jogo: Jogo,
  p: Partida,
): { titulo: string; ajuda: string[]; atrapalha: string[] } | null {
  const [m, v] = [p.mandanteId, p.visitanteId].map((id) => {
    const plano = id === jogo.estado.gestor.clubeId ? null : jogo.tecnico.plano(id, p);
    return {
      id,
      tatica: plano?.tatica ?? jogo.clube(id).tatica,
      titulares:
        plano?.titulares ??
        jogo
          .elenco(id)
          .filter((j) => j.lesaoDias <= 0 && !j.suspensoJogos)
          .sort((a, b) => overall(b) - overall(a))
          .slice(0, 11)
          .map((jogador) => ({ jogador })),
    };
  });
  const d = diferencaDeAtributos(m, v);
  if (Math.abs(d) < PARAMETROS_MOTOR.zebra.diferencaComum) return null;

  const casaMenor = d < 0;
  const azarao = casaMenor ? m : v;
  const l = motivosZebra(azarao, casaMenor ? v : m, casaMenor && !p.fase?.startsWith('Final')).sort(
    (a, b) => Math.abs(b.peso) - Math.abs(a.peso),
  );

  return {
    titulo:
      azarao.id === jogo.estado.gestor.clubeId ? 'Seu time é o azarão' : 'Seu time é favorito',
    ajuda: l
      .filter((x) => x.peso > 0)
      .slice(0, 2)
      .map((x) => x.texto),
    atrapalha: l
      .filter((x) => x.peso < 0)
      .slice(0, 1)
      .map((x) => x.texto),
  };
}

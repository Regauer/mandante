/** Textos da narração a partir dos lances do motor. */
import { desenhoDaTatica, taticaPadrao, vagasDaTatica } from '../../nucleo/tatica/formacoes';
import type { EventoPartida, FinalDeJogada, Jogador } from '../../nucleo/entidades/tipos';

/** Uma frase da lista, sem repetir a última que saiu. */
let ultima = '';
function escolher(lista: string[], semente: number): string { const k = Math.abs(semente) % lista.length; return (ultima = lista[k] === ultima && lista.length > 1 ? lista[(k + 1) % lista.length] : lista[k]); }
/** Faixas do campo (0 a 11) entre a bola e o gol de quem chuta: de 3 em diante é chute de longe. */
const distancia = (e: EventoPartida) => { const ataca = e.tipo === 'defesa' || e.tipo === 'bloqueio' ? 1 - e.lado : e.lado; return ataca === 0 ? 11 - e.x : e.x; };

/** Gols que contam a jogada, e não só o chute. */
const FINAL_GOL: Partial<Record<FinalDeJogada, (j: string, o: string) => string>> = {
  rolada: (j, o) => `GOL! ${o} rolou para o lado e ${j} só empurrou!`, tabela: (j, o) => `GOLAÇO! ${j} tabelou com ${o} e bateu!`, '2x1': (j, o) => `GOL! Dois contra um: ${o} atraiu o goleiro e ${j} fez com o gol vazio!`,
  drible: (j) => `GOLAÇO! ${j} driblou o goleiro e marcou!`, cavadinha: (j) => `QUE CATEGORIA! ${j} cavou por cima do goleiro!`, fominha: (j) => `GOL! ${j} não quis saber de passe e resolveu sozinho!`,
};

export function narrar(jogador: (id?: string) => Jogador | undefined, e: EventoPartida, i: number, nomeTime: (lado: 0 | 1) => string): string | null {
  const n = (id?: string) => (id ? jogador(id)?.apelido ?? 'jogador' : '');
  const j = n(e.jogadorId), o = n(e.outroId), t = nomeTime(e.lado);
  const longe = distancia(e) >= 3, vai = (...l: string[]) => escolher(l, i);
  if (e.penalti) return e.tipo === 'gol' ? `GOL! ${j} cobra o pênalti e marca!` : e.tipo === 'defesa' ? `PEGOU! ${j} defende o pênalti de ${o}!` : `PARA FORA! ${j} perde o pênalti!`;
  switch (e.tipo) {
    case 'inicio': return 'Rola a bola! Começa o jogo.';
    case 'passeErrado': return e.texto === 'impedimento' ? vai(`Bandeira levantada: ataque do ${t} em impedimento.`, `Impedimento do ${t}. Arrancou antes do passe.`, `O auxiliar marca impedimento do ${t}.`) : null;
    case 'intervalo': return 'Fim do primeiro tempo.';
    case 'prorroga': return 'Fim do tempo normal, tudo igual. Vem aí a prorrogação!';
    case 'meioProrroga': return 'Fim do primeiro tempo da prorrogação. Os times só trocam de lado.';
    case 'fim': return 'Apita o árbitro! Fim de jogo.';
    case 'gol': if (e.final && FINAL_GOL[e.final]) return FINAL_GOL[e.final]!(j, o); return (longe ? vai(`GOLAÇO! ${j} acerta de fora da área!`, `Que pancada! ${j} marca de longe!`, `De muito longe! ${j} mandou no ângulo!`, `O goleiro nem viu: ${j}, de fora!`, `${j} arriscou e foi feliz. GOLAÇO!`) : vai(`GOOOOL! ${j} balança a rede!`, `É GOL do ${t}! ${j} não perdoa!`, `GOL! ${j} manda para o fundo da rede!`, `GOL! ${j} aparece na hora certa!`, `Tá lá dentro! ${j}!`, `Explode a torcida do ${t}! ${j} marca!`, `${j}, frio como gelo: GOL!`, `Olha a bola na rede! ${j}!`, `GOL do ${t}! E tinha que ser dele: ${j}!`)) + (e.outroId ? ` Passe de ${o}.` : '');
    case 'defesa': return (e.xg ?? 0) >= 0.1 ? escolher([`Que defesa! ${j} salva o ${t} no chute de ${o}!`, `${o} bateu forte e ${j} espalmou!`, `Milagre de ${j}!`, `${j} voou para tirar a bola de ${o}!`, `Não entra! ${j} fecha o gol na cara de ${o}!`, `${o} já ia comemorar, mas ${j} apareceu!`], i) : (longe ? vai(`${o} arrisca de longe e ${j} segura.`, `${o} tenta de fora da área. ${j} encaixa.`, `De longe, ${o} testa ${j}, que segura bem.`) : vai(`${o} finaliza e ${j} segura firme.`, `${j} fica com o chute de ${o}.`, `${o} bate fraco, ${j} agradece.`, `Chute de ${o} nas mãos de ${j}.`, `${j} cai no canto certo e defende.`, `${o} tentou colocar, ${j} leu tudo.`));
    case 'fora': if (e.final === 'fominha') return vai(`${j} tinha companheiro livre e preferiu bater. Para fora!`, `${j} foi egoísta: chutou para fora com gente livre ao lado.`); return (e.xg ?? 0) >= 0.2 ? escolher([`Inacreditável! ${j} perde chance clara!`, `${j} tinha tudo para marcar e manda para fora!`, `Ninguém acredita! ${j} perdeu na cara do gol!`, `${j} põe as mãos na cabeça. Era só empurrar!`], i) : (longe ? vai(`${j} tenta de longe. Para fora.`, `${j} arrisca de fora da área e isola.`, `De muito longe, ${j} manda por cima.`, `${j} tentou surpreender de longe. A bola foi parar na arquibancada.`) : vai(`${j} finaliza, mas a bola sai.`, `${j} pega mal na bola.`, `Chute de ${j} ao lado do gol.`, `${j} bate cruzado, para fora.`, `Passou perto! ${j} assusta.`, `${j} abre demais o pé. Tiro de meta.`));
    case 'bloqueio': return vai(`${j} trava o chute de ${o}!`, `${o} bate e ${j} se joga na frente!`, `Chute de ${o} para em ${j}.`, `${j} bloqueia ${o} na hora H!`, `${j} bloqueia com o corpo o chute de ${o}.`, `${o} armou o chute. ${j} trava bem na hora.`);
    case 'escanteio': return vai(`Escanteio para o ${t}.`, `${t} tem escanteio.`, `Bola para fora: escanteio do ${t}.`, `O ${t} vai para a cobrança do escanteio.`, `Todo mundo na área: escanteio para o ${t}.`);
    case 'falta': return escolher([`Falta de ${j} em ${o}.`, `${j} chega atrasado em ${o}. Falta.`, `${j} segura ${o} pela camisa. Falta marcada.`, `${o} ia passar, e ${j} parou o lance com falta.`], i);
    case 'amarelo': return vai(`Cartão amarelo para ${j}.`, `${j} reclama, mas leva o amarelo.`, `O árbitro não conversa: amarelo para ${j}.`);
    case 'vermelho': return `EXPULSO! ${j} recebe o vermelho e o ${t} fica com um a menos!`;
    case 'lesao': return vai(`${j} sente e pede atendimento.`, `${j} fica no chão. O médico entra correndo.`, `Preocupa: ${j} põe a mão na coxa.`);
    case 'substituicao': return vai(`Substituição no ${t}: entra ${j}, sai ${o}.`, `Mexe o ${t}: ${j} no lugar de ${o}.`);
    case 'remonta': return `O ${t} muda o desenho e passa a jogar no ${desenhoDaTatica(vagasDaTatica({ ...taticaPadrao(e.remonta!.formacao), posicoes: e.remonta!.posicoes }))}.`;
    case 'penalti': return `PÊNALTI para o ${t}! ${j} vai para a cobrança...`;
    case 'drible': return escolher([`${j} dá um drible lindo!`, `${j} passa pelo marcador!`, `Que jogada de ${j}!`, `${j} deixou o marcador procurando a bola!`, `Ginga de ${j}, e a torcida gosta!`], i);
    case 'cruzamento': return escolher(e.alto === false ? [`${j} cruza rasteiro...`, `Bola rasteira de ${j} para o meio da área!`] : [`${j} cruza na área...`, `Bola alçada por ${j}!`, `${j} levanta para a área...`], i);
    case 'desarme': return escolher([`${j} desarma ${o}.`, `Boa roubada de ${j}.`, `${j} limpa a jogada de ${o}.`], i);
    case 'conducao': return vai(`${j} avança pelo campo.`, `${j} carrega a bola.`, `Tem espaço, e ${j} vai embora.`);
    case 'passe': return escolher([`${j} toca para ${o}.`, `${j} encontra ${o}.`, `Troca de passes do ${t}.`, `O ${t} roda a bola com calma.`, `${j} e ${o} se entendem bem.`], i);
    default: return null;
  }
}


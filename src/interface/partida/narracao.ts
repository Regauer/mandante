/** Textos da narração a partir dos lances do motor. */
import type { EventoPartida, Jogador } from '../../nucleo/entidades/tipos';

function escolher<T>(lista: T[], semente: number): T {
  return lista[Math.abs(semente) % lista.length];
}

export function narrar(
  jogador: (id?: string) => Jogador | undefined,
  e: EventoPartida,
  i: number,
  nomeTime: (lado: 0 | 1) => string,
): string | null {
  const n = (id?: string) => (id ? (jogador(id)?.apelido ?? 'jogador') : '');
  const j = n(e.jogadorId),
    o = n(e.outroId),
    t = nomeTime(e.lado);

  if (e.penalti) {
    return e.tipo === 'gol'
      ? `GOL! ${j} cobra o pênalti e marca!`
      : e.tipo === 'defesa'
        ? `PEGOU! ${j} defende o pênalti de ${o}!`
        : `PARA FORA! ${j} perde o pênalti!`;
  }

  switch (e.tipo) {
    case 'inicio':
      return 'Rola a bola! Começa o jogo.';
    case 'intervalo':
      return 'Fim do primeiro tempo.';
    case 'fim':
      return 'Apita o árbitro! Fim de jogo.';
    case 'gol':
      return (
        escolher(
          [
            `GOOOOL! ${j} balança a rede!`,
            `É GOL do ${t}! ${j} não perdoa!`,
            `GOL! ${j} manda para o fundo da rede!`,
            `Golaço! ${j} decide o lance!`,
          ],
          i,
        ) + (e.outroId ? ` Passe de ${o}.` : '')
      );
    case 'defesa':
      return (e.xg ?? 0) >= 0.1
        ? escolher(
            [
              `Que defesa! ${j} salva o ${t} no chute de ${o}!`,
              `${o} bateu forte e ${j} espalmou!`,
              `Milagre de ${j}!`,
            ],
            i,
          )
        : `${o} arrisca e ${j} segura firme.`;
    case 'fora':
      return (e.xg ?? 0) >= 0.2
        ? escolher(
            [
              `Inacreditável! ${j} perde chance clara!`,
              `${j} tinha tudo para marcar e manda para fora!`,
            ],
            i,
          )
        : escolher(
            [
              `${j} finaliza, mas a bola sai.`,
              `Chute de ${j}, por cima do gol.`,
              `${j} tenta de longe. Para fora.`,
            ],
            i,
          );
    case 'bloqueio':
      return `Bomba de ${j} travada pela defesa!`;
    case 'escanteio':
      return `Escanteio para o ${t}.`;
    case 'falta':
      return escolher([`Falta de ${j} em ${o}.`, `${j} chega atrasado em ${o}. Falta.`], i);
    case 'amarelo':
      return `Cartão amarelo para ${j}.`;
    case 'vermelho':
      return `EXPULSO! ${j} recebe o vermelho e o ${t} fica com um a menos!`;
    case 'lesao':
      return `${j} sente e pede atendimento.`;
    case 'substituicao':
      return `Substituição no ${t}: entra ${j}, sai ${o}.`;
    case 'penalti':
      return `PÊNALTI para o ${t}! ${j} vai para a cobrança...`;
    case 'drible':
      return escolher(
        [`${j} dá um drible lindo!`, `${j} passa pelo marcador!`, `Que jogada de ${j}!`],
        i,
      );
    case 'cruzamento':
      return escolher([`${j} cruza na área...`, `Bola alçada por ${j}!`], i);
    case 'desarme':
      return escolher([`${j} desarma ${o}.`, `Boa roubada de ${j}.`], i);
    case 'conducao':
      return `${j} avança pelo campo.`;
    case 'passe':
      return escolher(
        [`${j} toca para ${o}.`, `${j} encontra ${o}.`, `Troca de passes do ${t}.`],
        i,
      );
    default:
      return null;
  }
}

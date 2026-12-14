import { useEffect, useMemo, useRef, useState } from 'react';
import type { Jogo, Prelecao } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import type { EventoPartida, Partida } from '../nucleo/entidades/tipos';
import { NOMES_TATICA, vagasDaTatica, type Vaga } from '../nucleo/tatica/formacoes';
import { formatarData } from '../nucleo/tempo/datas';
import { Escudo, Forma, Janela } from './componentes';
import { FotoJogador } from './foto';

// ====================================================================== pré-jogo
const PRELECOES: { v: Prelecao; nome: string; texto: string }[] = [
  { v: 'motivar', nome: 'Motivar', texto: 'Funciona melhor contra adversários mais fortes.' },
  { v: 'tranquilizar', nome: 'Tranquilizar', texto: 'Ajuda os jovens e quem sente pressão.' },
  { v: 'cobrar', nome: 'Cobrar', texto: 'Reage a uma má fase; irrita quem tem pavio curto.' },
  { v: 'nenhuma', nome: 'Deixar quieto', texto: 'Nenhum efeito na moral.' },
];

function formaRecente(jogo: Jogo, clubeId: string): ('V' | 'E' | 'D')[] {
  return jogo.partidasDoClube(clubeId).filter((p) => p.jogada).slice(-5).map((p) => {
    const [a, b] = p.placar!;
    const meu = p.mandanteId === clubeId ? a : b;
    const deles = p.mandanteId === clubeId ? b : a;
    return meu > deles ? 'V' : meu === deles ? 'E' : 'D';
  });
}

export function PreJogo({ jogo, partida: p, aoJogar, aoTatica, aoFechar }: { jogo: Jogo; partida: Partida; aoJogar: (prelecao: Prelecao, aoVivo: boolean) => void; aoTatica: () => void; aoFechar: () => void }) {
  const gid = jogo.estado.gestor.clubeId!;
  const adv = jogo.clube(p.mandanteId === gid ? p.visitanteId : p.mandanteId);
  const meu = jogo.clube(gid);
  const [prelecao, setPrelecao] = useState<Prelecao>('motivar');
  const destaques = jogo.elenco(adv.id).filter((j) => j.lesaoDias <= 0).sort((a, b) => overall(b) - overall(a)).slice(0, 3);
  const ehLiga = !!jogo.estado.competicoes[p.competicaoId];
  const posAdv = ehLiga ? jogo.posicaoNaTabela(adv.id) : null;
  const posMeu = ehLiga ? jogo.posicaoNaTabela(gid) : null;
  const indisponiveis = jogo.elenco(gid).filter((j) => j.lesaoDias > 0 || j.suspensoJogos > 0);
  return (
    <Janela aoFechar={aoFechar}>
      <p className="mudo" style={{ margin: 0 }}>{jogo.copas.nome(p.competicaoId)} · {p.fase ?? `rodada ${p.rodada}`} · {formatarData(p.dia)} · {jogo.clube(p.mandanteId).estadio.nome}</p>
      <ArbitroLinha jogo={jogo} p={p} />
      <div className="prejogo-placar">
        <div className="time dir"><span>{jogo.clube(p.mandanteId).nome}</span><Escudo clube={jogo.clube(p.mandanteId)} tamanho={56} /></div>
        <div className="versus">x</div>
        <div className="time"><Escudo clube={jogo.clube(p.visitanteId)} tamanho={56} /><span>{jogo.clube(p.visitanteId).nome}</span></div>
      </div>
      <div className="grade grade-2">
        <div className="bloco plano">
          <h3>Adversário</h3>
          <p style={{ margin: '0 0 6px' }}>{posAdv ? `${posAdv}º colocado · ` : ''}{formaRecente(jogo, adv.id).length ? <>forma <Forma ultimos={formaRecente(jogo, adv.id)} /></> : 'ainda não jogou na temporada'}</p>
          <p className="mudo" style={{ margin: '0 0 10px' }}>Costuma jogar no {adv.tatica.formacao}, {NOMES_TATICA.mentalidade[adv.tatica.mentalidade].toLowerCase()}.</p>
          <div className="destaques">
            {destaques.map((j) => (
              <div key={j.id} className="destaque-jog"><FotoJogador jogo={jogo} j={j} tamanho={40} /><span><strong>{j.apelido}</strong><br /><span className="mudo">{j.posicao} · geral {jogo.overallVisto(j)}</span></span></div>
            ))}
          </div>
        </div>
        <div className="bloco plano">
          <h3>Seu time</h3>
          <p style={{ margin: '0 0 6px' }}>{posMeu ? `${posMeu}º colocado · ` : ''}{formaRecente(jogo, gid).length ? <>forma <Forma ultimos={formaRecente(jogo, gid)} /></> : 'primeiro jogo da temporada'}</p>
          <p className="mudo" style={{ margin: '0 0 6px' }}>{meu.tatica.formacao} · {NOMES_TATICA.mentalidade[meu.tatica.mentalidade]} · pressão {NOMES_TATICA.pressao[meu.tatica.pressao].toLowerCase()} · {meu.tatica.escalacao ? 'escalação manual' : 'escalação automática'}</p>
          {indisponiveis.length > 0 && <p className="neg" style={{ margin: '0 0 6px' }}>Fora: {indisponiveis.map((j) => j.apelido).join(', ')}</p>}
          <button className="btn" onClick={aoTatica}>Ajustar tática e escalação</button>
        </div>
      </div>
      <h3 style={{ marginTop: 16 }}>Preleção no vestiário</h3>
      <div className="prelecoes" role="radiogroup" aria-label="Preleção">
        {PRELECOES.map((x) => (
          <button key={x.v} role="radio" aria-checked={prelecao === x.v} className={`prelecao ${prelecao === x.v ? 'escolhida' : ''}`} onClick={() => setPrelecao(x.v)}>
            <strong>{x.nome}</strong><span>{x.texto}</span>
          </button>
        ))}
      </div>
      <div className="linha-acoes" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
        <button className="btn" onClick={() => aoJogar(prelecao, false)}>Só o resultado</button>
        <button className="btn primario grande-btn" onClick={() => aoJogar(prelecao, true)}>Assistir ao vivo</button>
      </div>
    </Janela>
  );
}

// ====================================================================== ao vivo
function escolher<T>(lista: T[], semente: number): T { return lista[Math.abs(semente) % lista.length]; }

function narrar(jogo: Jogo, e: EventoPartida, i: number, nomeTime: (lado: 0 | 1) => string): string | null {
  const n = (id?: string) => (id ? jogo.estado.jogadores[id]?.apelido ?? 'jogador' : '');
  const j = n(e.jogadorId), o = n(e.outroId), t = nomeTime(e.lado);
  switch (e.tipo) {
    case 'inicio': return 'Rola a bola! Começa o jogo.';
    case 'intervalo': return 'Fim do primeiro tempo.';
    case 'fim': return 'Apita o árbitro! Fim de jogo.';
    case 'gol': return escolher([`GOOOOL! ${j} balança a rede!`, `É GOL do ${t}! ${j} não perdoa!`, `GOL! ${j} manda para o fundo da rede!`, `Golaço! ${j} decide o lance!`], i) + (e.outroId ? ` Passe de ${o}.` : '');
    case 'defesa': return (e.xg ?? 0) >= 0.12 ? escolher([`Que defesa! ${j} salva o ${t} no chute de ${o}!`, `${o} bateu forte e ${j} espalmou!`, `Milagre de ${j}!`], i) : `${o} arrisca e ${j} segura firme.`;
    case 'fora': return (e.xg ?? 0) >= 0.25 ? escolher([`Inacreditável! ${j} perde chance clara!`, `${j} tinha tudo para marcar e manda para fora!`], i) : escolher([`${j} finaliza, mas a bola sai.`, `Chute de ${j}, por cima do gol.`, `${j} tenta de longe. Para fora.`], i);
    case 'bloqueio': return `Bomba de ${j} travada pela defesa!`;
    case 'escanteio': return `Escanteio para o ${t}.`;
    case 'falta': return escolher([`Falta de ${j} em ${o}.`, `${j} chega atrasado em ${o}. Falta.`], i);
    case 'amarelo': return `Cartão amarelo para ${j}.`;
    case 'vermelho': return `EXPULSO! ${j} recebe o vermelho e o ${t} fica com um a menos!`;
    case 'lesao': return `${j} sente e pede atendimento.`;
    case 'substituicao': return `Substituição no ${t}: entra ${j}, sai ${o}.`;
    case 'penalti': return `PÊNALTI para o ${t}! ${j} vai para a cobrança...`;
    case 'drible': return escolher([`${j} dá um drible lindo!`, `${j} passa pelo marcador!`, `Que jogada de ${j}!`], i);
    case 'cruzamento': return escolher([`${j} cruza na área...`, `Bola alçada por ${j}!`], i);
    case 'desarme': return escolher([`${j} desarma ${o}.`, `Boa roubada de ${j}.`], i);
    case 'conducao': return `${j} avança pelo campo.`;
    case 'passe': return escolher([`${j} toca para ${o}.`, `${j} encontra ${o}.`, `Troca de passes do ${t}.`], i);
    default: return null;
  }
}

const IMPORTANTES = new Set(['inicio', 'intervalo', 'fim', 'gol', 'defesa', 'fora', 'bloqueio', 'amarelo', 'vermelho', 'lesao', 'substituicao', 'penalti', 'escanteio']);
const tempoDe = (e: EventoPartida) => (e.min - 1) * 60 + e.seg + (e.min > 45 && e.tipo !== 'intervalo' ? 0 : 0);

interface Lance { min: number; texto: string; tipo: string; lado: 0 | 1 }

export function AoVivo({ jogo, partida: p, aoFim }: { jogo: Jogo; partida: Partida; aoFim: () => void }) {
  const m = jogo.clube(p.mandanteId), v = jogo.clube(p.visitanteId);
  const gid = jogo.estado.gestor.clubeId;
  const meuLado = p.mandanteId === gid ? 0 : 1;
  const eventos = useMemo(() => [...(p.eventos ?? [])].sort((a, b) => tempoDe(a) - tempoDe(b)), [p]);
  const outros = useMemo(() => jogo.estado.partidas.filter((x) => x.dia === p.dia && x.id !== p.id && x.jogada && x.competicaoId === p.competicaoId), [jogo, p]);
  const [vel, setVel] = useState(1);
  const [idx, setIdx] = useState(0);
  const [pausa, setPausa] = useState<'intervalo' | 'gol' | 'fim' | null>(null);
  const [lances, setLances] = useState<Lance[]>([]);
  const [placar, setPlacar] = useState<[number, number]>([0, 0]);
  const [flash, setFlash] = useState<{ lado: 0 | 1; nome: string } | null>(null);
  const [aviso, setAviso] = useState<string | null>(jogo.ultimaPrelecao);
  const ultimoAmbiente = useRef(-999);
  // duração do último passo: os botões deslizam no mesmo tempo (movimento contínuo, sem saltos)
  const passoRef = useRef(600);
  const nomeTime = (lado: 0 | 1) => (lado === 0 ? m.nomeCurto : v.nomeCurto);

  const atual = eventos[Math.min(idx, eventos.length - 1)];
  const minuto = atual ? atual.min : 0;

  useEffect(() => {
    if (pausa || idx >= eventos.length) return;
    // Ritmo de jogo: em 1x, ~4 s por minuto de partida (~6 min o jogo todo); cada lance fica ao menos ~0,35 s na tela
    const prox = eventos[idx];
    const ant = eventos[idx - 1];
    const dt = ant ? Math.max(0, tempoDe(prox) - tempoDe(ant)) : 0;
    const espera = Math.min(3000, Math.max(350, (dt / 60) * 4000)) / vel;
    passoRef.current = espera;
    const t = setTimeout(() => {
      const e = prox;
      const texto = narrar(jogo, e, idx, nomeTime);
      const importante = IMPORTANTES.has(e.tipo) && !(e.tipo === 'defesa' && (e.xg ?? 0) < 0.06);
      const ambiente = !importante && texto && tempoDe(e) - ultimoAmbiente.current > 150 && ['drible', 'cruzamento', 'desarme', 'passe', 'conducao'].includes(e.tipo);
      if (texto && (importante || ambiente)) {
        if (ambiente) ultimoAmbiente.current = tempoDe(e);
        setLances((l) => [{ min: e.min, texto, tipo: e.tipo, lado: e.lado }, ...l].slice(0, 60));
      }
      if (e.tipo === 'gol') {
        setPlacar((pl) => (e.lado === 0 ? [pl[0] + 1, pl[1]] : [pl[0], pl[1] + 1]));
        setFlash({ lado: e.lado, nome: jogo.estado.jogadores[e.jogadorId ?? '']?.apelido ?? '' });
        setPausa('gol');
        setTimeout(() => { setFlash(null); setPausa((x) => (x === 'gol' ? null : x)); }, 1800 / Math.min(vel, 2));
      }
      if (e.tipo === 'intervalo') setPausa('intervalo');
      if (e.tipo === 'fim') setPausa('fim');
      setIdx((i) => i + 1);
    }, espera);
    return () => clearTimeout(t);
  }, [idx, pausa, vel, eventos]);

  const pular = () => {
    setPlacar(p.placar ?? [0, 0]);
    setLances(eventos.map((e, i) => ({ e, i })).filter(({ e }) => IMPORTANTES.has(e.tipo) && !(e.tipo === 'defesa' && (e.xg ?? 0) < 0.06)).map(({ e, i }) => ({ min: e.min, texto: narrar(jogo, e, i, nomeTime) ?? '', tipo: e.tipo, lado: e.lado })).filter((x) => x.texto).reverse());
    setIdx(eventos.length);
    setPausa('fim');
    setFlash(null);
  };

  // estatísticas até o momento
  const stats = useMemo(() => {
    const s = [{ chutes: 0, alvo: 0, esc: 0, faltas: 0, passes: 0 }, { chutes: 0, alvo: 0, esc: 0, faltas: 0, passes: 0 }];
    for (const e of eventos.slice(0, idx)) {
      const x = s[e.lado];
      if (['gol', 'defesa', 'fora', 'bloqueio'].includes(e.tipo)) { const lado = e.tipo === 'defesa' ? (1 - e.lado) as 0 | 1 : e.lado; s[lado].chutes++; if (e.tipo === 'gol' || e.tipo === 'defesa') s[lado].alvo++; }
      if (e.tipo === 'escanteio') x.esc++;
      if (e.tipo === 'falta') x.faltas++;
      if (e.tipo === 'passe') x.passes++;
    }
    return s;
  }, [eventos, idx]);
  const posse = Math.round((stats[0].passes / Math.max(1, stats[0].passes + stats[1].passes)) * 100);

  const placarOutro = (x: Partida): [number, number] => {
    const g = (x.gols ?? []).filter((gol) => gol.minuto <= minuto);
    return [g.filter((gol) => gol.clubeId === x.mandanteId).length, g.filter((gol) => gol.clubeId === x.visitanteId).length];
  };

  return (
    <div className="veu aovivo-veu">
      <div className="aovivo" role="dialog" aria-label="Partida ao vivo">
        <div className="aovivo-placar">
          <div className="time dir"><span>{m.nomeCurto}</span><Escudo clube={m} tamanho={46} /></div>
          <div className="centro">
            <div className={`gols lampadas num ${flash ? 'pulso' : ''}`}>{placar[0]} : {placar[1]}</div>
            <div className="relogio num">{pausa === 'fim' ? 'Encerrado' : pausa === 'intervalo' ? 'Intervalo' : `${minuto}'`}</div>
          </div>
          <div className="time"><Escudo clube={v} tamanho={46} /><span>{v.nomeCurto}</span></div>
        </div>
        {aviso && <p className="aviso" onClick={() => setAviso(null)} style={{ cursor: 'pointer' }}>{aviso}</p>}
        <div className="aovivo-corpo">
          <div>
            <div className="campinho" aria-hidden="true" style={{ ["--passo" as string]: `${Math.round(Math.min(1400, Math.max(160, passoRef.current * 0.95)))}ms` }}>
              <div className="meio" /><div className="circulo" /><div className="area-e" /><div className="area-d" />
              {atual && <Botoes jogo={jogo} p={p} e={atual} idx={idx} />}
              {atual && <div className={`bola lado${atual.lado}`} style={{ left: `${((atual.x + 0.5) / 12) * 100}%`, top: `${((atual.y + 0.5) / 8) * 100}%` }} />}
              {flash && <div className="flash-gol" style={{ background: (flash.lado === 0 ? m : v).cores[0] }}><span>GOOOL!</span><small>{flash.nome}</small></div>}
            </div>
            <div className="aovivo-stats">
              <span className="num">{posse}%</span><span>Posse</span><span className="num">{100 - posse}%</span>
              <span className="num">{stats[0].chutes}</span><span>Finalizações</span><span className="num">{stats[1].chutes}</span>
              <span className="num">{stats[0].alvo}</span><span>No alvo</span><span className="num">{stats[1].alvo}</span>
              <span className="num">{stats[0].esc}</span><span>Escanteios</span><span className="num">{stats[1].esc}</span>
              <span className="num">{stats[0].faltas}</span><span>Faltas</span><span className="num">{stats[1].faltas}</span>
            </div>
            {outros.length > 0 && (
              <div className="outros-jogos">
                <h3>Outros jogos</h3>
                {outros.map((x) => { const [a, b] = placarOutro(x); return (
                  <div key={x.id} className="outro"><span>{jogo.clube(x.mandanteId).nomeCurto}</span><span className="num">{a} : {b}</span><span>{jogo.clube(x.visitanteId).nomeCurto}</span></div>
                ); })}
              </div>
            )}
          </div>
          <div className="narracao" aria-live="polite">
            {lances.map((l, i) => (
              <div key={lances.length - i} className={`lance-vivo ev-${l.tipo} ${l.tipo === 'gol' ? (l.lado === meuLado ? 'meu' : 'deles') : ''}`}>
                <span className="min num">{l.tipo === 'intervalo' || l.tipo === 'fim' || l.tipo === 'inicio' ? '' : `${l.min}'`}</span><span>{l.texto}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="aovivo-controles">
          {pausa === 'intervalo' && <button className="btn primario" onClick={() => setPausa(null)}>Começar o segundo tempo</button>}
          {pausa === 'fim'
            ? <button className="btn primario grande-btn" onClick={aoFim}>Ver relatório da partida</button>
            : <>
                <span className="mudo">Velocidade</span>
                {[1, 2, 4, 8].map((x) => <button key={x} className={`chip ${vel === x ? 'ativo' : ''}`} onClick={() => setVel(x)}>{x}x</button>)}
                <button className="btn" onClick={pular}>Pular para o fim</button>
              </>}
        </div>
      </div>
    </div>
  );
}

/** Futebol de botão: os 22 em campo, acompanhando a bola (só visual, segue os eventos já simulados). */
function Botoes({ jogo, p, e, idx }: { jogo: Jogo; p: Partida; e: EventoPartida; idx: number }) {
  const times = useMemo(() => {
    const esc = p.escalacoes;
    if (!esc) return null;
    return ([0, 1] as const).map((lado) => {
      const clube = jogo.clube(lado === 0 ? p.mandanteId : p.visitanteId);
      const vagas = vagasDaTatica(clube.tatica);
      return { lado, clube, jogadores: esc[lado].map((id, i) => ({ id, vaga: vagas[i] ?? vagas[vagas.length - 1] })) };
    });
  }, [jogo, p]);
  if (!times) return null;
  const posse = e.lado;
  const lugar = (lado: 0 | 1, v: Vaga, id: string): [number, number] => {
    const ataca = lado === posse;
    const bx = lado === 0 ? e.x : 11 - e.x;
    const by = lado === 0 ? e.y : 7 - e.y;
    let x: number;
    if (v.pos === 'GOL') x = 0.3 + Math.max(0, bx - 5) * 0.15;
    else x = v.x + (bx - 5.5) * 0.45 + (ataca ? 0.9 : -0.4);
    let y = v.y + (by - 3.5) * 0.3;
    // pequena oscilação para dar vida, fixa por jogador e lance
    let h = 0;
    for (let k = 0; k < id.length; k++) h = (h * 31 + id.charCodeAt(k)) | 0;
    const osc = ((h ^ (idx * 2654435761)) >>> 0) / 0xffffffff - 0.5;
    if (v.pos !== 'GOL') { x += osc * 0.5; y += osc * 0.4; }
    x = Math.min(11, Math.max(0, x)); y = Math.min(7, Math.max(0, y));
    return lado === 0 ? [x, y] : [11 - x, 7 - y];
  };
  return (
    <>
      {times.map((tm) => tm.jogadores.map(({ id, vaga }) => {
        let [x, y] = lugar(tm.lado, vaga, id);
        const protagonista = id === e.jogadorId;
        if (protagonista) { x = e.x + (tm.lado === 0 ? -0.25 : 0.25); y = e.y + 0.15; }
        const cor = tm.clube.cores[0];
        const j = protagonista ? jogo.estado.jogadores[id] : null;
        return (
          <div key={id} className={`botao${protagonista ? ' ativo' : ''}${vaga.pos === 'GOL' ? ' goleiro' : ''}`}
            style={{ left: `${((x + 0.5) / 12) * 100}%`, top: `${((y + 0.5) / 8) * 100}%`, background: vaga.pos === 'GOL' ? '#2b2b2b' : cor, borderColor: tm.clube.cores[1] ?? '#000' }}>
            {j && <span className="botao-nome">{j.apelido}</span>}
          </div>
        );
      }))}
    </>
  );
}

export function ArbitroLinha({ jogo, p }: { jogo: Jogo; p: Partida }) {
  const a = jogo.arbitroDe(p);
  const estilo = a.rigor >= 1.12 ? 'rigoroso com cartões' : a.rigor <= 0.9 ? 'costuma deixar o jogo correr' : 'critério médio';
  return <p className="mudo arbitro" style={{ margin: '2px 0 0' }}>Árbitro: <strong>{a.nome}</strong>{a.uf ? ` (${a.uf})` : ''} · {estilo}</p>;
}

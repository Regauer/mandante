/** Notícias: o jornal do mundo do jogo de um lado, os negócios e as ofertas de outros clubes do outro. */
import { CabecalhoCena } from './ambiente';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { destinoMensagem } from '../aplicacao/conselhos';
import { dinheiro } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import type { Clube, Jogador } from '../nucleo/entidades/tipos';
import { formatarData } from '../nucleo/tempo/datas';
import { Correio, Lados } from './caixa';
import { Escudo, Segmentado } from './componentes';
import { FotoJogador } from './foto';
import type { PropsTela } from './telas';

type Tipo = 'transferencia' | 'rumor' | 'resultado' | 'lesao' | 'imprensa' | 'clube';
interface Noticia { id: string; dia: number; tipo: Tipo; titulo: string; texto: string; peso: number; jogador?: Jogador; clubes?: Clube[]; meu?: boolean }
const ROTULO: Record<Tipo, string> = { transferencia: 'Transferência', rumor: 'Rumor', resultado: 'Rodada', lesao: 'Departamento médico', imprensa: 'Imprensa', clube: 'Seu clube' };

export function NoticiasTela(props: PropsTela) {
  const { jogo, atualizar } = props;
  const negocios = [...jogo.estado.caixa].reverse().filter((m) => destinoMensagem(m) === 'negocio'), abertas = negocios.filter((m) => m.acao && !m.resolvida);
  const novos = negocios.filter((m) => !m.lida || (m.acao && !m.resolvida)).length;
  const [lado, setLado] = useState<'jornal' | 'negocios'>(abertas.length ? 'negocios' : 'jornal');
  useEffect(() => {
    const l = jogo.estado.caixa.filter((m) => !m.lida && destinoMensagem(m) === 'noticia');
    if (l.length) { l.forEach((m) => { m.lida = true; }); atualizar(); }
  }, [jogo, atualizar]);
  return (
    <>
      <Lados valor={lado} aoMudar={setLado} opcoes={[{ v: 'jornal', rotulo: 'Jornal', resumo: 'Rodada, rumores e imprensa', novos: 0 }, { v: 'negocios', rotulo: 'Negócios e ofertas', resumo: 'Propostas de outros clubes e suas transferências', novos }]} />
      {lado === 'jornal' ? <Jornal {...props} /> : <Correio {...props} msgs={[...abertas, ...negocios.filter((m) => !abertas.includes(m))]} vazio="Nenhuma oferta por enquanto. Quando um clube quiser alguém do seu time, a proposta chega aqui." />}
    </>
  );
}

function Jornal({ jogo, abrirJogador, abrirPartida }: PropsTela) {
  const [filtro, setFiltro] = useState<'todas' | Tipo>('todas');
  const meu = jogo.estado.gestor.clubeId;
  const hoje = jogo.estado.dia;

  const noticias = useMemo(() => {
    const l: Noticia[] = [];
    const e = jogo.estado;
    for (const t of (e.transferencias ?? []).slice(0, 80)) {
      const j = e.jogadores[t.jogadorId];
      const de = t.deId ? jogo.clube(t.deId) : null;
      const para = jogo.clube(t.paraId);
      const grande = t.valor >= 10e6 || t.geral >= 74;
      l.push({
        id: `t${t.dia}${t.jogadorId}`, dia: t.dia, tipo: 'transferencia', jogador: j, clubes: [de, para].filter(Boolean) as Clube[],
        meu: t.paraId === meu || t.deId === meu, peso: (grande ? 3 : 1) + (t.paraId === meu || t.deId === meu ? 5 : 0),
        titulo: de ? `${t.nome.split(' ').slice(-1)[0]} troca o ${de.nomeCurto} pelo ${para.nomeCurto}` : `${para.nomeCurto} contrata ${t.nome}, que estava livre`,
        texto: `${t.nome} (${t.posicao}, geral ${t.geral}) ${t.valor ? `custou ${dinheiro(t.valor)}` : 'chegou sem custo de transferência'}.`,
      });
    }
    for (const r of (e.rumores ?? []).filter((x) => hoje - x.dia <= 30)) {
      const j = e.jogadores[r.jogadorId];
      if (!j?.clubeId) continue;
      const interessado = jogo.clube(r.clubeId);
      l.push({
        id: `r${r.id}`, dia: r.dia, tipo: 'rumor', jogador: j, clubes: [jogo.clube(j.clubeId), interessado], meu: j.clubeId === meu || r.clubeId === meu, peso: 1,
        titulo: `${interessado.nomeCurto} estaria de olho em ${j.apelido}`, texto: `Segundo a imprensa, o ${interessado.nome} sondou o ${jogo.clube(j.clubeId).nomeCurto}. O negócio giraria em torno de ${dinheiro(r.preco)}.`,
      });
    }
    if (meu) {
      const liga = jogo.competicaoDoClube(meu);
      const jogadas = Object.values(e.partidas).filter((p) => p.competicaoId === liga.id && p.jogada);
      const ultimaRodada = Math.max(0, ...jogadas.map((p) => p.rodada));
      const rodada = jogadas.filter((p) => p.rodada === ultimaRodada);
      if (rodada.length) {
        const goleada = [...rodada].sort((a, b) => Math.abs(b.placar![0] - b.placar![1]) - Math.abs(a.placar![0] - a.placar![1]))[0];
        const m = jogo.clube(goleada.mandanteId), v = jogo.clube(goleada.visitanteId);
        l.push({
          id: `res${liga.id}${ultimaRodada}`, dia: Math.max(...rodada.map((p) => p.dia)), tipo: 'resultado', clubes: [m, v], peso: 2,
          titulo: `${liga.nomeCurto}, rodada ${ultimaRodada}: ${m.nomeCurto} ${goleada.placar![0]} x ${goleada.placar![1]} ${v.nomeCurto}`,
          texto: rodada.map((p) => `${jogo.clube(p.mandanteId).nomeCurto} ${p.placar![0]}–${p.placar![1]} ${jogo.clube(p.visitanteId).nomeCurto}`).join(' · '),
        });
      }
    }
    const clubesLiga = meu ? new Set(jogo.competicaoDoClube(meu).clubes) : new Set<string>();
    for (const j of Object.values(e.jogadores)) {
      if (j.lesaoDias < 14 || !j.clubeId || !clubesLiga.has(j.clubeId) || overall(j) < 70) continue;
      l.push({
        id: `l${j.id}`, dia: hoje - 1, tipo: 'lesao', jogador: j, clubes: [jogo.clube(j.clubeId)], meu: j.clubeId === meu, peso: 1,
        titulo: `${jogo.clube(j.clubeId).nomeCurto} perde ${j.apelido} por ${j.lesaoDias} dias`, texto: `${j.lesaoNome}. Previsão de volta em cerca de ${Math.ceil(j.lesaoDias / 7)} semana(s).`,
      });
    }
    for (const m of e.caixa.filter((x) => x.tipo === 'imprensa').slice(-40)) {
      l.push({ id: `i${m.id}`, dia: m.dia, tipo: 'imprensa', titulo: m.titulo, texto: m.texto.split('\n')[0], peso: 1 });
    }
    for (const m of e.caixa.filter((x) => x.tipo === 'sistema' && destinoMensagem(x) === 'noticia').slice(-30)) {
      l.push({ id: `c${m.id}`, dia: m.dia, tipo: 'clube', titulo: m.titulo, texto: m.texto.split('\n')[0], peso: 2, meu: true, clubes: meu ? [jogo.clube(meu)] : undefined });
    }
    return l.sort((a, b) => b.dia - a.dia || b.peso - a.peso);
  }, [jogo, meu, hoje]);

  const visiveis = filtro === 'todas' ? noticias : noticias.filter((n) => n.tipo === filtro);
  const [manchete, ...resto] = visiveis;

  const midia = (n: Noticia, tamanho: number): ReactNode => (
    n.jogador ? <FotoJogador jogo={jogo} j={n.jogador} tamanho={tamanho} /> : n.clubes?.length ? <span className="noticia-escudos">{n.clubes.map((c) => <Escudo key={c.id} clube={c} tamanho={Math.round(tamanho * 0.6)} />)}</span> : <span className="noticia-icone">📰</span>
  );
  const abrir = (n: Noticia) => {
    if (n.jogador) abrirJogador(n.jogador);
    else if (n.tipo === 'resultado' && meu) {
      const p = Object.values(jogo.estado.partidas).filter((x) => x.jogada && x.competicaoId === jogo.competicaoDoClube(meu).id).sort((a, b) => b.dia - a.dia)[0];
      if (p) abrirPartida(p);
    }
  };

  return (
    <>
      <CabecalhoCena lugar="imprensa" cores={jogo.clubeDoGestor()!.cores}>
        <div><h1>Notícias</h1><p className="lead" style={{ margin: 0 }}>O que movimenta o futebol: negócios, rumores, rodada e departamento médico.</p></div>
        <Segmentado opcoes={[{ v: 'todas', rotulo: 'Tudo' }, { v: 'clube', rotulo: 'Seu clube' }, { v: 'transferencia', rotulo: 'Transferências' }, { v: 'rumor', rotulo: 'Rumores' }, { v: 'resultado', rotulo: 'Rodada' }, { v: 'lesao', rotulo: 'Lesões' }, { v: 'imprensa', rotulo: 'Imprensa' }]} valor={filtro} aoMudar={setFiltro} />
      </CabecalhoCena>
      {!manchete ? <p className="vazio">Ainda não há notícias deste tipo. Elas aparecem conforme a temporada anda.</p> : (
        <>
          <article className={`manchete ${manchete.meu ? 'do-meu' : ''}`} onClick={() => abrir(manchete)}>
            <div className="manchete-midia">{midia(manchete, 120)}</div>
            <div>
              <span className={`selo-noticia ${manchete.tipo}`}>{ROTULO[manchete.tipo]}</span>
              <h2>{manchete.titulo}</h2>
              <p>{manchete.texto}</p>
              <span className="mudo">{formatarData(manchete.dia)}</span>
            </div>
          </article>
          <div className="grade-noticias">
            {resto.slice(0, 60).map((n) => (
              <article key={n.id} className={`noticia ${n.meu ? 'do-meu' : ''}`} onClick={() => abrir(n)}>
                <div className="noticia-midia">{midia(n, 64)}</div>
                <div>
                  <span className={`selo-noticia ${n.tipo}`}>{ROTULO[n.tipo]}</span>
                  <h3>{n.titulo}</h3>
                  <p>{n.texto}</p>
                  <span className="mudo">{formatarData(n.dia)}</span>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </>
  );
}

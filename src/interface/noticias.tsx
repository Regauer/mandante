/** O jornal da central: uma manchete e o resto em linhas curtas, separado por dia. */
import { useMemo, useState, type ReactNode } from 'react';
import { destinoMensagem } from '../aplicacao/conselhos';
import { dinheiro } from '../aplicacao/jogo';
import { overall } from '../nucleo/entidades/overall';
import type { Clube, Jogador } from '../nucleo/entidades/tipos';
import { formatarData, formatarDataCurta } from '../nucleo/tempo/datas';
import { Escudo, Segmentado } from './componentes';
import { FotoJogador } from './foto';
import { Icone } from './icones';
import { grupoDoDia } from './caixa';
import type { PropsTela } from './telas';

type Tipo = 'transferencia' | 'rumor' | 'resultado' | 'lesao' | 'imprensa' | 'clube';

interface Noticia {
  id: string;
  dia: number;
  tipo: Tipo;
  titulo: string;
  texto: string;
  peso: number;
  jogador?: Jogador;
  clubes?: Clube[];
  meu?: boolean;
}

/** Quatro cadernos em vez de um filtro por tipo. */
const CADERNOS: { v: string; rotulo: string; serve: (n: Noticia) => boolean }[] = [
  { v: 'tudo', rotulo: 'Tudo', serve: (n) => n.tipo !== 'transferencia' || n.peso > 1 },
  { v: 'meu', rotulo: 'Seu clube', serve: (n) => !!n.meu },
  {
    v: 'mercado',
    rotulo: 'Mercado',
    serve: (n) => n.tipo === 'transferencia' || n.tipo === 'rumor',
  },
  {
    v: 'campeonato',
    rotulo: 'Campeonato',
    serve: (n) => ['resultado', 'lesao', 'imprensa'].includes(n.tipo),
  },
];
const POR_VEZ = 16;

const ROTULO: Record<Tipo, string> = {
  transferencia: 'Transferência',
  rumor: 'Rumor',
  resultado: 'Rodada',
  lesao: 'Departamento médico',
  imprensa: 'Imprensa',
  clube: 'Seu clube',
};

export function Jornal({ jogo, abrirJogador, abrirPartida }: PropsTela) {
  const [filtro, setFiltro] = useState('tudo');
  const [quantas, setQuantas] = useState(POR_VEZ);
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
        id: `t${t.dia}${t.jogadorId}`,
        dia: t.dia,
        tipo: 'transferencia',
        jogador: j,
        clubes: [de, para].filter(Boolean) as Clube[],
        meu: t.paraId === meu || t.deId === meu,
        peso: (grande ? 3 : 1) + (t.paraId === meu || t.deId === meu ? 5 : 0),
        titulo: de
          ? `${t.nome.split(' ').slice(-1)[0]} troca o ${de.nomeCurto} pelo ${para.nomeCurto}`
          : `${para.nomeCurto} contrata ${t.nome}, que estava livre`,
        texto: `${t.nome} (${t.posicao}, geral ${t.geral}) ${
          t.valor ? `custou ${dinheiro(t.valor)}` : 'chegou sem custo de transferência'
        }.`,
      });
    }
    for (const r of (e.rumores ?? []).filter((x) => hoje - x.dia <= 30)) {
      const j = e.jogadores[r.jogadorId];
      if (!j?.clubeId) continue;
      const interessado = jogo.clube(r.clubeId);
      l.push({
        id: `r${r.id}`,
        dia: r.dia,
        tipo: 'rumor',
        jogador: j,
        clubes: [jogo.clube(j.clubeId), interessado],
        meu: j.clubeId === meu || r.clubeId === meu,
        peso: 1,
        titulo: `${interessado.nomeCurto} estaria de olho em ${j.apelido}`,
        texto: `Segundo a imprensa, o ${interessado.nome} sondou o ${jogo.clube(j.clubeId).nomeCurto}. O negócio giraria em torno de ${dinheiro(
          r.preco,
        )}.`,
      });
    }
    if (meu) {
      const liga = jogo.competicaoDoClube(meu);
      const jogadas = Object.values(e.partidas).filter(
        (p) => p.competicaoId === liga.id && p.jogada,
      );
      const ultimaRodada = Math.max(0, ...jogadas.map((p) => p.rodada));
      const rodada = jogadas.filter((p) => p.rodada === ultimaRodada);
      if (rodada.length) {
        const goleada = [...rodada].sort(
          (a, b) => Math.abs(b.placar![0] - b.placar![1]) - Math.abs(a.placar![0] - a.placar![1]),
        )[0];
        const m = jogo.clube(goleada.mandanteId);
        const v = jogo.clube(goleada.visitanteId);
        l.push({
          id: `res${liga.id}${ultimaRodada}`,
          dia: Math.max(...rodada.map((p) => p.dia)),
          tipo: 'resultado',
          clubes: [m, v],
          peso: 2,
          titulo: `${liga.nomeCurto}, rodada ${ultimaRodada}: ${m.nomeCurto} ${goleada.placar![0]} x ${goleada.placar![1]} ${v.nomeCurto}`,
          texto: rodada
            .map(
              (p) =>
                `${jogo.clube(p.mandanteId).nomeCurto} ${p.placar![0]}–${p.placar![1]} ${
                  jogo.clube(p.visitanteId).nomeCurto
                }`,
            )
            .join(' · '),
        });
      }
    }
    const clubesLiga = meu ? new Set(jogo.competicaoDoClube(meu).clubes) : new Set<string>();
    for (const j of Object.values(e.jogadores)) {
      if (j.lesaoDias < 14 || !j.clubeId || !clubesLiga.has(j.clubeId) || overall(j) < 70) continue;
      l.push({
        id: `l${j.id}`,
        dia: hoje - 1,
        tipo: 'lesao',
        jogador: j,
        clubes: [jogo.clube(j.clubeId)],
        meu: j.clubeId === meu,
        peso: 1,
        titulo: `${jogo.clube(j.clubeId).nomeCurto} perde ${j.apelido} por ${j.lesaoDias} dias`,
        texto: `${j.lesaoNome}. Previsão de volta em cerca de ${Math.ceil(j.lesaoDias / 7)} semana(s).`,
      });
    }
    for (const m of e.caixa.filter((x) => x.tipo === 'imprensa').slice(-40)) {
      l.push({
        id: `i${m.id}`,
        dia: m.dia,
        tipo: 'imprensa',
        titulo: m.titulo,
        texto: m.texto.split('\n')[0],
        peso: 1,
      });
    }
    for (const m of e.caixa
      .filter((x) => x.tipo === 'sistema' && destinoMensagem(x) === 'noticia')
      .slice(-30)) {
      l.push({
        id: `c${m.id}`,
        dia: m.dia,
        tipo: 'clube',
        titulo: m.titulo,
        texto: m.texto.split('\n')[0],
        peso: 2,
        meu: true,
        clubes: meu ? [jogo.clube(meu)] : undefined,
      });
    }
    // o rumor que a imprensa já contou não aparece duas vezes
    const contados = l.filter((n) => n.tipo === 'imprensa');
    const repetida = (n: Noticia) =>
      n.tipo === 'rumor' &&
      !!n.jogador &&
      contados.some((c) => Math.abs(c.dia - n.dia) <= 1 && c.titulo.includes(n.jogador!.apelido));
    return l.filter((n) => !repetida(n)).sort((a, b) => b.dia - a.dia || b.peso - a.peso);
  }, [jogo, meu, hoje]);

  const visiveis = noticias.filter(CADERNOS.find((c) => c.v === filtro)!.serve);

  // manchete: o mais importante dos últimos dez dias, com preferência para o seu clube
  const manchete = [...visiveis]
    .filter((n) => n.dia >= (visiveis[0]?.dia ?? 0) - 10)
    .sort((a, b) => b.peso - a.peso || b.dia - a.dia)[0];
  const resto = visiveis.filter((n) => n !== manchete);

  const midia = (n: Noticia, tamanho: number): ReactNode =>
    n.jogador ? (
      <FotoJogador jogo={jogo} j={n.jogador} tamanho={tamanho} />
    ) : n.clubes?.length ? (
      <span className="noticia-escudos">
        {n.clubes.map((c) => (
          <Escudo key={c.id} clube={c} tamanho={Math.round(tamanho * 0.6)} />
        ))}
      </span>
    ) : (
      <span className="noticia-icone" style={{ width: tamanho, height: tamanho }}>
        <Icone nome="noticias" tamanho={Math.round(tamanho * 0.45)} />
      </span>
    );

  const abrir = (n: Noticia) => {
    if (n.jogador) {
      abrirJogador(n.jogador);
    } else if (n.tipo === 'resultado' && meu) {
      const p = Object.values(jogo.estado.partidas)
        .filter((x) => x.jogada && x.competicaoId === jogo.competicaoDoClube(meu).id)
        .sort((a, b) => b.dia - a.dia)[0];
      if (p) abrirPartida(p);
    }
  };

  const vistas = resto.slice(0, quantas);
  const grupos = [...new Set(vistas.map((n) => grupoDoDia(n.dia, hoje)))];

  return (
    <>
      <header className="jornal-topo">
        <h2>Jornal</h2>
        <Segmentado
          opcoes={CADERNOS.map((c) => ({ v: c.v, rotulo: c.rotulo }))}
          valor={filtro}
          aoMudar={(v) => {
            setFiltro(v);
            setQuantas(POR_VEZ);
          }}
        />
      </header>
      {!manchete ? (
        <p className="cx-vazio">
          Ainda não há notícias aqui. Elas aparecem conforme a temporada anda.
        </p>
      ) : (
        <>
          <button className="jornal-manchete" onClick={() => abrir(manchete)}>
            {midia(manchete, 132)}
            <span>
              <small>
                {ROTULO[manchete.tipo]}, {formatarData(manchete.dia)}
              </small>
              <strong>{manchete.titulo}</strong>
              <span>{manchete.texto}</span>
            </span>
          </button>
          {grupos.map((g) => (
            <section key={g} className="jornal-dia">
              <h3>{g}</h3>
              <div>
                {vistas
                  .filter((n) => grupoDoDia(n.dia, hoje) === g)
                  .map((n) => (
                    <button key={n.id} className={n.meu ? 'do-meu' : ''} onClick={() => abrir(n)}>
                      {midia(n, 46)}
                      <span>
                        <strong>{n.titulo}</strong>
                        <small>
                          {ROTULO[n.tipo]}, {formatarDataCurta(n.dia)}
                        </small>
                      </span>
                    </button>
                  ))}
              </div>
            </section>
          ))}
          {resto.length > quantas && (
            <button className="btn" onClick={() => setQuantas((q) => q + POR_VEZ)}>
              Mostrar mais notícias
            </button>
          )}
        </>
      )}
    </>
  );
}

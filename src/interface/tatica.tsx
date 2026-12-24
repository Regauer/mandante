/** Montar o time: campo, banco e reservas na mesma vista, tudo arrastável. Clicar mostra o jogador; as táticas ficam ao lado. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { derivarSemente } from '../nucleo/aleatoriedade/rng';
import { faixaNota } from '../nucleo/entidades/categorias';
import { overall } from '../nucleo/entidades/overall';
import type { Jogador, Tatica } from '../nucleo/entidades/tipos';
import { disponivel, escalar, valorNaVaga } from '../nucleo/tatica/escalacao';
import { leituraDoEncaixe } from '../nucleo/tatica/efeitos';
import { capitaoNatural } from '../nucleo/tatica/especialistas';
import {
  desenhoDaTatica,
  LISTA_FORMACOES,
  NOMES_TATICA,
  posicaoPorLugar,
  vagasDaTatica,
  type Vaga,
} from '../nucleo/tatica/formacoes';

import {
  colocarNaVaga,
  encaixe,
  escalarPara,
  mesmaTatica,
  OBJETIVOS,
  setores,
  sugestaoContra,
  TATICAS_PRONTAS,
  trocarNoBanco,
  usarPronta,
  type TaticaPronta,
} from '../nucleo/tatica/montagem';
import { notaMedia } from './cartao-jogador';
import { Escudo, Segmentado } from './componentes';
import { Especialistas } from './especialistas';
import { FotoJogador } from './foto';
import { MedidorTatica, TrocaTatica } from './medidor-tatica';
import { temOrdem } from '../nucleo/tatica/ordens';
import { OrdensJogador } from './ordens-jogador';
import { PainelJogador, situacao } from './painel-jogador';
import { usePuxar } from './puxar';
import { toque } from './sons';
import type { PropsTela } from './telas';

// conversão entre a grade do motor (x 0–11, y 0–7) e a porcentagem do campo desenhado (gol embaixo)
const paraTela = (v: { x: number; y: number }) => ({
  left: ((7 - v.y) / 7) * 84 + 8,
  top: 90.5 - (v.x / 10) * 85,
});
const daTela = (left: number, top: number) => ({
  y: 7 - ((left - 8) / 84) * 7,
  x: ((90.5 - top) / 85) * 10,
});
const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const SETOR = {
  todos: () => true,
  defesa: (j: Jogador) => ['GOL', 'ZAG', 'LD', 'LE'].includes(j.posicao),
  meio: (j: Jogador) => ['VOL', 'MC', 'MEI'].includes(j.posicao),
  ataque: (j: Jogador) => ['PD', 'PE', 'ATA'].includes(j.posicao),
};
type Mostra = 'geral' | 'condicao' | 'moral' | 'media';

interface Puxado {
  j: Jogador;
  vaga: number | null;
}

/** Campo em miniatura com o desenho da tática. */
function Desenho({ vagas }: { vagas: Vaga[] }) {
  return (
    <svg className="mini-campo" viewBox="0 0 70 92" aria-hidden="true">
      <rect x="1" y="1" width="68" height="90" rx="5" />
      <path d="M1 46H69M22 1v11h26V1M22 91V80h26v11" />
      <circle className="meio" cx="35" cy="46" r="9" />
      {vagas.map((v, i) => (
        <circle
          key={i}
          className="p"
          cx={((7 - v.y) / 7) * 58 + 6}
          cy={86 - (v.x / 11) * 78}
          r="4"
        />
      ))}
    </svg>
  );
}

export function TaticaTela({ jogo, atualizar, abrirJogador }: PropsTela) {
  const clube = jogo.clubeDoGestor()!;
  const t = clube.tatica;
  const elenco = jogo.elenco(clube.id);
  const esc = escalar(elenco, t, 9, jogo.pesoDaComissao());
  const vagas = vagasDaTatica(t);
  const titular = new Map(esc.titulares.map((x) => [x.vaga, x.jogador]));

  const [foco, setFoco] = useState<string | null>(null);
  const [aba, setAba] = useState<'prontas' | 'ajustes' | 'bola'>('prontas');
  const [mostra, setMostra] = useState<Mostra>('geral');
  const [setor, setSetor] = useState<keyof typeof SETOR>('todos');
  const [nome, setNome] = useState('');

  /** Aba dos reservas: baixa mostra só a alça, o ponteiro a levanta um pouco e o clique abre até metade do campo. */
  const [aberta, setAberta] = useState(false);
  const abaRef = useRef<HTMLDivElement>(null);

  const [passado, setPassado] = useState<Tatica[]>([]);
  const campo = useRef<HTMLDivElement>(null);

  const mudar = (parcial: Partial<Tatica>) => {
    setPassado((p) => [...p.slice(-19), t]);
    jogo.definirTatica({ ...t, ...parcial });
    atualizar();
  };

  const desfazer = () => {
    const ant = passado.at(-1);
    if (!ant) return;
    setPassado((p) => p.slice(0, -1));
    jogo.definirTatica(ant);
    atualizar();
  };

  const atual = () => vagas.map((_, i) => titular.get(i)?.id ?? null);
  const banco = esc.banco.map((j) => j.id);
  const vagaDe = (id: string) => esc.titulares.find((x) => x.jogador.id === id)?.vaga ?? null;

  /** Entra no time. Quem sai ocupa no banco o lugar de quem entrou. */
  const colocar = (vaga: number, j: Jogador) => {
    const sai = titular.get(vaga),
      eraTitular = vagaDe(j.id) !== null;
    if (sai?.id === j.id) return;
    mudar({
      escalacao: colocarNaVaga(atual(), vaga, j.id),
      ...(!eraTitular && sai && banco.includes(j.id)
        ? { banco: trocarNoBanco(banco, sai.id, j.id) }
        : {}),
    });
  };

  const vagaSob = (p: { x: number; y: number }, raio: number, menos: number | null) => {
    const r = campo.current?.getBoundingClientRect();
    if (!r || p.x < r.left - 12 || p.x > r.right + 12 || p.y < r.top - 12 || p.y > r.bottom + 12)
      return -1;
    const l = vagas
      .map((v, i) => {
        const q = paraTela(v);
        return {
          i,
          d: Math.hypot(
            r.left + (q.left / 100) * r.width - p.x,
            r.top + (q.top / 100) * r.height - p.y,
          ),
        };
      })
      .filter((x) => x.i !== menos)
      .sort((a, b) => a.d - b.d)[0];
    return l && l.d < raio ? l.i : -1;
  };

  const lugarSob = (p: { x: number; y: number }) => {
    const r = campo.current?.getBoundingClientRect();
    if (!r || p.x < r.left || p.x > r.right || p.y < r.top || p.y > r.bottom) return null;
    const q = daTela(((p.x - r.left) / r.width) * 100, ((p.y - r.top) / r.height) * 100);
    return { x: limitar(q.x, 1.4, 10), y: limitar(q.y, 0.2, 6.8) };
  };

  const reservaSob = (p: { x: number; y: number }) => {
    const id = (
      document.elementFromPoint(p.x, p.y)?.closest('[data-reserva]') as HTMLElement | null
    )?.dataset.reserva;
    return id ? (elenco.find((j) => j.id === id) ?? null) : null;
  };

  const alvoDe = (item: Puxado, p: { x: number; y: number }) =>
    item.vaga === null ? vagaSob(p, 78, null) : vagaSob(p, 38, item.vaga);

  const { puxando, comecar, foiArrasto } = usePuxar<Puxado>((item, p) => {
    toque('soltar');
    const r = reservaSob(p);
    if (r) {
      if (r.id === item.j.id) return;
      if (item.vaga !== null) {
        if (disponivel(r)) colocar(item.vaga, r);
      } else if (disponivel(r)) mudar({ banco: trocarNoBanco(banco, item.j.id, r.id) });
      return;
    }
    const v = alvoDe(item, p);
    if (v >= 0) {
      colocar(v, item.j);
      return;
    }
    const q = lugarSob(p);
    if (item.vaga === null || !q || vagas[item.vaga].pos === 'GOL') return;
    mudar({
      posicoes: vagas.map((x, i) =>
        i === item.vaga ? { pos: posicaoPorLugar(q.x, q.y), ...q } : { ...x },
      ),
      escalacao: atual(),
    });
  });

  // reserva puxado: a aba desce e libera o campo. Titular levado até ela: a aba sobe para receber a troca
  const levando = !!puxando;
  const doBanco = puxando?.item.vaga === null;
  const sobreAba =
    !!puxando &&
    !doBanco &&
    !!abaRef.current &&
    puxando.y > abaRef.current.getBoundingClientRect().top;

  useEffect(() => {
    if (levando) setAberta(!doBanco && sobreAba);
  }, [levando, doBanco, sobreAba]);

  useEffect(() => {
    if (!aberta || levando) return;
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberta(false);
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, [aberta, levando]);

  const alvo = puxando ? alvoDe(puxando.item, puxando) : -1;
  const livre =
    puxando && puxando.item.vaga !== null && alvo < 0 && vagas[puxando.item.vaga].pos !== 'GOL'
      ? lugarSob(puxando)
      : null;
  const reservaAlvo = puxando ? reservaSob(puxando) : null;

  const capitaoId = esc.titulares.some((x) => x.jogador.id === t.capitao)
    ? t.capitao
    : capitaoNatural(esc.titulares)?.jogador.id;

  const focado = foco ? (elenco.find((j) => j.id === foco) ?? null) : null;
  const vagaFoco = focado ? vagaDe(focado.id) : null;
  const posFoco = vagaFoco !== null ? vagas[vagaFoco].pos : null;

  const forca = setores(esc.titulares, vagas);
  const salvas = jogo.estado.gestor.taticasSalvas ?? [];

  const candidatos =
    vagaFoco !== null
      ? elenco
          .filter((j) => disponivel(j) && vagaDe(j.id) === null)
          .sort((a, b) => valorNaVaga(b, posFoco!) - valorNaVaga(a, posFoco!))
          .slice(0, 5)
      : [];

  const melhorVaga =
    focado && vagaFoco === null && disponivel(focado)
      ? vagas
          .map((v, i) => ({
            i,
            ganho:
              valorNaVaga(focado, v.pos) -
              (titular.get(i) ? valorNaVaga(titular.get(i)!, v.pos) : 0),
            v: valorNaVaga(focado, v.pos),
          }))
          .filter((x) => (vagas[x.i].pos === 'GOL') === (focado.posicao === 'GOL'))
          .sort((a, b) => b.ganho - a.ganho)[0]
      : null;

  const valorDe = (j: Jogador, pos = j.posicao): { texto: string; faixa: string } => {
    if (mostra === 'condicao' || mostra === 'moral') {
      const v = Math.round(j[mostra]);
      return {
        texto: `${v}`,
        faixa: v >= 88 ? 'n5' : v >= 75 ? 'n4' : v >= 62 ? 'n3' : v >= 48 ? 'n2' : 'n1',
      };
    }
    if (mostra === 'media') {
      const m = notaMedia(j);
      return {
        texto: m ? m.toFixed(1).replace('.', ',') : '–',
        faixa: !m ? 'n3' : m >= 7.3 ? 'n5' : m >= 6.8 ? 'n4' : m >= 6.3 ? 'n3' : 'n2',
      };
    }
    const o = overall(j, pos);
    return { texto: `${o}`, faixa: faixaNota(o) };
  };

  const reservas = elenco.filter((j) => vagaDe(j.id) === null && SETOR[setor](j));
  const nota = (j: Jogador) => (posFoco ? valorNaVaga(j, posFoco) : overall(j));

  const grupos: [string, Jogador[]][] = [
    ['Banco', esc.banco.filter((j) => reservas.includes(j))],
    [
      'Fora da lista',
      reservas
        .filter((j) => !esc.banco.includes(j))
        .sort((a, b) => Number(disponivel(b)) - Number(disponivel(a)) || nota(b) - nota(a)),
    ],
  ];

  const Ficha = ({ j }: { j: Jogador }) => {
    const sit = situacao(j),
      v = valorDe(j, posFoco ?? j.posicao);
    return (
      <button
        key={j.id}
        data-reserva={j.id}
        className={`mr${sit ? ' fora' : ''}${puxando?.item.j.id === j.id ? ' saindo' : ''}${
          foco === j.id ? ' foco' : ''
        }${reservaAlvo?.id === j.id && puxando?.item.j.id !== j.id && !sit ? ' alvo' : ''}`}
        onPointerDown={(e) => {
          if (!sit) comecar({ j, vaga: null }, e);
        }}
        onClick={() => {
          if (!foiArrasto()) setFoco(foco === j.id ? null : j.id);
        }}
        onDoubleClick={() => abrirJogador(j)}
      >
        <span className="mr-foto">
          <FotoJogador jogo={jogo} j={j} tamanho={62} />
          <b className={`disco-nota ${v.faixa}`}>{v.texto}</b>
          <i className="disco-pos">{j.posicao}</i>
        </span>
        <strong>{j.apelido}</strong>
        {sit ? (
          <small className="neg">{sit}</small>
        ) : (
          <i className="folego-mini">
            <b
              style={{ width: `${j.condicao}%` }}
              className={j.condicao < 60 ? 'ruim' : j.condicao < 78 ? 'medio' : ''}
            />
          </i>
        )}
      </button>
    );
  };

  const prox = jogo.proximaPartida(clube.id);
  const advId = prox ? (prox.mandanteId === clube.id ? prox.visitanteId : prox.mandanteId) : null;

  // eslint-disable-line react-hooks/exhaustive-deps
  const rival = useMemo(() => {
    if (!prox || !advId) return null;
    const adv = jogo.clube(advId);
    const dele = jogo.tecnico.plano(advId, prox)?.tatica ?? adv.tatica;
    const d = jogo.forcaElenco(clube.id) - jogo.forcaElenco(advId);
    return {
      clube: adv,
      tatica: dele,
      leitura: [
        ...leituraDoEncaixe(t, dele),
        ...leituraDoEncaixe(dele, t)
          .filter((l) => !l.bom)
          .map(() => ({
            bom: true,
            texto: 'seu jeito de defender atrapalha o ataque deles',
          })),
        ...leituraDoEncaixe(dele, t)
          .filter((l) => l.bom)
          .map(() => ({
            bom: false,
            texto: 'seu jeito de defender dá ao ataque deles o que ele quer',
          })),
      ],
      sugestao: sugestaoContra(
        dele,
        d,
        elenco,
        t,
        jogo.estado.modo.sugestaoTatica ?? (jogo.estado.modo.id === 'casual' ? 'melhor' : 'boa'),
        (derivarSemente(jogo.estado.semente, 'sugestao', advId, prox.dia) >>> 0) / 4294967296,
      ),
    };
  }, [prox, advId, t]);
  const saldo = rival ? rival.leitura.reduce((n, l) => n + (l.bom ? 1 : -1), 0) : 0;

  /** Quadro ao lado com os detalhes do que foi clicado: a lista fica só com o essencial. */
  const [ver, setVer] = useState<{ id: string; top: number } | null>(null);
  const caixa = useRef<HTMLDivElement>(null);

  const abrir = (id: string, el: HTMLElement) =>
    setVer((v) =>
      v?.id === id
        ? null
        : { id, top: el.getBoundingClientRect().top - caixa.current!.getBoundingClientRect().top },
    );

  const Cartao = ({
    id,
    nome: n,
    vagas: v,
    emUso,
    rotulo,
    dica,
  }: {
    id: string;
    nome: string;
    vagas: Vaga[];
    emUso: boolean;
    rotulo?: string;
    dica?: string;
  }) => (
    <button
      title={dica}
      aria-label={rotulo ? `${n}, ${rotulo}` : n}
      className={`${emUso ? 'em-uso' : ''}${ver?.id === id ? ' aberta' : ''}`}
      aria-expanded={ver?.id === id}
      onClick={(e) => abrir(id, e.currentTarget)}
    >
      <Desenho vagas={v} />
      <strong>{rotulo ?? n}</strong>
    </button>
  );

  const minha = ver?.id.startsWith('minha:')
    ? salvas.find((x) => `minha:${x.nome}` === ver.id)
    : undefined;
  const pronta = ver ? TATICAS_PRONTAS.find((p) => p.id === ver.id) : undefined;
  const vista = minha
    ? usarPronta(t, minha.tatica as never)
    : pronta
      ? usarPronta(t, pronta)
      : null;
  const pegou = puxando?.item.j.id;
  useEffect(() => {
    if (pegou) toque('pegar');
  }, [pegou]);

  const usar = (p: Omit<TaticaPronta, 'id' | 'nome' | 'desenho' | 'descricao'>) => {
    toque('aplicar');
    mudar(usarPronta(t, p));
  };

  return (
    <div className="montagem" ref={caixa}>
      <div className="mt-esq">
        <div className="mt-barra">
          <div className="mt-forca">
            <strong>
              {TATICAS_PRONTAS.find((p) => mesmaTatica(t, p))?.desenho ??
                (t.posicoes ? desenhoDaTatica(vagas) : t.formacao)}
            </strong>
            {(
              [
                ['Geral', forca.geral],
                ['Ataque', forca.ataque],
                ['Meio', forca.meio],
                ['Defesa', forca.defesa],
              ] as const
            ).map(([r, v]) => (
              <span key={r} title={`${r} do time`}>
                <small className="longo">{r}</small>
                <small className="curto">{r.slice(0, 3)}</small>
                <b className={`nota ${faixaNota(v)}`}>{v || '–'}</b>
              </span>
            ))}
          </div>
          <div className="mt-acoes">
            <details
              className="mt-menu"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('.mt-lista button')) {
                  (e.currentTarget as HTMLDetailsElement).open = false;
                }
              }}
            >
              <summary className="btn">Escalar</summary>
              <div className="mt-lista">
                {OBJETIVOS.map((o) => (
                  <button
                    key={o.id}
                    onClick={() =>
                      mudar({
                        escalacao: escalarPara(
                          elenco,
                          t,
                          o.id,
                          (j) => jogo.idade(j),
                          jogo.pesoDaComissao(),
                        ),
                      })
                    }
                  >
                    <strong>{o.nome}</strong>
                    <small>{o.dica}</small>
                  </button>
                ))}
                <button onClick={() => mudar({ escalacao: null, banco: null })}>
                  <strong>Sempre automático</strong>
                  <small>A comissão escala a cada jogo{t.escalacao ? '' : ' (ligado agora)'}</small>
                </button>
                {t.posicoes && (
                  <button onClick={() => mudar({ posicoes: null })}>
                    <strong>Alinhar o desenho</strong>
                    <small>Volta ao {t.formacao} original, com os mesmos jogadores</small>
                  </button>
                )}
              </div>
            </details>
            <button
              className="btn"
              onClick={desfazer}
              disabled={!passado.length}
              title="Desfazer a última mudança"
            >
              Desfazer
            </button>
          </div>
        </div>
        <div
          ref={campo}
          className={`campo-tatico${puxando ? ' arrastando' : ''}`}
          aria-label="Campo com a escalação"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setAberta(false);
          }}
        >
          <div className="area cima" />
          <div className="area baixo" />
          {livre && (
            <span
              className="mt-fantasma"
              style={{ left: `${paraTela(livre).left}%`, top: `${paraTela(livre).top}%` }}
            >
              {posicaoPorLugar(livre.x, livre.y)}
            </span>
          )}
          {vagas.map((v, i) => {
            const j = titular.get(i);
            const q = paraTela(v);
            const n = j ? valorDe(j, v.pos) : null;
            return (
              <button
                key={i}
                className={`peca${foco && j?.id === foco ? ' selecionada' : ''}${
                  puxando?.item.vaga === i ? ' saindo' : ''
                }${alvo === i ? ' alvo' : ''}`}
                style={{ left: `${q.left}%`, top: `${q.top}%` }}
                onPointerDown={(e) => {
                  if (j) comecar({ j, vaga: i }, e);
                }}
                onClick={() => {
                  if (!foiArrasto() && j) setFoco(foco === j.id ? null : j.id);
                }}
                onDoubleClick={() => j && abrirJogador(j)}
                aria-label={`${v.pos}${j ? `, ${j.nome}` : ', vaga vazia'}`}
              >
                <span
                  className={`disco${j ? ' com-foto' : ''}`}
                  style={{
                    background: clube.cores[0],
                    color: clube.cores[0] === '#ffffff' ? '#111' : '#fff',
                    borderColor: clube.cores[1] ?? '#000',
                  }}
                >
                  {j ? <FotoJogador jogo={jogo} j={j} tamanho={60} /> : v.pos}
                  {j && <span className="disco-pos">{v.pos}</span>}
                  {j && j.id === capitaoId && (
                    <span className="disco-capitao" title="Capitão">
                      C
                    </span>
                  )}
                  {j && temOrdem(t.ordens?.[j.id]) && (
                    <span className="disco-ordem" title="Tem ordens suas" />
                  )}
                  {n && <span className={`disco-nota ${n.faixa}`}>{n.texto}</span>}
                </span>
                <span className="nome">{j ? j.apelido : 'vazio'}</span>
              </button>
            );
          })}
        </div>
        <div
          ref={abaRef}
          className={`mt-reservas${aberta ? ' aberta' : ''}${levando ? ' levando' : ''}`}
        >
          <button
            className="mt-alca"
            aria-expanded={aberta}
            aria-controls="mt-reservas-lista"
            onClick={() => setAberta(!aberta)}
          >
            <i aria-hidden="true" />
            <strong>Reservas</strong>
            <span className="mt-alca-fotos" aria-hidden="true">
              {esc.banco.slice(0, 12).map((j) => (
                <FotoJogador key={j.id} jogo={jogo} j={j} tamanho={32} />
              ))}
            </span>
            <small>{aberta ? 'Fechar' : `Ver os ${elenco.length - esc.titulares.length}`}</small>
          </button>
          <div className="mt-corpo" id="mt-reservas-lista" inert={!aberta}>
            <div className="mt-filtros">
              <Segmentado
                opcoes={[
                  { v: 'todos', rotulo: 'Todos' },
                  { v: 'defesa', rotulo: 'Defesa' },
                  { v: 'meio', rotulo: 'Meio' },
                  { v: 'ataque', rotulo: 'Ataque' },
                ]}
                valor={setor}
                aoMudar={setSetor}
              />
              <label>
                Mostrar{' '}
                <select value={mostra} onChange={(e) => setMostra(e.target.value as Mostra)}>
                  <option value="geral">Geral{posFoco ? ` de ${posFoco}` : ''}</option>
                  <option value="condicao">Fôlego</option>
                  <option value="moral">Moral</option>
                  <option value="media">Nota média</option>
                </select>
              </label>
            </div>
            {grupos.map(
              ([r, l]) =>
                l.length > 0 && (
                  <div key={r}>
                    <h3>{r}</h3>
                    <div className="mt-fichas">{l.map((j) => Ficha({ j }))}</div>
                  </div>
                ),
            )}
          </div>
        </div>
      </div>
      <aside className="mt-dir">
        {focado ? (
          <PainelJogador
            jogo={jogo}
            j={focado}
            aoFechar={() => setFoco(null)}
            aoFicha={() => abrirJogador(focado)}
          >
            {vagaFoco !== null && (
              <>
                <details className="mt-ordens" open={temOrdem(t.ordens?.[focado.id])}>
                  <summary>
                    Ordens para ele{temOrdem(t.ordens?.[focado.id]) && <small>em uso</small>}
                  </summary>
                  <OrdensJogador
                    j={focado}
                    pos={posFoco!}
                    ordem={t.ordens?.[focado.id]}
                    aoMudar={(o) =>
                      mudar({
                        ordens: { ...t.ordens, [focado.id]: { ...t.ordens?.[focado.id], ...o } },
                      })
                    }
                  />
                </details>
                {posFoco !== 'GOL' && capitaoId !== focado.id && (
                  <button className="btn" onClick={() => mudar({ capitao: focado.id })}>
                    Dar a braçadeira
                  </button>
                )}
                {candidatos.length > 0 && (
                  <div className="pj-trocas">
                    <h3>Quem pode entrar de {posFoco}</h3>
                    {candidatos.map((j) => (
                      <button
                        key={j.id}
                        onClick={() => {
                          colocar(vagaFoco, j);
                          setFoco(j.id);
                        }}
                      >
                        <FotoJogador jogo={jogo} j={j} tamanho={38} />
                        <span>
                          <strong>{j.apelido}</strong>
                          <small>
                            {j.posicao}, fôlego {Math.round(j.condicao)}%
                          </small>
                        </span>
                        <b className={`nota ${faixaNota(overall(j, posFoco!))}`}>
                          {overall(j, posFoco!)}
                        </b>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
            {melhorVaga && (
              <button className="btn primario" onClick={() => colocar(melhorVaga.i, focado)}>
                Colocar de {vagas[melhorVaga.i].pos}
                {titular.get(melhorVaga.i)
                  ? ` no lugar de ${titular.get(melhorVaga.i)!.apelido}`
                  : ''}
              </button>
            )}
          </PainelJogador>
        ) : (
          <>
            <div className="mt-abas" role="tablist">
              {(
                [
                  ['prontas', 'Táticas'],
                  ['ajustes', 'Ajustes'],
                  ['bola', 'Bola parada'],
                ] as const
              ).map(([id, r]) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={aba === id}
                  onClick={() => {
                    setAba(id);
                    setVer(null);
                  }}
                >
                  {r}
                </button>
              ))}
            </div>
            {aba === 'prontas' && (
              <div className="mt-prontas">
                {rival && (
                  <button
                    className={`mt-rival${ver?.id === 'rival' ? ' aberta' : ''}`}
                    aria-expanded={ver?.id === 'rival'}
                    onClick={(e) => abrir('rival', e.currentTarget)}
                  >
                    <Escudo clube={rival.clube} tamanho={34} />
                    <span>
                      <strong>Contra o {rival.clube.nomeCurto}</strong>
                      <small className={saldo > 0 ? 'pos' : saldo < 0 ? 'neg' : ''}>
                        {saldo > 0
                          ? 'Sua tática leva vantagem'
                          : saldo < 0
                            ? 'Sua tática leva desvantagem'
                            : 'Encaixe neutro'}
                      </small>
                    </span>
                  </button>
                )}
                {salvas.length > 0 && (
                  <>
                    <h3>Suas táticas</h3>
                    <div className="mt-grade">
                      {salvas.map((x) => (
                        <Cartao
                          key={x.nome}
                          id={`minha:${x.nome}`}
                          nome={x.nome}
                          vagas={vagasDaTatica(x.tatica)}
                          emUso={mesmaTatica(t, x.tatica as never)}
                        />
                      ))}
                    </div>
                    <h3>Prontas</h3>
                  </>
                )}
                <div className="mt-grade">
                  {TATICAS_PRONTAS.map((p) => (
                    <Cartao
                      key={p.id}
                      id={p.id}
                      nome={p.nome}
                      rotulo={p.desenho}
                      dica={`${p.nome}. ${p.descricao}`}
                      vagas={vagasDaTatica(usarPronta(t, p))}
                      emUso={mesmaTatica(t, p)}
                    />
                  ))}
                </div>
              </div>
            )}
            {aba === 'ajustes' && (
              <div className="mt-ajustes">
                <div className="campo">
                  <label>Formação</label>
                  <Segmentado
                    opcoes={LISTA_FORMACOES.map((f) => ({ v: f, rotulo: f }))}
                    valor={t.formacao}
                    aoMudar={(f) => mudar({ formacao: f, escalacao: null, posicoes: null })}
                  />
                </div>
                {(['estilo', 'mentalidade', 'pressao', 'linha', 'ritmo'] as const).map((k) => (
                  <div key={k} className="campo">
                    <label>{ROTULO[k]}</label>
                    <Segmentado
                      opcoes={Object.entries(NOMES_TATICA[k]).map(([v, rotulo]) => ({ v, rotulo }))}
                      valor={t[k] ?? 'equilibrado'}
                      aoMudar={(v) => mudar({ [k]: v } as Partial<Tatica>)}
                    />
                    {(k === 'estilo' || (t[k] ?? 'equilibrado') !== taticaNeutra[k]) && (
                      <TrocaTatica escolha={k} valor={t[k] ?? 'equilibrado'} />
                    )}
                  </div>
                ))}
                <h3>O que muda no jogo</h3>
                <MedidorTatica tatica={t} />
                <form
                  className="mt-salvar"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const n = nome.trim();
                    if (!n) return;
                    jogo.estado.gestor.taticasSalvas = [
                      ...salvas.filter((s) => s.nome !== n),
                      {
                        nome: n,
                        tatica: {
                          ...t,
                          escalacao: null,
                          banco: null,
                          ordens: undefined,
                          capitao: null,
                          cobradores: undefined,
                          posicoes: t.posicoes ? t.posicoes.map((p) => ({ ...p })) : null,
                        },
                      },
                    ].slice(-6);
                    setNome('');
                    setAba('prontas');
                    atualizar();
                  }}
                >
                  <input
                    type="text"
                    placeholder="Nome para guardar esta tática"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    maxLength={24}
                    aria-label="Nome da tática"
                  />
                  <button className="btn" disabled={!nome.trim()}>
                    Salvar
                  </button>
                </form>
              </div>
            )}
            {aba === 'bola' && <Especialistas titulares={esc.titulares} tatica={t} mudar={mudar} />}
          </>
        )}
      </aside>
      {ver && !focado && aba === 'prontas' && (vista || (ver.id === 'rival' && rival)) && (
        <section
          className="mt-quadro"
          style={{ top: `clamp(0px, ${Math.round(ver.top)}px, calc(100% - 410px))` }}
          aria-label="Detalhes da tática"
        >
          <button className="pj-fechar" onClick={() => setVer(null)} aria-label="Fechar detalhes">
            ✕
          </button>
          {vista ? (
            <>
              <header>
                <Desenho vagas={vagasDaTatica(vista)} />
                <div>
                  <h2>{minha?.nome ?? pronta!.nome}</h2>
                  <span>
                    {pronta?.desenho ??
                      (vista.posicoes ? desenhoDaTatica(vista.posicoes) : vista.formacao)}
                  </span>
                  <span className="mt-nota">
                    Seu melhor time nela{' '}
                    <b className={`nota ${faixaNota(encaixe(elenco, vista))}`}>
                      {encaixe(elenco, vista)}
                    </b>
                  </span>
                </div>
              </header>
              {pronta && <p>{pronta.descricao}</p>}
              <ul>
                {(['estilo', 'mentalidade', 'pressao', 'linha', 'ritmo'] as const).map((k) => (
                  <li key={k}>
                    <span>{ROTULO[k]}</span>
                    <strong>
                      {(NOMES_TATICA[k] as Record<string, string>)[vista[k] ?? 'equilibrado']}
                    </strong>
                  </li>
                ))}
              </ul>
              <MedidorTatica tatica={vista} />
              {rival &&
                leituraDoEncaixe(vista, rival.tatica).map((l) => (
                  <p key={l.texto} className={l.bom ? 'pos' : 'neg'}>
                    {l.bom ? '+' : '−'} Contra o {rival.clube.nomeCurto}: {l.texto}.
                  </p>
                ))}
              <div className="linha-acoes">
                <button
                  className="btn primario"
                  onClick={() => {
                    usar(vista as never);
                    setVer(null);
                  }}
                >
                  Usar esta tática
                </button>
                {minha && (
                  <button
                    className="btn"
                    onClick={() => {
                      jogo.estado.gestor.taticasSalvas = salvas.filter((x) => x !== minha);
                      setVer(null);
                      atualizar();
                    }}
                  >
                    Apagar
                  </button>
                )}
              </div>
            </>
          ) : (
            rival && (
              <>
                <header>
                  <Escudo clube={rival.clube} tamanho={54} />
                  <div>
                    <h2>{rival.clube.nomeCurto}</h2>
                    <span>Como deve jogar</span>
                  </div>
                </header>
                <ul>
                  <li>
                    <span>Formação</span>
                    <strong>{rival.tatica.formacao}</strong>
                  </li>
                  {(['estilo', 'mentalidade', 'pressao', 'linha'] as const).map((k) => (
                    <li key={k}>
                      <span>{ROTULO[k]}</span>
                      <strong>
                        {
                          (NOMES_TATICA[k] as Record<string, string>)[
                            rival.tatica[k] ?? 'equilibrado'
                          ]
                        }
                      </strong>
                    </li>
                  ))}
                </ul>
                {rival.leitura.map((l) => (
                  <p key={l.texto} className={l.bom ? 'pos' : 'neg'}>
                    {l.bom ? '+' : '−'} {l.texto[0].toUpperCase() + l.texto.slice(1)}.
                  </p>
                ))}
                {!rival.leitura.length && (
                  <p>Sua tática nem ajuda nem atrapalha contra o jeito deles.</p>
                )}
                {!mesmaTatica(t, rival.sugestao) && (
                  <button
                    className="btn primario"
                    onClick={() => setVer({ id: rival.sugestao.id, top: ver.top })}
                  >
                    Ver a sugerida: {rival.sugestao.nome}
                  </button>
                )}
              </>
            )
          )}
        </section>
      )}
      {puxando && (
        <div className="mr puxada" style={{ left: puxando.x, top: puxando.y }}>
          <span className="mr-foto">
            <FotoJogador jogo={jogo} j={puxando.item.j} tamanho={62} />
          </span>
          <strong>{puxando.item.j.apelido}</strong>
        </div>
      )}
    </div>
  );
}

const ROTULO = {
  estilo: 'Modo de jogo',
  mentalidade: 'Mentalidade',
  pressao: 'Pressão sem a bola',
  linha: 'Linha defensiva',
  ritmo: 'Ritmo',
};

const taticaNeutra = {
  estilo: 'equilibrado',
  mentalidade: 'equilibrada',
  pressao: 'media',
  linha: 'media',
  ritmo: 'normal',
};

import type { ModoJogo } from '../nucleo/entidades/modo';

type Chave = keyof ModoJogo;

interface Alavanca {
  chave: Chave;
  rotulo: string;
  min: number;
  max: number;
  passo: number;
  formato: (v: number) => string;
  ajuda: string;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

const GRUPOS: { titulo: string; itens: Alavanca[] }[] = [
  {
    titulo: 'Diretoria',
    itens: [
      {
        chave: 'confiancaInicial',
        rotulo: 'Confiança inicial',
        min: 30,
        max: 95,
        passo: 5,
        formato: String,
        ajuda: 'Quanto crédito você tem ao chegar.',
      },
      {
        chave: 'multPerdaConfianca',
        rotulo: 'Peso das derrotas',
        min: 0.2,
        max: 2,
        passo: 0.1,
        formato: pct,
        ajuda: 'Quanto cada mau resultado derruba a confiança.',
      },
      {
        chave: 'multGanhoConfianca',
        rotulo: 'Peso das vitórias',
        min: 0.5,
        max: 2,
        passo: 0.1,
        formato: pct,
        ajuda: 'Quanto cada bom resultado ajuda.',
      },
      {
        chave: 'limiteDemissaoJogo',
        rotulo: 'Demissão no meio da temporada',
        min: 0,
        max: 20,
        passo: 1,
        formato: (v) => (v === 0 ? 'nunca' : `abaixo de ${v}`),
        ajuda: 'Confiança mínima para não ser demitido durante a temporada.',
      },
      {
        chave: 'limiteDemissaoFim',
        rotulo: 'Demissão no fim da temporada',
        min: 0,
        max: 50,
        passo: 5,
        formato: (v) => (v === 0 ? 'nunca' : `abaixo de ${v}`),
        ajuda: 'Confiança mínima para seguir no cargo.',
      },
    ],
  },
  {
    titulo: 'Dinheiro',
    itens: [
      {
        chave: 'multReceitaGestor',
        rotulo: 'Receitas do seu clube',
        min: 0.7,
        max: 2,
        passo: 0.05,
        formato: pct,
        ajuda: 'TV, patrocínio, sócios e bilheteria.',
      },
      {
        chave: 'jurosDivida',
        rotulo: 'Juros do cheque especial',
        min: 0,
        max: 0.03,
        passo: 0.002,
        formato: (v) => `${(v * 100).toFixed(1)}% ao mês`,
        ajuda: 'Custo de ficar com caixa negativo.',
      },
      {
        chave: 'jurosEmprestimo',
        rotulo: 'Juros de empréstimo',
        min: 0,
        max: 0.03,
        passo: 0.002,
        formato: (v) => `${(v * 100).toFixed(1)}% ao mês`,
        ajuda: 'Custo de pedir dinheiro ao banco.',
      },
    ],
  },
  {
    titulo: 'Mercado e elenco',
    itens: [
      {
        chave: 'multSalarioPedido',
        rotulo: 'Salários pedidos',
        min: 0.6,
        max: 1.5,
        passo: 0.05,
        formato: pct,
        ajuda: 'Quanto os jogadores pedem para assinar.',
      },
      {
        chave: 'folgaAceitacao',
        rotulo: 'Atração do seu clube',
        min: 0,
        max: 25,
        passo: 1,
        formato: (v) => `+${v}`,
        ajuda: 'Pontos extras de reputação na hora de convencer jogadores.',
      },
      {
        chave: 'multLesoes',
        rotulo: 'Duração das lesões',
        min: 0.2,
        max: 1.5,
        passo: 0.1,
        formato: pct,
        ajuda: 'Tempo que seus jogadores ficam fora.',
      },
      {
        chave: 'neblina',
        rotulo: 'Erro do olheiro',
        min: 0,
        max: 1.5,
        passo: 0.1,
        formato: (v) => (v === 0 ? 'exato' : pct(v)),
        ajuda: 'Quanto os números de jogadores de outros clubes podem errar.',
      },
    ],
  },
];

const OPCOES: { chave: Chave; rotulo: string; ajuda: string }[] = [
  {
    chave: 'pedidosDiretoria',
    rotulo: 'Pedidos e cobranças da diretoria',
    ajuda: 'Metas extras ao longo da temporada.',
  },
  {
    chave: 'ajudaDiretoria',
    rotulo: 'Conselhos quando as coisas apertam',
    ajuda: 'Avisos de folha, caixa e pressão.',
  },
  {
    chave: 'potencialDinamico',
    rotulo: 'Potencial dinâmico',
    ajuda: 'O teto dos jovens muda com o desempenho.',
  },
  {
    chave: 'dividasReais',
    rotulo: 'Dívidas reais do clube',
    ajuda: 'O clube já começa devendo o que deve na vida real.',
  },
  {
    chave: 'simplificado',
    rotulo: 'Finanças simplificadas',
    ajuda: 'Esconde dívidas e empréstimos.',
  },
];

const SUGESTAO = 'Sempre a melhor tática sugerida';

export function EditorPersonalizado({
  modo,
  aoMudar,
}: {
  modo: ModoJogo;
  aoMudar: (m: ModoJogo) => void;
}) {
  const muda = (k: Chave, v: unknown) => aoMudar({ ...modo, [k]: v });

  return (
    <div className="editor-modo">
      {GRUPOS.map((g) => (
        <fieldset key={g.titulo}>
          <legend>{g.titulo}</legend>
          {g.itens.map((a) => (
            <label key={a.chave} className="alavanca" title={a.ajuda}>
              <span className="alavanca-rot">
                {a.rotulo}
                <strong>{a.formato(modo[a.chave] as number)}</strong>
              </span>
              <input
                type="range"
                min={a.min}
                max={a.max}
                step={a.passo}
                value={modo[a.chave] as number}
                onChange={(e) => muda(a.chave, Number(e.target.value))}
              />
              <span className="mudo alavanca-ajuda">{a.ajuda}</span>
            </label>
          ))}
        </fieldset>
      ))}
      <fieldset>
        <legend>Regras</legend>
        <label className="alavanca">
          <span className="alavanca-rot">Caixa ao chegar</span>
          <select
            value={modo.saldoInicialGestor}
            onChange={(e) => muda('saldoInicialGestor', e.target.value)}
          >
            <option value="sorteado">Real do clube (pode estar no vermelho)</option>
            <option value="positivo">Sempre no azul</option>
            <option value="reforcado">Reforçado</option>
          </select>
        </label>
        <label className="alavanca">
          <span className="alavanca-rot">Se o clube quebrar</span>
          <select value={modo.falencia} onChange={(e) => muda('falencia', e.target.value)}>
            <option value="fimDeCarreira">Fim da carreira</option>
            <option value="resgate">Diretoria resgata uma vez por temporada</option>
            <option value="renegociar">Renegocia sozinho</option>
          </select>
        </label>
        <label className="marcar opcao">
          <input
            type="checkbox"
            checked={modo.sugestaoTatica === 'melhor'}
            onChange={(e) => muda('sugestaoTatica', e.target.checked ? 'melhor' : 'boa')}
          />{' '}
          {SUGESTAO}
          <span className="mudo"> — Desligado, a comissão indica só uma das boas.</span>
        </label>
        {OPCOES.map((o) => (
          <label key={o.chave} className="marcar opcao" title={o.ajuda}>
            <input
              type="checkbox"
              checked={!!modo[o.chave]}
              onChange={(e) => muda(o.chave, e.target.checked)}
            />{' '}
            {o.rotulo}
            <span className="mudo"> — {o.ajuda}</span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}

/** Resumo legível do modo personalizado. */
export function descreverPersonalizado(m: ModoJogo): string[] {
  return [
    m.limiteDemissaoJogo === 0
      ? 'Sem demissão no meio da temporada'
      : `Demissão se a confiança cair abaixo de ${m.limiteDemissaoJogo}`,
    `Receitas do clube em ${pct(m.multReceitaGestor)}`,
    `Salários pedidos em ${pct(m.multSalarioPedido)}`,
    m.pedidosDiretoria ? 'Com pedidos da diretoria' : 'Sem pedidos da diretoria',
    m.falencia === 'fimDeCarreira'
      ? 'Falência encerra a carreira'
      : m.falencia === 'resgate'
        ? 'Um resgate por temporada'
        : 'Dívidas renegociadas sozinhas',
  ];
}

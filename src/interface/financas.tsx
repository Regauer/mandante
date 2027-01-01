/** Finanças do clube em cinco abas: visão geral com gráficos, divisão do dinheiro, salários, valor do elenco, estádio e dívidas. */
import { useState } from 'react';
import { dinheiro, type Jogo } from '../aplicacao/jogo';
import type { Jogador } from '../nucleo/entidades/tipos';
import { folhaSalarial } from '../nucleo/gerador/universo';
import { formatarData, formatarDataCurta, partes, diaDe } from '../nucleo/tempo/datas';
import { CampoDinheiro } from './campo-dinheiro';
import { Escudo, Segmentado } from './componentes';
import { Ajuda } from './dicas';
import { DividirDinheiro } from './dividir-dinheiro';
import { FotoJogador } from './foto';
import { BarrasDeValor, EntradasESaidas, LegendaCaixa, LinhaDoCaixa, LinhaPequena, type MesDeCaixa } from './graficos';
import { ObrasEstadio } from './obras';
import type { PropsTela } from './telas';

type Aba = 'geral' | 'dividir' | 'elenco' | 'estadio' | 'dividas';
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'], soma = (r: Record<string, number>) => Object.values(r).reduce((s, v) => s + v, 0);
const SETORES: [string, string[]][] = [['Goleiros', ['GOL']], ['Defesa', ['LD', 'ZAG', 'LE']], ['Meio-campo', ['VOL', 'MC', 'MEI']], ['Ataque', ['PD', 'PE', 'ATA']]];
let ultima: Aba = 'geral';

export function Financas({ jogo, atualizar, abrirJogador, irPara }: PropsTela) {
  const clube = jogo.clubeDoGestor()!, f = clube.financas, G = jogo.gestao, d = G.divisao(), folha = folhaSalarial(jogo.elenco(clube.id));
  const [aba, setAba] = useState<Aba>(ultima), [msg, setMsg] = useState<string | null>(null), trocar = (a: Aba) => { ultima = a; setAba(a); setMsg(null); }, avisar = (m: string) => { setMsg(m); atualizar(); };
  const credito = jogo.limiteCredito(clube), saldoDoAno = soma(f.receitasTemporada) - soma(f.despesasTemporada), devendo = jogo.dividaTotal(clube);
  const abas: { v: Aba; rotulo: string }[] = [{ v: 'geral', rotulo: 'Resumo' }, { v: 'dividir', rotulo: 'Dividir o dinheiro' }, { v: 'elenco', rotulo: 'Elenco' }, { v: 'estadio', rotulo: 'Estádio e ingresso' }, ...(jogo.estado.modo.simplificado ? [] : [{ v: 'dividas' as const, rotulo: 'Dívidas' }])], usa = Math.round((folha / Math.max(1, d.limite)) * 100), [visao, setVisao] = useState<'salarios' | 'valor'>('salarios');
  return (
    <>
      <div className="fin-cartoes">
        <button onClick={() => trocar('geral')}><span>Em caixa</span><strong className={f.saldo < 0 ? 'neg' : ''}>{dinheiro(f.saldo)}</strong><small className={saldoDoAno < 0 ? 'neg' : 'pos'}>{saldoDoAno < 0 ? '−' : '+'}{dinheiro(Math.abs(saldoDoAno))} no ano</small></button>
        <button onClick={() => trocar('dividir')}><span>Para contratar</span><strong>{dinheiro(d.verba)}</strong><small>Mudar a divisão</small></button>
        <button onClick={() => { setVisao('salarios'); trocar('elenco'); }}><span>Folha por mês</span><strong className={usa > 100 ? 'neg' : ''}>{dinheiro(folha)}</strong><i><b style={{ width: `${Math.min(100, usa)}%`, background: usa > 100 ? 'var(--cartao)' : usa > 92 ? 'var(--placar)' : 'var(--positivo)' }} /></i><small>{usa}% do limite de {dinheiro(d.limite)}</small></button>
        <button onClick={() => irPara?.('patrocinios')}><span>Patrocínios por mês</span><strong>{dinheiro(jogo.patrocinios.mensal())}</strong><small>{jogo.patrocinios.vagos().length ? `${jogo.patrocinios.vagos().length} ${jogo.patrocinios.vagos().length === 1 ? 'espaço' : 'espaços'} à venda` : 'Tudo vendido'}</small></button>
        {devendo > 0 && <button onClick={() => trocar(jogo.estado.modo.simplificado ? 'geral' : 'dividas')}><span>Dívidas</span><strong>{dinheiro(devendo)}</strong><small>Ver parcelas</small></button>}
      </div>
      <div className="fin-abas"><Segmentado opcoes={abas} valor={aba} aoMudar={trocar} /></div>
      {msg && <p className="aviso" role="status">{msg}</p>}
      {f.saldo < 0 && <p className={f.saldo < credito ? 'aviso' : 'mudo'}>Cheque especial em uso. Limite antes da insolvência: {dinheiro(credito)}{(f.mesesNoVermelho ?? 0) > 0 ? `, ${f.mesesNoVermelho} mês(es) acima do limite` : ''}.</p>}
      {aba === 'geral' && <VisaoGeral jogo={jogo} />}
      {aba === 'dividir' && <DividirDinheiro jogo={jogo} avisar={avisar} />}
      {aba === 'elenco' && <><div className="fin-filtro"><Segmentado opcoes={[{ v: 'salarios', rotulo: 'Salários' }, { v: 'valor', rotulo: 'Valor de mercado' }]} valor={visao} aoMudar={setVisao} /></div>{visao === 'salarios' ? <Salarios jogo={jogo} abrir={abrirJogador} /> : <ValorDoElenco jogo={jogo} abrir={abrirJogador} />}</>}
      {aba === 'estadio' && <><Ingresso key={clube.precoIngresso} jogo={jogo} avisar={avisar} /><ObrasEstadio jogo={jogo} avisar={avisar} /></>}
      {aba === 'dividas' && <Dividas jogo={jogo} setMsg={setMsg} atualizar={atualizar} />}
    </>
  );
}

function ContasEmOrdem({ jogo }: { jogo: Jogo }) {
  const G = jogo.gestao;
  return (
    <section className="bloco fin-ordem">
      <h2>Contas em ordem</h2>
      <ul>{G.checagem().map((x) => <li key={x.id} className={x.ok ? 'ok' : ''}><i aria-hidden="true">{x.ok ? '✓' : ''}</i>{x.texto}</li>)}</ul>
      <div className="fin-bonus"><span className="pinos" aria-label={`${G.meses()} de ${G.alvo} meses`}>{Array.from({ length: G.alvo }, (_, k) => <i key={k} className={k < G.meses() ? 'cheio' : ''} />)}</span><span>Três itens por três meses rendem {dinheiro(G.bonus())}</span></div>
    </section>
  );
}

function VisaoGeral({ jogo }: { jogo: Jogo }) {
  const clube = jogo.clubeDoGestor()!, f = clube.financas, G = jogo.gestao, hoje = jogo.estado.dia, fluxo = jogo.estado.gestor.fluxo?.clubeId === clube.id ? jogo.estado.gestor.fluxo : null;
  const [periodo, setPeriodo] = useState<'mes' | 'ano'>('ano'), futuro = G.previsao(6), passado = (fluxo?.pontos ?? []).filter((p) => p.dia < hoje && p.dia > hoje - 365);
  const pontos = [...passado.map((p) => ({ x: p.dia, rotulo: formatarData(p.dia), saldo: p.saldo })), { x: hoje, rotulo: 'Hoje', saldo: f.saldo }, ...futuro.slice(1).map((p) => ({ x: p.dia, rotulo: formatarData(p.dia), saldo: p.saldo, previsto: true }))];
  const eixo: { x: number; rotulo: string }[] = []; { let { ano, mes } = partes(pontos[0].x); const salto = pontos.at(-1)!.x - pontos[0].x > 330 ? 2 : 1; for (let i = 0; i < 26; i++) { if (mes === 12) { ano++; mes = 1; } else mes++; const x = diaDe(ano, mes, 1); if (x > pontos.at(-1)!.x) break; if (i % salto === 0) eixo.push({ x, rotulo: MES[mes - 1] }); } }
  const { ano, mes } = partes(hoje), feitos: MesDeCaixa[] = (fluxo?.meses ?? []).slice(-7).map((m) => ({ rotulo: MES[m.mes - 1], entrou: soma(m.entrou), saiu: soma(m.saiu) }));
  const previstos: MesDeCaixa[] = []; for (let i = 1, a = ano, q = mes; i <= Math.max(3, 8 - feitos.length); i++) { if (q === 12) { a++; q = 1; } else q++; const l = G.mesPrevisto(a, q).itens; previstos.push({ rotulo: MES[q - 1], entrou: l.reduce((s, [, v]) => s + Math.max(0, v), 0), saiu: l.reduce((s, [, v]) => s - Math.min(0, v), 0), previsto: true }); }
  const doMes = fluxo?.meses.at(-1), atual = doMes?.mes === mes ? doMes : null, rec = periodo === 'mes' ? atual?.entrou ?? {} : f.receitasTemporada, desp = periodo === 'mes' ? atual?.saiu ?? {} : f.despesasTemporada;
  const itens = (r: Record<string, number>) => Object.entries(r).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ id: k, nome: k, v })), fim = futuro.at(-1)!, muda = fim.saldo - f.saldo, proximo = mes === 12 ? [ano + 1, 1] : [ano, mes + 1], tipico = G.mesPrevisto(proximo[0], proximo[1]);
  return (
    <>
      <div className="fin-resumo">
        <section className="bloco fin-caixa"><h2>Caixa <Ajuda>A linha tracejada é a previsão: contas fixas, patrocínios, parcelas e bilheteria dos jogos em casa já marcados. Não conta compras, vendas nem prêmios.</Ajuda></h2>
          <p className="fin-frase">{muda >= 0 ? 'Nesse ritmo, sobe' : 'Nesse ritmo, cai'} para <strong className={fim.saldo < 0 ? 'neg' : 'pos'}>{dinheiro(fim.saldo)}</strong> até {formatarDataCurta(fim.dia)}.</p>
          <LinhaDoCaixa pontos={pontos} eixo={eixo} altura={330} /></section>
        <section className="bloco fin-contas"><div className="fin-periodo"><Segmentado opcoes={[{ v: 'ano', rotulo: 'No ano' }, { v: 'mes', rotulo: 'Neste mês' }]} valor={periodo} aoMudar={setPeriodo} /></div>
          <h3><span>De onde veio</span><strong className="num pos">{dinheiro(soma(rec))}</strong></h3>{itens(rec).length ? <BarrasDeValor itens={itens(rec).slice(0, 5)} total={soma(rec)} lado="entra" /> : <p className="mudo">Nada entrou ainda.</p>}
          <h3><span>Para onde foi</span><strong className="num neg">{dinheiro(soma(desp))}</strong></h3>{itens(desp).length ? <BarrasDeValor itens={itens(desp).slice(0, 6)} total={soma(desp)} lado="sai" /> : <p className="mudo">Nada saiu ainda.</p>}</section>
      </div>
      <div className="fin-graficos">
        <section className="bloco"><h2>Entrou e saiu, por mês</h2><LegendaCaixa /><EntradasESaidas meses={[...feitos, ...previstos]} /><p className="mudo fin-nota">Colunas vazadas são previsão.</p></section>
        <div>
          <details className="bloco fin-detalhe" open><summary>Conta do próximo mês <strong className={tipico.itens.reduce((s, [, v]) => s + v, 0) < 0 ? 'neg' : 'pos'}>{tipico.itens.reduce((s, [, v]) => s + v, 0) < 0 ? 'faltam' : 'sobram'} {dinheiro(Math.abs(tipico.itens.reduce((s, [, v]) => s + v, 0)))}</strong></summary><table className="fin-conta"><tbody>{tipico.itens.map(([r, v]) => <tr key={r}><td>{r}{r === 'Bilheteria' && <small className="mudo"> {tipico.jogos} {tipico.jogos === 1 ? 'jogo' : 'jogos'} em casa</small>}</td><td className={`n num ${v < 0 ? '' : 'pos'}`}>{v < 0 ? '−' : '+'}{dinheiro(Math.abs(v))}</td></tr>)}</tbody></table></details>
          <ContasEmOrdem jogo={jogo} />
        </div>
      </div>
    </>
  );
}

function Salarios({ jogo, abrir }: { jogo: Jogo; abrir: (j: Jogador) => void }) {
  const clube = jogo.clubeDoGestor()!, el = jogo.elenco(clube.id).filter((j) => j.contrato), paga = (j: Jogador) => j.contrato!.salario * (j.emprestimo?.paga ?? 1), folha = folhaSalarial(el), limite = clube.financas.limiteFolha, [todos, setTodos] = useState(false);
  const { ano, mes } = partes(jogo.estado.dia), porMes = [1, 2, 3, 4].map((k) => { const q = mes - 1 + k; return jogo.gestao.mesPrevisto(ano + Math.floor(q / 12), (q % 12) + 1).itens.reduce((s, [, v]) => s + Math.max(0, v), 0); }), fixa = porMes.reduce((s, v) => s + v, 0) / porMes.length, lista = [...el].sort((a, b) => paga(b) - paga(a)), fim = el.filter((j) => j.contrato!.fim <= jogo.estado.temporada);
  const caro = (j: Jogador) => jogo.demandaSalarial(j, clube) / Math.max(1, j.contrato!.salario), folga = [...el].filter((j) => !j.emprestimo).sort((a, b) => caro(a) - caro(b)).slice(0, 4).filter((j) => caro(j) < 0.85);
  return (
    <div className="fin-graficos">
      <section className="bloco"><h2>Maiores salários</h2><BarrasDeValor lado="sai" total={folha} itens={lista.slice(0, todos ? 60 : 12).map((j) => ({ id: j.id, nome: <><FotoJogador jogo={jogo} j={j} tamanho={28} />{j.apelido}</>, v: paga(j), aoClicar: () => abrir(j) }))} />{lista.length > 12 && <button className="link" onClick={() => setTodos(!todos)}>{todos ? 'Ver só os 12 maiores' : `Ver os ${lista.length}`}</button>}</section>
      <div>
        <section className="bloco"><h2>Folha do mês</h2>
          <div className="fin-medidor"><i style={{ width: `${Math.min(100, (folha / Math.max(1, limite)) * 100)}%` }} className={folha > limite ? 'estourou' : ''} /></div>
          <p>{dinheiro(folha)} de {dinheiro(limite)} de limite. Os salários usam <strong>{Math.round((folha / Math.max(1, fixa)) * 100)}%</strong> do que deve entrar por mês.</p></section>
        <section className="bloco"><h2>Por setor</h2><BarrasDeValor lado="sai" itens={SETORES.map(([n, p]) => ({ id: n, nome: n, v: Math.round(el.filter((j) => p.includes(j.posicao)).reduce((s, j) => s + paga(j), 0)) }))} /></section>
        {folga.length > 0 && <section className="bloco"><h2>Ganham mais do que o mercado paga</h2><ul className="fin-lista">{folga.map((j) => <li key={j.id}><button className="link" onClick={() => abrir(j)}>{j.apelido}</button><span>{dinheiro(j.contrato!.salario)}, hoje valeria {dinheiro(Math.round(jogo.demandaSalarial(j, clube) / 1000) * 1000)}</span></li>)}</ul></section>}
        {fim.length > 0 && <section className="bloco"><h2>Contratos que acabam neste ano</h2><ul className="fin-lista">{fim.map((j) => <li key={j.id}><button className="link" onClick={() => abrir(j)}>{j.apelido}</button><span>{dinheiro(j.contrato!.salario)} por mês</span></li>)}</ul></section>}
      </div>
    </div>
  );
}

const sinal = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : ''), tom = (v: number) => (v > 0 ? 'pos' : v < 0 ? 'neg' : 'mudo');
function ValorDoElenco({ jogo, abrir }: { jogo: Jogo; abrir: (j: Jogador) => void }) {
  const l = jogo.gestao.valorizacao(), [ordem, setOrdem] = useState<'muda' | 'pct' | 'hoje'>('muda'), total = l.reduce((s, x) => s + x.hoje, 0), antes = l.reduce((s, x) => s + x.antes, 0), dif = total - antes, meu = jogo.estado.gestor.clubeId;
  const lista = [...l].sort((a, b) => b[ordem] - a[ordem]), desde = Math.min(...l.map((x) => x.desde));
  return (
    <section className="bloco">
      <div className="fin-valor"><div><h2>Valor do elenco</h2><p className="fin-grande num">{dinheiro(total)}</p><p>{dif ? <><strong className={tom(dif)}>{sinal(dif)}{dinheiro(Math.abs(dif))} ({sinal(dif)}{Math.abs((dif / Math.max(1, antes)) * 100).toFixed(1).replace('.', ',')}%)</strong> desde {formatarData(desde)}</> : `Acompanhado desde ${formatarData(desde)}. O valor é anotado todo mês.`}</p></div>
        <Segmentado opcoes={[{ v: 'muda', rotulo: 'Mais valorizou' }, { v: 'pct', rotulo: 'Em %' }, { v: 'hoje', rotulo: 'Mais caro' }]} valor={ordem} aoMudar={setOrdem} /></div>
      <table className="fin-tabela"><thead><tr><th>Jogador</th><th className="n">Idade</th><th className="n">Geral</th><th className="n">Potencial</th><th className="n">Antes</th><th className="n">Hoje</th><th className="n">Mudou</th><th>Evolução</th></tr></thead>
        <tbody>{lista.map(({ j, antes: a, hoje, muda, pct, serie }) => { const g = jogo.ganhoGeral(j).temporada; return <tr key={j.id} onClick={() => abrir(j)}><td><span className="fin-jog"><FotoJogador jogo={jogo} j={j} tamanho={34} /><button className="link">{j.apelido}</button><small className="mudo">{j.posicao}</small>{j.clubeId !== meu && j.clubeId && <span title={`Emprestado ao ${jogo.clube(j.clubeId).nomeCurto}`} className="seta-emp">→ <Escudo clube={jogo.clube(j.clubeId)} tamanho={18} /></span>}</span></td><td className="n">{jogo.idade(j)}</td><td className="n">{jogo.overallVisto(j)}{g !== 0 && <small className={tom(g)}> {sinal(g)}{Math.abs(g)}</small>}</td><td className="n">{j.potEstimado[0]}–{j.potEstimado[1]}</td><td className="n">{dinheiro(a)}</td><td className="n"><strong>{dinheiro(hoje)}</strong></td><td className={`n ${tom(muda)}`}>{muda ? <>{sinal(muda)}{Math.abs(pct).toFixed(0)}%<small> {sinal(muda)}{dinheiro(Math.abs(muda))}</small></> : 'igual'}</td><td><LinhaPequena serie={serie} /></td></tr>; })}</tbody></table>
    </section>
  );
}

function Ingresso({ jogo, avisar }: { jogo: Jogo; avisar: (m: string) => void }) {
  const G = jogo.gestao, c = jogo.clubeDoGestor()!, x = G.faixaIngresso(), [preco, setPreco] = useState(Math.min(x.max, Math.max(x.min, c.precoIngresso))), agora = G.preverIngresso(c.precoIngresso), v = G.preverIngresso(preco), dif = v.renda - agora.renda;
  return (
    <section className="bloco fin-ingresso">
      <h2>Preço do ingresso <Ajuda>Barato enche a casa. Caro rende mais por pessoa, mas acima do preço justo a torcida foge depressa: só compensa quando o estádio já lota.</Ajuda></h2>
      <div className="fin-preco"><input type="range" min={x.min} max={x.max} step={x.passo} value={preco} onChange={(e) => setPreco(Number(e.target.value))} aria-label="Preço do ingresso" /><strong className="num">R$ {preco}</strong></div>
      <div className="fin-numeros"><div><span>Preço justo</span><strong>R$ {x.justo}</strong></div><div><span>Público esperado</span><strong>{v.publico.toLocaleString('pt-BR')} de {v.lugares.toLocaleString('pt-BR')}</strong></div><div><span>Renda por jogo</span><strong>{dinheiro(v.renda)}</strong></div>{preco !== c.precoIngresso && <div><span>Contra hoje</span><strong className={tom(dif)}>{sinal(dif)}{dinheiro(Math.abs(dif))}</strong></div>}</div>
      <button className="btn primario" disabled={preco === c.precoIngresso} onClick={() => avisar(G.definirIngresso(preco).motivo)}>Mudar para R$ {preco}</button>
    </section>
  );
}

function Dividas({ jogo, setMsg, atualizar }: { jogo: Jogo; setMsg: (m: string) => void; atualizar: () => void }) {
  const clube = jogo.clubeDoGestor()!, f = clube.financas, dividas = f.dividas ?? [], limite = jogo.limiteEmprestimo(clube), [valor, setValor] = useState(0), [meses, setMeses] = useState(24), [amortizar, setAmortizar] = useState<Record<string, number>>({});
  return (
    <div className="grade-dividas">
        <div className="bloco">
          <h2>Dívidas</h2>
          {dividas.length === 0 ? <p className="mudo">O clube não tem dívidas de longo prazo.</p> : (
            <ul className="dividas">{dividas.map((d) => (
              <li key={d.id}>
                <div className="dv-nome"><strong>{d.descricao}</strong>{(d.atrasos ?? 0) > 0 && <span className="neg">{d.atrasos} {d.atrasos === 1 ? 'parcela atrasada' : 'parcelas atrasadas'}</span>}</div>
                <dl><div><dt>Falta pagar</dt><dd>{dinheiro(d.saldoDevedor)}</dd></div><div><dt>Por mês</dt><dd>{dinheiro(d.parcela)}</dd></div><div><dt>Ritmo</dt><dd>{d.emprestimo ? 'Fixo' : (
                  <select value={d.ritmo ?? 'normal'} onChange={(e) => { setMsg(jogo.definirRitmoDivida(d.id, e.target.value as 'minimo' | 'normal' | 'acelerado').motivo); atualizar(); }} aria-label="Ritmo de pagamento">
                    <option value="minimo">Mínimo (½ parcela)</option><option value="normal">Normal</option><option value="acelerado">Acelerado (2×)</option>
                  </select>)}</dd></div></dl>
                <div className="dv-pagar"><CampoDinheiro compacto rotulo="Valor para adiantar" vazio="Adiantar valor" valor={amortizar[d.id] || 0} aoMudar={(v) => setAmortizar((a) => ({ ...a, [d.id]: v }))} />
                  <button className="btn" disabled={!amortizar[d.id]} onClick={() => { setMsg(jogo.amortizarDivida(d.id, amortizar[d.id]).motivo); setAmortizar((a) => ({ ...a, [d.id]: 0 })); atualizar(); }}>Adiantar</button>
                  <button className="btn" disabled={f.saldo < d.saldoDevedor} title={f.saldo < d.saldoDevedor ? 'O caixa não cobre o total' : 'Paga tudo de uma vez'} onClick={() => { setMsg(jogo.quitarDivida(d.id).motivo); atualizar(); }}>Quitar tudo</button></div>
              </li>
            ))}</ul>
          )}
        </div>
        <div className="bloco">
          <h2>Pedir empréstimo</h2>
          <p className="mudo" style={{ marginTop: 0 }}>O banco aprova até {dinheiro(limite)} · juros de {(jogo.estado.modo.jurosEmprestimo * 100).toFixed(1).replace('.', ',')}% ao mês.</p>
          {limite > 0 ? (
            <>
              <label className="campo">Valor: <strong>{dinheiro(valor)}</strong>
                <input type="range" min={0} max={limite} step={Math.max(100000, Math.round(limite / 50 / 100000) * 100000)} value={Math.min(valor, limite)} onChange={(e) => setValor(Number(e.target.value))} />
              </label>
              <CampoDinheiro rotulo="Valor do empréstimo" valor={valor} max={limite} aoMudar={setValor} />
              <label className="campo">Prazo: <strong>{meses} meses ({(meses / 12).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} {meses === 12 ? 'ano' : 'anos'})</strong>
                <input type="range" min={6} max={72} step={6} value={meses} onChange={(e) => setMeses(Number(e.target.value))} />
              </label>
              {valor > 0 && <p>Parcela: <strong>{dinheiro(jogo.parcelaEmprestimo(valor, meses))}</strong> por mês · total {dinheiro(jogo.parcelaEmprestimo(valor, meses) * meses)}</p>}
              <button className="btn primario" disabled={valor <= 0} onClick={() => { const r = jogo.pedirEmprestimo(valor, meses); setMsg(r.motivo); if (r.ok) setValor(0); atualizar(); }}>Pedir empréstimo</button>
            </>
          ) : <p>O banco não aprova novos empréstimos agora: o clube já deve demais para a receita que tem.</p>}
        </div>
      </div>
  );
}

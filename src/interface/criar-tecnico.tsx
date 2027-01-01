/** Criação do técnico: crachá que muda na hora, com aparência, roupa e jeito. Usada na carreira nova e para mudar depois. */
import { useState, type ReactNode } from 'react';
import type { AparenciaTecnico, Expressao } from '../nucleo/entidades/tipos';
import { maniaDe, OPCOES_TECNICO as O, RetratoTecnico } from './tecnico';
import { Bandeira } from './bandeira';
import { toque } from './sons';

const sorteio = <T,>(l: readonly T[]): T => l[crypto.getRandomValues(new Uint32Array(1))[0] % l.length];
export function sortearTecnico(a: AparenciaTecnico): AparenciaTecnico {
  const id = (l: (string | number)[][]) => String(sorteio(l)[0]), raro = (l: string[][]) => (sorteio([0, 0, 0, 0, 1]) ? id(l) : l[0][0]), serios = (l: string[][], n: number) => (sorteio([0, 0, 0, 0, 0, 1]) ? id(l) : String(sorteio(l.slice(0, n))[0]));
  return { ...a, pele: sorteio(O.peles.map((_, i) => i)), cabelo: serios(O.cabelos, 16), corCabelo: sorteio([0, 0, 1, 1, 1, 2, 2, 3, 4, 5, 6]), barba: serios(O.barbas, 8), oculos: sorteio([true, true, false]) ? 'nenhum' : serios(O.oculos, 5), roupa: serios(O.roupas, 9), acessorio: sorteio([true, false]) ? 'nenhum' : serios(O.acessorios, 7), chapeu: sorteio([true, true, true, false]) ? 'nenhum' : serios(O.chapeus, 7), marca: raro(O.marcas), sobrancelha: serios(O.sobrancelhas, 4), formato: id(O.formatos), nariz: id(O.narizes), olhos: sorteio([0, 0, 0, 1, 1, 2, 3, 4, 5, 6]), fundo: raro(O.fundos), expressao: id(O.expressoes) as Expressao, idade: 30 + sorteio([...Array(36).keys()]), mania: sorteio(O.manias).id };
}

/** Crachá da federação: é assim que o técnico aparece no jogo. */
export function Cracha({ a, nome, cores, historia, tamanho = 236 }: { a: AparenciaTecnico; nome: string; cores: string[]; historia?: string; tamanho?: number }) {
  return (
    <figure className="cracha" style={{ ['--c1' as string]: cores[0], ['--c2' as string]: cores[1], width: tamanho + 36 }}>
      <i className="cracha-fita" aria-hidden="true" /><span className="cracha-topo">Técnico</span>
      <RetratoTecnico a={a} cores={cores} tamanho={tamanho} />
      <figcaption><strong>{nome || 'Seu nome'}</strong><span><Bandeira pais={a.pais} tamanho={22} titulo={false} /> {a.pais}, {a.idade} anos</span>{historia && <span>{historia}</span>}{a.bordao ? <em>“{a.bordao}”</em> : !a.foto && <small>{maniaDe(a.mania).nome}</small>}</figcaption>
    </figure>
  );
}

const ABAS = [['pronto', 'Modelos'], ['rosto', 'Rosto'], ['cabelo', 'Cabelo'], ['estilo', 'Roupa'], ['extras', 'Extras'], ['jeito', 'Jeito']] as const;
type Campo = 'cabelo' | 'barba' | 'oculos' | 'roupa' | 'acessorio' | 'chapeu' | 'marca' | 'sobrancelha' | 'formato' | 'nariz' | 'fundo' | 'expressao';
export function EditorTecnico({ a, mudar, cores }: { a: AparenciaTecnico; mudar: (a: AparenciaTecnico) => void; cores: string[] }) {
  const [aba, setAba] = useState<(typeof ABAS)[number][0]>('pronto'), por = (p: Partial<AparenciaTecnico>) => { toque('soltar'); mudar({ ...a, foto: undefined, ...p }); };
  const linha = (rotulo: string, c: ReactNode) => <div className="et-linha"><span>{rotulo}</span><div>{c}</div></div>;
  /** Cada opção aparece desenhada no próprio técnico. `corpo`: mostra o busto; senão, só a cabeça. */
  const colunas = (n: number) => [7, 6, 5, 4].find((c) => n % c === 0) ?? 6; // linhas sempre cheias
  const minis = (k: Campo, l: string[][], corpo = false, sem: Partial<AparenciaTecnico> = {}) => <div className="et-minis" style={{ gridTemplateColumns: `repeat(${colunas(l.length)}, minmax(0, 1fr))` }}>{l.map(([id, n]) => <button key={id} aria-pressed={(a[k] ?? l[0][0]) === id} title={n} onClick={() => por({ [k]: id } as Partial<AparenciaTecnico>)}><RetratoTecnico a={{ ...a, ...sem, [k]: id }} cores={cores} tamanho={66} rosto={!corpo} expressao={k === 'expressao' ? (id as Expressao) : undefined} /><small>{n}</small></button>)}</div>;
  const bolas = (k: 'pele' | 'corCabelo' | 'olhos', l: string[], nome: string) => l.map((c, i) => <button key={c} className="et-bola" aria-label={`${nome} ${i + 1}`} aria-pressed={(a[k] ?? 0) === i} style={{ background: c }} onClick={() => por({ [k]: i } as Partial<AparenciaTecnico>)} />);
  const limpo = { chapeu: 'nenhum', oculos: 'nenhum' };
  return (
    <div className="editor-tecnico">
      <div className="et-topo"><div className="segmento" role="tablist">{ABAS.map(([id, n]) => <button key={id} role="tab" aria-selected={aba === id} aria-pressed={aba === id} onClick={() => setAba(id)}>{n}</button>)}</div><button className="btn" onClick={() => { toque('aplicar'); mudar(sortearTecnico(a)); }}>Sortear</button></div>
      {aba === 'pronto' && <div className="et-modelos">{O.modelos.map((m) => { const x = { ...a, foto: undefined, ...(m.a as Partial<AparenciaTecnico>) }; return <button key={m.nome} onClick={() => { toque('aplicar'); mudar(x); }}><RetratoTecnico a={x} cores={cores} tamanho={104} /><strong>{m.nome}</strong></button>; })}</div>}
      {aba === 'rosto' && <>{linha('Pele', bolas('pele', [...O.peles, ...O.pelesZoeira], 'Pele'))}{linha('Olhos', bolas('olhos', O.olhos, 'Cor dos olhos'))}{linha('Formato', minis('formato', O.formatos, false, { ...limpo, barba: 'nenhuma' }))}{linha('Nariz', minis('nariz', O.narizes, false, limpo))}{linha('Sobrancelha', minis('sobrancelha', O.sobrancelhas, false, limpo))}{linha('Expressão', minis('expressao', O.expressoes, false, limpo))}{linha('Marca', minis('marca', O.marcas, false, limpo))}</>}
      {aba === 'cabelo' && <>{linha('Cor', bolas('corCabelo', O.coresCabelo, 'Cor do cabelo'))}{linha('Cabelo', minis('cabelo', O.cabelos, false, { chapeu: 'nenhum' }))}{linha('Barba', minis('barba', O.barbas, false, { chapeu: 'nenhum' }))}</>}
      {aba === 'estilo' && <>{linha('Roupa', minis('roupa', O.roupas, true))}<p className="mudo">As roupas de clube usam as cores do time em que você estiver.</p></>}
      {aba === 'extras' && <>{linha('Chapéu', minis('chapeu', O.chapeus))}{linha('Óculos', minis('oculos', O.oculos, false, { chapeu: 'nenhum' }))}{linha('Acessório', minis('acessorio', O.acessorios, true))}{linha('Fundo', minis('fundo', O.fundos, true))}</>}
      {aba === 'jeito' && <>{linha('Idade', <label className="et-idade"><input type="range" min={26} max={75} value={a.idade} onChange={(ev) => mudar({ ...a, idade: Number(ev.target.value) })} /><b className="num">{a.idade}</b></label>)}{linha('País', <><Bandeira pais={a.pais} tamanho={40} titulo={false} /><select value={a.pais} aria-label="País" onChange={(ev) => por({ pais: ev.target.value })}>{O.paises.map((p) => <option key={p}>{p}</option>)}</select></>)}{linha('Bordão', <><input type="text" maxLength={36} value={a.bordao ?? ''} placeholder="Sua frase de sempre" aria-label="Bordão" onChange={(ev) => mudar({ ...a, bordao: ev.target.value })} />{O.bordoes.map((b) => <button key={b} className={`chip${a.bordao === b ? ' ativo' : ''}`} onClick={() => por({ bordao: b })}>{b}</button>)}</>)}{linha('Mania', <div className="et-manias">{O.manias.map((m) => <button key={m.id} aria-pressed={a.mania === m.id} onClick={() => por({ mania: m.id })}><strong>{m.nome}</strong><small>{m.calmo[0]}</small></button>)}</div>)}<p className="mudo">Tudo aqui é só jeito: não muda os jogos.</p></>}
    </div>
  );
}

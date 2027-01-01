/** O relatório do auxiliar sobre o rival. É o mesmo antes do jogo e nas notificações. */
import type { RelatorioRival } from '../aplicacao/relatorio-rival';

export function Estrelas({ n }: { n: number }) { return <span className="ambar rr-estrelas" title={`Auxiliar técnico de ${n} estrelas`}>{'★'.repeat(n)}{'☆'.repeat(5 - n)}</span>; }
export function RelatorioDoRival({ rel }: { rel: RelatorioRival }) {
  return (
    <div className="rr">
      <p className="rr-peso"><strong>{rel.importancia.nome}</strong> {rel.importancia.porque}</p>
      <dl>{rel.itens.map((x) => <div key={x.titulo} className={x.tom ?? ''}><dt>{x.titulo}</dt><dd>{x.texto}</dd></div>)}</dl>
      {rel.falta && <p className="mudo rr-falta">Com {rel.falta.estrelas} estrelas, o auxiliar também conta {rel.falta.oque}.</p>}
    </div>
  );
}

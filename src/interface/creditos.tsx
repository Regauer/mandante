/** Créditos: quem fez o jogo, com o nome entrando no círculo central. */
import { version } from '../../package.json';
import C from '../../dados/creditos.json';
import { Janela } from './componentes';
import { Emblema } from './logo';

export function Creditos({ aoFechar }: { aoFechar: () => void }) {
  return (
    <Janela aoFechar={aoFechar}>
      <section className="creditos">
        <svg viewBox="0 0 600 300" aria-hidden="true"><path d="M0 150H600" /><circle cx="300" cy="150" r="118" /></svg>
        <Emblema tamanho={132} />
        <p>{C.papel}</p>
        <h1>{C.autor}</h1>
        <dl>{C.fontes.map(([o, quem]) => <div key={o}><dt>{o}</dt><dd>{quem}</dd></div>)}<div><dt>Feito com</dt><dd>{C.feito.join(', ')}</dd></div></dl>
        <footer>Versão {version}. © {C.ano} {C.autor}. Todos os direitos reservados.<br />{C.codigo}</footer>
      </section>
    </Janela>
  );
}

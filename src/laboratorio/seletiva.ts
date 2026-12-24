/** Confere o caminho estadual → seletiva → Série D em algumas temporadas. Uso: npx tsx src/laboratorio/seletiva.ts [temporadas] */
import { readFileSync } from 'node:fs';
import { Jogo } from '../aplicacao/jogo';
import type { ModoJogo } from '../nucleo/entidades/modo';

const P = process.env.PACOTE ?? 'real';
const pacote = JSON.parse(readFileSync(`dados/universos/${P}/universo.json`, 'utf8'));
const modos = JSON.parse(readFileSync('dados/modos.json', 'utf8'));

const lista = (modos.modos ?? modos) as ModoJogo[];
const jogo = Jogo.novo(pacote, 11, 'Teste', {
  ...lista[0],
  limiteDemissaoJogo: 0,
  limiteDemissaoFim: 0,
});
const nome = (id: string) => jogo.clube(id).nomeCurto;
const meu = jogo.seletiva.grupos()[2].clubes[0];
jogo.escolherClube(meu);
console.log('clube:', nome(meu), jogo.estado.gestor.objetivo?.texto);
let ano = 0;
const t0 = Date.now();
const alvo = Number(process.argv[2] ?? 2);

while (ano < alvo) {
  const p = jogo.continuar();
  if (p.tipo === 'jogo') jogo.jogarDia();
  if (p.tipo === 'desempregado') jogo.escolherClube(jogo.estado.gestor.ofertas[0] ?? meu);

  if (p.tipo === 'fimTemporada') {
    ano++;
    const s = jogo.estado.seletiva!;
    console.log(
      jogo.estado.temporada,
      `${((Date.now() - t0) / 1000).toFixed(0)}s`,
      '\n sobem',
      s.sobem.map(nome).join(', '),
      '\n caem',
      s.caem.map(nome).join(', '),
      '\n campanhas',
      jogo.seletiva
        .campanhas()
        .slice(0, 10)
        .map((c) => `${nome(c.id)} (${c.estadual} ${c.nota.toFixed(1)})`)
        .join(', '),
    );
    console.log(
      ' avisos',
      jogo.estado.caixa
        .filter((m) => /Série D/.test(m.titulo))
        .map((m) => m.titulo + ': ' + m.texto)
        .slice(-2),
    );
  }

  if (p.tipo === 'novaTemporada') {
    console.log(
      ' grupos',
      [
        ...jogo.seletiva.grupos(),
        ...Object.values(jogo.estado.competicoes).filter((c) => c.grupo?.de === 'serie-d'),
      ]
        .map((c) => c.clubes.length)
        .join(','),
      'clube em',
      jogo.competicaoDoClube(jogo.estado.gestor.clubeId ?? meu).nome,
    );
  }
}

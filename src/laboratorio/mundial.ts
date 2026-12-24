/** Prova de caminho: um clube pequeno de qualquer país, reforçado, chega ao Mundial de Clubes? Uso: npx tsx src/laboratorio/mundial.ts [liga] [até o ano] */
import fs from 'node:fs';
import { lerPacote } from './pacote';
import { Jogo } from '../aplicacao/jogo';

const liga = process.argv[2] ?? 'rsa-1';
const ate = Number(process.argv[3] ?? 2029);

const j = Jogo.novo(
  lerPacote(),
  3,
  'Lab',
  JSON.parse(fs.readFileSync('dados/modos.json', 'utf8')).find(
    (m: { id: string }) => m.id === 'casual',
  ) ?? JSON.parse(fs.readFileSync('dados/modos.json', 'utf8'))[0],
);

const e = j.estado;
const id = [...e.competicoes[liga].clubes].sort(
  (a, b) => j.clube(a).reputacao - j.clube(b).reputacao,
)[0];
j.escolherClube(id);
console.log('Clube:', j.clube(id).nome, 'reputação', j.clube(id).reputacao);

const turbo = () => {
  for (const x of j.elenco(id)) {
    for (const k of Object.keys(x.atr)) {
      (x.atr as Record<string, number>)[k] = 93;
    }
    x.lesaoDias = 0;
    x.suspensoJogos = 0;
    if (x.contrato) x.contrato.fim = 2035;
  }
  j.clube(id).financas.saldo = 5e8;
};
let t = performance.now(),
  ano = e.temporada;
const vistos = new Set<string>();

while (e.temporada <= ate) {
  turbo();
  const p = j.continuar();
  if (p.tipo === 'jogo') j.jogarDia();

  if (p.tipo === 'desempregado') {
    console.log('demitido');
    break;
  }

  for (const c of Object.values(e.competicoes)) {
    if (c.continental && c.clubes.includes(id)) {
      const k = `${e.temporada} ${c.nome}`;
      if (!vistos.has(k)) {
        vistos.add(k);
        console.log('  disputa', k, '·', c.clubes.map((x) => j.clube(x).nomeCurto).join(', '));
      }
    }
  }

  for (const c of Object.values(e.copas ?? {})) {
    if (c.campeao) {
      const k = `${e.temporada} ${c.nome}`;
      if (!vistos.has('c' + k) && /CAF|sia|Concacaf|Mundo|Intercont/.test(c.nome)) {
        vistos.add('c' + k);
        console.log('  campeão', k, j.clube(c.campeao).nomeCurto);
      }
    }
  }

  if (e.temporada !== ano) {
    console.log(
      ano,
      'campeão da liga:',
      j.clube(e.historico.at(-1)!.campeoes[liga]).nomeCurto,
      `${((performance.now() - t) / 1000).toFixed(0)} s`,
    );
    t = performance.now();
    ano = e.temporada;
  }
}

import fs from 'node:fs';
import type { PacoteUniverso } from '../nucleo/gerador/pacote';

/** O universo que os laboratórios medem: o pacote real, quando existe no computador, ou o inventado (PACOTE=inventado força um). */
export function lerPacote(): PacoteUniverso {
  const pasta =
    process.env.PACOTE ??
    (fs.existsSync('dados/universos/real/universo.json') ? 'real' : 'inventado');
  return JSON.parse(fs.readFileSync(`dados/universos/${pasta}/universo.json`, 'utf8'));
}

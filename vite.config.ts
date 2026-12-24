import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

// Pastas de imagem dos pacotes de universo. São servidas pelo caminho (/dados/universos/<pacote>/<pasta>/...):
// no desenvolvimento o Vite entrega direto da raiz do projeto; na montagem, este plugin copia para o dist.
const PASTAS_IMAGEM = [
  'fotos-rosto',
  'fotos-tsdb',
  'escudos',
  'escudos-int',
  'logos',
  'selecoes',
  'trofeus',
  'estadios',
];
function copiarImagensDosPacotes(): Plugin {
  return {
    name: 'copiar-imagens-dos-pacotes',
    apply: 'build',
    closeBundle() {
      const raiz = path.resolve('dados/universos');
      for (const pacote of fs.readdirSync(raiz)) {
        for (const pasta of PASTAS_IMAGEM) {
          const de = path.join(raiz, pacote, pasta);
          if (!fs.existsSync(de)) continue;
          const para = path.resolve('dist/dados/universos', pacote, pasta);
          fs.mkdirSync(para, { recursive: true });
          for (const f of fs.readdirSync(de))
            if (/\.(svg|png|jpe?g|webp)$/i.test(f))
              fs.copyFileSync(path.join(de, f), path.join(para, f));
        }
      }
    },
  };
}

// Configuração pensada para o Tauri: porta fixa e sem limpar a tela do terminal.
export default defineConfig({
  plugins: [react(), copiarImagensDosPacotes()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      ignored: [
        '**/dados/universos/*/fotos-*/**',
        '**/dados/universos/*/escudos*/**',
        '**/dados/universos/*/logos/**',
        '**/dados/universos/*/pesquisa*/**',
      ],
    },
  },
  envPrefix: ['VITE_', 'TAURI_'],
  build: { target: 'es2022', outDir: 'dist' },
  test: { include: ['src/**/*.test.ts'], testTimeout: 60000 },
});

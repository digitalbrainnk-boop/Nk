/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * Après la compilation, écrit dans dist/sw.js la liste de TOUS les fichiers
 * du jeu (pour le mode hors connexion) et un numéro de version calculé à
 * partir de leur contenu : chaque nouvelle version a son propre cache.
 */
function preCacheServiceWorker(): Plugin {
  return {
    name: 'aes-precache-sw',
    apply: 'build',
    closeBundle() {
      const dist = path.resolve(import.meta.dirname, 'dist');
      const swPath = path.join(dist, 'sw.js');
      if (!fs.existsSync(swPath)) return;
      const fichiers: string[] = [];
      const parcourir = (dossier: string) => {
        for (const e of fs.readdirSync(dossier, { withFileTypes: true })) {
          const p = path.join(dossier, e.name);
          if (e.isDirectory()) parcourir(p);
          else fichiers.push(path.relative(dist, p).split(path.sep).join('/'));
        }
      };
      parcourir(dist);
      const liste = fichiers
        .filter((f) => f !== 'sw.js' && !f.endsWith('.map') && !f.startsWith('.'))
        .sort();
      const empreinte = crypto.createHash('sha256');
      for (const f of liste) empreinte.update(f).update(fs.readFileSync(path.join(dist, f)));
      const version = empreinte.digest('hex').slice(0, 12);
      const urls = ['./', ...liste.map((f) => './' + f)];
      const sw = fs
        .readFileSync(swPath, 'utf8')
        .replace("'__AES_VERSION__'", JSON.stringify(version))
        .replace('/*__AES_PRECACHE__*/ []', JSON.stringify(urls));
      fs.writeFileSync(swPath, sw);
      console.log(`sw.js : version ${version}, ${urls.length} fichiers mis en cache pour le hors-ligne`);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), preCacheServiceWorker()],
  define: {
    __AES_BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')),
  },
  build: {
    outDir: 'dist',
    // Les fichiers compilés vont dans dist/app/ (jamais mélangés avec public/assets/).
    assetsDir: 'app',
    target: 'es2020',
    chunkSizeWarningLimit: 900,
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/preparation.ts'],
  },
});

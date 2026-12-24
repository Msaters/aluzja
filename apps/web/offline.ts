import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

/** Dopisuje do gotowej strony `sw.js` z listą jej plików. Każda zmiana gry daje nową wersję. */
export function offline(): Plugin {
  return {
    name: 'przeciek-offline',
    apply: 'build',
    applyToEnvironment: ({ name }) => name === 'client',
    writeBundle({ dir }, bundle) {
      if (!dir) return;
      const entry = Object.values(bundle).find((f) => f.type === 'chunk' && f.isEntry)?.fileName;
      const own = readdirSync(join(import.meta.dirname, 'public'));
      const files = [
        ...own,
        ...Object.keys(bundle).filter((name) => /\.(js|css|woff2)$/.test(name)),
      ].sort();
      const source = readFileSync(join(import.meta.dirname, 'src/sw.js'), 'utf8');
      const hash = createHash('sha256').update(source);
      for (const name of ['index.html', ...files]) hash.update(readFileSync(join(dir, name)));
      const values = {
        __VERSION__: hash.digest('hex').slice(0, 12),
        __FILES__: files.map((name) => `/${name}`),
        __ENTRY__: entry,
      };
      const define = Object.entries(values).map(([k, v]) => `const ${k} = ${JSON.stringify(v)};`);
      writeFileSync(join(dir, 'sw.js'), `${define.join('\n')}\n${source}`);
    },
  };
}

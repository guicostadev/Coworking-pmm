// Prepara o Design System PMM para o app: gera `tokens.css` e publica o `bundle.js` em `public/`.
// O `bundle.js` é um script clássico (não módulo) que o layout carrega com next/script.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gerarTokensCss } from './tokens-css.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const ds = join(raiz, 'src/ui/ds-pmm');

const tokens = JSON.parse(readFileSync(join(ds, 'tokens.json'), 'utf8'));
writeFileSync(join(ds, 'tokens.css'), gerarTokensCss(tokens));

mkdirSync(join(raiz, 'public/ds-pmm'), { recursive: true });
copyFileSync(join(ds, 'bundle.js'), join(raiz, 'public/ds-pmm/bundle.js'));
console.log('Design System PMM pronto (tokens.css e public/ds-pmm/bundle.js).');

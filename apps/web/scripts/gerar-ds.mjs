// Sincroniza o pacote oficial do Design System PMM (repositório design-system-pmm) com o app.
//
// Uso (a partir de apps/web):  pnpm ds:sync [caminho-do-design-system-pmm]
// Padrão do caminho: variável DS_PMM_DIR ou a pasta irmã do repositório (../../../design-system-pmm).
//
// O pacote é copiado SEM alterações (nada de reformatar, concatenar ou regenerar):
//   src/ui/ds-pmm/     → o que o Next empacota (CSS, tokens, fontes) e o contrato TypeScript
//   public/ds-pmm/     → o que o navegador pede por URL (JS, logotipos, simbologia, ícones)
// Os dois diretórios são versionados no Git; o Docker não enxerga o repositório do DS.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const origem = resolve(
  process.argv[2] ?? process.env.DS_PMM_DIR ?? join(raiz, '../../../design-system-pmm'),
);
const src = join(raiz, 'src/ui/ds-pmm');
const pub = join(raiz, 'public/ds-pmm');

const obrigatorios = [
  'css/fonts.css',
  'tokens/tokens.css',
  'tokens/tokens.json',
  'css/maringa-ds.css',
  'css/maringa-ds-simbologia.css',
  'js/maringa-ds.js',
  'js/maringa-ds.d.ts',
  'fonts/inter',
  'assets/logo/svg',
  'assets/simbologia',
];
const ausentes = obrigatorios.filter((p) => !existsSync(join(origem, p)));
if (ausentes.length > 0) {
  console.error(`Pacote do Design System PMM não encontrado ou incompleto em: ${origem}`);
  console.error(`Faltam: ${ausentes.join(', ')}`);
  console.error('Informe o caminho: pnpm ds:sync <caminho-do-design-system-pmm>');
  process.exit(1);
}

const versao = JSON.parse(readFileSync(join(origem, 'package.json'), 'utf8')).version;

// Recomeça do zero: arquivo que saiu do pacote não pode sobrar no app.
rmSync(src, { recursive: true, force: true });
rmSync(pub, { recursive: true, force: true });
mkdirSync(src, { recursive: true });
mkdirSync(pub, { recursive: true });

const copiar = (de, para) => cpSync(join(origem, de), para, { recursive: true });

// --- src/ui/ds-pmm: processado pelo Next (as @font-face usam ../fonts/... relativo ao CSS) ---
copiar('css/fonts.css', join(src, 'css/fonts.css'));
copiar('tokens/tokens.css', join(src, 'tokens/tokens.css'));
copiar('tokens/tokens.json', join(src, 'tokens/tokens.json'));
copiar('css/maringa-ds.css', join(src, 'css/maringa-ds.css'));
copiar('css/maringa-ds-simbologia.css', join(src, 'css/maringa-ds-simbologia.css'));
copiar('fonts', join(src, 'fonts'));
copiar('js/maringa-ds.d.ts', join(src, 'maringa-ds.d.ts'));

// --- public/ds-pmm: servido como está, em /ds-pmm/... ---
copiar('js/maringa-ds.js', join(pub, 'js/maringa-ds.js'));
copiar('assets/logo', join(pub, 'assets/logo'));
copiar('assets/simbologia', join(pub, 'assets/simbologia'));
if (existsSync(join(origem, 'assets/icons'))) copiar('assets/icons', join(pub, 'assets/icons'));

writeFileSync(
  join(src, 'VERSAO.json'),
  `${JSON.stringify({ pacote: '@repos/design-system-pmm', versao, sincronizadoEm: new Date().toISOString().slice(0, 10) }, null, 2)}\n`,
);

console.log(`Design System PMM v${versao} sincronizado de ${origem}`);

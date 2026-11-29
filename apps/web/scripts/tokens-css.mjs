// Gera o tokens.css do Design System PMM a partir do tokens.json oficial (T130).
// O tokens.json não é editado à mão: vem do pacote oficial (v1.5.0). Este arquivo só traduz.

function referencia(valor) {
  const m = /^\{([^}]+)\}$/.exec(valor);
  return m ? `var(--${m[1]})` : valor;
}

export function gerarTokensCss(tokens) {
  const claro = [];
  const escuro = [];
  const empurrar = (nome, valor) => {
    if (valor !== null && typeof valor === 'object') {
      claro.push(`  --${nome}: ${referencia(String(valor.light))};`);
      escuro.push(`  --${nome}: ${referencia(String(valor.dark))};`);
    } else {
      claro.push(`  --${nome}: ${referencia(String(valor))};`);
    }
  };

  for (const t of tokens.color.tokens) empurrar(t.name, t.value);
  for (const grupo of [
    'spacing',
    'radius',
    'shadow',
    'fontSize',
    'fontWeight',
    'lineHeight',
    'letterSpacing',
    'control',
    'zIndex',
    'layout',
  ]) {
    for (const t of tokens[grupo].tokens) empurrar(t.name, t.value);
  }
  for (const [nome, valor] of Object.entries(tokens.type.families)) empurrar(`font-${nome}`, valor);

  return [
    '/* Gerado por scripts/gerar-ds.mjs a partir de tokens.json (Design System PMM). Não edite à mão. */',
    ':root {',
    ...claro,
    '}',
    '',
    '[data-theme="dark"] {',
    ...escuro,
    '}',
    '',
  ].join('\n');
}

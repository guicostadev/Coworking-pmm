export function baixarJson(pessoaId: string, dados: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = `dados-pessoais-${pessoaId}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

import { expect, test } from '@playwright/test';

/** Roda só com o ambiente em modo MVP (padrão do compose); o CI o executa à parte, com `MVP_E2E=1`. */
test.skip(process.env.MVP_E2E !== '1', 'exige o ambiente em modo MVP');

test('MVP: auditoria, dados pessoais e retenção não aparecem no menu nem abrem', async ({
  page,
}) => {
  await page.goto('/entrar');
  await page.getByLabel('Usuário').fill('ana');
  await page.getByLabel('Senha').fill('homologacao-2026!');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/painel$/);

  const menu = page.getByRole('navigation', { name: 'Menu principal' });
  await expect(menu.getByRole('link', { name: 'Autorizações' })).toBeVisible();
  for (const nome of ['Auditoria', 'Dados pessoais', 'Retenção de dados']) {
    await expect(menu.getByRole('link', { name: nome })).toHaveCount(0);
  }
  for (const rota of ['/auditoria', '/dados-pessoais', '/dados-pessoais/retencao']) {
    // O status HTTP pode já ter sido enviado (resposta em fluxo); o que vale é a página de "não encontrada".
    await page.goto(rota);
    await expect(page.getByText('This page could not be found.'), rota).toBeVisible();
  }
});

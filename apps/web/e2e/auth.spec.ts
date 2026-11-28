import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Exige o seed de homologação (Ana, Administradora; senha em SeedService.SENHA_HOMOLOGACAO). */
const SENHA_SEED = 'homologacao-2026!';

async function semViolacoes(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
  expect(r.violations).toEqual([]);
}

test('tela de entrada sem violações de acessibilidade', async ({ page }) => {
  await page.goto('/entrar');
  await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible();
  await semViolacoes(page);
});

test('senha errada mostra o alerta, acessível, e mantém a pessoa na tela', async ({ page }) => {
  await page.goto('/entrar');
  await page.getByLabel('Usuário').fill('ana');
  await page.getByLabel('Senha').fill('senha-errada-123');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Usuário ou senha incorretos' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/entrar$/);
  await semViolacoes(page);
});

test('painel sem sessão leva para a entrada', async ({ page }) => {
  await page.goto('/painel');
  await expect(page).toHaveURL(/\/entrar$/);
});

test('entra, vê o painel com o menu e sai', async ({ page }) => {
  await page.goto('/entrar');
  await page.getByLabel('Usuário').fill('ana');
  await page.getByLabel('Senha').fill(SENHA_SEED);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/painel$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Painel' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible();
  await semViolacoes(page);
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.goto('/painel');
  await expect(page).toHaveURL(/\/entrar$/);
});

test('senha provisória obriga a troca antes de qualquer outra tela', async ({ page }) => {
  // A conta `provisoria` é criada pelo seed de homologação (ver SeedService) com troca obrigatória.
  await page.goto('/entrar');
  await page.getByLabel('Usuário').fill('provisoria');
  await page.getByLabel('Senha').fill(SENHA_SEED);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/trocar-senha$/);
  await semViolacoes(page);
  await page.goto('/painel');
  await expect(page).toHaveURL(/\/trocar-senha$/);

  await page.getByLabel('Senha atual').fill(SENHA_SEED);
  await page.getByLabel('Nova senha', { exact: true }).fill('outra-senha-bem-longa-2026');
  await page.getByLabel('Repita a nova senha').fill('outra-senha-bem-longa-2026');
  await page.getByRole('button', { name: 'Trocar senha' }).click();
  await expect(page).toHaveURL(/\/painel$/);
});

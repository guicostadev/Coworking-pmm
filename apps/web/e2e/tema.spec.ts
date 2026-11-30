import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/** Exige o seed de homologação (Ana). Quickstart, verificações transversais: tema escuro do DS PMM. */
const SENHA_SEED = 'homologacao-2026!';

test('controle de tema: alterna claro/escuro, lembra a escolha e continua acessível', async ({
  page,
}) => {
  await page.goto('/entrar');
  await page.getByLabel('Usuário').fill('ana');
  await page.getByLabel('Senha').fill(SENHA_SEED);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/painel$/);
  await page.emulateMedia({ reducedMotion: 'reduce' });

  const html = page.locator('html');
  const botao = page.getByRole('button', { name: 'Tema escuro' });
  await expect(botao).toHaveAttribute('aria-pressed', 'false');

  await botao.click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(botao).toHaveAttribute('aria-pressed', 'true');
  const escuro = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
    .analyze();
  expect(escuro.violations).toEqual([]);

  // A escolha fica guardada: ao recarregar, segue escuro.
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Tema escuro' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.getByRole('button', { name: 'Tema escuro' }).click();
  await expect(html).toHaveAttribute('data-theme', 'light');
});

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('página inicial sem violações de acessibilidade (WCAG 2.2 AA)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const resultado = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
    .analyze();
  expect(resultado.violations).toEqual([]);
});

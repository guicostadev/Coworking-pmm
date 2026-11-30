import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * T113: acessibilidade transversal. Todas as telas do painel sem parâmetro de rota, nos temas
 * claro e escuro (axe, inclusive contraste), em viewport de celular (sem rolagem lateral) e com
 * navegação por teclado (primeiro Tab leva ao link "ir para o conteúdo" e o foco fica visível).
 * As telas do terminal de aceite têm o teste de celular no E2E da US3 (`us3-autorizacao.spec.ts`).
 * Exige o seed de homologação (Ana, perfil Administrador).
 */
const SENHA_SEED = 'homologacao-2026!';

const ROTAS = [
  '/painel',
  '/coworking',
  '/coworking/funcionamento',
  '/coworking/funcionamento/novo',
  '/coworking/funcionamento/excecoes/nova',
  '/coworking/espacos',
  '/coworking/espacos/novo',
  '/coworking/feriados',
  '/coworking/feriados/novo',
  '/editais',
  '/editais/programas',
  '/editais/programas/novo',
  '/editais/lista',
  '/editais/lista/novo',
  '/editais/acoes',
  '/editais/acoes/nova',
  '/editais/documentos',
  '/editais/documentos/nova',
  '/pessoas',
  '/pessoas/nova',
  '/organizacoes',
  '/organizacoes/nova',
  '/autorizacoes',
  '/autorizacoes/nova',
  '/autorizacoes/a-vencer',
  '/recepcao',
  '/decisoes',
  '/equipe',
  '/equipe/novo',
  '/equipe/perfis',
  '/equipe/perfis/novo',
  '/auditoria',
  '/dados-pessoais',
  '/dados-pessoais/retencao',
  '/dados-pessoais/sem-imagem',
];

type Tema = 'light' | 'dark';

async function entrar(page: Page) {
  await page.goto('/entrar');
  await page.getByLabel('Usuário').fill('ana');
  await page.getByLabel('Senha').fill(SENHA_SEED);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/painel$/);
}

async function aplicarTema(page: Page, tema: Tema) {
  await page.evaluate((t) => {
    document.documentElement.setAttribute('data-theme', t);
    try {
      localStorage.setItem('mn-theme', t);
    } catch {
      /* armazenamento indisponível: o atributo basta para a verificação */
    }
  }, tema);
}

async function abrir(page: Page, rota: string, tema: Tema) {
  await page.goto(rota);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await aplicarTema(page, tema);
}

/** Devolve as violações da tela (vazio = ok), para listar todas as telas de uma vez no relatório. */
async function violacoes(page: Page, contexto: string): Promise<string[]> {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
  return r.violations.map(
    (v) => `${contexto} → ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
  );
}

test.describe('T113 acessibilidade das telas do painel', () => {
  test.describe.configure({ mode: 'serial' });

  for (const tema of ['light', 'dark'] as const) {
    test(`axe em todas as telas, tema ${tema === 'light' ? 'claro' : 'escuro'}`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      // O DS anima a troca de tema (0,15 s); sem animação o axe nunca lê cores intermediárias.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await entrar(page);
      const achados: string[] = [];
      for (const rota of ROTAS) {
        await abrir(page, rota, tema);
        achados.push(...(await violacoes(page, `${rota} (${tema})`)));
      }
      expect(achados).toEqual([]);
    });
  }

  test('celular (360 px): sem rolagem lateral e sem violações nas telas de uso diário', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 360, height: 740 });
    await entrar(page);
    const achados: string[] = [];
    for (const rota of [
      '/painel',
      '/recepcao',
      '/pessoas',
      '/autorizacoes',
      '/autorizacoes/a-vencer',
    ]) {
      await abrir(page, rota, 'light');
      const semRolagemLateral = await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      );
      expect(semRolagemLateral, `${rota}: rolagem lateral em 360 px`).toBe(true);
      achados.push(...(await violacoes(page, `${rota} (360 px)`)));
    }
    expect(achados).toEqual([]);
  });

  test('teclado: Tab chega ao "ir para o conteúdo" e o foco é visível', async ({ page }) => {
    await entrar(page);
    await page.goto('/recepcao');
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await page.keyboard.press('Tab');
    const primeiro = page.locator(':focus');
    await expect(primeiro).toHaveClass(/mn-skip-link/);
    await expect(primeiro).toBeVisible();
    // Percorre os próximos foco e confirma que cada um tem contorno ou sombra de foco.
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      const visivel = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return false;
        const css = getComputedStyle(el);
        const contorno = css.outlineStyle !== 'none' && parseFloat(css.outlineWidth) > 0;
        return contorno || css.boxShadow !== 'none';
      });
      expect(visivel, `foco sem indicação visível no ${i + 1}º Tab`).toBe(true);
    }
  });
});

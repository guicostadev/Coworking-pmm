import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';

/** Exige o seed de homologação (Ana e Carla; senha em SeedService.SENHA_HOMOLOGACAO). */
const SENHA_SEED = 'homologacao-2026!';
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

async function semViolacoes(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
  expect(r.violations).toEqual([]);
}

function digitoCpf(base: number[]): number {
  const soma = base.reduce((s, d, i) => s + d * (base.length + 1 - i), 0);
  const r = (soma * 10) % 11;
  return r === 10 ? 0 : r;
}
function cpfValido(): string {
  const base = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  if (new Set(base).size === 1) base[0] = (base[0]! + 1) % 10;
  const d1 = digitoCpf(base);
  return [...base, d1, digitoCpf([...base, d1])].join('');
}

async function entrarComo(page: Page, usuario: string) {
  await page.goto('/entrar');
  await page.getByLabel('Usuário').fill(usuario);
  await page.getByLabel('Senha').fill(SENHA_SEED);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/painel$/);
}

async function paginaDe(browser: Browser, usuario: string) {
  const page = await (await browser.newContext()).newPage();
  await entrarComo(page, usuario);
  return page;
}

async function escolherPessoa(page: Page, nome: string) {
  await page.getByLabel(/Buscar pessoa/).fill(nome);
  await page.getByRole('button', { name: 'Procurar pessoa' }).click();
  await page.getByLabel('Pessoa', { exact: true }).selectOption({ index: 1 });
}

test.describe('US8 — dados pessoais (fluxos de Carla e Ana)', () => {
  const sufixo = String(Date.now()).slice(-8);

  test('imagem registrada e revogada, requisição com exportação e regra de retenção', async ({
    page,
    browser,
  }) => {
    const nome = `Teresa Teste ${sufixo}`;

    // 1. Carla cadastra a pessoa e registra, depois revoga, a autorização de imagem
    await entrarComo(page, 'carla');
    await page.goto('/pessoas/nova');
    await page.getByLabel('Nome completo').fill(nome);
    await page.getByLabel('CPF', { exact: true }).fill(cpfValido());
    await page.getByLabel('Data de nascimento').fill('1992-09-02');
    await page.getByLabel('E-mail').fill(`teresa.${sufixo}@example.com`);
    await page.getByLabel('Telefone com DDD').fill('44999998888');
    await page.getByLabel('Perfil', { exact: true }).selectOption('EMPREENDEDOR');
    await page
      .getByLabel(/Foto \(JPEG ou PNG/)
      .setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
    await page.getByRole('button', { name: 'Cadastrar', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: nome })).toBeVisible();
    const pessoaId = page.url().split('/').pop()!;

    await page
      .getByRole('navigation', { name: 'Menu principal' })
      .getByRole('link', { name: 'Dados pessoais' })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: 'Dados pessoais' })).toBeVisible();
    await escolherPessoa(page, nome);
    await expect(page).toHaveURL(new RegExp(`/dados-pessoais/${pessoaId}$`));
    await expect(page.getByText('Não autoriza', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Registrar requisição' })).toHaveCount(0);
    await semViolacoes(page);
    await page.getByRole('link', { name: 'Registrar autorização' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Registrar autorização de imagem' }),
    ).toBeVisible();
    await page.getByLabel('Data da autorização').fill(new Date().toISOString().slice(0, 10));
    await page.getByRole('button', { name: 'Registrar autorização' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Autorização de imagem registrada' }),
    ).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/dados-pessoais/${pessoaId}$`));
    await expect(page.getByText(/Autoriza desde/)).toBeVisible();
    await page.getByRole('button', { name: 'Revogar autorização' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'revogada' })).toBeVisible();
    await expect(page.getByText('Não autoriza', { exact: true })).toBeVisible();
    await semViolacoes(page);

    // 2. A pessoa que revogou aparece na lista "não autoriza imagem"
    await page.goto('/dados-pessoais');
    await page.getByRole('link', { name: 'Quem não autoriza o uso de imagem' }).click();
    await expect(page.getByRole('link', { name: nome })).toBeVisible();
    await semViolacoes(page);

    // 3. Ana registra a requisição e exporta os dados
    const ana = await paginaDe(browser, 'ana');
    await ana.goto('/dados-pessoais');
    await escolherPessoa(ana, nome);
    await ana.getByRole('link', { name: 'Registrar requisição' }).click();
    await expect(
      ana.getByRole('heading', { level: 1, name: 'Registrar requisição' }),
    ).toBeVisible();
    await semViolacoes(ana);
    await ana.getByLabel('Tipo de requisição').selectOption('PORTABILIDADE');
    await ana.getByLabel('Número do protocolo').fill(`PROT-${sufixo}`);
    await ana.getByLabel('Quem solicitou').fill(nome);
    await ana.getByRole('button', { name: 'Registrar requisição' }).click();
    await expect(
      ana.getByRole('status').filter({ hasText: 'Requisição registrada' }),
    ).toBeVisible();
    await semViolacoes(ana);
    const [arquivo] = await Promise.all([
      ana.waitForEvent('download'),
      ana.getByRole('button', { name: `Exportar dados do protocolo PROT-${sufixo}` }).click(),
    ]);
    expect(arquivo.suggestedFilename()).toBe(`dados-pessoais-${pessoaId}.json`);
    await expect(ana.getByRole('status').filter({ hasText: 'registrada no log' })).toBeVisible();

    // 4. A exportação ficou no log de auditoria
    await ana.goto('/auditoria');
    await ana.getByLabel(/Ação/).fill('dados.exportar');
    await expect(ana.getByRole('row', { name: /dados\.exportar/ }).first()).toBeVisible();

    // 5. Ana ajusta uma regra de retenção
    await ana.goto('/dados-pessoais/retencao');
    await expect(ana.getByRole('heading', { level: 1, name: 'Retenção de dados' })).toBeVisible();
    await semViolacoes(ana);
    await ana.getByRole('link', { name: /Editar regra: Foto do rosto/ }).click();
    await expect(ana).toHaveURL(/\/dados-pessoais\/retencao\/FOTO_ROSTO\/editar$/);
    await ana.getByLabel('Prazo em dias').fill('400');
    await ana.getByRole('button', { name: 'Salvar regra' }).click();
    await expect(ana).toHaveURL(/\/dados-pessoais\/retencao$/);
    await expect(
      ana.getByRole('status').filter({ hasText: 'Regra de retenção atualizada' }),
    ).toBeVisible();
    await expect(ana.getByRole('row', { name: /Foto do rosto/ })).toContainText('400 dias');
  });
});

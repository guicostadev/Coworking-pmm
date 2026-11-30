import AxeBuilder from '@axe-core/playwright';
import { expect, request, test, type Page } from '@playwright/test';

/** Exige o seed de homologação (Ana; senha em SeedService.SENHA_HOMOLOGACAO). */
const SENHA_SEED = 'homologacao-2026!';
const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:8025';

async function semViolacoes(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
  expect(r.violations).toEqual([]);
}

async function entrar(page: Page, usuario: string, senha: string) {
  await page.goto('/entrar');
  await page.getByLabel('Usuário').fill(usuario);
  await page.getByLabel('Senha').fill(senha);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

/** Lê a senha provisória da mensagem mais recente para o e-mail (Mailpit de homologação). */
async function senhaProvisoria(email: string): Promise<string> {
  const api = await request.newContext();
  try {
    for (let i = 0; i < 20; i++) {
      const busca = await api.get(
        `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
      );
      const msgs = (await busca.json()).messages ?? [];
      if (msgs.length > 0) {
        const m = await (await api.get(`${MAILPIT}/api/v1/message/${msgs[0].ID}`)).json();
        const achou = String(m.Text ?? '').match(/Senha provisória:\s*(\S+)/);
        if (achou) return achou[1]!;
      }
      await new Promise((r) => setTimeout(r, 500));
    }
  } finally {
    await api.dispose();
  }
  throw new Error('A senha provisória não chegou ao Mailpit');
}

test.describe('US6 — equipe e perfis (fluxo de Ana)', () => {
  const sufixo = String(Date.now()).slice(-8);

  test('cria servidor, troca obrigatória de senha, perfil Auditoria, último administrador e log', async ({
    page,
    browser,
  }) => {
    const usuario = `aud${sufixo}`;
    const email = `aud.${sufixo}@example.com`;
    const nomePerfil = `Auditoria ${sufixo}`;

    await entrar(page, 'ana', SENHA_SEED);
    await expect(page).toHaveURL(/\/painel$/);

    // 1. Cria a conta com perfil Atendimento; a senha provisória chega por e-mail
    await page
      .getByRole('navigation', { name: 'Menu principal' })
      .getByRole('link', { name: 'Equipe', exact: true })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: 'Equipe' })).toBeVisible();
    await semViolacoes(page);
    await page.getByRole('link', { name: 'Novo servidor' }).click();
    await page.getByLabel('Usuário').fill(usuario);
    await page.getByLabel('Nome completo').fill(`Auditor Teste ${sufixo}`);
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Atendimento', { exact: true }).check();
    await semViolacoes(page);
    await page.getByRole('button', { name: 'Criar servidor' }).click();
    // Diagnóstico: se o formulário mostrar erro, a falha traz o texto do alerta.
    await Promise.race([
      page.waitForURL(/\/equipe$/, { timeout: 20_000 }),
      page
        .getByRole('alert')
        .first()
        .waitFor({ timeout: 20_000 })
        .then(async () => {
          throw new Error(
            `Criar servidor falhou: ${await page.getByRole('alert').first().innerText()}`,
          );
        }),
    ]);
    await expect(page).toHaveURL(/\/equipe$/);
    const linha = page
      .getByRole('row')
      .filter({ has: page.getByRole('cell', { name: usuario, exact: true }) });
    await expect(linha).toContainText('Atendimento');
    await expect(linha).toContainText('Senha provisória');

    // 2. No primeiro acesso a troca de senha é obrigatória
    const contexto = await browser.newContext();
    const novo = await contexto.newPage();
    await entrar(novo, usuario, await senhaProvisoria(email));
    await expect(novo).toHaveURL(/\/trocar-senha/);
    await contexto.close();

    // 3. Perfil "Auditoria" só com ver_log_auditoria
    await page.goto('/equipe/perfis');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Perfis e permissões' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Novo perfil' }).click();
    await expect(page).toHaveURL(/\/equipe\/perfis\/novo$/);
    await page.getByLabel('Nome do perfil').fill(nomePerfil);
    await page.getByLabel('Ver o log de auditoria').check();
    await semViolacoes(page);
    await page.getByRole('button', { name: 'Criar perfil' }).click();
    await expect(page).toHaveURL(/\/equipe\/perfis$/);
    await expect(page.getByRole('status').filter({ hasText: 'Perfil criado' })).toBeVisible();
    await expect(page.getByRole('row', { name: new RegExp(nomePerfil) })).toBeVisible();

    // 4. A única Administradora não pode perder o próprio perfil
    await page.goto('/equipe');
    const ana = page
      .getByRole('row')
      .filter({ has: page.getByRole('cell', { name: 'ana', exact: true }) });
    await ana.getByRole('link', { name: /Alterar perfis de/ }).click();
    await expect(page).toHaveURL(/\/equipe\/[^/]+\/editar$/);
    await page.getByLabel('Administrador', { exact: true }).uncheck();
    await page.getByLabel('Recepção', { exact: true }).check();
    await page.getByRole('button', { name: 'Salvar perfis' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: /ao menos um administrador/i }),
    ).toBeVisible();

    // 5. Desativa a conta nova
    await page.goto('/equipe');
    await page
      .getByRole('button', { name: new RegExp(`Desativar Auditor Teste ${sufixo}`) })
      .click();
    await expect(page.getByRole('status').filter({ hasText: 'Conta desativada' })).toBeVisible();
    await expect(
      page.getByRole('row').filter({ has: page.getByRole('cell', { name: usuario, exact: true }) }),
    ).toContainText('Desativado');
    await semViolacoes(page);

    // 6. O log registra a criação da conta e do perfil
    await page.goto('/auditoria');
    await page.getByLabel(/Ação/).fill('servidor.criar');
    await expect(page.getByRole('row', { name: /servidor\.criar/ }).first()).toBeVisible();
    await page.getByLabel(/Ação/).fill('perfil.criar');
    await expect(page.getByRole('row', { name: /perfil\.criar/ }).first()).toBeVisible();
    await semViolacoes(page);
  });
});

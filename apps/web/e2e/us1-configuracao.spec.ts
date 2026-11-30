import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Exige o seed de homologação (Ana, Administradora; horário padrão do README; Regimento e Termo). */
const SENHA_SEED = 'homologacao-2026!';

async function semViolacoes(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
  expect(r.violations).toEqual([]);
}

async function entrarComoAna(page: Page) {
  await page.goto('/entrar');
  await page.getByLabel('Usuário').fill('ana');
  await page.getByLabel('Senha').fill(SENHA_SEED);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/painel$/);
}

/** CNPJ numérico válido e único por execução (o teste não depende de banco limpo). */
function cnpjValido(): string {
  const base = String(Math.floor(Math.random() * 1e8)).padStart(8, '0') + '0001';
  const dv = (digitos: string) => {
    const pesos =
      digitos.length === 12
        ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
        : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = digitos.split('').reduce((s, d, i) => s + Number(d) * pesos[i]!, 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  const d1 = dv(base);
  const d2 = dv(`${base}${d1}`);
  return `${base}${d1}${d2}`;
}

test.describe('US1 — configuração do coworking e dos editais (fluxo de Ana)', () => {
  const sufixo = String(Date.now()).slice(-8);

  test('horário do README, exceção, programa, edital, modalidades e ação', async ({ page }) => {
    await entrarComoAna(page);
    await expect(
      page
        .getByRole('navigation', { name: 'Menu principal' })
        .getByRole('link', { name: 'Coworking' }),
    ).toBeVisible();

    // 1. Funcionamento: turnos do README e fechamento em uma data
    await page
      .getByRole('navigation', { name: 'Menu principal' })
      .getByRole('link', { name: 'Coworking' })
      .click();
    await expect(page).toHaveURL(/\/coworking\/funcionamento$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Funcionamento' })).toBeVisible();
    const turnos = page.getByRole('table', { name: 'Turnos do horário em vigor' });
    await expect(
      turnos.getByRole('row', { name: /Segunda-feira Manhã 08:00 12:00/ }),
    ).toBeVisible();
    await expect(
      turnos.getByRole('row', { name: /Segunda-feira Noite 18:00 22:00 Exige reserva/ }),
    ).toBeVisible();
    await semViolacoes(page);

    const diaDaExcecao = `2031-12-${String(10 + (Number(sufixo) % 15))}`;
    await page.getByRole('link', { name: 'Nova exceção' }).click();
    await expect(page).toHaveURL(/\/coworking\/funcionamento\/excecoes\/nova$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Nova exceção' })).toBeVisible();
    await semViolacoes(page);
    await page.getByLabel('Data', { exact: true }).fill(diaDaExcecao);
    await page.getByLabel('Motivo').fill('Ponto facultativo');
    await page.getByRole('button', { name: 'Registrar exceção' }).click();
    await expect(page).toHaveURL(/\/coworking\/funcionamento$/);
    await expect(page.getByRole('status')).toContainText('Exceção registrada');

    // Espaços e feriados abrem e são acessíveis
    await page
      .getByRole('navigation', { name: 'Coworking' })
      .getByRole('link', { name: 'Espaços de trabalho' })
      .click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Espaços de trabalho' }),
    ).toBeVisible();
    await expect(page.getByRole('table', { name: 'Espaços de trabalho' })).toBeVisible();
    await semViolacoes(page);
    await page
      .getByRole('navigation', { name: 'Coworking' })
      .getByRole('link', { name: 'Feriados' })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: 'Feriados' })).toBeVisible();
    await semViolacoes(page);

    // 2. Programa, edital de 40 vagas e a modalidade "Residente 3x"
    await page
      .getByRole('navigation', { name: 'Menu principal' })
      .getByRole('link', { name: 'Editais e ações' })
      .click();
    await page
      .getByRole('navigation', { name: 'Editais e ações' })
      .getByRole('link', { name: 'Programas' })
      .click();
    const programa = `Impulso Maringá ${sufixo}`;
    await page.getByRole('link', { name: 'Novo programa' }).click();
    await expect(page).toHaveURL(/\/editais\/programas\/novo$/);
    await page.getByLabel('Nome', { exact: true }).fill(programa);
    await page.getByRole('button', { name: 'Cadastrar programa' }).click();
    await expect(page).toHaveURL(/\/editais\/programas$/);
    await expect(
      page
        .getByRole('table', { name: 'Programas' })
        .getByRole('cell', { name: programa, exact: true }),
    ).toBeVisible();
    await semViolacoes(page);

    await page
      .getByRole('navigation', { name: 'Editais e ações' })
      .getByRole('link', { name: 'Editais' })
      .click();
    await page.getByRole('link', { name: 'Novo edital' }).click();
    await expect(page).toHaveURL(/\/editais\/lista\/novo$/);
    await page.getByLabel('Programa', { exact: true }).selectOption({ label: programa });
    await page.getByLabel('Número', { exact: true }).fill(sufixo);
    await page.getByLabel('Vigência: início').fill('2026-01-01');
    await page.getByLabel('Vigência: fim').fill('2030-12-31');
    await page.getByLabel('Vagas do edital').fill('40');
    await page.getByRole('button', { name: 'Cadastrar edital' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: new RegExp(`Edital ${sufixo}/`) }),
    ).toBeVisible();

    await page.getByRole('link', { name: 'Nova modalidade' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Nova modalidade' })).toBeVisible();
    const nova = page.getByRole('form', { name: 'Modalidade nova' });
    await nova.getByLabel('Nome da modalidade').fill('Residente 3x');
    await nova.getByLabel('Frequência mínima (dias por semana)').fill('3');
    await nova.getByLabel('Carga horária semanal (horas)').fill('12');
    await nova.getByLabel('Vagas da modalidade').fill('20');
    await nova.getByRole('checkbox', { name: 'Manhã' }).check();
    await nova.getByRole('checkbox', { name: 'Tarde' }).check();
    await nova.getByRole('button', { name: 'Cadastrar modalidade' }).click();
    await expect(page.getByRole('status')).toContainText('Modalidade criada');
    await expect(
      page
        .getByRole('table', { name: 'Modalidades do edital' })
        .getByRole('cell', { name: 'Residente 3x', exact: true }),
    ).toBeVisible();

    // 3. Carga de 60 h só no turno da manhã: a API recusa e a tela explica
    await page.getByRole('link', { name: 'Nova modalidade' }).click();
    const outra = page.getByRole('form', { name: 'Modalidade nova' });
    await outra.getByLabel('Nome da modalidade').fill('Intensiva');
    await outra.getByLabel('Frequência mínima (dias por semana)').fill('5');
    await outra.getByLabel('Carga horária semanal (horas)').fill('60');
    await outra.getByLabel('Vagas da modalidade').fill('10');
    await outra.getByRole('checkbox', { name: 'Manhã' }).check();
    await outra.getByRole('button', { name: 'Cadastrar modalidade' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'não cabe nos turnos' })).toBeVisible();
    await semViolacoes(page);

    // 4. Instituição (o cadastro pela tela é da US2: aqui entra pela API) e a ação do curso
    const instituicao = `Faculdade Exemplo ${sufixo}`;
    const criada = await page.request.post('/api/v1/organizacoes', {
      headers: { 'X-Coworking-CSRF': '1' },
      data: { tipo: 'INSTITUICAO', cnpj: cnpjValido(), razaoSocial: instituicao },
    });
    expect(criada.ok()).toBe(true);

    await page
      .getByRole('navigation', { name: 'Editais e ações' })
      .getByRole('link', { name: 'Ações' })
      .click();
    await page.getByRole('link', { name: 'Nova ação' }).click();
    await expect(page).toHaveURL(/\/editais\/acoes\/nova$/);
    await page.getByLabel('Nome', { exact: true }).fill(`Curso de programação — turma ${sufixo}`);
    await page.getByLabel('Instituição', { exact: true }).selectOption({ label: instituicao });
    await page.getByLabel('Período: início').fill('2027-03-03');
    await page.getByLabel('Período: fim').fill('2027-06-30');
    await page.getByLabel('Vagas', { exact: true }).fill('25');
    await page.getByRole('checkbox', { name: /Terça-feira — Noite/ }).check();
    await page.getByRole('checkbox', { name: /Quinta-feira — Noite/ }).check();
    await page.getByRole('button', { name: 'Cadastrar ação' }).click();
    await expect(
      page
        .getByRole('table', { name: 'Ações cadastradas' })
        .getByRole('row', { name: new RegExp(`turma ${sufixo}.*${instituicao}`) }),
    ).toBeVisible();
    await semViolacoes(page);

    // Documentos normativos do seed: Regimento vigente
    await page
      .getByRole('navigation', { name: 'Editais e ações' })
      .getByRole('link', { name: 'Documentos normativos' })
      .click();
    await expect(
      page
        .getByRole('table', { name: 'Documentos normativos em vigor' })
        .getByRole('row', { name: /Decreto nº 1846\/2026/ }),
    ).toBeVisible();
    await semViolacoes(page);
  });
});

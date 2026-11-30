import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Exige o seed de homologação (Carla, Atendimento; senha em SeedService.SENHA_HOMOLOGACAO). */
const SENHA_SEED = 'homologacao-2026!';

/** PNG de 1×1 pixel: basta para o envio da foto e do termo. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);
const imagem = (nome: string) => ({ name: nome, mimeType: 'image/png', buffer: PNG });

async function semViolacoes(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
  expect(r.violations).toEqual([]);
}

function digitoCpf(base: number[]): number {
  const soma = base.reduce((s, d, i) => s + d * (base.length + 1 - i), 0);
  const r = (soma * 10) % 11;
  return r === 10 ? 0 : r;
}
/** CPF válido e único por execução (o teste não depende de banco limpo). */
function cpfValido(): string {
  const base = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  if (new Set(base).size === 1) base[0] = (base[0]! + 1) % 10;
  const d1 = digitoCpf(base);
  const d2 = digitoCpf([...base, d1]);
  return [...base, d1, d2].join('');
}
function cnpjValido(): string {
  const base = String(Math.floor(Math.random() * 1e8)).padStart(8, '0') + '0001';
  const dv = (d: string) => {
    const pesos =
      d.length === 12
        ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
        : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const r = d.split('').reduce((s, c, i) => s + Number(c) * pesos[i]!, 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = dv(base);
  return `${base}${d1}${dv(`${base}${d1}`)}`;
}
const haAnos = (anos: number) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - anos);
  d.setDate(d.getDate() - 2); // folga: o aniversário nunca cai "hoje" no teste
  return d.toISOString().slice(0, 10);
};

async function entrarComoCarla(page: Page) {
  await page.goto('/entrar');
  await page.getByLabel('Usuário').fill('carla');
  await page.getByLabel('Senha').fill(SENHA_SEED);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/painel$/);
}

async function preencherPessoa(
  page: Page,
  d: { nome: string; cpf: string; nascimento: string; email: string; foto?: boolean },
) {
  await page.getByLabel('Nome completo').fill(d.nome);
  await page.getByLabel('CPF', { exact: true }).fill(d.cpf);
  await page.getByLabel('Data de nascimento').fill(d.nascimento);
  await page.getByLabel('E-mail').fill(d.email);
  await page.getByLabel('Telefone com DDD').fill('44999998888');
  await page.getByLabel('Perfil', { exact: true }).selectOption('EMPREENDEDOR');
  if (d.foto) await page.getByLabel(/Foto \(JPEG ou PNG/).setInputFiles(imagem('foto.png'));
}

test.describe('US2 — pessoas e organizações (fluxo de Carla)', () => {
  const sufixo = String(Date.now()).slice(-8);
  const menu = (page: Page) => page.getByRole('navigation', { name: 'Menu principal' });

  test('pessoa adulta, CPF repetido, menor com termo e startup com responsável', async ({
    page,
  }) => {
    await entrarComoCarla(page);
    const cpf = cpfValido();
    const nome = `Maria Teste ${sufixo}`;

    // 1. Pessoa adulta com foto: "Sem autorização" e CPF mascarado na lista
    await menu(page).getByRole('link', { name: 'Pessoas' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Pessoas' })).toBeVisible();
    await semViolacoes(page);
    await page.getByRole('link', { name: 'Cadastrar pessoa' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Cadastrar pessoa' })).toBeVisible();
    await semViolacoes(page);
    await preencherPessoa(page, {
      nome,
      cpf,
      nascimento: haAnos(30),
      email: `maria.${sufixo}@example.com`,
      foto: true,
    });
    await page.getByRole('button', { name: 'Cadastrar', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: nome })).toBeVisible();
    await expect(page.getByText('Sem autorização')).toBeVisible();
    await expect(page.getByRole('img', { name: `Foto de ${nome}` })).toBeVisible();
    await semViolacoes(page);

    await menu(page).getByRole('link', { name: 'Pessoas' }).click();
    await page.getByLabel('Nome, CPF, e-mail ou projeto').fill(nome);
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    const linha = page.getByRole('row', { name: new RegExp(nome) });
    await expect(linha).toBeVisible();
    await expect(linha).toContainText(/\*\*\*\.\d{3}\.\d{3}-\*\*/);
    await expect(linha).not.toContainText(cpf);
    await expect(linha).toContainText('Sem autorização');
    await semViolacoes(page);

    // 2. Mesmo CPF de novo: aviso com o botão "Abrir cadastro existente"
    await page.getByRole('link', { name: 'Cadastrar pessoa' }).click();
    await preencherPessoa(page, {
      nome: `Outra ${sufixo}`,
      cpf,
      nascimento: haAnos(30),
      email: `outra.${sufixo}@example.com`,
    });
    await page.getByRole('button', { name: 'Cadastrar', exact: true }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'Já existe uma pessoa com este CPF' }),
    ).toBeVisible();
    await semViolacoes(page);
    await page.getByRole('link', { name: 'Abrir cadastro existente' }).click();
    await expect(page.getByRole('heading', { level: 1, name: nome })).toBeVisible();

    // 3. Menor de 17 anos: aguarda o termo; registrar o termo libera o cadastro
    const nomeMenor = `Joana Menor ${sufixo}`;
    await menu(page).getByRole('link', { name: 'Pessoas' }).click();
    await page.getByRole('link', { name: 'Cadastrar pessoa' }).click();
    await preencherPessoa(page, {
      nome: nomeMenor,
      cpf: cpfValido(),
      nascimento: haAnos(17),
      email: `joana.${sufixo}@example.com`,
    });
    await page.getByRole('button', { name: 'Cadastrar', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: nomeMenor })).toBeVisible();
    await expect(page.getByText('Aguardando termo do responsável')).toBeVisible();
    await semViolacoes(page);
    await page.getByRole('link', { name: 'Registrar termo' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Registrar termo do responsável' }),
    ).toBeVisible();
    await semViolacoes(page);
    const termo = page.getByRole('form', { name: 'Termo do responsável' });
    await termo.getByLabel('Nome do responsável').fill('Responsável Teste');
    await termo.getByLabel('CPF do responsável').fill(cpfValido());
    await termo.getByLabel('Parentesco').fill('Mãe');
    await termo.getByLabel(/Termo assinado/).setInputFiles(imagem('termo.png'));
    await termo.getByRole('button', { name: 'Registrar termo' }).click();
    await expect(page.getByRole('status')).toContainText('Termo do responsável registrado');
    await expect(page.getByText(/Registrado em .* por Responsável Teste \(Mãe\)/)).toBeVisible();

    // 4. Startup com CNPJ válido e a pessoa como responsável
    const razao = `Startup Exemplo ${sufixo}`;
    await menu(page).getByRole('link', { name: 'Organizações' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Organizações' })).toBeVisible();
    await page.getByRole('link', { name: 'Cadastrar organização' }).click();
    await expect(page).toHaveURL(/\/organizacoes\/nova$/);
    await page.getByLabel('Tipo', { exact: true }).selectOption('STARTUP');
    await page.getByLabel('CNPJ', { exact: true }).fill(cnpjValido());
    await page.getByLabel('Razão social', { exact: true }).fill(razao);
    await page.getByRole('button', { name: 'Cadastrar organização' }).click();
    await expect(page).toHaveURL(/\/organizacoes$/);
    await page.getByRole('link', { name: razao }).click();
    await expect(page.getByRole('heading', { level: 1, name: razao })).toBeVisible();
    await page.getByRole('link', { name: 'Vincular pessoa' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Vincular pessoa' })).toBeVisible();
    await page.getByLabel('Nome, e-mail ou projeto da pessoa').fill(nome);
    await page.getByRole('button', { name: 'Procurar' }).click();
    await page.getByLabel('Pessoa', { exact: true }).selectOption({ index: 1 });
    await page.getByLabel('Papel').selectOption('RESPONSAVEL');
    await page.getByRole('button', { name: 'Vincular' }).click();
    await expect(page.getByRole('status')).toContainText('Pessoa vinculada');
    await expect(
      page
        .getByRole('table', { name: 'Vínculos em vigor' })
        .getByRole('row', { name: new RegExp(`${nome}.*Responsável`) }),
    ).toBeVisible();
    await semViolacoes(page);

    // 5. Edição em tela própria: organização (CNPJ travado) e pessoa (CPF travado)
    await page.getByRole('link', { name: 'Editar organização' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Editar organização' })).toBeVisible();
    await expect(page.getByLabel('CNPJ', { exact: true })).toBeDisabled();
    await semViolacoes(page);
    await page.getByLabel('Razão social').fill(`${razao} Ltda`);
    await page.getByRole('button', { name: 'Salvar organização' }).click();
    await expect(page.getByRole('status')).toContainText('Organização atualizada');
    await expect(page.getByRole('heading', { level: 1, name: `${razao} Ltda` })).toBeVisible();

    await page.getByRole('link', { name: nome }).first().click();
    await page.getByRole('link', { name: 'Editar pessoa' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Editar pessoa' })).toBeVisible();
    await expect(page.getByLabel('CPF', { exact: true })).toBeDisabled();
    await semViolacoes(page);
    await page.getByLabel('Projeto (opcional)', { exact: true }).fill(`Projeto ${sufixo}`);
    await page.getByRole('button', { name: 'Salvar pessoa' }).click();
    await expect(page.getByRole('status')).toContainText('Cadastro atualizado');

    await menu(page).getByRole('link', { name: 'Organizações' }).click();
    await expect(page.getByRole('row', { name: new RegExp(`${razao}.*${nome}`) })).toBeVisible();
    await semViolacoes(page);
  });
});

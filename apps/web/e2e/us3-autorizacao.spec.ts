import AxeBuilder from '@axe-core/playwright';
import { expect, request, test, type Browser, type Page } from '@playwright/test';

/** Exige o seed de homologação (Ana, Carla, Rafael e Bruno; senha em SeedService.SENHA_HOMOLOGACAO). */
const SENHA_SEED = 'homologacao-2026!';
const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:8025';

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
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  await entrarComo(page, usuario);
  return page;
}

/** Ana prepara programa, edital e modalidade pela API (a configuração já é coberta pelo E2E da US1). */
async function prepararEdital(baseURL: string, sufixo: string) {
  const api = await request.newContext({
    baseURL,
    extraHTTPHeaders: { 'X-Coworking-CSRF': '1' },
  });
  const login = await api.post('/api/v1/auth/sign-in/username', {
    data: { usuario: 'ana', senha: SENHA_SEED },
  });
  expect(login.status()).toBe(200);
  const programa = `Impulso E2E ${sufixo}`;
  const p = await api.post('/api/v1/programas', { data: { nome: programa } });
  expect(p.status()).toBe(201);
  const ano = new Date().getFullYear();
  const e = await api.post('/api/v1/editais', {
    data: {
      programaId: (await p.json()).id,
      numero: sufixo.slice(-4),
      ano,
      link: 'https://exemplo.gov.br/edital',
      vigenciaInicio: `${ano}-01-01`,
      vigenciaFim: `${ano + 1}-12-31`,
      vagasTotal: 10,
    },
  });
  expect(e.status()).toBe(201);
  const m = await api.post(`/api/v1/editais/${(await e.json()).id}/modalidades`, {
    data: {
      nome: 'Residente 3x',
      frequenciaMinDias: 3,
      cargaHorariaSemanalMin: 1200,
      turnos: ['Manhã', 'Tarde'],
      vagas: 5,
    },
  });
  expect(m.status()).toBe(201);
  await api.dispose();
  return { rotulo: `${sufixo.slice(-4)}/${ano} — ${programa}` };
}

/** Lê o código de 6 dígitos da mensagem mais recente para o e-mail (Mailpit de homologação). */
async function codigoPorEmail(email: string): Promise<string> {
  const api = await request.newContext();
  try {
    for (let i = 0; i < 20; i++) {
      const busca = await api.get(
        `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
      );
      const msgs = (await busca.json()).messages ?? [];
      if (msgs.length > 0) {
        const m = await (await api.get(`${MAILPIT}/api/v1/message/${msgs[0].ID}`)).json();
        const achou = String(m.Text ?? '').match(/\b(\d{6})\b/);
        if (achou) return achou[1]!;
      }
      await new Promise((r) => setTimeout(r, 500));
    }
  } finally {
    await api.dispose();
  }
  throw new Error('O código não chegou ao Mailpit');
}

test.describe('US3 — autorização, aprovação, aceite no terminal e recepção', () => {
  const sufixo = String(Date.now()).slice(-8);

  test('Carla emite, Rafael aprova, aceite no terminal e Bruno consulta', async ({
    page,
    browser,
    baseURL,
  }) => {
    const edital = await prepararEdital(baseURL!, sufixo);
    const nome = `Paula Teste ${sufixo}`;
    const email = `paula.${sufixo}@example.com`;

    // 1. Carla cadastra a pessoa e emite a autorização
    await entrarComo(page, 'carla');
    await page.goto('/pessoas/nova');
    await page.getByLabel('Nome completo').fill(nome);
    await page.getByLabel('CPF', { exact: true }).fill(cpfValido());
    await page.getByLabel('Data de nascimento').fill('1990-05-10');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Telefone com DDD').fill('44999998888');
    await page.getByLabel('Perfil', { exact: true }).selectOption('EMPREENDEDOR');
    await page
      .getByLabel(/Foto \(JPEG ou PNG/)
      .setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
    await page.getByRole('button', { name: 'Cadastrar', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: nome })).toBeVisible();

    await page.goto('/autorizacoes/nova');
    await expect(page.getByRole('heading', { level: 1, name: 'Emitir autorização' })).toBeVisible();
    await semViolacoes(page);
    await page.getByLabel(/Buscar pessoa titular/).fill(nome);
    await page.getByRole('button', { name: 'Procurar pessoa titular' }).click();
    await page.getByLabel('Pessoa titular', { exact: true }).selectOption({ index: 1 });
    await page.getByLabel('Edital', { exact: true }).selectOption({ label: edital.rotulo });
    await page.getByLabel('Modalidade', { exact: true }).selectOption({ label: 'Residente 3x' });
    await page.getByRole('button', { name: 'Emitir autorização' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: `Autorização de ${nome}` }),
    ).toBeVisible();
    const urlDaAutorizacao = page.url();

    await page.getByRole('link', { name: 'Indicar pessoa' }).click();
    await expect(page).toHaveURL(/\/autorizacoes\/[^/]+\/indicar$/);
    await page.getByLabel(/Buscar pessoa a indicar/).fill(nome);
    await page.getByRole('button', { name: 'Procurar pessoa a indicar' }).click();
    await page.getByLabel('Pessoa a indicar', { exact: true }).selectOption({ index: 1 });
    await page.getByRole('button', { name: 'Indicar', exact: true }).click();
    await expect(page).toHaveURL(urlDaAutorizacao);
    await expect(page.getByRole('status').filter({ hasText: 'Pessoa indicada' })).toBeVisible();
    await expect(page.getByText('Aguardando aprovação').first()).toBeVisible();
    await semViolacoes(page);

    // 2. Rafael aprova a indicação
    const rafael = await paginaDe(browser, 'rafael');
    await rafael.goto('/autorizacoes');
    await expect(rafael.getByRole('heading', { level: 1, name: 'Autorizações' })).toBeVisible();
    await rafael.getByRole('link', { name: nome }).click();
    await rafael.getByRole('button', { name: `Aprovar ${nome}` }).click();
    await expect(
      rafael.getByRole('status').filter({ hasText: 'Indicação aprovada' }),
    ).toBeVisible();
    await semViolacoes(rafael);

    // 3. Aceite no terminal, em tela pequena de celular/tablet
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(urlDaAutorizacao);
    await page.getByRole('link', { name: `Registrar aceite de ${nome}` }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: /Aceite do Regimento/ }),
    ).toBeVisible();
    await page.getByRole('button', { name: /Começar/ }).click();
    await expect(page.getByLabel('Código de 6 dígitos')).toBeVisible();
    const semRolagemLateral = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
    expect(semRolagemLateral).toBe(true);
    await semViolacoes(page);
    await page.getByLabel(/Li e concordo/).check();
    await page.getByLabel('Código de 6 dígitos').fill(await codigoPorEmail(email));
    await page.getByRole('button', { name: 'Confirmar aceite' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Aceite registrado' })).toBeVisible();

    // 4. Bruno consulta na recepção
    const bruno = await paginaDe(browser, 'bruno');
    await bruno.goto('/recepcao');
    await semViolacoes(bruno);
    await bruno.getByLabel('Nome ou CPF').fill(nome);
    await bruno.getByRole('button', { name: 'Consultar', exact: true }).click();
    await expect(bruno.getByText('Acesso liberado')).toBeVisible();
    await expect(bruno.getByRole('img', { name: `Foto de ${nome}` })).toBeVisible();
    await expect(bruno.getByText('Residente 3x')).toBeVisible();
    await semViolacoes(bruno);
  });
  test('aceite via SEI: Carla registra o processo e Rafael aprova o aceite (quickstart US3, passo 5)', async ({
    page,
    browser,
    baseURL,
  }) => {
    const edital = await prepararEdital(baseURL!, `${sufixo}s`);
    const nome = `Sônia Teste ${sufixo}`;

    await entrarComo(page, 'carla');
    await page.goto('/pessoas/nova');
    await page.getByLabel('Nome completo').fill(nome);
    await page.getByLabel('CPF', { exact: true }).fill(cpfValido());
    await page.getByLabel('Data de nascimento').fill('1988-02-20');
    await page.getByLabel('E-mail').fill(`sonia.${sufixo}@example.com`);
    await page.getByLabel('Telefone com DDD').fill('44999997777');
    await page.getByLabel('Perfil', { exact: true }).selectOption('EMPREENDEDOR');
    await page
      .getByLabel(/Foto \(JPEG ou PNG/)
      .setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
    await page.getByRole('button', { name: 'Cadastrar', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: nome })).toBeVisible();

    await page.goto('/autorizacoes/nova');
    await page.getByLabel(/Buscar pessoa titular/).fill(nome);
    await page.getByRole('button', { name: 'Procurar pessoa titular' }).click();
    await page.getByLabel('Pessoa titular', { exact: true }).selectOption({ index: 1 });
    await page.getByLabel('Edital', { exact: true }).selectOption({ label: edital.rotulo });
    await page.getByLabel('Modalidade', { exact: true }).selectOption({ label: 'Residente 3x' });
    await page.getByRole('button', { name: 'Emitir autorização' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: `Autorização de ${nome}` }),
    ).toBeVisible();
    const urlDaAutorizacao = page.url();
    await page.getByRole('link', { name: 'Indicar pessoa' }).click();
    await expect(page).toHaveURL(/\/autorizacoes\/[^/]+\/indicar$/);
    await page.getByLabel(/Buscar pessoa a indicar/).fill(nome);
    await page.getByRole('button', { name: 'Procurar pessoa a indicar' }).click();
    await page.getByLabel('Pessoa a indicar', { exact: true }).selectOption({ index: 1 });
    await page.getByRole('button', { name: 'Indicar', exact: true }).click();
    await expect(page).toHaveURL(urlDaAutorizacao);
    await expect(page.getByRole('status').filter({ hasText: 'Pessoa indicada' })).toBeVisible();

    const rafael = await paginaDe(browser, 'rafael');
    await rafael.goto(urlDaAutorizacao);
    await rafael.getByRole('button', { name: `Aprovar ${nome}`, exact: true }).click();
    await expect(
      rafael.getByRole('status').filter({ hasText: 'Indicação aprovada' }),
    ).toBeVisible();

    // Carla registra o processo SEI; o aceite fica aguardando o gestor.
    await page.goto(urlDaAutorizacao);
    await page.getByRole('button', { name: `Registrar aceite via SEI de ${nome}` }).click();
    await page.getByLabel(`Número do processo SEI de ${nome}`).fill('invalido');
    await page.getByRole('button', { name: 'Registrar aceite via SEI' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'processo' })).toBeVisible();
    await page.getByLabel(`Número do processo SEI de ${nome}`).fill('2026.0001/000001-0');
    await page.getByRole('button', { name: 'Registrar aceite via SEI' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Aceite via SEI registrado' }),
    ).toBeVisible();
    await expect(page.getByText('Aceite SEI aguardando o gestor')).toBeVisible();
    await expect(page.getByText('Processo 2026.0001/000001-0')).toBeVisible();
    // Carla não aprova o próprio registro: a decisão é do Autorizador.
    await expect(page.getByRole('button', { name: `Aprovar aceite de ${nome}` })).toHaveCount(0);
    await semViolacoes(page);

    const bruno = await paginaDe(browser, 'bruno');
    await bruno.goto('/recepcao');
    await bruno.getByLabel('Nome ou CPF').fill(nome);
    await bruno.getByRole('button', { name: 'Consultar', exact: true }).click();
    await expect(
      bruno.getByText('Aguardando aprovação do aceite pelo gestor').first(),
    ).toBeVisible();

    // Rafael recusa uma vez (com motivo), Carla registra de novo e Rafael aprova.
    await rafael.goto(urlDaAutorizacao);
    await rafael.getByRole('button', { name: `Recusar aceite de ${nome}` }).click();
    await rafael
      .getByLabel(`Motivo da recusa do aceite de ${nome}`)
      .fill('Processo não localizado');
    await rafael.getByRole('button', { name: 'Confirmar recusa do aceite' }).click();
    await expect(rafael.getByRole('status').filter({ hasText: 'Aceite recusado' })).toBeVisible();
    await page.goto(urlDaAutorizacao);
    await expect(page.getByText(/Aceite recusado: Processo não localizado/)).toBeVisible();
    await page.getByRole('button', { name: `Registrar aceite via SEI de ${nome}` }).click();
    await page.getByLabel(`Número do processo SEI de ${nome}`).fill('2026.0002/000002-0');
    await page.getByRole('button', { name: 'Registrar aceite via SEI' }).click();
    await expect(page.getByText('Processo 2026.0002/000002-0')).toBeVisible();

    await rafael.goto(urlDaAutorizacao);
    await rafael.getByRole('button', { name: `Aprovar aceite de ${nome}` }).click();
    await expect(rafael.getByRole('status').filter({ hasText: 'Aceite aprovado' })).toBeVisible();
    await expect(rafael.getByText('Aceite registrado (SEI)')).toBeVisible();
    await semViolacoes(rafael);

    await bruno.getByRole('button', { name: 'Consultar', exact: true }).click();
    await expect(bruno.getByText('Acesso liberado')).toBeVisible();
  });
});

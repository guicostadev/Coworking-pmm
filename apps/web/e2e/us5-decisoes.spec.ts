import AxeBuilder from '@axe-core/playwright';
import { expect, request, test, type APIRequestContext, type Page } from '@playwright/test';

/** Exige o seed de homologação (Ana, Carla, Rafael e Bruno; senha em SeedService.SENHA_HOMOLOGACAO). */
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

/** Data de hoje em America/Sao_Paulo (a mesma do servidor) somada a `dias`. */
function emDias(dias: number): string {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(
    new Date(),
  );
  const d = new Date(`${hoje}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

async function sessaoDaApi(baseURL: string, usuario: string): Promise<APIRequestContext> {
  const api = await request.newContext({ baseURL, extraHTTPHeaders: { 'X-Coworking-CSRF': '1' } });
  const r = await api.post('/api/v1/auth/sign-in/username', {
    data: { usuario, senha: SENHA_SEED },
  });
  expect(r.status()).toBe(200);
  return api;
}

async function entrarComo(page: Page, usuario: string) {
  await page.goto('/entrar');
  await page.getByLabel('Usuário').fill(usuario);
  await page.getByLabel('Senha').fill(SENHA_SEED);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/painel$/);
}

async function preencherDecisao(
  page: Page,
  d: { tipo: string; sei: string; dias?: string; fundamentacao: string },
) {
  await page.getByLabel('Tipo de decisão').selectOption(d.tipo);
  await page.getByLabel('Processo SEI', { exact: true }).fill(d.sei);
  await page.getByLabel('Autoridade').fill('Secretário Municipal de Inovação');
  await page.getByLabel('Data da decisão').fill(emDias(0));
  await page.getByLabel('Fundamentação', { exact: true }).fill(d.fundamentacao);
  if (d.dias) await page.getByLabel('Dias de suspensão').fill(d.dias);
  if (d.tipo !== 'ADVERTENCIA') await page.getByLabel('Início do efeito').fill(emDias(0));
}

test.describe('US5 — decisões administrativas (fluxo de Ana)', () => {
  const sufixo = String(Date.now()).slice(-8);

  test('advertência, suspensão fora do intervalo, suspensão de 10 dias e descredenciamento', async ({
    page,
    browser,
    baseURL,
  }) => {
    // Preparação: pessoa com autorização vigente e indicação aprovada
    const nome = `Sônia Teste ${sufixo}`;
    await entrarComo(page, 'carla');
    await page.goto('/pessoas/nova');
    await page.getByLabel('Nome completo').fill(nome);
    await page.getByLabel('CPF', { exact: true }).fill(cpfValido());
    await page.getByLabel('Data de nascimento').fill('1985-07-21');
    await page.getByLabel('E-mail').fill(`sonia.${sufixo}@example.com`);
    await page.getByLabel('Telefone com DDD').fill('44999998888');
    await page.getByLabel('Perfil', { exact: true }).selectOption('EMPREENDEDOR');
    await page
      .getByLabel(/Foto \(JPEG ou PNG/)
      .setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
    await page.getByRole('button', { name: 'Cadastrar', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: nome })).toBeVisible();
    const pessoaId = page.url().split('/').pop()!;

    const ana = await sessaoDaApi(baseURL!, 'ana');
    const ano = new Date().getFullYear();
    const programa = await ana.post('/api/v1/programas', {
      data: { nome: `Impulso US5 ${sufixo}` },
    });
    expect(programa.status()).toBe(201);
    const edital = await ana.post('/api/v1/editais', {
      data: {
        programaId: (await programa.json()).id,
        numero: sufixo.slice(-4),
        ano,
        link: 'https://exemplo.gov.br/edital',
        vigenciaInicio: `${ano}-01-01`,
        vigenciaFim: `${ano + 1}-12-31`,
        vagasTotal: 10,
      },
    });
    expect(edital.status()).toBe(201);
    const editalId = (await edital.json()).id as string;
    const m = await ana.post(`/api/v1/editais/${editalId}/modalidades`, {
      data: {
        nome: 'Residente 3x',
        frequenciaMinDias: 3,
        cargaHorariaSemanalMin: 1200,
        turnos: ['Manhã', 'Tarde'],
        vagas: 5,
      },
    });
    expect(m.status()).toBe(201);
    const modalidadeId = (await m.json()).id as string;
    await ana.dispose();

    const carla = await sessaoDaApi(baseURL!, 'carla');
    const aut = await carla.post('/api/v1/autorizacoes', {
      data: {
        titular: { pessoaId },
        vinculo: { editalId, modalidadeId },
        inicio: emDias(-5),
        fim: emDias(120),
      },
    });
    expect(aut.status()).toBe(201);
    const ind = await carla.post(`/api/v1/autorizacoes/${(await aut.json()).id}/indicacoes`, {
      data: { pessoaId },
    });
    expect(ind.status()).toBe(201);
    const indicacaoId = (await ind.json()).id as string;
    await carla.dispose();
    const rafaelApi = await sessaoDaApi(baseURL!, 'rafael');
    const aprovou = await rafaelApi.post(`/api/v1/indicacoes/${indicacaoId}/decisao`, {
      data: { decisao: 'APROVAR' },
    });
    expect(aprovou.status()).toBeLessThan(300);
    // Aceite pelo SEI (a suspensão só aparece no acesso de quem já tem aceite válido)
    const carlaAceite = await sessaoDaApi(baseURL!, 'carla');
    const aceite = await carlaAceite.post(`/api/v1/indicacoes/${indicacaoId}/aceite-sei`, {
      data: { processoSei: '2026.0001/000001-0' },
    });
    expect(aceite.status()).toBe(201);
    const aceiteId = (await aceite.json()).id as string;
    await carlaAceite.dispose();
    const validou = await rafaelApi.post(`/api/v1/aceites/${aceiteId}/decisao`, {
      data: { decisao: 'APROVAR' },
    });
    expect(validou.status()).toBe(200);
    await rafaelApi.dispose();

    // Ana registra as decisões
    const contexto = await browser.newContext();
    const ana1 = await contexto.newPage();
    await entrarComo(ana1, 'ana');
    await ana1
      .getByRole('navigation', { name: 'Menu principal' })
      .getByRole('link', { name: 'Decisões' })
      .click();
    await expect(
      ana1.getByRole('heading', { level: 1, name: 'Decisões administrativas' }),
    ).toBeVisible();
    await ana1.getByLabel(/Buscar pessoa/).fill(nome);
    await ana1.getByRole('button', { name: 'Procurar pessoa' }).click();
    await ana1.getByLabel('Pessoa', { exact: true }).selectOption({ index: 1 });
    await expect(ana1).toHaveURL(/\/decisoes\/[^/]+$/);
    await expect(ana1.getByText('Nenhuma decisão registrada.')).toBeVisible();
    await semViolacoes(ana1);
    const historico = ana1.url();

    // 1. Advertência: entra no histórico e o acesso continua
    await ana1.getByRole('link', { name: 'Registrar decisão' }).click();
    await expect(ana1.getByRole('heading', { level: 1, name: 'Registrar decisão' })).toBeVisible();
    await semViolacoes(ana1);
    await preencherDecisao(ana1, {
      tipo: 'ADVERTENCIA',
      sei: `ADV-${sufixo.slice(-4)}`,
      fundamentacao: 'Uso fora do horário',
    });
    await ana1.getByRole('button', { name: 'Registrar decisão' }).click();
    await expect(ana1).toHaveURL(historico);
    await expect(
      ana1.getByRole('status').filter({ hasText: 'Advertência registrada' }),
    ).toBeVisible();
    await expect(ana1.getByRole('row', { name: /Advertência/ })).toBeVisible();

    // 2. Suspensão de 3 dias → recusa (a tela de cadastro continua aberta com o erro)
    await ana1.getByRole('link', { name: 'Registrar decisão' }).click();
    await preencherDecisao(ana1, {
      tipo: 'SUSPENSAO',
      sei: `SUS-${sufixo.slice(-4)}`,
      dias: '3',
      fundamentacao: 'Reincidência',
    });
    await ana1.getByRole('button', { name: 'Registrar decisão' }).click();
    await expect(ana1.getByRole('alert').filter({ hasText: /5 a 30 dias/ })).toBeVisible();
    await expect(ana1).not.toHaveURL(historico);

    // 3. Suspensão de 10 dias → a recepção mostra o acesso suspenso
    await ana1.getByLabel('Dias de suspensão').fill('10');
    await ana1.getByRole('button', { name: 'Registrar decisão' }).click();
    await expect(ana1).toHaveURL(historico);
    await expect(
      ana1.getByRole('status').filter({ hasText: 'Suspensão registrada' }),
    ).toBeVisible();
    await expect(ana1.getByRole('row', { name: /Suspensão de 10 dias/ })).toBeVisible();
    await semViolacoes(ana1);
    await ana1.goto('/recepcao');
    await ana1.getByLabel('Nome ou CPF').fill(nome);
    await ana1.getByRole('button', { name: 'Consultar', exact: true }).click();
    await expect(ana1.getByText(/Acesso suspenso/).first()).toBeVisible();

    // 4. Descredenciamento: aparece o prazo de recurso em dias úteis
    await ana1.goto('/decisoes');
    await ana1.getByLabel(/Buscar pessoa/).fill(nome);
    await ana1.getByRole('button', { name: 'Procurar pessoa' }).click();
    await ana1.getByLabel('Pessoa', { exact: true }).selectOption({ index: 1 });
    await ana1.getByRole('link', { name: 'Registrar decisão' }).click();
    await preencherDecisao(ana1, {
      tipo: 'DESCREDENCIAMENTO',
      sei: `DES-${sufixo.slice(-4)}`,
      fundamentacao: 'Uso indevido do espaço',
    });
    await ana1.getByRole('button', { name: 'Registrar decisão' }).click();
    await expect(ana1).toHaveURL(historico);
    await expect(
      ana1.getByRole('status').filter({ hasText: 'Descredenciamento registrad' }),
    ).toBeVisible();
    await expect(ana1.getByText(/Recurso até \d{2}\/\d{2}\/\d{4}/)).toBeVisible();
    await semViolacoes(ana1);
  });
});

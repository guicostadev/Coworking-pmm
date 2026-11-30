import AxeBuilder from '@axe-core/playwright';
import { expect, request, test, type APIRequestContext, type Page } from '@playwright/test';

/** Exige o seed de homologação (Ana, Carla e Rafael; senha em SeedService.SENHA_HOMOLOGACAO). */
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

test.describe('US4 — vigência e mudanças (fluxo de Rafael)', () => {
  const sufixo = String(Date.now()).slice(-8);

  test('a vencer, revisão de modalidade e renovação bloqueada por exigência de PJ', async ({
    page,
    browser,
    baseURL,
  }) => {
    // Preparação pela API: edital que exige PJ na renovação, duas modalidades e uma autorização
    // vigente que termina em 10 dias, com a pessoa já aprovada.
    const nome = `Rita Teste ${sufixo}`;
    await entrarComo(page, 'carla');
    await page.goto('/pessoas/nova');
    await page.getByLabel('Nome completo').fill(nome);
    await page.getByLabel('CPF', { exact: true }).fill(cpfValido());
    await page.getByLabel('Data de nascimento').fill('1988-03-12');
    await page.getByLabel('E-mail').fill(`rita.${sufixo}@example.com`);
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
      data: { nome: `Impulso US4 ${sufixo}` },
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
        permiteRenovacao: true,
        exigePjRenovacaoPf: true,
      },
    });
    expect(edital.status()).toBe(201);
    const editalId = (await edital.json()).id as string;
    const modalidade = async (nomeM: string) => {
      const m = await ana.post(`/api/v1/editais/${editalId}/modalidades`, {
        data: {
          nome: nomeM,
          frequenciaMinDias: 3,
          cargaHorariaSemanalMin: 1200,
          turnos: ['Manhã', 'Tarde'],
          vagas: 5,
        },
      });
      expect(m.status()).toBe(201);
      return (await m.json()).id as string;
    };
    const modalidade3x = await modalidade('Residente 3x');
    await modalidade('Residente 5x');
    await ana.dispose();

    const carla = await sessaoDaApi(baseURL!, 'carla');
    const aut = await carla.post('/api/v1/autorizacoes', {
      data: {
        titular: { pessoaId },
        vinculo: { editalId, modalidadeId: modalidade3x },
        inicio: emDias(-20),
        fim: emDias(10),
      },
    });
    expect(aut.status()).toBe(201);
    const autorizacaoId = (await aut.json()).id as string;
    const ind = await carla.post(`/api/v1/autorizacoes/${autorizacaoId}/indicacoes`, {
      data: { pessoaId },
    });
    expect(ind.status()).toBe(201);
    const indicacaoId = (await ind.json()).id as string;
    await carla.dispose();

    const rafaelApi = await sessaoDaApi(baseURL!, 'rafael');
    const ok = await rafaelApi.post(`/api/v1/indicacoes/${indicacaoId}/decisao`, {
      data: { decisao: 'APROVAR' },
    });
    expect(ok.status()).toBeLessThan(300);
    await rafaelApi.dispose();

    // 1. Rafael vê a autorização na lista "A vencer em 30 dias"
    const contexto = await browser.newContext();
    const rafael = await contexto.newPage();
    await entrarComo(rafael, 'rafael');
    await rafael
      .getByRole('navigation', { name: 'Menu principal' })
      .getByRole('link', { name: 'A vencer' })
      .click();
    await expect(
      rafael.getByRole('heading', { level: 1, name: 'A vencer em 30 dias' }),
    ).toBeVisible();
    const linha = rafael.getByRole('row', { name: new RegExp(nome) });
    await expect(linha).toBeVisible();
    await expect(linha).toContainText('10 dias');
    await semViolacoes(rafael);

    // 2. Revisa a modalidade com efeito futuro
    await linha.getByRole('link', { name: nome }).click();
    await expect(
      rafael.getByRole('heading', { level: 1, name: `Autorização de ${nome}` }),
    ).toBeVisible();
    await rafael.getByLabel('Nova modalidade').selectOption({ label: 'Residente 5x' });
    await rafael.getByLabel('Vale a partir de').fill(emDias(5));
    await rafael.getByLabel('Motivo da revisão').fill('Mais dias de uso por semana');
    await rafael.getByRole('button', { name: 'Registrar revisão' }).click();
    await expect(
      rafael.getByRole('status').filter({ hasText: 'Revisão de modalidade registrada' }),
    ).toBeVisible();
    await semViolacoes(rafael);

    // 3. Renovar sem organização, em edital que exige PJ → bloqueio
    await rafael.getByLabel('Novo fim').fill(emDias(200));
    await rafael.getByRole('button', { name: 'Renovar autorização' }).click();
    await expect(rafael.getByRole('alert').filter({ hasText: /organização|PJ/i })).toBeVisible();
    await expect(rafael).toHaveURL(new RegExp(`/autorizacoes/${autorizacaoId}$`));
  });
});

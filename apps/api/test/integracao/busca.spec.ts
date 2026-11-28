import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { novoId } from '../../src/comum/ids.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { cpfDeTeste } from '../suporte/us1.js';
import { cadastrarPessoa, organizacaoValida, pessoaValida } from '../suporte/us2.js';

describe('busca de pessoas e organizações (US2, FR-012, FR-014, SC-007)', () => {
  let amb: Ambiente;
  let dir: string;
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'cowork-busca-'));
    process.env.ARQUIVOS_DIR = dir;
    amb = await iniciarAmbiente();
  });
  afterAll(async () => {
    await amb.fechar();
    await rm(dir, { recursive: true, force: true });
    delete process.env.ARQUIVOS_DIR;
  });
  beforeEach(async () => {
    await amb.limpar();
    await amb.semearPerfis();
    await amb.criarServidor({ usuario: 'carla', perfis: ['Atendimento'] });
    await amb.criarServidor({ usuario: 'bruno', perfis: ['Recepção'] });
  });

  async function tresPessoas() {
    const carla = await amb.entrar('carla');
    await cadastrarPessoa(
      carla,
      pessoaValida(0, {
        nomeCompleto: 'José Antônio da Silva',
        email: 'jose@exemplo.gov.br',
        projetoNome: 'Horta urbana',
      }),
    ).expect(201);
    await cadastrarPessoa(
      carla,
      pessoaValida(1, {
        nomeCompleto: 'Marina Souza Lima',
        email: 'marina@startup.com.br',
        projetoNome: 'App de caronas',
      }),
    ).expect(201);
    await cadastrarPessoa(
      carla,
      pessoaValida(2, {
        nomeCompleto: 'Ana Beatriz Costa',
        nomeSocial: 'Bia Costa',
        perfil: 'PESQUISADOR',
        email: 'bia@uem.br',
      }),
    ).expect(201);
    return carla;
  }
  const nomes = (r: { body: { itens: { nomeCompleto: string }[] } }) =>
    r.body.itens.map((i) => i.nomeCompleto).sort();

  it('acha por nome sem considerar acento nem maiúsculas', async () => {
    const carla = await tresPessoas();
    expect(
      nomes(await carla.get('/api/v1/pessoas').query({ busca: 'jose antonio' }).expect(200)),
    ).toEqual(['José Antônio da Silva']);
    expect(nomes(await carla.get('/api/v1/pessoas').query({ busca: 'JOSÉ' }).expect(200))).toEqual([
      'José Antônio da Silva',
    ]);
    expect(nomes(await carla.get('/api/v1/pessoas').query({ busca: 'SOUZA' }).expect(200))).toEqual(
      ['Marina Souza Lima'],
    );
  });

  it('acha pelo nome social, e-mail e projeto', async () => {
    const carla = await tresPessoas();
    expect(
      nomes(await carla.get('/api/v1/pessoas').query({ busca: 'bia costa' }).expect(200)),
    ).toEqual(['Ana Beatriz Costa']);
    expect(
      nomes(await carla.get('/api/v1/pessoas').query({ busca: '@startup.com' }).expect(200)),
    ).toEqual(['Marina Souza Lima']);
    expect(nomes(await carla.get('/api/v1/pessoas').query({ busca: 'horta' }).expect(200))).toEqual(
      ['José Antônio da Silva'],
    );
  });

  it('filtra por perfil e pagina', async () => {
    const carla = await tresPessoas();
    expect(
      nomes(await carla.get('/api/v1/pessoas').query({ perfil: 'PESQUISADOR' }).expect(200)),
    ).toEqual(['Ana Beatriz Costa']);
    const p1 = await carla.get('/api/v1/pessoas').query({ tamanho: 2, pagina: 1 }).expect(200);
    const p2 = await carla.get('/api/v1/pessoas').query({ tamanho: 2, pagina: 2 }).expect(200);
    expect(p1.body).toMatchObject({ total: 3, pagina: 1 });
    expect(p1.body.itens).toHaveLength(2);
    expect(p2.body.itens).toHaveLength(1);
  });

  it('busca por CPF só pelo corpo de POST e devolve o CPF mascarado', async () => {
    const carla = await tresPessoas();
    const r = await carla.post('/api/v1/pessoas/busca').send({ cpf: '529.982.247-25' }).expect(200);
    expect(r.body.itens).toHaveLength(1);
    expect(r.body.itens[0]).toMatchObject({
      nomeCompleto: 'José Antônio da Silva',
      cpfMascarado: '***.982.247-**',
    });
    expect(JSON.stringify(r.body)).not.toContain(cpfDeTeste(0));
    expect(
      (await carla.post('/api/v1/pessoas/busca').send({ cpf: '39053344705' }).expect(200)).body
        .itens,
    ).toHaveLength(1);
    expect(
      (await carla.post('/api/v1/pessoas/busca').send({ cpf: '71428793860' }).expect(200)).body
        .itens,
    ).toHaveLength(0);
    // CPF na URL não é aceito como critério (iria para logs): a busca textual não o encontra.
    expect(
      (
        await carla
          .get('/api/v1/pessoas')
          .query({ busca: cpfDeTeste(0) })
          .expect(200)
      ).body.itens,
    ).toHaveLength(0);
  });

  it('a recepção também busca, mas nunca recebe o CPF completo (FR-014)', async () => {
    await tresPessoas();
    const bruno = await amb.entrar('bruno');
    const r = await bruno.get('/api/v1/pessoas').query({ busca: 'marina' }).expect(200);
    expect(r.body.itens).toHaveLength(1);
    const todas = await bruno.get('/api/v1/pessoas').expect(200);
    const texto = JSON.stringify(todas.body);
    for (const n of [0, 1, 2]) expect(texto).not.toContain(cpfDeTeste(n));
  });

  it('busca organização por razão social, fantasia, CNPJ e projeto', async () => {
    const carla = await amb.entrar('carla');
    await carla
      .post('/api/v1/organizacoes')
      .send(
        organizacaoValida({
          razaoSocial: 'Ágil Soluções Ltda',
          nomeFantasia: 'AgilTech',
          projetoNome: 'Logística verde',
        }),
      )
      .expect(201);
    const achar = async (busca: string) =>
      (await carla.get('/api/v1/organizacoes').query({ busca }).expect(200)).body.itens.length;
    expect(await achar('agil solucoes')).toBe(1);
    expect(await achar('agiltech')).toBe(1);
    expect(await achar('11222333000181')).toBe(1);
    expect(await achar('logistica')).toBe(1);
    expect(await achar('inexistente')).toBe(0);
  });

  it('responde em menos de 1 segundo com 5.000 pessoas (SC-007)', async () => {
    const carla = await amb.entrar('carla');
    const lote = Array.from({ length: 5000 }, (_, i) => ({
      id: novoId(),
      nomeCompleto: `Pessoa Teste ${i}`,
      cpfCifrado: Buffer.from('x'),
      cpfHmac: i.toString(16).padStart(64, '0'),
      cpfMeio: '000000',
      nascimentoCifrado: Buffer.from('x'),
      eMenorAte: new Date('2018-01-01T00:00:00Z'),
      email: `p${i}@carga.test`,
      telefoneCifrado: Buffer.from('x'),
      perfil: 'ESTUDANTE' as const,
      projetoNome: i % 50 === 0 ? 'Projeto Quadrado' : 'Projeto Comum',
      textoBusca: `pessoa teste ${i} p${i}@carga.test ${i % 50 === 0 ? 'projeto quadrado' : 'projeto comum'}`,
    }));
    for (let i = 0; i < lote.length; i += 1000) {
      await amb.prisma.pessoa.createMany({ data: lote.slice(i, i + 1000) });
    }
    const inicio = performance.now();
    const r = await carla.get('/api/v1/pessoas').query({ busca: 'quadrado' }).expect(200);
    const ms = performance.now() - inicio;
    expect(r.body.total).toBe(100);
    expect(ms).toBeLessThan(1000);
    const t0 = performance.now();
    await carla.post('/api/v1/pessoas/busca').send({ cpf: '52998224725' }).expect(200);
    expect(performance.now() - t0).toBeLessThan(1000);
  });
});

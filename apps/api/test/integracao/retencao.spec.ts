import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { novoId } from '../../src/comum/ids.js';
import { ArquivosService } from '../../src/comum/arquivos/arquivos.service.js';
import { RetencaoService } from '../../src/modulos/retencao/retencao.service.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { cpfDeTeste, PNG_DE_TESTE } from '../suporte/us1.js';
import { cadastrarPessoa, pessoaValida } from '../suporte/us2.js';
import { criarEdital, criarEquipe, fixarHoje, soltarHoje } from '../suporte/us3.js';

const HOJE = '2026-06-01';
const diasAntes = (dias: number) => new Date(Date.parse(`${HOJE}T12:00:00Z`) - dias * 86_400_000);

const PADRAO = [
  ['CADASTRO_RECUSADO_OU_INCOMPLETO', 90],
  ['MENOR_AGUARDANDO_TERMO', 30],
  ['TERMO_RESPONSAVEL', 5 * 365],
  ['FOTO_ROSTO', 90],
  ['LOG_AUDITORIA', 5 * 365],
] as const;

/** US8 — retenção: elimina o vencido, guarda o que a regra manda guardar, e registra tudo (FR-042). */
describe('retenção de dados pessoais (US8-c3)', () => {
  let amb: Ambiente;
  let retencao: RetencaoService;
  let arquivos: ArquivosService;
  beforeAll(async () => {
    amb = await iniciarAmbiente();
    retencao = amb.app.get(RetencaoService);
    arquivos = amb.app.get(ArquivosService);
  });
  afterAll(async () => {
    soltarHoje();
    await amb.fechar();
  });
  beforeEach(async () => {
    await amb.limpar();
    fixarHoje(HOJE);
    for (const [tipo, prazoDias] of PADRAO) {
      await amb.prisma.regraRetencao.upsert({
        where: { tipo },
        update: { prazoDias },
        create: { tipo, prazoDias, referencia: 'teste' },
      });
    }
  });

  /** Cadastra com foto e ajusta situação e datas. */
  async function pessoa(
    carla: Awaited<ReturnType<typeof criarEquipe>>['carla'],
    n: number,
    situacaoCadastro: 'COMPLETO' | 'RECUSADO' | 'AGUARDANDO_TERMO_RESPONSAVEL',
    atualizado: Date,
    criado: Date = atualizado,
  ) {
    const r = await cadastrarPessoa(
      carla,
      pessoaValida(n, { nomeCompleto: `Pessoa ${n}` }),
      PNG_DE_TESTE,
    ).expect(201);
    await amb.prisma.pessoa.update({
      where: { id: r.body.id },
      data: { situacaoCadastro, atualizadoEm: atualizado, criadoEm: criado },
    });
    return r.body.id as string;
  }
  const fotoDe = async (id: string) =>
    (await amb.prisma.pessoa.findUniqueOrThrow({ where: { id } })).fotoId;

  it('anonimiza cadastro recusado após 90 dias e apaga a foto, com registro no log', async () => {
    const { carla } = await criarEquipe(amb);
    const vencido = await pessoa(carla, 1, 'RECUSADO', diasAntes(91));
    const recente = await pessoa(carla, 2, 'RECUSADO', diasAntes(80));
    const fotoVencido = (await fotoDe(vencido))!;
    expect(fotoVencido).toBeTruthy();

    await retencao.aplicar(HOJE);

    const p = await amb.prisma.pessoa.findUniqueOrThrow({ where: { id: vencido } });
    expect(p).toMatchObject({
      situacaoCadastro: 'ANONIMIZADO',
      nomeCompleto: 'Cadastro anonimizado',
      nomeSocial: null,
      projetoNome: null,
      projetoDescricao: null,
      cpfMeio: '',
      textoBusca: '',
      fotoId: null,
    });
    expect(p.anonimizadoEm).not.toBeNull();
    expect(p.email).not.toContain('marina1');
    expect(p.cpfHmac).toBe(`anon-${vencido}`);
    expect(await amb.prisma.arquivo.count({ where: { id: fotoVencido } })).toBe(0);
    await expect(arquivos.ler(fotoVencido)).rejects.toThrow();

    const intacto = await amb.prisma.pessoa.findUniqueOrThrow({ where: { id: recente } });
    expect(intacto).toMatchObject({ situacaoCadastro: 'RECUSADO', nomeCompleto: 'Pessoa 2' });
    expect(intacto.fotoId).toBeTruthy();

    const log = await amb.prisma.registroAuditoria.findMany({
      where: { acao: 'retencao.eliminar' },
    });
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({
      ator: 'SISTEMA',
      servidorId: null,
      entidade: 'pessoa',
      entidadeId: vencido,
    });
    expect(log[0]!.depois).toMatchObject({ tipo: 'CADASTRO_RECUSADO_OU_INCOMPLETO' });
    expect(JSON.stringify(log)).not.toContain(cpfDeTeste(1));
  });

  it('o CPF e o e-mail da pessoa anonimizada ficam livres para novo cadastro', async () => {
    const { carla } = await criarEquipe(amb);
    await pessoa(carla, 1, 'RECUSADO', diasAntes(120));
    await retencao.aplicar(HOJE);
    await cadastrarPessoa(carla, pessoaValida(1)).expect(201);
  });

  it('cadastro de menor sem termo é anonimizado após 30 dias (contados do cadastro)', async () => {
    const { carla } = await criarEquipe(amb);
    const vencido = await pessoa(
      carla,
      1,
      'AGUARDANDO_TERMO_RESPONSAVEL',
      diasAntes(1),
      diasAntes(31),
    );
    const recente = await pessoa(
      carla,
      2,
      'AGUARDANDO_TERMO_RESPONSAVEL',
      diasAntes(1),
      diasAntes(10),
    );
    await retencao.aplicar(HOJE);
    expect(
      (await amb.prisma.pessoa.findUniqueOrThrow({ where: { id: vencido } })).situacaoCadastro,
    ).toBe('ANONIMIZADO');
    expect(
      (await amb.prisma.pessoa.findUniqueOrThrow({ where: { id: recente } })).situacaoCadastro,
    ).toBe('AGUARDANDO_TERMO_RESPONSAVEL');
    const log = await amb.prisma.registroAuditoria.findFirstOrThrow({
      where: { acao: 'retencao.eliminar', entidadeId: vencido },
    });
    expect(log.depois).toMatchObject({ tipo: 'MENOR_AGUARDANDO_TERMO' });
  });

  it('não toca em cadastro completo, por mais antigo que seja', async () => {
    const { carla } = await criarEquipe(amb);
    const id = await pessoa(carla, 1, 'COMPLETO', diasAntes(2000));
    await retencao.aplicar(HOJE);
    const p = await amb.prisma.pessoa.findUniqueOrThrow({ where: { id } });
    expect(p).toMatchObject({ situacaoCadastro: 'COMPLETO', nomeCompleto: 'Pessoa 1' });
    expect(p.fotoId).toBeTruthy();
    expect(await amb.prisma.registroAuditoria.count({ where: { acao: 'retencao.eliminar' } })).toBe(
      0,
    );
  });

  it('elimina o termo do responsável só depois de 5 anos e apaga o arquivo', async () => {
    const { carla } = await criarEquipe(amb);
    const velho = await pessoa(carla, 1, 'COMPLETO', diasAntes(10));
    const novo = await pessoa(carla, 2, 'COMPLETO', diasAntes(10));
    const arquivoVelho = await arquivos.salvarImagem(PNG_DE_TESTE, {
      classificacao: 'TERMO',
      criadoPor: null,
    });
    const termo = (pessoaId: string, registradoEm: Date, arquivoId: string | null) =>
      amb.prisma.termoResponsavel.create({
        data: {
          id: novoId(),
          pessoaId,
          responsavelNome: 'Responsável',
          responsavelCpfHmac: novoId(),
          responsavelCpfCifrado: new Uint8Array([1]),
          parentesco: 'mãe',
          arquivoId,
          registradoEm,
        },
      });
    await termo(velho, diasAntes(5 * 365 + 1), arquivoVelho.id);
    await termo(novo, diasAntes(100), null);

    await retencao.aplicar(HOJE);

    expect(await amb.prisma.termoResponsavel.count({ where: { pessoaId: velho } })).toBe(0);
    expect(await amb.prisma.termoResponsavel.count({ where: { pessoaId: novo } })).toBe(1);
    expect(await amb.prisma.arquivo.count({ where: { id: arquivoVelho.id } })).toBe(0);
    const log = await amb.prisma.registroAuditoria.findFirstOrThrow({
      where: { acao: 'retencao.eliminar', entidade: 'termo_responsavel' },
    });
    expect(log.entidadeId).toBe(velho);
  });

  it('o prazo do termo conta do fim do último vínculo, e nada é eliminado com vínculo vigente', async () => {
    const { ana, carla } = await criarEquipe(amb);
    const id = await pessoa(carla, 1, 'COMPLETO', diasAntes(10));
    await amb.prisma.termoResponsavel.create({
      data: {
        id: novoId(),
        pessoaId: id,
        responsavelNome: 'Responsável',
        responsavelCpfHmac: novoId(),
        responsavelCpfCifrado: new Uint8Array([1]),
        parentesco: 'pai',
        registradoEm: diasAntes(6 * 365),
      },
    });
    // vínculo terminou há 1 ano: ainda dentro dos 5 anos, mesmo com o termo registrado há 6
    const { editalId, modalidadeId } = await criarEdital(ana);
    const aut = await amb.prisma.autorizacao.create({
      data: {
        id: novoId(),
        titularPessoaId: id,
        editalId,
        modalidadeId,
        inicio: new Date(
          diasAntes(2 * 365)
            .toISOString()
            .slice(0, 10),
        ),
        fim: new Date(diasAntes(365).toISOString().slice(0, 10)),
      },
    });
    await retencao.aplicar(HOJE);
    expect(await amb.prisma.termoResponsavel.count({ where: { pessoaId: id } })).toBe(1);

    // com o fim do vínculo há mais de 5 anos, o termo sai
    await amb.prisma.autorizacao.update({
      where: { id: aut.id },
      data: {
        inicio: new Date(
          diasAntes(7 * 365)
            .toISOString()
            .slice(0, 10),
        ),
        fim: new Date(
          diasAntes(5 * 365 + 5)
            .toISOString()
            .slice(0, 10),
        ),
      },
    });
    await retencao.aplicar(HOJE);
    expect(await amb.prisma.termoResponsavel.count({ where: { pessoaId: id } })).toBe(0);
  });

  it('não elimina o log de auditoria, mesmo vencido (adiado)', async () => {
    await criarEquipe(amb);
    await amb.prisma.registroAuditoria.create({
      data: {
        id: novoId(),
        acao: 'pessoa.criar',
        entidade: 'pessoa',
        ocorridoEm: diasAntes(10 * 365),
      },
    });
    const antes = await amb.prisma.registroAuditoria.count();
    await retencao.aplicar(HOJE);
    expect(await amb.prisma.registroAuditoria.count()).toBe(antes);
  });

  it('apaga arquivos com data de eliminação vencida e fotos soltas', async () => {
    const vencido = await arquivos.salvarImagem(PNG_DE_TESTE, {
      classificacao: 'DOCUMENTO',
      criadoPor: null,
      eliminaApos: new Date('2026-05-31'),
    });
    const aVencer = await arquivos.salvarImagem(PNG_DE_TESTE, {
      classificacao: 'DOCUMENTO',
      criadoPor: null,
      eliminaApos: new Date('2026-06-02'),
    });
    const fotoSolta = await arquivos.salvarImagem(PNG_DE_TESTE, {
      classificacao: 'FOTO',
      criadoPor: null,
    });
    await amb.prisma.arquivo.update({
      where: { id: fotoSolta.id },
      data: { criadoEm: diasAntes(200) },
    });
    await retencao.aplicar(HOJE);
    expect(await amb.prisma.arquivo.count({ where: { id: vencido.id } })).toBe(0);
    expect(await amb.prisma.arquivo.count({ where: { id: fotoSolta.id } })).toBe(0);
    expect(await amb.prisma.arquivo.count({ where: { id: aVencer.id } })).toBe(1);
    await expect(arquivos.ler(vencido.id)).rejects.toThrow();
  });

  it('é idempotente: a segunda execução não elimina nem registra nada de novo', async () => {
    const { carla } = await criarEquipe(amb);
    await pessoa(carla, 1, 'RECUSADO', diasAntes(200));
    const primeira = await retencao.aplicar(HOJE);
    expect(primeira.pessoas).toBe(1);
    const segunda = await retencao.aplicar(HOJE);
    expect(segunda).toMatchObject({ pessoas: 0, termos: 0, arquivos: 0 });
    expect(await amb.prisma.registroAuditoria.count({ where: { acao: 'retencao.eliminar' } })).toBe(
      1,
    );
  });

  it('usa o prazo configurado: encurtar a regra elimina o que antes estava dentro do prazo', async () => {
    const { ana, carla } = await criarEquipe(amb);
    const id = await pessoa(carla, 1, 'RECUSADO', diasAntes(80));
    await retencao.aplicar(HOJE);
    expect((await amb.prisma.pessoa.findUniqueOrThrow({ where: { id } })).situacaoCadastro).toBe(
      'RECUSADO',
    );

    await ana
      .put('/api/v1/retencao/regras/CADASTRO_RECUSADO_OU_INCOMPLETO')
      .send({ prazoDias: 60, referencia: 'Tabela de temporalidade 2026' })
      .expect(200);
    await retencao.aplicar(HOJE);
    expect((await amb.prisma.pessoa.findUniqueOrThrow({ where: { id } })).situacaoCadastro).toBe(
      'ANONIMIZADO',
    );
  });

  it('não elimina quem tem autorização vigente, mesmo com cadastro recusado e vencido', async () => {
    const { ana, carla } = await criarEquipe(amb);
    const id = await pessoa(carla, 1, 'RECUSADO', diasAntes(200));
    const { editalId, modalidadeId } = await criarEdital(ana);
    await amb.prisma.autorizacao.create({
      data: {
        id: novoId(),
        titularPessoaId: id,
        editalId,
        modalidadeId,
        inicio: new Date('2026-01-01'),
        fim: new Date('2026-12-31'),
      },
    });
    await retencao.aplicar(HOJE);
    expect((await amb.prisma.pessoa.findUniqueOrThrow({ where: { id } })).situacaoCadastro).toBe(
      'RECUSADO',
    );
  });

  describe('regras (GET/PUT /retencao/regras)', () => {
    it('lista as cinco regras e só quem configura retenção altera', async () => {
      const { ana, carla } = await criarEquipe(amb);
      const r = await ana.get('/api/v1/retencao/regras').expect(200);
      expect(r.body.map((x: { tipo: string }) => x.tipo).sort()).toEqual(
        PADRAO.map(([t]) => t).sort(),
      );
      await carla.get('/api/v1/retencao/regras').expect(403);
      await carla
        .put('/api/v1/retencao/regras/FOTO_ROSTO')
        .send({ prazoDias: 10, referencia: 'x' })
        .expect(403);
    });

    it('valida prazo e tipo e audita a alteração', async () => {
      const { ana } = await criarEquipe(amb);
      await ana
        .put('/api/v1/retencao/regras/FOTO_ROSTO')
        .send({ prazoDias: 0, referencia: 'x' })
        .expect(400);
      await ana
        .put('/api/v1/retencao/regras/FOTO_ROSTO')
        .send({ prazoDias: 1.5, referencia: 'x' })
        .expect(400);
      await ana
        .put('/api/v1/retencao/regras/INEXISTENTE')
        .send({ prazoDias: 10, referencia: 'x' })
        .expect(400);
      await ana
        .put('/api/v1/retencao/regras/FOTO_ROSTO')
        .send({ prazoDias: 45, referencia: 'Parecer do DPO' })
        .expect(200)
        .expect((r) => expect(r.body).toMatchObject({ tipo: 'FOTO_ROSTO', prazoDias: 45 }));
      const log = await amb.prisma.registroAuditoria.findFirstOrThrow({
        where: { acao: 'retencao.regra_alterar' },
      });
      expect(log.antes).toMatchObject({ prazoDias: 90 });
      expect(log.depois).toMatchObject({ prazoDias: 45, referencia: 'Parecer do DPO' });
    });
  });
});

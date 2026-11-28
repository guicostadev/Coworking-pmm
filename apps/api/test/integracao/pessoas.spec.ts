import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { cpfDeTeste, PNG_DE_TESTE } from '../suporte/us1.js';
import { cadastrarPessoa, pessoaValida } from '../suporte/us2.js';

describe('cadastro de pessoas (US2, FR-008, FR-010, FR-014)', () => {
  let amb: Ambiente;
  let dir: string;
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'cowork-pessoas-'));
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

  it('cadastra pessoa com foto e ela aparece na lista "Sem autorização" com CPF mascarado (US2-c1)', async () => {
    const carla = await amb.entrar('carla');
    const r = await cadastrarPessoa(carla, pessoaValida(0), PNG_DE_TESTE).expect(201);
    expect(r.body).toMatchObject({
      nomeCompleto: 'Marina Souza Lima',
      perfil: 'ESTUDANTE',
      projetoNome: 'App de caronas',
      situacaoCadastro: 'COMPLETO',
      temFoto: true,
      situacaoAcesso: { codigo: 'SEM_AUTORIZACAO', rotulo: 'Sem autorização' },
    });
    expect(r.body.cpfMascarado).toBe('***.982.247-**');
    const lista = await carla.get('/api/v1/pessoas').expect(200);
    expect(lista.body.itens).toHaveLength(1);
    expect(lista.body.itens[0].situacaoAcesso.rotulo).toBe('Sem autorização');
    // Nunca devolve o CPF completo, o HMAC ou campos cifrados.
    const texto = JSON.stringify([r.body, lista.body]);
    expect(texto).not.toContain(cpfDeTeste(0));
    expect(texto).not.toMatch(/cpfHmac|cpfCifrado|telefoneCifrado|nascimentoCifrado/);
  });

  it('guarda CPF, nascimento e telefone cifrados (nunca em claro no banco)', async () => {
    const carla = await amb.entrar('carla');
    const r = await cadastrarPessoa(carla, pessoaValida(0)).expect(201);
    const linha = await amb.prisma.pessoa.findUniqueOrThrow({ where: { id: r.body.id } });
    expect(Buffer.from(linha.cpfCifrado).toString('utf8')).not.toContain(cpfDeTeste(0));
    expect(Buffer.from(linha.telefoneCifrado).toString('utf8')).not.toContain('99999');
    expect(linha.cpfHmac).toMatch(/^[0-9a-f]{64}$/);
    expect(linha.cpfMeio).toBe('982247'.slice(0, 6));
    expect(linha.eMenorAte.toISOString().slice(0, 10)).toBe('2018-05-10');
    expect(linha.email).toBe('marina0@exemplo.gov.br');
  });

  it('serve a foto só a quem pode consultar e devolve a mesma imagem', async () => {
    const carla = await amb.entrar('carla');
    const bruno = await amb.entrar('bruno');
    const { body } = await cadastrarPessoa(carla, pessoaValida(0), PNG_DE_TESTE).expect(201);
    const foto = await bruno
      .get(`/api/v1/pessoas/${body.id}/foto`)
      .buffer(true)
      .parse((res, cb) => {
        const partes: Buffer[] = [];
        res.on('data', (c: Buffer) => partes.push(c));
        res.on('end', () => cb(null, Buffer.concat(partes)));
      })
      .expect(200);
    expect(foto.headers['content-type']).toContain('image/png');
    expect(foto.body).toEqual(PNG_DE_TESTE);
  });

  it('recusa CPF inválido e e-mail mal formado, sem gravar (US2-c2)', async () => {
    const carla = await amb.entrar('carla');
    const r = await cadastrarPessoa(carla, pessoaValida(0, { cpf: '111.111.111-11' })).expect(422);
    expect(r.body.erro.codigo).toBe('CPF_INVALIDO');
    await cadastrarPessoa(carla, pessoaValida(0, { cpf: '123.456.789-00' })).expect(422);
    const email = await cadastrarPessoa(carla, pessoaValida(0, { email: 'sem-arroba' })).expect(
      400,
    );
    expect(email.body.erro.codigo).toBe('ENTRADA_INVALIDA');
    expect(email.body.erro.campos.email).toBeTruthy();
    expect(await amb.prisma.pessoa.count()).toBe(0);
  });

  it('recusa CPF já cadastrado e informa a pessoa existente (US2-c2)', async () => {
    const carla = await amb.entrar('carla');
    const primeira = await cadastrarPessoa(carla, pessoaValida(0)).expect(201);
    const r = await cadastrarPessoa(
      carla,
      pessoaValida(0, { email: 'outra@exemplo.gov.br', cpf: '529.982.247-25' }),
    ).expect(409);
    expect(r.body.erro.codigo).toBe('CPF_JA_CADASTRADO');
    expect(r.body.erro.pessoaId).toBe(primeira.body.id);
    expect(JSON.stringify(r.body)).not.toContain(cpfDeTeste(0));
  });

  it('recusa e-mail já cadastrado, sem diferenciar maiúsculas (US2-c2)', async () => {
    const carla = await amb.entrar('carla');
    await cadastrarPessoa(carla, pessoaValida(0)).expect(201);
    const r = await cadastrarPessoa(
      carla,
      pessoaValida(1, { email: 'MARINA0@Exemplo.gov.br' }),
    ).expect(409);
    expect(r.body.erro.codigo).toBe('EMAIL_JA_CADASTRADO');
  });

  it('recusa foto que não é imagem', async () => {
    const carla = await amb.entrar('carla');
    const r = await cadastrarPessoa(carla, pessoaValida(0), Buffer.from('isto não é imagem'));
    expect([400, 415, 422]).toContain(r.status);
    expect(await amb.prisma.pessoa.count()).toBe(0);
  });

  it('corrige dados da pessoa sem mudar o CPF e registra a alteração', async () => {
    const carla = await amb.entrar('carla');
    const { body } = await cadastrarPessoa(carla, pessoaValida(0)).expect(201);
    const r = await carla
      .patch(`/api/v1/pessoas/${body.id}`)
      .send({ nomeSocial: 'Mari', telefone: '44 98888-1111', projetoNome: 'App de caronas 2' })
      .expect(200);
    expect(r.body).toMatchObject({
      nomeSocial: 'Mari',
      nome: 'Mari',
      projetoNome: 'App de caronas 2',
    });
    expect(r.body.cpfMascarado).toBe(body.cpfMascarado);
    const registros = await amb.prisma.registroAuditoria.findMany({
      where: { entidade: 'pessoa' },
      orderBy: { ocorridoEm: 'asc' },
    });
    expect(registros.map((x) => x.acao)).toEqual(['pessoa.criar', 'pessoa.alterar']);
    expect(JSON.stringify(registros)).not.toContain(cpfDeTeste(0));
    await carla.patch('/api/v1/pessoas/inexistente').send({ nomeSocial: 'X' }).expect(404);
  });

  it('só quem tem `cadastrar_pessoas` cadastra (Recepção recebe 403)', async () => {
    const bruno = await amb.entrar('bruno');
    const r = await cadastrarPessoa(bruno, pessoaValida(0)).expect(403);
    expect(r.body.erro.codigo).toBe('SEM_PERMISSAO');
  });
});

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import { cpfDeTeste, PNG_DE_TESTE } from '../suporte/us1.js';
import { cadastrarPessoa, pessoaValida } from '../suporte/us2.js';

const anoAtual = new Date().getUTCFullYear();

describe('pessoa menor de 18 anos (US2, FR-011)', () => {
  let amb: Ambiente;
  let dir: string;
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'cowork-menores-'));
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

  const menor = (extra: Record<string, string> = {}) =>
    pessoaValida(1, { nascimento: `${anoAtual - 15}-01-01`, ...extra });
  const termo = (agente: Awaited<ReturnType<Ambiente['entrar']>>, id: string, extra = {}) => {
    const campos: Record<string, string> = {
      responsavelNome: 'Lúcia Souza Lima',
      responsavelCpf: cpfDeTeste(2),
      parentesco: 'Mãe',
      ...extra,
    };
    const req = agente.post(`/api/v1/pessoas/${id}/termo-responsavel`);
    for (const [k, v] of Object.entries(campos)) req.field(k, v);
    return req.attach('arquivo', PNG_DE_TESTE, { filename: 'termo.png', contentType: 'image/png' });
  };

  it('o cadastro fica "Aguardando termo do responsável" e a pessoa não pode ser indicada (US2-c3)', async () => {
    const carla = await amb.entrar('carla');
    const r = await cadastrarPessoa(carla, menor()).expect(201);
    expect(r.body).toMatchObject({
      menor: true,
      situacaoCadastro: 'AGUARDANDO_TERMO_RESPONSAVEL',
      podeSerIndicada: false,
    });
    const lista = await carla.get('/api/v1/pessoas').expect(200);
    expect(lista.body.itens[0].situacaoCadastro).toBe('AGUARDANDO_TERMO_RESPONSAVEL');
  });

  it('registrar o termo libera o cadastro e guarda o CPF do responsável cifrado', async () => {
    const carla = await amb.entrar('carla');
    const { body } = await cadastrarPessoa(carla, menor()).expect(201);
    const r = await termo(carla, body.id).expect(201);
    expect(r.body).toMatchObject({
      situacaoCadastro: 'COMPLETO',
      podeSerIndicada: true,
      termoResponsavel: { responsavelNome: 'Lúcia Souza Lima', parentesco: 'Mãe' },
    });
    expect(JSON.stringify(r.body)).not.toContain(cpfDeTeste(2));
    const t = await amb.prisma.termoResponsavel.findFirstOrThrow({ where: { pessoaId: body.id } });
    expect(Buffer.from(t.responsavelCpfCifrado).toString('utf8')).not.toContain(cpfDeTeste(2));
    expect(t.arquivoId).toBeTruthy();
    const acoes = (await amb.prisma.registroAuditoria.findMany()).map((x) => x.acao);
    expect(acoes).toContain('pessoa.registrar_termo_responsavel');
  });

  it('recusa termo para maior de idade, termo repetido e CPF de responsável inválido', async () => {
    const carla = await amb.entrar('carla');
    const adulta = await cadastrarPessoa(carla, pessoaValida(0)).expect(201);
    const r1 = await termo(carla, adulta.body.id).expect(422);
    expect(r1.body.erro.codigo).toBe('PESSOA_NAO_E_MENOR');

    const { body } = await cadastrarPessoa(carla, menor()).expect(201);
    const ruim = await termo(carla, body.id, { responsavelCpf: '000.000.000-00' }).expect(422);
    expect(ruim.body.erro.codigo).toBe('CPF_INVALIDO');
    await termo(carla, body.id).expect(201);
    const dup = await termo(carla, body.id).expect(409);
    expect(dup.body.erro.codigo).toBe('TERMO_JA_REGISTRADO');
  });

  it('só quem tem `registrar_termo_responsavel` registra o termo', async () => {
    const carla = await amb.entrar('carla');
    const bruno = await amb.entrar('bruno');
    const { body } = await cadastrarPessoa(carla, menor()).expect(201);
    await termo(bruno, body.id).expect(403);
  });

  it('quem completa 18 anos deixa de ser menor sem precisar de termo', async () => {
    const carla = await amb.entrar('carla');
    const r = await cadastrarPessoa(
      carla,
      pessoaValida(3, { nascimento: `${anoAtual - 18}-01-01` }),
    ).expect(201);
    expect(r.body).toMatchObject({
      menor: false,
      situacaoCadastro: 'COMPLETO',
      podeSerIndicada: true,
    });
  });

  it('recusa nascimento no futuro', async () => {
    const carla = await amb.entrar('carla');
    const r = await cadastrarPessoa(
      carla,
      pessoaValida(0, { nascimento: `${anoAtual + 1}-01-01` }),
    ).expect(422);
    expect(r.body.erro.codigo).toBe('NASCIMENTO_INVALIDO');
  });
});

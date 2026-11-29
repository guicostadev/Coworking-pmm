import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Ambiente } from '../suporte/ambiente.js';
import { cpfDeTeste } from '../suporte/us1.js';
import { cadastrarPessoa, pessoaValida } from '../suporte/us2.js';

// Varredura de LGPD (T112, constituição V): nenhum CPF, nascimento, telefone, senha ou código
// aparece nos logs reais da API depois de uso normal e de erros.
// O nível de log precisa ser definido ANTES de carregar a aplicação (o módulo lê a variável ao ser
// importado), por isso a aplicação é importada dinamicamente depois do ajuste.
describe('varredura de LGPD nos logs (T112)', () => {
  let amb: Ambiente;
  let dir: string;
  const linhas: string[] = [];
  const SENHA_ERRADA = 'senha-errada-ultra-secreta-987';

  beforeAll(async () => {
    process.env.LOG_NIVEL = 'info';
    dir = await mkdtemp(join(tmpdir(), 'cowork-lgpd-'));
    process.env.ARQUIVOS_DIR = dir;
    const { saidaDeLogs } = await import('../../src/comum/logs/logs.module.js');
    saidaDeLogs.destino = (linha) => {
      linhas.push(linha);
    };
    const { iniciarAmbiente } = await import('../suporte/ambiente.js');
    amb = await iniciarAmbiente();
    process.env.LOG_NIVEL = 'info'; // iniciarAmbiente força 'silent'; o módulo já foi carregado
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
    linhas.length = 0;
  });

  it('uso normal e erros não deixam dado pessoal nos logs', async () => {
    const carla = await amb.entrar('carla');
    const bruno = await amb.entrar('bruno');
    const dados = pessoaValida(7);
    const cadastro = await cadastrarPessoa(carla, dados).expect(201);

    // Fluxos que carregam CPF, nascimento e telefone no corpo ou na query.
    await bruno.post('/api/v1/situacao/por-cpf').send({ cpf: dados.cpf }).expect(200);
    await carla.post('/api/v1/pessoas/busca').send({ cpf: dados.cpf }).expect(200);
    await carla.get('/api/v1/pessoas').query({ busca: 'marina' }).expect(200);
    await carla.get(`/api/v1/pessoas/${cadastro.body.id}`).expect(200);
    // Erros: CPF inválido, CPF duplicado, login recusado, rota inexistente.
    await bruno.post('/api/v1/situacao/por-cpf').send({ cpf: '11111111111' }).expect(422);
    await cadastrarPessoa(carla, dados).expect((r) => expect(r.status).toBe(409));
    await amb
      .http()
      .post('/api/v1/auth/sign-in/username')
      .send({ usuario: 'carla', senha: SENHA_ERRADA })
      .expect((r) => expect(r.status).toBeGreaterThanOrEqual(400));
    await carla
      .get(`/api/v1/pessoas/${dados.cpf}`)
      .expect((r) => expect(r.status).toBeGreaterThanOrEqual(400));

    const saida = linhas.join('');
    // Sem isto o teste passaria por vazio: os logs de requisição precisam existir.
    expect(saida).toContain('/api/v1/pessoas');
    expect(saida).toContain('/api/v1/situacao/por-cpf');

    const proibidos = [
      dados.cpf,
      dados.cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4'),
      dados.nascimento,
      dados.telefone,
      dados.telefone.replace(/\D/g, ''),
      SENHA_ERRADA,
      cpfDeTeste(8),
    ];
    for (const valor of proibidos) expect(saida, `log contém ${valor}`).not.toContain(valor);
    // Qualquer CPF formatado (###.###.###-##) ou cookie de sessão também não pode aparecer.
    expect(saida).not.toMatch(/\d{3}\.\d{3}\.\d{3}-\d{2}/);
    expect(saida.toLowerCase()).not.toMatch(/cookie|set-cookie|authorization/);
  });
});

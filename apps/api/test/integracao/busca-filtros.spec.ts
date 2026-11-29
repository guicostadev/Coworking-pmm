import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';
import {
  aprovar,
  criarDocumentos,
  criarEdital,
  criarEquipe,
  criarPessoa,
  darAceite,
  emitir,
  fixarHoje,
  indicar,
  soltarHoje,
} from '../suporte/us3.js';

describe('busca de pessoas com situação de acesso e filtros (US3, FR-012, FR-022)', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    fixarHoje();
    amb = await iniciarAmbiente();
  });
  afterAll(async () => {
    soltarHoje();
    await amb.fechar();
  });
  beforeEach(async () => {
    await amb.limpar();
  });

  /**
   * Pessoa 1: sem autorização. Pessoa 2: aprovada, aguardando aceite (edital 01).
   * Pessoa 3: acesso liberado (edital 01, perfil empreendedor). Pessoa 4: acesso liberado (edital 02).
   * Pessoa 5: indicada, aguardando aprovação (edital 01).
   */
  async function cenario() {
    const equipe = await criarEquipe(amb);
    const docs = await criarDocumentos(equipe.ana);
    const e1 = await criarEdital(equipe.ana, { numero: '01' });
    const e2 = await criarEdital(equipe.ana, { numero: '02' });
    const p = [
      await criarPessoa(amb, equipe.carla, 1),
      await criarPessoa(amb, equipe.carla, 2),
      await criarPessoa(amb, equipe.carla, 3, { perfil: 'EMPREENDEDOR' }),
      await criarPessoa(amb, equipe.carla, 4),
      await criarPessoa(amb, equipe.carla, 5),
    ] as [string, string, string, string, string];

    const ind = async (pessoa: string, edital: typeof e1) =>
      indicar(equipe.carla, (await emitir(equipe.carla, { pessoaId: pessoa }, edital)).id, pessoa);

    const i2 = await ind(p[1], e1);
    await aprovar(equipe.rafael, i2.id).expect(200);

    const i3 = await ind(p[2], e1);
    await aprovar(equipe.rafael, i3.id).expect(200);
    await darAceite(amb, i3.id, docs);

    const i4 = await ind(p[3], e2);
    await aprovar(equipe.rafael, i4.id).expect(200);
    await darAceite(amb, i4.id, docs);

    await ind(p[4], e1);
    return { ...equipe, docs, e1, e2, p };
  }

  const buscar = async (
    agente: Awaited<ReturnType<typeof criarEquipe>>['bruno'],
    consulta: Record<string, string | number> = {},
  ) => (await agente.get('/api/v1/pessoas').query(consulta).expect(200)).body;
  const nomes = (corpo: { itens: { nomeCompleto: string }[] }) =>
    corpo.itens.map((i) => i.nomeCompleto);

  it('a lista traz a situação de acesso real de cada pessoa', async () => {
    const c = await cenario();
    const corpo = await buscar(c.bruno);
    expect(corpo.total).toBe(5);
    const porNome = Object.fromEntries(
      corpo.itens.map((i: { nomeCompleto: string; situacaoAcesso: unknown }) => [
        i.nomeCompleto,
        i.situacaoAcesso,
      ]),
    );
    expect(porNome['Pessoa 1']).toMatchObject({ codigo: 'SEM_AUTORIZACAO', liberado: false });
    expect(porNome['Pessoa 2']).toMatchObject({ codigo: 'AGUARDANDO_ACEITE', liberado: false });
    expect(porNome['Pessoa 3']).toMatchObject({
      codigo: 'ATIVA',
      rotulo: 'Acesso liberado',
      liberado: true,
      aceiteAtualizar: false,
    });
    expect(porNome['Pessoa 4']).toMatchObject({ codigo: 'ATIVA', liberado: true });
    expect(porNome['Pessoa 5']).toMatchObject({ codigo: 'AGUARDANDO_APROVACAO', liberado: false });
  });

  it('a busca por CPF e o resumo da pessoa trazem a mesma situação', async () => {
    const c = await cenario();
    const { cpfDeTeste } = await import('../suporte/us1.js');
    const r = await c.bruno
      .post('/api/v1/pessoas/busca')
      .send({ cpf: cpfDeTeste(3) })
      .expect(200);
    expect(r.body.itens[0].situacaoAcesso).toMatchObject({ codigo: 'ATIVA', liberado: true });
    const resumo = await c.bruno.get(`/api/v1/pessoas/${c.p[2]}`).expect(200);
    expect(resumo.body.situacaoAcesso).toMatchObject({ codigo: 'ATIVA', liberado: true });
    const sem = await c.bruno.get(`/api/v1/pessoas/${c.p[0]}`).expect(200);
    expect(sem.body.situacaoAcesso).toMatchObject({ codigo: 'SEM_AUTORIZACAO' });
  });

  it('filtra pela situação exata', async () => {
    const c = await cenario();
    expect(nomes(await buscar(c.bruno, { situacao: 'AGUARDANDO_ACEITE' }))).toEqual(['Pessoa 2']);
    expect(nomes(await buscar(c.bruno, { situacao: 'ATIVA' }))).toEqual(['Pessoa 3', 'Pessoa 4']);
    expect(nomes(await buscar(c.bruno, { situacao: 'SEM_AUTORIZACAO' }))).toEqual(['Pessoa 1']);
    expect(nomes(await buscar(c.bruno, { situacao: 'REVOGADA' }))).toEqual([]);
  });

  it('filtra por quem pode ou não entrar', async () => {
    const c = await cenario();
    expect(nomes(await buscar(c.bruno, { acesso: 'LIBERADO' }))).toEqual(['Pessoa 3', 'Pessoa 4']);
    const sem = await buscar(c.bruno, { acesso: 'SEM_ACESSO' });
    expect(nomes(sem)).toEqual(['Pessoa 1', 'Pessoa 2', 'Pessoa 5']);
    expect(sem.total).toBe(3);
  });

  it('filtra por edital e por modalidade', async () => {
    const c = await cenario();
    expect(nomes(await buscar(c.bruno, { editalId: c.e1.editalId }))).toEqual([
      'Pessoa 2',
      'Pessoa 3',
      'Pessoa 5',
    ]);
    expect(nomes(await buscar(c.bruno, { editalId: c.e2.editalId }))).toEqual(['Pessoa 4']);
    expect(nomes(await buscar(c.bruno, { modalidadeId: c.e2.modalidadeId }))).toEqual(['Pessoa 4']);
    expect(nomes(await buscar(c.bruno, { modalidadeId: c.e1.modalidadeId }))).toEqual([
      'Pessoa 2',
      'Pessoa 3',
      'Pessoa 5',
    ]);
  });

  it('filtra por perfil e combina os filtros', async () => {
    const c = await cenario();
    expect(nomes(await buscar(c.bruno, { perfil: 'EMPREENDEDOR' }))).toEqual(['Pessoa 3']);
    expect(nomes(await buscar(c.bruno, { acesso: 'LIBERADO', editalId: c.e1.editalId }))).toEqual([
      'Pessoa 3',
    ]);
    expect(nomes(await buscar(c.bruno, { situacao: 'ATIVA', perfil: 'EMPREENDEDOR' }))).toEqual([
      'Pessoa 3',
    ]);
    expect(nomes(await buscar(c.bruno, { situacao: 'ATIVA', editalId: 'nao-existe' }))).toEqual([]);
    expect(nomes(await buscar(c.bruno, { busca: 'pessoa 4', acesso: 'LIBERADO' }))).toEqual([
      'Pessoa 4',
    ]);
  });

  it('pagina depois de filtrar por situação, com o total certo', async () => {
    const c = await cenario();
    const p1 = await buscar(c.bruno, { acesso: 'SEM_ACESSO', tamanho: 2, pagina: 1 });
    expect(nomes(p1)).toEqual(['Pessoa 1', 'Pessoa 2']);
    expect(p1.total).toBe(3);
    const p2 = await buscar(c.bruno, { acesso: 'SEM_ACESSO', tamanho: 2, pagina: 2 });
    expect(nomes(p2)).toEqual(['Pessoa 5']);
    expect(p2.total).toBe(3);
    const p3 = await buscar(c.bruno, { acesso: 'SEM_ACESSO', tamanho: 2, pagina: 3 });
    expect(p3.itens).toEqual([]);
  });

  it('nova versão do Regimento: continua liberada, com o aviso "aceite a atualizar"', async () => {
    const c = await cenario();
    await c.ana
      .post('/api/v1/documentos-normativos')
      .send({
        tipo: 'REGIMENTO',
        identificacao: 'Decreto novo',
        versao: '2',
        vigenteDesde: '2026-03-01',
        texto: 'v2',
      })
      .expect(201);
    const corpo = await buscar(c.bruno, { acesso: 'LIBERADO' });
    expect(nomes(corpo)).toEqual(['Pessoa 3', 'Pessoa 4']);
    for (const i of corpo.itens) expect(i.situacaoAcesso.aceiteAtualizar).toBe(true);
  });

  it('situação inexistente no filtro é recusada (400)', async () => {
    const c = await cenario();
    const r = await c.bruno.get('/api/v1/pessoas').query({ situacao: 'QUALQUER' }).expect(400);
    expect(r.body.erro.codigo).toBe('ENTRADA_INVALIDA');
    await c.bruno.get('/api/v1/pessoas').query({ acesso: 'TALVEZ' }).expect(400);
  });

  it('nunca devolve CPF completo nas listas filtradas', async () => {
    const c = await cenario();
    const { cpfDeTeste } = await import('../suporte/us1.js');
    const texto = JSON.stringify(await buscar(c.bruno, { acesso: 'LIBERADO' }));
    for (let n = 1; n <= 5; n++) expect(texto).not.toContain(cpfDeTeste(n));
  });
});

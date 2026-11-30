import { Controller, Delete, Get, Module, Post } from '@nestjs/common';
import { DiscoveryModule, DiscoveryService, Reflector } from '@nestjs/core';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { PERFIS_PADRAO, PERMISSOES_PERFIL_PADRAO, type Permissao } from '@coworking/contratos';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  Autenticado,
  Permissoes,
  POLITICA_AUTENTICADO,
  POLITICA_PERMISSOES,
  POLITICA_PUBLICA,
  Publico,
} from '../../src/comum/permissoes/politica.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';

// Rotas de apoio só para os testes, para exercitar cada tipo de política.
@Controller('teste-politicas')
class RotasDeTesteController {
  @Publico() @Get('aberta') aberta() {
    return { ok: true };
  }
  @Autenticado() @Get('autenticada') autenticada() {
    return { ok: true };
  }
  @Permissoes('aprovar_indicacao') @Post('aprovar') aprovar() {
    return { ok: true };
  }
  @Permissoes('aprovar_indicacao', 'registrar_decisao') @Delete('duas') duas() {
    return { ok: true };
  }
  @Get('sem-politica') semPolitica() {
    return { ok: true };
  }
}
@Module({ controllers: [RotasDeTesteController] })
class ModuloDeTeste {}

// Só dá acesso ao serviço de descoberta de rotas; não acrescenta nenhuma rota.
@Module({ imports: [DiscoveryModule] })
class ModuloDescoberta {}

describe('guard de sessão e permissões', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    amb = await iniciarAmbiente([ModuloDeTeste]);
  });
  afterAll(async () => amb.fechar());
  beforeEach(async () => {
    await amb.limpar();
    await amb.semearPerfis();
  });

  it('rota pública não exige login', async () => {
    await amb.http().get('/api/v1/teste-politicas/aberta').expect(200);
  });

  it('rota sem política é negada (falha fechado), mesmo para administrador', async () => {
    await amb.criarServidor({ usuario: 'ana', perfis: ['Administrador'] });
    const ana = await amb.entrar('ana');
    const res = await ana.get('/api/v1/teste-politicas/sem-politica').expect(403);
    expect(res.body.erro.codigo).toBe('SEM_PERMISSAO');
  });

  it('sem login recebe 401 em rota protegida', async () => {
    const res = await amb.http().get('/api/v1/teste-politicas/autenticada').expect(401);
    expect(res.body.erro.codigo).toBe('NAO_AUTENTICADO');
    await amb.http().post('/api/v1/teste-politicas/aprovar').expect(401);
  });

  it('servidor autenticado acessa rota "autenticado" sem permissão específica', async () => {
    await amb.criarServidor({ usuario: 'bruno', perfis: ['Recepção'] });
    const bruno = await amb.entrar('bruno');
    await bruno.get('/api/v1/teste-politicas/autenticada').expect(200);
  });

  it('perfil sem a permissão recebe 403; com a permissão passa (SC-008)', async () => {
    await amb.criarServidor({ usuario: 'carla', perfis: ['Atendimento'] });
    await amb.criarServidor({ usuario: 'rafael', perfis: ['Autorizador'] });
    const carla = await amb.entrar('carla');
    const rafael = await amb.entrar('rafael');
    const negado = await carla.post('/api/v1/teste-politicas/aprovar').expect(403);
    expect(negado.body.erro.codigo).toBe('SEM_PERMISSAO');
    await rafael.post('/api/v1/teste-politicas/aprovar').expect(201);
  });

  it('exige TODAS as permissões listadas', async () => {
    await amb.criarServidor({ usuario: 'rafael', perfis: ['Autorizador'] });
    await amb.criarServidor({ usuario: 'duplo', perfis: ['Autorizador', 'Administrador'] });
    await (await amb.entrar('rafael')).delete('/api/v1/teste-politicas/duas').expect(403);
    await (await amb.entrar('duplo')).delete('/api/v1/teste-politicas/duas').expect(200);
  });

  it('GET /eu devolve perfis e permissões efetivas (união dos perfis)', async () => {
    await amb.criarServidor({ usuario: 'duplo', perfis: ['Autorizador', 'Atendimento'] });
    const res = await (await amb.entrar('duplo')).get('/api/v1/eu').expect(200);
    expect(res.body.perfis.sort()).toEqual(['Atendimento', 'Autorizador']);
    expect(res.body.permissoes).toContain('aprovar_indicacao');
    expect(res.body.permissoes).toContain('cadastrar_pessoas');
    expect(res.body.permissoes).not.toContain('registrar_decisao');
    expect(res.body).not.toHaveProperty('senha');
  });
});

/**
 * Varredura automática (SC-008): toda rota REAL da API precisa declarar uma política, e toda rota
 * com permissões nega quem não as tem. Quando uma feature nova cria rotas, esta suíte já as cobre.
 */
describe('varredura das rotas da API', () => {
  let amb: Ambiente;
  beforeAll(async () => {
    amb = await iniciarAmbiente([ModuloDescoberta]);
    await amb.limpar();
    await amb.semearPerfis();
    await amb.criarServidor({ usuario: 'sem_perfil' });
    for (const perfil of PERFIS_PADRAO) {
      await amb.criarServidor({
        usuario: `perfil_${PERFIS_PADRAO.indexOf(perfil)}`,
        perfis: [perfil],
      });
    }
  });
  afterAll(async () => amb.fechar());

  function rotas() {
    const descoberta = amb.app.get(DiscoveryService, { strict: false });
    const refletor = amb.app.get(Reflector);
    const itens: {
      classe: string;
      metodo: string;
      verbo: RequestMethod;
      caminho: string;
      permissoes?: Permissao[];
      politica: boolean;
    }[] = [];
    for (const wrapper of descoberta.getControllers()) {
      const instancia = wrapper.instance as object | undefined;
      if (!instancia) continue;
      const prefixo = Reflect.getMetadata(PATH_METADATA, instancia.constructor) as string;
      for (const nome of Object.getOwnPropertyNames(Object.getPrototypeOf(instancia))) {
        const handler = (instancia as Record<string, unknown>)[nome];
        if (nome === 'constructor' || typeof handler !== 'function') continue;
        const verbo = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod | undefined;
        if (verbo === undefined) continue;
        const caminho = Reflect.getMetadata(PATH_METADATA, handler) as string;
        const alvos = [handler, instancia.constructor];
        const permissoes = refletor.getAllAndOverride<Permissao[] | undefined>(
          POLITICA_PERMISSOES,
          alvos,
        );
        const politica = Boolean(
          refletor.getAllAndOverride(POLITICA_PUBLICA, alvos) ||
          refletor.getAllAndOverride(POLITICA_AUTENTICADO, alvos) ||
          permissoes,
        );
        itens.push({
          classe: instancia.constructor.name,
          metodo: nome,
          verbo,
          caminho: `/api/v1/${prefixo}/${caminho}`.replace(/\/+/g, '/').replace(/\/$/, ''),
          permissoes,
          politica,
        });
      }
    }
    return itens;
  }

  it('encontra as rotas e todas declaram política de acesso', () => {
    const todas = rotas();
    expect(todas.length).toBeGreaterThan(0);
    const sem = todas.filter((r) => !r.politica).map((r) => `${r.classe}.${r.metodo}`);
    expect(sem).toEqual([]);
  });

  it('toda rota com permissões nega servidor sem perfil', async () => {
    const agente = await amb.entrar('sem_perfil');
    const comPermissao = rotas().filter((r) => r.permissoes?.length);
    const verbos: Record<number, 'get' | 'post' | 'put' | 'delete' | 'patch'> = {
      [RequestMethod.GET]: 'get',
      [RequestMethod.POST]: 'post',
      [RequestMethod.PUT]: 'put',
      [RequestMethod.DELETE]: 'delete',
      [RequestMethod.PATCH]: 'patch',
    };
    for (const r of comPermissao) {
      const verbo = verbos[r.verbo];
      if (!verbo) continue;
      const res = await agente[verbo](r.caminho.replace(/:[A-Za-z]+/g, 'x'));
      expect(res.status, `${r.classe}.${r.metodo} ${r.caminho}`).toBe(403);
    }
  });

  it('cada perfil padrão é barrado (403) nas rotas cuja permissão não tem e não é barrado nas que tem (SC-008)', async () => {
    const verbos: Record<number, 'get' | 'post' | 'put' | 'delete' | 'patch'> = {
      [RequestMethod.GET]: 'get',
      [RequestMethod.POST]: 'post',
      [RequestMethod.PUT]: 'put',
      [RequestMethod.DELETE]: 'delete',
      [RequestMethod.PATCH]: 'patch',
    };
    const comPermissao = rotas().filter((r) => r.permissoes?.length);
    for (const perfil of PERFIS_PADRAO) {
      const agente = await amb.entrar(`perfil_${PERFIS_PADRAO.indexOf(perfil)}`);
      const tem = new Set<string>(PERMISSOES_PERFIL_PADRAO[perfil]);
      for (const r of comPermissao) {
        const verbo = verbos[r.verbo];
        if (!verbo) continue;
        const res = await agente[verbo](r.caminho.replace(/:[A-Za-z]+/g, 'x'));
        const permitido = r.permissoes!.every((p) => tem.has(p));
        const rotulo = `${perfil}: ${r.classe}.${r.metodo} ${r.caminho}`;
        if (permitido) expect(res.status, rotulo).not.toBe(403);
        else expect(res.status, rotulo).toBe(403);
      }
    }
  });
});

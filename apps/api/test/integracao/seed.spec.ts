import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PERMISSOES_PERFIL_PADRAO } from '@coworking/contratos';
import { SeedService } from '../../src/seed/seed.service.js';
import { iniciarAmbiente, type Ambiente } from '../suporte/ambiente.js';

describe('carga inicial (seed)', () => {
  let amb: Ambiente;
  let seed: SeedService;
  beforeAll(async () => {
    amb = await iniciarAmbiente([SeedModuloDeTeste]);
    seed = amb.app.get(SeedService);
  });
  afterAll(async () => amb.fechar());
  beforeEach(async () => amb.limpar());

  it('cria os perfis padrão com as permissões do contrato', async () => {
    await seed.semear();
    const perfis = await amb.prisma.perfil.findMany({ include: { permissoes: true } });
    expect(perfis.map((p) => p.nome).sort()).toEqual(
      ['Administrador', 'Atendimento', 'Autorizador', 'Recepção'].sort(),
    );
    for (const p of perfis) {
      expect(p.sistema).toBe(true);
      const esperado = PERMISSOES_PERFIL_PADRAO[p.nome as keyof typeof PERMISSOES_PERFIL_PADRAO];
      expect(p.permissoes.map((x) => x.permissao).sort()).toEqual([...esperado].sort());
    }
  });

  it('cria as regras de retenção do README marcadas como a validar com o DPO', async () => {
    await seed.semear();
    const regras = await amb.prisma.regraRetencao.findMany();
    expect(regras.map((r) => r.tipo).sort()).toEqual(
      [
        'CADASTRO_RECUSADO_OU_INCOMPLETO',
        'FOTO_ROSTO',
        'LOG_AUDITORIA',
        'MENOR_AGUARDANDO_TERMO',
        'TERMO_RESPONSAVEL',
      ].sort(),
    );
    expect(regras.every((r) => r.referencia.includes('validar com o DPO'))).toBe(true);
    expect(regras.find((r) => r.tipo === 'MENOR_AGUARDANDO_TERMO')!.prazoDias).toBe(30);
    expect(regras.find((r) => r.tipo === 'LOG_AUDITORIA')!.prazoDias).toBe(5 * 365);
  });

  it('cria Ana, Rafael, Carla e Bruno com os perfis certos, e eles conseguem entrar', async () => {
    await seed.semear();
    const servidores = await amb.prisma.servidor.findMany({
      include: { perfis: { include: { perfil: true } } },
    });
    const porUsuario = Object.fromEntries(
      servidores.map((s) => [s.username, s.perfis.map((p) => p.perfil.nome)]),
    );
    expect(porUsuario).toEqual({
      ana: ['Administrador'],
      rafael: ['Autorizador'],
      carla: ['Atendimento'],
      bruno: ['Recepção'],
    });
    await amb
      .http()
      .post('/api/v1/auth/sign-in/username')
      .send({ usuario: 'ana', senha: SeedService.SENHA_HOMOLOGACAO })
      .expect(200);
  });

  it('pode rodar de novo sem duplicar nada nem trocar a senha de quem já existe', async () => {
    await seed.semear();
    await seed.semear();
    expect(await amb.prisma.servidor.count()).toBe(4);
    expect(await amb.prisma.perfil.count()).toBe(4);
    expect(await amb.prisma.regraRetencao.count()).toBe(5);
  });

  it('com SEED_CONTA_PROVISORIA=1 cria também a conta que obriga a troca de senha', async () => {
    process.env.SEED_CONTA_PROVISORIA = '1';
    try {
      await seed.semear();
    } finally {
      delete process.env.SEED_CONTA_PROVISORIA;
    }
    const s = await amb.prisma.servidor.findUniqueOrThrow({ where: { username: 'provisoria' } });
    expect(s.deveTrocarSenha).toBe(true);
    const res = await amb
      .http()
      .post('/api/v1/auth/sign-in/username')
      .send({ usuario: 'provisoria', senha: SeedService.SENHA_HOMOLOGACAO })
      .expect(200);
    expect(res.body).toEqual({ deveTrocarSenha: true });
  });

  it('recusa criar servidores fictícios em produção', async () => {
    process.env.APP_AMBIENTE = 'producao';
    try {
      await expect(seed.semear()).rejects.toThrow(/produção/);
    } finally {
      process.env.APP_AMBIENTE = 'desenvolvimento';
    }
  });
});

import { Module } from '@nestjs/common';
@Module({ providers: [SeedService], exports: [SeedService] })
class SeedModuloDeTeste {}

import { PERFIS_PADRAO, PERMISSOES_PERFIL_PADRAO } from '@coworking/contratos';
import { Injectable, Logger } from '@nestjs/common';
import type { TipoRetencao } from '../gerado/prisma/client.js';
import { ambienteAtual } from '../comum/config/ambiente.js';
import { novoId } from '../comum/ids.js';
import { PrismaService } from '../comum/prisma/prisma.service.js';
import { ServidoresContaService } from '../modulos/auth/servidores-conta.service.js';

const A_VALIDAR = 'padrão do README; a validar com o DPO e a tabela de temporalidade';

/** Prazos de referência do README (controle de acesso v2.0), sempre editáveis pelo administrador. */
const RETENCAO: { tipo: TipoRetencao; prazoDias: number; referencia: string }[] = [
  {
    tipo: 'CADASTRO_RECUSADO_OU_INCOMPLETO',
    prazoDias: 90,
    referencia: `Cadastros recusados ou não concluídos: 90 dias — ${A_VALIDAR}`,
  },
  {
    tipo: 'MENOR_AGUARDANDO_TERMO',
    prazoDias: 30,
    referencia: `Cadastro de menor aguardando termo: 30 dias — ${A_VALIDAR}`,
  },
  {
    tipo: 'TERMO_RESPONSAVEL',
    prazoDias: 5 * 365,
    referencia: `Termo do menor: vínculo + 5 anos (contados a partir do fim do vínculo) — ${A_VALIDAR}`,
  },
  {
    tipo: 'FOTO_ROSTO',
    prazoDias: 90,
    referencia: `Foto de rosto: mesmo prazo do cadastro (90 dias quando não há vínculo) — ${A_VALIDAR}`,
  },
  {
    tipo: 'LOG_AUDITORIA',
    prazoDias: 5 * 365,
    referencia: `Logs de auditoria: 5 anos — ${A_VALIDAR}`,
  },
];

const SERVIDORES_FICTICIOS = [
  { usuario: 'ana', nome: 'Ana (Administradora)', perfil: 'Administrador' },
  { usuario: 'rafael', nome: 'Rafael (Autorizador)', perfil: 'Autorizador' },
  { usuario: 'carla', nome: 'Carla (Atendimento)', perfil: 'Atendimento' },
  { usuario: 'bruno', nome: 'Bruno (Recepção)', perfil: 'Recepção' },
] as const;

/**
 * Carga inicial idempotente: perfis padrão, regras de retenção e quatro servidores fictícios de
 * homologação. Regimento, horário, espaços e Termo de exemplo entram junto com as tabelas deles
 * (US1/US2). Nunca roda com servidores fictícios em produção.
 */
@Injectable()
export class SeedService {
  static readonly SENHA_HOMOLOGACAO = 'homologacao-2026!';
  private readonly log = new Logger(SeedService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly contas: ServidoresContaService,
  ) {}

  async semear(): Promise<void> {
    if (ambienteAtual() === 'producao') {
      throw new Error('A carga de servidores fictícios não roda em produção.');
    }
    await this.perfis();
    await this.retencao();
    await this.servidores();
    if (process.env.SEED_CONTA_PROVISORIA === '1') await this.contaProvisoria();
    this.log.log('carga inicial concluída');
  }

  private async perfis(): Promise<void> {
    for (const nome of PERFIS_PADRAO) {
      const existente = await this.prisma.perfil.findUnique({ where: { nome } });
      if (existente) continue; // não sobrescreve ajustes feitos pelo administrador
      await this.prisma.perfil.create({
        data: {
          id: novoId(),
          nome,
          sistema: true,
          permissoes: {
            create: PERMISSOES_PERFIL_PADRAO[nome].map((permissao) => ({ permissao })),
          },
        },
      });
    }
  }

  private async retencao(): Promise<void> {
    for (const regra of RETENCAO) {
      await this.prisma.regraRetencao.upsert({
        where: { tipo: regra.tipo },
        create: regra,
        update: {}, // prazo já ajustado pelo administrador é mantido
      });
    }
  }

  /** Só para o teste ponta a ponta: conta com senha provisória, que obriga a troca no primeiro acesso. */
  private async contaProvisoria(): Promise<void> {
    if (await this.prisma.servidor.findUnique({ where: { username: 'provisoria' } })) return;
    await this.contas.criarConta({
      usuario: 'provisoria',
      nome: 'Conta com senha provisória',
      email: 'provisoria@homologacao.coworking.local',
      senha: SeedService.SENHA_HOMOLOGACAO,
      deveTrocarSenha: true,
    });
  }

  private async servidores(): Promise<void> {
    for (const s of SERVIDORES_FICTICIOS) {
      if (await this.prisma.servidor.findUnique({ where: { username: s.usuario } })) continue;
      const { id } = await this.contas.criarConta({
        usuario: s.usuario,
        nome: s.nome,
        email: `${s.usuario}@homologacao.coworking.local`,
        senha: SeedService.SENHA_HOMOLOGACAO,
      });
      const perfil = await this.prisma.perfil.findUniqueOrThrow({ where: { nome: s.perfil } });
      await this.prisma.servidorPerfil.create({ data: { servidorId: id, perfilId: perfil.id } });
    }
  }
}

import { createHash } from 'node:crypto';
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
 * Carga inicial idempotente: perfis padrão, regras de retenção, quatro servidores fictícios de
 * homologação, horário padrão, 20 espaços e documentos normativos de exemplo. Nunca roda com servidores fictícios em produção.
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
    await this.funcionamento();
    await this.espacos();
    await this.documentos();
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

  /** Horário padrão do README (controle de acesso v2.0); o administrador pode alterá-lo. */
  private async funcionamento(): Promise<void> {
    if ((await this.prisma.configuracaoFuncionamento.count()) > 0) return;
    const util = [1, 2, 3, 4, 5].flatMap((diaSemana) => [
      { diaSemana, nome: 'Manhã', inicio: '08:00', fim: '12:00', exigeReserva: false },
      { diaSemana, nome: 'Tarde', inicio: '13:30', fim: '17:30', exigeReserva: false },
      { diaSemana, nome: 'Noite', inicio: '18:00', fim: '22:00', exigeReserva: true },
    ]);
    const sabado = [
      { diaSemana: 6, nome: 'Manhã', inicio: '08:00', fim: '12:00', exigeReserva: false },
      { diaSemana: 6, nome: 'Tarde', inicio: '13:30', fim: '17:00', exigeReserva: false },
    ];
    await this.prisma.configuracaoFuncionamento.create({
      data: {
        id: novoId(),
        vigenteDesde: new Date('2026-01-01T00:00:00.000Z'),
        observacao: 'Horário padrão do README; domingos e feriados fechado',
        turnos: { create: [...util, ...sabado].map((t) => ({ id: novoId(), ...t })) },
      },
    });
  }

  /** 20 espaços do protótipo: 12 individuais, 6 para 4 pessoas e 2 para 6 pessoas (60 vagas). */
  private async espacos(): Promise<void> {
    if ((await this.prisma.espacoTrabalho.count()) > 0) return;
    const grupos = [
      { prefixo: 'Individual', quantidade: 12, capacidade: 1 },
      { prefixo: 'Mesa de 4', quantidade: 6, capacidade: 4 },
      { prefixo: 'Mesa de 6', quantidade: 2, capacidade: 6 },
    ];
    for (const g of grupos) {
      for (let i = 1; i <= g.quantidade; i++) {
        await this.prisma.espacoTrabalho.create({
          data: {
            id: novoId(),
            nome: `${g.prefixo} ${String(i).padStart(2, '0')}`,
            capacidade: g.capacidade,
          },
        });
      }
    }
  }

  /**
   * Regimento vigente e um Termo de exemplo. O `texto_hash` aqui identifica a versão de referência
   * das specs; ao cadastrar o texto oficial pela tela, o hash passa a ser o do texto enviado.
   */
  private async documentos(): Promise<void> {
    const docs = [
      {
        tipo: 'REGIMENTO' as const,
        identificacao:
          'Decreto nº 1846/2026 — Regimento Interno do Espaço Coworking Impulso Maringá',
        versao: '2026',
        vigenteDesde: '2026-01-01',
      },
      {
        tipo: 'TERMO_AUTORIZACAO' as const,
        identificacao: 'Termo de Autorização de Uso (exemplo de homologação)',
        versao: 'exemplo-1',
        vigenteDesde: '2026-01-01',
      },
    ];
    for (const d of docs) {
      const existe = await this.prisma.documentoNormativo.findFirst({
        where: { tipo: d.tipo, versao: d.versao },
      });
      if (existe) continue;
      await this.prisma.documentoNormativo.create({
        data: {
          id: novoId(),
          tipo: d.tipo,
          identificacao: d.identificacao,
          versao: d.versao,
          vigenteDesde: new Date(`${d.vigenteDesde}T00:00:00.000Z`),
          textoHash: createHash('sha256')
            .update(`${d.tipo}|${d.identificacao}|${d.versao}`)
            .digest('hex'),
        },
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

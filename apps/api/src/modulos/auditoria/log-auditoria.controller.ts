import { consultaAuditoriaSchema, type Pagina } from '@coworking/contratos';
import { Controller, Get, Query } from '@nestjs/common';
import { Permissoes } from '../../comum/permissoes/politica.js';
import { analisar } from '../../comum/validacao.js';
import { LogAuditoriaRepository } from './log-auditoria.repository.js';

export interface RegistroAuditoriaView {
  id: string;
  ocorridoEm: string;
  servidor: { id: string; nome: string } | null;
  ator: string;
  acao: string;
  entidade: string;
  entidadeId: string | null;
  antes: unknown;
  depois: unknown;
}

@Controller('auditoria')
export class LogAuditoriaController {
  constructor(private readonly repositorio: LogAuditoriaRepository) {}

  /** Consulta paginada do log, do mais recente ao mais antigo (FR-039). */
  @Permissoes('ver_log_auditoria')
  @Get()
  async consultar(@Query() consulta: unknown): Promise<Pagina<RegistroAuditoriaView>> {
    const c = analisar(consultaAuditoriaSchema, consulta);
    const { total, itens } = await this.repositorio.consultar(c);
    return {
      total,
      pagina: c.pagina,
      itens: itens.map((r) => ({
        id: r.id,
        ocorridoEm: r.ocorridoEm.toISOString(),
        servidor: r.servidor ? { id: r.servidor.id, nome: r.servidor.name } : null,
        ator: r.ator,
        acao: r.acao,
        entidade: r.entidade,
        entidadeId: r.entidadeId,
        antes: r.antes,
        depois: r.depois,
      })),
    };
  }
}

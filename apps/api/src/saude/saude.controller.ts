import { Controller, Get } from '@nestjs/common';
import { Publico } from '../comum/permissoes/politica.js';

@Controller('saude')
export class SaudeController {
  /** Usado pelo orquestrador de contêineres. Não consulta o banco nem expõe versões. */
  @Publico()
  @Get()
  verificar(): { status: 'ok' } {
    return { status: 'ok' };
  }
}

import { Controller, Get } from '@nestjs/common';

@Controller('saude')
export class SaudeController {
  /** Usado pelo orquestrador de contêineres. Não consulta o banco nem expõe versões. */
  @Get()
  verificar(): { status: 'ok' } {
    return { status: 'ok' };
  }
}

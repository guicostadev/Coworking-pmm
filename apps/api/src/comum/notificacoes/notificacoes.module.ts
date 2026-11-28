import { Global, Module } from '@nestjs/common';
import { CanalEmail } from './canal-email.js';
import { CanalNotificacao } from './canal-notificacao.js';

@Global()
@Module({
  providers: [CanalEmail, { provide: CanalNotificacao, useExisting: CanalEmail }],
  exports: [CanalNotificacao, CanalEmail],
})
export class NotificacoesModule {}

import { modoMvp } from '../../src/painel/recursos';

export const dynamic = 'force-dynamic';

/** Recursos ligados neste ambiente. `MVP=0` liga auditoria, LGPD e retenção (fora do MVP). */
export function GET() {
  return Response.json({ mvp: modoMvp() });
}

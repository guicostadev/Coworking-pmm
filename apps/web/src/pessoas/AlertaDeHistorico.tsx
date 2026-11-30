import type { HistoricoDecisao } from '../api-cliente/pessoas';
import { brData } from './SituacaoDeAcesso';

/** Alerta de histórico (FR-015) de pessoa ou organização: informa, nunca bloqueia. */
export function AlertaDeHistorico({
  historico,
  sujeito,
}: {
  historico: HistoricoDecisao[] | null | undefined;
  sujeito: 'pessoa' | 'organização';
}) {
  if (!historico || historico.length === 0) return null;
  return (
    <div role="note" className="mn-alert mn-alert-warning">
      <div className="mn-alert-body">
        Histórico:{' '}
        {historico
          .map(
            (h) =>
              `${h.tipo === 'REVOGACAO' ? 'revogação' : 'descredenciamento'} em ${brData(h.dataDecisao)}${h.recursoProvido ? ' (revertido em recurso)' : ''}`,
          )
          .join('; ')}
        . É um alerta, não bloqueia nova indicação{' '}
        {sujeito === 'pessoa' ? 'da pessoa' : 'da organização'}.
      </div>
    </div>
  );
}

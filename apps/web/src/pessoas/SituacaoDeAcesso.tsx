import type { Pessoa } from '../api-cliente/pessoas';

/** Situação de acesso em texto e cor (a cor nunca é a única pista). */
export function SituacaoDeAcesso({
  pessoa,
}: {
  pessoa: Pick<Pessoa, 'situacaoAcesso' | 'alertaHistorico' | 'situacaoCadastro'>;
}) {
  const s = pessoa.situacaoAcesso;
  const classe = s.liberado
    ? 'mn-badge-success'
    : s.codigo.startsWith('AGUARDANDO') || s.codigo === 'SEM_AUTORIZACAO'
      ? 'mn-badge-warning'
      : 'mn-badge-danger';
  return (
    <>
      <span className={`mn-badge ${classe}`}>{s.rotulo}</span>
      {pessoa.situacaoCadastro === 'AGUARDANDO_TERMO_RESPONSAVEL' ? (
        <span className="mn-badge mn-badge-warning">Aguardando termo do responsável</span>
      ) : null}
      {s.aceiteAtualizar ? <span className="mn-form-hint"> Aceite a atualizar</span> : null}
      {pessoa.alertaHistorico ? (
        <span className="mn-form-hint"> Histórico de descredenciamento ou revogação</span>
      ) : null}
    </>
  );
}

export const brData = (iso: string) => iso.split('-').reverse().join('/');

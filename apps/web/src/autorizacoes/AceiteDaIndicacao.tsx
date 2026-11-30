'use client';

import Link from 'next/link';
import { useState } from 'react';
import { decidirAceiteSei, registrarAceiteSei, type Indicacao } from '../api-cliente/autorizacoes';
import { Campo } from '../ui/Campo';

interface Props {
  indicacao: Indicacao;
  /** Pode registrar aceite (terminal ou SEI). */
  registra: boolean;
  /** Pode aprovar ou recusar aceite via SEI. */
  decide: boolean;
  executar: (acao: () => Promise<unknown>, texto: string) => Promise<boolean>;
}

/** O que falta do aceite de uma pessoa aprovada: terminal, SEI e aprovação do gestor (FR-020). */
export function AceiteDaIndicacao({ indicacao: i, registra, decide, executar }: Props) {
  const [modo, setModo] = useState<'sei' | 'recusar' | null>(null);
  const [processo, setProcesso] = useState('');
  const [motivo, setMotivo] = useState('');
  const aceite = i.aceite ?? null;
  const fechar = () => {
    setModo(null);
    setProcesso('');
    setMotivo('');
  };

  if (aceite?.situacao === 'VALIDO') {
    return (
      <span className="mn-badge mn-badge-success">
        Aceite registrado{aceite.forma === 'SEI' ? ' (SEI)' : ' (terminal)'}
      </span>
    );
  }

  if (aceite?.situacao === 'AGUARDANDO_APROVACAO_GESTOR') {
    return (
      <>
        <span className="mn-badge mn-badge-warning">Aceite SEI aguardando o gestor</span>
        <span className="mn-form-hint"> Processo {aceite.processoSei}</span>
        {decide ? (
          modo === 'recusar' ? (
            <form
              className="mn-form"
              aria-label={`Recusar aceite de ${i.pessoaNome}`}
              onSubmit={(e) => {
                e.preventDefault();
                void executar(
                  () => decidirAceiteSei(aceite.id, 'RECUSAR', motivo),
                  'Aceite recusado.',
                ).then((ok) => (ok ? fechar() : undefined));
              }}
            >
              <Campo
                id={`motivo-aceite-${i.id}`}
                rotulo={`Motivo da recusa do aceite de ${i.pessoaNome}`}
                required
                maxLength={255}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              />
              <div className="mn-form-actions">
                <button type="button" className="mn-btn mn-btn-sm mn-btn-outline" onClick={fechar}>
                  Cancelar
                </button>
                <button type="submit" className="mn-btn mn-btn-sm mn-btn-danger">
                  Confirmar recusa do aceite
                </button>
              </div>
            </form>
          ) : (
            <div>
              <button
                type="button"
                className="mn-btn mn-btn-sm mn-btn-primary"
                aria-label={`Aprovar aceite de ${i.pessoaNome}`}
                onClick={() =>
                  executar(() => decidirAceiteSei(aceite.id, 'APROVAR'), 'Aceite aprovado.')
                }
              >
                Aprovar aceite
              </button>{' '}
              <button
                type="button"
                className="mn-btn mn-btn-sm mn-btn-outline-danger"
                aria-label={`Recusar aceite de ${i.pessoaNome}`}
                onClick={() => setModo('recusar')}
              >
                Recusar aceite
              </button>
            </div>
          )
        ) : null}
      </>
    );
  }

  if (!registra) {
    return aceite?.situacao === 'RECUSADO' ? (
      <span className="mn-form-hint">Aceite recusado: {aceite.motivoRecusa}</span>
    ) : (
      <span className="mn-form-hint">Aguardando aceite</span>
    );
  }

  return (
    <>
      {aceite?.situacao === 'RECUSADO' ? (
        <span className="mn-form-hint">Aceite recusado: {aceite.motivoRecusa}. </span>
      ) : null}
      {modo === 'sei' ? (
        <form
          className="mn-form"
          aria-label={`Aceite via SEI de ${i.pessoaNome}`}
          onSubmit={(e) => {
            e.preventDefault();
            void executar(
              () => registrarAceiteSei(i.id, processo),
              'Aceite via SEI registrado. Aguardando o gestor.',
            ).then((ok) => (ok ? fechar() : undefined));
          }}
        >
          <Campo
            id={`sei-${i.id}`}
            rotulo={`Número do processo SEI de ${i.pessoaNome}`}
            ajuda="Exemplo: 2026.0001/000001-0"
            required
            maxLength={30}
            value={processo}
            onChange={(e) => setProcesso(e.target.value)}
          />
          <div className="mn-form-actions">
            <button type="button" className="mn-btn mn-btn-sm mn-btn-outline" onClick={fechar}>
              Cancelar
            </button>
            <button type="submit" className="mn-btn mn-btn-sm mn-btn-primary">
              Registrar aceite via SEI
            </button>
          </div>
        </form>
      ) : (
        <>
          <Link
            className="mn-btn mn-btn-sm mn-btn-outline"
            href={`/terminal/aceite/${i.id}`}
            aria-label={`Registrar aceite de ${i.pessoaNome}`}
          >
            Registrar aceite
          </Link>{' '}
          <button
            type="button"
            className="mn-btn mn-btn-sm mn-btn-outline"
            aria-label={`Registrar aceite via SEI de ${i.pessoaNome}`}
            onClick={() => setModo('sei')}
          >
            Via SEI
          </button>
        </>
      )}
    </>
  );
}

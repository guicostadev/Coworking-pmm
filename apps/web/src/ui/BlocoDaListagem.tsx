import Link from 'next/link';
import type { ReactNode } from 'react';
import { Cartao } from './Cartao';

export interface CadastroDaListagem {
  rotulo: string;
  href: string;
  /** Falso quando a pessoa não tem a permissão de cadastrar: o botão não aparece. */
  permitido?: boolean;
}

/**
 * Bloco da listagem (padrão das telas administrativas, constituição IX): cartão com o título da lista
 * e, no cabeçalho dele, à direita, o botão primário de cadastro que leva à tela própria do formulário.
 * Telas sem cadastro (consulta, relatório) omitem `cadastro`.
 */
export function BlocoDaListagem({
  id,
  titulo,
  cadastro,
  children,
}: {
  id: string;
  titulo: string;
  cadastro?: CadastroDaListagem;
  children: ReactNode;
}) {
  const botao =
    cadastro && cadastro.permitido !== false ? (
      <Link className="mn-btn mn-btn-primary" href={cadastro.href}>
        {cadastro.rotulo}
      </Link>
    ) : null;
  return (
    <Cartao id={id} titulo={titulo} acao={botao}>
      {children}
    </Cartao>
  );
}

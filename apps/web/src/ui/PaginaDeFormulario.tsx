import Link from 'next/link';
import type { ReactNode } from 'react';
import { CabecalhoDePagina, type ItemDeTrilha } from './CabecalhoDePagina';

export interface ListaDeOrigem {
  rotulo: string;
  href: string;
}

/**
 * Cabeçalho da tela própria de cadastro ou edição (padrão das telas administrativas, constituição IX):
 * a trilha ganha um nível a mais (`Início / Lista / Ação`) e o único `h1` diz a ação.
 */
export function CabecalhoDoFormulario({
  titulo,
  descricao,
  lista,
  intermediarios = [],
}: {
  titulo: string;
  descricao?: ReactNode;
  lista: ListaDeOrigem;
  /** Níveis entre a lista e a ação (por exemplo, a ficha do registro que está sendo editado). */
  intermediarios?: ItemDeTrilha[];
}) {
  return (
    <CabecalhoDePagina
      titulo={titulo}
      descricao={descricao}
      trilha={[
        { rotulo: 'Início', href: '/painel' },
        { rotulo: lista.rotulo, href: lista.href },
        ...intermediarios,
        { rotulo: titulo },
      ]}
    />
  );
}

/** Rodapé do formulário: Cancelar volta à listagem e Salvar envia. */
export function BarraDoFormulario({
  voltarHref,
  rotuloSalvar,
  enviando = false,
  desabilitado = false,
}: {
  voltarHref: string;
  rotuloSalvar: string;
  enviando?: boolean;
  desabilitado?: boolean;
}) {
  return (
    <div className="mn-form-actions">
      <Link href={voltarHref} className="mn-btn mn-btn-outline mn-form-actions-start">
        Cancelar
      </Link>
      <button
        type="submit"
        className="mn-btn mn-btn-primary"
        disabled={enviando || desabilitado}
        aria-busy={enviando}
      >
        {rotuloSalvar}
      </button>
    </div>
  );
}

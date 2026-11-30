'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alerta } from '../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../src/ui/AvisoDeSucesso';
import { CabecalhoDePagina } from '../../../src/ui/CabecalhoDePagina';
import { EscolhaDePessoa } from '../../../src/ui/EscolhaDePessoa';

/** Ponto de partida das decisões: a pessoa escolhida leva ao histórico dela (`/decisoes/[pessoaId]`). */
export default function Decisoes() {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);

  return (
    <>
      <CabecalhoDePagina
        titulo="Decisões administrativas"
        descricao="Advertência, suspensão, descredenciamento e revogação, com recurso. O efeito no acesso é imediato."
      />
      <AvisoDeSucesso />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <section className="mn-card" aria-label="Filtros">
        <EscolhaDePessoa
          prefixo="decisao"
          rotulo="Pessoa"
          aoEscolher={(p) => {
            if (p) router.push(`/decisoes/${p.id}`);
          }}
          aoErro={setErro}
        />
      </section>
    </>
  );
}

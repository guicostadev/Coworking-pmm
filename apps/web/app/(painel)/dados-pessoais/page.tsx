'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alerta } from '../../../src/ui/Alerta';
import { AvisoDeSucesso } from '../../../src/ui/AvisoDeSucesso';
import { CabecalhoDePagina } from '../../../src/ui/CabecalhoDePagina';
import { EscolhaDePessoa } from '../../../src/ui/EscolhaDePessoa';

/** Ponto de partida: a pessoa escolhida leva à tela dela (`/dados-pessoais/[pessoaId]`). */
export default function DadosPessoais() {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  return (
    <>
      <CabecalhoDePagina
        titulo="Dados pessoais"
        descricao="Autorização de uso de imagem, requisições do titular e exportação dos dados."
      />
      <AvisoDeSucesso />
      {erro ? <Alerta>{erro}</Alerta> : null}
      <p>
        <Link href="/dados-pessoais/sem-imagem">Quem não autoriza o uso de imagem</Link>
      </p>
      <section className="mn-card" aria-label="Filtros">
        <EscolhaDePessoa
          prefixo="lgpd"
          rotulo="Pessoa"
          aoEscolher={(p) => {
            if (p) router.push(`/dados-pessoais/${p.id}`);
          }}
          aoErro={setErro}
        />
      </section>
    </>
  );
}
